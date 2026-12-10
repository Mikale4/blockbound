// Blockbound Originals: five archetypes built on rules that belong to Blockbound alone. A new
// player picks one of these as their first deck.
//   Lanternkeep  lanterns hung on top of your deck: Beacons work from there, and Kindle when drawn
//   Rustbloom    Blight that eats a unit's HP every turn and spreads to the units beside it
//   Goldseam     golems mended with gold: the more damage they carry, the harder they hit
//   Ravenpost    Letters delivered into your opponent's hand: they draw less, then the Letter opens
//   Steepwood    cards that steep in your hand and grow stronger the longer you hold them
import { CARDS, unitsOf, lettersIn, beaconTop, blightOf } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atEnd, watch, handAct, hit, quick, canSelf, self, mineUp, theirsUp, isArch,
  oppUnit, myUnit, oppField, oppBack, U, M, B, S, T, beacon, beaconQuick, kindle, scar, opened,
} from './cardkit.js';
import { A, live, UF, arriveSearch, castSearch, onAttack, onSummon, ambushSelf, buildDecks, buildSolo } from './nxkit.js';

const lk = A('lantern'), rb = A('rustbloom'), gs = A('goldseam'), rp = A('ravenpost'), st = A('steepwood');
// An offering count that changes with the duel (`base`: the usual count, shown on the card).
const offerFn = (n, fn) => Object.assign(fn, { base: n });

// ================================================================ Lanternkeep helpers
const isBeaconDef = (d) => d.fx.some((e) => e.kind === 'beacon' || e.kind === 'beaconQuick');
const isLight = (d) => isBeaconDef(d) || d.fx.some((e) => e.kind === 'kindle');
// Which card to hang (or keep on top): Beacons first, then Kindle cards, the strongest first.
const lightScore = (s, u) => {
  const d = CARDS[s.cards[u].id];
  return (isBeaconDef(d) ? 3 : 0) + (d.fx.some((e) => e.kind === 'kindle') ? 2 : 0) + (d.rarity === 'legendary' ? 1 : 0) + (d.tier || 0) / 10;
};
const lit = (s, side) => beaconTop(s, side) != null;
const hangable = (c) => c.hand(c.me, { arch: 'lantern' }).filter((u) => u !== c.uid);
function* hangOne(c) {
  const opts = hangable(c);
  if (!opts.length) return null;
  const [u] = yield* c.choose(opts, { kind: 'pick', prompt: 'Hang 1 card: put it on top of your deck', ai: lightScore });
  if (u != null) yield* c.hang(u);
  return u;
}
// "You may hang 1 Lanternkeep card from your hand" (the AI does when it has a Beacon or Kindle card).
function* mayHang(c) {
  if (!hangable(c).length) return null;
  if (!(yield* c.ask('Hang a Lanternkeep card on top of your deck?', hangable(c).some((u) => isLight(c.d(u)))))) return null;
  return yield* hangOne(c);
}
const hangAtEnd = () => atEnd(function* (c) { yield* mayHang(c); }, { cond: (c) => hangable(c).length > 0 });
// Look at the top n cards of your deck and put 1 of them on top (the rest: the bottom, or stay).
function* tendTop(c, n, rest = 'bottom') {
  const top = c.s.players[c.me].deck.slice(-n).reverse();
  if (!top.length) return;
  const [k] = yield* c.choose(top, { kind: 'pick', prompt: `Choose 1 to put on top of your deck${rest === 'bottom' ? ' (the rest go to the bottom)' : ''}`, ai: lightScore });
  if (rest === 'bottom') yield* c.toDeckBottom(top.filter((u) => u !== k));
  if (k != null) yield* c.toDeckTop(k);
}

// ================================================================ Rustbloom helpers
const RB = { sporeborn: true };
const blighted = (c, side) => c.units(side).filter((u) => c.blightOf(u) > 0);
const blightOnSide = (s, side) => unitsOf(s, side).reduce((n, u) => n + blightOf(s, u), 0);

// ================================================================ Goldseam helpers
// Goldseam: the unit gains ATK equal to the damage on it (k times, up to cap).
const seam = (k = 1, cap = Infinity, more = null) => aura((s, src, t) => (self(src, t) ? { atk: Math.min(cap, k * (t.dmg || 0)), ...(more || {}) } : null));
const gsUnits = (c) => c.units(c.me, { arch: 'goldseam' });
const hpScore = (s, u) => CARDS[s.cards[u].id].hp - (s.cards[u].dmg || 0);
const dmgScore = (s, u) => s.cards[u].dmg || 0;

// ================================================================ Ravenpost helpers
const LETTER = { arch: 'ravenpost', sub: 'letter' };
const lettersHeld = (s, p) => lettersIn(s, p).length;
const deliverable = (c, zones) => zones.flatMap((z) => (z === 'deck' ? c.deck(c.me, LETTER) : z === 'grave' ? c.grave(c.me, LETTER) : c.hand(c.me, LETTER)));
function* deliverOne(c, zones, f = null) {
  const opts = deliverable(c, zones).filter((u) => u !== c.uid && (!f || f(u)));
  if (!opts.length) return null;
  const [u] = yield* c.choose(opts, { kind: 'pick', prompt: 'Choose a Letter to deliver to your opponent', ai: (s, x) => CARDS[s.cards[x].id].letterValue || 1 });
  if (u != null) yield* c.deliver(u);
  return u;
}
// A Letter: activated from the hand, it is delivered into the opponent's hand; it opens at the end of their turn.
const letter = (id, name, rarity, text, open, art, { letterValue = 1.5, openFx = {}, ...o } = {}) => S(id, name, 'letter', rarity, {
  ...rp(), handValue: 1.2, letterValue, ...o,
  text: `Activate: deliver this card into your opponent's hand.\nOpened: ${text}`,
  fx: [cast(function* (c) { yield* c.deliver(c.uid); }), opened(open, openFx)],
  art,
});

// ================================================================ Steepwood helpers
const stp = (c) => c.steep(c.uid);
const steepIn = (c) => c.hand(c.me).filter((u) => c.d(u).steep && u !== c.uid);
// steepWant: how much Steep the AI waits for before playing it; steepHold: how keen it is to wait.
const STEEP = (want = 0, hold = 0) => ({ steep: true, steepWant: want, steepHold: hold });

const LIST = [
  // ================================================================ LANTERNKEEP (Lumen)
  U('lk_wick', 'Lanternkeep Wick', 'lumen', 'Spirit', 3, 1000, 2000, 'common', {
    ...lk(), text: 'Arrive: Look at the top 3 cards of your deck. Put 1 of them on top and the rest on the bottom. Once per turn by name.',
    fx: [arrive(function* (c) { yield* tendTop(c, 3); }, { nameOnce: true, cond: (c) => c.deck(c.me).length > 1 })],
    art: ['spirit', pal('lumen', { c: 0xffe8a8, c2: 0xd9a03c })],
  }),
  U('lk_lamplighter', 'Lanternkeep Lamplighter', 'lumen', 'Fairy', 4, 1500, 2500, 'common', {
    ...lk(), text: 'Arrive: Add 1 Lanternkeep card from your deck to your hand. Once per turn by name.\nAt the end of your turn: you may hang 1 Lanternkeep card from your hand.',
    fx: [arriveSearch({ arch: 'lantern', notId: 'lk_lamplighter' }), hangAtEnd()],
    art: ['mage', pal('lumen', { c: 0x3a4a7a, c2: 0xd9a03c, hat: 'top', lantern: true })],
  }),
  U('lk_halden', 'Beacon Knight Halden', 'lumen', 'Warrior', 4, 1700, 2800, 'rare', {
    ...lk(), beaconValue: 1.4, text: 'Beacon: Your opponent\'s units lose 400 ATK.\nKindle: You may summon this card.',
    fx: [beacon((s, src, t) => (theirsUp(src, t) ? { atk: -400 } : null)), kindle(function* (c) { yield* c.summon(c.uid); }, { optional: true, cond: canSelf })],
    art: ['knight', pal('lumen', { c: 0xd9a03c, c2: 0x3a4a7a, weapon: 'lance', helm: 'visor' })],
  }),
  U('lk_hound', 'Glimmer Hound', 'lumen', 'Beast', 3, 1300, 2200, 'common', {
    ...lk(), beaconValue: 1.2, text: 'Beacon: Your units cannot be destroyed by card effects.\nKindle: You may summon this card.',
    fx: [beacon((s, src, t) => (mineUp(src, t) ? { effectSafe: true } : null)), kindle(function* (c) { yield* c.summon(c.uid); }, { optional: true, cond: canSelf })],
    art: ['beast', pal('lumen', { c: 0xfff2c0, c2: 0xd9a03c, ears: true, tail: true })],
  }),
  U('lk_ilse', 'Lanternkeep Warden Ilse', 'lumen', 'Fairy', 4, 1600, 2600, 'rare', {
    ...lk(), beaconValue: 1.6, text: 'Beacon Quick: When an opponent\'s unit declares an attack: snuff this card to negate the attack, then summon this card from your grave.',
    fx: [beaconQuick('attack', function* (c) { c.negateAttack(); if (canSelf(c)) yield* c.summon(c.uid); })],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0xd9a03c, weapon: 'staff', helm: 'halo', shield: true })],
  }),
  U('lk_owl', 'Snuffwing Owl', 'lumen', 'Bird', 3, 1200, 2000, 'common', {
    ...lk(), beaconValue: 1.4, text: 'Beacon Quick: When your opponent activates a Spell: snuff this card to negate it.\nArrive: If a Beacon is on top of your deck, draw 1 card. Once per turn by name.',
    fx: [
      beaconQuick('spell', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => !!c.eventLink() }),
      arrive(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => lit(c.s, c.me) }),
    ],
    art: ['bird', pal('lumen', { kind: 'owl', c: 0xe9e4d4, c2: 0x8a6a3a })],
  }),
  U('lk_moth', 'Lantern Moth', 'lumen', 'Insect', 2, 700, 1400, 'common', {
    ...lk(), beaconValue: 0.8, text: 'Beacon: Your units gain 300 HP.\nKindle: Draw 1 card.',
    fx: [beacon((s, src, t) => (mineUp(src, t) ? { hp: 300 } : null)), kindle(function* (c) { yield* c.draw(1); })],
    art: ['insect', pal('lumen', { kind: 'moth', c: 0xfff2c0, c2: 0xd9a03c, glow: true })],
  }),
  U('lk_aurelle', 'Keeper of the Flame Aurelle', 'lumen', 'Fairy', 7, 2600, 5200, 'epic', {
    ...lk(), offer: offerFn(2, (s, p) => (lit(s, p) ? 1 : 2)),
    text: 'Needs only 1 offering while a Beacon is on top of your deck.\nArrive: Destroy 1 card your opponent controls.\nWhile a Beacon is on top of your deck, this card gains 600 ATK.',
    fx: [
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }),
      aura((s, src, t) => (self(src, t) && lit(s, src.side) ? { atk: 600 } : null)),
    ],
    art: ['mage', pal('lumen', { c: 0xffffff, c2: 0xd9a03c, hat: 'mitre', lantern: true, staff: true, size: 1.3 })],
  }),
  U('lk_solenne', 'Grand Beacon Solenne', 'lumen', 'Fairy', 8, 3000, 6500, 'legendary', {
    ...lk(), limit: 1, beaconValue: 2, text: 'Beacon: Your units gain 500 ATK.\nKindle: You may summon this card.\nArrive: Destroy 1 card your opponent controls.',
    fx: [
      beacon((s, src, t) => (mineUp(src, t) ? { atk: 500 } : null)),
      kindle(function* (c) { yield* c.summon(c.uid); }, { optional: true, cond: canSelf }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }),
    ],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, wings: true, helm: 'sun', weapon: 'lance', size: 1.45 })],
  }),
  S('lk_hang', 'Hang the Lantern', 'normal', 'common', {
    ...lk(), text: 'Add 1 Lanternkeep card from your deck to your hand, then you may hang 1 Lanternkeep card from your hand (put it on top of your deck).',
    fx: [cast(function* (c) { yield* c.search({ arch: 'lantern' }); yield* mayHang(c); }, { cond: (c) => c.deck(c.me, { arch: 'lantern' }).length > 0 })],
    art: ['icon', { i: 'lantern', c: 0xffe066, c2: 0x3a4a7a, a: 0xfff6e0 }],
  }),
  S('lk_festival', 'Lantern Festival', 'cont', 'rare', {
    ...lk(), text: 'Lasting.\nAt the end of your turn: you may hang 1 Lanternkeep card from your hand.\nWhile a Beacon is on top of your deck, your Lanternkeep units gain 300 ATK.',
    fx: [cast(function* () {}), hangAtEnd(), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'lantern') && lit(s, src.side) ? { atk: 300 } : null))],
    art: ['icon', { i: 'lantern', c: 0xff7a3c, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  T('lk_shine', 'Shine Out', 'normal', 'common', {
    ...lk(), text: 'When an opponent\'s unit declares an attack: if a Beacon is on top of your deck, negate the attack and draw 1 card.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.draw(1); }, (c) => lit(c.s, c.me))],
    art: ['icon', { i: 'sun', c: 0xfff6e0, c2: 0xd9a03c, a: 0xffe066 }],
  }),
  S('lk_searchlight', 'Searchlight', 'quick', 'common', {
    ...lk(), text: 'Draw 1 card, then you may hang 1 Lanternkeep card from your hand.',
    fx: [cast(function* (c) { yield* c.draw(1); yield* mayHang(c); })],
    art: ['icon', { i: 'eye', c: 0xffe066, c2: 0x1a1f38, a: 0xfff6e0 }],
  }),
  S('lk_lighthouse', 'The Last Lighthouse', 'terrain', 'rare', {
    ...lk(), text: 'Terrain. Lanternkeep units gain 300 ATK and 300 HP.\nAct (once per turn): Look at the top 3 cards of your deck and put 1 of them on top.',
    fx: [cast(function* () {}), aura((s, src, t) => (t.zone === 'unit' && t.faceUp && isArch(t, 'lantern') ? { atk: 300, hp: 300 } : null)), act(function* (c) { yield* tendTop(c, 3, 'stay'); }, { cond: (c) => c.deck(c.me).length > 1 })],
    art: ['tower', pal('lumen', { c: 0xe9e4d4, c2: 0x9a2a3a, bells: true })],
  }),
  B('lk_wyrm', 'Lightbringer Wyrm', 'lumen', 'Dragon', 7, 2700, 5500, 'epic', [{ arch: 'lantern' }, { kind: 'unit' }], '1 Lanternkeep unit and 1 other unit', {
    ...lk(), text: 'Bond: 1 Lanternkeep unit + 1 other unit.\nArrive: Draw 1 card, then you may hang 1 Lanternkeep card from your hand.\nWhile a Beacon is on top of your deck, your Lanternkeep units gain 400 ATK.',
    fx: [arrive(function* (c) { yield* c.draw(1); yield* mayHang(c); }), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'lantern') && lit(s, src.side) ? { atk: 400 } : null))],
    art: ['drake', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, size: 1.35 })],
  }),
  M('lk_colossus', 'Lighthouse Colossus', 'lumen', 'Golem', 8, 2600, 7000, 'epic', { min: 2, max: 3, some: (d) => d.arch === 'lantern' }, {
    ...lk(), text: 'Stack: 2 or 3 units whose Tiers add up to 8, including a Lanternkeep unit.\nArrive: Look at the top 3 cards of your deck and put 1 of them on top.\nQuick (once per turn): When your opponent activates a card or effect: send the top card of your deck to the grave; if it was a Beacon, negate that activation.',
    fx: [
      arrive(function* (c) { yield* tendTop(c, 3, 'stay'); }, { cond: (c) => c.deck(c.me).length > 1 }),
      quick('activate', function* (c) { const was = lit(c.s, c.me); yield* c.mill(1); if (was) c.negateLink(c.eventLink()); }, { cond: (c) => lit(c.s, c.me) && !!c.eventLink() }),
    ],
    art: ['golem', pal('lumen', { c: 0xe9e4d4, c2: 0x9a2a3a, windows: true, crown: true, size: 1.45 })],
  }),

  // ================================================================ RUSTBLOOM (Grove)
  U('rb_sporeling', 'Rustbloom Sporeling', 'grove', 'Plant', 2, 600, 1300, 'common', {
    ...rb(), ...RB, text: 'Sporeborn.\nFall: Give 1 Blight to 1 unit your opponent controls.',
    fx: [fall(function* (c) { yield* c.blight(c.target, 1); }, { target: oppUnit() })],
    art: ['sprout', pal('grove', { c: 0x8a6a3a, c2: 0xc85a2a, flower: true })],
  }),
  U('rb_puffcap', 'Rustbloom Puffcap', 'grove', 'Plant', 3, 1000, 2000, 'common', {
    ...rb(), ...RB, text: 'Sporeborn.\nArrive: Give 1 Blight to 1 unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.blight(c.target, 1); }, { target: oppUnit() })],
    art: ['sprout', pal('grove', { c: 0xc85a2a, c2: 0xf2e3c4 })],
  }),
  U('rb_mycologist', 'Rustbloom Mycologist', 'grove', 'Mage', 4, 1500, 2500, 'common', {
    ...rb(), ...RB, text: 'Sporeborn.\nArrive: Add 1 Rustbloom card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'rustbloom', notId: 'rb_mycologist' })],
    art: ['mage', pal('grove', { c: 0x6a4a2a, c2: 0xc85a2a, hat: 'point', staff: true })],
  }),
  U('rb_rotknight', 'Rustbloom Rotknight', 'grove', 'Warrior', 4, 1800, 2700, 'rare', {
    ...rb(), ...RB, text: 'Sporeborn.\nScar: Give 2 Blight to the unit that battled this card.',
    fx: [scar(function* (c) { if (live(c, c.extra.foe)) yield* c.blight(c.extra.foe, 2); })],
    art: ['knight', pal('grove', { c: 0x8a5a2a, c2: 0x4f9a3e, weapon: 'axe', helm: 'horns' })],
  }),
  U('rb_thornback', 'Rustbloom Thornback', 'grove', 'Beast', 4, 1200, 3600, 'common', {
    ...rb(), ...RB, kw: ['guard'], text: 'Sporeborn. Guard.\nScar: Give 1 Blight to the unit that battled this card.',
    fx: [scar(function* (c) { if (live(c, c.extra.foe)) yield* c.blight(c.extra.foe, 1); })],
    art: ['beast', pal('grove', { c: 0x6a5a3a, c2: 0xc85a2a, moss: true, bulk: true })],
  }),
  U('rb_bloomer', 'Rustbloom Bloomer', 'grove', 'Plant', 3, 1100, 1800, 'rare', {
    ...rb(), ...RB, text: 'Sporeborn.\nAct (once per turn): Double the Blight on 1 unit your opponent controls (up to 5).',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.blight(c.target, c.blightOf(c.target)); }, { target: oppUnit({ test: (c, u) => c.blightOf(u) > 0 && c.blightOf(u) < 5 }) })],
    art: ['treant', pal('grove', { c: 0x8a6a3a, c2: 0xc85a2a, flowers: true })],
  }),
  U('rb_harvester', 'Rustbloom Harvester', 'grove', 'Insect', 4, 1500, 2400, 'rare', {
    ...rb(), ...RB, text: 'Sporeborn.\nThis card gains 200 ATK for each Blight on your opponent\'s units.\nAct (once per turn): Destroy 1 unit your opponent controls that has 3 or more Blight.',
    fx: [
      aura((s, src, t) => (self(src, t) ? { atk: 200 * blightOnSide(s, 1 - src.side) } : null)),
      act(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppUnit({ test: (c, u) => c.blightOf(u) >= 3 }) }),
    ],
    art: ['insect', pal('grove', { kind: 'mantis', c: 0x8a6a3a, c2: 0xc85a2a })],
  }),
  U('rb_sporemother', 'Rustbloom Sporemother', 'grove', 'Plant', 6, 2200, 4600, 'epic', {
    ...rb(), ...RB, text: 'Sporeborn.\nAt the end of your turn: give 1 Blight to each unit your opponent controls.',
    fx: [atEnd(function* (c) { yield* c.blight(c.units(c.opp), 1); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['treant', pal('grove', { c: 0x6a4a2a, c2: 0xc85a2a, mother: true, flowers: true, size: 1.25 })],
  }),
  U('rb_morrot', 'Decay Wyrm Mor\'rot', 'grove', 'Wyrm', 8, 3000, 6500, 'legendary', {
    ...rb(), ...RB, limit: 1, offer: offerFn(2, (s, p) => (blightOnSide(s, 1 - p) > 0 ? 1 : 2)),
    text: 'Sporeborn. Needs only 1 offering while your opponent controls a unit with Blight.\nArrive: Give 2 Blight to each unit your opponent controls.\nYour opponent\'s units lose 200 ATK for each Blight on them.',
    fx: [
      arrive(function* (c) { yield* c.blight(c.units(c.opp), 2); }, { cond: (c) => c.units(c.opp).length > 0 }),
      aura((s, src, t) => (theirsUp(src, t) && t.flags.blight ? { atk: -200 * t.flags.blight } : null)),
    ],
    art: ['drake', pal('grove', { c: 0x5a4a2a, c2: 0xc85a2a, size: 1.45 })],
  }),
  S('rb_burst', 'Spore Burst', 'normal', 'common', {
    ...rb(), text: 'Give 1 Blight to up to 2 units your opponent controls.',
    fx: [cast(function* (c) { yield* c.blight(c.targets.filter((u) => live(c, u)), 1); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['icon', { i: 'smoke', c: 0xc85a2a, c2: 0x2f3a1a, a: 0xc4ff6b }],
  }),
  S('rb_creep', 'Creeping Rot', 'cont', 'rare', {
    ...rb(), text: 'Lasting. Your opponent\'s units lose 200 ATK for each Blight on them.',
    fx: [cast(function* () {}), aura((s, src, t) => (theirsUp(src, t) && t.flags.blight ? { atk: -200 * t.flags.blight } : null))],
    art: ['icon', { i: 'thorn', c: 0x8a6a3a, c2: 0x2f3a1a, a: 0xc4ff6b }],
  }),
  S('rb_grove', 'The Rusted Grove', 'terrain', 'rare', {
    ...rb(), blightBoost: true, text: 'Terrain. Blight deals 300 damage for each Blight instead of 200.\nAct (once per turn): Give 1 Blight to 1 unit your opponent controls.',
    fx: [cast(function* () {}), act(function* (c) { yield* c.blight(c.target, 1); }, { target: oppUnit({ test: (c, u) => c.canBlight(u) }) })],
    art: ['icon', { i: 'forest', c: 0x8a6a3a, c2: 0xc85a2a, a: 0xc4ff6b }],
  }),
  T('rb_spores', 'Rust Spores', 'normal', 'common', {
    ...rb(), text: 'When your opponent summons a unit: give it 2 Blight.',
    fx: [onSummon(function* (c, u) { yield* c.blight(u, 2); }, (c) => c.canBlight(c.event.uid))],
    art: ['icon', { i: 'flower', c: 0xc85a2a, c2: 0x2f3a1a, a: 0xc4ff6b }],
  }),
  T('rb_snare', 'Withering Snare', 'normal', 'common', {
    ...rb(), text: 'When an opponent\'s unit declares an attack: give it 2 Blight. If it then has 3 or more Blight, negate the attack.',
    fx: [onAttack(function* (c, a) { yield* c.blight(a, 2); if (c.blightOf(a) >= 3) c.negateAttack(); })],
    art: ['icon', { i: 'web', c: 0xc85a2a, c2: 0x2f3a1a, a: 0xc4ff6b }],
  }),
  S('rb_bloomtime', 'Bloom Time', 'quick', 'rare', {
    ...rb(), text: 'Each unit your opponent controls that has Blight gets 1 more.',
    fx: [cast(function* (c) { yield* c.blight(blighted(c, c.opp), 1); }, { cond: (c) => blighted(c, c.opp).length > 0 })],
    art: ['icon', { i: 'leaf', c: 0xc85a2a, c2: 0x2f3a1a, a: 0xc4ff6b }],
  }),
  B('rb_colony', 'Rustbloom Colony', 'grove', 'Plant', 7, 2500, 5200, 'epic', [{ arch: 'rustbloom' }, { arch: 'rustbloom' }], '2 Rustbloom units', {
    ...rb(), ...RB, text: 'Sporeborn. Bond: 2 Rustbloom units.\nArrive: Give 2 Blight to up to 2 units your opponent controls.\nYour opponent\'s units with 3 or more Blight cannot attack.',
    fx: [
      arrive(function* (c) { yield* c.blight(c.targets.filter((u) => live(c, u)), 2); }, { target: oppUnit({ count: 2, min: 1 }) }),
      aura((s, src, t) => (theirsUp(src, t) && (t.flags.blight || 0) >= 3 ? { noAttack: true } : null)),
    ],
    art: ['treant', pal('grove', { c: 0x6a4a2a, c2: 0xc85a2a, tower: true, size: 1.3 })],
  }),
  M('rb_elder', 'Elder Fungus Omphal', 'grove', 'Plant', 8, 2800, 7000, 'epic', { min: 2, max: 3, some: (d) => d.arch === 'rustbloom' }, {
    ...rb(), ...RB, text: 'Sporeborn. Stack: 2 or 3 units whose Tiers add up to 8, including a Rustbloom unit.\nArrive: Destroy each unit your opponent controls that has 3 or more Blight, then draw 1 card for each (up to 2).',
    fx: [arrive(function* (c) { const gone = yield* c.destroy(c.units(c.opp).filter((u) => c.blightOf(u) >= 3)); const n = Math.min(2, (gone || []).length); if (n) yield* c.draw(n); }, { cond: (c) => c.units(c.opp).some((u) => c.blightOf(u) >= 3) })],
    art: ['golem', pal('grove', { c: 0x8a6a3a, c2: 0xc85a2a, moss: true, round: true, size: 1.4 })],
  }),

  // ================================================================ GOLDSEAM (Stone)
  U('gs_pup', 'Goldseam Shardpup', 'stone', 'Beast', 3, 600, 3000, 'common', {
    ...gs(), text: 'Goldseam.\nArrive: Deal 1200 damage to this card.',
    fx: [seam(), arrive(function* (c) { yield* c.hurt(c.uid, 1200); })],
    art: ['beast', pal('stone', { c: 0x8f958c, c2: 0xffd24a, ears: true })],
  }),
  U('gs_potter', 'Goldseam Potter', 'stone', 'Golem', 4, 1000, 3600, 'common', {
    ...gs(), text: 'Goldseam.\nArrive: Add 1 Goldseam card from your deck to your hand. Once per turn by name.',
    fx: [seam(), arriveSearch({ arch: 'goldseam', notId: 'gs_potter' })],
    art: ['golem', pal('stone', { c: 0xb08a5a, c2: 0xffd24a, round: true })],
  }),
  U('gs_sentinel', 'Goldseam Sentinel', 'stone', 'Golem', 4, 500, 5200, 'common', {
    ...gs(), kw: ['guard'], text: 'Goldseam. Guard.',
    fx: [seam()],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0xffd24a, shield: true })],
  }),
  U('gs_brawler', 'Goldseam Brawler', 'stone', 'Golem', 4, 1300, 3800, 'rare', {
    ...gs(), text: 'Goldseam.\nScar: Deal damage equal to the battle damage this card took to the unit that battled it.',
    fx: [seam(), scar(function* (c) { if (live(c, c.extra.foe) && c.extra.dmg > 0) yield* c.hurt(c.extra.foe, c.extra.dmg); })],
    art: ['golem', pal('stone', { c: 0x6a6f68, c2: 0xffd24a, horns: true })],
  }),
  U('gs_pourer', 'Goldseam Pourer', 'stone', 'Golem', 4, 1100, 3400, 'rare', {
    ...gs(), text: 'Goldseam.\nAct (once per turn): Move up to 1500 damage from 1 Goldseam unit you control onto 1 unit your opponent controls.',
    fx: [seam(), act(function* (c) {
      const t = c.target, mine = gsUnits(c).filter((u) => c.hurtBy(u) > 0);
      if (!live(c, t) || !mine.length) return;
      const [g] = yield* c.choose(mine, { kind: 'pick', prompt: 'Pour damage from 1 Goldseam unit', ai: dmgScore });
      const n = Math.min(1500, c.hurtBy(g));
      yield* c.mend(g, n);
      yield* c.hurt(t, n);
    }, { target: oppUnit(), cond: (c) => gsUnits(c).some((u) => c.hurtBy(u) > 0) })],
    art: ['golem', pal('stone', { c: 0xb08a5a, c2: 0xffd24a, crystals: true })],
  }),
  U('gs_tinker', 'Goldseam Tinker', 'stone', 'Golem', 2, 400, 2200, 'common', {
    ...gs(), text: 'Goldseam.\nFall: Add 1 Goldseam card from your grave to your hand, except Goldseam Tinker. Once per turn by name.',
    fx: [seam(), fall(function* (c) { yield* c.recover({ arch: 'goldseam', notId: 'gs_tinker' }); }, { nameOnce: true, cond: (c) => c.grave(c.me, { arch: 'goldseam', notId: 'gs_tinker' }).length > 0 })],
    art: ['golem', pal('stone', { c: 0xc9c3b5, c2: 0xffd24a, gears: true, size: 0.8 })],
  }),
  U('gs_kilnwarden', 'Goldseam Kilnwarden', 'stone', 'Golem', 6, 1500, 6500, 'epic', {
    ...gs(), text: 'Goldseam.\nAct (once per turn): Deal 1000 damage to up to 2 Goldseam units you control that have more than 1000 HP left, then draw 1 card.',
    fx: [seam(), act(function* (c) {
      const opts = gsUnits(c).filter((u) => c.hp(u) > 1000);
      const picks = yield* c.choose(opts, { kind: 'pick', count: 2, min: 1, prompt: 'Deal 1000 damage to up to 2 Goldseam units', ai: hpScore });
      yield* c.hurt(picks, 1000);
      yield* c.draw(1);
    }, { cond: (c) => gsUnits(c).some((u) => c.hp(u) > 1000) })],
    art: ['golem', pal('stone', { c: 0x6a3a2a, c2: 0xffd24a, windows: true, size: 1.25 })],
  }),
  U('gs_kintsu', 'Goldseam Colossus Kintsu', 'stone', 'Golem', 8, 1500, 9000, 'legendary', {
    ...gs(), limit: 1, kw: ['sturdy'], text: 'Goldseam, twice over: this card gains ATK equal to twice the damage on it (up to 5000). Sturdy.\nArrive: Deal 2000 damage to this card.',
    fx: [seam(2, 5000), arrive(function* (c) { yield* c.hurt(c.uid, 2000); })],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0xffd24a, crown: true, crystals: true, size: 1.5 })],
  }),
  S('gs_glaze', 'Crackle Glaze', 'quick', 'common', {
    ...gs(), text: 'Deal 1000 damage to 1 Goldseam unit you control that has more than 1000 HP left, then draw 1 card.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.hurt(c.target, 1000); yield* c.draw(1); }, { target: myUnit({ filter: { arch: 'goldseam' }, test: (c, u) => c.hp(u) > 1000, ai: hpScore }) })],
    art: ['icon', { i: 'shards', c: 0xffd24a, c2: 0x5f645e, a: 0xfff6e0 }],
  }),
  S('gs_mend', 'Mend with Gold', 'normal', 'rare', {
    ...gs(), text: 'Remove all damage from 1 Goldseam unit you control. It gains ATK equal to the damage removed, for good.',
    fx: [cast(function* (c) { const t = c.target; if (!live(c, t)) return; const n = c.hurtBy(t); yield* c.mend(t); yield* c.buff(t, n, 0, { perm: true }); }, { target: myUnit({ filter: { arch: 'goldseam' }, test: (c, u) => c.hurtBy(u) > 0, ai: dmgScore }) })],
    art: ['icon', { i: 'gem', c: 0xffd24a, c2: 0x5f645e, a: 0xfff6e0 }],
  }),
  S('gs_kiln', 'Kiln Fire', 'cont', 'rare', {
    ...gs(), text: 'Lasting. At the end of each turn: deal 500 damage to each Goldseam unit you control that has more than 1500 HP left.',
    fx: [cast(function* () {}), atEnd(function* (c) { yield* c.hurt(gsUnits(c).filter((u) => c.hp(u) > 1500), 500); }, { both: true, own: true, cond: (c) => gsUnits(c).some((u) => c.hp(u) > 1500) })],
    art: ['icon', { i: 'bonfire', c: 0xff7a3c, c2: 0x5f645e, a: 0xffd24a }],
  }),
  T('gs_shatterback', 'Shatterback', 'normal', 'common', {
    ...gs(), text: 'When an opponent\'s unit declares an attack: deal damage to it equal to the damage on 1 Goldseam unit you control.',
    fx: [onAttack(function* (c, a) {
      const mine = gsUnits(c).filter((u) => c.hurtBy(u) > 0);
      const [g] = yield* c.choose(mine, { kind: 'pick', prompt: 'Choose a Goldseam unit', ai: dmgScore });
      if (g != null) yield* c.hurt(a, c.hurtBy(g));
    }, (c) => gsUnits(c).some((u) => c.hurtBy(u) > 0))],
    art: ['icon', { i: 'quake', c: 0xffd24a, c2: 0x5f645e, a: 0xfff6e0 }],
  }),
  S('gs_joinery', 'Golden Joinery', 'normal', 'common', {
    ...gs(), text: 'Add 1 Goldseam unit from your deck to your hand, then you may deal 500 damage to 1 Goldseam unit you control.',
    fx: [cast(function* (c) {
      yield* c.search(UF('goldseam'));
      const opts = gsUnits(c).filter((u) => c.hp(u) > 1500);
      if (opts.length && (yield* c.ask('Deal 500 damage to a Goldseam unit?'))) {
        const [g] = yield* c.choose(opts, { kind: 'pick', prompt: 'Deal 500 damage to 1 Goldseam unit', ai: hpScore });
        if (g != null) yield* c.hurt(g, 500);
      }
    }, { cond: (c) => c.deck(c.me, UF('goldseam')).length > 0 })],
    art: ['icon', { i: 'seal', c: 0xffd24a, c2: 0x5f645e, a: 0xfff6e0 }],
  }),
  B('gs_urn', 'Twin Urn of Ash', 'stone', 'Golem', 7, 1600, 8000, 'epic', [{ arch: 'goldseam' }, { arch: 'goldseam' }], '2 Goldseam units', {
    ...gs(), text: 'Goldseam. Bond: 2 Goldseam units.\nArrive: Deal 2500 damage to this card.\nScar: Deal 1000 damage to your opponent.',
    fx: [seam(), arrive(function* (c) { yield* c.hurt(c.uid, 2500); }), scar(function* (c) { yield* c.damage(c.opp, 1000); })],
    art: ['golem', pal('stone', { c: 0x3a3a3a, c2: 0xffd24a, round: true, size: 1.3 })],
  }),
  M('gs_vessel', 'The Great Vessel', 'stone', 'Golem', 8, 1800, 9500, 'epic', { min: 2, max: 3, some: (d) => d.arch === 'goldseam' }, {
    ...gs(), text: 'Goldseam. Stack: 2 or 3 units whose Tiers add up to 8, including a Goldseam unit.\nAct (once per turn): Deal damage to your opponent equal to the damage on this card, then remove all damage from it.',
    fx: [seam(), act(function* (c) { const n = c.hurtBy(c.uid); yield* c.damage(c.opp, n); yield* c.mend(c.uid); }, { cond: (c) => c.hurtBy(c.uid) >= 1000 })],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0xffd24a, windows: true, round: true, size: 1.45 })],
  }),

  // ================================================================ RAVENPOST (Umbra)
  letter('rp_debt', 'Letter of Debt', 'common', 'Your opponent takes 800 damage.',
    function* (c) { yield* c.damage(c.opp, 800); },
    ['icon', { i: 'scroll', c: 0xf2e3c4, c2: 0x7a1f2b, a: 0xffd24a }], { letterValue: 1.8 }),
  letter('rp_ash', 'Letter of Ash', 'common', 'Your opponent discards 1 random card.',
    function* (c) { yield* c.discard(c.opp, 1, { random: true }); },
    ['icon', { i: 'smoke', c: 0xf2e3c4, c2: 0x2e1f4a, a: 0xff4fd8 }], { letterValue: 1.6 }),
  letter('rp_wax', 'Black Wax Letter', 'rare', 'Destroy 1 Spell or Trap your opponent controls.',
    function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); },
    ['icon', { i: 'seal', c: 0x15101f, c2: 0x7a1f2b, a: 0xf2e3c4 }], { letterValue: 1.6, openFx: { target: oppBack() } }),
  letter('rp_invite', 'Invitation', 'rare', 'Summon 1 Ravenpost unit from your deck.',
    function* (c) { yield* c.summonFrom('deck', UF('ravenpost')); },
    ['icon', { i: 'cards', c: 0xf2e3c4, c2: 0x5a3d8f, a: 0xffd24a }], { letterValue: 1.8, openFx: { cond: (c) => c.canSummonFrom('deck', UF('ravenpost')) } }),
  letter('rp_chain', 'Chain Letter', 'common', 'Deliver 1 Ravenpost Letter from your grave to your opponent, except Chain Letter.',
    function* (c) { yield* deliverOne(c, ['grave'], (u) => c.d(u).id !== 'rp_chain'); },
    ['icon', { i: 'chain', c: 0xf2e3c4, c2: 0x2e1f4a, a: 0xb9a7ff }], { letterValue: 1.4 }),
  letter('rp_silence', 'Letter of Silence', 'epic', 'During your opponent\'s next turn, they cannot add cards from their deck to their hand, or summon from their deck.',
    function* (c) { const t = c.nextTurnOf(c.opp); c.lock(c.opp, 'noSearch', t); c.lock(c.opp, 'noDeckSummon', t); yield* c.say('Silence'); },
    ['icon', { i: 'mask', c: 0xf2e3c4, c2: 0x15101f, a: 0xff4fd8 }], { letterValue: 1.6 }),
  U('rp_fledgling', 'Ravenpost Fledgling', 'umbra', 'Bird', 3, 1000, 1800, 'common', {
    ...rp(), text: 'Arrive: Deliver 1 Ravenpost Letter from your deck to your opponent. Once per turn by name.',
    fx: [arrive(function* (c) { yield* deliverOne(c, ['deck']); }, { nameOnce: true, cond: (c) => deliverable(c, ['deck']).length > 0 })],
    art: ['bird', pal('umbra', { kind: 'finch', c: 0x2a2a3a, c2: 0x7a1f2b })],
  }),
  U('rp_courier', 'Ravenpost Courier', 'umbra', 'Bird', 4, 1500, 2500, 'common', {
    ...rp(), text: 'Arrive: Add 1 Ravenpost card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'ravenpost', notId: 'rp_courier' })],
    art: ['bird', pal('umbra', { kind: 'hawk', c: 0x1f1a2a, c2: 0xf2e3c4 })],
  }),
  U('rp_corvin', 'Postmaster Corvin', 'umbra', 'Bird', 4, 1600, 2600, 'rare', {
    ...rp(), text: 'Your opponent\'s units lose 300 ATK for each Letter in their hand.',
    fx: [aura((s, src, t) => (theirsUp(src, t) && lettersHeld(s, t.side) ? { atk: -300 * lettersHeld(s, t.side) } : null))],
    art: ['bird', pal('umbra', { kind: 'shrike', c: 0x2a2a3a, c2: 0xffd24a, crest: true })],
  }),
  U('rp_carrier', 'Ravenpost Night Carrier', 'umbra', 'Bird', 4, 1800, 2200, 'rare', {
    ...rp(), text: 'Hit: Deliver 1 Ravenpost Letter from your grave to your opponent.',
    fx: [hit(function* (c) { yield* deliverOne(c, ['grave']); }, { cond: (c) => deliverable(c, ['grave']).length > 0 })],
    art: ['bird', pal('umbra', { kind: 'roc', c: 0x15101f, c2: 0x5a3d8f })],
  }),
  U('rp_sealkeeper', 'Ravenpost Sealkeeper', 'umbra', 'Bird', 5, 2100, 4200, 'rare', {
    ...rp(), offer: offerFn(1, (s, p) => (lettersHeld(s, 1 - p) >= 2 ? 0 : 1)),
    text: 'Needs no offering while your opponent holds 2 or more Letters.\nAt the end of your opponent\'s turn, if they hold a Letter: draw 1 card.',
    fx: [atEnd(function* (c) { yield* c.draw(1); }, { both: true, own: true, cond: (c) => c.s.active === c.opp && c.letters(c.opp).length > 0 })],
    art: ['bird', pal('umbra', { kind: 'owl', c: 0x2a2a3a, c2: 0x7a1f2b, crown: true })],
  }),
  U('rp_inkling', 'Ravenpost Inkling', 'umbra', 'Bird', 2, 700, 1400, 'common', {
    ...rp(), text: 'Fall: Add 1 Ravenpost Letter from your grave to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.recover(LETTER); }, { nameOnce: true, cond: (c) => c.grave(c.me, LETTER).length > 0 })],
    art: ['bird', pal('umbra', { kind: 'gull', c: 0x2a2a3a, c2: 0x9a8aff, size: 0.8 })],
  }),
  U('rp_mordecai', 'Grand Postmaster Mordecai', 'umbra', 'Bird', 8, 2900, 6500, 'legendary', {
    ...rp(), limit: 1, offer: offerFn(2, (s, p) => (lettersHeld(s, 1 - p) > 0 ? 1 : 2)),
    text: 'Needs only 1 offering while your opponent holds a Letter.\nArrive: Deliver up to 2 Ravenpost Letters from your deck and/or grave to your opponent.\nEach time a Letter you delivered opens: your opponent takes 300 damage.',
    fx: [
      arrive(function* (c) { for (let i = 0; i < 2; i++) if (!(yield* deliverOne(c, ['deck', 'grave']))) break; }, { cond: (c) => deliverable(c, ['deck', 'grave']).length > 0 }),
      watch('letter', function* (c) { yield* c.damage(c.opp, 300); }, { cond: (c) => c.extra.player === c.me }),
    ],
    art: ['bird', pal('umbra', { kind: 'roc', c: 0x15101f, c2: 0xffd24a, crown: true, size: 1.45 })],
  }),
  S('rp_special', 'Special Delivery', 'normal', 'common', {
    ...rp(), text: 'Deliver 1 Ravenpost Letter from your deck to your opponent. If they already held a Letter, draw 1 card.',
    fx: [cast(function* (c) { const had = c.letters(c.opp).length > 0; if ((yield* deliverOne(c, ['deck'])) != null && had) yield* c.draw(1); }, { cond: (c) => deliverable(c, ['deck']).length > 0 })],
    art: ['icon', { i: 'feather', c: 0x15101f, c2: 0xf2e3c4, a: 0x7a1f2b }],
  }),
  T('rp_waxseal', 'Wax Seal', 'normal', 'common', {
    ...rp(), text: 'When your opponent summons a unit while they hold a Letter: it loses 500 ATK for each Letter in their hand until the end of the turn. If they hold 2 or more Letters, destroy it instead.',
    fx: [onSummon(function* (c, u) { const n = c.letters(c.opp).length; if (n >= 2) yield* c.destroy(u); else yield* c.buff(u, -500 * n, 0); }, (c) => c.letters(c.opp).length > 0)],
    art: ['icon', { i: 'seal', c: 0x7a1f2b, c2: 0x15101f, a: 0xffd24a }],
  }),
  S('rp_unwanted', 'Unwanted Mail', 'quick', 'common', {
    ...rp(), text: 'Deliver 1 Ravenpost Letter from your hand or grave to your opponent.',
    fx: [cast(function* (c) { yield* deliverOne(c, ['hand', 'grave']); }, { cond: (c) => deliverable(c, ['hand', 'grave']).filter((u) => u !== c.uid).length > 0 })],
    art: ['icon', { i: 'cards', c: 0x15101f, c2: 0xf2e3c4, a: 0xff4fd8 }],
  }),
  S('rp_rookery', 'The Rookery', 'cont', 'rare', {
    ...rp(), text: 'Lasting. Once per turn, when a Letter you delivered opens: draw 1 card.',
    fx: [cast(function* () {}), watch('letter', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me })],
    art: ['tower', pal('umbra', { c: 0x2a2a3a, c2: 0x7a1f2b, nest: true })],
  }),
  B('rp_nevermore', 'Nevermore, the Dead Letter', 'umbra', 'Bird', 7, 2500, 5200, 'epic', [{ arch: 'ravenpost' }, { arch: 'ravenpost' }], '2 Ravenpost units', {
    ...rp(), spellLock: (s, src, { p }) => p !== src.side && lettersIn(s, p).length >= 2,
    text: 'Bond: 2 Ravenpost units.\nArrive: Deliver 1 Ravenpost Letter from your deck or grave to your opponent.\nWhile your opponent holds 2 or more Letters, they cannot activate Spells.',
    fx: [arrive(function* (c) { yield* deliverOne(c, ['deck', 'grave']); }, { cond: (c) => deliverable(c, ['deck', 'grave']).length > 0 })],
    art: ['bird', pal('umbra', { kind: 'shrike', c: 0x15101f, c2: 0xff4fd8, crest: true, size: 1.35 })],
  }),
  M('rp_spire', 'The Postal Spire', 'umbra', 'Machine', 8, 2600, 7000, 'epic', { min: 2, max: 3, some: (d) => d.arch === 'ravenpost' }, {
    ...rp(), letterEcho: (s, src, { p }) => p === src.side,
    text: 'Stack: 2 or 3 units whose Tiers add up to 8, including a Ravenpost unit.\nArrive: Deliver 1 Ravenpost Letter from your grave to your opponent.\nLetters you delivered open twice (their Opened effects happen twice).',
    fx: [arrive(function* (c) { yield* deliverOne(c, ['grave']); }, { cond: (c) => deliverable(c, ['grave']).length > 0 })],
    art: ['tower', pal('umbra', { c: 0x2a2a3a, c2: 0xffd24a, bells: true })],
  }),

  // ================================================================ STEEPWOOD (Tide)
  U('st_sprout', 'Steepwood Sprout', 'tide', 'Plant', 2, 600, 1500, 'common', {
    ...st(), ...STEEP(2, 1.4), text: 'Steep.\nArrive: Draw 1 card for each Steep this card has (up to 2).',
    fx: [arrive(function* (c) { yield* c.draw(Math.min(2, stp(c))); }, { cond: (c) => stp(c) > 0 })],
    art: ['sprout', pal('tide', { c: 0x4f9a3e, c2: 0x2f7fd8, flower: true })],
  }),
  U('st_kettle', 'Steepwood Kettle Imp', 'tide', 'Imp', 3, 1100, 2000, 'common', {
    ...st(), ...STEEP(0, 0), text: 'Steep.\nArrive: Add 1 Steepwood card from your deck to your hand. If this card has 2 or more Steep, that card gets 1 Steep. Once per turn by name.',
    fx: [arrive(function* (c) { const got = yield* c.search({ arch: 'steepwood', notId: 'st_kettle' }); if (stp(c) >= 2) yield* c.addSteep(got, 1); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'steepwood', notId: 'st_kettle' }).length > 0 })],
    art: ['imp', pal('tide', { c: 0x3a6a8a, c2: 0xd9a03c })],
  }),
  U('st_leafdancer', 'Steepwood Leafdancer', 'tide', 'Spirit', 4, 1300, 2400, 'common', {
    ...st(), ...STEEP(2, 2), text: 'Steep.\nThis card gains 500 ATK and 500 HP for each Steep it has.',
    fx: [aura((s, src, t) => (self(src, t) && t.flags.steep ? { atk: 500 * t.flags.steep, hp: 500 * t.flags.steep } : null))],
    art: ['spirit', pal('tide', { c: 0x9fe3a0, c2: 0x2f7fd8, twin: true })],
  }),
  U('st_oolong', 'Steepwood Oolong Guard', 'tide', 'Reptile', 4, 1500, 3200, 'rare', {
    ...st(), ...STEEP(2, 1.6), kw: ['guard'], text: 'Steep. Guard.\nArrive: If this card has 2 or more Steep, destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField(), cond: (c) => stp(c) >= 2 })],
    art: ['lizard', pal('tide', { c: 0x6a8a3a, c2: 0x2f7fd8 })],
  }),
  U('st_tortoise', 'Teacup Tortoise', 'tide', 'Reptile', 3, 700, 3600, 'common', {
    ...st(), ...STEEP(1, 1.2), text: 'Steep.\nAmbush: When an opponent\'s unit declares an attack: if this card has 1 or more Steep, summon it from your hand and negate the attack.',
    fx: [ambushSelf('attack', function* (c) { c.negateAttack(); }, (c) => stp(c) >= 1)],
    art: ['lizard', pal('tide', { c: 0xf2e3c4, c2: 0x6a8a3a, size: 0.85 })],
  }),
  U('st_steamwisp', 'Steepwood Steamwisp', 'tide', 'Spirit', 2, 500, 1200, 'common', {
    ...st(), text: 'Hand Act: Discard this card; each Steepwood card in your hand gains 1 Steep.',
    fx: [handAct(function* (c) { const others = steepIn(c); yield* c.discardCards([c.uid]); yield* c.addSteep(others, 1); }, { cond: (c) => steepIn(c).length > 0 })],
    art: ['spirit', pal('tide', { c: 0xffffff, c2: 0x9fe3ff, storm: true, size: 0.8 })],
  }),
  U('st_matcha', 'Steepwood Matcha Sage', 'tide', 'Mage', 6, 2300, 4600, 'epic', {
    ...st(), ...STEEP(2, 0.8), text: 'Steep.\nHand Act: If this card has 2 or more Steep, summon it.\nArrive: Each other Steepwood card in your hand gains 1 Steep.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => stp(c) >= 2 && canSelf(c) }),
      arrive(function* (c) { yield* c.addSteep(steepIn(c), 1); }, { cond: (c) => steepIn(c).length > 0 }),
    ],
    art: ['mage', pal('tide', { c: 0x6aa84f, c2: 0x2f4a2a, hat: 'point', staff: true })],
  }),
  U('st_sencha', 'Grand Brewmaster Sencha', 'tide', 'Dragon', 8, 2900, 6500, 'legendary', {
    ...st(), ...STEEP(3, 1.5), limit: 1, text: 'Steep.\nHand Act: If this card has 3 Steep, summon it.\nArrive: Destroy cards your opponent controls, up to this card\'s Steep.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => stp(c) >= 3 && canSelf(c) }),
      arrive(function* (c) {
        const opts = [...c.units(c.opp), ...c.backs(c.opp)];
        const picks = yield* c.choose(opts, { kind: 'target', count: stp(c), min: 1, prompt: `Destroy up to ${stp(c)} cards` });
        yield* c.destroy(picks);
      }, { cond: (c) => stp(c) > 0 && c.units(c.opp).length + c.backs(c.opp).length > 0 }),
    ],
    art: ['drake', pal('tide', { c: 0x6aa84f, c2: 0xd9a03c, size: 1.45 })],
  }),
  S('st_first', 'First Flush', 'normal', 'common', {
    ...st(), text: 'Add 1 Steepwood card from your deck to your hand.',
    fx: [castSearch({ arch: 'steepwood', notId: 'st_first' })],
    art: ['icon', { i: 'leaf', c: 0x6aa84f, c2: 0x1d4f8c, a: 0xf2e3c4 }],
  }),
  S('st_warm', 'Warm the Pot', 'normal', 'common', {
    ...st(), text: 'Each Steepwood card in your hand gains 1 Steep. Then draw 1 card.',
    fx: [cast(function* (c) { yield* c.addSteep(steepIn(c), 1); yield* c.draw(1); }, { cond: (c) => steepIn(c).length > 0 })],
    art: ['icon', { i: 'goblet', c: 0xd9a03c, c2: 0x1d4f8c, a: 0x9fe3ff }],
  }),
  S('st_second', 'Second Steeping', 'quick', 'rare', {
    ...st(), text: 'Return 1 Steepwood unit you control to your hand. It keeps the Steep it had, plus 1.',
    fx: [cast(function* (c) { const t = c.target; if (!live(c, t)) return; const n = c.steep(t); yield* c.bounce(t); if (c.zone(t) === 'hand') yield* c.addSteep(t, n + 1); }, { target: myUnit({ filter: { arch: 'steepwood', mono: false } }) })],
    art: ['icon', { i: 'loop', c: 0x9fe3ff, c2: 0x1d4f8c, a: 0x6aa84f }],
  }),
  S('st_ceremony', 'Tea Ceremony', 'cont', 'rare', {
    ...st(), steepBoost: (s, src, { p }) => p === src.side,
    text: 'Lasting. At the end of your turn, Steepwood cards in your hand gain 1 extra Steep.\nYour Steepwood units gain 300 ATK.',
    fx: [cast(function* () {}), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'steepwood') ? { atk: 300 } : null))],
    art: ['icon', { i: 'temple', c: 0xd9a03c, c2: 0x1d4f8c, a: 0x6aa84f }],
  }),
  T('st_spill', 'Spilled Tea', 'normal', 'common', {
    ...st(), text: 'When an opponent\'s unit declares an attack: negate the attack, then 1 Steepwood card in your hand gains 1 Steep.',
    fx: [onAttack(function* (c) {
      c.negateAttack();
      const [u] = yield* c.choose(c.hand(c.me).filter((x) => c.d(x).steep), { kind: 'pick', prompt: 'Give 1 Steep to a card in your hand' });
      if (u != null) yield* c.addSteep(u, 1);
    })],
    art: ['icon', { i: 'drop', c: 0x9fe3ff, c2: 0x1d4f8c, a: 0xd9a03c }],
  }),
  S('st_bitter', 'Bitter Brew', 'quick', 'common', {
    ...st(), ...STEEP(2, 0.8), text: 'Steep.\n1 unit your opponent controls loses 600 ATK for each Steep this card has (at least 600) until the end of the turn. If this card has 3 Steep, destroy that unit instead.',
    fx: [cast(function* (c) { const t = c.target; if (!live(c, t)) return; if (stp(c) >= 3) yield* c.destroy(t); else yield* c.buff(t, -600 * Math.max(1, stp(c)), 0); }, { target: oppUnit() })],
    art: ['icon', { i: 'potion', c: 0x2f6a2a, c2: 0x1d4f8c, a: 0xc4ff6b }],
  }),
  B('st_hojicha', 'Hojicha, the Tea Dragon', 'tide', 'Dragon', 7, 2600, 5200, 'epic', [{ arch: 'steepwood' }, { arch: 'steepwood' }], '2 Steepwood units', {
    ...st(), text: 'Bond: 2 Steepwood units.\nArrive: Each Steepwood card in your hand gains 1 Steep.\nYour other Steepwood units gain 400 ATK.',
    fx: [
      arrive(function* (c) { yield* c.addSteep(steepIn(c), 1); }, { cond: (c) => steepIn(c).length > 0 }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'steepwood') ? { atk: 400 } : null)),
    ],
    art: ['drake', pal('tide', { c: 0x8a5a2a, c2: 0x6aa84f, size: 1.35 })],
  }),
  M('st_pagoda', 'Pagoda of Leaves', 'tide', 'Golem', 8, 2400, 7200, 'epic', { min: 2, max: 3, some: (d) => d.arch === 'steepwood' }, {
    ...st(), steepBoost: (s, src, { p }) => p === src.side,
    text: 'Stack: 2 or 3 units whose Tiers add up to 8, including a Steepwood unit.\nArrive: Draw 1 card.\nAt the end of your turn, Steepwood cards in your hand gain 1 extra Steep.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['golem', pal('tide', { c: 0x8a5a2a, c2: 0x6aa84f, windows: true, crown: true, size: 1.45 })],
  }),
];

export const BB_SET = LIST.map((c) => ({ set: 'bb', ...c }));
// The five decks a new player chooses between.
export const ORIGINALS = ['lantern', 'rustbloom', 'goldseam', 'ravenpost', 'steepwood'];
export const ARCHES_BB = {
  lantern: { style: 'Control: protect yourself from the top of your deck', name: 'Lanternkeep', el: 'lumen', original: true, blurb: 'Hang lanterns on top of your deck: Beacons protect you from there, and Kindle when you draw them.' },
  rustbloom: { style: 'Attrition: wear their units down every turn', name: 'Rustbloom', el: 'grove', original: true, blurb: 'Blight that eats your opponent\'s units every turn and spreads from one to the next.' },
  goldseam: { style: 'Battle: take the hits, then hit back harder', name: 'Goldseam', el: 'stone', original: true, blurb: 'Golems mended with gold: the more damage they carry, the harder they hit.' },
  ravenpost: { style: 'Disruption: they draw less and pay for every Letter', name: 'Ravenpost', el: 'umbra', original: true, blurb: 'Deliver Letters into your opponent\'s hand: they draw fewer cards, then each Letter opens against them.' },
  steepwood: { style: 'Patience: hold your cards, then strike with them', name: 'Steepwood', el: 'tide', original: true, blurb: 'Cards that steep in your hand: the longer you hold them, the stronger they come out.' },
};
export const DECKS_BB = buildDecks(LIST, {
  lantern: { name: 'Lanternkeep Vigil', master: 'Lanternkeep Grand Vigil', mascot: 'lk_solenne', blurb: 'Hang Beacons on your deck and Kindle them into play.' },
  rustbloom: { name: 'Rustbloom Spread', master: 'Rustbloom Endless Rot', mascot: 'rb_morrot', blurb: 'Blight their units and let it spread.' },
  goldseam: { name: 'Goldseam Kiln', master: 'Goldseam Great Kiln', mascot: 'gs_kintsu', blurb: 'Take the damage, then hit back with it.' },
  ravenpost: { name: 'Ravenpost Delivery', master: 'Ravenpost Dead Letter Office', mascot: 'rp_mordecai', blurb: 'Fill their hand with Letters they cannot play.' },
  steepwood: { name: 'Steepwood Teahouse', master: 'Steepwood Grand Ceremony', mascot: 'st_sencha', blurb: 'Hold your cards and let them steep.' },
});
export const SOLO_BB = buildSolo(LIST, {
  lantern: { path: 'The Lanternkeep Watch', people: [['Wick', 'Little Flame', 'Wick always knows what is on top of the deck.'], ['Halden', 'Beacon Knight', 'Halden shines from the deck before he ever reaches the field.'], ['Ilse', 'Warden', 'Ilse answers your attacks from the top of her deck.'], ['Solenne', 'Grand Beacon', 'Draw her, and she arrives.']] },
  rustbloom: { path: 'The Rusted Grove', people: [['Puffcap', 'Spore', 'One puff, and the Blight begins.'], ['Rotknight', 'Rotting Blade', 'Every unit that fights him carries the Blight home.'], ['Sporemother', 'Mother of Spores', 'Each night she breathes Blight on your whole field.'], ['Mor\'rot', 'Decay Wyrm', 'The Blight itself, with wings.']] },
  goldseam: { path: 'The Goldseam Kiln', people: [['Shardpup', 'Cracked Pup', 'It cracks itself on purpose.'], ['Brawler', 'Gold-veined', 'Hit him and he hits back just as hard.'], ['Kilnwarden', 'Fire Keeper', 'She fires her golems until they glow with gold.'], ['Kintsu', 'The Colossus', 'Every crack in Kintsu is a seam of gold.']] },
  ravenpost: { path: 'The Ravenpost Office', people: [['Fledgling', 'Mail Runner', 'Your first Letter is on its way.'], ['Corvin', 'Postmaster', 'The more Letters you hold, the weaker you fight.'], ['Sealkeeper', 'Keeper of Seals', 'Every Letter you hold feeds him a card.'], ['Mordecai', 'Grand Postmaster', 'He has a Letter for you. Several, in fact.']] },
  steepwood: { path: 'The Steepwood Teahouse', people: [['Sprout', 'Tea Leaf', 'Patience, and it draws you cards.'], ['Tortoise', 'Teacup Guard', 'It waits in the hand until you attack.'], ['Matcha', 'Sage', 'She will not come out until the tea is ready.'], ['Sencha', 'Grand Brewmaster', 'Three turns of steeping, and your field is gone.']] },
});
