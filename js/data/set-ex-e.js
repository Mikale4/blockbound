// Expansion E: four new archetypes, and new cards for seven older ones.
//   Mirrorveil   ice-mirror Rite knights whose hand effects fetch the rites that summon them
//   Underpath    jesters of the road below who act whenever they reach the grave, and the pilgrim poet
//   Merrow       a sea legion that discards Tide units to summon its giants, and profits from the discards
//   Hollowhand   fiends that only work when your hand is empty
// New cards: Agents (gadgets and missions), Lament (the Tomb Seers), Doodle (Doodle World Deluxe and its
// boss), Prophet Tomes (judgment and life), Wyrmlords (Voltscale and the wyrm shrine), Showpals (the stage
// conjurer and its star) and Pyreborn (Pyre Kings, the Blackbell Witch and the Hellsmiths).
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atEnd, quick, flash, handAct, echo, hit, kill, buried, backAct, canSelf, activation,
  unitUp, mineUp, theirsUp, isArch, oppField, oppBack, myUnit, equipFx, U, M, B, S, T, leave
} from './cardkit.js';
import { A, live, UF, isA, backSlot, topOf, setTrap, setSpell, arriveSearch, fallSearch, castSearch, onAttack, onSummon, buildDecks, buildSolo, scaleFx, scaleText } from './nxkit.js';

const mv = A('mirrorveil'), up = A('underpath'), mr = A('merrow'), hh = A('hollow');
const sp = A('agent'), lm = A('lament'), dd = A('doodle'), tm = A('tome'), wy = A('wyrmlord'), pl = A('showpal'), py = A('pyreborn');
const isId = (id) => ({ fn: (s, u, card, d) => d.id === id });
const unitId = (id) => ({ kind: 'unit', fn: (s, u, card, d) => d.id === id });
const notId = (f, id) => ({ ...f, fn: (s, u, card, d) => d.id !== id && (!f.fn || f.fn(s, u, card, d)) });
const ST = (arch) => ({ arch, fn: (s, u, card, d) => d.kind !== 'unit' });
const stackOf = (arch) => ({ min: 2, some: (d) => d.arch === arch });
const stackText = (name, n) => `Stack: 2 or more units, including a ${name} unit, with Tiers totalling ${n}.`;
const anyCard = (c) => [...c.units(c.opp), ...c.backs(c.opp)];
const isSpellTrap = (c) => { const a = activation(c); return !!a && (a.d.kind === 'spell' || a.d.kind === 'trap'); };
function* destroyUpTo(c, n, pool, prompt) {
  yield* c.destroy(yield* c.choose(pool, { kind: 'target', count: Math.min(n, pool.length), min: 1, ai: 'high', prompt }));
}
function* sendFromHand(c, f, prompt) {
  const [u] = yield* c.choose(c.hand(c.me, f).filter((x) => x !== c.uid), { kind: 'discard', ai: 'low', prompt });
  if (u == null) return false;
  yield* c.discardCards(u);
  return true;
}
// "When this card is sent to the grave" (from the field, the hand or the deck).
const toGraveFx = (run, o = {}) => [fall(run, { nameOnce: true, ...o }), buried(run, { nameOnce: true, ...o })];

// ---- Mirrorveil: Rite knights.
const MV_RITE = { arch: 'mirrorveil', kind: 'unit', fn: (s, u, card, d) => !!d.rite };
const MV_SPELL = { arch: 'mirrorveil', kind: 'spell' };
const mvHand = (f, prompt) => handAct(function* (c) { yield* c.discardCards(c.uid); yield* c.search(f, { prompt }); }, { nameOnce: true, cond: (c) => c.deck(c.me, f).length > 0 });

// ---- Merrow: send Tide units from the hand to summon the giants.
const TIDE = { kind: 'unit', el: 'tide' };
const tideIn = (c) => c.hand(c.me, TIDE).filter((u) => u !== c.uid);
const giant = () => handAct(function* (c) {
  const picks = yield* c.choose(tideIn(c), { kind: 'discard', count: 2, ai: 'low', prompt: 'Send 2 Tide units from your hand to the grave' });
  if (picks.length < 2) return;
  yield* c.discardCards(picks);
  c.flag(c.uid, 'called', true);
  yield* c.summon(c.uid);
}, { cond: (c) => canSelf(c) && tideIn(c).length >= 2 });
const GIANT = 'Hand Act: Send 2 other Tide units from your hand to the grave; summon this card.';
const called = (c) => c.card.flags.called === true;
const MERROW = UF('merrow');

// ---- Hollowhand: only with an empty hand.
const empty = (c) => c.hand(c.me).length === 0;
const HOLLOW = UF('hollow');

// ---- Doodle: Doodle World or Doodle World Deluxe.
const WORLD = { kind: 'spell', fn: (s, u, card, d) => d.id === 'dd_world' || d.id === 'dd_deluxe' || !!d.doodleWorld };
const inDoodle = (s) => s.terrains.some((u) => u != null && !!s.cards[u] && (['dd_world', 'dd_deluxe'].includes(s.cards[u].id) || !!CARDS[s.cards[u].id].doodleWorld));
const DOODLE = (o = {}) => ({ ...dd(), summonCond: (s) => inDoodle(s), ...o });

// ---- Tomes.
const TOME_SPELL = { arch: 'tome', kind: 'spell' };
const MAGE = { kind: 'unit', kin: 'Mage' };

// ---- Wyrmlords: banish 2 other Dragons from your hand or grave.
const DRAGON = { kind: 'unit', kin: 'Dragon' };
const dragonFuel = (c) => [...c.hand(c.me, DRAGON), ...c.grave(c.me, DRAGON)].filter((u) => u !== c.uid && c.canBanish(u));
const rulerSummon = () => handAct(function* (c) {
  const picks = yield* c.choose(dragonFuel(c), { kind: 'pick', count: 2, ai: 'low', prompt: 'Banish 2 other Dragons from your hand or grave' });
  if (picks.length < 2) return;
  yield* c.banish(picks);
  c.flag(c.uid, 'ruled', true);
  yield* c.summon(c.uid);
}, { cond: (c) => canSelf(c) && dragonFuel(c).length >= 2 });

// ---- Pyreborn: Pyre Kings destroy their own Ember cards; Hellsmiths are Lumen Fiends.
const KING = { kind: 'unit', fn: (s, u, card, d) => /^Pyre King/.test(d.name) };
const EMBER = { kind: 'unit', el: 'ember' };
const byEffect = (c) => c.extra.reason === 'effect';
const HELL = { arch: 'pyreborn', fn: (s, u, card, d) => /Hellsmith/.test(d.name) };
const LUMEN_FIEND = { kind: 'unit', el: 'lumen', kin: 'Fiend' };
const SPOILS = { arch: 'pyreborn', fn: (s, u, card, d) => d.kind !== 'unit' && /Spoils/.test(d.name) };
const WITCH = unitId('py_witch');

const LIST = [
  // ================================================================ MIRRORVEIL
  U('mv_seer', 'Mirrorveil Seer', 'frost', 'Mage', 3, 1200, 2500, 'common', {
    ...mv(), rite: true, text: 'Rite unit.\nHand Act: Send this card from your hand to the grave; add 1 Mirrorveil Spell from your deck to your hand. Once per turn by name.\nFall: If this card was offered for a Rite Summon, add 1 Mirrorveil Rite unit from your deck to your hand.',
    fx: [mvHand(MV_SPELL, 'Add 1 Mirrorveil Spell'), fall(function* (c) { yield* c.search(MV_RITE); }, { cond: (c) => c.extra.reason === 'offer' && c.deck(c.me, MV_RITE).length > 0 })],
    art: ['mage', pal('frost', { c: 0xcff4ff, c2: 0x5fa8cf, a: 0x7fe9ff, hat: 'point', staff: true })],
  }),
  U('mv_lancer', 'Mirrorveil Lancer', 'frost', 'Warrior', 6, 2300, 4500, 'rare', {
    ...mv(), rite: true, text: 'Rite unit.\nHand Act: Send this card from your hand to the grave; add 1 Mirrorveil Rite unit from your deck to your hand (not Mirrorveil Lancer). Once per turn by name.\nAct (once per turn): Return 1 unit your opponent controls to the hand.',
    fx: [mvHand(notId(MV_RITE, 'mv_lancer'), 'Add 1 Mirrorveil Rite unit'), act(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { once: true, target: { side: 'opp', zone: 'unit' } })],
    art: ['knight', pal('frost', { c: 0xcff4ff, c2: 0x2f7fd8, a: 0x7fe9ff, helm: 'visor', weapon: 'lance', cape: 0x5fa8cf })],
  }),
  U('mv_unicorn', 'Mirrorveil Unicorn', 'frost', 'Beast', 4, 1700, 3000, 'rare', {
    ...mv(), rite: true, text: 'Rite unit.\nHand Act: Send this card from your hand to the grave; add 1 Mirrorveil Spell from your grave to your hand. Once per turn by name.\nArrive: Negate the effects of 1 unit your opponent controls while it stays on the field.',
    fx: [
      handAct(function* (c) { yield* c.discardCards(c.uid); yield* c.recover(MV_SPELL); }, { nameOnce: true, cond: (c) => c.grave(c.me, MV_SPELL).length > 0 }),
      arrive(function* (c) { if (live(c, c.target)) c.mute(c.target); }, { target: { side: 'opp', zone: 'unit', filter: { faceUp: true } } }),
    ],
    art: ['beast', pal('frost', { c: 0xffffff, c2: 0x7fe9ff, a: 0x5fa8cf, horns: true, tail: true })],
  }),
  U('mv_valkyrie', 'Mirrorveil Valkyrie', 'frost', 'Warrior', 8, 2900, 6000, 'epic', {
    ...mv(), rite: true, kw: ['pierce'], text: 'Rite unit.\nFlash: When an opponent\'s unit declares an attack: negate the attack and end the Battle Phase.\nPierce.\nArrive: Destroy up to 2 Spell or Trap cards your opponent controls.',
    fx: [
      flash('attack', function* (c) { c.negateAttack(true); }),
      arrive(function* (c) { yield* destroyUpTo(c, 2, c.backs(c.opp), 'Destroy up to 2 Spells or Traps'); }, { cond: (c) => c.backs(c.opp).length > 0 }),
    ],
    art: ['knight', pal('frost', { c: 0xe9f6ff, c2: 0x5fa8cf, a: 0xffe066, helm: 'plume', weapon: 'sword', wings: true, size: 1.25 })],
  }),
  U('mv_trident', 'Mirrorveil Trident Wyrm', 'frost', 'Dragon', 9, 3200, 7000, 'legendary', {
    ...mv(), rite: true, limit: 1, text: 'Rite unit.\nArrive: Banish 1 random card from your opponent\'s hand, 1 card they control, and 1 card from their grave.',
    fx: [arrive(function* (c) {
      const h = c.hand(c.opp).filter((u) => c.canBanish(u));
      if (h.length) yield* c.banish(h[Math.floor(c.rand() * h.length)]);
      const [f] = yield* c.choose(anyCard(c).filter((u) => c.canBanish(u)), { kind: 'target', ai: 'high', prompt: 'Banish 1 card your opponent controls' });
      if (f != null) yield* c.banish(f);
      const [g] = yield* c.choose(c.grave(c.opp).filter((u) => c.canBanish(u)), { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' });
      if (g != null) yield* c.banish(g);
    })],
    art: ['drake', pal('frost', { c: 0xcff4ff, c2: 0x2f7fd8, a: 0x7fe9ff, wings: true, neck: 3, crystals: true, size: 1.45 })],
  }),
  U('mv_reflection', 'Mirrorveil Reflection', 'frost', 'Fairy', 3, 1000, 2000, 'common', {
    ...mv(), text: 'Arrive: Add 1 Mirrorveil Rite unit from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(MV_RITE)],
    art: ['spirit', pal('frost', { c: 0xffffff, c2: 0x7fe9ff, a: 0xcff4ff })],
  }),
  U('mv_shard', 'Mirrorveil Shardling', 'frost', 'Fairy', 2, 700, 1500, 'common', {
    ...mv(), text: 'When offered for a Rite Summon, this card counts as Tier 4.\nFall: If this card was offered for a Rite Summon, draw 1 card.',
    riteTier: 4,
    fx: [fall(function* (c) { yield* c.draw(1); }, { cond: (c) => c.extra.reason === 'offer' })],
    art: ['orb', pal('frost', { c: 0xcff4ff, c2: 0xffffff, a: 0x7fe9ff, kind: 'crystal' })],
  }),
  S('mv_mirror', 'Mirrorveil Mirror', 'normal', 'common', {
    ...mv(), text: 'Rite Summon 1 Mirrorveil Rite unit from your hand, offering units from your hand or field, or banishing units from your grave, whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({ arch: 'mirrorveil' }, { from: ['hand'], grave: true }); }, { cond: (c) => c.canRite({ arch: 'mirrorveil' }, { from: ['hand'], grave: true }) })],
    art: ['icon', { i: 'mirror', c: 0xcff4ff, c2: 0x5fa8cf, a: 0x7fe9ff }],
  }),
  S('mv_cycle', 'Mirrorveil Cycle', 'quick', 'rare', {
    ...mv(), text: 'Rite Summon 1 Mirrorveil Rite unit from your hand or grave, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({ arch: 'mirrorveil' }, { from: ['hand', 'grave'] }); }, { cond: (c) => c.canRite({ arch: 'mirrorveil' }, { from: ['hand', 'grave'] }) })],
    art: ['icon', { i: 'loop', c: 0x7fe9ff, c2: 0x2f7fd8, a: 0xffffff }],
  }),
  S('mv_kaleido', 'Mirrorveil Kaleidoscope', 'normal', 'rare', {
    ...mv(), text: 'Send 1 unit from your Forge to the grave; Rite Summon 1 Mirrorveil Rite unit from your hand with a Tier equal to or lower than it.',
    fx: [cast(function* (c) {
      const forge = c.s.players[c.me].forge.filter((u) => c.d(u).kind === 'unit');
      const rites = c.hand(c.me, MV_RITE).filter((u) => c.canSummon(u));
      const [f] = yield* c.choose(forge.filter((u) => rites.some((r) => c.d(r).tier <= c.d(u).tier)), { kind: 'pick', ai: 'low', prompt: 'Send 1 unit from your Forge to the grave' });
      if (f == null) return;
      const [r] = yield* c.choose(rites.filter((x) => c.d(x).tier <= c.d(f).tier), { kind: 'summon', ai: 'best', prompt: 'Rite Summon 1 Mirrorveil Rite unit' });
      if (r == null) return;
      yield* c.toGrave(f);
      if (yield* c.summon(r)) c.s.cards[r].how = 'rite';
    }, { cond: (c) => c.free(c.me) > 0 && c.hand(c.me, MV_RITE).some((r) => c.canSummon(r) && c.s.players[c.me].forge.some((u) => c.d(u).kind === 'unit' && c.d(u).tier >= c.d(r).tier)) })],
    art: ['icon', { i: 'prism', c: 0xcff4ff, c2: 0xff86dd, a: 0x7fe9ff }],
  }),
  S('mv_palace', 'Mirrorveil Palace', 'terrain', 'rare', {
    ...mv(), theme: 'ice', text: 'Mirrorveil units gain 300 ATK.\nOnce per turn (Act): Send 1 Mirrorveil card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'mirrorveil') ? { atk: 300 } : null)),
      act(function* (c) { if (yield* sendFromHand(c, { arch: 'mirrorveil' }, 'Send 1 Mirrorveil card to the grave')) yield* c.draw(1); }, { once: true, cond: (c) => c.hand(c.me, { arch: 'mirrorveil' }).length > 0 }),
    ],
    art: ['icon', { i: 'glacier', c: 0xcff4ff, c2: 0x5fa8cf, a: 0x7fe9ff }],
  }),
  T('mv_shatter', 'Mirrorveil Shatter', 'normal', 'common', {
    ...mv(), text: 'When your opponent summons a unit, if you control a Mirrorveil unit: banish it. Then, if you control a Mirrorveil Rite unit, draw 1 card.',
    fx: [onSummon(function* (c, u) {
      if (c.canBanish(u)) yield* c.banish(u);
      if (c.units(c.me, MV_RITE).length) yield* c.draw(1);
    }, (c) => c.units(c.me, { arch: 'mirrorveil' }).length > 0)],
    art: ['icon', { i: 'shards', c: 0xcff4ff, c2: 0x2f7fd8, a: 0xffffff }],
  }),
  B('mv_icecastle', 'Mirrorveil Ice Citadel', 'frost', 'Golem', 6, 2200, 5000, 'rare', [{ arch: 'mirrorveil', kind: 'unit' }, { kind: 'unit' }], '1 Mirrorveil unit + 1 unit', {
    ...mv(), text: 'Bond: 1 Mirrorveil unit + 1 unit.\nArrive: Add 1 Mirrorveil Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover(MV_SPELL); }, { cond: (c) => c.grave(c.me, MV_SPELL).length > 0 })],
    art: ['tower', pal('frost', { c: 0xcff4ff, c2: 0x5fa8cf, a: 0x7fe9ff })],
  }),
  M('mv_paragon', 'Mirrorveil Mirror Paragon', 'frost', 'Warrior', 10, 3300, 7000, 'epic', { min: 2, some: (d) => d.arch === 'mirrorveil' }, {
    ...mv(), kw: ['ward'], text: `${stackText('Mirrorveil', 10)}\nWard.\nAct (once per turn): Send 1 Mirrorveil card from your hand to the grave; destroy 1 card your opponent controls.`,
    fx: [act(function* (c) {
      if (!(yield* sendFromHand(c, { arch: 'mirrorveil' }, 'Send 1 Mirrorveil card to the grave'))) return;
      if (c.s.cards[c.target]) yield* c.destroy(c.target);
    }, { once: true, target: oppField(), cond: (c) => c.hand(c.me, { arch: 'mirrorveil' }).length > 0 })],
    art: ['knight', pal('frost', { c: 0xffffff, c2: 0x2f7fd8, a: 0x7fe9ff, helm: 'crown', weapon: 'sword', shield: true, size: 1.4 })],
  }),

  // ================================================================ UNDERPATH
  U('up_bell', 'Underpath Bellringer', 'umbra', 'Fiend', 3, 1300, 2000, 'common', {
    ...up(), text: 'When this card is sent to the grave: add 1 Underpath unit from your deck to your hand (not Underpath Bellringer). Once per turn by name.',
    fx: toGraveFx(function* (c) { yield* c.search(notId(UF('underpath'), 'up_bell')); }, { cond: (c) => c.deck(c.me, notId(UF('underpath'), 'up_bell')).length > 0 }),
    art: ['imp', pal('umbra', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066, horns: true })],
  }),
  U('up_ferry', 'Underpath Ferryman', 'umbra', 'Fiend', 3, 1400, 1800, 'common', {
    ...up(), text: 'When this card is sent to the grave: summon 1 Underpath unit from your deck (not Underpath Ferryman). Once per turn by name.',
    fx: toGraveFx(function* (c) { yield* c.summonFrom('deck', notId(UF('underpath'), 'up_ferry')); }, { cond: (c) => c.canSummonFrom('deck', notId(UF('underpath'), 'up_ferry')) }),
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0x8f958c, a: 0xff4fd8, hat: 'point', staff: true })],
  }),
  U('up_lamp', 'Underpath Lamplighter', 'umbra', 'Fiend', 3, 1200, 2200, 'common', {
    ...up(), text: 'When this card is sent to the grave: summon 1 Underpath unit from your grave (not Underpath Lamplighter). Once per turn by name.',
    fx: toGraveFx(function* (c) { yield* c.summonFrom('grave', notId(UF('underpath'), 'up_lamp')); }, { cond: (c) => c.canSummonFrom('grave', notId(UF('underpath'), 'up_lamp')) }),
    art: ['imp', pal('umbra', { c: 0xffb259, c2: 0x2e1f4a, a: 0xffe066 })],
  }),
  U('up_imp', 'Underpath Grinning Imp', 'umbra', 'Fiend', 3, 1300, 1800, 'rare', {
    ...up(), text: 'When this card is sent to the grave: phase out 1 unit your opponent controls (it comes back at the end of the turn). Once per turn by name.',
    fx: toGraveFx(function* (c) { const [t] = yield* c.choose(c.units(c.opp), { kind: 'target', ai: 'high', prompt: 'Phase out 1 unit' }); if (t != null) yield* c.phaseOut(t); }, { cond: (c) => c.units(c.opp).length > 0 }),
    art: ['imp', pal('umbra', { c: 0x15101f, c2: 0xff4fd8, a: 0xffe066, wings: true })],
  }),
  U('up_gargoyle', 'Underpath Gargoyle', 'umbra', 'Fiend', 3, 1400, 2400, 'rare', {
    ...up(), text: 'When this card is sent to the grave: return 1 card your opponent controls to the hand. Once per turn by name.',
    fx: toGraveFx(function* (c) { const [t] = yield* c.choose(anyCard(c), { kind: 'target', ai: 'high', prompt: 'Return 1 card to the hand' }); if (t != null) yield* c.bounce(t); }, { cond: (c) => anyCard(c).length > 0 }),
    art: ['golem', pal('stone', { c: 0x5f645e, c2: 0x2e1f4a, a: 0xff4fd8, size: 0.9 })],
  }),
  U('up_mask', 'Underpath Mask', 'umbra', 'Fiend', 3, 1100, 2000, 'common', {
    ...up(), text: 'When this card is sent to the grave: destroy 1 Spell or Trap card your opponent controls. Once per turn by name.',
    fx: toGraveFx(function* (c) { const [t] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' }); if (t != null) yield* c.destroy(t); }, { cond: (c) => c.backs(c.opp).length > 0 }),
    art: ['spirit', pal('umbra', { c: 0xffffff, c2: 0x15101f, a: 0xff4fd8 })],
  }),
  U('up_harpist', 'Underpath Harpist', 'umbra', 'Fiend', 3, 1000, 2200, 'common', {
    ...up(), text: 'Arrive: Send 1 Underpath card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'underpath' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'underpath' }).length > 0 })],
    art: ['mage', pal('umbra', { c: 0x5a3d8f, c2: 0xd9a03c, a: 0xffe066, hat: 'point' })],
  }),
  S('up_journey', 'The Pilgrim\'s Journey', 'cont', 'rare', {
    ...up(), text: 'Once per turn (Act): Send 1 Underpath unit from your hand to the grave; draw 1 card.',
    fx: [cast(function* () {}), act(function* (c) { if (yield* sendFromHand(c, UF('underpath'), 'Send 1 Underpath unit to the grave')) yield* c.draw(1); }, { once: true, cond: (c) => c.hand(c.me, UF('underpath')).length > 0 })],
    art: ['icon', { i: 'map', c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('up_circle', 'Underpath Ninth Circle', 'terrain', 'rare', {
    ...up(), theme: 'crimson', text: 'Underpath units gain 300 ATK.\nOnce per turn (Act): Send 1 Underpath card from your deck to the grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'underpath') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.bury({ arch: 'underpath' }); }, { once: true, cond: (c) => c.deck(c.me, { arch: 'underpath' }).length > 0 }),
    ],
    art: ['icon', { i: 'volcano', c: 0x8c2a1f, c2: 0x15101f, a: 0xffb259 }],
  }),
  T('up_reckoning', 'Underpath Reckoning', 'normal', 'common', {
    ...up(), text: 'When your opponent activates a card or effect: send 1 Underpath unit from your hand or field to the grave; negate it.',
    fx: [cast(function* (c) {
      const pool = [...c.hand(c.me, UF('underpath')), ...c.units(c.me, UF('underpath'))];
      const [u] = yield* c.choose(pool, { kind: 'pick', ai: 'low', prompt: 'Send 1 Underpath unit to the grave' });
      if (u == null) return;
      yield* c.toGrave(u);
      c.negateLink(c.eventLink());
    }, { when: 'activate', cond: (c) => c.hand(c.me, UF('underpath')).length + c.units(c.me, UF('underpath')).length > 0 })],
    art: ['icon', { i: 'skull', c: 0xffffff, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  M('up_poet', 'Underpath Pilgrim Poet', 'umbra', 'Warrior', 6, 2300, 5000, 'rare', stackOf('underpath'), {
    ...up(), text: `${stackText('Underpath', 6)}\nAct (once per turn): Send up to 3 cards from the top of your deck to the grave; this card gains 500 ATK for each until the end of this turn.\nFall: Add 1 Underpath card from your grave to your hand.`,
    fx: [
      act(function* (c) { const got = yield* c.mill(3); yield* c.buff(c.uid, 500 * got.length, 0); }, { once: true, cond: (c) => c.deck(c.me).length > 3 }),
      fall(function* (c) { yield* c.recover({ arch: 'underpath' }); }, { cond: (c) => c.grave(c.me, { arch: 'underpath' }).length > 0 }),
    ],
    art: ['knight', pal('umbra', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066, helm: 'hood', weapon: 'staff', cape: 0x8c2a1f })],
  }),
  M('up_guide', 'Underpath Guide of Shades', 'umbra', 'Warrior', 9, 3000, 6500, 'epic', stackOf('underpath'), {
    ...up(), text: `${stackText('Underpath', 9)}\nAct (once per turn): Send 1 card from your hand to the grave; shuffle 1 card your opponent controls into their deck.\nFall: Draw 1 card.`,
    fx: [
      act(function* (c) { if (c.s.cards[c.target]) yield* c.shuffleIn(c.target); }, { once: true, cost: { discard: 1 }, target: oppField() }),
      fall(function* (c) { yield* c.draw(1); }),
    ],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0xe9e4d4, a: 0xffe066, helm: 'crown', weapon: 'staff', cape: 0x2e1f4a, size: 1.3 })],
  }),
  M('up_lady', 'Underpath Lady of the Stars', 'umbra', 'Fairy', 6, 2500, 5500, 'legendary', stackOf('underpath'), {
    ...up(), limit: 1, kw: ['ward'], text: `${stackText('Underpath', 6)}\nWard.\nAct (once per turn): Send 1 card from your deck to the grave.\nFall: If your opponent destroyed this card, summon 1 Underpath unit from your grave.`,
    fx: [
      act(function* (c) { yield* c.bury({}); }, { once: true, cond: (c) => c.deck(c.me).length > 0 }),
      fall(function* (c) { yield* c.summonFrom('grave', UF('underpath')); }, { cond: (c) => ['battle', 'effect'].includes(c.extra.reason) && c.canSummonFrom('grave', UF('underpath')) }),
    ],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0x5a3d8f, a: 0xffe066, helm: 'halo', wings: true, weapon: 'staff', size: 1.25 })],
  }),

  // ================================================================ MERROW
  U('me_spear', 'Merrow Spearfish', 'tide', 'Fish', 4, 1700, 3000, 'common', {
    ...mr(), text: 'Arrive: Send 1 Tide unit from your hand to the grave; add 1 Tier 3 or lower Merrow unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { if (yield* sendFromHand(c, TIDE, 'Send 1 Tide unit to the grave')) yield* c.search({ ...MERROW, maxTier: 3 }); }, { nameOnce: true, cond: (c) => tideIn(c).length > 0 && c.deck(c.me, { ...MERROW, maxTier: 3 }).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0xc9c3b5, a: 0xffe066, fins: true })],
  }),
  U('me_titan', 'Merrow Abyss Titan', 'tide', 'Aqua', 7, 2600, 5000, 'rare', {
    ...mr(), text: `${GIANT}\nArrive: If summoned this way, add 1 Tier 4 or lower Merrow unit from your deck to your hand.`,
    fx: [giant(), arrive(function* (c) { yield* c.search({ ...MERROW, maxTier: 4 }); }, { cond: (c) => called(c) && c.deck(c.me, { ...MERROW, maxTier: 4 }).length > 0 })],
    art: ['knight', pal('tide', { c: 0x1d4f8c, c2: 0x9fe3ff, a: 0xffe066, helm: 'crown', weapon: 'spear', size: 1.3 })],
  }),
  U('me_leviathan', 'Merrow Abyss Leviathan', 'tide', 'Fish', 7, 2700, 5000, 'epic', {
    ...mr(), text: `${GIANT}\nArrive: If summoned this way, destroy 1 card your opponent controls.`,
    fx: [giant(), arrive(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppField(), cond: called })],
    art: ['serpent', pal('tide', { c: 0x15101f, c2: 0x2f7fd8, a: 0xd8432f, fins: true, size: 1.4 })],
  }),
  U('me_queen', 'Merrow Abyss Queen', 'tide', 'Aqua', 7, 2500, 5000, 'rare', {
    ...mr(), text: `${GIANT}\nArrive: If summoned this way, add 1 Tide unit from your grave to your hand.\nAct (once per turn): Send 1 Tide unit from your hand to the grave; your opponent sends 1 random card from their hand to the grave.`,
    fx: [
      giant(),
      arrive(function* (c) { yield* c.recover(TIDE); }, { cond: (c) => called(c) && c.grave(c.me, TIDE).length > 0 }),
      act(function* (c) { if (yield* sendFromHand(c, TIDE, 'Send 1 Tide unit to the grave')) yield* c.discard(c.opp, 1, { random: true }); }, { once: true, cond: (c) => tideIn(c).length > 0 && c.hand(c.opp).length > 0 }),
    ],
    art: ['knight', pal('tide', { c: 0x9fe3ff, c2: 0x1d4f8c, a: 0xff86dd, helm: 'crown', weapon: 'staff', hair: 0xff86dd, size: 1.2 })],
  }),
  U('me_shellguard', 'Merrow Shellguard', 'tide', 'Aqua', 3, 1000, 2800, 'common', {
    ...mr(), text: 'When this card is sent from your hand or deck to the grave: summon 1 Merrow unit from your grave (not Merrow Shellguard). Once per turn by name.',
    fx: [buried(function* (c) { yield* c.summonFrom('grave', notId(MERROW, 'me_shellguard')); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', notId(MERROW, 'me_shellguard')) })],
    art: ['crab', pal('tide', { c: 0x9fe3ff, c2: 0x2f7fd8, a: 0xffe066 })],
  }),
  U('me_siren', 'Merrow Siren', 'tide', 'Aqua', 3, 1100, 2200, 'common', {
    ...mr(), text: 'When this card is sent to the grave: summon 1 Tier 3 or lower Merrow unit from your deck (not Merrow Siren). Once per turn by name.',
    fx: toGraveFx(function* (c) { yield* c.summonFrom('deck', notId({ ...MERROW, maxTier: 3 }, 'me_siren')); }, { cond: (c) => c.canSummonFrom('deck', notId({ ...MERROW, maxTier: 3 }, 'me_siren')) }),
    art: ['spirit', pal('tide', { c: 0xff86dd, c2: 0x2f7fd8, a: 0x9fe3ff })],
  }),
  U('me_marksman', 'Merrow Marksman', 'tide', 'Fish', 2, 1000, 1500, 'common', {
    ...mr(), text: 'When this card is sent from your hand or deck to the grave: destroy 1 Spell or Trap card your opponent controls. Once per turn by name.',
    fx: [buried(function* (c) { const [t] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' }); if (t != null) yield* c.destroy(t); }, { nameOnce: true, cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x4f9a3e, c2: 0x2f7fd8, a: 0xffe066, size: 0.8 })],
  }),
  U('me_dragoon', 'Merrow Dragoon', 'tide', 'Fish', 4, 1800, 2600, 'common', {
    ...mr(), text: 'When this card is sent from your hand or deck to the grave: add 1 Merrow unit from your deck to your hand (not Merrow Dragoon). Once per turn by name.',
    fx: [buried(function* (c) { yield* c.search(notId(MERROW, 'me_dragoon')); }, { nameOnce: true, cond: (c) => c.deck(c.me, notId(MERROW, 'me_dragoon')).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0xd9a03c, a: 0xffffff, fins: true })],
  }),
  S('me_city', 'Merrow Sunken City', 'terrain', 'rare', {
    ...mr(), theme: 'water', text: 'Tide units gain 300 ATK.\nOnce per turn (Act): Send 1 Tide unit from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].el === 'tide' ? { atk: 300 } : null)),
      act(function* (c) { if (yield* sendFromHand(c, TIDE, 'Send 1 Tide unit to the grave')) yield* c.draw(1); }, { once: true, cond: (c) => c.hand(c.me, TIDE).length > 0 }),
    ],
    art: ['icon', { i: 'reef', c: 0x2f7fd8, c2: 0x1d4f8c, a: 0xffe066 }],
  }),
  S('me_salvage', 'Merrow Salvage', 'normal', 'common', {
    ...mr(), text: 'Add up to 2 Tide units with 1500 or less ATK from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.recover({ ...TIDE, maxAtk: 1500 }, { count: Math.min(2, c.grave(c.me, { ...TIDE, maxAtk: 1500 }).length), min: 1 }); }, { cond: (c) => c.grave(c.me, { ...TIDE, maxAtk: 1500 }).length > 0 })],
    art: ['icon', { i: 'anchor', c: 0x8f958c, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  T('me_undertow', 'Merrow Undertow', 'normal', 'common', {
    ...mr(), text: 'When your opponent activates a card or effect: send 1 Tide unit from your hand to the grave; negate it.',
    fx: [cast(function* (c) { const l = c.eventLink(); if (yield* sendFromHand(c, TIDE, 'Send 1 Tide unit to the grave')) c.negateLink(l); }, { when: 'activate', cond: (c) => c.hand(c.me, TIDE).length > 0 })],
    art: ['icon', { i: 'whirl', c: 0x2f7fd8, c2: 0x1d4f8c, a: 0x9fe3ff }],
  }),
  M('me_emperor', 'Merrow Abyss Emperor', 'tide', 'Aqua', 7, 2800, 6000, 'legendary', stackOf('merrow'), {
    ...mr(), limit: 1, kw: ['ward'], text: `${stackText('Merrow', 7)}\nWard.\nAct (once per turn): Banish 1 card your opponent controls.`,
    fx: [act(function* (c) { if (c.s.cards[c.target] && c.canBanish(c.target)) yield* c.banish(c.target); }, { once: true, target: oppField() })],
    art: ['knight', pal('tide', { c: 0x1d4f8c, c2: 0xd9a03c, a: 0x9fe3ff, helm: 'crown', weapon: 'spear', cape: 0x1d4f8c, size: 1.45 })],
  }),
  B('me_dweller', 'Merrow Deep Dweller', 'tide', 'Fish', 6, 2300, 5000, 'epic', [TIDE, TIDE], '2 Tide units', {
    ...mr(), text: 'Bond: 2 Tide units.\nTide units you control gain 500 ATK.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && CARDS[t.id].el === 'tide' ? { atk: 500 } : null)),
      arrive(function* (c) { if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { target: oppBack() }),
    ],
    art: ['serpent', pal('tide', { c: 0x15101f, c2: 0x9fe3ff, a: 0xffe066, size: 1.3 })],
  }),

  // ================================================================ HOLLOWHAND
  U('hh_archfiend', 'Hollowhand Archfiend', 'umbra', 'Fiend', 4, 1800, 2800, 'common', {
    ...hh(), text: 'Arrive: If you have no cards in your hand, add 1 Hollowhand card from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'hollow' }); }, { nameOnce: true, cond: (c) => empty(c) && c.deck(c.me, { arch: 'hollow' }).length > 0 })],
    art: ['imp', pal('umbra', { c: 0x15101f, c2: 0xd8432f, a: 0xffb259, horns: true, wings: true })],
  }),
  U('hh_necro', 'Hollowhand Necromancer', 'umbra', 'Zombie', 3, 1200, 2500, 'rare', {
    ...hh(), text: 'Act (once per turn): If you have no cards in your hand, summon 1 Hollowhand unit from your grave (not Hollowhand Necromancer).',
    fx: [act(function* (c) { yield* c.summonFrom('grave', notId(HOLLOW, 'hh_necro')); }, { once: true, cond: (c) => empty(c) && c.canSummonFrom('grave', notId(HOLLOW, 'hh_necro')) })],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0xd8432f, a: 0x9fffb0, hat: 'point', staff: true })],
  }),
  U('hh_beast', 'Hollowhand Beast', 'umbra', 'Beast', 3, 1600, 2200, 'common', {
    ...hh(), text: 'During your Battle Phase, if you have no cards in your hand, your opponent cannot activate Spells or Traps.',
    spellLock: (s, src, { p }) => p !== src.side && s.active === src.side && s.phase === 'battle' && s.players[src.side].hand.length === 0,
    trapLock: (s, src, { p }) => p !== src.side && s.active === src.side && s.phase === 'battle' && s.players[src.side].hand.length === 0,
    art: ['beast', pal('umbra', { c: 0x15101f, c2: 0xd8432f, a: 0xffb259, ears: true, tail: true })],
  }),
  U('hh_mirage', 'Hollowhand Mirage', 'umbra', 'Fiend', 1, 0, 1000, 'rare', {
    ...hh(), text: 'Act: Offer this card; summon 1 Hollowhand unit from your grave (not Hollowhand Mirage). If you have no cards in your hand, summon up to 2 instead. Once per turn by name.',
    fx: [act(function* (c) {
      const two = empty(c);
      yield* c.toGrave(c.uid);
      yield* c.summonFrom('grave', notId(HOLLOW, 'hh_mirage'), two ? { count: 2, min: 1 } : {});
    }, { nameOnce: true, cond: (c) => c.summonable('grave', notId(HOLLOW, 'hh_mirage')).length > 0 })],
    art: ['spirit', pal('umbra', { c: 0xd8432f, c2: 0x15101f, a: 0xffb259, size: 0.7 })],
  }),
  U('hh_launcher', 'Hollowhand Launcher', 'umbra', 'Fiend', 1, 300, 1200, 'common', {
    ...hh(), text: 'Act (once per turn): Send 1 Hollowhand card from your hand to the grave. Then, if you have no cards in your hand, summon 1 Hollowhand unit from your grave.',
    fx: [act(function* (c) {
      if (!(yield* sendFromHand(c, { arch: 'hollow' }, 'Send 1 Hollowhand card to the grave'))) return;
      if (empty(c)) yield* c.summonFrom('grave', HOLLOW);
    }, { once: true, cond: (c) => c.hand(c.me, { arch: 'hollow' }).length > 0 })],
    art: ['bot', pal('umbra', { c: 0x2b2f3a, c2: 0xd8432f, a: 0xffb259, type: 'drill', size: 0.75 })],
  }),
  U('hh_destroyer', 'Hollowhand Destroyer', 'umbra', 'Fiend', 6, 2500, 4000, 'rare', {
    ...hh(), text: 'When this card destroys a unit by battle, if you have no cards in your hand: your opponent takes 1600 damage.',
    fx: [kill(function* (c) { yield* c.damage(c.opp, 1600); }, { cond: empty })],
    art: ['imp', pal('umbra', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffb259, horns: true, wings: true, size: 1.2 })],
  }),
  U('hh_guard', 'Hollowhand Guardian', 'umbra', 'Fiend', 4, 1200, 3800, 'common', {
    ...hh(), kw: ['guard'], text: 'Guard.\nWhile you have no cards in your hand, this card cannot be destroyed by battle or card effects.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) && s.players[src.side].hand.length === 0 ? { battleSafe: true, effectSafe: true } : null))],
    art: ['golem', pal('umbra', { c: 0x2e1f4a, c2: 0xd8432f, a: 0xffb259 })],
  }),
  S('hh_hollowout', 'Hollow Out', 'normal', 'common', {
    ...hh(), text: 'Send your whole hand to the grave, then summon 1 Hollowhand unit from your grave.',
    fx: [cast(function* (c) { yield* c.discardCards(c.hand(c.me)); yield* c.summonFrom('grave', HOLLOW); })],
    art: ['icon', { i: 'hand', c: 0x15101f, c2: 0xd8432f, a: 0xffb259 }],
  }),
  S('hh_plateau', 'Hollow Plateau', 'terrain', 'rare', {
    ...hh(), theme: 'crimson', text: 'Hollowhand units gain 300 ATK. While their controller has no cards in hand, they gain 700 more.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'hollow') ? { atk: s.players[t.side].hand.length === 0 ? 1000 : 300 } : null))],
    art: ['icon', { i: 'smoke', c: 0x2e1f4a, c2: 0xd8432f, a: 0xffb259 }],
  }),
  T('hh_barrier', 'Hollowhand Barrier', 'normal', 'rare', {
    ...hh(), counter: true, text: 'Counter Trap.\nWhen your opponent activates a card or effect, if you control a Hollowhand unit: send 1 card from your hand to the grave (skip this if your hand is empty); negate it.',
    fx: [cast(function* (c) {
      if (!empty(c)) yield* c.discard(c.me, 1);
      c.negateLink(c.eventLink());
    }, { when: 'activate', cond: (c) => c.units(c.me, HOLLOW).length > 0 })],
    art: ['icon', { i: 'wall', c: 0x15101f, c2: 0xd8432f, a: 0xffb259 }],
  }),
  T('hh_break', 'Hollowhand Break', 'normal', 'common', {
    ...hh(), text: 'Send your whole hand to the grave; destroy 1 card your opponent controls. If you sent 2 or more cards, destroy up to 2 instead.',
    fx: [cast(function* (c) {
      const n = c.hand(c.me).length;
      if (n) yield* c.discardCards(c.hand(c.me));
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      if (!t.length) return;
      const k = Math.min(n >= 2 ? 2 : 1, t.length);
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: k, min: 1, ai: 'high', prompt: `Destroy up to ${k} card${k > 1 ? 's' : ''}` }));
    }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['icon', { i: 'shards', c: 0xd8432f, c2: 0x15101f, a: 0xffb259 }],
  }),
  M('hh_doom', 'Hollowhand Doom Dragon', 'umbra', 'Dragon', 8, 3000, 6000, 'epic', stackOf('hollow'), {
    ...hh(), text: `${stackText('Hollowhand', 8)}\nAct (once per turn): If you have no cards in your hand, destroy 1 unit your opponent controls; they take damage equal to half its ATK.`,
    fx: [act(function* (c) {
      if (!live(c, c.target)) return;
      const a = c.atk(c.target);
      yield* c.destroy(c.target);
      yield* c.damage(c.opp, Math.floor(a / 2));
    }, { once: true, target: { side: 'opp', zone: 'unit' }, cond: empty })],
    art: ['drake', pal('umbra', { c: 0x15101f, c2: 0xd8432f, a: 0xffb259, wings: true, horns: true, size: 1.35 })],
  }),
  B('hh_zero', 'Hollowhand Zero Dragon', 'umbra', 'Dragon', 9, 3200, 6500, 'legendary', [HOLLOW, HOLLOW], '2 Hollowhand units', {
    ...hh(), limit: 1, text: 'Bond: 2 Hollowhand units.\nWhile you have no cards in your hand, this card has Ward and cannot be destroyed by battle.\nAct (once per turn): Destroy 1 card your opponent controls.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) && s.players[src.side].hand.length === 0 ? { kw: ['ward'], battleSafe: true } : null)),
      act(function* (c) { if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { once: true, target: oppField() }),
    ],
    art: ['drake', pal('umbra', { c: 0x2b2f3a, c2: 0x15101f, a: 0xd8432f, wings: true, spikes: true, size: 1.45 })],
  }),

  // ================================================================ AGENTS: new gadgets and missions
  U('sp_bigred', 'Agent Gadget Big Red', 'volt', 'Machine', 4, 1800, 3500, 'rare', {
    ...sp(), text: 'Arrive: Add 1 Agent Codename Dandy from your deck or grave to your hand. Once per turn by name.\nWhile you control Agent Codename Dandy, this card cannot be destroyed by battle.',
    fx: [
      arrive(function* (c) { const f = unitId('sp_dandy'); if (c.deck(c.me, f).length) yield* c.search(f); else yield* c.recover(f); }, { nameOnce: true, cond: (c) => c.deck(c.me, unitId('sp_dandy')).length + c.grave(c.me, unitId('sp_dandy')).length > 0 }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) && s.players[src.side].units.some((u) => u != null && s.cards[u].id === 'sp_dandy') ? { battleSafe: true } : null)),
    ],
    art: ['bot', pal('volt', { c: 0xd8432f, c2: 0x2b2f3a, a: 0xffe066, type: 'mech' })],
  }),
  U('sp_double', 'Agent Double Cross', 'volt', 'Warrior', 3, 1200, 2200, 'rare', {
    ...sp(), text: 'Flash: When your opponent activates a card or effect: look at the top card of their deck; if it is the same kind of card (unit, Spell or Trap) as the one they activated, negate it.',
    fx: [flash('activate', function* (c) {
      const a = activation(c);
      const t = topOf(c, c.opp);
      if (!a || t == null) return;
      yield* c.say(`${c.s.players[c.opp].name}'s top card: ${c.d(t).name}`);
      if (c.d(t).kind === a.d.kind) c.negateLink(c.eventLink());
    }, { cond: (c) => topOf(c, c.opp) != null })],
    art: ['knight', pal('volt', { c: 0x15101f, c2: 0xc9c3b5, a: 0xd8432f, helm: 'hood', weapon: 'sword' })],
  }),
  S('sp_getaway', 'Agent Getaway Car', 'equip', 'rare', {
    ...sp(), text: 'Equip to an Agent unit you control. It gains 500 ATK, and cannot be destroyed by battle or by your opponent\'s card effects.\nWhen this card is sent to the grave: summon 1 Agent unit from your grave.',
    fx: [...equipFx(() => ({ atk: 500, battleSafe: true, effectSafe: true }), myUnit({ filter: { arch: 'agent', faceUp: true } })),
      leave(function* (c) { yield* c.summonFrom('grave', UF('agent')); }, { cond: (c) => c.canSummonFrom('grave', UF('agent')) })],
    art: ['icon', { i: 'cannon', c: 0xd8432f, c2: 0x2b2f3a, a: 0xffe066 }],
  }),
  S('sp_rescue', 'Agent Mission: Extraction', 'quick', 'common', {
    ...sp(), text: 'Summon 1 Agent unit from your grave. If it is Agent Codename Dandy, draw 1 card.',
    fx: [cast(function* (c) { const [u] = yield* c.summonFrom('grave', UF('agent')); if (u != null && c.d(u).id === 'sp_dandy') yield* c.draw(1); }, { cond: (c) => c.canSummonFrom('grave', UF('agent')) })],
    art: ['icon', { i: 'hook', c: 0xc9c3b5, c2: 0x2b2f3a, a: 0xd8432f }],
  }),
  M('sp_director', 'Agent Director', 'volt', 'Warrior', 8, 2900, 6000, 'epic', stackOf('agent'), {
    ...sp(), text: `${stackText('Agent', 8)}\nAct (once per turn): Look at the top card of your opponent's deck. Unit: destroy 1 card they control. Spell: draw 1 card. Trap: banish it.`,
    fx: [act(function* (c) {
      const t = topOf(c, c.opp);
      yield* c.say(`${c.s.players[c.opp].name}'s top card: ${c.d(t).name}`);
      const k = c.d(t).kind;
      if (k === 'unit') { const [x] = yield* c.choose(anyCard(c), { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }); if (x != null) yield* c.destroy(x); }
      else if (k === 'spell') yield* c.draw(1);
      else if (c.canBanish(t)) yield* c.banish(t);
    }, { once: true, cond: (c) => topOf(c, c.opp) != null })],
    art: ['knight', pal('volt', { c: 0x2b2f3a, c2: 0xd8432f, a: 0xffe066, helm: 'visor', cape: 0x15101f, size: 1.3 })],
  }),

  // ================================================================ LAMENT: the Tomb Seers
  U('lm_keeper', 'Tomb Seer Keeper', 'tide', 'Fairy', 4, 1500, 3000, 'rare', {
    ...lm(), text: 'When this card is sent from your hand or deck to the grave: summon it. Once per turn by name.\nArrive: If summoned from the grave, shuffle up to 2 cards from your opponent\'s grave into their deck.',
    fx: [
      buried(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf }),
      arrive(function* (c) { const g = c.grave(c.opp); if (g.length) yield* c.shuffleIn(yield* c.choose(g, { kind: 'pick', count: Math.min(2, g.length), min: 1, ai: 'best', prompt: 'Shuffle up to 2 cards into their deck' })); }, { cond: (c) => c.from(c.uid) === 'grave' && c.grave(c.opp).length > 0 }),
    ],
    art: ['knight', pal('lumen', { c: 0xe9e4d4, c2: 0x1d4f8c, a: 0xd9a03c, helm: 'halo', shield: true })],
  }),
  U('lm_vanguard', 'Tomb Seer Vanguard', 'tide', 'Fairy', 4, 1600, 2800, 'rare', {
    ...lm(), text: 'When this card is sent from your hand or deck to the grave: summon it. Once per turn by name.\nArrive: If summoned from the grave, return 1 unit your opponent controls to the hand.',
    fx: [
      buried(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { target: { side: 'opp', zone: 'unit' }, cond: (c) => c.from(c.uid) === 'grave' }),
    ],
    art: ['knight', pal('lumen', { c: 0xe9e4d4, c2: 0x8c2a1f, a: 0xd9a03c, helm: 'halo', weapon: 'spear' })],
  }),
  U('lm_sentinel', 'Tomb Seer Sentinel', 'tide', 'Fairy', 4, 1500, 3000, 'common', {
    ...lm(), text: 'When this card is sent from your hand or deck to the grave: summon it. Once per turn by name.\nArrive: If summoned from the grave, send the top 3 cards of your deck to the grave.',
    fx: [
      buried(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf }),
      arrive(function* (c) { yield* c.mill(3); }, { cond: (c) => c.from(c.uid) === 'grave' && c.deck(c.me).length > 6 }),
    ],
    art: ['knight', pal('lumen', { c: 0xe9e4d4, c2: 0x4f9a3e, a: 0xd9a03c, helm: 'halo', weapon: 'staff' })],
  }),
  U('lm_oracle', 'Tomb Seer Sword Oracle', 'tide', 'Fairy', 4, 1800, 2600, 'common', {
    ...lm(), text: 'When this card is sent from your hand or deck to the grave: summon it. Once per turn by name.\nArrive: If summoned from the grave, destroy 1 Spell or Trap card your opponent controls.',
    fx: [
      buried(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf }),
      arrive(function* (c) { const [b] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' }); if (b != null) yield* c.destroy(b); }, { cond: (c) => c.from(c.uid) === 'grave' && c.backs(c.opp).length > 0 }),
    ],
    art: ['knight', pal('lumen', { c: 0xe9e4d4, c2: 0xd9a03c, a: 0x9fe3ff, helm: 'halo', weapon: 'sword' })],
  }),
  S('lm_tablet', 'Tomb Seer Tablet', 'normal', 'common', {
    ...lm(), text: 'Send 1 Tomb Seer or Lament unit from your deck to the grave, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.bury({ kind: 'unit', fn: (s, u, card, d) => d.arch === 'lament' }); yield* c.draw(1); }, { cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'lament' }).length > 0 })],
    art: ['icon', { i: 'scroll', c: 0xd9a03c, c2: 0x1d4f8c, a: 0xe9e4d4 }],
  }),

  // ================================================================ DOODLE: Doodle World Deluxe
  S('dd_deluxe', 'Doodle World Deluxe', 'terrain', 'legendary', {
    ...dd(), limit: 1, theme: 'arena', text: 'This card is also Doodle World.\nDoodle units gain Swift, and cannot be destroyed by battle (they hold on with 1 HP).\nOnce per turn (Act): Add 1 Doodle card from your deck to your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'doodle') ? { kw: ['swift'], battleSafe: true } : null)),
      act(function* (c) { yield* c.search({ arch: 'doodle' }); }, { once: true, cond: (c) => c.deck(c.me, { arch: 'doodle' }).length > 0 }),
    ],
    art: ['icon', { i: 'book', c: 0xffe066, c2: 0xff4f6a, a: 0x7cf0ff }],
  }),
  U('dd_copycat', 'Doodle Copycat', 'aether', 'Beast', 1, 300, 1000, 'rare', {
    ...dd(), text: 'Act: Offer 1 other unit you control; put 1 Doodle World or Doodle World Deluxe from your deck or hand into play. Once per turn by name.',
    fx: [act(function* (c) {
      const [w] = yield* c.choose([...c.deck(c.me, WORLD), ...c.hand(c.me, WORLD)], { kind: 'pick', ai: 'best', prompt: 'Put 1 Doodle World into play' });
      if (w != null) yield* c.playTerrain(w);
    }, { nameOnce: true, cost: { offer: { count: 1 } }, cond: (c) => !inDoodle(c.s) && c.deck(c.me, WORLD).length + c.hand(c.me, WORLD).length > 0 })],
    art: ['beast', pal('aether', { c: 0xffe066, c2: 0x15101f, a: 0xff4f6a, ears: true, tail: true, size: 0.7 })],
  }),
  U('dd_comiccat', 'Doodle Inkpot Cat', 'aether', 'Beast', 3, 1200, 2000, 'common', {
    ...dd(), text: 'Arrive: Add 1 Doodle Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'doodle', kind: 'spell' })],
    art: ['beast', pal('aether', { c: 0xff7ad9, c2: 0xffffff, a: 0x15101f, ears: true, tail: true, size: 0.85 })],
  }),
  S('dd_bookmark', 'Doodle Page Clip', 'normal', 'common', {
    ...dd(), text: 'Add 1 Doodle unit from your deck to your hand. If Doodle World is in play, you can summon it instead.',
    fx: [cast(function* (c) {
      const f = UF('doodle');
      if (inDoodle(c.s) && c.canSummonFrom('deck', f) && (yield* c.ask('Summon the Doodle unit instead?'))) yield* c.summonFrom('deck', f);
      else yield* c.search(f);
    }, { cond: (c) => c.deck(c.me, UF('doodle')).length > 0 })],
    art: ['icon', { i: 'feather', c: 0xff4f6a, c2: 0xffe066, a: 0x7cf0ff }],
  }),
  B('dd_trihead', 'Doodle Tri-Head Bright Dragon', 'aether', 'Dragon', 12, 4500, 9000, 'legendary', [unitId('dd_dragon'), UF('doodle'), UF('doodle')], 'Doodle Bright-Eyes Dragon + 2 Doodle units', {
    ...DOODLE(), limit: 1, kw: ['swift'], text: 'It can only be summoned while Doodle World is in play.\nBond: Doodle Bright-Eyes Dragon + 2 Doodle units.\nSwift.\nArrive: Add 1 Doodle card from your grave to your hand.\nAct (once per turn): Destroy 1 card your opponent controls.',
    fx: [
      arrive(function* (c) { yield* c.recover({ arch: 'doodle' }); }, { cond: (c) => c.grave(c.me, { arch: 'doodle' }).length > 0 }),
      act(function* (c) { if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { once: true, target: oppField() }),
    ],
    art: ['drake', pal('aether', { c: 0xffffff, c2: 0x7cf0ff, a: 0xffe066, wings: true, neck: 3, size: 1.55 })],
  }),

  // ================================================================ PROPHET TOMES
  S('tm_judgment', 'Tome of Judgment', 'quick', 'legendary', {
    ...tm(), limit: 1, text: 'Add 1 Tome Spell from your deck to your hand for each Tome Spell in your grave (up to 3; not Tome of Judgment). Then summon 1 Mage from your deck with a Tier equal to or lower than the number added.',
    fx: [cast(function* (c) {
      const f = notId(TOME_SPELL, 'tm_judgment');
      const n = Math.min(3, c.grave(c.me, TOME_SPELL).length, c.deck(c.me, f).length);
      const got = n ? yield* c.search(f, { count: n, min: n, prompt: `Add ${n} Tome Spells` }) : [];
      if (got.length && c.canSummonFrom('deck', { ...MAGE, maxTier: got.length })) yield* c.summonFrom('deck', { ...MAGE, maxTier: got.length });
    }, { cond: (c) => c.grave(c.me, TOME_SPELL).length > 0 })],
    art: ['icon', { i: 'scale', c: 0xffe066, c2: 0x5a3d8f, a: 0xffffff }],
  }),
  S('tm_life', 'Tome of Life', 'normal', 'rare', {
    ...tm(), text: 'Summon 1 Mage from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', MAGE); }, { cond: (c) => c.canSummonFrom('grave', MAGE) })],
    art: ['icon', { i: 'potion', c: 0x4f9a3e, c2: 0x5a3d8f, a: 0xffe066 }],
  }),
  S('tm_eternity', 'Tome of Eternity', 'normal', 'common', {
    ...tm(), text: 'Add up to 2 banished Tome Spells to your hand (not Tome of Eternity).',
    fx: [cast(function* (c) { yield* c.returnBanished(notId(TOME_SPELL, 'tm_eternity'), { count: 2, min: 1 }); }, { cond: (c) => c.s.players[c.me].banished.some((u) => c.d(u).arch === 'tome' && c.d(u).kind === 'spell' && c.d(u).id !== 'tm_eternity') })],
    art: ['icon', { i: 'rings', c: 0x5a3d8f, c2: 0xffe066, a: 0xffffff }],
  }),
  U('tm_temperance', 'Tome Temperance of Prophecy', 'aether', 'Mage', 2, 600, 1800, 'common', {
    ...tm(), text: 'Fall: Add 1 Tome Spell from your grave to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.recover(TOME_SPELL); }, { nameOnce: true, cond: (c) => c.grave(c.me, TOME_SPELL).length > 0 })],
    art: ['mage', pal('aether', { c: 0xffd6f4, c2: 0x5a3d8f, a: 0xffe066, hat: 'point', staff: true, size: 0.85 })],
  }),
  U('tm_empress', 'Tome Empress of Prophecy', 'aether', 'Mage', 5, 2100, 4000, 'rare', {
    ...tm(), text: 'Arrive: Add 1 Tome Spell from your deck to your hand. If you have 5 or more Tome Spells in your grave, add 2 instead.',
    fx: [arrive(function* (c) { const n = c.grave(c.me, TOME_SPELL).length >= 5 ? 2 : 1; yield* c.search(TOME_SPELL, { count: Math.min(n, c.deck(c.me, TOME_SPELL).length), min: 1 }); }, { cond: (c) => c.deck(c.me, TOME_SPELL).length > 0 })],
    art: ['mage', pal('aether', { c: 0x5a3d8f, c2: 0xffe066, a: 0xffd6f4, hat: 'crown', staff: true })],
  }),

  // ================================================================ WYRMLORDS: Voltscale and the wyrm shrine
  U('wy_voltscale', 'Voltscale Wyrmlord', 'volt', 'Dragon', 7, 2800, 5500, 'epic', {
    ...wy(), text: 'Hand Act: Banish 2 other Dragons from your hand or grave; summon this card.\nArrive: If this was summoned from the hand by its own effect, Freeze up to 2 units your opponent controls.',
    fx: [rulerSummon(), arrive(function* (c) {
      const t = c.units(c.opp);
      yield* c.freeze(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Freeze up to 2 units' }));
    }, { cond: (c) => c.card.flags.ruled === true && c.units(c.opp).length > 0 })],
    art: ['drake', pal('volt', { c: 0xd8ff3a, c2: 0x3b4a1a, a: 0x7cf0ff, wings: true, horns: true, size: 1.3 })],
  }),
  U('wy_voltling', 'Voltscale Hatchling', 'volt', 'Dragon', 3, 1200, 2000, 'common', {
    ...wy(), text: 'When this card is banished: draw 1 card. Once per turn by name.',
    fx: [{ kind: 'vanish', run: function* (c) { yield* c.draw(1); }, nameOnce: true }],
    art: ['drake', pal('volt', { c: 0xd8ff3a, c2: 0x3b4a1a, a: 0x7cf0ff, size: 0.75 })],
  }),
  S('wy_shrine', 'Wyrm Shrine', 'normal', 'common', {
    ...wy(), text: 'Send up to 2 Dragons from your deck to the grave.',
    fx: [cast(function* (c) { yield* c.bury(DRAGON, { count: Math.min(2, c.deck(c.me, DRAGON).length), min: 1 }); }, { cond: (c) => c.deck(c.me, DRAGON).length > 0 })],
    art: ['icon', { i: 'temple', c: 0xd8432f, c2: 0x5f645e, a: 0xffe066 }],
  }),
  S('wy_sevenblade', 'Wyrmlord Star Sabre', 'normal', 'rare', {
    ...wy(), text: 'Banish 1 Tier 7 unit from your hand; draw 2 cards.',
    fx: [cast(function* (c) {
      const [u] = yield* c.choose(c.hand(c.me, { kind: 'unit', minTier: 7, maxTier: 7 }).filter((x) => c.canBanish(x)), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Tier 7 unit from your hand' });
      if (u == null) return;
      yield* c.banish(u);
      yield* c.draw(2);
    }, { cond: (c) => c.hand(c.me, { kind: 'unit', minTier: 7, maxTier: 7 }).some((x) => c.canBanish(x)) })],
    art: ['icon', { i: 'sword', c: 0xffe066, c2: 0x8c2a1f, a: 0xffffff }],
  }),
  M('wy_admiral', 'Wyrmlord Storm Admiral', 'volt', 'Dragon', 8, 3000, 6000, 'epic', { min: 2, some: (d) => d.kin === 'Dragon' }, {
    ...wy(), text: 'Stack: 2 or more units, including a Dragon, with Tiers totalling 8.\nAct (once per turn): Offer 1 other unit you control; destroy 1 card on the field.',
    fx: [act(function* (c) { if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { once: true, cost: { offer: { count: 1 } }, target: { side: 'any', zone: 'field' } })],
    art: ['drake', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, a: 0xffe066, armor: true, wings: true, size: 1.35 })],
  }),

  // ================================================================ SHOWPALS: the stage conjurer
  U('pl_conjurer', 'Showpal Stage Conjurer', 'aether', 'Mage', 4, 1500, 3000, 'epic', {
    ...pl(), scale: 2, text: `${scaleText(2)}\nArrive: Destroy up to 2 other cards you control; add that many Showpal units from your deck to your hand (with different names). Once per turn by name.`,
    fx: [...scaleFx(), arrive(function* (c) {
      const mine = [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
      const picks = yield* c.choose(mine, { kind: 'pick', count: Math.min(2, mine.length), min: 1, ai: 'low', prompt: 'Destroy up to 2 of your cards' });
      if (!picks.length) return;
      yield* c.destroy(picks);
      const got = [];
      for (let i = 0; i < picks.length; i++) {
        const [u] = yield* c.search({ ...UF('showpal'), fn: (s, x, card, d) => !got.includes(d.id) });
        if (u == null) break;
        got.push(c.d(u).id);
      }
    }, { nameOnce: true, cond: (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => u !== c.uid) && c.deck(c.me, UF('showpal')).length > 0 })],
    art: ['mage', pal('aether', { c: 0x5a3d8f, c2: 0xffe066, a: 0xff7ad9, hat: 'point', staff: true })],
  }),
  U('pl_lizard', 'Showpal Lizard Painter', 'aether', 'Reptile', 4, 1200, 2500, 'rare', {
    ...pl(), scale: 6, text: `${scaleText(6)}\nFall: Draw 1 card. Once per turn by name.`,
    fx: [...scaleFx(), fall(function* (c) { yield* c.draw(1); }, { nameOnce: true })],
    art: ['lizard', pal('aether', { c: 0x4f9a3e, c2: 0xff7ad9, a: 0xffe066, size: 0.85 })],
  }),
  U('pl_acrobat', 'Showpal Bone Tumbler', 'aether', 'Fiend', 4, 1700, 2500, 'common', {
    ...pl(), text: 'Arrive: Add 1 Showpal Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('showpal'))],
    art: ['imp', pal('aether', { c: 0xffffff, c2: 0x15101f, a: 0xff7ad9 })],
  }),
  S('pl_encore', 'Showpal Encore', 'quick', 'common', {
    ...pl(), text: 'Summon 1 Showpal unit with a Scale from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', { ...UF('showpal'), fn: (s, u, card, d) => d.scale != null }); }, { cond: (c) => c.canSummonFrom('grave', { ...UF('showpal'), fn: (s, u, card, d) => d.scale != null }) })],
    art: ['icon', { i: 'curtain', c: 0xff4f6a, c2: 0xffe066, a: 0xff7ad9 }],
  }),
  M('pl_starring', 'Showpal Starring Dragon', 'aether', 'Dragon', 7, 2800, 5500, 'legendary', stackOf('showpal'), {
    ...pl(), limit: 1, kw: ['pierce'], text: `${stackText('Showpal', 7)}\nPierce.\nArrive: Destroy up to 2 cards your opponent controls.\nFall: Summon 1 Showpal unit with a Scale from your grave.`,
    fx: [
      arrive(function* (c) { yield* destroyUpTo(c, 2, anyCard(c), 'Destroy up to 2 cards'); }, { cond: (c) => anyCard(c).length > 0 }),
      fall(function* (c) { yield* c.summonFrom('grave', { ...UF('showpal'), fn: (s, u, card, d) => d.scale != null }); }, { cond: (c) => c.canSummonFrom('grave', { ...UF('showpal'), fn: (s, u, card, d) => d.scale != null }) }),
    ],
    art: ['drake', pal('aether', { c: 0xff7ad9, c2: 0x2f7fd8, a: 0xffe066, wings: true, horns: true, size: 1.35 })],
  }),

  // ================================================================ PYREBORN: Pyre Kings, the Blackbell Witch, the Hellsmiths
  U('py_kirin', 'Pyre King Avatar Kirin', 'ember', 'Beast', 4, 1700, 3000, 'rare', {
    ...py(), text: 'Fall: If this card was destroyed by a card effect, add 1 Pyre King card from your deck to your hand (not Pyre King Avatar Kirin). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search(notId(KING, 'py_kirin')); }, { nameOnce: true, cond: (c) => byEffect(c) && c.deck(c.me, notId(KING, 'py_kirin')).length > 0 })],
    art: ['beast', pal('ember', { c: 0xd8432f, c2: 0xffe066, a: 0xffb259, horns: true, tail: true })],
  }),
  U('py_arvata', 'Pyre King Avatar Arvata', 'ember', 'Beast', 7, 2700, 5000, 'epic', {
    ...py(), text: 'Hand Act: Destroy 1 other Ember unit in your hand or on your field; summon this card.\nFall: If this card was destroyed by a card effect, destroy 1 card your opponent controls.',
    fx: [
      handAct(function* (c) {
        const pool = [...c.hand(c.me, EMBER), ...c.units(c.me, EMBER)].filter((u) => u !== c.uid);
        const [u] = yield* c.choose(pool, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Ember unit in your hand or field' });
        if (u == null) return;
        if (c.zone(u) === 'hand') yield* c.discardCards(u); else yield* c.destroy(u);
        yield* c.summon(c.uid);
      }, { cond: (c) => canSelf(c) && [...c.hand(c.me, EMBER), ...c.units(c.me, EMBER)].some((u) => u !== c.uid) }),
      fall(function* (c) { const [t] = yield* c.choose(anyCard(c), { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }); if (t != null) yield* c.destroy(t); }, { cond: (c) => byEffect(c) && anyCard(c).length > 0 }),
    ],
    art: ['bird', pal('ember', { c: 0xd8432f, c2: 0xffb259, a: 0xffe066, crest: true, size: 1.3 })],
  }),
  S('py_isle', 'Pyre King Isle', 'terrain', 'rare', {
    ...py(), theme: 'lava', text: 'Pyre King units gain 300 ATK.\nOnce per turn (Act): Destroy 1 Ember unit in your hand or on your field; add 1 Pyre King unit from your deck to your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && /^Pyre King/.test(CARDS[t.id].name) ? { atk: 300 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose([...c.hand(c.me, EMBER), ...c.units(c.me, EMBER)], { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Ember unit' });
        if (u == null) return;
        if (c.zone(u) === 'hand') yield* c.discardCards(u); else yield* c.destroy(u);
        yield* c.search({ ...KING, kind: 'unit' });
      }, { once: true, cond: (c) => c.hand(c.me, EMBER).length + c.units(c.me, EMBER).length > 0 && c.deck(c.me, KING).length > 0 }),
    ],
    art: ['icon', { i: 'volcano', c: 0xd8432f, c2: 0x4a2a24, a: 0xffe066 }],
  }),
  U('py_witch', 'Pyreborn Blackbell Witch', 'umbra', 'Fiend', 6, 2500, 4500, 'epic', {
    ...py(), limit: 1, text: 'Hand Act: Send 1 other card from your hand or field to the grave; summon this card.\nArrive: Set 1 Spoils Spell or Trap from your deck. Once per turn by name.',
    fx: [
      handAct(function* (c) {
        const pool = [...c.hand(c.me), ...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
        const [u] = yield* c.choose(pool, { kind: 'pick', ai: 'low', prompt: 'Send 1 card from your hand or field to the grave' });
        if (u == null) return;
        if (c.zone(u) === 'hand') yield* c.discardCards(u); else yield* c.toGrave(u);
        yield* c.summon(c.uid);
      }, { cond: (c) => canSelf(c) && c.hand(c.me).length + c.units(c.me).length + c.backs(c.me).length > 1 }),
      arrive(function* (c) {
        const [u] = yield* c.choose(c.deck(c.me, SPOILS), { kind: 'pick', ai: 'best', prompt: 'Set 1 Spoils card from your deck' });
        if (u != null) yield* c.setCard(u);
      }, { nameOnce: true, cond: (c) => backSlot(c) && c.deck(c.me, SPOILS).length > 0 }),
    ],
    art: ['mage', pal('umbra', { c: 0x15101f, c2: 0xd8432f, a: 0xffe066, hat: 'point', staff: true, size: 1.15 })],
  }),
  S('py_ruin', 'Spoils of the Pyre: Ruin', 'normal', 'rare', {
    ...py(), text: 'Add 1 Pyreborn Blackbell Witch from your deck or grave to your hand. If you control a Pyreborn unit, you can summon it instead.',
    fx: [cast(function* (c) {
      const zones = ['deck', 'grave'];
      if (c.units(c.me, { arch: 'pyreborn' }).length && c.canSummonFrom(zones, WITCH) && (yield* c.ask('Summon the Blackbell Witch?'))) { yield* c.summonFrom(zones, WITCH); return; }
      if (c.deck(c.me, WITCH).length) yield* c.search(WITCH); else yield* c.recover(WITCH);
    }, { cond: (c) => c.deck(c.me, WITCH).length + c.grave(c.me, WITCH).length > 0 })],
    art: ['icon', { i: 'reliquary', c: 0xd8432f, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('py_snare', 'Spoils of the Pyre: Snare', 'normal', 'rare', {
    ...py(), text: 'When your opponent activates a card or effect, if you control Pyreborn Blackbell Witch or a Pyreborn unit: send 1 Ember or Umbra unit from your hand to the grave; negate it.',
    fx: [cast(function* (c) {
      const l = c.eventLink();
      if (yield* sendFromHand(c, { kind: 'unit', fn: (s, u, card, d) => d.el === 'ember' || d.el === 'umbra' }, 'Send 1 Ember or Umbra unit to the grave')) c.negateLink(l);
    }, { when: 'activate', cond: (c) => c.units(c.me, { arch: 'pyreborn' }).length > 0 && c.hand(c.me, { kind: 'unit', fn: (s, u, card, d) => d.el === 'ember' || d.el === 'umbra' }).length > 0 })],
    art: ['icon', { i: 'chain', c: 0xd8432f, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('py_manual', 'Hellsmith\'s Manual', 'normal', 'rare', {
    ...py(), text: 'Add 1 Lumen Fiend from your deck to your hand, then send 1 card from your hand to the grave.',
    fx: [cast(function* (c) {
      yield* c.search(LUMEN_FIEND);
      const [u] = yield* c.choose(c.hand(c.me), { kind: 'discard', ai: 'low', prompt: 'Send 1 card to the grave' });
      if (u != null) yield* c.discardCards(u);
    }, { cond: (c) => c.deck(c.me, LUMEN_FIEND).length > 0 })],
    art: ['icon', { i: 'book', c: 0xfff6e0, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  U('py_hellsmith', 'Pyreborn Hellsmith Apprentice', 'lumen', 'Fiend', 3, 1100, 2500, 'common', {
    ...py(), text: 'Arrive: Add 1 Hellsmith card from your deck to your hand (not Pyreborn Hellsmith Apprentice). Once per turn by name.',
    fx: [arriveSearch(notId(HELL, 'py_hellsmith'))],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0x8c2a1f, a: 0xffe066, helm: 'horns', weapon: 'hammer' })],
  }),
  B('py_requiem', 'Hellsmith Ember Hymn', 'lumen', 'Fiend', 3, 1200, 3000, 'rare', [LUMEN_FIEND], '1 Lumen Fiend', {
    ...py(), text: 'Bond: 1 Lumen Fiend.\nAct: Offer this card; summon 1 Hellsmith or Pyreborn unit from your hand or deck. Once per turn by name.',
    fx: [act(function* (c) { yield* c.toGrave(c.uid); yield* c.summonFrom(['hand', 'deck'], { kind: 'unit', mono: false, arch: 'pyreborn' }); }, { nameOnce: true, cond: (c) => c.summonable(['hand', 'deck'], { kind: 'unit', mono: false, arch: 'pyreborn' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0x8c2a1f, a: 0xffe066 })],
  }),
  B('py_lacrima', 'Hellsmith Weeping Saint', 'lumen', 'Fiend', 6, 2400, 5000, 'epic', [{ arch: 'pyreborn', kind: 'unit' }, { kind: 'unit', kin: 'Fiend' }], '1 Pyreborn unit + 1 Fiend', {
    ...py(), text: 'Bond: 1 Pyreborn unit + 1 Fiend.\nArrive: Add 1 Pyreborn card from your grave to your hand.\nUnits your opponent controls lose 600 ATK.',
    fx: [
      arrive(function* (c) { yield* c.recover({ arch: 'pyreborn' }); }, { cond: (c) => c.grave(c.me, { arch: 'pyreborn' }).length > 0 }),
      aura((s, src, t) => (theirsUp(src, t) ? { atk: -600 } : null)),
    ],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0x8c2a1f, a: 0xffe066, helm: 'halo', wings: true, weapon: 'staff' })],
  }),
  B('py_desirae', 'Hellsmith Anvil Queen', 'lumen', 'Fiend', 9, 3100, 6500, 'legendary', [unitId('py_lacrima'), { kind: 'unit' }], 'Hellsmith Weeping Saint + 1 unit', {
    ...py(), limit: 1, text: 'Bond: Hellsmith Weeping Saint + 1 unit.\nQuick (once per turn): When your opponent activates a card or effect: negate it.',
    fx: [quick('activate', function* (c) { c.negateLink(c.eventLink()); })],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0x15101f, a: 0xd8432f, helm: 'crown', wings: true, weapon: 'sword', size: 1.4 })],
  }),
];

for (const c of LIST) if (!c.kw) c.kw = [];

export const EX_E_SET = LIST.map((c) => ({ set: 'ex', ...c }));
const NEW = ['mirrorveil', 'underpath', 'merrow', 'hollow'];
export const ARCHES_EX_E = {
  mirrorveil: { name: 'Mirrorveil', el: 'frost', blurb: 'Ice-mirror Rite knights whose hand effects fetch the rites that summon them.' },
  underpath: { name: 'Underpath', el: 'umbra', blurb: 'Jesters of the road below who act whenever they reach the grave, and the pilgrim poet who walks it.' },
  merrow: { name: 'Merrow', el: 'tide', blurb: 'A sea legion that sends Tide units from the hand to summon its giants, and profits from every one sent.' },
  hollow: { name: 'Hollowhand', el: 'umbra', blurb: 'Fiends that only work when your hand is empty.' },
};
export const DECKS_EX_E = buildDecks(LIST.filter((c) => NEW.includes(c.arch)), {
  mirrorveil: { name: 'Mirrorveil Rite', master: 'Mirrorveil Kaleidoscope', mascot: 'mv_trident', blurb: 'Discard a knight to fetch a rite, then Rite Summon its brother.' },
  underpath: { name: 'Underpath Road', master: 'Underpath Inferno', mascot: 'up_lady', blurb: 'Every jester that reaches the grave does something; Stack them into the poet.' },
  merrow: { name: 'Merrow Legion', master: 'Merrow Abyss', mascot: 'me_emperor', blurb: 'Send Tide units from your hand to summon the giants, and profit from every discard.' },
  hollow: { name: 'Hollowhand', master: 'Hollowhand Zero', mascot: 'hh_zero', blurb: 'Empty your hand, and the hollow fiends come alive.' },
});
export const SOLO_EX_E = buildSolo(LIST.filter((c) => NEW.includes(c.arch)), {
  mirrorveil: { path: 'The Mirror Palace', mascot: 'mv_trident', people: [['Shard', 'Shardling', 'She counts as more than she looks.'], ['Sir Lance', 'Mirror Knight', 'He fetches his brothers from the deck.'], ['The Valkyrie', 'Ice Rider', 'She ends your Battle Phase from the hand.'], ['The Trident Wyrm', 'Mirror Dragon', 'It takes a card from your hand, field and grave.']] },
  underpath: { path: 'The Underpath', mascot: 'up_lady', people: [['Bell', 'Bellringer', 'Every time he falls, he rings for another.'], ['Charon', 'Ferryman', 'He carries the next jester across.'], ['The Poet', 'Pilgrim', 'He fills the grave as he walks.'], ['The Lady', 'Of the Stars', 'Destroy her, and the road brings one back.']] },
  merrow: { path: 'The Merrow Deep', mascot: 'me_emperor', people: [['Finn', 'Marksman', 'Discard him and your Trap breaks.'], ['Coral', 'Siren', 'Her song calls the next one up.'], ['The Queen', 'Abyss Queen', 'She takes a card from your hand.'], ['The Emperor', 'Abyss Emperor', 'He banishes one of your cards every turn.']] },
  hollow: { path: 'The Hollow', mascot: 'hh_zero', people: [['Pit', 'Launcher', 'He empties his hand on purpose.'], ['Mirage', 'Hollow Ghost', 'With nothing in hand, two friends come back.'], ['The Destroyer', 'Hollow Fiend', 'Empty hand, 1600 damage.'], ['Zero', 'Hollow Dragon', 'With nothing in hand, nothing touches it.']] },
});
// New cards for archetypes that already have decks (Forge add-ons go in the Forge).
export const EX_E_ADDS = {
  agent: ['sp_bigred', 'sp_double', 'sp_getaway', 'sp_rescue', 'sp_director'],
  lament: ['lm_keeper', 'lm_vanguard', 'lm_sentinel', 'lm_oracle', 'lm_tablet'],
  doodle: ['dd_deluxe', 'dd_copycat', 'dd_comiccat', 'dd_bookmark', 'dd_trihead'],
  tome: ['tm_judgment', 'tm_life', 'tm_eternity', 'tm_temperance', 'tm_empress'],
  wyrmlord: ['wy_voltscale', 'wy_voltling', 'wy_shrine', 'wy_sevenblade', 'wy_admiral'],
  showpal: ['pl_conjurer', 'pl_lizard', 'pl_acrobat', 'pl_encore', 'pl_starring'],
  pyreborn: ['py_kirin', 'py_arvata', 'py_isle', 'py_witch', 'py_ruin', 'py_snare', 'py_manual', 'py_hellsmith', 'py_requiem', 'py_lacrima', 'py_desirae'],
};
