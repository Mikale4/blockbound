// Duel state: card registry, zones, stats. Pure data and pure functions, no DOM.
// Everything in a duel state is plain JSON-like data so the AI can structuredClone it.

export const CARDS = {};
export const LP_START = 8000;
export const HAND_START = 5;
export const SLOTS = 5;
// At the start of each turn the turn player draws until they hold HAND_START cards; at the
// end of the turn they discard down to HAND_LIMIT.
export const HAND_LIMIT = 5;
export const DECK_MIN = 40;
export const DECK_MAX = 60;
// Drawing only refills the hand, so a locked board could go on forever: at the end of this turn
// the duelist with more LP wins (then more cards left in the deck, then the player who went second).
export const TURN_LIMIT = 60;
export const FORGE_MAX = 20;

export function defineCards(list) {
  for (const c of list) {
    c.fx = c.fx || [];
    c.kw = c.kw || [];
    if (c.kind === 'unit') { c.tier = c.tier || 1; c.atk = c.atk ?? 0; c.hp = c.hp ?? 0; }
    CARDS[c.id] = c;
  }
}

// ------------------------------------------------------------------ random
export function rnd(s) {
  let t = (s.seed = (s.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function shuffle(s, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ------------------------------------------------------------------ setup
function emptyPlayer(name, extra = {}) {
  return {
    name, lp: LP_START, deck: [], hand: [], grave: [], banished: [], forge: [],
    units: Array(SLOTS).fill(null), back: Array(SLOTS).fill(null),
    normalUsed: false, duelUsed: {}, ...extra,
  };
}

export function newCard(s, id, owner, zone) {
  const uid = s.nextUid++;
  s.cards[uid] = {
    uid, id, owner, side: owner, zone, slot: -1, faceUp: false, pos: 'atk', dmg: 0,
    mods: [], attacks: 0, turnIn: 0, setTurn: 0, posTurn: 0, used: {}, flags: {}, attach: null, moved: 0, token: false,
    counters: 0, how: null,
  };
  return uid;
}

// players: [{ name, main: [ids], forge: [ids], ...extra }]
export function createDuel({ players, seed = (Math.random() * 2 ** 31) | 0, first = null }) {
  const s = {
    seed: seed | 0, turn: 1, active: 0, phase: 'start', players: [], cards: {}, nextUid: 1,
    chain: [], battle: null, terrains: [null, null], winner: null, log: [], returns: [], stats: [newStats(), newStats()],
  };
  players.forEach((p, i) => {
    const { main = [], forge = [], name = `Player ${i + 1}`, ...extra } = p;
    const P = emptyPlayer(name, extra);
    s.players.push(P);
    for (const id of main) { const u = newCard(s, id, i, 'deck'); P.deck.push(u); }
    for (const id of forge) { const u = newCard(s, id, i, 'forge'); P.forge.push(u); s.cards[u].faceUp = true; }
    shuffle(s, P.deck);
  });
  s.active = first == null ? (rnd(s) < 0.5 ? 0 : 1) : first;
  return s;
}

function newStats() {
  // burn: damage dealt by effects. maxHit / maxTurn: the most damage dealt at once / in one turn.
  // maxUnits: the most units controlled at once.
  return { summons: 0, spells: 0, traps: 0, destroyed: 0, damage: 0, stacks: 0, offerings: 0, attacks: 0, bonds: 0, ascends: 0, freezes: 0, banishes: 0, flashes: 0, fromDeck: 0, fromGrave: 0, fromBanished: 0, fromHand: 0, burn: 0, maxHit: 0, maxTurn: 0, turnDmg: 0, dmgTurn: 0, maxUnits: 0 };
}

// ------------------------------------------------------------------ lookups
export const def = (s, uid) => CARDS[s.cards[uid].id];
export const isField = (z) => z === 'unit' || z === 'back' || z === 'terrain';
export const onField = (s, uid) => !!s.cards[uid] && isField(s.cards[uid].zone);
export const isUnitDef = (d) => d.kind === 'unit';

export function unitsOf(s, p) { return s.players[p].units.filter((u) => u != null); }
export function backOf(s, p) { return s.players[p].back.filter((u) => u != null); }
// Locked zones (Riftbound): a zone that cannot be used until its lock ends.
// s.zoneLocks: [{ p, zone: 'unit' | 'back', slot, until }]; a lock ends after turn `until`.
export const slotLocked = (s, p, zone, k) => !!(s.zoneLocks && s.zoneLocks.some((l) => l.p === p && l.zone === zone && l.slot === k));
const firstOpen = (s, p, zone) => { const a = s.players[p][zone === 'unit' ? 'units' : 'back']; for (let k = 0; k < a.length; k++) if (a[k] == null && !slotLocked(s, p, zone, k)) return k; return -1; };
export function freeUnit(s, p) { return firstOpen(s, p, 'unit'); }
export function freeBack(s, p) { return firstOpen(s, p, 'back'); }
export const openCount = (s, p, zone) => s.players[p][zone === 'unit' ? 'units' : 'back'].filter((u, k) => u == null && !slotLocked(s, p, zone, k)).length;
export function countFree(arr) { return arr.filter((u) => u == null).length; }

// Every card on the field, both players, plus their terrains.
export function fieldCards(s) {
  const out = [];
  for (const P of s.players) {
    for (const u of P.units) if (u != null) out.push(u);
    for (const u of P.back) if (u != null) out.push(u);
  }
  for (const u of s.terrains) if (u != null) out.push(u);
  return out;
}
// Each player has their own terrain zone: a new terrain replaces only its player's own.
export const terrainOf = (s, p) => s.terrains[p];
// The terrains in play (either player's), as uids.
export const terrainsUp = (s) => s.terrains.filter((u) => u != null && s.cards[u]);

export function log(s, text) {
  s.log.push({ turn: s.turn, text });
  if (s.log.length > 300) s.log.splice(0, s.log.length - 300);
}

// ------------------------------------------------------------------ zones
function removeFrom(s, c) {
  const P = s.players[c.side];
  if (c.zone === 'unit') { if (P.units[c.slot] === c.uid) P.units[c.slot] = null; }
  else if (c.zone === 'back') { if (P.back[c.slot] === c.uid) P.back[c.slot] = null; }
  else if (c.zone === 'terrain') { for (let k = 0; k < 2; k++) if (s.terrains[k] === c.uid) s.terrains[k] = null; }
  else {
    const arr = P[c.zone];
    if (arr) { const i = arr.indexOf(c.uid); if (i >= 0) arr.splice(i, 1); }
  }
}

// Move a card. Field zones belong to `side`; every other zone belongs to the owner.
// Returns false if the card vanished (tokens leaving the field).
export function place(s, uid, zone, { side, slot, faceUp, pos, bottom = false } = {}) {
  const c = s.cards[uid];
  if (!c) return false;
  const wasField = isField(c.zone);
  removeFrom(s, c);
  c.moved++;
  // A Trap that summoned itself as a unit (ctx.becomeUnit) is a Trap again once it leaves the field.
  if (c.trapOf && !isField(zone)) { c.id = c.trapOf; c.trapOf = null; }
  const d = CARDS[c.id];
  if (wasField && !isField(zone)) {
    c.mods = []; c.attacks = 0; c.used = {}; c.flags = {}; c.attach = null; c.pos = 'atk'; c.counters = 0; c.how = null; c.dmg = 0;
    if (c.token) { delete s.cards[uid]; return false; }
  }
  // Monoliths never go to the hand or deck; they return to the forge.
  if (d.mono && (zone === 'hand' || zone === 'deck')) zone = 'forge';
  // A card banished face-down (Riftbound) is face-up again wherever it goes next.
  if (c.flags.fd && zone !== 'banished') delete c.flags.fd;
  c.zone = zone;
  if (isField(zone)) {
    c.side = side ?? c.side;
    const P = s.players[c.side];
    if (zone === 'unit') {
      const k = slot ?? (freeUnit(s, c.side) >= 0 ? freeUnit(s, c.side) : P.units.indexOf(null));
      P.units[k] = uid; c.slot = k;
      const st = s.stats && s.stats[c.side];
      if (st) st.maxUnits = Math.max(st.maxUnits || 0, P.units.filter((u) => u != null).length);
      // Units are always face-up and attacking: there are no positions. A unit arriving from off the field is unhurt.
      c.faceUp = true; c.pos = 'atk';
      if (!wasField) c.dmg = 0;
    } else if (zone === 'back') {
      const k = slot ?? (freeBack(s, c.side) >= 0 ? freeBack(s, c.side) : P.back.indexOf(null));
      P.back[k] = uid; c.slot = k;
      c.faceUp = faceUp ?? false;
    } else {
      s.terrains[c.side] = uid; c.slot = 0; c.faceUp = true;
    }
  } else {
    // The hand normally belongs to the owner too, but a Letter is delivered into the other
    // player's hand (`side`): it sits there, unplayable, until it opens.
    c.side = zone === 'hand' && side != null ? side : c.owner; c.slot = -1;
    const P = s.players[c.side];
    c.faceUp = zone === 'grave' || zone === 'forge' || zone === 'banished';
    // Steep: a card that can Steep starts again at 0 whenever it comes to a hand.
    if (zone === 'hand' && d.steep) c.flags.steep = 0;
    if (zone === 'deck' && !bottom) P.deck.push(uid);
    else if (zone === 'deck') P.deck.unshift(uid);
    else P[zone].push(uid);
  }
  return true;
}

// ------------------------------------------------------------------ stats
// Effects negated: for good (`mute`, like a summon "with its effects negated") or for one turn (`muteTurn`).
export const isMuted = (s, c) => !!c && (!!c.flags.mute || c.flags.muteTurn === s.turn || elMuted(s, c));
// An Element lock (ctx.muteElement): until the end of the turn, units of that Element a player controls
// have their effects negated and cannot attack. Only units on the field are affected.
export const elMuted = (s, c) => {
  const m = s.elMute && c && c.zone === 'unit' && s.elMute[c.side];
  return !!m && m.turn === s.turn && CARDS[c.id].el === m.el;
};
// Locks on a player until the end of this turn: 'noSearch', 'noDeckSummon', 'noGraveSummon', 'noSpecial', 'noBurn'.
export const turnLock = (s, p, key) => !!(s.locks && s.locks[p] && s.locks[p][key] === s.turn);

// Auras are continuous effects on face-up field cards: fn(s, srcCard, targetCard) -> { atk, hp, kw: [], noAttack }
function auras(s, target) {
  const out = [];
  for (const u of fieldCards(s)) {
    const src = s.cards[u];
    if (!src.faceUp || isMuted(s, src)) continue;
    const d = CARDS[src.id];
    // A unit kept in the back row (as a Lasting card) uses its back-row auras instead.
    const inBack = src.zone === 'back' && d.kind === 'unit';
    for (const e of d.fx) {
      if (e.kind !== (inBack ? 'backAura' : 'aura')) continue;
      const r = e.aura(s, src, target);
      if (r) out.push(r);
    }
  }
  // Beacon: a card on top of its owner's deck shines from there (its Beacon auras work).
  for (const P of s.players) {
    const top = P.deck[P.deck.length - 1];
    if (top == null) continue;
    const src = s.cards[top];
    for (const e of CARDS[src.id].fx) {
      if (e.kind !== 'beacon') continue;
      const r = e.aura(s, src, target);
      if (r) out.push(r);
    }
  }
  return out;
}

// ---- Blockbound's own mechanics
export const STEEP_MAX = 3;
export const BLIGHT_MAX = 5;
// The top card of player p's deck, if it is a Beacon (it is shown to both players).
export function beaconTop(s, p) {
  const deck = s.players[p].deck;
  const u = deck[deck.length - 1];
  return u != null && CARDS[s.cards[u].id].fx.some((e) => e.kind === 'beacon' || e.kind === 'beaconQuick') ? u : null;
}
// Letters: cards in player p's hand that belong to the other player.
export const lettersIn = (s, p) => s.players[p].hand.filter((u) => s.cards[u].owner !== p);
// Player p's own cards in their hand (everything but Letters).
export const ownHand = (s, p) => s.players[p].hand.filter((u) => s.cards[u].owner === p);
export const blightOf = (s, u) => (s.cards[u] && s.cards[u].zone === 'unit' ? s.cards[u].flags.blight || 0 : 0);
// Sporeborn units (and anything not on the field as a unit) cannot carry Blight.
export const canBlight = (s, u) => !!s.cards[u] && s.cards[u].zone === 'unit' && !CARDS[s.cards[u].id].sporeborn;

function stat(s, uid, key) {
  const c = s.cards[uid];
  if (!c) return 0;
  const d = CARDS[c.id];
  let v = d[key] ?? 0;
  if (c.zone === 'unit' && c.faceUp) {
    for (const m of c.mods) if (!m.turn || m.turn === s.turn) v += m[key] || 0;
    for (const r of auras(s, c)) v += r[key] || 0;
  }
  return Math.max(0, v);
}

export const atkOf = (s, uid) => stat(s, uid, 'atk');
// HP: a unit's maximum HP (printed HP plus boosts) less the damage it has taken. Damage stays
// until the unit leaves the field; at 0 HP it is destroyed.
export const maxHpOf = (s, uid) => stat(s, uid, 'hp');
export const hpOf = (s, uid) => { const c = s.cards[uid]; return c ? Math.max(0, stat(s, uid, 'hp') - (c.zone === 'unit' ? c.dmg || 0 : 0)) : 0; };
// A unit on the field can have its Tier raised (flags.tierUp, until it leaves the field).
export const tierOf = (s, uid) => (CARDS[s.cards[uid].id].tier || 0) + ((s.cards[uid].zone === 'unit' && s.cards[uid].flags.tierUp) || 0);

export function hasKw(s, uid, kw) {
  const c = s.cards[uid];
  if (!c) return false;
  if (!c.faceUp && c.zone === 'unit') return false;
  const d = CARDS[c.id];
  if (d.kw.includes(kw)) return true;
  if (c.zone !== 'unit') return false;
  for (const m of c.mods) if ((!m.turn || m.turn === s.turn) && m.kw && m.kw.includes(kw)) return true;
  for (const r of auras(s, c)) if (r.kw && r.kw.includes(kw)) return true;
  return false;
}

// Frozen units cannot attack until the end of their controller's next turn.
export function isFrozen(s, uid) {
  const c = s.cards[uid];
  return !!c && c.zone === 'unit' && (c.flags.frozen || 0) >= s.turn;
}

export function restricted(s, uid, key) {
  const c = s.cards[uid];
  if (!c || c.zone !== 'unit') return false;
  if (c.flags[key] && (c.flags[key] === true || c.flags[key] === s.turn)) return true;
  if (key === 'noAttack' && isFrozen(s, uid)) return true;
  if (key === 'noAttack' && elMuted(s, c)) return true;
  for (const r of auras(s, c)) if (r[key]) return true;
  return false;
}

// Rules that face-up field cards impose on the whole duel, written as properties of the card:
//   lock(s, src, { p, uid, from })  true stops player p summoning (uid may be null for tokens)
//   graveSeal                       cards in graves cannot be banished, summoned or used (Echo)
//   exile                           units leaving the field for the grave are banished instead
export function ruleActive(s, key, ...args) {
  for (const u of fieldCards(s)) {
    const src = s.cards[u];
    if (!src || !src.faceUp || isMuted(s, src)) continue;
    if (src.zone === 'back' && CARDS[src.id].kind === 'unit') continue;
    const r = CARDS[src.id][key];
    if (!r) continue;
    if (typeof r !== 'function' || r(s, src, ...args)) return true;
  }
  return false;
}
// Per-turn summon restrictions a card puts on its own player (ctx.lock(p, 'only:<key>')): for the
// rest of the turn that player cannot summon units that fail the test. `from` is where the unit
// comes from ('hand', 'deck', 'grave', 'banished', 'forge', 'token' ...).
export const ONLY_LOCKS = {
  machine: (d) => d.kin === 'Machine',
  forgeTune: (d, from) => from !== 'forge' || stackKind(d) === 'tune',
  galeward: (d) => d.arch === 'galeward',
  duskrite: (d) => d.arch === 'duskrite' || d.el === 'lumen' || d.el === 'umbra',
  beastBird: (d) => d.kin === 'Beast' || d.kin === 'Bird',
  umbra: (d) => d.el === 'umbra',
  stone: (d) => d.el === 'stone',
};
const onlyLocked = (s, p, id, from) => {
  const l = s.locks && s.locks[p];
  if (!l || !id || !CARDS[id]) return false;
  for (const k in ONLY_LOCKS) if (l[`only:${k}`] === s.turn && !ONLY_LOCKS[k](CARDS[id], from)) return true;
  return false;
};
export const summonLocked = (s, p, uid, from, id = uid != null && s.cards[uid] ? s.cards[uid].id : null) => ruleActive(s, 'lock', { p, uid, from, id }) || onlyLocked(s, p, id, from);
// Cards that cannot be offered or used as Stack, Tune, Bond or Rite material (some tokens).
export const noMaterial = (s, u) => !!(s.cards[u] && CARDS[s.cards[u].id].noMaterial);

// Filters used by card scripts: { kind, el, kin, arch, maxTier, minTier, maxAtk, minAtk, maxHp, minHp, faceUp, not, mono, token, fn }
export function match(s, uid, f = {}) {
  const c = s.cards[uid];
  if (!c) return false;
  const d = CARDS[c.id];
  if (typeof f === 'function') return f(s, uid, c, d);
  if (f.kind && d.kind !== f.kind) return false;
  if (f.sub && d.sub !== f.sub) return false;
  if (f.el && d.el !== f.el) return false;
  if (f.kin && d.kin !== f.kin) return false;
  if (f.arch && d.arch !== f.arch) return false;
  if (f.maxTier != null && (d.kind !== 'unit' || d.tier > f.maxTier)) return false;
  if (f.minTier != null && (d.kind !== 'unit' || d.tier < f.minTier)) return false;
  if (f.maxAtk != null && (d.kind !== 'unit' || atkOf(s, uid) > f.maxAtk)) return false;
  if (f.minAtk != null && (d.kind !== 'unit' || atkOf(s, uid) < f.minAtk)) return false;
  if (f.faceUp != null && c.faceUp !== f.faceUp) return false;
  if (f.not != null && (Array.isArray(f.not) ? f.not.includes(uid) : f.not === uid)) return false;
  if (f.notId && d.id === f.notId) return false;
  if (f.mono != null && !!d.mono !== f.mono) return false;
  if (f.token != null && c.token !== f.token) return false;
  if (f.frozen != null && isFrozen(s, uid) !== f.frozen) return false;
  if (f.bond != null && !!d.bond !== f.bond) return false;
  if (f.minCounters != null && (c.counters || 0) < f.minCounters) return false;
  if (f.from && c.flags.from !== f.from) return false;
  if (f.maxHp != null && (d.kind !== 'unit' || hpOf(s, uid) > f.maxHp)) return false;
  if (f.minHp != null && (d.kind !== 'unit' || hpOf(s, uid) < f.minHp)) return false;
  if (f.fn && !f.fn(s, uid, c, d)) return false;
  return true;
}

// ------------------------------------------------------------------ bond summons
// A Bond unit lists one requirement (a filter) per material: `bond: [{ arch: 'rime' }, { kin: 'Beast' }]`.
// A set of units is valid if each requirement can be met by a different unit in it.
export function bondValid(s, bondDef, set) {
  const req = bondDef.bond;
  if (!req || set.length !== req.length || new Set(set).size !== set.length) return false;
  if (set.some((u) => !s.cards[u] || CARDS[s.cards[u].id].kind !== 'unit' || CARDS[s.cards[u].id].noMaterial)) return false;
  // Rules about the materials together, e.g. "with different Elements".
  if (bondDef.bondCheck && !bondDef.bondCheck(s, set)) return false;
  const used = new Array(set.length).fill(false);
  const fit = (i) => {
    if (i === req.length) return true;
    for (let j = 0; j < set.length; j++) {
      if (used[j] || !match(s, set[j], req[i])) continue;
      used[j] = true;
      if (fit(i + 1)) return true;
      used[j] = false;
    }
    return false;
  };
  return fit(0);
}

export function bondSets(s, bondDef, pool, limit = 64) {
  const n = bondDef.bond ? bondDef.bond.length : 0;
  const out = [];
  if (!n || pool.length < n) return out;
  const pick = (start, set) => {
    if (out.length >= limit) return;
    if (set.length === n) { if (bondValid(s, bondDef, set)) out.push(set.slice()); return; }
    for (let i = start; i < pool.length; i++) { set.push(pool[i]); pick(i + 1, set); set.pop(); }
  };
  pick(0, []);
  return out;
}

// ------------------------------------------------------------------ ascend summons
// A unit with `ascend: filter` can be summoned from the hand in place of a face-up unit you
// control that matches the filter. It needs no Normal Summon and no offerings.
export function ascendBases(s, p, uid) {
  const d = CARDS[s.cards[uid].id];
  if (!d.ascend) return [];
  return unitsOf(s, p).filter((u) => u !== uid && s.cards[u].faceUp && match(s, u, d.ascend));
}

// Tier a unit contributes to a stack: some units may count as one of several tiers.
export function stackTiers(d) { return d.stackAs ? [d.tier, ...d.stackAs] : [d.tier]; }
// The Tiers a unit counts as for a Stack, with any Tier it gained on the field.
export function unitTiers(s, u) {
  const c = s.cards[u], up = (c.zone === 'unit' && c.flags.tierUp) || 0;
  return stackTiers(CARDS[c.id]).map((t) => t + up);
}
// Tuners (for Tune Summons).
export const isTuner = (d) => !!d && (!!d.tuner || (d.kw || []).includes('tuner'));
// The kind of Stack a Forge unit uses: 'rank' (2 or more units of one Tier, like Rank Stacks),
// 'tune' (1 Tuner and 1 or more non-Tuners whose Tiers add up exactly) or 'stack' (Tiers add up).
export const stackKind = (d) => (!d || !d.stack ? null : d.stack.rank != null ? 'rank' : d.stack.tune ? 'tune' : 'stack');

// Does some subset of `pool` (uids) meet the monolith's stack requirement? Returns the subsets.
export function stackSets(s, monoDef, pool, limit = 64) {
  const req = monoDef.stack;
  if (!req) return [];
  // Only units that could be part of a set, smallest Tier first so the sum can stop the search early.
  const cand = pool.filter((u) => { const d = CARDS[s.cards[u].id]; return d.kind === 'unit' && (!d.mono || req.forgeMats) && !d.noMaterial && (!req.each || req.each(d)) && (req.rank == null || unitTiers(s, u).includes(req.rank)); });
  const low = cand.map((u) => Math.min(...unitTiers(s, u)));
  const min = req.min || 2, max = Math.min(req.max || 5, cand.length);
  const out = [], set = [];
  const walk = (start, sum) => {
    if (set.length >= min && stackValid(s, monoDef, set)) out.push(set.slice());
    if (set.length >= max) return;
    for (let i = start; i < cand.length && out.length < limit; i++) {
      if (req.rank == null && sum + low[i] > monoDef.tier) continue;
      set.push(cand[i]); walk(i + 1, sum + low[i]); set.pop();
    }
  };
  walk(0, 0);
  return out;
}

export function stackValid(s, monoDef, set) {
  const req = monoDef.stack;
  if (!req) return false;
  if (set.length < (req.min || 2) || set.length > (req.max || 5)) return false;
  const defs = set.map((u) => CARDS[s.cards[u].id]);
  // req.forgeMats: Forge units on the field can be materials too (a Rank Stack made from Tune units).
  if (defs.some((d) => d.kind !== 'unit' || (d.mono && !req.forgeMats) || d.noMaterial)) return false;
  if (req.each && !defs.every(req.each)) return false;
  if (req.some && !defs.some(req.some)) return false;
  // Rank Stack: every unit is (or can count as) the Rank's Tier; their Tiers are not added up.
  if (req.rank != null) return set.every((u) => unitTiers(s, u).includes(req.rank));
  // Tune Summon: exactly 1 Tuner among the units.
  if (req.tune && defs.filter(isTuner).length !== 1) return false;
  // Every combination of alternative tiers.
  let sums = new Set([0]);
  for (const u of set) {
    const next = new Set();
    for (const v of sums) for (const t of unitTiers(s, u)) next.add(v + t);
    sums = next;
  }
  return sums.has(monoDef.tier);
}

export function offeringsFor(s, p, d) {
  let n = d.offer != null ? (typeof d.offer === 'function' ? d.offer(s, p) : d.offer) : d.tier >= 7 ? 2 : d.tier >= 5 ? 1 : 0;
  // easyOffer: a rule on the field that lets a player offer 1 unit fewer.
  if (n > 0 && ruleActive(s, 'easyOffer', { p, d })) n -= 1;
  return n;
}
