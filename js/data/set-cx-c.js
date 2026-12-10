// Combo expansion, part C: three new archetypes and new Moonrise support.
//   Afterglow   lumen sprites that banish themselves to search, Tune Summon, and walk back out of
//               banishment; a second engine lives in the center unit zone
//   Patchwork   a Bond toolbox stitched together from plush Beasts, with Scales that come back
//   Moonrise    draw on both turns: hand traps that draw off the opponent's plays, draw Spells and a
//               Terrain that cycles cards; units that reveal and summon themselves when drawn, and Rank 4s
//               you can Stack on your opponent's turn (its old Charge cards are now Silvertide)
//   Jubilee     two Terrains, a Prize token for your opponent, and Tune Summons from a Trap
import { CARDS, stackKind, slotLocked } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, handAct, quick, canSelf, self, isArch, unitUp,
  U, M, B, S, T, reforge, kindle, flash, backAct, theirMain, atStart, leave, echo, summoned,
} from './cardkit.js';
import { A, UF, setTrap, arriveSearch, buildDecks, buildSolo, scaleFx, scaleText, scalesOf } from './nxkit.js';
import { starterOf } from './set-cx-a.js';

const ag = A('afterglow'), pt = A('patchwork'), mr = A('moonrise'), jb = A('jubilee');
const ID = (id) => ({ fn: (s, u, card, d) => d.id === id });
const oppCards = (c) => [...c.units(c.opp), ...c.backs(c.opp)];
const isTune = (d) => stackKind(d) === 'tune';
function* pickOpp(c, prompt) {
  const [t] = yield* c.choose(oppCards(c), { kind: 'pick', ai: 'high', prompt });
  return t;
}

// ================================================================ Afterglow helpers
// The center unit zone is the middle of the five (index 2).
const CENTER = 2;
const centerFree = (c) => c.s.players[c.me].units[CENTER] == null && !slotLocked(c.s, c.me, 'unit', CENTER);
const inCenter = (c, u = c.uid) => c.s.players[c.me].units[CENTER] === u;
const AGT = { arch: 'afterglow', kind: 'unit', mono: false, fn: (s, u, card, d) => !!d.tuner };
const AG_TUNE = { arch: 'afterglow', mono: true, fn: (s, u, card, d) => isTune(d) };
const tuneOf = (some) => ({ tune: true, min: 2, max: 3, some: (d) => d.arch === some });
// Afterglow Lumina draws for each later Tune Summon of yours, up to twice a turn for the player
// (the count stays with you, so a Lumina that leaves and returns cannot draw more).
function* luminaDraw(c) {
  for (const k of ['agDraw1', 'agDraw2']) if (!c.locked(c.me, k)) { c.lock(c.me, k); yield* c.draw(1); return; }
}
const luminaLeft = (c) => !c.locked(c.me, 'agDraw2');

// ================================================================ Patchwork helpers
const PTF = { arch: 'patchwork', mono: true };
const isScale = (d) => d.kind === 'unit' && d.scale != null;
const ptHandField = (c) => [...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })];
// Patchwork Rend may also use units your opponent controls.
const ptRendPool = (c) => [...ptHandField(c), ...c.units(c.opp)];
const rendReady = (c) => c.units(c.opp).length > c.units(c.me).length || c.units(c.opp).some((u) => c.d(u).mono);

// ================================================================ Moonrise helpers
const RANK4 = (o = {}) => ({ rank: 4, min: 2, max: 3, some: (d) => d.arch === 'moonrise', ...o });
const moonRank = (c) => c.units(c.me, { arch: 'moonrise' }).some((u) => stackKind(c.d(u)) === 'rank');
// Cards that can go on the bottom of the deck: from the hand, or face-up cards you control that are
// not Forge units, tokens or a Terrain.
const toBottomPool = (c, not = null) => [
  ...c.hand(c.me).filter((u) => u !== not),
  ...[...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== not && c.faceUp(u) && !c.d(u).mono && !c.d(u).token),
];
function* bottomOne(c, pool, prompt = 'Put 1 card on the bottom of your deck') {
  const [u] = yield* c.choose(pool, { kind: 'pick', ai: 'low', prompt });
  if (u != null) yield* c.toDeckBottom(u);
  return u;
}
// Reveal: when you draw this card, summon it. Moonrise's Reveal works on every draw, in the Draw
// Phase too (the opening hand does not count).
const revealSummon = (then) => kindle(function* (c) { if ((yield* c.summon(c.uid)) && then) yield* then(c); }, { nameOnce: true, cond: (c) => canSelf(c) });
const REVEAL = 'Reveal: When you draw this card (in your Draw Phase or by a card effect): summon it';
function* returnOne(c, prompt) {
  const t = yield* pickOpp(c, prompt);
  if (t != null) yield* c.bounce(t);
}

// ================================================================ Jubilee helpers
const hasJbTerrain = (c) => { const u = c.s.terrains[c.me]; return u != null && !!c.s.cards[u] && c.d(u).arch === 'jubilee'; };
const prizes = (s) => Object.keys(s.cards).map(Number).filter((u) => s.cards[u] && s.cards[u].zone === 'unit' && s.cards[u].id === 'jb_prize');
const JBT = { arch: 'jubilee', kind: 'unit', mono: false, fn: (s, u, card, d) => !!d.tuner };
const JB_NT = (maxTier = 4) => ({ arch: 'jubilee', kind: 'unit', mono: false, maxTier, fn: (s, u, card, d) => !d.tuner });

const LIST = [
  // ================================================================ AFTERGLOW (Lumen Fairies)
  U('ag_spark', 'Afterglow Spark', 'lumen', 'Fairy', 2, 800, 1600, 'common', {
    ...ag(), text: 'Hand Act: Banish this card from your hand; add 1 Afterglow card from your deck to your hand, except Afterglow Spark. Once per turn by name.',
    fx: [handAct(function* (c) { yield* c.banish(c.uid); yield* c.search({ arch: 'afterglow', fn: (s, u, card, d) => d.id !== 'ag_spark' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'afterglow' }).some((u) => c.d(u).id !== 'ag_spark') })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0xffb259, size: 0.5 })],
  }),
  U('ag_ember', 'Afterglow Ember', 'lumen', 'Fairy', 3, 1000, 1800, 'common', {
    ...ag(), tuner: true, text: 'Tuner.\nHand Act: Banish this card from your hand; add 1 Afterglow Spell from your deck to your hand. Once per turn by name.',
    fx: [handAct(function* (c) { yield* c.banish(c.uid); yield* c.search({ arch: 'afterglow', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'afterglow', kind: 'spell' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xffb259, c2: 0xd9a03c, a: 0xfff6e0, size: 0.55 })],
  }),
  U('ag_lamplighter', 'Afterglow Lamplighter', 'lumen', 'Mage', 4, 1700, 2600, 'rare', {
    ...ag(), text: 'Arrive: Summon 1 Afterglow Tuner from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', AGT); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', AGT) })],
    art: ['mage', pal('lumen', { c: 0x3a2a1a, c2: 0xffb259, a: 0xfff6e0, hat: 'point', staff: true })],
  }),
  U('ag_sprite', 'Afterglow Sprite', 'lumen', 'Fairy', 1, 300, 900, 'common', {
    ...ag(), tuner: true, text: 'Tuner.\nArrive: Summon 1 Tier 2 or lower Afterglow unit that is not a Tuner from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('afterglow', { maxTier: 2, fn: (s, u, card, d) => !d.tuner })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('afterglow', { maxTier: 2, fn: (s, u, card, d) => !d.tuner })) })],
    art: ['spirit', pal('lumen', { c: 0x8ff3ff, c2: 0xfff6e0, size: 0.4 })],
  }),
  U('ag_wisp', 'Afterglow Wisp', 'lumen', 'Fairy', 2, 600, 1400, 'common', {
    ...ag(), text: 'Fall: If this card was used as Tune material, banish it, then add 1 Afterglow Trap from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.banish(c.uid); yield* c.search({ arch: 'afterglow', kind: 'trap' }); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' && c.zone(c.uid) === 'grave' })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0x8ff3ff, a: 0xffb259, size: 0.45 })],
  }),
  U('ag_zenith', 'Afterglow Zenith Moth', 'lumen', 'Insect', 3, 1200, 1800, 'epic', {
    ...ag(), tuner: true, noNormal: true,
    text: 'It cannot be Normal Summoned. Tuner.\nHand Act: If your center unit zone is empty, summon this card there. Once per turn by name.\nArrive: If this card is in your center unit zone, put 1 Afterglow Orbit from your deck face-up in your back row. Once per turn by name.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid, { slot: CENTER }); }, { nameOnce: true, cond: (c) => canSelf(c) && centerFree(c) }),
      arrive(function* (c) { const [o] = c.deck(c.me, ID('ag_orbit')); if (o != null) yield* c.toBack(o); }, { nameOnce: true, cond: (c) => inCenter(c) && c.freeBack(c.me) > 0 && c.deck(c.me, ID('ag_orbit')).length > 0 }),
    ],
    art: ['insect', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, kind: 'moth', size: 0.7 })],
  }),
  S('ag_ignition', 'Afterglow Ignition', 'normal', 'common', {
    ...ag(), text: 'Add 1 Afterglow Lamplighter from your deck to your hand. You can activate only 1 Afterglow Ignition per turn.',
    fx: [cast(function* (c) { yield* c.search(ID('ag_lamplighter')); }, { nameOnce: true, cond: (c) => c.deck(c.me, ID('ag_lamplighter')).length > 0 })],
    art: ['icon', { i: 'candle', c: 0xfff6e0, c2: 0x3a2a1a, a: 0xffb259 }],
  }),
  S('ag_orbit', 'Afterglow Orbit', 'cont', 'rare', {
    ...ag(), text: 'Lasting.\nThe unit in your center unit zone cannot be destroyed by card effects.\nAct (once per turn): Banish 1 Afterglow unit from your grave; add 1 Afterglow unit from your deck to your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && s.players[src.side].units[CENTER] === t.uid ? { effectSafe: true } : null)),
      act(function* (c) { const b = yield* c.banishFrom('grave', UF('afterglow'), { prompt: 'Banish 1 Afterglow unit from your grave' }); if (b.length) yield* c.search(UF('afterglow')); },
        { cond: (c) => c.grave(c.me, UF('afterglow')).length > 0 && c.deck(c.me, UF('afterglow')).length > 0 }),
    ],
    art: ['icon', { i: 'orbit', c: 0xfff6e0, c2: 0x15101f, a: 0xffb259 }],
  }),
  S('ag_rekindle', 'Afterglow Rekindle', 'quick', 'rare', {
    ...ag(), text: 'Summon 1 Afterglow Tune unit from your grave or banished cards. You can activate only 1 Afterglow Rekindle per turn.',
    fx: [cast(function* (c) { yield* c.summonFrom(['grave', 'banished'], AG_TUNE); }, { nameOnce: true, cond: (c) => c.canSummonFrom(['grave', 'banished'], AG_TUNE) })],
    art: ['icon', { i: 'bonfire', c: 0xffb259, c2: 0x15101f, a: 0xfff6e0 }],
  }),
  T('ag_vigil', 'Afterglow Vigil', 'normal', 'rare', {
    ...ag(), text: 'When your opponent activates a unit effect: banish 1 Afterglow card from your grave; negate that effect.',
    fx: [cast(function* (c) { const l = c.eventLink(); const b = yield* c.banishFrom('grave', { arch: 'afterglow' }, { prompt: 'Banish 1 Afterglow card from your grave' }); if (b.length) c.negateLink(l); },
      { when: 'effect', cond: (c) => !!c.eventLink() && c.grave(c.me, { arch: 'afterglow' }).length > 0 })],
    art: ['icon', { i: 'lantern', c: 0xfff6e0, c2: 0x15101f, a: 0x8ff3ff }],
  }),
  M('ag_lumina', 'Afterglow Lumina', 'lumen', 'Fairy', 3, 1200, 2400, 'epic', tuneOf('afterglow'), {
    ...ag(), text: 'Tune Summon: 1 Tuner + 1 or more other units, including an Afterglow unit, with Tiers totalling 3.\nArrive: Summon 1 Afterglow Tuner from your grave. Once per turn by name.\nWhile this card is face-up on your field, each time you Tune Summon another unit: draw 1 card (you draw up to 2 cards a turn this way).',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', AGT); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', AGT) }),
      watch('summon', luminaDraw, { cond: (c) => c.extra.player === c.me && c.extra.uid !== c.uid && c.extra.how === 'stack' && isTune(CARDS[c.s.cards[c.extra.uid].id]) && luminaLeft(c) }),
    ],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0x8ff3ff, a: 0xffb259, wings: true, size: 0.9 })],
  }),
  M('ag_halo', 'Afterglow Halo', 'lumen', 'Fairy', 5, 2100, 3800, 'rare', tuneOf('afterglow'), {
    ...ag(), text: 'Tune Summon: 1 Tuner + 1 or more other units, including an Afterglow unit, with Tiers totalling 5.\nArrive: Summon up to 2 Afterglow units from your banished cards. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('banished', UF('afterglow'), { count: 2, min: 1 }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('banished', UF('afterglow')) })],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, helm: 'crown', wings: true })],
  }),
  M('ag_comet', 'Afterglow Comet', 'lumen', 'Dragon', 5, 2300, 3600, 'epic', tuneOf('afterglow'), {
    ...ag(), text: 'Tune Summon: 1 Tuner + 1 or more other units, including an Afterglow unit, with Tiers totalling 5.\nQuick (once per turn by name): When your opponent activates a card or effect: return this card to the Forge; negate that activation.\nWhen this card returns from the field to the Forge: summon 1 Afterglow unit (including Forge units) from your grave or banished cards.',
    fx: [
      quick('activate', function* (c) { const l = c.eventLink(); if (yield* c.toForge(c.uid)) c.negateLink(l); }, { nameOnce: true, cond: (c) => !!c.eventLink() }),
      reforge(function* (c) { yield* c.summonFrom(['grave', 'banished'], { arch: 'afterglow', kind: 'unit' }); }, { cond: (c) => c.canSummonFrom(['grave', 'banished'], { arch: 'afterglow', kind: 'unit' }) }),
    ],
    art: ['drake', pal('lumen', { c: 0xffb259, c2: 0xfff6e0, a: 0x8ff3ff, wings: true })],
  }),
  M('ag_daybreak', 'Afterglow Daybreak Dragon', 'lumen', 'Dragon', 7, 3000, 5400, 'legendary', tuneOf('afterglow'), {
    ...ag(), limit: 1, text: 'Tune Summon: 1 Tuner + 1 or more other units, including an Afterglow unit, with Tiers totalling 7.\nArrive: Banish 1 card your opponent controls.\nOther Afterglow units you control cannot be destroyed by battle.',
    fx: [
      arrive(function* (c) { const t = yield* pickOpp(c, 'Banish 1 card your opponent controls'); if (t != null) yield* c.banish(t); }, { cond: (c) => oppCards(c).length > 0 }),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && t.uid !== src.uid && isArch(t, 'afterglow') ? { battleSafe: true } : null)),
    ],
    art: ['drake', pal('lumen', { c: 0xfff6e0, c2: 0xffb259, a: 0xd9a03c, wings: true, size: 1.4 })],
  }),

  // ================================================================ PATCHWORK (Grove plush Beasts)
  U('pt_needle', 'Patchwork Needlemouse', 'grove', 'Beast', 3, 1100, 2000, 'common', {
    ...pt(), text: 'Hand Act: Banish this card from your hand; add 1 Patchwork Spell from your deck to your hand. Once per turn by name.',
    fx: [handAct(function* (c) { yield* c.banish(c.uid); yield* c.search({ arch: 'patchwork', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'patchwork', kind: 'spell' }).length > 0 })],
    art: ['beast', pal('grove', { c: 0xc8a27a, c2: 0x6a4a2a, a: 0xff9fb8, ears: 'round', size: 0.5 })],
  }),
  U('pt_thread', 'Patchwork Threadcat', 'grove', 'Beast', 4, 1600, 2400, 'common', {
    ...pt(), text: 'Hand Act: Banish this card from your hand; add 1 Patchwork Scale unit from your deck to your hand. Once per turn by name.',
    fx: [handAct(function* (c) { yield* c.banish(c.uid); yield* c.search({ arch: 'patchwork', fn: (s, u, card, d) => isScale(d) }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'patchwork' }).some((u) => isScale(c.d(u))) })],
    art: ['beast', pal('grove', { c: 0xffb259, c2: 0x6a4a2a, a: 0x4f9a3e, ears: 'point', tail: 'long', size: 0.7 })],
  }),
  U('pt_tailor', 'Patchwork Tailor', 'grove', 'Mage', 4, 1500, 2800, 'rare', {
    ...pt(), text: 'Arrive: Summon 1 Tier 3 or lower Patchwork unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('patchwork', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('patchwork', { maxTier: 3 })) })],
    art: ['mage', pal('grove', { c: 0x6a4a2a, c2: 0xc8e07a, a: 0xff9fb8, hat: 'wide', staff: true })],
  }),
  U('pt_bobbin', 'Patchwork Bobbin Bunny', 'grove', 'Beast', 2, 700, 1600, 'common', {
    ...pt(), scale: 1, text: `${scaleText(1)}\nArrive: Summon 1 Patchwork unit from your banished cards. Once per turn by name.`,
    fx: [...scaleFx(), arrive(function* (c) { yield* c.summonFrom('banished', UF('patchwork')); }, { nameOnce: true, cond: (c) => c.canSummonFrom('banished', UF('patchwork')) })],
    art: ['beast', pal('grove', { c: 0xff9fb8, c2: 0xfff6e0, a: 0x4f9a3e, ears: 'long', size: 0.5 })],
  }),
  U('pt_spool', 'Patchwork Spool Bear', 'grove', 'Beast', 7, 2400, 4400, 'rare', {
    ...pt(), scale: 7, text: `${scaleText(7)}\nFall: If this card was used as Bond material, put it face-up in your back row as a Scale.`,
    fx: [...scaleFx(), fall(function* (c) { yield* c.toBack(c.uid); }, { cond: (c) => c.extra.reason === 'bond' && c.zone(c.uid) === 'grave' && c.freeBack(c.me) > 0 })],
    art: ['beast', pal('grove', { c: 0x8c5a2a, c2: 0xc8e07a, a: 0xff9fb8, ears: 'round', size: 1.1 })],
  }),
  S('pt_kit', 'Patchwork Stitch Kit', 'normal', 'common', {
    ...pt(), text: 'Add 1 Patchwork unit from your deck to your hand. Then, if you have no Scales in your back row, you can put 1 Patchwork Scale unit from your deck face-up in your back row. You can activate only 1 Patchwork Stitch Kit per turn.',
    fx: [cast(function* (c) {
      yield* c.search(UF('patchwork'));
      if (!scalesOf(c).length && c.freeBack(c.me) > 0) {
        const opts = c.deck(c.me, { arch: 'patchwork', fn: (s, u, card, d) => isScale(d) });
        const [u] = yield* c.choose(opts, { kind: 'pick', min: 0, ai: (s, x) => CARDS[s.cards[x].id].scale, prompt: 'Put 1 Patchwork Scale face-up in your back row (optional)' });
        if (u != null) yield* c.toBack(u);
      }
    }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('patchwork')).length > 0 })],
    art: ['icon', { i: 'chest', c: 0xc8a27a, c2: 0x2f6a2a, a: 0xff9fb8 }],
  }),
  S('pt_seam', 'Patchwork Seam', 'normal', 'rare', {
    ...pt(), text: 'Bond Summon 1 Patchwork Bond unit, using units from your hand and field as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing(ptHandField(c), PTF); }, { cond: (c) => c.canBondUsing(ptHandField(c), PTF) })],
    art: ['icon', { i: 'loop', c: 0x4f9a3e, c2: 0x15101f, a: 0xff9fb8 }],
  }),
  S('pt_rend', 'Patchwork Rend', 'normal', 'epic', {
    ...pt(), text: 'Activate only if your opponent controls more units than you, or controls a Forge unit: Bond Summon 1 Patchwork Bond unit, using units from your hand and field and units your opponent controls as materials. You can activate only 1 Patchwork Rend per turn.',
    fx: [cast(function* (c) { yield* c.bondUsing(ptRendPool(c), PTF); }, { nameOnce: true, cond: (c) => rendReady(c) && c.canBondUsing(ptRendPool(c), PTF) })],
    art: ['icon', { i: 'shards', c: 0xff9fb8, c2: 0x15101f, a: 0x4f9a3e }],
  }),
  T('pt_unravel', 'Patchwork Unravel', 'normal', 'rare', {
    ...pt(), text: 'When your opponent summons a unit: Bond Summon 1 Patchwork Bond unit, using units you control as materials. You can activate only 1 Patchwork Unravel per turn.',
    fx: [cast(function* (c) { yield* c.bondUsing(c.units(c.me), PTF); }, { when: 'summon', nameOnce: true, cond: (c) => c.canBondUsing(c.units(c.me), PTF) })],
    art: ['icon', { i: 'loop', c: 0xff9fb8, c2: 0x2f6a2a, a: 0xc8e07a }],
  }),
  B('pt_chimera', 'Patchwork Chimera', 'grove', 'Beast', 5, 2200, 3600, 'rare', [UF('patchwork'), UF('patchwork')], '2 Patchwork units', {
    ...pt(), text: 'Bond: 2 Patchwork units.\nArrive: Put 1 Patchwork Scale unit from your deck or grave face-up in your back row. Once per turn by name.',
    fx: [arrive(function* (c) {
      const opts = [...c.deck(c.me), ...c.grave(c.me)].filter((u) => c.d(u).arch === 'patchwork' && isScale(c.d(u)));
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: (s, x) => (s.cards[x].zone === 'grave' ? 1 : 0), prompt: 'Put 1 Patchwork Scale face-up in your back row' });
      if (u != null) yield* c.toBack(u);
    }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && [...c.deck(c.me), ...c.grave(c.me)].some((u) => c.d(u).arch === 'patchwork' && isScale(c.d(u))) })],
    art: ['beast', pal('grove', { c: 0xc8a27a, c2: 0xff9fb8, a: 0x4f9a3e, ears: 'point', tail: 'long', wings: true })],
  }),
  B('pt_griffin', 'Patchwork Griffin', 'grove', 'Bird', 4, 1800, 3000, 'common', [{ arch: 'patchwork', kind: 'unit' }, { arch: 'patchwork', kind: 'unit' }], '2 Patchwork units', {
    ...pt(), text: 'Bond: 2 Patchwork units.\nArrive: Add 1 Patchwork card from your grave or banished cards to your hand. Once per turn by name.',
    fx: [arrive(function* (c) {
      const opts = [...c.grave(c.me, { arch: 'patchwork' }), ...c.banished(c.me, { arch: 'patchwork' })].filter((u) => !c.d(u).mono);
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Add 1 Patchwork card to your hand' });
      if (u == null) return;
      if (c.zone(u) === 'grave') yield* c.recover({ fn: (s, x) => x === u }); else yield* c.returnBanished({ fn: (s, x) => x === u });
    }, { nameOnce: true, cond: (c) => [...c.grave(c.me, { arch: 'patchwork' }), ...c.banished(c.me, { arch: 'patchwork' })].some((u) => !c.d(u).mono) })],
    art: ['bird', pal('grove', { c: 0xffb259, c2: 0xc8a27a, a: 0xff9fb8 })],
  }),
  B('pt_golem', 'Patchwork Cuddle Golem', 'grove', 'Golem', 6, 1900, 5600, 'rare', [{ arch: 'patchwork', fn: (s, u, card, d) => isScale(d) }, { arch: 'patchwork', kind: 'unit' }], '1 Patchwork Scale unit + 1 Patchwork unit', {
    ...pt(), kw: ['guard'], text: 'Bond: 1 Patchwork Scale unit + 1 Patchwork unit.\nGuard.\nOther Patchwork units you control cannot be destroyed by battle.',
    fx: [aura((s, src, t) => (unitUp(t) && t.side === src.side && t.uid !== src.uid && isArch(t, 'patchwork') ? { battleSafe: true } : null))],
    art: ['golem', pal('grove', { c: 0xc8a27a, c2: 0xff9fb8, a: 0x4f9a3e, size: 1.2 })],
  }),
  B('pt_ravager', 'Patchwork Ravager', 'grove', 'Beast', 7, 2900, 4800, 'epic', [UF('patchwork'), { kind: 'unit', minTier: 5 }], '1 Patchwork unit + 1 Tier 5 or higher unit', {
    ...pt(), text: 'Bond: 1 Patchwork unit + 1 Tier 5 or higher unit (Patchwork Rend can use one your opponent controls).\nArrive: Destroy 1 card your opponent controls. Once per turn by name.',
    fx: [arrive(function* (c) { const t = yield* pickOpp(c, 'Destroy 1 card your opponent controls'); if (t != null) yield* c.destroy(t); }, { nameOnce: true, cond: (c) => oppCards(c).length > 0 })],
    art: ['beast', pal('grove', { c: 0x6a4a2a, c2: 0xff4f6a, a: 0xc8e07a, ears: 'point', tail: 'bushy', size: 1.25 })],
  }),
  B('pt_hydra', 'Patchwork Hydra Quilt', 'grove', 'Serpent', 8, 3000, 6000, 'legendary', [PTF, { arch: 'patchwork', kind: 'unit' }], '1 Patchwork Bond unit + 1 Patchwork unit', {
    ...pt(), limit: 1, text: 'Bond: 1 Patchwork Bond unit + 1 Patchwork unit.\nQuick (once per turn): When your opponent activates a card or effect: negate it. If it was a unit effect, destroy that unit.',
    fx: [quick('activate', function* (c) {
      const l = c.eventLink();
      c.negateLink(l);
      if (l && c.s.cards[l.uid] && c.s.cards[l.uid].zone === 'unit' && CARDS[l.id].kind === 'unit') yield* c.destroy(l.uid);
    }, { cond: (c) => !!c.eventLink() })],
    art: ['serpent', pal('grove', { c: 0xc8a27a, c2: 0xff9fb8, a: 0x4f9a3e, crown: true, size: 1.4 })],
  }),

  // ================================================================ MOONRISE (draw and reveal; Moonrise Hare is in set-nx-tide.js)
  // Hand traps that draw off the opponent's plays (Forge summons, unit effects, searches): each draw on
  // their turn can reveal a unit.
  U('mr_moth', 'Moonrise Lantern Moth', 'tide', 'Insect', 2, 600, 1000, 'epic', {
    ...mr(), text: 'Flash: When your opponent summons a Forge unit: draw 2 cards. Once per turn by name.',
    fx: [flash('summon', function* (c) { yield* c.draw(2); }, {
      nameOnce: true,
      cond: (c) => { const u = summoned(c); return u != null && !!c.s.cards[u] && !!c.d(u).mono && c.deck(c.me).length >= 2; },
    })],
    art: ['insect', pal('tide', { c: 0x2a1048, c2: 0xffe066, kind: 'moth', size: 0.6 })],
  }),
  U('mr_heron', 'Moonrise Night Heron', 'tide', 'Bird', 3, 1100, 1600, 'epic', {
    ...mr(), text: 'Flash: During your opponent\'s turn: for the rest of this turn, each time your opponent activates a unit effect, draw 1 card (up to 2 times). Once per turn by name.',
    fx: [flash('any', function* (c) { c.watchTurn(); }, {
      nameOnce: true, cond: (c) => c.s.active === c.opp,
      watch: { on: 'activate', max: 2, cond: (c) => c.extra.player === c.opp && c.extra.kind === 'unit', run: function* (c) { yield* c.draw(1); } },
      aiValue: (c) => (theirMain(c) ? 0.85 : 0.3),
    })],
    art: ['bird', pal('tide', { c: 0xeefaff, c2: 0x2a1048, a: 0xffe066, crest: true })],
  }),
  U('mr_omen', 'Moonrise Omen', 'tide', 'Spirit', 2, 500, 1200, 'epic', {
    ...mr(), text: 'Flash: During your opponent\'s turn: for the rest of this turn, each time your opponent adds cards from their deck, grave or banished cards to their hand by a card effect, draw 1 card (up to 3 times). One effect that adds several cards at once counts once. Draws, and cards returned from the field to the hand, do not count. Once per turn by name.',
    fx: [flash('any', function* (c) { c.watchTurn(); }, {
      nameOnce: true, cond: (c) => c.s.active === c.opp,
      watch: { on: 'added', max: 3, cond: (c) => c.extra.player === c.opp, run: function* (c) { yield* c.draw(1); } },
      aiValue: (c) => (theirMain(c) ? 0.9 : 0.4),
    })],
    art: ['spirit', pal('tide', { c: 0xeefaff, c2: 0x2a1048, a: 0xffe066, size: 0.55 })],
  }),
  U('mr_owl', 'Moonrise Night Owl', 'tide', 'Bird', 4, 1500, 2400, 'rare', {
    ...mr(), text: `${REVEAL}, then draw 1 card. Once per turn by name.`,
    fx: [revealSummon(function* (c) { yield* c.draw(1); })],
    art: ['bird', pal('tide', { c: 0x2a1048, c2: 0xeefaff, a: 0xffe066 })],
  }),
  U('mr_lynx', 'Moonrise Moon Lynx', 'tide', 'Beast', 4, 1800, 2200, 'rare', {
    ...mr(), text: `${REVEAL}, then return 1 card your opponent controls to the hand (a Forge unit returns to the Forge). Once per turn by name.`,
    fx: [revealSummon(function* (c) { if (oppCards(c).length) yield* returnOne(c, 'Return 1 card your opponent controls to the hand'); })],
    art: ['beast', pal('tide', { c: 0xeefaff, c2: 0x9fe3ff, a: 0x2a1048, ears: 'point', tail: 'long' })],
  }),
  U('mr_stag', 'Moonrise Silver Stag', 'tide', 'Beast', 4, 1700, 2600, 'rare', {
    ...mr(), text: `${REVEAL}, then summon 1 Tier 4 or lower Moonrise unit from your deck. Once per turn by name.`,
    fx: [revealSummon(function* (c) { if (c.canSummonFrom('deck', UF('moonrise', { maxTier: 4 }))) yield* c.summonFrom('deck', UF('moonrise', { maxTier: 4 })); })],
    art: ['beast', pal('tide', { c: 0xc9c3b5, c2: 0xeefaff, a: 0xffe066, ears: 'point', horns: true })],
  }),
  // A Tier 7 that trades a card for the stage: it can summon itself from the hand by putting another card
  // on the bottom of the deck, and it draws when it arrives.
  U('mr_dancer', 'Moonrise Veil Dancer', 'tide', 'Mage', 7, 2500, 4000, 'epic', {
    ...mr(), text: `${REVEAL}. Once per turn by name.\nHand Act: Put 1 other card from your hand, or 1 face-up card you control, on the bottom of your deck; summon this card. Once per turn by name.\nArrive: Draw 1 card. Once per turn by name.`,
    fx: [
      revealSummon(null),
      handAct(function* (c) {
        if ((yield* bottomOne(c, toBottomPool(c, c.uid))) != null && canSelf(c)) yield* c.summon(c.uid);
      }, { nameOnce: true, cond: (c) => canSelf(c) && toBottomPool(c, c.uid).length > 0 }),
      arrive(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['mage', pal('tide', { c: 0xeefaff, c2: 0x2a1048, a: 0xffe066, hat: 'crown', staff: true, size: 1.2 })],
  }),
  // Draw Spells: each draw can reveal a unit.
  S('mr_wager', 'Moonlit Wager', 'normal', 'rare', {
    ...mr(), text: 'Draw 2 cards, then put 1 card from your hand on the bottom of your deck. Once per turn by name.',
    fx: [cast(function* (c) { yield* c.draw(2); if (c.hand(c.me).length) yield* bottomOne(c, c.hand(c.me)); }, { nameOnce: true, cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'dice', c: 0xeefaff, c2: 0x2a1048, a: 0xffe066 }],
  }),
  S('mr_luckystar', 'Moonrise Lucky Star', 'quick', 'rare', {
    ...mr(), text: 'Draw 1 card. If you control a Moonrise Rank unit, draw 2 cards instead. Once per turn by name.',
    fx: [cast(function* (c) { yield* c.draw(moonRank(c) ? 2 : 1); }, { nameOnce: true, cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0x2a1048, a: 0xeefaff }],
  }),
  S('mr_market', 'Moonrise Night Market', 'terrain', 'rare', {
    ...mr(), text: 'Moonrise units you control gain 300 ATK.\nAct (once per turn): Put 1 card from your hand on the bottom of your deck; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && isArch(t, 'moonrise') ? { atk: 300 } : null)),
      act(function* (c) { if ((yield* bottomOne(c, c.hand(c.me), 'Put 1 card from your hand on the bottom of your deck')) != null) yield* c.draw(1); },
        { once: true, cond: (c) => c.hand(c.me).length > 0 && c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'lantern', c: 0xffe066, c2: 0x1a1f38, a: 0xeefaff }],
  }),
  T('mr_tidecall', 'Moonrise Tidecall', 'normal', 'rare', {
    ...mr(), text: 'Rank Stack 1 Moonrise Rank unit from your Forge, using units you control. You can activate this during your opponent\'s turn, up to their End Phase.\nEcho: Banish this card from your grave; draw 1 card. Once per turn by name.',
    fx: [
      cast(function* (c) { yield* c.stackFromForge({ arch: 'moonrise' }); }, { when: 'any', cond: (c) => c.canStackFromForge({ arch: 'moonrise' }) }),
      echo(function* (c) { yield* c.banish(c.uid); yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.deck(c.me).length > 0 && c.canBanish(c.uid) }),
    ],
    art: ['icon', { i: 'wave', c: 0xeefaff, c2: 0x2a1048, a: 0xffe066 }],
  }),
  M('mr_ebbqueen', 'Moonrise Ebb Queen', 'tide', 'Mage', 4, 2200, 4200, 'epic', RANK4(), {
    ...mr(), text: 'Rank Stack 4: 2 or 3 Tier 4 units, including a Moonrise unit. It enters with 1 Charge for each.\nQuick (once per turn): When your opponent activates a card or effect: remove 1 Charge; shuffle 1 card your opponent controls into the deck.',
    fx: [quick('activate', function* (c) { const t = yield* pickOpp(c, 'Shuffle 1 card your opponent controls into the deck'); if (t != null) yield* c.shuffleIn(t); }, { cost: { counters: 1 }, cond: (c) => oppCards(c).length > 0 })],
    art: ['mage', pal('tide', { c: 0x2a1048, c2: 0x9fe3ff, a: 0xffe066, hat: 'crown', staff: true })],
  }),
  M('mr_harvest', 'Moonrise Harvest Wolf', 'tide', 'Beast', 4, 2500, 4000, 'epic', RANK4(), {
    ...mr(), text: 'Rank Stack 4: 2 or 3 Tier 4 units, including a Moonrise unit. It enters with 1 Charge for each.\nQuick (once per turn, either player\'s turn): Remove 1 Charge; draw 1 card. If it is a Moonrise card, this card gains 1000 ATK until the end of this turn, and if it is your turn it can attack directly.',
    fx: [
      quick('any', function* (c) {
        // The card drawn is the top of the deck (it may reveal and summon itself: it still counts).
        const deck = c.s.players[c.me].deck, got = deck[deck.length - 1];
        yield* c.draw(1);
        if (c.s.cards[got] && c.d(got).arch === 'moonrise' && c.onField(c.uid)) yield* c.buff(c.uid, 1000, 0, c.s.active === c.me ? { kw: ['swift'] } : {});
      }, { cost: { counters: 1 }, cond: (c) => c.s.players[c.me].deck.length > 0 }),
    ],
    art: ['beast', pal('tide', { c: 0x2a1048, c2: 0xffe066, a: 0xeefaff, ears: 'point', tail: 'bushy', horns: true, size: 1.25 })],
  }),

  // ================================================================ JUBILEE (Ember carnival)
  S('jb_midway', 'Jubilee Midway', 'terrain', 'rare', {
    ...jb(), theme: 'arena',
    text: 'Jubilee units gain 200 ATK.\nWhen this card is activated: add 1 Tier 3 or lower Jubilee unit from your deck to your hand (once per turn for all Midways).\nWhen another Terrain of yours replaces this card: set 1 Jubilee Trap from your deck in your back row. Once per turn by name.',
    fx: [
      cast(function* (c) { if (!c.locked(c.me, 'jbMidway') && c.deck(c.me, UF('jubilee', { maxTier: 3 })).length) { c.lock(c.me, 'jbMidway'); yield* c.search(UF('jubilee', { maxTier: 3 })); } }),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && isArch(t, 'jubilee') ? { atk: 200 } : null)),
      leave(function* (c) { yield* setTrap(c, 'deck', { arch: 'jubilee' }); }, { nameOnce: true, cond: (c) => c.extra.reason === 'replaced' && c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'jubilee', kind: 'trap' }).length > 0 }),
    ],
    art: ['icon', { i: 'arena', c: 0xffb259, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('jb_bigtop', 'Jubilee Big Top', 'terrain', 'rare', {
    ...jb(), theme: 'arena',
    text: 'Jubilee Tune units gain 500 ATK.\nWhen this card is activated: summon 1 Jubilee Tuner from your deck or grave (once per turn for all Big Tops).',
    fx: [
      cast(function* (c) { if (!c.locked(c.me, 'jbBigtop') && c.canSummonFrom(['deck', 'grave'], JBT)) { c.lock(c.me, 'jbBigtop'); yield* c.summonFrom(['deck', 'grave'], JBT); } }),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && isArch(t, 'jubilee') && isTune(CARDS[t.id]) ? { atk: 500 } : null)),
    ],
    art: ['icon', { i: 'curtain', c: 0xd8432f, c2: 0xffe066, a: 0xffb259 }],
  }),
  U('jb_barker', 'Jubilee Barker', 'ember', 'Warrior', 4, 1700, 2600, 'common', {
    ...jb(), text: 'Arrive: Add 1 Jubilee Terrain from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'jubilee', sub: 'terrain' })],
    art: ['knight', pal('ember', { c: 0xffb259, c2: 0x8c2a1f, a: 0xffe066, helm: 'hood', weapon: 'staff' })],
  }),
  U('jb_clown', 'Jubilee Clown', 'ember', 'Imp', 2, 700, 1500, 'common', {
    ...jb(), tuner: true, text: 'Tuner.\nArrive: If you control a Jubilee Terrain, summon 1 Tier 4 or lower Jubilee unit that is not a Tuner from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', JB_NT(4)); }, { nameOnce: true, cond: (c) => hasJbTerrain(c) && c.canSummonFrom('deck', JB_NT(4)) })],
    art: ['imp', pal('ember', { c: 0xffffff, c2: 0xd8432f, a: 0xffe066, size: 0.6 })],
  }),
  U('jb_ringmaster', 'Jubilee Ringmaster', 'ember', 'Warrior', 4, 1800, 2800, 'rare', {
    ...jb(), text: 'Arrive (once per turn for this copy; the count resets if it leaves the field): Set 1 Jubilee Counter Trap from your deck in your back row.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'jubilee', fn: (s, u, card, d) => !!d.counter }); }, { once: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'jubilee', fn: (s, u, card, d) => !!d.counter }).length > 0 })],
    art: ['knight', pal('ember', { c: 0x8c2a1f, c2: 0xffe066, a: 0xffffff, helm: 'crown', weapon: 'staff', cape: 0xd8432f })],
  }),
  U('jb_juggler', 'Jubilee Juggler', 'ember', 'Imp', 3, 1200, 2000, 'rare', {
    ...jb(), text: 'Act (once per turn by name): Banish 1 other Jubilee unit you control, then summon it back to your field. (It is a new card: "once per turn" limits for that copy reset, but "once per turn by name" limits do not.)',
    fx: [act(function* (c) {
      const [u] = yield* c.choose(c.units(c.me, UF('jubilee')).filter((x) => x !== c.uid), { kind: 'pick', ai: (s, x) => (CARDS[s.cards[x].id].id === 'jb_ringmaster' ? 5 : 1), prompt: 'Banish 1 Jubilee unit and summon it back' });
      if (u == null) return;
      yield* c.banish(u);
      if (c.zone(u) === 'banished') yield* c.summon(u);
    }, { nameOnce: true, cond: (c) => c.units(c.me, UF('jubilee')).some((x) => x !== c.uid) })],
    art: ['imp', pal('ember', { c: 0xffe066, c2: 0x8c2a1f, a: 0xff4f6a, size: 0.7 })],
  }),
  S('jb_prizewheel', 'Jubilee Prize Wheel', 'normal', 'epic', {
    ...jb(), text: 'Put 1 Jubilee Forge unit from your Forge face-up in your back row (it stays there as a Lasting card). Then your opponent summons 1 Prize token (Tier 1, 0 ATK / 1500 HP) to their field: they control it, it cannot attack, and it cannot be offered or used as material by either player. You can activate only 1 Jubilee Prize Wheel per turn.',
    fx: [cast(function* (c) {
      const opts = c.s.players[c.me].forge.filter((u) => c.d(u).arch === 'jubilee');
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: (s, x) => (CARDS[s.cards[x].id].id === 'jb_mascot' ? 5 : 1), prompt: 'Put 1 Jubilee Forge unit face-up in your back row' });
      if (u != null) yield* c.toBack(u);
      yield* c.token('jb_prize', 1, { side: c.opp });
    }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.s.players[c.me].forge.some((u) => c.d(u).arch === 'jubilee') })],
    art: ['icon', { i: 'dice', c: 0xffe066, c2: 0x8c2a1f, a: 0xd8432f }],
  }),
  U('jb_prize', 'Prize', 'ember', 'Golem', 1, 0, 1500, 'common', {
    ...jb(), collectible: false, token: true, noMaterial: true,
    text: 'A Prize token. It cannot attack, be offered, or be used as material.',
    fx: [aura((s, src, t) => (t.uid === src.uid ? { noAttack: true } : null))],
    art: ['golem', pal('ember', { c: 0xffe066, c2: 0xd8432f, a: 0xffffff, size: 0.5 })],
  }),
  T('jb_confetti', 'Jubilee Confetti Cannon', 'normal', 'rare', {
    ...jb(), counter: true, text: 'Counter Trap. Activate only while you control a Jubilee Terrain: When your opponent activates a Spell or Trap: negate it, then destroy that card.',
    fx: [cast(function* (c) {
      const l = c.eventLink();
      c.negateLink(l);
      if (l && c.s.cards[l.uid] && c.onField(l.uid)) yield* c.destroy(l.uid);
    }, { when: 'activate', cond: (c) => { const l = c.eventLink(); return !!l && CARDS[l.id].kind !== 'unit' && hasJbTerrain(c); } })],
    art: ['icon', { i: 'cannon', c: 0xffe066, c2: 0x8c2a1f, a: 0xff4f6a }],
  }),
  T('jb_curtaincall', 'Jubilee Curtain Call', 'normal', 'rare', {
    ...jb(), text: 'If you control no Jubilee Tuner, you can first summon 1 Jubilee Tuner from your grave. Then Tune Summon 1 Jubilee Tune unit from your Forge, using units you control. You can activate this during your opponent\'s turn.',
    fx: [cast(function* (c) {
      if (!c.units(c.me, JBT).length && c.canSummonFrom('grave', JBT)) yield* c.summonFrom('grave', JBT);
      yield* c.stackFromForge({ arch: 'jubilee' });
    }, { when: 'any', cond: (c) => c.canStackFromForge({ arch: 'jubilee' }) || (!c.units(c.me, JBT).length && c.canSummonFrom('grave', JBT) && c.units(c.me, JB_NT(9)).length > 0) })],
    art: ['icon', { i: 'curtain', c: 0x8c2a1f, c2: 0xffe066, a: 0xd8432f }],
  }),
  M('jb_carousel', 'Jubilee Carousel', 'ember', 'Golem', 6, 2300, 4000, 'rare', tuneOf('jubilee'), {
    ...jb(), text: 'Tune Summon: 1 Tuner + 1 or more other units, including a Jubilee unit, with Tiers totalling 6.\nArrive: Set 1 Jubilee Trap from your deck in your back row; you can activate it this turn. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'jubilee' }, true); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'jubilee', kind: 'trap' }).length > 0 })],
    art: ['tower', pal('ember', { c: 0xffe066, c2: 0xd8432f, a: 0xffffff, size: 1.1 })],
  }),
  M('jb_ferris', 'Jubilee Grand Ferris', 'ember', 'Golem', 6, 2600, 4600, 'epic', tuneOf('jubilee'), {
    ...jb(), text: 'Tune Summon: 1 Tuner + 1 or more other units, including a Jubilee unit, with Tiers totalling 6.\nQuick (once per turn): When your opponent activates a card or effect: negate it. If you control a Jubilee Terrain, then destroy that card.',
    fx: [quick('activate', function* (c) {
      const l = c.eventLink();
      c.negateLink(l);
      if (hasJbTerrain(c) && l && c.s.cards[l.uid] && c.onField(l.uid)) yield* c.destroy(l.uid);
    }, { cond: (c) => !!c.eventLink() })],
    art: ['tower', pal('ember', { c: 0xd8432f, c2: 0xffe066, a: 0xff4f6a, size: 1.3 })],
  }),
  M('jb_mascot', 'Jubilee Mascot Bear', 'ember', 'Beast', 9, 3000, 5600, 'legendary', { tune: true, min: 3, max: 4, some: (d) => d.arch === 'jubilee' }, {
    ...jb(), limit: 1,
    text: 'Tune Summon: 1 Tuner + 2 or more other units, including a Jubilee unit, with Tiers totalling 9.\nBack Act (once per turn, while Jubilee Prize Wheel has put this card face-up in your back row): Add 1 Jubilee Terrain or Jubilee Tuner from your deck to your hand.\nArrive: Destroy every Prize token on the field, then deal 1000 damage to your opponent for each.',
    fx: [
      backAct(function* (c) { yield* c.search({ arch: 'jubilee', fn: (s, u, card, d) => d.sub === 'terrain' || (d.kind === 'unit' && !!d.tuner) }); }, { cond: (c) => c.deck(c.me, { arch: 'jubilee', fn: (s, u, card, d) => d.sub === 'terrain' || (d.kind === 'unit' && !!d.tuner) }).length > 0 }),
      arrive(function* (c) { const p = prizes(c.s); const n = p.filter((u) => c.s.cards[u].side === c.opp).length; yield* c.destroy(p); if (n) yield* c.damage(c.opp, 1000 * n); }, { cond: (c) => prizes(c.s).length > 0 }),
    ],
    art: ['beast', pal('ember', { c: 0xc8a27a, c2: 0xd8432f, a: 0xffe066, ears: 'round', size: 1.3 })],
  }),
];

export const CX_C_SET = LIST.map((c) => ({ set: 'cx', ...c }));
export const ARCHES_CX_C = {
  afterglow: { style: 'Banish, then Tune Summon back out', name: 'Afterglow', el: 'lumen', plan: 'first', blurb: 'Little lights that banish themselves to search, Tune Summon, and walk back out of banishment.' },
  patchwork: { style: 'Bond toolbox with Scales', name: 'Patchwork', el: 'grove', plan: 'first', blurb: 'Stitched-together plush Beasts that Bond into whatever the duel needs, and Scales that come back.' },
  jubilee: { style: 'Two Terrains and Tune Summon Traps', name: 'Jubilee', el: 'ember', plan: 'first', blurb: 'A travelling carnival: two Terrains, a Prize for your opponent, and Tune Summons from a Trap.' },
};
export const DECKS_CX_C = buildDecks(LIST, {
  afterglow: { name: 'Afterglow Dusk', master: 'Afterglow Daybreak', mascot: 'ag_daybreak', blurb: 'Banish your lights, then bring them back as Tune Summons.' },
  patchwork: { name: 'Patchwork Plush', master: 'Patchwork Menagerie', mascot: 'pt_hydra', blurb: 'Stitch the right Bond unit for every duel.' },
  jubilee: { name: 'Jubilee Fair', master: 'Jubilee Grand Carnival', mascot: 'jb_mascot', blurb: 'Two Terrains, one Prize, and a Trap that Tune Summons.' },
});
export const SOLO_CX_C = buildSolo(LIST, {
  afterglow: { path: 'The Long Dusk', rewards: ['ag_spark', 'ag_zenith', 'ag_lumina', 'ag_daybreak'], people: [['Spark', 'Afterglow', 'She vanishes, and a friend arrives.'], ['Lamplighter', 'Afterglow', 'Every lamp he lights calls a Tuner.'], ['Zenith', 'Moth', 'She only flies in the center of the field.'], ['Daybreak', 'Dragon', 'The last light of dusk is the first of dawn.']] },
  patchwork: { path: 'The Sewing Room', rewards: ['pt_needle', 'pt_rend', 'pt_chimera', 'pt_hydra'], people: [['Needlemouse', 'Patchwork', 'He finds the right stitch every time.'], ['Tailor', 'Patchwork', 'He sews a friend onto the field.'], ['Spool Bear', 'Scale', 'Use him up, and he is back on the shelf.'], ['Hydra Quilt', 'Patchwork', 'Every head says no.']] },
  moonrise2: { arch: 'moonrise', path: 'The Omen Moon', rewards: ['mr_omen', 'mr_owl', 'mr_tidecall', 'mr_ebbqueen'], people: [['Omen', 'Moonrise', 'Every card you add, she draws one too.'], ['Night Owl', 'Moonrise', 'Drawn at night, it flies straight onto the field.'], ['Silver Stag', 'Moonrise', 'It never arrives alone.'], ['Ebb Queen', 'Moonrise', 'On your turn, the tide pulls your cards away.']] },
  jubilee: { path: 'The Travelling Fair', rewards: ['jb_clown', 'jb_prizewheel', 'jb_carousel', 'jb_mascot'], people: [['Barker', 'Jubilee', 'Step right up: the Midway is open.'], ['Clown', 'Jubilee', 'He tunes the band, then joins it.'], ['Ringmaster', 'Jubilee', 'Send him out twice and he sets two traps.'], ['Mascot Bear', 'Jubilee', 'He hands you a Prize. Then he takes it back.']] },
});

// Exact Starter and Champion lists (padded to 40 with the plan's generics; champion Forges to 20).
export const EXACT_CX_C = {
  afterglow: {
    starter: starterOf([['ag_spark', 3], ['ag_ember', 3], ['ag_lamplighter', 3], ['ag_sprite', 3], ['ag_wisp', 2], ['ag_zenith', 2], ['ag_ignition', 3], ['ag_orbit', 2], ['ag_rekindle', 2], ['ag_vigil', 2]],
      [['ag_lumina', 2], ['ag_halo', 2], ['ag_comet', 2], ['ag_daybreak', 1]]),
    champion: {
      name: 'Afterglow Daybreak',
      main: [['ag_spark', 3], ['ag_ember', 3], ['ag_lamplighter', 3], ['ag_sprite', 3], ['ag_wisp', 2], ['ag_zenith', 3], ['ag_ignition', 3], ['ag_orbit', 2], ['ag_rekindle', 2], ['ag_vigil', 3],
        ['ht_gamma', 2], ['ht_ogre', 2], ['ht_bell', 2], ['mg_echo', 2], ['n_nullwisp', 2], ['vs_bloodrite', 3]],
      forge: [['ag_lumina', 3], ['ag_halo', 2], ['ag_comet', 3], ['ag_daybreak', 1]],
    },
  },
  patchwork: {
    starter: starterOf([['pt_needle', 3], ['pt_thread', 3], ['pt_tailor', 3], ['pt_bobbin', 3], ['pt_spool', 2], ['pt_kit', 3], ['pt_seam', 3], ['pt_rend', 2], ['pt_unravel', 2]],
      [['pt_chimera', 2], ['pt_griffin', 1], ['pt_golem', 1], ['pt_ravager', 2], ['pt_hydra', 1]]),
    champion: {
      name: 'Patchwork Menagerie',
      main: [['pt_needle', 3], ['pt_thread', 3], ['pt_tailor', 3], ['pt_bobbin', 3], ['pt_spool', 3], ['pt_kit', 3], ['pt_seam', 2], ['pt_rend', 3], ['pt_unravel', 3],
        ['ht_gamma', 2], ['ht_ogre', 3], ['ht_bell', 2], ['mg_echo', 2], ['n_nullwisp', 2], ['vs_bloodrite', 3]],
      forge: [['pt_chimera', 3], ['pt_griffin', 2], ['pt_golem', 2], ['pt_ravager', 3], ['pt_hydra', 1]],
    },
  },
  moonrise: {
    // Draw on both turns: Moonrise's own draw cards, then the generic draw Spells (Blood Rite, Crimson
    // Feast) and draw hand traps (Swarm Scout, Grudge Imp, Echo Sprite). Every draw can reveal a unit.
    // No Desperate Wish: it banishes 6 cards off the top, and Moonrise wants to draw those units
    // (it has no way to get banished cards back).
    starter: starterOf([['mr_hare', 3], ['mr_omen', 3], ['mr_moth', 3], ['mr_heron', 2], ['mr_owl', 3], ['mr_lynx', 3], ['mr_stag', 3], ['mr_dancer', 2],
      ['mr_wager', 3], ['mr_luckystar', 2], ['mr_market', 1], ['mr_tidecall', 3],
      ['vs_bloodrite', 2], ['vs_feast', 2], ['ht_swarmscout', 1], ['ht_grudgeimp', 2], ['mg_echo', 2]],
    [['mr_ebbqueen', 2], ['mr_harvest', 2]]),
    champion: {
      name: 'Moonrise Omen Night',
      main: [['mr_hare', 3], ['mr_omen', 3], ['mr_moth', 2], ['mr_heron', 1], ['mr_owl', 3], ['mr_lynx', 3], ['mr_stag', 3], ['mr_dancer', 2],
        ['mr_wager', 3], ['mr_luckystar', 3], ['mr_market', 1], ['mr_tidecall', 3],
        ['vs_bloodrite', 3], ['vs_feast', 2], ['ht_swarmscout', 1], ['ht_grudgeimp', 2], ['mg_echo', 2]],
      forge: [['mr_ebbqueen', 3], ['mr_harvest', 3]],
    },
  },
  jubilee: {
    starter: starterOf([['jb_midway', 3], ['jb_bigtop', 2], ['jb_barker', 3], ['jb_clown', 3], ['jb_ringmaster', 3], ['jb_juggler', 2], ['jb_prizewheel', 2], ['jb_confetti', 2], ['jb_curtaincall', 3]],
      [['jb_carousel', 2], ['jb_ferris', 2], ['jb_mascot', 1]]),
    champion: {
      name: 'Jubilee Grand Carnival',
      main: [['jb_midway', 3], ['jb_bigtop', 3], ['jb_barker', 3], ['jb_clown', 3], ['jb_ringmaster', 3], ['jb_juggler', 2], ['jb_prizewheel', 3], ['jb_confetti', 3], ['jb_curtaincall', 3],
        ['ht_gamma', 2], ['ht_ogre', 3], ['ht_bell', 2], ['mg_echo', 2], ['n_nullwisp', 2], ['vs_bloodrite', 2], ['t_siren', 1]],
      forge: [['jb_carousel', 3], ['jb_ferris', 3], ['jb_mascot', 1]],
    },
  },
};
