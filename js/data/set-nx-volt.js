// Newest Volt archetypes.
//   Blitz Clique    street racers that attack fast and often                     (Blitzclique)
//   Overdrive       units that switch into /Assault forms through a Trap          (Assault Mode)
//   Starshard       little tuners that Stack into star dragons                    (Stardust / Synchro)
//   Agents          spies who check the top of your opponent's deck              (SPYRAL)
//   Numeral Gates   Tier 1 gates that open onto a world-ending dragon             (Numeron)
//   Street Punks    performers who pay LP for every trick                        (P.U.N.K.)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atStart, watch, ambush, handAct, hit, canSelf,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, topOf, setTrap, arriveSearch, castSearch, onAttack, onSummon, ambushSelf, buildDecks, buildSolo } from './nxkit.js';

const bz = A('blitz'), od = A('overdrive'), sd = A('starshard'), sp = A('agent'), nm = A('numeral'), pu = A('punk');
const inBattle = (c) => c.s.phase === 'battle';
// Overdrive: each /Assault form Ascends from its base unit.
const fromBase = (id) => ({ fn: (s, u, card, d) => d.id === id });
const ASSAULT = { arch: 'overdrive', kind: 'unit', fn: (s, u, card, d) => !!d.ascend };
// Agents: look at the top card of the opponent's deck.
const topKind = (c) => { const t = topOf(c, c.opp); return t == null ? null : c.d(t).kind; };
function* reveal(c) { const t = topOf(c, c.opp); if (t == null) return null; c.say(`${c.s.players[c.opp].name}'s top card: ${c.d(t).name}`); return c.d(t).kind; }
// Street Punks: pay 600 LP.
const PAY = 600;
const canPay = (c) => c.lp(c.me) > PAY;
const NETWORK = { fn: (s, u, card, d) => d.id === 'nm_network' };
const hasNetwork = (c) => c.s.terrain != null && c.s.cards[c.s.terrain] && c.s.cards[c.s.terrain].id === 'nm_network';

const LIST = [
  // ================================================================ BLITZ CLIQUE
  U('bz_rookie', 'Blitz Clique Rookie', 'volt', 'Machine', 2, 900, 1000, 'common', {
    ...bz(), kw: ['swift'], text: 'Swift.\nWhen this deals battle damage to your opponent: add 1 Blitz card from your deck to your hand.',
    fx: [hit(function* (c) { yield* c.search({ arch: 'blitz' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'blitz' }).length > 0 })],
    art: ['bot', pal('volt', { c: 0xffe066, c2: 0x15101f, type: 'drone', size: 0.55 })],
  }),
  U('bz_racer', 'Blitz Clique Racer', 'volt', 'Machine', 3, 1300, 1500, 'common', {
    ...bz(), text: 'Arrive: Your Blitz units gain 300 ATK until the end of the turn.',
    fx: [arrive(function* (c) { yield* c.buff(c.units(c.me, { arch: 'blitz' }), 300, 0); })],
    art: ['bot', pal('volt', { c: 0xd8432f, c2: 0xffe066, type: 'walker', size: 0.7 })],
  }),
  U('bz_drifter', 'Blitz Clique Drifter', 'volt', 'Machine', 4, 1700, 2000, 'rare', {
    ...bz(), kw: ['twin'], text: 'Twin.\nWhen this deals battle damage to your opponent: draw 1 card. Once per turn by name.',
    fx: [hit(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.s.dmgStep && c.s.dmgStep.a === c.uid })],
    art: ['bot', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, type: 'walker' })],
  }),
  U('bz_nitro', 'Blitz Clique Nitro', 'volt', 'Machine', 4, 1600, 2500, 'rare', {
    ...bz(), text: 'Act (once per turn, Battle Phase only): Summon 1 Tier 4 or lower Blitz unit from your deck.',
    fx: [act(function* (c) { yield* c.summonFrom('deck', UF('blitz', { maxTier: 4 })); }, { once: true, battle: true, cond: (c) => inBattle(c) && c.canSummonFrom('deck', UF('blitz', { maxTier: 4 })) })],
    art: ['bot', pal('volt', { c: 0xff7a2c, c2: 0x15101f, type: 'mech' })],
  }),
  U('bz_vroom', 'Blitz Clique Leader Vroom', 'volt', 'Machine', 8, 3000, 5000, 'legendary', {
    ...bz(), limit: 1, kw: ['swift', 'twin'], text: 'Swift.\nTwin.\nYour other Blitz units have Swift.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'blitz') ? { kw: ['swift'] } : null))],
    art: ['bot', pal('volt', { c: 0x15101f, c2: 0xffe066, a: 0xd8432f, type: 'mech', size: 1.45 })],
  }),
  S('bz_turbo', 'Turbo Boost', 'quick', 'common', {
    ...bz(), text: 'Choose 1 Blitz unit you control: it gains 1000 ATK and Twin until the end of the turn.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, 1000, 0, { kw: ['twin'] }); }, { target: myUnit({ filter: { arch: 'blitz' } }) })],
    art: ['icon', { i: 'bolt', c: 0xffe066, c2: 0x15101f, a: 0xd8432f }],
  }),
  S('bz_pitstop', 'Pit Stop', 'normal', 'rare', {
    ...bz(), text: 'Summon 1 Tier 4 or lower Blitz unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('blitz', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('blitz', { maxTier: 4 })) })],
    art: ['icon', { i: 'wrench', c: 0xffe066, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  S('bz_speedway', 'Blitz Speedway', 'terrain', 'rare', {
    ...bz(), text: 'Blitz units gain 300 ATK and Swift.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'blitz') ? { atk: 300, kw: ['swift'] } : null))],
    art: ['icon', { i: 'arena', c: 0xffe066, c2: 0x15101f, a: 0xd8432f }],
  }),
  T('bz_pileup', 'Pile-Up', 'normal', 'common', {
    ...bz(), text: 'When an opponent\'s unit declares an attack: destroy it. If you control a Blitz unit, draw 1 card.',
    fx: [onAttack(function* (c, a) { if (live(c, a)) yield* c.destroy(a); if (c.units(c.me, { arch: 'blitz' }).length) yield* c.draw(1); })],
    art: ['icon', { i: 'quake', c: 0xffe066, c2: 0x15101f, a: 0xffffff }],
  }),
  B('bz_supercar', 'Blitz Clique Supercar', 'volt', 'Machine', 7, 2700, 4500, 'epic', [{ arch: 'blitz' }, { arch: 'blitz' }], '2 Blitz units', {
    ...bz(), kw: ['swift', 'twin', 'pierce'], text: 'Bond: 2 Blitz units.\nSwift.\nTwin.\nPierce.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { const [b] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' }); if (b != null) yield* c.destroy(b); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['bot', pal('volt', { c: 0xd8432f, c2: 0xffe066, type: 'mech', size: 1.3 })],
  }),

  // ================================================================ OVERDRIVE
  U('od_mechanic', 'Overdrive Mechanic', 'volt', 'Warrior', 3, 1200, 2000, 'common', {
    ...od(), text: 'Arrive: Add 1 Overdrive Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'overdrive', kind: 'trap' })],
    art: ['knight', pal('volt', { c: 0x5a6272, c2: 0xffe066, weapon: 'hammer', size: 0.8 })],
  }),
  U('od_warrior', 'Overdrive Warrior', 'volt', 'Warrior', 5, 2300, 3000, 'rare', {
    ...od(), text: 'Arrive: Add 1 Overdrive Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'overdrive', kind: 'spell' })],
    art: ['knight', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, weapon: 'sword', helm: 'visor' })],
  }),
  U('od_golem', 'Overdrive Golem', 'volt', 'Golem', 6, 2200, 5000, 'rare', {
    ...od(), kw: ['guard'], text: 'Guard.\nArrive: Add 1 Activate Overdrive from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ fn: (s, u, card, d) => d.id === 'od_activate' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { fn: (s, u, card, d) => d.id === 'od_activate' }).length > 0 })],
    art: ['golem', pal('volt', { c: 0x5a6272, c2: 0xffe066, shield: true })],
  }),
  U('od_dragon', 'Overdrive Red Dragon', 'volt', 'Dragon', 7, 2700, 5000, 'epic', {
    ...od(), text: 'Arrive: Destroy 1 unit your opponent controls with less ATK than this card.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppUnit({ test: (c, u) => c.atk(u) < c.atk(c.uid) }) })],
    art: ['drake', pal('volt', { c: 0xd8432f, c2: 0x15101f, wings: true, horns: true, size: 1.3 })],
  }),
  U('od_warrior_x', 'Overdrive Warrior /Assault', 'volt', 'Warrior', 7, 3000, 5000, 'epic', {
    ...od(), ascend: fromBase('od_warrior'), text: 'Ascend: from a face-up Overdrive Warrior.\nArrive: Destroy 1 card your opponent controls.\nFall: Summon 1 Overdrive Warrior from your grave.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }), fall(function* (c) { yield* c.summonFrom('grave', fromBase('od_warrior')); }, { cond: (c) => c.canSummonFrom('grave', fromBase('od_warrior')) })],
    art: ['knight', pal('volt', { c: 0x15101f, c2: 0xffe066, weapon: 'sword', helm: 'horned', cape: 0xd8432f, size: 1.3 })],
  }),
  U('od_golem_x', 'Overdrive Golem /Assault', 'volt', 'Golem', 8, 3000, 7500, 'epic', {
    ...od(), ascend: fromBase('od_golem'), kw: ['ward', 'sturdy', 'guard'], text: 'Ascend: from a face-up Overdrive Golem.\nWard.\nSturdy.\nGuard.\nArrive: Your opponent\'s units lose 1000 ATK until the end of the turn.\nFall: Summon 1 Overdrive Golem from your grave.',
    fx: [
      arrive(function* (c) { yield* c.buff(c.units(c.opp), -1000, 0); }, { cond: (c) => c.units(c.opp).length > 0 }),
      fall(function* (c) { yield* c.summonFrom('grave', fromBase('od_golem')); }, { cond: (c) => c.canSummonFrom('grave', fromBase('od_golem')) }),
    ],
    art: ['golem', pal('volt', { c: 0x15101f, c2: 0xffe066, shield: true, crown: true, size: 1.45 })],
  }),
  U('od_dragon_x', 'Overdrive Red Dragon /Assault', 'volt', 'Dragon', 9, 3500, 7000, 'legendary', {
    ...od(), limit: 1, ascend: fromBase('od_dragon'), text: 'Ascend: from a face-up Overdrive Red Dragon.\nArrive: Destroy every unit your opponent controls with less ATK than this card.\nFall: Summon 1 Overdrive Red Dragon from your grave.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid))); }, { cond: (c) => c.units(c.opp).length > 0 }), fall(function* (c) { yield* c.summonFrom('grave', fromBase('od_dragon')); }, { cond: (c) => c.canSummonFrom('grave', fromBase('od_dragon')) })],
    art: ['drake', pal('volt', { c: 0x15101f, c2: 0xd8432f, a: 0xffe066, wings: true, horns: true, armor: true, size: 1.6 })],
  }),
  S('od_charge', 'Overdrive Charge', 'normal', 'common', {
    ...od(), text: 'Summon 1 Overdrive unit from your deck that is not an /Assault form.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('overdrive', { fn: (s, u, card, d) => !d.ascend })); }, { cond: (c) => c.canSummonFrom('deck', UF('overdrive', { fn: (s, u, card, d) => !d.ascend })) })],
    art: ['icon', { i: 'battery', c: 0xffe066, c2: 0x2f5fa8, a: 0xd8432f }],
  }),
  S('od_reboot', 'Overdrive Reboot', 'quick', 'common', {
    ...od(), text: 'Summon 1 Overdrive unit from your grave that is not an /Assault form.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('overdrive', { fn: (s, u, card, d) => !d.ascend })); }, { cond: (c) => c.canSummonFrom('grave', UF('overdrive', { fn: (s, u, card, d) => !d.ascend })) })],
    art: ['icon', { i: 'loop', c: 0xffe066, c2: 0x15101f, a: 0xffffff }],
  }),
  T('od_activate', 'Activate Overdrive', 'normal', 'rare', {
    ...od(), text: 'Ascend Summon 1 Overdrive /Assault unit from your hand or deck onto its matching unit.',
    fx: [cast(function* (c) {
      const opts = [...c.hand(c.me, ASSAULT), ...c.deck(c.me, ASSAULT)].filter((u) => c.canAscend(u));
      const [u] = yield* c.choose(opts, { kind: 'summon', ai: 'best', prompt: 'Choose an /Assault form to Ascend Summon' });
      if (u != null) yield* c.ascend(u);
    }, { cond: (c) => [...c.hand(c.me, ASSAULT), ...c.deck(c.me, ASSAULT)].some((u) => c.canAscend(u)) })],
    art: ['icon', { i: 'bolt', c: 0xd8432f, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('od_core', 'Overdrive Core', 'volt', 'Machine', 6, 2200, 5000, 'rare', { min: 2, some: (d) => d.arch === 'overdrive' }, {
    ...od(), text: 'Stack: 2 or more units, including an Overdrive unit, with Tiers totalling 6.\nArrive: Add 1 Overdrive Trap from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'overdrive', kind: 'trap' }); }, { cond: (c) => c.deck(c.me, { arch: 'overdrive', kind: 'trap' }).length > 0 })],
    art: ['tower', pal('volt', { c: 0x5a6272, c2: 0xd8432f, size: 1.2 })],
  }),

  // ================================================================ STARSHARD
  U('sd_tuner', 'Starshard Tuner', 'volt', 'Machine', 1, 300, 1000, 'common', {
    ...sd(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Summon 1 Tier 2 or lower Starshard unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('starshard', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('starshard', { maxTier: 2 })) })],
    art: ['bot', pal('volt', { c: 0xeeeeee, c2: 0x9ff7ff, type: 'drone', size: 0.45 })],
  }),
  U('sd_quickling', 'Starshard Quickling', 'volt', 'Machine', 2, 700, 1500, 'common', {
    ...sd(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Add 1 Starshard Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'starshard', kind: 'spell' })],
    art: ['bot', pal('volt', { c: 0xffe066, c2: 0x9ff7ff, type: 'drone', size: 0.5 })],
  }),
  U('sd_junkknight', 'Starshard Junk Knight', 'volt', 'Warrior', 3, 1300, 2000, 'common', {
    ...sd(), text: 'Arrive: Summon 1 Tier 2 or lower unit from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', mono: false, maxTier: 2 }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { kind: 'unit', mono: false, maxTier: 2 }) })],
    art: ['knight', pal('volt', { c: 0x9aa0aa, c2: 0x2f5fa8, weapon: 'sword', helm: 'visor', size: 0.85 })],
  }),
  U('sd_hopper', 'Starshard Hopper', 'volt', 'Machine', 4, 1500, 2500, 'rare', {
    ...sd(), text: 'Fall: If this card was used as a Stack material, draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' })],
    art: ['bot', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, type: 'walker' })],
  }),
  S('sd_resonance', 'Starshard Resonance', 'normal', 'rare', {
    ...sd(), text: 'Stack Summon 1 Starshard Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'starshard' } }); }, { cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'starshard' }) })],
    art: ['icon', { i: 'star', c: 0x9ff7ff, c2: 0x15101f, a: 0xffffff }],
  }),
  S('sd_wish', 'Shooting Star Wish', 'quick', 'common', {
    ...sd(), text: 'Summon 1 Tier 2 or lower Starshard unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('starshard', { maxTier: 2 })); }, { cond: (c) => c.canSummonFrom('grave', UF('starshard', { maxTier: 2 })) })],
    art: ['icon', { i: 'comet', c: 0xffe066, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  T('sd_shield', 'Starshard Shield', 'normal', 'common', {
    ...sd(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Tier 2 or lower unit from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', { kind: 'unit', mono: false, maxTier: 2 }); })],
    art: ['icon', { i: 'shield', c: 0x9ff7ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('sd_junkwarrior', 'Starshard Junk Warrior', 'volt', 'Warrior', 5, 2300, 3500, 'rare', { min: 2, some: (d) => d.arch === 'starshard' }, {
    ...sd(), text: 'Stack: 2 or more units, including a Starshard unit, with Tiers totalling 5.\nGains ATK equal to the total ATK of your Tier 2 or lower units.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: Object.values(s.cards).filter((x) => x.zone === 'unit' && x.side === src.side && CARDS[x.id].tier <= 2).reduce((n, x) => n + (CARDS[x.id].atk || 0), 0) } : null))],
    art: ['knight', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, weapon: 'hammer', helm: 'visor', size: 1.15 })],
  }),
  M('sd_formula', 'Starshard Formula', 'volt', 'Machine', 7, 2400, 5000, 'epic', { min: 2, some: (d) => d.arch === 'starshard' }, {
    ...sd(), text: 'Stack: 2 or more units, including a Starshard unit, with Tiers totalling 7.\nArrive: Draw 2 cards.',
    fx: [arrive(function* (c) { yield* c.draw(2); })],
    art: ['bot', pal('volt', { c: 0x9ff7ff, c2: 0x2f5fa8, type: 'mech', size: 1.2 })],
  }),
  M('sd_stardragon', 'Starshard Dragon', 'volt', 'Dragon', 8, 2800, 6000, 'legendary', { min: 2, some: (d) => d.arch === 'starshard' }, {
    ...sd(), limit: 1, kw: ['ward', 'sturdy'], text: 'Stack: 2 or more units, including a Starshard unit, with Tiers totalling 8.\nWard.\nSturdy.\nArrive: Destroy 1 card your opponent controls.\nFall: Summon 1 Starshard unit from your grave.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }), fall(function* (c) { yield* c.summonFrom('grave', UF('starshard')); }, { cond: (c) => c.canSummonFrom('grave', UF('starshard')) })],
    art: ['drake', pal('volt', { c: 0xeefaff, c2: 0x9ff7ff, wings: true, size: 1.45 })],
  }),
  M('sd_majestic', 'Starshard Majestic Dragon', 'volt', 'Dragon', 10, 3500, 7500, 'epic', { min: 3, some: (d) => d.arch === 'starshard' }, {
    ...sd(), kw: ['ward'], text: 'Stack: 3 or more units, including a Starshard unit, with Tiers totalling 10.\nWard.\nArrive: Destroy every card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy([...c.units(c.opp), ...c.backs(c.opp)]); }, { cond: (c) => [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['drake', pal('volt', { c: 0xffffff, c2: 0xffe066, wings: true, horns: true, size: 1.6 })],
  }),

  // ================================================================ AGENTS
  U('sp_drone', 'Agent Gadget Drone', 'volt', 'Machine', 1, 300, 1000, 'common', {
    ...sp(), text: 'Arrive: Look at the top card of your opponent\'s deck. If it is a Spell or Trap, banish it; if it is a unit, draw 1 card.',
    fx: [arrive(function* (c) { const k = yield* reveal(c); if (k && k !== 'unit') yield* c.banish(topOf(c, c.opp)); else if (k === 'unit') yield* c.draw(1); }, { cond: (c) => topOf(c, c.opp) != null })],
    art: ['bot', pal('volt', { c: 0x15101f, c2: 0x9ff7ff, type: 'drone', size: 0.45 })],
  }),
  U('sp_quickfix', 'Agent Quick-Fix', 'volt', 'Warrior', 3, 1200, 2000, 'common', {
    ...sp(), text: 'Arrive: Summon 1 Tier 2 or lower Agent unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('agent', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('agent', { maxTier: 2 })) })],
    art: ['knight', pal('volt', { c: 0x15101f, c2: 0xd9a03c, weapon: 'staff', helm: 'visor', size: 0.8 })],
  }),
  U('sp_helix', 'Agent Double Helix', 'volt', 'Warrior', 4, 1500, 2500, 'common', {
    ...sp(), text: 'Arrive: Look at the top card of your opponent\'s deck; if it is a unit, add 1 Agent card from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { if ((yield* reveal(c)) === 'unit') yield* c.search({ arch: 'agent' }); }, { nameOnce: true, cond: (c) => topOf(c, c.opp) != null })],
    art: ['knight', pal('volt', { c: 0x2b2f3a, c2: 0xff86dd, weapon: 'sword', helm: 'visor' })],
  }),
  U('sp_tough', 'Agent Tough', 'volt', 'Warrior', 4, 1800, 3000, 'rare', {
    ...sp(), text: 'Act (once per turn): Look at the top card of your opponent\'s deck; if it is a unit, destroy 1 card they control.',
    fx: [act(function* (c) { if ((yield* reveal(c)) === 'unit') { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); } }, { once: true, cond: (c) => topOf(c, c.opp) != null })],
    art: ['knight', pal('volt', { c: 0x15101f, c2: 0xd8432f, weapon: 'hammer', helm: 'visor' })],
  }),
  U('sp_dandy', 'Agent Codename Dandy', 'volt', 'Warrior', 8, 2800, 6000, 'legendary', {
    ...sp(), limit: 1, text: 'Hand Act: If you control an Agent unit, summon this card.\nAct (once per turn): Look at the top card of your opponent\'s deck. Unit: destroy 1 unit they control. Spell: destroy 1 Spell or Trap they control. Trap: draw 1 card.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, { arch: 'agent' }).length > 0 }),
      act(function* (c) {
        const k = yield* reveal(c);
        const t = k === 'unit' ? c.units(c.opp) : k === 'spell' ? c.backs(c.opp) : [];
        if (k === 'trap') yield* c.draw(1);
        else if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }));
      }, { once: true, cond: (c) => topOf(c, c.opp) != null }),
    ],
    art: ['knight', pal('volt', { c: 0x15101f, c2: 0xffe066, weapon: 'sword', helm: 'crown', cape: 0xd8432f, size: 1.35 })],
  }),
  S('sp_resort', 'Agent Resort', 'terrain', 'rare', {
    ...sp(), text: 'Agent units gain 300 ATK.\nYour Agent units have Ward.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'agent') ? { atk: 300, ...(t.side === src.side ? { kw: ['ward'] } : {}) } : null))],
    art: ['icon', { i: 'map', c: 0x9ff7ff, c2: 0x15101f, a: 0xff86dd }],
  }),
  S('sp_mission', 'Agent Mission', 'quick', 'common', {
    ...sp(), text: 'Look at the top card of your opponent\'s deck. Unit: add 1 Agent unit from your deck to your hand. Spell: draw 1 card. Trap: banish it.',
    fx: [cast(function* (c) { const k = yield* reveal(c); if (k === 'unit') yield* c.search(UF('agent')); else if (k === 'spell') yield* c.draw(1); else if (k === 'trap') yield* c.banish(topOf(c, c.opp)); }, { cond: (c) => topOf(c, c.opp) != null })],
    art: ['icon', { i: 'eye', c: 0x9ff7ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('sp_sleeper', 'Agent Sleeper Cell', 'normal', 'rare', {
    ...sp(), text: 'When your opponent summons a unit: look at the top card of their deck; if it is a unit, destroy the summoned unit.',
    fx: [onSummon(function* (c, u) { if ((yield* reveal(c)) === 'unit' && live(c, u)) yield* c.destroy(u); }, (c) => topOf(c, c.opp) != null)],
    art: ['icon', { i: 'mask', c: 0x15101f, c2: 0x9ff7ff, a: 0xff4f6a }],
  }),
  B('sp_masterplan', 'Agent Master Plan', 'volt', 'Machine', 7, 2500, 5000, 'epic', [{ arch: 'agent' }, { arch: 'agent' }], '2 Agent units', {
    ...sp(), text: 'Bond: 2 Agent units.\nArrive: Look at the top 3 cards of your deck; add 1 of them to your hand. Put the rest on the bottom.',
    fx: [arrive(function* (c) { yield* c.excavate(3, {}); })],
    art: ['bot', pal('volt', { c: 0x15101f, c2: 0xffe066, type: 'mech', size: 1.25 })],
  }),

  // ================================================================ NUMERAL GATES
  U('nm_ekam', 'Numeral Gate Ekam', 'volt', 'Machine', 1, 1000, 1000, 'common', {
    ...nm(), text: 'Arrive: If Numeral Network is in play, summon 1 Numeral Gate with a different name from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('numeral', { maxTier: 1, notId: 'nm_ekam' })); }, { nameOnce: true, cond: (c) => hasNetwork(c) && c.canSummonFrom('deck', UF('numeral', { maxTier: 1, notId: 'nm_ekam' })) })],
    art: ['tower', pal('volt', { c: 0xffe066, c2: 0x15101f, size: 0.55 })],
  }),
  U('nm_dve', 'Numeral Gate Dve', 'volt', 'Machine', 1, 1000, 1000, 'common', {
    ...nm(), text: 'Arrive: Add 1 Numeral Network from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(NETWORK)],
    art: ['tower', pal('volt', { c: 0x9ff7ff, c2: 0x15101f, size: 0.55 })],
  }),
  U('nm_trini', 'Numeral Gate Trini', 'volt', 'Machine', 1, 1000, 1000, 'rare', {
    ...nm(), text: 'Fall: If this card was used as a Stack material, draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' })],
    art: ['tower', pal('volt', { c: 0xff86dd, c2: 0x15101f, size: 0.55 })],
  }),
  U('nm_catvari', 'Numeral Gate Catvari', 'volt', 'Machine', 1, 1000, 1000, 'rare', {
    ...nm(), text: 'Fall: Summon 1 Numeral Gate with a different name from your grave. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', UF('numeral', { maxTier: 1, notId: 'nm_catvari' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('numeral', { maxTier: 1, notId: 'nm_catvari' })) })],
    art: ['tower', pal('volt', { c: 0x4fd88a, c2: 0x15101f, size: 0.55 })],
  }),
  U('nm_wall', 'Numeral Wall', 'volt', 'Golem', 2, 0, 5000, 'common', {
    ...nm(), kw: ['guard'], text: 'Guard.\nArrive: Summon 1 Numeral Gate from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('numeral', { maxTier: 1 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('numeral', { maxTier: 1 })) })],
    art: ['golem', pal('volt', { c: 0x15101f, c2: 0xffe066, shield: true, size: 0.8 })],
  }),
  S('nm_network', 'Numeral Network', 'terrain', 'rare', {
    ...nm(), text: 'Numeral units gain 300 ATK.\nOnce per turn (Act): Stack Summon 1 Numeral Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'numeral') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'numeral' } }); }, { once: true, cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'numeral' }) })],
    art: ['icon', { i: 'orbit', c: 0xffe066, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  S('nm_calling', 'Numeral Calling', 'normal', 'common', {
    ...nm(), text: 'Summon up to 2 Numeral Gates with different names from your deck.',
    fx: [cast(function* (c) {
      const a = yield* c.summonFrom('deck', UF('numeral', { maxTier: 1 }));
      if (a.length) yield* c.summonFrom('deck', UF('numeral', { maxTier: 1, notId: c.d(a[0]).id }));
    }, { cond: (c) => c.canSummonFrom('deck', UF('numeral', { maxTier: 1 })) })],
    art: ['icon', { i: 'portal', c: 0xffe066, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  S('nm_recreation', 'Numeral Re-Creation', 'quick', 'rare', {
    ...nm(), text: 'Add 1 Numeral card from your grave to your hand, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.recover({ arch: 'numeral' }); yield* c.draw(1); }, { cond: (c) => c.grave(c.me, { arch: 'numeral' }).length > 0 })],
    art: ['icon', { i: 'loop', c: 0xffe066, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  T('nm_revision', 'Numeral Revision', 'normal', 'rare', {
    ...nm(), text: 'When your opponent activates a card or effect, if you control a Numeral Forge unit: negate the activation.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'activate', cond: (c) => c.units(c.me, { arch: 'numeral', mono: true }).length > 0 })],
    art: ['icon', { i: 'seal', c: 0xffe066, c2: 0x15101f, a: 0xff4f6a }],
  }),
  M('nm_gatezero', 'Numeral Gate Zero', 'volt', 'Machine', 2, 1500, 4000, 'epic', { min: 2, max: 2, each: (d) => d.tier === 1 }, {
    ...nm(), text: 'Stack: 2 Tier 1 units.\nArrive: Summon up to 2 Numeral Gates from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('numeral', { maxTier: 1 }), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('numeral', { maxTier: 1 })) })],
    art: ['tower', pal('volt', { c: 0xeeeeee, c2: 0xffe066, size: 1.0 })],
  }),
  M('nm_dragon', 'Numeral Dragon', 'volt', 'Dragon', 2, 3000, 6000, 'legendary', { min: 2, max: 2, each: (d) => d.tier === 1, some: (d) => d.arch === 'numeral' }, {
    ...nm(), limit: 1, text: 'Stack: 2 Tier 1 units, including a Numeral unit.\nArrive: Destroy every other card on the field.',
    fx: [arrive(function* (c) { yield* c.destroy([...c.units(c.me), ...c.units(c.opp), ...c.backs(c.me), ...c.backs(c.opp)].filter((u) => u !== c.uid)); })],
    art: ['drake', pal('volt', { c: 0xffe066, c2: 0x15101f, a: 0x9ff7ff, wings: true, horns: true, size: 1.5 })],
  }),

  // ================================================================ STREET PUNKS
  U('pu_drummer', 'Street Punk Drummer', 'volt', 'Psychic', 2, 800, 1500, 'common', {
    ...pu(), text: 'Arrive: Pay 600 LP; summon 1 Tier 3 or lower Street Punk unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.payLp(PAY); yield* c.summonFrom('deck', UF('punk', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => canPay(c) && c.canSummonFrom('deck', UF('punk', { maxTier: 3 })) })],
    art: ['mage', pal('volt', { c: 0xff4fd8, c2: 0x15101f, hat: 'point', size: 0.6 })],
  }),
  U('pu_rocker', 'Street Punk Rocker', 'volt', 'Psychic', 3, 1200, 2000, 'common', {
    ...pu(), text: 'Arrive: Pay 600 LP; add 1 Street Punk card from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.payLp(PAY); yield* c.search({ arch: 'punk' }); }, { nameOnce: true, cond: (c) => canPay(c) && c.deck(c.me, { arch: 'punk' }).length > 0 })],
    art: ['mage', pal('volt', { c: 0xd8ff3a, c2: 0x15101f, hat: 'point', size: 0.7 })],
  }),
  U('pu_vocalist', 'Street Punk Vocalist', 'volt', 'Psychic', 4, 1700, 2500, 'rare', {
    ...pu(), text: 'Act (once per turn): Pay 600 LP; destroy 1 Spell or Trap your opponent controls.',
    fx: [act(function* (c) { yield* c.payLp(PAY); if (live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: oppBack(), cond: canPay })],
    art: ['mage', pal('volt', { c: 0xff4fd8, c2: 0xffe066, hat: 'crown' })],
  }),
  U('pu_liondancer', 'Street Punk Lion Dancer', 'volt', 'Beast', 5, 2000, 3000, 'rare', {
    ...pu(), text: 'Ambush: When your opponent activates a card or effect: pay 600 LP; summon this card from your hand.',
    fx: [ambush('activate', function* (c) { yield* c.payLp(PAY); if (canSelf(c)) yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && canPay(c) })],
    art: ['beast', pal('volt', { c: 0xd8432f, c2: 0xffe066, ears: 'round', tail: 'bushy' })],
  }),
  U('pu_ukiyo', 'Street Punk Legend Ukiyo', 'volt', 'Psychic', 8, 2800, 6000, 'legendary', {
    ...pu(), limit: 1, text: 'Arrive: Pay 600 LP; destroy up to 2 cards your opponent controls.\nGains 300 ATK for each other Street Punk unit you control.',
    fx: [
      arrive(function* (c) { yield* c.payLp(PAY); yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }), cond: canPay }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * Object.values(s.cards).filter((x) => x.zone === 'unit' && x.side === src.side && x.uid !== src.uid && CARDS[x.id].arch === 'punk').length } : null)),
    ],
    art: ['mage', pal('volt', { c: 0x15101f, c2: 0xff4fd8, a: 0xd8ff3a, hat: 'crown', staff: true, size: 1.4 })],
  }),
  S('pu_dragonshow', 'Amazing Dragon Show', 'normal', 'rare', {
    ...pu(), text: 'Pay 600 LP; summon 1 Tier 4 or lower Street Punk unit from your deck.',
    fx: [cast(function* (c) { yield* c.payLp(PAY); yield* c.summonFrom('deck', UF('punk', { maxTier: 4 })); }, { cond: (c) => canPay(c) && c.canSummonFrom('deck', UF('punk', { maxTier: 4 })) })],
    art: ['icon', { i: 'flame', c: 0xff4fd8, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('pu_jam', 'Jam Session', 'quick', 'common', {
    ...pu(), text: 'Pay 600 LP; draw 1 card.',
    fx: [cast(function* (c) { yield* c.payLp(PAY); yield* c.draw(1); }, { cond: canPay })],
    art: ['icon', { i: 'note', c: 0xd8ff3a, c2: 0x15101f, a: 0xff4fd8 }],
  }),
  S('pu_stage', 'Punk Stage', 'terrain', 'rare', {
    ...pu(), text: 'Street Punk units gain 300 ATK.\nAt the start of its controller\'s turn: they gain 600 LP.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'punk') ? { atk: 300 } : null)), atStart(function* (c) { yield* c.heal(c.me, PAY); })],
    art: ['icon', { i: 'arena', c: 0xff4fd8, c2: 0x15101f, a: 0xd8ff3a }],
  }),
  T('pu_moshpit', 'Mosh Pit', 'normal', 'common', {
    ...pu(), text: 'When an opponent\'s unit declares an attack: pay 600 LP; destroy it.',
    fx: [onAttack(function* (c, a) { yield* c.payLp(PAY); if (live(c, a)) yield* c.destroy(a); }, canPay)],
    art: ['icon', { i: 'quake', c: 0xff4fd8, c2: 0x15101f, a: 0xffffff }],
  }),
  M('pu_supergroup', 'Street Punk Supergroup', 'volt', 'Psychic', 7, 2600, 5000, 'epic', { min: 2, some: (d) => d.arch === 'punk' }, {
    ...pu(), text: 'Stack: 2 or more units, including a Street Punk unit, with Tiers totalling 7.\nArrive: Pay 600 LP; destroy 1 card your opponent controls, then draw 1 card.',
    fx: [arrive(function* (c) { yield* c.payLp(PAY); if (live(c, c.target)) yield* c.destroy(c.target); yield* c.draw(1); }, { target: oppField(), cond: canPay })],
    art: ['mage', pal('volt', { c: 0xff4fd8, c2: 0xd8ff3a, hat: 'crown', size: 1.25 })],
  }),
];

export const NX_VOLT_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_VOLT = {
  blitz: { name: 'Blitz Clique', el: 'volt', blurb: 'Street racers that attack fast, often and straight past your units.' },
  overdrive: { name: 'Overdrive', el: 'volt', blurb: 'Units that switch into their /Assault forms through a Trap.' },
  starshard: { name: 'Starshard', el: 'volt', blurb: 'Little tuners that Stack into star dragons.' },
  agent: { name: 'Agents', el: 'volt', blurb: 'Spies who peek at the top of your opponent\'s deck and act on what they see.' },
  numeral: { name: 'Numeral Gates', el: 'volt', blurb: 'Tier 1 gates that open onto a dragon that wipes the field.' },
  punk: { name: 'Street Punks', el: 'volt', blurb: 'Street performers who pay LP for every trick.' },
};
export const DECKS_VOLT = buildDecks(LIST, {
  blitz: { name: 'Blitz Clique Rally', master: 'Blitz Clique Grand Prix', mascot: 'bz_vroom', blurb: 'Swift racers that hit twice.' },
  overdrive: { name: 'Overdrive Garage', master: 'Overdrive Assault', mascot: 'od_dragon_x', blurb: 'Switch your units into their /Assault forms.' },
  starshard: { name: 'Starshard Tuning', master: 'Starshard Accel', mascot: 'sd_stardragon', blurb: 'Tune up small units into star dragons.' },
  agent: { name: 'Agent Network', master: 'Agent Black Ops', mascot: 'sp_dandy', blurb: 'Read your opponent\'s deck and strike.' },
  numeral: { name: 'Numeral Gates', master: 'Numeral Network', mascot: 'nm_dragon', blurb: 'Open the gates and wipe the field.' },
  punk: { name: 'Street Punk Band', master: 'Street Punk Legends', mascot: 'pu_ukiyo', blurb: 'Pay LP, put on a show.' },
});
export const SOLO_VOLT = buildSolo(LIST, {
  blitz: { path: 'The Blitz Speedway', people: [['Rookie', 'Driver', 'Fast, faster, out of fuel.'], ['Racer', 'Street Racer', 'The racer boosts the whole team.'], ['Supercar', 'Pit Crew Chief', 'Swift, Twin and Pierce all at once.'], ['Vroom', 'Clique Leader', 'He never brakes.']] },
  overdrive: { path: 'The Overdrive Garage', people: [['Mechanic', 'Grease Monkey', 'She keeps the Trap that changes everything.'], ['Warrior', 'Test Pilot', 'He flips into /Assault mode mid-fight.'], ['Golem', 'Heavy Unit', 'The /Assault Golem does not move. Ever.'], ['Red Dragon', 'Assault Dragon', 'The final form of the red dragon.']] },
  starshard: { path: 'The Starshard Observatory', people: [['Tuner', 'Little Star', 'A small star that tunes the bigger ones.'], ['Junk Knight', 'Scrap Knight', 'He builds heroes out of scrap.'], ['Junk Warrior', 'Champion', 'Every small unit makes him stronger.'], ['Star Dragon', 'Starshard Dragon', 'The dragon of the shooting stars.']] },
  agent: { path: 'Agent HQ', people: [['Drone', 'Gadget', 'It reads the top of your deck.'], ['Double Helix', 'Field Agent', 'She guesses right more often than not.'], ['Tough', 'Muscle', 'He hits whatever the deck tells him to.'], ['Dandy', 'Codename Dandy', 'The best spy alive, and he knows it.']] },
  numeral: { path: 'The Numeral Gates', people: [['Ekam', 'Gate One', 'The first gate opens the others.'], ['Dve', 'Gate Two', 'Two gates, one network.'], ['Gate Zero', 'Gate Zero', 'Where all numbers begin.'], ['Numeral Dragon', 'The End', 'The dragon that counts the field down to zero.']] },
  punk: { path: 'The Punk Stage', people: [['Drummer', 'Drummer', 'He pays for every beat.'], ['Rocker', 'Guitarist', 'Six strings, six hundred LP.'], ['Lion Dancer', 'Performer', 'The lion dances in on your turn.'], ['Ukiyo', 'Legend', 'The legend of the street. Pay up.']] },
});
