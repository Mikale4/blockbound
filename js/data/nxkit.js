// Shared pieces for the newest archetypes (set 'nx'): small effect helpers, and builders that turn an
// archetype's cards into its starter deck, champion deck and Solo path.
import { CARDS } from '../engine/core.js';
import { arrive, fall, cast, ambush, canSelf, attacker, summoned } from './cardkit.js';

export const A = (arch) => (o = {}) => ({ arch, ...o });
export const live = (c, u) => u != null && c.onField(u);
export const UF = (a, o = {}) => ({ arch: a, kind: 'unit', mono: false, ...o });
export const isA = (c, u, a) => !!c.s.cards[u] && CARDS[c.s.cards[u].id].arch === a;
export const backSlot = (c, side = c.me) => c.s.players[side].back.indexOf(null) >= 0;
export const topOf = (c, p) => { const d = c.s.players[p].deck; return d.length ? d[d.length - 1] : null; };
export const countArch = (s, side, a, zone = 'unit') => Object.values(s.cards).filter((x) => x.zone === zone && x.side === side && CARDS[x.id].arch === a).length;
// `offer` for a Tier 5+ unit that needs 1 offering fewer while its owner controls a unit of the archetype.
export const archOffer = (a, base = 2) => Object.assign((s, p) => (countArch(s, p, a) > 0 ? base - 1 : base), { base });
export const graveArch = (s, side, a) => s.players[side].grave.filter((u) => CARDS[s.cards[u].id].arch === a).length;

// Set 1 Trap from the deck or grave (`now`: it can be activated this turn).
export function* setTrap(c, zone, f = {}, now = false) {
  const opts = (zone === 'deck' ? c.deck(c.me, f) : c.grave(c.me, f)).filter((u) => c.d(u).kind === 'trap');
  if (!opts.length || !backSlot(c)) return null;
  const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Trap' });
  if (u == null) return null;
  yield* c.setCard(u);
  if (now && c.s.cards[u]) c.s.cards[u].setTurn = 0;
  return u;
}
// Set 1 Spell (the same, for Spells).
export function* setSpell(c, zone, f = {}) {
  const opts = (zone === 'deck' ? c.deck(c.me, f) : c.grave(c.me, f)).filter((u) => c.d(u).kind === 'spell' && c.d(u).sub !== 'terrain');
  if (!opts.length || !backSlot(c)) return null;
  const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Spell' });
  if (u != null) yield* c.setCard(u);
  return u;
}

// Common effects. Each returns a full effect entry (text is written on the card).
export const arriveSearch = (f, o = {}) => arrive(function* (c) { yield* c.search(f); }, { nameOnce: true, cond: (c) => c.deck(c.me, f).length > 0, ...o });
export const fallSearch = (f, o = {}) => fall(function* (c) { yield* c.search(f); }, { nameOnce: true, cond: (c) => c.deck(c.me, f).length > 0, ...o });
export const arriveSummon = (zones, f, o = {}) => arrive(function* (c) { yield* c.summonFrom(zones, f, o.how || {}); }, { nameOnce: true, cond: (c) => c.canSummonFrom(zones, f), ...o });
export const fallSummon = (zones, f, o = {}) => fall(function* (c) { yield* c.summonFrom(zones, f); }, { nameOnce: true, cond: (c) => c.canSummonFrom(zones, f), ...o });
export const castSearch = (f, o = {}) => cast(function* (c) { yield* c.search(f); }, { cond: (c) => c.deck(c.me, f).length > 0, ...o });
export const castSummon = (zones, f, o = {}) => cast(function* (c) { yield* c.summonFrom(zones, f); }, { cond: (c) => c.canSummonFrom(zones, f), ...o });
// Traps for "When an opponent's unit declares an attack" and "When your opponent summons a unit".
export const onAttack = (run, cond = () => true) => cast(function* (c) { yield* run(c, attacker(c)); }, { when: 'attack', cond: (c) => live(c, attacker(c)) && cond(c) });
export const onSummon = (run, cond = () => true) => cast(function* (c) { yield* run(c, summoned(c)); }, { when: 'summon', cond: (c) => live(c, summoned(c)) && cond(c) });
// Ambush: summon this card from the hand, then do `then`.
export const ambushSelf = (when, then = null, cond = () => true) => ambush(when, function* (c) { if ((yield* c.summon(c.uid)) && then) yield* then(c); }, { cond: (c) => canSelf(c) && cond(c) });

// ------------------------------------------------------------------ decks
// Each starter holds the archetype's own cards; decks.js fills the rest with cards that suit it
// (see deckfill.js), so no generic staples are added here.
const copies = (c) => (c.limit === 1 || c.rarity === 'legendary' ? 1 : c.rarity === 'epic' ? 2 : 3);

// info: { arch: { name, master, mascot, blurb } }. Returns DECKS in the md.js shape.
export function buildDecks(list, info) {
  const out = {};
  for (const [a, x] of Object.entries(info)) {
    const mine = list.filter((c) => c.arch === a && c.collectible !== false && !c.token);
    const main = [], forge = [];
    for (const c of mine) (c.mono ? forge : main).push([c.id, c.mono ? Math.min(2, copies(c)) : copies(c)]);
    let n = main.reduce((k, [, m]) => k + m, 0);
    // Too many: trim the most-copied commons first.
    while (n > 40) { const i = main.findIndex(([id, m]) => m > 1 && CARDS_RAR(list, id) !== 'legendary'); if (i < 0) break; main[i][1]--; n--; }
    forge.push(['n_construct', 1]);
    out[a] = { name: x.name, mascot: x.mascot, blurb: x.blurb, main, forge, master: { name: x.master, extra: [] } };
  }
  return out;
}
const CARDS_RAR = (list, id) => (list.find((c) => c.id === id) || CARDS[id] || {}).rarity;

// ------------------------------------------------------------------ Solo paths
// people: four [name, title, blurb]. Rewards: a common unit, a rare, a Forge card and the legendary.
// A second path for an archetype that already has one: give it its own key, `arch` (the archetype
// it duels with) and `rewards` (the four card ids, usually its new support cards).
export function buildSolo(list, info) {
  const out = {};
  for (const [key, x] of Object.entries(info)) {
    const a = x.arch || key;
    const mine = list.filter((c) => c.arch === a && c.collectible !== false && !c.token && (!x.only || x.only.includes(c.id)));
    const pick = (fn) => (mine.find(fn) || mine[0]).id;
    const r = x.rewards || [
      pick((c) => c.kind === 'unit' && !c.mono && c.rarity === 'common'),
      pick((c) => c.rarity === 'rare'),
      pick((c) => c.mono),
      pick((c) => c.rarity === 'legendary'),
    ];
    const lv = [['starter', 'easy', 120], ['starter', 'normal', 160], ['master', 'normal', 220], ['master', 'master', 400]];
    out[key] = { name: x.path, mascot: x.mascot || r[3], ...(x.arch ? { arch: a } : {}), stages: x.people.map(([name, title, blurb], i) => ({ name, title, deck: lv[i][0], level: lv[i][1], crystals: lv[i][2], cards: [r[i]], blurb })) };
  }
  return out;
}

// ------------------------------------------------------------------ Scales (shared by every Scale archetype)
// Units with a Scale go face-up in the back row. With 2 Scales there, once per turn (for all your
// Scales together) summon up to 2 units from your hand and/or grave whose Tiers are between them.
export const scalesOf = (c) => c.backs(c.me).filter((u) => c.d(u).kind === 'unit' && c.d(u).scale != null);
export const betweenScales = (c) => {
  const sc = scalesOf(c).map((u) => c.d(u).scale);
  if (sc.length < 2) return null;
  const lo = Math.min(...sc), hi = Math.max(...sc);
  return { kind: 'unit', mono: false, fn: (s, u, card, d) => d.tier > lo && d.tier < hi };
};
export const scaleFx = () => [
  { kind: 'handAct', run: function* (c) { yield* c.toBack(c.uid); }, cond: (c) => c.freeBack(c.me) > 0 && scalesOf(c).length < 2 },
  { kind: 'backAct', run: function* (c) { c.lock(c.me, 'scaled'); yield* c.summonFrom(['hand', 'grave'], betweenScales(c) || { fn: () => false }, { count: 2, min: 1 }); },
    cond: (c) => !c.locked(c.me, 'scaled') && !!betweenScales(c) && c.canSummonFrom(['hand', 'grave'], betweenScales(c)) },
];
export const scaleText = (n) => `Scale ${n}.\nHand Act: Put this card face-up in your back row.\nBack Act (once per turn for all your Scales): If you have 2 Scales in your back row, summon up to 2 units from your hand and/or grave whose Tiers are between them (no offerings needed).`;
