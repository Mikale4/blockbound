// Archetypes inspired by the strongest decks of the card-game world: Volt and Aether.
//   Codeweave  cyber dragons and programs that link up, and come back from banishment
//   Sky Ace    a single ace pilot backed by a hangar full of Spells
//   Arcanum    magicians who set Scales in the back row and summon in bursts between them
//   Doodle     cartoon units that only exist in Doodle World, where they cannot be stopped
//   Melody     musicians who join Stack Summons straight from the hand
//   Riftbound  rift walkers who banish your opponent's deck, grave and Forge
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, flash, ambush, echo, handAct, vanish, backAct, canSelf,
  unitUp, mineUp, isArch, self, oppUnit, myUnit, attacker, summoned, activation, fromForge, U, M, B, S, T, hit
} from './cardkit.js';
import { archOffer, UF } from './nxkit.js';

const A = (arch) => (o = {}) => ({ arch, ...o });
const cw = A('codeweave'), sa = A('skyace'), ar = A('arcanum'), dd = A('doodle'), ml = A('melody'), rf = A('riftbound');
const live = (c, u) => u != null && c.onField(u);
const backSlot = (c) => c.s.players[c.me].back.indexOf(null) >= 0;
const spellsInGrave = (c) => c.grave(c.me, { kind: 'spell' }).length;
const onlyAces = (c) => c.units(c.me).every((u) => c.d(u).arch === 'skyace');
const isRaye = { fn: (s, u, card, d) => d.id === 'sa_raye' };
// Doodle units exist only in Doodle World.
// Doodle World Deluxe (set-ex-e) is also Doodle World.
// Doodle World, and any terrain that "is also Doodle World" (`doodleWorld: true`).
const WORLDS = ['dd_world', 'dd_deluxe'];
const isWorld = (id) => WORLDS.includes(id) || !!(CARDS[id] && CARDS[id].doodleWorld);
const inDoodle = (s) => s.terrains.some((u) => u != null && s.cards[u] && isWorld(s.cards[u].id));
const DOODLE = (o = {}) => ({ ...dd(), summonCond: (s) => inDoodle(s), ...o });
// Arcanum Scales: units that can be put in the back row; with two there, units between them come out together.
const scales = (c) => c.backs(c.me).filter((u) => c.d(u).kind === 'unit' && c.d(u).scale != null);
const between = (c) => {
  const sc = scales(c).map((u) => c.d(u).scale);
  if (sc.length < 2) return null;
  const lo = Math.min(...sc), hi = Math.max(...sc);
  return { kind: 'unit', mono: false, fn: (s, u, card, d) => d.tier > lo && d.tier < hi };
};
const NONE = { fn: () => false };
const scaleFx = () => [
  handAct(function* (c) { yield* c.toBack(c.uid); }, { cond: (c) => backSlot(c) && scales(c).length < 2 }),
  backAct(function* (c) {
    c.lock(c.me, 'scaled');
    yield* c.summonFrom(['hand', 'grave'], between(c) || NONE, { count: 2, min: 1 });
  }, { cond: (c) => !c.locked(c.me, 'scaled') && !!between(c) && c.canSummonFrom(['hand', 'grave'], between(c)) }),
];
const scaleText = (n) => `Scale ${n}.\nHand Act: Put this card face-up in your back row.\nBack Act (once per turn for all your Scales): If you have 2 Scales in your back row, summon up to 2 units from your hand and/or grave whose Tiers are between them (no offerings needed).`;

const LIST = [
  U('tok_drone', 'Sky Ace Drone', 'volt', 'Machine', 1, 0, 1500, 'common', {
    collectible: false, token: true, arch: 'skyace', text: 'A Sky Ace Drone token. It counts as a Sky Ace unit.', art: ['bot', pal('volt', { c: 0x2f5fa8, type: 'drone', size: 0.5 })],
  }),

  // ================================================================ CODEWEAVE (Volt cyber programs)
  U('cw_core', 'Cyber Core Dragon', 'volt', 'Machine', 5, 2100, 3500, 'rare', {
    ...cw(), text: 'Hand Act: If only your opponent controls units, summon this card.',
    fx: [handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me).length === 0 && c.units(c.opp).length > 0 })],
    art: ['drake', pal('volt', { c: 0xc9d3e0, c2: 0x2f5fa8, a: 0x7cf0ff, wings: true, armor: true, size: 1.05 })],
  }),
  U('cw_ignis', 'Codeweave Ignis', 'volt', 'Machine', 4, 1600, 2500, 'common', {
    ...cw(), value: 0.3, text: 'Arrive: Add 1 Codeweave card from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'codeweave', notId: 'cw_ignis' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'codeweave', notId: 'cw_ignis' }).length > 0 })],
    art: ['bot', pal('volt', { c: 0x2f5fa8, c2: 0xd8ff3a, type: 'drone', charge: true, size: 0.8 })],
  }),
  U('cw_maliss', 'Codeweave Maliss White', 'volt', 'Beast', 3, 1200, 2000, 'rare', {
    ...cw(), text: 'Arrive: Banish 1 Codeweave card from your deck.\nWhen this card is banished: summon it. Once per turn by name.',
    fx: [
      arrive(function* (c) {
        const d = c.deck(c.me, { arch: 'codeweave', notId: 'cw_maliss' });
        const [u] = yield* c.choose(d, { kind: 'pick', ai: 'best', prompt: 'Banish 1 Codeweave card from your deck' });
        if (u != null) yield* c.banish(u);
        yield* c.shuffleDeck();
      }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'codeweave', notId: 'cw_maliss' }).length > 0 }),
      vanish(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf }),
    ],
    art: ['beast', pal('volt', { c: 0xffffff, c2: 0xff4f6a, ears: 'long', tail: 'puff', size: 0.7 })],
  }),
  U('cw_rabbit', 'Codeweave Rabbit Hole', 'volt', 'Beast', 2, 800, 1500, 'common', {
    ...cw(), text: 'When this card is banished: summon it. Once per turn by name.\nArrive: If this was summoned from the banished pile, draw 1 card.',
    fx: [
      vanish(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf }),
      arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.from(c.uid) === 'banished' }),
    ],
    art: ['beast', pal('volt', { c: 0x2b2f3a, c2: 0xff4f6a, ears: 'long', tail: 'puff', size: 0.55 })],
  }),
  U('cw_firewall', 'Codeweave Firewall', 'volt', 'Machine', 2, 600, 1500, 'epic', {
    ...cw(), limit: 1, text: 'Flash: When your opponent activates the effect of a unit: banish 1 Codeweave card from your grave; negate it.',
    fx: [flash('effect', function* (c) { if (c.target != null) yield* c.banish(c.target); c.negateLink(c.eventLink()); }, {
      target: { side: 'me', zone: 'grave', filter: { arch: 'codeweave' }, ai: 'low' },
    })],
    art: ['bot', pal('volt', { c: 0xff4f6a, c2: 0x2b2f3a, type: 'tower', size: 0.6 })],
  }),
  U('cw_responder', 'Crystron Responder', 'volt', 'Machine', 3, 1000, 2000, 'rare', {
    ...cw(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand, then Bond Summon 1 Codeweave Forge unit, using units you control as materials.',
    fx: [ambush('summon', function* (c) { if (yield* c.summon(c.uid)) yield* c.bondUsing(c.units(c.me), { arch: 'codeweave', mono: true }); }, { cond: canSelf })],
    art: ['golem', pal('volt', { c: 0x7cf0ff, c2: 0x2f5fa8, crystals: true, size: 0.85 })],
  }),
  U('cw_myutant', 'Myutant Breaker', 'volt', 'Beast', 4, 1800, 2500, 'rare', {
    ...cw(), text: 'Act (once per turn): Banish 1 Codeweave card from your grave; destroy 1 Spell or Trap card your opponent controls.',
    fx: [act(function* (c) {
      const g = c.grave(c.me, { arch: 'codeweave' }).filter((u) => c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Codeweave card from your grave' }));
      yield* c.destroy(c.targets);
    }, { once: true, target: { side: 'opp', zone: 'back' }, cond: (c) => c.grave(c.me, { arch: 'codeweave' }).some((u) => c.canBanish(u)) })],
    art: ['beast', pal('volt', { c: 0x3b4a1a, c2: 0x7cf0ff, horns: true, bulk: 2, size: 0.95 })],
  }),
  S('cw_link', 'Code Link', 'normal', 'common', {
    ...cw(), text: 'Bond Summon 1 Codeweave Forge unit, using units from your field and/or grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'codeweave' } }); }, { cond: (c) => c.canBondFromForge(true, false, { arch: 'codeweave' }) })],
    art: ['icon', { i: 'plug', c: 0x7cf0ff, c2: 0x2f5fa8, a: 0xd8ff3a }],
  }),
  S('cw_world', 'Ignis World', 'terrain', 'rare', {
    ...cw(), theme: 'storm', text: 'Codeweave units gain 300 ATK.\nOnce per turn (Act): Banish 1 Codeweave card from your grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'codeweave') ? { atk: 300 } : null)),
      act(function* (c) {
        const g = c.grave(c.me, { arch: 'codeweave' }).filter((u) => c.canBanish(u));
        yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Codeweave card from your grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.grave(c.me, { arch: 'codeweave' }).some((u) => c.canBanish(u)) && c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'orbit', c: 0x2f5fa8, c2: 0x15171f, a: 0x7cf0ff }],
  }),
  T('cw_purge', 'Data Purge', 'normal', 'rare', {
    ...cw(), text: 'When your opponent summons a unit from their Forge: banish it.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.banish(u); }, { when: 'summon', cond: (c) => live(c, summoned(c)) && fromForge(c) })],
    art: ['icon', { i: 'portal', c: 0xff4f6a, c2: 0x2b2f3a, a: 0x7cf0ff }],
  }),
  B('cw_firewalldragon', 'Codeweave Firewall Dragon', 'volt', 'Dragon', 4, 2200, 4000, 'rare', [{ arch: 'codeweave' }, { arch: 'codeweave' }], '2 Codeweave units', {
    ...cw(), text: 'Bond: 2 Codeweave units.\nAct (once per turn): Return 1 unit on the field to the hand.',
    fx: [act(function* (c) { yield* c.bounce(c.targets); }, { once: true, target: { side: 'any', zone: 'unit' } })],
    art: ['drake', pal('volt', { c: 0x2f5fa8, c2: 0xff4f6a, a: 0x7cf0ff, wings: true, armor: true, size: 1.15 })],
  }),
  B('cw_accesscode', 'Codeweave Accesscode', 'volt', 'Machine', 8, 3000, 6000, 'epic', [{ mono: true, arch: 'codeweave' }, { kind: 'unit' }], '1 Codeweave Forge unit + 1 unit', {
    ...cw(), text: 'Bond: 1 Codeweave Forge unit + 1 unit.\nAct (once per turn): Banish 1 Forge unit from your grave; destroy 1 card on the field.',
    fx: [act(function* (c) {
      const g = c.grave(c.me, { mono: true }).filter((u) => c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Forge unit from your grave' }));
      yield* c.destroy(c.targets);
    }, { once: true, target: { side: 'opp', zone: 'field' }, cond: (c) => c.grave(c.me, { mono: true }).some((u) => c.canBanish(u)) })],
    art: ['knight', pal('volt', { c: 0x2b2f3a, c2: 0x7cf0ff, weapon: 'sword', helm: 'visor', wings: true, size: 1.35 })],
  }),
  B('cw_cyberend', 'Cyber End Codeweave', 'volt', 'Dragon', 10, 3500, 7000, 'legendary', [{ fn: (s, u, card, d) => d.id === 'cw_core' }, { kind: 'unit', kin: 'Machine' }, { kind: 'unit', kin: 'Machine' }], 'Cyber Core Dragon + 2 Machines', {
    ...cw(), limit: 1, kw: ['pierce'], text: 'Bond: Cyber Core Dragon + 2 Machines.\nPierce.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: { side: 'opp', zone: 'field', count: 2, min: 1 } })],
    art: ['drake', pal('volt', { c: 0xc9d3e0, c2: 0x2f5fa8, a: 0x7cf0ff, wings: true, armor: true, heads: 3, crown: true, size: 1.5 })],
  }),

  // ================================================================ SKY ACE (Volt: one ace, many Spells)
  U('sa_raye', 'Sky Ace Raye', 'volt', 'Warrior', 4, 1500, 2000, 'epic', {
    ...sa(), text: 'Fall: If this card was used as a Bond material, add 1 Sky Ace Spell from your grave to your hand.\nEcho: Banish 3 Spells from your grave; summon this card from your grave. Once per turn by name.',
    fx: [
      fall(function* (c) { yield* c.recover({ arch: 'skyace', kind: 'spell' }); }, { cond: (c) => c.extra.reason === 'bond' && c.grave(c.me, { arch: 'skyace', kind: 'spell' }).length > 0 }),
      echo(function* (c) {
        const g = c.grave(c.me, { kind: 'spell' }).filter((u) => c.canBanish(u));
        const picks = yield* c.choose(g, { kind: 'pick', count: 3, min: 3, ai: 'low', prompt: 'Banish 3 Spells from your grave' });
        yield* c.banish(picks);
        if (picks.length === 3 && canSelf(c)) yield* c.summon(c.uid);
      }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { kind: 'spell' }).filter((u) => c.canBanish(u)).length >= 3 }),
    ],
    art: ['knight', pal('volt', { c: 0x2f5fa8, c2: 0xff4f6a, c3: 0xf2d0b0, weapon: 'sword', hair: 0x2b2f3a, size: 0.9 })],
  }),
  U('sa_roze', 'Sky Ace Roze', 'volt', 'Warrior', 4, 1500, 2000, 'rare', {
    ...sa(), text: 'Echo: If your opponent controls a unit summoned from their Forge, summon this card from your grave. Once per turn by name.\nArrive: Add 1 Sky Ace Spell from your deck to your hand. Once per turn by name.',
    fx: [
      echo(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.opp).some((u) => ['stack', 'bond', 'ascend'].includes(c.how(u))) }),
      arrive(function* (c) { yield* c.search({ arch: 'skyace', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'skyace', kind: 'spell' }).length > 0 }),
    ],
    art: ['knight', pal('volt', { c: 0xff4f6a, c2: 0x2f5fa8, c3: 0xf2d0b0, weapon: 'spear', hair: 0xffe066, size: 0.9 })],
  }),
  U('sa_radar', 'Sky Ace Radar', 'volt', 'Machine', 2, 400, 1000, 'epic', {
    ...sa(), text: 'Flash: When your opponent activates a Spell card, if there are 3 or more Spells in your grave: negate the activation.',
    fx: [flash('spell', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => spellsInGrave(c) >= 3 })],
    art: ['bot', pal('volt', { c: 0x2f5fa8, c2: 0xd8ff3a, type: 'tower', size: 0.6 })],
  }),
  U('sa_scramble', 'Sky Ace Scramble', 'volt', 'Machine', 1, 300, 750, 'rare', {
    ...sa(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then add 1 Sky Ace Spell from your grave to your hand.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) yield* c.recover({ arch: 'skyace', kind: 'spell' }); }, { cond: canSelf })],
    art: ['bot', pal('volt', { c: 0xff4f6a, c2: 0x2b2f3a, type: 'drone', size: 0.5 })],
  }),
  S('sa_engage', 'Sky Ace Engage', 'normal', 'common', {
    ...sa(), text: 'Add 1 Sky Ace card from your deck to your hand; then, if there are 3 or more Spells in your grave, draw 1 card.',
    fx: [cast(function* (c) { yield* c.search({ arch: 'skyace', notId: 'sa_engage' }); if (spellsInGrave(c) >= 3) yield* c.draw(1); }, { cond: (c) => c.deck(c.me, { arch: 'skyace', notId: 'sa_engage' }).length > 0 })],
    art: ['icon', { i: 'star', c: 0xff4f6a, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  S('sa_widow', 'Sky Ace Widow Anchor', 'quick', 'rare', {
    ...sa(), text: 'If you control no units, or only Sky Ace units: negate the effects of 1 face-up unit until the end of this turn; if there are 3 or more Spells in your grave, destroy it instead.',
    fx: [cast(function* (c) {
      if (!live(c, c.target)) return;
      if (spellsInGrave(c) >= 3) yield* c.destroy(c.target); else c.muteTurn(c.target);
    }, { target: oppUnit({ filter: { faceUp: true } }), cond: onlyAces })],
    art: ['icon', { i: 'chain', c: 0xff4f6a, c2: 0x2b2f3a, a: 0xffffff }],
  }),
  S('sa_hornet', 'Sky Ace Hornet Drones', 'quick', 'common', {
    ...sa(), text: 'Summon 2 Sky Ace Drone tokens (Tier 1, 0 ATK / 1500 HP).',
    fx: [cast(function* (c) { yield* c.token('tok_drone', 2); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'spark', c: 0x2f5fa8, c2: 0xd8ff3a, a: 0xffffff }],
  }),
  S('sa_jamming', 'Sky Ace Jamming Wave', 'normal', 'rare', {
    ...sa(), text: 'If you control no units, or only Sky Ace units: destroy 1 unit and 1 Spell or Trap card your opponent controls.',
    fx: [cast(function* (c) {
      const u = c.units(c.opp), b = c.backs(c.opp);
      if (u.length) yield* c.destroy(yield* c.choose(u, { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit' }));
      if (b.length) yield* c.destroy(yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap card' }));
    }, { cond: (c) => onlyAces(c) && (c.units(c.opp).length > 0 || c.backs(c.opp).length > 0) })],
    art: ['icon', { i: 'bolt', c: 0xff4f6a, c2: 0x7cf0ff, a: 0xffffff }],
  }),
  S('sa_hangar', 'Sky Ace Hangar', 'terrain', 'rare', {
    ...sa(), theme: 'storm', text: 'Sky Ace units gain 100 ATK for each Spell in their controller\'s grave.\nOnce per turn (Act): Summon 1 Sky Ace Drone token.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'skyace') ? { atk: 100 * s.players[t.side].grave.filter((u) => CARDS[s.cards[u].id].kind === 'spell').length } : null)),
      act(function* (c) { yield* c.token('tok_drone', 1); }, { once: true, cond: (c) => c.free(c.me) > 0 }),
    ],
    art: ['icon', { i: 'gear', c: 0x2f5fa8, c2: 0x2b2f3a, a: 0xff4f6a }],
  }),
  B('sa_kagari', 'Sky Ace Kagari', 'volt', 'Machine', 4, 1500, 3000, 'rare', [isRaye], 'Sky Ace Raye', {
    ...sa(), text: 'Bond: Sky Ace Raye.\nArrive: Add 1 Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ kind: 'spell' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell' }).length > 0 })],
    art: ['knight', pal('volt', { c: 0xff4f6a, c2: 0x2b2f3a, weapon: 'sword', wings: true, size: 1.05 })],
  }),
  B('sa_shizuku', 'Sky Ace Shizuku', 'volt', 'Machine', 4, 1100, 4000, 'rare', [isRaye], 'Sky Ace Raye', {
    ...sa(), text: 'Bond: Sky Ace Raye.\nUnits your opponent controls lose 100 ATK for each Spell in your grave.',
    fx: [aura((s, src, t) => (unitUp(t) && t.side !== src.side ? { atk: -100 * s.players[src.side].grave.filter((u) => CARDS[s.cards[u].id].kind === 'spell').length } : null))],
    art: ['knight', pal('volt', { c: 0x2f5fa8, c2: 0x9ff7ff, weapon: 'staff', wings: true, size: 1.05 })],
  }),
  B('sa_hayate', 'Sky Ace Hayate', 'volt', 'Machine', 4, 1500, 2500, 'rare', [isRaye], 'Sky Ace Raye', {
    ...sa(), kw: ['swift', 'twin'], text: 'Bond: Sky Ace Raye.\nSwift. Twin.\nWhen this deals battle damage to your opponent: add 1 Sky Ace Spell from your grave to your hand.',
    fx: [hit(function* (c) { yield* c.recover({ kind: 'spell', arch: 'skyace' }); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid && c.grave(c.me, { kind: 'spell', arch: 'skyace' }).length > 0 })],
    art: ['knight', pal('volt', { c: 0xd8ff3a, c2: 0x2b2f3a, weapon: 'spear', wings: true, size: 1.05 })],
  }),
  B('sa_zeke', 'Sky Ace Zeke', 'volt', 'Machine', 8, 3000, 6000, 'legendary', [{ arch: 'skyace', mono: true }, { kind: 'unit' }], '1 Sky Ace Forge unit + 1 unit', {
    ...sa(), limit: 1, text: 'Bond: 1 Sky Ace Forge unit + 1 unit.\nAct (once per turn): Banish 1 card on the field.',
    fx: [act(function* (c) { yield* c.banish(c.targets); }, { once: true, target: { side: 'opp', zone: 'field' } })],
    art: ['knight', pal('volt', { c: 0x2b2f3a, c2: 0xff4f6a, a: 0xffe066, weapon: 'sword', wings: true, crown: true, size: 1.4 })],
  }),

  // ================================================================ ARCANUM (Aether magicians and their Scales)
  U('ar_stargazer', 'Arcanum Stargazer', 'aether', 'Mage', 5, 1200, 3000, 'rare', {
    ...ar(), scale: 1, text: scaleText(1), fx: scaleFx(),
    art: ['mage', pal('aether', { c: 0x2a1048, c2: 0x9ff7ff, hat: 'point', staff: true, size: 1.0 })],
  }),
  U('ar_timegazer', 'Arcanum Timegazer', 'aether', 'Mage', 5, 1200, 3000, 'rare', {
    ...ar(), scale: 8, text: scaleText(8), fx: scaleFx(),
    art: ['mage', pal('aether', { c: 0x3a1f5f, c2: 0xffe066, hat: 'point', lantern: true, size: 1.0 })],
  }),
  U('ar_sorcerer', 'Arcanum Dark Sorcerer', 'aether', 'Mage', 7, 2500, 5000, 'epic', {
    ...ar(), text: 'Arrive: Destroy up to 2 Spell or Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: { side: 'opp', zone: 'back', count: 2, min: 1 } })],
    art: ['mage', pal('aether', { c: 0x3a1f5f, c2: 0xff86dd, hat: 'point', staff: true, size: 1.25 })],
  }),
  U('ar_apprentice', 'Arcanum Apprentice', 'aether', 'Mage', 2, 800, 1500, 'common', {
    ...ar(), value: 0.3, text: 'Arrive: Add 1 Arcanum Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'arcanum', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'arcanum', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['mage', pal('aether', { c: 0xff86dd, c2: 0xffffff, hat: 'point', staff: true, size: 0.7 })],
  }),
  U('ar_endymion', 'Arcanum Endymion', 'aether', 'Mage', 8, 2800, 6000, 'epic', {
    ...ar(), text: 'Each time you activate a Spell card, put 1 Charge on this card.\nAct (once per turn): Remove 3 Charge from this card; destroy 1 card on the field.',
    fx: [
      watch('activate', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.player === c.me && c.extra.kind === 'spell' }),
      act(function* (c) { yield* c.destroy(c.targets); }, { once: true, cost: { counters: 3 }, target: { side: 'opp', zone: 'field' } }),
    ],
    art: ['mage', pal('aether', { c: 0x15101f, c2: 0x9ff7ff, hat: 'crown', staff: true, size: 1.3 })],
  }),
  U('ar_timewizard', 'Arcanum Time Wizard', 'aether', 'Mage', 2, 500, 1000, 'epic', {
    ...ar(), text: 'Flash: When an opponent\'s unit declares an attack: toss a coin. Heads: destroy every unit your opponent controls. Tails: you take damage equal to half the attacker\'s ATK.',
    fx: [flash('attack', function* (c) {
      if (c.rand() < 0.5) { yield* c.say('Heads!'); yield* c.destroy(c.units(c.opp)); }
      else { yield* c.say('Tails...'); const a = attacker(c); if (live(c, a)) yield* c.damage(c.me, Math.floor(c.atk(a) / 2)); }
    }, { aiValue: (c) => c.units(c.opp).length * 0.8 })],
    art: ['mage', pal('aether', { c: 0x2a1048, c2: 0xffe066, hat: 'point', lantern: true, size: 0.65 })],
  }),
  U('ar_witch', 'Arcanum Witchcrafter', 'aether', 'Mage', 3, 1000, 2000, 'rare', {
    ...ar(), text: 'Ambush: When your opponent activates a Spell card: summon this card from your hand, then add 1 Spell from your grave to your hand.',
    fx: [ambush('spell', function* (c) { if (yield* c.summon(c.uid)) yield* c.recover({ kind: 'spell' }); }, { cond: canSelf })],
    art: ['mage', pal('aether', { c: 0xffd6f4, c2: 0x3a1f5f, hat: 'hood', staff: true, size: 0.8 })],
  }),
  S('ar_call', 'Scale Calling', 'normal', 'common', {
    ...ar(), text: 'Add 2 units with a Scale and different names from your deck to your hand.',
    fx: [cast(function* (c) {
      const [a] = yield* c.search({ fn: (s, u, card, d) => d.scale != null });
      if (a != null) yield* c.search({ fn: (s, u, card, d) => d.scale != null && d.id !== c.d(a).id });
    }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.scale != null }).length > 0 })],
    art: ['icon', { i: 'rings', c: 0xff86dd, c2: 0x3a1f5f, a: 0x9ff7ff }],
  }),
  S('ar_tower', 'Arcanum Tower', 'terrain', 'rare', {
    ...ar(), theme: 'library', text: 'Mages gain 300 ATK.\nOnce per turn (Act): Put 1 unit with a Scale from your hand face-up in your back row; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].kin === 'Mage' ? { atk: 300 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose(c.hand(c.me, { fn: (s, x, card, d) => d.scale != null }), { kind: 'pick', ai: 'best', prompt: 'Put 1 unit with a Scale in your back row' });
        if (u != null && (yield* c.toBack(u))) yield* c.draw(1);
      }, { once: true, cond: (c) => backSlot(c) && c.hand(c.me, { fn: (s, x, card, d) => d.scale != null }).length > 0 }),
    ],
    art: ['icon', { i: 'scroll', c: 0x3a1f5f, c2: 0xff86dd, a: 0xffe066 }],
  }),
  T('ar_mirror', 'Arcanum Mirror Gate', 'normal', 'common', {
    ...ar(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Mage from your grave.',
    fx: [cast(function* (c) { c.negateAttack(false); yield* c.summonFrom('grave', { kind: 'unit', kin: 'Mage', mono: false }); }, { when: 'attack' })],
    art: ['icon', { i: 'mirror', c: 0xff86dd, c2: 0x3a1f5f, a: 0xffffff }],
  }),
  B('ar_oddeyes', 'Arcanum Odd-Eyes Wyrm', 'aether', 'Dragon', 7, 2500, 5000, 'epic', [{ fn: (s, u, card, d) => d.scale != null }, { kind: 'unit' }], '1 unit with a Scale + 1 unit', {
    ...ar(), kw: ['pierce'], text: 'Bond: 1 unit with a Scale + 1 unit.\nPierce.\nArrive: Put 1 unit with a Scale from your deck face-up in your back row.',
    fx: [arrive(function* (c) {
      const d = c.deck(c.me, { fn: (s, u, card, x) => x.scale != null });
      const [u] = yield* c.choose(d, { kind: 'pick', ai: 'best', prompt: 'Put 1 unit with a Scale in your back row' });
      if (u != null) yield* c.toBack(u);
      yield* c.shuffleDeck();
    }, { cond: (c) => backSlot(c) && c.deck(c.me, { fn: (s, u, card, x) => x.scale != null }).length > 0 })],
    art: ['drake', pal('aether', { c: 0xff4f4f, c2: 0x3a1f5f, a: 0x9ff7ff, wings: true, horns: true, size: 1.3 })],
  }),
  M('ar_astrograph', 'Arcanum Astrograph', 'aether', 'Mage', 8, 3000, 6000, 'epic', { min: 2, some: (d) => d.kin === 'Mage' }, {
    ...ar(), text: 'Stack: 2 or more units, including a Mage, with Tiers totalling 8.\nArrive: Summon up to 2 Arcanum units from your back row or grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom(['back', 'grave'], { arch: 'arcanum', mono: false }, { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom(['back', 'grave'], { arch: 'arcanum', mono: false }) })],
    art: ['mage', pal('aether', { c: 0x15101f, c2: 0xffe066, hat: 'crown', lantern: true, size: 1.35 })],
  }),
  B('ar_magus', 'Arcanum Supreme Magus', 'aether', 'Mage', 10, 3300, 7000, 'legendary', [{ kind: 'unit', kin: 'Mage' }, { kind: 'unit', kin: 'Mage' }], '2 Mages', {
    ...ar(), limit: 1, text: 'Bond: 2 Mages.\nAct (once per turn): Destroy 1 card on the field.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); }, { once: true, target: { side: 'opp', zone: 'field' } })],
    art: ['mage', pal('aether', { c: 0xffe066, c2: 0x3a1f5f, a: 0x9ff7ff, hat: 'crown', staff: true, size: 1.45 })],
  }),

  // ================================================================ DOODLE (Aether cartoons)
  S('dd_world', 'Doodle World', 'terrain', 'epic', {
    ...dd(), theme: 'arena', text: 'Doodle units gain Swift, and cannot be destroyed by battle (they hold on with 1 HP).',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'doodle') ? { kw: ['swift'], battleSafe: true } : null))],
    art: ['icon', { i: 'scroll', c: 0xffe066, c2: 0xff4f6a, a: 0x7cf0ff }],
  }),
  U('dd_mermaid', 'Doodle Mermaid', 'aether', 'Aqua', 4, 1400, 3000, 'common', {
    ...DOODLE(), text: 'It can only be summoned while Doodle World is in play.\nArrive: Return 1 Spell or Trap card your opponent controls to the hand.\nWhen this deals battle damage to your opponent: draw 1 card.', flavor: 'She swims through ink.',
    fx: [
      arrive(function* (c) { const [b] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 Spell or Trap to the hand' }); if (b != null) yield* c.bounce(b); }, { cond: (c) => c.backs(c.opp).length > 0 }),
      hit(function* (c) { yield* c.draw(1); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid }),
    ],
    art: ['serpent', pal('aether', { c: 0x7cf0ff, c2: 0xff86dd, fins: true, size: 0.85 })],
  }),
  U('dd_dragon', 'Doodle Bright-Eyes Dragon', 'aether', 'Dragon', 8, 3000, 5000, 'epic', {
    ...DOODLE(), offer: archOffer('doodle'), text: 'It can only be summoned while Doodle World is in play.\nIf you control a Doodle unit, this needs only 1 offering.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['drake', pal('aether', { c: 0xffffff, c2: 0x7cf0ff, a: 0xffe066, wings: true, size: 1.3 })],
  }),
  U('dd_magician', 'Doodle Dark Magician', 'aether', 'Mage', 7, 2500, 4500, 'epic', {
    ...DOODLE(), offer: archOffer('doodle'), text: 'It can only be summoned while Doodle World is in play.\nIf you control a Doodle unit, this needs only 1 offering.\nArrive: Destroy up to 2 Spell or Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: { side: 'opp', zone: 'back', count: 2, min: 1 } })],
    art: ['mage', pal('aether', { c: 0x9b4dff, c2: 0xffe066, hat: 'point', staff: true, size: 1.2 })],
  }),
  U('dd_goblin', 'Doodle Goblin Gang', 'aether', 'Fiend', 4, 2300, 1250, 'common', {
    ...DOODLE(), text: 'It can only be summoned while Doodle World is in play.\nWhen this deals battle damage to your opponent: they discard 1 random card.', flavor: 'Three goblins, one pencil, no plan.',
    fx: [hit(function* (c) { yield* c.discard(c.opp, 1, { random: true }); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid && c.hand(c.opp).length > 0 })],
    art: ['imp', pal('aether', { c: 0x6fd35a, c2: 0xffe066, size: 0.85 })],
  }),
  U('dd_bunny', 'Doodle Bunny', 'aether', 'Beast', 2, 500, 1000, 'common', {
    ...dd(), value: 0.3, text: 'Arrive: Add 1 Doodle World from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => isWorld(d.id) }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => isWorld(d.id) }).length > 0 })],
    art: ['beast', pal('aether', { c: 0xffffff, c2: 0xff86dd, ears: 'long', tail: 'puff', size: 0.55 })],
  }),
  U('dd_kuribit', 'Doodle Kuribit', 'aether', 'Fiend', 1, 300, 500, 'epic', {
    ...dd(), text: 'Flash: When an opponent\'s unit declares an attack: you take no battle damage this turn; if Doodle World is in play, negate the attack too.',
    fx: [flash('attack', function* (c) { c.lock(c.me, 'noBattleDamage'); if (inDoodle(c.s)) c.negateAttack(false); }, { aiValue: (c) => { const a = attacker(c); return a != null ? c.atk(a) / 700 : 0.2; } })],
    art: ['imp', pal('aether', { c: 0x9a6a3c, c2: 0xffe066, size: 0.5 })],
  }),
  U('dd_popup', 'Doodle Pop-Up', 'aether', 'Spirit', 2, 700, 1000, 'rare', {
    ...dd(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand (Doodle World or not).',
    fx: [ambush('attack', function* (c) { yield* c.summon(c.uid); }, { cond: canSelf })],
    art: ['spirit', pal('aether', { c: 0xffe066, c2: 0xff86dd, twin: true })],
  }),
  S('dd_kingdom', 'Doodle Kingdom', 'normal', 'common', {
    ...dd(), text: 'Add 1 Doodle World from your deck or grave to your hand.',
    fx: [cast(function* (c) {
      const g = c.grave(c.me, { fn: (s, u, card, d) => isWorld(d.id) });
      if (g.length) yield* c.recover({ fn: (s, u, card, d) => isWorld(d.id) }); else yield* c.search({ fn: (s, u, card, d) => isWorld(d.id) });
    }, { cond: (c) => [...c.deck(c.me), ...c.grave(c.me)].some((u) => isWorld(c.d(u).id)) })],
    art: ['icon', { i: 'crown', c: 0xffe066, c2: 0xff86dd, a: 0xffffff }],
  }),
  S('dd_contents', 'Doodle Table of Contents', 'normal', 'common', {
    ...dd(), text: 'Add 1 Doodle card from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search({ arch: 'doodle', notId: 'dd_contents' }); }, { cond: (c) => c.deck(c.me, { arch: 'doodle', notId: 'dd_contents' }).length > 0 })],
    art: ['icon', { i: 'scroll', c: 0xffffff, c2: 0xff86dd, a: 0x7cf0ff }],
  }),
  B('dd_fusion', 'Doodle Toon Chimera', 'aether', 'Beast', 7, 2800, 5000, 'epic', [{ arch: 'doodle' }, { arch: 'doodle' }], '2 Doodle units', {
    ...dd(), kw: ['swift'], text: 'Bond: 2 Doodle units.\nSwift.\nArrive: Draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['beast', pal('aether', { c: 0xff86dd, c2: 0xffe066, horns: true, wings: true, tail: 'bushy', size: 1.25 })],
  }),
  M('dd_cyber', 'Doodle Cyber Dragon', 'aether', 'Machine', 8, 3000, 6000, 'rare', { min: 2, some: (d) => d.arch === 'doodle' }, {
    ...dd(), kw: ['swift'], text: 'Stack: 2 or more units, including a Doodle unit, with Tiers totalling 8.\nSwift.\nArrive: Destroy 1 unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'unit' } })],
    art: ['drake', pal('aether', { c: 0xc9d3e0, c2: 0xff86dd, wings: true, armor: true, size: 1.3 })],
  }),
  B('dd_ultimate', 'Doodle Ultimate Beast', 'aether', 'Beast', 10, 3500, 7000, 'legendary', [{ arch: 'doodle' }, { arch: 'doodle' }, { arch: 'doodle' }], '3 Doodle units', {
    ...dd(), limit: 1, kw: ['swift', 'twin'], text: 'Bond: 3 Doodle units.\nSwift. Twin.\nArrive: Destroy every Spell and Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['beast', pal('aether', { c: 0xffe066, c2: 0xff4f6a, a: 0x7cf0ff, horns: true, wings: true, bulk: 2, size: 1.5 })],
  }),

  // ================================================================ MELODY (Aether musicians who Stack from the hand)
  U('ml_cue', 'Melody Cue', 'aether', 'Fairy', 2, 800, 1250, 'common', {
    ...ml(), graveStack: true, value: 0.3, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Add 1 Melody card from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'melody', notId: 'ml_cue' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'melody', notId: 'ml_cue' }).length > 0 })],
    art: ['spirit', pal('aether', { c: 0xff86dd, c2: 0x9ff7ff })],
  }),
  U('ml_mix', 'Melody Mix', 'aether', 'Fairy', 3, 1200, 2000, 'common', {
    ...ml(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Summon 1 Tier 2 or lower Melody unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { arch: 'melody', maxTier: 2, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { arch: 'melody', maxTier: 2, mono: false }) })],
    art: ['spirit', pal('aether', { c: 0x9ff7ff, c2: 0xff86dd, twin: true })],
  }),
  U('ml_harp', 'Elfnote Harp', 'aether', 'Fairy', 4, 1600, 2500, 'rare', {
    ...ml(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nFall: If this card was used as a Stack material, draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' })],
    art: ['mage', pal('aether', { c: 0xffd6f4, c2: 0xffe066, hat: 'hood', size: 0.9 })],
  }),
  U('ml_drummer', 'Prank-Kid Drummer', 'aether', 'Fiend', 1, 400, 750, 'common', {
    ...ml(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nFall: If this card was used as a Stack or Bond material, add 1 Melody card from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'melody', notId: 'ml_drummer' }); }, { nameOnce: true, cond: (c) => ['stack', 'bond'].includes(c.extra.reason) && c.deck(c.me, { arch: 'melody', notId: 'ml_drummer' }).length > 0 })],
    art: ['imp', pal('aether', { c: 0xff9838, c2: 0x3a1f5f, size: 0.55 })],
  }),
  U('ml_mute', 'Melody Mute', 'aether', 'Fairy', 2, 500, 1000, 'epic', {
    ...ml(), text: 'Flash: When your opponent activates a card or effect: Stack Summon 1 Melody Monolith, using units from your field and grave as materials (grave materials are banished).',
    fx: [flash('activate', function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'melody' } }); }, { cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'melody' }) })],
    art: ['spirit', pal('aether', { c: 0x3a1f5f, c2: 0x9ff7ff })],
  }),
  U('ml_encore', 'Melody Encore', 'aether', 'Fairy', 3, 1100, 1500, 'rare', {
    ...ml(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then summon 1 Melody unit from your grave.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) yield* c.summonFrom('grave', { arch: 'melody', mono: false }); }, { cond: canSelf })],
    art: ['mage', pal('aether', { c: 0xffe066, c2: 0xff86dd, hat: 'hood', lantern: true, size: 0.8 })],
  }),
  U('ml_singer', 'Mannadium Singer', 'aether', 'Fairy', 5, 2000, 3500, 'rare', {
    ...ml(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Summon 1 Tier 4 or lower Melody unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { arch: 'melody', maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { arch: 'melody', maxTier: 4, mono: false }) })],
    art: ['mage', pal('aether', { c: 0xff86dd, c2: 0xffffff, hat: 'crown', staff: true, size: 1.05 })],
  }),
  S('ml_track', 'Melody Track', 'normal', 'common', {
    ...ml(), text: 'Summon 1 Tier 3 or lower Melody unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', { arch: 'melody', maxTier: 3, mono: false }); }, { cond: (c) => c.canSummonFrom('deck', { arch: 'melody', maxTier: 3, mono: false }) })],
    art: ['icon', { i: 'horn', c: 0xff86dd, c2: 0x3a1f5f, a: 0xffe066 }],
  }),
  S('ml_stage', 'Melody Stage', 'terrain', 'rare', {
    ...ml(), theme: 'arena', text: 'Melody units gain 300 ATK.\nOnce per turn (Act): Stack Summon 1 Monolith, using units from your field and grave as materials (grave materials are banished).',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'melody') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.stackFromForgeWith({ grave: true }); }, { once: true, cond: (c) => c.canStackFromForgeWith(true) }),
    ],
    art: ['icon', { i: 'star', c: 0xff86dd, c2: 0xffe066, a: 0xffffff }],
  }),
  S('ml_crescendo', 'Crescendo', 'quick', 'rare', {
    ...ml(), text: 'Stack Summon 1 Monolith, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true }); }, { cond: (c) => c.canStackFromForgeWith(true) })],
    art: ['icon', { i: 'rings', c: 0xffe066, c2: 0xff86dd, a: 0xffffff }],
  }),
  M('ml_loudness', 'Melody Loudness Wyrm', 'aether', 'Dragon', 6, 2500, 5000, 'rare', { min: 2, some: (d) => d.arch === 'melody' }, {
    ...ml(), text: 'Stack: 2 or more units, including a Melody unit, with Tiers totalling 6.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['drake', pal('aether', { c: 0xff86dd, c2: 0x3a1f5f, wings: true, spikes: true, size: 1.2 })],
  }),
  M('ml_maestro', 'Melody Maestro', 'aether', 'Fairy', 8, 3000, 6000, 'epic', { min: 2, some: (d) => d.arch === 'melody' }, {
    ...ml(), text: 'Stack: 2 or more units, including a Melody unit, with Tiers totalling 8.\nAct (once per turn): Summon 1 Melody unit from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', { arch: 'melody', mono: false }); }, { once: true, cond: (c) => c.canSummonFrom('grave', { arch: 'melody', mono: false }) })],
    art: ['mage', pal('aether', { c: 0x15101f, c2: 0xff86dd, hat: 'crown', staff: true, size: 1.3 })],
  }),
  M('ml_finale', 'Melody Grand Finale', 'aether', 'Fairy', 10, 3500, 7000, 'legendary', { min: 3, some: (d) => d.arch === 'melody' }, {
    ...ml(), limit: 1, text: 'Stack: 3 or more units, including a Melody unit, with Tiers totalling 10.\nArrive: Return up to 2 cards your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: { side: 'opp', zone: 'field', count: 2, min: 1 } })],
    art: ['spirit', pal('aether', { c: 0xffe066, c2: 0xff86dd, twin: true, storm: true })],
  }),

  // ================================================================ RIFTBOUND (Aether rift walkers)
  U('rf_fenrir', 'Riftbound Fenrir', 'aether', 'Beast', 7, 2400, 5500, 'epic', {
    ...rf(), text: 'Hand Act: If you control no units, summon this card.\nArrive: Banish 1 card from your opponent\'s Forge.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me).length === 0 }),
      arrive(function* (c) { const f = c.s.players[c.opp].forge; if (f.length) yield* c.banish(f[Math.floor(c.rand() * f.length)]); }, { cond: (c) => c.s.players[c.opp].forge.length > 0 }),
    ],
    art: ['beast', pal('aether', { c: 0x15101f, c2: 0x9ff7ff, ears: 'point', tail: 'bushy', bulk: 2, size: 1.3 })],
  }),
  U('rf_unicorn', 'Riftbound Unicorn', 'aether', 'Beast', 7, 2500, 5000, 'epic', {
    ...rf(), text: 'Hand Act: If you control no units, summon this card.\nArrive: Banish the top 3 cards of your opponent\'s deck.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me).length === 0 }),
      arrive(function* (c) { yield* c.banish(c.deck(c.opp).slice(-3)); }, { cond: (c) => c.deck(c.opp).length > 3 }),
    ],
    art: ['beast', pal('aether', { c: 0x3a1f5f, c2: 0xff86dd, ears: 'point', horns: true, tail: 'bushy', size: 1.25 })],
  }),
  U('rf_shangri', 'Riftbound Shangri-Ira', 'aether', 'Mage', 7, 2700, 6000, 'epic', {
    ...rf(), text: 'Hand Act: If you control no units, summon this card.\nArrive: Add 1 Riftbound card from your deck to your hand.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me).length === 0 }),
      arrive(function* (c) { yield* c.search({ arch: 'riftbound' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'riftbound' }).length > 0 }),
    ],
    art: ['mage', pal('aether', { c: 0x15101f, c2: 0xffe066, hat: 'crown', staff: true, size: 1.3 })],
  }),
  U('rf_riseheart', 'Riftbound Riseheart', 'aether', 'Warrior', 4, 1800, 3000, 'rare', {
    ...rf(), text: 'Arrive: Summon 1 Riftbound unit from your grave or banished pile.',
    fx: [arrive(function* (c) { yield* c.summonFrom(['grave', 'banished'], { arch: 'riftbound', mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom(['grave', 'banished'], { arch: 'riftbound', mono: false }) })],
    art: ['knight', pal('aether', { c: 0x3a1f5f, c2: 0x9ff7ff, weapon: 'sword', helm: 'visor', size: 0.95 })],
  }),
  U('rf_ogre', 'Riftbound Ogre', 'aether', 'Fiend', 2, 900, 1500, 'epic', {
    ...rf(), text: 'Flash: When your opponent activates a card or effect: banish 1 random card from their Forge.',
    fx: [flash('activate', function* (c) { const f = c.s.players[c.opp].forge; if (f.length) yield* c.banish(f[Math.floor(c.rand() * f.length)]); }, { cond: (c) => c.s.players[c.opp].forge.length > 0 && c.actsThisTurn(c.opp) >= 2 })],
    art: ['imp', pal('aether', { c: 0x3a1f5f, c2: 0x9ff7ff, horns: true, size: 0.75 })],
  }),
  U('rf_gatewisp', 'Riftbound Gate Wisp', 'aether', 'Spirit', 2, 600, 1000, 'rare', {
    ...rf(), text: 'Ambush: When your opponent summons a unit from their Forge: summon this card from your hand, then banish 1 card from their grave.',
    fx: [ambush('summon', function* (c) {
      if (!(yield* c.summon(c.uid))) return;
      const g = c.grave(c.opp).filter((u) => c.canBanish(u));
      if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' }));
    }, { cond: (c) => canSelf(c) && fromForge(c) })],
    art: ['spirit', pal('aether', { c: 0x9ff7ff, c2: 0x3a1f5f, storm: true })],
  }),
  U('rf_zenet', 'Zenet Riftwalker', 'aether', 'Warrior', 3, 1200, 2000, 'common', {
    ...rf(), text: 'Arrive: Banish 1 card from your opponent\'s grave.\nFall: Add 1 Tier 7 Riftbound unit from your deck to your hand. Once per turn by name.',
    fx: [
      arrive(function* (c) { if (c.target != null) yield* c.banish(c.target); }, { target: { side: 'opp', zone: 'grave', ai: 'best' } }),
      fall(function* (c) { yield* c.search(UF('riftbound', { minTier: 7, maxTier: 7 })); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('riftbound', { minTier: 7, maxTier: 7 })).length > 0 }),
    ],
    art: ['knight', pal('aether', { c: 0x9ff7ff, c2: 0x15101f, weapon: 'spear', helm: 'hood', size: 0.85 })],
  }),
  S('rf_unity', 'Riftbound Unity', 'normal', 'common', {
    ...rf(), text: 'Add 1 Riftbound unit from your deck to your hand; then, if you control no units, draw 1 card.',
    fx: [cast(function* (c) { yield* c.search({ arch: 'riftbound', kind: 'unit', mono: false }); if (!c.units(c.me).length) yield* c.draw(1); }, { cond: (c) => c.deck(c.me, { arch: 'riftbound', kind: 'unit', mono: false }).length > 0 })],
    art: ['icon', { i: 'portal', c: 0x9ff7ff, c2: 0x3a1f5f, a: 0xffe066 }],
  }),
  S('rf_gate', 'Riftbound Gate', 'terrain', 'rare', {
    ...rf(), theme: 'cosmos', text: 'Riftbound units gain 300 ATK.\nUnits leaving the field for the grave are banished instead.',
    exile: true,
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'riftbound') ? { atk: 300 } : null))],
    art: ['icon', { i: 'orbit', c: 0x15101f, c2: 0x9ff7ff, a: 0xff86dd }],
  }),
  T('rf_collapse', 'Rift Collapse', 'normal', 'rare', {
    ...rf(), text: 'When your opponent summons a unit: banish it.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.banish(u); }, { when: 'summon', cond: (c) => live(c, summoned(c)) })],
    art: ['icon', { i: 'portal', c: 0xff86dd, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  M('rf_ariseheart', 'Riftbound Arise-Heart', 'aether', 'Warrior', 7, 3000, 6000, 'legendary', { min: 2, max: 2 }, {
    ...rf(), limit: 1, text: 'Stack: 2 units with Tiers totalling 7.\nYour opponent\'s units leaving the field for the grave are banished instead.',
    exile: (s, src, { side }) => side !== src.side,
    art: ['knight', pal('aether', { c: 0x15101f, c2: 0xffe066, a: 0x9ff7ff, weapon: 'sword', helm: 'crown', wings: true, size: 1.4 })],
  }),
  B('rf_trirealm', 'Trirealm Riftlord', 'aether', 'Dragon', 8, 3000, 6000, 'epic', [{ arch: 'riftbound' }, { arch: 'riftbound' }], '2 Riftbound units', {
    ...rf(), text: 'Bond: 2 Riftbound units.\nArrive: Banish the top 5 cards of your opponent\'s deck.',
    fx: [arrive(function* (c) { yield* c.banish(c.deck(c.opp).slice(-5)); }, { cond: (c) => c.deck(c.opp).length > 5 })],
    art: ['drake', pal('aether', { c: 0x3a1f5f, c2: 0x9ff7ff, a: 0xff86dd, wings: true, heads: 3, size: 1.35 })],
  }),
  B('rf_moon', 'Raise Moon Rift', 'aether', 'Spirit', 6, 2400, 5000, 'rare', [{ arch: 'riftbound' }, { kind: 'unit', el: 'aether' }], '1 Riftbound unit + 1 Aether unit', {
    ...rf(), text: 'Bond: 1 Riftbound unit + 1 Aether unit.\nAct (once per turn): Banish 1 random card from your opponent\'s Forge.',
    fx: [act(function* (c) { const f = c.s.players[c.opp].forge; if (f.length) yield* c.banish(f[Math.floor(c.rand() * f.length)]); }, { once: true, cond: (c) => c.s.players[c.opp].forge.length > 0 })],
    art: ['orb', pal('aether', { c: 0xdff4ff, c2: 0x3a1f5f, kind: 'eye', size: 1.0 })],
  }),
];

export const MD_E_SET = LIST.map((c) => ({ set: 'md', ...c }));

export const ARCHES_E = {
  codeweave: { name: 'Codeweave', el: 'volt', blurb: 'Cyber dragons and programs that link up, and come back from banishment.' },
  skyace: { name: 'Sky Ace', el: 'volt', blurb: 'A single ace pilot, backed by a hangar full of Spells.' },
  arcanum: { name: 'Arcanum', el: 'aether', blurb: 'Magicians who set Scales in the back row and summon in bursts between them.' },
  doodle: { name: 'Doodle', el: 'aether', blurb: 'Cartoon units that only exist in Doodle World, where they cannot be stopped.' },
  melody: { name: 'Melody', el: 'aether', blurb: 'Musicians who join Stack Summons straight from the hand.' },
  riftbound: { name: 'Riftbound', el: 'aether', blurb: 'Rift walkers who banish your opponent\'s deck, grave and Forge.' },
};

const N = (id, n) => [id, n];
export const DECKS_E = {
  codeweave: {
    name: 'Codeweave Network', mascot: 'cw_core', blurb: 'Link programs into dragons, and bring them back from banishment.',
    main: [N('cw_core', 3), N('cw_ignis', 3), N('cw_maliss', 3), N('cw_rabbit', 3), N('cw_firewall', 1), N('cw_responder', 2), N('cw_myutant', 3), N('cw_link', 3), N('cw_world', 2), N('cw_purge', 3), N('dy_battery', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_gamma', 2), N('ht_coil', 2), N('n_stonewall', 1), N('ht_twinspark', 1)],
    forge: [N('cw_firewalldragon', 2), N('cw_accesscode', 1), N('cw_cyberend', 1), N('n_construct', 1)],
    master: { name: 'Codeweave Mainframe', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)] },
  },
  skyace: {
    name: 'Sky Ace Squadron', mascot: 'sa_raye', blurb: 'One ace pilot, many Spells, and a Forge full of flight suits.',
    main: [N('sa_raye', 3), N('sa_roze', 3), N('sa_radar', 2), N('sa_scramble', 3), N('sa_engage', 3), N('sa_widow', 3), N('sa_hornet', 3), N('sa_jamming', 3), N('sa_hangar', 2), N('n_secondwind', 3), N('n_treasure', 3), N('n_sinkhole', 2), N('ht_ashwisp', 2), N('ht_fluff', 3), N('n_stonewall', 1), N('ht_owl', 1)],
    forge: [N('sa_kagari', 2), N('sa_shizuku', 1), N('sa_hayate', 2), N('sa_zeke', 1)],
    master: { name: 'Sky Ace Elite Wing', extra: [N('ht_spelleater', 1), N('ht_hourglass', 1)] },
  },
  arcanum: {
    name: 'Arcanum Circle', mascot: 'ar_endymion', blurb: 'Set two Scales in your back row and summon in bursts between them.',
    main: [N('ar_stargazer', 3), N('ar_timegazer', 3), N('ar_sorcerer', 3), N('ar_apprentice', 3), N('ar_endymion', 2), N('ar_timewizard', 2), N('ar_witch', 3), N('ar_call', 3), N('ar_tower', 2), N('ar_mirror', 3), N('mg_jester', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_spelleater', 2), N('n_stonewall', 1), N('ht_hollowecho', 2)],
    forge: [N('ar_oddeyes', 2), N('ar_astrograph', 1), N('ar_magus', 1), N('n_construct', 1)],
    master: { name: 'Arcanum High Circle', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)] },
  },
  doodle: {
    name: 'Doodle Kingdom', mascot: 'dd_dragon', blurb: 'Open Doodle World, and your cartoons cannot be stopped.',
    main: [N('dd_world', 3), N('dd_mermaid', 3), N('dd_dragon', 2), N('dd_magician', 2), N('dd_goblin', 3), N('dd_bunny', 3), N('dd_kuribit', 2), N('dd_popup', 3), N('dd_kingdom', 3), N('dd_contents', 3), N('mg_jester', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_terrainwisp', 2), N('n_stonewall', 1), N('ht_hare', 2)],
    forge: [N('dd_fusion', 2), N('dd_cyber', 1), N('dd_ultimate', 1), N('n_construct', 1)],
    master: { name: 'Doodle Grand Kingdom', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)] },
  },
  melody: {
    name: 'Melody Orchestra', mascot: 'ml_singer', blurb: 'Musicians join Stack Summons straight from your hand.',
    main: [N('ml_cue', 3), N('ml_mix', 3), N('ml_harp', 3), N('ml_drummer', 3), N('ml_mute', 2), N('ml_encore', 2), N('ml_singer', 3), N('ml_track', 3), N('ml_stage', 2), N('ml_crescendo', 3), N('mg_jester', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_wardmoth', 2), N('n_stonewall', 1), N('ht_static', 2)],
    forge: [N('ml_loudness', 2), N('ml_maestro', 1), N('ml_finale', 1), N('n_construct', 1), N('n_titan', 1)],
    master: { name: 'Melody Grand Symphony', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)] },
  },
  riftbound: {
    name: 'Riftbound Expanse', mascot: 'rf_unicorn', blurb: 'Banish your opponent\'s deck, grave and Forge through the rift.',
    main: [N('rf_fenrir', 3), N('rf_unicorn', 2), N('rf_shangri', 3), N('rf_riseheart', 3), N('rf_ogre', 2), N('rf_gatewisp', 2), N('rf_zenet', 3), N('rf_unity', 3), N('rf_gate', 2), N('rf_collapse', 3), N('nb_seer', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_crow', 3), N('n_stonewall', 1), N('ht_lynx', 2)],
    forge: [N('rf_ariseheart', 1), N('rf_trirealm', 2), N('rf_moon', 1), N('n_construct', 1)],
    master: { name: 'Riftbound Void Throne', extra: [N('ht_ashwisp', 1), N('ht_voidgate', 1)] },
  },
};

const L = (name, title, deck, level, crystals, cards, blurb) => ({ name, title, deck, level, crystals, cards, blurb });
export const SOLO_E = {
  codeweave: { name: 'The Data Grid', mascot: 'cw_cyberend', stages: [
    L('Byte', 'Junior Coder', 'starter', 'easy', 120, ['cw_rabbit'], 'Byte writes one line of code a day. Most of them compile.'),
    L('Ignis', 'Program Warden', 'starter', 'normal', 160, ['cw_ignis'], 'Ignis guards the grid from bad data and worse duelists.'),
    L('Alice', 'Maliss Hacker', 'master', 'normal', 220, ['cw_firewalldragon'], 'She has been down every rabbit hole on the grid.'),
    L('Cyber End', 'The Mainframe', 'master', 'hard', 400, ['cw_cyberend'], 'Three heads, one processor, and no off switch.'),
  ] },
  skyace: { name: 'The Sky Base', mascot: 'sa_zeke', stages: [
    L('Cadet Ito', 'Trainee', 'starter', 'easy', 120, ['sa_scramble'], 'Ito has flown the simulator four hundred times.'),
    L('Roze', 'Wingmate', 'starter', 'normal', 160, ['sa_roze'], 'Roze flies on the left. Always the left.'),
    L('Raye', 'Ace Pilot', 'master', 'normal', 220, ['sa_kagari'], 'One pilot, three flight suits, no backup needed.'),
    L('Zeke', 'Commander', 'master', 'hard', 400, ['sa_zeke'], 'The base commander only flies when the ace cannot.'),
  ] },
  arcanum: { name: 'The Arcanum Tower', mascot: 'ar_magus', stages: [
    L('Mira', 'Apprentice', 'starter', 'easy', 120, ['ar_apprentice'], 'Mira reads every book in the tower. Twice.'),
    L('Orrin', 'Stargazer', 'starter', 'normal', 160, ['ar_stargazer'], 'Orrin sets the scales and watches the stars line up.'),
    L('Endymion', 'Master of Spells', 'master', 'normal', 220, ['ar_endymion'], 'Every spell cast in the tower feeds his power.'),
    L('The Magus', 'Supreme Magus', 'master', 'hard', 400, ['ar_magus'], 'The tower was built around her. She is still upstairs.'),
  ] },
  doodle: { name: 'Doodle World', mascot: 'dd_ultimate', stages: [
    L('Scribble', 'Cartoonist', 'starter', 'easy', 120, ['dd_bunny'], 'Scribble draws a bunny and the bunny draws back.'),
    L('Goblins', 'Gang of Three', 'starter', 'normal', 160, ['dd_goblin'], 'Three goblins, one shared idea, all of them bad.'),
    L('Toon Mage', 'Doodle Magician', 'master', 'normal', 220, ['dd_fusion'], 'He pulls cartoons out of a hat drawn on his head.'),
    L('The Ultimate Beast', 'Last Page', 'master', 'hard', 400, ['dd_ultimate'], 'The last page of the book, and the hungriest.'),
  ] },
  melody: { name: 'The Concert Hall', mascot: 'ml_finale', stages: [
    L('Tuna', 'Street Busker', 'starter', 'easy', 120, ['ml_drummer'], 'Tuna plays the drums on anything that holds still.'),
    L('Elfie', 'Harpist', 'starter', 'normal', 160, ['ml_harp'], 'Her harp strings are tuned to the grid itself.'),
    L('Manna', 'Diva', 'master', 'normal', 220, ['ml_maestro'], 'Manna sings and the whole hall stands up.'),
    L('The Finale', 'Grand Finale', 'master', 'hard', 400, ['ml_finale'], 'The last song of the night. Nobody leaves early.'),
  ] },
  riftbound: { name: 'The Rift', mascot: 'rf_ariseheart', stages: [
    L('Zen', 'Rift Walker', 'starter', 'easy', 120, ['rf_zenet'], 'Zen walks between worlds on his lunch break.'),
    L('Fen', 'Rift Hunter', 'starter', 'normal', 160, ['rf_fenrir'], 'Fen\'s wolves hunt in the space between cards.'),
    L('Shangri', 'Rift Queen', 'master', 'normal', 220, ['rf_trirealm'], 'Her realm sits between three others, and takes from all of them.'),
    L('Arise-Heart', 'Heart of the Rift', 'master', 'hard', 400, ['rf_ariseheart'], 'At the centre of the rift, nothing returns.'),
  ] },
};
