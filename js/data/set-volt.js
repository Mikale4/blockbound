// Volt: Dynamo (storm machines that store and spend Charge) and Tempest (storm birds).
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, hit, act, cast, aura, atStart, watch, unitUp, mineUp, isEl, isArch, isKin, self, attacking,
  oppUnit, myUnit, oppBack, oppField, attacker, U, M, B, S, T, searchFx,
} from './cardkit.js';
import { archOffer } from './nxkit.js';

const volt = (o = {}) => pal('volt', o);
const isBird = (d) => d.kin === 'Bird';
const dynamoUnit = myUnit({ filter: { arch: 'dynamo', faceUp: true } });

export const VOLT_SET = [
  U('tok_spark', 'Spark', 'volt', 'Elemental', 1, 300, 750, 'common', {
    collectible: false, token: true, arch: 'dynamo', text: 'A Spark token.', art: ['orb', volt({ kind: 'spark', size: 0.5 })],
  }),

  // ================================================================ volt: Dynamo
  U('dy_sparkling', 'Sparkling', 'volt', 'Elemental', 1, 400, 750, 'common', {
    arch: 'dynamo', value: 0.4, text: 'Arrive: Put 1 Charge on 1 Dynamo card you control.\nFall: Summon 1 Spark token (Tier 1, 300 ATK / 750 HP).',
    fx: [
      arrive(function* (c) { const [u] = yield* c.choose([...c.units(c.me, { arch: 'dynamo' }), ...c.backs(c.me, { arch: 'dynamo' })], { ai: 'best', prompt: 'Put 1 Charge on a Dynamo card' }); if (u != null) yield* c.addCharge(u, 1); }),
      fall(function* (c) { yield* c.token('tok_spark', 1); }),
    ],
    art: ['orb', volt({ kind: 'spark', size: 0.6 })],
  }),
  U('dy_battery', 'Lightning Battery', 'volt', 'Machine', 2, 600, 3500, 'common', {
    arch: 'dynamo', text: 'Arrive: Put 2 Charge on this card.\nFall: Put 2 Charge on 1 Dynamo unit you control.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 2); }),
      fall(function* (c) { yield* c.addCharge(c.targets, 2); }, { target: dynamoUnit }),
    ],
    art: ['bot', { c: 0x3b4a1a, c2: 0x20232b, a: 0xd8ff3a, type: 'battery' }],
  }),
  U('dy_capacitor', 'Capacitor Drone', 'volt', 'Machine', 2, 800, 2500, 'common', {
    arch: 'dynamo', text: 'When another Dynamo unit is summoned to your field: put 1 Charge on this card.\nAct (once per turn): Remove 2 Charge from this card; draw 1 card.',
    fx: [
      watch('summon', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.player === c.me && c.s.cards[c.extra.uid] && CARDS[c.s.cards[c.extra.uid].id].arch === 'dynamo' }),
      act(function* (c) { yield* c.draw(1); }, { cost: { counters: 2 } }),
    ],
    art: ['bot', { c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a, type: 'drone' }],
  }),
  U('dy_coil', 'Coilbot', 'volt', 'Machine', 3, 1300, 2500, 'common', {
    arch: 'dynamo', text: 'Arrive: Put 2 Charge on this card.\nAct (once per turn): Remove 2 Charge from this card; deal 500 damage to your opponent.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 2); }),
      act(function* (c) { yield* c.damage(c.opp, 500); }, { cost: { counters: 2 } }),
    ],
    art: ['bot', { c: 0xc87533, c2: 0x3b4252, a: 0xd8ff3a, type: 'coil' }],
  }),
  U('dy_engineer', 'Dynamo Engineer', 'volt', 'Warrior', 3, 1200, 3250, 'common', {
    arch: 'dynamo', text: 'Arrive: Add 1 Dynamo Spell from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'spell', arch: 'dynamo' }); }, { cond: (c) => c.deck(c.me, { kind: 'spell', arch: 'dynamo' }).length > 0 })],
    art: ['knight', { c: 0xf2c14e, c2: 0x3b4252, c3: 0xf2c9a0, a: 0xd8ff3a, weapon: 'hammer', helm: 'visor' }],
  }),
  U('dy_lineman', 'Volt Lineman', 'volt', 'Warrior', 4, 1800, 2750, 'common', {
    arch: 'dynamo', text: 'Gains 200 ATK for each Charge on cards you control (up to 1200).',
    fx: [aura((s, src, t) => {
      if (!self(src, t)) return null;
      let n = 0;
      for (const u of [...s.players[t.side].units, ...s.players[t.side].back]) if (u != null) n += s.cards[u].counters || 0;
      return n ? { atk: Math.min(1200, 200 * n) } : null;
    })],
    art: ['knight', { c: 0x3b4a1a, c2: 0x20232b, c3: 0xf2c9a0, a: 0xd8ff3a, weapon: 'spear', helm: 'visor', crystal: true }],
  }),
  U('dy_hound', 'Arc Hound', 'volt', 'Beast', 4, 1900, 2250, 'common', {
    arch: 'dynamo', kw: ['pierce'], text: 'Pierce.\nArrive: Put 1 Charge on 1 other Dynamo unit you control.',
    fx: [arrive(function* (c) { yield* c.addCharge(c.targets, 1); }, { target: dynamoUnit })],
    art: ['beast', { c: 0x3b4252, c2: 0x20232b, c3: 0xd8ff3a, a: 0xd8ff3a, ears: 'point', tail: 'thin', size: 0.9, shadow: true }],
  }),
  U('dy_turbine', 'Storm Turbine', 'volt', 'Machine', 4, 1200, 4500, 'rare', {
    arch: 'dynamo', text: 'Arrive, and at the start of your turn: put 1 Charge on each Dynamo unit you control.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.units(c.me, { arch: 'dynamo', faceUp: true }), 1); }),
      atStart(function* (c) { yield* c.addCharge(c.units(c.me, { arch: 'dynamo', faceUp: true }), 1); }),
    ],
    art: ['tower', volt({ c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a, turbine: true })],
  }),
  U('dy_tesla', 'Tesla Warden', 'volt', 'Machine', 5, 2000, 4250, 'rare', {
    arch: 'dynamo', text: 'Arrive: Put 2 Charge on this card.\nAct (once per turn): Remove 3 Charge from this card; destroy 1 card your opponent controls.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 2); }),
      act(function* (c) { yield* c.destroy(c.targets); }, { cost: { counters: 3 }, target: oppField() }),
    ],
    art: ['bot', { c: 0xc9d3e0, c2: 0x3b4252, a: 0xd8ff3a, type: 'tower', coil: true }],
  }),
  U('dy_golem', 'Overcharged Golem', 'volt', 'Machine', 6, 2400, 5000, 'rare', {
    arch: 'dynamo', text: 'Arrive: Put 1 Charge on this card for each Dynamo unit you control.\nAct (once per turn): Remove 2 Charge from this card; it gains 800 ATK until the end of this turn.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, c.units(c.me, { arch: 'dynamo', faceUp: true }).length); }),
      act(function* (c) { yield* c.buff(c.uid, 800, 0); }, { cost: { counters: 2 } }),
    ],
    art: ['golem', volt({ c: 0x5a6272, c2: 0x3b4252, c3: 0xd8ff3a, crystals: true, size: 1.2 })],
  }),
  U('dy_reactor', 'Thunder Reactor', 'volt', 'Machine', 7, 2600, 6000, 'epic', {
    arch: 'dynamo', offer: archOffer('dynamo'), text: 'If you control a Dynamo unit, this needs only 1 offering.\nArrive: Put 3 Charge on this card.\nAct (once per turn): Remove 3 Charge from this card; destroy all units your opponent controls with less ATK than this unit.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 3); }),
      act(function* (c) { const a = c.atk(c.uid); yield* c.destroy(c.units(c.opp, { faceUp: true }).filter((u) => c.atk(u) < a)); }, {
        cost: { counters: 3 }, cond: (c) => c.units(c.opp, { faceUp: true }).some((u) => c.atk(u) < c.atk(c.uid)),
      }),
    ],
    art: ['tower', volt({ c: 0x3b4252, c2: 0x20232b, a: 0xd8ff3a, reactor: true, size: 1.3 })],
  }),
  U('dy_voltaros', 'Voltaros, Living Storm', 'volt', 'Elemental', 8, 2800, 6500, 'legendary', {
    arch: 'dynamo', limit: 1, kw: ['twin'], text: 'Twin.\nGains 300 ATK for each Charge on this card.\nArrive: Move all Charge from your other cards onto this card.',
    fx: [
      arrive(function* (c) {
        let n = 0;
        for (const u of [...c.units(c.me), ...c.backs(c.me)]) if (u !== c.uid && c.counters(u)) { n += c.counters(u); yield* c.addCharge(u, -c.counters(u)); }
        if (n) yield* c.addCharge(c.uid, n);
      }),
      aura((s, src, t) => (self(src, t) && t.counters ? { atk: 300 * t.counters } : null)),
    ],
    art: ['spirit', volt({ c: 0xd8ff3a, c2: 0x7cf0ff, a: 0xffffff, size: 1.5, storm: true })],
  }),
  S('dy_surge', 'Power Surge', 'normal', 'common', {
    arch: 'dynamo', text: 'Put 3 Charge on 1 Dynamo unit you control, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.addCharge(c.targets, 3); yield* c.draw(1); }, { target: dynamoUnit })],
    art: ['icon', { i: 'battery', c: 0xd8ff3a, c2: 0x3b4a1a, a: 0xffffff }],
  }),
  S('dy_conduit', 'Conduit Link', 'normal', 'rare', {
    arch: 'dynamo', text: 'Add 1 Dynamo unit from your deck to your hand.',
    fx: [searchFx({ kind: 'unit', arch: 'dynamo' })],
    art: ['icon', { i: 'plug', c: 0xd8ff3a, c2: 0x3b4252, a: 0x7cf0ff }],
  }),
  S('dy_grid', 'Charged Grid', 'terrain', 'rare', {
    arch: 'dynamo', theme: 'storm', text: 'All Volt units gain 300 ATK.\nAt the start of your turn: put 1 Charge on each Volt unit you control.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isEl(t, 'volt') ? { atk: 300 } : null)),
      atStart(function* (c) { yield* c.addCharge(c.units(c.me, { el: 'volt', faceUp: true }), 1); }),
    ],
    art: ['icon', { i: 'pylon', c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a }],
  }),
  S('dy_discharge', 'Discharge', 'quick', 'rare', {
    arch: 'dynamo', text: 'Remove all Charge from cards you control; deal 300 damage to your opponent for each Charge removed. If you removed 3 or more, also destroy 1 card your opponent controls.',
    fx: [cast(function* (c) {
      let n = 0;
      for (const u of [...c.units(c.me), ...c.backs(c.me)]) if (c.counters(u)) { n += c.counters(u); yield* c.addCharge(u, -c.counters(u)); }
      if (n) yield* c.damage(c.opp, 300 * n);
      if (n >= 3) { const [x] = yield* c.choose([...c.units(c.opp), ...c.backs(c.opp)], { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }); if (x != null) yield* c.destroy(x); }
    }, { cond: (c) => c.charge(c.me) > 0 })],
    art: ['icon', { i: 'bolt', c: 0xd8ff3a, c2: 0x7cf0ff, a: 0xffffff }],
  }),
  T('dy_short', 'Short Circuit', 'normal', 'common', {
    arch: 'dynamo', text: 'When an opponent\'s unit declares an attack: negate the attack, then put 1 Charge on each Dynamo unit you control.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.addCharge(c.units(c.me, { arch: 'dynamo', faceUp: true }), 1); }, { when: 'attack' })],
    art: ['icon', { i: 'spark', c: 0xd8ff3a, c2: 0xff5d73, a: 0xffffff }],
  }),
  T('dy_feedback', 'Feedback Loop', 'normal', 'rare', {
    arch: 'dynamo', text: 'When your opponent activates a Spell card: remove 2 Charge from a card you control to negate the activation, then draw 1 card.',
    fx: [cast(function* (c) {
      const opts = [...c.units(c.me), ...c.backs(c.me)].filter((u) => c.counters(u) >= 2);
      const [u] = yield* c.choose(opts, { prompt: 'Remove 2 Charge from which card?', ai: 'low' });
      if (u != null && (yield* c.spendCharge(u, 2))) { c.negateLink(c.eventLink()); yield* c.draw(1); }
    }, { when: 'spell', cond: (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => c.counters(u) >= 2) })],
    art: ['icon', { i: 'loop', c: 0xd8ff3a, c2: 0x3b4252, a: 0x7cf0ff }],
  }),
  M('dy_core', 'Stormcore Monolith', 'volt', 'Machine', 6, 2300, 5000, 'epic', { min: 2, some: (d) => d.el === 'volt' }, {
    arch: 'dynamo', text: 'Stack: 2 or more units, including a Volt unit, with Tiers totalling 6.\nArrive: Put 3 Charge on this card.\nAct (once per turn): Remove 2 Charge from this card; destroy 1 Spell or Trap card your opponent controls.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 3); }),
      act(function* (c) { yield* c.destroy(c.targets); }, { cost: { counters: 2 }, target: oppBack() }),
    ],
    art: ['tower', volt({ c: 0x5a6272, c2: 0x20232b, a: 0xd8ff3a, reactor: true, size: 1.2 })],
  }),
  B('dy_mech', 'Thunderclap Mech', 'volt', 'Machine', 8, 2900, 6250, 'legendary', [{ arch: 'dynamo' }, { kin: 'Machine' }, { kind: 'unit' }], '1 Dynamo unit + 1 Machine + 1 unit', {
    arch: 'dynamo', text: 'Bond: 1 Dynamo unit + 1 Machine + 1 unit.\nArrive: Put 4 Charge on this card.\nAct (once per turn): Remove 2 Charge from this card; it gains Twin and 500 ATK until the end of this turn.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 4); }),
      act(function* (c) { yield* c.buff(c.uid, 500, 0, { kw: ['twin'] }); }, { cost: { counters: 2 } }),
    ],
    art: ['bot', { c: 0xd8ff3a, c2: 0x3b4252, a: 0x7cf0ff, type: 'mech', size: 1.5 }],
  }),

  // ================================================================ volt: Tempest
  U('tp_falcon', 'Static Falcon', 'volt', 'Bird', 1, 400, 500, 'common', {
    arch: 'tempest', kw: ['swift'], value: 0.4, text: 'Swift.\nFall: Draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); })],
    art: ['bird', volt({ c: 0x8a6a55, c2: 0x5a4030, a: 0xd8ff3a, kind: 'hawk', size: 0.6 })],
  }),
  U('tp_finch', 'Squall Finch', 'volt', 'Bird', 2, 800, 1500, 'common', {
    arch: 'tempest', kw: ['swift'], text: 'Swift.\nWhen this deals battle damage to your opponent: return 1 Spell or Trap card they control to the hand.',
    fx: [hit(function* (c) { const [b] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 Spell or Trap to the hand' }); if (b != null) yield* c.bounce(b); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid && c.backs(c.opp).length > 0 })],
    art: ['bird', volt({ c: 0xf2c14e, c2: 0x3b4252, a: 0x7cf0ff, kind: 'finch', size: 0.6 })],
  }),
  U('tp_sylph', 'Gale Sylph', 'volt', 'Fairy', 2, 700, 1750, 'common', {
    arch: 'tempest', value: 0.3, text: 'Fall: Add 1 Bird from your grave to your hand.',
    fx: [fall(function* (c) { yield* c.recover({ kind: 'unit', kin: 'Bird' }); })],
    art: ['spirit', volt({ c: 0xeefff0, c2: 0xa8d8a0, a: 0xd8ff3a })],
  }),
  U('tp_petrel', 'Storm Petrel', 'volt', 'Bird', 3, 1400, 2250, 'common', {
    arch: 'tempest', text: 'When this deals battle damage to your opponent: draw 1 card.',
    fx: [hit(function* (c) { yield* c.draw(1); }, { cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid })],
    art: ['bird', { c: 0x3b4252, c2: 0x20232b, c3: 0xffffff, a: 0xd8ff3a, kind: 'gull', size: 0.75 }],
  }),
  U('tp_rider', 'Kite Rider', 'volt', 'Warrior', 3, 1300, 2750, 'common', {
    arch: 'tempest', text: 'Arrive: Add 1 Tempest unit with Tier 3 or lower from your deck to your hand, other than Kite Rider. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'unit', arch: 'tempest', maxTier: 3, notId: 'tp_rider' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { kind: 'unit', arch: 'tempest', maxTier: 3, notId: 'tp_rider' }).length > 0 })],
    art: ['knight', { c: 0x4f7fd0, c2: 0xf2c14e, c3: 0xf2c9a0, a: 0xd8ff3a, weapon: 'spear', helm: 'hood', cape: 0xd8ff3a, hair: 0x6e4a28 }],
  }),
  U('tp_nimbus', 'Nimbus Drifter', 'volt', 'Elemental', 3, 600, 3500, 'common', {
    arch: 'tempest', kw: ['veil'], text: 'Veil.\nAct (once per turn): Return 1 other Tempest unit you control to your hand; return 1 unit your opponent controls to the hand.',
    fx: [act(function* (c) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'tempest' }).filter((u) => u !== c.uid), { ai: 'low', prompt: 'Return 1 of your Tempest units to your hand' });
      if (m == null) return;
      yield* c.bounce(m);
      const [t] = yield* c.choose(c.units(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 unit to the hand' });
      if (t != null) yield* c.bounce(t);
    }, { once: true, cond: (c) => c.units(c.me, { arch: 'tempest' }).some((u) => u !== c.uid) && c.units(c.opp).length > 0 })],
    art: ['spirit', { c: 0xc9d3e0, c2: 0x6f7c99, a: 0xd8ff3a }],
  }),
  U('tp_hawk', 'Galecrest Hawk', 'volt', 'Bird', 4, 1500, 2500, 'common', {
    arch: 'tempest', kw: ['swift'], text: 'Swift.\nWhen this deals battle damage to your opponent: add 1 Bird from your deck to your hand. Once per turn by name.',
    fx: [hit(function* (c) { yield* c.search({ kind: 'unit', kin: 'Bird' }); }, { nameOnce: true, cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid && c.deck(c.me, { kind: 'unit', kin: 'Bird' }).length > 0 })],
    art: ['bird', volt({ c: 0x9a6a3c, c2: 0x5a3b26, c3: 0xfff1dc, a: 0xd8ff3a, kind: 'hawk', size: 0.9 })],
  }),
  U('tp_shrike', 'Voltshrike', 'volt', 'Bird', 4, 1900, 2000, 'common', {
    arch: 'tempest', text: 'Gains 400 ATK while attacking directly.\nArrive: If you control another Bird, draw 1 card.',
    fx: [
      aura((s, src, t) => (self(src, t) && attacking(s, t, 'direct') ? { atk: 400 } : null)),
      arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.units(c.me, { kin: 'Bird' }).some((u) => u !== c.uid) }),
    ],
    art: ['bird', volt({ c: 0x9aa3b5, c2: 0x20232b, c3: 0xffffff, a: 0xd8ff3a, kind: 'shrike', size: 0.85 })],
  }),
  U('tp_heron', 'Thunder Heron', 'volt', 'Bird', 4, 1700, 3250, 'rare', {
    arch: 'tempest', text: 'Arrive: Return 1 Spell or Trap card your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: oppBack() })],
    art: ['bird', { c: 0xdfe8ee, c2: 0x6f7c99, c3: 0xffffff, a: 0xd8ff3a, kind: 'heron', size: 1.0 }],
  }),
  U('tp_roc', 'Cyclone Roc', 'volt', 'Bird', 6, 2300, 4000, 'rare', {
    arch: 'tempest', kw: ['swift'], text: 'Swift.\nArrive: Return 1 unit your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets); }, { target: oppUnit() })],
    art: ['bird', volt({ c: 0x6b5138, c2: 0x3b2a1e, c3: 0xfff1dc, a: 0xd8ff3a, kind: 'roc', size: 1.25 })],
  }),
  U('tp_thunderbird', 'Thunderbird', 'volt', 'Bird', 7, 2600, 5000, 'epic', {
    arch: 'tempest', kw: ['swift'], offer: archOffer('tempest'), text: 'If you control a Tempest unit, this needs only 1 offering.\nSwift.\nArrive: Deal 500 damage to your opponent for each Bird you control.',
    fx: [arrive(function* (c) { const n = c.units(c.me, { kin: 'Bird', faceUp: true }).length; if (n) yield* c.damage(c.opp, 500 * n); })],
    art: ['bird', volt({ c: 0x2f4fa8, c2: 0x1d2f6a, c3: 0xd8ff3a, a: 0xffffff, kind: 'roc', crest: true, size: 1.35 })],
  }),
  U('tp_zephyra', 'Zephyra, Eye of the Storm', 'volt', 'Bird', 8, 2600, 6000, 'legendary', {
    arch: 'tempest', limit: 1, kw: ['swift', 'twin'], text: 'Swift. Twin.\nYour other Birds gain 300 ATK.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isKin(t, 'Bird') ? { atk: 300 } : null))],
    art: ['bird', volt({ c: 0xf6ffc0, c2: 0x7cf0ff, c3: 0xffffff, a: 0xd8ff3a, kind: 'roc', crest: true, crown: true, size: 1.45 })],
  }),
  S('tp_tailwind', 'Tailwind', 'quick', 'common', {
    arch: 'tempest', text: 'Target 1 face-up Bird you control: it gains 500 ATK and Swift until the end of this turn.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.buff(c.target, 500, 0, { kw: ['swift'] }); }, { target: myUnit({ filter: { faceUp: true, kin: 'Bird' } }) })],
    art: ['icon', { i: 'feather', c: 0xf6ffc0, c2: 0x7cf0ff, a: 0xd8ff3a }],
  }),
  S('tp_updraft', 'Updraft', 'normal', 'rare', {
    arch: 'tempest', text: 'Add 1 Bird from your deck to your hand.',
    fx: [searchFx({ kind: 'unit', kin: 'Bird' })],
    art: ['icon', { i: 'tornado', c: 0xf6ffc0, c2: 0x9aa3b5, a: 0xd8ff3a }],
  }),
  S('tp_skies', 'Stormcloud Skies', 'terrain', 'rare', {
    arch: 'tempest', theme: 'storm', text: 'All Birds gain 200 ATK. All other Volt units gain 100 ATK.',
    fx: [cast(function* () {}), aura((s, src, t) => (!unitUp(t) ? null : isKin(t, 'Bird') ? { atk: 200 } : isEl(t, 'volt') ? { atk: 100 } : null))],
    art: ['icon', { i: 'cloud', c: 0x6f7c99, c2: 0x3b4252, a: 0xd8ff3a, bolt: true }],
  }),
  S('tp_downburst', 'Downburst', 'normal', 'rare', {
    arch: 'tempest', text: 'Return 1 unit your opponent controls to the hand, then return 1 Spell or Trap card they control to the hand.',
    fx: [cast(function* (c) {
      const [t] = yield* c.choose(c.units(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 unit to the hand' });
      if (t != null) yield* c.bounce(t);
      const [b] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 Spell or Trap to the hand' });
      if (b != null) yield* c.bounce(b);
    }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['icon', { i: 'cloud', c: 0xc9d3e0, c2: 0x6f7c99, a: 0x7cf0ff, rain: true }],
  }),
  T('tp_crosswind', 'Crosswind', 'normal', 'common', {
    arch: 'tempest', text: 'When an opponent\'s unit declares an attack: negate the attack, then deal 400 damage to your opponent.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.damage(c.opp, 400); }, { when: 'attack' })],
    art: ['icon', { i: 'whirl', c: 0xf6ffc0, c2: 0x9aa3b5, a: 0xd8ff3a }],
  }),
  T('tp_rod', 'Lightning Rod', 'normal', 'rare', {
    arch: 'tempest', text: 'When your opponent activates a Spell card while you control a Volt unit: negate the activation.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'spell', cond: (c) => c.units(c.me, { el: 'volt', faceUp: true }).length > 0 })],
    art: ['icon', { i: 'rod', c: 0x9aa3b5, c2: 0x3b4252, a: 0xd8ff3a }],
  }),
  M('tp_aerie', 'Skyspire Aerie', 'volt', 'Construct', 5, 1800, 6000, 'epic', { min: 2, some: isBird }, {
    arch: 'tempest', text: 'Stack: 2 or more units, including a Bird, with Tiers totalling 5.\nYour Birds have Swift.',
    fx: [aura((s, src, t) => (mineUp(src, t) && isKin(t, 'Bird') ? { kw: ['swift'] } : null))],
    art: ['tower', volt({ c: 0x9a6a3c, c2: 0x5a3b26, a: 0xd8ff3a, nest: true, size: 1.15 })],
  }),
  B('tp_gryphon', 'Tempest Gryphon', 'volt', 'Beast', 8, 2800, 5750, 'legendary', [{ kin: 'Bird' }, { kind: 'unit', minTier: 4 }], '1 Bird + 1 unit with Tier 4 or higher', {
    arch: 'tempest', kw: ['swift'], text: 'Bond: 1 Bird + 1 unit with Tier 4 or higher.\nSwift.\nArrive: Return all Spell and Trap cards your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['bird', volt({ c: 0xf2c14e, c2: 0x9a6a3c, c3: 0xfff1dc, a: 0xd8ff3a, kind: 'gryphon', crest: true, size: 1.45 })],
  }),
];
