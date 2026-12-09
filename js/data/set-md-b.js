// Archetypes inspired by the strongest decks of the card-game world: Grove and Stone.
//   Thornwood   forest elves fed by the Spells and Traps they send to the grave
//   Plumewild   winged beasts that thrive on Normal Summons and fly back out of the grave
//   Primal      plain units with no effects, made mighty by their tribe
//   Delvers     rock miners that dig through the top of the deck for treasure
//   Throneborn  monarchs whose Arrive effects need an offering, and the vassals they offer
//   Magnetron   magnet warriors that combine into one and split apart again
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, flash, ambush, echo, canSelf,
  unitUp, mineUp, isArch, self, oppUnit, myUnit, attacker, attacked, summoned, activation, U, M, B, S, T,
} from './cardkit.js';
import { archOffer, UF } from './nxkit.js';

const A = (arch) => (o = {}) => ({ arch, ...o });
const th = A('thornwood'), pw = A('plumewild'), pr = A('primal'), dv = A('delver'), tb = A('throne'), mt = A('magnetron');
const live = (c, u) => u != null && c.onField(u);
const ST = { fn: (s, u, card, d) => d.kind === 'spell' || d.kind === 'trap' };
const WING = { kind: 'unit', fn: (s, u, card, d) => d.kin === 'Beast' || d.kin === 'Bird' };
// Plain units: no effects at all.
const PLAIN = { kind: 'unit', mono: false, fn: (s, u, card, d) => !d.fx.length && !d.token };
const isPlain = (d) => d.kind === 'unit' && !d.fx.length && !d.mono && !d.token;
const STONE = { kind: 'unit', el: 'stone' };
const offered = (c) => c.how(c.uid) === 'normal' && c.tier(c.uid) >= 5;
const noSpellsInGrave = (s, side) => !s.players[side].grave.some((u) => ['spell', 'trap'].includes(CARDS[s.cards[u].id].kind));

const LIST = [
  // ================================================================ THORNWOOD (Grove elves and Spells)
  U('th_wayfinder', 'Thornwood Wayfinder', 'grove', 'Elf', 2, 700, 1250, 'common', {
    ...th(), value: 0.3, text: 'Arrive: Add 1 Thornwood Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'thornwood', ...ST }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'thornwood', ...ST }).length > 0 })],
    art: ['knight', pal('grove', { c: 0x4f9a3e, c2: 0x2f6a2a, c3: 0xf2d0b0, weapon: 'bow', helm: 'hood', ears: true, size: 0.75 })],
  }),
  U('th_sprite', 'Thornwood Sprite', 'grove', 'Fairy', 3, 1200, 2000, 'rare', {
    ...th(), text: 'Echo: Send 1 Spell or Trap from your hand to the grave; summon this card from your grave. Once per turn by name.',
    fx: [echo(function* (c) {
      const h = c.hand(c.me, ST);
      yield* c.discardCards(yield* c.choose(h, { kind: 'discard', ai: 'low', prompt: 'Send 1 Spell or Trap from your hand to the grave' }));
      if (canSelf(c)) yield* c.summon(c.uid);
    }, { nameOnce: true, cond: (c) => c.hand(c.me, ST).length > 0 && canSelf(c) })],
    art: ['spirit', pal('grove', { c: 0xc8e07a, c2: 0x4f9a3e })],
  }),
  U('th_warden', 'Thornwood Warden', 'grove', 'Elf', 4, 1800, 3000, 'rare', {
    ...th(), text: 'Once per turn, when you activate a Spell or Trap card: draw 1 card.',
    fx: [watch('activate', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && ['spell', 'trap'].includes(c.extra.kind) && c.deck(c.me).length > 0 })],
    art: ['knight', pal('grove', { c: 0x2f6a2a, c2: 0xc8e07a, c3: 0xf2d0b0, weapon: 'spear', helm: 'plume', ears: true, size: 0.95 })],
  }),
  U('th_naturia', 'Naturia Thornbeast', 'grove', 'Beast', 5, 2200, 3500, 'epic', {
    ...th(), text: 'While you control another Thornwood unit, your opponent cannot activate Spell cards during your turn.',
    spellLock: (s, src, { p }) => p !== src.side && s.active === src.side && s.players[src.side].units.some((u) => u != null && u !== src.uid && CARDS[s.cards[u].id].arch === 'thornwood'),
    art: ['beast', pal('grove', { c: 0x3f5a2a, c2: 0xc8e07a, horns: true, moss: true, bulk: 2, size: 1.1 })],
  }),
  U('th_bramble', 'Thornwood Bramblekin', 'grove', 'Plant', 2, 600, 1500, 'rare', {
    ...th(), text: 'Flash: When your opponent activates a Spell or Trap card: discard 1 card; negate the activation.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cost: { discard: 1 }, cond: (c) => { const a = activation(c); return !!a && a.d.kind !== 'unit'; } })],
    art: ['treant', pal('grove', { c: 0x5a4030, c2: 0x4f9a3e, size: 0.6 })],
  }),
  U('th_seedwhisper', 'Thornwood Seedwhisper', 'grove', 'Fairy', 1, 300, 1000, 'common', {
    ...th(), text: 'Ambush: When your opponent activates a Spell card: summon this card from your hand, then add 1 Thornwood Spell or Trap from your grave to your hand.',
    fx: [ambush('spell', function* (c) { if (yield* c.summon(c.uid)) yield* c.recover({ arch: 'thornwood', ...ST }); }, { cond: canSelf })],
    art: ['spirit', pal('grove', { c: 0xffd23c, c2: 0x4f9a3e })],
  }),
  U('th_queen', 'Thornwood Dryad Queen', 'grove', 'Elf', 7, 2600, 5500, 'epic', {
    ...th(), offer: archOffer('thornwood'), text: 'If you control a Thornwood unit, this needs only 1 offering.\nArrive: Add up to 2 Spells or Traps from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover(ST, { count: 2, min: 1 }); }, { cond: (c) => c.grave(c.me, ST).length > 0 })],
    art: ['mage', pal('grove', { c: 0x4f9a3e, c2: 0xffd23c, hat: 'crown', staff: true, size: 1.25 })],
  }),
  S('th_hollow', 'Silvan Hollow', 'terrain', 'rare', {
    ...th(), theme: 'forest', text: 'Thornwood units gain 300 ATK.\nOnce per turn (Act): Send 1 Spell or Trap from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'thornwood') ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, ST), { kind: 'discard', ai: 'low', prompt: 'Send 1 Spell or Trap from your hand to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, ST).length > 0 && c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'forest', c: 0x2f6a2a, c2: 0x1f2a17, a: 0xc8e07a }],
  }),
  S('th_blossom', 'Thornwood Blossom', 'normal', 'common', {
    ...th(), text: 'Draw 2 cards, then send 1 Spell or Trap from your hand to the grave (or, if you have none, discard 1 card).',
    fx: [cast(function* (c) {
      yield* c.draw(2);
      const st = c.hand(c.me, ST);
      if (st.length) yield* c.discardCards(yield* c.choose(st, { kind: 'discard', ai: 'low', prompt: 'Send 1 Spell or Trap from your hand to the grave' }));
      else yield* c.discard(c.me, 1);
    }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'flower', c: 0xff9ec8, c2: 0x4f9a3e, a: 0xffd23c }],
  }),
  T('th_snare', 'Briar Snare', 'normal', 'common', {
    ...th(), text: 'When your opponent summons a unit: Freeze it; it loses 1000 ATK until the end of this turn.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) { yield* c.freeze(u); yield* c.buff(u, -1000, 0); } }, { when: 'summon', cond: (c) => live(c, summoned(c)) })],
    art: ['icon', { i: 'thorn', c: 0x4f9a3e, c2: 0x2f6a2a, a: 0xff5d73 }],
  }),
  B('th_ancient', 'Thornwood Ancient', 'grove', 'Plant', 6, 2400, 5000, 'rare', [{ arch: 'thornwood' }, { kind: 'unit' }], '1 Thornwood unit + 1 unit', {
    ...th(), text: 'Bond: 1 Thornwood unit + 1 unit.\nAct (once per turn): Send 1 Spell or Trap from your hand to the grave; destroy 1 card your opponent controls.',
    fx: [act(function* (c) {
      yield* c.discardCards(yield* c.choose(c.hand(c.me, ST), { kind: 'discard', ai: 'low', prompt: 'Send 1 Spell or Trap from your hand to the grave' }));
      yield* c.destroy(c.targets);
    }, { once: true, target: { side: 'opp', zone: 'field' }, cond: (c) => c.hand(c.me, ST).length > 0 })],
    art: ['treant', pal('grove', { c: 0x5a4030, c2: 0xc8e07a, size: 1.2 })],
  }),
  B('th_thornwyrm', 'Dracotail Thornwyrm', 'grove', 'Dragon', 7, 2700, 5500, 'epic', [{ arch: 'thornwood' }, { arch: 'thornwood' }], '2 Thornwood units', {
    ...th(), text: 'Bond: 2 Thornwood units.\nArrive: Set 1 Thornwood Trap from your deck in your back row.',
    fx: [arrive(function* (c) {
      const d = c.deck(c.me, { arch: 'thornwood', kind: 'trap' });
      const [u] = yield* c.choose(d, { kind: 'pick', ai: 'best', prompt: 'Set 1 Thornwood Trap from your deck' });
      if (u != null) yield* c.setCard(u);
    }, { cond: (c) => c.deck(c.me, { arch: 'thornwood', kind: 'trap' }).length > 0 && c.freeBack(c.me) > 0 })],
    art: ['drake', pal('grove', { c: 0x4f9a3e, c2: 0xff9ec8, wings: true, horns: true, size: 1.25 })],
  }),
  M('th_elder', 'Elder Thornwood', 'grove', 'Plant', 9, 3200, 7000, 'legendary', { min: 2, some: (d) => d.arch === 'thornwood' }, {
    ...th(), limit: 1, text: 'Stack: 2 or more units, including a Thornwood unit, with Tiers totalling 9.\nArrive: Destroy every Spell and Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['treant', pal('grove', { c: 0x3f2a1a, c2: 0x4f9a3e, a: 0xffd23c, size: 1.5 })],
  }),

  // ================================================================ PLUMEWILD (Grove winged beasts)
  U('pw_robin', 'Plumewild Robin', 'grove', 'Bird', 1, 400, 750, 'common', {
    ...pw(), value: 0.3, text: 'Arrive: If this was Normal Summoned, add 1 Plumewild unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'plumewild', kind: 'unit', mono: false, notId: 'pw_robin' }); }, { nameOnce: true, cond: (c) => c.how(c.uid) === 'normal' && c.deck(c.me, { arch: 'plumewild', kind: 'unit', mono: false, notId: 'pw_robin' }).length > 0 })],
    art: ['bird', pal('grove', { c: 0xd8432f, c2: 0x6e4a28, kind: 'finch', size: 0.55 })],
  }),
  U('pw_egret', 'Plumewild Egret', 'grove', 'Bird', 1, 500, 1000, 'common', {
    ...pw(), value: 0.3, text: 'Arrive: If this was Normal Summoned, add 1 Plumewild Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'plumewild', ...ST }); }, { nameOnce: true, cond: (c) => c.how(c.uid) === 'normal' && c.deck(c.me, { arch: 'plumewild', ...ST }).length > 0 })],
    art: ['bird', pal('grove', { c: 0xffffff, c2: 0x4f9a3e, kind: 'heron', size: 0.6 })],
  }),
  U('pw_kitt', 'Tri-Plume Kitt', 'grove', 'Beast', 2, 900, 1000, 'rare', {
    ...pw(), text: 'Fall: Send 1 Beast or Bird from your deck to the grave.',
    fx: [fall(function* (c) { yield* c.bury(WING); }, { nameOnce: true, cond: (c) => c.deck(c.me, WING).length > 0 })],
    art: ['beast', pal('grove', { c: 0xd9a03c, c2: 0x6e4a28, ears: 'point', tail: 'bushy', wings: true, size: 0.6 })],
  }),
  U('pw_nervall', 'Tri-Plume Nervall', 'grove', 'Beast', 3, 1400, 2000, 'rare', {
    ...pw(), text: 'Act (once per turn): Bond Summon 1 Plumewild Forge unit, using Beasts and Birds in your grave as materials.',
    fx: [act(function* (c) { yield* c.bondUsing(c.grave(c.me, WING), { arch: 'plumewild', mono: true }); }, { once: true, cond: (c) => c.free(c.me) > 0 && c.canBondUsing(c.grave(c.me, WING), { arch: 'plumewild', mono: true }) })],
    art: ['beast', pal('grove', { c: 0x6e4a28, c2: 0xd9a03c, ears: 'point', tail: 'bushy', wings: true, size: 0.85 })],
  }),
  U('pw_hush', 'Plumewild Hush Owl', 'grove', 'Bird', 2, 600, 1000, 'epic', {
    ...pw(), text: 'Flash: When your opponent summons a unit from their deck or grave: for the rest of this turn, they cannot summon units from their deck or grave.',
    fx: [flash('summon', function* (c) { c.lock(c.opp, 'noDeckSummon'); c.lock(c.opp, 'noGraveSummon'); }, {
      cond: (c) => live(c, summoned(c)) && ['deck', 'grave'].includes(c.from(summoned(c))), aiValue: () => 0.9,
    })],
    art: ['bird', pal('grove', { c: 0x8a6a45, c2: 0xffe6c0, kind: 'owl', size: 0.6 })],
  }),
  U('pw_lark', 'Plumewild Lark', 'grove', 'Bird', 2, 800, 750, 'rare', {
    ...pw(), text: 'Ambush: When your opponent activates a card or effect: summon this card from your hand, then banish 1 card from their grave.',
    fx: [ambush('activate', function* (c) {
      if (!(yield* c.summon(c.uid))) return;
      const g = c.grave(c.opp).filter((u) => c.canBanish(u));
      if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' }));
    }, { cond: canSelf })],
    art: ['bird', pal('grove', { c: 0xc8e07a, c2: 0x6e4a28, kind: 'finch', size: 0.55 })],
  }),
  U('pw_empen', 'Plumewild Empen, the Great Wing', 'grove', 'Bird', 10, 3500, 7000, 'legendary', {
    ...pw(), limit: 1, text: 'Your opponent cannot activate Trap cards.\nArrive: If this was Normal Summoned, banish 1 card your opponent controls.',
    trapLock: (s, src, { p }) => p !== src.side,
    fx: [arrive(function* (c) { yield* c.banish(c.targets); }, { target: { side: 'opp', zone: 'field' }, cond: (c) => c.how(c.uid) === 'normal' })],
    art: ['bird', pal('grove', { c: 0xffffff, c2: 0x2f6a2a, a: 0xffd23c, kind: 'roc', crest: true, crown: true, size: 1.5 })],
  }),
  S('pw_skies', 'Plumewild Skies', 'terrain', 'rare', {
    ...pw(), theme: 'forest', text: 'Plumewild units gain 300 ATK.\nOnce per turn, when you Normal Summon a Plumewild unit: draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'plumewild') ? { atk: 300 } : null)),
      watch('summon', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.how === 'normal' && c.s.cards[c.extra.uid] && c.d(c.extra.uid).arch === 'plumewild' }),
    ],
    art: ['icon', { i: 'cloud', c: 0xffffff, c2: 0x4f9a3e, a: 0xffd23c }],
  }),
  S('pw_migration', 'Skyward Exodus', 'normal', 'rare', {
    ...pw(), text: 'Banish 2 Beasts or Birds from your grave; draw 2 cards.',
    fx: [cast(function* (c) {
      const g = c.grave(c.me, WING).filter((u) => c.canBanish(u));
      const picks = yield* c.choose(g, { kind: 'pick', count: 2, min: 2, ai: 'low', prompt: 'Banish 2 Beasts or Birds from your grave' });
      yield* c.banish(picks);
      if (picks.length === 2) yield* c.draw(2);
    }, { cond: (c) => c.grave(c.me, WING).filter((u) => c.canBanish(u)).length >= 2 && c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'feather', c: 0xffffff, c2: 0x4f9a3e, a: 0xd9a03c }],
  }),
  T('pw_roost', 'Roost Ambush', 'normal', 'common', {
    ...pw(), text: 'When an opponent\'s unit declares an attack: summon 1 Plumewild unit from your hand or grave.',
    fx: [cast(function* (c) { yield* c.summonFrom(['hand', 'grave'], { arch: 'plumewild', mono: false }); }, { when: 'attack', cond: (c) => c.canSummonFrom(['hand', 'grave'], { arch: 'plumewild', mono: false }) })],
    art: ['icon', { i: 'nest', c: 0x6e4a28, c2: 0x4f9a3e, a: 0xffe066 }],
  }),
  B('pw_ferrijit', 'Tri-Plume Ferrijit', 'grove', 'Beast', 4, 1800, 3500, 'rare', [WING, WING], '2 Beasts or Birds', {
    ...pw(), text: 'Bond: 2 Beasts or Birds.\nArrive: Summon 1 Tier 3 or lower Beast or Bird from your deck.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', { ...WING, maxTier: 3, mono: false }); }, { cond: (c) => c.canSummonFrom('deck', { ...WING, maxTier: 3, mono: false }) })],
    art: ['beast', pal('grove', { c: 0x9a6a3c, c2: 0xd9a03c, ears: 'point', tail: 'bushy', wings: true, size: 0.95 })],
  }),
  B('pw_shuraig', 'Tri-Plume Shuraig', 'grove', 'Beast', 7, 2700, 5500, 'epic', [{ arch: 'plumewild' }, WING, WING], '1 Plumewild unit + 2 Beasts or Birds', {
    ...pw(), text: 'Bond: 1 Plumewild unit + 2 Beasts or Birds.\nAct (once per turn): Banish 1 card on the field.\nFall: Add 1 Beast or Bird from your deck to your hand.',
    fx: [
      act(function* (c) { yield* c.banish(c.targets); }, { once: true, target: { side: 'opp', zone: 'field' } }),
      fall(function* (c) { yield* c.search(WING); }, { cond: (c) => c.deck(c.me, WING).length > 0 }),
    ],
    art: ['beast', pal('grove', { c: 0x2f6a2a, c2: 0xffd23c, horns: true, wings: true, bulk: 2, size: 1.3 })],
  }),
  M('pw_dancer', 'Lunar Plume Dancer', 'grove', 'Beast', 8, 3000, 6000, 'epic', { min: 2, some: (d) => d.kin === 'Beast' || d.kin === 'Bird' }, {
    ...pw(), kw: ['twin'], text: 'Stack: 2 or more units, including a Beast or Bird, with Tiers totalling 8.\nTwin.\nGains 200 ATK for each Beast and Bird in your banished pile.',
    fx: [aura((s, src, t) => {
      if (!self(src, t)) return null;
      const n = s.players[src.side].banished.filter((u) => ['Beast', 'Bird'].includes(CARDS[s.cards[u].id].kin)).length;
      return n ? { atk: n * 200 } : null;
    })],
    art: ['beast', pal('grove', { c: 0xb7c8ff, c2: 0x2e1f4a, ears: 'long', tail: 'bushy', wings: true, size: 1.25 })],
  }),

  // ================================================================ PRIMAL (Grove plain units)
  U('pr_hunter', 'Primal Hunter', 'grove', 'Warrior', 4, 2000, 2500, 'common', {
    ...pr(), flavor: 'No tricks. Just a spear, a shout and a very good reason to run.',
    art: ['knight', pal('grove', { c: 0x9a6a3c, c2: 0x6e4a28, c3: 0xc87533, weapon: 'spear', hair: 0x3a201c, size: 0.95 })],
  }),
  U('pr_mammoth', 'Primal Mammoth', 'grove', 'Beast', 6, 2600, 5000, 'rare', {
    ...pr(), flavor: 'It does not need an effect. It has tusks.',
    art: ['beast', pal('grove', { c: 0x6e4a28, c2: 0x9a6a3c, tusks: true, ears: 'round', bulk: 2, size: 1.35 })],
  }),
  U('pr_raptor', 'Primal Raptor', 'grove', 'Reptile', 3, 1600, 1500, 'common', {
    ...pr(), flavor: 'Fast, hungry and entirely without manners.',
    art: ['lizard', pal('grove', { c: 0x6fd35a, c2: 0x2f6a2a, size: 0.85 })],
  }),
  U('pr_shaman', 'Primal Shaman', 'grove', 'Mage', 3, 1000, 2000, 'rare', {
    ...pr(), text: 'Arrive: Summon 1 Tier 4 or lower unit with no effects from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', { ...PLAIN, maxTier: 4 }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { ...PLAIN, maxTier: 4 }) })],
    art: ['mage', pal('grove', { c: 0x6e4a28, c2: 0xd9a03c, bone: true, staff: true, size: 0.9 })],
  }),
  U('pr_drummer', 'Primal Drummer', 'grove', 'Warrior', 2, 800, 1500, 'common', {
    ...pr(), text: 'Units with no effects that you control gain 400 ATK.',
    fx: [aura((s, src, t) => (mineUp(src, t) && isPlain(CARDS[t.id]) ? { atk: 400 } : null))],
    art: ['knight', pal('grove', { c: 0x9a6a3c, c2: 0xd9a03c, c3: 0xc87533, drum: true, size: 0.75 })],
  }),
  U('pr_lookout', 'Primal Lookout', 'grove', 'Warrior', 2, 700, 1250, 'rare', {
    ...pr(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then summon 1 Tier 4 or lower unit with no effects from your hand.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) yield* c.summonFrom('hand', { ...PLAIN, maxTier: 4 }); }, { cond: canSelf })],
    art: ['knight', pal('grove', { c: 0x6e4a28, c2: 0xc8e07a, c3: 0xc87533, weapon: 'bow', size: 0.75 })],
  }),
  U('pr_hide', 'Primal Thunderhide', 'grove', 'Beast', 2, 500, 1500, 'epic', {
    ...pr(), text: 'Flash: When your opponent activates the effect of a unit, if you control a unit with no effects: negate it and destroy that unit.',
    fx: [flash('effect', function* (c) {
      const a = activation(c);
      c.negateLink(c.eventLink());
      if (a && live(c, a.uid) && c.zone(a.uid) === 'unit') yield* c.destroy(a.uid);
    }, { cond: (c) => c.units(c.me).some((u) => isPlain(c.d(u))) && !!activation(c) })],
    art: ['beast', pal('grove', { c: 0x5a4030, c2: 0xd8ff3a, horns: true, size: 0.65 })],
  }),
  S('pr_call', 'Call of the Wild', 'normal', 'common', {
    ...pr(), text: 'Add 1 unit with no effects from your deck to your hand, then you may summon 1 Tier 6 or lower unit with no effects from your grave.',
    fx: [cast(function* (c) {
      yield* c.search(PLAIN);
      if (c.canSummonFrom('grave', { ...PLAIN, maxTier: 6 }) && (yield* c.ask('Summon a unit with no effects from your grave?'))) yield* c.summonFrom('grave', { ...PLAIN, maxTier: 6 });
    }, { cond: (c) => c.deck(c.me, PLAIN).length > 0 })],
    art: ['icon', { i: 'paw', c: 0x9a6a3c, c2: 0x4f9a3e, a: 0xffd23c }],
  }),
  S('pr_age', 'Age of Giants', 'terrain', 'rare', {
    ...pr(), theme: 'forest', text: 'Units with no effects gain 500 ATK and 1000 HP.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isPlain(CARDS[t.id]) ? { atk: 500, hp: 1000 } : null))],
    art: ['icon', { i: 'leaf', c: 0x6e4a28, c2: 0x2f6a2a, a: 0xffd23c }],
  }),
  S('pr_stampede', 'Stampede', 'quick', 'rare', {
    ...pr(), text: 'Units with no effects that you control gain 800 ATK and Pierce until the end of this turn.',
    fx: [cast(function* (c) { yield* c.buff(c.units(c.me).filter((u) => isPlain(c.d(u))), 800, 0, { kw: ['pierce'] }); }, { cond: (c) => c.units(c.me).some((u) => isPlain(c.d(u))) })],
    art: ['icon', { i: 'quake', c: 0x9a6a3c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  B('pr_titan', 'Primal Titan', 'grove', 'Beast', 7, 2900, 6000, 'epic', [PLAIN, PLAIN], '2 units with no effects', {
    ...pr(), text: 'Bond: 2 units with no effects.\nArrive: Destroy 1 unit your opponent controls that has effects.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppUnit({ filter: { fn: (s, u, card, d) => d.fx.length > 0 } }) })],
    art: ['beast', pal('grove', { c: 0x5a4030, c2: 0x9a6a3c, tusks: true, horns: true, bulk: 2, size: 1.45 })],
  }),
  M('pr_overlord', 'Primal Overlord', 'grove', 'Warrior', 9, 3300, 7000, 'legendary', { min: 2, each: (d) => isPlain(d) }, {
    ...pr(), limit: 1, kw: ['ward'], text: 'Stack: 2 or more units with no effects, with Tiers totalling 9.\nWard.\nIt cannot be destroyed by your opponent\'s card effects.',
    fx: [aura((s, src, t) => (self(src, t) ? { effectSafe: true } : null))],
    art: ['knight', pal('grove', { c: 0x6e4a28, c2: 0xd9a03c, c3: 0xc87533, weapon: 'axe', helm: 'horns', cape: 0x8c2a1f, size: 1.45 })],
  }),
  B('pr_beastmaster', 'Primal Beastmaster', 'grove', 'Warrior', 5, 2200, 4500, 'rare', [PLAIN, { kind: 'unit' }], '1 unit with no effects + 1 unit', {
    ...pr(), text: 'Bond: 1 unit with no effects + 1 unit.\nAct (once per turn): Summon 1 unit with no effects from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', PLAIN); }, { once: true, cond: (c) => c.canSummonFrom('grave', PLAIN) })],
    art: ['knight', pal('grove', { c: 0x9a6a3c, c2: 0x4f9a3e, c3: 0xc87533, weapon: 'staff', size: 1.15 })],
  }),

  // ================================================================ DELVERS (Stone miners who dig the deck)
  U('dv_seeker', 'Delver Seeker', 'stone', 'Golem', 4, 1600, 3000, 'rare', {
    ...dv(), text: 'Act (once per turn by name): Look at the top 5 cards of your deck; you may summon 1 Tier 4 or lower Stone unit among them. Put the rest on the bottom.',
    fx: [act(function* (c) { yield* c.excavate(5, { ...STONE, maxTier: 4, mono: false }, { to: 'summon' }); }, { nameOnce: true, cond: (c) => c.free(c.me) > 0 && c.deck(c.me).length > 0 })],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x7cf0ff, crystals: true, size: 0.95 })],
  }),
  U('dv_analyzer', 'Delver Analyzer', 'stone', 'Machine', 3, 1200, 2500, 'common', {
    ...dv(), value: 0.3, text: 'Arrive: Look at the top 3 cards of your deck; add 1 Delver card among them to your hand. Put the rest on the bottom.',
    fx: [arrive(function* (c) { yield* c.excavate(3, { arch: 'delver' }); }, { nameOnce: true, cond: (c) => c.deck(c.me).length > 0 })],
    art: ['bot', pal('stone', { c: 0x8f958c, c2: 0x7cf0ff, type: 'drill', size: 0.8 })],
  }),
  U('dv_laputite', 'Delver Laputite', 'stone', 'Golem', 5, 2000, 4000, 'rare', {
    ...dv(), text: 'Hand Act: Look at the top 5 cards of your deck and put them on the bottom; if there was a Stone unit among them, summon this card.',
    fx: [{ kind: 'handAct', run: function* (c) {
      const top = c.deck(c.me).slice(-5);
      const ok = top.some((u) => c.is(u, STONE));
      yield* c.excavate(5, { fn: () => false });
      if (ok && canSelf(c)) yield* c.summon(c.uid);
    }, nameOnce: true, cond: (c) => canSelf(c) && c.deck(c.me).length > 0 }],
    art: ['golem', pal('stone', { c: 0x7cf0ff, c2: 0x5f645e, crystals: true, round: true, size: 1.05 })],
  }),
  U('dv_tortoise', 'Delver Crystal Tortoise', 'stone', 'Reptile', 2, 600, 2500, 'common', {
    ...dv(), text: 'Fall: Shuffle up to 2 Stone units from your grave into your deck, then draw 1 card.',
    fx: [fall(function* (c) {
      const g = c.grave(c.me, STONE).filter((u) => u !== c.uid);
      if (g.length) yield* c.shuffleIn(yield* c.choose(g, { kind: 'pick', count: 2, min: 1, ai: 'best', prompt: 'Shuffle up to 2 Stone units into your deck' }));
      yield* c.draw(1);
    }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['lizard', pal('stone', { c: 0x7cf0ff, c2: 0x5f645e, size: 0.75 })],
  }),
  U('dv_mole', 'Delver Quake Mole', 'stone', 'Beast', 2, 800, 1500, 'rare', {
    ...dv(), text: 'Flash: When an opponent\'s unit declares an attack: look at the top 3 cards of your deck and put them on the bottom; the attacker loses 800 ATK for each Stone unit among them until the end of this turn.',
    fx: [flash('attack', function* (c) {
      const a = attacker(c);
      const n = c.deck(c.me).slice(-3).filter((u) => c.is(u, STONE)).length;
      yield* c.excavate(3, { fn: () => false });
      if (live(c, a) && n) yield* c.buff(a, -800 * n, 0);
    }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['beast', pal('stone', { c: 0x5a4030, c2: 0x7cf0ff, ears: 'round', size: 0.6 })],
  }),
  U('dv_geodeimp', 'Delver Geode Imp', 'stone', 'Imp', 1, 300, 1250, 'epic', {
    ...dv(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand, then look at the top 3 cards of your deck; add 1 Stone unit among them to your hand. Put the rest on the bottom.',
    fx: [ambush('summon', function* (c) { if (yield* c.summon(c.uid)) yield* c.excavate(3, STONE); }, { cond: canSelf })],
    art: ['imp', pal('stone', { c: 0x8f958c, c2: 0x7cf0ff, size: 0.55 })],
  }),
  U('dv_dragite', 'Delver Dragite', 'stone', 'Dragon', 7, 2700, 6000, 'epic', {
    ...dv(), text: 'Arrive: Look at the top 5 cards of your deck and put them on the bottom; return cards your opponent controls to the hand, up to the number of Stone units among them (at most 2).',
    fx: [arrive(function* (c) {
      const n = Math.min(2, c.deck(c.me).slice(-5).filter((u) => c.is(u, STONE)).length);
      yield* c.excavate(5, { fn: () => false });
      if (!n) return;
      const opts = [...c.units(c.opp), ...c.backs(c.opp)];
      if (opts.length) yield* c.bounce(yield* c.choose(opts, { kind: 'target', count: n, min: 1, ai: 'high', prompt: `Return up to ${n} of your opponent's cards to the hand` }));
    }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['drake', pal('stone', { c: 0x7cf0ff, c2: 0x5f645e, a: 0xffffff, wings: true, spikes: true, size: 1.3 })],
  }),
  S('dv_dig', 'Deep Dig', 'normal', 'common', {
    ...dv(), text: 'Look at the top 5 cards of your deck; add 1 of them to your hand and send the rest to the grave.',
    fx: [cast(function* (c) { yield* c.excavate(5, {}, { rest: 'grave' }); }, { cond: (c) => c.deck(c.me).length >= 5 })],
    art: ['icon', { i: 'shovel', c: 0x8f958c, c2: 0x5a4030, a: 0x7cf0ff }],
  }),
  S('dv_mine', 'Crystal Mine', 'terrain', 'rare', {
    ...dv(), theme: 'quarry', text: 'Stone units gain 200 ATK and 500 HP.\nOnce per turn (Act): Send the top card of your deck to the grave; if it was a Stone unit, draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].el === 'stone' ? { atk: 200, hp: 500 } : null)),
      act(function* (c) { const [u] = yield* c.mill(1); if (u != null && c.is(u, STONE)) yield* c.draw(1); }, { once: true, cond: (c) => c.deck(c.me).length > 2 }),
    ],
    art: ['icon', { i: 'crystal', c: 0x7cf0ff, c2: 0x5f645e, a: 0xffffff }],
  }),
  T('dv_cavein', 'Cave-In', 'normal', 'common', {
    ...dv(), text: 'When an opponent\'s unit declares an attack: negate the attack; look at the top 3 cards of your deck, add 1 Stone unit among them to your hand and put the rest on the bottom, then deal 300 damage to your opponent for each Stone unit you saw.',
    fx: [cast(function* (c) {
      c.negateAttack(false);
      const n = c.deck(c.me).slice(-3).filter((u) => c.is(u, STONE)).length;
      yield* c.excavate(3, STONE);
      if (n) yield* c.damage(c.opp, 300 * n);
    }, { when: 'attack' })],
    art: ['icon', { i: 'rocks', c: 0x8f958c, c2: 0x5f645e, a: 0x7cf0ff }],
  }),
  M('dv_lord', 'Delver Crystal Lord', 'stone', 'Golem', 8, 3000, 7000, 'legendary', { min: 2, some: (d) => d.el === 'stone' }, {
    ...dv(), limit: 1, text: 'Stack: 2 or more units, including a Stone unit, with Tiers totalling 8.\nArrive: Look at the top 5 cards of your deck; summon up to 2 Tier 4 or lower Stone units among them. Put the rest on the bottom.',
    fx: [arrive(function* (c) { yield* c.excavate(5, { ...STONE, maxTier: 4, mono: false }, { to: 'summon', count: 2 }); }, { cond: (c) => c.free(c.me) > 0 && c.deck(c.me).length > 0 })],
    art: ['golem', pal('stone', { c: 0x7cf0ff, c2: 0x3b4252, a: 0xffffff, crystals: true, crown: true, size: 1.45 })],
  }),
  B('dv_geomancer', 'Delver Geomancer', 'stone', 'Mage', 6, 2400, 5000, 'rare', [STONE, STONE], '2 Stone units', {
    ...dv(), text: 'Bond: 2 Stone units.\nAct (once per turn): Look at the top 3 cards of your deck; add 1 of them to your hand. Put the rest on the bottom.',
    fx: [act(function* (c) { yield* c.excavate(3, {}); }, { once: true, cond: (c) => c.deck(c.me).length > 0 })],
    art: ['mage', pal('stone', { c: 0x8f958c, c2: 0x7cf0ff, hat: 'hood', staff: true, size: 1.15 })],
  }),
  B('dv_titan', 'Delver Titan of the Deep', 'stone', 'Golem', 9, 3200, 8000, 'epic', [{ arch: 'delver' }, STONE, STONE], '1 Delver unit + 2 Stone units', {
    ...dv(), kw: ['guard', 'sturdy'], text: 'Bond: 1 Delver unit + 2 Stone units.\nGuard. Sturdy.\nArrive: Look at the top 5 cards of your deck and put them on the bottom; destroy cards your opponent controls, up to the number of Stone units among them (at most 2).',
    fx: [arrive(function* (c) {
      const n = Math.min(2, c.deck(c.me).slice(-5).filter((u) => c.is(u, STONE)).length);
      yield* c.excavate(5, { fn: () => false });
      if (!n) return;
      const opts = [...c.units(c.opp), ...c.backs(c.opp)];
      if (opts.length) yield* c.destroy(yield* c.choose(opts, { kind: 'target', count: n, min: 1, ai: 'high', prompt: `Destroy up to ${n} of your opponent's cards` }));
    }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['golem', pal('stone', { c: 0x3b4252, c2: 0x7cf0ff, a: 0xffe066, crystals: true, horns: true, size: 1.5 })],
  }),

  // ================================================================ THRONEBORN (Stone monarchs and vassals)
  U('tb_vassal', 'Throne Vassal', 'stone', 'Warrior', 1, 800, 1000, 'common', {
    ...tb(), value: 0.4, text: 'Fall: If this card was offered, draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { cond: (c) => c.extra.reason === 'offer' })],
    art: ['knight', pal('stone', { c: 0x9aa3b5, c2: 0x6e4a28, c3: 0xf2d0b0, weapon: 'spear', size: 0.6 })],
  }),
  U('tb_herald', 'Throne Herald', 'stone', 'Warrior', 3, 1200, 2000, 'common', {
    ...tb(), value: 0.3, text: 'Arrive: Add 1 Tier 5 or higher Throneborn unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'throne', minTier: 5, mono: false }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'throne', minTier: 5, mono: false }).length > 0 })],
    art: ['knight', pal('stone', { c: 0xd9a03c, c2: 0x6e4a28, c3: 0xf2d0b0, banner: true, size: 0.8 })],
  }),
  U('tb_gales', 'Monarch of Gales', 'volt', 'Warrior', 6, 2400, 5000, 'rare', {
    ...tb(), text: 'Arrive: If this was Normal Summoned with an offering, return up to 2 cards your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: { side: 'opp', zone: 'field', count: 2, min: 1 }, cond: offered })],
    art: ['knight', pal('volt', { c: 0x2b2f3a, c2: 0xd8ff3a, weapon: 'staff', helm: 'crown', cape: 0x3b4a1a, size: 1.2 })],
  }),
  U('tb_shadow', 'Monarch of Shadow', 'umbra', 'Fiend', 6, 2400, 5000, 'rare', {
    ...tb(), text: 'Arrive: If this was Normal Summoned with an offering, banish 1 card on the field; if it was an Umbra card, deal 1000 damage to your opponent.',
    fx: [arrive(function* (c) {
      const u = c.target;
      if (u == null) return;
      const umbra = c.d(u).el === 'umbra';
      yield* c.banish(u);
      if (umbra) yield* c.damage(c.opp, 1000);
    }, { target: { side: 'opp', zone: 'field' }, cond: offered })],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0x9b4dff, weapon: 'staff', helm: 'crown', cape: 0x15101f, size: 1.2 })],
  }),
  U('tb_frost', 'Monarch of Frost', 'frost', 'Warrior', 6, 2400, 5000, 'rare', {
    ...tb(), text: 'Arrive: If this was Normal Summoned with an offering, destroy up to 2 Spell or Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back', count: 2, min: 1 }, cond: offered })],
    art: ['knight', pal('frost', { c: 0xdff4ff, c2: 0x5fa8cf, weapon: 'staff', helm: 'crown', cape: 0x7fe9ff, size: 1.2 })],
  }),
  U('tb_guard', 'Throne Guard', 'stone', 'Warrior', 2, 1000, 1500, 'rare', {
    ...tb(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand.\nFall: If this card was offered, add 1 Tier 5 or higher Throneborn unit from your deck to your hand.',
    fx: [
      ambush('summon', function* (c) { yield* c.summon(c.uid); }, { cond: canSelf }),
      fall(function* (c) { yield* c.search(UF('throne', { minTier: 5 })); }, { cond: (c) => c.extra.reason === 'offer' && c.deck(c.me, UF('throne', { minTier: 5 })).length > 0 }),
    ],
    art: ['knight', pal('stone', { c: 0x9aa3b5, c2: 0xd9a03c, c3: 0xf2d0b0, weapon: 'spear', shield: true, helm: 'visor', size: 0.7 })],
  }),
  U('tb_decree', 'Throne Decree Owl', 'stone', 'Bird', 3, 0, 2500, 'epic', {
    ...tb(), limit: 1, text: 'Flash: When your opponent summons a unit: send it to the grave, then summon 1 Tier 5 or higher unit from your hand.',
    fx: [flash('summon', function* (c) {
      const u = summoned(c);
      if (live(c, u)) yield* c.toGrave(u);
      yield* c.summonFrom('hand', { kind: 'unit', minTier: 5, mono: false });
    }, { cond: (c) => live(c, summoned(c)) && c.atk(summoned(c)) >= 1800 })],
    art: ['bird', pal('stone', { c: 0xd9a03c, c2: 0x6e4a28, kind: 'owl', crown: true, size: 0.7 })],
  }),
  S('tb_stormforth', 'Stormforth Decree', 'normal', 'epic', {
    ...tb(), text: 'Send 1 unit your opponent controls to the grave, then summon 1 Tier 5 or higher Throneborn unit from your hand.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.toGrave(c.target); yield* c.summonFrom('hand', { arch: 'throne', minTier: 5, mono: false }); }, {
      target: oppUnit(), cond: (c) => c.hand(c.me, { arch: 'throne', minTier: 5, mono: false }).length > 0,
    })],
    art: ['icon', { i: 'crown', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffffff }],
  }),
  S('tb_palace', 'Throne Palace', 'terrain', 'rare', {
    ...tb(), theme: 'temple', text: 'Throneborn units gain 300 ATK.\nYou need 1 fewer offering to Normal Summon Throneborn units.',
    easyOffer: (s, src, { p, d }) => p === src.side && d.arch === 'throne',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'throne') ? { atk: 300 } : null))],
    art: ['icon', { i: 'temple', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  T('tb_return', 'Return of the Monarchs', 'normal', 'rare', {
    ...tb(), text: 'Summon 1 Tier 5 or higher Throneborn unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', { arch: 'throne', minTier: 5, mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { arch: 'throne', minTier: 5, mono: false }) })],
    art: ['icon', { i: 'crown', c: 0x9b4dff, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  B('tb_emperor', 'Monarch Emperor', 'stone', 'Warrior', 10, 3500, 8000, 'legendary', [{ kind: 'unit', minTier: 5 }, { kind: 'unit', minTier: 5 }], '2 Tier 5 or higher units', {
    ...tb(), limit: 1, text: 'Bond: 2 Tier 5 or higher units.\nArrive: Destroy up to 3 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field', count: 3, min: 1 } })],
    art: ['knight', pal('stone', { c: 0xd9a03c, c2: 0x2b2f3a, weapon: 'sword', helm: 'crown', cape: 0x8c2a1f, wings: true, size: 1.5 })],
  }),
  M('tb_knight', 'Throne Knight', 'stone', 'Warrior', 7, 2700, 5500, 'rare', { min: 2, some: (d) => d.arch === 'throne' }, {
    ...tb(), text: 'Stack: 2 or more units, including a Throneborn unit, with Tiers totalling 7.\nFall: Add 1 Tier 5 or higher Throneborn unit from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'throne', minTier: 5, mono: false }); }, { cond: (c) => c.deck(c.me, { arch: 'throne', minTier: 5, mono: false }).length > 0 })],
    art: ['knight', pal('stone', { c: 0x9aa3b5, c2: 0xd9a03c, weapon: 'sword', shield: true, helm: 'plume', size: 1.25 })],
  }),
  B('tb_regent', 'Throne Regent', 'stone', 'Warrior', 5, 2200, 4000, 'rare', [{ arch: 'throne' }, { kind: 'unit' }], '1 Throneborn unit + 1 unit', {
    ...tb(), text: 'Bond: 1 Throneborn unit + 1 unit.\nYou need 1 fewer offering to Normal Summon units.',
    easyOffer: (s, src, { p }) => p === src.side,
    art: ['knight', pal('stone', { c: 0xd9a03c, c2: 0x9aa3b5, weapon: 'staff', helm: 'crown', size: 1.1 })],
  }),

  // ================================================================ MAGNETRON (Stone magnet warriors)
  U('mt_alpha', 'Magnetron Alpha', 'stone', 'Machine', 4, 1400, 3500, 'common', {
    ...mt(), text: 'Arrive: Summon 1 Tier 4 or lower Magnetron unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', { arch: 'magnetron', maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { arch: 'magnetron', maxTier: 4, mono: false }) })],
    art: ['bot', pal('stone', { c: 0xd8432f, c2: 0x5f645e, type: 'mech', size: 0.9 })],
  }),
  U('mt_beta', 'Magnetron Beta', 'stone', 'Machine', 4, 1700, 2500, 'common', {
    ...mt(), text: 'Arrive: Add 1 Magnetron unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'magnetron', kind: 'unit', mono: false, notId: 'mt_beta' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'magnetron', kind: 'unit', mono: false, notId: 'mt_beta' }).length > 0 })],
    art: ['bot', pal('stone', { c: 0x2f7fd8, c2: 0x5f645e, type: 'mech', size: 0.9 })],
  }),
  U('mt_gamma', 'Magnetron Gamma', 'stone', 'Machine', 4, 1500, 3000, 'common', {
    ...mt(), text: 'Fall: Summon 1 Magnetron unit from your deck, except Magnetron Gamma.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', { arch: 'magnetron', mono: false, notId: 'mt_gamma' }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { arch: 'magnetron', mono: false, notId: 'mt_gamma' }) })],
    art: ['bot', pal('stone', { c: 0xffe066, c2: 0x5f645e, type: 'mech', size: 0.9 })],
  }),
  U('mt_gongen', 'Superheavy Gongen', 'stone', 'Machine', 5, 1000, 7500, 'rare', {
    ...mt(), text: 'While there are no Spells or Traps in your grave, this card gains ATK equal to 20% of its HP.',
    fx: [aura((s, src, t) => {
      if (!self(src, t) || !noSpellsInGrave(s, src.side)) return null;
      const hp = CARDS[t.id].hp - (t.dmg || 0);
      return { atk: Math.floor(Math.max(0, hp) / 5) };
    })],
    art: ['knight', pal('stone', { c: 0x8c2a1f, c2: 0x2b2f3a, weapon: 'axe', helm: 'horns', shield: true, size: 1.1 })],
  }),
  U('mt_repulsor', 'Magnetron Repulsor', 'stone', 'Machine', 2, 500, 1500, 'rare', {
    ...mt(), text: 'Ambush: When your opponent activates a card or effect that targets a Magnetron unit you control: summon this card from your hand, then negate that effect.',
    fx: [ambush('activate', function* (c) { if (yield* c.summon(c.uid)) c.negateLink(c.eventLink()); }, {
      cond: (c) => { const a = activation(c); return canSelf(c) && !!a && a.link.targets.some(([u]) => live(c, u) && c.sideOf(u) === c.me && c.d(u).arch === 'magnetron'); },
    })],
    art: ['bot', pal('stone', { c: 0x9aa3b5, c2: 0xd8432f, type: 'coil', size: 0.6 })],
  }),
  U('mt_ironclad', 'Magnetron Ironclad Imp', 'stone', 'Imp', 2, 800, 2000, 'rare', {
    ...mt(), text: 'Flash: When an opponent\'s unit attacks a Magnetron unit you control: destroy the attacker.',
    fx: [flash('attack', function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); }, {
      cond: (c) => { const d = attacked(c); return live(c, d) && c.sideOf(d) === c.me && c.d(d).arch === 'magnetron'; },
    })],
    art: ['imp', pal('stone', { c: 0x5f645e, c2: 0xd8432f, size: 0.6 })],
  }),
  U('mt_assault', 'Assault Core', 'stone', 'Machine', 6, 2300, 4500, 'epic', {
    ...mt(), text: 'Arrive: If you control 2 or more other Magnetron units, destroy 1 card on the field.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' }, cond: (c) => c.units(c.me, { arch: 'magnetron', not: c.uid }).length >= 2 })],
    art: ['bot', pal('stone', { c: 0x2b2f3a, c2: 0xffe066, type: 'mech', charge: true, size: 1.15 })],
  }),
  S('mt_link', 'Magnet Link', 'normal', 'common', {
    ...mt(), text: 'Bond Summon 1 Magnetron Forge unit, using units from your field and/or grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'magnetron' } }); }, { cond: (c) => c.canBondFromForge(true, false, { arch: 'magnetron' }) })],
    art: ['icon', { i: 'chain', c: 0xd8432f, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  S('mt_field', 'Polarity Field', 'terrain', 'rare', {
    ...mt(), theme: 'foundry', text: 'Magnetron units gain 300 ATK.\nOnce per turn (Act): Return 1 Magnetron Forge unit you control to the Forge, then summon the units used to summon it from your grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'magnetron') ? { atk: 300 } : null)),
      act(function* (c) {
        const u = c.target;
        if (!live(c, u)) return;
        const mats = c.mats(u);
        yield* c.bounce(u);
        for (const m of mats) if (c.zone(m) === 'grave' && c.canSummon(m)) yield* c.summon(m);
      }, { once: true, target: myUnit({ filter: { arch: 'magnetron', mono: true } }) }),
    ],
    art: ['icon', { i: 'orbit', c: 0xd8432f, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  T('mt_reverse', 'Reverse Polarity', 'normal', 'rare', {
    ...mt(), text: 'When an opponent\'s unit declares an attack: negate the attack, then return 1 Magnetron Forge unit you control to the Forge and summon the units used to summon it from your grave.',
    fx: [cast(function* (c) {
      c.negateAttack(false);
      const u = c.target;
      if (!live(c, u)) return;
      const mats = c.mats(u);
      yield* c.bounce(u);
      for (const m of mats) if (c.zone(m) === 'grave' && c.canSummon(m)) yield* c.summon(m);
    }, { when: 'attack', target: myUnit({ filter: { arch: 'magnetron', mono: true } }) })],
    art: ['icon', { i: 'loop', c: 0x2f7fd8, c2: 0xd8432f, a: 0xffffff }],
  }),
  B('mt_valkyrion', 'Magnetron Valkyrion', 'stone', 'Machine', 8, 3500, 7000, 'legendary', [{ fn: (s, u, card, d) => d.id === 'mt_alpha' }, { fn: (s, u, card, d) => d.id === 'mt_beta' }, { fn: (s, u, card, d) => d.id === 'mt_gamma' }], 'Magnetron Alpha + Magnetron Beta + Magnetron Gamma', {
    ...mt(), limit: 1, text: 'Bond: Magnetron Alpha + Magnetron Beta + Magnetron Gamma.\nAct (once per turn): Destroy 1 card on the field.\nFall: Summon the units used to summon this card from your grave.',
    fx: [
      act(function* (c) { yield* c.destroy(c.targets); }, { once: true, target: { side: 'opp', zone: 'field' } }),
      fall(function* (c) { for (const m of c.mats(c.uid)) if (c.zone(m) === 'grave' && c.canSummon(m)) yield* c.summon(m); }, { cond: (c) => c.mats(c.uid).some((m) => c.zone(m) === 'grave') }),
    ],
    art: ['knight', pal('stone', { c: 0xffe066, c2: 0xd8432f, c3: 0x2f7fd8, weapon: 'sword', helm: 'crown', wings: true, size: 1.45 })],
  }),
  B('mt_berserkion', 'Magnetron Berserkion', 'stone', 'Machine', 7, 2800, 6000, 'epic', [{ arch: 'magnetron' }, { arch: 'magnetron' }], '2 Magnetron units', {
    ...mt(), text: 'Bond: 2 Magnetron units.\nFall: Summon the units used to summon this card from your grave.',
    fx: [fall(function* (c) { for (const m of c.mats(c.uid)) if (c.zone(m) === 'grave' && c.canSummon(m)) yield* c.summon(m); }, { cond: (c) => c.mats(c.uid).some((m) => c.zone(m) === 'grave') })],
    art: ['bot', pal('stone', { c: 0x2f7fd8, c2: 0xd8432f, type: 'mech', crown: true, size: 1.3 })],
  }),
  M('mt_daihachi', 'Superheavy Daihachi', 'stone', 'Machine', 8, 2000, 12000, 'epic', { min: 2, some: (d) => d.arch === 'magnetron' }, {
    ...mt(), kw: ['guard'], text: 'Stack: 2 or more units, including a Magnetron unit, with Tiers totalling 8.\nGuard.\nWhile there are no Spells or Traps in your grave, this card gains ATK equal to 30% of its HP.',
    fx: [aura((s, src, t) => {
      if (!self(src, t) || !noSpellsInGrave(s, src.side)) return null;
      const hp = CARDS[t.id].hp - (t.dmg || 0);
      return { atk: Math.floor(Math.max(0, hp) * 0.3) };
    })],
    art: ['knight', pal('stone', { c: 0x2b2f3a, c2: 0x8c2a1f, weapon: 'axe', helm: 'horns', shield: true, size: 1.4 })],
  }),
];

export const MD_B_SET = LIST.map((c) => ({ set: 'md', ...c }));

export const ARCHES_B = {
  thornwood: { name: 'Thornwood', el: 'grove', blurb: 'Forest elves fed by the Spells and Traps they send to the grave.' },
  plumewild: { name: 'Plumewild', el: 'grove', blurb: 'Winged beasts that thrive on Normal Summons and fly back out of the grave.' },
  primal: { name: 'Primal', el: 'grove', blurb: 'Plain units with no effects at all, made mighty by their tribe.' },
  delver: { name: 'Delvers', el: 'stone', blurb: 'Rock miners who dig through the top of the deck for treasure.' },
  throne: { name: 'Throneborn', el: 'stone', blurb: 'Monarchs whose Arrive effects need an offering, and the vassals they offer.' },
  magnetron: { name: 'Magnetron', el: 'stone', blurb: 'Magnet warriors that combine into one giant and split apart again.' },
};

const N = (id, n) => [id, n];
export const DECKS_B = {
  thornwood: {
    name: 'Thornwood Grove', mascot: 'th_queen', blurb: 'Every Spell and Trap you send to the grave feeds the forest.',
    main: [N('th_wayfinder', 3), N('th_sprite', 3), N('th_warden', 3), N('th_naturia', 2), N('th_bramble', 2), N('th_seedwhisper', 3), N('th_queen', 2), N('th_hollow', 2), N('th_blossom', 3), N('th_snare', 3), N('g_fox', 3), N('n_secondwind', 3), N('n_sinkhole', 2), N('n_stonewall', 1), N('ht_terrainwisp', 2), N('ht_wardmoth', 3)],
    forge: [N('th_ancient', 2), N('th_thornwyrm', 1), N('th_elder', 1), N('n_construct', 1)],
    master: { name: 'Thornwood Eternal', extra: [N('ht_ashwisp', 1), N('ht_spelleater', 1)] },
  },
  plumewild: {
    name: 'Plumewild Flock', mascot: 'pw_empen', blurb: 'Normal Summon your flock, then fly the fallen back out of the grave.',
    main: [N('pw_robin', 3), N('pw_egret', 3), N('pw_kitt', 3), N('pw_nervall', 3), N('pw_hush', 2), N('pw_lark', 3), N('pw_empen', 1), N('pw_skies', 2), N('pw_migration', 3), N('pw_roost', 3), N('g_fox', 3), N('ht_monkey', 2), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_fox', 2), N('ht_hare', 2)],
    forge: [N('pw_ferrijit', 2), N('pw_shuraig', 1), N('pw_dancer', 1), N('n_construct', 1)],
    master: { name: 'Plumewild Great Wing', extra: [N('ht_owl', 1), N('ht_grudgeimp', 1)] },
  },
  primal: {
    name: 'Primal Tribe', mascot: 'pr_mammoth', blurb: 'No effects, no tricks: just big units made bigger by their tribe.',
    main: [N('pr_hunter', 3), N('pr_mammoth', 3), N('pr_raptor', 3), N('pr_shaman', 3), N('pr_drummer', 3), N('pr_lookout', 3), N('pr_hide', 2), N('pr_call', 3), N('pr_age', 2), N('pr_stampede', 3), N('n_squire', 3), N('n_wyrmling', 3), N('n_sinkhole', 2), N('n_secondwind', 2), N('ht_fluff', 2)],
    forge: [N('pr_titan', 2), N('pr_overlord', 1), N('pr_beastmaster', 1), N('n_construct', 1)],
    master: { name: 'Primal Overlords', extra: [N('ht_hushmoth', 1), N('ht_ashwisp', 1)] },
  },
  delver: {
    name: 'Delver Expedition', mascot: 'dv_dragite', blurb: 'Dig through the top of your deck, and find a summon in every pile of rock.',
    main: [N('dv_seeker', 3), N('dv_analyzer', 3), N('dv_laputite', 3), N('dv_tortoise', 3), N('dv_mole', 2), N('dv_geodeimp', 2), N('dv_dragite', 2), N('dv_dig', 3), N('dv_mine', 2), N('dv_cavein', 3), N('s_pebble', 3), N('n_sentinel', 3), N('n_sinkhole', 2), N('n_secondwind', 2), N('ht_echobreaker', 2), N('ht_mole', 2)],
    forge: [N('dv_lord', 1), N('dv_geomancer', 2), N('dv_titan', 1), N('n_construct', 1)],
    master: { name: 'Delver Deep Core', extra: [N('ht_ashwisp', 1), N('ht_shieldbeetle', 1)] },
  },
  throne: {
    name: 'Throneborn Court', mascot: 'tb_gales', blurb: 'Offer your vassals and crown a Monarch: their Arrive effects need the offering.',
    main: [N('tb_vassal', 3), N('tb_herald', 3), N('tb_gales', 3), N('tb_shadow', 3), N('tb_frost', 3), N('tb_guard', 3), N('tb_decree', 1), N('tb_stormforth', 2), N('tb_palace', 2), N('tb_return', 3), N('n_cubling', 3), N('s_pebble', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_fox', 3)],
    forge: [N('tb_emperor', 1), N('tb_knight', 2), N('tb_regent', 1), N('n_construct', 1)],
    master: { name: 'Throneborn Empire', extra: [N('ht_mole', 1), N('ht_bell', 1)] },
  },
  magnetron: {
    name: 'Magnetron Assembly', mascot: 'mt_alpha', blurb: 'Combine your magnet warriors into one giant, and split them apart when it falls.',
    main: [N('mt_alpha', 3), N('mt_beta', 3), N('mt_gamma', 3), N('mt_gongen', 2), N('mt_repulsor', 2), N('mt_ironclad', 3), N('mt_assault', 2), N('mt_link', 3), N('mt_field', 2), N('mt_reverse', 3), N('gw_cog', 3), N('n_sentinel', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_retort', 3)],
    forge: [N('mt_valkyrion', 1), N('mt_berserkion', 2), N('mt_daihachi', 1), N('n_construct', 1)],
    master: { name: 'Magnetron Valkyrie Corps', extra: [N('ht_ashwisp', 1), N('ht_coil', 1)] },
  },
};

const L = (name, title, deck, level, crystals, cards, blurb) => ({ name, title, deck, level, crystals, cards, blurb });
export const SOLO_B = {
  thornwood: { name: 'The Silvan Hollow', mascot: 'th_elder', stages: [
    L('Fern', 'Trail Scout', 'starter', 'easy', 120, ['th_wayfinder'], 'Fern knows every path in the hollow, and a few that move.'),
    L('Rowan', 'Thorn Warden', 'starter', 'normal', 160, ['th_warden'], 'Rowan guards the old trees. The trees guard Rowan.'),
    L('Sylvie', 'Dryad Queen', 'master', 'normal', 220, ['th_queen'], 'When Sylvie sings, the whole forest grows a little.'),
    L('The Elder', 'Oldest Tree', 'master', 'hard', 400, ['th_elder'], 'It has watched over the hollow since the first seed fell.'),
  ] },
  plumewild: { name: 'The Feathered Cliffs', mascot: 'pw_empen', stages: [
    L('Pip', 'Fledgling', 'starter', 'easy', 120, ['pw_robin'], 'Pip has not flown yet. Pip has jumped, though. A lot.'),
    L('Kestra', 'Tri-Plume Scout', 'starter', 'normal', 160, ['pw_nervall'], 'Kestra leads the flock on raids along the cliff tops.'),
    L('Shura', 'Plume Chief', 'master', 'normal', 220, ['pw_shuraig'], 'The chief of the cliff tribes, crowned in storm feathers.'),
    L('Empen', 'The Great Wing', 'master', 'hard', 400, ['pw_empen'], 'When the Great Wing passes, the sky goes dark for an hour.'),
  ] },
  primal: { name: 'The First Valley', mascot: 'pr_overlord', stages: [
    L('Ug', 'Young Hunter', 'starter', 'easy', 120, ['pr_raptor'], 'Ug has one spear and absolutely no plan.'),
    L('Mara', 'Drum Keeper', 'starter', 'normal', 160, ['pr_drummer'], 'When Mara drums, the whole tribe hits harder.'),
    L('Grok', 'Beastmaster', 'master', 'normal', 220, ['pr_beastmaster'], 'Grok rides a mammoth. Nobody tells Grok what to do.'),
    L('Ancestor', 'Primal Overlord', 'master', 'hard', 400, ['pr_overlord'], 'The first chief of the valley. No effects. No mercy.'),
  ] },
  delver: { name: 'The Crystal Mines', mascot: 'dv_lord', stages: [
    L('Nugget', 'Mine Apprentice', 'starter', 'easy', 120, ['dv_analyzer'], 'Nugget has found a lot of rocks. Some were crystals.'),
    L('Gemma', 'Prospector', 'starter', 'normal', 160, ['dv_seeker'], 'Gemma can smell a crystal vein through a mile of stone.'),
    L('Basalt', 'Geomancer', 'master', 'normal', 220, ['dv_geomancer'], 'He talks to the mountain. The mountain owes him favours.'),
    L('The Crystal Lord', 'Heart of the Mine', 'master', 'hard', 400, ['dv_lord'], 'At the bottom of the deepest shaft, something glitters back.'),
  ] },
  throne: { name: 'The Royal Court', mascot: 'tb_emperor', stages: [
    L('Tomas', 'Page', 'starter', 'easy', 120, ['tb_vassal'], 'Tomas carries the royal cushions. Very carefully.'),
    L('Lady Wren', 'Herald', 'starter', 'normal', 160, ['tb_herald'], 'She announces every monarch, and remembers every slight.'),
    L('Mobius', 'Monarch of Frost', 'master', 'normal', 220, ['tb_frost'], 'His court is cold, quiet and absolutely loyal.'),
    L('Erebus', 'Monarch Emperor', 'master', 'hard', 400, ['tb_emperor'], 'Every monarch kneels to the Emperor. Every one.'),
  ] },
  magnetron: { name: 'The Magnet Works', mascot: 'mt_valkyrion', stages: [
    L('Volta', 'Test Pilot', 'starter', 'easy', 120, ['mt_gamma'], 'Volta has crashed every prototype. She is still smiling.'),
    L('Ferro', 'Assembly Chief', 'starter', 'normal', 160, ['mt_alpha'], 'Ferro can put a giant together in under a minute.'),
    L('Gongen', 'Superheavy Samurai', 'master', 'normal', 220, ['mt_daihachi'], 'He has never moved backwards. Not once.'),
    L('Valkyrion', 'The Combined One', 'master', 'hard', 400, ['mt_valkyrion'], 'Three warriors, one will, and a very strong pull.'),
  ] },
};
