// Combo expansion, part F: new support for three older decks, with exact lists and second Solo paths.
//   Virtual Realm   Lasting engine cards placed face-up from the deck, units that point at one of them to
//                   send a card of another type and summon themselves, Tier 3 and 6 Tuners for two Tune 9s,
//                   a reusable removal Trap, a Tune 9 that comes back, and a Rank 9 that locks an Element
//   Delver          six small Golem Tuners, each summoning itself its own way and digging 4 deep for a
//                   non-Tuner Golem, hits with extra jobs, the Deepstone Colossus, and Forge payoffs
//   Plumewild       Tier 1 Birds that call each other, Rank 1s (search, bounce, direct attack, a wipe on
//                   top), a grave Bond, and the Sky Matriarch that brings a negating Cardinal at the end
import { CARDS, isTuner } from '../engine/core.js';
import {
  pal, arrive, act, cast, aura, handAct, quick, canSelf, U, M, B, S, T, buried, echo, fall, ambush, returned,
  backAct, backQuick, atEnd,
} from './cardkit.js';
import { A, live, buildSolo } from './nxkit.js';
import { starterOf } from './set-cx-a.js';

const vr = A('vrealm'), dv = A('delver'), pw = A('plumewild');
const oppCards = (c) => [...c.units(c.opp), ...c.backs(c.opp)];
const allCards = (c) => [...c.units(c.me), ...c.backs(c.me), ...oppCards(c)];

// ================================================================ Virtual Realm helpers
const VR_LASTING = { arch: 'vrealm', fn: (s, u, card, d) => (d.kind === 'spell' || d.kind === 'trap') && d.sub === 'cont' };
const VR_UNIT = { arch: 'vrealm', kind: 'unit', mono: false };
// Face-up Virtual Realm Spells and Traps you control (the engine cards the extenders point at).
const vrUp = (c) => c.backs(c.me).filter((u) => c.faceUp(u) && c.d(u).arch === 'vrealm' && (c.d(u).kind === 'spell' || c.d(u).kind === 'trap'));
// Place 1 card from the deck face-up in your back row (a Lasting card works at once).
function* placeUp(c, f) {
  const opts = c.deck(c.me, f);
  if (!opts.length || c.freeBack(c.me) <= 0) return null;
  const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Place 1 Virtual Realm Lasting card face-up in your back row' });
  if (u == null) return null;
  yield* c.setCard(u);
  if (c.s.cards[u] && c.s.cards[u].zone === 'back') { c.s.cards[u].faceUp = true; yield* c.say(`${c.d(u).name} is placed face-up.`); }
  return u;
}
// "Point at 1 face-up Virtual Realm Spell or Trap you control; send 1 Virtual Realm card of another card type
// (unit, Spell or Trap) from your deck to the grave; summon this card."
const otherType = (c, t) => ({ arch: 'vrealm', fn: (s, u, card, d) => d.kind !== c.d(t).kind });
const linkCond = (c) => canSelf(c) && dumpCond(c);
function* dump(c) {
  const opts = vrUp(c).filter((t) => c.deck(c.me, otherType(c, t)).length > 0);
  const [t] = yield* c.choose(opts, { kind: 'target', ai: 'best', prompt: 'Choose 1 face-up Virtual Realm Spell or Trap you control' });
  if (t == null) return [];
  return yield* c.bury(otherType(c, t), { prompt: `Send 1 Virtual Realm card that is not a ${c.d(t).kind === 'spell' ? 'Spell' : 'Trap'} to the grave` });
}
const dumpCond = (c) => vrUp(c).some((t) => c.deck(c.me, otherType(c, t)).length > 0);
function* linkUp(c) {
  const sent = yield* dump(c);
  if (sent.length && canSelf(c)) yield* c.summon(c.uid);
}
const LINK_TEXT = 'Hand Act: Choose 1 face-up Virtual Realm Spell or Trap you control; send 1 Virtual Realm card of a different card type (unit, Spell or Trap) from your deck to the grave, then summon this card. Once per turn by name.';
// Firewall: one use a turn, from either of its two effects.
const fwReady = (c) => c.card.flags.fwTurn !== c.s.turn && c.grave(c.me, { arch: 'vrealm' }).some((u) => c.canBanish(u)) && allCards(c).length > 0;
function* firewall(c) {
  c.card.flags.fwTurn = c.s.turn;
  const b = yield* c.banishFrom('grave', { arch: 'vrealm' }, { prompt: 'Banish 1 Virtual Realm card from your grave' });
  if (!b.length) return;
  const [t] = yield* c.choose(allCards(c).filter((u) => c.onField(u)), { kind: 'target', ai: (s, u) => (s.cards[u].side !== c.me ? 10 + CARDS[s.cards[u].id].atk / 1000 : -10), prompt: 'Destroy 1 card on the field' });
  if (t != null) yield* c.destroy(t);
}
const VR_TUNE = { tune: true, min: 2, max: 3, some: (d) => d.arch === 'vrealm' };

// ================================================================ Delver helpers
const HIT = { kind: 'unit', kin: 'Golem', fn: (s, u, card, d) => !isTuner(d) && d.tier <= 4 };
const STONE = { kind: 'unit', el: 'stone' };
const DV_TUNER = { arch: 'delver', kind: 'unit', fn: (s, u, card, d) => isTuner(d) };
// Every Delver Tuner digs the same way: look at the top 4 cards, summon 1 non-Tuner Golem (Tier 4 or lower)
// among them, put the rest on the bottom.
const dig = arrive(function* (c) { yield* c.excavate(4, HIT, { to: 'summon', prompt: 'Summon 1 non-Tuner Golem (Tier 4 or lower)' }); },
  { nameOnce: true, cond: (c) => c.deck(c.me).length > 0 && c.free(c.me) > 0 });
const DIG_TEXT = 'Arrive: Look at the top 4 cards of your deck; you can summon 1 non-Tuner Golem (Tier 4 or lower) among them. Put the rest on the bottom of your deck. Once per turn by name.';
const tunerText = (how) => `Tuner.\n${how}\n${DIG_TEXT}`;
const nonTunerStone = (c) => c.units(c.me, { el: 'stone' }).some((u) => !isTuner(c.d(u)));
// Colossus' search: Golems whose Tiers total exactly 4 (one Tier 4, or two that add up to 4).
function* searchFour(c) {
  const pool = c.deck(c.me, { kind: 'unit', kin: 'Golem' }).filter((u) => c.d(u).tier <= 4);
  if (!pool.length) return;
  const [a] = yield* c.choose(pool, { kind: 'search', ai: 'best', prompt: 'Add Golems whose Tiers total exactly 4: choose the first' });
  if (a == null) return;
  const need = 4 - c.d(a).tier;
  let b = null;
  if (need > 0) {
    const rest = pool.filter((u) => u !== a && c.d(u).tier === need);
    if (!rest.length) return;
    [b] = yield* c.choose(rest, { kind: 'search', ai: 'best', prompt: `Choose a Tier ${need} Golem to add with it` });
    if (b == null) return;
  }
  for (const u of [a, b].filter((x) => x != null)) yield* c.search({ fn: (s, x) => x === u });
}
const canFour = (c) => {
  const t = c.deck(c.me, { kind: 'unit', kin: 'Golem' }).map((u) => c.d(u).tier);
  return t.includes(4) || (t.includes(1) && t.includes(3)) || t.filter((x) => x === 2).length >= 2;
};

// ================================================================ Plumewild helpers
const PW_BIRD = { arch: 'plumewild', kind: 'unit', kin: 'Bird', mono: false };
const PW_T1 = { ...PW_BIRD, maxTier: 1 };
const PW_RANK = { arch: 'plumewild', fn: (s, u, card, d) => !!(d.stack && d.stack.rank != null) };
const BIRD = { kind: 'unit', kin: 'Bird' };
const WING = { kind: 'unit', fn: (s, u, card, d) => d.kin === 'Beast' || d.kin === 'Bird' };
const PW_BOND = { arch: 'plumewild', mono: true, fn: (s, u, card, d) => !!d.bond };
const R1 = { rank: 1, min: 2, max: 3, each: (d) => d.kin === 'Bird' };
function* chargeRank(c) {
  const [r] = yield* c.choose(c.units(c.me, PW_RANK), { kind: 'target', ai: 'best', prompt: 'Choose 1 Plumewild Rank to gain 1 Charge' });
  if (r != null) yield* c.addCharge(r, 1);
}
// Cardinal: up to twice a turn.
const cardinalUses = (c) => (c.card.flags.cardinal && c.card.flags.cardinal.turn === c.s.turn ? c.card.flags.cardinal.n : 0);
const faceUpMine = (c) => [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid && c.faceUp(u));

const LIST = [
  // ================================================================ VIRTUAL REALM
  U('vr_crane', 'Virtual Realm Signal Crane', 'tide', 'Psychic', 3, 1200, 2000, 'rare', {
    ...vr(), text: 'Arrive: Place 1 Virtual Realm Lasting Spell or Trap from your deck face-up in your back row. Once per turn by name.',
    fx: [arrive(function* (c) { yield* placeUp(c, VR_LASTING); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, VR_LASTING).length > 0 })],
    art: ['beast', pal('tide', { c: 0xf4f8ff, c2: 0x2f9fd8, a: 0xff4fd8, wings: true, tail: 'long', size: 0.7 })],
  }),
  S('vr_uplink', 'Virtual Realm Uplink', 'normal', 'common', {
    ...vr(), text: 'Place 1 Virtual Realm Lasting Spell or Trap from your deck face-up in your back row. You can activate only 1 Virtual Realm Uplink per turn.',
    fx: [cast(function* (c) { yield* placeUp(c, VR_LASTING); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 1 && c.deck(c.me, VR_LASTING).length > 0 })],
    art: ['icon', { i: 'portal', c: 0x2f9fd8, c2: 0x15101f, a: 0xff4fd8 }],
  }),
  S('vr_pagoda', 'Virtual Realm Jade Pagoda', 'cont', 'rare', {
    ...vr(), text: 'Lasting. Virtual Realm units you control gain 300 ATK.\nBack Act (once per turn): Add 1 Virtual Realm unit from your banished cards to your hand.',
    fx: [cast(function* () {}),
      aura((s, src, t) => (t.side === src.side && t.zone === 'unit' && CARDS[t.id].arch === 'vrealm' ? { atk: 300 } : null)),
      backAct(function* (c) { const [u] = yield* c.choose(c.banished(c.me, VR_UNIT), { kind: 'recover', ai: 'best', prompt: 'Add 1 Virtual Realm unit from your banished cards to your hand' }); if (u != null) yield* c.addToHand(u); },
        { once: true, cond: (c) => c.banished(c.me, VR_UNIT).length > 0 })],
    art: ['icon', { i: 'temple', c: 0x6fd38e, c2: 0x15101f, a: 0x2f9fd8 }],
  }),
  T('vr_firewall', 'Virtual Realm Firewall', 'cont', 'epic', {
    ...vr(), text: 'Lasting.\nOnce per turn, during either player\'s turn (Back Act, or Quick in answer to your opponent): Banish 1 Virtual Realm card from your grave; destroy 1 card on the field.',
    fx: [cast(function* () {}), backAct(firewall, { cond: fwReady }), backQuick('any', firewall, { cond: fwReady })],
    art: ['icon', { i: 'wall', c: 0x2f9fd8, c2: 0x15101f, a: 0xff4fd8 }],
  }),
  U('vr_fox', 'Virtual Realm Cipher Fox', 'tide', 'Psychic', 3, 1000, 1500, 'rare', {
    ...vr(), tuner: true, text: 'Tuner.\nArrive: Choose 1 face-up Virtual Realm Spell or Trap you control; send 1 Virtual Realm card of a different card type (unit, Spell or Trap) from your deck to the grave. Once per turn by name.',
    fx: [arrive(dump, { nameOnce: true, cond: dumpCond })],
    art: ['beast', pal('tide', { c: 0xf4f8ff, c2: 0xff4fd8, a: 0x2f9fd8, ears: 'point', tail: 'bushy', size: 0.65 })],
  }),
  U('vr_carp', 'Virtual Realm Lantern Carp', 'tide', 'Wyrm', 6, 2100, 3500, 'rare', {
    ...vr(), text: LINK_TEXT,
    fx: [handAct(linkUp, { nameOnce: true, cond: linkCond })],
    art: ['serpent', pal('tide', { c: 0xff8a3c, c2: 0xf4f8ff, a: 0xffe066, size: 0.9 })],
  }),
  U('vr_tortoise', 'Virtual Realm Jade Tortoise', 'tide', 'Wyrm', 6, 1500, 4000, 'rare', {
    ...vr(), tuner: true, text: 'Tuner.\nEcho: If you control a face-up Virtual Realm Spell or Trap, summon this card from your grave. Once per turn by name.',
    fx: [echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && vrUp(c).length > 0 })],
    art: ['golem', pal('tide', { c: 0x6fd38e, c2: 0x2f5f4a, a: 0xffe066, size: 0.85 })],
  }),
  M('vr_azure', 'Virtual Realm Azure Sovereign', 'tide', 'Wyrm', 9, 3000, 6000, 'epic', VR_TUNE, {
    ...vr(), text: 'Tune: 1 Tuner + 1 or more non-Tuner units, including a Virtual Realm unit (Tiers totalling 9).\nArrive: Add 1 Virtual Realm unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search(VR_UNIT); }, { nameOnce: true, cond: (c) => c.deck(c.me, VR_UNIT).length > 0 })],
    art: ['drake', pal('tide', { c: 0x2f9fd8, c2: 0xf4f8ff, a: 0xffe066, horns: true, size: 1.3 })],
  }),
  M('vr_vermilion', 'Virtual Realm Vermilion Sovereign', 'tide', 'Wyrm', 9, 2900, 5500, 'epic', VR_TUNE, {
    ...vr(), text: 'Tune: 1 Tuner + 1 or more non-Tuner units, including a Virtual Realm unit (Tiers totalling 9).\nArrive: Summon 1 Tier 6 or lower Virtual Realm unit from your grave. Once per turn by name.\nEcho: If you control a face-up Virtual Realm Spell or Trap: banish 2 other Virtual Realm cards from your grave; summon this card. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', { ...VR_UNIT, maxTier: 6 }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { ...VR_UNIT, maxTier: 6 }) }),
      echo(function* (c) { const b = yield* c.banishFrom('grave', { arch: 'vrealm' }, { count: 2, prompt: 'Banish 2 other Virtual Realm cards from your grave' }); if (b.length === 2 && canSelf(c)) yield* c.summon(c.uid); },
        { nameOnce: true, cond: (c) => canSelf(c) && vrUp(c).length > 0 && c.grave(c.me, { arch: 'vrealm' }).filter((u) => u !== c.uid && c.canBanish(u)).length >= 2 }),
    ],
    art: ['drake', pal('tide', { c: 0xd8432f, c2: 0xffe066, a: 0xf4f8ff, horns: true, size: 1.3 })],
  }),
  M('vr_arbiter', 'Virtual Realm Heavenly Arbiter', 'tide', 'Wyrm', 9, 3300, 7000, 'legendary', { rank: 9, min: 2, max: 2, forgeMats: true }, {
    ...vr(), limit: 1,
    text: 'Rank Stack 9: 2 Tier 9 units (Forge units can be materials). It enters with 1 Charge for each.\nQuick (once per turn, either player\'s turn): Remove 1 Charge; choose 1 unit your opponent controls. Until the end of this turn, their units of that Element have their effects negated and cannot attack (this includes units they summon later this turn). Their cards in the hand, grave and banished zone are not affected.',
    fx: [quick('any', function* (c) {
      const [t] = yield* c.choose(c.units(c.opp), { kind: 'target', ai: 'high', prompt: 'Choose 1 unit: its Element is locked' });
      if (t == null) return;
      c.muteElement(c.opp, c.d(t).el);
    }, { cost: { counters: 1 }, cond: (c) => c.units(c.opp).length > 0 })],
    art: ['drake', pal('tide', { c: 0xf4f8ff, c2: 0x2f9fd8, a: 0xff4fd8, horns: true, wings: true, size: 1.5 })],
  }),

  // ================================================================ DELVER
  U('dv_pebblet', 'Delver Pebblet', 'stone', 'Golem', 1, 300, 1000, 'common', {
    ...dv(), tuner: true, text: tunerText('Echo: If you control no units, summon this card from your grave. Once per turn by name.'),
    fx: [echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me).length === 0 }), dig],
    art: ['golem', pal('stone', { c: 0x9a8f7a, c2: 0x5f645e, a: 0x9fe3ff, size: 0.45 })],
  }),
  U('dv_flintling', 'Delver Flintling', 'stone', 'Golem', 2, 600, 1200, 'common', {
    ...dv(), tuner: true, text: tunerText('Echo: If you control a non-Tuner stone unit, summon this card from your grave. Once per turn by name.'),
    fx: [echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && nonTunerStone(c) }), dig],
    art: ['golem', pal('stone', { c: 0x3a3a44, c2: 0xff8a3c, a: 0xffe066, size: 0.5 })],
  }),
  U('dv_micaling', 'Delver Micaling', 'stone', 'Golem', 2, 500, 1200, 'common', {
    ...dv(), tuner: true, text: tunerText('Echo: If you control a Delver Forge unit, summon this card from your grave. Once per turn by name.'),
    fx: [echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, { arch: 'delver', mono: true }).length > 0 }), dig],
    art: ['golem', pal('stone', { c: 0xd9d4c6, c2: 0x9fe3ff, a: 0xffffff, size: 0.5 })],
  }),
  U('dv_quartzling', 'Delver Quartzling', 'stone', 'Golem', 3, 800, 1600, 'rare', {
    ...dv(), tuner: true, text: tunerText('Echo: Banish 1 other stone unit from your grave; summon this card. Once per turn by name.'),
    fx: [echo(function* (c) { const b = yield* c.banishFrom('grave', STONE, { prompt: 'Banish 1 other stone unit from your grave' }); if (b.length && canSelf(c)) yield* c.summon(c.uid); },
      { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, STONE).some((u) => u !== c.uid && c.canBanish(u)) }), dig],
    art: ['golem', pal('stone', { c: 0xff86dd, c2: 0xd9d4c6, a: 0xffffff, size: 0.55 })],
  }),
  U('dv_shaleling', 'Delver Shaleling', 'stone', 'Golem', 1, 200, 800, 'rare', {
    ...dv(), tuner: true, text: tunerText('When this card is sent from your deck to the grave: summon it. Once per turn by name.'),
    fx: [buried(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => c.extra.from === 'deck' && canSelf(c) }), dig],
    art: ['golem', pal('stone', { c: 0x4a4f5a, c2: 0x2b2f3a, a: 0x9fe3ff, size: 0.45 })],
  }),
  U('dv_cobbleguard', 'Delver Cobbleguard', 'stone', 'Golem', 3, 900, 2000, 'rare', {
    ...dv(), tuner: true, text: tunerText('Ambush: When your opponent summons a unit: summon this card from your hand. Once per turn by name.'),
    fx: [ambush('summon', function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.extra.player === c.opp }), dig],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x5f645e, a: 0xd9a03c, shield: true, size: 0.6 })],
  }),
  U('dv_bulwark', 'Delver Bulwark', 'stone', 'Golem', 4, 1500, 4000, 'rare', {
    ...dv(), text: 'Arrive: Until the end of this turn, stone units you control cannot be destroyed by card effects. Once per turn by name.',
    fx: [arrive(function* (c) { for (const u of c.units(c.me, { el: 'stone' })) c.flag(u, 'effectSafe'); }, { nameOnce: true })],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x3a3a44, a: 0x9fe3ff, shield: true, size: 0.9 })],
  }),
  U('dv_geodegolem', 'Delver Geode Golem', 'stone', 'Golem', 4, 1700, 3000, 'rare', {
    ...dv(), text: 'Arrive: Summon 1 Delver Tuner from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', DV_TUNER); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', DV_TUNER) })],
    art: ['golem', pal('stone', { c: 0x5f645e, c2: 0xb48cff, a: 0xff86dd, size: 0.9 })],
  }),
  U('dv_stalagmite', 'Delver Stalagmite', 'stone', 'Golem', 3, 1300, 2600, 'common', {
    ...dv(), text: 'Arrive: Put 1 stone unit from your deck on top of your deck (the next card you dig up). Once per turn by name.',
    fx: [arrive(function* (c) {
      const [u] = yield* c.choose(c.deck(c.me, STONE), { kind: 'pick', ai: 'best', prompt: 'Put 1 stone unit on top of your deck' });
      if (u == null) return;
      yield* c.shuffleDeck();
      yield* c.toDeckTop(u);
    }, { nameOnce: true, cond: (c) => c.deck(c.me, STONE).length > 0 })],
    art: ['golem', pal('stone', { c: 0x9a8f7a, c2: 0xd9d4c6, a: 0x9fe3ff, size: 0.75 })],
  }),
  U('dv_colossus', 'Delver Deepstone Colossus', 'stone', 'Golem', 8, 2900, 6000, 'epic', {
    ...dv(), noNormal: true,
    text: 'Cannot be Normal Summoned.\nHand Act: Banish 2 other stone units from your hand and/or grave; summon this card. Once per turn by name.\nWhen this card is sent from the field to the grave: add Golems from your deck to your hand whose Tiers total exactly 4 (1 Tier 4, or 2 Golems such as Tier 1 + Tier 3 or Tier 2 + Tier 2). Once per turn by name.',
    fx: [
      handAct(function* (c) { const b = yield* c.banishFrom(['hand', 'grave'], STONE, { count: 2, prompt: 'Banish 2 other stone units from your hand and/or grave' }); if (b.length === 2 && canSelf(c)) yield* c.summon(c.uid); },
        { nameOnce: true, cond: (c) => canSelf(c) && [...c.hand(c.me, STONE), ...c.grave(c.me, STONE)].filter((u) => u !== c.uid && c.canBanish(u)).length >= 2 }),
      fall(searchFour, { nameOnce: true, cond: (c) => c.zone(c.uid) === 'grave' && canFour(c) }),
    ],
    art: ['golem', pal('stone', { c: 0x5f645e, c2: 0x3a3a44, a: 0x9fe3ff, size: 1.45 })],
  }),
  B('dv_faultrift', 'Delver Fault Rift', 'stone', 'Golem', 4, 1800, 3000, 'rare', [STONE, STONE], '2 stone units', {
    ...dv(), text: 'Bond: 2 stone units (Bond Rating 2).\nArrive: Send up to 2 stone units from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(STONE, { count: 2, min: 1, max: 2, prompt: 'Send up to 2 stone units from your deck to the grave' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, STONE).length > 0 })],
    art: ['golem', pal('stone', { c: 0x2b2f3a, c2: 0xff8a3c, a: 0xffe066, size: 1.0 })],
  }),
  M('dv_quakeheart', 'Delver Quakeheart Sovereign', 'stone', 'Golem', 9, 3100, 6000, 'epic', { tune: true, min: 2, max: 3, some: (d) => d.el === 'stone' && !isTuner(d) }, {
    ...dv(), text: 'Tune: 1 Tuner + 1 or more non-Tuner stone units (Tiers totalling 9).\nQuick (once per turn): When your opponent activates an effect of a card in their hand or grave (a Flash, Ambush, Hand Act or Echo): negate it.',
    fx: [quick('activate', function* (c) { c.negateLink(c.eventLink()); }, {
      cond: (c) => { const l = c.eventLink(); if (!l) return false; const e = CARDS[l.id] && CARDS[l.id].fx[l.eff]; return !!e && ['flash', 'ambush', 'handAct', 'echo', 'beyond'].includes(e.kind); },
    })],
    art: ['golem', pal('stone', { c: 0x3a3a44, c2: 0xd8432f, a: 0xffe066, crown: true, size: 1.4 })],
  }),
  M('dv_citadel', 'Delver Geode Citadel', 'stone', 'Golem', 4, 2400, 4500, 'rare', { rank: 4, min: 2, max: 3, each: (d) => d.el === 'stone' }, {
    ...dv(), text: 'Rank Stack 4: 2 or 3 Tier 4 stone units. It enters with 1 Charge for each.\nQuick (once per turn): When your opponent summons a unit: remove 1 Charge; banish it.',
    fx: [quick('summon', function* (c) { const u = c.extra.uid; if (live(c, u)) yield* c.banish(u); },
      { cost: { counters: 1 }, cond: (c) => c.extra.player === c.opp && live(c, c.extra.uid) && c.canBanish(c.extra.uid) })],
    art: ['golem', pal('stone', { c: 0xb48cff, c2: 0x5f645e, a: 0xff86dd, size: 1.15 })],
  }),

  // ================================================================ PLUMEWILD
  U('pw_swallow', 'Plumewild Swallow', 'grove', 'Bird', 1, 300, 800, 'rare', {
    ...pw(), text: 'Echo: If you control a Plumewild Bird, summon this card from your grave. Once per turn by name.\nWhen this card is returned from your field to your hand: summon it at once. Once per turn by name.',
    fx: [
      echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, PW_BIRD).length > 0 }),
      returned(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => c.zone(c.uid) === 'hand' && canSelf(c) }),
    ],
    art: ['bird', pal('grove', { c: 0x2f5fa8, c2: 0xf4f8ff, a: 0xd8432f, size: 0.5 })],
  }),
  U('pw_finch', 'Plumewild Finch', 'grove', 'Bird', 1, 400, 800, 'common', {
    ...pw(), text: 'Echo: If you control a Plumewild Rank, summon this card from your grave. Once per turn by name.\nArrive: Summon 1 Tier 1 Plumewild Bird from your hand or grave, except Plumewild Finch. Once per turn by name.',
    fx: [
      echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, PW_RANK).length > 0 }),
      arrive(function* (c) { yield* c.summonFrom(['hand', 'grave'], { ...PW_T1, notId: 'pw_finch' }); }, { nameOnce: true, cond: (c) => c.canSummonFrom(['hand', 'grave'], { ...PW_T1, notId: 'pw_finch' }) }),
    ],
    art: ['bird', pal('grove', { c: 0xffe066, c2: 0x3a3a44, a: 0xff8a3c, size: 0.45 })],
  }),
  U('pw_starling', 'Plumewild Starling', 'grove', 'Bird', 1, 300, 600, 'common', {
    ...pw(), text: 'Hand Act: Send this card to the grave; 1 Plumewild Rank you control gains 1 Charge. Once per turn by name.\nEcho: Banish this card; 1 Plumewild Rank you control gains 1 Charge. Once per turn by name.',
    fx: [
      handAct(function* (c) { yield* c.discardCards(c.uid); yield* chargeRank(c); }, { nameOnce: true, cond: (c) => c.units(c.me, PW_RANK).length > 0 }),
      echo(function* (c) { yield* c.banish(c.uid); yield* chargeRank(c); }, { nameOnce: true, cond: (c) => c.units(c.me, PW_RANK).length > 0 }),
    ],
    art: ['bird', pal('grove', { c: 0x15101f, c2: 0x9fe3ff, a: 0xffe066, size: 0.45 })],
  }),
  U('pw_cardinal', 'Plumewild Cardinal', 'grove', 'Bird', 1, 500, 1000, 'epic', {
    ...pw(), text: 'Arrive: Summon 1 Tier 1 Plumewild Bird from your grave. Once per turn by name.\nQuick (up to twice per turn): When your opponent activates a card or effect: return 1 other face-up card you control to the hand; negate the activation.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', { ...PW_T1, notId: 'pw_cardinal' }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { ...PW_T1, notId: 'pw_cardinal' }) }),
      quick('activate', function* (c) {
        const [u] = yield* c.choose(faceUpMine(c), { kind: 'cost', ai: (s, x) => (CARDS[s.cards[x].id].id === 'pw_swallow' ? 10 : CARDS[s.cards[x].id].mono ? 2 : 0), prompt: 'Return 1 other face-up card you control to the hand' });
        if (u == null) return;
        c.card.flags.cardinal = { turn: c.s.turn, n: cardinalUses(c) + 1 };
        const l = c.eventLink();
        yield* c.bounce(u);
        c.negateLink(l);
      }, { repeat: true, cond: (c) => cardinalUses(c) < 2 && !!c.eventLink() && faceUpMine(c).length > 0 }),
    ],
    art: ['bird', pal('grove', { c: 0xd8432f, c2: 0x15101f, a: 0xffe066, crest: true, size: 0.55 })],
  }),
  S('pw_featherfall', 'Plumewild Featherfall', 'normal', 'rare', {
    ...pw(), text: 'Bond Summon 1 Plumewild Bond unit, using Beasts and Birds in your grave as materials (they are banished). For the rest of this turn, you cannot summon units except Beasts and Birds. You can activate only 1 Plumewild Featherfall per turn.',
    fx: [cast(function* (c) { c.lock(c.me, 'only:beastBird'); yield* c.bondUsing(c.grave(c.me, WING), PW_BOND); }, { nameOnce: true, cond: (c) => c.canBondUsing(c.grave(c.me, WING), PW_BOND) })],
    art: ['icon', { i: 'feather', c: 0xf4f8ff, c2: 0x2f5f4a, a: 0xd8432f }],
  }),
  M('pw_chorus', 'Plumewild Dawn Chorus', 'grove', 'Bird', 1, 1200, 2500, 'rare', R1, {
    ...pw(), text: 'Rank Stack 1: 2 or 3 Tier 1 Birds. It enters with 1 Charge for each.\nAct (once per turn): Remove 1 Charge; add 1 Plumewild card from your deck to your hand.',
    fx: [act(function* (c) { yield* c.search({ arch: 'plumewild' }); }, { once: true, cost: { counters: 1 }, cond: (c) => c.deck(c.me, { arch: 'plumewild' }).length > 0 })],
    art: ['bird', pal('grove', { c: 0xffe066, c2: 0xf4f8ff, a: 0xff8a3c, crest: true, size: 0.9 })],
  }),
  M('pw_kestrel', 'Plumewild Gust Kestrel', 'grove', 'Bird', 1, 1500, 2500, 'rare', R1, {
    ...pw(), text: 'Rank Stack 1: 2 or 3 Tier 1 Birds. It enters with 1 Charge for each.\nArrive: Return 1 unit your opponent controls that was not Normal Summoned to the hand.',
    fx: [arrive(function* (c) {
      const opts = c.units(c.opp).filter((u) => c.how(u) !== 'normal');
      const [t] = yield* c.choose(opts, { kind: 'target', ai: 'high', prompt: 'Return 1 unit that was not Normal Summoned to the hand' });
      if (t != null) yield* c.bounce(t);
    }, { cond: (c) => c.units(c.opp).some((u) => c.how(u) !== 'normal') })],
    art: ['bird', pal('grove', { c: 0x9a6a3c, c2: 0xf4f8ff, a: 0x9fe3ff, size: 0.95 })],
  }),
  M('pw_sparrow', 'Plumewild Arrow Sparrow', 'grove', 'Bird', 1, 1000, 2000, 'rare', R1, {
    ...pw(), kw: ['swift'], text: 'Rank Stack 1: 2 or 3 Tier 1 Birds. It enters with 1 Charge for each.\nSwift (it can attack directly).',
    fx: [],
    art: ['bird', pal('grove', { c: 0x6e4a28, c2: 0xffe066, a: 0xd8432f, size: 0.85 })],
  }),
  M('pw_roc', 'Plumewild Tempest Roc', 'grove', 'Bird', 1, 2500, 5000, 'legendary', { rank: 1, min: 3, max: 3, each: (d) => d.kin === 'Bird' }, {
    ...pw(), limit: 1, keepCharge: true, ascend: { arch: 'plumewild', mono: true, fn: (s, u, card, d) => !!(d.stack && d.stack.rank != null) && (card.attacks || 0) > 0 },
    text: 'Rank Stack 1: 3 Tier 1 Birds. It enters with 1 Charge for each.\nAscend: from a face-up Plumewild Rank that attacked this turn (straight from your Forge). It keeps that unit\'s Charge, plus 1.\nAct (once per turn): Remove 2 Charge; return every unit your opponent controls to the hand.',
    fx: [act(function* (c) { yield* c.bounce(c.units(c.opp)); }, { once: true, cost: { counters: 2 }, cond: (c) => c.units(c.opp).length > 0 })],
    art: ['bird', pal('grove', { c: 0x2f5f4a, c2: 0x9fe3ff, a: 0xf4f8ff, crest: true, size: 1.4 })],
  }),
  B('pw_matriarch', 'Plumewild Sky Matriarch', 'grove', 'Bird', 4, 2400, 4500, 'epic', [BIRD, BIRD], '2 Birds', {
    ...pw(), text: 'Bond: 2 Birds (Bond Rating 2).\nEnd Phase (your turn): If you have 3 or more open back-row zones, summon 1 Plumewild Bird from your deck. Once per turn by name.',
    fx: [atEnd(function* (c) { yield* c.summonFrom('deck', PW_BIRD); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) >= 3 && c.canSummonFrom('deck', PW_BIRD) })],
    art: ['bird', pal('grove', { c: 0xf4f8ff, c2: 0x6fd38e, a: 0xffe066, crest: true, size: 1.2 })],
  }),
];

export const CX_F_SET = LIST.map((c) => ({ set: 'cx', ...c }));
export const SOLO_CX_F = buildSolo(LIST, {
  vrealm2: { arch: 'vrealm', path: 'The Heavenly Lock', rewards: ['vr_crane', 'vr_fox', 'vr_vermilion', 'vr_arbiter'], people: [['Signal Crane', 'Virtual Realm', 'Every gate needs a lantern lit first.'], ['Cipher Fox', 'Virtual Realm', 'Point, send, appear.'], ['Vermilion', 'Sovereign', 'Banish two, and I return.'], ['Arbiter', 'Heavenly', 'Name your colour. Now it is silent.']] },
  delver2: { arch: 'delver', path: 'The Deepstone Dig', rewards: ['dv_pebblet', 'dv_shaleling', 'dv_colossus', 'dv_quakeheart'], people: [['Pebblet', 'Delver', 'Nobody here? Then I dig.'], ['Shaleling', 'Delver', 'Throw me down the shaft. I climb back.'], ['Colossus', 'Deepstone', 'When I fall, two more come up.'], ['Quakeheart', 'Sovereign', 'Not from your hand. Not from your grave.']] },
  plumewild2: { arch: 'plumewild', path: 'The Dawn Chorus', rewards: ['pw_swallow', 'pw_finch', 'pw_matriarch', 'pw_cardinal'], people: [['Swallow', 'Plumewild', 'Send me home and I fly right back.'], ['Finch', 'Plumewild', 'One small bird calls the next.'], ['Matriarch', 'Sky', 'Leave the sky open and the flock arrives.'], ['Cardinal', 'Plumewild', 'Twice a turn, the answer is no.']] },
});

export const EXACT_CX_F = {
  vrealm: {
    starter: starterOf([['vr_crane', 3], ['vr_fox', 3], ['vr_carp', 2], ['vr_tortoise', 3], ['vr_uplink', 3], ['vr_pagoda', 2], ['vr_firewall', 2], ['vr_shenshen', 2], ['vr_lulu', 2], ['vr_jiji', 2], ['vr_portal', 2], ['vr_hexagram', 2]],
      [['vr_azure', 1], ['vr_vermilion', 1], ['vr_arbiter', 1]]),
    champion: {
      name: 'Virtual Realm Heavenly Lock',
      main: [['vr_crane', 3], ['vr_fox', 3], ['vr_carp', 3], ['vr_tortoise', 3], ['vr_uplink', 3], ['vr_pagoda', 2], ['vr_firewall', 2], ['vr_shenshen', 2], ['vr_lulu', 2], ['vr_jiji', 2], ['vr_portal', 2], ['vr_hexagram', 2],
        ['vs_bloodrite', 3], ['mg_echo', 2], ['ht_gamma', 2], ['ht_ogre', 2], ['n_nullwisp', 2]],
      forge: [['vr_azure', 2], ['vr_vermilion', 2], ['vr_arbiter', 1], ['vr_long', 1], ['vr_kauwloon', 1], ['n_ziggurat', 1], ['fg_rapid', 1], ['fg_relay', 1]],
    },
  },
  delver: {
    starter: starterOf([['dv_pebblet', 3], ['dv_flintling', 2], ['dv_micaling', 2], ['dv_quartzling', 2], ['dv_shaleling', 2], ['dv_cobbleguard', 2], ['dv_bulwark', 2], ['dv_geodegolem', 2], ['dv_stalagmite', 2], ['dv_colossus', 2], ['dv_seeker', 3], ['dv_signs', 2]],
      [['dv_faultrift', 2], ['dv_quakeheart', 1], ['dv_titan', 1]]),
    champion: {
      name: 'Delver Deepstone Dig',
      main: [['dv_pebblet', 3], ['dv_flintling', 2], ['dv_micaling', 2], ['dv_quartzling', 2], ['dv_shaleling', 2], ['dv_cobbleguard', 2], ['dv_bulwark', 2], ['dv_geodegolem', 2], ['dv_stalagmite', 2], ['dv_colossus', 2], ['dv_seeker', 3], ['dv_laputite', 1], ['dv_signs', 2], ['dv_seismic', 1],
        ['ht_gamma', 2], ['ht_bell', 2], ['ht_ogre', 3], ['mg_echo', 2], ['n_nullwisp', 2]],
      forge: [['dv_faultrift', 3], ['dv_quakeheart', 2], ['dv_citadel', 2], ['dv_titan', 2], ['dv_risenwing', 1], ['dv_risenlion', 1], ['dv_lord', 1], ['n_ziggurat', 1], ['fg_rapid', 1], ['fg_relay', 1]],
    },
  },
  plumewild: {
    starter: starterOf([['pw_robin', 3], ['pw_swallow', 3], ['pw_finch', 3], ['pw_starling', 2], ['pw_cardinal', 1], ['pw_egret', 2], ['pw_wren', 2], ['pw_kitt', 2], ['pw_nervall', 1], ['pw_featherfall', 3], ['pw_greatmigration', 2], ['pw_featherstorm', 2]],
      [['pw_chorus', 2], ['pw_kestrel', 1], ['pw_sparrow', 1], ['pw_matriarch', 1]]),
    champion: {
      name: 'Plumewild Dawn Chorus',
      main: [['pw_robin', 3], ['pw_swallow', 3], ['pw_finch', 3], ['pw_starling', 2], ['pw_cardinal', 2], ['pw_egret', 2], ['pw_wren', 2], ['pw_kitt', 2], ['pw_nervall', 1], ['pw_featherfall', 3], ['pw_greatmigration', 2], ['pw_featherstorm', 2],
        ['vs_bloodrite', 3], ['mg_echo', 2], ['ht_gamma', 2], ['ht_ogre', 3], ['ht_bell', 2], ['n_nullwisp', 1]],
      forge: [['pw_chorus', 2], ['pw_kestrel', 2], ['pw_sparrow', 2], ['pw_roc', 1], ['pw_matriarch', 2], ['pw_ferrijit', 1], ['pw_shuraig', 1], ['fg_relay', 1], ['n_ziggurat', 1]],
    },
  },
};
