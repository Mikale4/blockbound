// New neutral staples (Flash, Freeze, Banish, Bond and Ascend for every deck) and new cards for
// the first six archetypes.
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, flash, unitUp, mineUp, isEl, self,
  oppUnit, myUnit, anyUnit, oppBack, oppField, myGrave, attacker, summoned, bounceWaste, U, M, B, S, T, equipFx, leave
} from './cardkit.js';

export const SUPPORT_SET = [
  // ================================================================ neutral units
  U('n_nullwisp', 'Null Wisp', 'aether', 'Spirit', 1, 300, 750, 'epic', {
    limit: 2, text: 'Flash: When your opponent activates a Spell card: negate the activation.',
    fx: [flash('spell', function* (c) { c.negateLink(c.eventLink()); })],
    art: ['spirit', { c: 0x2b2f3a, c2: 0x9b4dff, a: 0xff4fd8 }],
  }),
  U('n_stallmote', 'Stall Mote', 'lumen', 'Spirit', 2, 400, 1500, 'rare', {
    text: 'Flash: When an opponent\'s unit declares an attack: negate the attack, then end the Battle Phase.',
    fx: [flash('attack', function* (c) { c.negateAttack(true); })],
    art: ['orb', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, kind: 'crystal', size: 0.6 }],
  }),
  U('n_herald', 'Ashen Herald', 'umbra', 'Fiend', 3, 1000, 2500, 'rare', {
    text: 'Flash: When your opponent summons a unit: Freeze it.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (u != null && c.onField(u)) yield* c.freeze(u); }, { cond: (c) => { const u = summoned(c); return u != null && c.onField(u); } })],
    art: ['imp', { c: 0x5f645e, c2: 0x2b2f3a, c3: 0xc9c3b5, a: 0x7fe9ff, size: 0.85 }],
  }),
  U('n_gridscout', 'Grid Scout', 'stone', 'Warrior', 2, 800, 1500, 'common', {
    text: 'Arrive: Draw 1 card, then put 1 card from your hand on the bottom of your deck.',
    fx: [arrive(function* (c) {
      yield* c.draw(1);
      const [u] = yield* c.choose(c.hand(c.me), { prompt: 'Put 1 card on the bottom of your deck', ai: 'low' });
      if (u != null) yield* c.toDeckBottom(u);
    }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['knight', { c: 0x8f958c, c2: 0x5a6272, c3: 0xf2c9a0, a: 0x7cf0ff, weapon: 'spear', helm: 'hood', hair: 0x6e4a28 }],
  }),
  U('n_charger', 'Static Charger', 'volt', 'Machine', 3, 1100, 2250, 'common', {
    text: 'Arrive: Put 2 Charge on 1 other unit you control.',
    fx: [arrive(function* (c) { yield* c.addCharge(c.targets, 2); }, { target: myUnit({ filter: { faceUp: true } }) })],
    art: ['bot', { c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a, type: 'battery', size: 0.8 }],
  }),
  U('n_merchant', 'Wandering Merchant', 'lumen', 'Warrior', 3, 1000, 2500, 'common', {
    text: 'Arrive: You may discard 1 card; if you do, draw 2 cards.',
    fx: [arrive(function* (c) { const d = yield* c.discard(c.me, 1); if (d.length) yield* c.draw(2); }, { optional: true, cond: (c) => c.hand(c.me).length > 0 && c.deck(c.me).length >= 2 })],
    art: ['mage', { c: 0x9a6a3c, c2: 0x5fa03e, c3: 0xf2c9a0, a: 0xffe066, hat: 'top', lantern: true }],
  }),
  U('n_guardsman', 'Veteran Guardsman', 'lumen', 'Warrior', 4, 1500, 4250, 'common', {
    kw: ['sturdy'], text: 'Sturdy.',
    flavor: 'Forty years on the same gate. The gate has never opened.',
    art: ['knight', { c: 0x9aa3b5, c2: 0x5a6272, c3: 0xe8c8a8, a: 0xf2c14e, weapon: 'spear', shield: true, helm: 'visor', hair: 0xc9c3b5 }],
  }),
  U('n_ascendant', 'Ironclad Ascendant', 'lumen', 'Warrior', 5, 1900, 5250, 'rare', {
    ascend: { kin: 'Warrior', minTier: 4, maxTier: 4 },
    text: 'Ascend: from a face-up Tier 4 Warrior.\nArrive: If this was Ascend Summoned, draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.how(c.uid) === 'ascend' })],
    art: ['knight', { c: 0x6f7c99, c2: 0xd9a03c, c3: 0xe8c8a8, a: 0x8ff3ff, weapon: 'hammer', shield: true, helm: 'plume', cape: 0x2f5fa8, size: 1.1 }],
  }),

  // ================================================================ neutral spells
  S('n_frostray', 'Frost Ray', 'normal', 'common', {
    text: 'Freeze up to 2 units your opponent controls.',
    fx: [cast(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['icon', { i: 'snowflake', c: 0x9fe3ff, c2: 0x2f7fd8, a: 0xffffff }],
  }),
  S('n_exile', 'Exile Seal', 'normal', 'epic', {
    limit: 1, text: 'Banish 1 unit on the field.',
    fx: [cast(function* (c) { yield* c.banish(c.targets); }, { target: anyUnit() })],
    art: ['icon', { i: 'seal', c: 0x9b4dff, c2: 0x2b2f3a, a: 0xff4fd8 }],
  }),
  S('n_leechfang', 'Leech Fang', 'equip', 'common', {
    text: 'Equip to a unit you control. It gains 300 ATK and Drain.',
    fx: equipFx(() => ({ atk: 300, kw: ['drain'] })),
    art: ['icon', { i: 'fang', c: 0xfff6e0, c2: 0x6a1f2a, a: 0xff4f6a }],
  }),
  S('n_retreat', 'Tactical Retreat', 'quick', 'common', {
    text: 'Return 1 unit you control to your hand, then gain 500 LP.',
    fx: [cast(function* (c) { yield* c.bounce(c.targets); yield* c.heal(c.me, 500); }, { target: myUnit() })],
    art: ['icon', { i: 'banner', c: 0x4f7fd0, c2: 0x9a6a3c, a: 0xffffff }],
  }),
  S('n_gravedig', 'Grave Digger', 'normal', 'common', {
    text: 'Add 1 unit from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.recover({ kind: 'unit' }); }, { cond: (c) => c.grave(c.me, { kind: 'unit' }).length > 0 })],
    art: ['icon', { i: 'shovel', c: 0x9aa3b5, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  S('n_skycleanse', 'Sky Cleanse', 'normal', 'epic', {
    limit: 1, text: 'Destroy all other Spell and Trap cards on the field.',
    fx: [cast(function* (c) { yield* c.destroy([...c.backs(c.me), ...c.backs(c.opp)].filter((u) => u !== c.uid)); }, { cond: (c) => [...c.backs(c.me), ...c.backs(c.opp)].some((u) => u !== c.uid) })],
    art: ['icon', { i: 'cloud', c: 0xffffff, c2: 0x8fb8d8, a: 0xffe066, sun: true }],
  }),
  S('n_kinship', 'Kinship Rite', 'normal', 'rare', {
    value: 0.3, text: 'Bond Summon 1 Bond unit from your Forge, using units from your field and/or grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: true }); }, { cond: (c) => c.canBondFromForge(true) })],
    art: ['icon', { i: 'rings', c: 0xf2c14e, c2: 0xb98a22, a: 0x8ff3ff }],
  }),
  S('n_crown', 'Champion\'s Crown', 'equip', 'epic', {
    text: 'Equip to a unit you control. It gains 1000 ATK and Ward.',
    fx: equipFx(() => ({ atk: 1000, kw: ['ward'] })),
    art: ['icon', { i: 'crown', c: 0xf2c14e, c2: 0xb98a22, a: 0xff5d73 }],
  }),

  // ================================================================ neutral traps
  T('n_coldsnap', 'Cold Snap', 'normal', 'rare', {
    text: 'When an opponent\'s unit declares an attack: Freeze all units your opponent controls.',
    fx: [cast(function* (c) { yield* c.freeze(c.units(c.opp)); }, { when: 'attack' })],
    art: ['icon', { i: 'snowflake', c: 0xffffff, c2: 0x5fa8cf, a: 0x7fe9ff, burst: true }],
  }),
  T('n_siphon', 'Life Siphon', 'normal', 'rare', {
    text: 'When an opponent\'s unit declares an attack: gain LP equal to its ATK.',
    fx: [cast(function* (c) { const a = attacker(c); if (a != null && c.onField(a)) yield* c.heal(c.me, c.atk(a)); }, { when: 'attack' })],
    art: ['icon', { i: 'drop', c: 0x6fe08a, c2: 0x2f6a2a, a: 0xffffff }],
  }),
  T('n_voidsnare', 'Void Snare', 'normal', 'rare', {
    text: 'When an opponent\'s unit with 1500 or less ATK declares an attack: banish it.',
    fx: [cast(function* (c) { const a = attacker(c); if (a != null && c.onField(a)) { c.negateAttack(); yield* c.banish(a); } }, {
      when: 'attack', cond: (c) => { const a = attacker(c); return a != null && c.onField(a) && c.atk(a) <= 1500; },
    })],
    art: ['icon', { i: 'portal', c: 0x2b2f3a, c2: 0x9b4dff, a: 0xff4fd8 }],
  }),

  // ================================================================ neutral Forge
  M('n_cobble', 'Cobblestack', 'stone', 'Golem', 3, 1400, 3500, 'common', { min: 2, max: 2 }, {
    text: 'Stack: 2 units with Tiers totalling 3.\nArrive: Draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['golem', pal('stone', { c: 0xb7b0a0, round: true, size: 0.85 })],
  }),
  B('n_chimera', 'Chimera of the Grid', 'aether', 'Beast', 7, 2600, 5500, 'epic', [{ kind: 'unit' }, { kind: 'unit' }], '2 units with different Elements', {
    bondCheck: (s, set) => new Set(set.map((u) => CARDS[s.cards[u].id].el)).size === set.length,
    text: 'Bond: 2 units with different Elements.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppField() })],
    art: ['beast', { c: 0xb05be6, c2: 0x5a3d8f, c3: 0xffe066, a: 0x7fe9ff, ears: 'point', tail: 'bushy', size: 1.3, bulk: 1, horns: true, wings: true }],
  }),

  // ================================================================ generic Monoliths
  // Any units can stack into these: only the Tiers have to add up.
  M('n_totem', 'Twinstone Totem', 'stone', 'Construct', 2, 900, 2750, 'common', { min: 2, max: 2 }, {
    text: 'Stack: 2 units with Tiers totalling 2.\nArrive: Gain 500 LP.',
    fx: [arrive(function* (c) { yield* c.heal(c.me, 500); })],
    art: ['tower', pal('stone', { c: 0xb7b0a0, c2: 0x6b6a62, a: 0x7cf0ff, size: 0.7 })],
  }),
  M('n_gravelsquire', 'Gravel Squire', 'stone', 'Warrior', 3, 1300, 3000, 'common', { min: 2, max: 2 }, {
    text: 'Stack: 2 units with Tiers totalling 3.\nOnce per turn, when this deals battle damage to your opponent: draw 1 card.',
    fx: [{ kind: 'hit', once: true, run: function* (c) { yield* c.draw(1); } }],
    art: ['knight', { c: 0x8f958c, c2: 0x5f645e, c3: 0xc9c3b5, a: 0x7cf0ff, weapon: 'axe', helm: 'visor', crystal: true, size: 0.9 }],
  }),
  M('n_waystone', 'Waystone Sentinel', 'stone', 'Golem', 4, 1500, 5250, 'rare', { min: 2 }, {
    kw: ['guard'], text: 'Stack: 2 or more units with Tiers totalling 4.\nGuard.\nArrive: Draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['golem', { c: 0x9aa3a8, c2: 0x5f645e, c3: 0xc9c3b5, a: 0x8ff3ff, crystals: true, windows: true, size: 1.05 }],
  }),
  M('n_megalith', 'Mossy Megalith', 'grove', 'Plant', 5, 1700, 5750, 'common', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 5.\nAt the start of your turn: gain 300 LP.',
    fx: [{ kind: 'turnStart', run: function* (c) { yield* c.heal(c.me, 300); } }],
    art: ['tower', { c: 0x8f958c, c2: 0x4f6a3e, a: 0x8ee66a, coral: true, size: 1.05 }],
  }),
  M('n_gridwarden', 'Grid Warden Monolith', 'lumen', 'Construct', 5, 2100, 4750, 'rare', { min: 2 }, {
    kw: ['pierce'], text: 'Stack: 2 or more units with Tiers totalling 5.\nPierce.',
    art: ['tower', pal('lumen', { c: 0xe9e4d4, c2: 0x9aa3b5, a: 0x8ff3ff, bells: true, size: 1.1 })],
  }),
  M('n_prismforge', 'Prismforge Golem', 'stone', 'Golem', 5, 2000, 5000, 'epic', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 5.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppBack() })],
    art: ['golem', { c: 0xff9fe8, c2: 0x6f7c99, c3: 0xdff4ff, a: 0x7fe0ff, crystals: true, crown: true, size: 1.15 }],
  }),
  M('n_gatekeeper', 'Gatekeeper Colossus', 'stone', 'Golem', 6, 2200, 6500, 'rare', { min: 2 }, {
    kw: ['guard', 'sturdy'], text: 'Stack: 2 or more units with Tiers totalling 6.\nGuard. Sturdy.',
    art: ['golem', { c: 0x6f7c99, c2: 0x3b4252, c3: 0xc9d3e0, a: 0xf2c14e, shield: true, horns: true, size: 1.3 }],
  }),
  M('n_cinderobelisk', 'Cinder Obelisk', 'ember', 'Construct', 6, 2400, 4000, 'rare', { min: 2 }, {
    kw: ['pierce'], text: 'Stack: 2 or more units with Tiers totalling 6.\nPierce.\nArrive: Deal 500 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 500); })],
    art: ['tower', pal('ember', { c: 0x3b2a2a, c2: 0x1e1414, a: 0xff7a2c, reactor: true, size: 1.15 })],
  }),
  M('n_stormglass', 'Stormglass Obelisk', 'volt', 'Construct', 6, 2300, 5250, 'epic', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 6.\nArrive: Freeze up to 2 units your opponent controls.',
    fx: [arrive(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['tower', { c: 0xdff4ff, c2: 0x5a6272, a: 0xd8ff3a, turbine: true, size: 1.2 }],
  }),
  M('n_ziggurat', 'Sunken Ziggurat', 'tide', 'Construct', 7, 2500, 6500, 'rare', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 7.\nArrive: Return 1 unit your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: oppUnit() })],
    art: ['tower', pal('tide', { c: 0x3f8f9a, c2: 0x1d4f5f, a: 0x7ffcff, coral: true, size: 1.3 })],
  }),
  M('n_eclipse', 'Eclipse Obelisk', 'umbra', 'Construct', 7, 2600, 6000, 'epic', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 7.\nArrive: Banish 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.banish(c.targets); }, { target: oppField() })],
    art: ['tower', pal('umbra', { c: 0x2e1f4a, c2: 0x15101f, a: 0xff4fd8, portal: true, size: 1.3 })],
  }),
  M('n_greatwall', 'Great Wall Monolith', 'stone', 'Golem', 8, 2400, 8000, 'epic', { min: 2 }, {
    kw: ['guard', 'sturdy', 'ward'], text: 'Stack: 2 or more units with Tiers totalling 8.\nGuard. Sturdy. Ward.',
    art: ['golem', { c: 0xc9c3b5, c2: 0x8f958c, c3: 0xe9e4d4, a: 0xf2c14e, windows: true, shield: true, size: 1.5 }],
  }),
  M('n_omnicube', 'Omnicube Prime', 'lumen', 'Construct', 8, 2900, 6500, 'legendary', { min: 2 }, {
    kw: ['twin', 'ward'], text: 'Stack: 2 or more units with Tiers totalling 8.\nTwin. Ward.',
    art: ['orb', { c: 0xfff1a0, c2: 0xd9a03c, a: 0x8ff3ff, kind: 'crystal', size: 1.5 }],
  }),
  M('n_skyreach', 'Skyreach Spire', 'lumen', 'Construct', 9, 3100, 7500, 'legendary', { min: 3 }, {
    text: 'Stack: 3 or more units with Tiers totalling 9.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['tower', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, stars: true, bells: true, size: 1.5 })],
  }),
  M('n_lastblock', 'The Last Block', 'stone', 'Golem', 10, 3500, 8750, 'legendary', { min: 3 }, {
    limit: 1, kw: ['pierce', 'ward'], text: 'Stack: 3 or more units with Tiers totalling 10.\nPierce. Ward.',
    flavor: 'When every block has been placed, this one closes the grid.',
    art: ['golem', { c: 0x20232b, c2: 0x0e1022, c3: 0xffe066, a: 0xffffff, crown: true, crystals: true, windows: true, size: 1.6 }],
  }),

  // ================================================================ more for the first six archetypes
  U('e_matriarch', 'Ember Matriarch', 'ember', 'Dragon', 6, 2300, 3750, 'rare', {
    arch: 'cinder', text: 'Arrive: Summon 1 "Ember Egg" from your deck.',
    fx: [arrive(function* (c) {
      const eggs = c.deck(c.me, { fn: (s, u, card, d) => d.id === 'e_egg' });
      if (eggs.length) yield* c.summon(eggs[0]);
      yield* c.shuffleDeck();
    }, { cond: (c) => c.free(c.me) > 0 && c.deck(c.me, { fn: (s, u, card, d) => d.id === 'e_egg' }).length > 0 })],
    art: ['drake', pal('ember', { c: 0xc8553d, c2: 0x6e2a1e, c3: 0xffd27a, wings: true, horns: true, neck: 2, size: 1.15 })],
  }),
  U('e_flashfire', 'Flashfire Drake', 'ember', 'Dragon', 3, 1200, 2000, 'rare', {
    arch: 'cinder', text: 'Flash: When an opponent\'s unit declares an attack: deal 800 damage to your opponent.',
    fx: [flash('attack', function* (c) { yield* c.damage(c.opp, 800); })],
    art: ['drake', pal('ember', { c: 0xffb259, c2: 0xd8432f, wings: true, size: 0.75 })],
  }),
  U('t_ray', 'Coral Ray', 'tide', 'Aqua', 3, 1200, 3000, 'common', {
    arch: 'reef', kw: ['veil'], text: 'Veil.\nArrive: Add 1 Reef Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'reef', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'reef', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['serpent', pal('tide', { c: 0xff8f8f, c2: 0xc85a6a, a: 0x7ffcff, fins: true, size: 0.75 })],
  }),
  U('t_siren', 'Undertow Siren', 'tide', 'Aqua', 4, 1500, 3250, 'rare', {
    arch: 'reef', text: 'Flash: When your opponent summons a unit: return it to the hand.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (u != null && c.onField(u)) yield* c.bounce(u); }, { cond: (c) => { const u = summoned(c); return u != null && c.onField(u); }, aiValue: bounceWaste })],
    art: ['mage', { c: 0x2fa39a, c2: 0x1d4f8c, c3: 0x9fe3ff, a: 0x7ffcff, hat: 'hood', staff: true }],
  }),
  U('g_druid', 'Sproutling Druid', 'grove', 'Plant', 3, 1000, 3500, 'common', {
    arch: 'moss', text: 'Arrive: Summon 1 Sprout token for each other Grove unit you control (up to 2).',
    fx: [arrive(function* (c) { const n = Math.min(2, c.units(c.me, { el: 'grove', faceUp: true }).filter((u) => u !== c.uid).length); if (n) yield* c.token('tok_sprout', n); })],
    art: ['treant', pal('grove', { c: 0x8a5a34, c2: 0x6fd35a, size: 0.75, flowers: true })],
  }),
  S('g_bramblehide', 'Bramblehide', 'equip', 'rare', {
    arch: 'moss', text: 'Equip to a unit you control. It gains 2000 HP and Guard.\nWhen this card is sent to the grave: summon 2 Sprout tokens.',
    fx: [...equipFx(() => ({ hp: 2000, kw: ['guard'] })), leave(function* (c) { yield* c.token('tok_sprout', 2); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'thorn', c: 0x6e4a28, c2: 0x3f6b34, a: 0x8ee66a }],
  }),
  U('s_keystone', 'Keystone Golem', 'stone', 'Golem', 5, 1900, 6000, 'rare', {
    arch: 'brick', stackAs: [3, 4], text: 'When used for a Stack Summon, this card can count as Tier 3 or 4.\nFall: If this card was used as a Stack material, add 1 Brick unit from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'brick', kind: 'unit' }); }, { cond: (c) => c.extra.reason === 'stack' && c.deck(c.me, { arch: 'brick', kind: 'unit' }).length > 0 })],
    art: ['golem', pal('stone', { c: 0xa0826a, c2: 0x6b5138, a: 0x7cf0ff, crystals: true, size: 1.15 })],
  }),
  T('s_mortar', 'Mortar Shell', 'normal', 'common', {
    arch: 'brick', text: 'When an opponent\'s unit declares an attack while you control a face-up Stone unit: negate the attack, then summon 1 Tier 2 or lower Stone unit from your deck.',
    fx: [cast(function* (c) { c.negateAttack(false); yield* c.summonFrom('deck', { kind: 'unit', el: 'stone', maxTier: 2, mono: false }); }, { when: 'attack', cond: (c) => c.units(c.me, { el: 'stone', faceUp: true }).length > 0 })],
    art: ['icon', { i: 'wall', c: 0xc9c3b5, c2: 0x8f958c, a: 0xff9838 }],
  }),
  U('l_templar', 'Templar of Dawn', 'lumen', 'Warrior', 4, 1700, 3250, 'rare', {
    arch: 'halo', text: 'Arrive: Add 1 Equip Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ kind: 'spell', sub: 'equip' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell', sub: 'equip' }).length > 0 })],
    art: ['knight', { c: 0xfff6e0, c2: 0xd9483b, c3: 0xf2c9a0, a: 0xf2c14e, weapon: 'sword', shield: true, helm: 'visor', cape: 0xd9483b }],
  }),
  S('l_lightbringer', 'Lightbringer Sword', 'equip', 'epic', {
    arch: 'halo', text: 'Equip to a unit you control. It gains 1000 ATK and Pierce.',
    fx: equipFx(() => ({ atk: 1000, kw: ['pierce'] })),
    art: ['icon', { i: 'sword', c: 0xfff1a0, c2: 0xd9a03c, a: 0xffffff }],
  }),
  U('u_collector', 'Bone Collector', 'umbra', 'Fiend', 3, 1100, 2500, 'common', {
    arch: 'hex', text: 'Arrive: Banish 1 card from your opponent\'s grave.\nFall: Add 1 Hex Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [
      arrive(function* (c) { const [g] = yield* c.choose(c.grave(c.opp).filter((u) => c.canBanish(u)), { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' }); if (g != null) yield* c.banish(g); }, { cond: (c) => c.grave(c.opp).some((u) => c.canBanish(u)) }),
      fall(function* (c) { yield* c.search({ arch: 'hex', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'hex', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 }),
    ],
    art: ['imp', pal('umbra', { c: 0xe8e4dc, c2: 0x9a9080, a: 0xff4fd8, size: 0.85 })],
  }),
  T('u_lantern', 'Soul Lantern', 'normal', 'rare', {
    arch: 'hex', text: 'When your opponent summons a unit: summon 1 Umbra unit from your grave.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      when: 'summon', target: myGrave({ kind: 'unit', el: 'umbra' }), cond: (c) => c.free(c.me) > 0,
    })],
    art: ['icon', { i: 'lantern', c: 0x9b4dff, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
];
