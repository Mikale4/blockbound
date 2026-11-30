// The duel AI. It plays every main-phase option out on a copy of the duel, then scores the
// result; attacks and responses are judged the same way. It does not peek at face-down cards
// (except on Hard) and it shuffles both decks in its copies so it cannot read the next draw.
import { CARDS, defineCards, atkOf, defOf, hasKw, unitsOf, backOf, def, shuffle, onField, rnd, stackValid, bondValid, isFrozen, HAND_LIMIT, HAND_START } from './core.js';
import { doAction, attack, attackOptions, resolveChain, damageStep, prepare, pushLink, trigger, canAttack, maxAttacks, canNormal } from './rules.js';
import { runSync } from './runner.js';

defineCards([
  { id: '__hidden_unit', name: 'Face-down unit', kind: 'unit', tier: 4, atk: 0, def: 1300, collectible: false },
  { id: '__hidden_back', name: 'Face-down card', kind: 'trap', sub: 'normal', collectible: false },
]);

const LEVELS = {
  easy: { noise: 1.6, skipRespond: 0.45, lookBattle: false, peek: false, exposure: 0.3, margin: 0.2 },
  normal: { noise: 0.15, skipRespond: 0.08, lookBattle: true, peek: false, exposure: 0.6, margin: 0.25 },
  hard: { noise: 0, skipRespond: 0, lookBattle: true, peek: true, exposure: 0.7, margin: 0.15 },
};

export function makeAI(level = 'normal') {
  const L = LEVELS[level] || LEVELS.normal;
  return (s, req) => decide(s, req, L);
}

function decide(s, req, L) {
  const me = req.player;
  switch (req.decide) {
    case 'main': return aiMain(s, req, me, L);
    case 'battle': return aiBattle(s, req, me, L);
    case 'choose': return aiChoose(s, req, me);
    case 'respond': return aiRespond(s, req, me, L);
    case 'yesno': return req.ai !== false;
    case 'pos': return aiPos(s, req.uid, me);
    default: return null;
  }
}

// ------------------------------------------------------------------ copies
function copy(s, me, L) {
  const c = structuredClone({ ...s, log: [] });
  c.log = [];
  shuffle(c, c.players[0].deck);
  shuffle(c, c.players[1].deck);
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

function simDecider(me, L) {
  return (s, req) => {
    switch (req.decide) {
      case 'choose': return aiChoose(s, req, req.player);
      case 'respond': return null;
      case 'yesno': return req.ai !== false;
      case 'pos': return aiPos(s, req.uid, req.player);
      case 'main': return { type: 'end' };
      case 'battle': return { type: 'end' };
      default: return null;
    }
  };
}

function simulate(s, me, L, gen) {
  try {
    runSync(gen, s, simDecider(me, L), { maxSteps: 4000 });
    return true;
  } catch (e) {
    return false;
  }
}

// ------------------------------------------------------------------ evaluation
const KW_VALUE = { guard: 0.35, pierce: 0.35, twin: 0.9, swift: 0.5, ward: 0.35, sturdy: 0.5, drain: 0.45, veil: 0.3 };

export function unitValue(s, u) {
  const c = s.cards[u];
  if (!c) return 0;
  const d = CARDS[c.id];
  if (!c.faceUp) return 2.1 + Math.min(d.def, 2500) / 1800 + (d.value || 0) * 0.5;
  const a = atkOf(s, u), df = defOf(s, u);
  let v = 1 + Math.pow(Math.max(a, df * 0.8) / 1000, 1.5) * 1.5;
  for (const k in KW_VALUE) if (hasKw(s, u, k)) v += KW_VALUE[k];
  if (c.token) v *= 0.7;
  if (isFrozen(s, u)) v -= 0.5;
  v += Math.min(6, c.counters || 0) * 0.18;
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
    if (d.kind === 'trap') return 3.1;
    if (d.sub === 'quick') return 2.9;
    // A normal Spell set face-down does nothing until it is activated: no better than holding it.
    return 0.5;
  }
  if (d.sub === 'equip') return 1.1;
  return 1.4 + (d.value || 0);
}

function lpValue(lp) {
  let v = lp / 500;
  if (lp < 2500) v -= (2500 - lp) / 600;
  if (lp <= 0) v -= 1000;
  return v;
}

// What a unit would add once on the field (the face-up part of unitValue, from its printed stats).
function playValue(d) {
  return 1 + Math.pow(Math.max(d.atk, d.def * 0.8) / 1000, 1.5) * 1.5 + (d.value || 0);
}

// Cards in hand. Each turn starts by drawing up to HAND_START, so a card still held at the end of
// a turn mostly just takes the place of a later draw: on its own it is worth little. What counts
// is what can still be played this turn (in the turn player's Main Phase) and what works from the
// hand on the opponent's turn (Flash, Ambush, Quick Spells). Valuing the hand this way is what
// makes draws and searches worth using: the cards they bring can be played straight away.
function handCardValue(s, p, u, mainNow) {
  const d = def(s, u);
  let v = 0.35 + (handValue(d) - 2.2) * 0.6;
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
  const vals = P.hand.map((u) => handCardValue(s, p, u, mainNow)).sort((a, b) => b - a);
  return vals.reduce((n, x, i) => {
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
  if (s.terrain != null && s.cards[s.terrain].side === p) v += terrainValue(CARDS[s.cards[s.terrain].id]);
  // Running out: next turn this player draws up to HAND_START, and losing if the deck cannot.
  const nextDraw = Math.max(0, HAND_START - Math.min(P.hand.length, HAND_LIMIT));
  if (P.deck.length < nextDraw) v -= 40;
  else if (P.deck.length < nextDraw + 6) v -= (nextDraw + 6 - P.deck.length) * 0.8;
  v += P.grave.length * 0.03;
  // Units phased out until the end of the turn are as good as on the field.
  for (const r of s.returns || []) {
    const c = s.cards[r.uid];
    if (r.side !== p || !c || c.zone !== 'banished' || c.moved !== r.moved) continue;
    const d = CARDS[c.id];
    v += 0.9 * (1 + Math.pow(Math.max(d.atk, d.def * 0.8) / 1000, 1.5) * 1.5 + (d.value || 0));
  }
  // Cards that still work from the grave (Echo) or while banished (Beyond).
  let later = 0;
  for (const u of P.grave) if (CARDS[s.cards[u].id].fx.some((e) => e.kind === 'echo')) later++;
  for (const u of P.banished) if (CARDS[s.cards[u].id].fx.some((e) => e.kind === 'beyond')) later++;
  v += Math.min(4, later) * 0.35;
  return v;
}

// How much `me` stands to lose to the opponent's attacks: next turn if it is my turn, or
// from units that have not attacked yet if it is theirs.
function exposure(s, me) {
  const o = 1 - me;
  const theirTurn = s.active === o;
  if (theirTurn && !(s.phase === 'battle' || s.phase === 'main1')) return 0;
  const attackers = unitsOf(s, o)
    .filter((u) => {
      const c = s.cards[u];
      if (!c.faceUp || c.pos !== 'atk') return false;
      if (theirTurn) return canAttack(s, u);
      return true;
    })
    .map((u) => ({ u, a: atkOf(s, u), n: theirTurn ? maxAttacks(s, u) - s.cards[u].attacks : maxAttacks(s, u) }))
    .sort((x, y) => y.a - x.a);
  if (!attackers.length) return 0;
  const mine = unitsOf(s, me).map((u) => {
    const c = s.cards[u];
    const val = c.faceUp ? (c.pos === 'atk' ? atkOf(s, u) : defOf(s, u)) : CARDS[c.id].def;
    return { u, atk: c.faceUp && c.pos === 'atk', val, worth: unitValue(s, u), guard: c.faceUp && hasKw(s, u, 'guard'), sturdy: c.faceUp && hasKw(s, u, 'sturdy') };
  });
  let loss = 0;
  for (const at of attackers) {
    for (let k = 0; k < at.n; k++) {
      const guards = mine.filter((m) => m.guard);
      const pool = guards.length ? guards : mine;
      if (!pool.length) { loss += at.a / 400; continue; }
      let best = 0, bestM = null;
      for (const m of pool) {
        let g = 0;
        if (at.a > m.val) g = (m.sturdy ? 0 : m.worth) + (m.atk ? (at.a - m.val) / 400 : 0);
        if (g > best) { best = g; bestM = m; }
      }
      if (bestM) { loss += best; mine.splice(mine.indexOf(bestM), 1); }
      else if (!guards.length && hasKw(s, at.u, 'swift')) loss += at.a / 400;
    }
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

function aiMain(s, req, me, L) {
  const acts = req.actions;
  const fallback = acts.find((a) => a.type === 'battle') || acts.find((a) => a.type === 'end') || { type: 'end' };
  const base = scoreAfter(copy(s, me, L), me, req.phase, L);
  let best = fallback;
  let bestScore = base + L.margin;
  let dig = null, digScore = -Infinity;
  for (const a of acts) {
    if (a.type === 'battle' || a.type === 'end') continue;
    const c = copy(s, me, L);
    if (!simulate(c, me, L, doAction(c, me, a))) continue;
    let sc = scoreAfter(c, me, req.phase, L);
    if (L.noise) sc += (rnd(s) * 2 - 1) * L.noise;
    if (sc > bestScore) { best = a; bestScore = sc; }
    if (isDig(s, a) && sc > digScore) { dig = a; digScore = sc; }
  }
  // Draw and search before anything else, as long as it costs nothing in the scoring.
  if (dig && dig !== best && digScore >= base - 0.05) return dig;
  return best;
}

// ------------------------------------------------------------------ battle
function guessDef(s, me, t, L) {
  const c = s.cards[t];
  if (c.faceUp) return c.pos === 'atk' ? atkOf(s, t) : defOf(s, t);
  if (L.peek && c.id !== '__hidden_unit') return CARDS[c.id].def;
  return 1300;
}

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
    const aWorth = unitValue(s, a);
    const tweak = -av / 40000;
    if (x.direct) {
      const sc = av / 400 + tweak;
      if (sc > bestScore) { bestScore = sc; best = { uid: a, target: null }; }
    }
    for (const t of x.targets) {
      const T = s.cards[t];
      const tv = guessDef(s, me, t, L);
      const tWorth = unitValue(s, t);
      const sturdy = T.faceUp && hasKw(s, t, 'sturdy') && T.used.sturdy !== s.turn;
      let sc;
      if (!T.faceUp) {
        sc = av > tv ? 2.2 : av === tv ? 0 : -(tv - av) / 400 - 0.4;
      } else if (T.pos === 'atk') {
        if (av > tv) sc = (sturdy ? 0.2 : tWorth) + (av - tv) / 400;
        else if (av === tv) sc = sturdy ? -aWorth : tWorth - aWorth;
        else sc = -(aWorth + (tv - av) / 400);
      } else if (av > tv) {
        sc = (sturdy ? 0.1 : tWorth) + (hasKw(s, a, 'pierce') ? (av - tv) / 400 : 0);
      } else sc = av === tv ? -0.1 : -(tv - av) / 400;
      sc += tweak;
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
  const pick = chooseAttack(s, me, req.attacks, L);
  if (pick) return { type: 'attack', uid: pick.uid, target: pick.target };
  return { type: 'main2' };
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
  const opts = req.options.slice();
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

function aiPos(s, uid, me) {
  const d = CARDS[s.cards[uid].id];
  const theirBest = Math.max(0, ...unitsOf(s, 1 - me).map((u) => (s.cards[u].faceUp ? atkOf(s, u) : 1500)));
  if (d.atk >= theirBest || d.atk >= d.def) return 'atk';
  return 'def';
}

// ------------------------------------------------------------------ responses
function* continueWindow(s, me, event, option) {
  if (option) {
    const d = def(s, option.uid);
    const prep = yield* prepare(s, me, option.uid, d.fx[option.eff], { cancel: false, event });
    if (prep) yield* pushLink(s, me, option.uid, option.eff, prep, event);
  }
  yield* resolveChain(s);
  if (s.winner != null) return;
  const w = s.window;
  if (s.battle) {
    const B = s.battle;
    s.battle = null;
    const p = s.cards[B.a] ? s.cards[B.a].side : s.active;
    if (!B.negated && onField(s, B.a) && s.cards[B.a].faceUp && s.cards[B.a].pos === 'atk' &&
      (B.t == null || (onField(s, B.t) && s.cards[B.t].zone === 'unit' && s.cards[B.t].side !== p))) {
      yield* damageStep(s, p, B.a, B.t);
    }
  } else if (w && w.t === 'summon' && !w.flip && s.cards[w.uid] && s.cards[w.uid].zone === 'unit' && s.cards[w.uid].faceUp) {
    yield* trigger(s, w.uid, 'arrive');
  }
}

function aiRespond(s, req, me, L) {
  if (L.skipRespond && rnd(s) < L.skipRespond) return null;
  const base = copy(s, me, L);
  if (!simulate(base, me, L, continueWindow(base, me, req.event, null))) return null;
  const baseScore = evaluate(base, me, L);
  let best = null, bestScore = baseScore + 0.35;
  for (const o of req.options) {
    const c = copy(s, me, L);
    if (!simulate(c, me, L, continueWindow(c, me, req.event, o))) continue;
    const sc = evaluate(c, me, L);
    if (sc > bestScore) { best = o; bestScore = sc; }
  }
  return best;
}
