// Newest Grove archetypes.
//   Rune Scribes  Quick Spells that tear pages from your opponent's deck         (Runick)
//   Yumtails      sweet little beasts that Stack together                       (Yummy)
//   Wyrmtail      dragons that leave gifts when used as Bond materials          (Dracotail)
//   K-9 Corps     police dogs that answer on your opponent's turn               (K9)
//   Dawnsworn     light warriors who fill their own grave and grow from it      (Lightsworn)
//   Hired Fur     mercenaries: when one joins, every other one acts             (Fur Hire)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atEnd, watch, ambush, handAct, buried, canSelf, forgeAmbush,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, fromForge, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, topOf, setTrap, graveArch, arriveSearch, fallSearch, castSearch, onAttack, onSummon, ambushSelf, buildDecks, buildSolo } from './nxkit.js';

const rn = A('runescribe'), ym = A('yumtail'), wt = A('wyrmtail'), k9 = A('canine'), ds = A('dawnsworn'), fh = A('furhire');

// ---- Rune Scribes: banish from the top of the opponent's deck.
function* banishTop(c, n) { for (let i = 0; i < n; i++) { const t = topOf(c, c.opp); if (t == null) return; yield* c.banish(t); } }
const RUNE_QUICK = { arch: 'runescribe', kind: 'spell', sub: 'quick' };
const runeCast = (c) => c.extra.player === c.me && c.extra.kind === 'spell' && isA(c, c.extra.uid, 'runescribe');
// ---- Wyrmtail: what a unit does when it is used as a Bond material.
const asBond = (c) => c.extra.reason === 'bond';
// ---- Dawnsworn: send cards from the top of your deck at the end of your turn.
const dsMill = (n) => atEnd(function* (c) { yield* c.mill(n); });
// ---- Hired Fur: once per turn, when another Hired Fur unit is summoned to your field.
const hired = (run) => watch('summon', run, { once: true, cond: (c) => c.extra.player === c.me && c.extra.uid !== c.uid && isA(c, c.extra.uid, 'furhire') });

const LIST = [
  // ================================================================ RUNE SCRIBES
  U('rn_apprentice', 'Rune Scribe Apprentice', 'grove', 'Mage', 2, 600, 1500, 'common', {
    ...rn(), text: 'Arrive: Add 1 Rune Quick Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(RUNE_QUICK)],
    art: ['mage', pal('grove', { c: 0x4f9a3e, c2: 0xffe066, hat: 'point', size: 0.6 })],
  }),
  U('rn_munin', 'Rune Raven Munin', 'grove', 'Bird', 3, 1000, 2000, 'common', {
    ...rn(), text: 'Fall: Add 1 Rune Quick Spell from your grave to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.recover(RUNE_QUICK); }, { nameOnce: true, cond: (c) => c.grave(c.me, RUNE_QUICK).length > 0 })],
    art: ['bird', pal('grove', { c: 0x15101f, c2: 0x9ff7ff, size: 0.6 })],
  }),
  U('rn_seer', 'Rune Scribe Seer', 'grove', 'Mage', 4, 1500, 3000, 'rare', {
    ...rn(), text: 'Once per turn, when you activate a Rune Scribe Spell: banish the top card of your opponent\'s deck and draw 1 card.',
    fx: [watch('activate', function* (c) { yield* banishTop(c, 1); yield* c.draw(1); }, { once: true, cond: runeCast })],
    art: ['mage', pal('grove', { c: 0x2e4a1f, c2: 0x9ff7ff, hat: 'crown', staff: true })],
  }),
  S('rn_tip', 'Runic Tip', 'quick', 'common', {
    ...rn(), text: 'Banish the top 2 cards of your opponent\'s deck, then draw 1 card.',
    fx: [cast(function* (c) { yield* banishTop(c, 2); yield* c.draw(1); })],
    art: ['icon', { i: 'book', c: 0x4f9a3e, c2: 0x2e1f14, a: 0x9ff7ff }],
  }),
  S('rn_destruction', 'Runic Destruction', 'quick', 'rare', {
    ...rn(), text: 'Destroy 1 Spell or Trap your opponent controls, then banish the top card of their deck.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); yield* banishTop(c, 1); }, { target: oppBack() })],
    art: ['icon', { i: 'scroll', c: 0x9ff7ff, c2: 0x2e1f14, a: 0xff4f6a }],
  }),
  S('rn_freeze', 'Runic Frost', 'quick', 'common', {
    ...rn(), text: 'Freeze 1 unit your opponent controls, then banish the top card of their deck.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.freeze(c.target); yield* banishTop(c, 1); }, { target: oppUnit() })],
    art: ['icon', { i: 'snowflake', c: 0x9ff7ff, c2: 0x2e4a1f, a: 0xffffff }],
  }),
  S('rn_grasp', 'Runic Grasp', 'quick', 'rare', {
    ...rn(), text: 'Return 1 unit your opponent controls to the hand, then banish the top 2 cards of their deck.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); yield* banishTop(c, 2); }, { target: oppUnit() })],
    art: ['icon', { i: 'hand', c: 0x4f9a3e, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  S('rn_fountain', 'Runic Fountain', 'terrain', 'rare', {
    ...rn(), text: 'Rune Scribe units gain 300 ATK.\nOnce per turn (Act): Add 1 Rune Quick Spell from your grave to your hand.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'runescribe') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.recover(RUNE_QUICK); }, { once: true, cond: (c) => c.grave(c.me, RUNE_QUICK).length > 0 })],
    art: ['icon', { i: 'drop', c: 0x9ff7ff, c2: 0x2e4a1f, a: 0xffe066 }],
  }),
  T('rn_ward', 'Runic Ward', 'normal', 'common', {
    ...rn(), text: 'When your opponent activates a Spell card: negate it, then banish the top card of their deck.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); yield* banishTop(c, 1); }, { when: 'spell' })],
    art: ['icon', { i: 'seal', c: 0x9ff7ff, c2: 0x15101f, a: 0x4f9a3e }],
  }),
  M('rn_huginn', 'Rune Raven Huginn', 'grove', 'Bird', 4, 1600, 3000, 'rare', { min: 2 }, {
    ...rn(), text: 'Stack: 2 or more units with Tiers totalling 4.\nAct (once per turn): Set 1 Rune Quick Spell from your deck.',
    fx: [act(function* (c) {
      const opts = c.deck(c.me, RUNE_QUICK);
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Rune Quick Spell' });
      if (u != null) yield* c.setCard(u);
    }, { once: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, RUNE_QUICK).length > 0 })],
    art: ['bird', pal('grove', { c: 0x15101f, c2: 0xffe066, kind: 'hawk', size: 0.9 })],
  }),
  B('rn_geri', 'Rune Wolf Geri', 'grove', 'Beast', 6, 2300, 4500, 'epic', [{ arch: 'runescribe' }, { kind: 'unit' }], '1 Rune Scribe unit + 1 unit', {
    ...rn(), text: 'Bond: 1 Rune Scribe unit + 1 unit.\nArrive: Add 1 Rune Quick Spell from your grave to your hand.\nYour opponent\'s units lose 300 ATK.',
    fx: [
      arrive(function* (c) { yield* c.recover(RUNE_QUICK); }, { cond: (c) => c.grave(c.me, RUNE_QUICK).length > 0 }),
      aura((s, src, t) => (theirsUp(src, t) ? { atk: -300 } : null)),
    ],
    art: ['beast', pal('grove', { c: 0x9ff7ff, c2: 0x2e4a1f, ears: 'point', tail: 'bushy', size: 1.2 })],
  }),
  B('rn_sleipnir', 'Rune Steed Sleipnir', 'grove', 'Beast', 9, 3100, 6500, 'legendary', [{ arch: 'runescribe' }, { kind: 'unit' }, { kind: 'unit' }], '1 Rune Scribe unit + 2 units', {
    ...rn(), limit: 1, text: 'Bond: 1 Rune Scribe unit + 2 units.\nArrive: Banish 1 card your opponent controls and the top 3 cards of their deck.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.banish(c.target); yield* banishTop(c, 3); }, { target: oppField() })],
    art: ['beast', pal('grove', { c: 0x15101f, c2: 0x9ff7ff, horns: true, size: 1.5 })],
  }),

  // ================================================================ YUMTAILS
  U('ym_cupcake', 'Yumtail Cupcake', 'grove', 'Beast', 1, 300, 1000, 'common', {
    ...ym(), text: 'Arrive: Add 1 Yumtail Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'yumtail', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['beast', pal('grove', { c: 0xff86a8, c2: 0xffffff, ears: 'round', size: 0.45 })],
  }),
  U('ym_mochi', 'Yumtail Mochi', 'grove', 'Beast', 2, 700, 1500, 'common', {
    ...ym(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nFall: Summon 1 Tier 2 or lower Yumtail unit from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', UF('yumtail', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('yumtail', { maxTier: 2 })) })],
    art: ['beast', pal('grove', { c: 0xffffff, c2: 0x9fd88a, ears: 'round', size: 0.5 })],
  }),
  U('ym_bun', 'Yumtail Steam Bun', 'grove', 'Beast', 3, 1000, 2500, 'common', {
    ...ym(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand; it gains Guard until the end of the turn.',
    fx: [ambushSelf('attack', function* (c) { yield* c.buff(c.uid, 0, 0, { kw: ['guard'] }); })],
    art: ['beast', pal('grove', { c: 0xffe0c0, c2: 0xffffff, ears: 'round', size: 0.6 })],
  }),
  U('ym_pudding', 'Yumtail Pudding', 'grove', 'Beast', 3, 1200, 2500, 'rare', {
    ...ym(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nFall: If this card was used as a Stack material, draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' })],
    art: ['beast', pal('grove', { c: 0xffd23c, c2: 0x9a6a3c, ears: 'long', size: 0.65 })],
  }),
  U('ym_creampuff', 'Yumtail Cream Puff', 'grove', 'Beast', 4, 1600, 3000, 'rare', {
    ...ym(), text: 'Your Yumtail units gain 300 ATK and 500 HP.\nArrive: Summon 1 Tier 2 or lower Yumtail unit from your grave. Once per turn by name.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'yumtail') ? { atk: 300, hp: 500 } : null)),
      arrive(function* (c) { yield* c.summonFrom('grave', UF('yumtail', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('yumtail', { maxTier: 2 })) }),
    ],
    art: ['beast', pal('grove', { c: 0xfff0f0, c2: 0xff86a8, ears: 'round', tail: 'bushy' })],
  }),
  S('ym_feast', 'Yumtail Feast', 'terrain', 'rare', {
    ...ym(), text: 'Yumtail units gain 200 ATK.\nOnce per turn (Act): Summon 1 Tier 2 or lower Yumtail unit from your grave.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'yumtail') ? { atk: 200 } : null)),
      act(function* (c) { yield* c.summonFrom('grave', UF('yumtail', { maxTier: 2 })); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('yumtail', { maxTier: 2 })) })],
    art: ['icon', { i: 'goblet', c: 0xff86a8, c2: 0x2e4a1f, a: 0xffffff }],
  }),
  S('ym_snack', 'Snack Time', 'normal', 'common', {
    ...ym(), text: 'Add 1 Yumtail unit from your deck to your hand, then gain 500 LP.',
    fx: [cast(function* (c) { yield* c.search(UF('yumtail')); yield* c.heal(c.me, 500); }, { cond: (c) => c.deck(c.me, UF('yumtail')).length > 0 })],
    art: ['icon', { i: 'potion', c: 0xff86a8, c2: 0xffffff, a: 0xffd23c }],
  }),
  S('ym_way', 'Way of the Yumtail', 'quick', 'rare', {
    ...ym(), text: 'Stack Summon 1 Yumtail Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'yumtail' } }); }, { cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'yumtail' }) })],
    art: ['icon', { i: 'paw', c: 0xff86a8, c2: 0x2e4a1f, a: 0xffe066 }],
  }),
  T('ym_stickytreat', 'Sticky Treat', 'normal', 'common', {
    ...ym(), text: 'When an opponent\'s unit declares an attack: negate the attack and Freeze the attacker.',
    fx: [onAttack(function* (c, a) { c.negateAttack(); if (live(c, a)) yield* c.freeze(a); })],
    art: ['icon', { i: 'web', c: 0xff86a8, c2: 0x15101f, a: 0xffffff }],
  }),
  M('ym_marshmallow', 'Yumtail Marshmallow Knight', 'grove', 'Beast', 5, 2000, 4000, 'rare', { min: 2, some: (d) => d.arch === 'yumtail' }, {
    ...ym(), text: 'Stack: 2 or more units, including a Yumtail unit, with Tiers totalling 5.\nArrive: Summon 1 Yumtail unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('yumtail')); }, { cond: (c) => c.canSummonFrom('grave', UF('yumtail')) })],
    art: ['knight', pal('grove', { c: 0xffffff, c2: 0xff86a8, weapon: 'spear', helm: 'plume' })],
  }),
  M('ym_grandcake', 'Yumtail Grand Cake', 'grove', 'Beast', 8, 2800, 7000, 'legendary', { min: 2, some: (d) => d.arch === 'yumtail' }, {
    ...ym(), limit: 1, kw: ['ward'], text: 'Stack: 2 or more units, including a Yumtail unit, with Tiers totalling 8.\nWard.\nArrive: Return up to 2 cards your opponent controls to the hand.\nYour Yumtail units have Sturdy.',
    fx: [
      arrive(function* (c) { yield* c.bounce(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'yumtail') ? { kw: ['sturdy'] } : null)),
    ],
    art: ['tower', pal('grove', { c: 0xff86a8, c2: 0xffffff, size: 1.4 })],
  }),

  // ================================================================ WYRMTAIL
  U('wt_lukias', 'Wyrmtail Lukias', 'grove', 'Dragon', 3, 1200, 2000, 'common', {
    ...wt(), text: 'Fall: If this card was used as a Bond material, add 1 Wyrmtail card from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'wyrmtail' }); }, { nameOnce: true, cond: (c) => asBond(c) && c.deck(c.me, { arch: 'wyrmtail' }).length > 0 })],
    art: ['drake', pal('grove', { c: 0x4f9a3e, c2: 0xffe066, size: 0.7 })],
  }),
  U('wt_pan', 'Wyrmtail Pan', 'grove', 'Dragon', 2, 800, 1500, 'common', {
    ...wt(), text: 'Arrive: Add 1 Wyrmtail Spell or Trap from your deck to your hand. Once per turn by name.\nFall: If this card was used as a Bond material, set 1 Wyrmtail Trap from your deck.',
    fx: [arriveSearch({ arch: 'wyrmtail', fn: (s, u, card, d) => d.kind !== 'unit' }), fall(function* (c) { yield* setTrap(c, 'deck', { arch: 'wyrmtail' }); }, { cond: (c) => asBond(c) })],
    art: ['drake', pal('grove', { c: 0x9fd88a, c2: 0xff86a8, size: 0.55 })],
  }),
  U('wt_flametail', 'Wyrmtail Flametail', 'grove', 'Dragon', 4, 1700, 3000, 'rare', {
    ...wt(), text: 'Fall: If this card was used as a Bond material, destroy 1 card your opponent controls. Once per turn by name.',
    fx: [fall(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); }, { nameOnce: true, cond: (c) => asBond(c) && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['drake', pal('grove', { c: 0xff7a2c, c2: 0x2e4a1f, wings: true })],
  }),
  U('wt_horn', 'Wyrmtail Horn', 'grove', 'Dragon', 4, 1600, 3000, 'rare', {
    ...wt(), text: 'Arrive: Bond Summon 1 Wyrmtail Forge unit, using units from your field and grave as materials (grave materials are banished). Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'wyrmtail' } }); }, { nameOnce: true, cond: (c) => c.canBondFromForge(true, false, { arch: 'wyrmtail' }) })],
    art: ['drake', pal('grove', { c: 0x2e4a1f, c2: 0xffe066, horns: true })],
  }),
  S('wt_bonding', 'Wyrmtail Bonding', 'normal', 'rare', {
    ...wt(), text: 'Bond Summon 1 Wyrmtail Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'wyrmtail' } }); }, { cond: (c) => c.canBondFromForge(true, false, { arch: 'wyrmtail' }) })],
    art: ['icon', { i: 'rings', c: 0x4f9a3e, c2: 0x2e1f14, a: 0xffe066 }],
  }),
  S('wt_tailwhip', 'Tail Whip', 'quick', 'common', {
    ...wt(), text: 'Return 1 Wyrmtail unit you control to your hand; return 1 card your opponent controls to the hand.',
    fx: [cast(function* (c) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'wyrmtail' }), { kind: 'pick', ai: 'low', prompt: 'Return 1 Wyrmtail unit to your hand' });
      if (m == null) return;
      yield* c.bounce(m);
      if (live(c, c.target)) yield* c.bounce(c.target);
    }, { target: oppField(), cond: (c) => c.units(c.me, { arch: 'wyrmtail' }).length > 0 })],
    art: ['icon', { i: 'whirl', c: 0x4f9a3e, c2: 0x15101f, a: 0xffffff }],
  }),
  T('wt_snare', 'Wyrmtail Snare', 'normal', 'common', {
    ...wt(), text: 'When your opponent summons a unit: Bond Summon 1 Wyrmtail Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [onSummon(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'wyrmtail' } }); }, (c) => c.canBondFromForge(true, false, { arch: 'wyrmtail' }))],
    art: ['icon', { i: 'chain', c: 0x4f9a3e, c2: 0x15101f, a: 0xffe066 }],
  }),
  B('wt_guivre', 'Wyrmtail Guivre', 'grove', 'Dragon', 6, 2300, 4500, 'rare', [{ kin: 'Dragon' }, { kin: 'Dragon' }], '2 Dragons', {
    ...wt(), kw: ['twin'], text: 'Bond: 2 Dragons.\nTwin.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { target: oppField() })],
    art: ['drake', pal('grove', { c: 0x2fbf6a, c2: 0xffe066, wings: true, size: 1.15 })],
  }),
  B('wt_faimena', 'Wyrmtail Faimena', 'grove', 'Dragon', 7, 2600, 5000, 'epic', [{ arch: 'wyrmtail' }, { kind: 'unit' }], '1 Wyrmtail unit + 1 unit', {
    ...wt(), text: 'Bond: 1 Wyrmtail unit + 1 unit.\nArrive: Destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['drake', pal('grove', { c: 0xff86a8, c2: 0x2e4a1f, wings: true, size: 1.25 })],
  }),
  B('wt_arthalion', 'Wyrmtail Emperor Arthalion', 'grove', 'Dragon', 8, 3000, 6500, 'legendary', [{ arch: 'wyrmtail' }, { kin: 'Dragon' }], '1 Wyrmtail unit + 1 Dragon', {
    ...wt(), limit: 1, text: 'Bond: 1 Wyrmtail unit + 1 Dragon.\nArrive: Summon 1 Wyrmtail unit from your grave.\nOnce per turn, when your opponent summons a unit: return it to the hand.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', UF('wyrmtail')); }, { cond: (c) => c.canSummonFrom('grave', UF('wyrmtail')) }),
      watch('summon', function* (c) { if (live(c, c.extra.uid)) yield* c.bounce(c.extra.uid); }, { once: true, cond: (c) => c.extra.player === c.opp && live(c, c.extra.uid) }),
    ],
    art: ['drake', pal('grove', { c: 0x15101f, c2: 0xffe066, a: 0x4f9a3e, wings: true, horns: true, armor: true, size: 1.5 })],
  }),

  // ================================================================ K-9 CORPS
  U('k9_rookie', 'K-9 Rookie', 'grove', 'Beast', 2, 800, 1500, 'common', {
    ...k9(), text: 'Arrive: Add 1 K-9 Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'canine', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['beast', pal('grove', { c: 0x9a6a3c, c2: 0x2f5fa8, ears: 'point', size: 0.55 })],
  }),
  U('k9_sniffer', 'K-9 Sniffer', 'grove', 'Beast', 3, 1200, 2000, 'common', {
    ...k9(), text: 'Ambush: When your opponent activates a card or effect: summon this card from your hand, then banish 1 card from their grave.',
    fx: [ambushSelf('activate', function* (c) { const g = c.grave(c.opp).filter((u) => c.canBanish(u)); if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from their grave' })); })],
    art: ['beast', pal('grove', { c: 0x6e4a28, c2: 0xffffff, ears: 'long', size: 0.65 })],
  }),
  U('k9_tracker', 'K-9 Tracker', 'grove', 'Beast', 4, 1700, 2500, 'rare', {
    ...k9(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand, then that unit loses 1000 ATK until the end of the turn.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if ((yield* c.summon(c.uid)) && live(c, u)) yield* c.buff(u, -1000, 0); }, { cond: canSelf })],
    art: ['beast', pal('grove', { c: 0x2b2f3a, c2: 0xd9a03c, ears: 'point', tail: 'bushy' })],
  }),
  U('k9_handler', 'K-9 Handler Lux', 'grove', 'Warrior', 4, 1600, 3000, 'rare', {
    ...k9(), text: 'Act (once per turn): Summon 1 Tier 4 or lower K-9 unit from your deck. It cannot attack this turn.',
    fx: [act(function* (c) { const got = yield* c.summonFrom('deck', UF('canine', { maxTier: 4 })); for (const u of got) c.flag(u, 'noAttack'); }, { once: true, cond: (c) => c.canSummonFrom('deck', UF('canine', { maxTier: 4 })) })],
    art: ['knight', pal('grove', { c: 0x2f5fa8, c2: 0xd9a03c, weapon: 'staff', helm: 'visor' })],
  }),
  U('k9_chief', 'K-9 Chief Vanguard', 'grove', 'Beast', 7, 2600, 5000, 'legendary', {
    ...k9(), limit: 1, text: 'Ambush: When your opponent summons a unit from their Forge: summon this card from your hand (no offerings), then banish that unit.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if ((yield* c.summon(c.uid)) && live(c, u)) yield* c.banish(u); }, { cond: (c) => canSelf(c) && fromForge(c) })],
    art: ['beast', pal('grove', { c: 0x15101f, c2: 0xd9a03c, ears: 'point', tail: 'bushy', size: 1.35 })],
  }),
  S('k9_callout', 'K-9 Callout', 'normal', 'rare', {
    ...k9(), text: 'Summon 1 Tier 4 or lower K-9 unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('canine', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('canine', { maxTier: 4 })) })],
    art: ['icon', { i: 'horn', c: 0x2f5fa8, c2: 0x2e1f14, a: 0xd9a03c }],
  }),
  S('k9_raid', 'K-9 Raid', 'quick', 'common', {
    ...k9(), text: 'If you control a K-9 unit: destroy 1 card your opponent controls.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField(), cond: (c) => c.units(c.me, { arch: 'canine' }).length >= 1 })],
    art: ['icon', { i: 'paw', c: 0x2f5fa8, c2: 0x15101f, a: 0xffffff }],
  }),
  T('k9_cuffs', 'Cuffs!', 'normal', 'common', {
    ...k9(), text: 'When your opponent summons a unit: Freeze it; its effects are negated this turn.',
    fx: [onSummon(function* (c, u) { if (live(c, u)) { yield* c.freeze(u); c.muteTurn(u); } })],
    art: ['icon', { i: 'chain', c: 0xd9a03c, c2: 0x15101f, a: 0xffffff }],
  }),
  M('k9_alpha', 'K-9 Alpha Unit', 'grove', 'Beast', 8, 2900, 6000, 'epic', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...k9(), text: 'Stack: 2 Tier 4 units.\nForge Ambush: When your opponent activates a card or effect: Stack Summon this card, then negate that activation.\nArrive: Destroy 1 card your opponent controls.',
    fx: [
      forgeAmbush('activate', function* (c) { if (yield* c.stackSelf()) c.negateLink(c.eventLink()); }, { cond: (c) => c.canStackSelf() }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }),
    ],
    art: ['beast', pal('grove', { c: 0x2b2f3a, c2: 0x2f5fa8, ears: 'point', armor: true, size: 1.3 })],
  }),
  M('k9_riot', 'K-9 Riot Squad', 'grove', 'Beast', 6, 2200, 5000, 'rare', { min: 2, some: (d) => d.arch === 'canine' }, {
    ...k9(), text: 'Stack: 2 or more units, including a K-9 unit, with Tiers totalling 6.\nArrive: Your opponent discards 1 random card.',
    fx: [arrive(function* (c) { yield* c.discard(c.opp, 1, { random: true }); }, { cond: (c) => c.hand(c.opp).length > 0 })],
    art: ['beast', pal('grove', { c: 0x2f5fa8, c2: 0x15101f, ears: 'point', size: 1.15 })],
  }),

  // ================================================================ DAWNSWORN
  U('ds_hound', 'Dawnsworn Hound', 'grove', 'Beast', 2, 1000, 1500, 'common', {
    ...ds(), text: 'When this card is sent from your deck to the grave: draw 1 card. Once per turn by name.\nAt the end of your turn: send the top 2 cards of your deck to the grave.',
    fx: [buried(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.from === 'deck' }), dsMill(2)],
    art: ['beast', pal('grove', { c: 0xffffff, c2: 0xffe066, ears: 'point', size: 0.55 })],
  }),
  U('ds_summoner', 'Dawnsworn Summoner', 'grove', 'Mage', 3, 1000, 2500, 'common', {
    ...ds(), text: 'Act (once per turn): Discard 1 card; summon 1 Tier 4 or lower Dawnsworn unit from your grave.\nAt the end of your turn: send the top 3 cards of your deck to the grave.',
    fx: [act(function* (c) { yield* c.discard(c.me, 1); yield* c.summonFrom('grave', UF('dawnsworn', { maxTier: 4 })); }, { once: true, cond: (c) => c.hand(c.me).length > 0 && c.canSummonFrom('grave', UF('dawnsworn', { maxTier: 4 })) }), dsMill(3)],
    art: ['mage', pal('grove', { c: 0xffffff, c2: 0xffe066, hat: 'point', staff: true, size: 0.75 })],
  }),
  U('ds_wulf', 'Dawnsworn Beast Wulf', 'grove', 'Beast', 4, 2100, 2000, 'rare', {
    ...ds(), text: 'When this card is sent from your deck to the grave: summon it.',
    fx: [buried(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { cond: (c) => c.extra.from === 'deck' && canSelf(c) })],
    art: ['beast', pal('grove', { c: 0xffe066, c2: 0x6e4a28, ears: 'point', tail: 'bushy' })],
  }),
  U('ds_sorceress', 'Dawnsworn Sorceress', 'grove', 'Mage', 4, 1700, 2500, 'rare', {
    ...ds(), text: 'Act (once per turn): Destroy 1 Spell or Trap your opponent controls.\nAt the end of your turn: send the top 3 cards of your deck to the grave.',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: oppBack() }), dsMill(3)],
    art: ['mage', pal('grove', { c: 0xffe066, c2: 0xffffff, hat: 'crown', staff: true })],
  }),
  U('ds_paladin', 'Dawnsworn Paladin', 'grove', 'Warrior', 4, 1800, 2500, 'rare', {
    ...ds(), text: 'Arrive: Send the top 3 cards of your deck to the grave, then draw 1 card if any of them was a Dawnsworn card. Once per turn by name.',
    fx: [arrive(function* (c) { const got = yield* c.mill(3); if ((got || []).some((u) => isA(c, u, 'dawnsworn'))) yield* c.draw(1); }, { nameOnce: true })],
    art: ['knight', pal('grove', { c: 0xffffff, c2: 0xffe066, weapon: 'sword', helm: 'plume' })],
  }),
  U('ds_judgment', 'Dawn Judgment Dragon', 'grove', 'Dragon', 8, 3000, 7000, 'legendary', {
    ...ds(), limit: 1, noNormal: true, text: 'Cannot be Normal Summoned.\nHand Act: If you have 4 or more Dawnsworn cards with different names in your grave, summon this card.\nAct: Pay 1000 LP; destroy every other card on the field.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && new Set(c.grave(c.me, { arch: 'dawnsworn' }).map((u) => c.d(u).id)).size >= 4 }),
      act(function* (c) { yield* c.payLp(1000); yield* c.destroy([...c.units(c.me), ...c.units(c.opp), ...c.backs(c.me), ...c.backs(c.opp)].filter((u) => u !== c.uid)); }, { once: true, cond: (c) => c.lp(c.me) > 1000 && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 }),
    ],
    art: ['drake', pal('grove', { c: 0xffffff, c2: 0xffe066, a: 0x9ff7ff, wings: true, horns: true, size: 1.55 })],
  }),
  S('ds_charge', 'Dawnsworn Charge', 'normal', 'common', {
    ...ds(), text: 'Send the top 2 cards of your deck to the grave, then add 1 Dawnsworn unit from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.mill(2); yield* c.search(UF('dawnsworn')); })],
    art: ['icon', { i: 'sun', c: 0xffe066, c2: 0x2e4a1f, a: 0xffffff }],
  }),
  S('ds_sanctuary', 'Dawn Sanctuary', 'terrain', 'rare', {
    ...ds(), text: 'Dawnsworn units gain 100 ATK for each Dawnsworn card in their controller\'s grave (up to 1000).',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'dawnsworn') ? { atk: Math.min(1000, 100 * graveArch(s, t.side, 'dawnsworn')) } : null))],
    art: ['icon', { i: 'temple', c: 0xffe066, c2: 0xffffff, a: 0x4f9a3e }],
  }),
  T('ds_barrier', 'Dawnsworn Barrier', 'normal', 'rare', {
    ...ds(), text: 'When an opponent\'s unit declares an attack: negate the attack, then send the top 2 cards of your deck to the grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.mill(2); })],
    art: ['icon', { i: 'shield', c: 0xffe066, c2: 0x15101f, a: 0xffffff }],
  }),
  B('ds_radiant', 'Dawnsworn Radiant Dragon', 'grove', 'Dragon', 7, 2700, 5500, 'epic', [{ arch: 'dawnsworn' }, { arch: 'dawnsworn' }], '2 Dawnsworn units', {
    ...ds(), text: 'Bond: 2 Dawnsworn units.\nArrive: Summon 1 Dawnsworn unit from your grave.\nAt the end of your turn: send the top 2 cards of your deck to the grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('dawnsworn')); }, { cond: (c) => c.canSummonFrom('grave', UF('dawnsworn')) }), dsMill(2)],
    art: ['drake', pal('grove', { c: 0xffe066, c2: 0xffffff, wings: true, size: 1.3 })],
  }),

  // ================================================================ HIRED FUR
  U('fh_seal', 'Hired Fur Seal Scout', 'grove', 'Beast', 2, 900, 1500, 'common', {
    ...fh(), text: 'Once per turn, when another Hired Fur unit is summoned to your field: draw 1 card.',
    fx: [hired(function* (c) { yield* c.draw(1); })],
    art: ['beast', pal('grove', { c: 0x9fe3ff, c2: 0x2b2f3a, ears: 'round', size: 0.55 })],
  }),
  U('fh_mink', 'Hired Fur Recon Mink', 'grove', 'Beast', 3, 1200, 2000, 'common', {
    ...fh(), text: 'Arrive: Add 1 Hired Fur unit from your deck to your hand. Once per turn by name.\nOnce per turn, when another Hired Fur unit is summoned to your field: banish 1 card from your opponent\'s grave.',
    fx: [arriveSearch(UF('furhire')), hired(function* (c) { const g = c.grave(c.opp).filter((u) => c.canBanish(u)); if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from their grave' })); })],
    art: ['beast', pal('grove', { c: 0x6e4a28, c2: 0x9fd88a, ears: 'round', tail: 'bushy', size: 0.6 })],
  }),
  U('fh_badger', 'Hired Fur Dynamite Badger', 'grove', 'Beast', 4, 1700, 2500, 'rare', {
    ...fh(), text: 'Once per turn, when another Hired Fur unit is summoned to your field: deal 500 damage to your opponent.',
    fx: [hired(function* (c) { yield* c.damage(c.opp, 500); })],
    art: ['beast', pal('grove', { c: 0x2b2f3a, c2: 0xffffff, ears: 'round', size: 0.8 })],
  }),
  U('fh_wolf', 'Hired Fur Captain Wolf', 'grove', 'Beast', 4, 1800, 3000, 'rare', {
    ...fh(), text: 'Once per turn, when another Hired Fur unit is summoned to your field: destroy 1 Spell or Trap your opponent controls.',
    fx: [hired(function* (c) { const t = c.backs(c.opp); if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' })); })],
    art: ['beast', pal('grove', { c: 0x5a6272, c2: 0xd8432f, ears: 'point', tail: 'bushy' })],
  }),
  U('fh_bear', 'Hired Fur Heavy Bear', 'grove', 'Beast', 5, 2200, 4500, 'epic', {
    ...fh(), text: 'Once per turn, when another Hired Fur unit is summoned to your field: destroy 1 unit your opponent controls with 1500 or less ATK.',
    fx: [hired(function* (c) { const t = c.units(c.opp).filter((u) => c.atk(u) <= 1500); if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit' })); })],
    art: ['beast', pal('grove', { c: 0x6e4a28, c2: 0xd9a03c, ears: 'round', size: 1.15 })],
  }),
  U('fh_tigra', 'Hired Fur Kingpin Tigra', 'grove', 'Beast', 8, 3000, 6000, 'legendary', {
    ...fh(), limit: 1, text: 'Arrive: Summon up to 2 Hired Fur units with different names from your deck.\nYour other Hired Fur units gain 300 ATK.',
    fx: [
      arrive(function* (c) {
        const a = yield* c.summonFrom('deck', UF('furhire', { notId: 'fh_tigra' }));
        if (a.length) yield* c.summonFrom('deck', UF('furhire', { fn: (s, u, card, d) => d.id !== 'fh_tigra' && d.id !== c.d(a[0]).id }));
      }, { cond: (c) => c.canSummonFrom('deck', UF('furhire', { notId: 'fh_tigra' })) }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'furhire') ? { atk: 300 } : null)),
    ],
    art: ['beast', pal('grove', { c: 0xff9a3c, c2: 0x15101f, ears: 'point', tail: 'bushy', size: 1.45 })],
  }),
  S('fh_contract', 'Hiring Contract', 'normal', 'rare', {
    ...fh(), text: 'Summon 1 Tier 4 or lower Hired Fur unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('furhire', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('furhire', { maxTier: 4 })) })],
    art: ['icon', { i: 'scroll', c: 0xd9a03c, c2: 0x2e4a1f, a: 0xffffff }],
  }),
  S('fh_hideout', 'Hired Fur Hideout', 'terrain', 'rare', {
    ...fh(), text: 'Hired Fur units gain 200 ATK.\nOnce per turn (Act): Summon 1 Hired Fur unit from your grave.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'furhire') ? { atk: 200 } : null)),
      act(function* (c) { yield* c.summonFrom('grave', UF('furhire')); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('furhire')) })],
    art: ['icon', { i: 'map', c: 0xd9a03c, c2: 0x2e4a1f, a: 0xff7a2c }],
  }),
  T('fh_ambush', 'Hired Fur Ambush', 'normal', 'common', {
    ...fh(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Tier 4 or lower Hired Fur unit from your deck.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('deck', UF('furhire', { maxTier: 4 })); })],
    art: ['icon', { i: 'paw', c: 0xd9a03c, c2: 0x15101f, a: 0xffffff }],
  }),
  M('fh_gunship', 'Hired Fur Gunship', 'grove', 'Machine', 6, 2300, 5000, 'rare', { min: 2, some: (d) => d.arch === 'furhire' }, {
    ...fh(), text: 'Stack: 2 or more units, including a Hired Fur unit, with Tiers totalling 6.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['bot', pal('grove', { c: 0x6e4a28, c2: 0xd9a03c, type: 'drone', size: 1.2 })],
  }),
  B('fh_ateam', 'Hired Fur Strike Team', 'grove', 'Beast', 8, 2900, 6000, 'epic', [{ arch: 'furhire' }, { arch: 'furhire' }, { arch: 'furhire' }], '3 Hired Fur units', {
    ...fh(), text: 'Bond: 3 Hired Fur units.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['beast', pal('grove', { c: 0x2b2f3a, c2: 0xd9a03c, ears: 'point', armor: true, size: 1.4 })],
  }),
];

export const NX_GROVE_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_GROVE = {
  runescribe: { name: 'Rune Scribes', el: 'grove', blurb: 'Quick Spells that tear pages from your opponent\'s deck.' },
  yumtail: { name: 'Yumtails', el: 'grove', blurb: 'Sweet little beasts that Stack together, even from the grave.' },
  wyrmtail: { name: 'Wyrmtail', el: 'grove', blurb: 'Dragons that leave gifts behind when used as Bond materials.' },
  canine: { name: 'K-9 Corps', el: 'grove', blurb: 'Police dogs that answer your opponent on their own turn.' },
  dawnsworn: { name: 'Dawnsworn', el: 'grove', blurb: 'Light warriors who fill their own grave, and grow stronger from it.' },
  furhire: { name: 'Hired Fur', el: 'grove', blurb: 'Mercenaries: when one joins the job, every other one acts.' },
};
export const DECKS_GROVE = buildDecks(LIST, {
  runescribe: { name: 'Rune Scribe Library', master: 'Rune Scribe Archive', mascot: 'rn_sleipnir', blurb: 'Quick Spells that eat your opponent\'s deck.' },
  yumtail: { name: 'Yumtail Bakery', master: 'Yumtail Grand Banquet', mascot: 'ym_grandcake', blurb: 'Sweet beasts that Stack from the grave.' },
  wyrmtail: { name: 'Wyrmtail Brood', master: 'Wyrmtail Empire', mascot: 'wt_arthalion', blurb: 'Bond dragons, and collect their parting gifts.' },
  canine: { name: 'K-9 Patrol', master: 'K-9 Task Force', mascot: 'k9_chief', blurb: 'Dogs that bite back on the opponent\'s turn.' },
  dawnsworn: { name: 'Dawnsworn Order', master: 'Dawnsworn Judgment', mascot: 'ds_judgment', blurb: 'Fill your grave with light, then judge the field.' },
  furhire: { name: 'Hired Fur Crew', master: 'Hired Fur Syndicate', mascot: 'fh_tigra', blurb: 'Every new hire sets the whole crew in motion.' },
});
export const SOLO_GROVE = buildSolo(LIST, {
  runescribe: { path: 'The Rune Library', people: [['Ink', 'Apprentice', 'Ink copies runes and occasionally your deck.'], ['Munin', 'Raven Keeper', 'Her ravens remember every card you played.'], ['Geri', 'Rune Wolf', 'Geri eats pages. Yours.'], ['Sleipnir', 'Rune Steed', 'Eight legs, and every one tramples a page.']] },
  yumtail: { path: 'The Yumtail Bakery', people: [['Cupcake', 'Baker\'s Pet', 'Cupcake steals frosting and duels for more.'], ['Mochi', 'Dough Ball', 'Squishy, stretchy and surprisingly strong.'], ['Marshmallow', 'Knight', 'A knight made of marshmallow and honor.'], ['Grand Cake', 'The Centerpiece', 'Seven layers, and all of them guard her.']] },
  wyrmtail: { path: 'The Wyrmtail Nest', people: [['Pan', 'Hatchling', 'Pan leaves a gift whenever it goes.'], ['Lukias', 'Scout', 'Lukias bonds fast and leaves faster.'], ['Faimena', 'Wing Lady', 'She soars over your Spells and Traps.'], ['Arthalion', 'Wyrm Emperor', 'Every summon you make, he sends back.']] },
  canine: { path: 'The K-9 Precinct', people: [['Rookie', 'Pup', 'The rookie barks at everything.'], ['Sniffer', 'Tracker', 'It smells your hand traps coming.'], ['Lux', 'Handler', 'Lux keeps the whole unit on a short leash.'], ['Vanguard', 'Chief', 'The chief only comes out when you summon something big.']] },
  dawnsworn: { path: 'The Dawn Temple', people: [['Hound', 'Temple Dog', 'It digs through your deck for fun.'], ['Summoner', 'Light Caller', 'She calls the fallen back with a lantern.'], ['Sorceress', 'Dawn Witch', 'She breaks your Traps before breakfast.'], ['Judgment', 'Dawn Dragon', 'When the grave is full of light, it judges.']] },
  furhire: { path: 'The Hired Fur Hideout', people: [['Seal', 'Scout', 'The seal scouts, the crew follows.'], ['Mink', 'Recon', 'She knows where your grave keeps its secrets.'], ['Wolf', 'Captain', 'The captain blows up your Traps on arrival.'], ['Tigra', 'Kingpin', 'Tigra hires the whole crew at once.']] },
});
