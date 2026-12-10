// Combo expansion, part E: new support for three older decks, with exact lists and second Solo paths.
//   Star Engine     Machines that launch by offering each other, a Rite unit that finds a Fairy when
//                   offered, a Rite Spell that counts ATK, a Rank 1 that loads the grave, and a Fairy
//                   boss that negates as often as you can feed it Fairies
//   Zodiac          (with the Tri-Plume grave engine) a Rank that Ascends from one Zodiac unit, a direct
//                   attacker and a board wipe on top, grave loaders, and Bond units made from banished
//                   Beasts and Birds, even on your opponent's turn
//   Labyrinth       (Gilded Eldlich) the Aurum Lich boss, Traps that summon themselves as Zombies, and two
//                   Trap families that set each other from the grave
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, act, cast, aura, handAct, quick, canSelf, U, M, B, S, T, buried, offered, echo, watch, fall,
} from './cardkit.js';
import { A, UF, live, setTrap, buildSolo } from './nxkit.js';
import { starterOf } from './set-cx-a.js';

const se = A('starengine'), zd = A('zodiac'), lb = A('labyrinth');
const ID = (id) => ({ fn: (s, u, card, d) => d.id === id });
const oppCards = (c) => [...c.units(c.opp), ...c.backs(c.opp)];

// ================================================================ Star Engine helpers
const SE_MACH = { arch: 'starengine', kind: 'unit', kin: 'Machine', mono: false };
const SE_RITE = { arch: 'starengine', kind: 'unit', fn: (s, u, card, d) => !!d.rite };
const SE_RITE_SPELL = { arch: 'starengine', kind: 'spell', fn: (s, u, card, d) => !!d.riteSpell };
const LFAIRY = { kind: 'unit', el: 'lumen', kin: 'Fairy' };
const FAIRY = { kind: 'unit', kin: 'Fairy' };
// Orbit Rite: from the hand or the grave, offerings counted by original ATK.
const ORBIT = { atk: true, from: ['hand', 'grave'] };
// What Kappa and Lambda offer to launch: another Star Engine Machine or a Rite unit, from the hand or field.
const fuelOf = (c) => [...c.hand(c.me, { kind: 'unit' }), ...c.units(c.me)]
  .filter((u) => u !== c.uid && !c.d(u).noMaterial && ((c.d(u).arch === 'starengine' && c.d(u).kin === 'Machine') || !!c.d(u).rite));
const igniteCond = (c) => c.canSummon(c.uid) && fuelOf(c).some((u) => c.free(c.me) > 0 || c.onField(u));
function* ignite(c) {
  const opts = fuelOf(c).filter((u) => c.free(c.me) > 0 || c.onField(u));
  const [u] = yield* c.choose(opts, { kind: 'cost', ai: 'low', prompt: 'Offer 1 other Star Engine Machine or Rite unit from your hand or field' });
  if (u == null) return;
  yield* c.offer(u);
  if (canSelf(c)) { c.flag(c.uid, 'ignited', true); yield* c.summon(c.uid); }
}
const igFx = (run, cond) => [
  handAct(ignite, { nameOnce: true, cond: igniteCond }),
  echo(ignite, { nameOnce: true, cond: igniteCond }),
  arrive(run, { nameOnce: true, cond: (c) => !!c.card.flags.ignited && cond(c) }),
];
const igText = (then) => `Cannot be Normal Summoned.\nHand Act / Echo: Offer 1 other Star Engine Machine or 1 Rite unit from your hand or field; summon this card. Once per turn by name (each).\nWhen offered for a Rite Summon, this card counts as Tier 4.\nArrive: If summoned this way, ${then} Once per turn by name.`;
function* sendFromHand(c, f, prompt) {
  const [u] = yield* c.choose(c.hand(c.me, f), { kind: 'discard', ai: 'low', prompt });
  if (u == null) return false;
  yield* c.discardCards(u);
  return true;
}

// ================================================================ Zodiac helpers
const WING = { kind: 'unit', fn: (s, u, card, d) => d.kin === 'Beast' || d.kin === 'Bird' };
const ZMAIN = { arch: 'zodiac', kind: 'unit', mono: false };
const ZFORGE = { arch: 'zodiac', mono: true };
const ZBOND = { arch: 'zodiac', mono: true, fn: (s, u, card, d) => !!d.bond };
const asStack = (c) => c.extra.reason === 'stack';

// ================================================================ Labyrinth helpers
const AURUM = ID('lb_aurum');
const aurumOn = (c) => c.units(c.me, AURUM).length > 0;
const AURUM_TRAP = { arch: 'labyrinth', kind: 'trap', fn: (s, u, card, d) => !!d.aurum };
const SEPUL_TRAP = { arch: 'labyrinth', kind: 'trap', fn: (s, u, card, d) => !!d.sepulchre };
// Spells and Traps you control, counting a Trap that became a unit.
const myST = (c) => [...c.backs(c.me).filter((u) => c.d(u).kind !== 'unit'), ...c.units(c.me).filter((u) => !!c.s.cards[u].trapOf)];
const handST = (c) => c.hand(c.me).filter((u) => c.d(u).kind === 'spell' || c.d(u).kind === 'trap');
function* toGraveAny(c, u) { if (c.zone(u) === 'hand') yield* c.discardCards(u); else yield* c.toGrave(u); }
// "Echo: Banish this card from your grave; set 1 Trap of the other family from your deck."
const crossSet = (f) => echo(function* (c) { yield* c.banish(c.uid); yield* setTrap(c, 'deck', f); },
  { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, f).length > 0 });

const LIST = [
  // ================================================================ STAR ENGINE
  U('se_kappa', 'Star Engine Kappa', 'lumen', 'Machine', 1, 2000, 1000, 'rare', {
    ...se(), noNormal: true, riteTier: 4, text: igText('add 1 Star Engine Rite unit from your deck to your hand.'),
    fx: igFx(function* (c) { yield* c.search(SE_RITE); }, (c) => c.deck(c.me, SE_RITE).length > 0),
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0x7cf0ff, a: 0xffe066, type: 'drone', size: 0.6 })],
  }),
  U('se_lambda', 'Star Engine Lambda', 'lumen', 'Machine', 1, 2000, 1000, 'rare', {
    ...se(), noNormal: true, riteTier: 4, text: igText('add 1 Star Engine Rite Spell from your deck to your hand.'),
    fx: igFx(function* (c) { yield* c.search(SE_RITE_SPELL); }, (c) => c.deck(c.me, SE_RITE_SPELL).length > 0),
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0xb48cff, a: 0xffe066, type: 'drone', size: 0.6 })],
  }),
  U('se_courier', 'Star Engine Dawn Courier', 'lumen', 'Fairy', 4, 1500, 3000, 'rare', {
    ...se(), rite: true, text: 'Rite unit.\nWhen this card is offered (for a Rite Summon, or by a card\'s effect): add 1 lumen Fairy from your deck to your hand. Once per turn by name.',
    fx: [offered(function* (c) { yield* c.search(LFAIRY); }, { nameOnce: true, cond: (c) => c.deck(c.me, LFAIRY).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0x7cf0ff, a: 0xffe066, helm: 'halo', wings: true, size: 0.9 })],
  }),
  U('se_halowisp', 'Star Engine Halo Wisp', 'lumen', 'Fairy', 1, 300, 1000, 'common', {
    ...se(), text: 'When this card is sent from your hand to the grave (discarded, or as a cost): add 1 lumen Fairy from your deck to your hand, except Star Engine Halo Wisp. Once per turn by name.',
    fx: [buried(function* (c) { yield* c.search({ ...LFAIRY, notId: 'se_halowisp' }); }, { nameOnce: true, cond: (c) => c.extra.from === 'hand' && c.deck(c.me, { ...LFAIRY, notId: 'se_halowisp' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0xffe066, a: 0x7cf0ff, wings: true, size: 0.5 })],
  }),
  S('se_orbitrite', 'Star Engine Orbit Rite', 'normal', 'rare', {
    ...se(), riteSpell: true,
    text: 'Rite Summon 1 Star Engine Rite unit from your hand or grave by offering units from your hand or field whose original ATK totals its original ATK or more.\nEcho (once per turn by name): Banish 1 Star Engine Machine from your grave; add this card from your grave to your hand.',
    fx: [
      cast(function* (c) { yield* c.rite(SE_RITE, ORBIT); }, { cond: (c) => c.canRite(SE_RITE, ORBIT) }),
      echo(function* (c) { const b = yield* c.banishFrom('grave', SE_MACH, { prompt: 'Banish 1 Star Engine Machine from your grave' }); if (b.length) yield* c.addToHand(c.uid); },
        { nameOnce: true, cond: (c) => c.grave(c.me, SE_MACH).length > 0 }),
    ],
    art: ['icon', { i: 'orbit', c: 0xffe066, c2: 0x2e2a4a, a: 0x7cf0ff }],
  }),
  S('se_psalm', 'Star Engine Psalm', 'quick', 'common', {
    ...se(), text: 'Add up to 2 lumen Fairies from your grave to your hand. You can activate only 1 Star Engine Psalm per turn.',
    fx: [cast(function* (c) { yield* c.recover(LFAIRY, { count: 2, min: 1, max: 2 }); }, { nameOnce: true, cond: (c) => c.grave(c.me, LFAIRY).length > 0 })],
    art: ['icon', { i: 'note', c: 0xfff6e0, c2: 0xffe066, a: 0x7cf0ff }],
  }),
  M('se_orrery', 'Star Engine Orrery', 'lumen', 'Machine', 1, 2600, 3000, 'epic', { rank: 1, min: 2, max: 2, each: (d) => d.kin === 'Machine' }, {
    ...se(), text: 'Rank Stack 1: 2 Tier 1 Machines. It enters with 1 Charge for each.\nArrive: Send 1 Star Engine card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'starengine' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'starengine' }).length > 0 })],
    art: ['tower', pal('lumen', { c: 0xeeeeee, c2: 0xffe066, a: 0x7cf0ff, size: 1.1 })],
  }),
  U('se_paragon', 'Star Engine Paragon Seraph', 'lumen', 'Fairy', 10, 3500, 7000, 'legendary', {
    ...se(), rite: true, limit: 1,
    text: 'Rite unit.\nQuick: When your opponent activates a card or effect: send 1 Fairy from your hand to the grave; negate it. There is no limit to how many times a turn: each negation needs its own Fairy.',
    fx: [quick('activate', function* (c) { if (yield* sendFromHand(c, FAIRY, 'Send 1 Fairy from your hand to the grave')) c.negateLink(c.eventLink()); },
      { repeat: true, cond: (c) => !!c.eventLink() && c.hand(c.me, FAIRY).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0x7cf0ff, a: 0xffe066, helm: 'halo', wings: true, weapon: 'staff', size: 1.4 })],
  }),

  // ================================================================ ZODIAC (with the Tri-Plume grave engine)
  U('zd_monkey', 'Zodiac Monkey', 'frost', 'Beast', 4, 1100, 1800, 'common', {
    ...zd(), text: 'Arrive: Send 1 Beast or Bird from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(WING); }, { nameOnce: true, cond: (c) => c.deck(c.me, WING).length > 0 })],
    art: ['beast', pal('frost', { c: 0x9a6a3c, c2: 0x2f5fa8, ears: 'round', tail: 'long', size: 0.6 })],
  }),
  U('zd_dog', 'Zodiac Dog', 'frost', 'Beast', 4, 1500, 1500, 'rare', {
    ...zd(), text: 'When this card is sent from your deck to the grave: send 1 Beast or Bird from your deck to the grave, except Zodiac Dog. Once per turn by name.\nFall: If this card was used as a Stack material, add 1 Zodiac Spell or Trap from your deck to your hand.',
    fx: [
      buried(function* (c) { yield* c.bury({ ...WING, notId: 'zd_dog' }); }, { nameOnce: true, cond: (c) => c.extra.from === 'deck' && c.deck(c.me, { ...WING, notId: 'zd_dog' }).length > 0 }),
      fall(function* (c) { yield* c.search({ arch: 'zodiac', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { cond: (c) => asStack(c) && c.deck(c.me, { arch: 'zodiac', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 }),
    ],
    art: ['beast', pal('frost', { c: 0xd9a03c, c2: 0x2f5fa8, ears: 'point', tail: 'bushy', size: 0.7 })],
  }),
  S('zd_starchart', 'Zodiac Star Chart', 'normal', 'rare', {
    ...zd(), text: 'Bond Summon 1 Zodiac Bond unit, using Beasts and Birds in your grave as materials (they are banished). For the rest of this turn, you cannot summon units except Beasts and Birds. You can activate only 1 Zodiac Star Chart per turn.',
    fx: [cast(function* (c) { c.lock(c.me, 'only:beastBird'); yield* c.bondUsing(c.grave(c.me, WING), ZBOND); }, { nameOnce: true, cond: (c) => c.canBondUsing(c.grave(c.me, WING), ZBOND) })],
    art: ['icon', { i: 'map', c: 0x9fe3ff, c2: 0x2f5fa8, a: 0xffe066 }],
  }),
  T('zd_stampede', 'Zodiac Stampede', 'normal', 'rare', {
    ...zd(), text: 'Bond Summon 1 Zodiac Bond unit, using Beasts and Birds among your banished cards as materials (they go to the grave). You can activate this during either player\'s turn.',
    fx: [cast(function* (c) { yield* c.bondUsing(c.s.players[c.me].banished.filter((u) => c.is(u, WING)), ZBOND); },
      { when: 'any', cond: (c) => c.canBondUsing(c.s.players[c.me].banished.filter((u) => c.is(u, WING)), ZBOND) })],
    art: ['icon', { i: 'paw', c: 0x9fe3ff, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  B('zd_lynx', 'Zodiac Star Lynx', 'frost', 'Beast', 4, 1800, 3000, 'rare', [WING, WING], '2 Beasts or Birds', {
    ...zd(), text: 'Bond: 2 Beasts or Birds (Bond Rating 2).\nArrive: Add 1 Zodiac Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'zodiac', kind: 'trap' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'zodiac', kind: 'trap' }).length > 0 })],
    art: ['beast', pal('frost', { c: 0x9fe3ff, c2: 0x2f5fa8, a: 0xffe066, ears: 'point', tail: 'long', size: 0.95 })],
  }),
  B('zd_steed', 'Zodiac Celestial Steed', 'frost', 'Beast', 6, 2600, 4500, 'epic', [WING, WING], '2 Beasts or Birds', {
    ...zd(), text: 'Bond: 2 Beasts or Birds (Bond Rating 2).\nArrive: Banish 1 card your opponent controls. Once per turn by name.\nOnce per turn, when another Beast or Bird is summoned to your field (not Normal Summoned): banish 1 card your opponent controls.',
    fx: [
      arrive(function* (c) { const [t] = yield* c.choose(oppCards(c), { kind: 'target', ai: 'high', prompt: 'Banish 1 card your opponent controls' }); if (t != null) yield* c.banish(t); }, { nameOnce: true, cond: (c) => oppCards(c).length > 0 }),
      watch('summon', function* (c) { const [t] = yield* c.choose(oppCards(c), { kind: 'target', ai: 'high', prompt: 'Banish 1 card your opponent controls' }); if (t != null) yield* c.banish(t); },
        { once: true, cond: (c) => c.extra.player === c.me && c.extra.uid !== c.uid && c.extra.how !== 'normal' && c.s.cards[c.extra.uid] && c.is(c.extra.uid, WING) && oppCards(c).length > 0 }),
    ],
    art: ['beast', pal('frost', { c: 0xffffff, c2: 0x9fe3ff, a: 0xffe066, horns: true, wings: true, size: 1.2 })],
  }),
  M('zd_rider', 'Zodiac Star Rider', 'frost', 'Beast', 4, 2000, 3500, 'rare', { rank: 4, min: 2, max: 3, each: (d) => d.arch === 'zodiac' }, {
    ...zd(), ascend: ZMAIN, keepCharge: true,
    text: 'Rank Stack 4: 2 or 3 Tier 4 Zodiac units. It enters with 1 Charge for each.\nAscend: from 1 face-up Zodiac unit you control that is not a Forge unit (straight from your Forge). It enters with 1 Charge.\nArrive: Send 1 Beast or Bird from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(WING); }, { nameOnce: true, cond: (c) => c.deck(c.me, WING).length > 0 })],
    art: ['beast', pal('frost', { c: 0x2f5fa8, c2: 0x9fe3ff, a: 0xffe066, ears: 'point', armor: true, size: 1.05 })],
  }),
  M('zd_stallion', 'Zodiac Sky Stallion', 'frost', 'Beast', 4, 2200, 4000, 'epic', { rank: 4, min: 2, max: 3, each: (d) => d.arch === 'zodiac' }, {
    ...zd(), ascend: ZFORGE, keepCharge: true, kw: ['swift'],
    text: 'Rank Stack 4: 2 or 3 Tier 4 Zodiac units. It enters with 1 Charge for each.\nAscend: from a face-up Zodiac Forge unit (straight from your Forge). It keeps that unit\'s Charge, plus 1.\nSwift (it can attack directly).',
    fx: [],
    art: ['beast', pal('frost', { c: 0xffffff, c2: 0x2f5fa8, a: 0x9fe3ff, wings: true, tail: 'long', size: 1.15 })],
  }),
  M('zd_eclipse', 'Zodiac Grand Eclipse', 'frost', 'Beast', 4, 2800, 5000, 'legendary', { rank: 4, min: 3, max: 3, each: (d) => d.arch === 'zodiac' }, {
    ...zd(), limit: 1, keepCharge: true, ascend: { arch: 'zodiac', mono: true, fn: (s, u, card) => (card.attacks || 0) > 0 },
    text: 'Rank Stack 4: 3 Tier 4 Zodiac units. It enters with 1 Charge for each.\nAscend: from a face-up Zodiac Forge unit that attacked this turn (straight from your Forge). It keeps that unit\'s Charge, plus 1.\nAct (once per turn): Remove 2 Charge; destroy every unit your opponent controls.',
    fx: [act(function* (c) { yield* c.destroy(c.units(c.opp)); }, { once: true, cost: { counters: 2 }, cond: (c) => c.units(c.opp).length > 0 })],
    art: ['beast', pal('frost', { c: 0x15101f, c2: 0xffe066, a: 0x9fe3ff, ears: 'point', wings: true, armor: true, size: 1.4 })],
  }),

  // ================================================================ LABYRINTH (Gilded Eldlich)
  U('lb_aurum', 'Aurum Lich of the Labyrinth', 'umbra', 'Zombie', 5, 2400, 4500, 'epic', {
    ...lb(),
    text: 'Hand Act: Send this card and 1 other Spell or Trap from your hand or field to the grave; destroy 1 card your opponent controls. Once per turn by name.\nEcho: Send 1 Spell or Trap you control to the grave (a Trap that became a unit counts); add this card to your hand, then you can summon 1 Zombie from your hand. Once per turn by name.',
    fx: [
      handAct(function* (c) {
        const [st] = yield* c.choose([...handST(c), ...myST(c)], { kind: 'cost', ai: 'low', prompt: 'Send 1 Spell or Trap from your hand or field to the grave' });
        if (st == null) return;
        yield* toGraveAny(c, st);
        yield* c.discardCards(c.uid);
        const [t] = yield* c.choose(oppCards(c), { kind: 'target', ai: 'high', prompt: 'Destroy 1 card your opponent controls' });
        if (t != null) yield* c.destroy(t);
      }, { nameOnce: true, cond: (c) => [...handST(c), ...myST(c)].length > 0 && oppCards(c).length > 0 }),
      echo(function* (c) {
        const [st] = yield* c.choose(myST(c), { kind: 'cost', ai: 'low', prompt: 'Send 1 Spell or Trap you control to the grave' });
        if (st == null) return;
        yield* c.toGrave(st);
        if (!(yield* c.addToHand(c.uid))) return;
        const zs = c.hand(c.me, { kind: 'unit', kin: 'Zombie' }).filter((u) => c.canSummon(u));
        if (zs.length && c.free(c.me) > 0 && (yield* c.ask('Summon 1 Zombie from your hand?'))) yield* c.summonFrom('hand', { kind: 'unit', kin: 'Zombie' }, { self: true });
      }, { nameOnce: true, cond: (c) => myST(c).length > 0 }),
    ],
    art: ['knight', pal('umbra', { c: 0xd9a03c, c2: 0x2e1f4a, a: 0xffe066, helm: 'crown', cape: 0x5a3d8f, weapon: 'staff', size: 1.15 })],
  }),
  T('lb_procession', 'Aurum Procession', 'normal', 'epic', {
    ...lb(), aurum: true,
    text: 'Summon 1 Aurum Lich of the Labyrinth from your deck or hand.\nEcho (once per turn by name): Banish this card from your grave; set 1 Sepulchre Trap from your deck.',
    fx: [
      cast(function* (c) { yield* c.summonFrom(['deck', 'hand'], AURUM); }, { when: 'any', cond: (c) => c.canSummonFrom(['deck', 'hand'], AURUM) }),
      crossSet(SEPUL_TRAP),
    ],
    art: ['icon', { i: 'crown', c: 0xd9a03c, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  T('lb_rebuke', 'Aurum Rebuke', 'normal', 'rare', {
    ...lb(), aurum: true,
    text: 'When your opponent activates a card or effect, if you control a Zombie: negate it. If you control Aurum Lich of the Labyrinth, also destroy that card.\nEcho (once per turn by name): Banish this card from your grave; set 1 Sepulchre Trap from your deck.',
    fx: [
      cast(function* (c) { const l = c.eventLink(); c.negateLink(l); if (l && aurumOn(c) && live(c, l.uid)) yield* c.destroy(l.uid); }, { when: 'activate', cond: (c) => !!c.eventLink() && c.units(c.me, { kin: 'Zombie' }).length > 0 }),
      crossSet(SEPUL_TRAP),
    ],
    art: ['icon', { i: 'seal', c: 0xd9a03c, c2: 0x2e1f4a, a: 0xffffff }],
  }),
  T('lb_edict', 'Aurum Edict', 'cont', 'rare', {
    ...lb(), aurum: true,
    // While you control Aurum Lich, cards in either grave cannot be used (yours too).
    graveSeal: (s, src) => s.players[src.side].units.some((u) => u != null && s.cards[u].id === 'lb_aurum'),
    text: 'Lasting. While you control Aurum Lich of the Labyrinth: cards in either player\'s grave cannot be summoned, banished or use their Echo effects (yours too).',
    fx: [cast(function* () {})],
    art: ['icon', { i: 'scroll', c: 0xd9a03c, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  T('lb_warden', 'Sepulchre Warden', 'normal', 'rare', {
    ...lb(), sepulchre: true,
    text: 'Summon this card as a unit (umbra Zombie, Tier 4, 1800 ATK / 3000 HP; it is a Trap again when it leaves the field). Then destroy 1 Spell or Trap your opponent controls; if you control Aurum Lich of the Labyrinth, you can destroy 1 card they control instead.\nEcho (once per turn by name): Banish this card from your grave; set 1 Aurum Trap from your deck.',
    fx: [
      cast(function* (c) {
        if (!(yield* c.becomeUnit('lb_warden_u'))) return;
        const opts = aurumOn(c) ? oppCards(c) : c.backs(c.opp);
        const [t] = yield* c.choose(opts, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' });
        if (t != null) yield* c.destroy(t);
      }, { when: 'any', cond: (c) => c.canBecomeUnit('lb_warden_u') }),
      crossSet(AURUM_TRAP),
    ],
    art: ['icon', { i: 'coffin', c: 0x5a3d8f, c2: 0x15101f, a: 0xd9a03c }],
  }),
  U('lb_warden_u', 'Sepulchre Warden', 'umbra', 'Zombie', 4, 1800, 3000, 'rare', {
    ...lb(), collectible: false, trapForm: 'lb_warden', text: 'A Trap that summoned itself as a unit. When it leaves the field, it is Sepulchre Warden (a Trap) again.',
    fx: [],
    art: ['knight', pal('umbra', { c: 0x5a3d8f, c2: 0x15101f, a: 0xd9a03c, helm: 'visor', shield: true, size: 0.95 })],
  }),
  T('lb_keeper', 'Sepulchre Gravekeeper', 'normal', 'rare', {
    ...lb(), sepulchre: true,
    text: 'Summon this card as a unit (umbra Zombie, Tier 4, 1500 ATK / 3500 HP; it is a Trap again when it leaves the field). Then banish 1 card from your opponent\'s grave; if you control Aurum Lich of the Labyrinth, banish up to 3 instead.\nEcho (once per turn by name): Banish this card from your grave; set 1 Aurum Trap from your deck.',
    fx: [
      cast(function* (c) {
        if (!(yield* c.becomeUnit('lb_keeper_u'))) return;
        const n = aurumOn(c) ? 3 : 1;
        const g = c.grave(c.opp).filter((u) => c.canBanish(u));
        const picks = yield* c.choose(g, { kind: 'target', ai: 'high', count: n, min: 1, max: n, prompt: `Banish up to ${n} cards from your opponent's grave` });
        if (picks.length) yield* c.banish(picks);
      }, { when: 'any', cond: (c) => c.canBecomeUnit('lb_keeper_u') }),
      crossSet(AURUM_TRAP),
    ],
    art: ['icon', { i: 'graveyard', c: 0x5a3d8f, c2: 0x15101f, a: 0xd9a03c }],
  }),
  U('lb_keeper_u', 'Sepulchre Gravekeeper', 'umbra', 'Zombie', 4, 1500, 3500, 'rare', {
    ...lb(), collectible: false, trapForm: 'lb_keeper', text: 'A Trap that summoned itself as a unit. When it leaves the field, it is Sepulchre Gravekeeper (a Trap) again.',
    fx: [],
    art: ['golem', pal('umbra', { c: 0x2e1f4a, c2: 0x5a3d8f, a: 0xd9a03c, size: 0.9 })],
  }),
];

export const CX_E_SET = LIST.map((c) => ({ set: 'cx', ...c }));
// Second Solo paths for the three decks.
export const SOLO_CX_E = buildSolo(LIST, {
  starengine2: { arch: 'starengine', path: 'The Paragon Orbit', rewards: ['se_kappa', 'se_orbitrite', 'se_orrery', 'se_paragon'], people: [['Courier', 'Star Engine', 'Offer her, and a Fairy answers.'], ['Kappa', 'Star Engine', 'One Machine launches the next.'], ['Orrery', 'Star Engine', 'Two small engines, one great clock.'], ['Paragon', 'Seraph', 'Every Fairy in your hand is a "no".']] },
  zodiac2: { arch: 'zodiac', path: 'The Star Stampede', rewards: ['zd_monkey', 'zd_stampede', 'zd_steed', 'zd_eclipse'], people: [['Monkey', 'Zodiac', 'It throws the others into the grave.'], ['Star Lynx', 'Zodiac', 'The banished ones come back as one.'], ['Sky Stallion', 'Zodiac', 'Over the wall, straight at you.'], ['Grand Eclipse', 'Zodiac', 'When the wheel stops, nothing is left standing.']] },
  labyrinth2: { arch: 'labyrinth', path: 'The Gilded Crypt', rewards: ['lb_warden', 'lb_procession', 'lb_keeper', 'lb_aurum'], people: [['Warden', 'Sepulchre', 'The Trap that stands up.'], ['Procession', 'Aurum', 'The gold walks out of the deck.'], ['Gravekeeper', 'Sepulchre', 'Your grave is not yours any more.'], ['Aurum Lich', 'The Gilded', 'Trade a Trap for your best card, then come back for more.']] },
});

export const EXACT_CX_E = {
  starengine: {
    starter: starterOf([['se_kappa', 3], ['se_lambda', 3], ['se_courier', 3], ['se_halowisp', 3], ['se_orbitrite', 3], ['se_paragon', 1], ['se_alpha', 2], ['se_gamma', 2], ['se_beta', 1], ['se_nu', 1], ['se_beacon', 2], ['se_psalm', 2], ['se_herald', 1]],
      [['se_orrery', 2], ['se_shuttle', 1]]),
    champion: {
      name: 'Star Engine Paragon',
      main: [['se_kappa', 3], ['se_lambda', 3], ['se_courier', 3], ['se_halowisp', 3], ['se_orbitrite', 3], ['se_paragon', 1], ['se_alpha', 2], ['se_gamma', 2], ['se_beta', 1], ['se_zeta', 1], ['se_nu', 1], ['se_beacon', 2], ['se_ignition', 1], ['se_psalm', 2], ['se_herald', 1],
        ['ht_gamma', 2], ['ht_ogre', 3], ['ht_bell', 2], ['n_nullwisp', 2], ['mg_echo', 2]],
      forge: [['se_orrery', 3], ['se_shuttle', 1], ['se_galaxyship', 1], ['n_ziggurat', 1], ['fg_relay', 1]],
    },
  },
  zodiac: {
    starter: starterOf([['zd_rat', 3], ['zd_monkey', 3], ['zd_dog', 3], ['zd_ram', 2], ['zd_hare', 2], ['zd_rooster', 2], ['zd_serpent', 2], ['zd_starchart', 3], ['zd_stampede', 3], ['zd_barrage', 2], ['pw_kitt', 3]],
      [['zd_rider', 2], ['zd_stallion', 1], ['zd_eclipse', 1], ['zd_lynx', 1], ['zd_steed', 1]]),
    champion: {
      name: 'Zodiac Star Stampede',
      main: [['zd_rat', 3], ['zd_monkey', 3], ['zd_dog', 3], ['zd_ram', 2], ['zd_ox', 1], ['zd_hare', 2], ['zd_rooster', 2], ['zd_kitten', 1], ['zd_serpent', 2], ['zd_starchart', 3], ['zd_stampede', 3], ['zd_barrage', 2], ['zd_wheel', 1], ['pw_kitt', 3],
        ['ht_gamma', 2], ['ht_ogre', 3], ['ht_bell', 2], ['mg_echo', 2]],
      forge: [['zd_rider', 3], ['zd_stallion', 2], ['zd_eclipse', 1], ['zd_lynx', 2], ['zd_steed', 2], ['zd_drident', 1], ['zd_bull', 1], ['n_ziggurat', 1], ['fg_rapid', 1], ['fg_relay', 1]],
    },
  },
  labyrinth: {
    starter: starterOf([['lb_aurum', 3], ['lb_procession', 3], ['lb_warden', 3], ['lb_keeper', 2], ['lb_rebuke', 2], ['lb_edict', 1], ['lb_butler', 3], ['lb_teacup', 2], ['lb_welcome', 2], ['lb_trapdoor', 2], ['lb_lady', 1]],
      [['lb_archfiend', 1], ['lb_mistress', 1]]),
    champion: {
      name: 'Labyrinth Gilded Crypt',
      main: [['lb_aurum', 3], ['lb_procession', 3], ['lb_warden', 3], ['lb_keeper', 2], ['lb_rebuke', 2], ['lb_edict', 1], ['lb_butler', 3], ['lb_teacup', 2], ['lb_welcome', 2], ['lb_trapdoor', 2], ['lb_lady', 1], ['lb_lair', 1], ['lb_footman', 1],
        ['vs_bloodrite', 3], ['mg_echo', 2], ['ht_ogre', 3], ['ht_gamma', 2], ['ht_bell', 2], ['n_nullwisp', 2]],
      forge: [['lb_lovely', 1], ['lb_archfiend', 2], ['lb_mistress', 2], ['lb_wall', 1], ['n_ziggurat', 1], ['fg_relay', 1]],
    },
  },
};
