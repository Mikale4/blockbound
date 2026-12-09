// Newest Stone archetypes.
//   Overlords     boss monsters that spend their own minions as fuel            (Generaider)
//   Fossil Lab    dinosaurs spliced together in a laboratory                    (GMX)
//   Alloy         metal Scales that destroy their own cards to forge new ones   (Metalfoes)
//   Codex Engines Scale machines that release giant programs without offerings  (Qliphort)
//   Quickmetal    Traps that turn units into metal monsters                     (Metalmorph)
//   Elder Draco   dragons offered Lasting Spells and Traps instead of units     (True Draco)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atStart, watch, leave, backAct, canSelf,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, fromForge, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, setTrap, arriveSearch, castSearch, onAttack, onSummon, scaleFx, scaleText, buildDecks, buildSolo, archOffer } from './nxkit.js';

const ov = A('overlord'), gx = A('fossil'), al = A('alloy'), cx = A('codex'), qm = A('quickmetal'), ed = A('eldraco');
const DINO = { kind: 'unit', kin: 'Dinosaur', mono: false };
const asBond = (c) => c.extra.reason === 'bond';
const offered = (c) => c.extra.reason === 'offer';
const bySkill = (c) => c.how(c.uid) === 'special';
// Offer 1 unit you control as an effect's cost (it goes to the grave).
function* offerOne(c, f = {}) {
  const [m] = yield* c.choose(c.units(c.me, f).filter((u) => u !== c.uid), { kind: 'pick', ai: 'low', prompt: 'Offer 1 unit you control' });
  if (m == null) return false;
  yield* c.toGrave(m);
  return true;
}
const LASTING = { fn: (s, u, card, d) => d.kind !== 'unit' && d.sub === 'cont' };
const matsKinds = (c) => (c.mats(c.uid) || []).map((u) => c.d(u));

const LIST = [
  // ================================================================ OVERLORDS
  U('ov_minion', 'Overlord Minion', 'stone', 'Warrior', 2, 900, 1500, 'common', {
    ...ov(), text: 'Arrive: Add 1 Overlord unit from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(UF('overlord', { notId: 'ov_minion' }))],
    art: ['imp', pal('stone', { c: 0x6a8a3a, c2: 0x5a6272, size: 0.55 })],
  }),
  U('ov_herald', 'Overlord Herald', 'stone', 'Fiend', 3, 1200, 2000, 'common', {
    ...ov(), text: 'Fall: Summon 1 Tier 4 or lower Overlord unit from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', UF('overlord', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('overlord', { maxTier: 4 })) })],
    art: ['imp', pal('stone', { c: 0x5a6272, c2: 0xd9a03c, horns: true, size: 0.7 })],
  }),
  U('ov_dragons', 'Overlord of Dragons', 'stone', 'Dragon', 9, 3000, 6000, 'epic', {
    ...ov(), offer: archOffer('overlord'), text: 'If you control an Overlord unit, this needs only 1 offering.\nAct (once per turn): Offer 1 other unit you control; destroy 1 card your opponent controls.',
    fx: [act(function* (c) { if ((yield* offerOne(c)) && live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: oppField(), cond: (c) => c.units(c.me).some((u) => u !== c.uid) })],
    art: ['drake', pal('stone', { c: 0x3b4252, c2: 0xd9a03c, wings: true, horns: true, armor: true, size: 1.45 })],
  }),
  U('ov_giants', 'Overlord of Giants', 'stone', 'Golem', 9, 2800, 8000, 'epic', {
    ...ov(), offer: archOffer('overlord'), text: 'If you control an Overlord unit, this needs only 1 offering.\nAct (once per turn): Offer 1 other unit you control; draw 2 cards.',
    fx: [act(function* (c) { if (yield* offerOne(c)) yield* c.draw(2); }, { once: true, cond: (c) => c.units(c.me).some((u) => u !== c.uid) })],
    art: ['golem', pal('stone', { c: 0x9a8a7a, c2: 0xd9a03c, crown: true, size: 1.5 })],
  }),
  U('ov_storms', 'Overlord of Storms', 'stone', 'Bird', 9, 3000, 6000, 'epic', {
    ...ov(), offer: archOffer('overlord'), text: 'If you control an Overlord unit, this needs only 1 offering.\nAct (once per turn): Offer 1 other unit you control; return up to 2 cards your opponent controls to the hand.',
    fx: [act(function* (c) { if (yield* offerOne(c)) yield* c.bounce(c.targets.filter((u) => live(c, u))); }, { once: true, target: oppField({ count: 2, min: 1 }), cond: (c) => c.units(c.me).some((u) => u !== c.uid) })],
    art: ['bird', pal('stone', { c: 0x5a6272, c2: 0x9ff7ff, kind: 'hawk', size: 1.45 })],
  }),
  U('ov_supreme', 'Overlord Supreme Ruler', 'stone', 'Fiend', 10, 3500, 8000, 'legendary', {
    ...ov(), limit: 1, text: 'Arrive: Summon up to 2 Overlord units from your grave.\nYour Overlord units have Ward.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', UF('overlord'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('overlord')) }),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'overlord') ? { kw: ['ward'] } : null)),
    ],
    art: ['imp', pal('stone', { c: 0x15101f, c2: 0xd9a03c, a: 0xff4f6a, wings: true, horns: true, crown: true, size: 1.6 })],
  }),
  S('ov_day', 'Day of the Overlords', 'normal', 'rare', {
    ...ov(), text: 'Add 1 Overlord unit from your deck to your hand, then summon 1 Tier 4 or lower Overlord unit from your deck.',
    fx: [cast(function* (c) { yield* c.search(UF('overlord')); yield* c.summonFrom('deck', UF('overlord', { maxTier: 4 })); }, { cond: (c) => c.deck(c.me, UF('overlord')).length > 0 })],
    art: ['icon', { i: 'crown', c: 0xd9a03c, c2: 0x3b4252, a: 0xff4f6a }],
  }),
  S('ov_throne', 'Overlord Throne', 'terrain', 'rare', {
    ...ov(), easyOffer: (s, src, { p, d }) => p === src.side && d.arch === 'overlord',
    text: 'Overlord units gain 300 ATK.\nIts controller needs 1 fewer offering to Normal Summon Overlord units.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'overlord') ? { atk: 300 } : null))],
    art: ['icon', { i: 'arena', c: 0xd9a03c, c2: 0x15101f, a: 0xff4f6a }],
  }),
  T('ov_decree', 'Overlord Decree', 'normal', 'common', {
    ...ov(), text: 'When your opponent summons a unit: offer 1 Overlord unit you control; destroy that unit.',
    fx: [onSummon(function* (c, u) { if ((yield* offerOne(c, { arch: 'overlord' })) && live(c, u)) yield* c.destroy(u); }, (c) => c.units(c.me, { arch: 'overlord' }).length > 0)],
    art: ['icon', { i: 'scroll', c: 0xd9a03c, c2: 0x15101f, a: 0xffffff }],
  }),
  M('ov_fortress', 'Overlord Fortress', 'stone', 'Golem', 7, 2400, 7000, 'rare', { min: 2, some: (d) => d.arch === 'overlord' }, {
    ...ov(), kw: ['guard'], text: 'Stack: 2 or more units, including an Overlord unit, with Tiers totalling 7.\nGuard.\nArrive: Add 1 Overlord unit from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover(UF('overlord')); }, { cond: (c) => c.grave(c.me, UF('overlord')).length > 0 })],
    art: ['tower', pal('stone', { c: 0x3b4252, c2: 0xd9a03c, size: 1.3 })],
  }),
  B('ov_colossus', 'Overlord Colossus', 'stone', 'Golem', 10, 3400, 8000, 'epic', [{ arch: 'overlord' }, { arch: 'overlord' }], '2 Overlord units', {
    ...ov(), text: 'Bond: 2 Overlord units.\nArrive: Destroy every card in your opponent\'s back row.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['golem', pal('stone', { c: 0x15101f, c2: 0xd9a03c, crown: true, size: 1.6 })],
  }),

  // ================================================================ FOSSIL LAB
  U('gx_egg', 'Fossil Egg', 'stone', 'Dinosaur', 1, 0, 2000, 'common', {
    ...gx(), text: 'At the start of your turn: send this card to the grave; summon 1 Tier 4 or lower Dinosaur from your deck.',
    fx: [atStart(function* (c) { yield* c.toGrave(c.uid); yield* c.summonFrom('deck', { ...DINO, maxTier: 4 }); }, { cond: (c) => c.deck(c.me, { ...DINO, maxTier: 4 }).length > 0 })],
    art: ['egg', pal('stone', { c: 0xd9c8a0, c2: 0x6e4a28, size: 0.5 })],
  }),
  U('gx_raptor', 'Lab Raptor', 'stone', 'Dinosaur', 3, 1300, 2000, 'common', {
    ...gx(), text: 'Arrive: Add 1 Fossil Lab Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'fossil', kind: 'spell' })],
    art: ['lizard', pal('stone', { c: 0x6a8a3a, c2: 0xd9a03c, size: 0.7 })],
  }),
  U('gx_pteranodon', 'Lab Pteranodon', 'stone', 'Dinosaur', 4, 1700, 2500, 'rare', {
    ...gx(), text: 'Fall: If this card was used as a Bond material, summon 1 Tier 4 or lower Dinosaur from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', { ...DINO, maxTier: 4 }); }, { nameOnce: true, cond: (c) => asBond(c) && c.canSummonFrom('deck', { ...DINO, maxTier: 4 }) })],
    art: ['bird', pal('stone', { c: 0x9a6a3c, c2: 0x6a8a3a, size: 0.85 })],
  }),
  U('gx_triceratops', 'Lab Triceratops', 'stone', 'Dinosaur', 4, 1600, 4000, 'rare', {
    ...gx(), kw: ['guard'], text: 'Guard.\nFall: If this card was used as a Bond material, draw 1 card.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: asBond })],
    art: ['beast', pal('stone', { c: 0x6a8a3a, c2: 0xd9c8a0, horns: true, size: 0.95 })],
  }),
  S('gx_lab', 'Fossil Lab', 'terrain', 'rare', {
    ...gx(), text: 'Dinosaurs gain 300 ATK.\nOnce per turn (Act): Bond Summon 1 Fossil Lab Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && CARDS[t.id].kin === 'Dinosaur' ? { atk: 300 } : null)),
      act(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'fossil' } }); }, { once: true, cond: (c) => c.canBondFromForge(true, false, { arch: 'fossil' }) })],
    art: ['icon', { i: 'potion', c: 0x6a8a3a, c2: 0x3b4252, a: 0x7cf0ff }],
  }),
  S('gx_dna', 'DNA Splice', 'normal', 'rare', {
    ...gx(), text: 'Bond Summon 1 Fossil Lab Forge unit, using units from your field and deck as materials (deck materials go to the grave).',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: false, deck: true, f: { arch: 'fossil' } }); }, { cond: (c) => c.canBondFromForge(false, true, { arch: 'fossil' }) })],
    art: ['icon', { i: 'loop', c: 0x7cf0ff, c2: 0x3b4252, a: 0x6a8a3a }],
  }),
  T('gx_breach', 'Containment Breach', 'normal', 'common', {
    ...gx(), text: 'When an opponent\'s unit declares an attack: negate the attack, then Bond Summon 1 Fossil Lab Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.bondFromForge({ grave: true, f: { arch: 'fossil' } }); })],
    art: ['icon', { i: 'cage', c: 0x6a8a3a, c2: 0x15101f, a: 0xff4f6a }],
  }),
  B('gx_spinosaur', 'Lab Spinosaur', 'stone', 'Dinosaur', 6, 2300, 4500, 'rare', [{ arch: 'fossil' }, { kind: 'unit' }], '1 Fossil Lab unit + 1 unit', {
    ...gx(), text: 'Bond: 1 Fossil Lab unit + 1 unit.\nArrive: Destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['lizard', pal('stone', { c: 0x6e4a28, c2: 0xd8432f, spikes: true, size: 1.2 })],
  }),
  B('gx_rex', 'Lab Rex', 'stone', 'Dinosaur', 7, 2800, 5000, 'epic', [{ kin: 'Dinosaur' }, { kin: 'Dinosaur' }], '2 Dinosaurs', {
    ...gx(), kw: ['pierce'], text: 'Bond: 2 Dinosaurs.\nPierce.\nArrive: Destroy 1 unit your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppUnit() })],
    art: ['lizard', pal('stone', { c: 0x4a6a2a, c2: 0xd9c8a0, size: 1.35 })],
  }),
  B('gx_omega', 'Gene Lab Omega Rex', 'stone', 'Dinosaur', 10, 3500, 8000, 'legendary', [{ kin: 'Dinosaur' }, { kin: 'Dinosaur' }, { kin: 'Dinosaur' }], '3 Dinosaurs', {
    ...gx(), limit: 1, kw: ['ward', 'twin'], text: 'Bond: 3 Dinosaurs.\nWard.\nTwin.\nArrive: Destroy every unit your opponent controls with less ATK than this card.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid))); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['lizard', pal('stone', { c: 0x15101f, c2: 0x7cf0ff, spikes: true, size: 1.6 })],
  }),

  // ================================================================ ALLOY
  U('al_steelen', 'Alloy Steelen', 'stone', 'Psychic', 3, 1100, 2500, 'common', {
    ...al(), scale: 2, text: scaleText(2) + '\nBack Act (once per turn): Destroy 1 other card you control; set 1 Alloy Spell or Trap from your deck.',
    fx: [...scaleFx(), backAct(function* (c) {
      const mine = [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
      const [m] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 other card you control' });
      if (m == null) return;
      yield* c.destroy(m);
      const opts = c.deck(c.me, { arch: 'alloy', fn: (s, u, card, d) => d.kind !== 'unit' && d.sub !== 'terrain' });
      const [x] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Alloy Spell or Trap' });
      if (x != null) yield* c.setCard(x);
    }, { once: true, cond: (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => u !== c.uid) && c.deck(c.me, { arch: 'alloy', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['knight', pal('stone', { c: 0x9aa0aa, c2: 0x2f5fa8, weapon: 'hammer', size: 0.8 })],
  }),
  U('al_silverd', 'Alloy Silverd', 'stone', 'Psychic', 4, 1600, 2500, 'rare', {
    ...al(), scale: 7, text: scaleText(7) + '\nFall: If this card was destroyed by a card effect, add 1 Alloy card from your deck to your hand.',
    fx: [...scaleFx(), fall(function* (c) { yield* c.search({ arch: 'alloy' }); }, { nameOnce: true, cond: (c) => c.extra.reason === 'effect' && c.deck(c.me, { arch: 'alloy' }).length > 0 })],
    art: ['knight', pal('stone', { c: 0xcfd6e0, c2: 0x5a6272, weapon: 'sword', helm: 'visor' })],
  }),
  U('al_goldriver', 'Alloy Goldriver', 'stone', 'Psychic', 4, 1900, 2500, 'rare', {
    ...al(), text: 'Fall: If this card was destroyed by a card effect, add 1 Alloy card from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'alloy' }); }, { nameOnce: true, cond: (c) => c.extra.reason === 'effect' && c.deck(c.me, { arch: 'alloy' }).length > 0 })],
    art: ['knight', pal('stone', { c: 0xffd23c, c2: 0x6e4a28, weapon: 'spear', helm: 'plume' })],
  }),
  U('al_volflame', 'Alloy Volflame', 'stone', 'Psychic', 5, 2100, 3000, 'rare', {
    ...al(), text: 'Arrive: Destroy 1 other card you control; destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) {
      const mine = [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
      const [m] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 other card you control' });
      if (m == null) return;
      yield* c.destroy(m);
      if (live(c, c.target)) yield* c.destroy(c.target);
    }, { target: oppField(), cond: (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => u !== c.uid) })],
    art: ['knight', pal('stone', { c: 0xd8432f, c2: 0x9aa0aa, weapon: 'hammer', helm: 'horned' })],
  }),
  S('al_fusion', 'Alloy Fusion', 'normal', 'rare', {
    ...al(), text: 'Bond Summon 1 Alloy Forge unit, using units from your field (back row included) and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { const pool = [...c.forgePool({ grave: true }), ...c.backs(c.me, { kind: 'unit' })]; yield* c.bondUsing(pool, { arch: 'alloy', mono: true }); }, {
      cond: (c) => c.canBondUsing([...c.forgePool({ grave: true }), ...c.backs(c.me, { kind: 'unit' })], { arch: 'alloy', mono: true }),
    })],
    art: ['icon', { i: 'anvil', c: 0x9aa0aa, c2: 0x3b4252, a: 0xd8432f }],
  }),
  S('al_reforge', 'Alloy Reforge', 'quick', 'common', {
    ...al(), text: 'Add 1 Alloy unit from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.recover(UF('alloy')); }, { cond: (c) => c.grave(c.me, UF('alloy')).length > 0 })],
    art: ['icon', { i: 'hammer', c: 0x9aa0aa, c2: 0x15101f, a: 0xffd23c }],
  }),
  T('al_counter', 'Alloy Counter', 'normal', 'common', {
    ...al(), text: 'When an opponent\'s unit declares an attack: destroy 1 card you control; destroy the attacker.',
    fx: [onAttack(function* (c, a) {
      const mine = [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
      const [m] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 card you control' });
      if (m == null) return;
      yield* c.destroy(m);
      if (live(c, a)) yield* c.destroy(a);
    }, (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => u !== c.uid))],
    art: ['icon', { i: 'shield', c: 0x9aa0aa, c2: 0x15101f, a: 0xd8432f }],
  }),
  B('al_orichalc', 'Alloy Orichalc', 'stone', 'Psychic', 6, 2300, 4500, 'rare', [{ arch: 'alloy' }, { arch: 'alloy' }], '2 Alloy units', {
    ...al(), text: 'Bond: 2 Alloy units.\nArrive: Destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['knight', pal('stone', { c: 0x9ff7ff, c2: 0x5a6272, weapon: 'sword', helm: 'crown' })],
  }),
  B('al_rhodo', 'Alloy Crimson Rhodo', 'stone', 'Psychic', 8, 2800, 6000, 'epic', [{ arch: 'alloy' }, { kind: 'unit' }], '1 Alloy unit + 1 unit', {
    ...al(), text: 'Bond: 1 Alloy unit + 1 unit.\nArrive: Destroy up to 2 cards your opponent controls.\nGains 300 ATK for each card in your back row.',
    fx: [
      arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * s.players[src.side].back.filter((u) => u != null).length } : null)),
    ],
    art: ['knight', pal('stone', { c: 0xd8432f, c2: 0xcfd6e0, weapon: 'hammer', helm: 'horned', size: 1.3 })],
  }),
  B('al_adamante', 'Alloy Adamante Prime', 'stone', 'Psychic', 10, 3400, 8000, 'legendary', [{ arch: 'alloy' }, { arch: 'alloy' }, { arch: 'alloy' }], '3 Alloy units', {
    ...al(), limit: 1, text: 'Bond: 3 Alloy units.\nArrive: Destroy every card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy([...c.units(c.opp), ...c.backs(c.opp)]); }, { cond: (c) => [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['knight', pal('stone', { c: 0xeefaff, c2: 0xffd23c, weapon: 'sword', helm: 'crown', wings: true, size: 1.55 })],
  }),

  // ================================================================ CODEX ENGINES
  U('cx_scout', 'Codex Scout', 'stone', 'Machine', 4, 1000, 2500, 'common', {
    ...cx(), scale: 1, text: scaleText(1) + '\nBack Act (once per turn): Pay 800 LP; add 1 Codex card from your deck to your hand.',
    fx: [...scaleFx(), backAct(function* (c) { yield* c.payLp(800); yield* c.search({ arch: 'codex' }); }, { once: true, cond: (c) => c.lp(c.me) > 800 && c.deck(c.me, { arch: 'codex' }).length > 0 })],
    art: ['bot', pal('stone', { c: 0xeeeeee, c2: 0x9ff7ff, type: 'drone', size: 0.7 })],
  }),
  U('cx_monolith', 'Codex Monolith', 'stone', 'Machine', 4, 1200, 3000, 'common', {
    ...cx(), scale: 9, text: scaleText(9) + '\nCodex units you summon with a Scale gain 300 ATK.',
    fx: [...scaleFx()],
    art: ['tower', pal('stone', { c: 0xeeeeee, c2: 0xffd23c, size: 0.9 })],
  }),
  U('cx_disk', 'Codex Disk', 'stone', 'Machine', 5, 2000, 3500, 'rare', {
    ...cx(), text: 'Arrive: If this card was summoned by an effect, draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: bySkill })],
    art: ['orb', pal('stone', { c: 0xeeeeee, c2: 0x2f5fa8, kind: 'disk', size: 0.9 })],
  }),
  U('cx_helix', 'Codex Helix', 'stone', 'Machine', 6, 2200, 4000, 'rare', {
    ...cx(), text: 'Arrive: If this card was summoned by an effect, destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack(), cond: bySkill })],
    art: ['bot', pal('stone', { c: 0xeeeeee, c2: 0xd8432f, type: 'walker' })],
  }),
  U('cx_genome', 'Codex Genome', 'stone', 'Machine', 6, 2400, 5000, 'epic', {
    ...cx(), text: 'Fall: If this card was offered, destroy 1 card your opponent controls.',
    fx: [fall(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); }, { cond: (c) => offered(c) && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['bot', pal('stone', { c: 0xeeeeee, c2: 0x4fd88a, type: 'mech' })],
  }),
  U('cx_carrier', 'Codex Carrier', 'stone', 'Machine', 8, 2800, 6500, 'epic', {
    ...cx(), kw: ['ward'], text: 'Ward.\nArrive: If this card was summoned by an effect, destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }), cond: bySkill })],
    art: ['bot', pal('stone', { c: 0xeeeeee, c2: 0x15101f, type: 'mech', size: 1.35 })],
  }),
  U('cx_apocrypha', 'Codex Apocrypha', 'stone', 'Machine', 10, 4000, 8000, 'legendary', {
    ...cx(), limit: 1, offer: archOffer('codex', 3), kw: ['ward', 'sturdy'], text: 'Needs 3 offerings to Normal Summon (2 if you control a Codex unit).\nWard.\nSturdy.\nYour opponent\'s units lose 500 ATK.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [
      aura((s, src, t) => (theirsUp(src, t) ? { atk: -500 } : null)),
      arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
    ],
    art: ['bot', pal('stone', { c: 0x15101f, c2: 0xeeeeee, a: 0xd8432f, type: 'mech', size: 1.6 })],
  }),
  S('cx_recompile', 'Codex Recompile', 'normal', 'common', {
    ...cx(), text: 'Add 1 Codex unit from your deck to your hand.',
    fx: [castSearch(UF('codex'))],
    art: ['icon', { i: 'blueprint', c: 0xeeeeee, c2: 0x2f5fa8, a: 0xffd23c }],
  }),
  S('cx_factory', 'Codex Factory', 'terrain', 'rare', {
    ...cx(), text: 'Codex units gain 300 ATK.\nOnce per turn, when its controller\'s Codex unit is offered: they draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'codex') ? { atk: 300 } : null)),
      watch('fall', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.reason === 'offer' && c.extra.side === c.me && isA(c, c.extra.uid, 'codex') })],
    art: ['icon', { i: 'gear', c: 0xeeeeee, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  T('cx_lockdown', 'Codex Lockdown', 'normal', 'rare', {
    ...cx(), text: 'When your opponent summons a unit from their Forge: destroy it.',
    fx: [onSummon(function* (c, u) { if (live(c, u)) yield* c.destroy(u); }, fromForge)],
    art: ['icon', { i: 'cage', c: 0xeeeeee, c2: 0x15101f, a: 0xd8432f }],
  }),
  B('cx_core', 'Codex Core Assembly', 'stone', 'Machine', 7, 2600, 5500, 'epic', [{ kin: 'Machine' }, { kin: 'Machine' }], '2 Machines', {
    ...cx(), text: 'Bond: 2 Machines.\nArrive: Add 1 Codex card from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ arch: 'codex' }); }, { cond: (c) => c.grave(c.me, { arch: 'codex' }).length > 0 })],
    art: ['bot', pal('stone', { c: 0x2f5fa8, c2: 0xeeeeee, type: 'mech', size: 1.25 })],
  }),

  // ================================================================ QUICKMETAL
  U('qm_slime', 'Quickmetal Slime', 'stone', 'Aqua', 2, 600, 2000, 'common', {
    ...qm(), text: 'Arrive: Add 1 Quickmetal Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'quickmetal', kind: 'trap' })],
    art: ['orb', pal('stone', { c: 0xcfd6e0, c2: 0x5a6272, size: 0.55 })],
  }),
  U('qm_knight', 'Quickmetal Knight', 'stone', 'Machine', 3, 1300, 2500, 'common', {
    ...qm(), text: 'Arrive: Set 1 Quickmetal Trap from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'quickmetal' }); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, { arch: 'quickmetal', kind: 'trap' }).length > 0 })],
    art: ['knight', pal('stone', { c: 0xcfd6e0, c2: 0x2f5fa8, weapon: 'sword', helm: 'visor', size: 0.85 })],
  }),
  U('qm_cyclops', 'Quickmetal Cyclops', 'stone', 'Machine', 4, 1800, 3000, 'rare', {
    ...qm(), quickTraps: (s, src, { p, d }) => p === src.side && !!d && d.arch === 'quickmetal',
    text: 'Your Quickmetal Traps can be activated the turn they are set.',
    fx: [],
    art: ['golem', pal('stone', { c: 0x9aa0aa, c2: 0xff4f6a, size: 1.0 })],
  }),
  U('qm_lancer', 'Quickmetal Lancer', 'stone', 'Machine', 5, 2100, 3500, 'rare', {
    ...qm(), kw: ['pierce'], ascend: { arch: 'quickmetal', maxTier: 4 }, text: 'Ascend: from a face-up Quickmetal unit with Tier 4 or lower.\nPierce.\nArrive: If this was Ascend Summoned, destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { const [b] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' }); if (b != null) yield* c.destroy(b); }, { cond: (c) => c.how(c.uid) === 'ascend' && c.backs(c.opp).length > 0 })],
    art: ['knight', pal('stone', { c: 0xcfd6e0, c2: 0xd9a03c, weapon: 'spear', helm: 'horned' })],
  }),
  U('qm_dragon', 'Quickmetal Dragon', 'stone', 'Dragon', 7, 2700, 5500, 'epic', {
    ...qm(), ascend: { arch: 'quickmetal' }, text: 'Ascend: from a face-up Quickmetal unit.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['drake', pal('stone', { c: 0xcfd6e0, c2: 0x5a6272, wings: true, armor: true, size: 1.3 })],
  }),
  U('qm_titan', 'Quickmetal Titan Golem', 'stone', 'Golem', 8, 3000, 7000, 'legendary', {
    ...qm(), limit: 1, kw: ['ward'], ascend: { fn: (s, u, card, d) => d.kin === 'Golem' || d.kin === 'Machine' },
    text: 'Ascend: from a face-up Golem or Machine.\nWard.\nArrive: Destroy every Spell and Trap your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['golem', pal('stone', { c: 0xeefaff, c2: 0x5a6272, crown: true, shield: true, size: 1.55 })],
  }),
  S('qm_moltenforge', 'Molten Forge', 'normal', 'rare', {
    ...qm(), text: 'Ascend Summon 1 Quickmetal unit from your deck.',
    fx: [cast(function* (c) {
      const opts = c.deck(c.me, UF('quickmetal')).filter((u) => c.d(u).ascend && c.canAscend(u));
      const [u] = yield* c.choose(opts, { kind: 'summon', ai: 'best', prompt: 'Ascend Summon a Quickmetal unit from your deck' });
      if (u != null) yield* c.ascend(u);
    }, { cond: (c) => c.deck(c.me, UF('quickmetal')).some((u) => c.d(u).ascend && c.canAscend(u)) })],
    art: ['icon', { i: 'anvil', c: 0xff7a2c, c2: 0x3b4252, a: 0xcfd6e0 }],
  }),
  T('qm_morph', 'Quickmetal Morph', 'normal', 'rare', {
    ...qm(), text: 'When an opponent\'s unit declares an attack: choose 1 unit you control: it gains 1000 ATK and Sturdy until the end of the turn. Then you may Ascend Summon 1 Quickmetal unit from your deck.',
    fx: [onAttack(function* (c) {
      const [m] = yield* c.choose(c.units(c.me), { kind: 'target', ai: 'best', prompt: 'Choose 1 unit you control' });
      if (m != null) yield* c.buff(m, 1000, 0, { kw: ['sturdy'] });
      const opts = c.deck(c.me, UF('quickmetal')).filter((u) => c.d(u).ascend && c.canAscend(u));
      if (opts.length && (yield* c.ask('Ascend Summon a Quickmetal unit from your deck?'))) {
        const [u] = yield* c.choose(opts, { kind: 'summon', ai: 'best', prompt: 'Choose a Quickmetal unit' });
        if (u != null) yield* c.ascend(u);
      }
    }, (c) => c.units(c.me).length > 0)],
    art: ['icon', { i: 'cube', c: 0xcfd6e0, c2: 0x15101f, a: 0xff7a2c }],
  }),
  T('qm_reflector', 'Quickmetal Reflector', 'normal', 'common', {
    ...qm(), text: 'When an opponent\'s unit declares an attack, if you control a Quickmetal unit: destroy the attacker.',
    fx: [onAttack(function* (c, a) { if (live(c, a)) yield* c.destroy(a); }, (c) => c.units(c.me, { arch: 'quickmetal' }).length > 0)],
    art: ['icon', { i: 'mirror', c: 0xcfd6e0, c2: 0x15101f, a: 0xffffff }],
  }),
  M('qm_colossus', 'Quickmetal Colossus', 'stone', 'Golem', 6, 2300, 6000, 'epic', { min: 2, some: (d) => d.arch === 'quickmetal' }, {
    ...qm(), text: 'Stack: 2 or more units, including a Quickmetal unit, with Tiers totalling 6.\nArrive: Set 1 Trap from your grave.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'grave'); }, { cond: (c) => c.freeBack(c.me) > 0 && c.grave(c.me, { kind: 'trap' }).length > 0 })],
    art: ['golem', pal('stone', { c: 0x5a6272, c2: 0xcfd6e0, shield: true, size: 1.3 })],
  }),

  // ================================================================ ELDER DRACO
  U('ed_herald', 'Eldraco Herald', 'stone', 'Dragon', 3, 1200, 2000, 'common', {
    ...ed(), text: 'Arrive: Add 1 Eldraco Lasting Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'eldraco', ...LASTING })],
    art: ['drake', pal('stone', { c: 0x9a8a6a, c2: 0xd9a03c, size: 0.7 })],
  }),
  U('ed_wyrmling', 'Eldraco Wyrmling', 'stone', 'Dragon', 2, 800, 1500, 'common', {
    ...ed(), text: 'Fall: If this card was offered, add 1 Eldraco unit from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search(UF('eldraco')); }, { nameOnce: true, cond: (c) => offered(c) && c.deck(c.me, UF('eldraco')).length > 0 })],
    art: ['drake', pal('stone', { c: 0x6e4a28, c2: 0xffd23c, size: 0.55 })],
  }),
  U('ed_dinoster', 'Eldraco Dinoster', 'stone', 'Dragon', 5, 2200, 4500, 'epic', {
    ...ed(), offerBack: true, text: 'It can be Normal Summoned by offering face-up Lasting Spells or Traps you control.\nArrive: For each Lasting Spell offered, destroy 1 Spell or Trap your opponent controls; for each Lasting Trap, destroy 1 unit your opponent controls.',
    fx: [arrive(function* (c) {
      for (const d of matsKinds(c)) {
        const t = d.kind === 'spell' ? c.backs(c.opp) : d.kind === 'trap' ? c.units(c.opp) : [];
        if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }));
      }
    }, { cond: (c) => matsKinds(c).some((d) => d.kind !== 'unit') })],
    art: ['drake', pal('stone', { c: 0x6e4a28, c2: 0xd9a03c, horns: true, armor: true, size: 1.15 })],
  }),
  U('ed_queen', 'Eldraco Queen Yzala', 'stone', 'Dragon', 7, 2700, 5500, 'epic', {
    ...ed(), offerBack: true, text: 'It can be Normal Summoned by offering face-up Lasting Spells or Traps you control.\nArrive: Set 1 Lasting Spell or Trap from your deck.',
    fx: [arrive(function* (c) { const opts = c.deck(c.me, LASTING); const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Lasting Spell or Trap' }); if (u != null) yield* c.setCard(u); }, { cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, LASTING).length > 0 })],
    art: ['drake', pal('stone', { c: 0xd9a03c, c2: 0x2e1f14, wings: true, horns: true, size: 1.3 })],
  }),
  U('ed_agnimar', 'Eldraco King Agnimar', 'stone', 'Dragon', 9, 3200, 7000, 'legendary', {
    ...ed(), limit: 1, offerBack: true, text: 'It can be Normal Summoned by offering face-up Lasting Spells or Traps you control.\nArrive: Destroy 1 card your opponent controls for each Lasting card offered to summon it.',
    fx: [arrive(function* (c) {
      const n = matsKinds(c).filter((d) => d.kind !== 'unit').length;
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      if (n && t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', count: n, min: 1, ai: 'high', prompt: `Destroy up to ${n} cards` }));
    }, { cond: (c) => matsKinds(c).some((d) => d.kind !== 'unit') })],
    art: ['drake', pal('stone', { c: 0x15101f, c2: 0xd9a03c, a: 0xff4f6a, wings: true, horns: true, armor: true, size: 1.6 })],
  }),
  S('ed_heritage', 'Eldraco Heritage', 'cont', 'rare', {
    ...ed(), text: 'Lasting Spell. Eldraco units gain 300 ATK.\nWhen this card leaves the field for the grave: draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'eldraco') ? { atk: 300 } : null)), leave(function* (c) { yield* c.draw(1); }, { cond: (c) => c.zone(c.uid) === 'grave' })],
    art: ['icon', { i: 'scroll', c: 0xd9a03c, c2: 0x2e1f14, a: 0xffffff }],
  }),
  S('ed_sanctum', 'Eldraco Sanctum', 'cont', 'common', {
    ...ed(), text: 'Lasting Spell. Your opponent\'s units lose 200 ATK.\nWhen this card leaves the field for the grave: add 1 Eldraco unit from your deck to your hand.',
    fx: [cast(function* () {}), aura((s, src, t) => (theirsUp(src, t) ? { atk: -200 } : null)), leave(function* (c) { yield* c.search(UF('eldraco')); }, { cond: (c) => c.zone(c.uid) === 'grave' && c.deck(c.me, UF('eldraco')).length > 0 })],
    art: ['icon', { i: 'temple', c: 0xd9a03c, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('ed_ward', 'Eldraco Ward', 'cont', 'rare', {
    ...ed(), text: 'Lasting Trap. Your Eldraco units have Ward.\nWhen this card leaves the field for the grave: destroy 1 card your opponent controls.',
    fx: [cast(function* () {}), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'eldraco') ? { kw: ['ward'] } : null)),
      leave(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); }, { cond: (c) => c.zone(c.uid) === 'grave' })],
    art: ['icon', { i: 'shield', c: 0xd9a03c, c2: 0x15101f, a: 0xff4f6a }],
  }),
  T('ed_ballad', 'Eldraco Ballad', 'normal', 'common', {
    ...ed(), text: 'When an opponent\'s unit declares an attack: negate the attack, then set 1 Lasting Spell or Trap from your deck.',
    fx: [onAttack(function* (c) { c.negateAttack(); const opts = c.deck(c.me, LASTING); const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Lasting Spell or Trap' }); if (u != null) yield* c.setCard(u); })],
    art: ['icon', { i: 'note', c: 0xd9a03c, c2: 0x15101f, a: 0xffffff }],
  }),
  M('ed_master', 'Eldraco Master', 'stone', 'Dragon', 8, 2900, 6000, 'epic', { min: 2, some: (d) => d.arch === 'eldraco' }, {
    ...ed(), text: 'Stack: 2 or more units, including an Eldraco unit, with Tiers totalling 8.\nArrive: Set up to 2 Lasting Spells or Traps from your grave.',
    fx: [arrive(function* (c) {
      for (let i = 0; i < 2; i++) { const opts = c.grave(c.me, LASTING); if (!opts.length || c.freeBack(c.me) <= 0) break; const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Lasting Spell or Trap' }); if (u == null) break; yield* c.setCard(u); }
    }, { cond: (c) => c.freeBack(c.me) > 0 && c.grave(c.me, LASTING).length > 0 })],
    art: ['drake', pal('stone', { c: 0x2e1f14, c2: 0xd9a03c, wings: true, size: 1.4 })],
  }),
];

export const NX_STONE_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_STONE = {
  overlord: { name: 'Overlords', el: 'stone', blurb: 'Boss monsters who spend their own minions as fuel for their powers.' },
  fossil: { name: 'Fossil Lab', el: 'stone', blurb: 'Dinosaurs spliced together in a laboratory, even from the deck.' },
  alloy: { name: 'Alloy', el: 'stone', blurb: 'Metal Scales that destroy their own cards to forge new ones.' },
  codex: { name: 'Codex Engines', el: 'stone', blurb: 'Scale machines that release giant programs with no offerings.' },
  quickmetal: { name: 'Quickmetal', el: 'stone', blurb: 'Traps that turn units into molten metal monsters.' },
  eldraco: { name: 'Elder Draco', el: 'stone', blurb: 'Dragons who are offered Lasting Spells and Traps instead of units.' },
};
export const DECKS_STONE = buildDecks(LIST, {
  overlord: { name: 'Overlord Lair', master: 'Overlord Dominion', mascot: 'ov_supreme', blurb: 'Bosses that burn their minions for power.' },
  fossil: { name: 'Fossil Lab', master: 'Gene Lab Omega', mascot: 'gx_omega', blurb: 'Splice dinosaurs, even straight from the deck.' },
  alloy: { name: 'Alloy Foundry', master: 'Alloy Prime Forge', mascot: 'al_adamante', blurb: 'Break your own cards and forge new ones.' },
  codex: { name: 'Codex Engine', master: 'Codex Apocrypha', mascot: 'cx_apocrypha', blurb: 'Set Scales 1 and 9 and release the giants.' },
  quickmetal: { name: 'Quickmetal Works', master: 'Quickmetal Titans', mascot: 'qm_titan', blurb: 'Traps that turn units into metal monsters.' },
  eldraco: { name: 'Elder Draco Court', master: 'Elder Draco Throne', mascot: 'ed_agnimar', blurb: 'Offer Lasting cards and wake the elder dragons.' },
});
export const SOLO_STONE = buildSolo(LIST, {
  overlord: { path: 'The Overlord Lair', people: [['Grub', 'Minion', 'Grub carries the boss\'s cape. And his lunch.'], ['Herald', 'Lieutenant', 'He falls so the bosses can rise.'], ['Storms', 'Overlord', 'The storm boss blows your field away.'], ['Supreme Ruler', 'The Big Boss', 'Every minion\'s worst nightmare, and yours.']] },
  fossil: { path: 'The Fossil Lab', people: [['Egg', 'Specimen', 'It has been incubating for sixty million years.'], ['Raptor', 'Lab Escapee', 'It learned to open doors.'], ['Rex', 'Experiment 7', 'The lab\'s greatest success.'], ['Omega Rex', 'Final Splice', 'Three dinosaurs, one appetite.']] },
  alloy: { path: 'The Alloy Foundry', people: [['Steelen', 'Smith', 'He breaks cards to make better ones.'], ['Silverd', 'Swordsmith', 'She polishes swords until they shine like Scales.'], ['Rhodo', 'Forgemaster', 'Red-hot and twice as heavy.'], ['Adamante', 'Prime Alloy', 'Three metals, one unbreakable body.']] },
  codex: { path: 'The Codex Server', people: [['Scout', 'Program', 'The scout reads your source code.'], ['Monolith', 'Gatekeeper', 'A wall of numbers from 1 to 9.'], ['Carrier', 'Engine', 'It carries giant programs into play.'], ['Apocrypha', 'Final Codex', 'The forbidden program at the heart of it all.']] },
  quickmetal: { path: 'The Quickmetal Works', people: [['Slime', 'Molten Blob', 'Shapeless, until a Trap gives it shape.'], ['Knight', 'Iron Guard', 'The knight sets traps in his sleep.'], ['Cyclops', 'Foreman', 'One eye, and every Trap ready at once.'], ['Titan Golem', 'The Masterwork', 'Molten metal poured into a titan.']] },
  eldraco: { path: 'The Elder Draco Court', people: [['Herald', 'Court Herald', 'He announces the old laws, all of them Lasting.'], ['Wyrmling', 'Heir', 'A dragon too young to rule, too proud to wait.'], ['Yzala', 'Queen', 'The queen rises on a throne of old spells.'], ['Agnimar', 'Elder King', 'Every old law you break, he breaks you.']] },
});
