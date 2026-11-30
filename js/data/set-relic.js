// Summoning from the grave and the banished zone.
// Lumen: Reliquary (saints and relic-keepers who rise again: Echo effects from the grave).
// Volt: Blink (teleporting machines that vanish, phase out and come back: Beyond effects).
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, echo, beyond, vanish, buried, handAct, unitUp, mineUp, isArch, isEl, self,
  oppUnit, myUnit, anyUnit, oppBack, myGrave, myBanished, attacker, U, B, S, T, summonSelf, canSelf,
} from './cardkit.js';

const lumen = (o = {}) => pal('lumen', o);
const volt = (o = {}) => pal('volt', o);
const rl = (o = {}) => ({ kind: 'unit', arch: 'relic', ...o });
const bl = (o = {}) => ({ kind: 'unit', arch: 'blink', ...o });
const tierOf = (c, u) => (c.s.cards[u] ? CARDS[c.s.cards[u].id].tier : 0);
const relicsIn = (s, p) => s.players[p].grave.filter((u) => CARDS[s.cards[u].id].arch === 'relic').length;

export const RELIC_SET = [
  // ================================================================ lumen: Reliquary
  U('rl_acolyte', 'Reliquary Acolyte', 'lumen', 'Mage', 2, 600, 900, 'common', {
    arch: 'relic', value: 0.4,
    text: 'Arrive: Send 1 Reliquary card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'relic' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'relic' }).length > 0 })],
    art: ['mage', { c: 0xe9e4d4, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0x8ff3ff, hat: 'hood', lantern: true }],
  }),
  U('rl_squire', 'Reliquary Squire', 'lumen', 'Warrior', 3, 1200, 800, 'common', {
    arch: 'relic', value: 0.3,
    text: 'Echo: Banish 1 other Reliquary card from your grave; Summon this card in Defense Position. Once per turn by name.',
    fx: [echo(summonSelf({ pos: 'def' }), { nameOnce: true, cost: { banish: { count: 1, filter: { arch: 'relic' } } }, cond: canSelf })],
    art: ['knight', { c: 0xe9e4d4, c2: 0x9aa3b5, c3: 0xf2c9a0, a: 0xd9a03c, weapon: 'spear', shield: true, helm: 'visor' }],
  }),
  U('rl_censer', 'Censer Bearer', 'lumen', 'Mage', 3, 1000, 1200, 'common', {
    arch: 'relic', value: 0.3,
    text: 'When this card is sent to the grave from the hand or deck: Summon 1 Tier 4 or lower Reliquary unit from your grave in Defense Position, other than Censer Bearer. Once per turn by name.',
    fx: [buried(function* (c) { yield* c.summonFrom('grave', rl({ maxTier: 4, notId: 'rl_censer' }), { pos: 'def' }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', rl({ maxTier: 4, notId: 'rl_censer' })) })],
    art: ['mage', { c: 0xfff6e0, c2: 0xd9a03c, c3: 0xe8c8a8, a: 0xffe066, hat: 'mitre', lantern: true }],
  }),
  U('rl_martyr', 'Lantern Martyr', 'lumen', 'Fairy', 2, 400, 600, 'common', {
    arch: 'relic', value: 0.5,
    text: 'Fall: Summon 1 Tier 3 or lower Reliquary unit from your grave, other than Lantern Martyr.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', rl({ maxTier: 3, notId: 'rl_martyr' })); }, { cond: (c) => c.canSummonFrom('grave', rl({ maxTier: 3, notId: 'rl_martyr' })) })],
    art: ['spirit', { c: 0xfff6e0, c2: 0xd9a03c, a: 0xffe066, lantern: true }],
  }),
  U('rl_paladin', 'Reliquary Paladin', 'lumen', 'Warrior', 4, 1700, 1300, 'common', {
    arch: 'relic',
    text: 'Arrive: If this was summoned from the grave, destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppBack(), cond: (c) => c.from(c.uid) === 'grave' })],
    art: ['knight', { c: 0xe9e4d4, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0x8ff3ff, weapon: 'hammer', shield: true, helm: 'halo', cape: 0xfff6e0 }],
  }),
  U('rl_saint', 'Saint of the Second Dawn', 'lumen', 'Fairy', 4, 1400, 1800, 'rare', {
    arch: 'relic',
    text: 'Act: Summon 1 Tier 3 or lower Reliquary unit from your grave in Defense Position. Its effects are negated. Once per turn by name.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', rl({ maxTier: 3 }), { pos: 'def', mute: true }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', rl({ maxTier: 3 })) })],
    art: ['knight', { c: 0xfff6e0, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0xffe066, helm: 'halo', wings: true, hair: 0xffe066 }],
  }),
  U('rl_phoenix', 'Dawnfire Phoenix', 'lumen', 'Bird', 5, 1900, 1200, 'rare', {
    arch: 'relic',
    text: 'Echo: Banish 2 other Reliquary cards from your grave; Summon this card. Once per turn by name.',
    fx: [echo(summonSelf(), { nameOnce: true, cost: { banish: { count: 2, filter: { arch: 'relic' } } }, cond: canSelf })],
    art: ['bird', { c: 0xffe066, c2: 0xff9838, c3: 0xfff6e0, a: 0xff5d2c, kind: 'roc', crest: true, tails: true, size: 1.1 }],
  }),
  U('rl_keeper', 'The Reliquarian', 'lumen', 'Mage', 6, 2200, 2100, 'epic', {
    arch: 'relic',
    text: 'Arrive: Summon up to 2 Tier 3 or lower Reliquary units from your grave in Defense Position.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', rl({ maxTier: 3 }), { count: 2, min: 1, pos: 'def' }); }, { cond: (c) => c.canSummonFrom('grave', rl({ maxTier: 3 })) })],
    art: ['mage', { c: 0xe9e4d4, c2: 0x9a6a3c, c3: 0xe8c8a8, a: 0x8ff3ff, hat: 'mitre', staff: true, size: 1.15 }],
  }),
  U('rl_seraphel', 'Archsaint Seraphel', 'lumen', 'Fairy', 8, 2700, 2500, 'legendary', {
    arch: 'relic', limit: 1,
    text: 'Gains 100 ATK for each Reliquary card in your grave.\nEcho: Banish 3 Reliquary cards from your grave; Summon this card. Once per duel.',
    fx: [
      aura((s, src, t) => (self(src, t) ? { atk: 100 * relicsIn(s, t.side) } : null)),
      echo(summonSelf(), { duelOnce: true, cost: { banish: { count: 3, filter: { arch: 'relic' } } }, cond: canSelf }),
    ],
    art: ['knight', { c: 0xfff6e0, c2: 0xd9a03c, c3: 0xf2c9a0, a: 0x8ff3ff, weapon: 'lance', helm: 'sun', wings: true, cape: 0xffe066, size: 1.35 }],
  }),
  S('rl_restore', 'Relic Restoration', 'normal', 'common', {
    arch: 'relic',
    text: 'Summon 1 Reliquary unit from your grave.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target); }, { target: myGrave(rl()), cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'reliquary', c: 0xd9a03c, c2: 0x9a6a3c, a: 0x8ff3ff }],
  }),
  S('rl_vigil', 'Candle Vigil', 'normal', 'common', {
    arch: 'relic',
    text: 'Send 1 Reliquary card from your deck to the grave. Then, if you control no units, you may Summon 1 Tier 4 or lower Reliquary unit from your grave.',
    fx: [cast(function* (c) {
      yield* c.bury({ arch: 'relic' });
      if (!c.units(c.me).length && c.canSummonFrom('grave', rl({ maxTier: 4 })) && (yield* c.ask('Summon a Reliquary unit from your grave?'))) {
        yield* c.summonFrom('grave', rl({ maxTier: 4 }));
      }
    }, { cond: (c) => c.deck(c.me, { arch: 'relic' }).length > 0 })],
    art: ['icon', { i: 'candle', c: 0xfff6e0, c2: 0xd9a03c, a: 0xffe066 }],
  }),
  S('rl_rites', 'Last Rites', 'quick', 'rare', {
    arch: 'relic',
    text: 'Send 1 Reliquary unit you control to the grave; Summon 1 Reliquary unit with a higher Tier from your grave.',
    fx: [cast(function* (c) {
      const t = c.target;
      if (t == null || !c.onField(t)) return;
      const tier = tierOf(c, t);
      yield* c.toGrave(t);
      yield* c.summonFrom('grave', rl({ minTier: tier + 1 }));
    }, {
      target: myUnit({ filter: { arch: 'relic', faceUp: true } }),
      cond: (c) => c.units(c.me, { arch: 'relic', faceUp: true }).some((u) => c.grave(c.me, rl({ minTier: tierOf(c, u) + 1 })).length > 0),
    })],
    art: ['icon', { i: 'candle', c: 0xb9a7ff, c2: 0x5a3d8f, a: 0xffe066 }],
  }),
  S('rl_ossuary', 'Hallowed Ossuary', 'terrain', 'rare', {
    arch: 'relic', theme: 'temple',
    text: 'Once per turn, when a Reliquary unit is summoned from your grave: gain 500 LP.\nAt the end of your turn: if you control no units, Summon 1 Tier 3 or lower Reliquary unit from your grave in Defense Position.',
    fx: [
      cast(function* () {}),
      watch('summon', function* (c) { yield* c.heal(c.me, 500); }, {
        once: true, cond: (c) => c.extra.player === c.me && c.extra.from === 'grave' && c.s.cards[c.extra.uid] && CARDS[c.s.cards[c.extra.uid].id].arch === 'relic',
      }),
      { kind: 'turnEnd', run: function* (c) { yield* c.summonFrom('grave', rl({ maxTier: 3 }), { pos: 'def' }); }, cond: (c) => !c.units(c.me).length && c.canSummonFrom('grave', rl({ maxTier: 3 })) },
    ],
    art: ['icon', { i: 'reliquary', c: 0xe9e4d4, c2: 0x9aa3b5, a: 0xffe066 }],
  }),
  T('rl_rite', 'Rite of Return', 'normal', 'common', {
    arch: 'relic',
    text: 'When an opponent\'s unit declares an attack: Summon 1 Reliquary unit from your grave in Defense Position.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target, { pos: 'def' }); }, { when: 'attack', target: myGrave(rl()), cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'hand', c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff }],
  }),
  T('rl_flame', 'Undying Flame', 'cont', 'rare', {
    arch: 'relic',
    text: 'Once per turn, when a Reliquary unit you control is destroyed: Summon 1 Reliquary unit with a different name from your grave in Defense Position.',
    fx: [
      cast(function* () {}),
      watch('fall', function* (c) {
        const gone = c.s.cards[c.extra.uid] ? c.s.cards[c.extra.uid].id : null;
        yield* c.summonFrom('grave', rl({ notId: gone }), { pos: 'def' });
      }, {
        once: true,
        cond: (c) => c.extra.side === c.me && (c.extra.reason === 'battle' || c.extra.reason === 'destroy') && c.s.cards[c.extra.uid]
          && CARDS[c.s.cards[c.extra.uid].id].arch === 'relic' && c.canSummonFrom('grave', rl({ notId: c.s.cards[c.extra.uid].id })),
      }),
    ],
    art: ['icon', { i: 'flame', c: 0xfff6e0, c2: 0x8ff3ff, a: 0xffe066 }],
  }),
  B('rl_requiem', 'Requiem Seraph', 'lumen', 'Fairy', 7, 2500, 2400, 'epic', [{ arch: 'relic' }, { arch: 'relic' }, { from: 'grave' }], '2 Reliquary units + 1 unit summoned from the grave', {
    arch: 'relic',
    text: 'Bond: 2 Reliquary units + 1 unit summoned from the grave.\nArrive: Summon 1 Tier 3 or lower unit from your grave in Defense Position.\nFall: Summon 1 Reliquary unit from your grave.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', maxTier: 3 }, { pos: 'def' }); }, { cond: (c) => c.canSummonFrom('grave', { kind: 'unit', maxTier: 3 }) }),
      fall(function* (c) { yield* c.summonFrom('grave', rl()); }, { cond: (c) => c.canSummonFrom('grave', rl()) }),
    ],
    art: ['spirit', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, twin: true, size: 1.35 }],
  }),

  // ================================================================ volt: Blink
  U('bl_courier', 'Null Courier', 'volt', 'Machine', 1, 500, 400, 'common', {
    arch: 'blink', value: 0.3,
    text: 'When this card is banished: add 1 Blink card from your deck to your hand. Once per turn by name.',
    fx: [vanish(function* (c) { yield* c.search({ arch: 'blink' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'blink' }).length > 0 })],
    art: ['bot', { c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a, type: 'drone', size: 0.6 }],
  }),
  U('bl_bot', 'Blinkbot', 'volt', 'Machine', 2, 1000, 800, 'common', {
    arch: 'blink', value: 0.3,
    text: 'When this card is banished: draw 1 card. Once per turn by name.\nBeyond: Summon this card in Defense Position. Once per turn by name.',
    fx: [
      vanish(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.deck(c.me).length > 0 }),
      beyond(summonSelf({ pos: 'def' }), { nameOnce: true, cond: canSelf }),
    ],
    art: ['bot', { c: 0xd8ff3a, c2: 0x3b4252, a: 0x7cf0ff, type: 'mech', size: 0.8 }],
  }),
  U('bl_porter', 'Phase Porter', 'volt', 'Machine', 3, 1400, 1000, 'common', {
    arch: 'blink',
    text: 'Arrive: Banish 1 Blink card from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.banishFrom('deck', { arch: 'blink' }, { prompt: 'Banish 1 Blink card from your deck', ai: 'best' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'blink' }).length > 0 })],
    art: ['bot', { c: 0x3b4a1a, c2: 0x20232b, a: 0xd8ff3a, type: 'crane' }],
  }),
  U('bl_drone', 'Flicker Drone', 'volt', 'Machine', 3, 1400, 1000, 'common', {
    arch: 'blink',
    text: 'Beyond: Summon this card. It gains 600 ATK until the end of this turn. Once per turn by name.',
    fx: [beyond(function* (c) { if (yield* c.summon(c.uid)) yield* c.buff(c.uid, 600, 0); }, { nameOnce: true, cond: canSelf })],
    art: ['bot', { c: 0xf6ffc0, c2: 0x3b4252, a: 0x7cf0ff, type: 'drone' }],
  }),
  U('bl_anchor', 'Phase Anchor', 'volt', 'Machine', 2, 500, 1600, 'common', {
    arch: 'blink',
    text: 'Arrive: You may banish 1 Blink card from your hand; draw 1 card.\nBeyond: Shuffle this card into your deck; draw 1 card. Once per turn by name.',
    fx: [
      arrive(function* (c) {
        const got = yield* c.banishFrom('hand', { arch: 'blink' }, { prompt: 'Banish 1 Blink card from your hand', ai: 'low' });
        if (got.length) yield* c.draw(1);
      }, { optional: true, cond: (c) => c.hand(c.me, { arch: 'blink' }).length > 0 && c.deck(c.me).length > 0 }),
      beyond(function* (c) { yield* c.shuffleIn(c.uid); yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['bot', { c: 0x5a6272, c2: 0x20232b, a: 0xd8ff3a, type: 'cog' }],
  }),
  U('bl_jumper', 'Rift Jumper', 'volt', 'Machine', 4, 1900, 800, 'common', {
    arch: 'blink',
    text: 'When this card is banished: it returns to your field at the end of this turn.',
    fx: [vanish(function* (c) { c.returnLater(c.uid); }, { cond: (c) => !c.phasedOut(c.uid) })],
    art: ['bot', { c: 0xd8ff3a, c2: 0x20232b, a: 0xff86dd, type: 'drill' }],
  }),
  U('bl_engineer', 'Warp Engineer', 'volt', 'Warrior', 4, 1600, 1300, 'rare', {
    arch: 'blink',
    text: 'Act (once per turn): Phase out 1 unit your opponent controls (it is banished, and returns to their field at the end of this turn).',
    fx: [act(function* (c) { yield* c.phaseOut(c.targets); }, { target: oppUnit() })],
    art: ['knight', { c: 0x3b4252, c2: 0x20232b, c3: 0xf2c9a0, a: 0xd8ff3a, weapon: 'staff', helm: 'visor', crystal: true }],
  }),
  U('bl_sentinel', 'Blink Sentinel', 'volt', 'Machine', 4, 1300, 1900, 'rare', {
    arch: 'blink',
    text: 'Gains 300 ATK for each of your banished Blink cards (up to 1500).',
    fx: [aura((s, src, t) => {
      if (!self(src, t)) return null;
      const n = s.players[t.side].banished.filter((u) => CARDS[s.cards[u].id].arch === 'blink').length;
      return n ? { atk: Math.min(1500, 300 * n) } : null;
    })],
    art: ['bot', { c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a, type: 'tower' }],
  }),
  U('bl_overseer', 'Phase Overseer', 'volt', 'Machine', 6, 2300, 1800, 'epic', {
    arch: 'blink',
    text: 'Arrive: Summon 1 Tier 4 or lower Blink unit from your banished zone.\nBeyond: Banish 2 Blink cards from your grave; Summon this card. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('banished', bl({ maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('banished', bl({ maxTier: 4 })) }),
      beyond(summonSelf(), { nameOnce: true, cost: { banish: { count: 2, filter: { arch: 'blink' } } }, cond: canSelf }),
    ],
    art: ['bot', { c: 0x3b4a1a, c2: 0x20232b, a: 0xff86dd, type: 'mech', size: 1.2 }],
  }),
  U('bl_prime', 'Blinkstorm Prime', 'volt', 'Machine', 8, 2800, 2400, 'legendary', {
    arch: 'blink', limit: 1,
    text: 'Hand Act: Banish 2 Blink units you control; Summon this card.\nArrive: Phase out up to 2 units your opponent controls.',
    fx: [
      handAct(function* (c) {
        const picks = yield* c.choose(c.units(c.me, { arch: 'blink' }), { count: 2, prompt: 'Banish 2 Blink units you control', ai: 'low' });
        if (picks.length < 2) return;
        yield* c.banish(picks);
        yield* c.summon(c.uid);
      }, { cond: (c) => c.units(c.me, { arch: 'blink' }).length >= 2 && c.canSummon(c.uid) }),
      arrive(function* (c) { yield* c.phaseOut(c.targets); }, { target: oppUnit({ count: 2, min: 1 }) }),
    ],
    art: ['bot', { c: 0xd8ff3a, c2: 0x20232b, a: 0x9ff7ff, type: 'mech', size: 1.45 }],
  }),
  S('bl_pad', 'Teleport Pad', 'normal', 'common', {
    arch: 'blink',
    text: 'Phase out 1 unit you control (it returns at the end of this turn), then draw 1 card.',
    fx: [cast(function* (c) { yield* c.phaseOut(c.targets); yield* c.draw(1); }, { target: myUnit(), cond: (c) => c.deck(c.me).length > 0 })],
    art: ['icon', { i: 'portal', c: 0xd8ff3a, c2: 0x3b4252, a: 0x7cf0ff }],
  }),
  S('bl_reassemble', 'Reassemble', 'normal', 'common', {
    arch: 'blink',
    text: 'Summon 1 Blink unit from your banished zone.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target); }, { target: myBanished(bl()), cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'wrench', c: 0xd8ff3a, c2: 0x3b4252, a: 0x7cf0ff }],
  }),
  S('bl_swap', 'Blink Swap', 'quick', 'common', {
    arch: 'blink',
    text: 'Banish 1 Blink unit you control; Summon 1 Blink unit with a different name from your banished zone.',
    fx: [cast(function* (c) {
      const t = c.target;
      if (t == null || !c.onField(t)) return;
      const id = c.s.cards[t].id;
      yield* c.banish(t);
      yield* c.summonFrom('banished', bl({ notId: id }));
    }, {
      target: myUnit({ filter: { arch: 'blink' } }),
      cond: (c) => c.units(c.me, { arch: 'blink' }).some((u) => c.banished(c.me, bl({ notId: c.s.cards[u].id })).length > 0),
    })],
    art: ['icon', { i: 'loop', c: 0xd8ff3a, c2: 0x3b4252, a: 0xff86dd }],
  }),
  S('bl_lab', 'Phase Laboratory', 'terrain', 'rare', {
    arch: 'blink', theme: 'storm',
    text: 'All Volt units gain 300 ATK.\nWhen a Blink card of yours is banished: put 1 Charge on this card.\nAct (once per turn): Remove 3 Charge from this card; Summon 1 Blink unit from your banished zone.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isEl(t, 'volt') ? { atk: 300 } : null)),
      watch('banish', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.side === c.me && c.s.cards[c.extra.uid] && CARDS[c.s.cards[c.extra.uid].id].arch === 'blink' }),
      act(function* (c) { yield* c.summonFrom('banished', bl()); }, { cost: { counters: 3 }, cond: (c) => c.canSummonFrom('banished', bl()) }),
    ],
    art: ['icon', { i: 'portal', c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a }],
  }),
  T('bl_warp', 'Emergency Warp', 'normal', 'rare', {
    arch: 'blink',
    text: 'When an opponent\'s unit declares an attack: banish that unit.',
    fx: [cast(function* (c) {
      const a = attacker(c);
      if (a != null && c.onField(a)) yield* c.banish(a);
    }, { when: 'attack' })],
    art: ['icon', { i: 'portal', c: 0xff86dd, c2: 0x3a1f5f, a: 0xd8ff3a }],
  }),
  B('bl_paradox', 'Paradox Engine', 'volt', 'Machine', 7, 2700, 2200, 'epic', [{ arch: 'blink' }, { from: 'banished' }], '1 Blink unit + 1 unit summoned from the banished zone', {
    arch: 'blink',
    text: 'Bond: 1 Blink unit + 1 unit summoned from the banished zone.\nArrive: Summon 1 Blink unit from your banished zone.\nAct (once per turn): Phase out 1 unit on the field.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('banished', bl()); }, { cond: (c) => c.canSummonFrom('banished', bl()) }),
      act(function* (c) { yield* c.phaseOut(c.targets); }, { target: anyUnit({ ai: 'high' }) }),
    ],
    art: ['bot', { c: 0x9aa3b5, c2: 0x3b4252, a: 0xff86dd, type: 'clock', size: 1.3 }],
  }),
];
