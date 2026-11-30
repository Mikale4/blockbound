// Summoning from the deck and the hand.
// Ember: Warband (a goblin war party whose members call each other out of the deck).
// Tide: Corsair (a pirate crew that boards from the hand: Ambush, Hand Act and discards).
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, kill, act, cast, aura, watch, ambush, handAct, buried, unitUp, mineUp, isArch, self,
  oppUnit, myUnit, oppField, attacker, U, B, S, T, summonSelf, canSelf,
} from './cardkit.js';

const ember = (o = {}) => pal('ember', o);
const tide = (o = {}) => pal('tide', o);
const wb = (o = {}) => ({ kind: 'unit', arch: 'warband', ...o });
const cs = (o = {}) => ({ kind: 'unit', arch: 'corsair', ...o });
const tierOf = (c, u) => (c.s.cards[u] ? CARDS[c.s.cards[u].id].tier : 0);
const GOBLIN = 0x8fbf4a;

export const RALLY_SET = [
  // ================================================================ ember: Warband
  U('wb_drummer', 'Warband Drummer', 'ember', 'Warrior', 2, 800, 600, 'common', {
    arch: 'warband', value: 0.5,
    text: 'Arrive: Summon 1 Tier 2 or lower Warband unit from your deck in Defense Position. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 2 }), { pos: 'def' }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', wb({ maxTier: 2 })) })],
    art: ['knight', { c: 0x8c2a1f, c2: 0x4a2a24, c3: GOBLIN, a: 0xffb259, ears: true, drum: true, helm: 'bandana' }],
  }),
  U('wb_outrider', 'Warband Outrider', 'ember', 'Warrior', 3, 1300, 800, 'common', {
    arch: 'warband', value: 0.5,
    text: 'Fall: If this was destroyed by battle, Summon 1 Tier 3 or lower Warband unit from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.extra.reason === 'battle' && c.canSummonFrom('deck', wb({ maxTier: 3 })) })],
    art: ['knight', { c: 0xb0452f, c2: 0x4a2a24, c3: GOBLIN, a: 0xffe066, ears: true, weapon: 'spear', helm: 'horns' }],
  }),
  U('wb_slinger', 'Warband Slinger', 'ember', 'Warrior', 2, 700, 500, 'common', {
    arch: 'warband',
    text: 'Arrive: Deal 150 damage to your opponent for each Warband unit you control.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 150 * c.units(c.me, { arch: 'warband', faceUp: true }).length); })],
    art: ['knight', { c: 0x9a6a3c, c2: 0x4a2a24, c3: GOBLIN, a: 0xff7a2c, ears: true, weapon: 'bow', helm: 'bandana', size: 0.85 }],
  }),
  U('wb_shaman', 'Ash Shaman', 'ember', 'Mage', 3, 1000, 1300, 'common', {
    arch: 'warband',
    text: 'Arrive: Add 1 Warband Spell or Trap from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'warband', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { cond: (c) => c.deck(c.me, { arch: 'warband', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['mage', { c: 0x6e4a28, c2: 0x8c2a1f, c3: GOBLIN, a: 0xff7a2c, hat: 'hood', staff: true, bone: false }],
  }),
  U('wb_boar', 'Cinderback Boar', 'ember', 'Beast', 4, 1800, 1000, 'common', {
    arch: 'warband',
    text: 'Arrive: If this was summoned from the deck, it gains 600 ATK until the end of this turn.',
    fx: [arrive(function* (c) { yield* c.buff(c.uid, 600, 0); }, { cond: (c) => c.from(c.uid) === 'deck' })],
    art: ['beast', { c: 0x5a3b36, c2: 0x2e1f1a, c3: 0xff7a2c, a: 0xffe066, tusks: true, ears: 'round', tail: 'thin', bulk: 1.2, spikes: true }],
  }),
  U('wb_raider', 'Warband Raider', 'ember', 'Warrior', 4, 1700, 1200, 'common', {
    arch: 'warband',
    text: 'When this destroys a unit by battle: Summon 1 Tier 3 or lower Warband unit from your deck in Defense Position. Once per turn by name.',
    fx: [kill(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 3 }), { pos: 'def' }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', wb({ maxTier: 3 })) })],
    art: ['knight', { c: 0x8c2a1f, c2: 0x3a201c, c3: GOBLIN, a: 0xffb259, ears: true, weapon: 'axe', shield: true, helm: 'horns' }],
  }),
  U('wb_banner', 'Banner-Bearer Grok', 'ember', 'Warrior', 4, 1500, 1200, 'rare', {
    arch: 'warband', value: 0.4,
    text: 'Other Warband units you control gain 200 ATK.\nAct (once per turn): Send this card to the grave; Summon 1 Tier 5 or 6 Warband unit from your deck. It cannot attack this turn.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'warband') ? { atk: 200 } : null)),
      act(function* (c) {
        if (c.onField(c.uid)) yield* c.toGrave(c.uid);
        const [u] = yield* c.summonFrom('deck', wb({ minTier: 5, maxTier: 6 }));
        if (u != null) c.flag(u, 'noAttack');
      }, { cond: (c) => c.summonable('deck', wb({ minTier: 5, maxTier: 6 })).length > 0 }),
    ],
    art: ['knight', { c: 0xd8432f, c2: 0x4a2a24, c3: GOBLIN, a: 0xffe066, ears: true, banner: 0xffe066, helm: 'horns', size: 1.05 }],
  }),
  U('wb_captain', 'Warband Captain Rusk', 'ember', 'Warrior', 5, 2100, 1500, 'rare', {
    arch: 'warband',
    text: 'Arrive: If this was summoned from the deck, Summon 1 Tier 2 or lower Warband unit from your deck in Defense Position. Its effects are negated.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 2 }), { pos: 'def', mute: true }); }, { cond: (c) => c.from(c.uid) === 'deck' && c.canSummonFrom('deck', wb({ maxTier: 2 })) })],
    art: ['knight', { c: 0x8c2a1f, c2: 0x2e1f1a, c3: GOBLIN, a: 0xffb259, ears: true, weapon: 'sword', shield: true, helm: 'plume', cape: 0xd8432f, size: 1.1 }],
  }),
  U('wb_ogre', 'Ember Ogre Brute', 'ember', 'Fiend', 6, 2400, 1800, 'rare', {
    arch: 'warband', value: 0.4,
    text: 'Fall: Summon up to 2 Tier 2 or lower Warband units from your deck in Defense Position.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 2 }), { count: 2, min: 1, pos: 'def' }); }, { cond: (c) => c.canSummonFrom('deck', wb({ maxTier: 2 })) })],
    art: ['golem', { c: 0x8a5a34, c2: 0x5a3b36, c3: GOBLIN, a: 0xff7a2c, horns: true, size: 1.3 }],
  }),
  U('wb_warchief', 'Gorrak, Warchief of Cinders', 'ember', 'Warrior', 8, 2900, 2300, 'legendary', {
    arch: 'warband', limit: 1,
    text: 'Arrive: Summon up to 2 Tier 4 or lower Warband units from your deck. They cannot attack this turn.\nAct (once per turn): Offer 1 other Warband unit; destroy 1 card your opponent controls.',
    fx: [
      arrive(function* (c) {
        const got = yield* c.summonFrom('deck', wb({ maxTier: 4 }), { count: 2, min: 1 });
        for (const u of got) c.flag(u, 'noAttack');
      }, { cond: (c) => c.canSummonFrom('deck', wb({ maxTier: 4 })) }),
      act(function* (c) { yield* c.destroy(c.targets); }, { cost: { offer: { count: 1, filter: { arch: 'warband' } } }, target: oppField() }),
    ],
    art: ['knight', { c: 0x5a1f18, c2: 0x2e1f1a, c3: GOBLIN, a: 0xff7a2c, ears: true, weapon: 'axe', helm: 'crown', cape: 0x8c2a1f, banner: 0xffb259, size: 1.35 }],
  }),
  S('wb_call', 'Call to Arms', 'normal', 'common', {
    arch: 'warband',
    text: 'Summon 1 Tier 3 or lower Warband unit from your deck in Defense Position. Once per turn by name.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 3 }), { pos: 'def' }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', wb({ maxTier: 3 })) })],
    art: ['icon', { i: 'horn', c: 0xc9a46a, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('wb_horn', 'Rallying Horn', 'quick', 'rare', {
    arch: 'warband',
    text: 'Summon 1 Tier 3 or lower Warband unit from your deck in Defense Position. It is destroyed at the end of this turn.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 3 }), { pos: 'def', until: 'destroy' }); }, { cond: (c) => c.canSummonFrom('deck', wb({ maxTier: 3 })) })],
    art: ['icon', { i: 'horn', c: 0xffe066, c2: 0xd8432f, a: 0xffffff, burst: true }],
  }),
  S('wb_camp', 'Warcamp Bonfire', 'terrain', 'rare', {
    arch: 'warband', theme: 'lava',
    text: 'All Warband units gain 200 ATK.\nOnce per turn, when a Warband unit you control is destroyed by battle: Summon 1 Warband unit with a lower Tier from your deck.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'warband') ? { atk: 200 } : null)),
      watch('fall', function* (c) { yield* c.summonFrom('deck', wb({ maxTier: tierOf(c, c.extra.uid) - 1 })); }, {
        once: true,
        cond: (c) => c.extra.side === c.me && c.extra.reason === 'battle' && c.s.cards[c.extra.uid]
          && CARDS[c.s.cards[c.extra.uid].id].arch === 'warband' && c.canSummonFrom('deck', wb({ maxTier: tierOf(c, c.extra.uid) - 1 })),
      }),
    ],
    art: ['icon', { i: 'bonfire', c: 0x6e4a28, c2: 0x4a2a24, a: 0xff7a2c }],
  }),
  T('wb_warpath', 'Warpath Ambush', 'normal', 'rare', {
    arch: 'warband',
    text: 'When an opponent\'s unit declares an attack: Summon 1 Tier 4 or lower Warband unit from your deck in Defense Position.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', wb({ maxTier: 4 }), { pos: 'def' }); }, { when: 'attack', cond: (c) => c.canSummonFrom('deck', wb({ maxTier: 4 })) })],
    art: ['icon', { i: 'banner', c: 0xd8432f, c2: 0x4a2a24, a: 0xffe066 }],
  }),
  T('wb_pact', 'Blood Pact', 'cont', 'rare', {
    arch: 'warband',
    text: 'Warband units you control that were summoned from the deck gain 300 ATK and cannot be destroyed by card effects.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'warband') && t.flags.from === 'deck' ? { atk: 300, effectSafe: true } : null)),
    ],
    art: ['icon', { i: 'goblet', c: 0xd8432f, c2: 0x6a1f3a, a: 0xffe066 }],
  }),
  B('wb_siege', 'Warband Siege Engine', 'ember', 'Machine', 6, 2300, 2000, 'epic', [{ arch: 'warband' }, { arch: 'warband' }, { arch: 'warband', from: 'deck' }], '2 Warband units + 1 Warband unit summoned from the deck', {
    arch: 'warband',
    text: 'Bond: 2 Warband units + 1 Warband unit summoned from the deck.\nArrive: Destroy 1 Spell or Trap your opponent controls.\nGains 100 ATK for each other Warband unit you control.',
    fx: [
      arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back' } }),
      aura((s, src, t) => {
        if (!self(src, t)) return null;
        const n = s.players[t.side].units.filter((u) => u != null && u !== t.uid && s.cards[u].faceUp && CARDS[s.cards[u].id].arch === 'warband').length;
        return n ? { atk: 100 * n } : null;
      }),
    ],
    art: ['bot', { c: 0x8c2a1f, c2: 0x3a201c, a: 0xffb259, type: 'drill', size: 1.25 }],
  }),

  // ================================================================ tide: Corsair
  U('cs_deckhand', 'Corsair Deckhand', 'tide', 'Warrior', 2, 900, 500, 'common', {
    arch: 'corsair',
    text: 'Ambush: When an opponent\'s unit attacks you directly: Summon this card from your hand in Defense Position.',
    fx: [ambush('attack', summonSelf({ pos: 'def' }), { cond: (c) => c.event && c.event.t === 'attack' && c.event.target == null && canSelf(c) })],
    art: ['knight', { c: 0xe8e4dc, c2: 0x1d4f8c, c3: 0xe8c8a8, a: 0xd8432f, weapon: 'sword', helm: 'bandana', hair: 0x6e4a28 }],
  }),
  U('cs_parrot', 'Lookout Parrot', 'tide', 'Bird', 2, 800, 1000, 'common', {
    arch: 'corsair',
    text: 'Ambush: When your opponent summons a unit: Summon this card from your hand in Defense Position.',
    fx: [ambush('summon', summonSelf({ pos: 'def' }), { cond: canSelf })],
    art: ['bird', { c: 0x3fa34a, c2: 0xd8432f, c3: 0xffe066, a: 0x2f7fd8, kind: 'finch', crest: true }],
  }),
  U('cs_gunner', 'Corsair Gunner', 'tide', 'Warrior', 4, 1600, 1000, 'common', {
    arch: 'corsair',
    text: 'Ambush: When an opponent\'s unit declares an attack: Summon this card from your hand, then deal 400 damage to your opponent.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) yield* c.damage(c.opp, 400); }, { cond: canSelf })],
    art: ['knight', { c: 0x2f3a5a, c2: 0x1d2333, c3: 0xe8c8a8, a: 0xffb259, weapon: 'hammer', helm: 'tricorn', hair: 0x2e1f1a, patch: true }],
  }),
  U('cs_bosun', 'Corsair Boatswain', 'tide', 'Warrior', 3, 1400, 1100, 'common', {
    arch: 'corsair',
    text: 'Arrive: Draw 1 card, then discard 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); yield* c.discard(c.me, 1); }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['knight', { c: 0x8a5a34, c2: 0x1d4f8c, c3: 0xd8a888, a: 0x9fe3ff, weapon: 'axe', helm: 'bandana', hair: 0xc9c3b5, size: 1.05 }],
  }),
  U('cs_monkey', 'Powder Monkey', 'tide', 'Beast', 1, 400, 200, 'common', {
    arch: 'corsair', value: 0.3, handValue: 2.6,
    text: 'When this card is discarded: Summon it in Defense Position. Once per turn by name.',
    fx: [buried(summonSelf({ pos: 'def' }), { nameOnce: true, cond: (c) => c.extra.from === 'hand' && canSelf(c) })],
    art: ['beast', { c: 0x8a5a34, c2: 0x5a3b36, c3: 0xe8c8a8, a: 0xd8432f, ears: 'round', tail: 'thin', size: 0.6 }],
  }),
  U('cs_stowaway', 'Stowaway', 'tide', 'Warrior', 2, 700, 600, 'common', {
    arch: 'corsair', handValue: 2.5,
    text: 'When this card is discarded: Summon 1 Corsair unit from your hand (no offerings needed). Once per turn by name.',
    fx: [buried(function* (c) { yield* c.summonFrom('hand', cs()); }, { nameOnce: true, cond: (c) => c.extra.from === 'hand' && c.canSummonFrom('hand', cs()) })],
    art: ['knight', { c: 0x5a6272, c2: 0x2b2f3a, c3: 0xe8c8a8, a: 0x9fe3ff, helm: 'hood', hair: 0x6e4a28, size: 0.85 }],
  }),
  U('cs_firstmate', 'First Mate Brine', 'tide', 'Warrior', 4, 1500, 1300, 'rare', {
    arch: 'corsair',
    text: 'Arrive: You may Summon 1 Tier 5 or higher Corsair unit from your hand (no offerings needed).',
    fx: [arrive(function* (c) { yield* c.summonFrom('hand', cs({ minTier: 5 })); }, { optional: true, cond: (c) => c.canSummonFrom('hand', cs({ minTier: 5 })) })],
    art: ['knight', { c: 0x1d4f8c, c2: 0x13305a, c3: 0xe8c8a8, a: 0xffe066, weapon: 'sword', helm: 'tricorn', hair: 0x9a6a3c, cape: 0x2f7fd8 }],
  }),
  U('cs_quartermaster', 'Quartermaster Silt', 'tide', 'Warrior', 4, 1400, 1600, 'rare', {
    arch: 'corsair',
    text: 'Act (once per turn): Discard 1 card; Summon 1 Corsair unit from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', cs()); }, { cost: { discard: 1 }, cond: (c) => c.canSummonFrom('grave', cs()) })],
    art: ['mage', { c: 0x2f5fa8, c2: 0x13305a, c3: 0xe8c8a8, a: 0xffe066, hat: 'top', lantern: true }],
  }),
  U('cs_kraken', 'Bilge Kraken', 'tide', 'Aqua', 7, 2600, 2200, 'epic', {
    arch: 'corsair',
    text: 'Hand Act: Discard 2 cards; Summon this card.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [
      handAct(summonSelf(), { cost: { discard: 2 }, cond: canSelf }),
      arrive(function* (c) { yield* c.bounce(c.targets); }, { target: oppField() }),
    ],
    art: ['kraken', { c: 0x3a6a5a, c2: 0x1d3f3a, c3: 0x9fe3ff, a: 0xd8ff3a, size: 1.25 }],
  }),
  U('cs_captain', 'Captain Saltjaw', 'tide', 'Warrior', 7, 2700, 2100, 'legendary', {
    arch: 'corsair', limit: 1,
    text: 'Hand Act: If you control 2 or more Corsair units, Summon this card.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [
      handAct(summonSelf(), { cond: (c) => c.units(c.me, { arch: 'corsair', faceUp: true }).length >= 2 && canSelf(c) }),
      arrive(function* (c) { yield* c.bounce(c.targets); }, { target: oppField() }),
    ],
    art: ['knight', { c: 0x13305a, c2: 0x0a1a33, c3: 0xe8c8a8, a: 0xffe066, weapon: 'sword', helm: 'tricorn', hair: 0x2e1f1a, cape: 0xd8432f, patch: true, size: 1.3 }],
  }),
  S('cs_shanty', 'Sea Shanty', 'normal', 'rare', {
    arch: 'corsair',
    text: 'Summon up to 2 Corsair units from your hand in Defense Position, with no offerings needed.',
    fx: [cast(function* (c) { yield* c.summonFrom('hand', cs(), { count: 2, min: 1, pos: 'def' }); }, { cond: (c) => c.canSummonFrom('hand', cs({ minTier: 5 })) || c.summonable('hand', cs()).length >= 2 })],
    art: ['icon', { i: 'note', c: 0x9fe3ff, c2: 0x1d4f8c, a: 0xffe066 }],
  }),
  S('cs_plunder', 'Plunder the Hold', 'normal', 'common', {
    arch: 'corsair',
    text: 'Draw 2 cards, then discard 1 card.',
    fx: [cast(function* (c) { yield* c.draw(2); yield* c.discard(c.me, 1); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'chest', c: 0x9a6a3c, c2: 0x5a3b36, a: 0xffe066 }],
  }),
  S('cs_broadside', 'Broadside', 'quick', 'common', {
    arch: 'corsair',
    text: 'Discard 1 Corsair unit, then destroy 1 card your opponent controls.',
    fx: [cast(function* (c) {
      const [u] = yield* c.choose(c.hand(c.me, cs()), { prompt: 'Discard 1 Corsair unit', ai: 'low' });
      if (u == null) return;
      yield* c.discardCards(u);
      yield* c.destroy(c.targets);
    }, { target: oppField(), cond: (c) => c.hand(c.me, cs()).filter((u) => u !== c.uid).length > 0 })],
    art: ['icon', { i: 'cannon', c: 0x3b4252, c2: 0x20232b, a: 0xff7a2c }],
  }),
  S('cs_cove', 'Smugglers\' Cove', 'terrain', 'rare', {
    arch: 'corsair', theme: 'harbor',
    text: 'Corsair units you control gain 400 ATK while you have 3 or fewer cards in your hand.\nAct (once per turn): Discard 1 card; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'corsair') && s.players[src.side].hand.length <= 3 ? { atk: 400 } : null)),
      act(function* (c) { yield* c.draw(1); }, { cost: { discard: 1 }, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'anchor', c: 0x9aa3b5, c2: 0x1d4f8c, a: 0x9fe3ff }],
  }),
  T('cs_boarding', 'Boarding Party', 'normal', 'rare', {
    arch: 'corsair',
    text: 'When an opponent\'s unit declares an attack: negate the attack, then you may Summon 1 Corsair unit from your hand.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.summonFrom('hand', cs(), { min: 0 }); }, { when: 'attack' })],
    art: ['icon', { i: 'hook', c: 0x9aa3b5, c2: 0x1d4f8c, a: 0xffe066 }],
  }),
  B('cs_maelstrom', 'Maelstrom Leviathan', 'tide', 'Serpent', 7, 2600, 2300, 'epic', [{ arch: 'corsair' }, { arch: 'corsair' }, { fn: (s, u, c) => c.how === 'special' && c.flags.from === 'hand' }], '2 Corsair units + 1 unit summoned from the hand by an effect', {
    arch: 'corsair',
    text: 'Bond: 2 Corsair units + 1 unit summoned from the hand by an effect.\nAct (once per turn): Discard 1 card; destroy 1 card your opponent controls.',
    fx: [
      act(function* (c) { yield* c.destroy(c.targets); }, { cost: { discard: 1 }, target: oppField() }),
    ],
    art: ['serpent', { c: 0x13305a, c2: 0x0a1a33, c3: 0x9fe3ff, a: 0x7ffcff, fins: true, crown: true, size: 1.3 }],
  }),
];
