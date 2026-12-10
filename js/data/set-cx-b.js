// Combo expansion, part B: new support for three older archetypes.
//   Lament     mill-to-Bond triggers that shuffle their materials back into the deck, mass mill,
//              grave interrupters and three Forge jobs (starter, removal, boss)
//   Riftbound  Tier 7s that Rank Stack into Rank 7s, face-down banishes, and zone locks
//   Doodle     Doodle Studio, a searchable terrain played three times over, and a closer
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, handAct, quick, canSelf, self, isArch, unitUp,
  U, M, B, S, T, buried, vanish, activation, attacking, summonSelf,
} from './cardkit.js';
import { A, UF, archOffer, arriveSearch, onSummon, buildSolo } from './nxkit.js';
import { starterOf } from './set-cx-a.js';

const lm = A('lament'), rf = A('riftbound'), dd = A('doodle');
const oppCards = (c) => [...c.units(c.opp), ...c.backs(c.opp)];

// ================================================================ Lament helpers
// A Lament trigger: when sent to the grave by a card effect (milled, sent from the hand or deck, or
// sent from the field by an effect), Bond Summon 1 Lament Forge unit whose materials include this
// card, taking the rest from your hand, field and grave; every material is shuffled into the deck
// (Forge units into the Forge). Once per turn for each trigger's name.
const LMF = { arch: 'lament', mono: true };
const lmPool = (c) => [...c.units(c.me), ...c.hand(c.me, { kind: 'unit' }), ...c.grave(c.me, { kind: 'unit' })];
const trigKey = (c) => `lmTrigger:${c.card.id}`;
const canTrig = (c) => c.zone(c.uid) === 'grave' && !c.locked(c.me, trigKey(c)) && c.canBondUsing(lmPool(c), LMF, { must: c.uid });
function* trig(c) { c.lock(c.me, trigKey(c)); yield* c.bondUsing(lmPool(c), LMF, { must: c.uid, toDeck: true }); }
const lamentTrigger = () => [buried(trig, { optional: true, cond: canTrig }), fall(trig, { optional: true, cond: (c) => (c.extra.reason === 'effect' || c.extra.reason === 'destroy') && canTrig(c) })];
const TRIGGER_TEXT = 'Trigger: When this card is sent to the grave by a card effect: Bond Summon 1 Lament Forge unit using this card and other materials from your hand, field and grave; shuffle all the materials into the deck. Once per turn by name.';
// Shuffle cards from either grave into their owners' decks.
function* ebb(c, n, prompt = `Shuffle up to ${n} cards from either grave into the deck`) {
  const g = [...c.grave(c.opp), ...c.grave(c.me)];
  const picks = yield* c.choose(g, { kind: 'pick', count: n, min: 1, ai: (s, u) => (s.cards[u].owner === c.opp ? 3 + (CARDS[s.cards[u].id].kind === 'unit' ? 1 : 0) : 0), prompt });
  if (picks.length) yield* c.shuffleIn(picks);
  return picks;
}

// ================================================================ Riftbound helpers
const T7 = UF('riftbound', { minTier: 7, maxTier: 7 });
const RANK7 = (o = {}) => ({ rank: 7, min: 2, max: 3, some: (d) => d.arch === 'riftbound', ...o });
const onlyRift = (c) => c.units(c.me).every((u) => c.d(u).arch === 'riftbound');
function* deckFd(c, n = 1) {
  const d = c.s.players[c.opp].deck;
  const top = d.slice(-n);
  if (top.length) yield* c.banishFd(top);
  return top;
}
function* forgeFd(c) {
  const f = c.s.players[c.opp].forge.slice();
  const [u] = yield* c.choose(f, { kind: 'pick', ai: (s, x) => CARDS[s.cards[x].id].atk + CARDS[s.cards[x].id].hp / 4, prompt: 'Banish 1 card from your opponent\'s Forge face-down' });
  if (u != null) yield* c.banishFd(u);
}
// Per-turn counters kept on a card (they reset when it leaves the field).
const tally = (c, key, max) => {
  const f = c.card.flags;
  if (f[key + 'T'] !== c.s.turn) { f[key + 'T'] = c.s.turn; f[key] = 0; }
  if (f[key] >= max) return false;
  f[key]++;
  return true;
};
const tallyLeft = (c, key, max) => c.card.flags[key + 'T'] !== c.s.turn || (c.card.flags[key] || 0) < max;

// ================================================================ Doodle helpers
const isWorldId = (id) => ['dd_world', 'dd_deluxe'].includes(id) || !!CARDS[id].doodleWorld;
const inDoodle = (s) => s.terrains.some((u) => u != null && !!s.cards[u] && isWorldId(s.cards[u].id));
const myWorld = (c) => { const u = c.s.terrains[c.me]; return u != null && !!c.s.cards[u] && isWorldId(c.s.cards[u].id) ? u : null; };
const DOODLE = (o = {}) => ({ ...dd(), summonCond: (s) => inDoodle(s), ...o });
const STUDIO = { fn: (s, u, card, d) => d.id === 'dd_studio' };
const otherDoodles = (s, src) => Object.values(s.cards).filter((x) => x.zone === 'unit' && x.side === src.side && x.uid !== src.uid && CARDS[x.id].arch === 'doodle').length;

const LIST = [
  // ================================================================ LAMENT
  U('lm_shellcaller', 'Lament Shellcaller', 'tide', 'Aqua', 3, 1100, 2200, 'common', {
    ...lm(), text: 'Arrive: Send 1 Lament unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(UF('lament'), { prompt: 'Send 1 Lament unit from your deck to the grave' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('lament')).length > 0 })],
    art: ['crab', pal('tide', { c: 0xff9fb8, c2: 0x1d4f8c, size: 0.8 })],
  }),
  U('lm_siren', 'Lament Sirenling', 'tide', 'Aqua', 2, 600, 1200, 'rare', {
    ...lm(), text: TRIGGER_TEXT,
    fx: [...lamentTrigger()],
    art: ['serpent', pal('tide', { c: 0x9fe3ff, c2: 0xff9fb8, fins: true, size: 0.7 })],
  }),
  U('lm_dolor', 'Lament Dolorine', 'tide', 'Aqua', 4, 1500, 2500, 'rare', {
    ...lm(), text: `Arrive: Send the top 2 cards of your deck to the grave.\n${TRIGGER_TEXT}`,
    fx: [arrive(function* (c) { yield* c.mill(2); }, { cond: (c) => c.deck(c.me).length > 4 }), ...lamentTrigger()],
    art: ['mage', pal('tide', { c: 0x1d4f8c, c2: 0xff9fb8, hat: 'hood', size: 0.9 })],
  }),
  U('lm_mourner', 'Lament Mourner', 'tide', 'Fish', 3, 1200, 2000, 'common', {
    ...lm(), text: `Arrive: Send the top 2 cards of your deck to the grave.\n${TRIGGER_TEXT}`,
    fx: [arrive(function* (c) { yield* c.mill(2); }, { cond: (c) => c.deck(c.me).length > 4 }), ...lamentTrigger()],
    art: ['serpent', pal('tide', { c: 0x2fa39a, c2: 0x9fe3ff, size: 0.75 })],
  }),
  U('lm_tidewarden', 'Lament Tidewarden', 'tide', 'Warrior', 4, 1600, 2800, 'rare', {
    ...lm(), text: 'Quick (once per turn): When your opponent activates a card or effect: shuffle 1 card from either grave into the deck. If that was the activated card (an effect used from the grave), negate the activation.',
    fx: [quick('activate', function* (c) {
      const l = c.eventLink();
      const from = l && c.s.cards[l.uid] && c.s.cards[l.uid].zone === 'grave' ? l.uid : null;
      if (from != null) { yield* c.shuffleIn(from); c.negateLink(l); return; }
      yield* ebb(c, 1, 'Shuffle 1 card from either grave into the deck');
    }, { cond: (c) => c.grave(c.opp).length + c.grave(c.me).length > 0 })],
    art: ['knight', pal('tide', { c: 0x1d4f8c, c2: 0x9fe3ff, weapon: 'spear', helm: 'plume' })],
  }),
  S('lm_grotto', 'Weeping Grotto', 'terrain', 'rare', {
    ...lm(), theme: 'water', text: 'Lament units gain 200 ATK.\nAct (once per turn by name): Send 1 Lament unit from your deck to the grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'lament') ? { atk: 200 } : null)),
      act(function* (c) { yield* c.bury(UF('lament'), { prompt: 'Send 1 Lament unit from your deck to the grave' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('lament')).length > 0 }),
    ],
    art: ['icon', { i: 'drop', c: 0x0d1f3a, c2: 0x2f7fd8, a: 0xff9fb8 }],
  }),
  S('lm_dirge', 'Dirge of the Deep', 'normal', 'common', {
    ...lm(), text: 'Add 1 Weeping Grotto or Lament Shellcaller from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 'lm_grotto' || d.id === 'lm_shellcaller' }); }, { cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 'lm_grotto' || d.id === 'lm_shellcaller' }).length > 0 })],
    art: ['icon', { i: 'note', c: 0x9fe3ff, c2: 0x1d4f8c, a: 0xff9fb8 }],
  }),
  S('lm_undertow', 'Undertow', 'quick', 'common', {
    ...lm(), text: 'Send the top 4 cards of your deck to the grave.',
    fx: [cast(function* (c) { yield* c.mill(4); }, { cond: (c) => c.deck(c.me).length > 6 })],
    art: ['icon', { i: 'whirl', c: 0x1d4f8c, c2: 0x0d1f3a, a: 0x9fe3ff }],
  }),
  T('lm_ebb', 'Ebbing Lament', 'normal', 'common', {
    ...lm(), text: 'Shuffle up to 3 cards from either player\'s grave into their owners\' decks.',
    fx: [cast(function* (c) { yield* ebb(c, 3); }, { cond: (c) => c.grave(c.opp).length + c.grave(c.me).length > 0 })],
    art: ['icon', { i: 'wave', c: 0x9fe3ff, c2: 0x0d1f3a, a: 0xff9fb8 }],
  }),
  T('lm_lullaby', 'Lament Lullaby', 'normal', 'epic', {
    ...lm(), text: 'When your opponent activates a unit\'s effect: negate it, then send 1 Lament unit from your deck to the grave.',
    fx: [cast(function* (c) {
      c.negateLink(c.eventLink());
      yield* c.bury(UF('lament'), { prompt: 'Send 1 Lament unit from your deck to the grave' });
    }, { when: 'effect', cond: (c) => { const a = activation(c); return !!a && a.d.kind === 'unit'; } })],
    art: ['icon', { i: 'moon', c: 0xff9fb8, c2: 0x0d1f3a, a: 0x9fe3ff }],
  }),
  B('lm_coralheart', 'Lament Coral-Heart', 'tide', 'Aqua', 5, 2000, 4000, 'rare', [{ arch: 'lament' }, { kind: 'unit' }], '1 Lament unit + 1 unit', {
    ...lm(), text: 'Bond: 1 Lament unit + 1 unit.\nArrive: Add 1 Lament Spell or Trap from your deck to your hand, then send 1 Lament unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) {
      yield* c.search({ arch: 'lament', fn: (s, u, card, d) => d.kind !== 'unit' });
      yield* c.bury(UF('lament'), { prompt: 'Send 1 Lament unit from your deck to the grave' });
    }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'lament' }).length > 0 })],
    art: ['serpent', pal('tide', { c: 0xff9fb8, c2: 0x2fa39a, coral: true, size: 1.1 })],
  }),
  B('lm_maelstrom', 'Lament Maelstrom', 'tide', 'Aqua', 7, 2600, 5200, 'epic', [{ arch: 'lament' }, { arch: 'lament' }], '2 Lament units', {
    ...lm(), text: 'Bond: 2 Lament units.\nArrive: Shuffle up to 2 cards your opponent controls into their deck.',
    fx: [arrive(function* (c) {
      const picks = yield* c.choose(oppCards(c), { kind: 'pick', count: 2, min: 1, ai: 'high', prompt: 'Shuffle up to 2 cards your opponent controls into their deck' });
      if (picks.length) yield* c.shuffleIn(picks);
    }, { cond: (c) => oppCards(c).length > 0 })],
    art: ['kraken', pal('tide', { c: 0x0d1f3a, c2: 0x9fe3ff, a: 0xff9fb8, size: 1.3 })],
  }),
  B('lm_requiem', 'Lament Requiem, Drowned Queen', 'tide', 'Aqua', 9, 3200, 6400, 'legendary', [{ arch: 'lament', mono: true }, { arch: 'lament', mono: false }], '1 Lament Forge unit + 1 Lament unit', {
    ...lm(), limit: 1, text: 'Bond: 1 Lament Forge unit + 1 Lament unit.\nQuick (once per turn): When your opponent activates a card or effect: shuffle 1 Lament card from your grave into your deck; negate the activation.',
    fx: [quick('activate', function* (c) {
      const [u] = yield* c.choose(c.grave(c.me, { arch: 'lament' }), { kind: 'pick', ai: 'low', prompt: 'Shuffle 1 Lament card from your grave into your deck' });
      if (u == null) return;
      yield* c.shuffleIn(u);
      c.negateLink(c.eventLink());
    }, { cond: (c) => !!c.eventLink() && c.grave(c.me, { arch: 'lament' }).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x0d1f3a, c2: 0xff9fb8, a: 0x9fe3ff, coils: 3, crown: true, size: 1.5 })],
  }),

  // ================================================================ RIFTBOUND
  U('rf_vigil', 'Riftbound Vigil Seer', 'aether', 'Mage', 7, 2400, 4400, 'epic', {
    ...rf(), text: 'Hand Act: If you control no units, or only Riftbound units, summon this card. Once per turn by name.\nArrive: Add 1 Riftbound card from your deck to your hand. Once per turn by name.',
    fx: [handAct(summonSelf(), { nameOnce: true, cond: (c) => canSelf(c) && onlyRift(c) }), arriveSearch({ arch: 'riftbound' })],
    art: ['mage', pal('aether', { c: 0x3a1f5f, c2: 0x9ff7ff, hat: 'hood', staff: true, size: 1.1 })],
  }),
  U('rf_strider', 'Riftbound Strider', 'aether', 'Warrior', 7, 2300, 4600, 'rare', {
    ...rf(), text: 'Hand Act: If you control a Tier 7 Riftbound unit, summon this card. Once per turn by name.\nArrive: Banish the top card of your opponent\'s deck face-down.',
    fx: [
      handAct(summonSelf(), { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, T7).length > 0 }),
      arrive(function* (c) { yield* deckFd(c, 1); }, { cond: (c) => c.s.players[c.opp].deck.length > 0 }),
    ],
    art: ['knight', pal('aether', { c: 0x3a1f5f, c2: 0xff7ad9, weapon: 'spear', helm: 'visor', size: 1.1 })],
  }),
  U('rf_breaker', 'Riftbound Breaker', 'aether', 'Warrior', 7, 2500, 4000, 'epic', {
    ...rf(), text: 'Hand Act: If your opponent controls more units than you: summon this card, then banish 1 unit your opponent controls face-down. Then you may summon 1 Tier 7 Riftbound unit from your hand. Once per turn by name.',
    fx: [handAct(function* (c) {
      if (!(yield* c.summon(c.uid))) return;
      const [t] = yield* c.choose(c.units(c.opp), { kind: 'pick', ai: 'high', prompt: 'Banish 1 unit your opponent controls face-down' });
      if (t != null) yield* c.banishFd(t);
      if (c.canSummonFrom('hand', T7) && (yield* c.ask('Summon a Tier 7 Riftbound unit from your hand?'))) yield* c.summonFrom('hand', T7);
    }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.opp).length > c.units(c.me).length })],
    art: ['knight', pal('aether', { c: 0xff7ad9, c2: 0x3a1f5f, weapon: 'hammer', helm: 'horns', size: 1.15 })],
  }),
  S('rf_nexus', 'Riftbound Nexus', 'terrain', 'rare', {
    ...rf(), text: 'Riftbound units gain 300 ATK.\nAct (once per turn by name): Add 1 Tier 7 Riftbound unit from your deck to your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && t.side === src.side && isArch(t, 'riftbound') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.search(T7); }, { nameOnce: true, cond: (c) => c.deck(c.me, T7).length > 0 }),
    ],
    art: ['icon', { i: 'portal', c: 0x3a1f5f, c2: 0x9ff7ff, a: 0xff7ad9 }],
  }),
  S('rf_breach', 'Rift Breach', 'normal', 'common', {
    ...rf(), text: 'If you control no units, or only Riftbound units: summon 1 Tier 7 Riftbound unit from your deck. You can activate only 1 Rift Breach per turn.\nWhen this card is banished: add 1 Riftbound unit from your banished cards to your hand.',
    fx: [
      cast(function* (c) { yield* c.summonFrom('deck', T7); }, { nameOnce: true, cond: (c) => onlyRift(c) && c.canSummonFrom('deck', T7) }),
      vanish(function* (c) { yield* c.returnBanished(UF('riftbound')); }, { nameOnce: true, cond: (c) => c.banished(c.me, UF('riftbound')).length > 0 }),
    ],
    art: ['icon', { i: 'portal', c: 0xff7ad9, c2: 0x3a1f5f, a: 0x9ff7ff }],
  }),
  S('rf_recall', 'Rift Recall', 'quick', 'common', {
    ...rf(), text: 'Summon 1 Riftbound unit from your banished cards.\nWhen this card is banished: draw 1 card.',
    fx: [
      cast(function* (c) { yield* c.summonFrom('banished', UF('riftbound')); }, { cond: (c) => c.canSummonFrom('banished', UF('riftbound')) }),
      vanish(function* (c) { yield* c.draw(1); }, { nameOnce: true }),
    ],
    art: ['icon', { i: 'loop', c: 0x9ff7ff, c2: 0x3a1f5f, a: 0xff7ad9 }],
  }),
  T('rf_echo', 'Rift Echo', 'normal', 'rare', {
    ...rf(), text: 'When your opponent summons a unit: summon 1 Tier 7 Riftbound unit from your deck or banished cards, then banish the top card of their deck face-down.',
    fx: [onSummon(function* (c) { yield* c.summonFrom(['deck', 'banished'], T7); yield* deckFd(c, 1); }, (c) => c.canSummonFrom(['deck', 'banished'], T7))],
    art: ['icon', { i: 'orbit', c: 0xff7ad9, c2: 0x3a1f5f, a: 0xffffff }],
  }),
  M('rf_warden', 'Riftbound Rift Warden', 'aether', 'Golem', 7, 2600, 5600, 'epic', RANK7(), {
    ...rf(), text: 'Rank Stack 7: 2 or 3 Tier 7 units, including a Riftbound unit. It enters with 1 Charge for each.\nAct (once per turn): Remove 1 Charge; summon 1 Tier 7 Riftbound unit from your hand, grave or banished cards.\nEach time a card your opponent owns is banished face-down: lock 1 of their empty unit zones until the end of their next turn (up to 3 times a turn).',
    fx: [
      act(function* (c) { yield* c.summonFrom(['hand', 'grave', 'banished'], T7); }, { cost: { counters: 1 }, cond: (c) => c.canSummonFrom(['hand', 'grave', 'banished'], T7) }),
      watch('banish', function* (c) { if (tally(c, 'locks', 3)) c.lockZone(c.opp, 'unit'); }, { cond: (c) => c.extra.fd && c.extra.side === c.opp && tallyLeft(c, 'locks', 3) }),
    ],
    art: ['golem', pal('aether', { c: 0x3a1f5f, c2: 0x9ff7ff, a: 0xff7ad9, portal: true, size: 1.35 })],
  }),
  M('rf_reaver', 'Riftbound Void Reaver', 'aether', 'Dragon', 7, 2800, 5000, 'epic', RANK7(), {
    ...rf(), text: 'Rank Stack 7: 2 or 3 Tier 7 units, including a Riftbound unit. It enters with 1 Charge for each.\nArrive: Look at your opponent\'s Forge and banish 1 card from it face-down.\nQuick (once per turn): When your opponent activates a card or effect: remove 1 Charge; banish the top card of their deck face-down.',
    fx: [
      arrive(forgeFd, { cond: (c) => c.s.players[c.opp].forge.length > 0 }),
      quick('activate', function* (c) { yield* deckFd(c, 1); }, { cost: { counters: 1 }, cond: (c) => c.s.players[c.opp].deck.length > 0 }),
    ],
    art: ['drake', pal('aether', { c: 0x1a0f2e, c2: 0xff7ad9, a: 0x9ff7ff, wings: true, size: 1.35 })],
  }),
  M('rf_sovereign', 'Riftbound Void Sovereign', 'aether', 'Dragon', 7, 3200, 6400, 'legendary', RANK7(), {
    ...rf(), limit: 1, exileAll: (s, src, { side }) => side !== src.side,
    text: 'Rank Stack 7: 2 or 3 Tier 7 units, including a Riftbound unit. It enters with 1 Charge for each.\nCards your opponent owns that would go to the grave are banished instead.\nEach time a card your opponent owns is banished: put 1 Charge on this card (up to 2 a turn).\nQuick (once per turn): When your opponent activates a card or effect: remove 1 Charge; banish 1 card on the field face-down.',
    fx: [
      watch('banish', function* (c) { if (tally(c, 'feed', 2)) yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.side === c.opp && tallyLeft(c, 'feed', 2) }),
      quick('activate', function* (c) {
        const [t] = yield* c.choose([...oppCards(c), ...c.units(c.me).filter((u) => u !== c.uid)], { kind: 'pick', ai: (s, x) => (s.cards[x].side === c.opp ? 2 : -2), prompt: 'Banish 1 card on the field face-down' });
        if (t != null) yield* c.banishFd(t);
      }, { cost: { counters: 1 }, cond: (c) => oppCards(c).length > 0 }),
    ],
    art: ['drake', pal('aether', { c: 0x0d0618, c2: 0xffd6f4, a: 0x9ff7ff, wings: true, crown: true, horns: true, size: 1.5 })],
  }),

  // ================================================================ DOODLE
  S('dd_studio', 'Doodle Studio', 'terrain', 'rare', {
    ...dd(), doodleWorld: true, theme: 'arena',
    text: 'This card is also Doodle World: Doodle units gain Swift, and cannot be destroyed by battle (they hold on with 1 HP).\nAct (once per turn for each copy): Add 1 Doodle unit from your deck to your hand.\nAct (once per turn for each copy): Pay 500 LP; choose 1 Doodle unit you control. While this card stays in play, it cannot be destroyed by card effects until the end of your opponent\'s next turn.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'doodle') ? { kw: ['swift'], battleSafe: true, ...(t.flags.studio >= s.turn ? { effectSafe: true } : {}) } : null)),
      act(function* (c) { yield* c.search(UF('doodle')); }, { cond: (c) => c.deck(c.me, UF('doodle')).length > 0 }),
      act(function* (c) {
        const [u] = yield* c.choose(c.units(c.me, { arch: 'doodle' }), { kind: 'pick', ai: (s, x) => CARDS[s.cards[x].id].atk + (CARDS[s.cards[x].id].mono ? 1000 : 0), prompt: 'Choose 1 Doodle unit to protect' });
        if (u != null) c.flag(u, 'studio', c.nextTurnOf(c.opp));
      }, { cost: { lp: 500 }, cond: (c) => c.units(c.me, { arch: 'doodle' }).length > 0 }),
    ],
    art: ['icon', { i: 'book', c: 0xffe066, c2: 0xff4f6a, a: 0x7cf0ff }],
  }),
  U('dd_stagehand', 'Doodle Stagehand', 'aether', 'Warrior', 3, 1000, 2000, 'common', {
    ...dd(), text: 'Arrive: If you control a Doodle terrain, send it to the grave, then put 1 Doodle Studio from your deck into play. Once per turn by name.',
    fx: [arrive(function* (c) {
      if (myWorld(c) != null) yield* c.toGrave(myWorld(c));
      const [u] = c.deck(c.me, STUDIO);
      if (u != null) yield* c.playTerrain(u);
    }, { nameOnce: true, cond: (c) => myWorld(c) != null && c.deck(c.me, STUDIO).length > 0 })],
    art: ['knight', pal('aether', { c: 0xffe066, c2: 0xff4f6a, weapon: 'hammer', size: 0.85 })],
  }),
  U('dd_eraser', 'Doodle Eraser Imp', 'aether', 'Fiend', 2, 700, 1400, 'rare', {
    ...DOODLE(), text: 'It can only be summoned while Doodle World is in play.\nAct (once per turn by name): Banish 1 other Doodle unit you control, then summon it again. It returns as a new card: its Arrive effects and "once per turn" effects can be used again (but not "once per turn by name").',
    fx: [act(function* (c) {
      const [u] = yield* c.choose(c.units(c.me, { arch: 'doodle', mono: false }).filter((x) => x !== c.uid), { kind: 'pick', ai: 'best', prompt: 'Banish 1 other Doodle unit, then summon it again' });
      if (u == null) return;
      yield* c.banish(u);
      if (c.zone(u) === 'banished' && c.canSummon(u)) yield* c.summon(u);
    }, { nameOnce: true, cond: (c) => c.units(c.me, { arch: 'doodle', mono: false }).some((x) => x !== c.uid) })],
    art: ['imp', pal('aether', { c: 0xff86dd, c2: 0xffffff, size: 0.6 })],
  }),
  U('dd_propmaster', 'Doodle Prop Master', 'aether', 'Mage', 4, 1600, 2600, 'common', {
    ...DOODLE(), text: 'It can only be summoned while Doodle World is in play.\nArrive (once per turn): Add 1 Doodle Trap from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'doodle', kind: 'trap' }); }, { once: true, cond: (c) => c.deck(c.me, { arch: 'doodle', kind: 'trap' }).length > 0 })],
    art: ['mage', pal('aether', { c: 0xff4f6a, c2: 0xffe066, hat: 'top', staff: true })],
  }),
  U('dd_scrap', 'Doodle Scrap Collector', 'aether', 'Beast', 3, 1200, 2200, 'common', {
    ...DOODLE(), text: 'It can only be summoned while Doodle World is in play.\nArrive: Add 1 Doodle Spell or Trap from your grave to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.recover({ arch: 'doodle', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.grave(c.me, { arch: 'doodle', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['beast', pal('aether', { c: 0xc9c3b5, c2: 0xff86dd, ears: true, tail: true, size: 0.8 })],
  }),
  U('dd_finale', 'Doodle Grand Finale', 'aether', 'Dragon', 7, 2500, 5000, 'epic', {
    ...DOODLE(), offer: archOffer('doodle'),
    text: 'It can only be summoned while Doodle World is in play. If you control a Doodle unit, this needs only 1 offering.\nWhile you control 2 or more other Doodle units: it is Unblockable, and it gains 1000 ATK while attacking directly.\nWhile no Doodle World is in play, it cannot attack.',
    fx: [aura((s, src, t) => {
      if (!self(src, t)) return null;
      if (!inDoodle(s)) return { noAttack: true };
      if (otherDoodles(s, src) < 2) return null;
      return { kw: ['unblockable'], atk: attacking(s, t, 'direct') ? 1000 : 0 };
    })],
    art: ['drake', pal('aether', { c: 0xff86dd, c2: 0xffe066, a: 0x7cf0ff, wings: true, crown: true, size: 1.35 })],
  }),
  S('dd_draft', 'Rough Draft', 'normal', 'common', {
    ...dd(), text: 'Draw 2 cards, then send 1 card from your hand to the grave.',
    fx: [cast(function* (c) { yield* c.draw(2); yield* c.discard(c.me, 1); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['icon', { i: 'scroll', c: 0xffffff, c2: 0xff4f6a, a: 0xffe066 }],
  }),
  T('dd_gag', 'Doodle Gag Reel', 'normal', 'epic', {
    ...dd(), text: 'Counter Trap. Activate only while Doodle World is in play and you control 2 or more Doodle units: When your opponent activates a card or effect: negate it, then destroy that card.',
    fx: [cast(function* (c) {
      const l = c.eventLink();
      c.negateLink(l);
      if (l && c.s.cards[l.uid] && c.onField(l.uid)) yield* c.destroy(l.uid);
    }, { when: 'activate', cond: (c) => !!c.eventLink() && inDoodle(c.s) && c.units(c.me, { arch: 'doodle' }).length >= 2 })],
    art: ['icon', { i: 'curtain', c: 0xff4f6a, c2: 0xffe066, a: 0xffffff }],
  }),
];

export const CX_B_SET = LIST.map((c) => ({ set: 'cx', ...c }));
// Second Solo paths for the three archetypes, rewarding their new cards.
export const SOLO_CX_B = buildSolo(LIST, {
  lament2: { arch: 'lament', path: 'The Drowned Requiem', rewards: ['lm_shellcaller', 'lm_lullaby', 'lm_coralheart', 'lm_requiem'], people: [['Shellcaller', 'Lament', 'Every shell she opens sinks a friend.'], ['Dolorine', 'Lament', 'She sinks, and something bigger surfaces.'], ['Coral-Heart', 'Lament', 'It grows from what the tide gives back.'], ['Requiem', 'Drowned Queen', 'Your grave washes back into the sea.']] },
  riftbound2: { arch: 'riftbound', path: 'The Void Throne', rewards: ['rf_strider', 'rf_echo', 'rf_warden', 'rf_sovereign'], people: [['Strider', 'Riftbound', 'Each step takes a card out of your deck forever.'], ['Vigil', 'Seer', 'Two Tier 7s, then a Rank 7.'], ['Warden', 'Rift', 'Every card she hides locks a zone.'], ['Sovereign', 'The Void', 'Nothing of yours reaches the grave again.']] },
  doodle2: { arch: 'doodle', path: 'The Doodle Studio', rewards: ['dd_stagehand', 'dd_gag', 'dd_studio', 'dd_finale'], people: [['Stagehand', 'Doodle', 'He swaps the set before you notice.'], ['Prop Master', 'Doodle', 'Every prop is a trap.'], ['Eraser', 'Doodle', 'Rub it out, draw it again.'], ['Grand Finale', 'Doodle', 'The show ends with a direct hit.']] },
});

export const EXACT_CX_B = {
  lament: {
    starter: starterOf([['lm_shellcaller', 3], ['lm_dirge', 3], ['lm_grotto', 2], ['lm_tablet', 2], ['lm_reino', 1], ['lm_siren', 3], ['lm_dolor', 3], ['lm_mourner', 2], ['lm_tear', 2], ['lm_undertow', 2], ['lm_tearfall', 1],
      ['lm_ebb', 2], ['lm_tidewarden', 2], ['lm_lullaby', 2], ['lm_kelpie', 2]], [['lm_coralheart', 3], ['lm_maelstrom', 2], ['lm_requiem', 1], ['lm_primeval', 1]]),
    champion: {
      name: 'Lament Drowned Requiem',
      main: [['lm_shellcaller', 3], ['lm_dirge', 3], ['lm_grotto', 2], ['lm_tablet', 2], ['lm_reino', 1], ['lm_siren', 3], ['lm_dolor', 3], ['lm_mourner', 2], ['lm_tear', 2], ['lm_undertow', 2], ['lm_tearfall', 1],
        ['lm_ebb', 2], ['lm_tidewarden', 2], ['lm_tidewitch', 1], ['lm_lullaby', 2], ['lm_kelpie', 1], ['lm_mermaid', 1], ['ht_gamma', 2], ['ht_ogre', 2], ['n_nullwisp', 1], ['mg_echo', 2]],
      forge: [['lm_coralheart', 3], ['lm_maelstrom', 2], ['lm_requiem', 1], ['lm_kaleido', 1], ['lm_rulkallos', 1], ['lm_primeval', 2]],
    },
  },
  riftbound: {
    starter: starterOf([['rf_vigil', 3], ['rf_shangri', 2], ['rf_strider', 3], ['rf_nexus', 2], ['rf_unity', 2], ['rf_wanderer', 2], ['rf_breach', 3], ['rf_recall', 2], ['rf_echo', 2], ['rf_breaker', 2], ['rf_zenet', 2]],
      [['rf_warden', 2], ['rf_reaver', 2], ['rf_sovereign', 1]]),
    champion: {
      name: 'Riftbound Void Throne',
      main: [['rf_vigil', 3], ['rf_shangri', 2], ['rf_strider', 3], ['rf_nexus', 2], ['rf_unity', 2], ['rf_wanderer', 2], ['rf_breach', 3], ['rf_recall', 2], ['rf_echo', 2], ['rf_breaker', 2], ['rf_fenrir', 1], ['rf_lantern', 1],
        ['ht_gamma', 2], ['ht_ogre', 2], ['ht_bell', 2], ['rf_ogre', 2], ['mg_echo', 2], ['n_nullwisp', 2], ['vs_bloodrite', 3]],
      forge: [['rf_warden', 3], ['rf_reaver', 2], ['rf_sovereign', 1], ['rf_emperor', 1], ['rf_ariseheart', 1]],
    },
  },
  doodle: {
    starter: starterOf([['dd_studio', 3], ['dd_stagehand', 3], ['dd_eraser', 2], ['dd_propmaster', 3], ['dd_scrap', 2], ['dd_finale', 2], ['dd_draft', 3], ['dd_gag', 2], ['dd_bunny', 2], ['dd_kingdom', 1], ['dd_contents', 2], ['dd_mermaid', 2], ['dd_dragon', 1], ['dd_kuribit', 1]],
      [['dd_fusion', 3], ['dd_cyber', 1], ['dd_ultimate', 1]]),
    champion: {
      name: 'Doodle Studio Premiere',
      main: [['dd_studio', 3], ['dd_stagehand', 3], ['dd_eraser', 2], ['dd_propmaster', 3], ['dd_scrap', 2], ['dd_finale', 2], ['dd_draft', 3], ['dd_gag', 2], ['dd_bunny', 2], ['dd_kingdom', 1], ['dd_contents', 2],
        ['dd_mermaid', 2], ['dd_dragon', 1], ['dd_magician', 1], ['dd_kuribit', 1], ['dd_copycat', 1], ['ht_gamma', 2], ['ht_ogre', 2], ['mg_echo', 2], ['n_nullwisp', 2], ['vs_bloodrite', 1]],
      forge: [['dd_fusion', 3], ['dd_cyber', 2], ['dd_ultimate', 1], ['dd_trihead', 1]],
    },
  },
};
