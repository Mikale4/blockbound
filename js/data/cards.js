// Every card in Blockbound. Units, Spells, Traps and Monoliths (Forge units made by Stack Summon).
// `fx` holds effects; each `run` is a generator that drives the duel through the context in rules.js.
// `art` describes the voxel model (units) or icon (spells and traps) drawn for the card.
import { defineCards, unitsOf, CARDS } from '../engine/core.js';
import { stackSummon, canStack } from '../engine/rules.js';
import {
  PAL, pal, arrive, fall, hit, kill, act, cast, aura, atStart, unitUp, mineUp, isEl, isArch, equipped,
  oppUnit, myUnit, anyUnit, attacker, attacked, U, M, S, T, watch, leave,
} from './cardkit.js';
import { FROST_SET } from './set-frost.js';
import { VOLT_SET } from './set-volt.js';
import { AETHER_SET } from './set-aether.js';
import { WILDS_SET } from './set-wilds.js';
import { SUPPORT_SET } from './set-support.js';
import { RALLY_SET } from './set-rally.js';
import { RELIC_SET } from './set-relic.js';
import { FIELDS_SET } from './set-fields.js';
import { HAND_SET } from './set-hand.js';
import { FORGE_SET } from './set-forge.js';
import { MD_SET, MD_ARCHES } from './md.js';
import { LEGACY_SET } from './set-legacy.js';
import { MDPLUS_SET } from './set-mdplus.js';
import { NX_SET, NX_ARCHES } from './nx.js';
import { isA, archOffer } from './nxkit.js';

// ------------------------------------------------------------------ the cards
const EMBER = (d) => d.el === 'ember';

const BASE_SET = [
  // ================================================================ tokens
  U('tok_sprout', 'Sprout', 'grove', 'Plant', 1, 300, 750, 'common', {
    collectible: false, token: true, text: 'A Sprout token.', art: ['sprout', pal('grove')],
  }),

  // ================================================================ neutral
  U('n_cubling', 'Cubling', 'stone', 'Golem', 1, 300, 750, 'common', {
    text: 'Fall: Draw 1 card.', value: 0.6,
    fx: [fall(function* (c) { yield* c.draw(1); })],
    flavor: 'Every great wall starts as one small, stubborn block.',
    art: ['golem', pal('stone', { c: 0xb7b0a0, a: 0xffd23c, size: 0.6 })],
  }),
  U('n_squire', 'Wandering Squire', 'lumen', 'Warrior', 4, 1700, 2500, 'common', {
    flavor: 'A sellsword who walks the grid looking for a fair fight.',
    art: ['knight', { c: 0x9aa3b5, c2: 0x4f7fd0, c3: 0xf2c9a0, a: 0xf2c14e, weapon: 'sword', shield: true, helm: 'visor' }],
  }),
  U('n_wyrmling', 'Prism Wyrmling', 'lumen', 'Dragon', 4, 1900, 1500, 'common', {
    flavor: 'Hatched in a lightning-struck geode. Still glowing about it.',
    art: ['drake', { c: 0xb7e8ff, c2: 0x6fb6ff, c3: 0xffffff, a: 0xff9fe8, wings: true, size: 0.85 }],
  }),
  U('n_mimic', 'Crate Mimic', 'umbra', 'Fiend', 3, 1200, 3250, 'rare', {
    text: 'Arrive: Destroy 1 unit your opponent controls with 2000 or less ATK. Once per turn by name.', value: 0.4,
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { nameOnce: true, target: oppUnit({ filter: { maxAtk: 2000 } }) })],
    art: ['mimic', { c: 0x9a6a3c, c2: 0x6e4a28, c3: 0xff5d73, a: 0xffe066 }],
  }),
  U('n_sentinel', 'Prism Sentinel', 'stone', 'Machine', 4, 800, 4750, 'common', {
    kw: ['guard'], text: 'Guard.',
    art: ['bot', { c: 0xc9d3e0, c2: 0x5a6272, a: 0x7cf0ff, type: 'tower' }],
  }),
  U('n_scavenger', 'Scrap Scavenger', 'stone', 'Machine', 3, 1200, 2500, 'common', {
    text: 'Arrive: If there are 3 or more Spells in your grave, draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.grave(c.me, { kind: 'spell' }).length >= 3 })],
    art: ['bot', { c: 0xc87533, c2: 0x5a3b36, a: 0xffe066, type: 'walker' }],
  }),

  S('n_secondwind', 'Second Wind', 'normal', 'rare', {
    text: 'Draw 2 cards, then discard 1 card.',
    fx: [cast(function* (c) { yield* c.draw(2); yield* c.discard(c.me, 1); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'scroll', c: 0xf4ecd8, c2: 0xb5533c, a: 0x7fe0ff }],
  }),
  S('n_shatter', 'Shatter Bolt', 'normal', 'common', {
    text: 'Destroy 1 face-up unit your opponent controls with 1600 or less ATK.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit({ filter: { faceUp: true, maxAtk: 1600 } }) })],
    art: ['icon', { i: 'bolt', c: 0xffe066, c2: 0xff9838, a: 0xffffff }],
  }),
  S('n_crusher', 'Cube Crusher', 'normal', 'epic', {
    limit: 1, text: 'Destroy 1 unit on the field.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { target: anyUnit() })],
    art: ['icon', { i: 'hammer', c: 0x9aa3b5, c2: 0x6e4a28, a: 0xff5d73 }],
  }),
  S('n_sweep', 'Gale Sweep', 'normal', 'rare', {
    text: 'Destroy up to 2 Spell or Trap cards your opponent controls.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back', count: 2, min: 1 } })],
    art: ['icon', { i: 'tornado', c: 0xdff1ff, c2: 0x8fb8d8, a: 0xffffff }],
  }),
  S('n_patch', 'Patchwork Heal', 'normal', 'common', {
    text: 'Gain 1500 LP.', handValue: 1.4,
    fx: [cast(function* (c) { yield* c.heal(c.me, 1500); })],
    art: ['icon', { i: 'heart', c: 0xff6f91, c2: 0xc83d63, a: 0xffffff }],
  }),
  S('n_banner', 'Rally Banner', 'equip', 'common', {
    text: 'Equip to a unit you control. It gains 600 ATK.',
    fx: [
      cast(function* (c) { c.attach(c.target); }, { target: myUnit({ filter: { faceUp: true } }) }),
      aura((s, src, t) => (src.attach === t.uid ? { atk: 600 } : null)),
    ],
    art: ['icon', { i: 'banner', c: 0xd9483b, c2: 0x9a6a3c, a: 0xf2c14e }],
  }),
  S('n_quickshield', 'Quick Shield', 'quick', 'common', {
    text: 'Target 1 unit you control: it cannot be destroyed this turn.',
    fx: [cast(function* (c) { c.flag(c.target, 'safe'); }, { target: myUnit() })],
    art: ['icon', { i: 'shield', c: 0x7cc0ff, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  S('n_tremor', 'Tremor', 'normal', 'legendary', {
    limit: 1, text: 'Destroy all units on the field.',
    fx: [cast(function* (c) { yield* c.destroy([...c.units(0), ...c.units(1)]); }, { cond: (c) => c.units(0).length + c.units(1).length > 0 })],
    art: ['icon', { i: 'quake', c: 0x8f958c, c2: 0x5a3b36, a: 0xff7a2c }],
  }),
  S('n_rekindle', 'Rekindle', 'normal', 'epic', {
    limit: 1, text: 'Summon 1 unit from your grave.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit' }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['icon', { i: 'phoenix', c: 0xff9838, c2: 0xd8432f, a: 0xffe066 }],
  }),
  S('n_dust', 'Dust Devil', 'quick', 'rare', {
    text: 'Destroy 1 Spell or Trap card on the field.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'any', zone: 'field', filter: (s, u, card, d) => d.kind !== 'unit' } })],
    art: ['icon', { i: 'whirl', c: 0xd9b56a, c2: 0x9a6a3c, a: 0xfff1dc }],
  }),
  S('n_treasure', 'Treasure Map', 'normal', 'common', {
    text: 'Look at the top 3 cards of your deck. Add 1 of them to your hand and put the rest on the bottom.',
    fx: [cast(function* (c) {
      const deck = c.s.players[c.me].deck;
      const top = deck.slice(-3).reverse();
      const [pick] = yield* c.choose(top, { kind: 'search', prompt: 'Add 1 card to your hand', ai: 'best' });
      for (const u of top) deck.splice(deck.indexOf(u), 1);
      for (const u of top) if (u !== pick) deck.unshift(u);
      if (pick != null) { deck.push(pick); yield* c.draw(1); }
    }, { cond: (c) => c.deck(c.me).length >= 1 })],
    art: ['icon', { i: 'map', c: 0xf4e2b8, c2: 0x9a6a3c, a: 0xd9483b }],
  }),

  T('n_sinkhole', 'Sinkhole', 'normal', 'common', {
    text: 'When your opponent summons a unit with 1500 or more ATK: destroy it.',
    fx: [cast(function* (c) { if (c.event && c.onField(c.event.uid)) yield* c.destroy(c.event.uid); }, {
      when: 'summon', cond: (c) => c.event && c.onField(c.event.uid) && c.faceUp(c.event.uid) && c.atk(c.event.uid) >= 1500,
    })],
    art: ['icon', { i: 'pit', c: 0x6b5138, c2: 0x2b2f3a, a: 0xff5d73 }],
  }),
  T('n_stonewall', 'Stone Wall', 'normal', 'common', {
    text: 'When an opponent\'s unit declares an attack: negate the attack, then end the Battle Phase.',
    fx: [cast(function* (c) { c.negateAttack(true); }, { when: 'attack' })],
    art: ['icon', { i: 'wall', c: 0x9aa3b5, c2: 0x5f645e, a: 0xf2c14e }],
  }),
  T('n_recoil', 'Recoil Mirror', 'normal', 'rare', {
    text: 'When an opponent\'s unit declares an attack: negate the attack and deal damage to your opponent equal to half its ATK.',
    fx: [cast(function* (c) {
      const a = attacker(c);
      const n = a != null && c.onField(a) ? Math.floor(c.atk(a) / 2) : 0;
      c.negateAttack(false);
      if (n) yield* c.damage(c.opp, n);
    }, { when: 'attack' })],
    art: ['icon', { i: 'mirror', c: 0xb7e8ff, c2: 0x6f7c99, a: 0xffffff }],
  }),
  T('n_prism', 'Prism Reflect', 'normal', 'epic', {
    text: 'When an opponent\'s unit declares an attack: destroy up to 2 units your opponent controls.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { when: 'attack', target: oppUnit({ count: 2, min: 1 }) })],
    art: ['icon', { i: 'prism', c: 0xff9fe8, c2: 0x7fe0ff, a: 0xffffff }],
  }),
  T('n_nullcube', 'Null Cube', 'normal', 'epic', {
    text: 'When your opponent activates a Spell card: negate the activation and destroy it.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'spell' })],
    art: ['icon', { i: 'cube', c: 0x2b2f3a, c2: 0x9b4dff, a: 0xff4fd8 }],
  }),
  T('n_chains', 'Binding Chains', 'cont', 'rare', {
    text: 'Target 1 face-up unit your opponent controls: it cannot attack. When it leaves the field, destroy this card.',
    fx: [
      cast(function* (c) { if (c.target != null) c.attach(c.target); }, { target: oppUnit({ filter: { faceUp: true } }), attach: true }),
      aura((s, src, t) => (src.attach === t.uid ? { noAttack: true } : null)),
    ],
    art: ['icon', { i: 'chain', c: 0x9aa3b5, c2: 0x4b5263, a: 0xf2c14e }],
  }),
  T('n_rebuild', 'Rebuild', 'normal', 'common', {
    text: 'Draw 1 card. If you control no units, draw 2 cards instead.', setValue: 1.2,
    fx: [cast(function* (c) { yield* c.draw(c.units(c.me).length ? 1 : 2); })],
    art: ['icon', { i: 'blocks', c: 0x4fb0ff, c2: 0xf2c14e, a: 0xff5d73 }],
  }),

  M('n_construct', 'Patchwork Construct', 'stone', 'Machine', 4, 1900, 4750, 'rare', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 4.',
    art: ['bot', { c: 0x9a6a3c, c2: 0x5a6272, a: 0xffe066, type: 'walker', size: 1.1 }],
  }),
  M('n_titan', 'Voxel Titan', 'stone', 'Golem', 7, 2700, 6500, 'epic', { min: 2 }, {
    kw: ['pierce'], text: 'Stack: 2 or more units with Tiers totalling 7.\nPierce.',
    art: ['golem', { c: 0x6f7c99, c2: 0x3b4252, a: 0xff5d73, c3: 0xc9d3e0, size: 1.5, crown: true }],
  }),

  // ================================================================ ember: Cinder
  U('e_whelp', 'Cinder Whelp', 'ember', 'Dragon', 2, 1000, 1250, 'common', {
    arch: 'cinder', text: 'Arrive: Deal 400 damage to your opponent.\nFall: Add 1 Cinder Spell from your deck to your hand. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.damage(c.opp, 400); }),
      fall(function* (c) { yield* c.search({ arch: 'cinder', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'cinder', kind: 'spell' }).length > 0 }),
    ],
    art: ['drake', pal('ember', { size: 0.65, wings: true })],
  }),
  U('e_salamander', 'Ashtail Salamander', 'ember', 'Reptile', 3, 1500, 1750, 'common', {
    arch: 'cinder', text: 'Arrive: Send 1 Cinder card from your deck to the grave, then deal 400 damage to your opponent. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'cinder' }); yield* c.damage(c.opp, 400); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'cinder' }).length > 0 })],
    art: ['lizard', pal('ember', { c: 0xe8862e, c2: 0x8c2a1f })],
  }),
  U('e_drake', 'Kiln Drake', 'ember', 'Dragon', 4, 1800, 2750, 'common', {
    arch: 'cinder', kw: ['pierce'], text: 'Pierce.\nArrive: If you control another Dragon, summon 1 Ember Egg from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', { fn: (s, u, card, d) => d.id === 'e_egg' }); }, { nameOnce: true, cond: (c) => c.units(c.me, { kin: 'Dragon' }).some((u) => u !== c.uid) && c.canSummonFrom('deck', { fn: (s, u, card, d) => d.id === 'e_egg' }) })],
    art: ['drake', pal('ember', { c: 0xb5533c, c3: 0xffd27a, wings: false, horns: true, size: 0.9 })],
  }),
  U('e_egg', 'Ember Egg', 'ember', 'Dragon', 1, 0, 4000, 'common', {
    arch: 'cinder', value: 0.5, text: 'Fall: Add 1 Cinder unit with Tier 4 or lower from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ kind: 'unit', arch: 'cinder', maxTier: 4 }); })],
    art: ['egg', pal('ember')],
  }),
  U('e_lancer', 'Cinder Lancer', 'ember', 'Warrior', 4, 1600, 3000, 'rare', {
    arch: 'cinder', text: 'Act (once per turn): Discard 1 card; destroy 1 unit your opponent controls with less ATK than this card, then deal 500 damage to your opponent.',
    fx: [act(function* (c) {
      const t = c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid));
      const [x] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit with less ATK' });
      if (x == null) return;
      yield* c.destroy(x);
      yield* c.damage(c.opp, 500);
    }, { once: true, cost: { discard: 1 }, cond: (c) => c.units(c.opp).some((u) => c.atk(u) < c.atk(c.uid)) })],
    art: ['knight', { c: 0x8c2a1f, c2: 0x3b2a1e, c3: 0xd9a066, a: 0xffb259, weapon: 'lance', helm: 'horns' }],
  }),
  U('e_wyvern', 'Pyre Wyvern', 'ember', 'Dragon', 5, 2200, 3500, 'rare', {
    arch: 'cinder', text: 'Arrive: Deal 500 damage to your opponent for each Dragon you control (up to 1500).',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 500 * Math.min(3, c.units(c.me, { kin: 'Dragon' }).length)); })],
    art: ['drake', pal('ember', { c: 0xff7a2c, c2: 0x8c2a1f, wings: true, neck: 2, size: 1.05 })],
  }),
  U('e_magma', 'Magmaheart Dragon', 'ember', 'Dragon', 7, 2700, 5250, 'epic', {
    arch: 'cinder', offer: archOffer('cinder'), text: 'If you control a Cinder unit, this needs only 1 offering.\nArrive: Destroy 1 unit your opponent controls.', value: 0.4,
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit() })],
    art: ['drake', pal('ember', { c: 0x3b2a2a, c2: 0x1e1414, c3: 0xff7a2c, a: 0xffe066, wings: true, horns: true, spikes: true, size: 1.3 })],
  }),
  U('e_sovereign', 'Cinder Sovereign', 'ember', 'Dragon', 8, 3000, 6250, 'legendary', {
    arch: 'cinder', limit: 1, kw: ['pierce'],
    text: 'Pierce.\nArrive: Deal 200 damage to your opponent for each Cinder card in your grave (max 1600).',
    fx: [arrive(function* (c) {
      const n = c.grave(c.me, { arch: 'cinder' }).length;
      if (n) yield* c.damage(c.opp, Math.min(1600, n * 200));
    })],
    art: ['drake', pal('ember', { c: 0xd8432f, c2: 0x5a1a12, c3: 0xffe066, a: 0xffffff, wings: true, horns: true, spikes: true, crown: true, size: 1.45 })],
  }),
  S('e_breath', 'Flame Breath', 'normal', 'common', {
    arch: 'cinder', handValue: 1.1, text: 'Deal 600 damage to your opponent. If you control a Dragon, deal 1000 instead.',
    fx: [cast(function* (c) { yield* c.damage(c.opp, c.units(c.me, { kin: 'Dragon', faceUp: true }).length ? 1000 : 600); })],
    art: ['icon', { i: 'flame', ...PAL.ember }],
  }),
  S('e_nest', 'Ignite the Nest', 'normal', 'rare', {
    arch: 'cinder', text: 'Add 1 Cinder unit from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search({ kind: 'unit', arch: 'cinder' }); }, { cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'cinder' }).length > 0 })],
    art: ['icon', { i: 'nest', c: 0x9a6a3c, c2: 0x6e4a28, a: 0xff7a2c }],
  }),
  S('e_rift', 'Volcanic Rift', 'terrain', 'rare', {
    arch: 'cinder', theme: 'lava', text: 'All Ember units gain 300 ATK. All Tide units lose 300 ATK.\nOnce per turn, when you summon a Cinder unit: deal 400 damage to your opponent.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'ember') ? { atk: 300 } : unitUp(t) && isEl(t, 'tide') ? { atk: -300 } : null)),
      watch('summon', function* (c) { yield* c.damage(c.opp, 400); }, { once: true, cond: (c) => c.extra.player === c.me && isA(c, c.extra.uid, 'cinder') })],
    art: ['icon', { i: 'volcano', ...PAL.ember }],
  }),
  T('e_backdraft', 'Backdraft', 'normal', 'rare', {
    arch: 'cinder', text: 'When an opponent\'s unit declares an attack: negate the attack, then deal damage to your opponent equal to half the attacker\'s ATK.',
    fx: [cast(function* (c) { const a = attacker(c); if (a == null) return; const n = c.atk(a); c.negateAttack(false); yield* c.damage(c.opp, Math.floor(n / 2)); }, { when: 'attack', cond: (c) => attacker(c) != null })],
    art: ['icon', { i: 'flame', c: 0xff5d73, c2: 0x8c2a1f, a: 0xffe066, burst: true }],
  }),
  M('e_spire', 'Infernal Spire', 'ember', 'Construct', 6, 2400, 4500, 'epic', { min: 2, some: EMBER }, {
    arch: 'cinder', kw: ['pierce'], text: 'Stack: 2 or more units, including an Ember unit, with Tiers totalling 6.\nPierce.\nArrive: Deal 600 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 600); })],
    art: ['tower', pal('ember', { c: 0x3b2a2a, c2: 0x1e1414, a: 0xff7a2c })],
  }),
  M('e_colossus', 'Dragonforge Colossus', 'ember', 'Dragon', 8, 2900, 6250, 'legendary', { min: 2, some: (d) => d.kin === 'Dragon' }, {
    arch: 'cinder', kw: ['twin'], text: 'Stack: 2 or more units, including a Dragon, with Tiers totalling 8.\nTwin.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back' } })],
    art: ['drake', { c: 0x6f7c99, c2: 0x3b4252, c3: 0xff7a2c, a: 0xffe066, wings: true, horns: true, spikes: true, armor: true, size: 1.5 }],
  }),

  // ================================================================ tide: Reef
  U('t_crab', 'Shellback Crab', 'tide', 'Aqua', 3, 500, 4250, 'common', {
    arch: 'reef', kw: ['guard'], text: 'Guard.\nFall: Return 1 unit your opponent controls to the hand.',
    fx: [fall(function* (c) { const [t] = yield* c.choose(c.units(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 unit to the hand' }); if (t != null) yield* c.bounce(t); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['crab', pal('tide', { c: 0xe8662e, c2: 0x9a3a1e, a: 0x7ffcff })],
  }),
  U('t_eel', 'Volt Eel', 'tide', 'Serpent', 3, 1300, 2250, 'common', {
    arch: 'reef', text: 'Arrive: Return 1 unit your opponent controls with Tier 4 or lower to the hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { nameOnce: true, target: oppUnit({ filter: { maxTier: 4 } }) })],
    art: ['serpent', pal('tide', { c: 0x2fa39a, c2: 0x1d5f5a, a: 0xffe066, fins: true, size: 0.8 })],
  }),
  U('t_scout', 'Reef Scout', 'tide', 'Aqua', 2, 900, 1750, 'common', {
    arch: 'reef', text: 'Arrive: Draw 2 cards, then discard 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(2); yield* c.discard(c.me, 1); })],
    art: ['knight', { c: 0x2f7fd8, c2: 0x1d4f8c, c3: 0x6fd6ff, a: 0xffe066, head: 'fish', weapon: 'spear' }],
  }),
  U('t_serpent', 'Coil Serpent', 'tide', 'Serpent', 4, 1800, 2750, 'common', {
    arch: 'reef', text: 'Arrive: Return 1 Spell or Trap your opponent controls to the hand.\nWhen this deals battle damage to your opponent: draw 1 card.',
    fx: [
      arrive(function* (c) { const [t] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 Spell or Trap to the hand' }); if (t != null) yield* c.bounce(t); }, { cond: (c) => c.backs(c.opp).length > 0 }),
      hit(function* (c) { yield* c.draw(1); }),
    ],
    art: ['serpent', pal('tide', { coils: 2 })],
  }),
  U('t_mira', 'Tidecaller Mira', 'tide', 'Mage', 4, 1500, 3750, 'rare', {
    arch: 'reef', text: 'Act (once per turn): Discard 1 card; return 1 face-up unit your opponent controls with Tier 5 or lower to the hand.',
    fx: [act(function* (c) { yield* c.bounce(c.targets); }, { cost: { discard: 1 }, target: oppUnit({ filter: { faceUp: true, maxTier: 5 } }) })],
    art: ['mage', { c: 0x2f7fd8, c2: 0x9fe3ff, c3: 0x8fd0c8, a: 0x7ffcff, hat: 'hood', staff: true }],
  }),
  U('t_turtle', 'Bastion Turtle', 'tide', 'Aqua', 5, 1100, 6500, 'rare', {
    arch: 'reef', kw: ['guard', 'sturdy'], text: 'Guard. Sturdy.\nArrive: Draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['crab', pal('tide', { c: 0x5fa03e, c2: 0x2f5a3a, c3: 0x9fe3ff, shell: 'turtle', size: 1.15 })],
  }),
  U('t_kraken', 'Abyssal Kraken', 'tide', 'Aqua', 7, 2700, 5750, 'epic', {
    arch: 'reef', offer: archOffer('reef'), text: 'If you control a Reef unit, this needs only 1 offering.\nArrive: Return up to 2 cards your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: { side: 'opp', zone: 'field', count: 2, min: 1 } })],
    art: ['kraken', pal('tide', { c: 0x7a55b0, c2: 0x3d2466, a: 0x7ffcff })],
  }),
  U('t_leviathan', 'Grid Leviathan', 'tide', 'Serpent', 8, 2900, 7500, 'legendary', {
    arch: 'reef', limit: 1, kw: ['ward'], text: 'Ward.\nArrive: Return all face-up units your opponent controls with 2000 or less ATK to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.units(c.opp, { faceUp: true, maxAtk: 2000 })); })],
    art: ['serpent', pal('tide', { c: 0x1d4f8c, c2: 0x0f2a4f, c3: 0x9fe3ff, a: 0xffffff, fins: true, crown: true, coils: 3, size: 1.5 })],
  }),
  S('t_riptide', 'Riptide', 'normal', 'common', {
    arch: 'reef', text: 'Return 1 unit on the field with Tier 6 or lower to its owner\'s hand.',
    fx: [cast(function* (c) { yield* c.bounce(c.targets); }, { target: anyUnit({ filter: { maxTier: 6 } }) })],
    art: ['icon', { i: 'wave', ...PAL.tide }],
  }),
  S('t_divers', 'Pearl Divers', 'normal', 'rare', {
    arch: 'reef', text: 'Draw 1 card. If you control a Tide unit, draw 2 cards instead.',
    fx: [cast(function* (c) { yield* c.draw(c.units(c.me, { el: 'tide', faceUp: true }).length ? 2 : 1); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'pearl', c: 0xfff6e0, c2: 0x2f7fd8, a: 0xff9fb8 }],
  }),
  S('t_sunken', 'Sunken Grid', 'terrain', 'rare', {
    arch: 'reef', theme: 'water', text: 'All Tide units gain 200 ATK and 1000 HP.\nOnce per turn (Act): Return 1 Tide unit you control to your hand; draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'tide') ? { atk: 200, hp: 1000 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose(c.units(c.me, { el: 'tide' }), { kind: 'pick', ai: 'low', prompt: 'Return 1 Tide unit to your hand' });
        if (u == null) return;
        yield* c.bounce(u);
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.units(c.me, { el: 'tide' }).length > 0 })],
    art: ['icon', { i: 'reef', ...PAL.tide }],
  }),
  T('t_whirlpool', 'Whirlpool', 'normal', 'common', {
    arch: 'reef', text: 'When an opponent\'s unit declares an attack: return that unit to the hand.',
    fx: [cast(function* (c) { const a = attacker(c); if (a != null) { c.negateAttack(); yield* c.bounce(a); } }, { when: 'attack' })],
    art: ['icon', { i: 'whirl', c: 0x2f7fd8, c2: 0x1d4f8c, a: 0x9fe3ff }],
  }),
  M('t_citadel', 'Coral Citadel', 'tide', 'Aqua', 5, 1500, 6750, 'rare', { min: 2, some: (d) => d.el === 'tide' }, {
    arch: 'reef', kw: ['guard'], text: 'Stack: 2 or more units, including a Tide unit, with Tiers totalling 5.\nGuard.\nArrive: Return 1 card your opponent controls to the hand.\nAt the start of your turn: gain 500 LP.',
    fx: [
      arrive(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; const [x] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Return 1 card to the hand' }); if (x != null) yield* c.bounce(x); }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 }),
      atStart(function* (c) { yield* c.heal(c.me, 500); }),
    ],
    art: ['tower', pal('tide', { c: 0xff8f8f, c2: 0xc85a6a, a: 0x9fe3ff, coral: true })],
  }),
  M('t_hydra', 'Maelstrom Hydra', 'tide', 'Serpent', 7, 2600, 5500, 'epic', { min: 2, some: (d) => d.el === 'tide' }, {
    arch: 'reef', kw: ['twin'], text: 'Stack: 2 or more units, including a Tide unit, with Tiers totalling 7.\nTwin.\nArrive: Return up to 2 units your opponent controls to the hand.',
    fx: [arrive(function* (c) { const t = c.units(c.opp); yield* c.bounce(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Return up to 2 units to the hand' })); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x2fa39a, c2: 0x1d5f5a, heads: 3, fins: true, size: 1.35 })],
  }),

  // ================================================================ grove: Moss
  U('g_seedling', 'Moss Seedling', 'grove', 'Plant', 1, 200, 1500, 'common', {
    arch: 'moss', value: 0.5, text: 'Arrive: Add 1 Moss Spell from your deck to your hand. Once per turn by name.\nFall: Summon 1 Sprout token (Tier 1, 300 ATK / 750 HP).',
    fx: [
      arrive(function* (c) { yield* c.search({ arch: 'moss', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'moss', kind: 'spell' }).length > 0 }),
      fall(function* (c) { yield* c.token('tok_sprout', 1); }, { cond: (c) => c.free(c.me) > 0 }),
    ],
    art: ['sprout', pal('grove', { c: 0x86c456, flower: true })],
  }),
  U('g_fox', 'Thicket Fox', 'grove', 'Beast', 3, 1300, 2000, 'common', {
    arch: 'moss', text: 'Arrive: Summon 1 Sprout token.',
    fx: [arrive(function* (c) { yield* c.token('tok_sprout', 1); })],
    art: ['beast', { c: 0xe8862e, c2: 0x8a5a34, c3: 0xfff1dc, a: 0x5fa03e, ears: 'point', tail: 'bushy', size: 0.75, leaves: true }],
  }),
  U('g_boar', 'Bramble Boar', 'grove', 'Beast', 4, 1700, 3000, 'common', {
    arch: 'moss', kw: ['pierce'], text: 'Pierce.\nArrive: Summon 1 Sprout token.\nGains 300 ATK for each token you control.',
    fx: [
      arrive(function* (c) { yield* c.token('tok_sprout', 1); }, { cond: (c) => c.free(c.me) > 0 }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * s.players[src.side].units.filter((u) => u != null && s.cards[u].token).length } : null)),
    ],
    art: ['beast', { c: 0x6b5138, c2: 0x3b2a1e, c3: 0xfff1dc, a: 0x5fa03e, ears: 'round', tusks: true, tail: 'thin', size: 0.9, leaves: true, bulk: 1 }],
  }),
  U('g_elm', 'Grove Warden Elm', 'grove', 'Plant', 4, 1300, 4250, 'rare', {
    arch: 'moss', value: 0.6, text: 'At the start of your turn: gain 400 LP.\nAct (once per turn): Offer 1 Sprout token; draw 1 card.',
    fx: [
      atStart(function* (c) { yield* c.heal(c.me, 400); }),
      act(function* (c) { yield* c.draw(1); }, { cost: { offer: { count: 1, filter: { token: true } } } }),
    ],
    art: ['treant', pal('grove', { c: 0x8a5a34, c2: 0x4f9a3e, size: 0.85 })],
  }),
  U('g_bear', 'Mossback Bear', 'grove', 'Beast', 5, 2000, 4500, 'rare', {
    arch: 'moss', text: 'Gains 200 ATK for each other Grove unit you control.',
    fx: [aura((s, src, t) => {
      if (t.uid !== src.uid || !unitUp(t)) return null;
      const n = unitsOf(s, t.side).filter((u) => u !== t.uid && s.cards[u].faceUp && CARDS[s.cards[u].id].el === 'grove').length;
      return n ? { atk: 200 * n } : null;
    })],
    art: ['beast', { c: 0x6b4a2c, c2: 0x3b2a1e, c3: 0xc8a070, a: 0x5fa03e, ears: 'round', tail: 'stub', size: 1.1, bulk: 2, moss: true }],
  }),
  U('g_treant', 'Elder Treant', 'grove', 'Plant', 6, 2000, 6500, 'epic', {
    arch: 'moss', text: 'Arrive: Summon 2 Sprout tokens.',
    fx: [arrive(function* (c) { yield* c.token('tok_sprout', 2); })],
    art: ['treant', pal('grove', { c: 0x6e4a28, c2: 0x3f8a3a, size: 1.25, flowers: true })],
  }),
  U('g_titan', 'Verdant Titan', 'grove', 'Beast', 8, 2800, 7000, 'legendary', {
    arch: 'moss', limit: 1, text: 'Gains 100 ATK for each Grove card in your grave.\nArrive: Gain 1000 LP.',
    fx: [
      arrive(function* (c) { yield* c.heal(c.me, 1000); }),
      aura((s, src, t) => {
        if (t.uid !== src.uid || !unitUp(t)) return null;
        const n = s.players[t.side].grave.filter((u) => CARDS[s.cards[u].id].el === 'grove').length;
        return n ? { atk: 100 * n } : null;
      }),
    ],
    art: ['beast', { c: 0x5a6b48, c2: 0x2f3a2a, c3: 0xc8e07a, a: 0xffd23c, ears: 'none', tusks: true, tail: 'stub', size: 1.45, bulk: 2, moss: true, horns: true, trees: true }],
  }),
  S('g_bloom', 'Bloom Burst', 'normal', 'common', {
    arch: 'moss', text: 'Summon 2 Sprout tokens.',
    fx: [cast(function* (c) { yield* c.token('tok_sprout', 2); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'flower', c: 0xff9fb8, c2: 0x4f9a3e, a: 0xffd23c }],
  }),
  S('g_sap', 'Sap Remedy', 'quick', 'common', {
    arch: 'moss', handValue: 1.3, setValue: 1.6, text: 'Gain 1000 LP (1600 if you control a Grove unit), then draw 1 card.',
    fx: [cast(function* (c) { yield* c.heal(c.me, c.units(c.me, { el: 'grove', faceUp: true }).length ? 1600 : 1000); yield* c.draw(1); })],
    art: ['icon', { i: 'potion', c: 0x86c456, c2: 0x9a6a3c, a: 0xffd23c }],
  }),
  S('g_call', 'Call of the Thicket', 'normal', 'rare', {
    arch: 'moss', text: 'Add 1 Moss unit from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search({ kind: 'unit', arch: 'moss' }); }, { cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'moss' }).length > 0 })],
    art: ['icon', { i: 'leaf', ...PAL.grove }],
  }),
  S('g_overgrown', 'Overgrown Grid', 'terrain', 'rare', {
    arch: 'moss', theme: 'forest', text: 'All Grove units gain 300 ATK and 750 HP.\nOnce per turn (Act): Summon 1 Sprout token.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'grove') ? { atk: 300, hp: 750 } : null)),
      act(function* (c) { yield* c.token('tok_sprout', 1); }, { once: true, cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'forest', ...PAL.grove }],
  }),
  T('g_thorn', 'Thorn Snare', 'normal', 'common', {
    arch: 'moss', text: 'When an opponent\'s unit declares an attack: destroy it, then summon 1 Sprout token.',
    fx: [cast(function* (c) { const a = attacker(c); if (a != null) yield* c.destroy(a); if (c.free(c.me) > 0) yield* c.token('tok_sprout', 1); }, { when: 'attack', cond: (c) => attacker(c) != null })],
    art: ['icon', { i: 'thorn', c: 0x4f9a3e, c2: 0x2f6a2a, a: 0xff5d73 }],
  }),
  M('g_rootmother', 'Rootmother', 'grove', 'Plant', 5, 2200, 5000, 'epic', { min: 2, some: (d) => d.el === 'grove' }, {
    arch: 'moss', text: 'Stack: 2 or more units, including a Grove unit, with Tiers totalling 5.\nYour other Grove units gain 300 ATK.\nArrive: Summon 1 Sprout token.',
    fx: [
      arrive(function* (c) { yield* c.token('tok_sprout', 1); }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isEl(t, 'grove') ? { atk: 300 } : null)),
    ],
    art: ['treant', pal('grove', { c: 0x5a3d28, c2: 0x8f5ab0, a: 0xff9fb8, size: 1.15, flowers: true, mother: true })],
  }),
  M('g_worldtree', 'World-Tree Bastion', 'grove', 'Plant', 7, 2400, 7500, 'legendary', { min: 2, some: (d) => d.el === 'grove' }, {
    arch: 'moss', text: 'Stack: 2 or more units, including a Grove unit, with Tiers totalling 7.\nFall: Summon 3 Sprout tokens.',
    fx: [fall(function* (c) { yield* c.token('tok_sprout', 3); })],
    art: ['treant', pal('grove', { c: 0x8a6a45, c2: 0x5fc55a, a: 0xffd23c, size: 1.5, flowers: true, tower: true })],
  }),

  // ================================================================ stone: Brick
  U('s_pebble', 'Pebble Golem', 'stone', 'Golem', 1, 200, 2500, 'common', {
    arch: 'brick', stackAs: [2], text: 'When used for a Stack Summon, this card can count as Tier 2.\nFall: If this card was used as a Stack material, draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { cond: (c) => c.extra.reason === 'stack' })],
    art: ['golem', pal('stone', { size: 0.55, round: true })],
  }),
  U('s_mason', 'Mason Bot', 'stone', 'Machine', 2, 600, 3000, 'common', {
    arch: 'brick', text: 'Arrive: Add 1 "Brickforge" from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 's_brickforge' }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 's_brickforge' }).length > 0 })],
    art: ['bot', { c: 0xd9a03c, c2: 0x5a6272, a: 0x7cf0ff, type: 'walker', trowel: true }],
  }),
  U('s_cobble', 'Cobble Guardian', 'stone', 'Golem', 4, 900, 5000, 'common', {
    arch: 'brick', kw: ['guard'], text: 'Guard.\nFall: Add 1 Brick unit from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'brick', kind: 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'brick', kind: 'unit' }).length > 0 })],
    art: ['golem', pal('stone', { shield: true })],
  }),
  U('s_brute', 'Rubble Brute', 'stone', 'Golem', 4, 1800, 1500, 'common', {
    arch: 'brick', text: 'Gains 700 ATK while attacking a unit.\nArrive: Summon 1 Tier 2 or lower Stone unit from your grave.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && s.dmgStep && s.dmgStep.a === t.uid && s.dmgStep.t != null ? { atk: 700 } : null)),
      arrive(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', el: 'stone', maxTier: 2, mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { kind: 'unit', el: 'stone', maxTier: 2, mono: false }) }),
    ],
    art: ['golem', pal('stone', { c: 0xa0826a, c2: 0x6b5138, a: 0xff7a2c, horns: true, size: 1.0 })],
  }),
  U('s_hauler', 'Quarry Hauler', 'stone', 'Machine', 3, 1000, 3750, 'rare', {
    arch: 'brick', text: 'Arrive: You may summon 1 Tier 2 or lower Stone unit from your deck.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', { kind: 'unit', el: 'stone', maxTier: 2, mono: false }); }, {
      optional: true, cond: (c) => c.canSummonFrom('deck', { kind: 'unit', el: 'stone', maxTier: 2, mono: false }),
    })],
    art: ['bot', { c: 0xf2c14e, c2: 0x3b4252, a: 0xff9838, type: 'cart' }],
  }),
  U('s_granite', 'Granite Golem', 'stone', 'Golem', 6, 2200, 6500, 'rare', {
    arch: 'brick', kw: ['sturdy'], text: 'Sturdy.\nArrive: Summon 1 Tier 4 or lower Stone unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', el: 'stone', maxTier: 4, mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { kind: 'unit', el: 'stone', maxTier: 4, mono: false }) })],
    art: ['golem', pal('stone', { c: 0x9aa3a8, c2: 0x5f645e, a: 0x7cf0ff, crystals: true, size: 1.2 })],
  }),
  U('s_juggernaut', 'Obsidian Juggernaut', 'stone', 'Golem', 7, 2700, 7000, 'epic', {
    arch: 'brick', kw: ['pierce', 'ward'], text: 'Pierce. Ward.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; const [x] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }); if (x != null) yield* c.destroy(x); }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['golem', { c: 0x2b2f3a, c2: 0x15171f, c3: 0x4b5263, a: 0xff4fd8, crystals: true, size: 1.35, horns: true }],
  }),
  U('s_first', 'The First Block', 'stone', 'Golem', 8, 2500, 8000, 'legendary', {
    arch: 'brick', limit: 1, kw: ['ward'], text: 'Ward.\nArrive: Summon 1 Stone unit from your grave.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'stone' }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['golem', { c: 0xf2c14e, c2: 0xb98a22, c3: 0xfff1dc, a: 0x7cf0ff, crown: true, crystals: true, size: 1.5 }],
  }),
  S('s_brickforge', 'Brickforge', 'normal', 'rare', {
    arch: 'brick', value: 0.4,
    text: 'Stack Summon 1 Monolith from your Forge, using units from your field and/or grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true }); }, { cond: (c) => c.canStackFromForgeWith(true) })],
    art: ['icon', { i: 'anvil', c: 0x5a6272, c2: 0x3b4252, a: 0xff9838 }],
  }),
  S('s_fortify', 'Fortify', 'quick', 'common', {
    arch: 'brick', text: 'Target 1 unit you control: it recovers all its HP, and gains 2500 HP until the end of this turn. Then draw 1 card.',
    fx: [cast(function* (c) { if (c.target == null) return; yield* c.mend(c.target); yield* c.buff(c.target, 0, 2500); yield* c.draw(1); }, { target: myUnit() })],
    art: ['icon', { i: 'shield', c: 0x8f958c, c2: 0x5f645e, a: 0x7cf0ff, brick: true }],
  }),
  S('s_quarry', 'Quarry Grid', 'terrain', 'rare', {
    arch: 'brick', theme: 'quarry', text: 'All Stone units gain 100 ATK and 1250 HP.\nOnce per turn, when its controller Stack Summons a unit: they draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'stone') ? { atk: 100, hp: 1250 } : null)),
      watch('summon', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.how === 'stack' })],
    art: ['icon', { i: 'quarry', ...PAL.stone }],
  }),
  T('s_avalanche', 'Avalanche', 'normal', 'rare', {
    arch: 'brick', text: 'When an opponent\'s unit attacks a Stone unit you control: destroy the attacker.',
    fx: [cast(function* (c) {
      const a = attacker(c);
      if (a != null && c.onField(a)) yield* c.destroy(a);
    }, {
      when: 'attack',
      cond: (c) => { const a = attacker(c), d = attacked(c); return a != null && d != null && c.onField(d) && c.sideOf(d) === c.me && c.is(d, { el: 'stone' }); },
    })],
    art: ['icon', { i: 'rocks', c: 0xc9c3b5, c2: 0x8f958c, a: 0xdff1ff }],
  }),
  M('s_bastion', 'Bastion Monolith', 'stone', 'Golem', 6, 1800, 7500, 'rare', { min: 2, some: (d) => d.el === 'stone' }, {
    arch: 'brick', kw: ['guard', 'sturdy'], text: 'Stack: 2 or more units, including a Stone unit, with Tiers totalling 6.\nGuard. Sturdy.',
    art: ['tower', pal('stone', { c: 0x9aa3a8, c2: 0x5f645e, a: 0x7cf0ff })],
  }),
  M('s_cathedral', 'Cathedral Golem', 'stone', 'Golem', 9, 3200, 8000, 'legendary', { min: 3 }, {
    arch: 'brick', text: 'Stack: 3 or more units with Tiers totalling 9.\nArrive: Destroy all Spell and Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); })],
    art: ['golem', { c: 0xe9e4d4, c2: 0x9aa3b5, c3: 0xfff6e0, a: 0x8ff3ff, crown: true, crystals: true, size: 1.6, windows: true }],
  }),

  // ================================================================ lumen: Halo
  U('l_squire', 'Dawn Squire', 'lumen', 'Warrior', 2, 900, 2000, 'common', {
    arch: 'halo', text: 'Arrive: Add 1 Equip Spell from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'spell', sub: 'equip' }); }, { cond: (c) => c.deck(c.me, { kind: 'spell', sub: 'equip' }).length > 0 })],
    art: ['knight', { c: 0xe9e4d4, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0xf2c14e, weapon: 'sword', helm: 'none', hair: 0xe8862e, size: 0.85 }],
  }),
  U('l_archer', 'Halo Archer', 'lumen', 'Warrior', 3, 1100, 1750, 'common', {
    arch: 'halo', kw: ['swift'], text: 'Swift (can attack directly).\nWhen this deals battle damage to your opponent: add 1 Equip Spell from your grave to your hand.',
    fx: [hit(function* (c) { yield* c.recover({ kind: 'spell', fn: (s, u, card, d) => d.sub === 'equip' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell', fn: (s, u, card, d) => d.sub === 'equip' }).length > 0 })],
    art: ['knight', { c: 0xfff6e0, c2: 0x5fa03e, c3: 0xf2d0b0, a: 0x8ff3ff, weapon: 'bow', helm: 'hood', hair: 0xf2c14e }],
  }),
  U('l_knight', 'Sunsteel Knight', 'lumen', 'Warrior', 4, 1700, 3000, 'common', {
    arch: 'halo', text: 'Gains 500 ATK while equipped with an Equip Spell.\nArrive: Equip 1 Equip Spell from your deck to this card. Once per turn by name.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) && equipped(s, t) ? { atk: 500 } : null)),
      arrive(function* (c) {
        const [e] = yield* c.choose(c.deck(c.me, { kind: 'spell', fn: (s, u, card, d) => d.sub === 'equip' }), { kind: 'pick', ai: 'best', prompt: 'Equip 1 Equip Spell from your deck' });
        if (e == null) return;
        if (yield* c.toBack(e)) c.s.cards[e].attach = c.uid;
      }, { nameOnce: true, cond: (c) => c.s.players[c.me].back.includes(null) && c.deck(c.me, { kind: 'spell', fn: (s, u, card, d) => d.sub === 'equip' }).length > 0 }),
    ],
    art: ['knight', { c: 0xe9e4d4, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0xf2c14e, weapon: 'sword', shield: true, helm: 'plume', cape: 0xd9483b }],
  }),
  U('l_cleric', 'Lantern Cleric', 'lumen', 'Mage', 3, 800, 3750, 'common', {
    arch: 'halo', text: 'Arrive: Gain 800 LP.\nFall: Add 1 Halo unit from your deck to your hand. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.heal(c.me, 800); }),
      fall(function* (c) { yield* c.search({ arch: 'halo', kind: 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'halo', kind: 'unit' }).length > 0 }),
    ],
    art: ['mage', { c: 0xfff6e0, c2: 0xd9a03c, c3: 0xf2d0b0, a: 0xffe066, hat: 'hood', lantern: true }],
  }),
  U('l_paladin', 'Aegis Paladin', 'lumen', 'Warrior', 5, 2100, 4750, 'rare', {
    arch: 'halo', text: 'Your other Halo units gain 300 ATK.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'halo') ? { atk: 300 } : null))],
    art: ['knight', { c: 0xd9a03c, c2: 0xfff6e0, c3: 0xf2c9a0, a: 0x8ff3ff, weapon: 'hammer', shield: true, helm: 'crown', cape: 0x4f7fd0, size: 1.1 }],
  }),
  U('l_seraph', 'Seraph of Facets', 'lumen', 'Fairy', 7, 2600, 5750, 'epic', {
    arch: 'halo', kw: ['twin'], offer: archOffer('halo'), text: 'If you control a Halo unit, this needs only 1 offering.\nTwin.\nArrive: Add 1 Equip Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ kind: 'spell', sub: 'equip' }); })],
    art: ['knight', { c: 0xfff6e0, c2: 0x8ff3ff, c3: 0xf2d0b0, a: 0xffe066, weapon: 'spear', helm: 'halo', wings: true, hair: 0xfff1a0, size: 1.2 }],
  }),
  U('l_solaris', 'Solaris, Prism Crown', 'lumen', 'Fairy', 8, 3000, 7000, 'legendary', {
    arch: 'halo', limit: 1, text: 'Arrive: Destroy all face-down cards your opponent controls.',
    fx: [arrive(function* (c) {
      const P = c.s.players[c.opp];
      yield* c.destroy([...P.units, ...P.back].filter((u) => u != null && !c.s.cards[u].faceUp));
    })],
    art: ['knight', { c: 0xf2c14e, c2: 0xfff6e0, c3: 0xfff1dc, a: 0xffffff, weapon: 'staff', helm: 'sun', wings: true, cape: 0xfff6e0, size: 1.4 }],
  }),
  S('l_blade', 'Prism Blade', 'equip', 'common', {
    arch: 'halo', text: 'Equip to a unit you control. It gains 700 ATK.\nWhen this card is sent to the grave: add 1 Halo unit from your deck to your hand.',
    fx: [
      cast(function* (c) { c.attach(c.target); }, { target: myUnit({ filter: { faceUp: true } }) }),
      aura((s, src, t) => (src.attach === t.uid ? { atk: 700 } : null)),
      leave(function* (c) { yield* c.search({ arch: 'halo', kind: 'unit' }); }, { cond: (c) => c.deck(c.me, { arch: 'halo', kind: 'unit' }).length > 0 }),
    ],
    art: ['icon', { i: 'sword', c: 0x8ff3ff, c2: 0xd9a03c, a: 0xffffff }],
  }),
  S('l_aegis', 'Radiant Aegis', 'equip', 'rare', {
    arch: 'halo', text: 'Equip to a unit you control. It gains 1000 HP and cannot be destroyed by battle (it holds on with 1 HP).',
    fx: [
      cast(function* (c) { c.attach(c.target); }, { target: myUnit({ filter: { faceUp: true } }) }),
      aura((s, src, t) => (src.attach === t.uid ? { hp: 1000, battleSafe: true } : null)),
    ],
    art: ['icon', { i: 'shield', c: 0xf2c14e, c2: 0xfff6e0, a: 0x8ff3ff, halo: true }],
  }),
  S('l_vow', 'Knight\'s Vow', 'quick', 'rare', {
    arch: 'halo', text: 'Target 1 face-up unit you control: it gains 800 ATK and Pierce until the end of this turn. Then add 1 Equip Spell from your grave to your hand.',
    fx: [cast(function* (c) {
      if (c.target != null && c.s.cards[c.target]) yield* c.buff(c.target, 800, 0, { kw: ['pierce'] });
      yield* c.recover({ kind: 'spell', fn: (s, u, card, d) => d.sub === 'equip' });
    }, { target: myUnit({ filter: { faceUp: true } }) })],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0xd9a03c, a: 0xffffff }],
  }),
  S('l_nave', 'Sunlit Nave', 'terrain', 'rare', {
    arch: 'halo', theme: 'temple', text: 'All Lumen units gain 300 ATK and 500 HP.\nOnce per turn (Act): Add 1 Equip Spell from your grave to your hand.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'lumen') ? { atk: 300, hp: 500 } : null)),
      act(function* (c) { yield* c.recover({ kind: 'spell', fn: (s, u, card, d) => d.sub === 'equip' }); }, { once: true, cond: (c) => c.grave(c.me, { kind: 'spell', fn: (s, u, card, d) => d.sub === 'equip' }).length > 0 })],
    art: ['icon', { i: 'temple', ...PAL.lumen }],
  }),
  T('l_glare', 'Holy Glare', 'normal', 'rare', {
    arch: 'halo', text: 'When an opponent\'s unit declares an attack: negate the attack and end the Battle Phase.',
    fx: [cast(function* (c) { c.negateAttack(true); }, { when: 'attack' })],
    art: ['icon', { i: 'sun', c: 0xfff1a0, c2: 0xf2c14e, a: 0xffffff }],
  }),
  M('l_choir', 'Choir Bastion', 'lumen', 'Fairy', 6, 2300, 5250, 'epic', { min: 2, some: (d) => d.el === 'lumen' }, {
    arch: 'halo', text: 'Stack: 2 or more units, including a Lumen unit, with Tiers totalling 6.\nArrive: Add 1 Equip Spell from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'spell', sub: 'equip' }); })],
    art: ['tower', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, bells: true })],
  }),
  M('l_archon', 'Prismatic Archon', 'lumen', 'Fairy', 8, 2900, 6250, 'legendary', { min: 2, some: (d) => d.el === 'lumen' }, {
    arch: 'halo', kw: ['twin', 'ward'], text: 'Stack: 2 or more units, including a Lumen unit, with Tiers totalling 8.\nTwin. Ward.',
    art: ['knight', { c: 0x8ff3ff, c2: 0xff9fe8, c3: 0xfff6e0, a: 0xffffff, weapon: 'spear', helm: 'halo', wings: true, crystal: true, size: 1.45 }],
  }),

  // ================================================================ umbra: Hex
  U('u_imp', 'Hex Imp', 'umbra', 'Fiend', 2, 1100, 1500, 'common', {
    arch: 'hex', value: 0.4, text: 'Fall: Your opponent discards 1 random card and loses 500 LP.',
    fx: [fall(function* (c) { yield* c.discard(c.opp, 1, { random: true }); yield* c.damage(c.opp, 500); })],
    art: ['imp', pal('umbra', { c: 0x9b4dff, c2: 0x5a3d8f, a: 0xffe066, size: 0.7 })],
  }),
  U('u_wisp', 'Grave Wisp', 'umbra', 'Spirit', 1, 300, 750, 'common', {
    arch: 'hex', value: 0.5, text: 'Fall: Return 1 Umbra unit from your grave to your hand, other than Grave Wisp.',
    fx: [fall(function* (c) { yield* c.recover({ kind: 'unit', el: 'umbra', notId: 'u_wisp' }); })],
    art: ['spirit', pal('umbra', { c: 0xb9a7ff, c2: 0x7a55b0, a: 0xff4fd8 })],
  }),
  U('u_shade', 'Shade Stalker', 'umbra', 'Fiend', 4, 1900, 2500, 'common', {
    arch: 'hex', text: 'When this deals battle damage to your opponent: they discard 1 random card, then you draw 1 card.',
    fx: [hit(function* (c) { yield* c.discard(c.opp, 1, { random: true }); yield* c.draw(1); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid && c.deck(c.me).length > 0 })],
    art: ['beast', { c: 0x2e1f4a, c2: 0x15101f, c3: 0x5a3d8f, a: 0xff4fd8, ears: 'point', tail: 'thin', size: 0.9, shadow: true }],
  }),
  U('u_nyx', 'Coven Witch Nyx', 'umbra', 'Mage', 4, 1500, 3250, 'rare', {
    arch: 'hex', text: 'Act (once per turn): Discard 1 card; summon 1 Tier 4 or lower Umbra unit from your grave.',
    fx: [act(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      cost: { discard: 1 }, target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['mage', { c: 0x2e1f4a, c2: 0x9b4dff, c3: 0xdcd0ee, a: 0xff4fd8, hat: 'point', staff: true }],
  }),
  U('u_wraith', 'Wraith Knight', 'umbra', 'Warrior', 5, 2300, 3750, 'rare', {
    arch: 'hex', value: 0.3, text: 'Fall: Summon 1 Tier 4 or lower Umbra unit from your grave.',
    fx: [fall(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['knight', { c: 0x3b2d5a, c2: 0x15101f, c3: 0xb9a7ff, a: 0xff4fd8, weapon: 'axe', helm: 'horns', cape: 0x5a3d8f, head: 'skull' }],
  }),
  U('u_lich', 'Lich of Hollow Blocks', 'umbra', 'Mage', 7, 2600, 5250, 'epic', {
    arch: 'hex', text: 'Arrive: Summon 1 Tier 4 or lower unit from either player\'s grave to your field.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'any', zone: 'grave', filter: { kind: 'unit', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['mage', { c: 0x2e1f4a, c2: 0x7a55b0, c3: 0xe8e4dc, a: 0x7cf0ff, hat: 'crown', staff: true, bone: true, size: 1.2 }],
  }),
  U('u_nocthex', 'Nocthex, Void Wyrm', 'umbra', 'Dragon', 8, 3000, 6000, 'legendary', {
    arch: 'hex', limit: 1, text: 'Arrive: Destroy up to 2 units your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['drake', { c: 0x2e1f4a, c2: 0x15101f, c3: 0x9b4dff, a: 0xff4fd8, wings: true, horns: true, spikes: true, neck: 3, size: 1.45 }],
  }),
  S('u_gravecall', 'Grave Call', 'normal', 'rare', {
    arch: 'hex', text: 'Summon 1 Tier 6 or lower Umbra unit from your grave.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra', maxTier: 6 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['icon', { i: 'grave', c: 0x8f958c, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),
  S('u_wither', 'Withering Hex', 'quick', 'common', {
    arch: 'hex', text: 'Target 1 face-up unit your opponent controls: it loses 1000 ATK until the end of this turn. If you control a Hex unit, your opponent also discards 1 random card.',
    fx: [cast(function* (c) {
      if (c.target != null && c.s.cards[c.target]) yield* c.buff(c.target, -1000, 0);
      if (c.units(c.me, { arch: 'hex' }).length) yield* c.discard(c.opp, 1, { random: true });
    }, { target: oppUnit({ filter: { faceUp: true } }) })],
    art: ['icon', { i: 'eye', c: 0x9b4dff, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  S('u_bargain', 'Dark Bargain', 'normal', 'common', {
    arch: 'hex', text: 'Discard 1 card, then draw 2 cards.',
    fx: [cast(function* (c) { yield* c.draw(2); }, { cost: { discard: 1 }, cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'skull', c: 0xe8e4dc, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),
  S('u_hollow', 'Hollow Grid', 'terrain', 'rare', {
    arch: 'hex', theme: 'void', text: 'All Umbra units gain 300 ATK. All Lumen units lose 200 ATK.\nOnce per turn (Act): Send 1 Hex card from your hand to the grave; your opponent discards 1 random card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'umbra') ? { atk: 300 } : unitUp(t) && isEl(t, 'lumen') ? { atk: -200 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose(c.hand(c.me, { arch: 'hex' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Hex card to the grave' });
        if (u == null) return;
        yield* c.discardCards(u);
        yield* c.discard(c.opp, 1, { random: true });
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'hex' }).length > 0 && c.hand(c.opp).length > 0 })],
    art: ['icon', { i: 'graveyard', ...PAL.umbra }],
  }),
  T('u_grudge', 'Grudge Return', 'normal', 'rare', {
    arch: 'hex', text: 'When an opponent\'s unit declares an attack: summon 1 Umbra unit from your grave.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      when: 'attack', target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra' }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['icon', { i: 'hand', c: 0xb9a7ff, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),
  M('u_behemoth', 'Ossuary Behemoth', 'umbra', 'Fiend', 6, 2400, 4000, 'rare', { min: 2, some: (d) => d.el === 'umbra' }, {
    arch: 'hex', text: 'Stack: 2 or more units, including an Umbra unit, with Tiers totalling 6.\nFall: Summon 1 Tier 4 or lower Umbra unit from your grave.',
    fx: [fall(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['golem', { c: 0xe8e4dc, c2: 0x9a9080, c3: 0x5a3d8f, a: 0xff4fd8, bone: true, size: 1.3, horns: true }],
  }),
  M('u_tyrant', 'Eclipse Tyrant', 'umbra', 'Fiend', 8, 3100, 5000, 'legendary', { min: 2, some: (d) => d.el === 'umbra' }, {
    arch: 'hex', text: 'Stack: 2 or more units, including an Umbra unit, with Tiers totalling 8.\nArrive: Your opponent discards 2 random cards.',
    fx: [arrive(function* (c) { yield* c.discard(c.opp, 2, { random: true }); })],
    art: ['imp', { c: 0x15101f, c2: 0x2e1f4a, c3: 0x9b4dff, a: 0xffe066, wings: true, horns: true, size: 1.45, crown: true }],
  }),
];

// The first set, then the expansions: three new elements and nine new archetypes.
export const CARD_LIST = [...BASE_SET, ...FROST_SET, ...VOLT_SET, ...AETHER_SET, ...WILDS_SET, ...SUPPORT_SET, ...RALLY_SET, ...RELIC_SET, ...FIELDS_SET, ...HAND_SET, ...FORGE_SET, ...MD_SET, ...LEGACY_SET, ...MDPLUS_SET, ...NX_SET];
defineCards(CARD_LIST);

export const COLLECTIBLE = CARD_LIST.filter((c) => c.collectible !== false).map((c) => c.id);
export const ARCHES = {
  cinder: { name: 'Cinder', el: 'ember', blurb: 'Dragons that burn your opponent down while they fight.' },
  reef: { name: 'Reef', el: 'tide', blurb: 'Sea creatures that bounce threats away and draw more cards.' },
  moss: { name: 'Moss', el: 'grove', blurb: 'A growing swarm of beasts and Sprout tokens with LP to spare.' },
  brick: { name: 'Brick', el: 'stone', blurb: 'Walls of HP that stack into giant Monoliths.' },
  halo: { name: 'Halo', el: 'lumen', blurb: 'Knights who arm up with Equip Spells and strike twice.' },
  hex: { name: 'Hex', el: 'umbra', blurb: 'Fiends that come back from the grave and empty hands.' },
  rime: { name: 'Rime', el: 'frost', blurb: 'Snow beasts that Freeze your units in place, then hunt them.' },
  shard: { name: 'Shard', el: 'frost', blurb: 'Crystal guardians that hide behind each other and Bond into titans.' },
  dynamo: { name: 'Dynamo', el: 'volt', blurb: 'Storm machines that build up Charge and spend it all at once.' },
  tempest: { name: 'Tempest', el: 'volt', blurb: 'Storm birds that fly over the field and strike you directly.' },
  nebula: { name: 'Nebula', el: 'aether', blurb: 'Star creatures that banish cards and grow stronger from the void.' },
  mirage: { name: 'Mirage', el: 'aether', blurb: 'Illusions that strike from the hand with Flash effects.' },
  mothkin: { name: 'Mothkin', el: 'grove', blurb: 'Insects that Ascend from grub to cocoon to mighty moth.' },
  vesper: { name: 'Vesper', el: 'umbra', blurb: 'Creatures of the night that Drain life and spend it as power.' },
  gear: { name: 'Gearwright', el: 'stone', blurb: 'Clockwork machines that Bond together into great engines.' },
  warband: { name: 'Warband', el: 'ember', blurb: 'A goblin war party that calls its members straight out of the deck.' },
  corsair: { name: 'Corsair', el: 'tide', blurb: 'A pirate crew that boards from the hand: mid-attack, on summons and when discarded.' },
  relic: { name: 'Reliquary', el: 'lumen', blurb: 'Saints and relic-keepers who rise from the grave again and again.' },
  blink: { name: 'Blink', el: 'volt', blurb: 'Teleporting machines that vanish, phase out and come back.' },
  ...MD_ARCHES,
  ...NX_ARCHES,
};
export const ELEMENTS = {
  ember: { name: 'Ember', color: '#ff6a3d', dark: '#8c2a1f' },
  tide: { name: 'Tide', color: '#3da5ff', dark: '#1d4f8c' },
  grove: { name: 'Grove', color: '#6fd35a', dark: '#2f6a2a' },
  stone: { name: 'Stone', color: '#b9b4a6', dark: '#5f645e' },
  lumen: { name: 'Lumen', color: '#ffd95a', dark: '#b98a22' },
  umbra: { name: 'Umbra', color: '#b48cff', dark: '#3d2466' },
  frost: { name: 'Frost', color: '#aef0ff', dark: '#2f6f8f' },
  volt: { name: 'Volt', color: '#d8ff3a', dark: '#4a5a14' },
  aether: { name: 'Aether', color: '#ff86dd', dark: '#5a1f6a' },
};
export const RARITY = {
  common: { name: 'Common', short: 'C', color: '#c9d3e0', craft: 30, dust: 5 },
  rare: { name: 'Rare', short: 'R', color: '#4fb0ff', craft: 100, dust: 20 },
  epic: { name: 'Epic', short: 'E', color: '#c77dff', craft: 400, dust: 100 },
  legendary: { name: 'Legendary', short: 'L', color: '#ffc94a', craft: 1600, dust: 400 },
};
export const cardLimit = (id) => CARDS[id].limit || 3;
