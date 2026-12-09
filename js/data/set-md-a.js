// Archetypes inspired by the strongest decks of the card-game world (taking their ideas, not their
// cards): Ember and Tide. Each archetype has its cards, a starter and a champion deck, and a Solo path.
//   Wyrmlord   dragons that summon themselves by banishing other dragons, and grow in battle
//   Pyreborn   fire serpents that wait in the back row and rise from it, and bury enemies there
//   Rescue     a rescue brigade that answers from the hand on the opponent's turn
//   Lament     sea mourners that Bond Summon when they are sent from the deck or hand to the grave
//   Fathom     ancient sea life that hides in banishment and returns, answering with Traps
//   Maidwyrm   house maids who change into dragons at the end of each turn
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, hit, act, cast, aura, atEnd, watch, flash, ambush, handAct, buried, forgeAmbush, backAct, canSelf,
  unitUp, mineUp, isArch, self, oppUnit, myUnit, attacker, attacked, summoned, activation, theirMain, U, M, B, S, T, vanish
} from './cardkit.js';
import { UF } from './nxkit.js';

const A = (arch) => (o = {}) => ({ arch, ...o });
const wy = A('wyrmlord'), py = A('pyreborn'), rs = A('rescue'), lm = A('lament'), fa = A('fathom'), mw = A('maidwyrm');
const DRAGON = { kind: 'unit', kin: 'Dragon' };
const live = (c, u) => u != null && c.onField(u);
const archOf = (s, u) => (s.cards[u] ? CARDS[s.cards[u].id].arch : null);
// Units to banish from the hand and grave (not this card).
const fuel = (c, f) => [...c.hand(c.me, f), ...c.grave(c.me, f)].filter((u) => u !== c.uid && c.canBanish(u));

const LIST = [
  // ================================================================ WYRMLORD (Ember dragons)
  U('wy_ashscale', 'Ashscale Wyrmlord', 'ember', 'Dragon', 7, 2800, 6000, 'epic', {
    ...wy(), text: 'Hand Act: Banish 2 other Dragons from your hand or grave; summon this card.\nArrive: If this was summoned from the hand by its own effect, destroy 1 card your opponent controls.',
    fx: [
      { kind: 'handAct', run: function* (c) {
        const picks = yield* c.choose(fuel(c, DRAGON), { count: 2, min: 2, ai: 'low', prompt: 'Banish 2 Dragons from your hand or grave' });
        yield* c.banish(picks);
        if (picks.length === 2 && canSelf(c)) { c.flag(c.uid, 'ruler'); yield* c.summon(c.uid); }
      }, cond: (c) => fuel(c, DRAGON).length >= 2 && canSelf(c) },
      arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' }, cond: (c) => !!c.card.flags.ruler }),
    ],
    art: ['drake', pal('ember', { c: 0x5a4a4a, c2: 0xd8432f, a: 0xffb259, wings: true, horns: true, spikes: true, size: 1.3 })],
  }),
  U('wy_tidescale', 'Tidescale Wyrmlord', 'tide', 'Dragon', 7, 2700, 6500, 'epic', {
    ...wy(), text: 'Hand Act: Banish 2 other Dragons from your hand or grave; summon this card.\nArrive: Return 1 unit your opponent controls to the hand.',
    fx: [
      { kind: 'handAct', run: function* (c) {
        const picks = yield* c.choose(fuel(c, DRAGON), { count: 2, min: 2, ai: 'low', prompt: 'Banish 2 Dragons from your hand or grave' });
        yield* c.banish(picks);
        if (picks.length === 2 && canSelf(c)) yield* c.summon(c.uid);
      }, cond: (c) => fuel(c, DRAGON).length >= 2 && canSelf(c) },
      arrive(function* (c) { yield* c.bounce(c.targets); }, { target: oppUnit() }),
    ],
    art: ['drake', pal('tide', { c: 0x1d4f8c, c2: 0x2f7fd8, a: 0x7ffcff, wings: true, horns: true, size: 1.3 })],
  }),
  U('wy_hatchling', 'Wyrmlord Hatchling', 'ember', 'Dragon', 2, 600, 1250, 'common', {
    ...wy(), value: 0.4, text: 'Arrive: Send 1 Dragon from your deck to the grave.\nFall: Add 1 Wyrmlord Spell or Trap from your deck to your hand.',
    fx: [
      arrive(function* (c) { yield* c.bury(DRAGON); }, { cond: (c) => c.deck(c.me, DRAGON).length > 0 }),
      fall(function* (c) { yield* c.search({ arch: 'wyrmlord', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true }),
    ],
    art: ['drake', pal('ember', { c: 0xffb259, c2: 0xd8432f, size: 0.6 })],
  }),
  U('wy_herald', 'Wyrm Herald', 'ember', 'Dragon', 4, 1800, 3000, 'rare', {
    ...wy(), text: 'Arrive: Add 1 Tier 7 or higher Wyrmlord unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'wyrmlord', minTier: 7 }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'wyrmlord', minTier: 7 }).length > 0 })],
    art: ['drake', pal('ember', { c: 0xd8432f, c2: 0x8c2a1f, a: 0xffe066, wings: true, size: 0.9 })],
  }),
  U('wy_battlefire', 'Battlefire Drake', 'ember', 'Dragon', 4, 1900, 2500, 'rare', {
    ...wy(), text: 'During your Battle Phase, Dragons you control gain 500 ATK.\nWhen this card is banished: add 1 Tier 7 or higher Wyrmlord unit from your deck to your hand. Once per turn by name.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && CARDS[t.id].kin === 'Dragon' && s.phase === 'battle' && s.active === src.side ? { atk: 500 } : null)),
      vanish(function* (c) { yield* c.search(UF('wyrmlord', { minTier: 7 })); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('wyrmlord', { minTier: 7 })).length > 0 }),
    ],
    art: ['drake', pal('ember', { c: 0xff7a2c, c2: 0x8c2a1f, wings: true, spikes: true, size: 0.95 })],
  }),
  U('wy_guard', 'Ember Wyrmguard', 'ember', 'Dragon', 3, 1200, 2000, 'rare', {
    ...wy(), text: 'Ambush: When an opponent\'s unit declares an attack: banish 1 Dragon from your grave; summon this card from your hand.',
    fx: [ambush('attack', function* (c) { if (c.target != null) yield* c.banish(c.target); if (canSelf(c)) yield* c.summon(c.uid); }, {
      target: { side: 'me', zone: 'grave', filter: DRAGON, ai: 'low' }, cond: canSelf,
    })],
    art: ['drake', pal('ember', { c: 0x8c2a1f, c2: 0x5a4a4a, horns: true, size: 0.75 })],
  }),
  U('wy_scorch', 'Scorch Wyrmling', 'ember', 'Dragon', 2, 900, 1000, 'rare', {
    ...wy(), text: 'Flash: When your opponent summons a unit, if you control a Tier 7 or higher Dragon: destroy that unit.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (live(c, u)) yield* c.destroy(u); }, {
      cond: (c) => live(c, summoned(c)) && c.units(c.me, { kin: 'Dragon', minTier: 7 }).length > 0,
    })],
    art: ['drake', pal('ember', { c: 0xffe066, c2: 0xff7a2c, size: 0.55 })],
  }),
  S('wy_call', 'Wyrmcall', 'normal', 'common', {
    ...wy(), text: 'Add 1 Dragon from your deck to your hand, then send 1 Dragon from your hand to the grave.',
    fx: [cast(function* (c) {
      yield* c.search(DRAGON);
      const h = c.hand(c.me, DRAGON);
      if (h.length) yield* c.discardCards(yield* c.choose(h, { kind: 'discard', ai: 'low', prompt: 'Send 1 Dragon from your hand to the grave' }));
    }, { cond: (c) => c.deck(c.me, DRAGON).length > 0 })],
    art: ['icon', { i: 'horn', c: 0xd8432f, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('wy_roar', 'Sovereign\'s Roar', 'quick', 'rare', {
    ...wy(), text: 'Banish 1 Dragon from your grave; destroy 1 card on the field.',
    fx: [cast(function* (c) {
      const g = c.grave(c.me, DRAGON).filter((u) => c.canBanish(u));
      if (!g.length) return;
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dragon from your grave' }));
      yield* c.destroy(c.targets);
    }, { target: { side: 'any', zone: 'field' }, cond: (c) => c.grave(c.me, DRAGON).some((u) => c.canBanish(u)) })],
    art: ['icon', { i: 'flame', c: 0xff7a2c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('wy_lair', 'Wyrm Lair', 'terrain', 'rare', {
    ...wy(), theme: 'lava', text: 'Dragons gain 300 ATK.\nOnce per turn (Act): Send 1 Dragon from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].kin === 'Dragon' ? { atk: 300 } : null)),
      act(function* (c) {
        const h = c.hand(c.me, DRAGON);
        if (!h.length) return;
        yield* c.discardCards(yield* c.choose(h, { kind: 'discard', ai: 'low', prompt: 'Send 1 Dragon from your hand to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, DRAGON).length > 0 && c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'volcano', c: 0x8c2a1f, c2: 0x3a201c, a: 0xff7a2c }],
  }),
  B('wy_linkfire', 'Linkfire Wyrm', 'ember', 'Dragon', 6, 2500, 4500, 'rare', [DRAGON, DRAGON], '2 Dragons', {
    ...wy(), text: 'Bond: 2 Dragons.\nArrive: Summon 1 Tier 4 or lower Dragon from your deck or grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom(['deck', 'grave'], { ...DRAGON, maxTier: 4, mono: false }); }, { cond: (c) => c.canSummonFrom(['deck', 'grave'], { ...DRAGON, maxTier: 4, mono: false }) })],
    art: ['drake', pal('ember', { c: 0x2b2f3a, c2: 0xff7a2c, a: 0x7cf0ff, wings: true, armor: true, size: 1.15 })],
  }),
  B('wy_tenpai', 'Tenpai Battlewyrm', 'ember', 'Dragon', 8, 3000, 6000, 'epic', [DRAGON, { kind: 'unit', minTier: 5 }], '1 Dragon + 1 Tier 5 or higher unit', {
    ...wy(), kw: ['twin'], text: 'Bond: 1 Dragon + 1 Tier 5 or higher unit.\nTwin.\nDuring your Battle Phase, this card gains 1000 ATK.',
    fx: [aura((s, src, t) => (self(src, t) && s.phase === 'battle' && s.active === src.side ? { atk: 1000 } : null))],
    art: ['drake', pal('ember', { c: 0xffe066, c2: 0xd8432f, a: 0xffffff, wings: true, horns: true, crown: true, size: 1.35 })],
  }),
  M('wy_sovereign', 'Grand Wyrm Sovereign', 'ember', 'Dragon', 10, 3500, 8000, 'legendary', { min: 2, some: (d) => d.kin === 'Dragon' }, {
    ...wy(), limit: 1, kw: ['pierce'], text: 'Stack: 2 or more units, including a Dragon, with Tiers totalling 10.\nPierce.\nArrive: Banish every card in your opponent\'s grave.',
    fx: [arrive(function* (c) { yield* c.banish(c.grave(c.opp).filter((u) => c.canBanish(u))); }, { cond: (c) => c.grave(c.opp).length > 0 })],
    art: ['drake', pal('ember', { c: 0x2b2f3a, c2: 0xffe066, a: 0xff4f4f, wings: true, horns: true, spikes: true, armor: true, crown: true, size: 1.5 })],
  }),

  // ================================================================ PYREBORN (Ember serpents and fiends)
  U('py_ash', 'Pyreborn Ash', 'ember', 'Reptile', 1, 400, 750, 'common', {
    ...py(), value: 0.4, text: 'Arrive: Put 1 Pyreborn unit from your deck or grave face-up in your back row.\nBack Act: Summon this card from your back row. Once per turn by name.',
    fx: [
      arrive(function* (c) {
        const opts = [...c.deck(c.me, { arch: 'pyreborn', kind: 'unit', mono: false }), ...c.grave(c.me, { arch: 'pyreborn', kind: 'unit', mono: false })].filter((u) => u !== c.uid);
        if (!opts.length) return;
        const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Put 1 Pyreborn unit in your back row' });
        if (u != null) yield* c.toBack(u);
        yield* c.shuffleDeck();
      }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 }),
      backAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf }),
    ],
    art: ['lizard', pal('ember', { c: 0x5a4a4a, c2: 0xff7a2c, size: 0.55 })],
  }),
  U('py_viper', 'Pyreborn Viper', 'ember', 'Reptile', 3, 1300, 2500, 'rare', {
    ...py(), text: 'Back Act: Summon this card from your back row, then put 1 face-up unit your opponent controls face-up in their back row.',
    fx: [backAct(function* (c) {
      if (!(yield* c.summon(c.uid))) return;
      const t = c.units(c.opp).filter((u) => c.faceUp(u));
      if (!t.length || c.s.players[c.opp].back.indexOf(null) < 0) return;
      const [u] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Put 1 unit in your opponent\'s back row' });
      if (u != null) yield* c.toBack(u, c.opp);
    }, { nameOnce: true, cond: canSelf })],
    art: ['serpent', pal('ember', { c: 0x8c2a1f, c2: 0xffb259, coils: 2, size: 0.85 })],
  }),
  U('py_firebird', 'Pyreborn Firebird', 'ember', 'Bird', 4, 1800, 2500, 'rare', {
    ...py(), text: 'Fall: Put this card face-up in your back row.\nBack Act: Summon this card from your back row; it gains 500 ATK. Once per turn by name.',
    fx: [
      fall(function* (c) { if (c.zone(c.uid) === 'grave') yield* c.toBack(c.uid); }, { cond: (c) => c.s.players[c.me].back.indexOf(null) >= 0 }),
      backAct(function* (c) { if (yield* c.summon(c.uid)) yield* c.buff(c.uid, 500, 0, { perm: true }); }, { nameOnce: true, cond: canSelf }),
    ],
    art: ['bird', pal('ember', { c: 0xff7a2c, c2: 0xffe066, kind: 'roc', crest: true, size: 0.9 })],
  }),
  U('py_garuda', 'Pyre King Garuda', 'ember', 'Bird', 8, 3000, 6000, 'epic', {
    ...py(), text: 'Hand Act: Send 1 Pyreborn card you control (on the field or in your back row) to the grave; summon this card.\nArrive: Destroy 1 card your opponent controls.',
    fx: [
      { kind: 'handAct', run: function* (c) {
        const own = [...c.units(c.me, { arch: 'pyreborn' }), ...c.backs(c.me, { arch: 'pyreborn' })];
        const [u] = yield* c.choose(own, { kind: 'pick', ai: 'low', prompt: 'Send 1 Pyreborn card you control to the grave' });
        if (u == null) return;
        yield* c.toGrave(u);
        if (canSelf(c)) yield* c.summon(c.uid);
      }, cond: (c) => [...c.units(c.me, { arch: 'pyreborn' }), ...c.backs(c.me, { arch: 'pyreborn' })].length > 0 && (c.free(c.me) > 0 || c.units(c.me, { arch: 'pyreborn' }).length > 0) },
      arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } }),
    ],
    art: ['bird', pal('ember', { c: 0xd8432f, c2: 0xffe066, a: 0xffffff, kind: 'roc', crest: true, crown: true, size: 1.3 })],
  }),
  U('py_engraver', 'Fiendsmith Engraver', 'umbra', 'Fiend', 6, 2200, 4500, 'epic', {
    ...py(), text: 'Hand Act: Send this card from your hand to the grave; add 1 Pyreborn Spell or Trap from your deck to your hand.',
    fx: [{ kind: 'handAct', run: function* (c) {
      yield* c.discardCards(c.uid);
      yield* c.search({ arch: 'pyreborn', fn: (s, u, card, d) => d.kind !== 'unit' });
    }, nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'pyreborn', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 }],
    art: ['imp', pal('umbra', { c: 0x2e1f4a, c2: 0xff7a2c, wings: true, horns: true, size: 1.0 })],
  }),
  U('py_coil', 'Cindercoil Viper', 'ember', 'Reptile', 2, 900, 1000, 'epic', {
    ...py(), limit: 2, text: 'Flash: When your opponent activates a card or effect: put 1 face-up unit your opponent controls face-up in their back row.',
    fx: [flash('activate', function* (c) { if (live(c, c.target)) yield* c.toBack(c.target, c.opp); }, {
      target: oppUnit({ filter: { faceUp: true } }), cond: (c) => c.s.players[c.opp].back.indexOf(null) >= 0,
    })],
    art: ['serpent', pal('ember', { c: 0xff7a2c, c2: 0x5a4a4a, coils: 2, size: 0.6 })],
  }),
  U('py_imp', 'Pyreborn Ember Imp', 'ember', 'Imp', 2, 700, 1250, 'common', {
    ...py(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand, then put 1 Pyreborn unit from your deck face-up in your back row.',
    fx: [ambush('summon', function* (c) {
      if (!(yield* c.summon(c.uid))) return;
      const d = c.deck(c.me, { arch: 'pyreborn', kind: 'unit', mono: false });
      if (!d.length) return;
      const [u] = yield* c.choose(d, { kind: 'pick', ai: 'best', prompt: 'Put 1 Pyreborn unit in your back row' });
      if (u != null) yield* c.toBack(u);
      yield* c.shuffleDeck();
    }, { cond: canSelf })],
    art: ['imp', pal('ember', { c: 0xd8432f, c2: 0xffb259, size: 0.6 })],
  }),
  S('py_call', 'Pyre Calling', 'normal', 'common', {
    ...py(), text: 'Summon 1 Pyreborn unit from your back row or grave.',
    fx: [cast(function* (c) { yield* c.summonFrom(['back', 'grave'], { arch: 'pyreborn', mono: false }); }, { cond: (c) => c.canSummonFrom(['back', 'grave'], { arch: 'pyreborn', mono: false }) })],
    art: ['icon', { i: 'phoenix', c: 0xff7a2c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('py_sanctum', 'Pyre Sanctum', 'terrain', 'rare', {
    ...py(), theme: 'lava', text: 'Pyreborn units gain 300 ATK.\nOnce per turn (Act): Put 1 Pyreborn unit from your hand face-up in your back row; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'pyreborn') ? { atk: 300 } : null)),
      act(function* (c) {
        const h = c.hand(c.me, { arch: 'pyreborn', kind: 'unit', mono: false });
        const [u] = yield* c.choose(h, { kind: 'pick', ai: 'low', prompt: 'Put 1 Pyreborn unit in your back row' });
        if (u != null && (yield* c.toBack(u))) yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'pyreborn', kind: 'unit', mono: false }).length > 0 && c.freeBack(c.me) > 0 }),
    ],
    art: ['icon', { i: 'temple', c: 0x8c2a1f, c2: 0x3a201c, a: 0xff7a2c }],
  }),
  T('py_rebirth', 'Rebirth Flame', 'normal', 'rare', {
    ...py(), text: 'Summon 1 Pyreborn unit from your back row; it gains 1000 ATK until the end of this turn.',
    fx: [cast(function* (c) {
      const [u] = yield* c.summonFrom('back', { arch: 'pyreborn' });
      if (u != null) yield* c.buff(u, 1000, 0);
    }, { cond: (c) => c.canSummonFrom('back', { arch: 'pyreborn' }) })],
    art: ['icon', { i: 'flame', c: 0xffe066, c2: 0xd8432f, a: 0xffffff }],
  }),
  B('py_salamandra', 'Pyreborn Salamandra', 'ember', 'Reptile', 5, 2300, 4000, 'rare', [{ arch: 'pyreborn' }, { arch: 'pyreborn' }], '2 Pyreborn units', {
    ...py(), text: 'Bond: 2 Pyreborn units.\nArrive: Put up to 2 Pyreborn units from your grave face-up in your back row.',
    fx: [arrive(function* (c) {
      const g = c.grave(c.me, { arch: 'pyreborn', kind: 'unit', mono: false });
      const picks = yield* c.choose(g, { kind: 'pick', count: 2, min: 1, ai: 'best', prompt: 'Put up to 2 Pyreborn units in your back row' });
      for (const u of picks) yield* c.toBack(u);
    }, { cond: (c) => c.grave(c.me, { arch: 'pyreborn', kind: 'unit', mono: false }).length > 0 && c.freeBack(c.me) > 0 })],
    art: ['lizard', pal('ember', { c: 0xff7a2c, c2: 0x8c2a1f, a: 0x7cf0ff, size: 1.1 })],
  }),
  B('py_serpent', 'Serpent of the Pyre', 'ember', 'Reptile', 7, 2800, 5500, 'epic', [{ arch: 'pyreborn' }, { kind: 'unit', fn: (s, u, card, d) => ['Fiend', 'Reptile'].includes(d.kin) }], '1 Pyreborn unit + 1 Fiend or Reptile', {
    ...py(), text: 'Bond: 1 Pyreborn unit + 1 Fiend or Reptile.\nAct (once per turn): Put 1 face-up unit your opponent controls face-up in their back row.',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.toBack(c.target, c.opp); }, { once: true, target: oppUnit({ filter: { faceUp: true } }), cond: (c) => c.s.players[c.opp].back.indexOf(null) >= 0 })],
    art: ['serpent', pal('ember', { c: 0x2b2f3a, c2: 0xff7a2c, a: 0xffe066, coils: 3, crown: true, size: 1.3 })],
  }),
  M('py_sovereign', 'Pyre Sovereign', 'ember', 'Bird', 9, 3200, 7000, 'legendary', { min: 2, some: (d) => d.arch === 'pyreborn' }, {
    ...py(), limit: 1, text: 'Stack: 2 or more units, including a Pyreborn unit, with Tiers totalling 9.\nFall: Summon up to 2 Pyreborn units from your back row.',
    fx: [fall(function* (c) { yield* c.summonFrom('back', { arch: 'pyreborn' }, { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('back', { arch: 'pyreborn' }) })],
    art: ['bird', pal('ember', { c: 0xffe066, c2: 0xff7a2c, a: 0xffffff, kind: 'roc', crest: true, crown: true, size: 1.45 })],
  }),

  // ================================================================ RESCUE (Ember rescue brigade)
  U('rs_hydrant', 'Rescue Hydrant', 'ember', 'Machine', 1, 0, 1500, 'common', {
    ...rs(), value: 0.4, text: 'Arrive: Add 1 Rescue unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'rescue', kind: 'unit', mono: false, notId: 'rs_hydrant' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'rescue', kind: 'unit', mono: false, notId: 'rs_hydrant' }).length > 0 })],
    art: ['bot', pal('ember', { c: 0xd8432f, c2: 0xffe066, type: 'tower', size: 0.55 })],
  }),
  U('rs_turbine', 'Rescue Turbine', 'ember', 'Machine', 3, 1300, 2000, 'rare', {
    ...rs(), text: 'Ambush: When your opponent activates a card or effect: summon this card from your hand, then summon 1 Tier 2 or lower Rescue unit from your deck.',
    fx: [ambush('activate', function* (c) {
      if (!(yield* c.summon(c.uid))) return;
      yield* c.summonFrom('deck', { arch: 'rescue', maxTier: 2, mono: false });
    }, { cond: canSelf })],
    art: ['bot', pal('ember', { c: 0xd8432f, c2: 0x5f645e, type: 'drone', size: 0.8 })],
  }),
  U('rs_firefighter', 'Rescue Firefighter', 'ember', 'Warrior', 4, 1800, 3000, 'rare', {
    ...rs(), text: 'Act (once per turn): Destroy 1 Spell or Trap card your opponent controls; this card cannot attack this turn.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); c.flag(c.uid, 'noAttack'); }, { once: true, target: { side: 'opp', zone: 'back' } })],
    art: ['knight', pal('ember', { c: 0xd8432f, c2: 0xffe066, c3: 0xf2d0b0, weapon: 'axe', helm: 'visor', size: 1.0 })],
  }),
  U('rs_preventer', 'Rescue Preventer', 'ember', 'Machine', 2, 600, 1500, 'epic', {
    ...rs(), limit: 1, text: 'Flash: When your opponent activates a card or effect, if you control a Rescue unit: negate it.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => c.units(c.me, { arch: 'rescue' }).length > 0 })],
    art: ['bot', pal('ember', { c: 0xffe066, c2: 0xd8432f, type: 'drone', charge: true, size: 0.6 })],
  }),
  U('rs_hound', 'Rescue Alarm Hound', 'ember', 'Beast', 2, 1000, 1000, 'rare', {
    ...rs(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand, then Freeze that unit.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if (yield* c.summon(c.uid)) { if (live(c, u)) yield* c.freeze(u); } }, { cond: canSelf })],
    art: ['beast', pal('ember', { c: 0xd8432f, c2: 0xfff6e0, ears: 'point', tail: 'thin', size: 0.65 })],
  }),
  U('rs_airlifter', 'Rescue Airlifter', 'ember', 'Machine', 5, 2200, 4000, 'rare', {
    ...rs(), text: 'Arrive: Summon 1 Rescue unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { arch: 'rescue', mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { arch: 'rescue', mono: false }) })],
    art: ['bot', pal('ember', { c: 0xd8432f, c2: 0xc9d3e0, type: 'crane', size: 1.05 })],
  }),
  U('rs_ladder', 'Rescue Ladder ACE', 'ember', 'Machine', 4, 1700, 3000, 'epic', {
    ...rs(), text: 'Arrive: Summon 1 Tier 4 or lower Rescue unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', { arch: 'rescue', maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { arch: 'rescue', maxTier: 4, mono: false }) })],
    art: ['bot', pal('ember', { c: 0xd8432f, c2: 0xffe066, type: 'crane', charge: true, size: 0.95 })],
  }),
  S('rs_hq', 'Rescue HQ', 'terrain', 'rare', {
    ...rs(), theme: 'arena', text: 'Rescue units gain 300 ATK.\nOnce per turn, when a Rescue unit you control is destroyed: draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'rescue') ? { atk: 300 } : null)),
      watch('fall', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.side === c.me && archOf(c.s, c.extra.uid) === 'rescue' && ['battle', 'destroy'].includes(c.extra.reason) }),
    ],
    art: ['icon', { i: 'banner', c: 0xd8432f, c2: 0xffe066, a: 0xffffff }],
  }),
  S('rs_call', 'Emergency Call', 'quick', 'common', {
    ...rs(), text: 'Summon 1 Tier 4 or lower Rescue unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', { arch: 'rescue', maxTier: 4, mono: false }); }, { cond: (c) => c.canSummonFrom('deck', { arch: 'rescue', maxTier: 4, mono: false }) })],
    art: ['icon', { i: 'horn', c: 0xd8432f, c2: 0xffe066, a: 0xffffff }],
  }),
  T('rs_fireline', 'Fireline Barrier', 'normal', 'common', {
    ...rs(), text: 'When your opponent summons a unit, if you control 2 or more Rescue units: destroy that unit.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.destroy(u); }, { when: 'summon', cond: (c) => live(c, summoned(c)) && c.units(c.me, { arch: 'rescue' }).length >= 2 })],
    art: ['icon', { i: 'wall', c: 0xd8432f, c2: 0x5f645e, a: 0xffe066 }],
  }),
  M('rs_turbulence', 'Rescue ACE Turbulence', 'ember', 'Machine', 8, 3000, 6000, 'legendary', { min: 2, some: (d) => d.arch === 'rescue' }, {
    ...rs(), limit: 1, text: 'Stack: 2 or more units, including a Rescue unit, with Tiers totalling 8.\nArrive: Summon up to 2 Rescue units from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { arch: 'rescue', mono: false }, { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', { arch: 'rescue', mono: false }) })],
    art: ['bot', pal('ember', { c: 0xd8432f, c2: 0xffe066, a: 0x7cf0ff, type: 'mech', charge: true, crown: true, size: 1.4 })],
  }),
  B('rs_captain', 'Rescue Squad Captain', 'ember', 'Warrior', 5, 2200, 4500, 'epic', [{ arch: 'rescue' }, { arch: 'rescue' }], '2 Rescue units', {
    ...rs(), text: 'Bond: 2 Rescue units.\nForge Ambush: When an opponent\'s unit declares an attack: Bond Summon this card using units you control, then negate the attack and summon 1 of its materials from your grave.',
    fx: [forgeAmbush('attack', function* (c) {
      if (!(yield* c.bondSelf())) return;
      c.negateAttack();
      const back = c.mats(c.uid).filter((u) => c.zone(u) === 'grave' && c.canSummon(u));
      if (back.length) { const [u] = yield* c.choose(back, { prompt: 'Summon 1 material from your grave', ai: 'best' }); if (u != null) yield* c.summon(u); }
    }, { cond: (c) => c.canBondSelf() })],
    art: ['knight', pal('ember', { c: 0xd8432f, c2: 0xffe066, c3: 0xf2d0b0, weapon: 'axe', helm: 'visor', banner: true, size: 1.15 })],
  }),
  B('rs_rig', 'Rescue Mega Rig', 'ember', 'Machine', 7, 2600, 7000, 'epic', [{ arch: 'rescue' }, { arch: 'rescue' }, { arch: 'rescue' }], '3 Rescue units', {
    ...rs(), kw: ['guard'], text: 'Bond: 3 Rescue units.\nGuard.\nOther units you control cannot be destroyed by your opponent\'s card effects.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid ? { effectSafe: true } : null))],
    art: ['bot', pal('ember', { c: 0xd8432f, c2: 0x5f645e, type: 'cart', crown: true, size: 1.35 })],
  }),

  // ================================================================ LAMENT (Tide mourners: Bond when sent to the grave)
  ...laments(),

  // ================================================================ FATHOM (Tide ancient sea life)
  U('fa_ambulo', 'Fathom Ambulo', 'tide', 'Aqua', 1, 400, 750, 'common', {
    ...fa(), kw: ['ward'], value: 0.3, text: 'Ward.\nArrive: If this was summoned from the banished pile, draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.from(c.uid) === 'banished' })],
    art: ['crab', pal('tide', { c: 0x2fa39a, c2: 0x5a4030, size: 0.55 })],
  }),
  U('fa_canadia', 'Fathom Canadia', 'tide', 'Aqua', 2, 800, 1250, 'rare', {
    ...fa(), kw: ['ward'], text: 'Ward.\nArrive: Freeze 1 unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() })],
    art: ['serpent', pal('tide', { c: 0x9fe3ff, c2: 0x2f7fd8, fins: true, size: 0.65 })],
  }),
  U('fa_snopios', 'Fathom Snopios', 'tide', 'Fish', 3, 1200, 2000, 'rare', {
    ...fa(), text: 'Act (once per turn): Banish this card until the end of this turn.\nArrive: If this was summoned from the banished pile, Freeze 1 unit your opponent controls.',
    fx: [
      act(function* (c) { yield* c.phaseOut(c.uid); }, { once: true }),
      arrive(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit(), cond: (c) => c.from(c.uid) === 'banished' }),
    ],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0xffe066, fins: true, size: 0.8 })],
  }),
  U('fa_eel', 'Fathom Eel', 'tide', 'Fish', 4, 1800, 2500, 'common', {
    ...fa(), text: 'Arrive: If this was summoned from the banished pile, destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back' }, cond: (c) => c.from(c.uid) === 'banished' })],
    art: ['serpent', pal('tide', { c: 0x1d4f8c, c2: 0x7ffcff, fins: true, size: 0.9 })],
  }),
  U('fa_anomalo', 'Fathom Anomalo', 'tide', 'Aqua', 2, 0, 1500, 'epic', {
    ...fa(), limit: 1, text: 'Flash: When your opponent activates a card or effect: banish 1 Fathom unit you control until the end of this turn, then negate the activation.',
    fx: [flash('activate', function* (c) { if (live(c, c.target)) { yield* c.phaseOut(c.target); c.negateLink(c.eventLink()); } }, {
      target: myUnit({ filter: { arch: 'fathom' } }),
    })],
    art: ['crab', pal('tide', { c: 0x7ffcff, c2: 0x2fa39a, size: 0.6 })],
  }),
  U('fa_tistina', 'Fathom Tistina', 'tide', 'Aqua', 3, 1300, 2000, 'rare', {
    ...fa(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then banish the attacker until the end of this turn.',
    fx: [ambush('attack', function* (c) { const a = attacker(c); if (yield* c.summon(c.uid)) { if (live(c, a)) yield* c.phaseOut(a); } }, { cond: canSelf })],
    art: ['spirit', pal('tide', { c: 0x9fe3ff, c2: 0x1d4f8c, twin: true })],
  }),
  U('fa_leviathan', 'Fathom Leviathan', 'tide', 'Serpent', 7, 2800, 5500, 'epic', {
    ...fa(), text: 'Arrive: Banish up to 2 units your opponent controls until the end of this turn.',
    fx: [arrive(function* (c) { yield* c.phaseOut(c.targets); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['serpent', pal('tide', { c: 0x1d4f8c, c2: 0x2fa39a, a: 0xffe066, coils: 3, heads: 1, size: 1.3 })],
  }),
  T('fa_frenzy', 'Fathom Frenzy', 'normal', 'rare', {
    ...fa(), text: 'When your opponent activates a Spell card: negate the activation, then summon 1 Fathom unit from your grave or banished pile.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); yield* c.summonFrom(['grave', 'banished'], { arch: 'fathom', mono: false }); }, { when: 'spell' })],
    art: ['icon', { i: 'wave', c: 0x2fa39a, c2: 0x1d4f8c, a: 0xffe066 }],
  }),
  T('fa_rift', 'Fathom Rift', 'normal', 'common', {
    ...fa(), text: 'Banish 1 unit your opponent controls until the end of this turn, then summon 1 Fathom unit from your grave or banished pile.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.phaseOut(c.target); yield* c.summonFrom(['grave', 'banished'], { arch: 'fathom', mono: false }); }, { target: oppUnit() })],
    art: ['icon', { i: 'whirl', c: 0x7ffcff, c2: 0x1d4f8c, a: 0xffffff }],
  }),
  S('fa_current', 'Ghost Current', 'quick', 'common', {
    ...fa(), text: 'Banish up to 2 Fathom units you control until the end of this turn (they return then, and their Arrive effects happen again).',
    fx: [cast(function* (c) { yield* c.phaseOut(c.targets); }, { target: myUnit({ filter: { arch: 'fathom' }, count: 2, min: 1, ai: 'best' }) })],
    art: ['icon', { i: 'portal', c: 0x2fa39a, c2: 0x1d4f8c, a: 0x9ff7ff }],
  }),
  B('fa_cambrian', 'Fathom Cambrian', 'tide', 'Aqua', 6, 2400, 4500, 'rare', [{ arch: 'fathom' }, { arch: 'fathom' }], '2 Fathom units', {
    ...fa(), kw: ['ward'], text: 'Bond: 2 Fathom units.\nWard.\nAct (once per turn): Banish 1 unit on the field until the end of this turn.',
    fx: [act(function* (c) { yield* c.phaseOut(c.targets); }, { once: true, target: { side: 'any', zone: 'unit' } })],
    art: ['crab', pal('tide', { c: 0x2fa39a, c2: 0xffe066, size: 1.1 })],
  }),
  M('fa_abyssal', 'Fathom Abyssal', 'tide', 'Serpent', 8, 3000, 6000, 'epic', { min: 2, some: (d) => d.arch === 'fathom' }, {
    ...fa(), text: 'Stack: 2 or more units, including a Fathom unit, with Tiers totalling 8.\nArrive: Banish 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.banish(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['serpent', pal('tide', { c: 0x0d1f3a, c2: 0x7ffcff, a: 0xff5d73, coils: 3, heads: 2, size: 1.4 })],
  }),
  B('fa_trilobite', 'Fathom Trilobite Lord', 'tide', 'Aqua', 7, 2700, 5000, 'epic', [{ arch: 'fathom' }, { kind: 'unit', from: 'banished' }], '1 Fathom unit + 1 unit summoned from the banished pile', {
    ...fa(), text: 'Bond: 1 Fathom unit + 1 unit summoned from the banished pile.\nArrive: Summon 1 Fathom unit from your banished pile.',
    fx: [arrive(function* (c) { yield* c.summonFrom('banished', { arch: 'fathom', mono: false }); }, { cond: (c) => c.canSummonFrom('banished', { arch: 'fathom', mono: false }) })],
    art: ['crab', pal('tide', { c: 0x5a4030, c2: 0x2fa39a, a: 0xffe066, size: 1.25 })],
  }),

  // ================================================================ MAIDWYRM (Tide maids and their dragon forms)
  ...maidwyrms(),
];

// ------------------------------------------------------------------ Lament
function laments() {
  const LF = { arch: 'lament', mono: true };
  // Bond Summon a Lament Forge unit using units from your hand, field and grave.
  const pool = (c) => [...c.units(c.me), ...c.hand(c.me, { kind: 'unit' }), ...c.grave(c.me, { kind: 'unit' })];
  const fuse = function* (c) { yield* c.bondUsing(pool(c), LF); };
  const canFuse = (c) => c.free(c.me) > 0 && c.canBondUsing(pool(c), LF);
  return [
    U('lm_mermaid', 'Lament Mermaid', 'tide', 'Aqua', 4, 1500, 3000, 'rare', {
      ...lm(), text: 'Arrive: Send the top 3 cards of your deck to the grave.\nWhen this card is sent from your hand or deck to the grave: Bond Summon 1 Lament Forge unit, using units from your hand, field and grave as materials. Once per turn by name.',
      fx: [
        arrive(function* (c) { yield* c.mill(3); }, { cond: (c) => c.deck(c.me).length > 6 }),
        buried(fuse, { nameOnce: true, cond: canFuse }),
      ],
      art: ['serpent', pal('tide', { c: 0x9fe3ff, c2: 0x2f7fd8, a: 0xff9fb8, fins: true, size: 0.9 })],
    }),
    U('lm_reino', 'Lament Reinoheart', 'tide', 'Warrior', 4, 1500, 2500, 'epic', {
      ...lm(), text: 'Arrive: Send 1 Lament card from your deck to the grave.\nWhen this card is sent from your hand or deck to the grave: summon it. Once per turn by name.',
      fx: [
        arrive(function* (c) { yield* c.bury({ arch: 'lament' }); }, { cond: (c) => c.deck(c.me, { arch: 'lament' }).length > 0 }),
        buried(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => c.zone(c.uid) === 'grave' && canSelf(c) }),
      ],
      art: ['knight', pal('tide', { c: 0x2f7fd8, c2: 0x9fe3ff, c3: 0xf2d0b0, weapon: 'sword', helm: 'plume', size: 0.95 })],
    }),
    U('lm_scheiren', 'Lament Scheiren', 'tide', 'Aqua', 4, 1800, 2000, 'rare', {
      ...lm(), text: 'Echo: Send 1 card from your hand to the grave; summon this card from your grave, then send the top 3 cards of your deck to the grave. Once per turn by name.',
      fx: [{ kind: 'echo', run: function* (c) {
        const h = c.hand(c.me);
        yield* c.discardCards(yield* c.choose(h, { kind: 'discard', ai: 'low', prompt: 'Send 1 card from your hand to the grave' }));
        if (canSelf(c) && (yield* c.summon(c.uid))) yield* c.mill(3);
      }, nameOnce: true, cond: (c) => c.hand(c.me).length > 0 && canSelf(c) }],
      art: ['mage', pal('tide', { c: 0x1d4f8c, c2: 0x9fe3ff, hat: 'hood', staff: true, size: 0.95 })],
    }),
    U('lm_kelpie', 'Lament Kelpie', 'tide', 'Beast', 3, 1200, 1500, 'common', {
      ...lm(), text: 'Arrive: Send the top 2 cards of your deck to the grave.\nWhen this card is sent from your hand or deck to the grave: draw 1 card. Once per turn by name.',
      fx: [
        arrive(function* (c) { yield* c.mill(2); }, { cond: (c) => c.deck(c.me).length > 6 }),
        buried(function* (c) { yield* c.draw(1); }, { nameOnce: true }),
      ],
      art: ['beast', pal('tide', { c: 0x2fa39a, c2: 0x9fe3ff, ears: 'point', tail: 'thin', size: 0.85 })],
    }),
    U('lm_tidewitch', 'Lament Tidewitch', 'tide', 'Mage', 2, 700, 1250, 'epic', {
      ...lm(), text: 'Flash: When your opponent activates a card or effect: shuffle up to 3 cards from their grave into their deck, then send the top 2 cards of your deck to the grave.',
      fx: [flash('activate', function* (c) {
        const g = c.grave(c.opp);
        if (g.length) yield* c.shuffleIn(yield* c.choose(g, { kind: 'pick', count: 3, min: 1, ai: 'best', prompt: 'Shuffle up to 3 cards from your opponent\'s grave into their deck' }));
        yield* c.mill(2);
      }, { cond: (c) => c.grave(c.opp).length > 0 || c.deck(c.me).length > 2 })],
      art: ['mage', pal('tide', { c: 0x0d1f3a, c2: 0x9fe3ff, hat: 'point', lantern: true, size: 0.75 })],
    }),
    U('lm_wailer', 'Lament Wailer', 'tide', 'Aqua', 2, 600, 1000, 'rare', {
      ...lm(), text: 'When this card is sent from your hand or deck to the grave: send the top 2 cards of your deck to the grave, then banish 1 card from your opponent\'s grave. Once per turn by name.\nAmbush: When your opponent summons a unit from their grave: summon this card from your hand, then banish that unit.',
      fx: [
        buried(function* (c) {
          yield* c.mill(2);
          const [g] = yield* c.choose(c.grave(c.opp).filter((u) => c.canBanish(u)), { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' });
          if (g != null) yield* c.banish(g);
        }, { nameOnce: true }),
        ambush('summon', function* (c) { const u = summoned(c); if (yield* c.summon(c.uid)) { if (live(c, u)) yield* c.banish(u); } }, { cond: (c) => canSelf(c) && live(c, summoned(c)) && c.from(summoned(c)) === 'grave' }),
      ],
      art: ['spirit', pal('tide', { c: 0x9fe3ff, c2: 0x5fa8cf })],
    }),
    U('lm_ishana', 'Tomb Seer Ishana', 'tide', 'Mage', 3, 1000, 2500, 'rare', {
      ...lm(), text: 'Act (once per turn): Send the top 3 cards of your deck to the grave.',
      fx: [act(function* (c) { yield* c.mill(3); }, { once: true, cond: (c) => c.deck(c.me).length > 8 })],
      art: ['mage', pal('tide', { c: 0xd9a03c, c2: 0x1d4f8c, hat: 'crown', staff: true, size: 0.9 })],
    }),
    S('lm_sea', 'Lament Sea', 'terrain', 'rare', {
      ...lm(), theme: 'water', text: 'Lament units gain 200 ATK.\nOnce per turn (Act): Send 1 Lament card from your hand to the grave; draw 1 card.',
      fx: [
        cast(function* () {}),
        aura((s, src, t) => (unitUp(t) && isArch(t, 'lament') ? { atk: 200 } : null)),
        act(function* (c) {
          const h = c.hand(c.me, { arch: 'lament' });
          yield* c.discardCards(yield* c.choose(h, { kind: 'discard', ai: 'low', prompt: 'Send 1 Lament card from your hand to the grave' }));
          yield* c.draw(1);
        }, { once: true, cond: (c) => c.hand(c.me, { arch: 'lament' }).length > 0 && c.deck(c.me).length > 0 }),
      ],
      art: ['icon', { i: 'wave', c: 0x1d4f8c, c2: 0x0d1f3a, a: 0xff9fb8 }],
    }),
    S('lm_tear', 'Primeval Tear', 'normal', 'common', {
      ...lm(), text: 'Send the top 4 cards of your deck to the grave, then draw 1 card.',
      fx: [cast(function* (c) { yield* c.mill(4); yield* c.draw(1); }, { cond: (c) => c.deck(c.me).length > 8 })],
      art: ['icon', { i: 'drop', c: 0x9fe3ff, c2: 0x2f7fd8, a: 0xffffff }],
    }),
    T('lm_cry', 'Lament Cry', 'normal', 'epic', {
      ...lm(), text: 'When your opponent activates a card or effect: send the top 3 cards of your deck to the grave; if a Lament card was sent, negate the activation.',
      fx: [cast(function* (c) {
        const sent = yield* c.mill(3);
        if (sent.some((u) => c.d(u).arch === 'lament')) c.negateLink(c.eventLink());
      }, { when: 'activate', cond: (c) => c.deck(c.me).length > 3 })],
      art: ['icon', { i: 'drop', c: 0xff9fb8, c2: 0x1d4f8c, a: 0xffffff }],
    }),
    B('lm_kaleido', 'Lament Kaleido-Heart', 'tide', 'Fish', 8, 3000, 6000, 'legendary', [{ arch: 'lament' }, { kind: 'unit', kin: 'Aqua' }], '1 Lament unit + 1 Aqua', {
      ...lm(), limit: 1, text: 'Bond: 1 Lament unit + 1 Aqua.\nArrive: Shuffle 1 card your opponent controls into their deck.',
      fx: [arrive(function* (c) { yield* c.shuffleIn(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
      art: ['serpent', pal('tide', { c: 0xff9fb8, c2: 0x1d4f8c, a: 0x7ffcff, coils: 3, crown: true, size: 1.4 })],
    }),
    B('lm_rulkallos', 'Lament Rulkallos', 'tide', 'Aqua', 7, 2500, 5500, 'epic', [{ arch: 'lament' }, { arch: 'lament' }], '2 Lament units', {
      ...lm(), text: 'Bond: 2 Lament units.\nArrive: Send the top 3 cards of your deck to the grave, then draw 1 card.\nYour opponent cannot summon units from their grave.',
      lock: (s, src, { p, from }) => p !== src.side && from === 'grave',
      fx: [arrive(function* (c) { yield* c.mill(3); yield* c.draw(1); }, { cond: (c) => c.deck(c.me).length > 4 })],
      art: ['serpent', pal('tide', { c: 0x0d1f3a, c2: 0x9fe3ff, a: 0xff9fb8, coils: 2, heads: 2, size: 1.3 })],
    }),
    B('lm_primeval', 'Lament Primeval', 'tide', 'Aqua', 5, 2100, 4500, 'rare', [{ arch: 'lament' }, { kind: 'unit' }], '1 Lament unit + 1 unit', {
      ...lm(), text: 'Bond: 1 Lament unit + 1 unit.\nFall: Summon 1 Lament unit from your grave.',
      fx: [fall(function* (c) { yield* c.summonFrom('grave', { arch: 'lament', mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { arch: 'lament', mono: false }) })],
      art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0xff9fb8, fins: true, size: 1.1 })],
    }),
  ];
}

// ------------------------------------------------------------------ Maidwyrm
function maidwyrms() {
  const MAID = { arch: 'maidwyrm', maxTier: 3, mono: false };
  const WYRM = { arch: 'maidwyrm', minTier: 6, mono: false };
  // At the end of your turn: return this maid to the hand and summon a dragon form from the hand.
  const change = (to) => atEnd(function* (c) {
    if (!c.onField(c.uid)) return;
    yield* c.bounce(c.uid);
    yield* c.summonFrom('hand', to);
  }, { nameOnce: true, cond: (c) => c.summonable('hand', to).length > 0 });
  return [
    U('mw_parlor', 'Maidwyrm of the Parlor', 'tide', 'Dragon', 2, 500, 1250, 'common', {
      ...mw(), text: 'Arrive: Add 1 Maidwyrm Spell or Trap from your deck to your hand. Once per turn by name.\nAt the end of your turn: return this card to your hand, then summon 1 Tier 6 or higher Maidwyrm from your hand.',
      fx: [arrive(function* (c) { yield* c.search({ arch: 'maidwyrm', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'maidwyrm', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 }), change(WYRM)],
      art: ['knight', pal('tide', { c: 0x1d2030, c2: 0xffffff, c3: 0xf2d0b0, hair: 0x9fe3ff, size: 0.7 })],
    }),
    U('mw_laundry', 'Maidwyrm of the Laundry', 'tide', 'Dragon', 2, 500, 1000, 'common', {
      ...mw(), text: 'Arrive: Send the top 3 cards of your deck to the grave.\nAt the end of your turn: return this card to your hand, then summon 1 Tier 6 or higher Maidwyrm from your hand.',
      fx: [arrive(function* (c) { yield* c.mill(3); }, { cond: (c) => c.deck(c.me).length > 6 }), change(WYRM)],
      art: ['knight', pal('tide', { c: 0x1d2030, c2: 0xffffff, c3: 0xf2d0b0, hair: 0xff9fb8, size: 0.7 })],
    }),
    U('mw_kitchen', 'Maidwyrm of the Kitchen', 'tide', 'Dragon', 3, 600, 1500, 'rare', {
      ...mw(), text: 'Arrive: Summon 1 Tier 4 or lower Maidwyrm from your grave.\nAt the end of your turn: return this card to your hand, then summon 1 Tier 6 or higher Maidwyrm from your hand.',
      fx: [arrive(function* (c) { yield* c.summonFrom('grave', { arch: 'maidwyrm', maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { arch: 'maidwyrm', maxTier: 4, mono: false }) }), change(WYRM)],
      art: ['knight', pal('tide', { c: 0x1d2030, c2: 0xffffff, c3: 0xf2d0b0, hair: 0xffe066, size: 0.75 })],
    }),
    U('mw_parlordragon', 'Parlor Wyrm', 'tide', 'Dragon', 6, 2500, 4500, 'rare', {
      ...mw(), text: 'Arrive: If this was summoned from the hand by an effect, destroy 1 Spell or Trap card your opponent controls.\nAt the end of your opponent\'s turn: return this card to your hand, then summon 1 Tier 3 or lower Maidwyrm from your hand.',
      fx: [
        arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back' }, cond: (c) => c.how(c.uid) === 'special' && c.from(c.uid) === 'hand' }),
        atEnd(function* (c) { if (!c.onField(c.uid)) return; yield* c.bounce(c.uid); yield* c.summonFrom('hand', MAID); }, { both: true, own: true, nameOnce: true, cond: (c) => c.s.active !== c.me && c.summonable('hand', MAID).length > 0 }),
      ],
      art: ['drake', pal('tide', { c: 0x1d2030, c2: 0x9fe3ff, a: 0xffffff, wings: true, size: 1.1 })],
    }),
    U('mw_chefdragon', 'Chef Wyrm', 'tide', 'Dragon', 7, 2700, 5000, 'epic', {
      ...mw(), text: 'Arrive: Gain 1000 LP, then summon 1 Tier 2 Maidwyrm from your deck.\nAt the end of your opponent\'s turn: return this card to your hand, then summon 1 Tier 3 or lower Maidwyrm from your hand.',
      fx: [
        arrive(function* (c) { yield* c.heal(c.me, 1000); yield* c.summonFrom('deck', { arch: 'maidwyrm', maxTier: 2, mono: false }); }, { nameOnce: true }),
        atEnd(function* (c) { if (!c.onField(c.uid)) return; yield* c.bounce(c.uid); yield* c.summonFrom('hand', MAID); }, { both: true, own: true, nameOnce: true, cond: (c) => c.s.active !== c.me && c.summonable('hand', MAID).length > 0 }),
      ],
      art: ['drake', pal('tide', { c: 0x1d2030, c2: 0xffe066, a: 0xffffff, wings: true, horns: true, size: 1.2 })],
    }),
    U('mw_nurse', 'Maidwyrm Nurse', 'tide', 'Dragon', 2, 400, 1500, 'rare', {
      ...mw(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then gain 1000 LP.',
      fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) yield* c.heal(c.me, 1000); }, { cond: canSelf })],
      art: ['knight', pal('tide', { c: 0xffffff, c2: 0xff9fb8, c3: 0xf2d0b0, hair: 0xffffff, size: 0.7 })],
    }),
    U('mw_housekeeper', 'Maidwyrm Housekeeper', 'tide', 'Dragon', 1, 0, 1000, 'epic', {
      ...mw(), text: 'Flash: When your opponent activates a card or effect that targets a unit you control: return that unit to your hand.',
      fx: [flash('activate', function* (c) {
        const a = activation(c);
        const mine = a ? a.link.targets.map(([u]) => u).filter((u) => live(c, u) && c.sideOf(u) === c.me) : [];
        if (mine.length) yield* c.bounce(mine[0]);
      }, { cond: (c) => { const a = activation(c); return !!a && a.link.targets.some(([u]) => live(c, u) && c.sideOf(u) === c.me); } })],
      art: ['knight', pal('tide', { c: 0x1d2030, c2: 0xd9a03c, c3: 0xf2d0b0, hair: 0x5a4030, size: 0.65 })],
    }),
    S('mw_tea', 'Maidwyrm Tea Party', 'normal', 'common', {
      ...mw(), text: 'Summon 1 Tier 4 or lower Maidwyrm from your deck or grave.',
      fx: [cast(function* (c) { yield* c.summonFrom(['deck', 'grave'], { arch: 'maidwyrm', maxTier: 4, mono: false }); }, { cond: (c) => c.canSummonFrom(['deck', 'grave'], { arch: 'maidwyrm', maxTier: 4, mono: false }) })],
      art: ['icon', { i: 'goblet', c: 0xffffff, c2: 0x9fe3ff, a: 0xff9fb8 }],
    }),
    S('mw_manor', 'Maidwyrm Manor', 'terrain', 'rare', {
      ...mw(), theme: 'temple', text: 'Maidwyrm units gain 300 ATK and 500 HP.\nOnce per turn (Act): Return 1 Maidwyrm you control to your hand.',
      fx: [
        cast(function* () {}),
        aura((s, src, t) => (unitUp(t) && isArch(t, 'maidwyrm') ? { atk: 300, hp: 500 } : null)),
        act(function* (c) { yield* c.bounce(c.targets); }, { once: true, target: myUnit({ filter: { arch: 'maidwyrm', mono: false } }) }),
      ],
      art: ['icon', { i: 'temple', c: 0xffffff, c2: 0x1d4f8c, a: 0xff9fb8 }],
    }),
    T('mw_welcome', 'Maidwyrm Welcome', 'normal', 'common', {
      ...mw(), text: 'When an opponent\'s unit declares an attack: summon 1 Tier 6 or higher Maidwyrm from your hand.',
      fx: [cast(function* (c) { yield* c.summonFrom('hand', WYRM); }, { when: 'attack', cond: (c) => c.canSummonFrom('hand', WYRM) })],
      art: ['icon', { i: 'banner', c: 0x9fe3ff, c2: 0x1d2030, a: 0xffffff }],
    }),
    B('mw_housedragon', 'Maidwyrm Housedragon', 'tide', 'Dragon', 9, 3000, 7000, 'legendary', [{ arch: 'maidwyrm' }, { arch: 'maidwyrm' }], '2 Maidwyrm units with different names', {
      ...mw(), limit: 1, bondCheck: (s, set) => s.cards[set[0]].id !== s.cards[set[1]].id,
      text: 'Bond: 2 Maidwyrm units with different names.\nAct (once per turn): Summon 1 Maidwyrm from your grave.',
      fx: [act(function* (c) { yield* c.summonFrom('grave', { arch: 'maidwyrm', mono: false }); }, { once: true, cond: (c) => c.canSummonFrom('grave', { arch: 'maidwyrm', mono: false }) })],
      art: ['drake', pal('tide', { c: 0x1d2030, c2: 0xffffff, a: 0xffe066, wings: true, horns: true, crown: true, size: 1.45 })],
    }),
    B('mw_sweetwyrm', 'Sweetwyrm', 'tide', 'Dragon', 5, 2000, 4000, 'rare', [{ arch: 'maidwyrm' }, { kind: 'unit' }], '1 Maidwyrm unit + 1 unit', {
      ...mw(), text: 'Bond: 1 Maidwyrm unit + 1 unit.\nArrive: Summon 2 Sprout tokens.',
      fx: [arrive(function* (c) { yield* c.token('tok_sprout', 2); }, { cond: (c) => c.free(c.me) > 0 })],
      art: ['drake', pal('tide', { c: 0xff9fb8, c2: 0xffffff, a: 0xffe066, wings: true, size: 1.0 })],
    }),
    M('mw_lady', 'Lady of the Manor', 'tide', 'Dragon', 8, 2800, 6000, 'epic', { min: 2, some: (d) => d.arch === 'maidwyrm' }, {
      ...mw(), text: 'Stack: 2 or more units, including a Maidwyrm unit, with Tiers totalling 8.\nYour Maidwyrm units cannot be destroyed by battle (they hold on with 1 HP).',
      fx: [aura((s, src, t) => (mineUp(src, t) && isArch(t, 'maidwyrm') ? { battleSafe: true } : null))],
      art: ['drake', pal('tide', { c: 0x1d2030, c2: 0xd9a03c, a: 0xffffff, wings: true, crown: true, size: 1.35 })],
    }),
  ];
}

export const MD_A_SET = LIST.map((c) => ({ set: 'md', ...c }));

// ------------------------------------------------------------------ archetypes, decks and Solo paths
export const ARCHES_A = {
  wyrmlord: { name: 'Wyrmlord', el: 'ember', blurb: 'Dragon lords that summon themselves by banishing other dragons, and burn hotter in battle.' },
  pyreborn: { name: 'Pyreborn', el: 'ember', blurb: 'Fire serpents that rest in the back row and rise from it, and bury enemies there.' },
  rescue: { name: 'Rescue', el: 'ember', blurb: 'A rescue brigade that answers from the hand on your opponent\'s turn.' },
  lament: { name: 'Lament', el: 'tide', blurb: 'Sea mourners that Bond Summon the moment they are sent to the grave.' },
  fathom: { name: 'Fathom', el: 'tide', blurb: 'Ancient sea life that slips into banishment and comes back, guarded by Traps.' },
  maidwyrm: { name: 'Maidwyrm', el: 'tide', blurb: 'House maids who change into dragons at the end of every turn.' },
};

const N = (id, n) => [id, n];
export const DECKS_A = {
  wyrmlord: {
    name: 'Wyrmlord Ascendancy', mascot: 'wy_ashscale', blurb: 'Banish dragons to call down dragon lords, then burn through in battle.',
    main: [N('wy_ashscale', 3), N('wy_tidescale', 2), N('wy_hatchling', 3), N('wy_herald', 3), N('wy_battlefire', 3), N('wy_guard', 3), N('wy_scorch', 2), N('wy_call', 3), N('wy_roar', 3), N('wy_lair', 2), N('e_whelp', 3), N('n_wyrmling', 3), N('ht_ashwisp', 2), N('n_sinkhole', 2), N('n_secondwind', 3)],
    forge: [N('wy_linkfire', 2), N('wy_tenpai', 1), N('wy_sovereign', 1), N('n_construct', 1)],
    master: { name: 'Wyrmlord Dominion', extra: [N('ht_swarmscout', 1), N('ht_bell', 1)] },
  },
  pyreborn: {
    name: 'Pyreborn Rebirth', mascot: 'py_firebird', blurb: 'Units that rest in the back row rise again, and enemies get buried there.',
    main: [N('py_ash', 3), N('py_viper', 3), N('py_firebird', 3), N('py_garuda', 2), N('py_engraver', 2), N('py_coil', 2), N('py_imp', 3), N('py_call', 3), N('py_sanctum', 2), N('py_rebirth', 3), N('e_salamander', 3), N('e_whelp', 3), N('ht_lynx', 2), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_fox', 1)],
    forge: [N('py_salamandra', 2), N('py_serpent', 1), N('py_sovereign', 1), N('n_construct', 1)],
    master: { name: 'Pyreborn Inferno', extra: [N('ht_ashwisp', 1), N('fg_hostile', 1)] },
  },
  rescue: {
    name: 'Rescue Brigade', mascot: 'rs_ladder', blurb: 'Answer from the hand on their turn, then roll out the big rigs.',
    main: [N('rs_hydrant', 3), N('rs_turbine', 3), N('rs_firefighter', 3), N('rs_preventer', 1), N('rs_hound', 3), N('rs_airlifter', 2), N('rs_ladder', 3), N('rs_hq', 2), N('rs_call', 3), N('rs_fireline', 3), N('ht_fox', 2), N('n_squire', 3), N('ht_ashwisp', 2), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_fluff', 2)],
    forge: [N('rs_turbulence', 1), N('rs_captain', 1), N('rs_rig', 1), N('n_construct', 1)],
    master: { name: 'Rescue Strike Team', extra: [N('ht_bell', 1), N('ht_owl', 1)] },
  },
  lament: {
    name: 'Lament Tides', mascot: 'lm_mermaid', blurb: 'Fill the grave and Bond Summon the moment your mourners hit it.',
    main: [N('lm_mermaid', 3), N('lm_reino', 3), N('lm_scheiren', 3), N('lm_kelpie', 3), N('lm_tidewitch', 2), N('lm_wailer', 2), N('lm_ishana', 3), N('lm_sea', 2), N('lm_tear', 3), N('lm_cry', 2), N('t_crab', 3), N('t_scout', 3), N('ht_lantern', 2), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_hare', 1)],
    forge: [N('lm_kaleido', 1), N('lm_rulkallos', 1), N('lm_primeval', 2), N('n_construct', 1)],
    master: { name: 'Lament Requiem', extra: [N('ht_ashwisp', 1), N('fg_necrobond', 1)] },
  },
  fathom: {
    name: 'Fathom Depths', mascot: 'fa_leviathan', blurb: 'Slip into banishment and back, while your Traps punish every move.',
    main: [N('fa_ambulo', 3), N('fa_canadia', 3), N('fa_snopios', 3), N('fa_eel', 3), N('fa_anomalo', 1), N('fa_tistina', 3), N('fa_leviathan', 2), N('fa_frenzy', 3), N('fa_rift', 3), N('fa_current', 3), N('t_crab', 3), N('ht_diver', 2), N('n_sinkhole', 2), N('n_stonewall', 1), N('n_secondwind', 3), N('ht_hare', 2)],
    forge: [N('fa_cambrian', 2), N('fa_abyssal', 1), N('fa_trilobite', 1), N('n_construct', 1)],
    master: { name: 'Fathom Abyss', extra: [N('ht_trapeater', 1), N('ht_voidgate', 1)] },
  },
  maidwyrm: {
    name: 'Maidwyrm Manor', mascot: 'mw_chefdragon', blurb: 'Maids by day, dragons by night: they change at the end of every turn.',
    main: [N('mw_parlor', 3), N('mw_laundry', 3), N('mw_kitchen', 3), N('mw_parlordragon', 3), N('mw_chefdragon', 2), N('mw_nurse', 3), N('mw_housekeeper', 2), N('mw_tea', 3), N('mw_manor', 2), N('mw_welcome', 3), N('t_crab', 3), N('ht_hare', 2), N('n_sinkhole', 2), N('n_secondwind', 3), N('n_stonewall', 1), N('ht_fluff', 2)],
    forge: [N('mw_housedragon', 1), N('mw_sweetwyrm', 2), N('mw_lady', 1), N('n_construct', 1)],
    master: { name: 'Maidwyrm Grand Estate', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)], forge: [N('fg_tokentitan', 1)] },
  },
};

const L = (name, title, deck, level, crystals, cards, blurb) => ({ name, title, deck, level, crystals, cards, blurb });
export const SOLO_A = {
  wyrmlord: { name: 'The Ashen Aerie', mascot: 'wy_sovereign', stages: [
    L('Kira', 'Hatchery Keeper', 'starter', 'easy', 120, ['wy_hatchling'], 'Kira has never met an egg she would not keep warm.'),
    L('Brann', 'Wyrm Herald', 'starter', 'normal', 160, ['wy_herald'], 'He announces each dragon by name. Loudly.'),
    L('Valka', 'Dragon Rider', 'master', 'normal', 220, ['wy_tenpai'], 'Valka rides into battle and lets the dragon do the talking.'),
    L('Ignarax', 'Grand Wyrm Sovereign', 'master', 'hard', 400, ['wy_sovereign'], 'The oldest dragon on the grid. It remembers the first fire.'),
  ] },
  pyreborn: { name: 'The Cinder Shrine', mascot: 'py_sovereign', stages: [
    L('Sol', 'Ash Acolyte', 'starter', 'easy', 120, ['py_ash'], 'Sol sweeps the shrine ash into neat little piles.'),
    L('Vesk', 'Serpent Keeper', 'starter', 'normal', 160, ['py_viper'], 'Vesk keeps the shrine snakes fed and the visitors nervous.'),
    L('Karuna', 'Fiendsmith', 'master', 'normal', 220, ['py_engraver'], 'She engraves runes that wake things up. Usually on purpose.'),
    L('Garuda', 'Pyre King', 'master', 'hard', 400, ['py_sovereign'], 'Every time the Pyre King falls, the fire brings him back.'),
  ] },
  rescue: { name: 'Station Nine', mascot: 'rs_turbulence', stages: [
    L('Tobi', 'Cadet', 'starter', 'easy', 120, ['rs_hydrant'], 'Tobi polishes the hydrants and dreams of the big call.'),
    L('Rhea', 'Lieutenant', 'starter', 'normal', 160, ['rs_hound'], 'Rhea and her hound have answered a thousand alarms.'),
    L('Duke', 'Rig Driver', 'master', 'normal', 220, ['rs_captain'], 'Duke drives the mega rig. Traffic gets out of the way.'),
    L('ACE', 'Chief of Station Nine', 'master', 'hard', 400, ['rs_turbulence'], 'When ACE takes the call, the fire never stood a chance.'),
  ] },
  lament: { name: 'The Weeping Shoals', mascot: 'lm_kaleido', stages: [
    L('Mira', 'Shell Singer', 'starter', 'easy', 120, ['lm_kelpie'], 'Mira sings to the tide pools. Sometimes they sing back.'),
    L('Corrin', 'Reef Mourner', 'starter', 'normal', 160, ['lm_reino'], 'He keeps a candle lit for every ship the sea has taken.'),
    L('Ishana', 'Tomb Seer', 'master', 'normal', 220, ['lm_ishana'], 'Ishana reads the future in what the sea gives back.'),
    L('Kaleida', 'Heart of the Lament', 'master', 'hard', 400, ['lm_kaleido'], 'Every tear shed into the sea becomes part of her.'),
  ] },
  fathom: { name: 'The Sunken Strata', mascot: 'fa_abyssal', stages: [
    L('Pell', 'Fossil Hunter', 'starter', 'easy', 120, ['fa_ambulo'], 'Pell digs up fossils. Lately, they have been moving.'),
    L('Nerra', 'Deep Diver', 'starter', 'normal', 160, ['fa_tistina'], 'She swims below the light, where the old things still live.'),
    L('Cambor', 'Strata Warden', 'master', 'normal', 220, ['fa_cambrian'], 'Cambor guards layers of rock older than the grid.'),
    L('The Abyssal', 'First Life', 'master', 'hard', 400, ['fa_abyssal'], 'It was here before the sea. It will be here after.'),
  ] },
  maidwyrm: { name: 'The Seaside Manor', mascot: 'mw_housedragon', stages: [
    L('Lily', 'Parlor Maid', 'starter', 'easy', 120, ['mw_parlor'], 'Lily dusts the parlor and the parlor dusts back.'),
    L('Hestia', 'Head Cook', 'starter', 'normal', 160, ['mw_kitchen'], 'Her soup has stopped two wars and started one.'),
    L('Marlowe', 'Butler', 'master', 'normal', 220, ['mw_chefdragon'], 'Marlowe has never been seen to hurry. He is never late.'),
    L('Lady Seraphine', 'Lady of the Manor', 'master', 'hard', 400, ['mw_housedragon'], 'She has hosted every dragon of note. Some of them stayed.'),
  ] },
};
