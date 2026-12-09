// Aether: Nebula (star creatures that banish and grow from the void) and Mirage (illusions with Flash).
import {
  pal, arrive, fall, hit, act, cast, aura, flash, unitUp, mineUp, isEl, isArch, self,
  oppUnit, myUnit, oppBack, oppField, myGrave, attacker, summoned, U, M, B, S, T, searchFx, terrainFx,
  bounceWaste,
} from './cardkit.js';
import { archOffer, live } from './nxkit.js';

const aeth = (o = {}) => pal('aether', o);
const AETHER = (d) => d.el === 'aether';

export const AETHER_SET = [
  // ================================================================ aether: Nebula
  U('nb_mote', 'Stardust Mote', 'aether', 'Elemental', 1, 300, 750, 'common', {
    arch: 'nebula', value: 0.4, text: 'Fall: Banish up to 2 cards from your opponent\'s grave.',
    fx: [fall(function* (c) { const g = c.grave(c.opp); if (!g.length) return; const picks = yield* c.choose(g, { min: 1, max: 2, prompt: 'Banish up to 2 cards from their grave', ai: 'best' }); yield* c.banish(picks); }, { cond: (c) => c.grave(c.opp).length > 0 })],
    art: ['orb', aeth({ kind: 'star', size: 0.55 })],
  }),
  U('nb_star', 'Fallen Star Sprite', 'aether', 'Fairy', 2, 800, 2000, 'common', {
    arch: 'nebula', value: 0.3, text: 'Fall: Return 1 of your banished units to your hand.',
    fx: [fall(function* (c) { yield* c.returnBanished({ kind: 'unit' }); }, { cond: (c) => c.banished(c.me, { kind: 'unit' }).length > 0 })],
    art: ['spirit', aeth({ c: 0xffd6f4, c2: 0xff7ad9, a: 0xffffff })],
  }),
  U('nb_seer', 'Orbit Seer', 'aether', 'Mage', 3, 1100, 2750, 'common', {
    arch: 'nebula', text: 'Arrive: Banish 1 card from your grave; if you do, draw 1 card.',
    fx: [arrive(function* (c) {
      const [u] = yield* c.choose(c.grave(c.me), { prompt: 'Banish 1 card from your grave', ai: 'low' });
      if (u == null) return;
      yield* c.banish(u);
      yield* c.draw(1);
    }, { cond: (c) => c.grave(c.me).length > 0 })],
    art: ['mage', { c: 0x3a1f5f, c2: 0xff7ad9, c3: 0xf2d0e8, a: 0x9ff7ff, hat: 'point', staff: true }],
  }),
  U('nb_drifter', 'Quasar Drifter', 'aether', 'Elemental', 3, 1400, 2250, 'common', {
    arch: 'nebula', text: 'Arrive: Banish up to 2 cards from your opponent\'s grave.\nWhen this deals battle damage to your opponent: draw 1 card.',
    fx: [
      arrive(function* (c) { const g = c.grave(c.opp).filter((u) => c.canBanish(u)); yield* c.banish(yield* c.choose(g, { min: 1, max: 2, ai: 'best', prompt: 'Banish up to 2 cards from their grave' })); }, { cond: (c) => c.grave(c.opp).some((u) => c.canBanish(u)) }),
      hit(function* (c) { yield* c.draw(1); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid }),
    ],
    art: ['orb', aeth({ kind: 'comet', size: 0.8 })],
  }),
  U('nb_gazer', 'Void Gazer', 'aether', 'Aberration', 4, 1600, 3000, 'common', {
    arch: 'nebula', text: 'Gains 100 ATK for each of your banished cards (up to 1000).',
    fx: [aura((s, src, t) => (self(src, t) && s.players[t.side].banished.length ? { atk: Math.min(1000, 100 * s.players[t.side].banished.length) } : null))],
    art: ['orb', aeth({ c: 0x3a1f5f, c2: 0x1a0f2f, a: 0xff7ad9, kind: 'eye', size: 0.95 })],
  }),
  U('nb_comet', 'Comet Strider', 'aether', 'Elemental', 4, 1900, 1500, 'common', {
    arch: 'nebula', text: 'Arrive: Banish 1 card from your grave; if you do, destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) {
      const [u] = yield* c.choose(c.grave(c.me).filter((x) => c.canBanish(x)), { prompt: 'Banish 1 card from your grave', ai: 'low' });
      if (u == null) return;
      yield* c.banish(u);
      const [b] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' });
      if (b != null) yield* c.destroy(b);
    }, { cond: (c) => c.grave(c.me).some((x) => c.canBanish(x)) && c.backs(c.opp).length > 0 })],
    art: ['knight', { c: 0x3a1f5f, c2: 0xff7ad9, c3: 0x9ff7ff, a: 0xffffff, weapon: 'spear', helm: 'halo', crystal: true }],
  }),
  U('nb_warden', 'Star-Gate Warden', 'aether', 'Construct', 4, 1300, 4500, 'rare', {
    arch: 'nebula', text: 'Act (once per turn): Banish 1 Nebula unit from your grave; add 1 Nebula card from your deck to your hand.',
    fx: [act(function* (c) { yield* c.search({ arch: 'nebula' }); }, { cost: { banish: { count: 1, filter: { kind: 'unit', arch: 'nebula' } } }, cond: (c) => c.deck(c.me, { arch: 'nebula' }).length > 0 })],
    art: ['tower', aeth({ c: 0x6a5f80, c2: 0x3a1f5f, a: 0xff7ad9, portal: true })],
  }),
  U('nb_witch', 'Astral Witch', 'aether', 'Mage', 4, 1500, 3500, 'rare', {
    arch: 'nebula', text: 'Act (once per turn): Banish 2 cards from your grave; banish 1 card your opponent controls.',
    fx: [act(function* (c) { yield* c.banish(c.targets); }, { cost: { banish: { count: 2 } }, target: oppField() })],
    art: ['mage', { c: 0x1a0f2f, c2: 0xff7ad9, c3: 0xf2d0e8, a: 0x9ff7ff, hat: 'point', staff: true, lantern: true }],
  }),
  U('nb_well', 'Gravity Well Golem', 'aether', 'Golem', 5, 1800, 5500, 'rare', {
    arch: 'nebula', kw: ['guard'], text: 'Guard.\nArrive: Banish 1 unit from each player\'s grave.',
    fx: [arrive(function* (c) {
      for (const p of [c.opp, c.me]) {
        const [u] = yield* c.choose(c.grave(p, { kind: 'unit' }), { prompt: p === c.me ? 'Banish 1 unit from your grave' : 'Banish 1 unit from their grave', ai: p === c.me ? 'low' : 'best' });
        if (u != null) yield* c.banish(u);
      }
    })],
    art: ['golem', aeth({ c: 0x3a1f5f, c2: 0x1a0f2f, c3: 0xff7ad9, crystals: true, size: 1.1 })],
  }),
  U('nb_walker', 'Event Horizon Walker', 'aether', 'Aberration', 6, 2300, 4750, 'rare', {
    arch: 'nebula', text: 'Arrive: Banish 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.banish(c.targets); }, { target: oppBack() })],
    art: ['imp', aeth({ c: 0x1a0f2f, c2: 0x3a1f5f, c3: 0xff7ad9, wings: true, horns: true, size: 1.1 })],
  }),
  U('nb_wyrm', 'Nebula Wyrm', 'aether', 'Dragon', 7, 2700, 5750, 'epic', {
    arch: 'nebula', offer: archOffer('nebula'), text: 'If you control a Nebula unit, this needs only 1 offering.\nArrive: Banish up to 3 cards from your opponent\'s grave; this unit gains 300 ATK for each.',
    fx: [arrive(function* (c) {
      const picks = yield* c.choose(c.grave(c.opp), { min: 1, max: 3, prompt: 'Banish up to 3 cards from their grave', ai: 'best' });
      const gone = picks.length;
      yield* c.banish(picks);
      if (gone) yield* c.buff(c.uid, 300 * gone, 0, { perm: true });
    }, { cond: (c) => c.grave(c.opp).length > 0 })],
    art: ['drake', aeth({ c: 0x3a1f5f, c2: 0x1a0f2f, c3: 0xff7ad9, a: 0x9ff7ff, wings: true, horns: true, neck: 2, size: 1.3 })],
  }),
  U('nb_astraeon', 'Astraeon, the Singularity', 'aether', 'Aberration', 8, 3000, 7500, 'legendary', {
    arch: 'nebula', limit: 1, kw: ['ward'], text: 'Ward.\nArrive: Banish every card in your opponent\'s grave; this unit gains 100 ATK for each.',
    fx: [arrive(function* (c) { const g = c.grave(c.opp); yield* c.banish(g); if (g.length) yield* c.buff(c.uid, 100 * g.length, 0, { perm: true }); }, { cond: (c) => c.grave(c.opp).length > 0 })],
    art: ['orb', aeth({ c: 0x1a0f2f, c2: 0x0a0618, a: 0xff7ad9, kind: 'singularity', size: 1.45 })],
  }),
  S('nb_portal', 'Star Portal', 'normal', 'rare', {
    arch: 'nebula', text: 'Add 1 Nebula unit from your deck to your hand.',
    fx: [searchFx({ kind: 'unit', arch: 'nebula' })],
    art: ['icon', { i: 'portal', c: 0xff7ad9, c2: 0x3a1f5f, a: 0x9ff7ff }],
  }),
  S('nb_rift', 'Cosmic Rift', 'terrain', 'rare', {
    arch: 'nebula', theme: 'cosmos', text: 'All Aether units gain 300 ATK and 250 HP.',
    fx: terrainFx((s, src, t) => (unitUp(t) && isEl(t, 'aether') ? { atk: 300, hp: 250 } : null)),
    art: ['icon', { i: 'orbit', c: 0xff7ad9, c2: 0x3a1f5f, a: 0xffffff }],
  }),
  S('nb_supernova', 'Supernova', 'normal', 'epic', {
    arch: 'nebula', limit: 1, text: 'Banish 1 card your opponent controls.',
    fx: [cast(function* (c) { yield* c.banish(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['icon', { i: 'star', c: 0xffffff, c2: 0xff7ad9, a: 0x9ff7ff }],
  }),
  S('nb_recall', 'Recall the Stars', 'quick', 'common', {
    arch: 'nebula', text: 'Return 1 of your banished units to your hand.',
    fx: [cast(function* (c) { yield* c.returnBanished({ kind: 'unit' }); }, { cond: (c) => c.banished(c.me, { kind: 'unit' }).length > 0 })],
    art: ['icon', { i: 'comet', c: 0x9ff7ff, c2: 0xff7ad9, a: 0xffffff }],
  }),
  T('nb_lock', 'Gravity Lock', 'normal', 'common', {
    arch: 'nebula', text: 'When an opponent\'s unit declares an attack: banish 2 cards from your grave to negate the attack.',
    fx: [cast(function* (c) { c.negateAttack(); }, { when: 'attack', cost: { banish: { count: 2 } } })],
    art: ['icon', { i: 'orbit', c: 0x6a5f80, c2: 0x1a0f2f, a: 0xff7ad9, lock: true }],
  }),
  T('nb_fold', 'Dimensional Fold', 'normal', 'epic', {
    arch: 'nebula', text: 'When your opponent summons a unit with 2000 or more ATK: banish it.',
    fx: [cast(function* (c) { const u = summoned(c); if (u != null && c.onField(u)) yield* c.banish(u); }, {
      when: 'summon', cond: (c) => { const u = summoned(c); return u != null && c.onField(u) && c.faceUp(u) && c.atk(u) >= 2000; },
    })],
    art: ['icon', { i: 'portal', c: 0x9ff7ff, c2: 0x1a0f2f, a: 0xff7ad9 }],
  }),
  M('nb_constellation', 'Constellation Monolith', 'aether', 'Construct', 7, 2500, 6250, 'epic', { min: 2, some: AETHER }, {
    arch: 'nebula', text: 'Stack: 2 or more units, including an Aether unit, with Tiers totalling 7.\nArrive: Banish 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.banish(c.targets); }, { target: oppField() })],
    art: ['tower', aeth({ c: 0x3a1f5f, c2: 0x1a0f2f, a: 0xff7ad9, stars: true, size: 1.25 })],
  }),
  B('nb_leviathan', 'Starborn Leviathan', 'aether', 'Serpent', 9, 3100, 7000, 'legendary', [{ arch: 'nebula' }, { el: 'aether' }, { kind: 'unit', fn: (s, u, card, d) => d.atk >= 2000 }], '1 Nebula unit + 1 Aether unit + 1 unit with 2000 or more ATK', {
    arch: 'nebula', text: 'Bond: 1 Nebula unit + 1 Aether unit + 1 unit with 2000 or more ATK.\nArrive: Banish all Spell and Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.banish(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['serpent', aeth({ c: 0x3a1f5f, c2: 0x1a0f2f, c3: 0xff7ad9, a: 0x9ff7ff, fins: true, crown: true, coils: 3, size: 1.55 })],
  }),

  // ================================================================ aether: Mirage
  U('mg_haze', 'Haze Wisp', 'aether', 'Spirit', 1, 300, 750, 'common', {
    arch: 'mirage', text: 'Flash: When your opponent summons a unit: it loses 800 ATK until the end of this turn.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (u != null && c.onField(u)) yield* c.buff(u, -800, 0); }, { cond: (c) => { const u = summoned(c); return u != null && c.onField(u) && c.faceUp(u); } })],
    art: ['spirit', aeth({ c: 0xd8c8f0, c2: 0x8f7ab0, a: 0xffd6f4 })],
  }),
  U('mg_echo', 'Echo Sprite', 'aether', 'Fairy', 2, 600, 1500, 'common', {
    arch: 'mirage', text: 'Flash: When your opponent activates a Spell card: draw 2 cards.',
    fx: [flash('spell', function* (c) { yield* c.draw(2); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['spirit', aeth({ c: 0xffd6f4, c2: 0xff7ad9, a: 0x9ff7ff })],
  }),
  U('mg_jester', 'Smirking Jester', 'aether', 'Fiend', 2, 900, 1000, 'common', {
    arch: 'mirage', value: 0.3, text: 'Fall: Return 1 Mirage unit from your grave to your hand, other than Smirking Jester.',
    fx: [fall(function* (c) { yield* c.recover({ kind: 'unit', arch: 'mirage', notId: 'mg_jester' }); })],
    art: ['imp', aeth({ c: 0xff7ad9, c2: 0x3a1f5f, a: 0xffe066, size: 0.75, crown: true })],
  }),
  U('mg_veilweaver', 'Veilweaver', 'aether', 'Mage', 3, 1000, 3000, 'common', {
    arch: 'mirage', text: 'Flash: When an opponent\'s unit declares an attack: negate the attack.',
    fx: [flash('attack', function* (c) { c.negateAttack(); })],
    art: ['mage', { c: 0x8f7ab0, c2: 0xffd6f4, c3: 0xf2d0e8, a: 0xff7ad9, hat: 'hood', lantern: true }],
  }),
  U('mg_dancer', 'Masquerade Dancer', 'aether', 'Warrior', 3, 1300, 2250, 'common', {
    arch: 'mirage', text: 'Arrive: Add 1 Mirage unit with Tier 3 or lower from your deck to your hand, other than Masquerade Dancer. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'unit', arch: 'mirage', maxTier: 3, notId: 'mg_dancer' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'mirage', maxTier: 3, notId: 'mg_dancer' }).length > 0 })],
    art: ['knight', { c: 0xff7ad9, c2: 0x3a1f5f, c3: 0xf2d0b0, a: 0xffe066, weapon: 'sword', helm: 'none', head: 'mask', cape: 0x3a1f5f }],
  }),
  U('mg_specter', 'Smoke Specter', 'aether', 'Spirit', 4, 1800, 1500, 'common', {
    arch: 'mirage', kw: ['veil'], text: 'Veil.\nFlash: When an opponent\'s unit declares an attack: return that unit to the hand.',
    fx: [flash('attack', function* (c) { const a = attacker(c); if (live(c, a)) yield* c.bounce(a); })],
    art: ['spirit', { c: 0x9aa3b5, c2: 0x5a6272, a: 0xff7ad9 }],
  }),
  U('mg_trickster', 'Glint Trickster', 'aether', 'Fiend', 4, 1600, 2500, 'rare', {
    arch: 'mirage', text: 'Flash: When your opponent activates a card or effect: destroy 1 Spell or Trap card they control.',
    fx: [flash('activate', function* (c) { yield* c.destroy(c.targets); }, { target: oppBack() })],
    art: ['imp', aeth({ c: 0x3a1f5f, c2: 0x1a0f2f, c3: 0xff7ad9, a: 0x9ff7ff, size: 0.95 })],
  }),
  U('mg_doppel', 'Doppelganger', 'aether', 'Shapeshifter', 4, 1500, 3750, 'rare', {
    arch: 'mirage', text: 'Arrive: Target 1 face-up unit your opponent controls; this unit\'s ATK becomes equal to that unit\'s ATK.',
    fx: [arrive(function* (c) { if (c.target == null) return; const gap = c.atk(c.target) - c.atk(c.uid); if (gap) yield* c.buff(c.uid, gap, 0, { perm: true }); }, { target: oppUnit({ filter: { faceUp: true } }) })],
    art: ['knight', { c: 0xc9d3e0, c2: 0x8f7ab0, c3: 0xdcd0ee, a: 0xff7ad9, weapon: 'none', head: 'mask', helm: 'none' }],
  }),
  U('mg_afterimage', 'Afterimage', 'aether', 'Spirit', 4, 1400, 3500, 'rare', {
    arch: 'mirage', text: 'Flash: When an opponent\'s unit declares an attack: summon 1 Mirage unit from your grave.',
    fx: [flash('attack', function* (c) { if (c.target != null) yield* c.summon(c.target); }, { target: myGrave({ kind: 'unit', arch: 'mirage' }), cond: (c) => c.free(c.me) > 0 })],
    art: ['spirit', aeth({ c: 0xffd6f4, c2: 0x8f7ab0, a: 0xffffff, twin: true })],
  }),
  U('mg_illusionist', 'Grand Illusionist', 'aether', 'Mage', 5, 2100, 4000, 'rare', {
    arch: 'mirage', text: 'Act (once per turn): Return 1 other Mirage unit you control to your hand; return 1 unit your opponent controls to the hand.',
    fx: [act(function* (c) {
      const mine = c.units(c.me, { arch: 'mirage', faceUp: true }).filter((u) => u !== c.uid);
      const [m] = yield* c.choose(mine, { prompt: 'Return which of your Mirage units?', ai: 'low' });
      if (m == null) return;
      yield* c.bounce(m);
      yield* c.bounce(c.targets);
    }, { target: oppUnit(), cond: (c) => c.units(c.me, { arch: 'mirage', faceUp: true }).some((u) => u !== c.uid) })],
    art: ['mage', { c: 0x3a1f5f, c2: 0xff7ad9, c3: 0xf2d0b0, a: 0xffe066, hat: 'top', staff: true }],
  }),
  U('mg_dragon', 'Phantasmal Dragon', 'aether', 'Dragon', 7, 2600, 5000, 'epic', {
    arch: 'mirage', kw: ['veil'], text: 'Veil.\nFlash: When your opponent summons a unit: destroy that unit.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (u != null && c.onField(u)) yield* c.destroy(u); }, { cond: (c) => { const u = summoned(c); return u != null && c.onField(u); } })],
    art: ['drake', aeth({ c: 0xd8c8f0, c2: 0x8f7ab0, c3: 0xffd6f4, a: 0xff7ad9, wings: true, horns: true, size: 1.3 })],
  }),
  U('mg_oneira', 'Oneira, Mirage Sovereign', 'aether', 'Fairy', 8, 2800, 6250, 'legendary', {
    arch: 'mirage', limit: 1, kw: ['ward'], text: 'Ward.\nFlash: When an opponent\'s unit declares an attack: destroy all units your opponent controls.',
    fx: [flash('attack', function* (c) { yield* c.destroy(c.units(c.opp)); })],
    art: ['knight', { c: 0xffd6f4, c2: 0xff7ad9, c3: 0xf2e0d8, a: 0x9ff7ff, weapon: 'staff', helm: 'halo', wings: true, crystal: true, cape: 0x8f7ab0, size: 1.4 }],
  }),
  S('mg_smoke', 'Smoke and Mirrors', 'normal', 'common', {
    arch: 'mirage', text: 'Add 1 Mirage unit from your deck to your hand, then discard 1 card.',
    fx: [cast(function* (c) { yield* c.search({ kind: 'unit', arch: 'mirage' }); yield* c.discard(c.me, 1); }, { cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'mirage' }).length > 0 })],
    art: ['icon', { i: 'mask', c: 0xffd6f4, c2: 0x3a1f5f, a: 0xff7ad9 }],
  }),
  S('mg_curtain', 'Velvet Curtain', 'terrain', 'rare', {
    arch: 'mirage', theme: 'cosmos', text: 'All Aether units gain 200 ATK and 500 HP.',
    fx: terrainFx((s, src, t) => (unitUp(t) && isEl(t, 'aether') ? { atk: 200, hp: 500 } : null)),
    art: ['icon', { i: 'curtain', c: 0xc8325a, c2: 0x6a1f3a, a: 0xffe066 }],
  }),
  S('mg_sleight', 'Sleight of Hand', 'quick', 'rare', {
    arch: 'mirage', text: 'Return 1 unit you control to your hand, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.bounce(c.targets); yield* c.draw(1); }, { target: myUnit() })],
    art: ['icon', { i: 'hand', c: 0xffd6f4, c2: 0x8f7ab0, a: 0xff7ad9 }],
  }),
  S('mg_vanish', 'Vanishing Act', 'quick', 'common', {
    arch: 'mirage', text: 'Target 1 face-up Mirage unit you control: return it to your hand, then return 1 card your opponent controls to the hand.',
    fx: [cast(function* (c) {
      if (c.target == null) return;
      yield* c.bounce(c.target);
      const [b] = yield* c.choose([...c.units(c.opp), ...c.backs(c.opp)], { kind: 'target', prompt: 'Return 1 of their cards to the hand', ai: 'high' });
      if (b != null) yield* c.bounce(b);
    }, { target: myUnit({ filter: { faceUp: true, arch: 'mirage' } }) })],
    art: ['icon', { i: 'smoke', c: 0xd8c8f0, c2: 0x8f7ab0, a: 0xff7ad9 }],
  }),
  T('mg_floor', 'Trapdoor Stage', 'normal', 'common', {
    arch: 'mirage', text: 'When an opponent\'s unit declares an attack: negate the attack, then add 1 Mirage unit from your deck to your hand.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.search({ kind: 'unit', arch: 'mirage' }); }, { when: 'attack' })],
    art: ['icon', { i: 'trapdoor', c: 0x9a6a3c, c2: 0x3a1f5f, a: 0xff7ad9 }],
  }),
  T('mg_gate', 'Looking-Glass Gate', 'normal', 'rare', {
    arch: 'mirage', text: 'When your opponent summons a unit: return it to the hand.',
    fx: [cast(function* (c) { const u = summoned(c); if (u != null && c.onField(u)) yield* c.bounce(u); }, { when: 'summon', aiValue: bounceWaste, cond: (c) => { const u = summoned(c); return u != null && c.onField(u); } })],
    art: ['icon', { i: 'mirror', c: 0xffd6f4, c2: 0x8f7ab0, a: 0xffffff }],
  }),
  M('mg_hall', 'Hall of Mirrors', 'aether', 'Construct', 6, 2200, 5500, 'epic', { min: 2, some: AETHER }, {
    arch: 'mirage', kw: ['veil'], text: 'Stack: 2 or more units, including an Aether unit, with Tiers totalling 6.\nVeil.\nArrive: Draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['tower', aeth({ c: 0xd8c8f0, c2: 0x8f7ab0, a: 0xffffff, mirrors: true, size: 1.2 })],
  }),
  B('mg_chimera', 'Kaleidoscope Chimera', 'aether', 'Beast', 8, 2800, 6500, 'legendary', [{ arch: 'mirage' }, { arch: 'mirage' }], '2 Mirage units', {
    arch: 'mirage', kw: ['twin', 'veil'], text: 'Bond: 2 Mirage units.\nTwin. Veil.\nArrive: Return up to 2 cards your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: { side: 'opp', zone: 'field', count: 2, min: 1 } })],
    art: ['beast', { c: 0xff7ad9, c2: 0x3a1f5f, c3: 0x9ff7ff, a: 0xffe066, ears: 'point', tail: 'bushy', size: 1.4, bulk: 1, horns: true, wings: true }],
  }),
];
