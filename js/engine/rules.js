// The duel itself, written as generators. A running duel yields two kinds of value:
//   { ev: {...} }                    something happened (the view animates it)
//   { decide: 'kind', player, ... }  a player must choose (the agent answers via next(answer))
// The same code runs synchronously for AI look-ahead and asynchronously for the UI.
import {
  CARDS, HAND_START, HAND_LIMIT, TURN_LIMIT, rnd, shuffle, def, onField, unitsOf, backOf, freeUnit, freeBack,
  fieldCards, log, place, atkOf, hpOf, maxHpOf, hasKw, restricted, match, stackValid, stackSets, offeringsFor, newCard, isField,
  isFrozen, bondValid, bondSets, ascendBases, summonLocked, noMaterial, ruleActive, isMuted, turnLock, tierOf,
  STEEP_MAX, BLIGHT_MAX, beaconTop, lettersIn, ownHand, blightOf, canBlight, slotLocked, openCount, stackKind, isTuner, terrainsUp,
} from './core.js';

const ev = (e) => ({ ev: e });
const nameOf = (s, uid) => (s.cards[uid] ? CARDS[s.cards[uid].id].name : 'a card');
const P = (s, p) => s.players[p];

function lose(s, p, why = 'lp') {
  if (s.winner != null) return;
  s.winner = 1 - p;
  s.endReason = why;
}

// ================================================================== duel
export function* duel(s) {
  s.phase = 'start';
  yield ev({ t: 'start' });
  for (const p of [s.active, 1 - s.active]) yield* draw(s, p, HAND_START, { opening: true });
  while (s.winner == null) {
    yield* turn(s);
    if (s.winner != null) break;
    if (s.turn >= TURN_LIMIT) { yield* timeUp(s); break; }
    s.active = 1 - s.active;
    s.turn++;
  }
}

function* timeUp(s) {
  const [a, b] = s.players;
  const first = s.turn % 2 === 1 ? s.active : 1 - s.active;
  s.winner = a.lp !== b.lp ? (a.lp > b.lp ? 0 : 1) : a.deck.length !== b.deck.length ? (a.deck.length > b.deck.length ? 0 : 1) : 1 - first;
  s.endReason = 'time';
  log(s, `Time is up after turn ${s.turn}: ${s.players[s.winner].name} wins on ${a.lp !== b.lp ? 'LP' : a.deck.length !== b.deck.length ? 'cards left in the deck' : 'going second'}.`);
  yield ev({ t: 'note', text: 'Time is up' });
}

// One whole turn for the active player (exported for tests).
export const playTurn = (s) => turn(s);
function* turn(s) {
  const p = s.active;
  P(s, p).normalUsed = false;
  for (const u of fieldCards(s)) s.cards[u].attacks = 0;
  if (s.zoneLocks && s.zoneLocks.length) s.zoneLocks = s.zoneLocks.filter((l) => l.until >= s.turn);
  log(s, `Turn ${s.turn}: ${P(s, p).name}`);
  yield ev({ t: 'turn', p, turn: s.turn });

  s.phase = 'draw';
  yield ev({ t: 'phase', phase: 'draw' });
  yield* drawPhase(s, p);
  if (s.winner != null) return;
  yield* hpCheck(s);
  if (s.winner != null) return;
  if (s.watchers && s.watchers.length) s.watchers = s.watchers.filter((w) => w.turn >= s.turn);
  yield* phaseWindow(s, p);
  if (s.winner != null) return;
  yield* triggerField(s, 'turnStart', p);

  s.phase = 'main1';
  yield ev({ t: 'phase', phase: 'main1' });
  const next = yield* mainPhase(s, p);
  if (s.winner != null) return;
  if (next === 'battle') {
    s.phase = 'battle';
    yield ev({ t: 'phase', phase: 'battle' });
    const after = yield* battlePhase(s, p);
    if (s.winner != null) return;
    if (after !== 'end') {
      s.phase = 'main2';
      yield ev({ t: 'phase', phase: 'main2' });
      yield* mainPhase(s, p);
      if (s.winner != null) return;
    }
  }
  s.phase = 'end';
  yield ev({ t: 'phase', phase: 'end' });
  yield* runChain(s, p, { t: 'end', player: p });
  yield* triggerField(s, 'turnEnd', p);
  if (s.winner != null) return;
  yield* openLetters(s, p);
  if (s.winner != null) return;
  yield* blightTick(s);
  if (s.winner != null) return;
  yield* endOfTurnFates(s);
  yield* summonWindows(s);
  for (const c of Object.values(s.cards)) {
    if (!c.mods.length) continue;
    // An HP boost that ends takes damage away with it first, so losing it never destroys the unit.
    for (const m of c.mods) if (m.turn && m.hp > 0) c.dmg = Math.max(0, (c.dmg || 0) - m.hp);
    c.mods = c.mods.filter((m) => !m.turn);
  }
  yield* hpCheck(s);
  const hand = P(s, p).hand;
  if (hand.length > HAND_LIMIT) {
    const n = hand.length - HAND_LIMIT;
    const picks = yield { decide: 'choose', player: p, kind: 'discard', prompt: `Hand limit: discard ${n}`, options: hand.slice(), min: n, max: n, ai: 'low' };
    for (const u of picks || hand.slice(0, n)) yield* discardCard(s, u);
  }
  steepHand(s, p);
}

// ================================================================== Blockbound's own rules
// Letters (Ravenpost): a Letter delivered into a player's hand takes up a place there (so its
// holder draws fewer cards) and cannot be played. At the end of its holder's turn it opens: its
// `opened` effect works for the player who sent it, then it goes to that player's grave.
function* openLetters(s, p) {
  for (const u of lettersIn(s, p)) {
    const c = s.cards[u];
    if (!c || c.zone !== 'hand' || c.side !== p) continue;
    const d = CARDS[c.id];
    log(s, `${P(s, p).name} opens ${d.name}.`);
    yield ev({ t: 'letter', uid: u, p, owner: c.owner });
    // A `letterEcho` card on the sender's field makes their Letters open twice.
    const times = ruleActive(s, 'letterEcho', { p: c.owner }) ? 2 : 1;
    for (let k = 0; k < times; k++) {
      for (let i = 0; i < d.fx.length; i++) {
        if (d.fx[i].kind !== 'opened') continue;
        yield* runTrigger(s, c.owner, u, i, { holder: p });
        if (s.winner != null) return;
      }
    }
    if (s.cards[u] && s.cards[u].zone === 'hand') { place(s, u, 'grave'); yield ev({ t: 'discard', uid: u, p, letter: true }); }
    yield* broadcast(s, 'letter', { uid: u, player: c.owner, holder: p });
    if (s.winner != null) return;
  }
}

// Blight (Rustbloom): at the end of every turn each unit takes BLIGHT_DMG damage for each Blight on
// it (more under a `blightBoost` card), then Blight spreads: each unit beside a blighted one (same
// side, next slot) that has none gets 1. Sporeborn units never carry Blight.
export const BLIGHT_DMG = 200;
function* blightTick(s) {
  const per = BLIGHT_DMG + (ruleActive(s, 'blightBoost') ? 100 : 0);
  const hit = [];
  for (const q of [0, 1]) for (const u of unitsOf(s, q)) if (blightOf(s, u) > 0 && canBlight(s, u)) hit.push([u, blightOf(s, u) * per]);
  if (!hit.length) return;
  log(s, 'Blight eats at the units it grows on.');
  yield* hurtUnits(s, hit);
  yield* hpCheck(s, hit.map(([u]) => u));
  if (s.winner != null) return;
  const spread = [];
  for (const q of [0, 1]) {
    const row = P(s, q).units;
    for (let k = 0; k < row.length; k++) {
      if (row[k] == null || blightOf(s, row[k]) <= 0) continue;
      for (const j of [k - 1, k + 1]) {
        const v = row[j];
        if (v != null && blightOf(s, v) === 0 && canBlight(s, v) && !spread.includes(v)) spread.push(v);
      }
    }
  }
  for (const v of spread) s.cards[v].flags.blight = 1;
  if (spread.length) { log(s, `Blight spreads to ${spread.map((u) => nameOf(s, u)).join(', ')}.`); yield ev({ t: 'blight', uids: spread, n: 1 }); }
}

export function* addBlight(s, uids, n = 1) {
  const got = [];
  for (const u of uids) {
    if (!canBlight(s, u)) continue;
    const c = s.cards[u];
    const b = Math.min(BLIGHT_MAX, (c.flags.blight || 0) + n);
    if (b === (c.flags.blight || 0)) continue;
    c.flags.blight = b;
    got.push(u);
  }
  if (got.length) { log(s, `${got.map((u) => nameOf(s, u)).join(', ')} ${got.length > 1 ? 'are' : 'is'} blighted.`); yield ev({ t: 'blight', uids: got, n }); }
  return got;
}

// Steep (Steepwood): every card that can Steep and is still in its owner's hand at the end of
// their turn gains 1 Steep (up to STEEP_MAX); a `steepBoost` card on their field adds 1 more.
function steepHand(s, p) {
  const extra = ruleActive(s, 'steepBoost', { p }) ? 1 : 0;
  for (const u of ownHand(s, p)) {
    const c = s.cards[u];
    if (CARDS[c.id].steep) c.flags.steep = Math.min(STEEP_MAX, (c.flags.steep || 0) + 1 + extra);
  }
}
export function* addSteep(s, uids, n = 1) {
  for (const u of uids) {
    const c = s.cards[u];
    if (!c || c.zone !== 'hand' || !CARDS[c.id].steep) continue;
    c.flags.steep = Math.min(STEEP_MAX, (c.flags.steep || 0) + n);
    yield ev({ t: 'steep', uid: u, n: c.flags.steep });
  }
}

// ================================================================== drawing
// `phase`: the draw of the Draw Phase (Reveal effects work only on draws outside it).
export function* draw(s, p, n, { opening = false, phase = false } = {}) {
  for (let i = 0; i < n; i++) {
    const deck = P(s, p).deck;
    if (!deck.length) {
      log(s, `${P(s, p).name} cannot draw and loses.`);
      yield ev({ t: 'deckout', p });
      lose(s, p, 'deckout');
      return;
    }
    const uid = deck[deck.length - 1];
    place(s, uid, 'hand');
    yield ev({ t: 'draw', p, uid, opening });
    // Kindle: an effect that happens when the card is drawn (not in the opening hand).
    if (!opening && CARDS[s.cards[uid].id].fx.some((e) => e.kind === 'kindle')) {
      yield* trigger(s, uid, 'kindle', { phase, drawTurn: s.active === p });
      if (s.winner != null) return;
    }
  }
}

// ================================================================== main phase
function* mainPhase(s, p) {
  let windows = 0;
  for (let guard = 0; guard < 200 && s.winner == null; guard++) {
    const actions = mainActions(s, p);
    const a = yield { decide: 'main', player: p, phase: s.phase, actions };
    if (!a || a.type === 'end' || a.type === 'battle') {
      // The opponent's chance before the phase ends; if they take it, the turn player acts again.
      if (windows < PHASE_WINDOWS && (yield* phaseWindow(s, p))) { windows++; continue; }
      return a && a.type === 'battle' ? 'battle' : 'end';
    }
    yield* doAction(s, p, a);
    yield* hpCheck(s);
    yield* summonWindows(s);
  }
  return 'end';
}

// The Draw Phase: draw until the hand holds HAND_START cards (none if it already does). A full
// hand with nothing playable would never change, so it is shuffled into the deck and a fresh
// hand of HAND_START is drawn.
export function* drawPhase(s, p) {
  // A 'noDraw' lock (set for this turn by an opponent's effect) skips the whole Draw Phase.
  if (turnLock(s, p, 'noDraw')) {
    log(s, `${P(s, p).name} skips the Draw Phase.`);
    yield ev({ t: 'note', text: 'No draw this turn' });
    return;
  }
  const need = HAND_START - P(s, p).hand.length;
  if (need > 0) { yield* draw(s, p, need, { phase: true }); return; }
  if (handPlayable(s, p)) return;
  // Letters held stay where they are: only the player's own cards go back.
  const own = ownHand(s, p);
  const n = own.length;
  log(s, `${P(s, p).name} has no card they can play: their hand of ${n} is shuffled into the deck and they draw ${n}.`);
  for (const u of own) place(s, u, 'deck');
  shuffle(s, P(s, p).deck);
  yield ev({ t: 'redraw', p, n });
  yield* draw(s, p, Math.max(0, HAND_START - P(s, p).hand.length));
}

// Can player p do anything with a card in their hand this turn (summon, Ascend or use a Hand Act
// with a unit; cast or set a Spell; set a Trap)? Judged as at the start of the Main Phase.
export function handPlayable(s, p) {
  const phase = s.phase;
  s.phase = 'main1';
  try {
    const hand = new Set(P(s, p).hand);
    return mainActions(s, p).some((a) => a.uid != null && hand.has(a.uid));
  } finally {
    s.phase = phase;
  }
}

// Units that can be offered to Normal Summon d: your own, and with offerOpp your opponent's too.
const offerOptions = (s, p, d) => [...unitsOf(s, p), ...(d.offerOpp ? unitsOf(s, 1 - p) : []), ...(d.offerBack ? backOf(s, p).filter((u) => s.cards[u].faceUp && def(s, u).kind !== 'unit' && def(s, u).sub === 'cont') : [])].filter((u) => !noMaterial(s, u) && (!d.offerFilter || d.offerFilter(s, u)));

export function canNormal(s, p, uid) {
  const d = def(s, uid);
  if (d.rite || d.noNormal) return false;
  if (turnLock(s, p, 'noSummon')) return false;
  if (d.summonCond && !d.summonCond(s, p)) return false;
  if (summonLocked(s, p, uid, 'hand')) return false;
  const need = offeringsFor(s, p, d);
  if (need === 0) return freeUnit(s, p) >= 0;
  return offerOptions(s, p, d).length >= need;
}

export function mainActions(s, p) {
  const Pl = P(s, p), out = [];
  for (const uid of Pl.hand) {
    // A Letter from the other player cannot be played.
    if (s.cards[uid].owner !== p) continue;
    const d = def(s, uid);
    if (d.kind === 'unit') {
      // Normal Summons are unlimited. Units are always face-up and there are no positions.
      if (canNormal(s, p, uid)) out.push({ type: 'summon', uid });
      for (let i = 0; i < d.fx.length; i++) if (d.fx[i].kind === 'handAct' && canEffect(s, p, uid, i)) out.push({ type: 'act', uid, eff: i });
      if (d.ascend && ascendBases(s, p, uid).length && !summonLocked(s, p, uid, 'hand')) out.push({ type: 'ascend', uid });
    } else if (d.kind === 'spell') {
      if (canCast(s, p, uid, 'hand')) out.push({ type: 'cast', uid });
      if (d.sub !== 'terrain' && d.sub !== 'letter' && freeBack(s, p) >= 0) out.push({ type: 'setBack', uid });
    } else if (d.kind === 'trap') {
      if (freeBack(s, p) >= 0) out.push({ type: 'setBack', uid });
    }
  }
  for (const uid of unitsOf(s, p)) {
    const c = s.cards[uid], d = def(s, uid);
    if (c.faceUp) for (let i = 0; i < d.fx.length; i++) if (d.fx[i].kind === 'act' && canEffect(s, p, uid, i)) out.push({ type: 'act', uid, eff: i });
  }
  for (const uid of backOf(s, p)) {
    const c = s.cards[uid], d = def(s, uid);
    if (!c.faceUp && canCast(s, p, uid, 'set')) out.push({ type: 'activate', uid });
    if (c.faceUp) for (let i = 0; i < d.fx.length; i++) if ((d.fx[i].kind === 'act' || d.fx[i].kind === 'backAct') && canEffect(s, p, uid, i)) out.push({ type: 'act', uid, eff: i });
  }
  // The terrain's effects belong to its controller, unless an effect is `shared` (either player may use it on their turn).
  for (const uid of terrainsUp(s)) {
    if (!s.cards[uid].faceUp) continue;
    const d = def(s, uid), mine = s.cards[uid].side === p;
    for (let i = 0; i < d.fx.length; i++) if (d.fx[i].kind === 'act' && (mine || d.fx[i].shared) && canEffect(s, p, uid, i)) out.push({ type: 'act', uid, eff: i });
  }
  // Echo: effects used from the grave. Beyond: effects used while banished.
  for (const [zone, kind] of [['grave', 'echo'], ['banished', 'beyond']]) {
    for (const uid of Pl[zone]) {
      const d = def(s, uid);
      if (s.cards[uid].flags.fd) continue;
      for (let i = 0; i < d.fx.length; i++) if (d.fx[i].kind === kind && canEffect(s, p, uid, i)) out.push({ type: 'act', uid, eff: i });
    }
  }
  const sp = stackPool(s, p);
  for (const uid of Pl.forge) {
    if (summonLocked(s, p, uid, 'forge')) continue;
    if (canStack(s, p, uid, def(s, uid).stackGrave ? stackPool(s, p, uid) : sp)) out.push({ type: 'stack', uid });
    if (canBond(s, p, uid)) out.push({ type: 'bond', uid });
    // Ascend straight from the Forge onto a matching unit.
    if (def(s, uid).ascend && ascendBases(s, p, uid).length) out.push({ type: 'ascend', uid });
  }
  if (s.phase === 'main1' && s.turn > 1) out.push({ type: 'battle' });
  out.push({ type: 'end' });
  return out;
}

export function* doAction(s, p, a) {
  switch (a.type) {
    case 'summon': return yield* normalSummon(s, p, a.uid);
    case 'setBack': return yield* setBack(s, p, a.uid);
    case 'cast': return yield* activateCard(s, p, a.uid);
    case 'activate': return yield* activateCard(s, p, a.uid);
    case 'act': return yield* activateEffect(s, p, a.uid, a.eff);
    case 'stack': return yield* stackSummon(s, p, a.uid, stackPool(s, p, a.uid));
    case 'bond': return yield* bondSummon(s, p, a.uid);
    case 'ascend': return yield* ascendSummon(s, p, a.uid);
    default: return false;
  }
}

// ------------------------------------------------------------------ summoning
// Normal Summon (any number per turn), face-up. Units are never set and have no positions.
function* normalSummon(s, p, uid) {
  const d = def(s, uid);
  const need = offeringsFor(s, p, d);
  let offer = [];
  if (need > 0) {
    const opts = offerOptions(s, p, d);
    if (opts.length < need) return false;
    offer = yield {
      decide: 'choose', player: p, kind: 'offer', source: uid, options: opts, min: need, max: need, cancel: true, ai: 'low',
      prompt: `Offer ${need} unit${need > 1 ? 's' : ''} to summon ${d.name}`,
    };
    if (!offer || offer.length !== need) return false;
  }
  P(s, p).normalUsed = true;
  s.cards[uid].flags.from = 'hand';
  if (offer.length) {
    s.stats[p].offerings += offer.length;
    log(s, `${P(s, p).name} offers ${offer.map((u) => nameOf(s, u)).join(' and ')}.`);
    yield ev({ t: 'offer', uids: offer.slice() });
    yield* toGrave(s, offer, 'offer');
    for (const u of offer) yield* trigger(s, u, 'offered', { by: uid, rite: false });
  }
  if (freeUnit(s, p) < 0 || s.cards[uid].zone !== 'hand') return false;
  const c = s.cards[uid];
  place(s, uid, 'unit', { side: p });
  c.turnIn = s.turn;
  c.how = 'normal';
  c.mats = offer.slice();
  c.flags.from = 'hand';
  s.stats[p].summons++;
  noteSummon(s, p);
  log(s, `${P(s, p).name} summons ${d.name}.`);
  yield ev({ t: 'summon', uid, p, how: offer.length ? 'offer' : 'normal' });
  yield* afterSummon(s, p, uid, true);
  return true;
}

// A Stack, Bond or Ascend Summon. Made by hand, the opponent may answer it at once. Made by an
// effect while a chain resolves, its Arrive happens now and the answer waits for the chain to finish
// (as with Special Summons): a window opened mid-chain would resolve the rest of the chain early.
function* afterRuleSummon(s, p, uid) {
  if (!s.resolving) return yield* afterSummon(s, p, uid, true);
  const moved = s.cards[uid].moved;
  yield* afterSummon(s, p, uid, false);
  if (s.cards[uid] && s.cards[uid].zone === 'unit') (s.pendingSummons ||= []).push({ uid, p, moved });
}

// Opponent may respond to a summon; then the unit's Arrive effect resolves if it is still there.
function* afterSummon(s, p, uid, window, extra = {}) {
  if (window) yield* runChain(s, p, { t: 'summon', uid, player: p });
  const c = s.cards[uid];
  if (c && c.zone === 'unit' && c.faceUp) {
    const from = c.flags.from || 'hand';
    yield* trigger(s, uid, 'arrive', { from, ...extra });
    if (s.cards[uid]) yield* broadcast(s, 'summon', { uid, player: p, from, how: c.how, ...extra });
  }
}

// What a Stack Summon may use: units on the field, and grave units that say they can be (`graveStack`).
// A Monolith with stackGrave may use any unit in the grave. (Hand units would add nothing: Normal
// Summons are unlimited, so they could just be summoned first.) Grave materials are banished.
export const stackPool = (s, p, mono = null) => [...unitsOf(s, p), ...(ruleActive(s, 'graveSeal') ? [] : P(s, p).grave.filter((u) => CARDS[s.cards[u].id].kind === 'unit' && (CARDS[s.cards[u].id].graveStack || (mono && CARDS[s.cards[mono].id].stackGrave))))];

// Materials that are not on the field leave first: grave cards are banished, hand and deck cards go to the grave.
function* matsAway(s, p, picks) {
  const off = picks.filter((u) => !onField(s, u));
  const fromGrave = off.filter((u) => s.cards[u].zone === 'grave');
  for (const u of off) {
    if (s.cards[u].zone === 'grave') continue;
    const from = s.cards[u].zone;
    place(s, u, 'grave'); yield ev({ t: 'toGrave', uid: u, from });
  }
  if (fromGrave.length) yield* banish(s, fromGrave, p);
}

export function canStack(s, p, monoUid, pool = unitsOf(s, p)) {
  const d = def(s, monoUid);
  if (!d.stack) return false;
  return stackSets(s, d, pool, 1).length > 0;
}

// Stack Summon: send units whose Tiers add up exactly to the Monolith's Tier to the grave.
export function* stackSummon(s, p, monoUid, pool = null, { cancel = true } = {}) {
  const d = def(s, monoUid);
  const options = pool || unitsOf(s, p);
  const sets = stackSets(s, d, options, 200);
  if (!sets.length) return false;
  const picks = yield {
    decide: 'choose', player: p, kind: 'stack', source: monoUid, options, min: d.stack.min || 2, max: Math.min(options.length, d.stack.max || 5),
    cancel, ai: 'stack', sets, prompt: `Stack units with Tiers totalling ${d.tier}`,
  };
  if (!picks || !stackValid(s, d, picks)) return false;
  s.stats[p].stacks++;
  log(s, `${P(s, p).name} stacks ${picks.map((u) => nameOf(s, u)).join(', ')} into ${d.name}.`);
  yield ev({ t: 'stack', uid: monoUid, p, mats: picks.slice() });
  const fromField = picks.filter((u) => onField(s, u));
  yield* matsAway(s, p, picks);
  yield* toGrave(s, fromField, 'stack');
  if (freeUnit(s, p) < 0) return false;
  place(s, monoUid, 'unit', { side: p });
  s.cards[monoUid].turnIn = s.turn;
  s.cards[monoUid].how = 'stack';
  s.cards[monoUid].mats = picks.slice();
  s.stats[p].summons++;
  noteSummon(s, p);
  yield ev({ t: 'summon', uid: monoUid, p, how: 'stack' });
  // A Rank Stack keeps its materials as Charge: 1 for each unit used.
  if (d.stack.rank != null) yield* addCounters(s, monoUid, picks.length);
  yield* afterRuleSummon(s, p, monoUid);
  return true;
}

// Bond Summon: send units that meet each of a Bond unit's listed requirements to the grave.
// From the field only, unless an effect (`pool`) lets grave (or deck) cards be used too.
// `must`: a card every set of materials has to include (such as the unit an effect answers).
export function canBond(s, p, uid, pool = unitsOf(s, p), must = null) {
  const d = def(s, uid);
  if (!d.bond || (freeUnit(s, p) < 0 && !pool.some((u) => onField(s, u) && s.cards[u].side === p))) return false;
  if (must != null) return pool.includes(must) && bondSets(s, d, pool, 200).some((set) => set.includes(must));
  return bondSets(s, d, pool, 1).length > 0;
}

export function* bondSummon(s, p, uid, pool = null, { cancel = true, must = null, toDeck = false } = {}) {
  const d = def(s, uid);
  const options = pool || unitsOf(s, p);
  let sets = bondSets(s, d, options, 200);
  if (must != null) sets = sets.filter((set) => set.includes(must));
  if (!sets.length) return false;
  const n = d.bond.length;
  const picks = yield {
    decide: 'choose', player: p, kind: 'bond', source: uid, options, min: n, max: n,
    cancel, ai: 'bond', sets, must, prompt: `Bond: ${d.bondText || `${n} materials`}${must != null ? `, including ${nameOf(s, must)}` : ''}`,
  };
  if (!picks || !bondValid(s, d, picks) || (must != null && !picks.includes(must))) return false;
  s.stats[p].bonds++;
  log(s, `${P(s, p).name} bonds ${picks.map((u) => nameOf(s, u)).join(', ')} into ${d.name}.`);
  yield ev({ t: 'bond', uid, p, mats: picks.slice() });
  const fromField = picks.filter((u) => onField(s, u));
  const matTrig = [];
  if (toDeck) {
    // Lament: the materials are shuffled into their owners' decks (Forge units into the Forge).
    log(s, `The materials are shuffled into the deck.`);
    for (const u of picks) { if (!s.cards[u]) continue; place(s, u, 'deck'); yield ev({ t: 'toDeck', uid: u, p: s.cards[u] ? s.cards[u].owner : p }); }
    for (const q of [0, 1]) shuffle(s, P(s, q).deck);
  } else {
    yield* matsAway(s, p, picks);
    yield* toGrave(s, fromField, 'bond');
    for (const u of picks) if (s.cards[u] && s.cards[u].zone === 'grave') matTrig.push([u, s.cards[u].moved]);
  }
  const placed = s.winner == null && freeUnit(s, p) >= 0;
  if (placed) {
    place(s, uid, 'unit', { side: p });
    s.cards[uid].turnIn = s.turn;
    s.cards[uid].how = 'bond';
    s.cards[uid].mats = picks.slice();
    s.stats[p].summons++;
    noteSummon(s, p);
    yield ev({ t: 'summon', uid, p, how: 'bond' });
    yield* afterRuleSummon(s, p, uid);
  }
  // "When this card is used as Bond material" (from the hand, deck or field; not banished ones): after
  // the summon, each on a chain of its own, so it can be answered (Cinder Wisp negates a deck summon).
  for (const [u, moved] of matTrig) {
    if (s.winner != null) break;
    if (s.cards[u] && s.cards[u].zone === 'grave' && s.cards[u].moved === moved) yield* trigger(s, u, 'bondMat', { by: uid, p });
  }
  return placed;
}

// Ascend Summon: the unit replaces a matching face-up unit you control, which goes to the grave.
// Works from the hand (a main action) or the deck (some effects).
export function* ascendSummon(s, p, uid, { cancel = true } = {}) {
  const d = def(s, uid);
  const bases = ascendBases(s, p, uid);
  if (!bases.length) return false;
  const pick = yield {
    decide: 'choose', player: p, kind: 'ascend', source: uid, options: bases, min: 1, max: 1, cancel, ai: 'low',
    prompt: `Choose the unit ${d.name} Ascends from`,
  };
  if (!pick || !pick.length || !bases.includes(pick[0])) return false;
  const base = pick[0];
  const slot = s.cards[base].slot;
  // keepCharge: the Ascending unit takes over the Charge of the unit it replaces, plus 1 for that unit.
  const carried = d.keepCharge ? (s.cards[base].counters || 0) + 1 : 0;
  log(s, `${P(s, p).name}'s ${nameOf(s, base)} ascends into ${d.name}.`);
  yield ev({ t: 'ascend', uid, base, p });
  yield* toGrave(s, [base], 'ascend');
  if (s.winner != null) return false;
  const at = P(s, p).units[slot] == null ? slot : freeUnit(s, p);
  if (at < 0) return false;
  place(s, uid, 'unit', { side: p, slot: at });
  const c = s.cards[uid];
  c.turnIn = s.turn;
  c.how = 'ascend';
  if (carried) c.counters = carried;
  s.stats[p].summons++;
  noteSummon(s, p);
  s.stats[p].ascends++;
  yield ev({ t: 'summon', uid, p, how: 'ascend' });
  yield* afterRuleSummon(s, p, uid);
  return true;
}

// How many summons and activations each player has made this turn.
function noteSummon(s, p) { if (!s.tSum || s.tSum.turn !== s.turn) s.tSum = { turn: s.turn, n: [0, 0] }; s.tSum.n[p]++; }
function noteAct(s, p) { if (!s.tAct || s.tAct.turn !== s.turn) s.tAct = { turn: s.turn, n: [0, 0] }; s.tAct.n[p]++; }
export const summonsThisTurn = (s, p) => (s.tSum && s.tSum.turn === s.turn ? s.tSum.n[p] : 0);
export const actsThisTurn = (s, p) => (s.tAct && s.tAct.turn === s.turn ? s.tAct.n[p] : 0);

// ------------------------------------------------------------------ spells and traps
function* setBack(s, p, uid) {
  if (freeBack(s, p) < 0) return false;
  place(s, uid, 'back', { side: p, faceUp: false });
  s.cards[uid].setTurn = s.turn;
  log(s, `${P(s, p).name} sets a card.`);
  yield ev({ t: 'setBack', uid, p });
  return true;
}

const castFx = (d) => d.fx.findIndex((e) => e.kind === 'cast');

// Can this spell/trap be activated right now as a main action (from hand or set)?
export function canCast(s, p, uid, from) {
  const c = s.cards[uid], d = CARDS[c.id];
  const i = castFx(d);
  if (i < 0) return false;
  const e = d.fx[i];
  if (d.kind === 'trap') {
    if (from !== 'set' || (c.setTurn >= s.turn && !ruleActive(s, 'quickTraps', { p, d }))) return false;
  }
  if (d.kind === 'spell' && from === 'hand') {
    if (s.active !== p) return false;
    if (d.sub !== 'quick' && !(s.phase === 'main1' || s.phase === 'main2')) return false;
    if (d.sub === 'terrain') { /* each player has a terrain zone */ } else if (freeBack(s, p) < 0) return false;
  }
  if (d.kind === 'spell' && from === 'set') {
    if (d.sub === 'quick' && c.setTurn >= s.turn) return false;
    if (d.sub !== 'quick' && (s.active !== p || !(s.phase === 'main1' || s.phase === 'main2'))) return false;
  }
  // Traps and quick spells used as main actions must not need a specific trigger.
  if (e.when && e.when !== 'any' && !(s.active === p && e.when === 'main')) return false;
  if (limitHit(s, p, c, i, e)) return false;
  if (d.kind === 'spell' && ruleActive(s, 'spellLock', { p })) return false;
  if (d.kind === 'trap' && ruleActive(s, 'trapLock', { p })) return false;
  return effectReady(s, p, uid, e, null);
}

// Cards that add cards from the deck to the hand (for the 'noSearch' lock).
const SEARCH_RE = /\bfrom your deck to your hand\b|\badd (1|2|a)\b[^.\n]*\bfrom your deck\b|\bof your deck\b[^\n]*\bto your hand\b/i;

function effectReady(s, p, uid, e, event) {
  if ((turnLock(s, p, 'noSearch') || ruleActive(s, 'searchLock', { p })) && SEARCH_RE.test(CARDS[s.cards[uid].id].text || '')) return false;
  const ctx = makeCtx(s, p, uid, { event });
  if (e.cond && !e.cond(ctx)) return false;
  if (e.cost && !costPayable(s, p, uid, e.cost)) return false;
  if (e.target) {
    const opts = targetOptions(s, p, uid, e.target, ctx);
    if (opts.length < (e.target.min ?? e.target.count ?? 1)) return false;
  }
  return true;
}

function costPayable(s, p, uid, cost) {
  if (cost.discard && ownHand(s, p).filter((u) => u !== uid).length < cost.discard) return false;
  if (cost.lp && P(s, p).lp <= cost.lp) return false;
  if (cost.offer && unitsOf(s, p).filter((u) => u !== uid && !noMaterial(s, u) && (!cost.offer.filter || match(s, u, cost.offer.filter))).length < (cost.offer.count || 1)) return false;
  if (cost.banish && P(s, p).grave.filter((u) => u !== uid && (!cost.banish.filter || match(s, u, cost.banish.filter))).length < (cost.banish.count || 1)) return false;
  if (cost.counters && (s.cards[uid].counters || 0) < cost.counters) return false;
  if (cost.banishSelf && !banishable(s, uid)) return false;
  if (cost.banish && ruleActive(s, 'graveSeal')) return false;
  return true;
}

// Can this card leave for the banished zone? (Cards in graves cannot while a grave seal is up.)
export function banishable(s, uid) {
  const c = s.cards[uid];
  return !!c && c.zone !== 'banished' && !(c.zone === 'grave' && ruleActive(s, 'graveSeal'));
}

const MAIN_KINDS = new Set(['act', 'handAct', 'echo', 'beyond', 'backAct']);
const duelKey = (c, i) => `${c.id}:${i}`;
// Limits counted per player and per card name: `duelOnce` (once per duel) and `nameOnce`
// (once per turn for all copies of the card).
export const duelUsed = (s, p, c, i) => !!(P(s, p).duelUsed || {})[duelKey(c, i)];
// A safety net against endless loops (two hand traps answering each other forever): one player
// can use the same effect of the same card name at most LOOP_CAP times in a turn.
const LOOP_CAP = 20;
function limitHit(s, p, c, i, e) {
  const used = P(s, p).duelUsed || {};
  if (e.duelOnce && used[duelKey(c, i)]) return true;
  if (e.nameOnce && used['t:' + duelKey(c, i)] === s.turn) return true;
  const n = used['n:' + duelKey(c, i)];
  if (n && n.turn === s.turn && n.count >= LOOP_CAP) return true;
  return false;
}
function markLimits(s, p, c, i, e) {
  const used = (P(s, p).duelUsed ||= {});
  if (e.duelOnce) used[duelKey(c, i)] = true;
  if (e.nameOnce) used['t:' + duelKey(c, i)] = s.turn;
  const k = 'n:' + duelKey(c, i);
  if (!used[k] || used[k].turn !== s.turn) used[k] = { turn: s.turn, count: 0 };
  used[k].count++;
}

export function canEffect(s, p, uid, i) {
  const c = s.cards[uid], d = CARDS[c.id], e = d.fx[i];
  const key = 'fx' + i;
  if (c.used[key] === s.turn) return false;
  if (limitHit(s, p, c, i, e)) return false;
  if (isMuted(s, c) && isField(c.zone)) return false;
  if (e.kind === 'backAct' && c.zone !== 'back') return false;
  if (e.kind === 'act' && c.zone === 'back' && d.kind === 'unit') return false;
  if (MAIN_KINDS.has(e.kind) && !(s.active === p && (s.phase === 'main1' || s.phase === 'main2' || (e.battle && s.phase === 'battle')))) return false;
  if (e.kind === 'echo' && (c.zone !== 'grave' || ruleActive(s, 'graveSeal'))) return false;
  if (e.kind === 'beyond' && c.zone !== 'banished') return false;
  return effectReady(s, p, uid, e, null);
}

export function targetOptions(s, p, uid, spec, ctx) {
  const sides = spec.side === 'me' ? [p] : spec.side === 'opp' ? [1 - p] : [p, 1 - p];
  const zone = spec.zone || 'unit';
  const out = [];
  for (const side of sides) {
    const Pl = P(s, side);
    let pool = [];
    if (zone === 'unit' || zone === 'field') pool.push(...Pl.units.filter((u) => u != null));
    if (zone === 'back' || zone === 'field') pool.push(...Pl.back.filter((u) => u != null));
    if ((zone === 'field' || zone === 'back') && s.terrains[side] != null) pool.push(s.terrains[side]);
    if (zone === 'grave' && !ruleActive(s, 'graveSeal')) pool.push(...Pl.grave);
    if (zone === 'hand') pool.push(...ownHand(s, side));
    if (zone === 'banished') pool.push(...Pl.banished);
    for (const u of pool) {
      if (u === uid && !spec.self) continue;
      if (side !== p && isField(s.cards[u].zone) && hasKw(s, u, 'ward')) continue;
      if (spec.filter && !match(s, u, spec.filter)) continue;
      if (spec.test && !spec.test(ctx, u)) continue;
      out.push(u);
    }
  }
  return out;
}

// Choose costs and targets. Nothing changes until the activation is committed, so this can be cancelled.
export function* prepare(s, p, uid, e, { cancel = true, event = null } = {}) {
  const ctx = makeCtx(s, p, uid, { event });
  const prep = { targets: [], discard: [], offer: [], banish: [] };
  if (e.cost && e.cost.discard) {
    const opts = ownHand(s, p).filter((u) => u !== uid);
    const picks = yield { decide: 'choose', player: p, kind: 'cost', source: uid, prompt: `Discard ${e.cost.discard} to activate ${nameOf(s, uid)}`, options: opts, min: e.cost.discard, max: e.cost.discard, cancel, ai: 'low' };
    if (!picks) return null;
    prep.discard = picks;
  }
  if (e.cost && e.cost.offer) {
    const opts = unitsOf(s, p).filter((u) => u !== uid && !noMaterial(s, u) && (!e.cost.offer.filter || match(s, u, e.cost.offer.filter)));
    const n = e.cost.offer.count || 1;
    const picks = yield { decide: 'choose', player: p, kind: 'cost', source: uid, prompt: `Offer ${n} unit${n > 1 ? 's' : ''} for ${nameOf(s, uid)}`, options: opts, min: n, max: n, cancel, ai: 'low' };
    if (!picks) return null;
    prep.offer = picks;
  }
  if (e.cost && e.cost.banish) {
    const opts = P(s, p).grave.filter((u) => u !== uid && (!e.cost.banish.filter || match(s, u, e.cost.banish.filter)));
    const n = e.cost.banish.count || 1;
    const picks = yield { decide: 'choose', player: p, kind: 'cost', source: uid, prompt: `Banish ${n} card${n > 1 ? 's' : ''} from your grave for ${nameOf(s, uid)}`, options: opts, min: n, max: n, cancel, ai: 'low' };
    if (!picks) return null;
    prep.banish = picks;
  }
  if (e.target) {
    const opts = targetOptions(s, p, uid, e.target, ctx);
    const n = e.target.count || 1;
    const picks = yield {
      decide: 'choose', player: p, kind: 'target', source: uid, options: opts, min: e.target.min ?? n, max: n, cancel,
      ai: e.target.ai || 'high', prompt: e.target.prompt || `Choose a target for ${nameOf(s, uid)}`,
    };
    if (!picks) return null;
    prep.targets = picks.map((u) => [u, s.cards[u].moved]);
  }
  return prep;
}

function* payCosts(s, p, uid, e, prep) {
  if (prep.discard.length) for (const u of prep.discard) yield* discardCard(s, u);
  if (prep.offer.length) { yield ev({ t: 'offer', uids: prep.offer.slice() }); yield* toGrave(s, prep.offer, 'offer'); }
  if (prep.banish && prep.banish.length) yield* banish(s, prep.banish, p);
  if (e.cost && e.cost.lp) yield* loseLp(s, p, e.cost.lp);
  if (e.cost && e.cost.counters) yield* addCounters(s, uid, -e.cost.counters);
  if (e.cost && e.cost.banishSelf) yield* banish(s, [uid], p);
}

// Put an activation on the chain (costs paid, card face-up on the field).
export function* pushLink(s, p, uid, effIdx, prep, event) {
  const c = s.cards[uid], d = CARDS[c.id], e = d.fx[effIdx];
  if (e.kind === 'cast') {
    if (c.zone === 'hand') {
      if (d.sub === 'terrain') {
        if (s.terrains[p] != null) yield* toGrave(s, [s.terrains[p]], 'replaced');
        place(s, uid, 'terrain', { side: p });
      } else {
        place(s, uid, 'back', { side: p, faceUp: true });
      }
    } else {
      c.faceUp = true;
    }
    if (d.kind === 'spell') s.stats[p].spells++; else s.stats[p].traps++;
  } else if (e.kind === 'flash') {
    // Flash effects are used from the hand: the card is discarded to activate it.
    place(s, uid, 'grave');
    s.stats[p].flashes++;
    yield ev({ t: 'discard', uid, p, flash: true });
  } else if (e.kind === 'beaconQuick') {
    // A Beacon answers from the top of the deck: it is sent to the grave (snuffed) to activate.
    place(s, uid, 'grave');
    s.stats[p].flashes++;
    yield ev({ t: 'mill', p, uids: [uid], beacon: true });
  } else {
    // Ambush effects are used from the hand too, but the card stays there (it usually summons itself).
    // `repeat`: the effect can be used any number of times a turn (up to LOOP_CAP).
    if (!e.repeat) c.used['fx' + effIdx] = s.turn;
    if (e.kind === 'ambush') s.stats[p].flashes++;
  }
  markLimits(s, p, c, effIdx, e);
  noteAct(s, p);
  yield* payCosts(s, p, uid, e, prep);
  const link = { uid, id: c.id, eff: effIdx, player: p, targets: prep.targets, negated: false, event: event ? { ...event, link: undefined } : null };
  s.chain.push(link);
  log(s, `${P(s, p).name} activates ${d.name}.`);
  yield ev({ t: 'activate', uid, p, depth: s.chain.length, kind: e.kind });
  yield* broadcast(s, 'activate', { uid, player: p, kind: d.kind, sub: d.sub, eff: e.kind });
  // Riposte: the turn player's cards answer a Flash or Ambush used against them on their turn.
  if ((e.kind === 'flash' || e.kind === 'ambush') && s.active !== p && s.winner == null) yield* riposte(s, s.active, { uid, player: p, eff: e.kind, linkIndex: s.chain.length - 1 });
  return link;
}

// Riposte effects of player p's cards in the hand, on the field (face-up) and in the grave.
function* riposte(s, p, data) {
  const Pl = P(s, p);
  // Remember that p was answered by a Flash or Ambush this turn (cards ask "if your opponent has...").
  (s.ripostes ||= {})[p] = s.turn;
  const cards = [...ownHand(s, p), ...unitsOf(s, p), ...backOf(s, p).filter((u) => s.cards[u].faceUp), ...(s.terrains[p] != null ? [s.terrains[p]] : []), ...Pl.grave];
  for (const u of cards) {
    const c = s.cards[u];
    if (!c || (isField(c.zone) && isMuted(s, c))) continue;
    const d = CARDS[c.id];
    for (let i = 0; i < d.fx.length; i++) {
      if (d.fx[i].kind !== 'riposte') continue;
      if (!s.cards[u] || s.cards[u].moved !== c.moved) break;
      yield* runTrigger(s, p, u, i, { ...data, rzone: c.zone });
      if (s.winner != null) return;
    }
  }
  yield* broadcast(s, 'riposte', { ...data, player: p });
}

export function* activateCard(s, p, uid) {
  const d = def(s, uid);
  const i = castFx(d);
  const prep = yield* prepare(s, p, uid, d.fx[i]);
  if (!prep) return false;
  const link = yield* pushLink(s, p, uid, i, prep, null);
  yield* runChain(s, p, { t: 'activate', uid, player: p, kind: d.kind, sub: d.sub, linkIndex: s.chain.length - 1 });
  return !!link;
}

function* activateEffect(s, p, uid, i) {
  const d = def(s, uid);
  const prep = yield* prepare(s, p, uid, d.fx[i]);
  if (!prep) return false;
  yield* pushLink(s, p, uid, i, prep, null);
  yield* runChain(s, p, { t: 'activate', uid, player: p, kind: 'effect', linkIndex: s.chain.length - 1 });
  return true;
}

// What can player p chain right now, in answer to `event`?
export function responseOptions(s, p, event) {
  if (s.chain.length >= 8) return [];
  // 'silenced': this player cannot activate cards or effects in answer for the rest of the turn.
  if (turnLock(s, p, 'silenced')) return [];
  const out = [];
  const consider = (uid, from) => {
    const c = s.cards[uid], d = CARDS[c.id];
    const i = castFx(d);
    if (i < 0) return;
    const e = d.fx[i];
    if (d.kind === 'spell' && d.sub !== 'quick') return;
    if (from === 'set' && c.setTurn >= s.turn && !(d.kind === 'trap' && ruleActive(s, 'quickTraps', { p, d }))) return;
    if (from === 'hand' && (s.active !== p || freeBack(s, p) < 0)) return;
    if (d.kind === 'spell' && ruleActive(s, 'spellLock', { p })) return;
    if (d.kind === 'trap' && ruleActive(s, 'trapLock', { p })) return;
    if (limitHit(s, p, c, i, e)) return;
    if (!timingOk(s, p, e, event)) return;
    if (!effectReady(s, p, uid, e, event)) return;
    out.push({ uid, eff: i });
  };
  for (const uid of backOf(s, p)) if (!s.cards[uid].faceUp) consider(uid, 'set');
  for (const uid of ownHand(s, p)) if (def(s, uid).kind === 'spell' && def(s, uid).sub === 'quick') consider(uid, 'hand');
  // Quick effects of units kept in the back row, and Forge units that can summon themselves in answer.
  const quick = (uid, kinds) => {
    const c = s.cards[uid], d = def(s, uid);
    for (let i = 0; i < d.fx.length; i++) {
      const e = d.fx[i];
      if (!kinds.includes(e.kind)) continue;
      if (c.used['fx' + i] === s.turn || limitHit(s, p, c, i, e)) continue;
      if (!timingOk(s, p, e, event) || !effectReady(s, p, uid, e, event)) continue;
      out.push({ uid, eff: i });
    }
  };
  for (const uid of backOf(s, p)) if (s.cards[uid].faceUp && !isMuted(s, s.cards[uid])) quick(uid, ['backQuick']);
  // Quick effects of face-up units on the field (once per turn each).
  for (const uid of unitsOf(s, p)) if (s.cards[uid].faceUp && !isMuted(s, s.cards[uid])) quick(uid, ['fieldQuick']);
  for (const uid of P(s, p).forge) if (!summonLocked(s, p, uid, 'forge')) quick(uid, ['forgeAmbush']);
  // A Beacon on top of the deck can answer too.
  const top = beaconTop(s, p);
  if (top != null) quick(top, ['beaconQuick']);
  // Flash and Ambush: effects of cards in the hand that answer the opponent's moves.
  for (const uid of ownHand(s, p)) {
    const c = s.cards[uid], d = def(s, uid);
    for (let i = 0; i < d.fx.length; i++) {
      const e = d.fx[i];
      if (e.kind !== 'flash' && e.kind !== 'ambush') continue;
      if (c.used['fx' + i] === s.turn || limitHit(s, p, c, i, e)) continue;
      if (!timingOk(s, p, e, event) || !effectReady(s, p, uid, e, event)) continue;
      out.push({ uid, eff: i });
    }
  }
  return out;
}

function timingOk(s, p, e, event) {
  const w = e.when || 'any';
  if (w === 'any') return true;
  if (w === 'main') return false;
  if (!event) return false;
  if (w === 'attack') return event.t === 'attack' && event.player !== p;
  if (w === 'summon') return event.t === 'summon' && event.player !== p;
  if (w === 'spell') return event.t === 'activate' && event.player !== p && event.kind === 'spell';
  if (w === 'activate') return event.t === 'activate' && event.player !== p;
  if (w === 'effect') return event.t === 'activate' && event.player !== p && event.kind !== 'spell' && event.kind !== 'trap';
  if (w === 'trap') return event.t === 'activate' && event.player !== p && event.kind === 'trap';
  if (w === 'end') return event.t === 'end';
  return false;
}

// Build a chain: players alternate the chance to respond until both pass, then it resolves last-in first-out.
// Phase changes, as in the card game: the turn player always acts first in a phase. When they move
// on (after the Draw Phase draw, and when they leave Main Phase 1, the Battle Phase or Main Phase 2),
// the opponent may use a fast effect that fits the moment: a hand trap, a Quick Spell, a set Trap or a
// Quick effect. If they do, the chain resolves and the turn player acts again in the same phase.
// Returns whether anything was used. A phase reopens at most PHASE_WINDOWS times.
const PHASE_WINDOWS = 4;
function* phaseWindow(s, p) {
  if (s.winner != null) return false;
  const used = yield* runChain(s, p, { t: 'phase', phase: s.phase, player: p }, { opening: true });
  if (used) yield* hpCheck(s);
  return used && s.winner == null;
}

export function* runChain(s, starter, event, { opening = false } = {}) {
  let responder = 1 - starter, passes = 0, last = event, used = false;
  s.window = event;
  while (passes < 2 && s.winner == null) {
    const opts = responseOptions(s, responder, last);
    let ans = null;
    if (opts.length) {
      ans = yield { decide: 'respond', player: responder, options: opts, event: last, chain: s.chain.map((l) => ({ uid: l.uid, player: l.player })) };
    }
    if (ans) {
      const d = def(s, ans.uid);
      const prep = yield* prepare(s, responder, ans.uid, d.fx[ans.eff], { cancel: true, event: last });
      if (prep) {
        yield* pushLink(s, responder, ans.uid, ans.eff, prep, last);
        used = true;
        last = { t: 'activate', uid: ans.uid, player: responder, kind: d.kind, sub: d.sub, linkIndex: s.chain.length - 1, base: event };
        passes = 0;
        responder = 1 - responder;
        continue;
      }
    }
    passes++;
    // A phase-change window is the opponent's: it closes when they pass with nothing on the chain.
    if (opening && !s.chain.length) break;
    responder = 1 - responder;
  }
  s.window = null;
  yield* resolveChain(s);
  if (!s.chain.length) yield* summonWindows(s);
  return used;
}

// Response windows for Special Summons made while a chain was resolving ("when your opponent
// summons" cards can answer them, as in Master Duel, once the summon has finished).
export function* summonWindows(s) {
  for (let guard = 0; guard < 20 && s.pendingSummons && s.pendingSummons.length && s.winner == null; guard++) {
    const { uid, p, moved } = s.pendingSummons.shift();
    const c = s.cards[uid];
    if (!c || c.zone !== 'unit' || !c.faceUp || c.moved !== moved) continue;
    yield* runChain(s, p, { t: 'summon', uid, player: p, special: true });
  }
  yield* pendingTriggers(s);
}

export function* resolveChain(s) {
  while (s.chain.length && s.winner == null) {
    const link = s.chain.pop();
    const c = s.cards[link.uid];
    const d = CARDS[link.id];
    const e = d.fx[link.eff];
    yield ev({ t: 'resolve', uid: link.uid, negated: link.negated });
    if (!link.negated) {
      const targets = link.targets.filter(([u, m]) => s.cards[u] && s.cards[u].moved === m).map(([u]) => u);
      const ctx = makeCtx(s, link.player, link.uid, { ...(link.extra || {}), targets, link, event: link.event, allTargets: link.targets.length });
      // While an effect resolves, summons it makes get their response window after the chain.
      s.resolving = (s.resolving || 0) + 1;
      try { if (e.run) yield* e.run(ctx); } finally { s.resolving--; }
      if (s.winner == null) yield* broadcast(s, 'resolved', { uid: link.uid, player: link.player, kind: d.kind, sub: d.sub, eff: e.kind });
    } else {
      log(s, `${d.name} is negated.`);
    }
    // Spells and traps that are done go to the grave.
    if (c && s.cards[link.uid] && e.kind === 'cast' && (c.zone === 'back' || c.zone === 'terrain')) {
      let keep;
      if (link.negated) keep = false;
      else if (d.sub === 'equip' || e.attach) keep = c.attach != null && onField(s, c.attach);
      else keep = d.sub === 'cont' || d.sub === 'terrain';
      if (!keep) yield* toGrave(s, [link.uid], 'resolved');
    }
  }
  if (!s.chain.length && s.winner == null) yield* hpCheck(s);
}

// ================================================================== battle
function* battlePhase(s, p) {
  let windows = 0;
  for (let guard = 0; guard < 60 && s.winner == null; guard++) {
    if (s.endBattle === s.turn) return 'main2';
    const attacks = attackOptions(s, p);
    // Traps, Quick Spells, and unit Acts marked `battle` (usable in the Battle Phase).
    const actions = mainActions(s, p).filter((a) => (a.type === 'activate' && (def(s, a.uid).kind === 'trap' || def(s, a.uid).sub === 'quick')) || (a.type === 'act' && def(s, a.uid).fx[a.eff] && def(s, a.uid).fx[a.eff].battle));
    for (const uid of P(s, p).hand) {
      const d = def(s, uid);
      if (d.kind === 'spell' && d.sub === 'quick' && canCast(s, p, uid, 'hand')) actions.push({ type: 'cast', uid });
    }
    const a = yield { decide: 'battle', player: p, attacks, actions };
    if (!a || a.type === 'main2' || a.type === 'end') {
      if (windows < PHASE_WINDOWS && (yield* phaseWindow(s, p))) { windows++; continue; }
      return a && a.type === 'end' ? 'end' : 'main2';
    }
    if (a.type === 'attack') yield* attack(s, p, a.uid, a.target ?? null);
    else if (a.type === 'activate' || a.type === 'cast') yield* activateCard(s, p, a.uid);
    else if (a.type === 'act') yield* doAction(s, p, a);
    yield* hpCheck(s);
    yield* summonWindows(s);
  }
  return 'main2';
}

export function maxAttacks(s, uid) { return hasKw(s, uid, 'twin') ? 2 : 1; }

export function canAttack(s, uid) {
  const c = s.cards[uid];
  if (!c || c.zone !== 'unit' || !c.faceUp || c.pos !== 'atk') return false;
  if (s.turn <= 1) return false;
  if (c.attacks >= maxAttacks(s, uid)) return false;
  if (restricted(s, uid, 'noAttack')) return false;
  return true;
}

// What a unit of player p may attack right now: target units (Guard and Veil applied) and whether
// it may attack directly (no units there, or Swift).
export function attackTargets(s, p, uid) {
  const opps = unitsOf(s, 1 - p);
  // Veil: cannot be attacked while its controller has a unit without Veil.
  let open = opps.filter((u) => !(s.cards[u].faceUp && hasKw(s, u, 'veil')));
  if (!open.length) open = opps;
  const guards = open.filter((u) => s.cards[u].faceUp && hasKw(s, u, 'guard'));
  const targets = guards.length ? guards : open;
  // Unblockable: Guard units do not stop this unit attacking directly (it still needs Swift or an empty field).
  const direct = (!guards.length || hasKw(s, uid, 'unblockable')) && (opps.length === 0 || hasKw(s, uid, 'swift'));
  return { targets: targets.slice(), direct };
}

export function attackOptions(s, p) {
  const out = [];
  for (const uid of unitsOf(s, p)) {
    if (!canAttack(s, uid)) continue;
    const { targets, direct } = attackTargets(s, p, uid);
    if (targets.length || direct) out.push({ uid, targets, direct });
  }
  return out;
}

export function* attack(s, p, a, t, replays = 0) {
  const A = s.cards[a];
  A.attacks++;
  s.stats[p].attacks++;
  const defenders = unitsOf(s, 1 - p).length;
  s.battle = { a, t, negated: false, endBattle: false, defenders };
  log(s, t == null ? `${nameOf(s, a)} attacks directly!` : `${nameOf(s, a)} attacks ${s.cards[t].faceUp ? nameOf(s, t) : 'a face-down unit'}.`);
  yield ev({ t: 'attack', a, d: t, p });
  yield* runChain(s, p, { t: 'attack', uid: a, target: t, player: p });
  const B = s.battle;
  s.battle = null;
  if (s.winner != null) return;
  // Strike: the attacker's own "when this unit attacks" effects, once the attack was not stopped.
  if (!B.negated && onField(s, a) && s.cards[a].side === p) {
    yield* trigger(s, a, 'strike', { target: t });
    if (s.winner != null) return;
  }
  yield* finishAttack(s, p, a, t, B, defenders, replays);
}

// After the attack's response window: stop if it was negated or the attacker can no longer attack
// (Frozen, or barred by an effect); replay if the number of units on the defending side changed (a
// unit was summoned, or one left); otherwise on to damage.
export function* finishAttack(s, p, a, t, B, defenders, replays = 0) {
  if (B.negated) {
    if (B.endBattle) s.endBattle = s.turn;
    yield ev({ t: 'attackStopped', a, endBattle: B.endBattle });
    return;
  }
  if (!onField(s, a) || !s.cards[a].faceUp || s.cards[a].pos !== 'atk' || s.cards[a].side !== p) return;
  if (restricted(s, a, 'noAttack')) {
    log(s, `${nameOf(s, a)} can no longer attack: the attack stops.`);
    yield ev({ t: 'attackStopped', a, endBattle: false });
    return;
  }
  if (unitsOf(s, 1 - p).length !== defenders && replays < 3) {
    // Replay: the attacker chooses a new target (directly only if allowed now) or calls the attack
    // off, in which case the unit may still attack later this Battle Phase.
    const { targets, direct } = attackTargets(s, p, a);
    log(s, `The number of units changed: ${nameOf(s, a)} may choose a new target.`);
    yield ev({ t: 'replay', a, p });
    const pick = targets.length || direct
      ? yield { decide: 'replay', player: p, uid: a, targets, direct, prompt: `${nameOf(s, a)}: choose a new target, or call off the attack` }
      : null;
    s.cards[a].attacks--;
    s.stats[p].attacks--;
    if (pick == null || (pick === 'direct' && !direct) || (pick !== 'direct' && !targets.includes(pick))) {
      log(s, `${nameOf(s, a)} does not attack.`);
      yield ev({ t: 'attackStopped', a, endBattle: false });
      return;
    }
    yield* attack(s, p, a, pick === 'direct' ? null : pick, replays + 1);
    return;
  }
  if (t != null && (!onField(s, t) || s.cards[t].side === p || s.cards[t].zone !== 'unit')) return;
  yield* damageStep(s, p, a, t);
}

export function* damageStep(s, p, a, t) {
  s.dmgStep = { a, t };
  yield* damageStepInner(s, p, a, t);
  s.dmgStep = null;
}

// Units battle by trading blows: each deals damage equal to its ATK to the other's HP (Pierce:
// double). The controller of the unit with less ATK takes the difference as battle damage. A unit
// left at 0 HP is destroyed by battle.
function* damageStepInner(s, p, a, t) {
  if (t == null) {
    const dmg = atkOf(s, a);
    yield ev({ t: 'battle', a, d: null, av: dmg });
    if (dmg > 0) {
      yield* dealDamage(s, 1 - p, dmg, { battle: true, src: a });
      if (s.winner == null && hasKw(s, a, 'drain')) yield* heal(s, p, dmg);
      if (s.winner == null) yield* trigger(s, a, 'hit', { dmg });
    }
    return;
  }
  const av = atkOf(s, a), tv = atkOf(s, t);
  const toT = hasKw(s, a, 'pierce') ? av * 2 : av;
  const toA = hasKw(s, t, 'pierce') ? tv * 2 : tv;
  let dmgTo = null, dmg = 0;
  if (av > tv) { dmgTo = 1 - p; dmg = av - tv; } else if (av < tv) { dmgTo = p; dmg = tv - av; }
  yield ev({ t: 'battle', a, d: t, av, tv, toA, toT });
  yield* hurtUnits(s, [[t, toT], [a, toA]], { battle: true });
  // reflect: a unit that, when attacked, deals the attacker's ATK to the attacker's controller.
  if (CARDS[s.cards[t].id].reflect && !isMuted(s, s.cards[t]) && av > 0) { yield* dealDamage(s, p, av, { src: t }); if (s.winner != null) return; }
  if (dmg > 0) {
    yield* dealDamage(s, dmgTo, dmg, { battle: true, src: dmgTo === 1 - p ? a : t });
    if (s.winner != null) return;
    // Drain: battle damage this unit deals is also gained as LP.
    const dealer = dmgTo === 1 - p ? a : t;
    if (onField(s, dealer) && hasKw(s, dealer, 'drain')) yield* heal(s, 1 - dmgTo, dmg);
    if (dmgTo === 1 - p) { if (onField(s, a)) yield* trigger(s, a, 'hit', { dmg }); } else if (onField(s, t)) yield* trigger(s, t, 'hit', { dmg });
    if (s.winner != null) return;
  }
  const dead = yield* hpCheck(s, [t, a], 'battle');
  if (dead.includes(t) && onField(s, a)) yield* trigger(s, a, 'kill', { victim: t });
  if (dead.includes(a) && onField(s, t)) yield* trigger(s, t, 'kill', { victim: a });
  // Scar: a unit that took battle damage and is still on the field.
  for (const [u, n, foe] of [[t, toT, a], [a, toA, t]]) {
    if (s.winner != null) return;
    if (n > 0 && s.cards[u] && s.cards[u].zone === 'unit' && !dead.includes(u)) yield* trigger(s, u, 'scar', { dmg: n, foe });
  }
}

// Damage to units' HP (from battle or an effect). Units at 0 HP are not destroyed here: hpCheck does that.
export function* hurtUnits(s, pairs, { battle = false } = {}) {
  const out = [];
  for (const [u, raw] of pairs) {
    const c = s.cards[u];
    const n = Math.round(raw || 0);
    if (!c || c.zone !== 'unit' || n <= 0) continue;
    c.dmg = (c.dmg || 0) + n;
    log(s, `${nameOf(s, u)} takes ${n} damage (${hpOf(s, u)} HP left).`);
    yield ev({ t: 'hurt', uid: u, n, hp: hpOf(s, u), battle });
    out.push(u);
  }
  return out;
}

// Restore HP: damage taken is removed (HP never goes above the unit's maximum).
export function* mendUnits(s, uids, n = Infinity) {
  for (const u of uids) {
    const c = s.cards[u];
    if (!c || c.zone !== 'unit' || !c.dmg) continue;
    const back = Math.min(c.dmg, n);
    c.dmg -= back;
    log(s, `${nameOf(s, u)} recovers ${back} HP.`);
    yield ev({ t: 'mend', uid: u, n: back, hp: hpOf(s, u) });
  }
}

// Five different Sealed pieces (`piece` cards) in one hand win the duel.
function sealedCheck(s) {
  for (const p of [s.active, 1 - s.active]) {
    const ids = new Set(P(s, p).hand.map((u) => s.cards[u].id).filter((id) => CARDS[id].piece));
    if (ids.size >= 5) { log(s, `${P(s, p).name} holds all five Sealed pieces!`); lose(s, 1 - p, 'sealed'); return; }
  }
}

// Units at 0 HP are destroyed (all units, or just `uids`). One that cannot be destroyed this way
// (Sturdy, "cannot be destroyed by battle"...) holds on with 1 HP. Returns the units destroyed.
export function* hpCheck(s, uids = null, reason = 'effect') {
  if (s.winner != null) return [];
  sealedCheck(s);
  if (s.winner != null) return [];
  const pool = uids || [...unitsOf(s, 0), ...unitsOf(s, 1)];
  const list = pool.filter((u) => s.cards[u] && s.cards[u].zone === 'unit' && hpOf(s, u) <= 0);
  if (!list.length) return [];
  yield* destroy(s, list, reason, null);
  for (const u of list) {
    const c = s.cards[u];
    if (c && c.zone === 'unit' && hpOf(s, u) <= 0) { const m = maxHpOf(s, u); if (m > 0) c.dmg = m - 1; }
  }
  return list.filter((u) => !s.cards[u] || s.cards[u].zone !== 'unit');
}

// ================================================================== damage, destruction, movement
export function* dealDamage(s, p, n, { battle = false, src = null } = {}) {
  if (n > 0 && ((battle && turnLock(s, p, 'noBattleDamage')) || (!battle && turnLock(s, p, 'noBurn')))) { log(s, `${P(s, p).name} takes no damage.`); yield ev({ t: 'note', text: 'No damage' }); return; }
  if (n > 0 && ruleActive(s, 'shield', { p, n, battle })) { log(s, `${P(s, p).name} takes no damage.`); yield ev({ t: 'note', text: 'No damage' }); return; }
  n = Math.max(0, Math.round(n));
  if (!n || s.winner != null) return;
  const Pl = P(s, p);
  Pl.lp = Math.max(0, Pl.lp - n);
  const st = s.stats[1 - p];
  st.damage += n;
  if (!battle) st.burn = (st.burn || 0) + n;
  st.maxHit = Math.max(st.maxHit || 0, n);
  if (st.dmgTurn !== s.turn) { st.dmgTurn = s.turn; st.turnDmg = 0; }
  st.turnDmg += n;
  st.maxTurn = Math.max(st.maxTurn || 0, st.turnDmg);
  log(s, `${Pl.name} takes ${n} damage.`);
  yield ev({ t: 'damage', p, n, battle, src });
  if (Pl.lp <= 0) lose(s, p);
}

export function* loseLp(s, p, n) {
  const Pl = P(s, p);
  Pl.lp = Math.max(0, Pl.lp - n);
  yield ev({ t: 'damage', p, n, cost: true });
  if (Pl.lp <= 0) lose(s, p);
}

export function* heal(s, p, n) {
  if (n <= 0) return;
  P(s, p).lp += n;
  log(s, `${P(s, p).name} gains ${n} LP.`);
  yield ev({ t: 'heal', p, n });
}

function protectedFrom(s, uid, reason) {
  const c = s.cards[uid];
  if (c.flags.safe === s.turn) return true;
  if (reason === 'battle') {
    if (restricted(s, uid, 'battleSafe')) return true;
    if (hasKw(s, uid, 'sturdy') && c.used.sturdy !== s.turn) { c.used.sturdy = s.turn; return true; }
  }
  if (reason === 'effect' && restricted(s, uid, 'effectSafe')) return true;
  return false;
}

export function* destroy(s, uids, reason = 'effect', by = null) {
  const list = [];
  for (const u of uids) {
    if (!onField(s, u) || list.includes(u)) continue;
    if (protectedFrom(s, u, reason)) { yield ev({ t: 'shielded', uid: u }); continue; }
    list.push(u);
  }
  if (!list.length) return [];
  for (const u of list) {
    const c = s.cards[u];
    if (CARDS[c.id].kind === 'unit') s.stats[1 - c.side].destroyed++;
    log(s, `${nameOf(s, u)} is destroyed.`);
  }
  yield ev({ t: 'destroy', uids: list.slice(), reason });
  return yield* toGrave(s, list, reason === 'battle' ? 'battle' : 'destroy', true);
}

// Send field cards to the grave, detaching anything that depended on them, then run Fall effects.
// While an `exile` rule is up, units are banished instead (and do not Fall).
export function* toGrave(s, uids, reason = 'effect', silent = false) {
  const gone = [], exiled = [];
  const turnExile = !!(s.turnRules && s.turnRules.exile === s.turn);
  // exile(s, src, { side }): a rule may banish only one player's units.
  const exiled_ = (c) => turnExile || ruleActive(s, 'exile', { side: c.side, uid: c.uid });
  for (const u of uids) {
    const c = s.cards[u];
    if (!c) continue;
    const wasField = isField(c.zone);
    if (wasField && !c.token && ((c.zone === 'unit' && exiled_(c)) || exiledAll(s, u))) { exiled.push(u); continue; }
    const side = c.side, zone = c.zone, slot = c.slot;
    const isToken = c.token;
    if (!silent) yield ev({ t: 'toGrave', uid: u, from: zone, reason });
    const attach = c.attach;
    place(s, u, 'grave');
    if (wasField) gone.push({ uid: u, side, zone, slot, token: isToken, attach });
  }
  if (exiled.length) yield* banish(s, exiled, null);
  // Equips and binding traps fall away with their unit.
  const dependants = fieldCards(s).filter((u) => s.cards[u].attach != null && gone.some((g) => g.uid === s.cards[u].attach));
  if (dependants.length) yield* toGrave(s, dependants, 'detached');
  for (const g of gone) {
    if (g.token || !s.cards[g.uid]) continue;
    if (g.zone === 'unit') yield* trigger(s, g.uid, 'fall', { reason, side: g.side });
    else yield* trigger(s, g.uid, 'leave', { reason, side: g.side, attach: g.attach });
  }
  for (const g of gone) if (g.zone === 'unit') yield* broadcast(s, 'fall', { uid: g.uid, side: g.side, reason });
  return [...gone.map((g) => g.uid), ...exiled];
}

export function* bounce(s, uids) {
  const gone = [];
  for (const u of uids) {
    if (!onField(s, u)) continue;
    const c = s.cards[u];
    log(s, `${nameOf(s, u)} returns to the hand.`);
    yield ev({ t: 'bounce', uid: u, from: c.zone });
    gone.push(u);
    const side = c.side;
    place(s, u, 'hand');
    if (s.cards[u] && s.cards[u].zone === 'forge') yield* trigger(s, u, 'reforge', { side });
    else if (s.cards[u] && s.cards[u].zone === 'hand') yield* trigger(s, u, 'returned', { side });
  }
  const dependants = fieldCards(s).filter((u) => s.cards[u].attach != null && gone.includes(s.cards[u].attach));
  if (dependants.length) yield* toGrave(s, dependants, 'detached');
}

// Banish: removed from play into the banished zone (not the grave, so no Fall effects).
// o.fd: banished face-down (it cannot be used while there, and has no "when banished" effect).
export function* banish(s, uids, by = null, o = {}) {
  const gone = [], all = [];
  for (const u of uids) {
    const c = s.cards[u];
    if (!c || c.zone === 'banished' || c.zone === 'limbo') continue;
    if (c.zone === 'grave' && ruleActive(s, 'graveSeal')) continue;
    const from = c.zone, owner = c.owner;
    log(s, `${nameOf(s, u)} is banished${o.fd ? ' face-down' : ''}.`);
    yield ev({ t: 'banish', uid: u, from, p: owner, fd: !!o.fd });
    if (by != null) s.stats[by].banishes++;
    const wasField = isField(from);
    if (place(s, u, 'banished')) {
      if (o.fd) { c.faceUp = false; c.flags.fd = true; }
      all.push({ uid: u, from, side: owner, fd: !!o.fd, by });
    }
    if (wasField) gone.push(u);
  }
  const dependants = fieldCards(s).filter((u) => s.cards[u].attach != null && gone.includes(s.cards[u].attach));
  if (dependants.length) yield* toGrave(s, dependants, 'detached');
  // "When this card is banished" effects, then cards that watch for banishing.
  for (const b of all) if (!b.fd && s.cards[b.uid] && s.cards[b.uid].zone === 'banished') yield* trigger(s, b.uid, 'vanish', { from: b.from, side: b.side });
  for (const b of all) yield* broadcast(s, 'banish', b);
  return gone;
}

// Charge counters on a field card. Negative n removes them.
export function* addCounters(s, uid, n) {
  const c = s.cards[uid];
  if (!c || !isField(c.zone) || !n) return 0;
  const before = c.counters || 0;
  c.counters = Math.max(0, before + n);
  const diff = c.counters - before;
  if (diff) yield ev({ t: 'counter', uid, n: diff, total: c.counters });
  return diff;
}

export function* freezeUnits(s, uids, by = null) {
  for (const u of uids) {
    const c = s.cards[u];
    if (!c || c.zone !== 'unit') continue;
    // Until the end of its controller's next turn.
    c.flags.frozen = c.side === s.active ? s.turn + 2 : s.turn + 1;
    if (by != null) s.stats[by].freezes++;
    log(s, `${nameOf(s, u)} is frozen.`);
    yield ev({ t: 'freeze', uid: u });
  }
}

export function* mill(s, p, n) {
  const deck = P(s, p).deck;
  const top = deck.slice(-Math.max(0, n)).reverse();
  const ex = top.filter((u) => exiledAll(s, u));
  const out = [];
  for (const u of top) if (!ex.includes(u)) { place(s, u, 'grave'); out.push(u); }
  if (out.length) { log(s, `${P(s, p).name} sends ${out.length} card${out.length > 1 ? 's' : ''} from the deck to the grave.`); yield ev({ t: 'mill', p, uids: out }); }
  if (ex.length) yield* banish(s, ex, null);
  for (const u of out) yield* trigger(s, u, 'buried', { from: 'deck' });
  return out;
}

// While a face-up card's `exileAll(s, src, { side, uid })` rule covers a card, it is banished
// instead of going to the grave from anywhere (the field, the hand or the deck).
function exiledAll(s, u) {
  const c = s.cards[u];
  return !!c && !c.token && ruleActive(s, 'exileAll', { side: c.owner, uid: u });
}

export function* discardCard(s, uid) {
  const c = s.cards[uid];
  if (!c || c.zone !== 'hand') return;
  log(s, `${P(s, c.owner).name} discards ${nameOf(s, uid)}.`);
  if (exiledAll(s, uid)) { yield* banish(s, [uid], null); return; }
  place(s, uid, 'grave');
  yield ev({ t: 'discard', uid, p: c.owner });
  yield* trigger(s, uid, 'buried', { from: 'hand' });
}

// Deck -> grave by choice (not milling from the top).
export function* buryFromDeck(s, p, uids) {
  for (const u of uids) {
    if (!s.cards[u] || s.cards[u].zone !== 'deck') continue;
    if (exiledAll(s, u)) { yield* banish(s, [u], null); continue; }
    place(s, u, 'grave');
    log(s, `${P(s, p).name} sends ${nameOf(s, u)} from the deck to the grave.`);
    yield ev({ t: 'mill', p, uids: [u] });
  }
  for (const u of uids) if (s.cards[u] && s.cards[u].zone === 'grave') yield* trigger(s, u, 'buried', { from: 'deck' });
}

// Can player p summon this card from where it is now?
export function canSpecial(s, p, uid, o = {}) {
  const c = s.cards[uid];
  if (!c || (isField(c.zone) && c.zone !== 'back') || (c.zone === 'forge' && !o.forge) || freeUnit(s, p) < 0) return false;
  // A card banished face-down cannot be used.
  if (c.zone === 'banished' && c.flags.fd) return false;
  const d = CARDS[c.id];
  if (c.zone === 'back' && d.kind !== 'unit') return false;
  if (d.summonCond && !d.summonCond(s, p)) return false;
  if (turnLock(s, p, 'noSpecial') || turnLock(s, p, 'noSummon') || (c.zone === 'deck' && turnLock(s, p, 'noDeckSummon')) || (c.zone === 'grave' && turnLock(s, p, 'noGraveSummon'))) return false;
  if (c.zone === 'grave' && ruleActive(s, 'graveSeal')) return false;
  return !summonLocked(s, p, uid, c.zone);
}

const FROM_STAT = { deck: 'fromDeck', grave: 'fromGrave', banished: 'fromBanished', hand: 'fromHand' };

// `until`: at the end of this turn the unit is banished / destroyed / returned to the hand.
// `mute`: its effects are negated while it stays on the field.
// `forge`: summoned straight from the Forge (no materials). `slot`: the unit zone it goes to, if open.
export function* specialSummon(s, p, uid, { arrive = true, until = null, mute = false, forge = false, slot = null } = {}) {
  if (!canSpecial(s, p, uid, { forge })) return false;
  const c = s.cards[uid];
  const from = c.zone;
  const at = slot != null && P(s, p).units[slot] == null && !slotLocked(s, p, 'unit', slot) ? slot : undefined;
  place(s, uid, 'unit', { side: p, slot: at });
  c.turnIn = s.turn;
  c.how = 'special';
  c.flags.from = from;
  if (until) c.flags.until = { fate: until, turn: s.turn };
  if (mute) c.flags.mute = true;
  s.stats[p].summons++;
  noteSummon(s, p);
  if (FROM_STAT[from]) s.stats[p][FROM_STAT[from]]++;
  if (from === 'deck') shuffle(s, P(s, c.owner).deck);
  log(s, `${P(s, p).name} special summons ${nameOf(s, uid)}${from === 'unit' ? '' : ` from the ${from === 'banished' ? 'banished zone' : from === 'back' ? 'back row' : from}`}.`);
  yield ev({ t: 'summon', uid, p, how: 'special', from });
  if (arrive) yield* afterSummon(s, p, uid, false);
  // Once whatever summoned it has fully resolved, the opponent may respond to the summon.
  if (s.cards[uid]) (s.pendingSummons ||= []).push({ uid, p, moved: s.cards[uid].moved });
  return true;
}

// Phase out: banish units now; they return to their controller's field at the end of this turn.
export function* phaseOut(s, uids, by = null) {
  const list = uids.filter((u) => s.cards[u] && s.cards[u].zone === 'unit' && !s.cards[u].token);
  const back = list.map((u) => ({ uid: u, side: s.cards[u].side }));
  // Tokens cannot come back, so they are simply banished.
  const tokens = uids.filter((u) => s.cards[u] && s.cards[u].zone === 'unit' && s.cards[u].token);
  yield* banish(s, [...list, ...tokens], by);
  for (const r of back) {
    const c = s.cards[r.uid];
    if (c && c.zone === 'banished') (s.returns ||= []).push({ ...r, turn: s.turn, moved: c.moved });
  }
}

// Units summoned with `until` leave at the end of the turn they arrived; phased-out units come back.
export function* endOfTurnFates(s) {
  if (s.returns && s.returns.length) {
    const due = s.returns.filter((r) => r.turn <= s.turn);
    s.returns = s.returns.filter((r) => r.turn > s.turn);
    for (const r of due) {
      const c = s.cards[r.uid];
      if (!c || c.zone !== 'banished' || c.moved !== r.moved) continue;
      log(s, `${nameOf(s, r.uid)} returns from the banished zone.`);
      yield* specialSummon(s, r.side, r.uid);
      if (s.winner != null) return;
    }
  }
  for (const u of fieldCards(s)) {
    const c = s.cards[u];
    const f = c && c.zone === 'unit' && c.flags.until;
    if (!f || f.turn > s.turn) continue;
    if (f.fate === 'banish') yield* banish(s, [u], null);
    else if (f.fate === 'return') {
      // A unit taken until the end of the turn goes back to its owner's field (or their grave if it is full).
      c.flags.until = null;
      if (freeUnit(s, c.owner) >= 0) { place(s, u, 'unit', { side: c.owner }); log(s, `${nameOf(s, u)} returns to its owner.`); yield ev({ t: 'control', uid: u, p: c.owner }); }
      else yield* toGrave(s, [u], 'effect');
    } else if (f.fate === 'hand') yield* bounce(s, [u]);
    else if (f.fate === 'destroy') yield* destroy(s, [u], 'effect');
    else yield* toGrave(s, [u], 'effect');
    if (s.winner != null) return;
  }
}

export function* makeToken(s, p, id) {
  if (freeUnit(s, p) < 0 || summonLocked(s, p, null, 'token', id)) return null;
  const uid = newCard(s, id, p, 'limbo');
  s.cards[uid].token = true;
  place(s, uid, 'unit', { side: p });
  s.cards[uid].turnIn = s.turn;
  noteSummon(s, p);
  yield ev({ t: 'summon', uid, p, how: 'token' });
  return uid;
}

// ================================================================== triggers
export function* trigger(s, uid, kind, extra = {}) {
  const c = s.cards[uid];
  if (!c || s.winner != null) return;
  if (isMuted(s, c) && isField(c.zone)) return;
  const d = CARDS[c.id];
  for (let i = 0; i < d.fx.length; i++) {
    const e = d.fx[i];
    if (e.kind !== kind) continue;
    const me = (kind === 'fall' || kind === 'vanish') && extra.side != null ? extra.side : c.side;
    yield* runTrigger(s, me, uid, i, extra);
    if (s.winner != null) return;
  }
}

// Arrive effects are activated on the field: like an Act, each one goes on a chain of its own and
// the opponent may answer it (Snowball Ogre destroys the unit, Cinder Wisp negates a search...).
// One that comes up while a chain is open or resolving (a unit summoned by an effect) waits until
// that chain is done, then activates, as the summon's own response window does.
// Bond-material triggers ("when this card is used as Bond material") are activated from the grave
// the same way.
const CHAINED = new Set(['arrive']);
const GRAVE_CHAINED = new Set(['bondMat']);
const chainBusy = (s) => !!(s.chain.length || s.resolving || s.window);

function* runTrigger(s, me, uid, i, extra) {
  const c = s.cards[uid];
  if (!c) return;
  const d = CARDS[c.id];
  const e = d.fx[i];
  const chained = (CHAINED.has(e.kind) && c.zone === 'unit') || (GRAVE_CHAINED.has(e.kind) && c.zone === 'grave');
  if (chained && chainBusy(s)) {
    (s.pendingTriggers ||= []).push({ uid, me, i, extra, moved: c.moved, zone: c.zone });
    return;
  }
  const ctx = makeCtx(s, me, uid, { ...extra, eff: i });
  if (e.cond && !e.cond(ctx)) return;
  if (e.once && c.used['fx' + i] === s.turn) return;
  if (limitHit(s, me, c, i, e)) return;
  if (e.target) {
    const opts = targetOptions(s, me, uid, e.target, ctx);
    if (opts.length < (e.target.min ?? 1)) return;
    if (e.optional) {
      const yes = yield { decide: 'yesno', player: me, source: uid, prompt: `Use ${d.name}'s effect?`, ai: true };
      if (!yes) return;
    }
    const n = e.target.count || 1;
    const picks = yield {
      decide: 'choose', player: me, kind: 'target', source: uid, options: opts, min: Math.min(opts.length, e.target.min ?? n), max: Math.min(n, opts.length),
      ai: e.target.ai || 'high', prompt: e.target.prompt || `Choose a target for ${d.name}`,
    };
    ctx.targets = picks || [];
  } else if (e.optional) {
    const yes = yield { decide: 'yesno', player: me, source: uid, prompt: `Use ${d.name}'s effect?`, ai: true };
    if (!yes) return;
  }
  if (e.once) c.used['fx' + i] = s.turn;
  markLimits(s, me, c, i, e);
  yield ev({ t: 'trigger', uid, kind: e.kind });
  if (chained) {
    const targets = (ctx.targets || []).filter((u) => s.cards[u]).map((u) => [u, s.cards[u].moved]);
    s.chain.push({ uid, id: c.id, eff: i, player: me, targets, negated: false, event: extra.event || null, extra: { ...extra, eff: i } });
    log(s, `${P(s, me).name} activates ${d.name}'s effect.`);
    yield* runChain(s, me, { t: 'activate', uid, player: me, kind: 'effect', trigger: e.kind, linkIndex: s.chain.length - 1 });
    return;
  }
  yield* e.run(ctx);
}

// Arrive (and Bond-material) effects that waited for a chain to finish: each activates now if its card is still there.
export function* pendingTriggers(s) {
  for (let guard = 0; guard < 40 && s.pendingTriggers && s.pendingTriggers.length && s.winner == null && !chainBusy(s); guard++) {
    const t = s.pendingTriggers.shift();
    const c = s.cards[t.uid];
    const zone = t.zone || 'unit';
    if (!c || c.zone !== zone || (zone === 'unit' && !c.faceUp) || c.moved !== t.moved) continue;
    yield* runTrigger(s, t.me, t.uid, t.i, t.extra);
  }
}

const stillOnField = (s, u) => !!s.cards[u] && isField(s.cards[u].zone) && s.cards[u].faceUp;

// Turn-start / turn-end effects on the field of player p (and the terrain). Effects marked
// `both` run on every player's turn, for the player whose turn it is.
export function* triggerField(s, kind, p) {
  for (const u of fieldCards(s)) {
    const c = s.cards[u];
    if (!c || !c.faceUp || isMuted(s, c)) continue;
    const d = CARDS[c.id];
    for (let i = 0; i < d.fx.length; i++) {
      const e = d.fx[i];
      if (e.kind !== kind || (c.side !== p && !e.both)) continue;
      if (!stillOnField(s, u)) break;
      // own: the effect stays its controller's even on the other player's turn.
      yield* runTrigger(s, e.both && !e.own ? p : c.side, u, i, {});
      if (s.winner != null) return;
    }
  }
}

// Effects that watch other cards: { kind: 'when', on: 'summon' | 'fall' | 'banish' | 'activate', run }.
// With `both`, the effect works for whichever player the event belongs to.
function* broadcast(s, on, data) {
  for (const u of fieldCards(s)) {
    const c = s.cards[u];
    if (!c || !c.faceUp || isMuted(s, c)) continue;
    const d = CARDS[c.id];
    for (let i = 0; i < d.fx.length; i++) {
      const e = d.fx[i];
      if (e.kind !== 'when' || e.on !== on) continue;
      if (u === data.uid && !e.self) continue;
      if (!stillOnField(s, u)) break;
      const me = e.both ? (data.side ?? data.player ?? c.side) : c.side;
      yield* runTrigger(s, me, u, i, data);
      if (s.winner != null) return;
    }
  }
  // "For the rest of this turn" effects (most often from hand traps): `watch: { on, run, cond, max }`.
  for (const w of (s.watchers || []).slice()) {
    if (w.turn !== s.turn) continue;
    const fx = CARDS[w.id] && CARDS[w.id].fx[w.eff];
    const e = fx && fx.watch;
    if (!e || e.on !== on) continue;
    if (e.max && (w.n || 0) >= e.max) continue;
    const ctx = makeCtx(s, w.player, w.uid, data);
    if (e.cond && !e.cond(ctx)) continue;
    w.n = (w.n || 0) + 1;
    yield* e.run(ctx);
    if (s.winner != null) return;
  }
}

// ================================================================== effect context
// Card scripts receive this object. Queries are plain functions; anything that changes the
// duel is a generator, so scripts write `yield* c.draw(2)`.
export function makeCtx(s, me, uid, extra = {}) {
  const card = s.cards[uid];
  // Rite Summon helpers (see ctx.rite): offerings come from the field and the hand (and with
  // o.grave, the grave), and their Tiers must add up to at least the Rite unit's Tier.
  // riteTier: a unit that counts as a higher Tier when offered for a Rite Summon.
  const tierSum = (list) => list.reduce((n, u) => n + (CARDS[s.cards[u].id].riteTier || CARDS[s.cards[u].id].tier || 0), 0);
  // o.atk: the offerings' original ATK must add up to the Rite unit's original ATK instead.
  const atkSum = (list) => list.reduce((n, u) => n + (CARDS[s.cards[u].id].atk || 0), 0);
  const riteVal = (list, o) => (o.atk ? atkSum(list) : tierSum(list));
  const riteNeed = (r, o) => (o.atk ? CARDS[s.cards[r].id].atk : CARDS[s.cards[r].id].tier);
  const riteMats = (r, o = {}) => [
    ...(o.field === false ? [] : unitsOf(s, me).filter((u) => !noMaterial(s, u))),
    ...(o.hand === false ? [] : ownHand(s, me).filter((u) => u !== uid && u !== r && CARDS[s.cards[u].id].kind === 'unit')),
    ...(o.grave ? P(s, me).grave.filter((u) => u !== r && CARDS[s.cards[u].id].kind === 'unit' && banishable(s, u) && (!o.graveF || match(s, u, o.graveF))) : []),
  ];
  const riteChoices = (f = {}, o = {}) => [].concat(o.from || 'hand').flatMap((z) => P(s, me)[z] || [])
    .filter((u) => u !== uid && CARDS[s.cards[u].id].rite && match(s, u, f) && !summonLocked(s, me, u, s.cards[u].zone)
      && (freeUnit(s, me) >= 0 || unitsOf(s, me).length > 0) && riteVal(riteMats(u, o), o) >= riteNeed(u, o));
  const ctx = {
    s, me, opp: 1 - me, uid, card, targets: extra.targets || [], event: extra.event || null, link: extra.link || null, extra,
    get target() { return this.targets[0]; },
    d: (u) => CARDS[s.cards[u].id],
    units: (p, f) => unitsOf(s, p).filter((u) => !f || match(s, u, f)),
    // A player's Spells and Traps include the Terrain they control: it is as open to removal as the back row.
    backs: (p, f) => [...backOf(s, p), ...(s.terrains[p] != null ? [s.terrains[p]] : [])].filter((u) => !f || match(s, u, f)),
    freeBack: (p) => openCount(s, p, 'back'),
    // A player's own cards in hand (Letters sent by the other player are not theirs to use).
    hand: (p, f) => ownHand(s, p).filter((u) => !f || match(s, u, f)),
    grave: (p, f) => P(s, p).grave.filter((u) => !f || match(s, u, f)),
    deck: (p, f) => P(s, p).deck.filter((u) => !f || match(s, u, f)),
    atk: (u) => atkOf(s, u),
    hp: (u) => hpOf(s, u),
    maxHp: (u) => maxHpOf(s, u),
    // Damage a unit has taken (0 if unhurt).
    hurtBy: (u) => (s.cards[u] && s.cards[u].zone === 'unit' ? s.cards[u].dmg || 0 : 0),
    lp: (p) => P(s, p).lp,
    free: (p) => openCount(s, p, 'unit'),
    onField: (u) => onField(s, u),
    faceUp: (u) => !!s.cards[u] && s.cards[u].faceUp,
    is: (u, f) => match(s, u, f),
    sideOf: (u) => s.cards[u].side,
    rand: () => rnd(s),

    *draw(n, p = me) { yield* draw(s, p, n); },
    *damage(p, n) { yield* dealDamage(s, p, n); },
    *heal(p, n) { yield* heal(s, p, n); },
    *destroy(uids) { return yield* destroy(s, [].concat(uids), 'effect', me); },
    // Damage to units' HP from an effect; units brought to 0 HP are destroyed. Returns those destroyed.
    *hurt(uids, n) { const list = [].concat(uids).filter((u) => u != null); yield* hurtUnits(s, list.map((u) => [u, n])); return yield* hpCheck(s, list); },
    // Restore HP (all of it by default).
    *mend(uids, n = Infinity) { yield* mendUnits(s, [].concat(uids).filter((u) => u != null), n); },
    *toGrave(uids) { return yield* toGrave(s, [].concat(uids), 'effect'); },
    *bounce(uids) { yield* bounce(s, [].concat(uids)); },
    *summon(u, o = {}) { return yield* specialSummon(s, o.side ?? me, u, o); },
    // Summon 1 Forge unit (matching f) straight from the Forge, without materials. Returns its uid.
    forgeReady: (f = {}) => freeUnit(s, me) >= 0 ? P(s, me).forge.filter((u) => match(s, u, f) && canSpecial(s, me, u, { forge: true })) : [],
    *forgeSummon(f = {}, o = {}) {
      const opts = ctx.forgeReady(f);
      if (!opts.length) return null;
      const [m] = yield* ctx.choose(opts, { kind: 'summon', prompt: o.prompt || 'Choose a Forge unit to summon', ai: o.ai || ((st, u) => CARDS[st.cards[u].id].atk + CARDS[st.cards[u].id].hp / 5) });
      if (m == null) return null;
      return (yield* specialSummon(s, me, m, { ...o, forge: true })) ? m : null;
    },
    // Return a card to its owner's Forge (Forge units only); "when this returns to the Forge" effects follow.
    *toForge(u) {
      const c = s.cards[u];
      if (!c || !CARDS[c.id].mono || c.zone === 'forge') return false;
      const side = c.side;
      log(s, `${nameOf(s, u)} returns to the Forge.`);
      yield ev({ t: 'bounce', uid: u, from: c.zone });
      place(s, u, 'forge');
      if (s.cards[u] && s.cards[u].zone === 'forge') yield* trigger(s, u, 'reforge', { side });
      return true;
    },
    // Lock one of player p's zones ('unit' or 'back') that is empty now, until the end of turn `until`.
    lockZone(p, zone = 'unit', until = null) {
      const a = s.players[p][zone === 'unit' ? 'units' : 'back'];
      const k = a.findIndex((u, i) => u == null && !slotLocked(s, p, zone, i));
      if (k < 0) return false;
      (s.zoneLocks ||= []).push({ p, zone, slot: k, until: until ?? (s.active === p ? s.turn + 2 : s.turn + 1), by: me });
      log(s, `One of ${P(s, p).name}'s ${zone === 'unit' ? 'unit' : 'back row'} zones is locked.`);
      return true;
    },
    zoneLocks: (p) => (s.zoneLocks || []).filter((l) => l.p === p),
    *token(id, n = 1, o = {}) {
      const out = [];
      for (let i = 0; i < n; i++) { const t = yield* makeToken(s, o.side ?? me, id); if (t != null) out.push(t); }
      return out;
    },
    *choose(options, o = {}) {
      if (!options.length) return [];
      const min = Math.min(options.length, o.min ?? o.count ?? 1);
      const max = Math.min(options.length, o.max ?? o.count ?? 1);
      const picks = yield { decide: 'choose', player: o.player ?? me, kind: o.kind || 'pick', source: uid, options, min, max, ai: o.ai || 'high', prompt: o.prompt || 'Choose', ...(o.need != null ? { need: o.need } : {}) };
      return picks || options.slice(0, min);
    },
    // Deck -> hand. `f` filters cards; the player picks.
    *search(f, o = {}) {
      if (turnLock(s, me, 'noSearch') || ruleActive(s, 'searchLock', { p: me })) { log(s, `${P(s, me).name} cannot add cards from the deck this turn.`); return []; }
      const opts = P(s, me).deck.filter((u) => match(s, u, f));
      if (!opts.length) { shuffle(s, P(s, me).deck); return []; }
      const picks = yield* ctx.choose(opts, { kind: 'search', prompt: o.prompt || 'Add a card from your deck to your hand', ai: 'best', ...o });
      for (const u of picks) {
        place(s, u, 'hand');
        log(s, `${P(s, me).name} adds ${nameOf(s, u)} to the hand.`);
        yield ev({ t: 'toHand', uid: u, p: me, from: 'deck' });
      }
      shuffle(s, P(s, me).deck);
      yield ev({ t: 'shuffle', p: me });
      if (picks.length) yield* broadcast(s, 'search', { player: me, uids: picks.slice() });
      if (picks.length) yield* broadcast(s, 'added', { player: me, uids: picks.slice(), from: 'deck' });
      return picks;
    },
    *recover(f, o = {}) {
      const opts = P(s, me).grave.filter((u) => match(s, u, f) && u !== uid);
      if (!opts.length) return [];
      const picks = yield* ctx.choose(opts, { kind: 'recover', prompt: o.prompt || 'Return a card from your grave to your hand', ai: 'best', ...o });
      for (const u of picks) {
        place(s, u, 'hand');
        log(s, `${P(s, me).name} returns ${nameOf(s, u)} to the hand.`);
        yield ev({ t: 'toHand', uid: u, p: me, from: 'grave' });
      }
      if (picks.length) yield* broadcast(s, 'added', { player: me, uids: picks.slice(), from: 'grave' });
      return picks;
    },
    *discard(p, n, o = {}) {
      const hand = ownHand(s, p);
      if (!hand.length) return [];
      let picks;
      if (o.random) {
        picks = [];
        for (let i = 0; i < n && hand.length; i++) picks.push(hand.splice(Math.floor(rnd(s) * hand.length), 1)[0]);
      } else {
        picks = yield* ctx.choose(hand, { player: p, count: Math.min(n, hand.length), kind: 'discard', ai: 'low', prompt: `Discard ${n}` });
      }
      for (const u of picks) yield* discardCard(s, u);
      return picks;
    },
    // ATK and HP boosts until the end of this turn (or for good with o.perm). Losing HP this way can destroy.
    *buff(uids, atk = 0, hp = 0, o = {}) {
      for (const u of [].concat(uids)) {
        const c = s.cards[u];
        if (!c || c.zone !== 'unit') continue;
        c.mods.push({ atk, hp, turn: o.perm ? 0 : s.turn, kw: o.kw });
        yield ev({ t: 'buff', uid: u, atk, hp });
      }
      if (hp < 0) yield* hpCheck(s, [].concat(uids));
    },
    // ---- Freeze, Charge, Banish and the new summon types
    frozen: (u) => isFrozen(s, u),
    *freeze(uids) { yield* freezeUnits(s, [].concat(uids).filter((u) => u != null), me); },
    counters: (u) => (s.cards[u] && s.cards[u].counters) || 0,
    // All Charge on cards a player controls.
    charge: (p = me) => fieldCards(s).filter((u) => s.cards[u].side === p).reduce((n, u) => n + (s.cards[u].counters || 0), 0),
    *addCharge(u, n = 1) { for (const x of [].concat(u)) if (x != null) yield* addCounters(s, x, n); },
    *spendCharge(u, n) { if (!s.cards[u] || (s.cards[u].counters || 0) < n) return false; yield* addCounters(s, u, -n); return true; },
    *banish(uids, o = {}) { return yield* banish(s, [].concat(uids).filter((u) => u != null), me, o); },
    // Banish face-down: the card cannot be used from the banished zone.
    *banishFd(uids) { return yield* banish(s, [].concat(uids).filter((u) => u != null), me, { fd: true }); },
    banished: (p, f) => P(s, p).banished.filter((u) => !s.cards[u].flags.fd && (!f || match(s, u, f))),
    faceDown: (p) => P(s, p).banished.filter((u) => s.cards[u].flags.fd),
    *mill(n, p = me) { return yield* mill(s, p, n); },
    how: (u) => (s.cards[u] ? s.cards[u].how : null),
    *shuffleDeck(p = me) { shuffle(s, P(s, p).deck); yield ev({ t: 'shuffle', p }); },
    *toDeckTop(uids) {
      for (const u of [].concat(uids)) {
        if (!s.cards[u]) continue;
        place(s, u, 'deck');
        yield ev({ t: 'toDeck', uid: u, p: s.cards[u].owner });
      }
    },
    *toDeckBottom(uids) {
      for (const u of [].concat(uids)) {
        if (!s.cards[u]) continue;
        place(s, u, 'deck', { bottom: true });
        yield ev({ t: 'toDeck', uid: u, p: s.cards[u].owner });
      }
    },
    // Banished -> hand.
    *returnBanished(f, o = {}) {
      const opts = P(s, me).banished.filter((u) => !s.cards[u].flags.fd && match(s, u, f));
      if (!opts.length) return [];
      const picks = yield* ctx.choose(opts, { kind: 'recover', prompt: o.prompt || 'Return a banished card to your hand', ai: 'best', ...o });
      for (const u of picks) {
        place(s, u, 'hand');
        log(s, `${P(s, me).name} returns ${nameOf(s, u)} to the hand.`);
        yield ev({ t: 'toHand', uid: u, p: me, from: 'banished' });
      }
      if (picks.length) yield* broadcast(s, 'added', { player: me, uids: picks.slice(), from: 'banished' });
      return picks;
    },
    // Bond Summon one Bond unit from the Forge. Besides your units, `grave` lets grave units be
    // materials (they are banished) and `deck` lets deck units be (they go to the grave).
    *bondFromForge({ grave = true, deck = false, f = {}, cancel = false } = {}) {
      const pool = ctx.forgePool({ grave, deck });
      const ready = P(s, me).forge.filter((u) => match(s, u, f) && canBond(s, me, u, pool));
      if (!ready.length) return false;
      const [m] = yield* ctx.choose(ready, { kind: 'pick', prompt: 'Choose a Bond unit to summon', ai: (st, u) => CARDS[st.cards[u].id].atk + CARDS[st.cards[u].id].hp / 5 });
      return yield* bondSummon(s, me, m, ctx.forgePool({ grave, deck }), { cancel });
    },
    canBondFromForge(grave = true, deck = false, f = {}) {
      const pool = ctx.forgePool({ grave, deck });
      return P(s, me).forge.some((u) => match(s, u, f) && canBond(s, me, u, pool));
    },
    // Stack Summon one Monolith from the Forge, with the same extra materials.
    *stackFromForgeWith({ grave = true, deck = false, f = {} } = {}) {
      const pool = ctx.forgePool({ grave, deck });
      const ready = P(s, me).forge.filter((u) => match(s, u, f) && def(s, u).stack && canStack(s, me, u, pool));
      if (!ready.length) return false;
      const [m] = yield* ctx.choose(ready, { kind: 'pick', prompt: 'Choose a Monolith to Stack Summon', ai: (st, u) => CARDS[st.cards[u].id].atk + CARDS[st.cards[u].id].hp / 5 });
      return yield* stackSummon(s, me, m, ctx.forgePool({ grave, deck }), { cancel: false });
    },
    canStackFromForgeWith(grave = true, deck = false, f = {}) {
      const pool = ctx.forgePool({ grave, deck });
      return P(s, me).forge.some((u) => match(s, u, f) && def(s, u).stack && canStack(s, me, u, pool));
    },
    forgePool({ grave = false, deck = false } = {}) {
      const Pl = P(s, me), isUnit = (u) => u !== uid && CARDS[s.cards[u].id].kind === 'unit';
      return [...unitsOf(s, me), ...(grave && !ruleActive(s, 'graveSeal') ? Pl.grave.filter(isUnit) : []), ...(deck ? Pl.deck.filter(isUnit) : [])];
    },
    // Ascend Summon a unit (from the hand or the deck) onto a matching unit you control.
    *ascend(u) { return yield* ascendSummon(s, me, u, { cancel: false }); },
    canAscend: (u) => ascendBases(s, me, u).length > 0,
    flag(u, key, val = s.turn) { if (s.cards[u]) s.cards[u].flags[key] = val; },
    attach(u) { card.attach = u; },
    negateAttack(endBattle = false) { if (s.battle) { s.battle.negated = true; s.battle.endBattle = endBattle; } },
    negateLink(l) { if (l) l.negated = true; },
    eventLink() {
      if (!ctx.event || ctx.event.linkIndex == null) return null;
      return s.chain[ctx.event.linkIndex] || null;
    },
    *say(text) { log(s, text); yield ev({ t: 'note', text }); },

    // ---- Summoning from the deck, hand, grave and banished zone
    zone: (u) => (s.cards[u] ? s.cards[u].zone : null),
    // Where a unit on the field was summoned from: 'hand', 'deck', 'grave', 'banished' (or null).
    from: (u) => (s.cards[u] ? s.cards[u].flags.from || null : null),
    canSummon: (u) => canSpecial(s, me, u),
    // Units in `zones` (one zone or a list) that player `me` could summon now.
    // o.whose: 'me' (default), 'opp' or 'any' for whose zones to look in; o.self lets this card be one.
    summonable(zones, f = {}, o = {}) {
      const whose = o.whose === 'opp' ? [1 - me] : o.whose === 'any' ? [me, 1 - me] : [me];
      const out = [];
      for (const p of whose) for (const z of [].concat(zones)) out.push(...(P(s, p)[z] || []).filter((u) => u != null));
      return out.filter((u) => (u !== uid || o.self) && CARDS[s.cards[u].id].kind === 'unit' && match(s, u, f) && canSpecial(s, me, u));
    },
    canSummonFrom: (zones, f, o = {}) => ctx.free(me) >= (o.need || 1) && ctx.summonable(zones, f, o).length >= (o.need || 1),
    // Choose and summon up to o.count units (o.min of them at least). Takes specialSummon's options.
    *summonFrom(zones, f = {}, o = {}) {
      const opts = ctx.summonable(zones, f, o);
      const n = Math.min(o.count || 1, ctx.free(me), opts.length);
      if (n <= 0) { if ([].concat(zones).includes('deck')) shuffle(s, P(s, me).deck); return []; }
      const where = [].concat(zones).map((z) => (z === 'banished' ? 'banished cards' : z)).join(' or ');
      const picks = yield* ctx.choose(opts, { kind: 'summon', count: n, min: Math.min(o.min ?? n, n), ai: o.ai || 'best', prompt: o.prompt || `Choose ${n > 1 ? `up to ${n} units` : 'a unit'} to summon from your ${where}` });
      const out = [];
      for (const u of picks) if (yield* specialSummon(s, me, u, o)) out.push(u);
      return out;
    },
    // Deck -> grave, chosen (not from the top).
    *bury(f, o = {}) {
      const opts = P(s, me).deck.filter((u) => match(s, u, f));
      if (!opts.length) return [];
      const picks = yield* ctx.choose(opts, { kind: 'pick', prompt: o.prompt || 'Send a card from your deck to the grave', ai: 'best', ...o });
      yield* buryFromDeck(s, me, picks);
      shuffle(s, P(s, me).deck);
      return picks;
    },
    // Choose cards from your own zones and banish them.
    *banishFrom(zones, f, o = {}) {
      const opts = [].concat(zones).flatMap((z) => (P(s, o.side ?? me)[z] || []).filter((u) => u != null)).filter((u) => u !== uid && match(s, u, f) && banishable(s, u));
      if (!opts.length) return [];
      const picks = yield* ctx.choose(opts, { kind: 'pick', prompt: o.prompt || 'Choose a card to banish', ai: o.ai || 'low', count: o.count || 1, ...o });
      yield* banish(s, picks, me);
      return picks;
    },
    canBanish: (u) => banishable(s, u),
    // Banish units until the end of this turn (they return to their controller's field then).
    *phaseOut(uids) { yield* phaseOut(s, [].concat(uids).filter((u) => u != null), me); },
    // Is this card banished only until the end of the turn?
    phasedOut: (u) => !!(s.returns || []).some((r) => r.uid === u && s.cards[u] && s.cards[u].moved === r.moved),
    mute(u) { if (s.cards[u] && isField(s.cards[u].zone)) s.cards[u].flags.mute = true; },
    *shuffleIn(uids) {
      for (const u of [].concat(uids)) {
        if (!s.cards[u]) continue;
        place(s, u, 'deck');
        yield ev({ t: 'toDeck', uid: u, p: s.cards[u] ? s.cards[u].owner : me });
      }
      shuffle(s, P(s, me).deck);
      if (P(s, 1 - me).deck.length) shuffle(s, P(s, 1 - me).deck);
    },
    usedThisDuel: (i) => duelUsed(s, me, card, i),
    // A banished card returns to `me`'s field at the end of this turn.
    returnLater(u) {
      const c = s.cards[u];
      if (c && c.zone === 'banished') (s.returns ||= []).push({ uid: u, side: me, turn: s.turn, moved: c.moved });
    },
    *discardCards(uids) { for (const u of [].concat(uids)) yield* discardCard(s, u); },
    *payLp(n) { yield* loseLp(s, me, n); },
    // ---- Mechanics for the hand traps, Forge units and newer archetypes
    // Negate a unit's effects until the end of this turn.
    muteTurn(u) { if (s.cards[u] && isField(s.cards[u].zone)) s.cards[u].flags.muteTurn = s.turn; },
    // Locks on a player until the end of this turn: 'noSearch', 'noDeckSummon', 'noGraveSummon', 'noSpecial', 'noBurn',
    // 'noSummon' (no summons of any kind), 'silenced' (no cards or effects activated in answer).
    // `turn` locks a later turn instead ('noDraw' on the opponent's next turn skips their Draw Phase).
    lock(p, key, turn = s.turn) { ((s.locks ||= {})[p] ||= {})[key] = turn; },
    // The next turn that belongs to player p.
    nextTurnOf: (p) => (s.active === p ? s.turn + 2 : s.turn + 1),
    // A rule for both players until the end of this turn ('exile': cards sent to the grave are banished instead).
    turnRule(key) { (s.turnRules ||= {})[key] = s.turn; },
    locked: (p, key) => turnLock(s, p, key),
    // From now until the end of this turn, this effect's `watch` runs on matching events.
    watchTurn() {
      const i = extra.eff ?? (ctx.link ? ctx.link.eff : null);
      if (i != null) (s.watchers ||= []).push({ turn: s.turn, player: me, uid, id: card.id, eff: i, n: 0 });
    },
    summonsThisTurn: (p) => summonsThisTurn(s, p),
    actsThisTurn: (p) => actsThisTurn(s, p),
    tier: (u) => tierOf(s, u),
    // Put a unit face-up in your back row, where it stays as a Lasting card (its back-row effects work there).
    *toBack(u, side = null) {
      const c = s.cards[u];
      const to = side ?? me;
      if (!c || freeBack(s, to) < 0 || c.zone === 'back') return false;
      const fromField = c.zone === 'unit';
      if (fromField) {
        const deps = fieldCards(s).filter((x) => s.cards[x].attach === u);
        if (deps.length) yield* toGrave(s, deps, 'detached');
        c.mods = []; c.attacks = 0; c.flags = {}; c.counters = 0; c.dmg = 0; c.used = {};
      }
      place(s, u, 'back', { side: to, faceUp: true });
      c.setTurn = s.turn;
      log(s, `${nameOf(s, u)} is put in ${P(s, to).name}'s back row.`);
      yield ev({ t: 'setBack', uid: u, p: to });
      return true;
    },
    // Put a Terrain Spell (from the deck, hand or grave) into play face-up; it replaces your own Terrain.
    *playTerrain(u) {
      const c = s.cards[u];
      if (!c || CARDS[c.id].sub !== 'terrain' || c.zone === 'terrain') return false;
      const fromDeck = c.zone === 'deck';
      if (s.terrains[me] != null) yield* toGrave(s, [s.terrains[me]], 'replaced');
      place(s, u, 'terrain', { side: me, faceUp: true });
      if (fromDeck) shuffle(s, P(s, me).deck);
      log(s, `${P(s, me).name} puts ${nameOf(s, u)} into play.`);
      yield ev({ t: 'note', text: nameOf(s, u) });
      return true;
    },
    // Set a Spell or Trap (from the deck, hand or grave) face-down in your back row.
    *setCard(u) {
      const c = s.cards[u];
      if (!c || freeBack(s, me) < 0 || CARDS[c.id].kind === 'unit') return false;
      const fromDeck = c.zone === 'deck';
      place(s, u, 'back', { side: me, faceUp: false });
      c.setTurn = s.turn;
      if (fromDeck) shuffle(s, P(s, me).deck);
      log(s, `${P(s, me).name} sets a card.`);
      yield ev({ t: 'setBack', uid: u, p: me });
      return true;
    },
    // Grave or banished -> hand, for a card an effect names exactly (this card itself, for one).
    *addToHand(u) {
      const c = s.cards[u];
      if (!c || (c.zone !== 'grave' && c.zone !== 'banished')) return false;
      const from = c.zone;
      place(s, u, 'hand');
      log(s, `${P(s, me).name} adds ${nameOf(s, u)} to the hand.`);
      yield ev({ t: 'toHand', uid: u, p: me, from });
      yield* broadcast(s, 'added', { player: me, uids: [u], from });
      return true;
    },
    // Offer units from your hand and/or field as a cost (not for a summon): they go to the grave and
    // their "when this card is offered" effects work.
    *offer(uids) {
      const list = [].concat(uids).filter((u) => s.cards[u] && (onField(s, u) || s.cards[u].zone === 'hand'));
      if (!list.length) return [];
      s.stats[me].offerings += list.length;
      log(s, `${P(s, me).name} offers ${list.map((u) => nameOf(s, u)).join(' and ')}.`);
      const field = list.filter((u) => onField(s, u)), hand = list.filter((u) => s.cards[u].zone === 'hand');
      yield ev({ t: 'offer', uids: field.slice() });
      for (const u of hand) { place(s, u, 'grave'); yield ev({ t: 'toGrave', uid: u, from: 'hand' }); }
      if (field.length) yield* toGrave(s, field, 'offer');
      for (const u of list) if (s.cards[u] && s.cards[u].zone === 'grave') yield* trigger(s, u, 'offered', { by: uid, rite: false });
      return list;
    },
    // A Trap that summons itself as a unit: while on the field it is the unit `unitId` (a card of its own,
    // not collectible); when it leaves the field it is the Trap again (see place()).
    canBecomeUnit(unitId) {
      const c = s.cards[uid];
      if (!c || c.zone !== 'back' || !CARDS[unitId]) return false;
      const base = c.id; c.id = unitId;
      const ok = canSpecial(s, me, uid);
      c.id = base;
      return ok;
    },
    *becomeUnit(unitId) {
      if (!ctx.canBecomeUnit(unitId)) return false;
      const c = s.cards[uid];
      c.trapOf = c.id; c.id = unitId;
      const ok = yield* specialSummon(s, me, uid);
      if (!ok && s.cards[uid] && s.cards[uid].zone === 'back') { c.id = c.trapOf; c.trapOf = null; }
      return ok;
    },
    // Take control of a unit your opponent controls until the end of this turn.
    canTakeControl: (u) => !!s.cards[u] && s.cards[u].zone === 'unit' && s.cards[u].side !== me && !s.cards[u].token && freeUnit(s, me) >= 0,
    *takeControl(u) {
      if (!ctx.canTakeControl(u)) return false;
      place(s, u, 'unit', { side: me });
      s.cards[u].flags.until = { fate: 'return', turn: s.turn };
      log(s, `${P(s, me).name} takes control of ${nameOf(s, u)} until the end of the turn.`);
      yield ev({ t: 'control', uid: u, p: me });
      return true;
    },
    // Until the end of this turn, units of Element `el` player p controls have their effects negated and
    // cannot attack (units they summon later this turn too). Cards off the field are not affected.
    muteElement(p, el) { (s.elMute ||= {})[p] = { el, turn: s.turn }; log(s, `${P(s, p).name}'s ${el} units are locked until the end of the turn.`); },
    // Ascend Summon 1 unit (matching f) from your Forge onto a matching unit you control, from an effect.
    canAscendFromForge: (f = {}) => P(s, me).forge.some((u) => match(s, u, f) && CARDS[s.cards[u].id].ascend && ascendBases(s, me, u).length > 0 && !summonLocked(s, me, u, 'forge')),
    *ascendFromForge(f = {}) {
      const ready = P(s, me).forge.filter((u) => match(s, u, f) && CARDS[s.cards[u].id].ascend && ascendBases(s, me, u).length > 0 && !summonLocked(s, me, u, 'forge'));
      if (!ready.length) return false;
      const [m] = yield* ctx.choose(ready, { kind: 'pick', prompt: 'Choose a unit to Ascend Summon from your Forge', ai: (st, u) => CARDS[st.cards[u].id].atk });
      return m != null && (yield* ascendSummon(s, me, m, { cancel: false }));
    },
    // Stack Summon 1 Monolith (matching f) from your Forge, from an effect.
    canStackFromForge: (f = {}) => P(s, me).forge.some((u) => match(s, u, f) && canStack(s, me, u, stackPool(s, me, u))),
    *stackFromForge(f = {}) {
      const ready = P(s, me).forge.filter((u) => match(s, u, f) && canStack(s, me, u, stackPool(s, me, u)));
      if (!ready.length) return false;
      const [m] = yield* ctx.choose(ready, { kind: 'pick', prompt: 'Choose a Monolith to Stack Summon', ai: (st, u) => CARDS[st.cards[u].id].atk + CARDS[st.cards[u].id].hp / 5 });
      return m != null && (yield* stackSummon(s, me, m, stackPool(s, me, m), { cancel: false }));
    },
    // This Forge card summons itself (Stack or Bond), from an effect.
    *stackSelf(pool = null) { return yield* stackSummon(s, me, uid, pool || stackPool(s, me, uid), { cancel: false }); },
    // The materials a Forge unit was summoned with (they may have moved since).
    mats: (u) => ((s.cards[u] && s.cards[u].mats) || []).filter((x) => s.cards[x]),
    *bondSelf(pool = null, must = null) { return yield* bondSummon(s, me, uid, pool, { cancel: false, must }); },
    canStackSelf: (pool = null) => canStack(s, me, uid, pool || stackPool(s, me, uid)),
    canBondSelf: (pool = null, must = null) => canBond(s, me, uid, pool || unitsOf(s, me), must),
    // Bond Summon a Forge unit (matching f) using `pool`, which may hold your opponent's units too.
    // o.must: a unit every set of materials includes; o.toDeck: materials are shuffled into the deck.
    canBondUsing: (pool, f = {}, o = {}) => P(s, me).forge.some((u) => match(s, u, f) && !summonLocked(s, me, u, 'forge') && canBond(s, me, u, pool, o.must ?? null)),
    *bondUsing(pool, f = {}, o = {}) {
      const ready = P(s, me).forge.filter((u) => match(s, u, f) && !summonLocked(s, me, u, 'forge') && canBond(s, me, u, pool, o.must ?? null));
      if (!ready.length) return false;
      const [m] = yield* ctx.choose(ready, { kind: 'pick', prompt: 'Choose a Bond unit to summon', ai: o.ai || ((st, u) => CARDS[st.cards[u].id].atk + CARDS[st.cards[u].id].hp / 5) });
      if (m == null) return false;
      return (yield* bondSummon(s, me, m, pool, { cancel: false, must: o.must ?? null, toDeck: !!o.toDeck })) ? m : false;
    },
    // Rite Summon: offer units (from the field and hand, or as o says) whose Tiers add up to at least
    // the Rite unit's Tier, then summon it. o.from: where the Rite unit may come from ('hand').
    // o.grave: units in the grave may be banished as offerings too.
    canRite(f = {}, o = {}) { return riteChoices(f, o).length > 0; },
    *rite(f = {}, o = {}) {
      const opts = riteChoices(f, o);
      if (!opts.length) return false;
      const [r] = yield* ctx.choose(opts, { kind: 'pick', prompt: 'Choose a Rite unit to summon', ai: 'best' });
      if (r == null) return false;
      const need = riteNeed(r, o);
      const mats = riteMats(r, o);
      let picks = null;
      for (let tries = 0; tries < 3 && !picks; tries++) {
        const what = o.atk ? 'original ATK' : 'Tiers';
        const got = yield { decide: 'choose', player: me, kind: 'rite', source: r, options: mats, min: 1, max: mats.length, need, ai: 'sum', by: o.atk ? 'atk' : 'tier', cancel: true,
          prompt: tries ? `Not enough: offer units with ${what} totalling ${need} or more` : `Offer units with ${what} totalling ${need} or more` };
        if (!got) return false;
        if (riteVal(got, o) >= need) picks = got;
      }
      if (!picks) return false;
      const field = picks.filter((u) => onField(s, u)), hand = picks.filter((u) => s.cards[u].zone === 'hand'), grave = picks.filter((u) => s.cards[u].zone === 'grave');
      s.stats[me].offerings += picks.length;
      log(s, `${P(s, me).name} offers ${picks.map((u) => nameOf(s, u)).join(', ')} for a Rite Summon.`);
      yield ev({ t: 'offer', uids: field.slice() });
      for (const u of hand) { place(s, u, 'grave'); yield ev({ t: 'toGrave', uid: u, from: 'hand' }); }
      if (field.length) yield* toGrave(s, field, 'offer');
      if (grave.length) yield* banish(s, grave, me);
      // "When this card is offered" effects (Rite offerings from the hand or the field).
      for (const u of [...hand, ...field]) if (s.cards[u] && s.cards[u].zone === 'grave') yield* trigger(s, u, 'offered', { by: r, rite: true });
      if (s.winner != null || !canSpecial(s, me, r)) return false;
      const ok = yield* specialSummon(s, me, r);
      if (ok && s.cards[r]) s.cards[r].how = 'rite';
      return ok;
    },
    // Look at the top n cards of your deck; take up to o.count that match f (o.to: 'hand', 'summon' or
    // 'grave'); the rest go to the bottom of the deck (or o.rest: 'grave').
    *excavate(n, f = {}, o = {}) {
      const deck = P(s, me).deck;
      const top = deck.slice(-n).reverse();
      if (!top.length) return [];
      log(s, `${P(s, me).name} looks at the top ${top.length} card${top.length > 1 ? 's' : ''} of the deck: ${top.map((u) => nameOf(s, u)).join(', ')}.`);
      yield ev({ t: 'note', text: `Excavate ${top.length}` });
      const to = o.to || 'hand';
      const opts = top.filter((u) => match(s, u, f) && (to !== 'summon' || canSpecial(s, me, u)));
      const picks = opts.length ? yield* ctx.choose(opts, { kind: 'pick', count: Math.min(o.count || 1, opts.length), prompt: o.prompt || 'Choose a card', ai: 'best' }) : [];
      const taken = [];
      for (const u of picks) {
        if (to === 'summon') { if (yield* specialSummon(s, me, u)) taken.push(u); }
        else if (to === 'grave') { yield* buryFromDeck(s, me, [u]); taken.push(u); }
        else { place(s, u, 'hand'); taken.push(u); yield ev({ t: 'toHand', uid: u, p: me, from: 'deck' }); }
      }
      const rest = top.filter((u) => !taken.includes(u) && s.cards[u] && s.cards[u].zone === 'deck');
      if (o.rest === 'grave') yield* buryFromDeck(s, me, rest);
      else for (const u of rest) place(s, u, 'deck', { bottom: true });
      return taken;
    },

    *ask(prompt, ai = true) { return !!(yield { decide: 'yesno', player: me, source: uid, prompt, ai }); },

    // ---- Blockbound's own mechanics
    // Letters: deliver cards (from anywhere but the field) into the other player's hand.
    *deliver(uids, to = 1 - me) {
      const out = [];
      for (const u of [].concat(uids)) {
        const c = s.cards[u];
        if (!c || isField(c.zone) && c.zone !== 'back' || c.zone === 'forge') continue;
        const fromDeck = c.zone === 'deck';
        place(s, u, 'hand', { side: to });
        if (fromDeck) shuffle(s, P(s, c.owner).deck);
        log(s, `${nameOf(s, u)} is delivered to ${P(s, to).name}.`);
        yield ev({ t: 'deliver', uid: u, p: c.owner, to });
        out.push(u);
      }
      return out;
    },
    // Letters held by player p (sent by the other player).
    letters: (p) => lettersIn(s, p),
    // Blight on units (Sporeborn units are immune).
    *blight(uids, n = 1) { return yield* addBlight(s, [].concat(uids).filter((u) => u != null), n); },
    *cure(uids, n = Infinity) {
      for (const u of [].concat(uids)) if (s.cards[u] && s.cards[u].flags.blight) { s.cards[u].flags.blight = Math.max(0, s.cards[u].flags.blight - n); yield ev({ t: 'blight', uids: [u], n: -1 }); }
    },
    blightOf: (u) => blightOf(s, u),
    canBlight: (u) => canBlight(s, u),
    // All Blight on a player's units.
    blightOn: (p) => unitsOf(s, p).reduce((n, u) => n + blightOf(s, u), 0),
    // Steep: how long a card was held (this card by default). On the field it keeps what it had.
    steep: (u = uid) => (s.cards[u] && s.cards[u].flags.steep) || 0,
    *addSteep(uids, n = 1) { yield* addSteep(s, [].concat(uids), n); },
    // The top card of a deck (null if empty), and whether it is a Beacon.
    top: (p = me) => { const d = P(s, p).deck; return d.length ? d[d.length - 1] : null; },
    beacon: (p = me) => beaconTop(s, p),
    // Hang: put a card from your hand on top of your deck.
    *hang(u) {
      const c = s.cards[u];
      if (!c || c.zone !== 'hand' || c.owner !== me) return false;
      place(s, u, 'deck');
      log(s, `${P(s, me).name} hangs ${CARDS[c.id].fx.some((e) => e.kind === 'beacon' || e.kind === 'beaconQuick') ? nameOf(s, u) : 'a card'} on top of the deck.`);
      yield ev({ t: 'toDeck', uid: u, p: me, hang: true });
      return true;
    },
  };
  return ctx;
}
