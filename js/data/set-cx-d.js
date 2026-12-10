// Combo expansion, part D: three new archetypes.
//   Galeward    volt and stone Warriors that hand the turn to each other, Bond from the hand, Rank 4
//               into a cross-family revival, and a Trap that needs both families
//   Duskrite    lumen and umbra Rites: material that replaces itself, a Bond starter that loads the
//               grave, and a boss that leaves your opponent a Penitent token that locks their Forge
//   Scrapheap   a 60-card Machine mill: Landfill mills the deck-size difference, milled Machines
//               summon themselves, two pairs of Tier 10s become Rank 10 burn
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, act, cast, aura, handAct, quick, canSelf, unitUp, U, M, B, S, T, buried, offered, echo,
} from './cardkit.js';
import { A, UF, setTrap, setSpell, arriveSearch, buildDecks, buildSolo } from './nxkit.js';
import { starterOf } from './set-cx-a.js';

const gv = A('galeward'), dr = A('duskrite'), sq = A('scrapheap');
const ID = (id) => ({ fn: (s, u, card, d) => d.id === id });
const oppCards = (c) => [...c.units(c.opp), ...c.backs(c.opp)];

// ================================================================ Galeward helpers
const GW = (el, o = {}) => ({ arch: 'galeward', kind: 'unit', mono: false, kin: 'Warrior', ...(el ? { el } : {}), ...o });
const both = (c) => c.units(c.me, GW('volt')).length > 0 && c.units(c.me, GW('stone')).length > 0;
const otherEl = (c) => { const els = new Set(c.units(c.me, { arch: 'galeward' }).map((u) => c.d(u).el)); return { arch: 'galeward', kind: 'unit', fn: (s, u, card, d) => els.size > 0 && [...els].some((e) => e !== d.el) }; };
const GW_HANDFIELD = (c) => [...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })];

// ================================================================ Duskrite helpers
const DUSK = (o = {}) => ({ arch: 'duskrite', ...o });
const RITE_UNIT = { arch: 'duskrite', kind: 'unit', fn: (s, u, card, d) => !!d.rite };
const RITE_SPELL = { arch: 'duskrite', kind: 'spell', fn: (s, u, card, d) => !!d.riteSpell };
const LU = (o = {}) => ({ arch: 'duskrite', kind: 'unit', mono: false, fn: (s, u, card, d) => d.el === 'lumen' || d.el === 'umbra', ...o });
// Rite offerings from the grave must be lumen or umbra units (Twilight Rite and Absolution banish them).
const DUSK_RITE = { grave: true, graveF: { kind: 'unit', fn: (s, u, card, d) => d.el === 'lumen' || d.el === 'umbra' } };
const duskPool = (c) => [...c.units(c.me), ...c.grave(c.me, { kind: 'unit' })];

// ================================================================ Scrapheap helpers
const MACH = { kind: 'unit', kin: 'Machine' };
const SQU = (o = {}) => ({ arch: 'scrapheap', kind: 'unit', mono: false, ...o });
const SQ_TUNER = SQU({ fn: (s, u, card, d) => !!d.tuner });
const T10 = SQU({ minTier: 10, maxTier: 10 });
const RANK10 = { rank: 10, min: 2, max: 3, some: (d) => d.kin === 'Machine', each: (d) => d.kin === 'Machine' };
const graveCount = (c) => c.grave(c.me).length;
// "When this card is sent from your deck to the grave: summon it."
const scrapRise = (o = {}) => buried(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => c.zone(c.uid) === 'grave' && canSelf(c), ...o });
const RISE = 'When this card is sent from your deck to the grave (milled or sent by an effect): summon it. Once per turn by name.';

const LIST = [
  // ================================================================ GALEWARD (volt + stone Warriors)
  U('gv_footman', 'Galeward Footman', 'stone', 'Warrior', 4, 1600, 2800, 'common', {
    ...gv(), text: 'Arrive: Add 1 Galeward Field Officer from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ID('gv_officer'))],
    art: ['knight', pal('stone', { c: 0x8f958c, c2: 0x5f645e, a: 0x7cf0ff, weapon: 'spear', helm: 'visor' })],
  }),
  U('gv_officer', 'Galeward Field Officer', 'volt', 'Warrior', 4, 1500, 2400, 'rare', {
    ...gv(), noNormal: true,
    text: 'It cannot be Normal Summoned.\nHand Act: If you control a Galeward Warrior, summon this card. Once per turn by name.\nArrive: Set 1 Galeward Spell from your deck in your back row. Once per turn by name.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, GW()).length > 0 }),
      arrive(function* (c) { yield* setSpell(c, 'deck', { arch: 'galeward' }); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'galeward', kind: 'spell' }).length > 0 }),
    ],
    art: ['knight', pal('volt', { c: 0xd8ff3a, c2: 0x3b4a1a, a: 0xf6ffc0, weapon: 'sword', helm: 'plume', cape: 0x3b4a1a })],
  }),
  S('gv_orders', 'Galeward Marching Orders', 'normal', 'rare', {
    ...gv(), text: 'Summon 1 Galeward Warrior from your deck whose name differs from every unit you control, then return 1 Galeward Field Officer you control to your hand. For the rest of this turn, you cannot summon units except Galeward units. You can activate only 1 Galeward Marching Orders per turn.',
    fx: [cast(function* (c) {
      const names = new Set(c.units(c.me).map((u) => c.d(u).id));
      c.lock(c.me, 'only:galeward');
      yield* c.summonFrom('deck', GW(null, { fn: (s, u, card, d) => !names.has(d.id) }));
      const [o] = c.units(c.me, ID('gv_officer'));
      if (o != null) yield* c.bounce(o);
    }, { nameOnce: true, cond: (c) => { const names = new Set(c.units(c.me).map((u) => c.d(u).id)); return c.canSummonFrom('deck', GW(null, { fn: (s, u, card, d) => !names.has(d.id) })); } })],
    art: ['icon', { i: 'banner', c: 0xd8ff3a, c2: 0x5f645e, a: 0xffffff }],
  }),
  U('gv_shield', 'Galeward Shieldbearer', 'stone', 'Warrior', 4, 1300, 3400, 'common', {
    ...gv(), text: 'Arrive: Set 1 Galeward Call to Arms from your deck in your back row. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setSpell(c, 'deck', ID('gv_callarms')); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, ID('gv_callarms')).length > 0 })],
    art: ['knight', pal('stone', { c: 0x5f645e, c2: 0xc9c3b5, a: 0x7cf0ff, shield: true, helm: 'visor' })],
  }),
  S('gv_callarms', 'Galeward Call to Arms', 'normal', 'common', {
    ...gv(), text: 'Add 1 volt Galeward unit from your deck to your hand. You can activate only 1 Galeward Call to Arms per turn.',
    fx: [cast(function* (c) { yield* c.search(GW('volt')); }, { nameOnce: true, cond: (c) => c.deck(c.me, GW('volt')).length > 0 })],
    art: ['icon', { i: 'horn', c: 0xd8ff3a, c2: 0x3b4a1a, a: 0xc9c3b5 }],
  }),
  U('gv_lancer', 'Galeward Gale Lancer', 'volt', 'Warrior', 4, 1800, 2200, 'rare', {
    ...gv(), noNormal: true,
    text: 'It cannot be Normal Summoned.\nHand Act: Return 1 stone Galeward unit you control to your hand; summon this card. Once per turn by name.\nArrive: Add 1 Galeward Muster from your deck to your hand. Once per turn by name.',
    fx: [
      handAct(function* (c) {
        const [u] = yield* c.choose(c.units(c.me, GW('stone')), { kind: 'pick', ai: (s, x) => (CARDS[s.cards[x].id].id === 'gv_footman' ? 2 : 1), prompt: 'Return 1 stone Galeward unit to your hand' });
        if (u == null) return;
        yield* c.bounce(u);
        yield* c.summon(c.uid);
      }, { nameOnce: true, cond: (c) => c.units(c.me, GW('stone')).length > 0 }),
      arriveSearch(ID('gv_muster')),
    ],
    art: ['knight', pal('volt', { c: 0xf6ffc0, c2: 0x3b4a1a, a: 0x7cf0ff, weapon: 'spear', helm: 'plume' })],
  }),
  S('gv_muster', 'Galeward Muster', 'normal', 'rare', {
    ...gv(), text: 'Bond Summon 1 Galeward Bond unit, using units from your hand and field as materials. You can activate only 1 Galeward Muster per turn.',
    fx: [cast(function* (c) { yield* c.bondUsing(GW_HANDFIELD(c), { arch: 'galeward', mono: true }); }, { nameOnce: true, cond: (c) => c.canBondUsing(GW_HANDFIELD(c), { arch: 'galeward', mono: true }) })],
    art: ['icon', { i: 'shield', c: 0xd8ff3a, c2: 0x8f958c, a: 0xffffff }],
  }),
  S('gv_rally', 'Galeward Rally', 'quick', 'common', {
    ...gv(), text: 'Summon 1 Galeward unit from your grave whose Element differs from a Galeward unit you control. You can activate only 1 Galeward Rally per turn.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', otherEl(c)); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', otherEl(c)) })],
    art: ['icon', { i: 'banner', c: 0x8f958c, c2: 0x3b4a1a, a: 0xd8ff3a }],
  }),
  T('gv_pincer', 'Galeward Pincer Strike', 'normal', 'epic', {
    ...gv(), text: 'Activate only if you control a volt Galeward Warrior and a stone Galeward Warrior: destroy every unit your opponent controls.',
    fx: [cast(function* (c) { yield* c.destroy(c.units(c.opp)); }, { cond: (c) => both(c) && c.units(c.opp).length > 0 })],
    art: ['icon', { i: 'sword', c: 0xd8ff3a, c2: 0x5f645e, a: 0xffffff }],
  }),
  B('gv_stormguard', 'Galeward Stormguard', 'volt', 'Warrior', 8, 2900, 5600, 'epic', [GW('volt'), GW('stone')], '1 volt Galeward Warrior + 1 stone Galeward Warrior', {
    ...gv(), text: 'Bond: 1 volt Galeward Warrior + 1 stone Galeward Warrior.\nArrive: Summon 1 Galeward Warrior from your deck. Then look at the top 3 cards of your deck: you can add 1 Galeward Spell or Trap among them to your hand; put the rest on the bottom. Once per turn by name.\nQuick (once per turn): When your opponent activates a card or effect, if you control a volt and a stone Galeward Warrior: negate it.',
    fx: [
      arrive(function* (c) {
        yield* c.summonFrom('deck', GW());
        yield* c.excavate(3, { arch: 'galeward', fn: (s, u, card, d) => d.kind !== 'unit' }, { to: 'hand', prompt: 'Add 1 Galeward Spell or Trap (optional)' });
      }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', GW()) }),
      quick('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => !!c.eventLink() && both(c) }),
    ],
    art: ['knight', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, a: 0xc9c3b5, weapon: 'sword', helm: 'crown', cape: 0x8f958c, size: 1.3 })],
  }),
  M('gv_banneret', 'Galeward Banneret', 'stone', 'Warrior', 4, 2300, 4400, 'rare', { rank: 4, min: 2, max: 3, each: (d) => d.arch === 'galeward' }, {
    ...gv(), text: 'Rank Stack 4: 2 or 3 Tier 4 Galeward units. It enters with 1 Charge for each.\nArrive: Set 1 Galeward Trap from your deck in your back row. Once per turn by name.\nAct (once per turn): Remove 1 Charge; summon 1 Galeward unit from your grave whose Element differs from a Galeward unit you control.',
    fx: [
      arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'galeward' }); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'galeward', kind: 'trap' }).length > 0 }),
      act(function* (c) { yield* c.summonFrom('grave', otherEl(c)); }, { cost: { counters: 1 }, cond: (c) => c.canSummonFrom('grave', otherEl(c)) }),
    ],
    art: ['knight', pal('stone', { c: 0xc9c3b5, c2: 0x5f645e, a: 0xd8ff3a, weapon: 'spear', helm: 'crown', cape: 0xd8ff3a })],
  }),

  // ================================================================ DUSKRITE (lumen + umbra Rites)
  U('dr_acolyte', 'Duskrite Acolyte', 'lumen', 'Fairy', 4, 1600, 2600, 'common', {
    ...dr(), text: 'Arrive: Add 1 Duskrite Rite unit from your deck to your hand. If you already have one in your hand, add 1 Duskrite Rite Spell instead. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search(c.hand(c.me, RITE_UNIT).length ? RITE_SPELL : RITE_UNIT); }, { nameOnce: true, cond: (c) => c.deck(c.me, c.hand(c.me, RITE_UNIT).length ? RITE_SPELL : RITE_UNIT).length > 0 })],
    art: ['mage', pal('lumen', { c: 0xe9e4d4, c2: 0x5a3d8f, a: 0xd9a03c, hat: 'hood', staff: true })],
  }),
  U('dr_votary', 'Duskrite Votary', 'umbra', 'Fiend', 3, 1200, 2000, 'common', {
    ...dr(), text: 'When this card is offered (for a Rite Summon, or to summon a unit): draw 1 card. Once per turn by name.',
    fx: [offered(function* (c) { yield* c.draw(1); }, { nameOnce: true })],
    art: ['imp', pal('umbra', { c: 0x5a3d8f, c2: 0xe9e4d4, a: 0xd9a03c, size: 0.75 })],
  }),
  U('dr_lantern', 'Duskrite Lantern Bearer', 'lumen', 'Fairy', 2, 800, 1600, 'common', {
    ...dr(), text: 'When this card is offered (for a Rite Summon, or to summon a unit): add 1 Duskrite card from your deck to your hand, except Duskrite Lantern Bearer. Once per turn by name.',
    fx: [offered(function* (c) { yield* c.search({ arch: 'duskrite', notId: 'dr_lantern' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'duskrite', notId: 'dr_lantern' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0x5a3d8f, a: 0xd9a03c, size: 0.55 })],
  }),
  S('dr_codex', 'Duskrite Codex', 'normal', 'common', {
    ...dr(), text: 'Add 1 Duskrite Rite unit or 1 Duskrite Rite Spell from your deck to your hand. You can activate only 1 Duskrite Codex per turn.',
    fx: [cast(function* (c) { yield* c.search({ arch: 'duskrite', fn: (s, u, card, d) => !!d.rite || !!d.riteSpell }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'duskrite', fn: (s, u, card, d) => !!d.rite || !!d.riteSpell }).length > 0 })],
    art: ['icon', { i: 'book', c: 0x5a3d8f, c2: 0xe9e4d4, a: 0xd9a03c }],
  }),
  S('dr_rite', 'Duskrite Twilight Rite', 'normal', 'rare', {
    ...dr(), riteSpell: true,
    text: 'Rite Summon 1 Duskrite Rite unit from your hand. Offer units from your hand or field, and/or banish lumen and umbra units from your grave, whose Tiers total its Tier or more.\nEcho (once per turn by name): Banish this card from your grave; add 1 Duskrite Rite unit from your grave to your hand.',
    fx: [
      cast(function* (c) { yield* c.rite(RITE_UNIT, DUSK_RITE); }, { cond: (c) => c.canRite(RITE_UNIT, DUSK_RITE) }),
      echo(function* (c) { yield* c.banish(c.uid); yield* c.recover(RITE_UNIT); }, { nameOnce: true, cond: (c) => c.grave(c.me, RITE_UNIT).length > 0 }),
    ],
    art: ['icon', { i: 'candle', c: 0xe9e4d4, c2: 0x2e1f4a, a: 0xd9a03c }],
  }),
  U('dr_herald', 'Duskrite Dawn Herald', 'lumen', 'Fairy', 4, 1900, 3000, 'rare', {
    ...dr(), rite: true, text: 'Rite unit.\nArrive: Add 1 Duskrite card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'duskrite' })],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, helm: 'crown', wings: true })],
  }),
  U('dr_sovereign', 'Duskrite Eclipse Sovereign', 'umbra', 'Fiend', 8, 3000, 6000, 'legendary', {
    ...dr(), rite: true, limit: 1,
    text: 'Rite unit.\nArrive: Summon 1 Penitent token to your opponent\'s field. While they control it, they cannot summon units from their Forge. (It cannot attack, be offered or be used as material; it has 1000 HP, so attacking it or destroying it ends the lock.)\nQuick (once per turn): When your opponent activates a card or effect: negate it.',
    fx: [
      arrive(function* (c) { yield* c.token('dr_penitent', 1, { side: c.opp }); }, { cond: (c) => c.free(c.opp) > 0 }),
      quick('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => !!c.eventLink() }),
    ],
    art: ['imp', pal('umbra', { c: 0x2e1f4a, c2: 0xd9a03c, a: 0xff4fd8, wings: true, size: 1.4 })],
  }),
  U('dr_penitent', 'Penitent', 'umbra', 'Spirit', 1, 0, 1000, 'common', {
    ...dr(), collectible: false, token: true, noMaterial: true,
    lock: (s, src, a) => a.p === src.side && a.from === 'forge',
    text: 'A Penitent token. Its controller cannot summon units from their Forge. It cannot attack, be offered, or be used as material.',
    fx: [aura((s, src, t) => (t.uid === src.uid ? { noAttack: true } : null))],
    art: ['spirit', pal('umbra', { c: 0x2e1f4a, c2: 0xb9a7ff, size: 0.5 })],
  }),
  S('dr_union', 'Duskrite Union', 'normal', 'rare', {
    ...dr(), text: 'Send 1 lumen or umbra Duskrite unit from your deck to the grave. Then you can Bond Summon 1 Duskrite Bond unit, using units from your field and grave as materials (grave materials are banished). For the rest of this turn, you cannot summon units except lumen and umbra units. You can activate only 1 Duskrite Union per turn.',
    fx: [cast(function* (c) {
      c.lock(c.me, 'only:duskrite');
      yield* c.bury(LU());
      if (c.canBondUsing(duskPool(c), { arch: 'duskrite', mono: true })) yield* c.bondUsing(duskPool(c), { arch: 'duskrite', mono: true });
    }, { nameOnce: true, cond: (c) => c.deck(c.me, LU()).length > 0 })],
    art: ['icon', { i: 'rings', c: 0xe9e4d4, c2: 0x5a3d8f, a: 0xd9a03c }],
  }),
  T('dr_absolution', 'Duskrite Absolution', 'normal', 'rare', {
    ...dr(), riteSpell: true, text: 'Rite Summon 1 Duskrite Rite unit from your hand, banishing lumen and umbra units from your grave whose Tiers total its Tier or more. You can activate this during your opponent\'s turn.',
    fx: [cast(function* (c) { yield* c.rite(RITE_UNIT, { ...DUSK_RITE, field: false, hand: false }); }, { when: 'any', cond: (c) => c.canRite(RITE_UNIT, { ...DUSK_RITE, field: false, hand: false }) })],
    art: ['icon', { i: 'reliquary', c: 0x2e1f4a, c2: 0xe9e4d4, a: 0xd9a03c }],
  }),
  S('dr_matins', 'Duskrite Matins', 'quick', 'common', {
    ...dr(), text: 'Add 1 Duskrite unit from your banished cards to your hand. You can activate only 1 Duskrite Matins per turn.',
    fx: [cast(function* (c) { yield* c.returnBanished({ arch: 'duskrite', kind: 'unit', mono: false }); }, { nameOnce: true, cond: (c) => c.banished(c.me, { arch: 'duskrite', kind: 'unit', mono: false }).length > 0 })],
    art: ['icon', { i: 'sun', c: 0xe9e4d4, c2: 0x5a3d8f, a: 0xd9a03c }],
  }),
  B('dr_chimera', 'Duskrite Twilight Chimera', 'umbra', 'Beast', 6, 2300, 4000, 'rare', [LU({ fn: (s, u, card, d) => d.el === 'lumen' }), LU({ fn: (s, u, card, d) => d.el === 'umbra' })], '1 lumen Duskrite unit + 1 umbra Duskrite unit', {
    ...dr(), text: 'Bond: 1 lumen Duskrite unit + 1 umbra Duskrite unit.\nArrive: Add 1 Duskrite Rite Spell from your deck to your hand, then summon 1 Tier 4 or lower Duskrite unit from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search(RITE_SPELL); yield* c.summonFrom('grave', LU({ maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.deck(c.me, RITE_SPELL).length > 0 })],
    art: ['beast', pal('umbra', { c: 0x5a3d8f, c2: 0xe9e4d4, a: 0xd9a03c, ears: 'point', tail: 'long', wings: true })],
  }),
  B('dr_penumbra', 'Duskrite Penumbra', 'lumen', 'Fairy', 8, 2800, 5200, 'epic', [{ arch: 'duskrite', mono: true }, { kind: 'unit', fn: (s, u, card, d) => d.el === 'lumen' || d.el === 'umbra' }], '1 Duskrite Bond unit + 1 lumen or umbra unit', {
    ...dr(), text: 'Bond: 1 Duskrite Bond unit + 1 lumen or umbra unit.\nQuick (once per turn): When your opponent activates a card or effect: banish 1 Duskrite card from your grave; negate it, then banish that card.',
    fx: [quick('activate', function* (c) {
      const l = c.eventLink();
      const b = yield* c.banishFrom('grave', { arch: 'duskrite' }, { prompt: 'Banish 1 Duskrite card from your grave' });
      if (!b.length) return;
      c.negateLink(l);
      if (l && c.s.cards[l.uid] && c.canBanish(l.uid)) yield* c.banish(l.uid);
    }, { cond: (c) => !!c.eventLink() && c.grave(c.me, { arch: 'duskrite' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xe9e4d4, c2: 0x2e1f4a, a: 0xff4fd8, wings: true, size: 1.2 })],
  }),

  // ================================================================ SCRAPHEAP (stone Machines, 60 cards)
  S('sq_landfill', 'Scrapheap Landfill', 'normal', 'rare', {
    ...sq(), text: 'Activate only if your deck has more cards than your opponent\'s: send cards from the top of your deck to the grave equal to the difference. For the rest of this turn, you cannot summon units except Machine units.',
    fx: [cast(function* (c) { c.lock(c.me, 'only:machine'); yield* c.mill(c.deck(c.me).length - c.deck(c.opp).length); }, { cond: (c) => c.deck(c.me).length > c.deck(c.opp).length })],
    art: ['icon', { i: 'shovel', c: 0x8f958c, c2: 0x3a2a1a, a: 0xffb259 }],
  }),
  U('sq_scavenger', 'Scrapheap Scavenger', 'stone', 'Machine', 2, 800, 1600, 'common', {
    ...sq(), tuner: true, text: 'Tuner.\nArrive: Send 1 Scrapheap unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(SQU()); }, { nameOnce: true, cond: (c) => c.deck(c.me, SQU()).length > 0 })],
    art: ['bot', pal('stone', { c: 0x8f958c, c2: 0xffb259, type: 'drone', size: 0.5 })],
  }),
  U('sq_rustbot', 'Scrapheap Rustbot', 'stone', 'Machine', 2, 700, 1400, 'common', {
    ...sq(), tuner: true, text: `Tuner.\n${RISE}`,
    fx: [scrapRise()],
    art: ['bot', pal('stone', { c: 0x8c5a2a, c2: 0xc9c3b5, type: 'walker', size: 0.5 })],
  }),
  U('sq_crusher', 'Scrapheap Crusher', 'stone', 'Machine', 8, 2600, 4800, 'rare', {
    ...sq(), text: RISE,
    fx: [scrapRise()],
    art: ['bot', pal('stone', { c: 0x5f645e, c2: 0xffb259, a: 0xd8432f, type: 'tank', size: 1.1 })],
  }),
  U('sq_gearhulk', 'Scrapheap Gearhulk', 'stone', 'Machine', 10, 3000, 5000, 'rare', {
    ...sq(), text: RISE,
    fx: [scrapRise()],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x5f645e, a: 0xffb259, size: 1.3 })],
  }),
  U('sq_colossus', 'Scrapheap Junk Colossus', 'stone', 'Machine', 10, 2800, 5600, 'epic', {
    ...sq(), text: `${RISE}\nEcho (once per turn by name): Banish 2 other cards from your grave; summon this card from your grave.`,
    fx: [
      scrapRise(),
      echo(function* (c) { const b = yield* c.banishFrom('grave', {}, { count: 2, min: 2, prompt: 'Banish 2 other cards from your grave' }); if (b.length === 2) yield* c.summon(c.uid); },
        { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me).filter((u) => u !== c.uid).length >= 2 }),
    ],
    art: ['golem', pal('stone', { c: 0x5f645e, c2: 0x8c5a2a, a: 0xffe066, size: 1.4 })],
  }),
  U('sq_magnet', 'Scrapheap Magnet', 'stone', 'Machine', 4, 1500, 2600, 'common', {
    ...sq(), text: 'Echo (once per turn by name): Banish this card from your grave; summon 1 Scrapheap Tuner from your grave.',
    fx: [echo(function* (c) { yield* c.banish(c.uid); yield* c.summonFrom('grave', SQ_TUNER); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', SQ_TUNER) })],
    art: ['bot', pal('stone', { c: 0xd8432f, c2: 0x8f958c, type: 'drone', size: 0.7 })],
  }),
  U('sq_cograt', 'Scrapheap Cog Rat', 'stone', 'Machine', 1, 300, 1000, 'common', {
    ...sq(), text: 'When this card is sent from your deck to the grave: add 1 Scrapheap Spell from your deck to your hand. Once per turn by name.',
    fx: [buried(function* (c) { yield* c.search({ arch: 'scrapheap', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'scrapheap', kind: 'spell' }).length > 0 })],
    art: ['beast', pal('stone', { c: 0x8f958c, c2: 0xffb259, ears: 'round', tail: 'long', size: 0.4 })],
  }),
  S('sq_conveyor', 'Scrapheap Conveyor', 'normal', 'common', {
    ...sq(), text: 'Add 1 Scrapheap Landfill or Scrapheap Scavenger from your deck to your hand. You can activate only 1 Scrapheap Conveyor per turn.',
    fx: [cast(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 'sq_landfill' || d.id === 'sq_scavenger' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 'sq_landfill' || d.id === 'sq_scavenger' }).length > 0 })],
    art: ['icon', { i: 'gear', c: 0x8f958c, c2: 0x3a2a1a, a: 0xffe066 }],
  }),
  S('sq_salvage', 'Scrapheap Salvage', 'quick', 'common', {
    ...sq(), text: 'Summon 1 Tier 8 or higher Scrapheap unit from your grave. You can activate only 1 Scrapheap Salvage per turn.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', SQU({ minTier: 8 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', SQU({ minTier: 8 })) })],
    art: ['icon', { i: 'wrench', c: 0xffb259, c2: 0x3a2a1a, a: 0x8f958c }],
  }),
  T('sq_shortcircuit', 'Scrapheap Short Circuit', 'normal', 'rare', {
    ...sq(), text: 'When your opponent activates a card or effect: banish 3 cards from your grave; negate it.',
    fx: [cast(function* (c) { const l = c.eventLink(); const b = yield* c.banishFrom('grave', {}, { count: 3, min: 3, prompt: 'Banish 3 cards from your grave' }); if (b.length === 3) c.negateLink(l); },
      { when: 'activate', cond: (c) => !!c.eventLink() && graveCount(c) >= 3 })],
    art: ['icon', { i: 'plug', c: 0xffe066, c2: 0x3a2a1a, a: 0xd8432f }],
  }),
  M('sq_wrecker', 'Scrapheap Wrecker', 'stone', 'Machine', 10, 3200, 5600, 'rare', { tune: true, min: 2, max: 3, some: (d) => d.arch === 'scrapheap', each: (d) => d.kin === 'Machine' }, {
    ...sq(), text: 'Tune Summon: 1 Tuner + 1 or more other Machines, including a Scrapheap unit, with Tiers totalling 10.\nArrive: Summon 1 Tier 10 Scrapheap unit from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', T10); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', T10) })],
    art: ['bot', pal('stone', { c: 0x5f645e, c2: 0xd8432f, a: 0xffe066, type: 'tank', size: 1.3 })],
  }),
  M('sq_furnace', 'Scrapheap Meltdown Furnace', 'stone', 'Machine', 10, 3300, 6000, 'epic', RANK10, {
    ...sq(), text: 'Rank Stack 10: 2 or 3 Tier 10 Machines. It enters with 1 Charge for each.\nArrive: Deal 300 damage to your opponent for each card in your grave (up to 3000). Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, Math.min(3000, 300 * graveCount(c))); }, { nameOnce: true, cond: (c) => graveCount(c) > 0 })],
    art: ['tower', pal('stone', { c: 0x5f645e, c2: 0xd8432f, a: 0xffb259, size: 1.35 })],
  }),
  M('sq_crane', 'Scrapheap Wrecking Crane', 'stone', 'Machine', 10, 3000, 6000, 'legendary', RANK10, {
    ...sq(), limit: 1,
    text: 'Rank Stack 10: 2 or 3 Tier 10 Machines. It enters with 1 Charge for each.\nArrive: Banish 5 cards from your grave; deal 2500 damage to your opponent. Once per turn by name.\nAct (once per turn): Remove 2 Charge; deal 2500 damage to your opponent.',
    fx: [
      arrive(function* (c) { const b = yield* c.banishFrom('grave', {}, { count: 5, min: 5, prompt: 'Banish 5 cards from your grave' }); if (b.length === 5) yield* c.damage(c.opp, 2500); }, { nameOnce: true, cond: (c) => graveCount(c) >= 5 }),
      act(function* (c) { yield* c.damage(c.opp, 2500); }, { cost: { counters: 2 } }),
    ],
    art: ['tower', pal('stone', { c: 0xffb259, c2: 0x3a2a1a, a: 0xd8432f, size: 1.4 })],
  }),
];

export const CX_D_SET = LIST.map((c) => ({ set: 'cx', ...c }));
export const ARCHES_CX_D = {
  galeward: { style: 'Two families, one chain', name: 'Galeward', el: 'volt', plan: 'first', blurb: 'Volt and stone Warriors who send each other out, Bond from the hand, and strike together.' },
  duskrite: { style: 'Rites with a Bond engine', name: 'Duskrite', el: 'umbra', plan: 'first', blurb: 'Lumen and umbra Rites whose offerings replace themselves, and a Sovereign that leaves your opponent a Penitent.' },
  scrapheap: { style: 'First-turn kill: 60-card mill burn', name: 'Scrapheap', el: 'stone', plan: 'first', deckSize: 60, blurb: 'A 60-card junkyard: mill the difference, let the Machines climb out, and melt two pairs of Tier 10s into 8000 damage.' },
};
export const DECKS_CX_D = buildDecks(LIST, {
  galeward: { name: 'Galeward Vanguard', master: 'Galeward Stormfront', mascot: 'gv_stormguard', blurb: 'Volt and stone Warriors, one hand-off at a time.' },
  duskrite: { name: 'Duskrite Vigil', master: 'Duskrite Eclipse', mascot: 'dr_sovereign', blurb: 'Offer the faithful, and lock their Forge.' },
  scrapheap: { name: 'Scrapheap Yard', master: 'Scrapheap Meltdown', mascot: 'sq_crane', blurb: 'Sixty cards of junk, and 8000 damage at the bottom.' },
});
export const SOLO_CX_D = buildSolo(LIST, {
  galeward: { path: 'The Gale Line', rewards: ['gv_footman', 'gv_lancer', 'gv_stormguard', 'gv_pincer'], people: [['Footman', 'Galeward', 'He calls the officer, the officer calls the rest.'], ['Officer', 'Galeward', 'Orders come in, Warriors go out.'], ['Lancer', 'Galeward', 'He trades places on the wind.'], ['Stormguard', 'Galeward', 'Volt and stone, side by side.']] },
  duskrite: { path: 'The Eclipse Vigil', rewards: ['dr_votary', 'dr_rite', 'dr_chimera', 'dr_sovereign'], people: [['Lantern Bearer', 'Duskrite', 'Offer her, and she lights the way.'], ['Votary', 'Duskrite', 'Every offering is a new card.'], ['Twilight Chimera', 'Duskrite', 'Half dawn, half dusk.'], ['Sovereign', 'Eclipse', 'Kneel, Penitent. Your Forge is closed.']] },
  scrapheap: { path: 'The Junkyard', rewards: ['sq_rustbot', 'sq_landfill', 'sq_wrecker', 'sq_crane'], people: [['Cog Rat', 'Scrapheap', 'It lives in the pile and finds what you need.'], ['Rustbot', 'Scrapheap', 'Bury it and it digs itself out.'], ['Wrecker', 'Scrapheap', 'Two pieces of junk make a Tier 10.'], ['Crane', 'Scrapheap', 'The whole yard drops on you at once.']] },
});

// Duskrite, Serpent version: an exact swap on the Champion list. The Bond package (Union, Chimera,
// Penumbra) leaves; Serpent Rite Blade (offered alone, it counts as Tier 8: one card for the Sovereign),
// Serpent Rite Shrine Maiden (offered from the field: draw 1) and Serpent Rite Yamata (Bond: 1 Rite unit
// + 1 Reptile, destroys 2) come in. Twilight Rite and Absolution do not care about archetype.
export const DUSKRITE_SERPENT_SWAP = {
  main: { out: [['dr_union', 3], ['dr_matins', 1], ['ht_gamma', 2]], in: [['sr_blade', 3], ['sr_maiden', 3]] },
  forge: { out: [['dr_chimera', 3], ['dr_penumbra', 2]], in: [['sr_yamata', 3]] },
};

export const EXACT_CX_D = {
  galeward: {
    starter: starterOf([['gv_footman', 3], ['gv_officer', 3], ['gv_orders', 3], ['gv_shield', 3], ['gv_callarms', 3], ['gv_lancer', 3], ['gv_muster', 3], ['gv_rally', 2], ['gv_pincer', 2]],
      [['gv_stormguard', 2], ['gv_banneret', 2]]),
    champion: {
      name: 'Galeward Stormfront',
      main: [['gv_footman', 3], ['gv_officer', 3], ['gv_orders', 3], ['gv_shield', 3], ['gv_callarms', 3], ['gv_lancer', 3], ['gv_muster', 3], ['gv_rally', 2], ['gv_pincer', 3],
        ['ht_gamma', 2], ['ht_ogre', 3], ['ht_bell', 2], ['mg_echo', 2], ['n_nullwisp', 2], ['vs_bloodrite', 3]],
      forge: [['gv_stormguard', 3], ['gv_banneret', 3]],
    },
  },
  duskrite: {
    starter: starterOf([['dr_acolyte', 3], ['dr_votary', 3], ['dr_lantern', 3], ['dr_codex', 3], ['dr_rite', 3], ['dr_herald', 2], ['dr_sovereign', 1], ['dr_union', 3], ['dr_absolution', 2]],
      [['dr_chimera', 2], ['dr_penumbra', 1]]),
    champion: {
      name: 'Duskrite Eclipse',
      main: [['dr_acolyte', 3], ['dr_votary', 3], ['dr_lantern', 3], ['dr_codex', 3], ['dr_rite', 3], ['dr_herald', 3], ['dr_sovereign', 1], ['dr_union', 3], ['dr_absolution', 3], ['dr_matins', 1],
        ['ht_gamma', 2], ['ht_ogre', 3], ['ht_bell', 2], ['mg_echo', 2], ['n_nullwisp', 2], ['vs_bloodrite', 3]],
      forge: [['dr_chimera', 3], ['dr_penumbra', 2]],
    },
  },
  // 60 cards: Landfill mills the difference between a 60-card deck and a 40-card one.
  scrapheap: {
    starter: starterOf([['sq_landfill', 3], ['sq_scavenger', 3], ['sq_rustbot', 3], ['sq_crusher', 3], ['sq_gearhulk', 3], ['sq_colossus', 3], ['sq_magnet', 3], ['sq_cograt', 3], ['sq_conveyor', 3], ['sq_salvage', 2], ['sq_shortcircuit', 2],
      ['ht_ogre', 3], ['ht_gamma', 2], ['ht_bell', 2], ['mg_echo', 3], ['vs_bloodrite', 3], ['t_siren', 3], ['mg_dragon', 3], ['ht_puff', 3], ['ht_reaper', 3], ['ht_marsh', 2], ['n_nullwisp', 2]],
      [['sq_wrecker', 2], ['sq_furnace', 2], ['sq_crane', 1]]),
    champion: {
      name: 'Scrapheap Meltdown',
      main: [['sq_landfill', 3], ['sq_scavenger', 3], ['sq_rustbot', 3], ['sq_crusher', 3], ['sq_gearhulk', 3], ['sq_colossus', 3], ['sq_magnet', 3], ['sq_cograt', 3], ['sq_conveyor', 3], ['sq_salvage', 3], ['sq_shortcircuit', 3],
        ['ht_ogre', 3], ['ht_gamma', 2], ['ht_bell', 2], ['mg_echo', 3], ['vs_bloodrite', 3], ['t_siren', 3], ['mg_dragon', 3], ['ht_puff', 3], ['ht_reaper', 2], ['ht_marsh', 1], ['n_nullwisp', 2]],
      forge: [['sq_wrecker', 3], ['sq_furnace', 3], ['sq_crane', 1]],
    },
  },
};
