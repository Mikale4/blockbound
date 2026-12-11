// The duel AI. It plays every main-phase option out on a copy of the duel, then scores the
// result; attacks and responses are judged the same way. It does not peek at face-down cards
// (except on Hard) and it shuffles both decks in its copies so it cannot read the next draw.
import { CARDS, defineCards, atkOf, hpOf, maxHpOf, hasKw, unitsOf, backOf, def, shuffle, onField, rnd, stackValid, bondValid, isFrozen, restricted, offeringsFor, HAND_LIMIT, HAND_START, STEEP_MAX, beaconTop } from './core.js';
import { doAction, attack, attackOptions, resolveChain, damageStep, prepare, pushLink, trigger, canAttack, maxAttacks, canNormal, canStack, canBond, mainActions, targetOptions, makeCtx, finishAttack, pendingTriggers } from './rules.js';
import { runSync } from './runner.js';
import { forgeAnswer } from '../data/deckfill.js';

defineCards([
  { id: '__hidden_unit', name: 'Face-down unit', kind: 'unit', tier: 4, atk: 0, hp: 3250, collectible: false },
  { id: '__hidden_back', name: 'Face-down card', kind: 'trap', sub: 'normal', collectible: false },
]);

// noise: randomness added to scores. skipRespond: chance of not even considering a response.
// plan: settle effect targets by playing each one out.
// depth 2: also look at the best follow-up to each of the most promising moves.
// battleSearch: choose attacks by playing each one (and the rest of the battle) out.
const LEVELS = {
  easy: { noise: 1.6, skipRespond: 0.45, lookBattle: false, peek: false, exposure: 0.3, margin: 0.2, plan: false, depth: 1, battleSearch: false },
  normal: { noise: 0.15, skipRespond: 0.08, lookBattle: true, peek: false, exposure: 0.6, margin: 0.25, plan: true, depth: 1, battleSearch: true },
  hard: { noise: 0, skipRespond: 0, lookBattle: true, peek: true, exposure: 0.7, margin: 0.15, plan: true, depth: 2, battleSearch: true },
  // The player's Auto: the strongest play it can find, without looking at hidden cards.
  auto: { noise: 0, skipRespond: 0, lookBattle: true, peek: false, exposure: 0.7, margin: 0.15, plan: true, depth: 2, battleSearch: true },
  // Champion decks: like Hard, but it looks twice as far down its best lines, weighs what it leaves
  // open a little more, and takes any play that is better at all.
  master: { noise: 0, skipRespond: 0, lookBattle: true, peek: true, exposure: 0.8, margin: 0.05, plan: true, depth: 2, battleSearch: true, followUps: 8 },
};
const FOLLOW_UPS = 4; // depth 2: how many first moves get a follow-up search
// A follow-up is worth a little less than the same gain now: the opponent may answer it, and a
// move that gets there directly should win over one that only sets it up.
const FOLLOW_DISCOUNT = 0.3;

export function makeAI(level = 'normal') {
  // A level name, or settings on top of Normal (for testing).
  const L = typeof level === 'object' ? { ...LEVELS.normal, ...level } : LEVELS[level] || LEVELS.normal;
  // What this AI decided in advance for the action it is carrying out (a target).
  const mem = { plan: null };
  return (s, req) => decide(s, req, L, mem);
}

function decide(s, req, L, mem) {
  const me = req.player;
  switch (req.decide) {
    case 'main': return aiMain(s, req, me, L, mem);
    case 'battle': return aiBattle(s, req, me, L);
    case 'choose': return planned(mem, req) || aiChoose(s, req, me);
    case 'respond': return aiRespond(s, req, me, L);
    case 'yesno': return req.ai !== false;
    case 'replay': return aiReplay(s, req, me, L);
    default: return null;
  }
}

// A replay (the defending side changed after an attack was declared): pick the new target the
// same way as an attack, or call the attack off.
function aiReplay(s, req, me, L, quick = false) {
  const opts = [{ uid: req.uid, targets: req.targets, direct: req.direct }];
  const pick = L.battleSearch && !quick ? searchAttack(s, me, opts, L) : chooseAttack(s, me, opts, L, true);
  return pick ? (pick.target == null ? 'direct' : pick.target) : null;
}

// Answer a target request from the plan made when the action was chosen.
function planned(plan, req) {
  const p = plan && plan.plan;
  if (!p) return null;
  // Only single targets are planned (effects with several targets use the usual choice).
  if (req.decide === 'choose' && req.kind === 'target' && p.target != null && req.source === p.uid && req.max <= 1 && req.options.includes(p.target)) {
    plan.plan = null;
    return [p.target];
  }
  return null;
}

// ------------------------------------------------------------------ copies
function copy(s, me, L) {
  const c = structuredClone({ ...s, log: [] });
  c.log = [];
  // A copy made in the middle of an effect does not go on with that effect.
  c.resolving = 0;
  // The decks are unknown, except a Beacon on top (it is shown to both players).
  for (const q of [0, 1]) {
    const deck = c.players[q].deck, top = beaconTop(c, q);
    if (top != null) deck.pop();
    shuffle(c, deck);
    if (top != null) deck.push(top);
  }
  if (!L.peek) {
    const o = 1 - me;
    const P = c.players[o];
    for (const u of [...P.units, ...P.back]) {
      if (u == null) continue;
      const card = c.cards[u];
      if (card.faceUp) continue;
      card.id = card.zone === 'unit' ? '__hidden_unit' : '__hidden_back';
    }
  }
  return c;
}

// Decisions inside a played-out line. `plan` (a target) answers the first matching
// request, as it will in the real duel.
function simDecider(me, L, plan = null) {
  const mem = { plan };
  return (s, req) => {
    switch (req.decide) {
      case 'choose': return planned(mem, req) || aiChoose(s, req, req.player);
      case 'respond': return null;
      case 'yesno': return req.ai !== false;
      case 'replay': return aiReplay(s, req, req.player, L, true);
      case 'main': return { type: 'end' };
      case 'battle': return { type: 'end' };
      default: return null;
    }
  };
}

function simulate(s, me, L, gen, plan = null) {
  try {
    runSync(gen, s, simDecider(me, L, plan), { maxSteps: 4000 });
    return true;
  } catch (e) {
    return false;
  }
}

// ------------------------------------------------------------------ evaluation
const KW_VALUE = { guard: 0.35, pierce: 0.5, twin: 0.9, swift: 0.5, ward: 0.35, sturdy: 0.3, drain: 0.45, veil: 0.3 };

// ATK wins battles (the weaker side loses the difference in LP) and deals damage; HP is how long a
// unit lasts. A badly hurt unit is close to being destroyed, so its ATK counts for less.
function statValue(a, hp) {
  const alive = Math.sqrt(Math.min(1, Math.max(0, hp) / 1250));
  return 1 + Math.pow(a / 1000, 1.5) * 1.3 * alive + Math.pow(Math.min(Math.max(0, hp), 10000) / 2500, 0.8) * 0.8;
}

// ATK and HP once this turn's boosts and cuts have worn off. A boost "until the end of this turn"
// is only worth what it does in this turn's battles (which the AI plays out), not lasting value.
// An HP boost that ends takes damage away with it, so HP left is at most the lasting maximum.
function lasting(s, u) {
  const c = s.cards[u];
  let atk = atkOf(s, u), hp = hpOf(s, u), tempHp = 0;
  for (const m of c.mods) if (m.turn && m.turn === s.turn) { atk -= m.atk || 0; tempHp += m.hp || 0; }
  const cap = maxHpOf(s, u) - tempHp;
  return { atk: Math.max(0, atk), hp: Math.max(0, Math.min(hp, cap)), cap };
}

// `hp`: value the unit as if it had this much HP left (to weigh damage before it is dealt).
export function unitValue(s, u, hp = null) {
  const c = s.cards[u];
  if (!c) return 0;
  const d = CARDS[c.id];
  if (!c.faceUp) return statValue(1000, d.hp) + (d.value || 0) * 0.5;
  const l = lasting(s, u);
  let v = statValue(l.atk, hp != null ? Math.max(0, Math.min(hp, l.cap)) : l.hp);
  for (const k in KW_VALUE) if (hasKw(s, u, k)) v += KW_VALUE[k];
  if (c.token) v *= 0.7;
  if (isFrozen(s, u)) v -= 0.5;
  v += Math.min(6, c.counters || 0) * 0.18;
  // Blight eats HP every turn and spreads to the units beside it.
  v -= Math.min(5, c.flags.blight || 0) * 0.4;
  v += d.value || 0;
  return v;
}

export function handValue(d) {
  if (d.handValue != null) return d.handValue;
  if (d.kind === 'unit') {
    if (d.tier >= 7) return 2.1;
    if (d.tier >= 5) return 2.3;
    return 2.2 + Math.min(d.atk, 2000) / 2000 * 0.6 + (d.value || 0) * 0.5;
  }
  if (d.kind === 'trap') return 2.6;
  return 2.6;
}

function backValue(s, u) {
  const c = s.cards[u], d = CARDS[c.id];
  if (!c.faceUp) {
    if (d.setValue != null) return d.setValue;
    // A set Trap that answers something (an attack, a summon...) is a threat worth keeping hidden.
    // One with no trigger only does anything once activated, so it is worth less set than used:
    // a Lasting Trap like Blood Pact should be flipped face-up, not left waiting.
    if (d.kind === 'trap') return reactiveTrap(d) ? 3.1 : d.sub === 'cont' ? 1.0 : 1.2;
    if (d.sub === 'quick') return 2.9;
    // A normal Spell set face-down does nothing until it is activated: no better than holding it.
    return 0.5;
  }
  if (d.sub === 'equip') return 1.1;
  return 1.4 + (d.value || 0);
}

function reactiveTrap(d) {
  const e = d.fx.find((x) => x.kind === 'cast');
  return !!(e && e.when && e.when !== 'any' && e.when !== 'main');
}

function lpValue(lp) {
  let v = lp / 500;
  if (lp < 2500) v -= (2500 - lp) / 600;
  if (lp <= 0) v -= 1000;
  return v;
}

// What a unit would add once on the field (the face-up part of unitValue, from its printed stats).
function playValue(d) {
  return statValue(d.atk, d.hp) + (d.value || 0);
}

// Cards in hand. Each turn starts by drawing up to HAND_START, so a card still held at the end of
// a turn mostly just takes the place of a later draw: on its own it is worth little. What counts
// is what can still be played this turn (in the turn player's Main Phase) and what works from the
// hand on the opponent's turn (Flash, Ambush, Quick Spells). Valuing the hand this way is what
// makes draws and searches worth using: the cards they bring can be played straight away.
function handCardValue(s, p, u, mainNow) {
  const d = def(s, u);
  let v = 0.35 + (handValue(d) - 2.2) * 0.6;
  // Steep: the longer it is held, the more it does; one not fully steeped is worth holding a while.
  if (d.steep) { const st = s.cards[u].flags.steep || 0; v += st * 0.3 + (st < STEEP_MAX ? (d.steepHold ?? 0.3) : 0); }
  if (d.sub === 'quick' || d.fx.some((e) => e.kind === 'flash' || e.kind === 'ambush')) v += 0.7;
  if (mainNow) {
    // Units can be summoned at once (Normal Summons are unlimited). A Spell or Trap held back is
    // worth less than using it: casting, setting or spending it on a cost should usually win.
    // A unit with an Arrive effect is worth a little more in hand: summoning it uses the effect
    // (so returning one to the hand and summoning it again pays off). A Trap does nothing from the
    // hand, so it should be set.
    if (d.kind === 'unit') {
      const arrive = d.fx.some((e) => e.kind === 'arrive') ? 0.5 : 0;
      v += (canNormal(s, p, u) ? 0.6 * playValue(d) + arrive : 0.15 * playValue(d));
    } else v += d.kind === 'trap' ? 0.2 : 0.4;
  }
  return v;
}

function handPart(s, p) {
  const P = s.players[p];
  const mainNow = s.active === p && (s.phase === 'main1' || s.phase === 'main2');
  // Letters from the other player: each one takes the place of a draw, and it opens against you.
  let letters = 0;
  for (const u of P.hand) if (s.cards[u].owner !== p) letters += CARDS[s.cards[u].id].letterValue ?? 0.9;
  const vals = P.hand.filter((u) => s.cards[u].owner === p).map((u) => handCardValue(s, p, u, mainNow)).sort((a, b) => b - a);
  return -letters + vals.reduce((n, x, i) => {
    if (i < HAND_LIMIT) return n + x;
    // Past the hand limit: the turn player discards these at the end of the turn unless they are
    // played; for the other player they are real extra cards next turn (drawing only fills to 5).
    if (s.active === p) return n + x * (mainNow ? 0.6 : 0.1);
    return n + 1.2 + (x - 0.35);
  }, 0);
}

// A Terrain of your own: more if it does something beyond changing stats (effects to use, things it
// watches for, effects at the start or end of turns).
function terrainValue(d) {
  const busy = d.fx.some((e) => ['act', 'when', 'turnStart', 'turnEnd'].includes(e.kind));
  return 1.0 + (busy ? 0.8 : 0) + (d.value || 0);
}

function sideValue(s, p) {
  const P = s.players[p];
  let v = lpValue(P.lp);
  v += handPart(s, p);
  for (const u of P.units) if (u != null) v += unitValue(s, u);
  for (const u of P.back) if (u != null) v += backValue(s, u);
  if (s.terrains[p] != null) v += terrainValue(CARDS[s.cards[s.terrains[p]].id]);
  // Running out: next turn this player draws up to HAND_START, and losing if the deck cannot.
  const nextDraw = Math.max(0, HAND_START - Math.min(P.hand.length, HAND_LIMIT));
  if (P.deck.length < nextDraw) v -= 40;
  else if (P.deck.length < nextDraw + 6) v -= (nextDraw + 6 - P.deck.length) * 0.8;
  v += P.grave.length * 0.03;
  // A Beacon on top of the deck works from there (and some can answer from there).
  const bt = beaconTop(s, p);
  if (bt != null) v += CARDS[s.cards[bt].id].beaconValue ?? 0.7;
  const pieces = new Set(P.hand.map((u) => s.cards[u].id).filter((id) => CARDS[id].piece)).size;
  if (pieces) v += pieces * pieces * 0.7;
  // Units phased out until the end of the turn are as good as on the field.
  for (const r of s.returns || []) {
    const c = s.cards[r.uid];
    if (r.side !== p || !c || c.zone !== 'banished' || c.moved !== r.moved) continue;
    const d = CARDS[c.id];
    v += 0.9 * playValue(d);
  }
  // Cards that still work from the grave (Echo) or while banished (Beyond).
  let later = 0;
  for (const u of P.grave) if (CARDS[s.cards[u].id].fx.some((e) => e.kind === 'echo')) later++;
  for (const u of P.banished) if (CARDS[s.cards[u].id].fx.some((e) => e.kind === 'beyond')) later++;
  v += Math.min(4, later) * 0.35;
  return v;
}

// LP lost per point of value when judging attacks: a little more cautious than lpValue's 500.
const LP_PT = 450;

// Cannot be destroyed by battle right now (it would hold on with 1 HP).
function battleProof(s, u) {
  const c = s.cards[u];
  return !!c && (c.flags.safe === s.turn || restricted(s, u, 'battleSafe') || (hasKw(s, u, 'sturdy') && c.used.sturdy !== s.turn));
}

// What attacking target t with unit a is worth to a's side: the LP difference, plus the value the
// target loses (all of it if destroyed), less the value the attacker loses to the blow it takes back.
export function battleTrade(s, a, t) {
  const av = atkOf(s, a), tv = atkOf(s, t);
  const toT = av * (hasKw(s, a, 'pierce') ? 2 : 1), toA = tv * (hasKw(s, t, 'pierce') ? 2 : 1);
  const ht = hpOf(s, t), ha = hpOf(s, a);
  const tw = unitValue(s, t), aw = unitValue(s, a);
  const gain = toT >= ht && !battleProof(s, t) ? tw : tw - unitValue(s, t, Math.max(1, ht - toT));
  const loss = toA >= ha && !battleProof(s, a) ? aw : aw - unitValue(s, a, Math.max(1, ha - toA));
  return (av - tv) / LP_PT + gain - loss;
}

// Attackers the opponent might summon on their next turn, each judged on its own with a weight
// (together they count half as much as a real attacker, since they are a guess).
const PHANTOMS = [{ a: 2000, w: 0.15 }, { a: 1700, w: 0.2 }, { a: 1400, w: 0.15 }];
const PHANTOM_HP = 3000;

// How much `me` stands to lose to the opponent's attacks: next turn if it is my turn, or from units
// that have not attacked yet if it is theirs. Each attack goes where it gains the attacker most
// (Guard units first); damage carries over from one attack to the next.
function exposure(s, me) {
  const o = 1 - me;
  const theirTurn = s.active === o;
  if (theirTurn && !(s.phase === 'battle' || s.phase === 'main1')) return 0;
  if (theirTurn && s.endBattle === s.turn) return 0;
  // Their battle now: stats as they are. Their next turn: this turn's boosts will have worn off.
  const now = (u) => (theirTurn ? { atk: atkOf(s, u), hp: hpOf(s, u) } : lasting(s, u));
  const attackers = unitsOf(s, o)
    .filter((u) => {
      const c = s.cards[u];
      if (!c.faceUp) return false;
      if (theirTurn) return canAttack(s, u);
      // On my turn: units that will still be Frozen or bound on theirs cannot attack.
      return (c.flags.frozen || 0) < s.turn + 1 && !restricted(s, u, 'noAttack');
    })
    .map((u) => ({ u, a: now(u).atk, hp: now(u).hp, worth: unitValue(s, u), pierce: hasKw(s, u, 'pierce'), swift: hasKw(s, u, 'swift'), safe: battleProof(s, u), n: theirTurn ? maxAttacks(s, u) - s.cards[u].attacks : maxAttacks(s, u), w: 1 }));
  attackers.sort((x, y) => y.a - x.a);
  const mine = unitsOf(s, me).map((u) => ({ u, atk: now(u).atk, hp: now(u).hp, worth: unitValue(s, u), pierce: hasKw(s, u, 'pierce'), guard: s.cards[u].faceUp && hasKw(s, u, 'guard'), safe: battleProof(s, u) }));
  // Net gain for the attacker from hitting m (my loss less theirs), and m's HP afterwards.
  const trade = (at, m) => {
    const toM = at.a * (at.pierce ? 2 : 1);
    const left = m.hp - toM;
    const myLoss = left <= 0 && !m.safe ? m.worth : m.worth - unitValue(s, m.u, Math.max(1, left));
    const back = m.atk * (m.pierce ? 2 : 1);
    const theirLoss = at.u != null
      ? (at.hp <= back && !at.safe ? at.worth : at.worth - unitValue(s, at.u, Math.max(1, at.hp - back)))
      : at.worth - statValue(at.a, Math.max(1, at.hp - back));
    return { g: (at.a - m.atk) / LP_PT + myLoss - theirLoss, myLoss: (at.a - m.atk) / LP_PT + myLoss, left };
  };
  let loss = 0;
  const strike = (at, live) => {
    const guards = mine.filter((m) => m.guard);
    const pool = guards.length ? guards : mine;
    if (!pool.length) { loss += at.w * at.a / LP_PT; return; }
    let best = null, bestM = null;
    for (const m of pool) { const r = trade(at, m); if (r.g > 0 && (!best || r.g > best.g)) { best = r; bestM = m; } }
    if (best) {
      loss += at.w * best.g;
      if (live) {
        if (best.left <= 0 && !bestM.safe) mine.splice(mine.indexOf(bestM), 1);
        else { bestM.hp = Math.max(1, best.left); bestM.worth = unitValue(s, bestM.u, bestM.hp); }
      }
    } else if (!guards.length && at.swift) loss += at.w * at.a / LP_PT;
  };
  for (const at of attackers) for (let k = 0; k < at.n; k++) strike(at, true);
  // On my turn, the opponent will also refill to 5 cards and can summon as many units as they like
  // before attacking, so an empty or weak field is no promise of safety (their hand is not read).
  if (!theirTurn && unitsOf(s, o).length < 5) {
    for (const ph of PHANTOMS) strike({ u: null, a: ph.a, hp: PHANTOM_HP, worth: statValue(ph.a, PHANTOM_HP), pierce: false, swift: false, safe: false, w: ph.w }, false);
  }
  return loss;
}

export function evaluate(s, me, L = LEVELS.normal) {
  if (s.winner === me) return 1e5;
  if (s.winner === 1 - me) return -1e5;
  if (s.winner === -1) return 0;
  return sideValue(s, me) - sideValue(s, 1 - me) - exposure(s, me) * L.exposure + exposure(s, 1 - me) * L.exposure * 0.5;
}

// ------------------------------------------------------------------ main phase
function* battleSim(s, me) {
  for (let g = 0; g < 12 && s.winner == null; g++) {
    const opts = attackOptions(s, me);
    const pick = chooseAttack(s, me, opts, LEVELS.normal, true);
    if (!pick) return;
    yield* attack(s, me, pick.uid, pick.target);
  }
}

function scoreAfter(c, me, phase, L) {
  if (L.lookBattle && phase === 'main1' && c.turn > 1 && c.winner == null) simulate(c, me, L, battleSim(c, me));
  return evaluate(c, me, L);
}

// Effects that bring cards into the hand (draws, searches, returning cards from the grave or
// banished pile). Using them first, while the hand still has spare cards to discard and before
// committing other plays, gives more to choose from for the rest of the turn.
const digs = {};
function isDig(s, a) {
  if (a.uid == null || !s.cards[a.uid] || !['cast', 'act', 'activate'].includes(a.type)) return false;
  const id = s.cards[a.uid].id;
  if (!(id in digs)) {
    const t = CARDS[id].text || '';
    digs[id] = /\bdraw\b/i.test(t) || /\bfrom your (deck|grave)\b[^.\n]*\bto your hand\b/i.test(t) || /\badd 1\b[^.\n]*\bto your hand\b/i.test(t) || /\bbanished\b[^.\n]*\bto your hand\b/i.test(t);
  }
  return digs[id];
}

// The main-phase moves to try, with what can be settled in advance and played out separately:
// the target of a single-target effect.
// A Forge unit that is there to answer the opponent's board waits until there is something to
// answer: going first into an empty field, it would be spent for nothing.
export function answerReady(s, me, id) {
  const need = forgeAnswer(id);
  if (!need) return true;
  const o = 1 - me;
  const units = unitsOf(s, o).length;
  const back = backOf(s, o).length + (s.terrains[o] != null ? 1 : 0);
  if (need.need === 'unit') return units > 0;
  if (need.need === 'back') return back > 0;
  return units + back > 0;
}

// Answer Forge units this move brought out of my Forge while the opponent had nothing for them to
// answer (through a Spell or an effect that summons from the Forge): scored as a waste.
const WASTED_ANSWER = 6;
function wastedAnswers(before, after, me) {
  let n = 0;
  for (const u of before.players[me].forge) {
    const c = after.cards[u];
    if (c && c.zone === 'unit' && c.side === me && !answerReady(before, me, before.cards[u].id)) n++;
  }
  return n;
}

function candidates(s, me, acts, L) {
  const out = [];
  for (const a of acts) {
    if (a.type === 'battle' || a.type === 'end') continue;
    if (SUMMONS.has(a.type) && a.uid != null && s.cards[a.uid] && s.cards[a.uid].zone === 'forge' && !answerReady(s, me, s.cards[a.uid].id)) continue;
    const ts = L.plan ? targetChoices(s, me, a) : null;
    if (ts) for (const t of ts) out.push({ a, plan: { uid: a.uid, target: t } });
    else out.push({ a, plan: null });
  }
  return out;
}

// The targets worth trying for an action whose effect takes one target (up to 6, best first):
// an activated effect, a Spell or Trap, or the Arrive effect of the unit being summoned.
const SUMMONS = new Set(['summon', 'stack', 'bond', 'ascend']);
function targetChoices(s, me, a) {
  if (a.uid == null || !s.cards[a.uid]) return null;
  const d = CARDS[s.cards[a.uid].id];
  const e = a.type === 'act' ? d.fx[a.eff] : (a.type === 'cast' || a.type === 'activate') ? d.fx.find((x) => x.kind === 'cast')
    : SUMMONS.has(a.type) ? d.fx.find((x) => x.kind === 'arrive' && x.target) : null;
  if (!e || !e.target || (e.target.count || 1) > 1) return null;
  let opts;
  try { opts = targetOptions(s, me, a.uid, e.target, makeCtx(s, me, a.uid, {})); } catch { return null; }
  if (opts.length < 2) return null;
  const key = (u) => { const c = s.cards[u]; const w = cardWorth(s, u, me); return c && c.side !== me && c.zone !== 'grave' ? w + 10 : w; };
  return opts.sort((x, y) => key(y) - key(x)).slice(0, 6);
}

// Play each move out and score where it leaves us; with depth 2, the most promising moves also
// get their best follow-up move, so two-step plays (summon then use its effect, search then
// summon what was found) are seen.
function aiMain(s, req, me, L, mem = { plan: null }) {
  const acts = req.actions;
  const fallback = acts.find((a) => a.type === 'battle') || acts.find((a) => a.type === 'end') || { type: 'end' };
  const base = scoreAfter(copy(s, me, L), me, req.phase, L);
  const scored = [];
  for (const cand of candidates(s, me, acts, L)) {
    const c = copy(s, me, L);
    if (!simulate(c, me, L, doAction(c, me, cand.a), cand.plan)) continue;
    let sc = scoreAfter(c, me, req.phase, L) - WASTED_ANSWER * wastedAnswers(s, c, me);
    if (L.noise) sc += (rnd(s) * 2 - 1) * L.noise;
    scored.push({ ...cand, sc, total: sc });
  }
  if (L.depth > 1 && scored.length) {
    const top = scored.slice().sort((x, y) => y.sc - x.sc).slice(0, L.followUps || FOLLOW_UPS);
    for (const x of top) {
      if (x.sc >= 1e4 || x.sc <= -1e4) continue;
      const c = copy(s, me, L);
      if (!simulate(c, me, L, doAction(c, me, x.a), x.plan) || c.winner != null) continue;
      let best2 = scoreAfter(copy(c, me, { ...L, peek: true }), me, req.phase, L);
      const acts2 = mainActions(c, me);
      for (const cand2 of candidates(c, me, acts2, { ...L, plan: true })) {
        const c2 = copy(c, me, { ...L, peek: true });
        if (!simulate(c2, me, L, doAction(c2, me, cand2.a), cand2.plan)) continue;
        best2 = Math.max(best2, scoreAfter(c2, me, req.phase, L) - WASTED_ANSWER * wastedAnswers(c, c2, me));
      }
      // A move is as good as the best position it leads to (doing nothing more is allowed).
      x.total = Math.max(x.sc, best2 - FOLLOW_DISCOUNT);
    }
  }
  let best = null, bestScore = base + L.margin;
  let dig = null, digScore = -Infinity;
  for (const x of scored) {
    if (x.total > bestScore) { best = x; bestScore = x.total; }
    if (isDig(s, x.a) && x.sc > digScore) { dig = x; digScore = x.sc; }
  }
  // Draw and search before anything else, as long as it costs nothing in the scoring.
  if (dig && dig !== best && digScore >= base - 0.05) best = dig;
  mem.plan = best ? best.plan : null;
  return best ? best.a : fallback;
}

// ------------------------------------------------------------------ battle
export function chooseAttack(s, me, opts, L = LEVELS.normal, quick = false) {
  if (!opts.length) return null;
  const o = 1 - me;
  // Lethal: if direct hits alone finish the duel, take them.
  const directs = opts.filter((x) => x.direct);
  const total = directs.reduce((n, x) => n + atkOf(s, x.uid), 0);
  if (directs.length && total >= s.players[o].lp) return { uid: directs[0].uid, target: null };
  let best = null, bestScore = 0.15;
  for (const x of opts) {
    const a = x.uid, av = atkOf(s, a);
    const tweak = -av / 40000;
    if (x.direct) {
      const sc = av / LP_PT + tweak;
      if (sc > bestScore) { bestScore = sc; best = { uid: a, target: null }; }
    }
    for (const t of x.targets) {
      const sc = battleTrade(s, a, t) + tweak;
      if (sc > bestScore) { bestScore = sc; best = { uid: a, target: t }; }
    }
  }
  if (best && L.noise > 1 && !quick && rnd(s) < 0.15) {
    const x = opts[Math.floor(rnd(s) * opts.length)];
    if (x.direct) return { uid: x.uid, target: null };
    if (x.targets.length) return { uid: x.uid, target: x.targets[Math.floor(rnd(s) * x.targets.length)] };
  }
  return best;
}

function aiBattle(s, req, me, L) {
  // Clear the way first with quick spells or traps if that scores better.
  if (req.actions && req.actions.length) {
    const base = evaluate(copy(s, me, L), me, L) + 0.6;
    let best = null, bestScore = base;
    for (const a of req.actions) {
      const c = copy(s, me, L);
      if (!simulate(c, me, L, doAction(c, me, a))) continue;
      simulate(c, me, L, battleSim(c, me));
      const sc = evaluate(c, me, L);
      if (sc > bestScore) { best = a; bestScore = sc; }
    }
    if (best) {
      const c0 = copy(s, me, L);
      simulate(c0, me, L, battleSim(c0, me));
      if (bestScore > evaluate(c0, me, L) + 0.6) return best;
    }
  }
  const pick = L.battleSearch ? searchAttack(s, me, req.attacks, L) : chooseAttack(s, me, req.attacks, L);
  if (pick) return { type: 'attack', uid: pick.uid, target: pick.target };
  return { type: 'main2' };
}

// Try each attack, followed by the rest of the battle played the usual way, and keep the one that
// leaves us best off, or none if stopping now is better.
function searchAttack(s, me, attacks, L) {
  const opts = [];
  for (const x of attacks) {
    if (x.direct) opts.push({ uid: x.uid, target: null });
    for (const t of x.targets) opts.push({ uid: x.uid, target: t });
  }
  if (!opts.length) return null;
  // Lethal from direct attacks alone: take it.
  const directs = attacks.filter((x) => x.direct);
  if (directs.length && directs.reduce((n, x) => n + atkOf(s, x.uid), 0) >= s.players[1 - me].lp) return { uid: directs[0].uid, target: null };
  const quick = chooseAttack(s, me, attacks, L, true);
  let best = null, bestScore = evaluate(copy(s, me, L), me, L) + 0.1;
  for (const o of opts.slice(0, 30)) {
    const c = copy(s, me, L);
    const line = (function* () { yield* attack(c, me, o.uid, o.target); yield* battleSim(c, me); })();
    if (!simulate(c, me, L, line)) continue;
    let sc = evaluate(c, me, L);
    // Ties go to the usual choice, which already prefers sensible trades.
    if (quick && o.uid === quick.uid && o.target === quick.target) sc += 0.05;
    if (sc > bestScore) { best = o; bestScore = sc; }
  }
  return best;
}

// ------------------------------------------------------------------ choices
function cardWorth(s, u, me) {
  const c = s.cards[u];
  if (!c) return 0;
  const d = CARDS[c.id];
  if (c.zone === 'unit') return unitValue(s, u);
  if (c.zone === 'back' || c.zone === 'terrain') return backValue(s, u);
  // Hand, grave or deck: what the card itself is worth, so a discard throws away the weakest card
  // (not the unit a search just fetched) and a search fetches the best one.
  return intrinsicWorth(d);
}

export function intrinsicWorth(d) {
  if (d.kind === 'unit') return 0.5 + 0.6 * playValue(d) * (d.mono ? 1 : d.tier <= 4 ? 1 : 0.7);
  return 2 + (d.value || 0) + ({ common: 0, rare: 0.2, epic: 0.4, legendary: 0.6 }[d.rarity] || 0);
}

function aiChoose(s, req, me) {
  let opts = req.options.slice();
  // Picking a Forge unit to summon: leave answer units for when there is something to answer.
  if (opts.length > req.max && opts.every((u) => s.cards[u] && s.cards[u].zone === 'forge')) {
    const ready = opts.filter((u) => answerReady(s, me, s.cards[u].id));
    if (ready.length >= req.min) opts = ready;
  }
  if (req.ai === 'sum') {
    // Offer the least valuable cards whose Tiers add up to req.need, then drop any that are not needed.
    const tier = req.by === 'atk' ? (u) => CARDS[s.cards[u].id].atk || 0 : (u) => CARDS[s.cards[u].id].riteTier || CARDS[s.cards[u].id].tier || 0;
    const cost = (u) => (onField(s, u) ? unitValue(s, u) : cardWorth(s, u, me)) / Math.max(1, tier(u));
    const sorted = opts.slice().sort((a, b) => cost(a) - cost(b));
    const pick = [];
    let sum = 0;
    for (const u of sorted) { if (sum >= req.need) break; pick.push(u); sum += tier(u); }
    for (const u of pick.slice().sort((a, b) => cardWorth(s, b, me) - cardWorth(s, a, me))) {
      if (sum - tier(u) >= req.need) { pick.splice(pick.indexOf(u), 1); sum -= tier(u); }
    }
    return sum >= req.need ? pick : null;
  }
  if (req.kind === 'stack' || req.kind === 'bond') {
    const sets = req.sets && req.sets.length ? req.sets : [opts];
    let best = null, bestCost = Infinity;
    const mono = CARDS[s.cards[req.source].id];
    const valid = req.kind === 'bond' ? bondValid : stackValid;
    for (const set of sets) {
      if (!valid(s, mono, set)) continue;
      const cost = set.reduce((n, u) => n + (onField(s, u) ? unitValue(s, u) : intrinsicWorth(def(s, u)) * 1.1), 0);
      if (cost < bestCost) { bestCost = cost; best = set; }
    }
    return best || null;
  }
  let score;
  if (typeof req.ai === 'function') score = (u) => req.ai(s, u, me);
  else if (req.ai === 'low') score = (u) => -cardWorth(s, u, me);
  else if (req.ai === 'best') score = (u) => cardWorth(s, u, me);
  else score = (u) => {
    // 'high': most valuable enemy cards first; for our own cards, the strongest.
    const c = s.cards[u];
    const w = cardWorth(s, u, me);
    return c && c.side !== me && c.zone !== 'grave' ? w + 10 : w;
  };
  opts.sort((a, b) => score(b) - score(a));
  const n = req.ai === 'low' ? req.min : req.max;
  return opts.slice(0, Math.max(req.min, Math.min(n, opts.length)));
}

// ------------------------------------------------------------------ responses
function* continueWindow(s, me, event, option) {
  // The window being answered, read before anything resolves: triggers during the chain run chains
  // of their own, which clear s.window, and the summoned unit's Arrive must still happen after.
  const w = s.window;
  if (option) {
    const d = def(s, option.uid);
    const prep = yield* prepare(s, me, option.uid, d.fx[option.eff], { cancel: false, event });
    if (prep) yield* pushLink(s, me, option.uid, option.eff, prep, event);
  }
  // As in the duel: the window closes, then the chain resolves.
  s.window = null;
  yield* resolveChain(s);
  if (s.winner != null) return;
  if (s.battle) {
    // The attack goes on as in the duel: negated, replayed (the defending side changed), or to damage.
    const B = s.battle;
    s.battle = null;
    const p = s.cards[B.a] ? s.cards[B.a].side : s.active;
    yield* finishAttack(s, p, B.a, B.t, B, B.defenders ?? unitsOf(s, 1 - p).length);
  } else if (w && w.t === 'summon' && !w.flip && !w.special && s.cards[w.uid] && s.cards[w.uid].zone === 'unit' && s.cards[w.uid].faceUp) {
    yield* trigger(s, w.uid, 'arrive');
  }
  // Arrive effects of units summoned while the chain resolved.
  yield* pendingTriggers(s);
}

// The opponent's obvious answer, on their own turn: Normal Summons are unlimited, so a unit of
// theirs that was sent back to the hand is simply summoned again (and its Arrive happens again).
// Without this, returning a unit to the hand looks like a gain when it is not.
function* opponentReplies(s, s0, me) {
  const o = 1 - me;
  if (s.active !== o || !(s.phase === 'main1' || s.phase === 'main2') || s.winner != null) return;
  const before = new Set(s0.players[o].units.filter((u) => u != null));
  for (const u of s.players[o].hand.slice()) {
    if (!before.has(u) || !canNormal(s, o, u)) continue;
    yield* doAction(s, o, { type: 'summon', uid: u });
    if (s.winner != null) return;
  }
}

// How much better a target this card could still find later this turn. Disruption is worth most
// against a summon the opponent cannot simply repeat: a Forge summon, one that needed offerings,
// or one an effect made. A free Normal Summon can be made again and again, so a one-use answer
// waits for the opponent to commit, unless they have nothing left to play. In battle, an answer
// that stops one attack waits for the strongest attacker.
function patience(s, me, event, option) {
  const o = 1 - me;
  if (!event || s.active !== o) return 0;
  const c = s.cards[option.uid], d = CARDS[c.id];
  // Hand traps, Forge Ambushes (the Forge unit is gone once used), Spells and Traps used up.
  const once = c.zone === 'hand' || c.zone === 'deck' || c.zone === 'forge' || (d.kind === 'trap' && d.sub !== 'cont') || d.kind === 'spell';
  if (!once) return 0;
  const P = s.players[o];
  if (event.t === 'summon' && event.player === o && s.cards[event.uid]) {
    const t = s.cards[event.uid], td = CARDS[t.id];
    let cheap;
    if (t.how === 'stack' || t.how === 'bond' || t.how === 'ascend') cheap = 0;
    else if (t.how === 'normal') cheap = offeringsFor(s, o, td) > 0 ? 0 : 1;
    else if (t.token) cheap = 0.8;
    else cheap = t.flags.from === 'hand' ? 0.8 : 0.3;
    if (!cheap) return 0;
    const forgeReady = P.forge.some((u) => canStack(s, o, u) || canBond(s, o, u));
    const more = P.hand.length >= 2 ? 1.5 : P.hand.length === 1 || forgeReady ? 0.8 : 0;
    return cheap * more * (s.phase === 'main2' ? 0.5 : 1);
  }
  if (event.t === 'attack' && event.player === o && c.zone === 'hand' && d.fx.some((e) => e.kind === 'flash')) {
    // A Flash that clears the whole board gains nothing by waiting for a bigger attacker.
    if (/all units your opponent controls/i.test(d.text || '')) return 0;
    const av = s.cards[event.uid] ? atkOf(s, event.uid) : 0;
    const bigger = unitsOf(s, o).some((u) => u !== event.uid && canAttack(s, u) && atkOf(s, u) > av + 300);
    return bigger ? 0.6 : 0;
  }
  return 0;
}

const FORGE_SPEND = 0.6;
// Cards marked aiNow (hand traps that watch the rest of the turn, such as Swarm Scout) are used the
// moment they can be: each later summon or search they could have counted is a draw lost, and the
// hand refills next turn. Only the Easy AI may still let the chance go by.
const EASY_SKIP = 0.3;
function aiRespond(s, req, me, L) {
  const now = (L.skipRespond || 0) < EASY_SKIP && req.options.find((o) => { const fx = CARDS[s.cards[o.uid].id].fx[o.eff]; return fx && fx.aiNow; });
  if (now) return now;
  if (L.skipRespond && rnd(s) < L.skipRespond) return null;
  const base = copy(s, me, L);
  if (!simulate(base, me, L, continueWindow(base, me, req.event, null))) return null;
  simulate(base, me, L, opponentReplies(base, s, me));
  const baseScore = evaluate(base, me, L);
  let best = null, bestScore = baseScore + 0.35;
  for (const o of req.options) {
    const c = copy(s, me, L);
    if (!simulate(c, me, L, continueWindow(c, me, req.event, o))) continue;
    simulate(c, me, L, opponentReplies(c, s, me));
    const fx = CARDS[s.cards[o.uid].id].fx[o.eff];
    let later = 0;
    if (fx && fx.aiValue) { try { later = fx.aiValue(makeCtx(s, me, o.uid, { event: req.event })) || 0; } catch { later = 0; } }
    // A Forge unit summoned now is one that cannot be summoned later on my own turn.
    const spend = s.cards[o.uid].zone === 'forge' ? FORGE_SPEND : 0;
    const sc = evaluate(c, me, L) - patience(s, me, req.event, o) + later - spend;
    if (sc > bestScore) { best = o; bestScore = sc; }
  }
  return best;
}
