// Frost: Rime (snow beasts that Freeze) and Shard (crystal guardians that Bond into titans).
import {
  pal, arrive, fall, hit, kill, act, cast, aura, atStart, unitUp, mineUp, theirsUp, isEl, isArch, frozenNow, self, attacking,
  oppUnit, myUnit, attacker, summoned, U, M, B, S, T, searchFx, terrainFx, equipFx, leave
} from './cardkit.js';
import { UF, live, archOffer } from './nxkit.js';

const FROST = (d) => d.el === 'frost';
const ice = (o = {}) => pal('frost', o);

export const FROST_SET = [
  // ================================================================ frost: Rime
  U('r_hare', 'Frostbound Hare', 'frost', 'Beast', 1, 300, 750, 'common', {
    arch: 'rime', value: 0.5, text: 'Fall: Add 1 Rime unit with Tier 4 or lower from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ kind: 'unit', arch: 'rime', maxTier: 4 }); })],
    art: ['beast', { c: 0xf4fbff, c2: 0xb8d8e8, c3: 0xffffff, a: 0x7fe9ff, ears: 'point', tail: 'stub', size: 0.55 }],
  }),
  U('r_kit', 'Snowdrift Kit', 'frost', 'Beast', 2, 900, 1750, 'common', {
    arch: 'rime', text: 'Arrive: Freeze 1 unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() })],
    art: ['beast', { c: 0xe8f4fa, c2: 0x9fc4d8, c3: 0xffffff, a: 0x7fe9ff, ears: 'point', tail: 'bushy', size: 0.7 }],
  }),
  U('r_cub', 'Polar Cub', 'frost', 'Beast', 2, 800, 3000, 'common', {
    arch: 'rime', kw: ['sturdy'], text: 'Sturdy.\nArrive: Add 1 Rime Spell or Trap from your deck to your hand. Once per turn by name.',
    flavor: 'It has fallen off every glacier on the grid. None of them noticed.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'rime', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'rime', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['beast', { c: 0xfafcff, c2: 0xc8d8e0, c3: 0xe4eef4, a: 0x7fe9ff, ears: 'round', tail: 'stub', size: 0.7, bulk: 1 }],
  }),
  U('r_owl', 'Hoarfrost Owl', 'frost', 'Bird', 3, 1200, 2250, 'common', {
    arch: 'rime', text: 'Arrive: If your opponent controls a Frozen unit, add 1 Rime unit with Tier 4 or lower from your deck to your hand. Once per turn by name.\nWhen this deals battle damage to your opponent: Freeze 1 unit they control.',
    fx: [
      arrive(function* (c) { yield* c.search({ kind: 'unit', arch: 'rime', maxTier: 4 }); }, { nameOnce: true, cond: (c) => c.units(c.opp, { frozen: true }).length > 0 && c.deck(c.me, { kind: 'unit', arch: 'rime', maxTier: 4 }).length > 0 }),
      hit(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit(), cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid }),
    ],
    art: ['bird', ice({ c: 0xeef6ff, c2: 0x9fb8c8, a: 0xffd23c, kind: 'owl', size: 0.8 })],
  }),
  U('r_lynx', 'Whiteout Lynx', 'frost', 'Beast', 3, 1400, 1500, 'common', {
    arch: 'rime', text: 'Arrive: Draw 1 card for each Frozen unit your opponent controls (up to 2).',
    fx: [arrive(function* (c) { yield* c.draw(Math.min(2, c.units(c.opp, { frozen: true }).length)); }, { cond: (c) => c.units(c.opp, { frozen: true }).length > 0 })],
    art: ['beast', { c: 0xdfe8ee, c2: 0x8f9aa8, c3: 0xffffff, a: 0x7fe9ff, ears: 'point', tail: 'thin', size: 0.8 }],
  }),
  U('r_wolf', 'Rime Wolf', 'frost', 'Beast', 4, 1800, 2500, 'common', {
    arch: 'rime', text: 'Gains 600 ATK while attacking a Frozen unit.\nArrive: Freeze 1 unit your opponent controls.',
    fx: [
      aura((s, src, t) => (self(src, t) && attacking(s, t, 'frozen') ? { atk: 600 } : null)),
      arrive(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() }),
    ],
    art: ['beast', { c: 0xc8dce8, c2: 0x5f7f98, c3: 0xffffff, a: 0x7fe9ff, ears: 'point', tail: 'bushy', size: 0.95 }],
  }),
  U('r_yeti', 'Glacier Yeti', 'frost', 'Beast', 4, 1500, 4750, 'common', {
    arch: 'rime', kw: ['guard'], text: 'Guard.\nFall: Freeze 1 unit your opponent controls.',
    fx: [fall(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() })],
    art: ['golem', { c: 0xf4f8fb, c2: 0xa8c0d0, c3: 0x5fa8cf, a: 0x7fe9ff, horns: true, round: true, size: 1.0 }],
  }),
  U('r_huntress', 'Icewind Huntress', 'frost', 'Warrior', 4, 1700, 2750, 'rare', {
    arch: 'rime', text: 'When this deals battle damage to your opponent: Freeze 1 unit your opponent controls.',
    fx: [hit(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() })],
    art: ['knight', { c: 0xe8f4fa, c2: 0x5fa8cf, c3: 0xf2d0b0, a: 0x7fe9ff, weapon: 'bow', helm: 'hood', hair: 0xffffff }],
  }),
  U('r_shaman', 'Rime Shaman', 'frost', 'Mage', 4, 1400, 3500, 'rare', {
    arch: 'rime', text: 'Act (once per turn): Freeze 1 unit your opponent controls.',
    fx: [act(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() })],
    art: ['mage', { c: 0xb8d8e8, c2: 0x2f6f8f, c3: 0xe8e4dc, a: 0x7fe9ff, hat: 'hood', staff: true, bone: true }],
  }),
  U('r_mammoth', 'Permafrost Mammoth', 'frost', 'Beast', 6, 2300, 6000, 'rare', {
    arch: 'rime', kw: ['pierce'], text: 'Pierce.\nArrive: Freeze up to 2 units your opponent controls.',
    fx: [arrive(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['beast', { c: 0x8a6a55, c2: 0x5a4030, c3: 0xf4f8fb, a: 0x7fe9ff, ears: 'none', tusks: true, tail: 'thin', size: 1.25, bulk: 2, horns: false }],
  }),
  U('r_wyrm', 'Frostfang Wyrm', 'frost', 'Dragon', 7, 2600, 5500, 'epic', {
    arch: 'rime', text: 'Arrive: Freeze all units your opponent controls.', value: 0.3,
    fx: [arrive(function* (c) { yield* c.freeze(c.units(c.opp)); })],
    art: ['drake', ice({ c: 0xdff4ff, c2: 0x5fa8cf, c3: 0xffffff, wings: true, horns: true, spikes: true, size: 1.3 })],
  }),
  U('r_hiemal', 'Hiemal, Queen of Rime', 'frost', 'Mage', 8, 2900, 6500, 'legendary', {
    arch: 'rime', limit: 1, text: 'Your opponent\'s Frozen units lose 1000 ATK and 1250 HP.\nArrive: Freeze 1 unit your opponent controls.',
    fx: [
      arrive(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() }),
      aura((s, src, t) => (theirsUp(src, t) && frozenNow(s, t) ? { atk: -1000, hp: -1250 } : null)),
    ],
    art: ['mage', { c: 0xeef8ff, c2: 0x5fa8cf, c3: 0xf2e0d8, a: 0x7fe9ff, hat: 'crown', staff: true, size: 1.4 }],
  }),
  S('r_flashfreeze', 'Flash Freeze', 'quick', 'common', {
    arch: 'rime', text: 'Freeze 1 unit your opponent controls. It loses 500 ATK until the end of this turn.',
    fx: [cast(function* (c) { if (c.target == null) return; yield* c.freeze(c.target); yield* c.buff(c.target, -500, 0); }, { target: oppUnit() })],
    art: ['icon', { i: 'snowflake', c: 0xdff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  S('r_trail', 'Snowtrack Trail', 'normal', 'rare', {
    arch: 'rime', text: 'Add 1 Rime unit from your deck to your hand.',
    fx: [searchFx({ kind: 'unit', arch: 'rime' })],
    art: ['icon', { i: 'paw', c: 0xffffff, c2: 0x9fc4d8, a: 0x5fa8cf }],
  }),
  S('r_tundra', 'Endless Tundra', 'terrain', 'rare', {
    arch: 'rime', theme: 'ice', text: 'All Frost units gain 300 ATK. Frozen units lose 300 ATK.',
    fx: terrainFx((s, src, t) => {
      if (!unitUp(t)) return null;
      const a = (isEl(t, 'frost') ? 300 : 0) - (frozenNow(s, t) ? 300 : 0);
      return a ? { atk: a } : null;
    }),
    art: ['icon', { i: 'glacier', c: 0xdff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  S('r_blizzard', 'Blizzard', 'normal', 'epic', {
    arch: 'rime', limit: 1, text: 'Freeze all units your opponent controls, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.freeze(c.units(c.opp)); yield* c.draw(1); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['icon', { i: 'cloud', c: 0xeef6ff, c2: 0x8fa8b8, a: 0xffffff, snow: true }],
  }),
  T('r_icebind', 'Ice Binding', 'normal', 'common', {
    arch: 'rime', text: 'When an opponent\'s unit declares an attack: negate the attack and Freeze that unit.',
    fx: [cast(function* (c) { const a = attacker(c); c.negateAttack(); if (a != null && c.onField(a)) yield* c.freeze(a); }, { when: 'attack' })],
    art: ['icon', { i: 'chain', c: 0xdff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  T('r_shatter', 'Shatterfrost', 'normal', 'rare', {
    arch: 'rime', text: 'Destroy 1 Frozen unit your opponent controls.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit({ filter: { frozen: true } }) })],
    art: ['icon', { i: 'shards', c: 0xdff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  M('r_bulwark', 'Rime Bulwark', 'frost', 'Construct', 6, 1900, 6500, 'epic', { min: 2, some: FROST }, {
    arch: 'rime', kw: ['guard'], text: 'Stack: 2 or more units, including a Frost unit, with Tiers totalling 6.\nGuard.\nAt the start of your turn: Freeze 1 unit your opponent controls.',
    fx: [atStart(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit() })],
    art: ['tower', ice({ c: 0xeef8ff, c2: 0x5fa8cf, a: 0x7fe9ff, size: 1.15 })],
  }),
  B('r_fenrir', 'Aurora Fenrir', 'frost', 'Beast', 8, 2900, 5750, 'legendary', [{ arch: 'rime' }, { kin: 'Beast' }], '1 Rime unit + 1 Beast', {
    arch: 'rime', kw: ['twin'], text: 'Bond: 1 Rime unit + 1 Beast.\nTwin.\nGains 300 ATK for each Frozen unit your opponent controls.',
    fx: [aura((s, src, t) => {
      if (!self(src, t)) return null;
      const n = s.players[1 - t.side].units.filter((u) => u != null && frozenNow(s, s.cards[u])).length;
      return n ? { atk: 300 * n } : null;
    })],
    art: ['beast', { c: 0xe0f0ff, c2: 0x4f6fb8, c3: 0xffffff, a: 0x9ff7ff, ears: 'point', tail: 'bushy', size: 1.45, bulk: 1, horns: true }],
  }),

  // ================================================================ frost: Shard
  U('sh_mote', 'Crystal Mote', 'frost', 'Construct', 1, 200, 2000, 'common', {
    arch: 'shard', kw: ['veil'], value: 0.4, text: 'Veil.\nFall: Draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); })],
    art: ['orb', ice({ c: 0xbfeeff, c2: 0x5fa8cf, a: 0xffffff, kind: 'crystal', size: 0.55 })],
  }),
  U('sh_sprite', 'Rimeglass Sprite', 'frost', 'Fairy', 2, 700, 2250, 'common', {
    arch: 'shard', text: 'Arrive: Add 1 "Crystallize" from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 'sh_crystallize' }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 'sh_crystallize' }).length > 0 })],
    art: ['spirit', ice({ c: 0xcff4ff, c2: 0x8fc8e0, a: 0xffffff })],
  }),
  U('sh_sentry', 'Shardglass Sentry', 'frost', 'Construct', 3, 600, 4250, 'common', {
    arch: 'shard', kw: ['guard'], text: 'Guard.\nArrive: Add 1 Shard Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'shard', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'shard', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['bot', { c: 0xbfeeff, c2: 0x3f7f9f, a: 0xffffff, type: 'tower' }],
  }),
  U('sh_splinter', 'Splinter Shardling', 'frost', 'Construct', 3, 1300, 2250, 'common', {
    arch: 'shard', text: 'Fall: Deal 400 damage to your opponent.',
    fx: [fall(function* (c) { yield* c.damage(c.opp, 400); })],
    art: ['golem', ice({ c: 0xaee6f8, c2: 0x5fa8cf, crystals: true, size: 0.75 })],
  }),
  U('sh_facet', 'Facet Golem', 'frost', 'Golem', 4, 1100, 5000, 'common', {
    arch: 'shard', text: 'Act (once per turn): Target 1 face-up unit your opponent controls; it loses ATK equal to 20% of this card\'s HP until the end of this turn.',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, -Math.floor(c.hp(c.uid) / 5), 0); }, { target: oppUnit({ filter: { faceUp: true } }) })],
    art: ['golem', ice({ c: 0xcff4ff, c2: 0x7fb8d0, crystals: true, size: 1.0 })],
  }),
  U('sh_lancer', 'Icicle Lancer', 'frost', 'Warrior', 4, 1800, 2000, 'common', {
    arch: 'shard', kw: ['pierce'], text: 'Pierce.\nArrive: Summon 1 Tier 3 or lower Shard unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('shard', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('shard', { maxTier: 3 })) })],
    art: ['knight', { c: 0xcff4ff, c2: 0x3f7f9f, c3: 0xf2d0b0, a: 0xffffff, weapon: 'lance', helm: 'visor', crystal: true }],
  }),
  U('sh_blade', 'Glassblade Knight', 'frost', 'Warrior', 4, 1400, 3500, 'common', {
    arch: 'shard', text: 'Gains 200 ATK for each other Shard unit you control.',
    fx: [aura((s, src, t) => {
      if (!self(src, t)) return null;
      const n = s.players[t.side].units.filter((u) => u != null && u !== t.uid && s.cards[u].faceUp && isArch(s.cards[u], 'shard')).length;
      return n ? { atk: 200 * n } : null;
    })],
    art: ['knight', { c: 0xaee6f8, c2: 0x5fa8cf, c3: 0xf2d0b0, a: 0xffffff, weapon: 'sword', shield: true, helm: 'plume', cape: 0x7fe9ff }],
  }),
  U('sh_mirror', 'Mirrorglass Mage', 'frost', 'Mage', 4, 1300, 4000, 'rare', {
    arch: 'shard', text: 'Act (once per turn): Target 1 face-up unit you control; it gains ATK equal to 20% of its HP until the end of this turn.',
    fx: [act(function* (c) { if (c.target != null) yield* c.buff(c.target, Math.floor(c.hp(c.target) / 5), 0); }, { target: myUnit({ filter: { faceUp: true }, self: true }) })],
    art: ['mage', { c: 0xcff4ff, c2: 0x3f7f9f, c3: 0xf2d0b0, a: 0xffffff, hat: 'point', staff: true }],
  }),
  U('sh_warden', 'Geode Warden', 'frost', 'Golem', 5, 1400, 6500, 'rare', {
    arch: 'shard', kw: ['guard'], text: 'Guard.\nYour other Shard units gain 1000 HP.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'shard') ? { hp: 1000 } : null))],
    art: ['golem', { c: 0x8a7fa0, c2: 0x5a4f70, c3: 0xcff4ff, a: 0x7fe9ff, crystals: true, shield: true, size: 1.15 }],
  }),
  U('sh_bulwark', 'Diamond Bulwark', 'frost', 'Golem', 6, 1600, 7000, 'rare', {
    arch: 'shard', kw: ['veil', 'sturdy'], text: 'Veil. Sturdy.',
    art: ['golem', { c: 0xf4fdff, c2: 0x9fd8f0, c3: 0xffffff, a: 0x7fe9ff, crystals: true, round: true, size: 1.2 }],
  }),
  U('sh_titan', 'Hollow Geode Titan', 'frost', 'Golem', 7, 2200, 7500, 'epic', {
    arch: 'shard', kw: ['guard'], offer: archOffer('shard'), text: 'If you control a Shard unit, this needs only 1 offering.\nGuard.\nArrive: Units your opponent controls lose 1500 ATK until the end of this turn.',
    fx: [arrive(function* (c) { yield* c.buff(c.units(c.opp), -1500, 0); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['golem', { c: 0x6a5f80, c2: 0x3f3550, c3: 0xcff4ff, a: 0xff9fe8, crystals: true, horns: true, size: 1.4 }],
  }),
  U('sh_crystara', 'Crystara, Glass Empress', 'frost', 'Fairy', 8, 2600, 8000, 'legendary', {
    arch: 'shard', limit: 1, kw: ['ward'], text: 'Ward.\nYour other Shard units cannot be destroyed by battle (they hold on with 1 HP).\nArrive: Draw 2 cards.',
    fx: [
      arrive(function* (c) { yield* c.draw(2); }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'shard') ? { battleSafe: true } : null)),
    ],
    art: ['knight', { c: 0xeefaff, c2: 0x7fe9ff, c3: 0xf2e0d8, a: 0xffffff, weapon: 'staff', helm: 'crown', wings: true, crystal: true, size: 1.4 }],
  }),
  S('sh_crystallize', 'Crystallize', 'normal', 'rare', {
    arch: 'shard', value: 0.4, text: 'Bond Summon 1 Bond unit from your Forge, using units from your field and/or grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: true }); }, { cond: (c) => c.canBondFromForge(true) })],
    art: ['icon', { i: 'crystal', c: 0xcff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  S('sh_polish', 'Facet Polish', 'equip', 'common', {
    arch: 'shard', text: 'Equip to a unit you control. It gains 2000 HP and Veil.\nWhen this card is sent to the grave: draw 1 card.',
    fx: [...equipFx(() => ({ hp: 2000, kw: ['veil'] })), leave(function* (c) { yield* c.draw(1); })],
    art: ['icon', { i: 'gem', c: 0xcff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  S('sh_cavern', 'Glittering Cavern', 'terrain', 'rare', {
    arch: 'shard', theme: 'ice', text: 'All Frost units gain 100 ATK and 1250 HP.',
    fx: terrainFx((s, src, t) => (unitUp(t) && isEl(t, 'frost') ? { atk: 100, hp: 1250 } : null)),
    art: ['icon', { i: 'crystal', c: 0x8a7fa0, c2: 0x3f3550, a: 0x7fe9ff, cave: true }],
  }),
  S('sh_refract', 'Refraction', 'quick', 'rare', {
    arch: 'shard', text: 'Target 1 face-up unit you control: until the end of this turn, its ATK becomes equal to 40% of its HP (if that is higher).',
    fx: [cast(function* (c) { if (c.target == null) return; const gap = Math.floor(c.hp(c.target) * 0.4) - c.atk(c.target); if (gap > 0) yield* c.buff(c.target, gap, 0); }, { target: myUnit({ filter: { faceUp: true } }) })],
    art: ['icon', { i: 'prism', c: 0xcff4ff, c2: 0x7fe9ff, a: 0xffffff }],
  }),
  T('sh_cage', 'Crystal Cage', 'normal', 'common', {
    arch: 'shard', text: 'When your opponent summons a unit: Freeze it.',
    fx: [cast(function* (c) { const u = summoned(c); if (u != null && c.onField(u)) yield* c.freeze(u); }, { when: 'summon' })],
    art: ['icon', { i: 'cage', c: 0xcff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  T('sh_resonance', 'Resonant Shatter', 'normal', 'epic', {
    arch: 'shard', text: 'When an opponent\'s unit declares an attack: destroy all units your opponent controls with less ATK than 40% of the highest HP among units you control.',
    fx: [cast(function* (c) {
      const top = Math.max(0, ...c.units(c.me, { faceUp: true }).map((u) => c.hp(u))) * 0.4;
      yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) < top));
    }, { when: 'attack', cond: (c) => { const top = Math.max(0, ...c.units(c.me, { faceUp: true }).map((u) => c.hp(u))) * 0.4; return c.units(c.opp).some((u) => c.atk(u) < top); } })],
    art: ['icon', { i: 'shards', c: 0xff9fe8, c2: 0x7fe9ff, a: 0xffffff }],
  }),
  B('sh_colossus', 'Glacial Colossus', 'frost', 'Golem', 7, 2400, 7500, 'epic', [{ arch: 'shard' }, { arch: 'shard' }], '2 Shard units', {
    arch: 'shard', kw: ['guard'], text: 'Bond: 2 Shard units.\nGuard.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back' } })],
    art: ['golem', { c: 0xdff4ff, c2: 0x5fa8cf, c3: 0xffffff, a: 0x7fe9ff, crystals: true, crown: true, size: 1.5 }],
  }),
  B('sh_kaleidrake', 'Kaleidrake', 'frost', 'Dragon', 8, 2800, 7000, 'legendary', [{ arch: 'shard' }, { kind: 'unit', fn: (s, u, card, d) => d.hp >= 5000 }], '1 Shard unit + 1 unit with 5000 or more HP', {
    arch: 'shard', kw: ['pierce'], text: 'Bond: 1 Shard unit + 1 unit with 5000 or more HP.\nPierce.\nWhen this destroys a unit by battle: draw 1 card.',
    fx: [kill(function* (c) { yield* c.draw(1); })],
    art: ['drake', { c: 0xeefaff, c2: 0x7fe9ff, c3: 0xff9fe8, a: 0xffffff, wings: true, horns: true, spikes: true, armor: true, size: 1.45 }],
  }),
];
