// Every card in Blockbound. Units, Spells, Traps and Monoliths (Forge units made by Stack Summon).
// `fx` holds effects; each `run` is a generator that drives the duel through the context in rules.js.
// `art` describes the voxel model (units) or icon (spells and traps) drawn for the card.
import { defineCards, unitsOf, CARDS } from '../engine/core.js';
import { stackSummon, canStack } from '../engine/rules.js';
import {
  PAL, pal, arrive, fall, flip, brace, hit, kill, act, cast, aura, atStart, unitUp, mineUp, isEl, isArch, equipped,
  oppUnit, myUnit, anyUnit, attacker, U, M, S, T,
} from './cardkit.js';
import { FROST_SET } from './set-frost.js';
import { VOLT_SET } from './set-volt.js';
import { AETHER_SET } from './set-aether.js';
import { WILDS_SET } from './set-wilds.js';
import { SUPPORT_SET } from './set-support.js';
import { RALLY_SET } from './set-rally.js';
import { RELIC_SET } from './set-relic.js';
import { FIELDS_SET } from './set-fields.js';

// ------------------------------------------------------------------ the cards
const EMBER = (d) => d.el === 'ember';

const BASE_SET = [
  // ================================================================ tokens
  U('tok_sprout', 'Sprout', 'grove', 'Plant', 1, 300, 300, 'common', {
    collectible: false, token: true, text: 'A Sprout token.', art: ['sprout', pal('grove')],
  }),

  // ================================================================ neutral
  U('n_cubling', 'Cubling', 'stone', 'Golem', 1, 300, 300, 'common', {
    text: 'Fall: Draw 1 card.', value: 0.6,
    fx: [fall(function* (c) { yield* c.draw(1); })],
    flavor: 'Every great wall starts as one small, stubborn block.',
    art: ['golem', pal('stone', { c: 0xb7b0a0, a: 0xffd23c, size: 0.6 })],
  }),
  U('n_squire', 'Wandering Squire', 'lumen', 'Warrior', 4, 1700, 1000, 'common', {
    flavor: 'A sellsword who walks the grid looking for a fair fight.',
    art: ['knight', { c: 0x9aa3b5, c2: 0x4f7fd0, c3: 0xf2c9a0, a: 0xf2c14e, weapon: 'sword', shield: true, helm: 'visor' }],
  }),
  U('n_wyrmling', 'Prism Wyrmling', 'lumen', 'Dragon', 4, 1900, 600, 'common', {
    flavor: 'Hatched in a lightning-struck geode. Still glowing about it.',
    art: ['drake', { c: 0xb7e8ff, c2: 0x6fb6ff, c3: 0xffffff, a: 0xff9fe8, wings: true, size: 0.85 }],
  }),
  U('n_mimic', 'Crate Mimic', 'umbra', 'Fiend', 3, 1200, 1300, 'rare', {
    text: 'Brace: Destroy 1 unit your opponent controls with 2000 or less ATK.', value: 0.4,
    fx: [brace(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit({ filter: { maxAtk: 2000 } }) })],
    art: ['mimic', { c: 0x9a6a3c, c2: 0x6e4a28, c3: 0xff5d73, a: 0xffe066 }],
  }),
  U('n_sentinel', 'Prism Sentinel', 'stone', 'Machine', 4, 800, 1900, 'common', {
    kw: ['guard'], text: 'Guard.',
    art: ['bot', { c: 0xc9d3e0, c2: 0x5a6272, a: 0x7cf0ff, type: 'tower' }],
  }),
  U('n_scavenger', 'Scrap Scavenger', 'stone', 'Machine', 3, 1200, 1000, 'common', {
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
    text: 'When an opponent\'s unit declares an attack: destroy up to 2 Attack Position units your opponent controls.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { when: 'attack', target: oppUnit({ filter: { pos: 'atk' }, count: 2, min: 1 }) })],
    art: ['icon', { i: 'prism', c: 0xff9fe8, c2: 0x7fe0ff, a: 0xffffff }],
  }),
  T('n_nullcube', 'Null Cube', 'normal', 'epic', {
    text: 'When your opponent activates a Spell card: negate the activation and destroy it.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'spell' })],
    art: ['icon', { i: 'cube', c: 0x2b2f3a, c2: 0x9b4dff, a: 0xff4fd8 }],
  }),
  T('n_chains', 'Binding Chains', 'cont', 'rare', {
    text: 'Target 1 face-up unit your opponent controls: it cannot attack or change its position. When it leaves the field, destroy this card.',
    fx: [
      cast(function* (c) { if (c.target != null) c.attach(c.target); }, { target: oppUnit({ filter: { faceUp: true } }), attach: true }),
      aura((s, src, t) => (src.attach === t.uid ? { noAttack: true, noPos: true } : null)),
    ],
    art: ['icon', { i: 'chain', c: 0x9aa3b5, c2: 0x4b5263, a: 0xf2c14e }],
  }),
  T('n_rebuild', 'Rebuild', 'normal', 'common', {
    text: 'Draw 1 card. If you control no units, draw 2 cards instead.', setValue: 1.2,
    fx: [cast(function* (c) { yield* c.draw(c.units(c.me).length ? 1 : 2); })],
    art: ['icon', { i: 'blocks', c: 0x4fb0ff, c2: 0xf2c14e, a: 0xff5d73 }],
  }),

  M('n_construct', 'Patchwork Construct', 'stone', 'Machine', 4, 1900, 1900, 'rare', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 4.',
    art: ['bot', { c: 0x9a6a3c, c2: 0x5a6272, a: 0xffe066, type: 'walker', size: 1.1 }],
  }),
  M('n_titan', 'Voxel Titan', 'stone', 'Golem', 7, 2700, 2600, 'epic', { min: 2 }, {
    kw: ['pierce'], text: 'Stack: 2 or more units with Tiers totalling 7.\nPierce.',
    art: ['golem', { c: 0x6f7c99, c2: 0x3b4252, a: 0xff5d73, c3: 0xc9d3e0, size: 1.5, crown: true }],
  }),

  // ================================================================ ember: Cinder
  U('e_whelp', 'Cinder Whelp', 'ember', 'Dragon', 2, 1000, 500, 'common', {
    arch: 'cinder', text: 'Arrive: Deal 300 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 300); })],
    art: ['drake', pal('ember', { size: 0.65, wings: true })],
  }),
  U('e_salamander', 'Ashtail Salamander', 'ember', 'Reptile', 3, 1500, 700, 'common', {
    arch: 'cinder', text: 'When this destroys a unit by battle: deal 400 damage to your opponent.',
    fx: [kill(function* (c) { yield* c.damage(c.opp, 400); })],
    art: ['lizard', pal('ember', { c: 0xe8862e, c2: 0x8c2a1f })],
  }),
  U('e_drake', 'Kiln Drake', 'ember', 'Dragon', 4, 1800, 1100, 'common', {
    arch: 'cinder', kw: ['pierce'], text: 'Pierce.',
    art: ['drake', pal('ember', { c: 0xb5533c, c3: 0xffd27a, wings: false, horns: true, size: 0.9 })],
  }),
  U('e_egg', 'Ember Egg', 'ember', 'Dragon', 1, 0, 1600, 'common', {
    arch: 'cinder', value: 0.5, text: 'Fall: Add 1 Cinder unit with Tier 4 or lower from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ kind: 'unit', arch: 'cinder', maxTier: 4 }); })],
    art: ['egg', pal('ember')],
  }),
  U('e_lancer', 'Cinder Lancer', 'ember', 'Warrior', 4, 1600, 1200, 'rare', {
    arch: 'cinder', text: 'Act (once per turn): Discard 1 card; this unit gains 900 ATK until the end of this turn.',
    fx: [act(function* (c) { yield* c.buff(c.uid, 900, 0); }, { cost: { discard: 1 } })],
    art: ['knight', { c: 0x8c2a1f, c2: 0x3b2a1e, c3: 0xd9a066, a: 0xffb259, weapon: 'lance', helm: 'horns' }],
  }),
  U('e_wyvern', 'Pyre Wyvern', 'ember', 'Dragon', 5, 2200, 1400, 'rare', {
    arch: 'cinder', text: 'Arrive: Deal 500 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 500); })],
    art: ['drake', pal('ember', { c: 0xff7a2c, c2: 0x8c2a1f, wings: true, neck: 2, size: 1.05 })],
  }),
  U('e_magma', 'Magmaheart Dragon', 'ember', 'Dragon', 7, 2700, 2100, 'epic', {
    arch: 'cinder', text: 'Arrive: Destroy 1 unit your opponent controls.', value: 0.4,
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit() })],
    art: ['drake', pal('ember', { c: 0x3b2a2a, c2: 0x1e1414, c3: 0xff7a2c, a: 0xffe066, wings: true, horns: true, spikes: true, size: 1.3 })],
  }),
  U('e_sovereign', 'Cinder Sovereign', 'ember', 'Dragon', 8, 3000, 2500, 'legendary', {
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
    arch: 'cinder', theme: 'lava', text: 'All Ember units gain 300 ATK. All Tide units lose 300 ATK.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'ember') ? { atk: 300 } : unitUp(t) && isEl(t, 'tide') ? { atk: -300 } : null))],
    art: ['icon', { i: 'volcano', ...PAL.ember }],
  }),
  T('e_backdraft', 'Backdraft', 'normal', 'rare', {
    arch: 'cinder', text: 'When an opponent\'s unit declares an attack: it loses 1000 ATK until the end of this turn, and you deal 400 damage to your opponent.',
    fx: [cast(function* (c) {
      const a = attacker(c);
      if (a != null && c.onField(a)) yield* c.buff(a, -1000, 0);
      yield* c.damage(c.opp, 400);
    }, { when: 'attack' })],
    art: ['icon', { i: 'flame', c: 0xff5d73, c2: 0x8c2a1f, a: 0xffe066, burst: true }],
  }),
  M('e_spire', 'Infernal Spire', 'ember', 'Construct', 6, 2400, 1800, 'epic', { min: 2, some: EMBER }, {
    arch: 'cinder', kw: ['pierce'], text: 'Stack: 2 or more units, including an Ember unit, with Tiers totalling 6.\nPierce.\nArrive: Deal 600 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 600); })],
    art: ['tower', pal('ember', { c: 0x3b2a2a, c2: 0x1e1414, a: 0xff7a2c })],
  }),
  M('e_colossus', 'Dragonforge Colossus', 'ember', 'Dragon', 8, 2900, 2500, 'legendary', { min: 2, some: (d) => d.kin === 'Dragon' }, {
    arch: 'cinder', kw: ['twin'], text: 'Stack: 2 or more units, including a Dragon, with Tiers totalling 8.\nTwin.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back' } })],
    art: ['drake', { c: 0x6f7c99, c2: 0x3b4252, c3: 0xff7a2c, a: 0xffe066, wings: true, horns: true, spikes: true, armor: true, size: 1.5 }],
  }),

  // ================================================================ tide: Reef
  U('t_crab', 'Shellback Crab', 'tide', 'Aqua', 3, 500, 1700, 'common', {
    arch: 'reef', kw: ['guard'], text: 'Guard.',
    art: ['crab', pal('tide', { c: 0xe8662e, c2: 0x9a3a1e, a: 0x7ffcff })],
  }),
  U('t_eel', 'Volt Eel', 'tide', 'Serpent', 3, 1300, 900, 'common', {
    arch: 'reef', text: 'Brace: Return 1 unit your opponent controls with Tier 4 or lower to the hand.',
    fx: [brace(function* (c) { yield* c.bounce(c.targets); }, { target: oppUnit({ filter: { maxTier: 4 } }) })],
    art: ['serpent', pal('tide', { c: 0x2fa39a, c2: 0x1d5f5a, a: 0xffe066, fins: true, size: 0.8 })],
  }),
  U('t_scout', 'Reef Scout', 'tide', 'Aqua', 2, 900, 700, 'common', {
    arch: 'reef', text: 'Arrive: Draw 1 card, then discard 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); yield* c.discard(c.me, 1); })],
    art: ['knight', { c: 0x2f7fd8, c2: 0x1d4f8c, c3: 0x6fd6ff, a: 0xffe066, head: 'fish', weapon: 'spear' }],
  }),
  U('t_serpent', 'Coil Serpent', 'tide', 'Serpent', 4, 1800, 1100, 'common', {
    arch: 'reef', text: 'When this deals battle damage to your opponent: draw 1 card.',
    fx: [hit(function* (c) { yield* c.draw(1); }, { cond: (c) => c.s.dmgStep && c.s.cards[c.s.dmgStep.a] && c.s.dmgStep.a === c.uid })],
    art: ['serpent', pal('tide', { coils: 2 })],
  }),
  U('t_mira', 'Tidecaller Mira', 'tide', 'Mage', 4, 1500, 1500, 'rare', {
    arch: 'reef', text: 'Act (once per turn): Discard 1 card; return 1 face-up unit your opponent controls with Tier 5 or lower to the hand.',
    fx: [act(function* (c) { yield* c.bounce(c.targets); }, { cost: { discard: 1 }, target: oppUnit({ filter: { faceUp: true, maxTier: 5 } }) })],
    art: ['mage', { c: 0x2f7fd8, c2: 0x9fe3ff, c3: 0x8fd0c8, a: 0x7ffcff, hat: 'hood', staff: true }],
  }),
  U('t_turtle', 'Bastion Turtle', 'tide', 'Aqua', 5, 1100, 2600, 'rare', {
    arch: 'reef', kw: ['guard', 'sturdy'], text: 'Guard. Sturdy.',
    art: ['crab', pal('tide', { c: 0x5fa03e, c2: 0x2f5a3a, c3: 0x9fe3ff, shell: 'turtle', size: 1.15 })],
  }),
  U('t_kraken', 'Abyssal Kraken', 'tide', 'Aqua', 7, 2700, 2300, 'epic', {
    arch: 'reef', text: 'Arrive: Return up to 2 Spell or Trap cards your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: { side: 'opp', zone: 'back', count: 2, min: 1 } })],
    art: ['kraken', pal('tide', { c: 0x7a55b0, c2: 0x3d2466, a: 0x7ffcff })],
  }),
  U('t_leviathan', 'Grid Leviathan', 'tide', 'Serpent', 8, 2900, 3000, 'legendary', {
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
    arch: 'reef', theme: 'water', text: 'All Tide units gain 200 ATK and 400 DEF.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'tide') ? { atk: 200, def: 400 } : null))],
    art: ['icon', { i: 'reef', ...PAL.tide }],
  }),
  T('t_whirlpool', 'Whirlpool', 'normal', 'common', {
    arch: 'reef', text: 'When an opponent\'s unit declares an attack: return that unit to the hand.',
    fx: [cast(function* (c) { const a = attacker(c); if (a != null) { c.negateAttack(); yield* c.bounce(a); } }, { when: 'attack' })],
    art: ['icon', { i: 'whirl', c: 0x2f7fd8, c2: 0x1d4f8c, a: 0x9fe3ff }],
  }),
  M('t_citadel', 'Coral Citadel', 'tide', 'Aqua', 5, 1500, 2700, 'rare', { min: 2, some: (d) => d.el === 'tide' }, {
    arch: 'reef', kw: ['guard'], text: 'Stack: 2 or more units, including a Tide unit, with Tiers totalling 5.\nGuard.\nAt the start of your turn: gain 500 LP.',
    fx: [atStart(function* (c) { yield* c.heal(c.me, 500); })],
    art: ['tower', pal('tide', { c: 0xff8f8f, c2: 0xc85a6a, a: 0x9fe3ff, coral: true })],
  }),
  M('t_hydra', 'Maelstrom Hydra', 'tide', 'Serpent', 7, 2600, 2200, 'epic', { min: 2, some: (d) => d.el === 'tide' }, {
    arch: 'reef', kw: ['twin'], text: 'Stack: 2 or more units, including a Tide unit, with Tiers totalling 7.\nTwin.',
    art: ['serpent', pal('tide', { c: 0x2fa39a, c2: 0x1d5f5a, heads: 3, fins: true, size: 1.35 })],
  }),

  // ================================================================ grove: Moss
  U('g_seedling', 'Moss Seedling', 'grove', 'Plant', 1, 200, 600, 'common', {
    arch: 'moss', value: 0.5, text: 'Fall: Summon 1 Sprout token (Tier 1, 300 ATK / 300 DEF).',
    fx: [fall(function* (c) { yield* c.token('tok_sprout', 1); })],
    art: ['sprout', pal('grove', { c: 0x86c456, flower: true })],
  }),
  U('g_fox', 'Thicket Fox', 'grove', 'Beast', 3, 1300, 800, 'common', {
    arch: 'moss', text: 'Arrive: Summon 1 Sprout token.',
    fx: [arrive(function* (c) { yield* c.token('tok_sprout', 1); })],
    art: ['beast', { c: 0xe8862e, c2: 0x8a5a34, c3: 0xfff1dc, a: 0x5fa03e, ears: 'point', tail: 'bushy', size: 0.75, leaves: true }],
  }),
  U('g_boar', 'Bramble Boar', 'grove', 'Beast', 4, 1700, 1200, 'common', {
    arch: 'moss', kw: ['pierce'], text: 'Pierce.',
    art: ['beast', { c: 0x6b5138, c2: 0x3b2a1e, c3: 0xfff1dc, a: 0x5fa03e, ears: 'round', tusks: true, tail: 'thin', size: 0.9, leaves: true, bulk: 1 }],
  }),
  U('g_elm', 'Grove Warden Elm', 'grove', 'Plant', 4, 1300, 1700, 'rare', {
    arch: 'moss', value: 0.6, text: 'At the start of your turn: gain 400 LP.\nAct (once per turn): Offer 1 Sprout token; draw 1 card.',
    fx: [
      atStart(function* (c) { yield* c.heal(c.me, 400); }),
      act(function* (c) { yield* c.draw(1); }, { cost: { offer: { count: 1, filter: { token: true } } } }),
    ],
    art: ['treant', pal('grove', { c: 0x8a5a34, c2: 0x4f9a3e, size: 0.85 })],
  }),
  U('g_bear', 'Mossback Bear', 'grove', 'Beast', 5, 2000, 1800, 'rare', {
    arch: 'moss', text: 'Gains 200 ATK for each other Grove unit you control.',
    fx: [aura((s, src, t) => {
      if (t.uid !== src.uid || !unitUp(t)) return null;
      const n = unitsOf(s, t.side).filter((u) => u !== t.uid && s.cards[u].faceUp && CARDS[s.cards[u].id].el === 'grove').length;
      return n ? { atk: 200 * n } : null;
    })],
    art: ['beast', { c: 0x6b4a2c, c2: 0x3b2a1e, c3: 0xc8a070, a: 0x5fa03e, ears: 'round', tail: 'stub', size: 1.1, bulk: 2, moss: true }],
  }),
  U('g_treant', 'Elder Treant', 'grove', 'Plant', 6, 2000, 2600, 'epic', {
    arch: 'moss', text: 'Arrive: Summon 2 Sprout tokens.',
    fx: [arrive(function* (c) { yield* c.token('tok_sprout', 2); })],
    art: ['treant', pal('grove', { c: 0x6e4a28, c2: 0x3f8a3a, size: 1.25, flowers: true })],
  }),
  U('g_titan', 'Verdant Titan', 'grove', 'Beast', 8, 2800, 2800, 'legendary', {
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
    arch: 'moss', handValue: 1.3, setValue: 1.6, text: 'Gain 1000 LP. If you control a Grove unit, gain 1600 LP instead.',
    fx: [cast(function* (c) { yield* c.heal(c.me, c.units(c.me, { el: 'grove', faceUp: true }).length ? 1600 : 1000); })],
    art: ['icon', { i: 'potion', c: 0x86c456, c2: 0x9a6a3c, a: 0xffd23c }],
  }),
  S('g_call', 'Call of the Thicket', 'normal', 'rare', {
    arch: 'moss', text: 'Add 1 Moss unit from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search({ kind: 'unit', arch: 'moss' }); }, { cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'moss' }).length > 0 })],
    art: ['icon', { i: 'leaf', ...PAL.grove }],
  }),
  S('g_overgrown', 'Overgrown Grid', 'terrain', 'rare', {
    arch: 'moss', theme: 'forest', text: 'All Grove units gain 300 ATK and 300 DEF.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'grove') ? { atk: 300, def: 300 } : null))],
    art: ['icon', { i: 'forest', ...PAL.grove }],
  }),
  T('g_thorn', 'Thorn Snare', 'normal', 'common', {
    arch: 'moss', text: 'When an opponent\'s unit declares an attack: it loses 800 ATK until the end of this turn, then summon 1 Sprout token in Defense Position.',
    fx: [cast(function* (c) {
      const a = attacker(c);
      if (a != null && c.onField(a)) yield* c.buff(a, -800, 0);
      yield* c.token('tok_sprout', 1, { pos: 'def' });
    }, { when: 'attack' })],
    art: ['icon', { i: 'thorn', c: 0x4f9a3e, c2: 0x2f6a2a, a: 0xff5d73 }],
  }),
  M('g_rootmother', 'Rootmother', 'grove', 'Plant', 5, 2200, 2000, 'epic', { min: 2, some: (d) => d.el === 'grove' }, {
    arch: 'moss', text: 'Stack: 2 or more units, including a Grove unit, with Tiers totalling 5.\nYour other Grove units gain 300 ATK.\nArrive: Summon 1 Sprout token.',
    fx: [
      arrive(function* (c) { yield* c.token('tok_sprout', 1); }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isEl(t, 'grove') ? { atk: 300 } : null)),
    ],
    art: ['treant', pal('grove', { c: 0x5a3d28, c2: 0x8f5ab0, a: 0xff9fb8, size: 1.15, flowers: true, mother: true })],
  }),
  M('g_worldtree', 'World-Tree Bastion', 'grove', 'Plant', 7, 2400, 3000, 'legendary', { min: 2, some: (d) => d.el === 'grove' }, {
    arch: 'moss', text: 'Stack: 2 or more units, including a Grove unit, with Tiers totalling 7.\nFall: Summon 3 Sprout tokens.',
    fx: [fall(function* (c) { yield* c.token('tok_sprout', 3); })],
    art: ['treant', pal('grove', { c: 0x8a6a45, c2: 0x5fc55a, a: 0xffd23c, size: 1.5, flowers: true, tower: true })],
  }),

  // ================================================================ stone: Brick
  U('s_pebble', 'Pebble Golem', 'stone', 'Golem', 1, 200, 1000, 'common', {
    arch: 'brick', stackAs: [2], text: 'When used for a Stack Summon, this card can count as Tier 2.',
    art: ['golem', pal('stone', { size: 0.55, round: true })],
  }),
  U('s_mason', 'Mason Bot', 'stone', 'Machine', 2, 600, 1200, 'common', {
    arch: 'brick', text: 'Arrive: Add 1 "Brickforge" from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 's_brickforge' }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 's_brickforge' }).length > 0 })],
    art: ['bot', { c: 0xd9a03c, c2: 0x5a6272, a: 0x7cf0ff, type: 'walker', trowel: true }],
  }),
  U('s_cobble', 'Cobble Guardian', 'stone', 'Golem', 4, 900, 2000, 'common', {
    arch: 'brick', kw: ['guard'], text: 'Guard.',
    art: ['golem', pal('stone', { shield: true })],
  }),
  U('s_brute', 'Rubble Brute', 'stone', 'Golem', 4, 1800, 600, 'common', {
    arch: 'brick', text: 'Gains 700 ATK while attacking a Defense Position unit.',
    fx: [aura((s, src, t) => {
      if (t.uid !== src.uid || !s.dmgStep || s.dmgStep.a !== t.uid || s.dmgStep.t == null) return null;
      const d = s.cards[s.dmgStep.t];
      return d && d.pos === 'def' ? { atk: 700 } : null;
    })],
    art: ['golem', pal('stone', { c: 0xa0826a, c2: 0x6b5138, a: 0xff7a2c, horns: true, size: 1.0 })],
  }),
  U('s_hauler', 'Quarry Hauler', 'stone', 'Machine', 3, 1000, 1500, 'rare', {
    arch: 'brick', text: 'Arrive: You may summon 1 Tier 2 or lower Stone unit from your hand.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      optional: true, target: { side: 'me', zone: 'hand', filter: { kind: 'unit', el: 'stone', maxTier: 2 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['bot', { c: 0xf2c14e, c2: 0x3b4252, a: 0xff9838, type: 'cart' }],
  }),
  U('s_granite', 'Granite Golem', 'stone', 'Golem', 6, 2200, 2600, 'rare', {
    arch: 'brick', kw: ['sturdy'], text: 'Sturdy.',
    art: ['golem', pal('stone', { c: 0x9aa3a8, c2: 0x5f645e, a: 0x7cf0ff, crystals: true, size: 1.2 })],
  }),
  U('s_juggernaut', 'Obsidian Juggernaut', 'stone', 'Golem', 7, 2700, 2800, 'epic', {
    arch: 'brick', kw: ['pierce', 'ward'], text: 'Pierce. Ward.',
    art: ['golem', { c: 0x2b2f3a, c2: 0x15171f, c3: 0x4b5263, a: 0xff4fd8, crystals: true, size: 1.35, horns: true }],
  }),
  U('s_first', 'The First Block', 'stone', 'Golem', 8, 2500, 3200, 'legendary', {
    arch: 'brick', limit: 1, kw: ['ward'], text: 'Ward.\nArrive: Summon 1 Stone unit from your grave.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'stone' }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['golem', { c: 0xf2c14e, c2: 0xb98a22, c3: 0xfff1dc, a: 0x7cf0ff, crown: true, crystals: true, size: 1.5 }],
  }),
  S('s_brickforge', 'Brickforge', 'normal', 'rare', {
    arch: 'brick', value: 0.4,
    text: 'Stack Summon 1 Monolith from your Forge, using units from your hand and/or field as materials.',
    fx: [cast(function* (c) {
      const P = c.s.players[c.me];
      const pool = [...unitsOf(c.s, c.me), ...P.hand.filter((u) => CARDS[c.s.cards[u].id].kind === 'unit' && u !== c.uid)];
      const monos = P.forge.filter((u) => canStack(c.s, c.me, u, pool));
      if (!monos.length) return;
      const [m] = yield* c.choose(monos, { kind: 'pick', prompt: 'Choose a Monolith to Stack Summon', ai: (s, u) => CARDS[s.cards[u].id].atk + CARDS[s.cards[u].id].def / 2 });
      yield* stackSummon(c.s, c.me, m, pool.filter((u) => c.s.cards[u] && (c.s.cards[u].zone === 'hand' || c.s.cards[u].zone === 'unit')), { cancel: false });
    }, {
      cond: (c) => {
        const P = c.s.players[c.me];
        const pool = [...unitsOf(c.s, c.me), ...P.hand.filter((u) => CARDS[c.s.cards[u].id].kind === 'unit')];
        return P.forge.some((u) => canStack(c.s, c.me, u, pool));
      },
    })],
    art: ['icon', { i: 'anvil', c: 0x5a6272, c2: 0x3b4252, a: 0xff9838 }],
  }),
  S('s_fortify', 'Fortify', 'quick', 'common', {
    arch: 'brick', text: 'Target 1 unit you control: change it to Defense Position; it gains 1000 DEF until the end of this turn.',
    fx: [cast(function* (c) { if (c.target == null) return; yield* c.setPos(c.target, 'def'); yield* c.buff(c.target, 0, 1000); }, { target: myUnit() })],
    art: ['icon', { i: 'shield', c: 0x8f958c, c2: 0x5f645e, a: 0x7cf0ff, brick: true }],
  }),
  S('s_quarry', 'Quarry Grid', 'terrain', 'rare', {
    arch: 'brick', theme: 'quarry', text: 'All Stone units gain 100 ATK and 500 DEF.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'stone') ? { atk: 100, def: 500 } : null))],
    art: ['icon', { i: 'quarry', ...PAL.stone }],
  }),
  T('s_avalanche', 'Avalanche', 'normal', 'rare', {
    arch: 'brick', text: 'When an opponent\'s unit declares an attack: if you control a face-up Stone unit with more DEF than the attacker\'s ATK, destroy the attacker.',
    fx: [cast(function* (c) {
      const a = attacker(c);
      if (a == null || !c.onField(a)) return;
      if (c.units(c.me, { el: 'stone', faceUp: true }).some((u) => c.def(u) > c.atk(a))) yield* c.destroy(a);
    }, {
      when: 'attack',
      cond: (c) => { const a = attacker(c); return a != null && c.units(c.me, { el: 'stone', faceUp: true }).some((u) => c.def(u) > c.atk(a)); },
    })],
    art: ['icon', { i: 'rocks', c: 0xc9c3b5, c2: 0x8f958c, a: 0xdff1ff }],
  }),
  M('s_bastion', 'Bastion Monolith', 'stone', 'Golem', 6, 1800, 3000, 'rare', { min: 2, some: (d) => d.el === 'stone' }, {
    arch: 'brick', kw: ['guard', 'sturdy'], text: 'Stack: 2 or more units, including a Stone unit, with Tiers totalling 6.\nGuard. Sturdy.',
    art: ['tower', pal('stone', { c: 0x9aa3a8, c2: 0x5f645e, a: 0x7cf0ff })],
  }),
  M('s_cathedral', 'Cathedral Golem', 'stone', 'Golem', 9, 3200, 3200, 'legendary', { min: 3 }, {
    arch: 'brick', text: 'Stack: 3 or more units with Tiers totalling 9.\nArrive: Destroy all Spell and Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); })],
    art: ['golem', { c: 0xe9e4d4, c2: 0x9aa3b5, c3: 0xfff6e0, a: 0x8ff3ff, crown: true, crystals: true, size: 1.6, windows: true }],
  }),

  // ================================================================ lumen: Halo
  U('l_squire', 'Dawn Squire', 'lumen', 'Warrior', 2, 900, 800, 'common', {
    arch: 'halo', text: 'Arrive: Add 1 Equip Spell from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'spell', sub: 'equip' }); }, { cond: (c) => c.deck(c.me, { kind: 'spell', sub: 'equip' }).length > 0 })],
    art: ['knight', { c: 0xe9e4d4, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0xf2c14e, weapon: 'sword', helm: 'none', hair: 0xe8862e, size: 0.85 }],
  }),
  U('l_archer', 'Halo Archer', 'lumen', 'Warrior', 3, 1100, 700, 'common', {
    arch: 'halo', kw: ['swift'], text: 'Swift (can attack directly).',
    art: ['knight', { c: 0xfff6e0, c2: 0x5fa03e, c3: 0xf2d0b0, a: 0x8ff3ff, weapon: 'bow', helm: 'hood', hair: 0xf2c14e }],
  }),
  U('l_knight', 'Sunsteel Knight', 'lumen', 'Warrior', 4, 1700, 1200, 'common', {
    arch: 'halo', text: 'Gains 500 ATK while equipped with an Equip Spell.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) && equipped(s, t) ? { atk: 500 } : null))],
    art: ['knight', { c: 0xe9e4d4, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0xf2c14e, weapon: 'sword', shield: true, helm: 'plume', cape: 0xd9483b }],
  }),
  U('l_cleric', 'Lantern Cleric', 'lumen', 'Mage', 3, 800, 1500, 'common', {
    arch: 'halo', text: 'Arrive: Gain 800 LP.',
    fx: [arrive(function* (c) { yield* c.heal(c.me, 800); })],
    art: ['mage', { c: 0xfff6e0, c2: 0xd9a03c, c3: 0xf2d0b0, a: 0xffe066, hat: 'hood', lantern: true }],
  }),
  U('l_paladin', 'Aegis Paladin', 'lumen', 'Warrior', 5, 2100, 1900, 'rare', {
    arch: 'halo', text: 'Your other Halo units gain 300 ATK.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'halo') ? { atk: 300 } : null))],
    art: ['knight', { c: 0xd9a03c, c2: 0xfff6e0, c3: 0xf2c9a0, a: 0x8ff3ff, weapon: 'hammer', shield: true, helm: 'crown', cape: 0x4f7fd0, size: 1.1 }],
  }),
  U('l_seraph', 'Seraph of Facets', 'lumen', 'Fairy', 7, 2600, 2300, 'epic', {
    arch: 'halo', kw: ['twin'], text: 'Twin.\nArrive: Add 1 Equip Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ kind: 'spell', sub: 'equip' }); })],
    art: ['knight', { c: 0xfff6e0, c2: 0x8ff3ff, c3: 0xf2d0b0, a: 0xffe066, weapon: 'spear', helm: 'halo', wings: true, hair: 0xfff1a0, size: 1.2 }],
  }),
  U('l_solaris', 'Solaris, Prism Crown', 'lumen', 'Fairy', 8, 3000, 2800, 'legendary', {
    arch: 'halo', limit: 1, text: 'Arrive: Destroy all face-down cards your opponent controls.',
    fx: [arrive(function* (c) {
      const P = c.s.players[c.opp];
      yield* c.destroy([...P.units, ...P.back].filter((u) => u != null && !c.s.cards[u].faceUp));
    })],
    art: ['knight', { c: 0xf2c14e, c2: 0xfff6e0, c3: 0xfff1dc, a: 0xffffff, weapon: 'staff', helm: 'sun', wings: true, cape: 0xfff6e0, size: 1.4 }],
  }),
  S('l_blade', 'Prism Blade', 'equip', 'common', {
    arch: 'halo', text: 'Equip to a unit you control. It gains 700 ATK.',
    fx: [
      cast(function* (c) { c.attach(c.target); }, { target: myUnit({ filter: { faceUp: true } }) }),
      aura((s, src, t) => (src.attach === t.uid ? { atk: 700 } : null)),
    ],
    art: ['icon', { i: 'sword', c: 0x8ff3ff, c2: 0xd9a03c, a: 0xffffff }],
  }),
  S('l_aegis', 'Radiant Aegis', 'equip', 'rare', {
    arch: 'halo', text: 'Equip to a unit you control. It gains 400 DEF and cannot be destroyed by battle.',
    fx: [
      cast(function* (c) { c.attach(c.target); }, { target: myUnit({ filter: { faceUp: true } }) }),
      aura((s, src, t) => (src.attach === t.uid ? { def: 400, battleSafe: true } : null)),
    ],
    art: ['icon', { i: 'shield', c: 0xf2c14e, c2: 0xfff6e0, a: 0x8ff3ff, halo: true }],
  }),
  S('l_vow', 'Knight\'s Vow', 'quick', 'rare', {
    arch: 'halo', text: 'Target 1 face-up unit you control: it gains 800 ATK and Pierce until the end of this turn.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.buff(c.target, 800, 0, { kw: ['pierce'] }); }, { target: myUnit({ filter: { faceUp: true } }) })],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0xd9a03c, a: 0xffffff }],
  }),
  S('l_nave', 'Sunlit Nave', 'terrain', 'rare', {
    arch: 'halo', theme: 'temple', text: 'All Lumen units gain 300 ATK and 200 DEF.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'lumen') ? { atk: 300, def: 200 } : null))],
    art: ['icon', { i: 'temple', ...PAL.lumen }],
  }),
  T('l_glare', 'Holy Glare', 'normal', 'rare', {
    arch: 'halo', text: 'When an opponent\'s unit declares an attack: change all Attack Position units your opponent controls to Defense Position.',
    fx: [cast(function* (c) { for (const u of c.units(c.opp, { pos: 'atk' })) yield* c.setPos(u, 'def'); }, { when: 'attack' })],
    art: ['icon', { i: 'sun', c: 0xfff1a0, c2: 0xf2c14e, a: 0xffffff }],
  }),
  M('l_choir', 'Choir Bastion', 'lumen', 'Fairy', 6, 2300, 2100, 'epic', { min: 2, some: (d) => d.el === 'lumen' }, {
    arch: 'halo', text: 'Stack: 2 or more units, including a Lumen unit, with Tiers totalling 6.\nArrive: Add 1 Equip Spell from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'spell', sub: 'equip' }); })],
    art: ['tower', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, bells: true })],
  }),
  M('l_archon', 'Prismatic Archon', 'lumen', 'Fairy', 8, 2900, 2500, 'legendary', { min: 2, some: (d) => d.el === 'lumen' }, {
    arch: 'halo', kw: ['twin', 'ward'], text: 'Stack: 2 or more units, including a Lumen unit, with Tiers totalling 8.\nTwin. Ward.',
    art: ['knight', { c: 0x8ff3ff, c2: 0xff9fe8, c3: 0xfff6e0, a: 0xffffff, weapon: 'spear', helm: 'halo', wings: true, crystal: true, size: 1.45 }],
  }),

  // ================================================================ umbra: Hex
  U('u_imp', 'Hex Imp', 'umbra', 'Fiend', 2, 1100, 600, 'common', {
    arch: 'hex', value: 0.4, text: 'Fall: Your opponent discards 1 random card and loses 500 LP.',
    fx: [fall(function* (c) { yield* c.discard(c.opp, 1, { random: true }); yield* c.damage(c.opp, 500); })],
    art: ['imp', pal('umbra', { c: 0x9b4dff, c2: 0x5a3d8f, a: 0xffe066, size: 0.7 })],
  }),
  U('u_wisp', 'Grave Wisp', 'umbra', 'Spirit', 1, 300, 300, 'common', {
    arch: 'hex', value: 0.5, text: 'Fall: Return 1 Umbra unit from your grave to your hand, other than Grave Wisp.',
    fx: [fall(function* (c) { yield* c.recover({ kind: 'unit', el: 'umbra', notId: 'u_wisp' }); })],
    art: ['spirit', pal('umbra', { c: 0xb9a7ff, c2: 0x7a55b0, a: 0xff4fd8 })],
  }),
  U('u_shade', 'Shade Stalker', 'umbra', 'Fiend', 4, 1900, 1000, 'common', {
    arch: 'hex', text: 'When this deals battle damage to your opponent: they discard 1 random card, then you draw 1 card.',
    fx: [hit(function* (c) { yield* c.discard(c.opp, 1, { random: true }); yield* c.draw(1); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid && c.deck(c.me).length > 0 })],
    art: ['beast', { c: 0x2e1f4a, c2: 0x15101f, c3: 0x5a3d8f, a: 0xff4fd8, ears: 'point', tail: 'thin', size: 0.9, shadow: true }],
  }),
  U('u_nyx', 'Coven Witch Nyx', 'umbra', 'Mage', 4, 1500, 1300, 'rare', {
    arch: 'hex', text: 'Act (once per turn): Discard 1 card; summon 1 Tier 4 or lower Umbra unit from your grave.',
    fx: [act(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      cost: { discard: 1 }, target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['mage', { c: 0x2e1f4a, c2: 0x9b4dff, c3: 0xdcd0ee, a: 0xff4fd8, hat: 'point', staff: true }],
  }),
  U('u_wraith', 'Wraith Knight', 'umbra', 'Warrior', 5, 2300, 1500, 'rare', {
    arch: 'hex', value: 0.3, text: 'Fall: Summon 1 Tier 4 or lower Umbra unit from your grave.',
    fx: [fall(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['knight', { c: 0x3b2d5a, c2: 0x15101f, c3: 0xb9a7ff, a: 0xff4fd8, weapon: 'axe', helm: 'horns', cape: 0x5a3d8f, head: 'skull' }],
  }),
  U('u_lich', 'Lich of Hollow Blocks', 'umbra', 'Mage', 7, 2600, 2100, 'epic', {
    arch: 'hex', text: 'Arrive: Summon 1 Tier 4 or lower unit from either player\'s grave to your field.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'any', zone: 'grave', filter: { kind: 'unit', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['mage', { c: 0x2e1f4a, c2: 0x7a55b0, c3: 0xe8e4dc, a: 0x7cf0ff, hat: 'crown', staff: true, bone: true, size: 1.2 }],
  }),
  U('u_nocthex', 'Nocthex, Void Wyrm', 'umbra', 'Dragon', 8, 3000, 2400, 'legendary', {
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
    arch: 'hex', text: 'Target 1 face-up unit your opponent controls: it loses 1000 ATK until the end of this turn.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.buff(c.target, -1000, 0); }, { target: oppUnit({ filter: { faceUp: true } }) })],
    art: ['icon', { i: 'eye', c: 0x9b4dff, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  S('u_bargain', 'Dark Bargain', 'normal', 'common', {
    arch: 'hex', text: 'Discard 1 card, then draw 2 cards.',
    fx: [cast(function* (c) { yield* c.draw(2); }, { cost: { discard: 1 }, cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'skull', c: 0xe8e4dc, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),
  S('u_hollow', 'Hollow Grid', 'terrain', 'rare', {
    arch: 'hex', theme: 'void', text: 'All Umbra units gain 300 ATK. All Lumen units lose 200 ATK.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isEl(t, 'umbra') ? { atk: 300 } : unitUp(t) && isEl(t, 'lumen') ? { atk: -200 } : null))],
    art: ['icon', { i: 'graveyard', ...PAL.umbra }],
  }),
  T('u_grudge', 'Grudge Return', 'normal', 'rare', {
    arch: 'hex', text: 'When an opponent\'s unit declares an attack: summon 1 Umbra unit from your grave in Defense Position.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target, { pos: 'def' }); }, {
      when: 'attack', target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra' }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['icon', { i: 'hand', c: 0xb9a7ff, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),
  M('u_behemoth', 'Ossuary Behemoth', 'umbra', 'Fiend', 6, 2400, 1600, 'rare', { min: 2, some: (d) => d.el === 'umbra' }, {
    arch: 'hex', text: 'Stack: 2 or more units, including an Umbra unit, with Tiers totalling 6.\nFall: Summon 1 Tier 4 or lower Umbra unit from your grave.',
    fx: [fall(function* (c) { if (c.target != null) yield* c.summon(c.target); }, {
      target: { side: 'me', zone: 'grave', filter: { kind: 'unit', el: 'umbra', maxTier: 4 }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['golem', { c: 0xe8e4dc, c2: 0x9a9080, c3: 0x5a3d8f, a: 0xff4fd8, bone: true, size: 1.3, horns: true }],
  }),
  M('u_tyrant', 'Eclipse Tyrant', 'umbra', 'Fiend', 8, 3100, 2000, 'legendary', { min: 2, some: (d) => d.el === 'umbra' }, {
    arch: 'hex', text: 'Stack: 2 or more units, including an Umbra unit, with Tiers totalling 8.\nArrive: Your opponent discards 2 random cards.',
    fx: [arrive(function* (c) { yield* c.discard(c.opp, 2, { random: true }); })],
    art: ['imp', { c: 0x15101f, c2: 0x2e1f4a, c3: 0x9b4dff, a: 0xffe066, wings: true, horns: true, size: 1.45, crown: true }],
  }),
];

// The first set, then the expansions: three new elements and nine new archetypes.
export const CARD_LIST = [...BASE_SET, ...FROST_SET, ...VOLT_SET, ...AETHER_SET, ...WILDS_SET, ...SUPPORT_SET, ...RALLY_SET, ...RELIC_SET, ...FIELDS_SET];
defineCards(CARD_LIST);

export const COLLECTIBLE = CARD_LIST.filter((c) => c.collectible !== false).map((c) => c.id);
export const ARCHES = {
  cinder: { name: 'Cinder', el: 'ember', blurb: 'Dragons that burn your opponent down while they fight.' },
  reef: { name: 'Reef', el: 'tide', blurb: 'Sea creatures that bounce threats away and draw more cards.' },
  moss: { name: 'Moss', el: 'grove', blurb: 'A growing swarm of beasts and Sprout tokens with LP to spare.' },
  brick: { name: 'Brick', el: 'stone', blurb: 'Walls of DEF that stack into giant Monoliths.' },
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
