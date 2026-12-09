// Expansion C: seven new archetypes, new cards for seven older ones, and Lush Pastures.
//   Coralcode      reef programs that Bond together and protect each other
//   Bistro         chefs and their dishes: Rite units that send the opponent's units to the grave
//   Oathkin        sworn warlords of three realms, strongest together
//   Dinobrawlers   dinosaur wrestlers that climb back in when they are outnumbered
//   Morphosaurs    fossil beasts whose Traps cost half your LP, and who thrive on low LP
//   Wayfarers      a Wayfarer token, and the dragons and riders who travel with it
//   Verdict Choir  fairies of judgment who act whenever you use a Counter Trap
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, ambush, flash, quick, handAct, echo, hit, kill, canSelf, activation,
  unitUp, mineUp, theirsUp, isArch, oppUnit, oppField, oppBack, myUnit, equipFx, U, M, B, S, T, attacker,
} from './cardkit.js';
import { A, live, UF, isA, backSlot, countArch, setTrap, arriveSearch, fallSearch, castSearch, onAttack, onSummon, buildDecks, buildSolo, scalesOf, archOffer } from './nxkit.js';

const mc = A('coralcode'), bi = A('bistro'), ok = A('oathkin'), db = A('dinobrawl'), mp = A('morphosaur'), wf = A('wayfarer'), vc = A('verdict');
const ex = A('exalted'), cw = A('codeweave'), gw = A('gear'), ov = A('overlord'), og = A('dirge'), dv = A('delver'), se = A('starengine');
const isId = (id) => ({ kind: 'unit', fn: (s, u, card, d) => d.id === id });
const notId = (f, id) => ({ ...f, fn: (s, u, card, d) => d.id !== id && (!f.fn || f.fn(s, u, card, d)) });
const ST = (arch) => ({ arch, fn: (s, u, card, d) => d.kind !== 'unit' });
const stackOf = (arch) => ({ min: 2, some: (d) => d.arch === arch });
const stackText = (name, n) => `Stack: 2 or more units, including a ${name} unit, with Tiers totalling ${n}.`;
const TIDE = { kind: 'unit', el: 'tide' };
const MACHINE = { kind: 'unit', kin: 'Machine' };
const isSpellTrap = (c) => { const a = activation(c); return !!a && (a.d.kind === 'spell' || a.d.kind === 'trap'); };
function* sendFromHand(c, f, prompt) {
  const [u] = yield* c.choose(c.hand(c.me, f), { kind: 'discard', ai: 'low', prompt });
  if (u == null) return false;
  yield* c.discardCards(u);
  return true;
}
// The opponent picks 1 unit they control and sends it to the grave.
function* theyOffer(c) {
  const [u] = yield* c.choose(c.units(c.opp), { player: c.opp, kind: 'pick', ai: 'low', prompt: 'Send 1 unit you control to the grave' });
  if (u != null) yield* c.toGrave(u);
}

// ---- Bistro: Rite Summons from the hand (and the deck or grave, by Recipe).
const BI_RITE = { arch: 'bistro', kind: 'unit', fn: (s, u, card, d) => !!d.rite };
const riteFrom = (from) => cast(function* (c) { yield* c.rite({ arch: 'bistro' }, { from }); }, { cond: (c) => c.canRite({ arch: 'bistro' }, { from }) });
const plate = (test, text) => arrive(function* (c) {
  const t = c.units(c.opp).filter((u) => test(c.atk(u)));
  const [u] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: `Send 1 unit with ${text} ATK to the grave` });
  if (u != null) yield* c.toGrave(u);
}, { cond: (c) => c.units(c.opp).some((u) => test(c.atk(u))) });
// ---- Dinobrawlers: back in from the grave when outnumbered.
const outnumbered = (c) => c.units(c.opp).length > c.units(c.me).length;
const comeback = () => echo(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && outnumbered(c) });
const COMEBACK = 'Echo: If your opponent controls more units than you, summon this card from your grave. Once per turn by name.';
// ---- Morphosaurs: half your LP as a cost, and power at 2000 LP or less.
function* halfLp(c) { yield* c.payLp(Math.floor(c.lp(c.me) / 2)); }
const lowLp = (s, side) => s.players[side].lp <= 2000;
const mpPool = (c) => [...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })];
// ---- Wayfarers: the token, and cards that need it.
const WAY = isId('wf_token');
const hasWay = (c) => c.units(c.me, WAY).length > 0;
const MENTIONS_WAY = { fn: (s, u, card, d) => d.id !== 'wf_token' && (d.arch === 'wayfarer' || /Wayfarer/.test(d.text || '')) };
const travelWith = () => handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && hasWay(c) });
const TRAVEL = 'Hand Act: If you control a Wayfarer token, summon this card.';
// ---- Verdict Choir: Counter Traps (Traps with `counter`).
const myCounter = (c) => c.extra.player === c.me && !!c.s.cards[c.extra.uid] && !!CARDS[c.s.cards[c.extra.uid].id].counter;
const COUNTER = { arch: 'verdict', kind: 'trap', fn: (s, u, card, d) => !!d.counter };
// ---- Star Engine (as in the Star Engine set): summon by banishing another Star Engine card.
const seFuel = (c) => [...c.hand(c.me, { arch: 'starengine' }), ...c.grave(c.me, { arch: 'starengine' })].filter((u) => u !== c.uid && c.canBanish(u));
const seLaunch = function* (c) {
  const [u] = yield* c.choose(seFuel(c), { kind: 'pick', ai: 'low', prompt: 'Banish 1 other Star Engine card from your hand or grave' });
  if (u == null) return;
  yield* c.banish(u);
  if (canSelf(c)) { c.flag(c.uid, 'launched', true); yield* c.summon(c.uid); }
};
const seCond = (c) => canSelf(c) && seFuel(c).length > 0;
// ---- Delvers: look at the top 5 and put them on the bottom; true if a Stone unit was among them.
function* digStone(c, n = 5) {
  const top = c.s.players[c.me].deck.slice(-n);
  const found = top.some((u) => c.d(u).kind === 'unit' && c.d(u).el === 'stone');
  yield* c.excavate(n, { fn: () => false });
  return found;
}

const LIST = [
  // ================================================================ CORALCODE
  U('mc_angel', 'Coralcode Sea Angel', 'tide', 'Aqua', 2, 600, 1500, 'common', {
    ...mc(), text: 'Arrive: Add 1 Coralcode Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('coralcode'))],
    art: ['spirit', pal('tide', { c: 0x9ff7ff, c2: 0x2f7fd8, a: 0xff86dd })],
  }),
  U('mc_diver', 'Coralcode Sleepy Diver', 'tide', 'Aqua', 2, 800, 1500, 'common', {
    ...mc(), text: 'Fall: If this card was used as Bond material, summon 1 Tier 4 or lower Coralcode unit from your grave (not Coralcode Sleepy Diver). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', notId(UF('coralcode', { maxTier: 4 }), 'mc_diver')); }, { nameOnce: true, cond: (c) => c.extra.reason === 'bond' && c.canSummonFrom('grave', notId(UF('coralcode', { maxTier: 4 }), 'mc_diver')) })],
    art: ['crab', pal('tide', { c: 0xff86dd, c2: 0x2f7fd8, a: 0x9ff7ff, size: 0.8 })],
  }),
  U('mc_ray', 'Coralcode Marbled Ray', 'tide', 'Fish', 4, 1600, 3000, 'common', {
    ...mc(), text: 'Arrive: Summon 1 Tier 2 Coralcode unit from your hand or grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom(['hand', 'grave'], UF('coralcode', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom(['hand', 'grave'], UF('coralcode', { maxTier: 2 })) })],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0x9ff7ff, a: 0xff86dd })],
  }),
  U('mc_basilisk', 'Coralcode Basilisk Fish', 'tide', 'Fish', 3, 1200, 2200, 'rare', {
    ...mc(), text: 'Ambush: When your opponent summons a unit, if you control a Coralcode Forge unit: summon this card from your hand.',
    fx: [ambush('summon', function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && c.units(c.me, { arch: 'coralcode', mono: true }).length > 0 })],
    art: ['serpent', pal('tide', { c: 0xffe066, c2: 0x2f7fd8, a: 0xd8432f, size: 0.8 })],
  }),
  U('mc_prawn', 'Coralcode Pascal Prawn', 'tide', 'Aqua', 3, 1000, 2500, 'common', {
    ...mc(), text: 'Arrive: Add 1 Coralcode unit from your deck to your hand (not Coralcode Pascal Prawn). Once per turn by name.',
    fx: [arriveSearch(notId(UF('coralcode'), 'mc_prawn'))],
    art: ['crab', pal('tide', { c: 0xd8432f, c2: 0x9ff7ff, a: 0xffe066, size: 0.75 })],
  }),
  S('mc_net', 'Coralcode Ocean Net', 'terrain', 'rare', {
    ...mc(), theme: 'water', text: 'Coralcode units gain 300 ATK.\nOnce per turn (Act): Summon 1 Tier 2 Coralcode unit from your grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'coralcode') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.summonFrom('grave', UF('coralcode', { maxTier: 2 })); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('coralcode', { maxTier: 2 })) }),
    ],
    art: ['icon', { i: 'web', c: 0x9ff7ff, c2: 0x2f7fd8, a: 0xff86dd }],
  }),
  S('mc_wave', 'Coralcode Wave', 'quick', 'rare', {
    ...mc(), text: 'Coralcode Forge units you control cannot be destroyed this turn. Then draw 1 card.',
    fx: [cast(function* (c) { for (const u of c.units(c.me, { arch: 'coralcode', mono: true })) { c.flag(u, 'battleSafe'); c.flag(u, 'effectSafe'); } yield* c.draw(1); }, { cond: (c) => c.units(c.me, { arch: 'coralcode', mono: true }).length > 0 })],
    art: ['icon', { i: 'wave', c: 0x2f7fd8, c2: 0x9ff7ff, a: 0xff86dd }],
  }),
  S('mc_uplink', 'Coralcode Uplink', 'normal', 'common', {
    ...mc(), text: 'Add 1 Coralcode unit from your deck to your hand.',
    fx: [castSearch(UF('coralcode'))],
    art: ['icon', { i: 'pearl', c: 0xff86dd, c2: 0x2f7fd8, a: 0x9ff7ff }],
  }),
  T('mc_cascade', 'Coralcode Cascade', 'normal', 'rare', {
    ...mc(), text: 'Summon 1 Coralcode Forge unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', { arch: 'coralcode', kind: 'unit', mono: true }); }, { cond: (c) => c.canSummonFrom('grave', { arch: 'coralcode', kind: 'unit', mono: true }) })],
    art: ['icon', { i: 'drop', c: 0x2f7fd8, c2: 0x9ff7ff, a: 0xffe066 }],
  }),
  B('mc_heart', 'Coralcode Crystal Heart', 'tide', 'Aqua', 3, 1000, 3000, 'common', [UF('coralcode'), TIDE], '1 Coralcode unit + 1 Tide unit', {
    ...mc(), text: 'Bond: 1 Coralcode unit + 1 Tide unit.\nQuick (once per turn): When your opponent activates a card or effect: Coralcode Forge units you control cannot be destroyed this turn.',
    fx: [quick('activate', function* (c) { for (const u of c.units(c.me, { arch: 'coralcode', mono: true })) { c.flag(u, 'battleSafe'); c.flag(u, 'effectSafe'); } })],
    art: ['orb', pal('tide', { c: 0x9ff7ff, c2: 0xff86dd, a: 0x2f7fd8, kind: 'crystal' })],
  }),
  B('mc_anemone', 'Coralcode Coral Anemone', 'tide', 'Aqua', 4, 1600, 3000, 'rare', [TIDE, TIDE], '2 Tide units', {
    ...mc(), text: 'Bond: 2 Tide units.\nArrive: Summon 1 Tier 4 or lower Tide unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { ...TIDE, maxTier: 4, mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { ...TIDE, maxTier: 4, mono: false }) })],
    art: ['treant', pal('tide', { c: 0xff86dd, c2: 0x2f7fd8, a: 0xffe066, size: 0.9 })],
  }),
  B('mc_tang', 'Coralcode Blue Tang', 'tide', 'Fish', 5, 2000, 4000, 'rare', [UF('coralcode'), UF('coralcode')], '2 Coralcode units', {
    ...mc(), text: 'Bond: 2 Coralcode units.\nArrive: Summon 1 Coralcode unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('coralcode')); }, { cond: (c) => c.canSummonFrom('grave', UF('coralcode')) })],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0xffe066, a: 0x15101f })],
  }),
  B('mc_marlin', 'Coralcode Arcane Marlin', 'tide', 'Fish', 7, 2600, 5500, 'epic', [{ arch: 'coralcode', kind: 'unit', mono: true }, UF('coralcode')], '1 Coralcode Forge unit + 1 Coralcode unit', {
    ...mc(), text: 'Bond: 1 Coralcode Forge unit + 1 Coralcode unit.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['serpent', pal('tide', { c: 0x15101f, c2: 0x2f7fd8, a: 0x9ff7ff, size: 1.3 })],
  }),
  B('mc_argonaut', 'Coralcode Aqua Argonaut', 'tide', 'Aqua', 9, 3000, 7000, 'legendary', [{ arch: 'coralcode', kind: 'unit', mono: true }, TIDE, TIDE], '1 Coralcode Forge unit + 2 Tide units', {
    ...mc(), limit: 1, kw: ['ward'], text: 'Bond: 1 Coralcode Forge unit + 2 Tide units.\nWard.\nQuick (once per turn): When your opponent activates a card or effect: return 1 card on the field to the hand.',
    fx: [quick('activate', function* (c) {
      const t = [...c.units(c.opp), ...c.backs(c.opp), ...c.units(c.me).filter((u) => u !== c.uid)];
      const [u] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Return 1 card to the hand' });
      if (u != null) yield* c.bounce(u);
    }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['knight', pal('tide', { c: 0x2f7fd8, c2: 0x9ff7ff, a: 0xff86dd, helm: 'visor', weapon: 'lance', size: 1.4 })],
  }),

  // ================================================================ BISTRO
  U('bi_chef', 'Bistro Chef Garnier', 'ember', 'Warrior', 3, 1100, 2000, 'common', {
    ...bi(), text: 'Arrive: Add 1 Bistro Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'bistro', kind: 'spell' })],
    art: ['knight', pal('ember', { c: 0xf4f8ff, c2: 0xd8432f, a: 0xffe066, helm: 'hood', weapon: 'hammer' })],
  }),
  U('bi_sous', 'Bistro Sous-Chef Pip', 'ember', 'Warrior', 3, 1000, 2000, 'common', {
    ...bi(), text: 'Fall: If this card was offered, add 1 Bistro Rite unit from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search(BI_RITE); }, { nameOnce: true, cond: (c) => c.extra.reason === 'offer' && c.deck(c.me, BI_RITE).length > 0 })],
    art: ['knight', pal('ember', { c: 0xf4f8ff, c2: 0xd9a03c, a: 0xd8432f, helm: 'bandana', size: 0.85 })],
  }),
  U('bi_pastry', 'Bistro Pastry Chef', 'ember', 'Warrior', 4, 1400, 2500, 'rare', {
    ...bi(), text: 'Act (once per turn): Rite Summon 1 Bistro Rite unit from your hand, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [act(function* (c) { yield* c.rite({ arch: 'bistro' }, { from: ['hand'] }); }, { once: true, cond: (c) => c.canRite({ arch: 'bistro' }, { from: ['hand'] }) })],
    art: ['knight', pal('ember', { c: 0xffd6f4, c2: 0xf4f8ff, a: 0xd8432f, helm: 'hood', hair: 0xd9a03c })],
  }),
  U('bi_waiter', 'Bistro Head Waiter', 'ember', 'Warrior', 4, 1600, 3000, 'common', {
    ...bi(), text: 'Echo: Banish this card from your grave; add 1 Bistro Spell from your grave to your hand. Once per turn by name.',
    fx: [echo(function* (c) { yield* c.banish(c.uid); yield* c.recover({ arch: 'bistro', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.grave(c.me, { arch: 'bistro', kind: 'spell' }).length > 0 })],
    art: ['knight', pal('ember', { c: 0x15101f, c2: 0xf4f8ff, a: 0xd8432f, helm: 'tricorn' })],
  }),
  U('bi_sole', 'Bistro Sole Meunière', 'ember', 'Fish', 4, 1900, 4000, 'common', {
    ...bi(), rite: true, text: 'Rite unit.\nArrive: Send 1 unit your opponent controls with 2000 or less ATK to the grave.',
    fx: [plate((a) => a <= 2000, '2000 or less')],
    art: ['serpent', pal('ember', { c: 0xd9a03c, c2: 0xf4f8ff, a: 0x4f9a3e })],
  }),
  U('bi_roast', 'Bistro Roast Boar', 'ember', 'Beast', 6, 2600, 5000, 'rare', {
    ...bi(), rite: true, text: 'Rite unit.\nArrive: Send 1 unit your opponent controls with 2000 or more ATK to the grave.',
    fx: [plate((a) => a >= 2000, '2000 or more')],
    art: ['beast', pal('ember', { c: 0x8c2a1f, c2: 0xd9a03c, a: 0xffe066, tusks: true, bulk: 1.2 })],
  }),
  U('bi_consomme', 'Bistro Grand Consommé', 'ember', 'Elemental', 7, 2700, 6000, 'epic', {
    ...bi(), rite: true, kw: ['ward'], text: 'Rite unit.\nWard.\nOther Bistro units you control gain 500 ATK and cannot be destroyed by card effects.\nArrive: Draw 2 cards, then add 1 Bistro Spell from your grave to your hand.',
    fx: [
      arrive(function* (c) { yield* c.draw(2); if (c.grave(c.me, { arch: 'bistro', kind: 'spell' }).length) yield* c.recover({ arch: 'bistro', kind: 'spell' }); }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'bistro') ? { atk: 500, effectSafe: true } : null)),
    ],
    art: ['golem', pal('ember', { c: 0xd9a03c, c2: 0xf4f8ff, a: 0xd8432f, round: true })],
  }),
  U('bi_flambe', 'Bistro Flambé Dragon', 'ember', 'Dragon', 8, 3200, 7000, 'legendary', {
    ...bi(), rite: true, limit: 1, kw: ['pierce'], text: 'Rite unit.\nPierce.\nArrive: Send up to 2 units your opponent controls with less ATK than this card to the grave.',
    fx: [arrive(function* (c) {
      const t = c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid));
      yield* c.toGrave(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Send up to 2 units to the grave' }));
    }, { cond: (c) => c.units(c.opp).some((u) => c.atk(u) < c.atk(c.uid)) })],
    art: ['drake', pal('ember', { c: 0xd8432f, c2: 0xffe066, a: 0xf4f8ff, wings: true, horns: true, size: 1.4 })],
  }),
  S('bi_special', 'Recipe: Chef\'s Special', 'normal', 'rare', {
    ...bi(), text: 'Rite Summon 1 Bistro Rite unit from your hand or deck, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [riteFrom(['hand', 'deck'])],
    art: ['icon', { i: 'scroll', c: 0xf4f8ff, c2: 0xd8432f, a: 0xffe066 }],
  }),
  S('bi_platter', 'Recipe: Seafood Platter', 'quick', 'common', {
    ...bi(), text: 'Rite Summon 1 Bistro Rite unit from your hand or grave, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [riteFrom(['hand', 'grave'])],
    art: ['icon', { i: 'goblet', c: 0x2f7fd8, c2: 0xf4f8ff, a: 0xffe066 }],
  }),
  S('bi_kitchen', 'Bistro Kitchen', 'terrain', 'rare', {
    ...bi(), theme: 'lava', text: 'Bistro units gain 300 ATK.\nOnce per turn (Act): Add 1 Bistro Spell from your deck to your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'bistro') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.search({ arch: 'bistro', kind: 'spell' }); }, { once: true, cond: (c) => c.deck(c.me, { arch: 'bistro', kind: 'spell' }).length > 0 }),
    ],
    art: ['icon', { i: 'flame', c: 0xd8432f, c2: 0xf4f8ff, a: 0xffe066 }],
  }),
  S('bi_menu', 'Bistro Daily Menu', 'normal', 'common', {
    ...bi(), text: 'Add 1 Bistro unit from your deck to your hand.',
    fx: [castSearch(UF('bistro'))],
    art: ['icon', { i: 'book', c: 0xf4f8ff, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  T('bi_closed', 'Kitchen Closed', 'normal', 'common', {
    ...bi(), text: 'When an opponent\'s unit declares an attack: negate the attack, then add 1 Bistro Spell from your grave to your hand.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.recover({ arch: 'bistro', kind: 'spell' }); })],
    art: ['icon', { i: 'wall', c: 0xf4f8ff, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  B('bi_master', 'Bistro Master Chef', 'ember', 'Warrior', 8, 2800, 6000, 'epic', [BI_RITE, UF('bistro')], '1 Bistro Rite unit + 1 Bistro unit', {
    ...bi(), text: 'Bond: 1 Bistro Rite unit + 1 Bistro unit.\nArrive: Add 1 Bistro Rite unit from your deck or grave to your hand.',
    fx: [arrive(function* (c) { if (c.deck(c.me, BI_RITE).length) yield* c.search(BI_RITE); else yield* c.recover(BI_RITE); }, { cond: (c) => c.deck(c.me, BI_RITE).length + c.grave(c.me, BI_RITE).length > 0 })],
    art: ['knight', pal('ember', { c: 0xf4f8ff, c2: 0xd9a03c, a: 0xd8432f, helm: 'hood', weapon: 'staff', cape: 0x8c2a1f, size: 1.3 })],
  }),
  M('bi_maitre', 'Bistro Maître d\'', 'ember', 'Warrior', 6, 2200, 4500, 'rare', stackOf('bistro'), {
    ...bi(), text: `${stackText('Bistro', 6)}\nAct (once per turn): Add 1 Bistro Spell from your grave to your hand.`,
    fx: [act(function* (c) { yield* c.recover({ arch: 'bistro', kind: 'spell' }); }, { once: true, cond: (c) => c.grave(c.me, { arch: 'bistro', kind: 'spell' }).length > 0 })],
    art: ['knight', pal('ember', { c: 0x15101f, c2: 0xd9a03c, a: 0xf4f8ff, helm: 'tricorn', cape: 0x15101f, size: 1.15 })],
  }),

  // ================================================================ OATHKIN
  U('ok_willow', 'Oathkin Willow Prince', 'stone', 'Warrior', 5, 2100, 4000, 'rare', {
    ...ok(), text: 'Arrive: Summon 1 Tier 4 or lower Oathkin unit from your hand or grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom(['hand', 'grave'], UF('oathkin', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom(['hand', 'grave'], UF('oathkin', { maxTier: 4 })) })],
    art: ['knight', pal('stone', { c: 0x4f9a3e, c2: 0xd9a03c, a: 0xffe066, helm: 'crown', weapon: 'sword', cape: 0x3b6a2a })],
  }),
  U('ok_jade', 'Oathkin Jade Blade', 'stone', 'Warrior', 4, 1900, 3000, 'common', {
    ...ok(), kw: ['pierce'], text: 'Pierce.\nArrive: Add 1 Oathkin Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('oathkin'))],
    art: ['knight', pal('stone', { c: 0x3b6a2a, c2: 0x8c2a1f, a: 0x4f9a3e, helm: 'plume', weapon: 'lance', hair: 0x15101f })],
  }),
  U('ok_thunder', 'Oathkin Thunder Spear', 'stone', 'Warrior', 4, 1800, 2800, 'common', {
    ...ok(), text: 'Quick (once per turn): When an opponent\'s unit declares an attack: destroy that unit, then this card gains 1000 ATK until the end of this turn.',
    fx: [quick('attack', function* (c) {
      const a = attacker(c);
      if (live(c, a)) yield* c.destroy(a);
      if (c.onField(c.uid)) yield* c.buff(c.uid, 1000, 0);
    })],
    art: ['knight', pal('stone', { c: 0x15101f, c2: 0x5f645e, a: 0xffe066, helm: 'horns', weapon: 'spear' })],
  }),
  U('ok_tyrant', 'Oathkin Ambitious Tyrant', 'stone', 'Warrior', 6, 2500, 5000, 'epic', {
    ...ok(), text: 'Arrive: Destroy 1 Spell or Trap card your opponent controls.\nAct (once per turn): Oathkin units you control gain 500 ATK until the end of this turn.',
    fx: [
      arrive(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppBack() }),
      act(function* (c) { yield* c.buff(c.units(c.me, { arch: 'oathkin' }), 500, 0); }, { once: true }),
    ],
    art: ['knight', pal('stone', { c: 0x2f7fd8, c2: 0x15101f, a: 0xd8432f, helm: 'crown', weapon: 'sword', cape: 0x15101f })],
  }),
  U('ok_admiral', 'Oathkin Tide Admiral', 'stone', 'Warrior', 4, 1600, 3000, 'common', {
    ...ok(), text: 'Ambush: When your opponent summons a unit, if you control an Oathkin unit: summon this card from your hand.',
    fx: [ambush('summon', function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && c.units(c.me, { arch: 'oathkin' }).length > 0 })],
    art: ['knight', pal('stone', { c: 0xd8432f, c2: 0xd9a03c, a: 0x2f7fd8, helm: 'tricorn', weapon: 'bow' })],
  }),
  U('ok_sage', 'Oathkin Sleeping Dragon Sage', 'stone', 'Mage', 3, 1000, 2500, 'rare', {
    ...ok(), text: 'Arrive: Add 1 Oathkin unit from your deck to your hand (not Oathkin Sleeping Dragon Sage). Once per turn by name.\nQuick (once per turn): When your opponent activates a Spell card: send this card to the grave; negate it.',
    fx: [
      arriveSearch(notId(UF('oathkin'), 'ok_sage')),
      quick('spell', function* (c) { yield* c.toGrave(c.uid); c.negateLink(c.eventLink()); }),
    ],
    art: ['mage', pal('stone', { c: 0xf4f8ff, c2: 0x3b6a2a, a: 0xffe066, staff: true, hat: true })],
  }),
  U('ok_steed', 'Oathkin Red Steed', 'stone', 'Beast', 3, 1400, 2000, 'common', {
    ...ok(), text: 'Act (once per turn): 1 Oathkin unit you control can attack directly this turn.',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, 0, 0, { kw: ['swift'] }); }, { once: true, target: myUnit({ filter: { arch: 'oathkin', faceUp: true } }) })],
    art: ['beast', pal('stone', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066, tail: true, ears: true })],
  }),
  S('ok_grove', 'Oathkin Peach Grove', 'terrain', 'rare', {
    ...ok(), theme: 'forest', text: 'Oathkin units gain 300 ATK.\nOnce per turn (Act): Summon 1 Tier 6 or lower Oathkin unit from your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'oathkin') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.summonFrom('hand', UF('oathkin', { maxTier: 6 })); }, { once: true, cond: (c) => c.canSummonFrom('hand', UF('oathkin', { maxTier: 6 })) }),
    ],
    art: ['icon', { i: 'flower', c: 0xffb6c8, c2: 0x4f9a3e, a: 0xffe066 }],
  }),
  S('ok_oath', 'Oath of the Peach Grove', 'normal', 'common', {
    ...ok(), text: 'Add 1 Oathkin unit from your deck to your hand.',
    fx: [castSearch(UF('oathkin'))],
    art: ['icon', { i: 'goblet', c: 0xffb6c8, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  S('ok_chronicle', 'Oathkin War Chronicle', 'cont', 'epic', {
    ...ok(), text: 'Once per turn, when an Oathkin unit is summoned to your field: draw 1 card.',
    fx: [cast(function* () {}), watch('summon', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && isA(c, c.extra.uid, 'oathkin') })],
    art: ['icon', { i: 'book', c: 0xd9a03c, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  T('ok_fire', 'Oathkin Red Cliff Fire', 'normal', 'rare', {
    ...ok(), text: 'If you control 2 or more Oathkin units: destroy up to 2 units your opponent controls.',
    fx: [cast(function* (c) {
      const t = c.units(c.opp);
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Destroy up to 2 units' }));
    }, { cond: (c) => c.units(c.me, { arch: 'oathkin' }).length >= 2 && c.units(c.opp).length > 0 })],
    art: ['icon', { i: 'flame', c: 0xd8432f, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  B('ok_emperor', 'Oathkin Three Realms Emperor', 'stone', 'Warrior', 10, 3500, 7500, 'legendary', [UF('oathkin'), UF('oathkin'), UF('oathkin')], '3 Oathkin units', {
    ...ok(), limit: 1, kw: ['ward'], text: 'Bond: 3 Oathkin units.\nWard.\nArrive: Destroy up to 3 cards your opponent controls.',
    fx: [arrive(function* (c) {
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: Math.min(3, t.length), min: 1, ai: 'high', prompt: 'Destroy up to 3 cards' }));
    }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['knight', pal('stone', { c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066, helm: 'crown', weapon: 'sword', cape: 0x8c2a1f, size: 1.5 })],
  }),
  B('ok_brothers', 'Oathkin Sworn Brothers', 'stone', 'Warrior', 7, 2700, 5500, 'epic', [UF('oathkin'), UF('oathkin')], '2 Oathkin units', {
    ...ok(), text: 'Bond: 2 Oathkin units.\nAct (once per turn): Summon 1 Oathkin unit from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', UF('oathkin')); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('oathkin')) })],
    art: ['knight', pal('stone', { c: 0x4f9a3e, c2: 0x8c2a1f, a: 0xffe066, helm: 'plume', weapon: 'lance', shield: true, size: 1.3 })],
  }),
  M('ok_rider', 'Oathkin Red Steed Rider', 'stone', 'Warrior', 7, 2600, 5000, 'rare', stackOf('oathkin'), {
    ...ok(), kw: ['swift'], text: `${stackText('Oathkin', 7)}\nSwift.\nWhen this card deals battle damage: draw 1 card.`,
    fx: [hit(function* (c) { yield* c.draw(1); })],
    art: ['knight', pal('stone', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066, helm: 'plume', weapon: 'lance', cape: 0x8c2a1f, size: 1.25 })],
  }),

  // ================================================================ DINOBRAWLERS
  U('db_pankrator', 'Dinobrawler Pankrator', 'stone', 'Dinosaur', 4, 1800, 3000, 'rare', {
    ...db(), text: `${COMEBACK}\nWhen this card destroys a unit by battle: destroy 1 Spell or Trap card your opponent controls.`,
    fx: [comeback(), kill(function* (c) { const [t] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' }); if (t != null) yield* c.destroy(t); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['lizard', pal('stone', { c: 0x8c2a1f, c2: 0xd9a03c, a: 0xffe066, size: 1.1 })],
  }),
  U('db_capoeira', 'Dinobrawler Capoeiraptor', 'stone', 'Dinosaur', 4, 1600, 3200, 'common', {
    ...db(), text: `${COMEBACK}\nArrive: Add 1 Dinobrawler Spell or Trap from your deck to your hand. Once per turn by name.`,
    fx: [comeback(), arriveSearch(ST('dinobrawl'))],
    art: ['lizard', pal('stone', { c: 0x4f9a3e, c2: 0xd9a03c, a: 0xd8432f })],
  }),
  U('db_ankylo', 'Dinobrawler Ankylo Grappler', 'stone', 'Dinosaur', 4, 1300, 4500, 'common', {
    ...db(), kw: ['guard'], text: 'Guard.\nFall: Summon 1 Tier 4 or lower Dinobrawler unit from your deck (not Dinobrawler Ankylo Grappler). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', notId(UF('dinobrawl', { maxTier: 4 }), 'db_ankylo')); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', notId(UF('dinobrawl', { maxTier: 4 }), 'db_ankylo')) })],
    art: ['lizard', pal('stone', { c: 0x5f645e, c2: 0x8f6a4a, a: 0xffb259, size: 1.15 })],
  }),
  U('db_valeon', 'Dinobrawler Valeon', 'stone', 'Dinosaur', 4, 1900, 2600, 'common', {
    ...db(), kw: ['pierce'], text: `${COMEBACK}\nPierce.`,
    fx: [comeback()],
    art: ['lizard', pal('stone', { c: 0x2f7fd8, c2: 0xd9a03c, a: 0xd8432f })],
  }),
  U('db_kid', 'Dinobrawler Coelo Kid', 'stone', 'Dinosaur', 2, 800, 1500, 'common', {
    ...db(), text: 'Arrive: Add 1 Dinobrawler unit from your deck to your hand (not Dinobrawler Coelo Kid). Once per turn by name.',
    fx: [arriveSearch(notId(UF('dinobrawl'), 'db_kid'))],
    art: ['lizard', pal('stone', { c: 0xd9a03c, c2: 0x4f9a3e, a: 0xffe066, size: 0.7 })],
  }),
  U('db_heavyrex', 'Dinobrawler Heavyweight Rex', 'stone', 'Dinosaur', 7, 2900, 5500, 'epic', {
    ...db(), text: 'Hand Act: If your opponent controls more units than you, summon this card.\nWhen this card destroys a unit by battle: it gains 500 ATK.',
    fx: [handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && outnumbered(c) }), kill(function* (c) { yield* c.buff(c.uid, 500, 0, { perm: true }); })],
    art: ['lizard', pal('stone', { c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066, size: 1.4 })],
  }),
  S('db_ring', 'Dinobrawler Ring', 'terrain', 'rare', {
    ...db(), theme: 'arena', text: 'Dinobrawler units gain 300 ATK.\nOnce per turn (Act): If your opponent controls more units than you, summon 1 Dinobrawler unit from your grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'dinobrawl') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.summonFrom('grave', UF('dinobrawl')); }, { once: true, cond: (c) => outnumbered(c) && c.canSummonFrom('grave', UF('dinobrawl')) }),
    ],
    art: ['icon', { i: 'arena', c: 0xd8432f, c2: 0xd9a03c, a: 0xffe066 }],
  }),
  S('db_rumble', 'Dinobrawler Royal Rumble', 'normal', 'common', {
    ...db(), text: 'Add 1 Dinobrawler unit from your deck to your hand. If your opponent controls more units than you, summon it instead.',
    fx: [cast(function* (c) { if (outnumbered(c) && c.canSummonFrom('deck', UF('dinobrawl'))) yield* c.summonFrom('deck', UF('dinobrawl')); else yield* c.search(UF('dinobrawl')); }, { cond: (c) => c.deck(c.me, UF('dinobrawl')).length > 0 })],
    art: ['icon', { i: 'bolt', c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('db_slam', 'Dinobrawler Combo Slam', 'quick', 'common', {
    ...db(), text: '1 Dinobrawler unit you control gains 800 ATK and Pierce until the end of this turn.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, 800, 0, { kw: ['pierce'] }); }, { target: myUnit({ filter: { arch: 'dinobrawl', faceUp: true } }) })],
    art: ['icon', { i: 'hammer', c: 0x8f958c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  T('db_chokeslam', 'Dinobrawler Chokeslam', 'normal', 'rare', {
    ...db(), text: 'When an opponent\'s unit declares an attack: destroy the attacking unit. Then, if your opponent controls more units than you, summon 1 Dinobrawler unit from your hand or grave.',
    fx: [onAttack(function* (c, a) {
      yield* c.destroy(a);
      if (c.units(c.opp).length > c.units(c.me).length && c.canSummonFrom(['hand', 'grave'], UF('dinobrawl'))) yield* c.summonFrom(['hand', 'grave'], UF('dinobrawl'));
    })],
    art: ['icon', { i: 'quake', c: 0x8f6a4a, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  B('db_king', 'Dinobrawler King Rex', 'stone', 'Dinosaur', 9, 3500, 7000, 'legendary', [UF('dinobrawl'), UF('dinobrawl')], '2 Dinobrawler units', {
    ...db(), limit: 1, kw: ['twin'], text: 'Bond: 2 Dinobrawler units.\nTwin.\nWhen this card destroys a unit by battle: your opponent takes 1000 damage.',
    fx: [kill(function* (c) { yield* c.damage(c.opp, 1000); })],
    art: ['lizard', pal('stone', { c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066, size: 1.6 })],
  }),
  B('db_tagteam', 'Dinobrawler Tag Team', 'stone', 'Dinosaur', 6, 2400, 5000, 'epic', [UF('dinobrawl'), UF('dinobrawl')], '2 Dinobrawler units', {
    ...db(), text: 'Bond: 2 Dinobrawler units.\nAct (once per turn): Summon 1 Dinobrawler unit from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', UF('dinobrawl')); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('dinobrawl')) })],
    art: ['lizard', pal('stone', { c: 0x2f7fd8, c2: 0xd8432f, a: 0xffe066, size: 1.3 })],
  }),
  M('db_champion', 'Dinobrawler Champion Belt', 'stone', 'Dinosaur', 8, 3000, 6000, 'rare', stackOf('dinobrawl'), {
    ...db(), text: `${stackText('Dinobrawler', 8)}\nArrive: Destroy 1 unit your opponent controls with less ATK than this card.`,
    fx: [arrive(function* (c) {
      const t = c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid));
      const [u] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit with less ATK' });
      if (u != null) yield* c.destroy(u);
    }, { cond: (c) => c.units(c.opp).some((u) => c.atk(u) < c.atk(c.uid)) })],
    art: ['lizard', pal('stone', { c: 0xd9a03c, c2: 0x15101f, a: 0xffe066, size: 1.4 })],
  }),

  // ================================================================ MORPHOSAURS
  U('mp_diplo', 'Morphosaur Diplosaur', 'umbra', 'Dinosaur', 4, 1500, 3000, 'common', {
    ...mp(), text: 'Arrive: Set 1 Morphosaur Trap from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'morphosaur' }); }, { nameOnce: true, cond: (c) => backSlot(c) && c.deck(c.me, { arch: 'morphosaur', kind: 'trap' }).length > 0 })],
    art: ['lizard', pal('umbra', { c: 0x2b2f3a, c2: 0x8f958c, a: 0xff4fd8, size: 1.1 })],
  }),
  U('mp_stealth', 'Morphosaur Stealthback', 'umbra', 'Dinosaur', 4, 1600, 3500, 'rare', {
    ...mp(), text: 'While your LP are 2000 or less, Morphosaur units you control cannot be destroyed by battle.',
    fx: [aura((s, src, t) => (mineUp(src, t) && isArch(t, 'morphosaur') && lowLp(s, src.side) ? { battleSafe: true } : null))],
    art: ['lizard', pal('umbra', { c: 0x15101f, c2: 0x5a3d8f, a: 0x9ff7ff })],
  }),
  U('mp_bonecrest', 'Morphosaur Bonecrest', 'umbra', 'Dinosaur', 3, 1000, 2500, 'common', {
    ...mp(), text: 'Fall: You gain 1000 LP, then summon 1 Tier 4 or lower Morphosaur unit from your deck (not Morphosaur Bonecrest). Once per turn by name.',
    fx: [fall(function* (c) {
      yield* c.heal(c.me, 1000);
      if (c.canSummonFrom('deck', notId(UF('morphosaur', { maxTier: 4 }), 'mp_bonecrest'))) yield* c.summonFrom('deck', notId(UF('morphosaur', { maxTier: 4 }), 'mp_bonecrest'));
    }, { nameOnce: true })],
    art: ['lizard', pal('umbra', { c: 0xe9e4d4, c2: 0x2b2f3a, a: 0xff4fd8, size: 0.9 })],
  }),
  U('mp_kentro', 'Morphosaur Kentro', 'umbra', 'Dinosaur', 4, 1800, 2800, 'common', {
    ...mp(), text: 'Echo: Pay half your LP; summon this card from your grave. Once per turn by name.',
    fx: [echo(function* (c) { yield* halfLp(c); yield* c.summon(c.uid); }, { nameOnce: true, cond: canSelf })],
    art: ['lizard', pal('umbra', { c: 0x5a3d8f, c2: 0x8f958c, a: 0xff4fd8 })],
  }),
  U('mp_seeker', 'Morphosaur Fossil Seeker', 'umbra', 'Dinosaur', 2, 800, 1500, 'common', {
    ...mp(), text: 'Arrive: Add 1 Morphosaur unit from your deck to your hand (not Morphosaur Fossil Seeker). Once per turn by name.',
    fx: [arriveSearch(notId(UF('morphosaur'), 'mp_seeker'))],
    art: ['lizard', pal('umbra', { c: 0x8f958c, c2: 0x2b2f3a, a: 0x9ff7ff, size: 0.7 })],
  }),
  S('mp_tarpits', 'Morphosaur Tar Pits', 'terrain', 'rare', {
    ...mp(), theme: 'void', text: 'Morphosaur units gain 300 ATK. While their controller\'s LP are 2000 or less, they gain 700 more.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'morphosaur') ? { atk: lowLp(s, t.side) ? 1000 : 300 } : null))],
    art: ['icon', { i: 'pit', c: 0x2b2f3a, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),
  T('mp_domain', 'Morphosaur Domain', 'normal', 'rare', {
    ...mp(), text: 'Pay half your LP; Bond Summon 1 Morphosaur Forge unit, using units from your hand or field as materials.',
    fx: [cast(function* (c) { yield* halfLp(c); yield* c.bondUsing(mpPool(c), { arch: 'morphosaur' }); }, { cond: (c) => c.free(c.me) > 0 && c.canBondUsing(mpPool(c), { arch: 'morphosaur' }) })],
    art: ['icon', { i: 'portal', c: 0x5a3d8f, c2: 0x2b2f3a, a: 0xff4fd8 }],
  }),
  T('mp_frenzy', 'Morphosaur Frenzy', 'cont', 'epic', {
    ...mp(), text: 'Act (once per turn): Pay half your LP; Bond Summon 1 Morphosaur Forge unit, using units from your hand or field as materials.',
    fx: [cast(function* () {}), act(function* (c) { yield* halfLp(c); yield* c.bondUsing(mpPool(c), { arch: 'morphosaur' }); }, { once: true, cond: (c) => c.free(c.me) > 0 && c.canBondUsing(mpPool(c), { arch: 'morphosaur' }) })],
    art: ['icon', { i: 'fang', c: 0x5a3d8f, c2: 0x15101f, a: 0xff4fd8 }],
  }),
  T('mp_alarm', 'Morphosaur Alarm', 'normal', 'common', {
    ...mp(), text: 'Pay half your LP; summon 1 Tier 4 or lower Morphosaur unit from your deck.',
    fx: [cast(function* (c) { yield* halfLp(c); yield* c.summonFrom('deck', UF('morphosaur', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('morphosaur', { maxTier: 4 })) })],
    art: ['icon', { i: 'horn', c: 0x8f958c, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),
  T('mp_fossilize', 'Morphosaur Fossilize', 'normal', 'rare', {
    ...mp(), text: 'When your opponent activates a card or effect: pay half your LP; negate it.',
    fx: [cast(function* (c) { yield* halfLp(c); c.negateLink(c.eventLink()); }, { when: 'activate', cond: (c) => c.lp(c.me) > 1 })],
    art: ['icon', { i: 'rocks', c: 0xe9e4d4, c2: 0x8f958c, a: 0xff4fd8 }],
  }),
  B('mp_rexterminus', 'Morphosaur Rexterminus', 'umbra', 'Dinosaur', 10, 3500, 7500, 'legendary', [UF('morphosaur'), UF('morphosaur')], '2 Morphosaur units', {
    ...mp(), limit: 1, kw: ['ward'], text: 'Bond: 2 Morphosaur units.\nWard.\nWhile your LP are 2000 or less, units your opponent controls lose 1500 ATK.',
    fx: [aura((s, src, t) => (theirsUp(src, t) && lowLp(s, src.side) ? { atk: -1500 } : null))],
    art: ['lizard', pal('umbra', { c: 0x15101f, c2: 0x5a3d8f, a: 0xff4fd8, size: 1.6 })],
  }),
  B('mp_therizia', 'Morphosaur Therizia', 'umbra', 'Dinosaur', 8, 2800, 6000, 'epic', [UF('morphosaur'), { kind: 'unit', kin: 'Dinosaur' }], '1 Morphosaur unit + 1 Dinosaur', {
    ...mp(), text: 'Bond: 1 Morphosaur unit + 1 Dinosaur.\nAct (once per turn): Pay 1000 LP; destroy 1 card on the field.',
    fx: [act(function* (c) { yield* c.payLp(1000); if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { once: true, target: { side: 'any', zone: 'field' }, cond: (c) => c.lp(c.me) > 1000 })],
    art: ['lizard', pal('umbra', { c: 0x2b2f3a, c2: 0x9ff7ff, a: 0xff4fd8, size: 1.35 })],
  }),
  B('mp_kentregalis', 'Morphosaur Kentregalis', 'umbra', 'Dinosaur', 8, 2700, 6000, 'epic', [UF('morphosaur'), UF('morphosaur')], '2 Morphosaur units', {
    ...mp(), text: 'Bond: 2 Morphosaur units.\nArrive: Set 1 Morphosaur Trap from your grave. It can be used this turn.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'grave', { arch: 'morphosaur' }, true); }, { cond: (c) => backSlot(c) && c.grave(c.me, { arch: 'morphosaur', kind: 'trap' }).length > 0 })],
    art: ['lizard', pal('umbra', { c: 0x5a3d8f, c2: 0xe9e4d4, a: 0xff4fd8, size: 1.35 })],
  }),

  // ================================================================ WAYFARERS
  U('wf_token', 'Wayfarer', 'aether', 'Fairy', 4, 2000, 4000, 'common', {
    ...wf(), collectible: false, token: true, text: 'A Wayfarer token.',
    art: ['knight', pal('aether', { c: 0xb98c5a, c2: 0x3b6a2a, a: 0xffe066, helm: 'hood', weapon: 'sword', cape: 0x3b6a2a })],
  }),
  S('wf_oath', 'Wayfarer\'s Oath', 'normal', 'common', {
    ...wf(), text: 'Summon 1 Wayfarer token (Tier 4, 2000 ATK / 4000 HP). If you already control one, add 1 card that mentions Wayfarer from your deck to your hand instead.',
    fx: [cast(function* (c) { if (hasWay(c)) yield* c.search(MENTIONS_WAY); else yield* c.token('wf_token'); }, { cond: (c) => (hasWay(c) ? c.deck(c.me, MENTIONS_WAY).length > 0 : c.free(c.me) > 0) })],
    art: ['icon', { i: 'map', c: 0xd9a03c, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  S('wf_fate', 'Wayfarer\'s Fate', 'cont', 'rare', {
    ...wf(), text: 'Wayfarer tokens you control gain 1000 ATK.\nOnce per turn (Act): Send 1 card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (mineUp(src, t) && t.id === 'wf_token' ? { atk: 1000 } : null)),
      act(function* (c) { if (yield* sendFromHand(c, null, 'Send 1 card to the grave')) yield* c.draw(1); }, { once: true, cond: (c) => c.hand(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0x3b6a2a, a: 0xd9a03c }],
  }),
  U('wf_tidedragon', 'Wayfarer\'s Tide Dragon', 'aether', 'Dragon', 8, 2800, 6000, 'epic', {
    ...wf(), text: `${TRAVEL}\nArrive: Return 1 card your opponent controls to the hand. Once per turn by name.`,
    fx: [travelWith(), arrive(function* (c) { if (c.target != null) yield* c.bounce(c.target); }, { nameOnce: true, target: oppField() })],
    art: ['drake', pal('tide', { c: 0x2f7fd8, c2: 0x9ff7ff, a: 0xffe066, wings: true, neck: 2, size: 1.3 })],
  }),
  U('wf_gryphon', 'Wayfarer\'s Gryphon Rider', 'aether', 'Bird', 6, 2400, 4500, 'rare', {
    ...wf(), text: `${TRAVEL}\nQuick (once per turn): When your opponent activates a card or effect: return this card to your hand; negate it.`,
    fx: [travelWith(), quick('activate', function* (c) { yield* c.bounce(c.uid); c.negateLink(c.eventLink()); })],
    art: ['bird', pal('aether', { c: 0xd9a03c, c2: 0xf4f8ff, a: 0x2f7fd8, kind: 'gryphon', crest: true })],
  }),
  U('wf_wyrm', 'Wayfarer\'s Ancient Wyrm', 'aether', 'Wyrm', 7, 2600, 5000, 'rare', {
    ...wf(), text: `${TRAVEL}\nFlash: When your opponent summons a unit, if you control a Wayfarer token: send this card from your hand to the grave; return that unit to the hand.`,
    fx: [travelWith(), flash('summon', function* (c) { const u = c.event && c.event.uid; yield* c.toGrave(c.uid); if (live(c, u)) yield* c.bounce(u); }, { cond: hasWay })],
    art: ['serpent', pal('aether', { c: 0x4f9a3e, c2: 0xd9a03c, a: 0xffe066, size: 1.2 })],
  }),
  U('wf_guide', 'Wayfarer\'s Guide', 'aether', 'Fairy', 2, 600, 1500, 'common', {
    ...wf(), text: 'Arrive: Add 1 Wayfarer\'s Oath from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ fn: (s, u, card, d) => d.id === 'wf_oath' })],
    art: ['spirit', pal('aether', { c: 0xffe066, c2: 0x3b6a2a, a: 0xffffff })],
  }),
  U('wf_squire', 'Wayfarer\'s Squire', 'aether', 'Warrior', 3, 1200, 2000, 'common', {
    ...wf(), text: 'Fall: Add 1 card that mentions Wayfarer from your deck to your hand. Once per turn by name.',
    fx: [fallSearch(MENTIONS_WAY)],
    art: ['knight', pal('aether', { c: 0xb98c5a, c2: 0x8f958c, a: 0xffe066, helm: 'bandana', weapon: 'spear', size: 0.85 })],
  }),
  S('wf_blade', 'Wayfarer\'s Blade', 'equip', 'common', {
    ...wf(), text: 'Equip to a unit you control. It gains 800 ATK. If it is a Wayfarer token, it also gains Pierce.',
    fx: equipFx((s, src, t) => (t.id === 'wf_token' ? { atk: 800, kw: ['pierce'] } : { atk: 800 })),
    art: ['icon', { i: 'sword', c: 0xc9c3b5, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  S('wf_inn', 'Wayfarer\'s Inn', 'terrain', 'rare', {
    ...wf(), theme: 'forest', text: 'Wayfarer tokens cannot be destroyed by card effects.\nOnce per turn (Act): If you control no Wayfarer token, summon 1 Wayfarer token.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && t.id === 'wf_token' ? { effectSafe: true } : null)),
      act(function* (c) { yield* c.token('wf_token'); }, { once: true, cond: (c) => !hasWay(c) && c.free(c.me) > 0 }),
    ],
    art: ['icon', { i: 'lantern', c: 0xd9a03c, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  T('wf_stand', 'Wayfarer\'s Last Stand', 'normal', 'rare', {
    ...wf(), text: 'If you control a Wayfarer token: destroy 1 card your opponent controls.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppField(), cond: hasWay })],
    art: ['icon', { i: 'shield', c: 0xd9a03c, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  B('wf_hero', 'Wayfarer Hero Ascendant', 'aether', 'Warrior', 9, 3200, 7000, 'legendary', [WAY, { kind: 'unit' }], '1 Wayfarer token + 1 unit', {
    ...wf(), limit: 1, kw: ['ward'], text: 'Bond: 1 Wayfarer token + 1 unit.\nWard.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['knight', pal('aether', { c: 0xd9a03c, c2: 0xf4f8ff, a: 0xffe066, helm: 'crown', weapon: 'sword', cape: 0x2f7fd8, wings: true, size: 1.4 })],
  }),
  M('wf_spellsword', 'Wayfarer Spellsword', 'aether', 'Warrior', 6, 2200, 4500, 'rare', stackOf('wayfarer'), {
    ...wf(), text: `${stackText('Wayfarer', 6)}\nArrive: Summon 1 Wayfarer token.`,
    fx: [arrive(function* (c) { yield* c.token('wf_token'); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['knight', pal('aether', { c: 0x5a3d8f, c2: 0xd9a03c, a: 0x9ff7ff, helm: 'hood', weapon: 'sword', cape: 0x5a3d8f, size: 1.2 })],
  }),

  // ================================================================ VERDICT CHOIR
  U('vc_herald', 'Verdict Herald', 'lumen', 'Fairy', 4, 1600, 3000, 'common', {
    ...vc(), text: 'Arrive: Add 1 Verdict Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'verdict', kind: 'trap' })],
    art: ['knight', pal('lumen', { c: 0xf4f8ff, c2: 0xd9a03c, a: 0x4f9fff, helm: 'halo', wings: true, weapon: 'staff' })],
  }),
  U('vc_scribe', 'Verdict Scribe', 'lumen', 'Fairy', 3, 1000, 2500, 'common', {
    ...vc(), text: 'Once per turn, when you activate a Counter Trap: summon 1 Tier 4 or lower Verdict unit from your deck.',
    fx: [watch('activate', function* (c) { yield* c.summonFrom('deck', UF('verdict', { maxTier: 4 })); }, { once: true, cond: (c) => myCounter(c) && c.canSummonFrom('deck', UF('verdict', { maxTier: 4 })) })],
    art: ['mage', pal('lumen', { c: 0xf4f8ff, c2: 0x4f9fff, a: 0xffe066, staff: true, hat: true })],
  }),
  U('vc_sentinel', 'Verdict Sentinel', 'lumen', 'Fairy', 4, 1800, 3000, 'rare', {
    ...vc(), quickTraps: (s, src, { p, d }) => p === src.side && !!d && !!d.counter,
    text: 'Your Counter Traps can be used the turn they are set.',
    art: ['knight', pal('lumen', { c: 0xf4f8ff, c2: 0x5f645e, a: 0x4f9fff, helm: 'halo', shield: true, wings: true })],
  }),
  U('vc_bailiff', 'Verdict Bailiff', 'lumen', 'Fairy', 4, 1500, 3000, 'rare', {
    ...vc(), text: 'Act (once per turn): Set 1 Verdict Counter Trap from your deck.',
    fx: [act(function* (c) { yield* setTrap(c, 'deck', COUNTER); }, { once: true, cond: (c) => backSlot(c) && c.deck(c.me, COUNTER).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xe9e4d4, c2: 0x2f7fd8, a: 0xffe066, helm: 'halo', weapon: 'hammer', wings: true })],
  }),
  U('vc_judge', 'Verdict High Judge', 'lumen', 'Fairy', 7, 2700, 5500, 'epic', {
    ...vc(), offer: archOffer('verdict'), text: 'If you control a Verdict unit, this needs only 1 offering.\nArrive: Set 1 Verdict Counter Trap from your deck. It can be used this turn. Once per turn by name.\nOnce per turn, when you activate a Counter Trap: draw 1 card.',
    fx: [
      arrive(function* (c) { yield* setTrap(c, 'deck', COUNTER, true); }, { nameOnce: true, cond: (c) => backSlot(c) && c.deck(c.me, COUNTER).length > 0 }),
      watch('activate', function* (c) { yield* c.draw(1); }, { once: true, cond: myCounter }),
    ],
    art: ['mage', pal('lumen', { c: 0xf4f8ff, c2: 0x15101f, a: 0xffe066, staff: true, hat: true, size: 1.2 })],
  }),
  T('vc_ruling', 'Verdict: Solemn Ruling', 'normal', 'rare', {
    ...vc(), counter: true, text: 'Counter Trap.\nWhen your opponent activates a Spell or Trap card: negate it, then draw 1 card. If you control no Verdict unit, pay 1000 LP to activate this.',
    fx: [cast(function* (c) {
      if (!c.units(c.me, { arch: 'verdict' }).length) yield* c.payLp(1000);
      c.negateLink(c.eventLink());
      yield* c.draw(1);
    }, { when: 'activate', cond: (c) => isSpellTrap(c) && (c.units(c.me, { arch: 'verdict' }).length > 0 || c.lp(c.me) > 1000) })],
    art: ['icon', { i: 'scale', c: 0xffe066, c2: 0x4f9fff, a: 0xf4f8ff }],
  }),
  T('vc_warning', 'Verdict: Stern Warning', 'normal', 'rare', {
    ...vc(), counter: true, text: 'Counter Trap.\nWhen your opponent summons a unit: pay 1000 LP; destroy it.',
    fx: [{ ...onSummon(function* (c, u) { yield* c.destroy(u); }, (c) => c.lp(c.me) > 1000), cost: { lp: 1000 } }],
    art: ['icon', { i: 'seal', c: 0xd8432f, c2: 0xf4f8ff, a: 0xffe066 }],
  }),
  T('vc_strike', 'Verdict: Swift Strike', 'normal', 'common', {
    ...vc(), counter: true, text: 'Counter Trap.\nWhen your opponent activates a unit effect: send 1 card from your hand to the grave; negate it.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'effect', cost: { discard: 1 } })],
    art: ['icon', { i: 'bolt', c: 0xf4f8ff, c2: 0x4f9fff, a: 0xffe066 }],
  }),
  T('vc_seal', 'Verdict: Divine Seal', 'normal', 'epic', {
    ...vc(), counter: true, text: 'Counter Trap.\nWhen your opponent activates a card or effect, if you control a Verdict unit: negate it.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'activate', cond: (c) => c.units(c.me, { arch: 'verdict' }).length > 0 })],
    art: ['icon', { i: 'crown', c: 0xffe066, c2: 0xf4f8ff, a: 0x4f9fff }],
  }),
  T('vc_exile', 'Verdict: Exile Decree', 'normal', 'common', {
    ...vc(), counter: true, text: 'Counter Trap.\nWhen your opponent activates a Spell card: negate it, and banish it.',
    fx: [cast(function* (c) { const l = c.eventLink(); c.negateLink(l); if (l && c.s.cards[l.uid] && c.canBanish(l.uid)) yield* c.banish(l.uid); }, { when: 'spell' })],
    art: ['icon', { i: 'scroll', c: 0xf4f8ff, c2: 0xd8432f, a: 0xffe066 }],
  }),
  S('vc_court', 'Verdict Courtroom', 'terrain', 'rare', {
    ...vc(), theme: 'temple', text: 'Verdict units gain 300 ATK.\nEach time you activate a Counter Trap: you gain 500 LP.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'verdict') ? { atk: 300 } : null)), watch('activate', function* (c) { yield* c.heal(c.me, 500); }, { cond: myCounter })],
    art: ['icon', { i: 'temple', c: 0xf4f8ff, c2: 0xffe066, a: 0x4f9fff }],
  }),
  S('vc_call', 'Summons of the Verdict', 'normal', 'common', {
    ...vc(), text: 'Add 1 Verdict unit from your deck to your hand.',
    fx: [castSearch(UF('verdict'))],
    art: ['icon', { i: 'feather', c: 0xf4f8ff, c2: 0x4f9fff, a: 0xffe066 }],
  }),
  B('vc_archangel', 'Verdict Archangel', 'lumen', 'Fairy', 10, 3300, 7000, 'legendary', [UF('verdict'), UF('verdict')], '2 Verdict units', {
    ...vc(), limit: 1, text: 'Bond: 2 Verdict units.\nOnce per turn, when you activate a Counter Trap: destroy 1 card your opponent controls.',
    fx: [watch('activate', function* (c) {
      const [t] = yield* c.choose([...c.units(c.opp), ...c.backs(c.opp)], { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' });
      if (t != null) yield* c.destroy(t);
    }, { once: true, cond: (c) => myCounter(c) && c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xf4f8ff, c2: 0xffe066, a: 0x4f9fff, helm: 'halo', wings: true, weapon: 'sword', cape: 0xffe066, size: 1.5 })],
  }),
  M('vc_choir', 'Verdict Seraph Choir', 'lumen', 'Fairy', 8, 2800, 6000, 'epic', stackOf('verdict'), {
    ...vc(), text: `${stackText('Verdict', 8)}\nAct (once per turn): Set 1 Verdict Counter Trap from your deck. It can be used this turn.`,
    fx: [act(function* (c) { yield* setTrap(c, 'deck', COUNTER, true); }, { once: true, cond: (c) => backSlot(c) && c.deck(c.me, COUNTER).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xf4f8ff, c2: 0x4f9fff, a: 0xffe066, size: 1.3 })],
  }),
  B('vc_bench', 'Verdict Grand Bench', 'lumen', 'Fairy', 6, 2300, 5000, 'rare', [UF('verdict'), { kind: 'unit', kin: 'Fairy' }], '1 Verdict unit + 1 Fairy', {
    ...vc(), text: 'Bond: 1 Verdict unit + 1 Fairy.\nArrive: Add 1 Verdict Counter Trap from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover(COUNTER); }, { cond: (c) => c.grave(c.me, COUNTER).length > 0 })],
    art: ['golem', pal('lumen', { c: 0xf4f8ff, c2: 0xd9a03c, a: 0x4f9fff, windows: true })],
  }),

  // ================================================================ EXALTED: steel angels
  U('ex_lotus', 'Exalted Lotus Dancer', 'lumen', 'Fairy', 6, 2400, 5000, 'rare', {
    ...ex(), rite: true, text: 'Rite unit.\nArrive: Add 1 Rite Spell from your deck or grave to your hand.',
    fx: [arrive(function* (c) {
      const f = { kind: 'spell', fn: (s, u, card, d) => /Rite Summon/.test(d.text || '') };
      if (c.deck(c.me, f).length) yield* c.search(f); else yield* c.recover(f);
    }, { cond: (c) => [...c.deck(c.me), ...c.grave(c.me)].some((u) => c.d(u).kind === 'spell' && /Rite Summon/.test(c.d(u).text || '')) })],
    art: ['knight', pal('lumen', { c: 0xc9c3b5, c2: 0xff86dd, a: 0xffe066, helm: 'halo', wings: true, weapon: 'staff' })],
  }),
  U('ex_thousand', 'Exalted Thousand-Arm Angel', 'lumen', 'Fairy', 8, 3000, 6500, 'epic', {
    ...ex(), rite: true, kw: ['pierce'], text: 'Rite unit.\nPierce.\nArrive: Your opponent sends 1 unit they control to the grave (their choice).',
    fx: [arrive(theyOffer, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xc9c3b5, c2: 0xd9a03c, a: 0xff4fd8, helm: 'halo', wings: true, weapon: 'lance', size: 1.3 })],
  }),
  U('ex_novice', 'Exalted Steel Novice', 'lumen', 'Machine', 3, 1000, 2500, 'common', {
    ...ex(), text: 'Echo: Banish this card from your grave; add 1 Rite Spell from your grave to your hand. Once per turn by name.',
    fx: [echo(function* (c) { yield* c.banish(c.uid); yield* c.recover({ kind: 'spell', fn: (s, u, card, d) => /Rite Summon/.test(d.text || '') }); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.grave(c.me, { kind: 'spell', fn: (s, u, card, d) => /Rite Summon/.test(d.text || '') }).length > 0 })],
    art: ['bot', pal('lumen', { c: 0xc9c3b5, c2: 0xff86dd, a: 0xffe066, type: 'drone', size: 0.8 })],
  }),
  S('ex_steelrite', 'Rite of Winged Steel', 'normal', 'rare', {
    ...ex(), text: 'Rite Summon 1 Rite unit from your hand or grave, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({}, { from: ['hand', 'grave'] }); }, { cond: (c) => c.canRite({}, { from: ['hand', 'grave'] }) })],
    art: ['icon', { i: 'feather', c: 0xc9c3b5, c2: 0xff86dd, a: 0xffe066 }],
  }),

  // ================================================================ CODEWEAVE: chrome wyrms
  U('cw_chrome', 'Codeweave Chrome Wyrm', 'volt', 'Machine', 5, 2100, 4000, 'rare', {
    ...cw(), text: 'Hand Act: If you control a Machine, summon this card. Once per turn by name.\nArrive: Summon 1 Tier 4 or lower Machine from your grave. Once per turn by name.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, MACHINE).length > 0 }),
      arrive(function* (c) { yield* c.summonFrom('grave', { ...MACHINE, maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { ...MACHINE, maxTier: 4, mono: false }) }),
    ],
    art: ['drake', pal('volt', { c: 0xc9c3b5, c2: 0x7cf0ff, a: 0xffe066, armor: true, wings: true })],
  }),
  S('cw_emergency', 'Codeweave Emergency Boot', 'normal', 'common', {
    ...cw(), text: 'Add 1 Cyber Core Dragon or 1 Codeweave Machine unit from your deck to your hand.',
    fx: [castSearch({ kind: 'unit', mono: false, fn: (s, u, card, d) => d.id === 'cw_core' || (d.arch === 'codeweave' && d.kin === 'Machine') })],
    art: ['icon', { i: 'plug', c: 0x7cf0ff, c2: 0x2b2f3a, a: 0xffe066 }],
  }),
  S('cw_overdrive', 'Codeweave Overdrive Bond', 'normal', 'rare', {
    ...cw(), text: 'Bond Summon 1 Machine Forge unit, using units from your hand or field as materials. It gains 1000 ATK until the end of this turn.',
    fx: [cast(function* (c) {
      const pool = [...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })];
      const before = new Set(c.units(c.me));
      if (yield* c.bondUsing(pool, { kin: 'Machine' })) yield* c.buff(c.units(c.me).filter((u) => !before.has(u)), 1000, 0);
    }, { cond: (c) => c.free(c.me) > 0 && c.canBondUsing([...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })], { kin: 'Machine' }) })],
    art: ['icon', { i: 'battery', c: 0x7cf0ff, c2: 0xd8432f, a: 0xffe066 }],
  }),
  B('cw_hydra', 'Codeweave Hydra Engine', 'volt', 'Machine', 8, 2800, 5500, 'epic', [isId('cw_core'), MACHINE], 'Cyber Core Dragon + 1 Machine', {
    ...cw(), kw: ['twin'], text: 'Bond: Cyber Core Dragon + 1 Machine.\nTwin.\nGains 500 ATK for each Machine in your grave.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 500 * s.players[src.side].grave.filter((u) => CARDS[s.cards[u].id].kin === 'Machine').length } : null))],
    art: ['drake', pal('volt', { c: 0xc9c3b5, c2: 0x2b2f3a, a: 0x7cf0ff, armor: true, neck: 3, wings: true, size: 1.4 })],
  }),

  // ================================================================ GEARWRIGHT: relic gears
  U('gw_relicgolem', 'Relic Gear Golem', 'stone', 'Machine', 8, 3000, 6500, 'epic', {
    ...gw(), kw: ['pierce'],
    spellLock: (s, src, { p }) => p !== src.side && !!s.battle && s.battle.a === src.uid,
    trapLock: (s, src, { p }) => p !== src.side && !!s.battle && s.battle.a === src.uid,
    text: 'Pierce.\nWhile this card is attacking, your opponent cannot activate Spells or Traps.',
    art: ['golem', pal('stone', { c: 0x8f6a4a, c2: 0xd9a03c, a: 0x7cf0ff, gears: true, size: 1.4 })],
  }),
  U('gw_relicwyvern', 'Relic Gear Wyvern', 'stone', 'Machine', 4, 1700, 3000, 'rare', {
    ...gw(), text: 'Arrive: Add 1 Relic Gear card from your deck to your hand (not Relic Gear Wyvern). Once per turn by name.',
    fx: [arriveSearch({ fn: (s, u, card, d) => /^Relic Gear/.test(d.name) && d.id !== 'gw_relicwyvern' })],
    art: ['drake', pal('stone', { c: 0x8f6a4a, c2: 0xd9a03c, a: 0x7cf0ff, armor: true, wings: true })],
  }),
  U('gw_gearbox', 'Relic Gearbox', 'stone', 'Machine', 2, 500, 2000, 'common', {
    ...gw(), text: 'Arrive: Add 1 Relic Gear Golem from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(isId('gw_relicgolem'))],
    art: ['mimic', pal('stone', { c: 0x8f6a4a, c2: 0xd9a03c, a: 0x7cf0ff, size: 0.8 })],
  }),
  S('gw_relicfusion', 'Relic Gear Fusion', 'normal', 'rare', {
    ...gw(), text: 'Bond Summon 1 Gearwright Forge unit, using units from your hand or field as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing([...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })], { arch: 'gear' }); }, { cond: (c) => c.free(c.me) > 0 && c.canBondUsing([...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })], { arch: 'gear' }) })],
    art: ['icon', { i: 'gear', c: 0x8f6a4a, c2: 0xd9a03c, a: 0x7cf0ff }],
  }),
  B('gw_reactor', 'Relic Gear Reactor Dragon', 'stone', 'Machine', 10, 3500, 7500, 'legendary', [isId('gw_relicgolem'), MACHINE], 'Relic Gear Golem + 1 Machine', {
    ...gw(), limit: 1, kw: ['pierce'],
    spellLock: (s, src, { p }) => p !== src.side && !!s.battle && s.battle.a === src.uid,
    trapLock: (s, src, { p }) => p !== src.side && !!s.battle && s.battle.a === src.uid,
    text: 'Bond: Relic Gear Golem + 1 Machine.\nPierce.\nWhile this card is attacking, your opponent cannot activate Spells or Traps.\nArrive: Destroy up to 2 Spell or Trap cards your opponent controls.',
    fx: [arrive(function* (c) {
      const t = c.backs(c.opp);
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Destroy up to 2 Spells or Traps' }));
    }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['drake', pal('stone', { c: 0x8f6a4a, c2: 0xd9a03c, a: 0x7cf0ff, armor: true, wings: true, horns: true, size: 1.6 })],
  }),

  // ================================================================ OVERLORDS: boss stage
  U('ov_winters', 'Overlord of Winters', 'stone', 'Giant', 9, 3000, 7000, 'epic', {
    ...ov(), offer: archOffer('overlord'), text: 'If you control an Overlord unit, this needs only 1 offering.\nAct (once per turn): Offer 1 other unit you control; banish up to 2 cards from your opponent\'s grave, and you gain 1000 LP.',
    fx: [act(function* (c) {
      const g = c.grave(c.opp).filter((u) => c.canBanish(u));
      if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', count: Math.min(2, g.length), min: 1, ai: 'best', prompt: 'Banish up to 2 cards from your opponent\'s grave' }));
      yield* c.heal(c.me, 1000);
    }, { once: true, cost: { offer: { count: 1 } } })],
    art: ['golem', pal('frost', { c: 0x9fe3ff, c2: 0x5f645e, a: 0xffffff, crystals: true, crown: true, size: 1.4 })],
  }),
  U('ov_tricks', 'Overlord of Tricks', 'stone', 'Fiend', 9, 2900, 6500, 'epic', {
    ...ov(), offer: archOffer('overlord'), text: 'If you control an Overlord unit, this needs only 1 offering.\nAct (once per turn): Offer 1 other unit you control; summon 1 Overlord unit from your hand.',
    fx: [act(function* (c) { yield* c.summonFrom('hand', UF('overlord')); }, { once: true, cost: { offer: { count: 1 } }, cond: (c) => c.hand(c.me, UF('overlord')).length > 0 })],
    art: ['imp', pal('umbra', { c: 0x5a3d8f, c2: 0xd9a03c, a: 0xff4fd8, horns: true, wings: true, size: 1.35 })],
  }),
  S('ov_stage', 'Overlord Boss Stage', 'cont', 'epic', {
    ...ov(), text: 'Act (once per turn): Add 1 Overlord unit from your deck to your hand.\nEach time your opponent activates a unit effect: they take 500 damage.',
    fx: [
      cast(function* () {}),
      act(function* (c) { yield* c.search(UF('overlord')); }, { once: true, cond: (c) => c.deck(c.me, UF('overlord')).length > 0 }),
      watch('activate', function* (c) { yield* c.damage(c.opp, 500); }, { cond: (c) => c.extra.player === c.opp && c.extra.kind === 'unit' }),
    ],
    art: ['icon', { i: 'arena', c: 0x5a3d8f, c2: 0xd9a03c, a: 0xff4fd8 }],
  }),
  T('ov_bite', 'Overlord Boss Bite', 'normal', 'rare', {
    ...ov(), text: 'Offer 1 Overlord unit you control; your opponent sends 1 unit they control to the grave (their choice).',
    fx: [cast(theyOffer, { cost: { offer: { count: 1, filter: { arch: 'overlord' } } }, cond: (c) => c.units(c.opp).length > 0 && c.units(c.me, { arch: 'overlord' }).length > 0 })],
    art: ['icon', { i: 'fang', c: 0xd9a03c, c2: 0x5a3d8f, a: 0xff4fd8 }],
  }),

  // ================================================================ DIRGE: the orchestra
  U('og_viola', 'Dirge Viola Wraith', 'umbra', 'Machine', 3, 1100, 2000, 'common', {
    ...og(), text: 'Echo: Banish this card from your grave; summon 1 Tier 4 or lower Dirge unit from your banished cards (not Dirge Viola Wraith). Once per turn by name.',
    fx: [echo(function* (c) { yield* c.banish(c.uid); yield* c.summonFrom('banished', notId(UF('dirge', { maxTier: 4 }), 'og_viola')); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.canSummonFrom('banished', notId(UF('dirge', { maxTier: 4 }), 'og_viola')) })],
    art: ['bot', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, a: 0xff4fd8, type: 'coil' })],
  }),
  S('og_orchestra', 'Dirge Orchestra', 'cont', 'rare', {
    ...og(), text: 'Once per turn, when a Dirge card is banished from your grave: draw 1 card.',
    fx: [cast(function* () {}), watch('banish', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.side === c.me && c.extra.from === 'grave' && isA(c, c.extra.uid, 'dirge') })],
    art: ['icon', { i: 'note', c: 0xc9b8f0, c2: 0xff4fd8, a: 0xffe066 }],
  }),
  S('og_encore', 'Dirge Encore', 'quick', 'common', {
    ...og(), text: 'Summon 1 Dirge unit from your banished cards.',
    fx: [cast(function* (c) { yield* c.summonFrom('banished', UF('dirge')); }, { cond: (c) => c.canSummonFrom('banished', UF('dirge')) })],
    art: ['icon', { i: 'loop', c: 0x9b8ac0, c2: 0x2b2f3a, a: 0xff4fd8 }],
  }),
  B('og_spear', 'Dirge Grand Spear', 'umbra', 'Machine', 7, 2700, 5000, 'epic', [MACHINE, MACHINE], '2 Machines', {
    ...og(), text: 'Bond: 2 Machines.\nAct (once per turn): Banish 1 Dirge card from your grave; banish 1 card your opponent controls.',
    fx: [act(function* (c) {
      const [x] = yield* c.choose(c.grave(c.me, { arch: 'dirge' }).filter((u) => c.canBanish(u)), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dirge card from your grave' });
      if (x == null) return;
      yield* c.banish(x);
      const [t] = yield* c.choose([...c.units(c.opp), ...c.backs(c.opp)].filter((u) => c.canBanish(u)), { kind: 'target', ai: 'high', prompt: 'Banish 1 card your opponent controls' });
      if (t != null) yield* c.banish(t);
    }, { once: true, cond: (c) => c.grave(c.me, { arch: 'dirge' }).some((u) => c.canBanish(u)) && c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['knight', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, a: 0xff4fd8, helm: 'visor', weapon: 'spear', size: 1.3 })],
  }),

  // ================================================================ DELVERS: risen crystals
  M('dv_risenwing', 'Delver Risen Crystalwing', 'stone', 'Dragon', 7, 2600, 5500, 'epic', { min: 2, some: (d) => d.el === 'stone' }, {
    ...dv(), text: 'Stack: 2 or more units, including a Stone unit, with Tiers totalling 7.\nQuick (once per turn): When your opponent activates a Spell or Trap card: look at the top 5 cards of your deck and put them on the bottom; if there was a Stone unit among them, negate it.',
    fx: [quick('activate', function* (c) { const l = c.eventLink(); if (yield* digStone(c)) c.negateLink(l); }, { cond: (c) => isSpellTrap(c) && c.deck(c.me).length > 0 })],
    art: ['drake', pal('stone', { c: 0x9fe3ff, c2: 0x8f958c, a: 0xffb259, wings: true, spikes: true, size: 1.25 })],
  }),
  M('dv_risenlion', 'Delver Risen Lionheart', 'stone', 'Beast', 7, 2500, 5500, 'rare', { min: 2, some: (d) => d.el === 'stone' }, {
    ...dv(), text: 'Stack: 2 or more units, including a Stone unit, with Tiers totalling 7.\nQuick (once per turn): When your opponent activates a unit effect: look at the top 5 cards of your deck and put them on the bottom; if there was a Stone unit among them, negate it.',
    fx: [quick('effect', function* (c) { const l = c.eventLink(); if (yield* digStone(c)) c.negateLink(l); }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['beast', pal('stone', { c: 0x9fe3ff, c2: 0x8f6a4a, a: 0xffb259, bulk: 1.2, ears: true, tail: true })],
  }),
  S('dv_signs', 'Delver Signs', 'normal', 'common', {
    ...dv(), text: 'Look at the top 5 cards of your deck; add 1 Stone unit among them to your hand. Put the rest on the bottom.',
    fx: [cast(function* (c) { yield* c.excavate(5, { kind: 'unit', el: 'stone' }); }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['icon', { i: 'crystal', c: 0x9fe3ff, c2: 0x8f958c, a: 0xffb259 }],
  }),

  // ================================================================ STAR ENGINES: the flawless herald
  U('se_nu', 'Star Engine Nu', 'lumen', 'Machine', 1, 2000, 1000, 'rare', {
    ...se(), noNormal: true, riteTier: 4,
    text: 'Cannot be Normal Summoned.\nHand Act / Echo: Banish 1 other Star Engine card from your hand or grave; summon this card. Once per turn by name.\nWhen offered for a Rite Summon, this card counts as Tier 4.\nArrive: If summoned this way, add 1 Star Engine card from your deck to your hand (not Star Engine Nu).',
    fx: [
      handAct(seLaunch, { nameOnce: true, cond: seCond }),
      echo(seLaunch, { nameOnce: true, cond: seCond }),
      arrive(function* (c) { yield* c.search({ arch: 'starengine', fn: (s, u, card, d) => d.id !== 'se_nu' }); }, { cond: (c) => !!c.card.flags.launched && c.deck(c.me, { arch: 'starengine', fn: (s, u, card, d) => d.id !== 'se_nu' }).length > 0 }),
    ],
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0xff86dd, a: 0xffe066, type: 'drone', size: 0.6 })],
  }),
  U('se_herald', 'Star Engine Flawless Herald', 'lumen', 'Fairy', 6, 2600, 5000, 'legendary', {
    ...se(), rite: true, limit: 1, text: 'Rite unit.\nQuick (once per turn): When your opponent activates a card or effect: send 1 Rite unit or Fairy from your hand to the grave; negate it.',
    fx: [quick('activate', function* (c) {
      if (yield* sendFromHand(c, { kind: 'unit', fn: (s, u, card, d) => !!d.rite || d.kin === 'Fairy' }, 'Send 1 Rite unit or Fairy to the grave')) c.negateLink(c.eventLink());
    }, { cond: (c) => c.hand(c.me, { kind: 'unit', fn: (s, u, card, d) => !!d.rite || d.kin === 'Fairy' }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0xffe066, a: 0x9ff7ff, helm: 'halo', wings: true, weapon: 'staff', size: 1.25 })],
  }),
  S('se_ignition', 'Star Engine Ignition', 'normal', 'rare', {
    ...se(), text: 'Summon 1 Star Engine unit from your deck. It cannot attack this turn.',
    fx: [cast(function* (c) { const got = yield* c.summonFrom('deck', UF('starengine')); for (const u of got) c.flag(u, 'noAttack'); }, { cond: (c) => c.canSummonFrom('deck', UF('starengine')) })],
    art: ['icon', { i: 'comet', c: 0xffe066, c2: 0xeeeeee, a: 0x9ff7ff }],
  }),

  // ================================================================ GENERIC
  S('lp_pastures', 'Lush Pastures', 'normal', 'rare', {
    text: 'If your deck has more cards than your opponent\'s: send cards from the top of your deck to the grave equal to the difference.',
    fx: [cast(function* (c) { yield* c.mill(c.deck(c.me).length - c.deck(c.opp).length); }, { cond: (c) => c.deck(c.me).length > c.deck(c.opp).length })],
    art: ['icon', { i: 'leaf', c: 0x7cc96a, c2: 0xffe066, a: 0x4f9a3e }],
  }),
];

for (const c of LIST) if (!c.kw) c.kw = [];

export const EX_C_SET = LIST.map((c) => ({ set: 'ex', ...c }));
export const ARCHES_EX_C = {
  coralcode: { name: 'Coralcode', el: 'tide', blurb: 'Reef programs that Bond together, protect one another and come back from the grave.' },
  bistro: { name: 'Bistro', el: 'ember', blurb: 'Chefs and their dishes: Rite units that send your opponent\'s units to the grave.' },
  oathkin: { name: 'Oathkin', el: 'stone', blurb: 'Sworn warlords of three realms, strongest when they stand together.' },
  dinobrawl: { name: 'Dinobrawlers', el: 'stone', blurb: 'Dinosaur wrestlers that climb back into the ring when they are outnumbered.' },
  morphosaur: { name: 'Morphosaurs', el: 'umbra', blurb: 'Fossil beasts whose Traps cost half your LP, and who are deadliest at low LP.' },
  wayfarer: { name: 'Wayfarers', el: 'aether', blurb: 'A Wayfarer token, and the dragons, riders and wyrms who travel with it.' },
  verdict: { name: 'Verdict Choir', el: 'lumen', blurb: 'Fairies of judgment who act whenever you use a Counter Trap.' },
};
export const DECKS_EX_C = buildDecks(LIST, {
  coralcode: { name: 'Coralcode Reef', master: 'Coralcode Deep Net', mascot: 'mc_argonaut', blurb: 'Bond small reef programs into big ones that guard each other.' },
  bistro: { name: 'Bistro Kitchen', master: 'Bistro Grand Menu', mascot: 'bi_flambe', blurb: 'Rite Summon a dish, and serve your opponent\'s units to the grave.' },
  oathkin: { name: 'Oathkin Realms', master: 'Oathkin Three Realms', mascot: 'ok_emperor', blurb: 'Three warlords, one oath: Bond them into an emperor.' },
  dinobrawl: { name: 'Dinobrawler Ring', master: 'Dinobrawler Title Bout', mascot: 'db_king', blurb: 'Outnumbered? The brawlers climb straight back in.' },
  morphosaur: { name: 'Morphosaur Pit', master: 'Morphosaur Extinction', mascot: 'mp_rexterminus', blurb: 'Pay half your LP for every Trap, and win at 2000 or less.' },
  wayfarer: { name: 'Wayfarer Journey', master: 'Wayfarer Grand Quest', mascot: 'wf_hero', blurb: 'Summon a Wayfarer token, and the whole party follows.' },
  verdict: { name: 'Verdict Choir', master: 'Verdict High Court', mascot: 'vc_archangel', blurb: 'Counter Traps say no; the choir profits every time.' },
});
export const SOLO_EX_C = buildSolo(LIST, {
  coralcode: { path: 'The Coralcode Reef', mascot: 'mc_argonaut', people: [['Nell', 'Reef Diver', 'Nell maps the reef one Bond at a time.'], ['Kai', 'Netcaster', 'His net brings the little programs back.'], ['Marina', 'Reef Admin', 'Her Bond units guard each other.'], ['The Argonaut', 'Deep Guardian', 'It sends your best card back where it came from.']] },
  bistro: { path: 'The Bistro', mascot: 'bi_flambe', people: [['Pip', 'Sous-Chef', 'Pip has the recipes, if not the knife skills.'], ['Garnier', 'Head Chef', 'Every dish he serves takes one of your units.'], ['Madame Colette', 'Pastry Chef', 'She Rite Summons from the counter.'], ['Chef Auguste', 'Master Chef', 'Tonight\'s special is flambé dragon.']] },
  oathkin: { path: 'The Three Realms', mascot: 'ok_emperor', people: [['Liang', 'Young Sage', 'He sleeps until the right Spell wakes him.'], ['Feiyan', 'Jade Blade', 'Her blade pierces every guard.'], ['General Zhao', 'Thunder Spear', 'He grows stronger the moment you attack.'], ['The Emperor', 'Three Realms', 'Three oaths, one throne.']] },
  dinobrawl: { path: 'The Dinobrawl Ring', mascot: 'db_king', people: [['Coelo', 'Rookie', 'He is small, but he brings friends.'], ['Anky', 'Grappler', 'Pin one, and another climbs in.'], ['Rexa', 'Heavyweight', 'Outnumber her and she comes straight in.'], ['King Rex', 'Champion', 'He strikes twice and burns on every knockout.']] },
  morphosaur: { path: 'The Morphosaur Pit', mascot: 'mp_rexterminus', people: [['Dig', 'Fossil Seeker', 'Dig has found every bone but his own.'], ['Kentro', 'Pit Fighter', 'He pays half his life to stand back up.'], ['Dr. Thera', 'Paleontologist', 'She lowers her LP on purpose.'], ['Rexterminus', 'Extinction', 'At 2000 LP or less, nothing stands against it.']] },
  wayfarer: { path: 'The Wayfarer\'s Road', mascot: 'wf_hero', people: [['Robin', 'Squire', 'Robin carries the map and the sandwiches.'], ['Elsa', 'Gryphon Rider', 'Her gryphon lands only beside a Wayfarer.'], ['Old Thorne', 'Wyrm Keeper', 'His wyrm sends your units home.'], ['The Hero', 'Ascendant', 'Every journey ends with a hero.']] },
  verdict: { path: 'The High Court', mascot: 'vc_archangel', people: [['Clerk Ivo', 'Scribe', 'Ivo writes down every objection.'], ['Bailiff Rhea', 'Bailiff', 'She sets the Counter Traps before court opens.'], ['Judge Solenne', 'High Judge', 'Every ruling draws her a card.'], ['The Archangel', 'Final Verdict', 'Each Counter Trap destroys one of your cards.']] },
});
// New cards for archetypes that already have decks (Forge add-ons go in the Forge).
export const EX_C_ADDS = {
  exalted: ['ex_lotus', 'ex_thousand', 'ex_novice', 'ex_steelrite'],
  codeweave: ['cw_chrome', 'cw_emergency', 'cw_overdrive', 'cw_hydra'],
  gear: ['gw_relicgolem', 'gw_relicwyvern', 'gw_gearbox', 'gw_relicfusion', 'gw_reactor'],
  overlord: ['ov_winters', 'ov_tricks', 'ov_stage', 'ov_bite'],
  dirge: ['og_viola', 'og_orchestra', 'og_encore', 'og_spear'],
  delver: ['dv_signs', 'dv_risenwing', 'dv_risenlion'],
  starengine: ['se_nu', 'se_herald', 'se_ignition'],
};
