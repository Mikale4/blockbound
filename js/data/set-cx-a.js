// Combo expansion, part A: two new archetypes and a first-turn kill, plus new Sealed One support.
//   Feintblade    duelists who go first and are paid back whenever you answer them with a Flash or Ambush
//   Eclipse       umbra monks who banish themselves and walk back out; against Forge units they eat the Forge
//   Crimson Mint  pay LP to mint Bond units straight from the Forge, then melt them down for damage
//   Sealed One    a spell-chaining draw engine that assembles the five Sealed pieces on the first turn
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, handAct, quick, canSelf, self, mineUp, isArch, unitUp,
  oppField, U, M, B, S, T, vanish, riposte, kindle, strike, activation, wasRiposted, summonSelf, MENTIONS, backAct,
} from './cardkit.js';
import { A, live, UF, backSlot, setTrap, arriveSearch, fallSearch, arriveSummon, onSummon, buildDecks, buildSolo } from './nxkit.js';

const fb = A('feint'), ec = A('eclipse'), cm = A('mint'), se = A('sealed');

// ================================================================ Feintblade helpers
// The Flash or Ambush that a Riposte answers (it is on the chain, not resolved yet).
const theirLink = (c) => (c.extra.linkIndex != null ? c.s.chain[c.extra.linkIndex] || null : null);
const isHandTrap = (a) => !!a && (a.fx.kind === 'flash' || a.fx.kind === 'ambush');
const oppCards = (c) => [...c.units(c.opp), ...c.backs(c.opp)];
function* destroyOne(c) {
  const [t] = yield* c.choose(oppCards(c), { kind: 'pick', ai: 'high', prompt: 'Destroy 1 card your opponent controls' });
  if (t != null) yield* c.destroy(t);
}

// ================================================================ Eclipse helpers
// Eclipse: "when this card is banished". While the opponent controls a Forge unit, the effect is
// replaced: look at their Forge and banish 1 card from it instead.
const oppForgeUp = (c) => c.units(c.opp).some((u) => c.d(u).mono);
const eclipse = (run, o = {}) => vanish(function* (c) {
  if (oppForgeUp(c)) {
    const f = c.s.players[c.opp].forge.slice();
    const [u] = yield* c.choose(f, { kind: 'pick', ai: (s, x) => CARDS[s.cards[x].id].atk + CARDS[s.cards[x].id].hp / 4, prompt: 'Banish 1 card from your opponent\'s Forge' });
    if (u != null) yield* c.banish(u);
    return;
  }
  yield* run(c);
}, { nameOnce: true, ...o, cond: (c) => (oppForgeUp(c) ? c.s.players[c.opp].forge.length > 0 : !o.cond || o.cond(c)) });
const ECLIPSE_NOTE = '(While your opponent controls a Forge unit, each Eclipse effect instead banishes 1 card of your choice from their Forge.)';
const ECU = UF('eclipse');
const banishOwn = (zones, f = { arch: 'eclipse' }, prompt = 'Banish 1 Eclipse card') => function* (c) { return yield* c.banishFrom(zones, f, { prompt, ai: 'best' }); };

// ================================================================ Crimson Mint helpers
// A Bond unit Minted by Mintmaster or Counterfeit Mint: summoned straight from the Forge, no materials.
const MINTABLE = { arch: 'mint', mono: true, maxTier: 6 };
const minted = (c) => c.units(c.me).filter((u) => c.s.cards[u].flags.minted);
function* mint(c) {
  const m = yield* c.forgeSummon(MINTABLE, { prompt: 'Mint 1 Mint Bond unit (Tier 6 or lower) from your Forge' });
  if (m != null && c.s.cards[m]) c.flag(m, 'minted', true);
  return m;
}

// ================================================================ Sealed One helpers
const PIECE = { fn: (s, u, card, d) => !!d.piece };
const RELIC = { fn: (s, u, card, d) => !!d.relic };
const piecesIn = (c, zone) => (zone === 'back' ? c.backs(c.me) : c.hand(c.me)).filter((u) => c.d(u).piece);
const pieceNames = (list, c) => new Set(list.map((u) => c.d(u).id)).size;
// Relic: Hand Act puts it face-up in the back row; Back Act pays 2000 LP to summon it from there.
const relicFx = () => [
  handAct(function* (c) { yield* c.toBack(c.uid); }, { cond: (c) => c.freeBack(c.me) > 0 }),
  backAct(function* (c) { yield* c.summon(c.uid); }, { cost: { lp: 2000 }, cond: (c) => canSelf(c) }),
];
const RELIC_TEXT = 'Relic: Hand Act: put this card face-up in your back row. Back Act: Pay 2000 LP; summon this card from your back row.';
// A Flash or Ambush that would stop you drawing or adding cards: its own text says so, or it answers
// a card of yours that draws or adds cards from the deck.
const stopsDraws = (c) => {
  const l = theirLink(c);
  if (!l) return false;
  if (/\bdraws?\b|\badd(s|ing)?\b[^.\n]*\bdeck\b|\bfrom (your|their|the) deck\b/i.test(CARDS[l.id].text || '')) return true;
  const prev = c.s.chain[c.extra.linkIndex - 1];
  const t = prev && prev.player === c.me ? CARDS[prev.id].text || '' : '';
  return MENTIONS.draw.test(t) || MENTIONS.search.test(t);
};
const ARCHIVE = { fn: (s, u, card, d) => d.id === 'se_archive' };

const LIST = [
  // ================================================================ FEINTBLADE (Volt duelists)
  U('fb_novice', 'Feintblade Novice', 'volt', 'Warrior', 4, 1600, 2600, 'common', {
    ...fb(), text: 'Arrive: Add 1 Feintblade card from your deck to your hand. Once per turn by name.\nRiposte (from your hand): Summon this card. Once per turn by name.',
    fx: [arriveSearch({ arch: 'feint', notId: 'fb_novice' }), riposte(summonSelf(), { nameOnce: true, cond: (c) => c.extra.rzone === 'hand' && canSelf(c) })],
    art: ['knight', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, weapon: 'sword', helm: 'visor', size: 0.9 })],
  }),
  U('fb_parry', 'Feintblade Parrier', 'volt', 'Warrior', 3, 1200, 2200, 'common', {
    ...fb(), text: 'Arrive: Set 1 Feintblade Trap from your deck in your back row. Once per turn by name.\nRiposte (on the field or in your grave): Draw 1 card. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'feint' }); }, { nameOnce: true, cond: (c) => backSlot(c) && c.deck(c.me, { arch: 'feint', kind: 'trap' }).length > 0 }),
      riposte(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.rzone === 'unit' || c.extra.rzone === 'grave' }),
    ],
    art: ['knight', pal('volt', { c: 0xf6ffc0, c2: 0x3b4a1a, weapon: 'sword', shield: true, size: 0.85 })],
  }),
  U('fb_lunge', 'Feintblade Lunger', 'volt', 'Warrior', 4, 1800, 2000, 'rare', {
    ...fb(), noNormal: true, text: 'It cannot be Normal Summoned.\nHand Act: If you control a Feintblade unit, summon this card. Once per turn by name.\nArrive: Summon 1 Tier 3 or lower Feintblade unit from your deck. Once per turn by name.',
    fx: [
      handAct(summonSelf(), { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, { arch: 'feint' }).length > 0 }),
      arriveSummon('deck', UF('feint', { maxTier: 3 })),
    ],
    art: ['knight', pal('volt', { c: 0xd8ff3a, c2: 0x1d2410, weapon: 'spear', helm: 'plume' })],
  }),
  U('fb_squire', 'Feintblade Squire', 'volt', 'Warrior', 3, 1000, 2000, 'common', {
    ...fb(), text: 'Fall: Add 1 Feintblade Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [fallSearch({ arch: 'feint', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['knight', pal('volt', { c: 0xc9c3b5, c2: 0xd8ff3a, weapon: 'staff', size: 0.8 })],
  }),
  U('fb_riposter', 'Feintblade Riposter', 'volt', 'Warrior', 5, 2200, 3500, 'rare', {
    ...fb(), text: 'Riposte (from your hand or grave): Summon this card, then destroy 1 card your opponent controls. Once per turn by name.',
    fx: [riposte(function* (c) { if (yield* c.summon(c.uid)) yield* destroyOne(c); }, { nameOnce: true, cond: (c) => (c.extra.rzone === 'hand' || c.extra.rzone === 'grave') && canSelf(c) })],
    art: ['knight', pal('volt', { c: 0x1d2410, c2: 0xd8ff3a, weapon: 'sword', helm: 'visor', cape: 0xd8ff3a })],
  }),
  U('fb_mirror', 'Feintblade Mirrorguard', 'volt', 'Warrior', 2, 600, 1600, 'epic', {
    ...fb(), text: 'Riposte (from your hand): Send this card to the grave and negate that Flash or Ambush effect. Once per turn by name.',
    fx: [riposte(function* (c) { const l = theirLink(c); yield* c.discardCards(c.uid); if (l) c.negateLink(l); }, { nameOnce: true, cond: (c) => c.extra.rzone === 'hand' && !!theirLink(c) })],
    art: ['knight', pal('volt', { c: 0xffffff, c2: 0xd8ff3a, shield: true, helm: 'visor', size: 0.8 })],
  }),
  U('fb_ilyra', 'Grandmaster Ilyra of the Feint', 'volt', 'Warrior', 8, 3000, 6500, 'legendary', {
    ...fb(), limit: 1, text: 'Riposte (from your hand or grave): Summon this card. Once per turn by name.\nQuick (once per turn): When your opponent activates a card or effect: negate it, then deal 500 damage to your opponent.',
    fx: [
      riposte(summonSelf(), { nameOnce: true, cond: (c) => (c.extra.rzone === 'hand' || c.extra.rzone === 'grave') && canSelf(c) }),
      quick('activate', function* (c) { c.negateLink(c.eventLink()); yield* c.damage(c.opp, 500); }, { cond: (c) => !!c.eventLink() }),
    ],
    art: ['knight', pal('volt', { c: 0xf6ffc0, c2: 0x3b4a1a, a: 0xd8ff3a, weapon: 'sword', helm: 'crown', cape: 0x3b4a1a, size: 1.35 })],
  }),
  S('fb_salle', 'The Fencing Salle', 'terrain', 'rare', {
    ...fb(), text: 'Feintblade units gain 300 ATK.\nWhen your opponent activates a card or effect during your turn: put 1 Charge on this card.\nAct (once per turn): Add 1 Feintblade unit from your deck to your hand.\nAct (once per turn): Remove 2 Charge from this card; draw 2 cards.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && isArch(t, 'feint') ? { atk: 300 } : null)),
      watch('activate', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.player === c.opp && c.s.active === c.me }),
      act(function* (c) { yield* c.search(UF('feint')); }, { cond: (c) => c.deck(c.me, UF('feint')).length > 0 }),
      act(function* (c) { if (yield* c.spendCharge(c.uid, 2)) yield* c.draw(2); }, { cond: (c) => c.counters(c.uid) >= 2 }),
    ],
    art: ['icon', { i: 'arena', c: 0xd8ff3a, c2: 0x1d2410, a: 0xf6ffc0 }],
  }),
  S('fb_opening', 'False Opening', 'normal', 'common', {
    ...fb(), text: 'Add 1 Feintblade card from your deck to your hand. If your opponent has used a Flash or Ambush effect during this turn, add 1 more.',
    fx: [cast(function* (c) { yield* c.search({ arch: 'feint' }); if (wasRiposted(c)) yield* c.search({ arch: 'feint' }); }, { cond: (c) => c.deck(c.me, { arch: 'feint' }).length > 0 })],
    art: ['icon', { i: 'mask', c: 0xd8ff3a, c2: 0x1d2410, a: 0xffffff }],
  }),
  S('fb_garde', 'En Garde', 'cont', 'rare', {
    ...fb(), text: 'Lasting.\nRiposte (face-up in your back row): Draw 1 card, and your Feintblade units gain 500 ATK until the end of the turn. Once per turn.',
    fx: [cast(function* () {}), riposte(function* (c) { yield* c.draw(1); yield* c.buff(c.units(c.me, { arch: 'feint' }), 500, 0); }, { once: true, cond: (c) => c.extra.rzone === 'back' })],
    art: ['icon', { i: 'sword', c: 0xd8ff3a, c2: 0x3b4a1a, a: 0xffffff }],
  }),
  T('fb_bait', 'Baited Blade', 'normal', 'common', {
    ...fb(), text: 'When your opponent summons a unit: destroy it. If it was summoned from the hand, draw 1 card.',
    fx: [onSummon(function* (c, u) { const fromHand = c.from(u) === 'hand' || c.how(u) === 'normal'; yield* c.destroy(u); if (fromHand) yield* c.draw(1); })],
    art: ['icon', { i: 'hook', c: 0xd8ff3a, c2: 0x1d2410, a: 0xff4f4f }],
  }),
  T('fb_counter', 'Feintblade Counter-Thrust', 'normal', 'epic', {
    ...fb(), text: 'Counter Trap. When your opponent activates a card or effect: negate it. Then, if it was a Flash or Ambush effect, summon 1 Feintblade unit from your deck.',
    fx: [cast(function* (c) {
      const a = activation(c);
      c.negateLink(c.eventLink());
      if (isHandTrap(a) && c.canSummonFrom('deck', UF('feint'))) yield* c.summonFrom('deck', UF('feint'));
    }, { when: 'activate', cond: (c) => !!c.eventLink() })],
    art: ['icon', { i: 'sword', c: 0xffffff, c2: 0x1d2410, a: 0xd8ff3a }],
  }),
  B('fb_captain', 'Feintblade Duel Captain', 'volt', 'Warrior', 6, 2500, 5000, 'epic', [{ arch: 'feint' }, { arch: 'feint' }], '2 Feintblade units', {
    ...fb(), text: 'Bond: 2 Feintblade units.\nArrive: Add 1 Feintblade card from your deck to your hand. Once per turn by name.\nRiposte (on the field): Destroy 1 card your opponent controls. Once per turn.',
    fx: [arriveSearch({ arch: 'feint' }), riposte(destroyOne, { once: true, cond: (c) => c.extra.rzone === 'unit' && oppCards(c).length > 0 })],
    art: ['knight', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, weapon: 'sword', helm: 'plume', cape: 0xd8ff3a, size: 1.2 })],
  }),
  M('fb_valcor', 'Feintblade Champion Valcor', 'volt', 'Warrior', 8, 2800, 7000, 'legendary', { min: 2, max: 3, some: (d) => d.arch === 'feint' }, {
    ...fb(), limit: 1, text: 'Stack: 2 or 3 units whose Tiers add up to 8, including a Feintblade unit.\nQuick (once per turn): When your opponent activates a Flash or Ambush effect: negate it, then summon 1 Feintblade unit from your grave.',
    fx: [quick('activate', function* (c) {
      c.negateLink(c.eventLink());
      if (c.canSummonFrom('grave', UF('feint'))) yield* c.summonFrom('grave', UF('feint'));
    }, { cond: (c) => isHandTrap(activation(c)) })],
    art: ['knight', pal('volt', { c: 0xd8ff3a, c2: 0x1d2410, a: 0xffffff, weapon: 'lance', helm: 'crown', wings: true, size: 1.45 })],
  }),

  // ================================================================ ECLIPSE (Umbra)
  U('ec_acolyte', 'Eclipse Acolyte', 'umbra', 'Mage', 4, 1500, 2500, 'common', {
    ...ec(), text: `Arrive: Banish 1 Eclipse card from your deck. Once per turn by name.\nEclipse: Add 1 Eclipse card from your deck to your hand.\n${ECLIPSE_NOTE}`,
    fx: [
      arrive(banishOwn('deck'), { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'eclipse' }).length > 0 }),
      eclipse(function* (c) { yield* c.search({ arch: 'eclipse' }); }, { cond: (c) => c.deck(c.me, { arch: 'eclipse' }).length > 0 }),
    ],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0xffd95a, hat: 'hood', staff: true })],
  }),
  U('ec_herald', 'Umbral Herald', 'umbra', 'Spirit', 2, 800, 1400, 'rare', {
    ...ec(), text: `Hand Act: Banish this card.\nEclipse: Summon 1 Tier 4 or lower Eclipse unit from your deck.\n${ECLIPSE_NOTE}`,
    fx: [
      handAct(function* (c) { yield* c.banish(c.uid); }, { nameOnce: true }),
      eclipse(function* (c) { yield* c.summonFrom('deck', UF('eclipse', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('eclipse', { maxTier: 4 })) }),
    ],
    art: ['spirit', pal('umbra', { c: 0x1a1030, c2: 0xffd95a })],
  }),
  U('ec_monk', 'Penumbra Monk', 'umbra', 'Warrior', 3, 1300, 2300, 'common', {
    ...ec(), text: `Eclipse: Summon this card.\n${ECLIPSE_NOTE}`,
    fx: [eclipse(summonSelf(), { cond: (c) => c.zone(c.uid) === 'banished' && canSelf(c) })],
    art: ['knight', pal('umbra', { c: 0x5a3d8f, c2: 0xffd95a, weapon: 'staff', helm: 'hood', size: 0.9 })],
  }),
  U('ec_corona', 'Corona Dancer', 'umbra', 'Fairy', 4, 1700, 2300, 'rare', {
    ...ec(), text: `Act (once per turn): Banish 1 Eclipse card from your hand or grave; summon 1 Eclipse unit from your banished cards.\nEclipse: Summon 1 other Eclipse unit from your banished cards.\n${ECLIPSE_NOTE}`,
    fx: [
      act(function* (c) {
        yield* banishOwn(['hand', 'grave'])(c);
        if (c.canSummonFrom('banished', ECU)) yield* c.summonFrom('banished', ECU);
      }, { cond: (c) => [...c.hand(c.me, { arch: 'eclipse' }), ...c.grave(c.me, { arch: 'eclipse' })].length > 0 }),
      eclipse(function* (c) { yield* c.summonFrom('banished', ECU); }, { cond: (c) => c.canSummonFrom('banished', ECU) }),
    ],
    art: ['spirit', pal('umbra', { c: 0xffd95a, c2: 0x2e1f4a, wings: true })],
  }),
  U('ec_sunknight', 'Blackened Sun Knight', 'umbra', 'Warrior', 6, 2400, 4500, 'epic', {
    ...ec(), text: `Arrive: Banish 1 card from either player's grave.\nEclipse: Summon this card.\n${ECLIPSE_NOTE}`,
    fx: [
      arrive(function* (c) {
        const g = [...c.grave(c.me), ...c.grave(c.opp)].filter((u) => c.canBanish(u));
        const [u] = yield* c.choose(g, { kind: 'pick', ai: (s, x) => (s.cards[x].owner === c.me ? (CARDS[s.cards[x].id].arch === 'eclipse' ? 3 : 0) : 2), prompt: 'Banish 1 card from either grave' });
        if (u != null) yield* c.banish(u);
      }, { cond: (c) => c.grave(c.me).length + c.grave(c.opp).length > 0 }),
      eclipse(summonSelf(), { cond: (c) => c.zone(c.uid) === 'banished' && canSelf(c) }),
    ],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0xffd95a, weapon: 'sword', helm: 'sun', size: 1.15 })],
  }),
  U('ec_totality', 'Totality Wyrm', 'umbra', 'Dragon', 8, 3000, 6000, 'legendary', {
    ...ec(), limit: 1, text: `Hand Act: Banish 2 Eclipse cards from your grave; summon this card. Once per turn by name.\nArrive: Banish 1 card your opponent controls.\nEclipse: Summon this card.\n${ECLIPSE_NOTE}`,
    fx: [
      handAct(function* (c) {
        const g = c.grave(c.me, { arch: 'eclipse' }).filter((u) => c.canBanish(u));
        const picks = yield* c.choose(g, { kind: 'pick', count: 2, ai: 'best', prompt: 'Banish 2 Eclipse cards from your grave' });
        yield* c.banish(picks);
        if (canSelf(c)) yield* c.summon(c.uid);
      }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { arch: 'eclipse' }).filter((u) => c.canBanish(u)).length >= 2 }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.banish(c.target); }, { target: oppField() }),
      eclipse(summonSelf(), { cond: (c) => c.zone(c.uid) === 'banished' && canSelf(c) }),
    ],
    art: ['drake', pal('umbra', { c: 0x15101f, c2: 0xffd95a, a: 0xffffff, wings: true, crown: true, size: 1.45 })],
  }),
  S('ec_shadowfall', 'Shadowfall', 'normal', 'common', {
    ...ec(), text: 'Banish 1 Eclipse card from your deck, then draw 1 card.',
    fx: [cast(function* (c) { yield* banishOwn('deck')(c); yield* c.draw(1); }, { cond: (c) => c.deck(c.me, { arch: 'eclipse' }).length > 0 })],
    art: ['icon', { i: 'moon', c: 0x15101f, c2: 0xffd95a, a: 0xb9a7ff }],
  }),
  S('ec_return', 'Return from the Corona', 'normal', 'rare', {
    ...ec(), text: 'Summon up to 2 Eclipse units from your banished cards.',
    fx: [cast(function* (c) { yield* c.summonFrom('banished', ECU, { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('banished', ECU) })],
    art: ['icon', { i: 'sun', c: 0x15101f, c2: 0xffd95a, a: 0xffffff }],
  }),
  S('ec_veil', 'Veil of Totality', 'terrain', 'rare', {
    ...ec(), text: 'Eclipse units gain 300 ATK.\nAct (once per turn): Banish 1 Eclipse card from your hand or grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && isArch(t, 'eclipse') ? { atk: 300 } : null)),
      act(function* (c) { if ((yield* banishOwn(['hand', 'grave'])(c)).length) yield* c.draw(1); }, { cond: (c) => [...c.hand(c.me, { arch: 'eclipse' }), ...c.grave(c.me, { arch: 'eclipse' })].length > 0 }),
    ],
    art: ['icon', { i: 'orbit', c: 0x2e1f4a, c2: 0xffd95a, a: 0x15101f }],
  }),
  T('ec_seal', 'Corona Seal', 'normal', 'common', {
    ...ec(), text: 'When your opponent activates a card or effect: banish 1 Eclipse card from your grave; negate the activation.',
    fx: [cast(function* (c) { if ((yield* banishOwn('grave')(c)).length) c.negateLink(c.eventLink()); }, { when: 'activate', cond: (c) => !!c.eventLink() && c.grave(c.me, { arch: 'eclipse' }).some((u) => c.canBanish(u)) })],
    art: ['icon', { i: 'seal', c: 0xffd95a, c2: 0x15101f, a: 0xb9a7ff }],
  }),
  B('ec_seraph', 'Eclipse Seraph', 'umbra', 'Fairy', 6, 2400, 4800, 'epic', [{ arch: 'eclipse' }, { arch: 'eclipse' }], '2 Eclipse units', {
    ...ec(), text: 'Bond: 2 Eclipse units.\nArrive: Summon 1 Eclipse unit from your banished cards.\nQuick (once per turn): When your opponent activates a card or effect: banish 1 Eclipse card from your grave; banish 1 card your opponent controls.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('banished', ECU); }, { cond: (c) => c.canSummonFrom('banished', ECU) }),
      quick('activate', function* (c) {
        if (!(yield* banishOwn('grave')(c)).length) return;
        const [t] = yield* c.choose(oppCards(c), { kind: 'pick', ai: 'high', prompt: 'Banish 1 card your opponent controls' });
        if (t != null) yield* c.banish(t);
      }, { cond: (c) => oppCards(c).length > 0 && c.grave(c.me, { arch: 'eclipse' }).some((u) => c.canBanish(u)) }),
    ],
    art: ['spirit', pal('umbra', { c: 0xffd95a, c2: 0x15101f, wings: true, crown: true, size: 1.25 })],
  }),
  M('ec_colossus', 'Eclipse Colossus', 'umbra', 'Golem', 8, 2600, 7000, 'epic', { min: 2, max: 3, some: (d) => d.arch === 'eclipse' }, {
    ...ec(), text: 'Stack: 2 or 3 units whose Tiers add up to 8, including an Eclipse unit.\nArrive: Banish up to 2 Eclipse cards from your deck.',
    fx: [arrive(function* (c) { yield* c.banishFrom('deck', { arch: 'eclipse' }, { count: 2, min: 1, ai: 'best', prompt: 'Banish up to 2 Eclipse cards from your deck' }); }, { cond: (c) => c.deck(c.me, { arch: 'eclipse' }).length > 0 })],
    art: ['golem', pal('umbra', { c: 0x15101f, c2: 0xffd95a, crown: true, size: 1.4 })],
  }),

  // ================================================================ CRIMSON MINT (Ember Fiends)
  U('cm_mintmaster', 'Mintmaster', 'ember', 'Fiend', 4, 1400, 2400, 'rare', {
    ...cm(), text: 'Act (any number of times): Pay 1000 LP; summon 1 Tier 6 or lower Mint Bond unit from your Forge (no materials). It is Minted.',
    fx: [act(mint, { repeat: true, cost: { lp: 1000 }, cond: (c) => c.forgeReady(MINTABLE).length > 0 })],
    art: ['imp', pal('ember', { c: 0x8c2a1f, c2: 0xffd95a, horns: true, crown: true })],
  }),
  U('cm_apprentice', 'Mint Apprentice', 'ember', 'Fiend', 3, 1000, 2000, 'common', {
    ...cm(), text: 'Arrive: Add 1 Mintmaster or Mint Furnace from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ fn: (s, u, card, d) => d.id === 'cm_mintmaster' || d.id === 'cm_furnace' })],
    art: ['imp', pal('ember', { c: 0xd8432f, c2: 0xffd95a, size: 0.8 })],
  }),
  U('cm_courier', 'Mint Courier', 'ember', 'Fiend', 2, 600, 1200, 'common', {
    ...cm(), text: 'Hand Act: Send this card to the grave; add 1 Mint card from your deck to your hand, except Mint Courier. Once per turn by name.',
    fx: [handAct(function* (c) { yield* c.discardCards(c.uid); yield* c.search({ arch: 'mint', notId: 'cm_courier' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'mint', notId: 'cm_courier' }).length > 0 })],
    art: ['bat', pal('ember', { c: 0x8c2a1f, c2: 0xffd95a, size: 0.7 })],
  }),
  U('cm_vault', 'Vault Keeper', 'ember', 'Fiend', 4, 1500, 2500, 'rare', {
    ...cm(), text: 'Arrive: Summon 1 Mintmaster from your deck or grave. Once per turn by name.',
    fx: [arriveSummon(['deck', 'grave'], { fn: (s, u, card, d) => d.id === 'cm_mintmaster' })],
    art: ['golem', pal('ember', { c: 0x5f645e, c2: 0xffd95a, size: 0.95 })],
  }),
  S('cm_ledger', 'Crimson Ledger', 'normal', 'common', {
    ...cm(), text: 'Add 1 Mint card from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search({ arch: 'mint' }); }, { cond: (c) => c.deck(c.me, { arch: 'mint' }).length > 0 })],
    art: ['icon', { i: 'book', c: 0x8c2a1f, c2: 0xffd95a, a: 0xffffff }],
  }),
  S('cm_furnace', 'Mint Furnace', 'cont', 'rare', {
    ...cm(), text: 'Lasting.\nAct (any number of times): Send 1 Minted unit you control to the grave; deal damage to your opponent equal to half its original ATK.',
    fx: [cast(function* () {}), act(function* (c) {
      const [u] = yield* c.choose(minted(c), { kind: 'pick', ai: (s, x) => CARDS[s.cards[x].id].atk, prompt: 'Send 1 Minted unit to the grave' });
      if (u == null) return;
      const n = Math.floor(c.d(u).atk / 2);
      yield* c.toGrave(u);
      yield* c.damage(c.opp, n);
    }, { repeat: true, cond: (c) => minted(c).length > 0 })],
    art: ['icon', { i: 'anvil', c: 0xd8432f, c2: 0x2b1a14, a: 0xffd95a }],
  }),
  S('cm_counterfeit', 'Counterfeit Mint', 'quick', 'epic', {
    ...cm(), text: 'Pay 1000 LP; summon 1 Tier 6 or lower Mint Bond unit from your Forge (no materials). It is Minted.',
    fx: [cast(mint, { cost: { lp: 1000 }, cond: (c) => c.forgeReady(MINTABLE).length > 0 })],
    art: ['icon', { i: 'cube', c: 0xffd95a, c2: 0x8c2a1f, a: 0xd8432f }],
  }),
  S('cm_hush', 'Hush Money', 'cont', 'rare', {
    ...cm(), text: 'Lasting.\nRiposte (face-up in your back row): Pay 1000 LP; negate that Flash or Ambush effect. Once per turn.',
    fx: [cast(function* () {}), riposte(function* (c) { const l = theirLink(c); yield* c.payLp(1000); if (l) c.negateLink(l); }, { once: true, cond: (c) => c.extra.rzone === 'back' && !!theirLink(c) && c.lp(c.me) > 1000 })],
    art: ['icon', { i: 'chest', c: 0xffd95a, c2: 0x8c2a1f, a: 0xffffff }],
  }),
  S('cm_seal', 'Crimson Seal', 'cont', 'common', {
    ...cm(), text: 'Lasting. Mint units you control cannot be destroyed by card effects.',
    fx: [cast(function* () {}), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'mint') ? { effectSafe: true } : null))],
    art: ['icon', { i: 'seal', c: 0xd8432f, c2: 0x2b1a14, a: 0xffd95a }],
  }),
  B('cm_sovereign', 'Crimson Sovereign', 'ember', 'Fiend', 6, 2400, 4400, 'epic', [{ arch: 'mint' }, { kind: 'unit', kin: 'Fiend' }], '1 Mint unit + 1 Fiend', {
    ...cm(), text: 'Bond: 1 Mint unit + 1 Fiend.\nArrive: Deal 600 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 600); })],
    art: ['imp', pal('ember', { c: 0x8c2a1f, c2: 0xffd95a, wings: true, crown: true, size: 1.2 })],
  }),
  B('cm_ingot', 'Blood Ingot', 'ember', 'Golem', 5, 2000, 3600, 'rare', [{ arch: 'mint' }, { kind: 'unit' }], '1 Mint unit + 1 unit', {
    ...cm(), text: 'Bond: 1 Mint unit + 1 unit.\nArrive: Deal 500 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 500); })],
    art: ['golem', pal('ember', { c: 0xd8432f, c2: 0xffd95a, size: 1.05 })],
  }),
  B('cm_tycoon', 'Crimson Tycoon', 'ember', 'Fiend', 8, 3000, 6500, 'legendary', [{ arch: 'mint' }, { arch: 'mint' }], '2 Mint units', {
    ...cm(), limit: 1, text: 'Bond: 2 Mint units.\nQuick (once per turn): When your opponent activates a card or effect: pay 1000 LP; negate it.',
    fx: [quick('activate', function* (c) { yield* c.payLp(1000); c.negateLink(c.eventLink()); }, { cond: (c) => !!c.eventLink() && c.lp(c.me) > 1000 })],
    art: ['imp', pal('ember', { c: 0x2b1a14, c2: 0xffd95a, a: 0xd8432f, wings: true, horns: true, crown: true, size: 1.45 })],
  }),

  // ================================================================ SEALED ONE (Lumen scribes and relics)
  U('se_scribe', 'Seal Scribe', 'lumen', 'Mage', 4, 1200, 2400, 'common', {
    ...se(), text: 'Each time a Spell card or Spell effect you activated resolves: put 1 Charge on this card.\nAct (any number of times): Remove 3 Charge from this card; draw 1 card.',
    fx: [
      watch('resolved', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.player === c.me && c.extra.kind === 'spell' }),
      act(function* (c) { yield* c.draw(1); }, { repeat: true, cost: { counters: 3 }, cond: (c) => c.deck(c.me).length > 0 }),
    ],
    art: ['mage', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, hat: 'hood', staff: true })],
  }),
  U('se_silence', 'Seal of Silence', 'lumen', 'Spirit', 1, 0, 800, 'rare', {
    ...se(), text: 'Riposte (from your hand): If that Flash or Ambush effect stops you drawing or adding cards from your deck (its text says so, or it answers a card of yours that draws or adds cards), send this card to the grave and negate it. Once per turn by name.',
    fx: [riposte(function* (c) { const l = theirLink(c); yield* c.discardCards(c.uid); if (l) c.negateLink(l); }, { nameOnce: true, cond: (c) => c.extra.rzone === 'hand' && stopsDraws(c) })],
    art: ['spirit', pal('lumen', { c: 0xffffff, c2: 0xd9a03c, size: 0.6 })],
  }),
  U('se_golem', 'Relic Golem of the Seal', 'lumen', 'Golem', 6, 2400, 5000, 'rare', {
    ...se(), relic: true, text: `${RELIC_TEXT}\nArrive: Add 1 Sealed piece from your deck to your hand. Once per turn by name.`,
    fx: [...relicFx(), arriveSearch(PIECE)],
    art: ['golem', pal('lumen', { c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066, crown: true, size: 1.15 })],
  }),
  U('se_eye', 'Relic Eye Watcher', 'lumen', 'Spirit', 3, 1000, 2200, 'common', {
    ...se(), relic: true, text: `${RELIC_TEXT}\nArrive: Draw 1 card. Once per turn by name.`,
    fx: [...relicFx(), arrive(function* (c) { yield* c.draw(1); }, { nameOnce: true })],
    art: ['orb', pal('lumen', { c: 0xd9a03c, c2: 0x6e4a28, kind: 'eye', size: 0.8 })],
  }),
  U('se_obliterator', 'The Sealed Obliterator', 'umbra', 'Fiend', 10, 1000, 1000, 'legendary', {
    ...se(), limit: 1, noNormal: true,
    text: 'It cannot be Normal Summoned.\nKindle: If you draw this card during your turn, summon it.\nArrive: If it is your turn, your opponent cannot activate cards or effects in answer for the rest of this turn, and you cannot summon other units this turn.\nStrike: Destroy every unit your opponent controls, then deal damage to them equal to the total original ATK of the units destroyed.',
    fx: [
      kindle(summonSelf(), { cond: (c) => !!c.extra.drawTurn && canSelf(c) }),
      arrive(function* (c) { c.lock(c.opp, 'silenced'); c.lock(c.me, 'noSummon'); }, { cond: (c) => c.s.active === c.me }),
      strike(function* (c) {
        const foes = c.units(c.opp);
        const atk = new Map(foes.map((u) => [u, c.d(u).atk]));
        yield* c.destroy(foes);
        const hit = foes.filter((u) => !c.s.cards[u] || !c.onField(u)).reduce((n, u) => n + atk.get(u), 0);
        if (hit) yield* c.damage(c.opp, hit);
      }, { cond: (c) => c.units(c.opp).length > 0 }),
    ],
    art: ['imp', pal('umbra', { c: 0x15101f, c2: 0xffd95a, a: 0xff4f4f, wings: true, horns: true, crown: true, size: 1.5 })],
  }),
  U('se_wrath', 'Sealed Wrath Exxarion', 'ember', 'Fiend', 10, 3500, 7000, 'legendary', {
    ...se(), limit: 1, noNormal: true,
    text: 'It cannot be Normal Summoned.\nHand Act: If you control The Unbound Colossus, or have 3 or more Sealed pieces with different names in your hand and back row, summon this card. Once per turn by name.\nArrive: Destroy 1 card your opponent controls for each Sealed piece in your back row and grave (up to 3).',
    fx: [
      handAct(summonSelf(), { nameOnce: true, cond: (c) => canSelf(c) && (c.units(c.me).some((u) => c.d(u).id === 'se_colossus') || pieceNames([...piecesIn(c, 'hand'), ...piecesIn(c, 'back')], c) >= 3) }),
      arrive(function* (c) {
        const n = Math.min(3, piecesIn(c, 'back').length + c.grave(c.me, PIECE).length);
        const picks = yield* c.choose(oppCards(c), { kind: 'pick', count: n, ai: 'high', prompt: `Destroy up to ${n} cards your opponent controls` });
        if (picks.length) yield* c.destroy(picks);
      }, { cond: (c) => oppCards(c).length > 0 && piecesIn(c, 'back').length + c.grave(c.me, PIECE).length > 0 }),
    ],
    art: ['imp', pal('ember', { c: 0x8c2a1f, c2: 0xffd95a, a: 0xff7a2c, wings: true, horns: true, size: 1.5 })],
  }),
  S('se_insight', 'Sealed Insight', 'normal', 'common', {
    ...se(), text: 'Draw 2 cards. You can activate only 1 Sealed Insight per turn.',
    fx: [cast(function* (c) { yield* c.draw(2); }, { nameOnce: true, cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'eye', c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff }],
  }),
  S('se_sift', 'Sift the Sands', 'normal', 'common', {
    ...se(), text: 'Draw 3 cards, then discard 2 cards.',
    fx: [cast(function* (c) { yield* c.draw(3); yield* c.discard(c.me, 2); }, { cond: (c) => c.deck(c.me).length >= 3 })],
    art: ['icon', { i: 'scroll', c: 0xd9a03c, c2: 0x6e4a28, a: 0xfff6e0 }],
  }),
  S('se_glyph', 'Glyph of Passing', 'quick', 'common', {
    ...se(), text: 'Draw 1 card.',
    fx: [cast(function* (c) { yield* c.draw(1); }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['icon', { i: 'rings', c: 0xffe066, c2: 0x6e4a28, a: 0xffffff }],
  }),
  S('se_chain', 'Unbinding Chain', 'normal', 'common', {
    ...se(), text: 'Add 1 Unbinding Chain or Keystone of Unbinding from your deck to your hand. If you cannot, draw 1 card instead.',
    fx: [cast(function* (c) {
      const f = { fn: (s, u, card, d) => d.id === 'se_chain' || d.id === 'se_keystone' };
      if (c.deck(c.me, f).length) yield* c.search(f); else yield* c.draw(1);
    }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['icon', { i: 'chain', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  S('se_keystone', 'Keystone of Unbinding', 'normal', 'rare', {
    ...se(), text: 'Add 1 Unbinding Chain from your grave to your hand, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.recover({ fn: (s, u, card, d) => d.id === 'se_chain' }); yield* c.draw(1); }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['icon', { i: 'seal', c: 0xffe066, c2: 0x6e4a28, a: 0xffffff }],
  }),
  S('se_archive', 'Archive of the Sealed', 'terrain', 'rare', {
    ...se(), theme: 'temple', text: 'When you activate this card: draw 1 card.\nAct (once per turn by name): Put 1 Archive of the Sealed from your deck into play, replacing this card; draw 1 card.',
    fx: [
      cast(function* (c) { yield* c.draw(1); }, { cond: (c) => c.deck(c.me).length > 0 }),
      act(function* (c) {
        const [u] = c.deck(c.me, ARCHIVE);
        if (u != null && (yield* c.playTerrain(u))) yield* c.draw(1);
      }, { nameOnce: true, cond: (c) => c.deck(c.me, ARCHIVE).length > 0 }),
    ],
    art: ['icon', { i: 'book', c: 0xd9a03c, c2: 0x2b2f3a, a: 0xffe066 }],
  }),
  S('se_rewrite', 'Rewritten Fate', 'normal', 'rare', {
    ...se(), text: 'Shuffle any number of cards from your hand into your deck, except Sealed pieces, then draw that many cards.',
    fx: [cast(function* (c) {
      const h = c.hand(c.me).filter((u) => u !== c.uid && !c.d(u).piece);
      const picks = yield* c.choose(h, { kind: 'discard', min: 1, max: h.length, ai: 'low', prompt: 'Shuffle cards from your hand into your deck (Sealed pieces stay)' });
      if (!picks.length) return;
      yield* c.shuffleIn(picks);
      yield* c.draw(picks.length);
    }, { cond: (c) => c.hand(c.me).some((u) => u !== c.uid && !c.d(u).piece) })],
    art: ['icon', { i: 'loop', c: 0xd9a03c, c2: 0x2b2f3a, a: 0xfff6e0 }],
  }),
  S('se_vaultkey', 'Relic Vault Key', 'normal', 'epic', {
    ...se(), text: 'Choose 1:\n- Put 1 Relic unit or Sealed piece from your deck face-up in your back row.\n- Bond Summon 1 Sealed Bond unit, using materials from your hand, field and back row.',
    fx: [cast(function* (c) {
      const pool = vaultPool(c);
      const canBond = c.canBondUsing(pool, { arch: 'sealed', mono: true });
      const canPlace = c.freeBack(c.me) > 0 && c.deck(c.me, { fn: (s, u, card, d) => !!d.relic || !!d.piece }).length > 0;
      if (canBond && (!canPlace || (yield* c.ask('Bond Summon a Sealed Bond unit? (No: put a Relic or Sealed piece in your back row)')))) {
        yield* c.bondUsing(vaultPool(c), { arch: 'sealed', mono: true });
        return;
      }
      const opts = c.deck(c.me, { fn: (s, u, card, d) => !!d.relic || !!d.piece });
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: (s, x) => (CARDS[s.cards[x].id].relic ? 2 : 1), prompt: 'Put 1 Relic unit or Sealed piece in your back row' });
      if (u != null) { yield* c.toBack(u); yield* c.shuffleDeck(); }
    }, { cond: (c) => c.canBondUsing(vaultPool(c), { arch: 'sealed', mono: true }) || (c.freeBack(c.me) > 1 && c.deck(c.me, { fn: (s, u, card, d) => !!d.relic || !!d.piece }).length > 0) })],
    art: ['icon', { i: 'reliquary', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  S('se_unsealing', 'Final Unsealing', 'normal', 'epic', {
    ...se(), text: 'If you control The Unbound Colossus or Sealed Wrath Exxarion: send every card your opponent controls to the grave.',
    fx: [cast(function* (c) { yield* c.toGrave(oppCards(c)); }, { cond: (c) => oppCards(c).length > 0 && c.units(c.me).some((u) => ['se_colossus', 'se_wrath'].includes(c.d(u).id)) })],
    art: ['icon', { i: 'sun', c: 0xffffff, c2: 0xd9a03c, a: 0xff4f4f }],
  }),
  B('se_colossus', 'The Unbound Colossus', 'lumen', 'Golem', 10, 4000, 8000, 'legendary', [{ fn: (s, u, card, d) => d.id === 'sf_piece0' }, RELIC], 'Sealed One\'s Head + 1 Relic unit', {
    ...se(), limit: 1, text: 'Bond: Sealed One\'s Head + 1 Relic unit (Relic Vault Key can use materials from your hand, field and back row).\nIt cannot be destroyed by card effects.\nArrive: Add 1 Sealed Wrath Exxarion or Final Unsealing from your deck to your hand.',
    fx: [
      aura((s, src, t) => (self(src, t) ? { effectSafe: true } : null)),
      arriveSearch({ fn: (s, u, card, d) => d.id === 'se_wrath' || d.id === 'se_unsealing' }, { nameOnce: false }),
    ],
    art: ['golem', pal('lumen', { c: 0xd9a03c, c2: 0x2b2f3a, a: 0xffe066, crown: true, horns: true, size: 1.55 })],
  }),
];
// Relic Vault Key's Bond materials: units in your hand, on your field, and Relics and pieces in your back row.
function vaultPool(c) {
  return [...c.units(c.me), ...c.hand(c.me, { kind: 'unit' }), ...c.s.players[c.me].back.filter((u) => u != null && c.s.cards[u].faceUp && CARDS[c.s.cards[u].id].kind === 'unit')];
}

export const CX_A_SET = LIST.map((c) => ({ set: 'cx', ...c }));
export const ARCHES_CX_A = {
  feint: { style: 'Going first: answer me, and pay for it', name: 'Feintblade', el: 'volt', plan: 'first', blurb: 'Duelists who go first and strike back from the hand, field and grave whenever you answer them with a Flash or Ambush.' },
  eclipse: { style: 'Banish and return', name: 'Eclipse', el: 'umbra', blurb: 'Monks who banish themselves and walk back out of the dark. Against a Forge unit, they banish cards from the Forge instead.' },
  mint: { style: 'First-turn kill: pay LP for damage', name: 'Crimson Mint', el: 'ember', plan: 'first', blurb: 'Pay LP to mint Bond units straight from the Forge, then melt them down for damage before your opponent takes a turn.' },
  sealed: { style: 'Win with five pieces in hand', name: 'Sealed One', el: 'lumen', plan: 'first', blurb: 'A spell-chaining draw engine that gathers the five Sealed pieces, with Relics and the Unbound Colossus behind it.' },
};
export const DECKS_CX_A = buildDecks(LIST, {
  feint: { name: 'Feintblade Salle', master: 'Feintblade Grand Salle', mascot: 'fb_ilyra', blurb: 'Go first, and make every answer cost them.' },
  eclipse: { name: 'Eclipse Corona', master: 'Eclipse Totality', mascot: 'ec_totality', blurb: 'Banish your own cards and bring them back.' },
  mint: { name: 'Crimson Mint', master: 'Crimson Mint Treasury', mascot: 'cm_tycoon', blurb: 'Pay 5000 LP, deal 8000 damage.' },
  sealed: { name: 'Sealed One Archive', master: 'Sealed One Unbound', mascot: 'se_colossus', blurb: 'Draw through your deck and hold all five pieces.' },
});
export const SOLO_CX_A = buildSolo(LIST, {
  feint: { path: 'The Fencing Salle', rewards: ['fb_novice', 'fb_counter', 'fb_captain', 'fb_ilyra'], people: [['Novice', 'Feintblade', 'Answer her opening, and her friends answer you.'], ['Parrier', 'Feintblade', 'Every trap you spring draws him a card.'], ['Captain', 'Duel Captain', 'Use a Flash on his turn and lose a card for it.'], ['Ilyra', 'Grandmaster', 'She has seen every feint. Including yours.']] },
  eclipse: { path: 'The Long Night', rewards: ['ec_acolyte', 'ec_return', 'ec_seraph', 'ec_totality'], people: [['Acolyte', 'Eclipse', 'He banishes his own friends, and they come right back.'], ['Corona', 'Dancer', 'She steps out of the dark again and again.'], ['Seraph', 'Eclipse', 'Bring a Forge unit and watch your Forge shrink.'], ['Totality', 'The Wyrm', 'When the sun goes dark, it rises.']] },
  mint: { path: 'The Crimson Treasury', rewards: ['cm_apprentice', 'cm_furnace', 'cm_sovereign', 'cm_tycoon'], people: [['Apprentice', 'Mint', 'Every coin costs blood.'], ['Courier', 'Mint', 'He delivers the furnace right to the table.'], ['Mintmaster', 'Master of Coin', 'Five payments, and your life is spent.'], ['Tycoon', 'Crimson', 'He has paid for your defeat already.']] },
  sealed: { path: 'The Sealed Archive', rewards: ['se_scribe', 'se_keystone', 'se_colossus', 'se_obliterator'], people: [['Scribe', 'Seal', 'Every spell he reads brings him closer to a page.'], ['Keeper', 'Archive', 'The chain never seems to end.'], ['Colossus', 'Unbound', 'The Head and a Relic, bound together.'], ['Obliterator', 'The Sealed', 'Draw it on your turn, and nothing can answer it.']] },
});

// Exact Starter and Champion lists ([id, copies]). Starters swap the champion's generic answers for
// common ones a new collection has.
// Lists under 40 cards are filled with the generic cards their plan prefers (decks.js), and champion
// Forges are filled to 20.
export const starterOf = (core, forge) => ({ main: core, forge });
export const EXACT_CX_A = {
  feint: {
    starter: starterOf([['fb_novice', 3], ['fb_parry', 3], ['fb_lunge', 3], ['fb_squire', 3], ['fb_riposter', 2], ['fb_mirror', 2], ['fb_ilyra', 1], ['fb_salle', 2], ['fb_opening', 3], ['fb_garde', 2], ['fb_bait', 2], ['fb_counter', 2]], [['fb_captain', 2], ['fb_valcor', 1]]),
    champion: {
      main: [['fb_novice', 3], ['fb_parry', 3], ['fb_lunge', 3], ['fb_squire', 3], ['fb_riposter', 2], ['fb_mirror', 2], ['fb_ilyra', 1], ['fb_salle', 2], ['fb_opening', 3], ['fb_garde', 2], ['fb_bait', 2], ['fb_counter', 2],
        ['vs_bloodrite', 2], ['ht_grudgeimp', 2], ['ht_ogre', 2], ['ht_bell', 2], ['mg_echo', 2], ['n_nullwisp', 2]],
      forge: [['fb_captain', 3], ['fb_valcor', 1]],
    },
  },
  eclipse: {
    starter: starterOf([['ec_acolyte', 3], ['ec_herald', 3], ['ec_monk', 3], ['ec_corona', 3], ['ec_sunknight', 2], ['ec_totality', 1], ['ec_shadowfall', 3], ['ec_return', 2], ['ec_veil', 2], ['ec_seal', 2]], [['ec_seraph', 2], ['ec_colossus', 1]]),
    champion: {
      main: [['ec_acolyte', 3], ['ec_herald', 3], ['ec_monk', 3], ['ec_corona', 3], ['ec_sunknight', 2], ['ec_totality', 1], ['ec_shadowfall', 3], ['ec_return', 2], ['ec_veil', 2], ['ec_seal', 2],
        ['vs_bloodrite', 2], ['ht_grudgeimp', 2], ['ht_gamma', 2], ['ht_ogre', 2], ['ht_bell', 2], ['mg_dragon', 2], ['t_siren', 2], ['n_nullwisp', 2]],
      forge: [['ec_seraph', 3], ['ec_colossus', 2]],
    },
  },
  mint: {
    starter: starterOf([['cm_mintmaster', 3], ['cm_apprentice', 3], ['cm_courier', 3], ['cm_vault', 2], ['cm_ledger', 3], ['cm_furnace', 3], ['cm_counterfeit', 1], ['cm_hush', 2], ['cm_seal', 1]], [['cm_sovereign', 3], ['cm_ingot', 3], ['cm_tycoon', 1]]),
    champion: {
      main: [['cm_mintmaster', 3], ['cm_apprentice', 3], ['cm_courier', 3], ['cm_vault', 2], ['cm_ledger', 3], ['cm_furnace', 3], ['cm_counterfeit', 2], ['cm_hush', 2], ['cm_seal', 1],
        ['mg_echo', 2], ['ht_puff', 2], ['mg_illusoria', 1], ['ht_ogre', 2], ['ht_bell', 2], ['ht_gamma', 2], ['n_nullwisp', 2], ['t_siren', 2], ['ht_marsh', 2], ['ht_reaper', 1]],
      forge: [['cm_sovereign', 3], ['cm_ingot', 3], ['cm_tycoon', 1]],
    },
  },
  sealed: {
    starter: { main: [['sf_piece0', 1], ['sf_piece1', 1], ['sf_piece2', 1], ['sf_piece3', 1], ['sf_piece4', 1], ['se_scribe', 3], ['se_insight', 3], ['se_sift', 3], ['se_glyph', 3], ['se_chain', 3], ['se_keystone', 1], ['se_archive', 3], ['se_rewrite', 2], ['se_silence', 2], ['sf_ankh', 2], ['sf_pot', 3], ['se_eye', 3], ['se_golem', 1], ['ht_ogre', 2], ['ht_gamma', 1]], forge: [['se_colossus', 1]] },
    champion: {
      main: [['sf_piece0', 1], ['sf_piece1', 1], ['sf_piece2', 1], ['sf_piece3', 1], ['sf_piece4', 1], ['se_scribe', 3], ['se_insight', 3], ['se_sift', 3], ['se_glyph', 3], ['se_chain', 3], ['se_keystone', 1],
        ['se_archive', 3], ['se_rewrite', 2], ['se_silence', 2], ['sf_ankh', 2], ['sf_pot', 3], ['se_golem', 2], ['se_eye', 1], ['se_vaultkey', 1], ['se_obliterator', 1], ['se_wrath', 1], ['se_unsealing', 1]],
      forge: [['se_colossus', 1]],
    },
  },
};
