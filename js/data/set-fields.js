// Neutral cards for summoning from every zone, and Terrains that change how a duel is played
// rather than just raising ATK.
import { CARDS, unitsOf } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, atStart, ambush, handAct, echo, buried, leave, unitUp, mineUp, isEl, self,
  oppUnit, myUnit, myGrave, U, S, T, summonSelf, canSelf, summoned,
} from './cardkit.js';

const unit = (o = {}) => ({ kind: 'unit', ...o });
// Units that fell by battle (the classic "recruiter" condition).
const byBattle = (c) => c.extra.reason === 'battle';
const recruit = (el) => fall(function* (c) { yield* c.summonFrom('deck', unit({ el, maxAtk: 1500, mono: false })); }, {
  cond: (c) => byBattle(c) && c.canSummonFrom('deck', unit({ el, maxAtk: 1500, mono: false })),
});
const recruitText = (El) => `Fall: If this was destroyed by battle, Summon 1 ${El} unit with 1500 or less ATK from your deck.`;
const faceUpKin = (s, p, kin) => unitsOf(s, p).some((u) => s.cards[u].faceUp && CARDS[s.cards[u].id].kin === kin);

const LIST = [
  // ================================================================ neutral units
  U('n_salamander', 'Kindling Salamander', 'ember', 'Reptile', 3, 1400, 1000, 'common', {
    value: 0.4, text: recruitText('Ember'), fx: [recruit('ember')],
    art: ['lizard', pal('ember', { c3: 0xffe066 })],
  }),
  U('n_tidecrab', 'Tidepool Crab', 'tide', 'Aqua', 3, 1300, 1200, 'common', {
    value: 0.4, text: recruitText('Tide'), fx: [recruit('tide')],
    art: ['crab', pal('tide', { c: 0x2fa39a })],
  }),
  U('n_sprite', 'Lightwing Sprite', 'lumen', 'Fairy', 3, 1200, 1200, 'common', {
    value: 0.4, text: recruitText('Lumen'), fx: [recruit('lumen')],
    art: ['spirit', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, wings: true }],
  }),
  U('n_grinimp', 'Grinning Imp', 'umbra', 'Fiend', 3, 1400, 1100, 'common', {
    value: 0.4, text: recruitText('Umbra'), fx: [recruit('umbra')],
    art: ['imp', pal('umbra', { c3: 0xff9838 })],
  }),
  U('n_wayfinder', 'Wayfinder Imp', 'umbra', 'Fiend', 3, 1000, 600, 'rare', {
    text: 'Arrive: If this was Normal Summoned, Summon 1 Tier 3 unit from your deck in Defense Position. Its effects are negated.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', unit({ minTier: 3, maxTier: 3, mono: false }), { pos: 'def', mute: true }); }, {
      cond: (c) => c.how(c.uid) === 'normal' && c.canSummonFrom('deck', unit({ minTier: 3, maxTier: 3, mono: false })),
    })],
    art: ['imp', { c: 0x5a3d8f, c2: 0x2e1f4a, c3: 0xb9a7ff, a: 0xffe066, size: 0.85, lantern: true }],
  }),
  U('n_usurper', 'Usurper Drake', 'volt', 'Dragon', 5, 2100, 1600, 'rare', {
    text: 'Hand Act: If your opponent controls a unit and you control none, Summon this card.',
    fx: [handAct(summonSelf(), { cond: (c) => c.units(c.opp).length > 0 && c.units(c.me).length === 0 && canSelf(c) })],
    art: ['drake', { c: 0x9aa3b5, c2: 0x3b4252, c3: 0xd8ff3a, a: 0x7cf0ff, wings: true, horns: true, neck: 2 }],
  }),
  U('n_gong', 'Temple Gong Spirit', 'lumen', 'Spirit', 1, 0, 0, 'rare', {
    text: 'Ambush: When an opponent\'s unit attacks you directly: Summon this card in Defense Position, then end the Battle Phase.',
    fx: [ambush('attack', function* (c) { yield* c.summon(c.uid, { pos: 'def' }); c.negateAttack(true); }, {
      cond: (c) => c.event && c.event.t === 'attack' && c.event.target == null && canSelf(c),
    })],
    art: ['orb', { c: 0xd9a03c, c2: 0x9a6a3c, a: 0xfff6e0, kind: 'eye', size: 0.6 }],
  }),
  U('n_puffseed', 'Puffseed', 'grove', 'Plant', 1, 300, 300, 'rare', {
    text: 'When this card is sent to the grave from the hand or deck: Summon 2 Sprout tokens in Defense Position. Once per turn by name.',
    fx: [buried(function* (c) { yield* c.token('tok_sprout', 2, { pos: 'def' }); }, { nameOnce: true, cond: (c) => c.free(c.me) > 0 })],
    art: ['sprout', { c: 0xf4f8ff, c2: 0x4f9a3e, c3: 0xc8e07a, a: 0xffd23c, flower: true }],
  }),
  U('n_trooper', 'Grid Trooper', 'stone', 'Construct', 3, 400, 400, 'common', {
    text: 'Act (once per turn): Send the top 2 cards of your deck to the grave; this card gains 1000 ATK until the end of this turn.\nFall: Draw 1 card.',
    fx: [
      act(function* (c) { yield* c.mill(2); yield* c.buff(c.uid, 1000, 0); }, { cond: (c) => c.deck(c.me).length > 4 }),
      fall(function* (c) { yield* c.draw(1); }, { cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['golem', { c: 0x8f958c, c2: 0x5a6272, c3: 0xc9c3b5, a: 0x7cf0ff, size: 0.85 }],
  }),
  U('n_rabbit', 'Burrow Rabbit', 'grove', 'Beast', 4, 300, 100, 'epic', {
    limit: 1,
    text: 'Act (once per turn): Banish this card; Summon 2 copies of the same Tier 4 or lower unit from your deck. Destroy them at the end of this turn.',
    fx: [act(function* (c) {
      const pairs = rabbitPairs(c);
      if (!pairs.length) return;
      yield* c.banish(c.uid);
      const [pick] = yield* c.choose(pairs.map((p) => p[0]), { prompt: 'Choose the unit to summon 2 copies of', ai: 'best' });
      const pair = pairs.find((p) => p[0] === pick) || pairs[0];
      for (const u of pair) yield* c.summon(u, { until: 'destroy' });
    }, { cond: (c) => c.free(c.me) >= 1 && rabbitPairs(c).length > 0 && c.canBanish(c.uid) })],
    art: ['beast', { c: 0xc9b89a, c2: 0x8a7a5a, c3: 0xf4f8ff, a: 0xff9ec8, ears: 'long', tail: 'puff', size: 0.6 }],
  }),
  U('n_colossus', 'Vengeful Colossus', 'stone', 'Golem', 8, 2700, 2500, 'epic', {
    text: 'Ambush: When an opponent\'s unit attacks you directly and you control no cards: Summon this card from your hand.',
    fx: [ambush('attack', summonSelf(), {
      cond: (c) => c.event && c.event.t === 'attack' && c.event.target == null && !c.units(c.me).length && !c.backs(c.me).length && canSelf(c),
    })],
    art: ['golem', { c: 0x5f645e, c2: 0x3a3f3a, c3: 0xc9c3b5, a: 0xff5d2c, horns: true, size: 1.4 }],
  }),
  U('n_bulb', 'Echo Bulb', 'grove', 'Plant', 1, 100, 100, 'rare', {
    text: 'Echo: Send the top card of your deck to the grave; Summon this card in Defense Position. Once per duel.',
    fx: [echo(function* (c) { yield* c.mill(1); yield* c.summon(c.uid, { pos: 'def' }); }, { duelOnce: true, cond: (c) => c.deck(c.me).length > 0 && canSelf(c) })],
    art: ['sprout', { c: 0x4f9a3e, c2: 0x2f6a2a, c3: 0xc8e07a, a: 0x9ff7ff, flower: true }],
  }),

  // ================================================================ neutral spells
  S('n_borrowed', 'Borrowed Soul', 'normal', 'rare', {
    text: 'Summon 1 unit from your opponent\'s grave to your field. Banish it at the end of this turn.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target, { until: 'banish' }); }, {
      target: { side: 'opp', zone: 'grave', filter: { kind: 'unit' }, ai: 'best' }, cond: (c) => c.free(c.me) > 0,
    })],
    art: ['icon', { i: 'hand', c: 0xb9a7ff, c2: 0x2e1f4a, a: 0x9ff7ff }],
  }),
  S('n_breach', 'Breach of Worlds', 'normal', 'epic', {
    limit: 1, text: 'Pay half your LP: Summon up to 3 of your banished units. Banish them at the end of this turn.',
    fx: [cast(function* (c) {
      yield* c.payLp(Math.floor(c.lp(c.me) / 2));
      yield* c.summonFrom('banished', unit(), { count: 3, min: 1, until: 'banish' });
    }, { cond: (c) => c.lp(c.me) > 1 && c.canSummonFrom('banished', unit()) })],
    art: ['icon', { i: 'portal', c: 0xff7ad9, c2: 0x3a1f5f, a: 0xffffff }],
  }),
  S('n_bargain', 'Grave Bargain', 'normal', 'common', {
    text: 'Pay 800 LP; Summon 1 Tier 4 or lower unit from your grave.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.summon(c.target); }, { cost: { lp: 800 }, target: myGrave(unit({ maxTier: 4 })), cond: (c) => c.free(c.me) > 0 })],
    art: ['icon', { i: 'coffin', c: 0x6e4a28, c2: 0x3a201c, a: 0xffe066 }],
  }),
  S('n_bonetoss', 'Bone Toss', 'normal', 'rare', {
    limit: 1, text: 'Send 1 unit from your deck to the grave.',
    fx: [cast(function* (c) { yield* c.bury(unit()); }, { cond: (c) => c.deck(c.me, unit()).length > 0 })],
    art: ['icon', { i: 'skull', c: 0xe8e4dc, c2: 0x9a9080, a: 0xffe066 }],
  }),
  S('n_draft', 'Draft Notice', 'normal', 'rare', {
    text: 'Summon 1 Tier 3 or lower unit from your deck in Defense Position. Its effects are negated. Once per turn by name.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', unit({ maxTier: 3, mono: false }), { pos: 'def', mute: true }); }, {
      nameOnce: true, cond: (c) => c.canSummonFrom('deck', unit({ maxTier: 3, mono: false })),
    })],
    art: ['icon', { i: 'scroll', c: 0xf2e6c8, c2: 0x9a6a3c, a: 0xd8432f }],
  }),
  S('n_exchange', 'Fair Exchange', 'normal', 'rare', {
    text: 'Discard 1 unit; Summon 1 Tier 1 unit from your hand or deck.',
    fx: [cast(function* (c) {
      const [u] = yield* c.choose(c.hand(c.me, unit()), { prompt: 'Discard 1 unit', ai: 'low' });
      if (u == null) return;
      yield* c.discardCards(u);
      yield* c.summonFrom(['hand', 'deck'], unit({ maxTier: 1, mono: false }));
    }, { cond: (c) => c.hand(c.me, unit()).length > 0 && c.canSummonFrom(['hand', 'deck'], unit({ maxTier: 1, mono: false })) })],
    art: ['icon', { i: 'scale', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  S('n_surge', 'Revival Surge', 'normal', 'legendary', {
    limit: 1, text: 'Summon any number of units from your grave; lose 1000 LP for each. Your units cannot attack this turn.',
    fx: [cast(function* (c) {
      const room = Math.min(c.free(c.me), Math.max(1, Math.floor((c.lp(c.me) - 1) / 1000)));
      const got = yield* c.summonFrom('grave', unit(), { count: room, min: 1 });
      if (got.length) yield* c.payLp(1000 * got.length);
      for (const u of c.units(c.me)) c.flag(u, 'noAttack');
    }, { cond: (c) => c.lp(c.me) > 1000 && c.canSummonFrom('grave', unit()) })],
    art: ['icon', { i: 'phoenix', c: 0xffffff, c2: 0xff7ad9, a: 0xffe066 }],
  }),
  S('n_gate', 'Gambler\'s Gate', 'normal', 'epic', {
    text: 'Offer 1 unit. Reveal cards from the top of your deck until you reveal a unit that is not a Monolith or Bond unit: Summon it, and send the other revealed cards to the grave.',
    fx: [cast(function* (c) {
      for (let guard = 0; guard < 40; guard++) {
        const deck = c.s.players[c.me].deck;
        if (!deck.length) return;
        const top = deck[deck.length - 1];
        const d = CARDS[c.s.cards[top].id];
        if (d.kind === 'unit' && !d.mono) { yield* c.summon(top); return; }
        yield* c.mill(1);
      }
    }, { cost: { offer: { count: 1 } }, cond: (c) => c.deck(c.me, unit({ mono: false })).length > 0 })],
    art: ['icon', { i: 'cards', c: 0xd8432f, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  S('n_wish', 'Desperate Wish', 'normal', 'rare', {
    text: 'Banish the top 6 cards of your deck; draw 2 cards. Once per turn by name.',
    fx: [cast(function* (c) {
      const deck = c.s.players[c.me].deck;
      yield* c.banish(deck.slice(-6));
      yield* c.draw(2);
    }, { nameOnce: true, cond: (c) => c.deck(c.me).length >= 10 })],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0x3a1f5f, a: 0xff86dd }],
  }),

  // ================================================================ neutral traps
  T('n_gravecall', 'Grave Calling', 'cont', 'epic', {
    text: 'Summon 1 unit from your grave in Attack Position. When this card leaves the field, destroy that unit. When that unit leaves the field, send this card to the grave.',
    fx: [
      cast(function* (c) { if (c.target != null && (yield* c.summon(c.target))) c.attach(c.target); }, { attach: true, target: myGrave(unit()), cond: (c) => c.free(c.me) > 0 }),
      leave(function* (c) { const u = c.extra.attach; if (u != null && c.onField(u)) yield* c.destroy(u); }),
    ],
    art: ['icon', { i: 'grave', c: 0x8f958c, c2: 0x2e1f4a, a: 0x9ff7ff }],
  }),
  T('n_reinforce', 'Reinforcements Arrive', 'normal', 'common', {
    text: 'When an opponent\'s unit declares an attack: Summon 1 Tier 4 or lower unit from your hand in Defense Position.',
    fx: [cast(function* (c) { yield* c.summonFrom('hand', unit({ maxTier: 4, mono: false }), { pos: 'def' }); }, { when: 'attack', cond: (c) => c.canSummonFrom('hand', unit({ maxTier: 4, mono: false })) })],
    art: ['icon', { i: 'banner', c: 0x2f7fd8, c2: 0x1d4f8c, a: 0xffe066 }],
  }),
  T('n_graveside', 'Graveside Ambush', 'normal', 'rare', {
    text: 'When your opponent summons a unit: Summon 1 unit from your grave with less ATK than that unit, in Defense Position.',
    fx: [cast(function* (c) {
      const s = summoned(c);
      if (s == null || !c.onField(s)) return;
      yield* c.summonFrom('grave', unit({ fn: (st, u) => CARDS[st.cards[u].id].atk < c.atk(s) }), { pos: 'def' });
    }, {
      when: 'summon',
      cond: (c) => { const s = summoned(c); return s != null && c.onField(s) && c.canSummonFrom('grave', unit({ fn: (st, u) => CARDS[st.cards[u].id].atk < c.atk(s) })); },
    })],
    art: ['icon', { i: 'grave', c: 0x5a3d8f, c2: 0x2e1f4a, a: 0xff5d73 }],
  }),

  // ================================================================ Terrains
  S('tr_ridge', 'Gambler\'s Ridge', 'terrain', 'epic', {
    theme: 'quarry',
    text: 'Either player, once during each of their turns (Act): Pay 1000 LP; draw 1 card.\nWhile a player has less LP than their opponent, they take no damage.',
    fx: [
      cast(function* () {}),
      act(function* (c) { yield* c.draw(1); }, { shared: true, cost: { lp: 1000 }, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    shield: (s, src, { p }) => s.players[p].lp < s.players[1 - p].lp,
    art: ['icon', { i: 'dice', c: 0xf4f8ff, c2: 0xd8432f, a: 0xffe066 }],
  }),
  S('tr_necropolis', 'Sealed Necropolis', 'terrain', 'epic', {
    theme: 'void',
    text: 'Cards in graves cannot be banished, targeted or summoned, and Echo effects cannot be used.',
    fx: [cast(function* () {})],
    graveSeal: true,
    art: ['icon', { i: 'seal', c: 0x5f645e, c2: 0x2e1f4a, a: 0xb9a7ff }],
  }),
  S('tr_gravity', 'Crushing Gravity', 'terrain', 'rare', {
    theme: 'quarry',
    text: 'Units with Tier 4 or higher cannot attack.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && CARDS[t.id].tier >= 4 ? { noAttack: true } : null))],
    art: ['icon', { i: 'weight', c: 0x5a6272, c2: 0x2b2f3a, a: 0xff5d73 }],
  }),
  S('tr_peace', 'Peace Accord', 'terrain', 'rare', {
    theme: 'temple',
    text: 'Units with 1500 or more original ATK cannot attack.\nAt the start of your turn: pay 500 LP, or send this card to the grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].atk >= 1500 ? { noAttack: true } : null)),
      atStart(function* (c) {
        if (c.lp(c.me) > 500 && (yield* c.ask('Pay 500 LP to keep Peace Accord?', c.lp(c.me) > 2000))) yield* c.payLp(500);
        else yield* c.toGrave(c.uid);
      }),
    ],
    art: ['icon', { i: 'dove', c: 0xf4f8ff, c2: 0x9aa3b5, a: 0x8ff3ff }],
  }),
  S('tr_colosseum', 'Colosseum of Equals', 'terrain', 'epic', {
    theme: 'arena',
    text: 'While a player controls a unit, their opponent cannot summon units if they already control as many units as that player.',
    fx: [cast(function* () {})],
    lock: (s, src, { p }) => { const theirs = unitsOf(s, 1 - p).length; return theirs >= 1 && unitsOf(s, p).length >= theirs; },
    art: ['icon', { i: 'arena', c: 0xd9b56a, c2: 0x9a6a3c, a: 0xffe066 }],
  }),
  S('tr_fissure', 'Fissure of the Void', 'terrain', 'rare', {
    theme: 'cosmos',
    text: 'Units sent from the field to the grave are banished instead.',
    fx: [cast(function* () {})],
    exile: true,
    art: ['icon', { i: 'portal', c: 0x3a1f5f, c2: 0x0a0618, a: 0xff7ad9 }],
  }),
  S('tr_ancestors', 'Hall of Ancestors', 'terrain', 'rare', {
    theme: 'temple',
    text: 'At the start of each player\'s turn: if they control no units, they may Summon 1 Tier 4 or lower unit from their grave in Defense Position.',
    fx: [
      cast(function* () {}),
      atStart(function* (c) { yield* c.summonFrom('grave', unit({ maxTier: 4 }), { pos: 'def' }); }, {
        both: true, optional: true, cond: (c) => !c.units(c.me).length && c.canSummonFrom('grave', unit({ maxTier: 4 })),
      }),
    ],
    art: ['icon', { i: 'temple', c: 0xc9c3b5, c2: 0x8f958c, a: 0xffe066 }],
  }),
  S('tr_library', 'Arcane Library', 'terrain', 'rare', {
    theme: 'library',
    text: 'When a player activates a Spell card: put 1 Charge on this card.\nAct (once per turn): Remove 3 Charge from this card; draw 1 card.',
    fx: [
      cast(function* () {}),
      watch('activate', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.kind === 'spell' }),
      act(function* (c) { yield* c.draw(1); }, { cost: { counters: 3 }, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'book', c: 0x6a3f9a, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  S('tr_quarter', 'Mage Quarter', 'terrain', 'epic', {
    theme: 'library',
    text: 'While you control a face-up Mage unit and your opponent controls none, your opponent cannot activate Spell cards.',
    fx: [cast(function* () {})],
    spellLock: (s, src, { p }) => p !== src.side && faceUpKin(s, src.side, 'Mage') && !faceUpKin(s, p, 'Mage'),
    art: ['icon', { i: 'tower', c: 0x5a3d8f, c2: 0x2e1f4a, a: 0x8ff3ff }],
  }),
  S('tr_banners', 'Banner Clash', 'terrain', 'epic', {
    theme: 'arena',
    text: 'A player cannot summon a unit unless it has the same Element as every face-up unit they control.',
    fx: [cast(function* () {})],
    lock: (s, src, { p, id }) => {
      if (!id || !CARDS[id]) return false;
      const el = CARDS[id].el;
      return unitsOf(s, p).some((u) => s.cards[u].faceUp && CARDS[s.cards[u].id].el !== el);
    },
    art: ['icon', { i: 'banner', c: 0xd8432f, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  S('tr_topsy', 'Topsy-Turvy Grove', 'terrain', 'rare', {
    theme: 'forest',
    text: 'All units\' original ATK and DEF are swapped.',
    fx: [cast(function* () {}), aura((s, src, t) => {
      if (!unitUp(t)) return null;
      const d = CARDS[t.id];
      return d.def !== d.atk ? { atk: d.def - d.atk, def: d.atk - d.def } : null;
    })],
    art: ['icon', { i: 'loop', c: 0x4f9a3e, c2: 0x2f6a2a, a: 0xff9ec8 }],
  }),
  S('tr_plaza', 'Summoner\'s Plaza', 'terrain', 'rare', {
    theme: 'arena',
    text: 'Either player, once during each of their turns (Act): Summon 1 Tier 5 or higher unit from your hand in Defense Position, with no offerings needed.',
    fx: [
      cast(function* () {}),
      act(function* (c) { yield* c.summonFrom('hand', unit({ minTier: 5, mono: false }), { pos: 'def' }); }, { shared: true, cond: (c) => c.canSummonFrom('hand', unit({ minTier: 5, mono: false })) }),
    ],
    art: ['icon', { i: 'rings', c: 0xd9a03c, c2: 0x6e4a28, a: 0x8ff3ff }],
  }),
];

export const FIELDS_SET = LIST.map((c) => ({ set: 'fields', ...c }));

// Burrow Rabbit: for each Tier 4 or lower unit with 2+ copies in the deck, one pair of uids.
function rabbitPairs(c) {
  const by = {};
  for (const u of c.deck(c.me, unit({ maxTier: 4, mono: false }))) (by[c.s.cards[u].id] ||= []).push(u);
  return Object.values(by).filter((l) => l.length >= 2 && l.every((u) => c.canSummon(u))).map((l) => l.slice(0, 2))
    .filter(() => c.free(c.me) + 1 >= 2);
}
