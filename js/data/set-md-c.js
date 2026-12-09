// Archetypes inspired by the strongest decks of the card-game world: Lumen and Frost.
//   Exalted     a silent choir that Rite Summons its angels and knights by offering Tiers
//   Sisterhood  sisters who work in pairs and punish any use of the grave
//   Sunforged   divine beasts that need three offerings, and the five Sealed pieces that win outright
//   Bannerguard soldiers who wait in the back row like Traps and leap out on the opponent's turn
//   Frostbloom  winter flowers that offer each other, and the opponent's units too
//   Frostblade  wyrm swordmasters who call blade tokens and Stack into great swords
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atStart, watch, flash, ambush, echo, forgeAmbush, backQuick, canSelf,
  unitUp, mineUp, isArch, self, oppUnit, myUnit, attacker, summoned, activation, U, M, B, S, T,
} from './cardkit.js';

const A = (arch) => (o = {}) => ({ arch, ...o });
const ex = A('exalted'), ss = A('sister'), sf = A('sunforged'), bg = A('banner'), fb = A('frostbloom'), fz = A('frostblade');
const live = (c, u) => u != null && c.onField(u);
const PLANT = { kind: 'unit', kin: 'Plant' };
const backSlot = (c, side = c.me) => c.s.players[side].back.indexOf(null) >= 0;
const offeredNow = (c) => c.extra.reason === 'offer';
const sisters = (c) => c.units(c.me, { arch: 'sister' });
// Put Bannerguard units from the deck in the back row.
function* rally(c, n = 1) {
  const d = c.deck(c.me, { arch: 'banner', kind: 'unit', mono: false });
  if (!d.length || !backSlot(c)) return;
  const picks = yield* c.choose(d, { kind: 'pick', count: Math.min(n, d.length), min: 1, ai: 'best', prompt: 'Put Bannerguard units in your back row' });
  for (const u of picks) if (backSlot(c)) yield* c.toBack(u);
  yield* c.shuffleDeck();
}
const SEALED = 'If you hold all five Sealed pieces (the Head, both Arms and both Legs) in your hand, you win the duel.';

const LIST = [
  U('tok_blade', 'Frostblade Wyrm', 'frost', 'Wyrm', 4, 0, 2500, 'common', {
    collectible: false, token: true, text: 'A Frostblade Wyrm token.', art: ['serpent', pal('frost', { c: 0x9ff7ff, c2: 0x2f6f8f, size: 0.6 })],
  }),

  // ================================================================ EXALTED (Lumen Rite Summons)
  U('ex_lo', 'Exalted Lo, Choir Herald', 'lumen', 'Fairy', 4, 1600, 3000, 'rare', {
    ...ex(), value: 0.3, text: 'Arrive: Add 1 Exalted Spell from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'exalted', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'exalted', kind: 'spell' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, twin: false })],
  }),
  U('ex_sage', 'Exalted Sage', 'lumen', 'Mage', 3, 1200, 2500, 'common', {
    ...ex(), value: 0.3, text: 'Arrive: Add 1 Rite unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => !!d.rite }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => !!d.rite }).length > 0 })],
    art: ['mage', pal('lumen', { c: 0xe9e4d4, c2: 0xd9a03c, hat: 'hood', lantern: true, size: 0.9 })],
  }),
  U('ex_guardian', 'Exalted Skull Guardian', 'lumen', 'Warrior', 7, 2800, 6000, 'epic', {
    ...ex(), rite: true, text: 'Rite unit: summon it with a Rite Spell by offering units whose Tiers total 7 or more.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0x5a3d8f, c3: 0xe8e4dc, head: 'skull', weapon: 'sword', shield: true, cape: 0xd9a03c, size: 1.3 })],
  }),
  U('ex_seraph', 'Exalted Seraph', 'lumen', 'Fairy', 6, 2500, 5500, 'rare', {
    ...ex(), rite: true, kw: ['ward'], text: 'Rite unit: summon it with a Rite Spell by offering units whose Tiers total 6 or more.\nWard.\nArrive: Draw 2 cards.',
    fx: [arrive(function* (c) { yield* c.draw(2); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0xffd95a, weapon: 'staff', helm: 'halo', wings: true, size: 1.2 })],
  }),
  U('ex_meteor', 'Exalted Meteor Engine', 'lumen', 'Machine', 1, 0, 1500, 'rare', {
    ...ex(), riteTier: 6, text: 'When offered for a Rite Summon, this counts as Tier 6.\nEcho: Banish 1 other Lumen unit from your grave; summon this card from your grave. Once per turn by name.',
    fx: [{ kind: 'echo', run: function* (c) {
      const g = c.grave(c.me, { kind: 'unit', el: 'lumen' }).filter((u) => u !== c.uid && c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Lumen unit from your grave' }));
      if (canSelf(c)) yield* c.summon(c.uid);
    }, nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { kind: 'unit', el: 'lumen' }).some((u) => c.canBanish(u)) }],
    art: ['bot', pal('lumen', { c: 0xfff6e0, c2: 0x2f5fa8, type: 'drone', charge: true, size: 0.6 })],
  }),
  U('ex_bell', 'Exalted Silent Bell', 'lumen', 'Fairy', 2, 600, 1000, 'epic', {
    ...ex(), limit: 1, text: 'Flash: When your opponent activates a card or effect, if you control a Rite unit: negate it.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => c.units(c.me).some((u) => c.d(u).rite) })],
    art: ['orb', pal('lumen', { c: 0xd9a03c, c2: 0xfff6e0, kind: 'crystal', size: 0.6 })],
  }),
  U('ex_mirror', 'Exalted Mirror Maiden', 'lumen', 'Fairy', 3, 1000, 2000, 'rare', {
    ...ex(), text: 'Flash: When your opponent summons a unit: Rite Summon 1 Exalted Rite unit from your hand, offering units from your hand, and banishing units from your grave, whose Tiers total its Tier or more.',
    fx: [flash('summon', function* (c) { yield* c.rite({ arch: 'exalted' }, { field: false, grave: true }); }, { cond: (c) => c.canRite({ arch: 'exalted' }, { field: false, grave: true }) })],
    art: ['spirit', pal('lumen', { c: 0xdff4ff, c2: 0xffd95a, twin: true })],
  }),
  S('ex_rite', 'Exalted Rite', 'normal', 'common', {
    ...ex(), text: 'Rite Summon 1 Rite unit from your hand, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({}); }, { cond: (c) => c.canRite({}) })],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0xd9a03c, a: 0xffffff }],
  }),
  S('ex_choir', 'Choir of the Silent', 'quick', 'rare', {
    ...ex(), text: 'Rite Summon 1 Exalted Rite unit from your hand or grave, offering units from your hand or field, and banishing units from your grave, whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({ arch: 'exalted' }, { from: ['hand', 'grave'], grave: true }); }, { cond: (c) => c.canRite({ arch: 'exalted' }, { from: ['hand', 'grave'], grave: true }) })],
    art: ['icon', { i: 'rings', c: 0xffe066, c2: 0x2e1f4a, a: 0xffffff }],
  }),
  S('ex_cathedral', 'Exalted Cathedral', 'terrain', 'rare', {
    ...ex(), theme: 'temple', text: 'Rite units gain 500 ATK, and your Rite units cannot be destroyed by your opponent\'s card effects.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && CARDS[t.id].rite ? (t.side === src.side ? { atk: 500, effectSafe: true } : { atk: 500 }) : null))],
    art: ['icon', { i: 'temple', c: 0xfff6e0, c2: 0xd9a03c, a: 0xffffff }],
  }),
  B('ex_herald', 'Exalted Herald of Light', 'lumen', 'Fairy', 8, 3000, 6500, 'epic', [{ fn: (s, u, card, d) => !!d.rite }, { kind: 'unit' }], '1 Rite unit + 1 unit', {
    ...ex(), text: 'Bond: 1 Rite unit + 1 unit.\nArrive: Add 1 Rite unit from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => !!d.rite }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => !!d.rite }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0xffd95a, weapon: 'staff', helm: 'halo', wings: true, cape: 0xfff6e0, size: 1.35 })],
  }),
  M('ex_meteonis', 'Exalted Meteonis', 'lumen', 'Machine', 12, 3600, 9000, 'legendary', { min: 3, some: (d) => !!d.rite || d.arch === 'exalted' }, {
    ...ex(), limit: 1, kw: ['ward'], text: 'Stack: 3 or more units, including an Exalted or Rite unit, with Tiers totalling 12.\nWard.\nAct (once per turn): Destroy 1 card on the field.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); }, { once: true, target: { side: 'opp', zone: 'field' } })],
    art: ['bot', pal('lumen', { c: 0xfff6e0, c2: 0x2f5fa8, a: 0xffe066, type: 'tower', charge: true, crown: true, size: 1.5 })],
  }),
  B('ex_angelechy', 'Exalted Angelechy', 'lumen', 'Fairy', 5, 2200, 4500, 'rare', [{ arch: 'exalted' }, { arch: 'exalted' }], '2 Exalted units', {
    ...ex(), text: 'Bond: 2 Exalted units.\nFall: Add 1 Exalted Spell from your grave to your hand.',
    fx: [fall(function* (c) { yield* c.recover({ arch: 'exalted', kind: 'spell' }); }, { cond: (c) => c.grave(c.me, { arch: 'exalted', kind: 'spell' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xffd95a, c2: 0xfff6e0, twin: true, storm: true })],
  }),

  // ================================================================ SISTERHOOD (Lumen sisters in pairs)
  U('ss_elis', 'Sister Elis', 'lumen', 'Fairy', 4, 800, 2500, 'rare', {
    ...ss(), text: 'Arrive: Summon 1 Sisterhood unit with a different name from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', { arch: 'sister', mono: false, notId: 'ss_elis', maxTier: 4 }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { arch: 'sister', mono: false, notId: 'ss_elis', maxTier: 4 }) })],
    art: ['mage', pal('lumen', { c: 0x2b2f3a, c2: 0xd9a03c, hat: 'hood', staff: true, size: 0.9 })],
  }),
  U('ss_stella', 'Sister Stella', 'lumen', 'Fairy', 4, 1500, 1500, 'rare', {
    ...ss(), text: 'While you control another Sisterhood unit, this card gains 500 ATK.\nArrive: Summon 1 Sisterhood unit with a different name from your deck. Once per turn by name.',
    fx: [
      aura((s, src, t) => (self(src, t) && s.players[src.side].units.some((u) => u != null && u !== src.uid && CARDS[s.cards[u].id].arch === 'sister') ? { atk: 500 } : null)),
      arrive(function* (c) { yield* c.summonFrom('deck', { arch: 'sister', mono: false, notId: 'ss_stella', maxTier: 4 }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { arch: 'sister', mono: false, notId: 'ss_stella', maxTier: 4 }) }),
    ],
    art: ['knight', pal('lumen', { c: 0x2b2f3a, c2: 0xffd95a, c3: 0xf2d0b0, weapon: 'spear', hair: 0xffe066, size: 0.9 })],
  }),
  U('ss_sophia', 'Sister Sophia', 'lumen', 'Fairy', 4, 1000, 2500, 'common', {
    ...ss(), text: 'Arrive: If you control another Sisterhood unit, draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.units(c.me, { arch: 'sister', not: c.uid }).length > 0 })],
    art: ['mage', pal('lumen', { c: 0x2b2f3a, c2: 0x8ff3ff, hat: 'hood', lantern: true, size: 0.9 })],
  }),
  U('ss_irene', 'Sister Irene', 'lumen', 'Fairy', 4, 1400, 2000, 'common', {
    ...ss(), text: 'Arrive: Add 1 Sisterhood Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'sister', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'sister', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0x2b2f3a, c2: 0xff9fe8, c3: 0xf2d0b0, weapon: 'staff', hair: 0xb9a7ff, size: 0.9 })],
  }),
  U('ss_martha', 'Sister Martha', 'lumen', 'Fairy', 2, 500, 1500, 'epic', {
    ...ss(), text: 'Ambush: When your opponent summons a unit from their grave: summon this card from your hand, then banish that unit.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if (yield* c.summon(c.uid)) { if (live(c, u)) yield* c.banish(u); } }, { cond: (c) => canSelf(c) && live(c, summoned(c)) && c.from(summoned(c)) === 'grave' })],
    art: ['mage', pal('lumen', { c: 0x2b2f3a, c2: 0xfff6e0, hat: 'hood', size: 0.7 })],
  }),
  U('ss_kisa', 'Twin Spark Kisa', 'lumen', 'Fairy', 2, 1000, 1000, 'rare', {
    ...ss(), limit: 1, text: 'Flash: When your opponent activates a card or effect, if you control 2 or more Sisterhood units: negate it.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => sisters(c).length >= 2 })],
    art: ['spirit', pal('lumen', { c: 0xff9fe8, c2: 0x2b2f3a, twin: true })],
  }),
  U('ss_asophiel', 'Sister Asophiel', 'lumen', 'Fairy', 6, 2400, 5000, 'epic', {
    ...ss(), text: 'Arrive: If you control another Sisterhood unit, banish 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.banish(c.targets); }, { target: { side: 'opp', zone: 'field' }, cond: (c) => c.units(c.me, { arch: 'sister', not: c.uid }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0x2b2f3a, c2: 0xffd95a, weapon: 'sword', helm: 'halo', wings: true, size: 1.2 })],
  }),
  S('ss_pax', 'Sisterhood Pax', 'normal', 'rare', {
    ...ss(), text: 'Summon 2 Tier 4 or lower Sisterhood units with different names from your deck.',
    fx: [cast(function* (c) {
      const [a] = yield* c.summonFrom('deck', { arch: 'sister', mono: false, maxTier: 4 });
      if (a != null) yield* c.summonFrom('deck', { arch: 'sister', mono: false, maxTier: 4, notId: c.d(a).id });
    }, { cond: (c) => c.free(c.me) >= 2 && new Set(c.summonable('deck', { arch: 'sister', mono: false, maxTier: 4 }).map((u) => c.d(u).id)).size >= 2 })],
    art: ['icon', { i: 'star', c: 0x2b2f3a, c2: 0xffd95a, a: 0xffffff }],
  }),
  S('ss_chapel', 'Sisterhood Chapel', 'terrain', 'rare', {
    ...ss(), theme: 'temple', text: 'Sisterhood units gain 300 ATK.\nWhile its controller controls 2 or more Sisterhood units, their opponent cannot summon units from the grave.',
    lock: (s, src, { p, from }) => p !== src.side && from === 'grave' && s.players[src.side].units.filter((u) => u != null && CARDS[s.cards[u].id].arch === 'sister').length >= 2,
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'sister') ? { atk: 300 } : null))],
    art: ['icon', { i: 'temple', c: 0x2b2f3a, c2: 0xffd95a, a: 0xff9fe8 }],
  }),
  T('ss_vow', 'Sisterhood Vow', 'normal', 'rare', {
    ...ss(), text: 'When your opponent activates a card or effect: Bond Summon 1 Sisterhood Forge unit, using units you control as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing(c.units(c.me), { arch: 'sister', mono: true }); }, { when: 'activate', cond: (c) => c.canBondUsing(c.units(c.me), { arch: 'sister', mono: true }) })],
    art: ['icon', { i: 'rings', c: 0xffd95a, c2: 0x2b2f3a, a: 0xffffff }],
  }),
  B('ss_mikailis', 'Sisterhood Mikailis', 'lumen', 'Fairy', 6, 2400, 5000, 'epic', [{ arch: 'sister' }, { arch: 'sister' }], '2 Sisterhood units', {
    ...ss(), text: 'Bond: 2 Sisterhood units.\nArrive: Banish 1 card your opponent controls.\nForge Ambush: When your opponent summons a unit: Bond Summon this card using units you control.',
    fx: [
      arrive(function* (c) { yield* c.banish(c.targets); }, { target: { side: 'opp', zone: 'field' } }),
      forgeAmbush('summon', function* (c) { yield* c.bondSelf(); }, { cond: (c) => c.canBondSelf() && live(c, summoned(c)) }),
    ],
    art: ['knight', pal('lumen', { c: 0x2b2f3a, c2: 0xffd95a, weapon: 'sword', helm: 'halo', wings: true, cape: 0xfff6e0, size: 1.3 })],
  }),
  B('ss_kaspitell', 'Sisterhood Kaspitell', 'lumen', 'Fairy', 6, 2400, 5000, 'epic', [{ arch: 'sister' }, { arch: 'sister' }], '2 Sisterhood units', {
    ...ss(), text: 'Bond: 2 Sisterhood units.\nDuring your turn, your opponent cannot summon units from their deck.',
    lock: (s, src, { p, from }) => p !== src.side && from === 'deck' && s.active === src.side,
    art: ['knight', pal('lumen', { c: 0x2b2f3a, c2: 0x8ff3ff, weapon: 'spear', helm: 'halo', wings: true, size: 1.3 })],
  }),
  B('ss_eviltwin', 'Evil Twin Kisa and Lila', 'umbra', 'Fiend', 8, 3000, 6000, 'legendary', [{ arch: 'sister' }, { arch: 'sister' }], '2 Sisterhood units with different names', {
    ...ss(), limit: 1, bondCheck: (s, set) => s.cards[set[0]].id !== s.cards[set[1]].id,
    text: 'Bond: 2 Sisterhood units with different names.\nArrive: Your opponent discards 1 random card, then destroy 1 card they control.',
    fx: [arrive(function* (c) { yield* c.discard(c.opp, 1, { random: true }); yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['spirit', pal('umbra', { c: 0xff9fe8, c2: 0x2b2f3a, twin: true, storm: true })],
  }),

  // ================================================================ SUNFORGED (Lumen gods and the Sealed One)
  U('sf_ra', 'Sunforged Ra, Wings of Dawn', 'lumen', 'Dragon', 10, 4000, 10000, 'legendary', {
    ...sf(), limit: 1, offer: 3, kw: ['ward'],
    text: 'Needs 3 offerings to Normal Summon.\nWard. It cannot be destroyed by your opponent\'s card effects.\nArrive: It gains ATK equal to the total ATK of the units offered for it.',
    fx: [
      aura((s, src, t) => (self(src, t) ? { effectSafe: true } : null)),
      arrive(function* (c) {
        const n = c.mats(c.uid).reduce((m, u) => m + (c.s.cards[u] ? c.d(u).atk : 0), 0);
        if (n) yield* c.buff(c.uid, n, 0, { perm: true });
      }, { cond: (c) => c.mats(c.uid).length > 0 }),
    ],
    art: ['bird', pal('lumen', { c: 0xffd95a, c2: 0xd9a03c, a: 0xffffff, kind: 'roc', crest: true, crown: true, size: 1.55 })],
  }),
  U('sf_horus', 'Sunforged Horus Flame', 'lumen', 'Dragon', 8, 3000, 6000, 'epic', {
    ...sf(), text: 'Hand Act: Send 1 Spell from your hand to the grave; summon this card.\nArrive: Destroy 1 card your opponent controls.',
    fx: [
      { kind: 'handAct', run: function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { kind: 'spell' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Spell from your hand to the grave' }));
        if (canSelf(c)) yield* c.summon(c.uid);
      }, nameOnce: true, cond: (c) => canSelf(c) && c.hand(c.me, { kind: 'spell' }).length > 0 },
      arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } }),
    ],
    art: ['drake', pal('lumen', { c: 0x2b2f3a, c2: 0xffd95a, a: 0xff7a2c, wings: true, horns: true, size: 1.3 })],
  }),
  U('sf_beast', 'Sunforged Sacred Beast', 'lumen', 'Fiend', 10, 4000, 8000, 'epic', {
    ...sf(), offer: 3, text: 'Needs 3 offerings to Normal Summon.\nWhen this destroys a unit by battle: deal 1000 damage to your opponent.\nIt cannot be destroyed by your opponent\'s card effects.',
    fx: [
      aura((s, src, t) => (self(src, t) ? { effectSafe: true } : null)),
      { kind: 'kill', run: function* (c) { yield* c.damage(c.opp, 1000); } },
    ],
    art: ['imp', pal('lumen', { c: 0x2b2f3a, c2: 0xffd95a, a: 0xff4f4f, wings: true, horns: true, crown: true, size: 1.5 })],
  }),
  ...['Head', 'Right Arm', 'Left Arm', 'Right Leg', 'Left Leg'].map((part, i) => U(`sf_piece${i}`, `Sealed One's ${part}`, 'lumen', 'Spirit', i === 0 ? 3 : 1, i === 0 ? 1000 : 200, i === 0 ? 2500 : 750, i === 0 ? 'legendary' : 'epic', {
    ...sf(), limit: 1, piece: true, handValue: 3.2, text: `A Sealed piece.\n${SEALED}`,
    art: [i === 0 ? 'golem' : 'orb', pal('lumen', i === 0 ? { c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066, crown: true, size: 0.9 } : { c: 0xd9a03c, c2: 0x6e4a28, kind: 'eye', size: 0.55 })],
  })),
  U('sf_odion', 'Sunforged Priest Odion', 'lumen', 'Warrior', 3, 1000, 3000, 'rare', {
    ...sf(), text: 'Ambush: When your opponent activates a Trap card: summon this card from your hand, then set 1 Trap from your grave in your back row.',
    fx: [ambush('trap', function* (c) {
      if (!(yield* c.summon(c.uid))) return;
      const g = c.grave(c.me, { kind: 'trap' });
      const [u] = yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Set 1 Trap from your grave' });
      if (u != null) yield* c.setCard(u);
    }, { cond: canSelf })],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, c3: 0xc87533, weapon: 'staff', helm: 'crown', size: 0.9 })],
  }),
  U('sf_wisp', 'Sunforged Shining Wisp', 'lumen', 'Spirit', 1, 0, 500, 'epic', {
    ...sf(), text: 'Flash: When your opponent activates a card or effect that targets a Sunforged unit you control: negate it.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, {
      cond: (c) => { const a = activation(c); return !!a && a.link.targets.some(([u]) => live(c, u) && c.sideOf(u) === c.me && c.d(u).arch === 'sunforged'); },
    })],
    art: ['spirit', pal('lumen', { c: 0xffe066, c2: 0xd9a03c })],
  }),
  S('sf_ankh', 'Millennium Ankh', 'normal', 'epic', {
    ...sf(), text: 'Add 1 Sealed piece from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search({ fn: (s, u, card, d) => !!d.piece }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => !!d.piece }).length > 0 })],
    art: ['icon', { i: 'eye', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  S('sf_pot', 'Pot of the Pharaoh', 'normal', 'common', {
    ...sf(), text: 'Draw 2 cards, then shuffle 1 card from your hand into your deck.',
    fx: [cast(function* (c) {
      yield* c.draw(2);
      const h = c.hand(c.me);
      if (h.length) yield* c.shuffleIn(yield* c.choose(h, { kind: 'discard', ai: 'low', prompt: 'Shuffle 1 card from your hand into your deck' }));
    }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'goblet', c: 0xd9a03c, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  S('sf_temple', 'Temple of the Sun', 'terrain', 'rare', {
    ...sf(), theme: 'temple', text: 'You need 1 fewer offering to Normal Summon Sunforged units.\nOnce per turn (Act): Draw 1 card, then shuffle 1 card from your hand into your deck.',
    easyOffer: (s, src, { p, d }) => p === src.side && d.arch === 'sunforged',
    fx: [
      cast(function* () {}),
      act(function* (c) {
        yield* c.draw(1);
        const h = c.hand(c.me);
        if (h.length) yield* c.shuffleIn(yield* c.choose(h, { kind: 'discard', ai: 'low', prompt: 'Shuffle 1 card from your hand into your deck' }));
      }, { once: true, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'sun', c: 0xffd95a, c2: 0xd9a03c, a: 0xffffff }],
  }),
  B('sf_gate', 'Gate Guardian of the Sun', 'lumen', 'Golem', 11, 3750, 9000, 'legendary', [{ arch: 'sunforged' }, { kind: 'unit' }, { kind: 'unit' }], '1 Sunforged unit + 2 units', {
    ...sf(), limit: 1, text: 'Bond: 1 Sunforged unit + 2 units.\nAct (once per turn): Destroy 1 card on the field.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); }, { once: true, target: { side: 'opp', zone: 'field' } })],
    art: ['golem', pal('lumen', { c: 0xd9a03c, c2: 0x2b2f3a, a: 0x7cf0ff, crown: true, horns: true, size: 1.55 })],
  }),
  U('sf_phoenix', 'Ra, Phoenix of Dawn', 'lumen', 'Bird', 12, 4000, 12000, 'legendary', {
    ...sf(), mono: true, limit: 1, ascend: { fn: (s, u, card, d) => d.id === 'sf_ra' },
    text: 'Ascend: from Sunforged Ra, Wings of Dawn (straight from your Forge).\nIt cannot be destroyed by your opponent\'s card effects.\nAct (once per turn): Pay 1000 LP; send 1 card on the field to the grave.',
    fx: [
      aura((s, src, t) => (self(src, t) ? { effectSafe: true } : null)),
      act(function* (c) { yield* c.toGrave(c.targets); }, { once: true, cost: { lp: 1000 }, target: { side: 'opp', zone: 'field' } }),
    ],
    art: ['bird', pal('lumen', { c: 0xff7a2c, c2: 0xffd95a, a: 0xffffff, kind: 'roc', crest: true, crown: true, size: 1.6 })],
  }),
  M('sf_colossus', 'Sunforged Colossus', 'lumen', 'Golem', 10, 4000, 9000, 'epic', { min: 3 }, {
    ...sf(), text: 'Stack: 3 or more units with Tiers totalling 10.\nAct (once per turn): Offer 2 other units you control; destroy every unit your opponent controls.',
    fx: [act(function* (c) { yield* c.destroy(c.units(c.opp)); }, { once: true, cost: { offer: { count: 2 } }, cond: (c) => c.units(c.opp).length > 0 })],
    art: ['golem', pal('lumen', { c: 0x2f5fa8, c2: 0xd9a03c, a: 0xffe066, horns: true, crown: true, size: 1.55 })],
  }),

  // ================================================================ BANNERGUARD (Lumen soldiers that wait in the back row)
  U('bg_primera', 'Bannerguard Primera', 'lumen', 'Warrior', 4, 1600, 3000, 'rare', {
    ...bg(), text: 'Arrive: Put 1 Bannerguard unit from your deck face-up in your back row. Once per turn by name.\nIn your back row (Back Quick): When your opponent summons a unit: summon this card.',
    fx: [
      arrive(function* (c) { yield* rally(c, 1); }, { nameOnce: true, cond: (c) => backSlot(c) && c.deck(c.me, { arch: 'banner', kind: 'unit', mono: false }).length > 0 }),
      backQuick('summon', function* (c) { yield* c.summon(c.uid); }, { cond: canSelf }),
    ],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0x2f5fa8, c3: 0xf2d0b0, weapon: 'spear', banner: true, helm: 'plume', size: 0.95 })],
  }),
  U('bg_trudea', 'Bannerguard Trudea', 'lumen', 'Warrior', 5, 2100, 4000, 'epic', {
    ...bg(), text: 'Fall: Put this card face-up in your back row.\nIn your back row (Back Quick): When an opponent\'s unit declares an attack: summon this card.',
    fx: [
      fall(function* (c) { if (c.zone(c.uid) === 'grave') yield* c.toBack(c.uid); }, { nameOnce: true, cond: (c) => backSlot(c) }),
      backQuick('attack', function* (c) { yield* c.summon(c.uid); }, { cond: canSelf }),
    ],
    art: ['knight', pal('lumen', { c: 0x2f5fa8, c2: 0xfff6e0, c3: 0xf2d0b0, weapon: 'sword', shield: true, helm: 'visor', size: 1.1 })],
  }),
  U('bg_gargoyle', 'Bannerguard Gargoyle', 'stone', 'Golem', 3, 1300, 2500, 'common', {
    ...bg(), text: 'Fall: Put this card face-up in your back row.\nIn your back row (Back Quick): When your opponent activates a Spell card: summon this card.',
    fx: [
      fall(function* (c) { if (c.zone(c.uid) === 'grave') yield* c.toBack(c.uid); }, { nameOnce: true, cond: (c) => backSlot(c) }),
      backQuick('spell', function* (c) { yield* c.summon(c.uid); }, { cond: canSelf }),
    ],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x2f5fa8, horns: true, size: 0.85 })],
  }),
  U('bg_herald', 'Bannerguard Herald', 'lumen', 'Warrior', 2, 800, 1500, 'common', {
    ...bg(), value: 0.3, text: 'Arrive: Add 1 Bannerguard Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'banner', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'banner', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0x2f5fa8, c2: 0xffd95a, c3: 0xf2d0b0, banner: true, size: 0.75 })],
  }),
  U('bg_kid', 'Bannerguard Lightning Kid', 'lumen', 'Warrior', 2, 900, 1000, 'rare', {
    ...bg(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then put 1 Bannerguard unit from your deck face-up in your back row.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) yield* rally(c, 1); }, { cond: canSelf })],
    art: ['knight', pal('lumen', { c: 0xffe066, c2: 0x2f5fa8, c3: 0xf2d0b0, weapon: 'spear', size: 0.65 })],
  }),
  U('bg_signal', 'Bannerguard Signal', 'lumen', 'Spirit', 1, 300, 750, 'epic', {
    ...bg(), text: 'Flash: When your opponent activates a card or effect: summon 1 Bannerguard unit from your back row.',
    fx: [flash('activate', function* (c) { yield* c.summonFrom('back', { arch: 'banner' }); }, { cond: (c) => c.canSummonFrom('back', { arch: 'banner' }) })],
    art: ['orb', pal('lumen', { c: 0xffe066, c2: 0x2f5fa8, kind: 'spark', size: 0.55 })],
  }),
  U('bg_lance', 'Bannerguard Emperor\'s Lance', 'lumen', 'Warrior', 7, 2800, 5500, 'epic', {
    ...bg(), text: 'Arrive: Destroy 1 card your opponent controls.\nIn your back row (Back Quick): At the end of your opponent\'s turn: summon this card.',
    fx: [
      arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } }),
      backQuick('end', function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && c.s.active === c.opp }),
    ],
    art: ['knight', pal('lumen', { c: 0xffd95a, c2: 0x2f5fa8, weapon: 'spear', helm: 'crown', cape: 0x2f5fa8, size: 1.3 })],
  }),
  S('bg_standard', 'Raise the Standard', 'normal', 'common', {
    ...bg(), text: 'Put up to 2 Bannerguard units from your deck face-up in your back row.',
    fx: [cast(function* (c) { yield* rally(c, 2); }, { cond: (c) => c.freeBack(c.me) > 1 && c.deck(c.me, { arch: 'banner', kind: 'unit', mono: false }).length > 0 })],
    art: ['icon', { i: 'banner', c: 0x2f5fa8, c2: 0xffd95a, a: 0xffffff }],
  }),
  S('bg_citadel', 'Bannerguard Citadel', 'terrain', 'rare', {
    ...bg(), theme: 'arena', text: 'Bannerguard units gain 300 ATK.\nOnce per turn (Act): Summon 1 Bannerguard unit from your back row.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'banner') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.summonFrom('back', { arch: 'banner' }); }, { once: true, cond: (c) => c.canSummonFrom('back', { arch: 'banner' }) }),
    ],
    art: ['icon', { i: 'temple', c: 0x2f5fa8, c2: 0x8f958c, a: 0xffd95a }],
  }),
  T('bg_charge', 'Banner Charge', 'normal', 'rare', {
    ...bg(), text: 'Summon as many Bannerguard units from your back row as you can.',
    fx: [cast(function* (c) { yield* c.summonFrom('back', { arch: 'banner' }, { count: 5, min: 1 }); }, { cond: (c) => c.canSummonFrom('back', { arch: 'banner' }) })],
    art: ['icon', { i: 'horn', c: 0xffd95a, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  B('bg_leonis', 'Bannerguard Leonis', 'lumen', 'Beast', 8, 3000, 6000, 'epic', [{ arch: 'banner' }, { arch: 'banner' }], '2 Bannerguard units', {
    ...bg(), text: 'Bond: 2 Bannerguard units.\nAct (once per turn): Destroy 1 Spell or Trap card your opponent controls, then put 1 Bannerguard unit from your deck face-up in your back row.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); yield* rally(c, 1); }, { once: true, target: { side: 'opp', zone: 'back' } })],
    art: ['beast', pal('lumen', { c: 0xffd95a, c2: 0x2f5fa8, ears: 'round', tail: 'thin', horns: false, bulk: 2, size: 1.3 })],
  }),
  B('bg_emblema', 'Bannerguard Emblema', 'lumen', 'Warrior', 5, 2000, 4500, 'rare', [{ arch: 'banner' }, { kind: 'unit' }], '1 Bannerguard unit + 1 unit', {
    ...bg(), text: 'Bond: 1 Bannerguard unit + 1 unit.\nArrive: Draw 1 card for each Bannerguard unit in your back row (at most 2).',
    fx: [arrive(function* (c) { yield* c.draw(Math.min(2, c.backs(c.me, { arch: 'banner', kind: 'unit' }).length)); }, { cond: (c) => c.backs(c.me, { arch: 'banner', kind: 'unit' }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0x2f5fa8, c2: 0xffe066, weapon: 'staff', banner: true, size: 1.1 })],
  }),
  M('bg_titan', 'Bannerguard Titan', 'lumen', 'Golem', 9, 3200, 7000, 'legendary', { min: 2, some: (d) => d.arch === 'banner' }, {
    ...bg(), limit: 1, text: 'Stack: 2 or more units, including a Bannerguard unit, with Tiers totalling 9.\nArrive: Summon as many Bannerguard units from your back row as you can.',
    fx: [arrive(function* (c) { yield* c.summonFrom('back', { arch: 'banner' }, { count: 4, min: 1 }); }, { cond: (c) => c.canSummonFrom('back', { arch: 'banner' }) })],
    art: ['golem', pal('lumen', { c: 0x2f5fa8, c2: 0xffd95a, a: 0xffffff, shield: true, crown: true, size: 1.5 })],
  }),

  // ================================================================ FROSTBLOOM (Frost flowers that offer each other)
  U('fb_snowdrop', 'Frostbloom Snowdrop', 'frost', 'Plant', 2, 600, 1500, 'common', {
    ...fb(), value: 0.3, text: 'Arrive: Add 1 Frostbloom unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'frostbloom', kind: 'unit', mono: false, notId: 'fb_snowdrop' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'frostbloom', kind: 'unit', mono: false, notId: 'fb_snowdrop' }).length > 0 })],
    art: ['sprout', pal('frost', { c: 0xffffff, c2: 0x5fa8cf, flower: true })],
  }),
  U('fb_lily', 'Frostbloom Lily', 'frost', 'Plant', 4, 1500, 3000, 'rare', {
    ...fb(), text: 'Echo: Offer 1 Plant you control; summon this card from your grave. Once per turn by name.\nArrive: Summon 1 Tier 4 or lower Plant from your grave.',
    fx: [
      { kind: 'echo', run: function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, cost: { offer: { count: 1, filter: PLANT } }, nameOnce: true, cond: (c) => c.units(c.me, PLANT).length > 0 },
      arrive(function* (c) { yield* c.summonFrom('grave', { ...PLANT, maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { ...PLANT, maxTier: 4, mono: false }) }),
    ],
    art: ['sprout', pal('frost', { c: 0xdff4ff, c2: 0x9fc8e0, flower: true, size: 0.85 })],
  }),
  U('fb_camellia', 'Frostbloom Camellia', 'frost', 'Plant', 4, 1800, 2500, 'rare', {
    ...fb(), text: 'Fall: If this card was offered, add 1 Frostbloom card from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'frostbloom' }); }, { nameOnce: true, cond: (c) => offeredNow(c) && c.deck(c.me, { arch: 'frostbloom' }).length > 0 })],
    art: ['treant', pal('frost', { c: 0x5fa8cf, c2: 0xff9fb8, size: 0.85 })],
  }),
  U('fb_seedling', 'Sunavalon Seedling', 'frost', 'Plant', 1, 300, 1000, 'common', {
    ...fb(), value: 0.3, text: 'Fall: If this card was offered, draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { cond: offeredNow })],
    art: ['sprout', pal('frost', { c: 0x9ff7ff, c2: 0x5fa8cf })],
  }),
  U('fb_petal', 'Frostbloom Frost Petal', 'frost', 'Plant', 2, 500, 1250, 'epic', {
    ...fb(), text: 'Flash: When your opponent summons a unit: offer 1 Plant you control; send that unit to the grave.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (live(c, u)) yield* c.toGrave(u); }, { cost: { offer: { count: 1, filter: PLANT } }, cond: (c) => live(c, summoned(c)) })],
    art: ['sprout', pal('frost', { c: 0xff9fb8, c2: 0x5fa8cf, flower: true, size: 0.6 })],
  }),
  U('fb_kitsune', 'Frostbloom Mist Kitsune', 'frost', 'Beast', 3, 1200, 2000, 'rare', {
    ...fb(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then Freeze the attacker.',
    fx: [ambush('attack', function* (c) { const a = attacker(c); if (yield* c.summon(c.uid)) { if (live(c, a)) yield* c.freeze(a); } }, { cond: canSelf })],
    art: ['beast', pal('frost', { c: 0xffffff, c2: 0x9fc8e0, ears: 'point', tail: 'bushy', size: 0.75 })],
  }),
  U('fb_empress', 'Frostbloom Ice Empress', 'frost', 'Plant', 8, 2900, 6000, 'epic', {
    ...fb(), offerOpp: true, text: 'You can offer units your opponent controls to Normal Summon this card.\nArrive: Freeze every unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.freeze(c.units(c.opp)); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['treant', pal('frost', { c: 0xdff4ff, c2: 0xff9fb8, a: 0xffffff, size: 1.35 })],
  }),
  S('fb_garden', 'Frostbloom Garden', 'terrain', 'rare', {
    ...fb(), theme: 'ice', text: 'Plants gain 300 ATK.\nOnce per turn (Act): Offer 1 Plant you control; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].kin === 'Plant' ? { atk: 300 } : null)),
      act(function* (c) { yield* c.draw(1); }, { once: true, cost: { offer: { count: 1, filter: PLANT } }, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'flower', c: 0xdff4ff, c2: 0x5fa8cf, a: 0xff9fb8 }],
  }),
  S('fb_tribute', 'Winter Tribute', 'normal', 'epic', {
    ...fb(), text: 'Offer 1 Plant you control; send 1 unit your opponent controls to the grave, then summon 1 Tier 5 or higher Frostbloom unit from your hand.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.toGrave(c.target); yield* c.summonFrom('hand', { arch: 'frostbloom', minTier: 5, mono: false }); }, {
      cost: { offer: { count: 1, filter: PLANT } }, target: oppUnit(),
    })],
    art: ['icon', { i: 'snowflake', c: 0xff9fb8, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  T('fb_thaw', 'Bitter Thaw', 'normal', 'common', {
    ...fb(), text: 'When your opponent summons a unit: offer 1 Plant you control; destroy that unit.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.destroy(u); }, { when: 'summon', cost: { offer: { count: 1, filter: PLANT } }, cond: (c) => live(c, summoned(c)) })],
    art: ['icon', { i: 'glacier', c: 0x9fc8e0, c2: 0x2f6f8f, a: 0xff9fb8 }],
  }),
  B('fb_tree', 'Sunavalon Frost Tree', 'frost', 'Plant', 5, 1000, 9000, 'rare', [PLANT, PLANT], '2 Plants', {
    ...fb(), kw: ['guard'], text: 'Bond: 2 Plants.\nGuard.\nYour other Plants cannot be destroyed by battle (they hold on with 1 HP).',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && CARDS[t.id].kin === 'Plant' ? { battleSafe: true } : null))],
    art: ['treant', pal('frost', { c: 0x5a4030, c2: 0xdff4ff, size: 1.3 })],
  }),
  B('fb_dryad', 'Frostbloom Dryad', 'frost', 'Plant', 7, 2600, 5500, 'epic', [{ arch: 'frostbloom' }, PLANT], '1 Frostbloom unit + 1 Plant', {
    ...fb(), text: 'Bond: 1 Frostbloom unit + 1 Plant.\nAct (once per turn): Offer 1 Plant you control; destroy 1 card your opponent controls.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); }, { once: true, cost: { offer: { count: 1, filter: PLANT } }, target: { side: 'opp', zone: 'field' } })],
    art: ['mage', pal('frost', { c: 0xdff4ff, c2: 0xff9fb8, hat: 'crown', staff: true, size: 1.2 })],
  }),
  M('fb_eden', 'Frostbloom Eden', 'frost', 'Plant', 9, 3000, 7000, 'legendary', { min: 2, some: (d) => d.kin === 'Plant' }, {
    ...fb(), limit: 1, text: 'Stack: 2 or more units, including a Plant, with Tiers totalling 9.\nArrive: Summon up to 2 Plants from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { ...PLANT, mono: false }, { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', { ...PLANT, mono: false }) })],
    art: ['treant', pal('frost', { c: 0x9fc8e0, c2: 0xff9fb8, a: 0xffffff, size: 1.5 })],
  }),

  // ================================================================ FROSTBLADE (Frost wyrm swordmasters)
  U('fz_moye', 'Frostblade Mo Ye', 'frost', 'Wyrm', 4, 1600, 2500, 'rare', {
    ...fz(), text: 'Arrive: Summon 1 Frostblade Wyrm token (Tier 4, 0 ATK / 2500 HP). Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.token('tok_blade', 1); }, { nameOnce: true, cond: (c) => c.free(c.me) > 0 })],
    art: ['knight', pal('frost', { c: 0x9ff7ff, c2: 0x2f6f8f, c3: 0xf2d0b0, weapon: 'sword', helm: 'hood', size: 0.95 })],
  }),
  U('fz_longyuan', 'Frostblade Longyuan', 'frost', 'Wyrm', 6, 2300, 4000, 'epic', {
    ...fz(), text: 'Hand Act: Banish 1 Frostblade card from your grave; summon this card, then summon 1 Frostblade Wyrm token.',
    fx: [{ kind: 'handAct', run: function* (c) {
      const g = c.grave(c.me, { arch: 'frostblade' }).filter((u) => c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Frostblade card from your grave' }));
      if (canSelf(c) && (yield* c.summon(c.uid))) yield* c.token('tok_blade', 1);
    }, nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { arch: 'frostblade' }).some((u) => c.canBanish(u)) }],
    art: ['knight', pal('frost', { c: 0x2f6f8f, c2: 0x9ff7ff, c3: 0xf2d0b0, weapon: 'sword', helm: 'crown', cape: 0x9ff7ff, size: 1.15 })],
  }),
  U('fz_taia', 'Frostblade Taia', 'frost', 'Wyrm', 4, 1800, 2000, 'common', {
    ...fz(), text: 'Arrive: Send 1 Frostblade card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'frostblade' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'frostblade' }).length > 0 })],
    art: ['knight', pal('frost', { c: 0xdff4ff, c2: 0x2f6f8f, c3: 0xf2d0b0, weapon: 'spear', helm: 'hood', size: 0.95 })],
  }),
  U('fz_tenyi', 'Tenyi Frostspirit', 'frost', 'Wyrm', 2, 0, 1000, 'rare', {
    ...fz(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nEcho: If you control no units, summon this card from your grave. Once per turn by name.',
    fx: [{ kind: 'echo', run: function* (c) { yield* c.summon(c.uid); }, nameOnce: true, cond: (c) => c.units(c.me).length === 0 && canSelf(c) }],
    art: ['serpent', pal('frost', { c: 0xffffff, c2: 0x9ff7ff, size: 0.55 })],
  }),
  U('fz_emergence', 'Frostblade Emergence', 'frost', 'Wyrm', 2, 800, 1250, 'epic', {
    ...fz(), text: 'Ambush: When your opponent activates a card or effect: banish 1 Frostblade card from your grave; summon this card from your hand, then summon 1 Frostblade Wyrm token.',
    fx: [ambush('activate', function* (c) {
      if (c.target != null) yield* c.banish(c.target);
      if (canSelf(c) && (yield* c.summon(c.uid))) yield* c.token('tok_blade', 1);
    }, { target: { side: 'me', zone: 'grave', filter: { arch: 'frostblade' }, ai: 'low' }, cond: canSelf })],
    art: ['spirit', pal('frost', { c: 0x9ff7ff, c2: 0x2f6f8f, storm: true })],
  }),
  U('fz_vishuda', 'Tenyi Vishuda', 'frost', 'Wyrm', 2, 700, 1500, 'rare', {
    ...fz(), text: 'Flash: When your opponent summons a unit from their Forge: banish 1 Frostblade card from your grave; return that unit to the Forge.',
    fx: [flash('summon', function* (c) { if (c.target != null) yield* c.banish(c.target); const u = summoned(c); if (live(c, u)) yield* c.bounce(u); }, {
      target: { side: 'me', zone: 'grave', filter: { arch: 'frostblade' }, ai: 'low' },
      cond: (c) => { const u = summoned(c); return live(c, u) && !!c.d(u).mono && ['stack', 'bond', 'ascend'].includes(c.how(u)); },
    })],
    art: ['serpent', pal('frost', { c: 0xdff4ff, c2: 0x8f7ab0, size: 0.6 })],
  }),
  U('fz_maiden', 'Mitsurugi Prayer Maiden', 'frost', 'Mage', 3, 1000, 2000, 'rare', {
    ...fz(), text: 'Fall: If this card was offered or used as a Stack material, add 1 Frostblade unit from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'frostblade', kind: 'unit', mono: false }); }, { nameOnce: true, cond: (c) => ['offer', 'stack'].includes(c.extra.reason) && c.deck(c.me, { arch: 'frostblade', kind: 'unit', mono: false }).length > 0 })],
    art: ['mage', pal('frost', { c: 0xffffff, c2: 0xd8432f, hat: 'hood', staff: true, size: 0.85 })],
  }),
  S('fz_dojo', 'Frostblade Dojo', 'terrain', 'rare', {
    ...fz(), theme: 'ice', text: 'Frostblade units gain 200 ATK.\nOnce per turn (Act): Summon 1 Frostblade Wyrm token.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'frostblade') ? { atk: 200 } : null)),
      act(function* (c) { yield* c.token('tok_blade', 1); }, { once: true, cond: (c) => c.free(c.me) > 0 }),
    ],
    art: ['icon', { i: 'sword', c: 0x9ff7ff, c2: 0x2f6f8f, a: 0xffffff }],
  }),
  S('fz_strike', 'Frostblade Strike', 'quick', 'rare', {
    ...fz(), text: 'Banish 1 Frostblade card from your grave; destroy 1 card on the field.',
    fx: [cast(function* (c) {
      const g = c.grave(c.me, { arch: 'frostblade' }).filter((u) => c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Frostblade card from your grave' }));
      yield* c.destroy(c.targets);
    }, { target: { side: 'any', zone: 'field' }, cond: (c) => c.grave(c.me, { arch: 'frostblade' }).some((u) => c.canBanish(u)) })],
    art: ['icon', { i: 'sword', c: 0xffffff, c2: 0x9ff7ff, a: 0xffe066 }],
  }),
  T('fz_ascension', 'Swordsoul Ascension', 'normal', 'rare', {
    ...fz(), text: 'Stack Summon 1 Frostblade Monolith from your Forge, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'frostblade' } }); }, { cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'frostblade' }) })],
    art: ['icon', { i: 'rings', c: 0x9ff7ff, c2: 0x2f6f8f, a: 0xffe066 }],
  }),
  M('fz_chixiao', 'Frostblade Chixiao', 'frost', 'Wyrm', 10, 3300, 7000, 'legendary', { min: 2, some: (d) => d.arch === 'frostblade' }, {
    ...fz(), limit: 1, text: 'Stack: 2 or more units, including a Frostblade unit, with Tiers totalling 10.\nArrive: Add 1 Frostblade card from your deck to your hand.\nAct (once per turn): Banish 1 Frostblade card from your grave; destroy 1 card on the field.',
    fx: [
      arrive(function* (c) { yield* c.search({ arch: 'frostblade' }); }, { cond: (c) => c.deck(c.me, { arch: 'frostblade' }).length > 0 }),
      act(function* (c) {
        const g = c.grave(c.me, { arch: 'frostblade' }).filter((u) => c.canBanish(u));
        yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Frostblade card from your grave' }));
        yield* c.destroy(c.targets);
      }, { once: true, target: { side: 'opp', zone: 'field' }, cond: (c) => c.grave(c.me, { arch: 'frostblade' }).some((u) => c.canBanish(u)) }),
    ],
    art: ['knight', pal('frost', { c: 0x2f6f8f, c2: 0xd8432f, a: 0x9ff7ff, weapon: 'sword', helm: 'crown', wings: true, size: 1.45 })],
  }),
  M('fz_baxia', 'Frostblade Baxia', 'frost', 'Wyrm', 8, 3000, 6000, 'epic', { min: 2, some: (d) => d.arch === 'frostblade' || d.kin === 'Wyrm' }, {
    ...fz(), text: 'Stack: 2 or more units, including a Frostblade unit or a Wyrm, with Tiers totalling 8.\nArrive: Return 1 card on the field to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['drake', pal('frost', { c: 0x9ff7ff, c2: 0x2f6f8f, wings: true, horns: true, size: 1.3 })],
  }),
  B('fz_murakumo', 'Mitsurugi Murakumo', 'frost', 'Wyrm', 7, 2700, 5500, 'epic', [{ arch: 'frostblade' }, { token: true }], '1 Frostblade unit + 1 token', {
    ...fz(), text: 'Bond: 1 Frostblade unit + 1 token.\nArrive: Draw 2 cards.',
    fx: [arrive(function* (c) { yield* c.draw(2); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['serpent', pal('frost', { c: 0xffffff, c2: 0xd8432f, a: 0x9ff7ff, heads: 3, coils: 2, size: 1.3 })],
  }),
];

export const MD_C_SET = LIST.map((c) => ({ set: 'md', ...c }));

export const ARCHES_C = {
  exalted: { name: 'Exalted', el: 'lumen', blurb: 'A silent choir that Rite Summons angels and knights by offering Tiers.' },
  sister: { name: 'Sisterhood', el: 'lumen', blurb: 'Sisters who come out in pairs and punish any use of the grave.' },
  sunforged: { name: 'Sunforged', el: 'lumen', blurb: 'Divine beasts that need three offerings, and five Sealed pieces that win outright.' },
  banner: { name: 'Bannerguard', el: 'lumen', blurb: 'Soldiers who wait in the back row like Traps and leap out on your opponent\'s turn.' },
  frostbloom: { name: 'Frostbloom', el: 'frost', blurb: 'Winter flowers that offer one another, and your opponent\'s units too.' },
  frostblade: { name: 'Frostblade', el: 'frost', blurb: 'Wyrm swordmasters who call blade tokens and Stack into great swords.' },
};

const N = (id, n) => [id, n];
export const DECKS_C = {
  exalted: {
    name: 'Exalted Choir', mascot: 'ex_guardian', blurb: 'Offer Tiers in silence and Rite Summon the choir\'s angels and knights.',
    main: [N('ex_lo', 3), N('ex_sage', 3), N('ex_guardian', 3), N('ex_seraph', 3), N('ex_meteor', 3), N('ex_bell', 1), N('ex_mirror', 2), N('ex_rite', 3), N('ex_choir', 3), N('ex_cathedral', 2), N('l_squire', 3), N('n_squire', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_reflector', 3)],
    forge: [N('ex_herald', 1), N('ex_meteonis', 1), N('ex_angelechy', 2), N('n_construct', 1)],
    master: { name: 'Exalted Grand Choir', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)] },
  },
  sister: {
    name: 'Sisterhood Order', mascot: 'ss_asophiel', blurb: 'Sisters come out in pairs, and your opponent\'s grave stays shut.',
    main: [N('ss_elis', 3), N('ss_stella', 3), N('ss_sophia', 3), N('ss_irene', 3), N('ss_martha', 2), N('ss_kisa', 1), N('ss_asophiel', 2), N('ss_pax', 3), N('ss_chapel', 2), N('ss_vow', 3), N('l_squire', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_lantern', 3), N('ht_crow', 3), N('n_stonewall', 1)],
    forge: [N('ss_mikailis', 1), N('ss_kaspitell', 1), N('ss_eviltwin', 1), N('n_construct', 1)],
    master: { name: 'Sisterhood Sanctum', extra: [N('ht_ashwisp', 1), N('ht_lynx', 1)] },
  },
  sunforged: {
    name: 'Sunforged Dynasty', mascot: 'sf_ra', blurb: 'Offer three for a god, or hold all five Sealed pieces and win on the spot.',
    main: [N('sf_ra', 1), N('sf_horus', 2), N('sf_beast', 2), N('sf_piece0', 1), N('sf_piece1', 1), N('sf_piece2', 1), N('sf_piece3', 1), N('sf_piece4', 1), N('sf_odion', 2), N('sf_wisp', 2), N('sf_ankh', 3), N('sf_pot', 3), N('sf_temple', 2), N('n_cubling', 3), N('tb_vassal', 3), N('n_squire', 3), N('n_secondwind', 3), N('n_sinkhole', 2), N('n_stonewall', 1), N('ht_fluff', 2), N('tb_guard', 1)],
    forge: [N('sf_gate', 1), N('sf_phoenix', 1), N('sf_colossus', 1), N('n_construct', 1)],
    master: { name: 'Sunforged Pantheon', extra: [N('ht_ashwisp', 1), N('ht_hourglass', 1)] },
  },
  banner: {
    name: 'Bannerguard Legion', mascot: 'bg_lance', blurb: 'Soldiers wait in the back row and charge out on your opponent\'s turn.',
    main: [N('bg_primera', 3), N('bg_trudea', 3), N('bg_gargoyle', 3), N('bg_herald', 3), N('bg_kid', 3), N('bg_signal', 2), N('bg_lance', 2), N('bg_standard', 3), N('bg_citadel', 2), N('bg_charge', 3), N('l_squire', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_fox', 3), N('n_stonewall', 1), N('ht_fluff', 1)],
    forge: [N('bg_leonis', 1), N('bg_emblema', 2), N('bg_titan', 1), N('n_construct', 1)],
    master: { name: 'Bannerguard Vanguard', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)] },
  },
  frostbloom: {
    name: 'Frostbloom Garden', mascot: 'fb_empress', blurb: 'Offer your flowers for their gifts, and your opponent\'s units for the Empress.',
    main: [N('fb_snowdrop', 3), N('fb_lily', 3), N('fb_camellia', 3), N('fb_seedling', 3), N('fb_petal', 2), N('fb_kitsune', 3), N('fb_empress', 2), N('fb_garden', 2), N('fb_tribute', 2), N('fb_thaw', 3), N('g_seedling', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_marsh', 3), N('ht_frostimp', 2), N('n_stonewall', 1)],
    forge: [N('fb_tree', 2), N('fb_dryad', 1), N('fb_eden', 1), N('n_construct', 1)],
    master: { name: 'Frostbloom Eternal Winter', extra: [N('ht_ashwisp', 1), N('ht_glaciershade', 1)] },
  },
  frostblade: {
    name: 'Frostblade School', mascot: 'fz_longyuan', blurb: 'Call blade tokens, banish from the grave, and Stack into great swords.',
    main: [N('fz_moye', 3), N('fz_longyuan', 3), N('fz_taia', 3), N('fz_tenyi', 3), N('fz_emergence', 2), N('fz_vishuda', 2), N('fz_maiden', 3), N('fz_dojo', 2), N('fz_strike', 3), N('fz_ascension', 2), N('r_kit', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_hourglass', 1), N('ht_frostimp', 3), N('ht_bell', 2)],
    forge: [N('fz_chixiao', 1), N('fz_baxia', 2), N('fz_murakumo', 1), N('n_construct', 1)],
    master: { name: 'Frostblade Grandmasters', extra: [N('ht_ashwisp', 1), N('ht_puff', 1)] },
  },
};

const L = (name, title, deck, level, crystals, cards, blurb) => ({ name, title, deck, level, crystals, cards, blurb });
export const SOLO_C = {
  exalted: { name: 'The Silent Cathedral', mascot: 'ex_meteonis', stages: [
    L('Lo', 'Choir Herald', 'starter', 'easy', 120, ['ex_lo'], 'Lo has never spoken a word. The choir hears her anyway.'),
    L('Sabine', 'Cathedral Sage', 'starter', 'normal', 160, ['ex_sage'], 'She keeps the rites, and the rites keep her.'),
    L('Skull Guardian', 'Keeper of the Rite', 'master', 'normal', 220, ['ex_guardian'], 'Summoned in silence, he guards the cathedral doors.'),
    L('Meteonis', 'The Falling Star', 'master', 'hard', 400, ['ex_meteonis'], 'The choir sang it down from the sky. It never stopped burning.'),
  ] },
  sister: { name: 'The Convent of Stars', mascot: 'ss_eviltwin', stages: [
    L('Elis', 'Novice', 'starter', 'easy', 120, ['ss_sophia'], 'Elis never goes anywhere without her sister.'),
    L('Stella', 'Sister of the Watch', 'starter', 'normal', 160, ['ss_stella'], 'Stella guards the convent graves from anyone who would disturb them.'),
    L('Mikailis', 'Abbess', 'master', 'normal', 220, ['ss_mikailis'], 'Two sisters, one armour, and no mercy for grave robbers.'),
    L('Kisa and Lila', 'The Evil Twins', 'master', 'hard', 400, ['ss_eviltwin'], 'They left the convent long ago. They still visit, sometimes.'),
  ] },
  sunforged: { name: 'The Valley of Kings', mascot: 'sf_ra', stages: [
    L('Teti', 'Tomb Guard', 'starter', 'easy', 120, ['sf_odion'], 'Teti guards a tomb nobody remembers. Very seriously.'),
    L('Odion', 'Priest of the Sun', 'starter', 'normal', 160, ['sf_wisp'], 'Odion keeps the old traps oiled and the old oaths kept.'),
    L('Horakhty', 'Sun Pharaoh', 'master', 'normal', 220, ['sf_horus'], 'The pharaoh commands the sun. Mostly it listens.'),
    L('Ra', 'Wings of Dawn', 'master', 'hard', 400, ['sf_ra'], 'Three offerings, and the sun itself takes the field.'),
  ] },
  banner: { name: 'The Banner Fortress', mascot: 'bg_titan', stages: [
    L('Pim', 'Flag Bearer', 'starter', 'easy', 120, ['bg_herald'], 'Pim carries the flag higher than anyone, mostly by jumping.'),
    L('Primera', 'Captain of the Gate', 'starter', 'normal', 160, ['bg_primera'], 'Her soldiers wait in the walls. You will not see them coming.'),
    L('Leonis', 'Lion of the Legion', 'master', 'normal', 220, ['bg_leonis'], 'The legion\'s war lion, and its loudest member.'),
    L('The Titan', 'Last Line', 'master', 'hard', 400, ['bg_titan'], 'When the Titan stands up, every banner stands with it.'),
  ] },
  frostbloom: { name: 'The Winter Garden', mascot: 'fb_eden', stages: [
    L('Holly', 'Gardener', 'starter', 'easy', 120, ['fb_snowdrop'], 'Holly plants flowers in the snow. They grow anyway.'),
    L('Camilla', 'Florist', 'starter', 'normal', 160, ['fb_camellia'], 'Every bouquet Camilla sends is a warning.'),
    L('Rikka', 'Frost Priestess', 'master', 'normal', 220, ['fb_dryad'], 'She offers the garden\'s best blooms to the winter.'),
    L('The Empress', 'Ice Empress', 'master', 'hard', 400, ['fb_eden'], 'The Empress offers your units too. She does not ask.'),
  ] },
  frostblade: { name: 'The Frost Dojo', mascot: 'fz_chixiao', stages: [
    L('Ren', 'Student', 'starter', 'easy', 120, ['fz_taia'], 'Ren has practised the same cut ten thousand times.'),
    L('Mo Ye', 'Swordsmith', 'starter', 'normal', 160, ['fz_moye'], 'She forges blades that come to life.'),
    L('Longyuan', 'Sword Master', 'master', 'normal', 220, ['fz_longyuan'], 'His blade is a wyrm. His wyrm is a blade.'),
    L('Chixiao', 'Supreme Sword', 'master', 'hard', 400, ['fz_chixiao'], 'The greatest sword of the dojo. It chose its wielder.'),
  ] },
};
