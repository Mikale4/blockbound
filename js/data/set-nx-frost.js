// Newest Frost archetypes.
//   Prism Tuners   crystal machines that Stack on your opponent's turn         (Crystron)
//   Zodiac Beasts  twelve beasts that Ascend from Forge unit to Forge unit    (Zoodiac)
//   Glitchgeists   spirit hackers hiding behind Traps                          (Altergeist)
//   Carnival Crew  clowns who juggle their own units back to the hand         (Clown Crew)
//   Looking-Glass  wonderland hackers who slip into banishment and back       (Maliss)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, echo, handAct, vanish, ambush, hit, canSelf, forgeAmbush,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, fromForge, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, setTrap, arriveSearch, castSearch, onAttack, onSummon, ambushSelf, buildDecks, buildSolo, archOffer } from './nxkit.js';

const cy = A('prism'), zd = A('zodiac'), gg = A('glitch'), cc = A('carnival'), ms = A('glass');
const selfBanish = function* (c) { if (!c.canBanish(c.uid)) return false; yield* c.banish(c.uid); return true; };
const asStack = (c) => c.extra.reason === 'stack';
// Zodiac Forge units Ascend from the Forge onto another face-up Zodiac Forge unit.
const ZFORGE = { arch: 'zodiac', mono: true };
// Carnival: return one of your own Carnival units to the hand as a cost.
function* juggle(c, not = null) {
  const opts = c.units(c.me, { arch: 'carnival' }).filter((u) => u !== not);
  const [m] = yield* c.choose(opts, { kind: 'pick', ai: 'low', prompt: 'Return 1 Carnival unit you control to your hand' });
  if (m == null) return false;
  yield* c.bounce(m);
  return true;
}

const LIST = [
  // ================================================================ PRISM TUNERS
  U('cy_rion', 'Prism Rion', 'frost', 'Machine', 1, 300, 1000, 'common', {
    ...cy(), text: 'Echo: Banish this card from your grave; summon 1 Tier 3 or lower Prism unit from your deck. Once per turn by name.',
    fx: [echo(function* (c) { if (yield* selfBanish(c)) yield* c.summonFrom('deck', UF('prism', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.canSummonFrom('deck', UF('prism', { maxTier: 3 })) })],
    art: ['orb', pal('frost', { c: 0x9fe3ff, c2: 0xff86dd, kind: 'spark', size: 0.45 })],
  }),
  U('cy_citree', 'Prism Citree', 'frost', 'Machine', 2, 500, 1500, 'common', {
    ...cy(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand, then you may Stack Summon 1 Prism Forge unit using units you control.',
    fx: [ambushSelf('summon', function* (c) { if (c.canStackFromForgeWith(false, false, { arch: 'prism' })) yield* c.stackFromForgeWith({ grave: false, f: { arch: 'prism' } }); })],
    art: ['bot', pal('frost', { c: 0xffe066, c2: 0x9fe3ff, type: 'drone', size: 0.55 })],
  }),
  U('cy_smiger', 'Prism Smiger', 'frost', 'Machine', 3, 1200, 2000, 'common', {
    ...cy(), text: 'Arrive: Send 1 Prism unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(UF('prism')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('prism')).length > 0 })],
    art: ['bot', pal('frost', { c: 0xff86dd, c2: 0x9fe3ff, type: 'walker', size: 0.7 })],
  }),
  U('cy_quan', 'Prism Quan', 'frost', 'Machine', 4, 1500, 3000, 'rare', {
    ...cy(), text: 'Act (once per turn): Summon 1 Tier 3 or lower Prism unit from your grave. It cannot attack this turn.',
    fx: [act(function* (c) { const got = yield* c.summonFrom('grave', UF('prism', { maxTier: 3 })); for (const u of got) c.flag(u, 'noAttack'); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('prism', { maxTier: 3 })) })],
    art: ['bot', pal('frost', { c: 0x9fe3ff, c2: 0x2f5fa8, type: 'mech' })],
  }),
  U('cy_sulfefnir', 'Prism Sulfefnir', 'frost', 'Dragon', 8, 2800, 6000, 'legendary', {
    ...cy(), limit: 1, text: 'Hand Act: If you control 2 or more Prism units, summon this card.\nArrive: Destroy 1 card your opponent controls.\nYour Prism units have Ward.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, { arch: 'prism' }).length >= 2 }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'prism') ? { kw: ['ward'] } : null)),
    ],
    art: ['drake', pal('frost', { c: 0xffe066, c2: 0x9fe3ff, wings: true, crystal: true, size: 1.45 })],
  }),
  S('cy_trigger', 'Prism Trigger', 'normal', 'rare', {
    ...cy(), text: 'Summon 1 Prism unit from your grave, then you may Stack Summon 1 Prism Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('prism')); if (c.canStackFromForgeWith(true, false, { arch: 'prism' })) yield* c.stackFromForgeWith({ grave: true, f: { arch: 'prism' } }); }, { cond: (c) => c.canSummonFrom('grave', UF('prism')) })],
    art: ['icon', { i: 'prism', c: 0x9fe3ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('cy_refraction', 'Prism Refraction', 'quick', 'common', {
    ...cy(), text: 'Add 1 Prism unit from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.recover(UF('prism')); }, { cond: (c) => c.grave(c.me, UF('prism')).length > 0 })],
    art: ['icon', { i: 'crystal', c: 0x9fe3ff, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  T('cy_entangle', 'Prism Entanglement', 'normal', 'common', {
    ...cy(), text: 'When your opponent summons a unit from their Forge: Freeze it; its effects are negated this turn.',
    fx: [onSummon(function* (c, u) { if (live(c, u)) { yield* c.freeze(u); c.muteTurn(u); } }, fromForge)],
    art: ['icon', { i: 'web', c: 0x9fe3ff, c2: 0x15101f, a: 0xff86dd }],
  }),
  M('cy_ametrix', 'Prism Ametrix', 'frost', 'Machine', 5, 2000, 4000, 'rare', { min: 2, some: (d) => d.arch === 'prism' }, {
    ...cy(), text: 'Stack: 2 or more units, including a Prism unit, with Tiers totalling 5.\nArrive: Freeze every unit your opponent controls that was summoned from their Forge.',
    fx: [arrive(function* (c) { yield* c.freeze(c.units(c.opp).filter((u) => c.d(u).mono)); }, { cond: (c) => c.units(c.opp).some((u) => c.d(u).mono) })],
    art: ['golem', pal('frost', { c: 0xff86dd, c2: 0x9fe3ff, crystal: true })],
  }),
  M('cy_halqi', 'Prism Halqifibrax', 'frost', 'Machine', 6, 2300, 4500, 'epic', { min: 2, some: (d) => d.arch === 'prism' }, {
    ...cy(), text: 'Stack: 2 or more units, including a Prism unit, with Tiers totalling 6.\nForge Ambush: When your opponent summons a unit: Stack Summon this card, then negate that unit\'s effects until the end of the turn.\nArrive: Summon 1 Tier 3 or lower Prism unit from your deck.',
    fx: [forgeAmbush('summon', function* (c) { const t = summoned(c); if ((yield* c.stackSelf()) && live(c, t)) c.muteTurn(t); }, { cond: (c) => c.canStackSelf() && live(c, summoned(c)) }), arrive(function* (c) { yield* c.summonFrom('deck', UF('prism', { maxTier: 3 })); }, { cond: (c) => c.canSummonFrom('deck', UF('prism', { maxTier: 3 })) })],
    art: ['bot', pal('frost', { c: 0x2f5fa8, c2: 0xffe066, type: 'mech', size: 1.2 })],
  }),

  // ================================================================ ZODIAC BEASTS
  U('zd_rat', 'Zodiac Rat', 'frost', 'Beast', 4, 400, 2000, 'common', {
    ...zd(), text: 'Arrive: Summon 1 Zodiac unit with a different name from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('zodiac', { notId: 'zd_rat' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('zodiac', { notId: 'zd_rat' })) })],
    art: ['beast', pal('frost', { c: 0x9a8a6a, c2: 0x2f5fa8, ears: 'round', size: 0.55 })],
  }),
  U('zd_ram', 'Zodiac Ram', 'frost', 'Beast', 4, 1200, 1500, 'common', {
    ...zd(), text: 'Fall: If this card was used as a Stack material, add 1 Zodiac card from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'zodiac' }); }, { nameOnce: true, cond: (c) => asStack(c) && c.deck(c.me, { arch: 'zodiac' }).length > 0 })],
    art: ['beast', pal('frost', { c: 0xeeeeee, c2: 0x6e4a28, horns: true, size: 0.75 })],
  }),
  U('zd_ox', 'Zodiac Ox', 'frost', 'Beast', 4, 1300, 2000, 'rare', {
    ...zd(), text: 'Fall: If this card was used as a Stack material, destroy 1 Spell or Trap your opponent controls. Once per turn by name.',
    fx: [fall(function* (c) { const t = c.backs(c.opp); if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' })); }, { nameOnce: true, cond: (c) => asStack(c) && c.backs(c.opp).length > 0 })],
    art: ['beast', pal('frost', { c: 0x6e4a28, c2: 0xd9a03c, horns: true, size: 0.85 })],
  }),
  U('zd_kitten', 'Zodiac Kitten', 'frost', 'Beast', 4, 800, 1500, 'common', {
    ...zd(), text: 'Fall: If this card was used as a Stack material, send 1 Zodiac card from your deck to the grave.',
    fx: [fall(function* (c) { yield* c.bury({ arch: 'zodiac' }); }, { nameOnce: true, cond: (c) => asStack(c) && c.deck(c.me, { arch: 'zodiac' }).length > 0 })],
    art: ['beast', pal('frost', { c: 0xffd23c, c2: 0x9fe3ff, ears: 'point', size: 0.5 })],
  }),
  U('zd_serpent', 'Zodiac Serpent', 'frost', 'Serpent', 4, 1400, 2500, 'rare', {
    ...zd(), text: 'Arrive: Add 1 Zodiac Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'zodiac', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['serpent', pal('frost', { c: 0x4fd88a, c2: 0x9fe3ff, size: 0.75 })],
  }),
  S('zd_sign', 'Zodiac Sign', 'terrain', 'rare', {
    ...zd(), text: 'Zodiac units gain 300 ATK and 300 HP.\nOnce per turn, when its controller\'s Zodiac unit is used as a Stack material: they draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'zodiac') ? { atk: 300, hp: 300 } : null)),
      watch('fall', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.reason === 'stack' && c.extra.side === c.me && isA(c, c.extra.uid, 'zodiac') })],
    art: ['icon', { i: 'orbit', c: 0x9fe3ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('zd_barrage', 'Zodiac Barrage', 'quick', 'rare', {
    ...zd(), text: 'Destroy 1 Zodiac card you control; summon 1 Zodiac unit from your deck.',
    fx: [cast(function* (c) {
      const mine = [...c.units(c.me, { arch: 'zodiac' }), ...c.backs(c.me, { arch: 'zodiac' })].filter((u) => u !== c.uid);
      const [m] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Zodiac card you control' });
      if (m == null) return;
      yield* c.destroy(m);
      yield* c.summonFrom('deck', UF('zodiac'));
    }, { cond: (c) => [...c.units(c.me, { arch: 'zodiac' }), ...c.backs(c.me, { arch: 'zodiac' })].some((u) => u !== c.uid) && c.deck(c.me, UF('zodiac')).length > 0 })],
    art: ['icon', { i: 'comet', c: 0x9fe3ff, c2: 0x15101f, a: 0xffffff }],
  }),
  T('zd_combo', 'Zodiac Combo', 'normal', 'common', {
    ...zd(), text: 'When your opponent summons a unit: Stack Summon 1 Zodiac Forge unit using units you control.',
    fx: [onSummon(function* (c) { yield* c.stackFromForgeWith({ grave: false, f: { arch: 'zodiac' } }); }, (c) => c.canStackFromForgeWith(false, false, { arch: 'zodiac' }))],
    art: ['icon', { i: 'paw', c: 0x9fe3ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('zd_tiger', 'Zodiac Tigermortar', 'frost', 'Beast', 8, 2600, 5000, 'epic', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...zd(), ascend: ZFORGE, text: 'Stack: 2 Tier 4 units.\nAscend: from a face-up Zodiac Forge unit (straight from your Forge).\nArrive: Summon 1 Zodiac unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('zodiac')); }, { cond: (c) => c.canSummonFrom('grave', UF('zodiac')) })],
    art: ['beast', pal('frost', { c: 0xff9a3c, c2: 0x15101f, ears: 'point', armor: true, size: 1.25 })],
  }),
  M('zd_bull', 'Zodiac Broadbull', 'frost', 'Beast', 8, 2700, 5500, 'epic', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...zd(), ascend: ZFORGE, text: 'Stack: 2 Tier 4 units.\nAscend: from a face-up Zodiac Forge unit (straight from your Forge).\nArrive: Add 1 Tier 4 Zodiac unit from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search(UF('zodiac', { minTier: 4, maxTier: 4 })); }, { cond: (c) => c.deck(c.me, UF('zodiac', { minTier: 4, maxTier: 4 })).length > 0 })],
    art: ['beast', pal('frost', { c: 0x6e4a28, c2: 0xd9a03c, horns: true, armor: true, size: 1.3 })],
  }),
  M('zd_boarbow', 'Zodiac Boarbow', 'frost', 'Beast', 8, 2600, 5000, 'rare', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...zd(), ascend: ZFORGE, kw: ['twin'], text: 'Stack: 2 Tier 4 units.\nAscend: from a face-up Zodiac Forge unit (straight from your Forge).\nTwin.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { target: oppField() })],
    art: ['beast', pal('frost', { c: 0x9a6a3c, c2: 0x9fe3ff, horns: true, size: 1.2 })],
  }),
  M('zd_drident', 'Zodiac Drident', 'frost', 'Dragon', 8, 3000, 6000, 'legendary', { min: 2, max: 2, each: (d) => d.tier === 4, some: (d) => d.arch === 'zodiac' }, {
    ...zd(), limit: 1, ascend: ZFORGE, text: 'Stack: 2 Tier 4 units, including a Zodiac unit.\nAscend: from a face-up Zodiac Forge unit (straight from your Forge).\nArrive: Destroy 1 card your opponent controls.\nAct (once per turn): Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }), act(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: oppField() })],
    art: ['drake', pal('frost', { c: 0x9fe3ff, c2: 0xffe066, wings: true, armor: true, size: 1.45 })],
  }),

  // ================================================================ GLITCHGEISTS
  U('gg_silquitous', 'Glitchgeist Silquitous', 'frost', 'Spirit', 2, 800, 1500, 'common', {
    ...gg(), text: 'Fall: Return 1 card your opponent controls to the hand. Once per turn by name.',
    fx: [fall(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.bounce(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Return 1 card to the hand' })); }, { nameOnce: true, cond: (c) => [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['spirit', pal('frost', { c: 0x9ff7ff, c2: 0xff86dd, size: 0.55 })],
  }),
  U('gg_kunquery', 'Glitchgeist Kunquery', 'frost', 'Spirit', 3, 1200, 2000, 'common', {
    ...gg(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand; that unit\'s effects are negated this turn.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if ((yield* c.summon(c.uid)) && live(c, u)) c.muteTurn(u); }, { cond: canSelf })],
    art: ['spirit', pal('frost', { c: 0xff86dd, c2: 0x9ff7ff, storm: true, size: 0.7 })],
  }),
  U('gg_meluseek', 'Glitchgeist Meluseek', 'frost', 'Mage', 3, 1300, 2000, 'rare', {
    ...gg(), kw: ['swift'], text: 'Swift.\nWhen this deals battle damage to your opponent: add 1 Glitchgeist card from your deck to your hand.',
    fx: [hit(function* (c) { yield* c.search({ arch: 'glitch' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'glitch' }).length > 0 })],
    art: ['mage', pal('frost', { c: 0x9ff7ff, c2: 0x2a1048, hat: 'point', size: 0.75 })],
  }),
  U('gg_marionetter', 'Glitchgeist Marionetter', 'frost', 'Mage', 4, 1600, 2500, 'rare', {
    ...gg(), text: 'Arrive: Set 1 Glitchgeist Trap from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'glitch' }); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'glitch', kind: 'trap' }).length > 0 })],
    art: ['mage', pal('frost', { c: 0x2a1048, c2: 0x9ff7ff, hat: 'crown', staff: true })],
  }),
  U('gg_hexstia', 'Glitchgeist Hexstia', 'frost', 'Mage', 5, 2000, 3500, 'epic', {
    ...gg(), text: 'Once per turn, when you activate a Trap card: destroy 1 card your opponent controls.',
    fx: [watch('activate', function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.kind === 'trap' })],
    art: ['mage', pal('frost', { c: 0xff86dd, c2: 0x2a1048, hat: 'crown', lantern: true })],
  }),
  U('gg_banshee', 'Glitchgeist Prime Banshee', 'frost', 'Spirit', 8, 2800, 6000, 'legendary', {
    ...gg(), limit: 1, quickTraps: (s, src, { p }) => p === src.side,
    text: 'Arrive: Summon 1 Glitchgeist unit from your deck.\nYour Traps can be activated the turn they are set.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('glitch')); }, { cond: (c) => c.canSummonFrom('deck', UF('glitch')) })],
    art: ['spirit', pal('frost', { c: 0xeefaff, c2: 0xff86dd, storm: true, size: 1.4 })],
  }),
  T('gg_protocol', 'Glitchgeist Protocol', 'normal', 'rare', {
    ...gg(), text: 'When your opponent activates a card or effect: return 1 Glitchgeist card you control to the hand; negate the activation.',
    fx: [cast(function* (c) {
      const mine = [...c.units(c.me, { arch: 'glitch' }), ...c.backs(c.me, { arch: 'glitch' })].filter((u) => u !== c.uid);
      const [m] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Return 1 Glitchgeist card to the hand' });
      if (m == null) return;
      yield* c.bounce(m);
      c.negateLink(c.eventLink());
    }, { when: 'activate', cond: (c) => [...c.units(c.me, { arch: 'glitch' }), ...c.backs(c.me, { arch: 'glitch' })].some((u) => u !== c.uid) })],
    art: ['icon', { i: 'seal', c: 0x9ff7ff, c2: 0x15101f, a: 0xff86dd }],
  }),
  T('gg_spoofing', 'Glitchgeist Spoofing', 'normal', 'common', {
    ...gg(), text: 'Return 1 Glitchgeist unit you control to your hand; summon 1 Glitchgeist unit with a different name from your deck.',
    fx: [cast(function* (c) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'glitch' }), { kind: 'pick', ai: 'low', prompt: 'Return 1 Glitchgeist unit to your hand' });
      if (m == null) return;
      const id = c.d(m).id;
      yield* c.bounce(m);
      yield* c.summonFrom('deck', UF('glitch', { notId: id }));
    }, { cond: (c) => c.units(c.me, { arch: 'glitch' }).length > 0 && c.deck(c.me, UF('glitch')).length > 0 })],
    art: ['icon', { i: 'mask', c: 0x9ff7ff, c2: 0x15101f, a: 0xffffff }],
  }),
  T('gg_hauntrift', 'Glitchgeist Haunt Rift', 'normal', 'rare', {
    ...gg(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Glitchgeist unit from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', UF('glitch')); })],
    art: ['icon', { i: 'portal', c: 0xff86dd, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  B('gg_manifest', 'Glitchgeist Manifestation', 'frost', 'Mage', 6, 2300, 4500, 'epic', [{ kin: 'Mage' }, { kind: 'unit' }], '1 Mage + 1 unit', {
    ...gg(), text: 'Bond: 1 Mage + 1 unit.\nArrive: Set 1 Trap from your grave.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'grave'); }, { cond: (c) => c.freeBack(c.me) > 0 && c.grave(c.me, { kind: 'trap' }).length > 0 })],
    art: ['spirit', pal('frost', { c: 0x2a1048, c2: 0x9ff7ff, storm: true, size: 1.2 })],
  }),

  // ================================================================ CARNIVAL CREW
  U('cc_juggler', 'Carnival Juggler', 'frost', 'Fiend', 2, 800, 1500, 'common', {
    ...cc(), text: 'Arrive: Add 1 Carnival Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'carnival', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['imp', pal('frost', { c: 0xff4f6a, c2: 0xffe066, crown: true, size: 0.55 })],
  }),
  U('cc_unicyclist', 'Carnival Unicyclist', 'frost', 'Fiend', 3, 1200, 2000, 'common', {
    ...cc(), text: 'Act (once per turn): Return this card to your hand; summon 1 Tier 3 or lower Carnival unit with a different name from your deck.',
    fx: [act(function* (c) { yield* c.bounce(c.uid); yield* c.summonFrom('deck', UF('carnival', { maxTier: 3, notId: 'cc_unicyclist' })); }, { once: true, cond: (c) => c.deck(c.me, UF('carnival', { maxTier: 3, notId: 'cc_unicyclist' })).length > 0 })],
    art: ['imp', pal('frost', { c: 0x9ff7ff, c2: 0xff4f6a, size: 0.7 })],
  }),
  U('cc_firebreather', 'Carnival Fire-Breather', 'frost', 'Fiend', 4, 1800, 2500, 'rare', {
    ...cc(), text: 'Arrive: Deal 300 damage to your opponent for each Carnival unit you control.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 300 * c.units(c.me, { arch: 'carnival' }).length); })],
    art: ['imp', pal('frost', { c: 0xff7a2c, c2: 0xffe066, horns: true })],
  }),
  U('cc_strongman', 'Carnival Strongman', 'frost', 'Warrior', 5, 2200, 4000, 'rare', {
    ...cc(), kw: ['guard'], text: 'Guard.\nYour other Carnival units gain 300 ATK.\nArrive: Summon 1 Tier 3 or lower Carnival unit from your grave. Once per turn by name.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'carnival') ? { atk: 300 } : null)),
      arrive(function* (c) { yield* c.summonFrom('grave', UF('carnival', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('carnival', { maxTier: 3 })) }),
    ],
    art: ['knight', pal('frost', { c: 0xff4f6a, c2: 0xffffff, weapon: 'hammer' })],
  }),
  U('cc_ringmaster', 'Carnival Ringmaster', 'frost', 'Fiend', 8, 2800, 6000, 'legendary', {
    ...cc(), limit: 1, offer: archOffer('carnival'), text: 'If you control a Carnival unit, this needs only 1 offering.\nArrive: Return any number of other units you control to the hand; destroy that many cards your opponent controls.',
    fx: [arrive(function* (c) {
      const mine = c.units(c.me).filter((u) => u !== c.uid);
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      const picks = yield* c.choose(mine, { kind: 'pick', count: Math.min(mine.length, t.length), min: 1, ai: 'low', prompt: 'Return units to your hand' });
      if (!picks.length) return;
      yield* c.bounce(picks);
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: picks.length, min: Math.min(picks.length, t.length), ai: 'high', prompt: `Destroy ${picks.length} card${picks.length > 1 ? 's' : ''}` }));
    }, { cond: (c) => c.units(c.me).some((u) => u !== c.uid) && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['mage', pal('frost', { c: 0x9a2a3a, c2: 0xffe066, hat: 'crown', staff: true, size: 1.4 })],
  }),
  S('cc_bigtop', 'Carnival Big Top', 'terrain', 'rare', {
    ...cc(), text: 'Carnival units gain 200 ATK.\nOnce per turn (Act): Return 1 Carnival unit you control to your hand; draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'carnival') ? { atk: 200 } : null)),
      act(function* (c) { if (yield* juggle(c)) yield* c.draw(1); }, { once: true, cond: (c) => c.units(c.me, { arch: 'carnival' }).length > 0 })],
    art: ['icon', { i: 'arena', c: 0xff4f6a, c2: 0xffe066, a: 0xffffff }],
  }),
  S('cc_ticket', 'Golden Ticket', 'normal', 'common', {
    ...cc(), text: 'Summon 1 Tier 4 or lower Carnival unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('carnival', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('carnival', { maxTier: 4 })) })],
    art: ['icon', { i: 'cards', c: 0xffe066, c2: 0xff4f6a, a: 0xffffff }],
  }),
  S('cc_cannonball', 'Human Cannonball', 'quick', 'common', {
    ...cc(), text: 'Return 1 Carnival unit you control to your hand; destroy 1 card your opponent controls.',
    fx: [cast(function* (c) { if ((yield* juggle(c)) && live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField(), cond: (c) => c.units(c.me, { arch: 'carnival' }).length > 0 })],
    art: ['icon', { i: 'cannon', c: 0xff4f6a, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('cc_trapdoor', 'Carnival Trapdoor', 'normal', 'rare', {
    ...cc(), text: 'When an opponent\'s unit declares an attack: return 1 Carnival unit you control to your hand; return the attacker to the hand.',
    fx: [onAttack(function* (c, a) { if ((yield* juggle(c)) && live(c, a)) yield* c.bounce(a); }, (c) => c.units(c.me, { arch: 'carnival' }).length > 0)],
    art: ['icon', { i: 'trapdoor', c: 0xff4f6a, c2: 0x15101f, a: 0xffffff }],
  }),
  B('cc_parade', 'Carnival Grand Parade', 'frost', 'Fiend', 7, 2600, 5000, 'epic', [{ arch: 'carnival' }, { arch: 'carnival' }], '2 Carnival units', {
    ...cc(), text: 'Bond: 2 Carnival units.\nArrive: Summon up to 2 Carnival units from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('carnival'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('carnival')) })],
    art: ['imp', pal('frost', { c: 0xffe066, c2: 0xff4f6a, crown: true, size: 1.3 })],
  }),

  // ================================================================ LOOKING-GLASS
  U('ms_dormouse', 'Looking-Glass Dormouse', 'frost', 'Beast', 2, 600, 1500, 'common', {
    ...ms(), text: 'When this card is banished: add 1 Looking-Glass card from your deck to your hand. Once per turn by name.',
    fx: [vanish(function* (c) { yield* c.search({ arch: 'glass' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'glass' }).length > 0 })],
    art: ['beast', pal('frost', { c: 0x9a8a6a, c2: 0xff86dd, ears: 'round', size: 0.45 })],
  }),
  U('ms_rabbit', 'Looking-Glass White Rabbit', 'frost', 'Beast', 3, 1200, 2000, 'common', {
    ...ms(), text: 'Arrive: Set 1 Looking-Glass Trap from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'glass' }); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'glass', kind: 'trap' }).length > 0 })],
    art: ['beast', pal('frost', { c: 0xffffff, c2: 0xff4f6a, ears: 'long', size: 0.6 })],
  }),
  U('ms_cat', 'Looking-Glass Grinning Cat', 'frost', 'Beast', 4, 1700, 2500, 'rare', {
    ...ms(), text: 'When this card is banished: summon it. Once per turn by name.',
    fx: [vanish(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && !c.phasedOut(c.uid) })],
    art: ['beast', pal('frost', { c: 0xff86dd, c2: 0x6a3f9a, ears: 'point', tail: 'bushy' })],
  }),
  U('ms_hare', 'Looking-Glass March Hare', 'frost', 'Beast', 4, 1500, 3000, 'rare', {
    ...ms(), text: 'Act (once per turn): Phase out 1 other Looking-Glass unit you control, then draw 1 card.',
    fx: [act(function* (c) { const [m] = yield* c.choose(c.units(c.me, { arch: 'glass' }).filter((u) => u !== c.uid), { kind: 'pick', ai: 'low', prompt: 'Phase out 1 Looking-Glass unit' }); if (m == null) return; yield* c.phaseOut(m); yield* c.draw(1); }, { once: true, cond: (c) => c.units(c.me, { arch: 'glass' }).some((u) => u !== c.uid) })],
    art: ['beast', pal('frost', { c: 0x9a6a3c, c2: 0xffe066, ears: 'long' })],
  }),
  U('ms_redqueen', 'Looking-Glass Red Queen', 'frost', 'Mage', 8, 2900, 6000, 'legendary', {
    ...ms(), limit: 1, text: 'Arrive: Banish up to 2 cards your opponent controls.\nYour Looking-Glass units that were summoned from the banished zone gain 600 ATK.',
    fx: [
      arrive(function* (c) { yield* c.banish(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'glass') && t.flags.from === 'banished' ? { atk: 600 } : null)),
    ],
    art: ['mage', pal('frost', { c: 0x9a2a3a, c2: 0xffffff, hat: 'crown', staff: true, size: 1.45 })],
  }),
  S('ms_through', 'Through the Looking-Glass', 'normal', 'rare', {
    ...ms(), text: 'Banish 1 Looking-Glass unit from your deck; it returns to your field at the end of the turn.',
    fx: [cast(function* (c) {
      const opts = c.deck(c.me, UF('glass')).filter((u) => c.canBanish(u));
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Banish 1 Looking-Glass unit from your deck' });
      if (u == null) return;
      yield* c.banish(u);
      if (c.s.cards[u] && c.s.cards[u].zone === 'banished') c.returnLater(u);
    }, { cond: (c) => c.deck(c.me, UF('glass')).length > 0 })],
    art: ['icon', { i: 'mirror', c: 0xffffff, c2: 0x6a3f9a, a: 0xff86dd }],
  }),
  S('ms_teaparty', 'Mad Tea Party', 'quick', 'common', {
    ...ms(), text: 'Summon 1 Looking-Glass unit from your banished cards.',
    fx: [cast(function* (c) { yield* c.summonFrom('banished', UF('glass')); }, { cond: (c) => c.canSummonFrom('banished', UF('glass')) })],
    art: ['icon', { i: 'goblet', c: 0xff86dd, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('ms_paradox', 'Looking-Glass Paradox', 'normal', 'common', {
    ...ms(), text: 'When your opponent summons a unit: phase it out.',
    fx: [onSummon(function* (c, u) { if (live(c, u)) yield* c.phaseOut(u); })],
    art: ['icon', { i: 'loop', c: 0xff86dd, c2: 0x15101f, a: 0xffffff }],
  }),
  T('ms_offwithheads', 'Off With Their Heads', 'normal', 'rare', {
    ...ms(), text: 'When an opponent\'s unit declares an attack: banish it.',
    fx: [onAttack(function* (c, a) { if (live(c, a)) yield* c.banish(a); })],
    art: ['icon', { i: 'crown', c: 0x9a2a3a, c2: 0x15101f, a: 0xffffff }],
  }),
  B('ms_heartcrypter', 'Looking-Glass Heart Crypter', 'frost', 'Mage', 6, 2300, 4500, 'epic', [{ arch: 'glass' }, { arch: 'glass' }], '2 Looking-Glass units', {
    ...ms(), text: 'Bond: 2 Looking-Glass units.\nArrive: Banish 1 card your opponent controls and 1 card from their grave.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.banish(c.target); const g = c.grave(c.opp).filter((u) => c.canBanish(u)); if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from their grave' })); }, { target: oppField() })],
    art: ['mage', pal('frost', { c: 0x2a1048, c2: 0xff4f6a, hat: 'crown', size: 1.2 })],
  }),
];

export const NX_FROST_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_FROST = {
  prism: { name: 'Prism Tuners', el: 'frost', blurb: 'Crystal machines that Stack Summon on your opponent\'s turn.' },
  zodiac: { name: 'Zodiac Beasts', el: 'frost', blurb: 'Twelve beasts that Ascend from Forge unit to Forge unit.' },
  glitch: { name: 'Glitchgeists', el: 'frost', blurb: 'Spirit hackers who hide behind Traps and slip back into the hand.' },
  carnival: { name: 'Carnival Crew', el: 'frost', blurb: 'Clowns who juggle their own units back to the hand for tricks.' },
  glass: { name: 'Looking-Glass', el: 'frost', blurb: 'Wonderland hackers who slip into banishment and back out again.' },
};
export const DECKS_FROST = buildDecks(LIST, {
  prism: { name: 'Prism Circuit', master: 'Prism Overclock', mascot: 'cy_sulfefnir', blurb: 'Crystal tuners that Stack on either turn.' },
  zodiac: { name: 'Zodiac Wheel', master: 'Zodiac Grand Wheel', mascot: 'zd_drident', blurb: 'Climb from one Zodiac Forge unit to the next.' },
  glitch: { name: 'Glitchgeist Network', master: 'Glitchgeist Overload', mascot: 'gg_banshee', blurb: 'Hide behind Traps, then haunt the field.' },
  carnival: { name: 'Carnival Crew', master: 'Carnival Spectacular', mascot: 'cc_ringmaster', blurb: 'Juggle your clowns back to the hand for tricks.' },
  glass: { name: 'Looking-Glass Land', master: 'Looking-Glass Court', mascot: 'ms_redqueen', blurb: 'Slip into banishment and come back stronger.' },
});
export const SOLO_FROST = buildSolo(LIST, {
  prism: { path: 'The Prism Lab', people: [['Rion', 'Spark', 'A spark of crystal light.'], ['Citree', 'Tuner', 'She tunes the field on your turn, not hers.'], ['Halqifibrax', 'Engineer', 'It builds while you are busy.'], ['Sulfefnir', 'Prism Dragon', 'The dragon at the heart of the crystal.']] },
  zodiac: { path: 'The Zodiac Wheel', people: [['Rat', 'First Sign', 'The rat runs first, as always.'], ['Ram', 'Second Sign', 'The ram climbs over the others.'], ['Tigermortar', 'Sign of War', 'Every sign leads to another.'], ['Drident', 'The Twelfth', 'At the top of the wheel, a dragon.']] },
  glitch: { path: 'The Glitchgeist Server', people: [['Silquitous', 'Bug', 'A bug that leaves when you look at it.'], ['Kunquery', 'Query', 'It asks one question and freezes your summon.'], ['Hexstia', 'Admin', 'Every Trap she springs breaks something of yours.'], ['Prime Banshee', 'Root User', 'Full access, all Traps, all the time.']] },
  carnival: { path: 'The Carnival', people: [['Juggler', 'Clown', 'He juggles cards. Yours, sometimes.'], ['Unicyclist', 'Performer', 'In, out, in again.'], ['Strongman', 'The Strongman', 'He guards the tent and lifts the crew.'], ['Ringmaster', 'Master of Ceremonies', 'The show sends your field home.']] },
  glass: { path: 'Looking-Glass Land', people: [['Dormouse', 'Sleepyhead', 'It dozes off and wakes up with a card.'], ['White Rabbit', 'Herald', 'Always late, always with a Trap.'], ['Grinning Cat', 'The Cat', 'Banish it and it grins back at you.'], ['Red Queen', 'The Queen', 'Off with your field.']] },
});
