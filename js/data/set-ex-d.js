// Expansion D: six new archetypes in the style of classic formats, and new Primal cards.
//   Equinox          dawn and dusk warriors and dragons, summoned by banishing a Lumen and an Umbra unit
//   Torii Spirits    shrine spirits that go back to the hand each turn; the crow makes you skip a draw
//   Telewarp         Psychics that teleport in from the deck, and the armoured dragon of the dusk grave
//   Tin Toys         wind-up toys whose tricks work once per trip to the field, and empty your hand
//   Carapace         insect armour that equips onto other insects and breaks off to destroy cards
//   Colosseum Beasts arena beasts that tag out into the deck after a fight and call the next one in
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atStart, atEnd, watch, quick, handAct, echo, hit, kill, backAct, backAura, leave, canSelf,
  unitUp, mineUp, isArch, oppField, oppBack, myUnit, equipFx, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, backSlot, topOf, arriveSearch, fallSearch, castSearch, onAttack, onSummon, buildDecks, buildSolo } from './nxkit.js';

const eq = A('equinox'), to = A('torii'), tw = A('telewarp'), tt = A('tintoy'), cp = A('carapace'), cb = A('colosseum'), pr = A('primal');
const isId = (id) => ({ fn: (s, u, card, d) => d.id === id });
const notId = (f, id) => ({ ...f, fn: (s, u, card, d) => d.id !== id && (!f.fn || f.fn(s, u, card, d)) });
const ST = (arch) => ({ arch, fn: (s, u, card, d) => d.kind !== 'unit' });
const stackOf = (arch) => ({ min: 2, some: (d) => d.arch === arch });
const stackText = (name, n) => `Stack: 2 or more units, including a ${name} unit, with Tiers totalling ${n}.`;
const anyCard = (c) => [...c.units(c.opp), ...c.backs(c.opp)];
function* destroyOne(c, pool, prompt = 'Destroy 1 card') {
  const [t] = yield* c.choose(pool, { kind: 'target', ai: 'high', prompt });
  if (t != null) yield* c.destroy(t);
  return t;
}

// ---- Equinox: banish 1 Lumen and 1 Umbra unit from your grave.
const LUMEN = { kind: 'unit', el: 'lumen' }, UMBRA = { kind: 'unit', el: 'umbra' };
const graveOf = (c, f) => c.grave(c.me, f).filter((u) => u !== c.uid && c.canBanish(u));
const canBalance = (c) => graveOf(c, LUMEN).length > 0 && graveOf(c, UMBRA).length > 0;
function* payBalance(c) {
  const [l] = yield* c.choose(graveOf(c, LUMEN), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Lumen unit from your grave' });
  const [d] = yield* c.choose(graveOf(c, UMBRA), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Umbra unit from your grave' });
  if (l == null || d == null) return false;
  yield* c.banish([l, d]);
  return true;
}
const balanceSummon = () => handAct(function* (c) { if (yield* payBalance(c)) yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && canBalance(c) });
const BALANCE = 'Cannot be Normal Summoned.\nHand Act: Banish 1 Lumen and 1 Umbra unit from your grave; summon this card.';
const LIGHT_OR_DARK = { kind: 'unit', fn: (s, u, card, d) => d.el === 'lumen' || d.el === 'umbra' };

// ---- Torii Spirits: back to the hand at the end of the turn they were summoned.
const spirit = () => atEnd(function* (c) { yield* c.bounce(c.uid); }, { cond: (c) => c.card.turnIn === c.s.turn });
const SPIRIT = 'Spirit: at the end of the turn this card was summoned, return it to your hand.';
const TORII = UF('torii');

// ---- Telewarp: Psychics and the dusk grave.
const PSY = { kind: 'unit', kin: 'Psychic' };
const psyStack = { min: 2, some: (d) => d.kin === 'Psychic' };
const umbraInGrave = (c) => c.grave(c.me, UMBRA).length;

// ---- Tin Toys: "once while on the field" (a new trip to the field winds it up again).
const wound = (c) => c.card.flags.wound === c.card.turnIn;
const windUp = (run, o = {}) => act(function* (c) { c.flag(c.uid, 'wound', c.card.turnIn); yield* run(c); }, { ...o, cond: (c) => !wound(c) && (!o.cond || o.cond(c)) });
const TOY = UF('tintoy');
const theirTurn = (c) => c.s.active === c.opp;

// ---- Carapace: insects worn as armour.
const CARA = UF('carapace');
function* equipTo(c, u, host) {
  if (!live(c, host) || !(yield* c.toBack(u))) return false;
  c.s.cards[u].attach = host;
  yield* c.say(`${c.d(u).name} is equipped to ${c.d(host).name}.`);
  return true;
}
const equipsOf = (s, host) => Object.values(s.cards).filter((x) => x.zone === 'back' && x.attach === host).map((x) => x.uid);
const worn = (c) => c.card.zone === 'back' && c.card.attach != null && live(c, c.card.attach);
const wornBoost = (n) => backAura((s, src, t) => (src.attach === t.uid && unitUp(t) ? { atk: n } : null));
const wasWorn = (c) => c.extra.attach != null;
// From the hand (or the field), equip this card to another Carapace unit you control.
const wearSelf = (from) => (from === 'hand' ? handAct : act)(function* (c) {
  const hosts = c.units(c.me, CARA).filter((u) => u !== c.uid && c.faceUp(u));
  const [h] = yield* c.choose(hosts, { kind: 'pick', ai: 'high', prompt: 'Equip this card to a Carapace unit' });
  if (h != null) yield* equipTo(c, c.uid, h);
}, { cond: (c) => backSlot(c) && c.units(c.me, CARA).some((u) => u !== c.uid && c.faceUp(u)) });
// Act: equip 1 Carapace unit from your hand or grave to this card.
const gather = () => act(function* (c) {
  const pool = [...c.hand(c.me, CARA), ...c.grave(c.me, CARA)].filter((u) => u !== c.uid);
  const [u] = yield* c.choose(pool, { kind: 'pick', ai: 'best', prompt: 'Equip 1 Carapace unit to this card' });
  if (u != null) yield* equipTo(c, u, c.uid);
}, { once: true, cond: (c) => backSlot(c) && [...c.hand(c.me, CARA), ...c.grave(c.me, CARA)].some((u) => u !== c.uid) });

// ---- Colosseum Beasts: tag out after a fight.
const BEAST = UF('colosseum', { kin: 'Beast' });
const tagOut = () => atEnd(function* (c) {
  const id = c.card.id;
  yield* c.shuffleIn(c.uid);
  yield* c.summonFrom('deck', notId(BEAST, id));
}, { cond: (c) => c.card.attacks > 0 && c.summonable('deck', notId(BEAST, c.card.id)).length > 0 });
const TAG = 'Tag out: at the end of your turn, if this card attacked, shuffle it into your deck and summon 1 Colosseum Beast from your deck (not one with this name).';
const fromDeck = (c) => c.from(c.uid) === 'deck';

// ---- Primal: units with no effects.
const PLAIN = { kind: 'unit', mono: false, fn: (s, u, card, d) => !d.fx.length && !d.token };
const isPlain = (d) => d.kind === 'unit' && !d.fx.length && !d.mono && !d.token;
const pairsIn = (c) => {
  const by = {};
  for (const u of c.deck(c.me, { ...PLAIN, maxTier: 4 })) (by[c.d(u).id] ||= []).push(u);
  return Object.values(by).filter((l) => l.length >= 2 && c.canSummon(l[0]));
};

const LIST = [
  // ================================================================ EQUINOX
  U('eq_paladin', 'Equinox Paladin of First Light', 'lumen', 'Warrior', 8, 3000, 6000, 'legendary', {
    ...eq(), noNormal: true, limit: 1,
    text: `${BALANCE}\nAct (once per turn): Banish 1 card your opponent controls; this card cannot attack this turn.\nWhen this card destroys a unit by battle: it can attack once more this turn.`,
    fx: [
      balanceSummon(),
      act(function* (c) { if (c.target != null && c.canBanish(c.target)) yield* c.banish(c.target); c.flag(c.uid, 'noAttack'); }, { once: true, target: oppField() }),
      kill(function* (c) { yield* c.buff(c.uid, 0, 0, { kw: ['twin'] }); }),
    ],
    art: ['knight', pal('lumen', { c: 0x5a3d8f, c2: 0xd9a03c, a: 0xfff6e0, helm: 'horns', weapon: 'sword', shield: true, cape: 0x2e1f4a, size: 1.35 })],
  }),
  U('eq_emperor', 'Equinox Emperor of the End', 'umbra', 'Dragon', 8, 3000, 6000, 'epic', {
    ...eq(), noNormal: true, limit: 1,
    text: `${BALANCE}\nAct (once per turn): Pay 1000 LP; send every other card in both hands and on the field to the grave. Your opponent takes 300 damage for each of their cards sent.`,
    fx: [
      balanceSummon(),
      act(function* (c) {
        const field = (p) => [...c.units(p), ...c.backs(p), ...c.hand(p)].filter((u) => u !== c.uid);
        const theirs = field(c.opp);
        yield* c.toGrave([...field(c.me), ...theirs]);
        yield* c.damage(c.opp, 300 * theirs.length);
      }, { once: true, cost: { lp: 1000 }, cond: (c) => c.lp(c.me) > 1000 && c.units(c.opp).length + c.backs(c.opp).length + c.hand(c.opp).length >= 4 }),
    ],
    art: ['drake', pal('umbra', { c: 0x15101f, c2: 0xd9a03c, a: 0xfff6e0, wings: true, horns: true, spikes: true, size: 1.4 })],
  }),
  U('eq_sorcerer', 'Equinox Sorcerer', 'umbra', 'Mage', 6, 2300, 4000, 'rare', {
    ...eq(), noNormal: true,
    text: `${BALANCE}\nAct (once per turn): Banish 1 face-up unit your opponent controls; this card cannot attack this turn.`,
    fx: [
      balanceSummon(),
      act(function* (c) { if (live(c, c.target) && c.canBanish(c.target)) yield* c.banish(c.target); c.flag(c.uid, 'noAttack'); }, { once: true, target: { side: 'opp', zone: 'unit', filter: { faceUp: true } } }),
    ],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0xe9e4d4, a: 0xd9a03c, staff: true, hat: true })],
  }),
  U('eq_dawnwyrm', 'Equinox Dawnwyrm', 'lumen', 'Dragon', 6, 2500, 4500, 'rare', {
    ...eq(), noNormal: true,
    text: `${BALANCE}\nFall: If this card was on the field, summon 1 Tier 5 or higher Umbra Dragon from your grave.`,
    fx: [balanceSummon(), fall(function* (c) { yield* c.summonFrom('grave', { ...UMBRA, kin: 'Dragon', minTier: 5 }); }, { cond: (c) => c.canSummonFrom('grave', { ...UMBRA, kin: 'Dragon', minTier: 5 }) })],
    art: ['drake', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, wings: true, size: 1.2 })],
  }),
  U('eq_duskwyrm', 'Equinox Duskwyrm', 'umbra', 'Dragon', 6, 2400, 4500, 'rare', {
    ...eq(), noNormal: true,
    text: `${BALANCE}\nAct (once per turn): Send 1 Dragon from your deck to the grave; banish 1 card your opponent controls.`,
    fx: [balanceSummon(), act(function* (c) {
      const [d] = yield* c.choose(c.deck(c.me, { kind: 'unit', kin: 'Dragon' }), { kind: 'pick', ai: 'best', prompt: 'Send 1 Dragon from your deck to the grave' });
      if (d == null) return;
      yield* c.toGrave(d);
      const [t] = yield* c.choose(anyCard(c).filter((u) => c.canBanish(u)), { kind: 'target', ai: 'high', prompt: 'Banish 1 card' });
      if (t != null) yield* c.banish(t);
    }, { once: true, cond: (c) => c.deck(c.me, { kind: 'unit', kin: 'Dragon' }).length > 0 && anyCard(c).length > 0 })],
    art: ['drake', pal('umbra', { c: 0x2e1f4a, c2: 0x15101f, a: 0xff4fd8, wings: true, horns: true, size: 1.2 })],
  }),
  U('eq_squire', 'Equinox Squire', 'lumen', 'Warrior', 3, 800, 2500, 'common', {
    ...eq(), text: 'Act (once per turn): Send up to 3 cards from the top of your deck to the grave; this card gains 500 ATK for each until the end of this turn.\nFall: Draw 1 card.',
    fx: [
      act(function* (c) { const got = yield* c.mill(Math.min(3, c.deck(c.me).length)); yield* c.buff(c.uid, 500 * ((got && got.length) || 3), 0); }, { once: true, cond: (c) => c.deck(c.me).length > 3 }),
      fall(function* (c) { yield* c.draw(1); }),
    ],
    art: ['knight', pal('lumen', { c: 0xe9e4d4, c2: 0x5a3d8f, a: 0xd9a03c, helm: 'visor', weapon: 'spear' })],
  }),
  U('eq_acolyte', 'Equinox Dawn Acolyte', 'lumen', 'Fairy', 4, 1700, 2500, 'common', {
    ...eq(), text: 'Arrive: Destroy 1 Spell or Trap card your opponent controls, then send the top 3 cards of your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.destroy(c.target); yield* c.mill(3); }, { nameOnce: true, target: oppBack() })],
    art: ['mage', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, a: 0x8ff3ff, hat: true, staff: true })],
  }),
  U('eq_witch', 'Equinox Twilight Witch', 'umbra', 'Mage', 4, 1600, 2800, 'common', {
    ...eq(), text: 'Arrive: Send 1 Lumen or Umbra unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(LIGHT_OR_DARK); }, { nameOnce: true, cond: (c) => c.deck(c.me, LIGHT_OR_DARK).length > 0 })],
    art: ['mage', pal('umbra', { c: 0x5a3d8f, c2: 0xe9e4d4, a: 0xff4fd8, hat: true, staff: true })],
  }),
  U('eq_hound', 'Equinox Dusk Hound', 'umbra', 'Beast', 3, 1200, 2200, 'common', {
    ...eq(), text: 'Fall: Add 1 unit with 1500 or less ATK from your deck to your hand. Once per turn by name.',
    fx: [fallSearch({ kind: 'unit', mono: false, fn: (s, u, card, d) => d.atk <= 1500 })],
    art: ['beast', pal('umbra', { c: 0x2e1f4a, c2: 0x5a3d8f, a: 0xff4fd8, ears: true, tail: true })],
  }),
  S('eq_rift', 'Equinox Rift', 'normal', 'common', {
    ...eq(), text: 'Add 1 Equinox unit from your deck to your hand, then send 1 Lumen or Umbra unit from your hand to the grave.',
    fx: [cast(function* (c) {
      yield* c.search(UF('equinox'));
      const [u] = yield* c.choose(c.hand(c.me, LIGHT_OR_DARK), { kind: 'discard', ai: 'low', prompt: 'Send 1 Lumen or Umbra unit to the grave' });
      if (u != null) yield* c.discardCards(u);
    }, { cond: (c) => c.deck(c.me, UF('equinox')).length > 0 })],
    art: ['icon', { i: 'portal', c: 0xfff6e0, c2: 0x5a3d8f, a: 0xd9a03c }],
  }),
  S('eq_sky', 'Equinox Sky', 'terrain', 'rare', {
    ...eq(), theme: 'cosmos', text: 'Equinox units gain 300 ATK.\nOnce per turn (Act): Send 1 Lumen or Umbra unit from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'equinox') ? { atk: 300 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose(c.hand(c.me, LIGHT_OR_DARK), { kind: 'discard', ai: 'low', prompt: 'Send 1 Lumen or Umbra unit to the grave' });
        if (u != null) { yield* c.discardCards(u); yield* c.draw(1); }
      }, { once: true, cond: (c) => c.hand(c.me, LIGHT_OR_DARK).length > 0 }),
    ],
    art: ['icon', { i: 'orbit', c: 0xfff6e0, c2: 0x5a3d8f, a: 0xd9a03c }],
  }),
  T('eq_return', 'Equinox Return', 'normal', 'rare', {
    ...eq(), text: 'Summon 1 Lumen or Umbra unit from your banished cards.',
    fx: [cast(function* (c) { yield* c.summonFrom('banished', LIGHT_OR_DARK); }, { cond: (c) => c.canSummonFrom('banished', LIGHT_OR_DARK) })],
    art: ['icon', { i: 'loop', c: 0xd9a03c, c2: 0x5a3d8f, a: 0xfff6e0 }],
  }),
  B('eq_knight', 'Equinox Twilight Knight', 'lumen', 'Warrior', 7, 2700, 5500, 'epic', [LUMEN, UMBRA], '1 Lumen unit + 1 Umbra unit', {
    ...eq(), text: 'Bond: 1 Lumen unit + 1 Umbra unit.\nArrive: Banish 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (c.target != null && c.canBanish(c.target)) yield* c.banish(c.target); }, { target: oppField() })],
    art: ['knight', pal('lumen', { c: 0xe9e4d4, c2: 0x2e1f4a, a: 0xd9a03c, helm: 'plume', weapon: 'lance', cape: 0x5a3d8f, size: 1.3 })],
  }),
  M('eq_eclipse', 'Equinox Eclipse Dragon', 'umbra', 'Dragon', 8, 3000, 6000, 'rare', stackOf('equinox'), {
    ...eq(), kw: ['pierce'], text: `${stackText('Equinox', 8)}\nPierce.\nArrive: Add 1 Lumen or Umbra unit from your grave to your hand.`,
    fx: [arrive(function* (c) { yield* c.recover(LIGHT_OR_DARK); }, { cond: (c) => c.grave(c.me, LIGHT_OR_DARK).length > 0 })],
    art: ['drake', pal('umbra', { c: 0x15101f, c2: 0xfff6e0, a: 0xd9a03c, wings: true, neck: 2, size: 1.35 })],
  }),

  // ================================================================ TORII SPIRITS
  U('to_crow', 'Torii Three-Legged Crow', 'aether', 'Bird', 2, 200, 1000, 'legendary', {
    ...to(), limit: 1, text: `${SPIRIT}\nWhen this card deals battle damage to your opponent: they skip their next Draw Phase.`,
    fx: [spirit(), hit(function* (c) { c.lock(c.opp, 'noDraw', c.nextTurnOf(c.opp)); yield* c.say(`${c.s.players[c.opp].name} will skip their next Draw Phase.`); })],
    art: ['bird', pal('aether', { c: 0x15101f, c2: 0x2e1f4a, a: 0xffe066, crest: true })],
  }),
  U('to_guardian', 'Torii Six-Arm Guardian', 'aether', 'Fairy', 4, 1700, 3000, 'common', {
    ...to(), kw: ['twin'], text: `${SPIRIT}\nTwin.`,
    fx: [spirit()],
    art: ['knight', pal('aether', { c: 0xd8432f, c2: 0xffe066, a: 0x15101f, helm: 'horns', weapon: 'spear' })],
  }),
  U('to_hare', 'Torii White Hare', 'aether', 'Beast', 3, 1300, 2000, 'common', {
    ...to(), kw: ['swift'], text: `${SPIRIT}\nSwift.`,
    fx: [spirit()],
    art: ['beast', pal('aether', { c: 0xffffff, c2: 0xffd6f4, a: 0xd8432f, ears: true, size: 0.75 })],
  }),
  U('to_rough', 'Torii Rough Spirit', 'aether', 'Fairy', 4, 1800, 2800, 'common', {
    ...to(), text: `${SPIRIT}\nArrive: Add 1 Torii unit from your deck to your hand (not Torii Rough Spirit). Once per turn by name.`,
    fx: [spirit(), arriveSearch(notId(TORII, 'to_rough'))],
    art: ['spirit', pal('ember', { c: 0xd8432f, c2: 0xffe066, a: 0xffffff })],
  }),
  U('to_gentle', 'Torii Gentle Spirit', 'aether', 'Fairy', 4, 1400, 3200, 'common', {
    ...to(), text: `${SPIRIT}\nArrive: Add 1 Torii Spell or Trap from your deck to your hand. Once per turn by name.`,
    fx: [spirit(), arriveSearch(ST('torii'))],
    art: ['spirit', pal('tide', { c: 0x9fe3ff, c2: 0x2f7fd8, a: 0xffffff })],
  }),
  U('to_princess', 'Torii Sea Princess', 'aether', 'Aqua', 3, 1000, 2500, 'rare', {
    ...to(), text: `${SPIRIT}\nArrive: Freeze 1 unit your opponent controls.`,
    fx: [spirit(), arrive(function* (c) { if (live(c, c.target)) yield* c.freeze(c.target); }, { target: { side: 'opp', zone: 'unit' } })],
    art: ['knight', pal('tide', { c: 0xffd6f4, c2: 0x2f7fd8, a: 0xffe066, helm: 'crown', hair: 0x15101f })],
  }),
  U('to_phoenix', 'Torii Undying Phoenix', 'aether', 'Bird', 4, 1800, 2500, 'rare', {
    ...to(), text: `${SPIRIT}\nWhen this card deals battle damage to your opponent: you gain 1000 LP.`,
    fx: [spirit(), hit(function* (c) { yield* c.heal(c.me, 1000); })],
    art: ['bird', pal('ember', { c: 0xffb259, c2: 0xd8432f, a: 0xffe066, crest: true })],
  }),
  U('to_serpent', 'Torii Eight-Headed Serpent', 'aether', 'Dragon', 7, 2600, 5000, 'epic', {
    ...to(), text: `${SPIRIT}\nWhen this card deals battle damage to your opponent: draw 2 cards.`,
    fx: [spirit(), hit(function* (c) { yield* c.draw(2); })],
    art: ['serpent', pal('aether', { c: 0x4f9a3e, c2: 0xd8432f, a: 0xffe066, size: 1.3 })],
  }),
  U('to_firegod', 'Torii Fire God', 'aether', 'Pyro', 8, 2800, 5500, 'epic', {
    ...to(), text: `${SPIRIT}\nWhen this card deals battle damage to your opponent: they send 2 random cards from their hand to the grave.`,
    fx: [spirit(), hit(function* (c) { yield* c.discard(c.opp, 2, { random: true }); })],
    art: ['golem', pal('ember', { c: 0xd8432f, c2: 0x15101f, a: 0xffe066, crown: true, size: 1.3 })],
  }),
  S('to_shrine', 'Torii Gate Shrine', 'terrain', 'rare', {
    ...to(), theme: 'temple', text: 'Torii units gain 300 ATK.\nOnce per turn (Act): Summon 1 Torii unit from your hand (no offerings needed).',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'torii') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.summonFrom('hand', TORII); }, { once: true, cond: (c) => c.canSummonFrom('hand', TORII) }),
    ],
    art: ['icon', { i: 'temple', c: 0xd8432f, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('to_prayer', 'Torii Prayer', 'normal', 'common', {
    ...to(), text: 'Add 1 Torii unit from your deck to your hand.',
    fx: [castSearch(TORII)],
    art: ['icon', { i: 'candle', c: 0xd8432f, c2: 0xffe066, a: 0xffffff }],
  }),
  T('to_bell', 'Torii Spirit Bell', 'normal', 'common', {
    ...to(), text: 'When an opponent\'s unit declares an attack: return it to the hand.',
    fx: [onAttack(function* (c, a) { yield* c.bounce(a); })],
    art: ['icon', { i: 'horn', c: 0xffe066, c2: 0xd8432f, a: 0x15101f }],
  }),
  M('to_sunspirit', 'Torii Sun Spirit', 'aether', 'Fairy', 8, 2900, 6000, 'rare', stackOf('torii'), {
    ...to(), text: `${stackText('Torii', 8)}\nArrive: Return up to 2 cards your opponent controls to the hand.`,
    fx: [arrive(function* (c) {
      const t = anyCard(c);
      yield* c.bounce(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Return up to 2 cards to the hand' }));
    }, { cond: (c) => anyCard(c).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xffe066, c2: 0xd8432f, a: 0xffffff, size: 1.35 })],
  }),
  B('to_twin', 'Torii Twin Guardians', 'aether', 'Fairy', 6, 2400, 4500, 'epic', [TORII, TORII], '2 Torii units', {
    ...to(), text: 'Bond: 2 Torii units.\nOnce per turn, at the end of your turn: add 1 Torii unit from your grave to your hand.',
    fx: [atEnd(function* (c) { yield* c.recover(TORII); }, { once: true, cond: (c) => c.grave(c.me, TORII).length > 0 })],
    art: ['knight', pal('aether', { c: 0xd8432f, c2: 0x15101f, a: 0xffe066, helm: 'horns', weapon: 'staff', shield: true, size: 1.25 })],
  }),

  // ================================================================ TELEWARP
  U('tw_dragon', 'Telewarp Duskplate Dragon', 'umbra', 'Dragon', 7, 2800, 5500, 'legendary', {
    ...tw(), noNormal: true, limit: 1,
    text: 'Cannot be Normal Summoned.\nHand Act: If you have exactly 3 Umbra units in your grave, summon this card.\nAct: Banish 1 Umbra unit from your grave; destroy 1 card on the field.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && umbraInGrave(c) === 3 }),
      act(function* (c) {
        const [g] = yield* c.choose(graveOf(c, UMBRA), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Umbra unit from your grave' });
        if (g == null) return;
        yield* c.banish(g);
        if (c.s.cards[c.target]) yield* c.destroy(c.target);
      }, { target: { side: 'any', zone: 'field' }, cond: (c) => graveOf(c, UMBRA).length > 0 && anyCard(c).length > 0 }),
    ],
    art: ['drake', pal('umbra', { c: 0x2b2f3a, c2: 0x5a3d8f, a: 0xff4fd8, armor: true, spikes: true, wings: true, size: 1.35 })],
  }),
  U('tw_ranger', 'Telewarp Dusk Ranger', 'umbra', 'Warrior', 4, 1700, 3000, 'common', {
    ...tw(), text: 'Act (once per turn): Send 1 Umbra unit from your hand to the grave; send 1 Umbra unit from your deck to the grave.',
    fx: [act(function* (c) {
      const [h] = yield* c.choose(c.hand(c.me, UMBRA), { kind: 'discard', ai: 'low', prompt: 'Send 1 Umbra unit from your hand to the grave' });
      if (h == null) return;
      yield* c.discardCards(h);
      yield* c.bury(UMBRA);
    }, { once: true, cond: (c) => c.hand(c.me, UMBRA).length > 0 && c.deck(c.me, UMBRA).length > 0 })],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0x8f958c, a: 0xff4fd8, helm: 'visor', weapon: 'sword' })],
  }),
  U('tw_malice', 'Telewarp Malice', 'umbra', 'Fiend', 6, 2400, 4000, 'rare', {
    ...tw(), text: 'Echo: Banish this card from your grave; summon 1 Telewarp Malice from your deck.',
    fx: [echo(function* (c) { yield* c.banish(c.uid); yield* c.summonFrom('deck', isId('tw_malice')); }, { cond: (c) => c.canBanish(c.uid) && c.canSummonFrom('deck', { ...isId('tw_malice'), kind: 'unit' }) })],
    art: ['imp', pal('umbra', { c: 0x15101f, c2: 0x8c2a1f, a: 0xff4fd8, wings: true, horns: true })],
  }),
  U('tw_mindling', 'Telewarp Mindling', 'umbra', 'Psychic', 2, 1200, 2000, 'common', {
    ...tw(), text: 'Quick (once per turn): When an opponent\'s unit declares an attack: pay 800 LP; negate the attack.',
    fx: [quick('attack', function* (c) { yield* c.payLp(800); c.negateAttack(); }, { cond: (c) => c.lp(c.me) > 800 })],
    art: ['spirit', pal('umbra', { c: 0xb9a7ff, c2: 0x5a3d8f, a: 0xff4fd8, size: 0.8 })],
  }),
  U('tw_sergeant', 'Telewarp Psi-Sergeant', 'umbra', 'Psychic', 3, 1400, 2200, 'common', {
    ...tw(), text: 'Arrive: Send 1 Umbra unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(UMBRA); }, { nameOnce: true, cond: (c) => c.deck(c.me, UMBRA).length > 0 })],
    art: ['knight', pal('umbra', { c: 0x5a3d8f, c2: 0xb9a7ff, a: 0xffe066, helm: 'visor', weapon: 'staff' })],
  }),
  U('tw_revenant', 'Telewarp Revenant', 'umbra', 'Zombie', 2, 900, 1500, 'common', {
    ...tw(), text: 'Echo: Put 1 card from your hand on top of your deck; summon this card from your grave. Once per turn by name.',
    fx: [echo(function* (c) {
      const [h] = yield* c.choose(c.hand(c.me), { kind: 'pick', ai: 'low', prompt: 'Put 1 card from your hand on top of your deck' });
      if (h == null) return;
      yield* c.toDeckTop(h);
      yield* c.summon(c.uid);
    }, { nameOnce: true, cond: (c) => canSelf(c) && c.hand(c.me).length > 0 })],
    art: ['golem', pal('umbra', { c: 0x8f958c, c2: 0x2e1f4a, a: 0x9fffb0, size: 0.75 })],
  }),
  U('tw_seer', 'Telewarp Far Seer', 'umbra', 'Psychic', 3, 1100, 2400, 'rare', {
    ...tw(), text: 'Arrive: Add 1 Telewarp Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('telewarp'))],
    art: ['mage', pal('umbra', { c: 0xb9a7ff, c2: 0x2e1f4a, a: 0x9ff7ff, hat: true, staff: true })],
  }),
  S('tw_teleport', 'Telewarp Panic Jump', 'quick', 'common', {
    ...tw(), text: 'Summon 1 Tier 3 or lower Psychic from your hand or deck.',
    fx: [cast(function* (c) { yield* c.summonFrom(['hand', 'deck'], { ...PSY, maxTier: 3 }); }, { cond: (c) => c.canSummonFrom(['hand', 'deck'], { ...PSY, maxTier: 3 }) })],
    art: ['icon', { i: 'portal', c: 0xb9a7ff, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  S('tw_allure', 'Whisper of Dusk', 'normal', 'rare', {
    ...tw(), text: 'Draw 2 cards, then banish 1 Umbra unit from your hand. If you cannot, send your whole hand to the grave.',
    fx: [cast(function* (c) {
      yield* c.draw(2);
      const opts = c.hand(c.me, UMBRA).filter((u) => c.canBanish(u));
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Umbra unit from your hand' });
      if (u != null) yield* c.banish(u); else yield* c.discardCards(c.hand(c.me));
    })],
    art: ['icon', { i: 'eye', c: 0x5a3d8f, c2: 0x15101f, a: 0xff4fd8 }],
  }),
  T('tw_static', 'Telewarp Static', 'normal', 'common', {
    ...tw(), text: 'When an opponent\'s unit declares an attack: negate the attack, then send 1 Umbra unit from your deck to the grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.bury(UMBRA); })],
    art: ['icon', { i: 'spark', c: 0xb9a7ff, c2: 0x5a3d8f, a: 0xffe066 }],
  }),
  M('tw_lance', 'Telewarp Psi-Lance', 'umbra', 'Psychic', 6, 2300, 4500, 'rare', psyStack, {
    ...tw(), text: 'Stack: 2 or more units, including a Psychic, with Tiers totalling 6.\nAct (once per turn): Send 1 card from your hand to the grave; return 1 card your opponent controls to the hand.',
    fx: [act(function* (c) { if (c.s.cards[c.target]) yield* c.bounce(c.target); }, { once: true, cost: { discard: 1 }, target: oppField() })],
    art: ['knight', pal('umbra', { c: 0xb9a7ff, c2: 0x2e1f4a, a: 0x9ff7ff, helm: 'visor', weapon: 'lance', size: 1.2 })],
  }),
  M('tw_warden', 'Telewarp Psi-Warden', 'umbra', 'Psychic', 8, 2900, 6000, 'epic', psyStack, {
    ...tw(), kw: ['ward'], text: 'Stack: 2 or more units, including a Psychic, with Tiers totalling 8.\nWard.\nQuick (once per turn): When your opponent activates a card or effect: banish 1 Umbra unit from your grave; negate it.',
    fx: [quick('activate', function* (c) {
      const [g] = yield* c.choose(graveOf(c, UMBRA), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Umbra unit from your grave' });
      if (g == null) return;
      yield* c.banish(g);
      c.negateLink(c.eventLink());
    }, { cond: (c) => graveOf(c, UMBRA).length > 0 })],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0xb9a7ff, a: 0xffe066, staff: true, hat: true, size: 1.35 })],
  }),

  // ================================================================ TIN TOYS
  U('tt_magician', 'Tin Toy Magician', 'volt', 'Mage', 4, 1600, 3000, 'rare', {
    ...tt(), text: 'Once per turn, when another Tin Toy unit\'s effect is activated: summon 1 Tier 4 or lower Tin Toy unit from your deck.',
    fx: [watch('activate', function* (c) { yield* c.summonFrom('deck', { ...TOY, maxTier: 4 }); }, {
      once: true, cond: (c) => c.extra.player === c.me && c.extra.uid !== c.uid && c.extra.kind === 'unit' && isA(c, c.extra.uid, 'tintoy') && c.canSummonFrom('deck', { ...TOY, maxTier: 4 }),
    })],
    art: ['mage', pal('volt', { c: 0x2f7fd8, c2: 0xffe066, a: 0xd8432f, hat: true, staff: true })],
  }),
  U('tt_rabbit', 'Tin Toy Rabbit', 'volt', 'Beast', 3, 1400, 2000, 'common', {
    ...tt(), text: 'Act (once per turn): Phase out 1 other Tin Toy unit you control (it comes back at the end of the turn, wound up again).',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.phaseOut(c.target); }, { once: true, target: myUnit({ filter: { arch: 'tintoy', faceUp: true } }), cond: (c) => c.units(c.me, TOY).some((u) => u !== c.uid) })],
    art: ['beast', pal('volt', { c: 0xffffff, c2: 0x2f7fd8, a: 0xffe066, ears: true, size: 0.8 })],
  }),
  U('tt_hunter', 'Tin Toy Hunter', 'volt', 'Warrior', 3, 1500, 2200, 'common', {
    ...tt(), text: 'Act (once while this card is on the field): Offer 1 other Tin Toy unit; your opponent sends 1 random card from their hand to the grave.',
    fx: [windUp(function* (c) { yield* c.discard(c.opp, 1, { random: true }); }, { cost: { offer: { count: 1, filter: { arch: 'tintoy' } } }, cond: (c) => c.hand(c.opp).length > 0 })],
    art: ['knight', pal('volt', { c: 0x4f9a3e, c2: 0xb98c5a, a: 0xffe066, helm: 'tricorn', weapon: 'bow' })],
  }),
  U('tt_shark', 'Tin Toy Shark', 'volt', 'Fish', 4, 1700, 2600, 'common', {
    ...tt(), text: 'Act (once while this card is on the field): Summon 1 Tier 4 or lower Tin Toy unit from your hand.',
    fx: [windUp(function* (c) { yield* c.summonFrom('hand', { ...TOY, maxTier: 4 }); }, { cond: (c) => c.canSummonFrom('hand', { ...TOY, maxTier: 4 }) })],
    art: ['serpent', pal('volt', { c: 0x8f958c, c2: 0x2f7fd8, a: 0xffe066, fins: true })],
  }),
  U('tt_drummer', 'Tin Toy Drummer', 'volt', 'Machine', 2, 700, 1800, 'common', {
    ...tt(), text: 'Arrive: Add 1 Tin Toy Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('tintoy'))],
    art: ['bot', pal('volt', { c: 0xd8432f, c2: 0xffe066, a: 0x2f7fd8, type: 'clock', size: 0.75 })],
  }),
  U('tt_bat', 'Tin Toy Bat', 'volt', 'Bat', 2, 800, 1500, 'common', {
    ...tt(), text: 'Act (once while this card is on the field): Add 1 Tin Toy unit from your deck to your hand (not Tin Toy Bat).',
    fx: [windUp(function* (c) { yield* c.search(notId(TOY, 'tt_bat')); }, { cond: (c) => c.deck(c.me, notId(TOY, 'tt_bat')).length > 0 })],
    art: ['bat', pal('volt', { c: 0x2b2f3a, c2: 0xffe066, a: 0xd8432f })],
  }),
  U('tt_knight', 'Tin Toy Knight', 'volt', 'Warrior', 4, 1900, 2800, 'rare', {
    ...tt(), text: 'Act (once while this card is on the field): Destroy 1 Spell or Trap card your opponent controls.',
    fx: [windUp(function* (c) { if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['knight', pal('volt', { c: 0xc9c3b5, c2: 0x2f7fd8, a: 0xffe066, helm: 'plume', weapon: 'sword', shield: true })],
  }),
  S('tt_factory', 'Tin Toy Factory', 'cont', 'epic', {
    ...tt(), text: 'Once per turn, when a Tin Toy unit\'s effect is activated: add 1 Tier 4 or lower Tin Toy unit from your deck to your hand.',
    fx: [cast(function* () {}), watch('activate', function* (c) { yield* c.search({ ...TOY, maxTier: 4 }); }, {
      once: true, cond: (c) => c.extra.player === c.me && c.extra.kind === 'unit' && isA(c, c.extra.uid, 'tintoy') && c.deck(c.me, { ...TOY, maxTier: 4 }).length > 0,
    })],
    art: ['icon', { i: 'gear', c: 0xffe066, c2: 0x2f7fd8, a: 0xd8432f }],
  }),
  S('tt_key', 'Tin Toy Winding Key', 'quick', 'common', {
    ...tt(), text: 'Summon 1 Tier 4 or lower Tin Toy unit from your hand or grave. Then 1 Tin Toy unit you control is wound up again (its "once while on the field" effect can be used again) and gains 500 ATK until the end of this turn.',
    fx: [cast(function* (c) {
      const f = { ...TOY, maxTier: 4 };
      if (c.canSummonFrom(['hand', 'grave'], f)) yield* c.summonFrom(['hand', 'grave'], f);
      const mine = c.units(c.me, TOY).filter((u) => c.faceUp(u));
      const [u] = mine.length ? yield* c.choose(mine, { kind: 'pick', ai: 'best', prompt: 'Wind up 1 Tin Toy unit' }) : [];
      if (u != null && live(c, u)) { c.flag(u, 'wound', -1); yield* c.buff(u, 500, 0); }
    }, { cond: (c) => c.canSummonFrom(['hand', 'grave'], { ...TOY, maxTier: 4 }) || c.units(c.me, TOY).some((u) => c.faceUp(u)) })],
    art: ['icon', { i: 'wrench', c: 0xffe066, c2: 0x8f958c, a: 0x2f7fd8 }],
  }),
  T('tt_box', 'Tin Toy Box', 'normal', 'common', {
    ...tt(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Tin Toy unit from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', TOY); })],
    art: ['icon', { i: 'chest', c: 0xd8432f, c2: 0xffe066, a: 0x2f7fd8 }],
  }),
  M('tt_mainspring', 'Tin Toy Mainspring', 'volt', 'Machine', 4, 1800, 3500, 'rare', stackOf('tintoy'), {
    ...tt(), kw: ['sturdy'], text: `${stackText('Tin Toy', 4)}\nSturdy.\nFall: Destroy 1 card your opponent controls.`,
    fx: [fall(function* (c) { yield* destroyOne(c, anyCard(c)); }, { cond: (c) => anyCard(c).length > 0 })],
    art: ['bot', pal('volt', { c: 0xffe066, c2: 0x2f7fd8, a: 0xd8432f, type: 'coil' })],
  }),
  M('tt_carrier', 'Tin Toy Carrier', 'volt', 'Machine', 6, 2300, 5000, 'epic', stackOf('tintoy'), {
    ...tt(), text: `${stackText('Tin Toy', 6)}\nAct (once per turn): Summon 1 Tin Toy unit from your deck.`,
    fx: [act(function* (c) { yield* c.summonFrom('deck', TOY); }, { once: true, cond: (c) => c.canSummonFrom('deck', TOY) })],
    art: ['bot', pal('volt', { c: 0x8f958c, c2: 0x2f7fd8, a: 0xffe066, type: 'cart', size: 1.2 })],
  }),
  M('tt_kingpin', 'Tin Toy Kingpin', 'volt', 'Machine', 8, 2800, 6000, 'legendary', stackOf('tintoy'), {
    ...tt(), limit: 1, kw: ['ward'], text: `${stackText('Tin Toy', 8)}\nWard.\nAt the start of your opponent's turn (after they draw): they send 1 random card from their hand to the grave.`,
    fx: [atStart(function* (c) { yield* c.discard(c.opp, 1, { random: true }); }, { both: true, own: true, cond: (c) => theirTurn(c) && c.hand(c.opp).length > 0 })],
    art: ['bot', pal('volt', { c: 0xffe066, c2: 0xd8432f, a: 0x2f7fd8, type: 'mech', size: 1.4 })],
  }),

  // ================================================================ CARAPACE
  U('cp_hornet', 'Carapace Hornet', 'umbra', 'Insect', 3, 1300, 2000, 'common', {
    ...cp(), text: 'Hand Act / Act: Equip this card to another Carapace unit you control. It gains 400 ATK.\nBack Act: If this card is equipped, send it to the grave; destroy 1 card on the field.',
    fx: [
      wearSelf('hand'), wearSelf('field'), wornBoost(400),
      backAct(function* (c) { yield* c.toGrave(c.uid); if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { target: { side: 'any', zone: 'field' }, cond: worn }),
    ],
    art: ['insect', pal('umbra', { c: 0xffe066, c2: 0x15101f, a: 0xd8432f, wings: true })],
  }),
  U('cp_dragonfly', 'Carapace Dragonfly', 'umbra', 'Insect', 3, 1200, 2000, 'common', {
    ...cp(), text: 'Act (once per turn): Equip 1 Carapace unit from your hand or grave to this card.\nWhile equipped, the unit it is equipped to gains 500 ATK.\nWhen this card leaves your back row while equipped: summon 1 Carapace unit from your deck (not Carapace Dragonfly). Once per turn by name.',
    fx: [
      gather(), wornBoost(500),
      leave(function* (c) { yield* c.summonFrom('deck', notId(CARA, 'cp_dragonfly')); }, { nameOnce: true, cond: (c) => wasWorn(c) && c.canSummonFrom('deck', notId(CARA, 'cp_dragonfly')) }),
    ],
    art: ['insect', pal('umbra', { c: 0x2f7fd8, c2: 0x15101f, a: 0x9ff7ff, wings: true })],
  }),
  U('cp_centipede', 'Carapace Centipede', 'umbra', 'Insect', 3, 1400, 2200, 'common', {
    ...cp(), text: 'Act (once per turn): Equip 1 Carapace unit from your hand or grave to this card.\nWhile equipped, the unit it is equipped to gains 300 ATK.\nWhen this card leaves your back row while equipped: add 1 Carapace card from your deck to your hand. Once per turn by name.',
    fx: [
      gather(), wornBoost(300),
      leave(function* (c) { yield* c.search(notId({ arch: 'carapace' }, 'cp_centipede')); }, { nameOnce: true, cond: (c) => wasWorn(c) && c.deck(c.me, notId({ arch: 'carapace' }, 'cp_centipede')).length > 0 }),
    ],
    art: ['insect', pal('umbra', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066 })],
  }),
  U('cp_ladybug', 'Carapace Ladybug', 'umbra', 'Insect', 2, 600, 1500, 'common', {
    ...cp(), text: 'Arrive: Add 1 Carapace Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('carapace'))],
    art: ['insect', pal('ember', { c: 0xd8432f, c2: 0x15101f, a: 0xffffff, size: 0.7 })],
  }),
  U('cp_mantis', 'Carapace Mantis Lord', 'umbra', 'Insect', 6, 2400, 4500, 'rare', {
    ...cp(), text: 'Hand Act: Equip this card to a Carapace unit you control. It gains 1500 ATK.\nWhen this card leaves your back row while equipped: summon 1 Carapace unit from your grave.',
    fx: [
      wearSelf('hand'), wornBoost(1500),
      leave(function* (c) { yield* c.summonFrom('grave', CARA); }, { cond: (c) => wasWorn(c) && c.canSummonFrom('grave', CARA) }),
    ],
    art: ['insect', pal('grove', { c: 0x4f9a3e, c2: 0x15101f, a: 0xd8432f, size: 1.2 })],
  }),
  U('cp_weevil', 'Carapace Armoured Weevil', 'umbra', 'Insect', 6, 2200, 5000, 'rare', {
    ...cp(), text: 'Hand Act: If you control no units, summon this card.\nUnits equipped with a Carapace card cannot be destroyed by your opponent\'s card effects.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && c.units(c.me).length === 0 }),
      aura((s, src, t) => (mineUp(src, t) && equipsOf(s, t.uid).some((u) => CARDS[s.cards[u].id].arch === 'carapace') ? { effectSafe: true } : null)),
    ],
    art: ['insect', pal('umbra', { c: 0x2e1f4a, c2: 0x8f958c, a: 0xff4fd8, size: 1.15 })],
  }),
  S('cp_blade', 'Carapace Stinger Blade', 'equip', 'rare', {
    ...cp(), text: 'Equip to a Carapace unit you control. It gains 800 ATK.',
    fx: equipFx(() => ({ atk: 800 }), myUnit({ filter: { arch: 'carapace', faceUp: true } })),
    art: ['icon', { i: 'sword', c: 0xffe066, c2: 0x15101f, a: 0x5a3d8f }],
  }),
  S('cp_hive', 'Carapace Hive', 'terrain', 'rare', {
    ...cp(), theme: 'void', text: 'Carapace units gain 300 ATK.\nOnce per turn (Act): Equip 1 Carapace unit from your hand to a Carapace unit you control.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'carapace') ? { atk: 300 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose(c.hand(c.me, CARA), { kind: 'pick', ai: 'best', prompt: 'Equip 1 Carapace unit from your hand' });
        const [h] = yield* c.choose(c.units(c.me, CARA).filter((x) => c.faceUp(x)), { kind: 'pick', ai: 'high', prompt: 'Equip it to a Carapace unit' });
        if (u != null && h != null) yield* equipTo(c, u, h);
      }, { once: true, cond: (c) => backSlot(c) && c.hand(c.me, CARA).length > 0 && c.units(c.me, CARA).some((x) => c.faceUp(x)) }),
    ],
    art: ['icon', { i: 'nest', c: 0x5a3d8f, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('cp_swarm', 'Carapace Swarm', 'normal', 'common', {
    ...cp(), text: 'When your opponent activates a card or effect, if you control a Carapace unit: negate it. Then you can send 1 Carapace card equipped to a unit you control to the grave.',
    fx: [cast(function* (c) {
      c.negateLink(c.eventLink());
      const eqs = c.units(c.me).flatMap((u) => equipsOf(c.s, u)).filter((u) => c.d(u).arch === 'carapace');
      if (!eqs.length) return;
      const [x] = yield* c.choose(eqs, { kind: 'pick', min: 0, ai: 'best', prompt: 'Send 1 equipped Carapace card to the grave, or skip' });
      if (x != null) yield* c.toGrave(x);
    }, { when: 'activate', cond: (c) => c.units(c.me, CARA).length > 0 })],
    art: ['icon', { i: 'bug', c: 0x15101f, c2: 0x5a3d8f, a: 0xffe066 }],
  }),
  M('cp_titan', 'Carapace Titan Beetle', 'umbra', 'Insect', 6, 2200, 5500, 'legendary', stackOf('carapace'), {
    ...cp(), limit: 1, text: `${stackText('Carapace', 6)}\nArrive: Equip 1 unit from your grave to this card.\nGains half the ATK of each unit equipped to it.\nAct (once per turn): Send 1 card equipped to this card to the grave; destroy 1 card your opponent controls.`,
    fx: [
      arrive(function* (c) {
        const [u] = yield* c.choose(c.grave(c.me, { kind: 'unit' }), { kind: 'pick', ai: 'best', prompt: 'Equip 1 unit from your grave' });
        if (u != null) yield* equipTo(c, u, c.uid);
      }, { cond: (c) => backSlot(c) && c.grave(c.me, { kind: 'unit' }).length > 0 }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: equipsOf(s, src.uid).filter((u) => CARDS[s.cards[u].id].kind === 'unit').reduce((n, u) => n + Math.floor(CARDS[s.cards[u].id].atk / 2), 0) } : null)),
      act(function* (c) {
        const [x] = yield* c.choose(equipsOf(c.s, c.uid), { kind: 'pick', ai: 'low', prompt: 'Send 1 equipped card to the grave' });
        if (x == null) return;
        yield* c.toGrave(x);
        if (c.s.cards[c.target]) yield* c.destroy(c.target);
      }, { once: true, target: oppField(), cond: (c) => equipsOf(c.s, c.uid).length > 0 }),
    ],
    art: ['insect', pal('umbra', { c: 0x15101f, c2: 0xd9a03c, a: 0xff4fd8, horns: true, size: 1.45 })],
  }),
  M('cp_stag', 'Carapace Stag Beetle', 'umbra', 'Insect', 5, 2100, 4500, 'epic', stackOf('carapace'), {
    ...cp(), text: `${stackText('Carapace', 5)}\nArrive: Equip 1 Carapace unit from your grave to this card.\nAct (once per turn): Send 1 card equipped to this card to the grave; return 1 card your opponent controls to the hand.`,
    fx: [
      arrive(function* (c) {
        const [u] = yield* c.choose(c.grave(c.me, CARA), { kind: 'pick', ai: 'best', prompt: 'Equip 1 Carapace unit from your grave' });
        if (u != null) yield* equipTo(c, u, c.uid);
      }, { cond: (c) => backSlot(c) && c.grave(c.me, CARA).length > 0 }),
      act(function* (c) {
        const [x] = yield* c.choose(equipsOf(c.s, c.uid), { kind: 'pick', ai: 'low', prompt: 'Send 1 equipped card to the grave' });
        if (x == null) return;
        yield* c.toGrave(x);
        if (c.s.cards[c.target]) yield* c.bounce(c.target);
      }, { once: true, target: oppField(), cond: (c) => equipsOf(c.s, c.uid).length > 0 }),
    ],
    art: ['insect', pal('umbra', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066, horns: true, size: 1.3 })],
  }),

  // ================================================================ COLOSSEUM BEASTS
  U('cb_spear', 'Colosseum Spearbeast', 'stone', 'Beast', 4, 1900, 3000, 'common', {
    ...cb(), text: `${TAG}\nArrive: If summoned from the deck, destroy 1 Spell or Trap card your opponent controls.`,
    fx: [tagOut(), arrive(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppBack(), cond: fromDeck })],
    art: ['beast', pal('stone', { c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066, horns: true, armor: true })],
  }),
  U('cb_claw', 'Colosseum Clawbeast', 'stone', 'Beast', 4, 1800, 3200, 'common', {
    ...cb(), text: `${TAG}\nArrive: If summoned from the deck, this card gains 700 ATK.`,
    fx: [tagOut(), arrive(function* (c) { yield* c.buff(c.uid, 700, 0, { perm: true }); }, { cond: fromDeck })],
    art: ['beast', pal('stone', { c: 0x8f6a4a, c2: 0xd9a03c, a: 0xffe066, ears: true, tail: true })],
  }),
  U('cb_net', 'Colosseum Netbeast', 'stone', 'Beast', 3, 1500, 2500, 'rare', {
    ...cb(), text: `${TAG}\nArrive: If summoned from the deck, destroy 1 unit your opponent controls.`,
    fx: [tagOut(), arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: { side: 'opp', zone: 'unit' }, cond: fromDeck })],
    art: ['beast', pal('stone', { c: 0x5f645e, c2: 0xd9a03c, a: 0x7cf0ff, bulk: 1.1 })],
  }),
  U('cb_shield', 'Colosseum Shieldbeast', 'stone', 'Beast', 4, 1300, 4500, 'common', {
    ...cb(), kw: ['guard'], text: `${TAG}\nGuard.\nArrive: If summoned from the deck, add 1 Colosseum card from your grave to your hand.`,
    fx: [tagOut(), arrive(function* (c) { yield* c.recover({ arch: 'colosseum' }); }, { cond: (c) => fromDeck(c) && c.grave(c.me, { arch: 'colosseum' }).length > 0 })],
    art: ['beast', pal('stone', { c: 0x8f958c, c2: 0x5f645e, a: 0xffe066, armor: true, bulk: 1.25 })],
  }),
  U('cb_chariot', 'Colosseum Chariot Beast', 'stone', 'Beast', 4, 1700, 3000, 'rare', {
    ...cb(), text: `${TAG}\nArrive: Summon 1 Colosseum Beast from your grave. Once per turn by name.`,
    fx: [tagOut(), arrive(function* (c) { yield* c.summonFrom('grave', BEAST); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', BEAST) })],
    art: ['beast', pal('stone', { c: 0xd8432f, c2: 0xd9a03c, a: 0xffe066, horns: true })],
  }),
  U('cb_trainer', 'Colosseum Beast Trainer', 'stone', 'Warrior', 2, 900, 1800, 'common', {
    ...cb(), text: 'Arrive: Add 1 Colosseum Beast from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(BEAST)],
    art: ['knight', pal('stone', { c: 0xb98c5a, c2: 0x8c2a1f, a: 0xffe066, helm: 'bandana', weapon: 'staff', size: 0.85 })],
  }),
  S('cb_arena', 'Colosseum Arena', 'terrain', 'rare', {
    ...cb(), theme: 'arena', text: 'Colosseum units gain 300 ATK.\nOnce per turn (Act): Shuffle 1 Colosseum Beast you control into your deck; summon 1 Colosseum Beast from your deck (not one with that name).',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'colosseum') ? { atk: 300 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose(c.units(c.me, BEAST), { kind: 'pick', ai: 'low', prompt: 'Shuffle 1 Colosseum Beast into your deck' });
        if (u == null) return;
        const id = c.d(u).id;
        yield* c.shuffleIn(u);
        yield* c.summonFrom('deck', notId(BEAST, id));
      }, { once: true, cond: (c) => c.units(c.me, BEAST).length > 0 && c.deck(c.me, BEAST).length > 0 }),
    ],
    art: ['icon', { i: 'arena', c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('cb_proving', 'Colosseum Proving Ground', 'normal', 'common', {
    ...cb(), text: 'Add 1 Colosseum Beast from your deck to your hand.',
    fx: [castSearch(BEAST)],
    art: ['icon', { i: 'banner', c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  T('cb_warcart', 'Colosseum War Cart', 'normal', 'rare', {
    ...cb(), counter: true, text: 'Counter Trap.\nWhen your opponent activates a unit effect, if you control a Colosseum Beast: negate it.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'effect', cond: (c) => c.units(c.me, BEAST).length > 0 })],
    art: ['icon', { i: 'cannon', c: 0x8f6a4a, c2: 0xd9a03c, a: 0xffe066 }],
  }),
  T('cb_rally', 'Colosseum Rally', 'normal', 'common', {
    ...cb(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Colosseum Beast from your deck.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('deck', BEAST); })],
    art: ['icon', { i: 'horn', c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  B('cb_emperor', 'Colosseum Emperor Beast', 'stone', 'Beast', 7, 2800, 5500, 'epic', [BEAST, BEAST], '2 Colosseum Beasts', {
    ...cb(), text: 'Bond: 2 Colosseum Beasts.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) {
      const t = anyCard(c);
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Destroy up to 2 cards' }));
    }, { cond: (c) => anyCard(c).length > 0 })],
    art: ['beast', pal('stone', { c: 0xd9a03c, c2: 0x15101f, a: 0xffe066, horns: true, wings: true, bulk: 1.3 })],
  }),
  B('cb_champion', 'Colosseum Grand Champion', 'stone', 'Beast', 9, 3300, 7000, 'legendary', [BEAST, BEAST, BEAST], '3 Colosseum Beasts', {
    ...cb(), limit: 1, kw: ['ward'], text: 'Bond: 3 Colosseum Beasts.\nWard.\nQuick (once per turn): When your opponent activates a Spell or Trap card: send 1 card from your hand to the grave; negate it.',
    fx: [quick('activate', function* (c) { c.negateLink(c.eventLink()); }, { cost: { discard: 1 }, cond: (c) => { const l = c.eventLink(); return !!l && c.s.cards[l.uid] && ['spell', 'trap'].includes(c.d(l.uid).kind); } })],
    art: ['beast', pal('stone', { c: 0xffe066, c2: 0x8c2a1f, a: 0xd8432f, horns: true, armor: true, bulk: 1.5 })],
  }),

  // ================================================================ PRIMAL: the rescue hare
  U('pr_hare', 'Primal Rescue Hare', 'grove', 'Beast', 4, 300, 1500, 'epic', {
    ...pr(), text: 'Act: Banish this card; summon 2 copies of the same Tier 4 or lower unit with no effects from your deck. They cannot attack this turn. Once per turn by name.',
    fx: [act(function* (c) {
      const pairs = pairsIn(c);
      const [pick] = yield* c.choose(pairs.map((l) => l[0]), { kind: 'pick', ai: 'best', prompt: 'Choose a unit to summon 2 copies of' });
      if (pick == null) return;
      const two = pairs.find((l) => l[0] === pick).slice(0, 2);
      yield* c.banish(c.uid);
      for (const u of two) if (c.free(c.me) > 0 && (yield* c.summon(u))) c.flag(u, 'noAttack');
    }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.free(c.me) >= 1 && pairsIn(c).length > 0 })],
    art: ['beast', pal('grove', { c: 0xffffff, c2: 0xd8432f, a: 0xffe066, ears: true, size: 0.75 })],
  }),
  U('pr_sabre', 'Primal Sabre Saurus', 'grove', 'Dinosaur', 4, 1900, 3800, 'common', {
    ...pr(), text: '', flavor: 'All teeth, no tricks.', fx: [],
    art: ['lizard', pal('grove', { c: 0x8f6a4a, c2: 0xd9a03c, a: 0xffffff, size: 1.1 })],
  }),
  U('pr_crested', 'Primal Crested Saurus', 'grove', 'Dinosaur', 4, 1700, 4200, 'common', {
    ...pr(), text: '', flavor: 'Its crest is mostly for show.', fx: [],
    art: ['lizard', pal('grove', { c: 0x4f9a3e, c2: 0xd8432f, a: 0xffe066 })],
  }),
  M('pr_rexking', 'Primal Evolved Rex King', 'grove', 'Dinosaur', 8, 2900, 6000, 'epic', { min: 2, each: (d) => isPlain(d) }, {
    ...pr(), text: 'Stack: 2 or more units with no effects, with Tiers totalling 8.\nQuick (once per turn): When your opponent summons a unit: destroy it.',
    fx: [quick('summon', function* (c) { const u = c.event && c.event.uid; if (live(c, u)) yield* c.destroy(u); })],
    art: ['lizard', pal('grove', { c: 0x2f6a2a, c2: 0xd9a03c, a: 0xd8432f, size: 1.45 })],
  }),
  M('pr_rexsage', 'Primal Evolved Rex Sage', 'grove', 'Dinosaur', 8, 2700, 6000, 'rare', { min: 2, each: (d) => isPlain(d) }, {
    ...pr(), text: 'Stack: 2 or more units with no effects, with Tiers totalling 8.\nQuick (once per turn): When your opponent activates a Spell or Trap card: negate it.',
    fx: [quick('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => { const l = c.eventLink(); return !!l && c.s.cards[l.uid] && ['spell', 'trap'].includes(c.d(l.uid).kind); } })],
    art: ['lizard', pal('grove', { c: 0x8f6a4a, c2: 0x2f6a2a, a: 0x9ff7ff, size: 1.4 })],
  }),
];

for (const c of LIST) if (!c.kw) c.kw = [];

export const EX_D_SET = LIST.map((c) => ({ set: 'ex', ...c }));
export const ARCHES_EX_D = {
  equinox: { name: 'Equinox', el: 'lumen', blurb: 'Dawn and dusk warriors and dragons, summoned by banishing a Lumen and an Umbra unit from the grave.' },
  torii: { name: 'Torii Spirits', el: 'aether', blurb: 'Shrine spirits that go back to the hand each turn; the crow makes your opponent skip a draw.' },
  telewarp: { name: 'Telewarp', el: 'umbra', blurb: 'Psychics that teleport in from the deck, and the armoured dragon of the dusk grave.' },
  tintoy: { name: 'Tin Toys', el: 'volt', blurb: 'Wind-up toys whose tricks work once per trip to the field, and that empty your hand.' },
  carapace: { name: 'Carapace', el: 'umbra', blurb: 'Insect armour that equips onto other insects, then breaks off to destroy cards.' },
  colosseum: { name: 'Colosseum Beasts', el: 'stone', blurb: 'Arena beasts that tag out into the deck after a fight and call the next one in.' },
};
export const DECKS_EX_D = buildDecks(LIST.filter((c) => c.arch !== 'primal'), {
  equinox: { name: 'Equinox Balance', master: 'Equinox Twilight', mascot: 'eq_paladin', blurb: 'Fill the grave with dawn and dusk, then banish one of each for a champion.' },
  torii: { name: 'Torii Shrine', master: 'Torii Sealed Gate', mascot: 'to_crow', blurb: 'Spirits come and go; one peck from the crow and your opponent skips a draw.' },
  telewarp: { name: 'Telewarp Dusk', master: 'Telewarp Duskplate', mascot: 'tw_dragon', blurb: 'Teleport Psychics in, fill the grave with exactly three Umbra units, and call the dragon.' },
  tintoy: { name: 'Tin Toy Box', master: 'Tin Toy Kingdom', mascot: 'tt_kingpin', blurb: 'Wind them up, phase them out, and grind your opponent\'s hand away.' },
  carapace: { name: 'Carapace Swarm', master: 'Carapace Hive Lord', mascot: 'cp_titan', blurb: 'Wear your insects as armour, then break them off to destroy cards.' },
  colosseum: { name: 'Colosseum Games', master: 'Colosseum Champions', mascot: 'cb_champion', blurb: 'Fight, tag out, and send in a fresh beast every turn.' },
});
export const SOLO_EX_D = buildSolo(LIST.filter((c) => c.arch !== 'primal'), {
  equinox: { path: 'The Equinox', mascot: 'eq_paladin', people: [['Aube', 'Dawn Acolyte', 'She sends her light to the grave on purpose.'], ['Vesper', 'Dusk Witch', 'He keeps the other half of the balance.'], ['The Sorcerer', 'Twilight Mage', 'One of each, banished, and he appears.'], ['The Paladin', 'First Light', 'He banishes your best card, then strikes twice.']] },
  torii: { path: 'The Torii Gate', mascot: 'to_crow', people: [['Hana', 'Shrine Maiden', 'Her spirits never stay the night.'], ['Old Genji', 'Gatekeeper', 'He rings the bell when you attack.'], ['Princess Ume', 'Sea Princess', 'She freezes your best unit.'], ['The Crow', 'Three-Legged', 'One peck and you skip your next draw.']] },
  telewarp: { path: 'Telewarp Station', mascot: 'tw_dragon', people: [['Pip', 'Mindling', 'She pays LP to stop your attacks.'], ['Sergeant Kade', 'Psi-Sergeant', 'He fills the grave with dusk.'], ['Malice', 'Twin', 'There is always another one in the deck.'], ['The Dragon', 'Duskplate', 'Three in the grave, and it destroys a card for each.']] },
  tintoy: { path: 'The Toy Box', mascot: 'tt_kingpin', people: [['Bun', 'Tin Rabbit', 'Bun winds up his friends again.'], ['Captain Tock', 'Toy Hunter', 'He takes a card from your hand.'], ['Madame Gear', 'Toy Magician', 'Every trick calls another toy.'], ['The Kingpin', 'Toy King', 'He takes a card from you every turn.']] },
  carapace: { path: 'The Carapace Hive', mascot: 'cp_titan', people: [['Lady Dot', 'Ladybug', 'She finds the right equipment.'], ['Hornet', 'Stinger', 'He breaks off to destroy a card.'], ['Dragonfly', 'Swarm Caller', 'When her armour falls, another insect arrives.'], ['The Titan Beetle', 'Hive Lord', 'It wears its whole swarm.']] },
  colosseum: { path: 'The Colosseum', mascot: 'cb_champion', people: [['Rook', 'Beast Trainer', 'He knows which beast to send in.'], ['Spearbeast', 'Opening Act', 'It breaks your Traps on the way in.'], ['Netbeast', 'Main Event', 'Tag it in, and you lose a unit.'], ['The Grand Champion', 'Undefeated', 'It negates your Spells and Traps.']] },
});
// New cards for the Primal deck (a rescue hare and the Rex Kings it builds toward).
export const EX_D_ADDS = {
  primal: ['pr_hare', 'pr_sabre', 'pr_crested', 'pr_rexking', 'pr_rexsage'],
};
