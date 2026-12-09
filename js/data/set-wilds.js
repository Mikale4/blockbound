// New archetypes in the first six elements: Mothkin (Grove insects that Ascend), Vesper (Umbra
// creatures of the night that Drain life) and Gearwright (Stone clockwork that Bonds into engines).
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, hit, kill, act, cast, aura, atStart, unitUp, mineUp, isArch, isKin, self,
  oppUnit, myUnit, oppBack, oppField, myGrave, attacker, summoned, U, M, B, S, T, searchFx, terrainFx, equipFx, watch, leave
} from './cardkit.js';
import { UF, archOffer } from './nxkit.js';

const isInsect = (d) => d.kin === 'Insect';
const UMBRA = (d) => d.el === 'umbra';
const ascendFromDeck = (c) => c.deck(c.me, { kind: 'unit', arch: 'mothkin' }).filter((u) => c.d(u).ascend && c.canAscend(u));
const ascendFromHand = (c) => c.hand(c.me, { kind: 'unit', arch: 'mothkin' }).filter((u) => c.d(u).ascend && c.canAscend(u));

export const WILDS_SET = [
  // ================================================================ tokens
  U('tok_grub', 'Grub', 'grove', 'Insect', 1, 200, 500, 'common', {
    collectible: false, token: true, arch: 'mothkin', text: 'A Grub token.', art: ['insect', pal('grove', { kind: 'grub', size: 0.5 })],
  }),
  U('tok_bat', 'Bat', 'umbra', 'Bat', 1, 400, 250, 'common', {
    collectible: false, token: true, arch: 'vesper', kw: ['drain'], text: 'A Bat token. Drain.', art: ['bat', { c: 0x2e1f4a, c2: 0x15101f, a: 0xff4f6a, size: 0.5 }],
  }),
  U('tok_cog', 'Cog', 'stone', 'Machine', 1, 0, 1250, 'common', {
    collectible: false, token: true, arch: 'gear', text: 'A Cog token.', art: ['bot', { c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066, type: 'cog', size: 0.5 }],
  }),

  // ================================================================ grove: Mothkin
  U('mk_grub', 'Leafgrub', 'grove', 'Insect', 1, 400, 1250, 'common', {
    arch: 'mothkin', value: 0.5, text: 'Fall: Draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); })],
    art: ['insect', pal('grove', { c: 0x9fd86a, c2: 0x4f9a3e, a: 0xffd23c, kind: 'grub', size: 0.6 })],
  }),
  U('mk_larva', 'Glowworm Larva', 'grove', 'Insect', 2, 800, 1500, 'common', {
    arch: 'mothkin', text: 'Arrive: Summon 1 Grub token (Tier 1, 200 ATK / 500 HP).',
    fx: [arrive(function* (c) { yield* c.token('tok_grub', 1); })],
    art: ['insect', { c: 0xc8e07a, c2: 0x6f8a3a, a: 0x9ff7ff, kind: 'grub', glow: true, size: 0.7 }],
  }),
  U('mk_firefly', 'Lantern Firefly', 'grove', 'Insect', 2, 800, 1000, 'common', {
    arch: 'mothkin', text: 'Arrive: Add 1 "Silk Cocoon" from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 'mk_cocoon' }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 'mk_cocoon' }).length > 0 })],
    art: ['insect', { c: 0x3b2a1e, c2: 0x20232b, a: 0xffe066, kind: 'firefly', glow: true, size: 0.7 }],
  }),
  U('mk_spinner', 'Silkspinner', 'grove', 'Insect', 2, 500, 2750, 'common', {
    arch: 'mothkin', text: 'Act (once per turn): Freeze 1 face-up unit your opponent controls with 1500 or less ATK.',
    fx: [act(function* (c) { yield* c.freeze(c.targets); }, { target: oppUnit({ filter: { faceUp: true, maxAtk: 1500 } }) })],
    art: ['insect', { c: 0x6b5138, c2: 0x3b2a1e, a: 0xfff6e0, kind: 'spider', size: 0.75 }],
  }),
  U('mk_cocoon', 'Silk Cocoon', 'grove', 'Insect', 3, 0, 5500, 'common', {
    arch: 'mothkin', kw: ['sturdy'], ascend: { arch: 'mothkin', maxTier: 2 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 2 or lower.\nSturdy.\nAt the start of your turn: you can Ascend Summon 1 Mothkin unit from your deck.',
    fx: [atStart(function* (c) {
      const opts = c.deck(c.me, UF('mothkin')).filter((u) => c.d(u).ascend && c.canAscend(u));
      const [u] = yield* c.choose(opts, { kind: 'summon', ai: 'best', prompt: 'Ascend Summon a Mothkin unit from your deck' });
      if (u != null) yield* c.ascend(u);
    }, { cond: (c) => c.deck(c.me, UF('mothkin')).some((u) => c.d(u).ascend && c.canAscend(u)) })],
    art: ['insect', { c: 0xfff6e0, c2: 0xc9c3b5, a: 0x8ee66a, kind: 'cocoon', size: 0.85 }],
  }),
  U('mk_beetle', 'Bark Beetle', 'grove', 'Insect', 3, 1400, 3000, 'common', {
    arch: 'mothkin', text: 'Arrive: Add 1 Mothkin Spell from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'spell', arch: 'mothkin' }); }, { cond: (c) => c.deck(c.me, { kind: 'spell', arch: 'mothkin' }).length > 0 })],
    art: ['insect', { c: 0x6e4a28, c2: 0x3b2a1e, a: 0x8ee66a, kind: 'beetle', size: 0.8 }],
  }),
  U('mk_mantis', 'Thorn Mantis', 'grove', 'Insect', 4, 1900, 2750, 'common', {
    arch: 'mothkin', ascend: { arch: 'mothkin', maxTier: 2 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 2 or lower.\nArrive: If this was Ascend Summoned, destroy 1 unit your opponent controls with 1500 or less ATK.',
    fx: [arrive(function* (c) { const [t] = yield* c.choose(c.units(c.opp).filter((u) => c.atk(u) <= 1500), { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit with 1500 or less ATK' }); if (t != null) yield* c.destroy(t); }, { cond: (c) => c.how(c.uid) === 'ascend' && c.units(c.opp).some((u) => c.atk(u) <= 1500) })],
    art: ['insect', pal('grove', { c: 0x6fd35a, c2: 0x2f6a2a, a: 0xff5d73, kind: 'mantis', size: 0.95 })],
  }),
  U('mk_dragonfly', 'Glass Dragonfly', 'grove', 'Insect', 4, 1700, 2250, 'common', {
    arch: 'mothkin', kw: ['swift'], text: 'Swift.\nArrive: Add 1 Mothkin unit with Tier 2 or lower from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search(UF('mothkin', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('mothkin', { maxTier: 2 })).length > 0 })],
    art: ['insect', { c: 0x2fa39a, c2: 0x1d5f5a, a: 0x9ff7ff, kind: 'dragonfly', size: 0.9 }],
  }),
  U('mk_duskwing', 'Duskwing Moth', 'grove', 'Insect', 5, 2300, 3750, 'rare', {
    arch: 'mothkin', ascend: { arch: 'mothkin', minTier: 3, maxTier: 4 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 3 or 4.\nArrive: If this was Ascend Summoned, destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppBack(), cond: (c) => c.how(c.uid) === 'ascend' })],
    art: ['insect', { c: 0x5a3d8f, c2: 0x2e1f4a, a: 0xffd23c, kind: 'moth', size: 1.05 }],
  }),
  U('mk_luna', 'Luna Moth', 'grove', 'Insect', 5, 2100, 4750, 'rare', {
    arch: 'mothkin', ascend: { arch: 'mothkin', minTier: 3 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 3 or higher.\nArrive: If this was Ascend Summoned, draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.how(c.uid) === 'ascend' })],
    art: ['insect', { c: 0xb8f0a8, c2: 0x5fa03e, a: 0xff9fb8, kind: 'moth', tails: true, size: 1.05 }],
  }),
  U('mk_matriarch', 'Hive Matriarch', 'grove', 'Insect', 6, 2200, 5500, 'epic', {
    arch: 'mothkin', ascend: { arch: 'mothkin', minTier: 4 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 4 or higher.\nArrive: Summon 2 Grub tokens.',
    fx: [arrive(function* (c) { yield* c.token('tok_grub', 2); })],
    art: ['insect', { c: 0xe8b84a, c2: 0x6e4a28, a: 0x8ee66a, kind: 'queen', size: 1.25 }],
  }),
  U('mk_atlas', 'Atlas, Silk Emperor', 'grove', 'Insect', 8, 3000, 6000, 'legendary', {
    arch: 'mothkin', limit: 1, ascend: { arch: 'mothkin', minTier: 5 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 5 or higher.\nArrive: If this was Ascend Summoned, destroy all units your opponent controls with less ATK than this unit.',
    fx: [arrive(function* (c) { const a = c.atk(c.uid); yield* c.destroy(c.units(c.opp, { faceUp: true }).filter((u) => c.atk(u) < a)); }, { cond: (c) => c.how(c.uid) === 'ascend' })],
    art: ['insect', { c: 0xd9483b, c2: 0x6e2a1e, a: 0xffe066, kind: 'moth', tails: true, crown: true, size: 1.5 }],
  }),
  S('mk_metamorph', 'Metamorphosis', 'normal', 'rare', {
    arch: 'mothkin', text: 'Ascend Summon 1 Mothkin unit from your deck onto a face-up Mothkin unit you control.',
    fx: [cast(function* (c) {
      const [u] = yield* c.choose(ascendFromDeck(c), { kind: 'search', prompt: 'Choose a unit to Ascend Summon from your deck', ai: 'best' });
      if (u != null) yield* c.ascend(u);
      yield* c.shuffleDeck();
    }, { cond: (c) => ascendFromDeck(c).length > 0 })],
    art: ['icon', { i: 'cocoon', c: 0xfff6e0, c2: 0xc9c3b5, a: 0x8ee66a, wings: true }],
  }),
  S('mk_nectar', 'Nectar Feast', 'quick', 'common', {
    arch: 'mothkin', handValue: 1.3, text: 'Gain 600 LP for each Insect you control, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.heal(c.me, 600 * c.units(c.me, { kin: 'Insect', faceUp: true }).length); yield* c.draw(1); }, { cond: (c) => c.units(c.me, { kin: 'Insect', faceUp: true }).length > 0 })],
    art: ['icon', { i: 'potion', c: 0xffd23c, c2: 0xc98a1c, a: 0xff9fb8 }],
  }),
  S('mk_canopy', 'Silken Canopy', 'terrain', 'rare', {
    arch: 'mothkin', theme: 'forest', text: 'All Insects gain 400 ATK.\nOnce per turn, when you Ascend Summon a unit: draw 1 card.',
    fx: [...terrainFx((s, src, t) => (unitUp(t) && isKin(t, 'Insect') ? { atk: 400 } : null)),
      watch('summon', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.how === 'ascend' })],
    art: ['icon', { i: 'web', c: 0xfff6e0, c2: 0x4f9a3e, a: 0xffd23c }],
  }),
  S('mk_swarm', 'Swarm Call', 'normal', 'common', {
    arch: 'mothkin', text: 'Summon 2 Grub tokens.',
    fx: [cast(function* (c) { yield* c.token('tok_grub', 2); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'bug', c: 0x9fd86a, c2: 0x4f9a3e, a: 0xffd23c }],
  }),
  T('mk_snare', 'Silk Snare', 'normal', 'common', {
    arch: 'mothkin', text: 'When an opponent\'s unit declares an attack: it loses 1000 ATK until the end of this turn, then Freeze it.',
    fx: [cast(function* (c) { const a = attacker(c); if (a == null || !c.onField(a)) return; yield* c.buff(a, -1000, 0); yield* c.freeze(a); }, { when: 'attack' })],
    art: ['icon', { i: 'web', c: 0xfff6e0, c2: 0x9aa3b5, a: 0xff5d73 }],
  }),
  T('mk_molt', 'Sudden Molt', 'normal', 'rare', {
    arch: 'mothkin', text: 'When your opponent summons a unit: Ascend Summon 1 Mothkin unit from your hand.',
    fx: [cast(function* (c) {
      const [u] = yield* c.choose(ascendFromHand(c), { prompt: 'Choose a unit to Ascend Summon', ai: 'best' });
      if (u != null) yield* c.ascend(u);
    }, { when: 'summon', cond: (c) => ascendFromHand(c).length > 0 })],
    art: ['icon', { i: 'cocoon', c: 0xc8e07a, c2: 0x6f8a3a, a: 0xffd23c, burst: true }],
  }),
  M('mk_spire', 'Cocoon Spire', 'grove', 'Insect', 5, 2000, 5500, 'epic', { min: 2, some: isInsect }, {
    arch: 'mothkin', text: 'Stack: 2 or more units, including an Insect, with Tiers totalling 5.\nArrive: Summon 2 Grub tokens.',
    fx: [arrive(function* (c) { yield* c.token('tok_grub', 2); })],
    art: ['tower', { c: 0xfff6e0, c2: 0xc9c3b5, a: 0x8ee66a, cocoons: true, size: 1.15 }],
  }),
  B('mk_imago', 'Imago Sovereign', 'grove', 'Insect', 8, 2800, 6500, 'legendary', [{ arch: 'mothkin' }, { kin: 'Insect' }, { el: 'grove' }], '1 Mothkin unit + 1 Insect + 1 Grove unit', {
    arch: 'mothkin', text: 'Bond: 1 Mothkin unit + 1 Insect + 1 Grove unit.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['insect', { c: 0x8ff3ff, c2: 0x4f9a3e, a: 0xff9fe8, kind: 'moth', tails: true, crown: true, size: 1.5 }],
  }),

  // ================================================================ umbra: Vesper
  U('vs_familiar', 'Bat Familiar', 'umbra', 'Bat', 1, 300, 500, 'common', {
    arch: 'vesper', value: 0.5, text: 'Fall: Add 1 Vesper unit with Tier 4 or lower from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ kind: 'unit', arch: 'vesper', maxTier: 4 }); })],
    art: ['bat', { c: 0x5a3d8f, c2: 0x2e1f4a, a: 0xff4f6a, size: 0.55 }],
  }),
  U('vs_bat', 'Dusk Bat', 'umbra', 'Bat', 2, 900, 1000, 'common', {
    arch: 'vesper', kw: ['drain'], text: 'Drain.\nFall: Add 1 Bat from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ kind: 'unit', kin: 'Bat' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { kind: 'unit', kin: 'Bat' }).length > 0 })],
    art: ['bat', { c: 0x3b2d5a, c2: 0x15101f, a: 0xff4f6a, size: 0.7 }],
  }),
  U('vs_swarm', 'Swarm of Night', 'umbra', 'Bat', 3, 800, 2000, 'common', {
    arch: 'vesper', text: 'Arrive: Summon 1 Bat token (Tier 1, 400 ATK / 250 HP, Drain).',
    fx: [arrive(function* (c) { yield* c.token('tok_bat', 1); })],
    art: ['bat', { c: 0x2e1f4a, c2: 0x15101f, a: 0xff4f6a, swarm: true, size: 0.8 }],
  }),
  U('vs_thrall', 'Crimson Thrall', 'umbra', 'Zombie', 3, 1300, 2250, 'common', {
    arch: 'vesper', text: 'Act (once per turn): Pay 500 LP; add 1 Vesper unit from your grave to your hand.',
    fx: [act(function* (c) { yield* c.recover({ kind: 'unit', arch: 'vesper' }); }, { cost: { lp: 500 }, cond: (c) => c.grave(c.me, { kind: 'unit', arch: 'vesper' }).length > 0 })],
    art: ['knight', { c: 0x6a1f2a, c2: 0x2e1f1f, c3: 0xb8c0a8, a: 0xff4f6a, weapon: 'axe', helm: 'none', head: 'skull' }],
  }),
  U('vs_chalice', 'Chalice Bearer', 'umbra', 'Fiend', 3, 1000, 3500, 'rare', {
    arch: 'vesper', text: 'At the start of your turn: gain 300 LP for each Vesper unit you control.',
    fx: [atStart(function* (c) { yield* c.heal(c.me, 300 * c.units(c.me, { arch: 'vesper', faceUp: true }).length); })],
    art: ['mage', { c: 0x6a1f2a, c2: 0x2e1f4a, c3: 0xe8d8dc, a: 0xffd23c, hat: 'hood', lantern: true }],
  }),
  U('vs_courtier', 'Night Courtier', 'umbra', 'Fiend', 4, 1600, 3250, 'common', {
    arch: 'vesper', kw: ['drain'], text: 'Drain.\nArrive: Gain 500 LP for each Vesper unit you control.',
    fx: [arrive(function* (c) { yield* c.heal(c.me, 500 * c.units(c.me, { arch: 'vesper' }).length); })],
    art: ['knight', { c: 0x2e1f4a, c2: 0x6a1f2a, c3: 0xe8d8dc, a: 0xff4f6a, weapon: 'sword', helm: 'none', hair: 0x15101f, cape: 0x6a1f2a }],
  }),
  U('vs_stalker', 'Bloodmoon Stalker', 'umbra', 'Beast', 4, 1800, 2250, 'common', {
    arch: 'vesper', text: 'Gains 500 ATK while you have more LP than your opponent.',
    fx: [aura((s, src, t) => (self(src, t) && s.players[t.side].lp > s.players[1 - t.side].lp ? { atk: 500 } : null))],
    art: ['beast', { c: 0x3b2d3a, c2: 0x15101f, c3: 0x6a1f2a, a: 0xff4f6a, ears: 'point', tail: 'thin', size: 0.95, shadow: true }],
  }),
  U('vs_gargoyle', 'Belfry Gargoyle', 'umbra', 'Golem', 4, 1200, 4750, 'common', {
    arch: 'vesper', kw: ['guard'], text: 'Guard.\nFall: Add 1 Vesper unit with Tier 4 or lower from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ kind: 'unit', arch: 'vesper', maxTier: 4 }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'vesper', maxTier: 4 }).length > 0 })],
    art: ['imp', { c: 0x6f7c99, c2: 0x3b4252, c3: 0x9aa3b5, a: 0xff4f6a, wings: true, horns: true, size: 0.95 }],
  }),
  U('vs_countess', 'Countess of Ash', 'umbra', 'Fiend', 5, 2100, 4250, 'rare', {
    arch: 'vesper', kw: ['drain'], text: 'Drain.\nYour other Vesper units have Drain.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'vesper') ? { kw: ['drain'] } : null))],
    art: ['mage', { c: 0x15101f, c2: 0x6a1f2a, c3: 0xe8d8dc, a: 0xff4f6a, hat: 'crown', staff: true }],
  }),
  U('vs_baron', 'Baron of the Long Night', 'umbra', 'Fiend', 6, 2400, 4500, 'rare', {
    arch: 'vesper', text: 'Act (once per turn): Pay 1000 LP; destroy 1 unit your opponent controls.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); }, { cost: { lp: 1000 }, target: oppUnit() })],
    art: ['knight', { c: 0x15101f, c2: 0x6a1f2a, c3: 0xe8d8dc, a: 0xffd23c, weapon: 'staff', helm: 'none', hair: 0x2e1f4a, cape: 0x6a1f2a, size: 1.15 }],
  }),
  U('vs_elder', 'Elder of the Crimson Court', 'umbra', 'Fiend', 7, 2700, 5750, 'epic', {
    arch: 'vesper', kw: ['drain'], text: 'Drain.\nArrive: Deal 1000 damage to your opponent and gain 1000 LP.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 1000); yield* c.heal(c.me, 1000); })],
    art: ['mage', { c: 0x2e1f4a, c2: 0x6a1f2a, c3: 0xdcd0ee, a: 0xff4f6a, hat: 'crown', staff: true, bone: true, size: 1.25 }],
  }),
  U('vs_vesperine', 'Vesperine, Queen of Night', 'umbra', 'Fiend', 8, 2900, 6500, 'legendary', {
    arch: 'vesper', limit: 1, kw: ['drain'], text: 'Drain.\nAt the start of your turn: gain 500 LP and deal 500 damage to your opponent.',
    fx: [atStart(function* (c) { yield* c.heal(c.me, 500); yield* c.damage(c.opp, 500); })],
    art: ['knight', { c: 0x15101f, c2: 0x6a1f2a, c3: 0xf2e0e8, a: 0xff4f6a, weapon: 'spear', helm: 'crown', wings: true, cape: 0x6a1f2a, hair: 0x15101f, size: 1.4 }],
  }),
  S('vs_feast', 'Crimson Feast', 'normal', 'common', {
    arch: 'vesper', text: 'Pay 1000 LP; draw 2 cards.',
    fx: [cast(function* (c) { yield* c.draw(2); }, { cost: { lp: 1000 }, cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'goblet', c: 0xd9a03c, c2: 0x6a1f2a, a: 0xff4f6a }],
  }),
  S('vs_pact', 'Midnight Pact', 'normal', 'rare', {
    arch: 'vesper', text: 'Add 1 Vesper unit from your deck to your hand.',
    fx: [searchFx({ kind: 'unit', arch: 'vesper' })],
    art: ['icon', { i: 'scroll', c: 0xe8d8dc, c2: 0x6a1f2a, a: 0xff4f6a }],
  }),
  S('vs_moon', 'Blood Moon Night', 'terrain', 'rare', {
    arch: 'vesper', theme: 'crimson', text: 'All Vesper units gain 300 ATK and Drain.',
    fx: terrainFx((s, src, t) => (unitUp(t) && isArch(t, 'vesper') ? { atk: 300, kw: ['drain'] } : null)),
    art: ['icon', { i: 'moon', c: 0xff4f6a, c2: 0x6a1f2a, a: 0xffd6d6 }],
  }),
  S('vs_transfuse', 'Transfusion', 'quick', 'common', {
    arch: 'vesper', text: 'Target 1 face-up unit you control: it gains 500 ATK and Drain until the end of this turn.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.buff(c.target, 500, 0, { kw: ['drain'] }); }, { target: myUnit({ filter: { faceUp: true } }) })],
    art: ['icon', { i: 'drop', c: 0xff4f6a, c2: 0x6a1f2a, a: 0xffffff }],
  }),
  T('vs_coffin', 'Coffin Lid', 'normal', 'common', {
    arch: 'vesper', text: 'When an opponent\'s unit declares an attack: negate the attack, then gain 1000 LP.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.heal(c.me, 1000); }, { when: 'attack' })],
    art: ['icon', { i: 'coffin', c: 0x6e4a28, c2: 0x3b2a1e, a: 0xd9a03c }],
  }),
  T('vs_vengeance', 'Sanguine Vengeance', 'normal', 'rare', {
    arch: 'vesper', text: 'When an opponent\'s unit declares an attack: if you have less LP than your opponent, destroy that unit.',
    fx: [cast(function* (c) { const a = attacker(c); if (a != null && c.onField(a)) yield* c.destroy(a); }, { when: 'attack', cond: (c) => c.lp(c.me) < c.lp(c.opp) })],
    art: ['icon', { i: 'fang', c: 0xffffff, c2: 0x6a1f2a, a: 0xff4f6a }],
  }),
  M('vs_spire', 'Night Spire', 'umbra', 'Construct', 6, 2300, 4750, 'epic', { min: 2, some: UMBRA }, {
    arch: 'vesper', kw: ['drain'], text: 'Stack: 2 or more units, including an Umbra unit, with Tiers totalling 6.\nDrain.\nArrive: Gain 1000 LP.',
    fx: [arrive(function* (c) { yield* c.heal(c.me, 1000); })],
    art: ['tower', { c: 0x2e1f4a, c2: 0x15101f, a: 0xff4f6a, bells: true, size: 1.2 }],
  }),
  B('vs_lord', 'Lord of Ten Thousand Wings', 'umbra', 'Fiend', 8, 3000, 5500, 'legendary', [{ arch: 'vesper' }, { kin: 'Bat' }, { kin: 'Bat' }], '1 Vesper unit + 2 Bats', {
    arch: 'vesper', kw: ['drain', 'twin'], text: 'Bond: 1 Vesper unit + 2 Bats.\nDrain. Twin.',
    art: ['bat', { c: 0x15101f, c2: 0x6a1f2a, a: 0xffd23c, crown: true, size: 1.5 }],
  }),

  // ================================================================ stone: Gearwright
  U('gw_cog', 'Cog Sprite', 'stone', 'Machine', 1, 400, 1000, 'common', {
    arch: 'gear', value: 0.4, text: 'Arrive: Summon 1 Cog token (Tier 1, 0 ATK / 1250 HP).',
    fx: [arrive(function* (c) { yield* c.token('tok_cog', 1); })],
    art: ['bot', { c: 0xd9a03c, c2: 0x6e4a28, a: 0x7cf0ff, type: 'cog', size: 0.6 }],
  }),
  U('gw_spring', 'Spring Hopper', 'stone', 'Machine', 2, 900, 1500, 'common', {
    arch: 'gear', text: 'Fall: Summon 1 Cog token.',
    fx: [fall(function* (c) { yield* c.token('tok_cog', 1); })],
    art: ['bot', { c: 0xc87533, c2: 0x5a3b36, a: 0xffe066, type: 'walker', size: 0.75 }],
  }),
  U('gw_tinker', 'Gearwright Tinker', 'stone', 'Warrior', 3, 1000, 3000, 'common', {
    arch: 'gear', text: 'Arrive: Add 1 "Assembly Line" from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 'gw_assembly' }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 'gw_assembly' }).length > 0 })],
    art: ['knight', { c: 0x8a5a34, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0x7cf0ff, weapon: 'hammer', helm: 'visor' }],
  }),
  U('gw_bomber', 'Boiler Bomber', 'stone', 'Machine', 3, 1200, 2000, 'common', {
    arch: 'gear', text: 'Fall: Deal 500 damage to your opponent.',
    fx: [fall(function* (c) { yield* c.damage(c.opp, 500); })],
    art: ['bot', { c: 0x5a6272, c2: 0x3b4252, a: 0xff7a2c, type: 'cart' }],
  }),
  U('gw_drill', 'Drillbit Digger', 'stone', 'Machine', 4, 1700, 2750, 'common', {
    arch: 'gear', kw: ['pierce'], text: 'Pierce.\nArrive: Summon 1 Cog token (Tier 1, 0 ATK / 1250 HP).',
    fx: [arrive(function* (c) { yield* c.token('tok_cog', 1); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['bot', { c: 0xf2c14e, c2: 0x5a6272, a: 0xc9d3e0, type: 'drill' }],
  }),
  U('gw_clock', 'Clocktower Sentinel', 'stone', 'Machine', 4, 1000, 4750, 'common', {
    arch: 'gear', kw: ['guard'], text: 'Guard.\nFall: Summon 2 Cog tokens.',
    fx: [fall(function* (c) { yield* c.token('tok_cog', Math.min(2, c.free(c.me))); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['bot', { c: 0xd9a03c, c2: 0x6e4a28, a: 0xfff6e0, type: 'clock' }],
  }),
  U('gw_automaton', 'Brass Automaton', 'stone', 'Machine', 4, 1700, 3500, 'common', {
    arch: 'gear', text: 'Fall: If this was used as Bond material, draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { cond: (c) => c.extra.reason === 'bond' })],
    art: ['knight', { c: 0xd9a03c, c2: 0x8a5a34, c3: 0xd9a03c, a: 0x7cf0ff, weapon: 'none', helm: 'visor', crystal: true }],
  }),
  U('gw_engineer', 'Chief Engineer Brassa', 'stone', 'Warrior', 5, 2000, 4500, 'rare', {
    arch: 'gear', text: 'Your Bond units gain 500 ATK.\nArrive: Add 1 Gearwright Spell from your deck to your hand. Once per turn by name.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && CARDS[t.id].bond ? { atk: 500 } : null)),
      arrive(function* (c) { yield* c.search({ kind: 'spell', arch: 'gear' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { kind: 'spell', arch: 'gear' }).length > 0 }),
    ],
    art: ['knight', { c: 0x6e4a28, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0x7cf0ff, weapon: 'hammer', helm: 'crown', hair: 0xc8553d, cape: 0xd9a03c }],
  }),
  U('gw_crane', 'Steam Crane', 'stone', 'Machine', 5, 1600, 5500, 'rare', {
    arch: 'gear', text: 'Arrive: Summon 1 Tier 4 or lower Machine from your grave.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.summon(c.target); }, { target: myGrave({ kind: 'unit', kin: 'Machine', maxTier: 4 }), cond: (c) => c.free(c.me) > 0 })],
    art: ['bot', { c: 0xf2c14e, c2: 0x3b4252, a: 0xff9838, type: 'crane', size: 1.1 }],
  }),
  U('gw_golem', 'Clockwork Golem', 'stone', 'Machine', 6, 2400, 5000, 'rare', {
    arch: 'gear', kw: ['sturdy'], text: 'Sturdy.\nArrive: Summon 1 Tier 4 or lower Gearwright unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('gear', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('gear', { maxTier: 4 })) })],
    art: ['golem', { c: 0xd9a03c, c2: 0x8a5a34, c3: 0xfff1dc, a: 0x7cf0ff, gears: true, size: 1.2 }],
  }),
  U('gw_orrery', 'Grand Orrery Engine', 'stone', 'Machine', 7, 2600, 6500, 'epic', {
    arch: 'gear', offer: archOffer('gear'), text: 'If you control a Gearwright unit, this needs only 1 offering.\nArrive: Summon 2 Cog tokens, then draw 1 card.',
    fx: [arrive(function* (c) { yield* c.token('tok_cog', Math.min(2, c.free(c.me))); yield* c.draw(1); })],
    art: ['tower', { c: 0xd9a03c, c2: 0x6e4a28, a: 0x7cf0ff, orrery: true, size: 1.3 }],
  }),
  U('gw_artificer', 'The Grand Artificer', 'stone', 'Warrior', 8, 2800, 7000, 'legendary', {
    arch: 'gear', limit: 1, kw: ['ward'], text: 'Ward.\nArrive: Bond Summon 1 Bond unit from your Forge, using units from your field and/or grave as materials (grave materials are banished).',
    fx: [arrive(function* (c) { yield* c.bondFromForge({ grave: true }); }, { cond: (c) => c.canBondFromForge(true) })],
    art: ['knight', { c: 0xd9a03c, c2: 0x6e4a28, c3: 0xf2c9a0, a: 0x7cf0ff, weapon: 'hammer', helm: 'crown', cape: 0x2f5fa8, crystal: true, size: 1.4 }],
  }),
  S('gw_assembly', 'Assembly Line', 'normal', 'rare', {
    arch: 'gear', value: 0.4, text: 'Bond Summon 1 Bond unit from your Forge, using units from your field and/or deck as materials.',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: false, deck: true }); }, { cond: (c) => c.canBondFromForge(false, true) })],
    art: ['icon', { i: 'gear', c: 0xd9a03c, c2: 0x6e4a28, a: 0x7cf0ff }],
  }),
  S('gw_oil', 'Oil and Grease', 'equip', 'common', {
    arch: 'gear', text: 'Equip to a unit you control. It gains 500 ATK and 1250 HP.\nWhen this card is sent to the grave: summon 1 Cog token.',
    fx: [...equipFx(() => ({ atk: 500, hp: 1250 })), leave(function* (c) { yield* c.token('tok_cog', 1); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'oilcan', c: 0x5a6272, c2: 0x3b4252, a: 0xffe066 }],
  }),
  S('gw_workshop', 'Clockwork Workshop', 'terrain', 'rare', {
    arch: 'gear', theme: 'foundry', text: 'All Machine units gain 300 ATK and 750 HP.',
    fx: terrainFx((s, src, t) => (unitUp(t) && isKin(t, 'Machine') ? { atk: 300, hp: 750 } : null)),
    art: ['icon', { i: 'gear', c: 0x9aa3b5, c2: 0x5a6272, a: 0xff9838, double: true }],
  }),
  S('gw_blueprints', 'Blueprints', 'normal', 'common', {
    arch: 'gear', text: 'Add 1 Gearwright unit from your deck to your hand.',
    fx: [searchFx({ kind: 'unit', arch: 'gear' })],
    art: ['icon', { i: 'blueprint', c: 0x2f5fa8, c2: 0x1d3f6a, a: 0xffffff }],
  }),
  T('gw_jam', 'Gear Jam', 'normal', 'common', {
    arch: 'gear', text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Cog token.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.token('tok_cog', 1); }, { when: 'attack' })],
    art: ['icon', { i: 'gear', c: 0xd9a03c, c2: 0x6e4a28, a: 0xff5d73, jam: true }],
  }),
  T('gw_overhaul', 'Emergency Overhaul', 'normal', 'rare', {
    arch: 'gear', text: 'When your opponent summons a unit: Bond Summon 1 Bond unit from your Forge, using units you control as materials.',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: false }); }, { when: 'summon', cond: (c) => c.canBondFromForge(false) })],
    art: ['icon', { i: 'wrench', c: 0x9aa3b5, c2: 0x5a6272, a: 0xffe066 }],
  }),
  B('gw_cogknight', 'Cog Knight', 'stone', 'Machine', 4, 1900, 3750, 'rare', [{ fn: (s, u, card, d) => d.id === 'tok_cog' }, { kin: 'Machine' }], '1 Cog token + 1 Machine', {
    arch: 'gear', text: 'Bond: 1 Cog token + 1 Machine.\nArrive: Draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['knight', { c: 0xd9a03c, c2: 0x6e4a28, c3: 0xd9a03c, a: 0x7cf0ff, weapon: 'lance', shield: true, helm: 'visor', crystal: true }],
  }),
  B('gw_steamjack', 'Steamjack Colossus', 'stone', 'Machine', 6, 2400, 6000, 'epic', [{ kin: 'Machine' }, { kin: 'Machine' }], '2 Machines', {
    arch: 'gear', text: 'Bond: 2 Machines.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppBack() })],
    art: ['bot', { c: 0x5a6272, c2: 0x3b4252, a: 0xff9838, type: 'mech', size: 1.3 }],
  }),
  B('gw_dreadnought', 'Clockwork Dreadnought', 'stone', 'Machine', 8, 3000, 7000, 'legendary', [{ arch: 'gear' }, { kin: 'Machine' }, { kin: 'Machine' }], '1 Gearwright unit + 2 Machines', {
    arch: 'gear', kw: ['pierce'], text: 'Bond: 1 Gearwright unit + 2 Machines.\nPierce.\nArrive: Destroy up to 2 units your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['bot', { c: 0xd9a03c, c2: 0x6e4a28, a: 0x7cf0ff, type: 'mech', crown: true, size: 1.55 }],
  }),
];
