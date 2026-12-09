// Newest Lumen archetypes.
//   Dogma Saints  saints who punish Forge summons by sending their own Forge to the grave (Dogmatika)
//   Star Engines  machine stars that launch each other and Rite Summon a meteor          (Drytron)
//   Manna         spring spirits that Stack into great Forge units                       (Mannadium)
//   Prophet Tomes mages whose power is the Spells in their grave                         (Spellbook)
//   Starlet Idols idols who burn your opponent for every card in their hand              (Trickstar)
//   Ryzeal        Tier 4 fighters that Stack into Tier 8 machines                         (Ryzeal)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atEnd, watch, echo, handAct, hit, canSelf, forgeAmbush,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, fromForge, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, arriveSearch, castSearch, onAttack, onSummon, ambushSelf, buildDecks, buildSolo, archOffer } from './nxkit.js';

const dg = A('dogma'), se = A('starengine'), mn = A('manna'), tm = A('tome'), ts = A('starlet'), rz = A('ryzeal');
const forgeUnits = (c, side = c.me) => c.s.players[side].forge.filter((u) => c.d(u).kind === 'unit');
const fromAForge = (s, t) => t.zone === 'unit' && ['stack', 'bond'].includes(t.how);
// Send 1 unit from your Forge to the grave (Dogma's price). Returns its ATK, or -1.
function* forgeTithe(c, minAtk = 0) {
  const opts = forgeUnits(c).filter((u) => c.d(u).atk >= minAtk);
  const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'low', prompt: 'Send 1 unit from your Forge to the grave' });
  if (u == null) return -1;
  yield* c.toGrave(u);
  return c.d(u).atk;
}
// Star Engines: summon by banishing another Star Engine card from the hand or grave.
const seFuel = (c) => [...c.hand(c.me, { arch: 'starengine' }), ...c.grave(c.me, { arch: 'starengine' })].filter((u) => u !== c.uid && c.canBanish(u));
const seLaunch = function* (c) {
  const [u] = yield* c.choose(seFuel(c), { kind: 'pick', ai: 'low', prompt: 'Banish 1 other Star Engine card from your hand or grave' });
  if (u == null) return;
  yield* c.banish(u);
  if (canSelf(c)) { c.flag(c.uid, 'launched', true); yield* c.summon(c.uid); }
};
const seCond = (c) => canSelf(c) && seFuel(c).length > 0;
const seFx = (onLaunch) => [
  handAct(seLaunch, { nameOnce: true, cond: seCond }),
  echo(seLaunch, { nameOnce: true, cond: seCond }),
  arrive(onLaunch.run, { cond: (c) => !!c.card.flags.launched && (!onLaunch.cond || onLaunch.cond(c)), ...(onLaunch.o || {}) }),
];
const seText = (then) => `Cannot be Normal Summoned.\nHand Act / Echo: Banish 1 other Star Engine card from your hand or grave; summon this card. Once per turn by name.\nWhen offered for a Rite Summon, this card counts as Tier 4.\nArrive: If summoned this way, ${then}`;
// Prophet Tomes.
const TOME = { arch: 'tome', kind: 'spell' };
const tomesIn = (s, side) => s.players[side].grave.filter((u) => CARDS[s.cards[u].id].arch === 'tome' && CARDS[s.cards[u].id].kind === 'spell').length;
// Starlet: burn for cards in the opponent's hand.
const handOf = (s, p) => s.players[p].hand.length;

const LIST = [
  // ================================================================ DOGMA SAINTS
  U('dg_ecclia', 'Dogma Saint Ecclia', 'lumen', 'Fairy', 4, 1500, 3000, 'rare', {
    ...dg(), text: 'Ambush: When your opponent summons a unit from their Forge: summon this card from your hand.\nArrive: Add 1 Dogma card from your deck to your hand. Once per turn by name.',
    fx: [ambushSelf('summon', null, fromForge), arriveSearch({ arch: 'dogma', notId: 'dg_ecclia' })],
    art: ['mage', pal('lumen', { c: 0xffffff, c2: 0xd9a03c, hat: 'hood', staff: true })],
  }),
  U('dg_fleur', 'Dogma Paladin Fleur', 'lumen', 'Warrior', 4, 1600, 2500, 'common', {
    ...dg(), text: 'Arrive: Send 1 unit from your Forge to the grave; draw 1 card. Once per turn by name.',
    fx: [arrive(function* (c) { if ((yield* forgeTithe(c)) >= 0) yield* c.draw(1); }, { nameOnce: true, cond: (c) => forgeUnits(c).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0x9a2a3a, weapon: 'sword', helm: 'plume' })],
  }),
  U('dg_theo', 'Dogma Knight Theo', 'lumen', 'Warrior', 7, 2600, 5000, 'epic', {
    ...dg(), text: 'Hand Act: If a unit summoned from a Forge is on the field, summon this card.\nArrive: Send 1 unit from your Forge to the grave; your opponent\'s units lose 1000 ATK until the end of the turn.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && [...c.units(c.me), ...c.units(c.opp)].some((u) => fromAForge(c.s, c.s.cards[u])) }),
      arrive(function* (c) { if ((yield* forgeTithe(c)) >= 0) yield* c.buff(c.units(c.opp), -1000, 0); }, { cond: (c) => forgeUnits(c).length > 0 }),
    ],
    art: ['knight', pal('lumen', { c: 0xd9a03c, c2: 0xffffff, weapon: 'sword', helm: 'crown', cape: 0x9a2a3a, size: 1.3 })],
  }),
  U('dg_nexus', 'Dogma Grand Saint Nexus', 'lumen', 'Fairy', 8, 2500, 7000, 'legendary', {
    ...dg(), limit: 1, offer: archOffer('dogma'), text: 'If you control a Dogma unit, this needs only 1 offering.\nArrive: Send 1 unit from your Forge to the grave; destroy every unit your opponent controls that was summoned from their Forge.\nUnits summoned from a Forge lose 500 ATK.',
    fx: [
      arrive(function* (c) { if ((yield* forgeTithe(c)) >= 0) yield* c.destroy(c.units(c.opp).filter((u) => fromAForge(c.s, c.s.cards[u]))); }, { cond: (c) => forgeUnits(c).length > 0 }),
      aura((s, src, t) => (fromAForge(s, t) ? { atk: -500 } : null)),
    ],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0xffe066, helm: 'crown', wings: true, size: 1.45 })],
  }),
  S('dg_genesis', 'Dogma Genesis', 'normal', 'common', {
    ...dg(), text: 'Add 1 Dogma unit from your deck to your hand, then you may send 1 unit from your Forge to the grave.',
    fx: [cast(function* (c) { yield* c.search(UF('dogma')); if (forgeUnits(c).length && (yield* c.ask('Send a unit from your Forge to the grave?'))) yield* forgeTithe(c); }, { cond: (c) => c.deck(c.me, UF('dogma')).length > 0 })],
    art: ['icon', { i: 'book', c: 0xffffff, c2: 0xd9a03c, a: 0x9a2a3a }],
  }),
  S('dg_relic', 'Dogma Relic', 'quick', 'common', {
    ...dg(), text: 'Add 1 Dogma unit from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.recover(UF('dogma')); }, { cond: (c) => c.grave(c.me, UF('dogma')).length > 0 })],
    art: ['icon', { i: 'reliquary', c: 0xffe066, c2: 0xffffff, a: 0x9a2a3a }],
  }),
  S('dg_cathedral', 'Dogma Cathedral', 'terrain', 'rare', {
    ...dg(), text: 'Dogma units gain 300 ATK.\nUnits summoned from a Forge lose 500 ATK.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'dogma') ? { atk: 300 } : fromAForge(s, t) ? { atk: -500 } : null))],
    art: ['icon', { i: 'temple', c: 0xffffff, c2: 0xd9a03c, a: 0xffe066 }],
  }),
  T('dg_punishment', 'Dogma Punishment', 'normal', 'rare', {
    ...dg(), text: 'When your opponent summons a unit: send 1 unit from your Forge with equal or higher ATK to the grave; destroy that unit.',
    fx: [onSummon(function* (c, u) { if ((yield* forgeTithe(c, c.atk(u))) >= 0 && live(c, u)) yield* c.destroy(u); }, (c) => forgeUnits(c).some((x) => c.d(x).atk >= c.atk(summoned(c))))],
    art: ['icon', { i: 'sword', c: 0xffffff, c2: 0x9a2a3a, a: 0xffe066 }],
  }),
  M('dg_herald', 'Dogma Herald', 'lumen', 'Fairy', 6, 2200, 5000, 'rare', { min: 2, some: (d) => d.arch === 'dogma' }, {
    ...dg(), text: 'Stack: 2 or more units, including a Dogma unit, with Tiers totalling 6.\nArrive: Send 1 unit from your Forge to the grave; add 1 Dogma card from your deck to your hand.',
    fx: [arrive(function* (c) { if ((yield* forgeTithe(c)) >= 0) yield* c.search({ arch: 'dogma' }); }, { cond: (c) => forgeUnits(c).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xd9a03c, c2: 0xffffff, helm: 'hood', wings: true })],
  }),
  B('dg_titan', 'Dogma Titan of Faith', 'lumen', 'Fairy', 9, 3100, 7000, 'epic', [{ arch: 'dogma' }, { arch: 'dogma' }], '2 Dogma units', {
    ...dg(), text: 'Bond: 2 Dogma units.\nArrive: Send up to 2 random units from your opponent\'s Forge to their grave.',
    fx: [arrive(function* (c) { for (let i = 0; i < 2; i++) { const f = forgeUnits(c, c.opp); if (!f.length) break; yield* c.toGrave(f[Math.floor(c.rand() * f.length)]); } }, { cond: (c) => forgeUnits(c, c.opp).length > 0 })],
    art: ['golem', pal('lumen', { c: 0xffffff, c2: 0xd9a03c, crown: true, size: 1.5 })],
  }),

  // ================================================================ STAR ENGINES
  U('se_alpha', 'Star Engine Alpha', 'lumen', 'Machine', 1, 2000, 1000, 'rare', {
    ...se(), noNormal: true, riteTier: 4, text: seText('add 1 Star Engine Spell from your deck to your hand.'),
    fx: seFx({ run: function* (c) { yield* c.search({ arch: 'starengine', kind: 'spell' }); } }),
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0xffe066, type: 'drone', size: 0.6 })],
  }),
  U('se_beta', 'Star Engine Beta', 'lumen', 'Machine', 1, 2000, 1000, 'rare', {
    ...se(), noNormal: true, riteTier: 4, text: seText('summon 1 Star Engine unit from your grave.'),
    fx: seFx({ run: function* (c) { yield* c.summonFrom('grave', UF('starengine')); } }),
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0x9ff7ff, type: 'drone', size: 0.6 })],
  }),
  U('se_gamma', 'Star Engine Gamma', 'lumen', 'Machine', 1, 2000, 1000, 'common', {
    ...se(), noNormal: true, riteTier: 4, text: seText('draw 1 card.'),
    fx: seFx({ run: function* (c) { yield* c.draw(1); } }),
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0xff86dd, type: 'drone', size: 0.6 })],
  }),
  U('se_zeta', 'Star Engine Zeta', 'lumen', 'Machine', 1, 2000, 1000, 'common', {
    ...se(), noNormal: true, riteTier: 4, text: seText('destroy 1 Spell or Trap your opponent controls.'),
    fx: seFx({ run: function* (c) { const t = c.backs(c.opp); if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' })); } }),
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0xd8432f, type: 'drone', size: 0.6 })],
  }),
  U('se_angel', 'Star Engine Cyber Seraph', 'lumen', 'Machine', 8, 2800, 6000, 'epic', {
    ...se(), rite: true, text: 'Rite unit.\nArrive: Destroy 1 unit your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppUnit() })],
    art: ['knight', pal('lumen', { c: 0xeeeeee, c2: 0xff86dd, helm: 'crown', wings: true, size: 1.3 })],
  }),
  U('se_meteonis', 'Star Engine Meteonis', 'lumen', 'Machine', 12, 4000, 8000, 'legendary', {
    ...se(), rite: true, limit: 1, kw: ['ward'], text: 'Rite unit.\nWard.\nArrive: Return up to 2 cards your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0xffe066, a: 0x9ff7ff, type: 'mech', size: 1.6 })],
  }),
  S('se_meteorrite', 'Meteor Rite', 'normal', 'rare', {
    ...se(), text: 'Rite Summon 1 Rite unit from your hand or deck, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({}, { from: ['hand', 'deck'] }); }, { cond: (c) => c.canRite({}, { from: ['hand', 'deck'] }) })],
    art: ['icon', { i: 'comet', c: 0xffe066, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  S('se_beacon', 'Star Beacon', 'quick', 'common', {
    ...se(), text: 'Add 1 Star Engine unit from your deck to your hand.',
    fx: [castSearch(UF('starengine'))],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0x2a1048, a: 0xffffff }],
  }),
  T('se_crash', 'Star Engine Crash', 'normal', 'common', {
    ...se(), text: 'When an opponent\'s unit declares an attack: banish 1 Star Engine card from your grave; destroy the attacker.',
    fx: [onAttack(function* (c, a) {
      const g = c.grave(c.me, { arch: 'starengine' }).filter((u) => c.canBanish(u));
      const [u] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Star Engine card' });
      if (u == null) return;
      yield* c.banish(u);
      if (live(c, a)) yield* c.destroy(a);
    }, (c) => c.grave(c.me, { arch: 'starengine' }).some((u) => c.canBanish(u)))],
    art: ['icon', { i: 'comet', c: 0xd8432f, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('se_shuttle', 'Star Engine Shuttle', 'lumen', 'Machine', 2, 1200, 2000, 'rare', { min: 2 }, {
    ...se(), text: 'Stack: 2 units with Tiers totalling 2.\nArrive: Summon 1 Star Engine unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('starengine')); }, { cond: (c) => c.canSummonFrom('grave', UF('starengine')) })],
    art: ['bot', pal('lumen', { c: 0xeeeeee, c2: 0x2f5fa8, type: 'drone', size: 0.9 })],
  }),
  B('se_galaxyship', 'Star Engine Galaxy Ship', 'lumen', 'Machine', 8, 2900, 6000, 'epic', [{ kin: 'Machine' }, { kin: 'Machine' }], '2 Machines', {
    ...se(), text: 'Bond: 2 Machines.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['bot', pal('lumen', { c: 0x2f5fa8, c2: 0xffe066, type: 'mech', size: 1.35 })],
  }),

  // ================================================================ MANNA
  U('mn_seer', 'Manna Spring Seer', 'lumen', 'Psychic', 2, 700, 1500, 'common', {
    ...mn(), text: 'Arrive: Add 1 Manna card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'manna', notId: 'mn_seer' })],
    art: ['mage', pal('lumen', { c: 0x9ff7ff, c2: 0xffffff, hat: 'hood', size: 0.6 })],
  }),
  U('mn_meek', 'Manna Meek', 'lumen', 'Psychic', 1, 300, 1000, 'common', {
    ...mn(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nFall: Summon 1 Manna unit from your grave. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', UF('manna', { notId: 'mn_meek' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('manna', { notId: 'mn_meek' })) })],
    art: ['spirit', pal('lumen', { c: 0x9ff7ff, c2: 0xffe066, size: 0.45 })],
  }),
  U('mn_visas', 'Starfrost Visas', 'lumen', 'Warrior', 3, 1500, 2000, 'rare', {
    ...mn(), text: 'Arrive: Add 1 Manna card from your grave to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.recover({ arch: 'manna' }); }, { nameOnce: true, cond: (c) => c.grave(c.me, { arch: 'manna' }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xeefaff, c2: 0x9ff7ff, weapon: 'sword', helm: 'hood' })],
  }),
  U('mn_heart', 'Manna Heart', 'lumen', 'Psychic', 4, 1500, 2500, 'rare', {
    ...mn(), text: 'Arrive: Summon 1 Tier 3 or lower Manna unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('manna', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('manna', { maxTier: 3 })) })],
    art: ['mage', pal('lumen', { c: 0xff86dd, c2: 0x9ff7ff, hat: 'crown' })],
  }),
  U('mn_lostchild', 'Manna Lost Child', 'lumen', 'Psychic', 4, 1600, 3000, 'rare', {
    ...mn(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Send 1 Manna unit from your deck to the grave.',
    fx: [arrive(function* (c) { yield* c.bury(UF('manna')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('manna')).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0x2a1048, c2: 0x9ff7ff, size: 0.8 })],
  }),
  S('mn_spring', 'Manna Spring', 'terrain', 'rare', {
    ...mn(), text: 'Manna units gain 300 ATK.\nOnce per turn (Act): Summon 1 Tier 2 or lower Manna unit from your deck.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'manna') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.summonFrom('deck', UF('manna', { maxTier: 2 })); }, { once: true, cond: (c) => c.canSummonFrom('deck', UF('manna', { maxTier: 2 })) })],
    art: ['icon', { i: 'drop', c: 0x9ff7ff, c2: 0xffffff, a: 0xffe066 }],
  }),
  S('mn_scripture', 'Manna Scripture', 'normal', 'common', {
    ...mn(), text: 'Summon 1 Tier 4 or lower Manna unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('manna', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('manna', { maxTier: 4 })) })],
    art: ['icon', { i: 'scroll', c: 0x9ff7ff, c2: 0x2a1048, a: 0xffffff }],
  }),
  T('mn_mirage', 'Manna Mirage', 'normal', 'rare', {
    ...mn(), text: 'When your opponent summons a unit: Stack Summon 1 Manna Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [onSummon(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'manna' } }); }, (c) => c.canStackFromForgeWith(true, false, { arch: 'manna' }))],
    art: ['icon', { i: 'mirror', c: 0x9ff7ff, c2: 0x15101f, a: 0xffffff }],
  }),
  M('mn_abel', 'Manna Abel Seraph', 'lumen', 'Fairy', 7, 2600, 6000, 'legendary', { min: 2, some: (d) => d.arch === 'manna' }, {
    ...mn(), limit: 1, text: 'Stack: 2 or more units, including a Manna unit, with Tiers totalling 7.\nArrive: Destroy 1 card your opponent controls.\nYour Manna units have Ward.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'manna') ? { kw: ['ward'] } : null))],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0x9ff7ff, helm: 'crown', wings: true, size: 1.35 })],
  }),
  M('mn_trimind', 'Manna Trimind', 'lumen', 'Psychic', 9, 3000, 6500, 'epic', { min: 2, some: (d) => d.arch === 'manna' }, {
    ...mn(), text: 'Stack: 2 or more units, including a Manna unit, with Tiers totalling 9.\nArrive: Banish up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.banish(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['mage', pal('lumen', { c: 0x2a1048, c2: 0x9ff7ff, hat: 'crown', staff: true, size: 1.45 })],
  }),

  // ================================================================ PROPHET TOMES
  U('tm_magician', 'Tome Magician of Prophecy', 'lumen', 'Mage', 4, 1500, 2500, 'rare', {
    ...tm(), text: 'Arrive: Add 1 Tome Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(TOME)],
    art: ['mage', pal('lumen', { c: 0x2f5fa8, c2: 0xffe066, hat: 'point', staff: true })],
  }),
  U('tm_jowgen', 'Tome Keeper Jowgen', 'lumen', 'Mage', 3, 1200, 2000, 'common', {
    ...tm(), text: 'Act (once per turn): Discard 1 Tome Spell; summon 1 Tier 4 or lower Mage from your deck.',
    fx: [act(function* (c) {
      const [u] = yield* c.choose(c.hand(c.me, TOME), { kind: 'pick', ai: 'low', prompt: 'Discard 1 Tome Spell' });
      if (u == null) return;
      yield* c.discardCards(u);
      yield* c.summonFrom('deck', { kind: 'unit', kin: 'Mage', maxTier: 4, mono: false });
    }, { once: true, cond: (c) => c.hand(c.me, TOME).length > 0 && c.canSummonFrom('deck', { kind: 'unit', kin: 'Mage', maxTier: 4, mono: false }) })],
    art: ['mage', pal('lumen', { c: 0x6e4a28, c2: 0xffe066, hat: 'hood', size: 0.75 })],
  }),
  U('tm_priestess', 'Tome High Priestess', 'lumen', 'Mage', 6, 2500, 4000, 'epic', {
    ...tm(), text: 'Hand Act: If you have 3 or more Tome Spells in your grave, summon this card.\nAct (once per turn): Banish 1 Tome Spell from your grave; destroy 1 card your opponent controls.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && tomesIn(c.s, c.me) >= 3 }),
      act(function* (c) {
        const g = c.grave(c.me, TOME).filter((u) => c.canBanish(u));
        const [u] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Tome Spell from your grave' });
        if (u == null) return;
        yield* c.banish(u);
        if (live(c, c.target)) yield* c.destroy(c.target);
      }, { once: true, target: oppField(), cond: (c) => c.grave(c.me, TOME).some((u) => c.canBanish(u)) }),
    ],
    art: ['mage', pal('lumen', { c: 0xffffff, c2: 0x2f5fa8, hat: 'crown', staff: true, size: 1.2 })],
  }),
  U('tm_rasu', 'Tome Archmage Rasu', 'lumen', 'Mage', 8, 2900, 6000, 'legendary', {
    ...tm(), limit: 1, text: 'Gains 200 ATK for each Tome Spell in your grave (up to 2000).\nArrive: Add up to 2 Tome Spells from your grave to your hand.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: Math.min(2000, 200 * tomesIn(s, src.side)) } : null)),
      arrive(function* (c) { yield* c.recover(TOME, { count: 2, min: 1 }); }, { cond: (c) => c.grave(c.me, TOME).length > 0 }),
    ],
    art: ['mage', pal('lumen', { c: 0xffe066, c2: 0x2f5fa8, hat: 'crown', staff: true, size: 1.45 })],
  }),
  S('tm_secrets', 'Tome of Secrets', 'normal', 'common', {
    ...tm(), text: 'Add 1 Tome Spell from your deck to your hand.',
    fx: [castSearch({ ...TOME, notId: 'tm_secrets' })],
    art: ['icon', { i: 'book', c: 0x2f5fa8, c2: 0xffe066, a: 0xffffff }],
  }),
  S('tm_power', 'Tome of Power', 'quick', 'common', {
    ...tm(), text: 'Choose 1 Mage you control: it gains 1000 ATK until the end of the turn. Then add 1 Tome Spell from your grave to your hand (not Tome of Power).',
    fx: [cast(function* (c) {
      if (live(c, c.target)) yield* c.buff(c.target, 1000, 0);
      yield* c.recover({ kind: 'spell', arch: 'tome', fn: (s, u, card, d) => d.id !== 'tm_power' });
    }, { target: myUnit({ filter: { kin: 'Mage' } }) })],
    art: ['icon', { i: 'book', c: 0xd8432f, c2: 0xffe066, a: 0xffffff }],
  }),
  S('tm_fate', 'Tome of Fate', 'quick', 'rare', {
    ...tm(), text: 'Banish up to 3 Tome Spells from your grave; return that many cards your opponent controls to the hand.',
    fx: [cast(function* (c) {
      const g = c.grave(c.me, TOME).filter((u) => c.canBanish(u));
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      const n = Math.min(3, t.length);
      const p = yield* c.choose(g, { kind: 'pick', count: n, min: 1, ai: 'low', prompt: `Banish up to ${n} Tome Spells` });
      if (!p.length) return;
      yield* c.banish(p);
      yield* c.bounce(yield* c.choose(t, { kind: 'target', count: p.length, min: p.length, ai: 'high', prompt: `Return ${p.length} card${p.length > 1 ? 's' : ''} to the hand` }));
    }, { cond: (c) => c.grave(c.me, TOME).some((u) => c.canBanish(u)) && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['icon', { i: 'book', c: 0x6a3f9a, c2: 0xffe066, a: 0xffffff }],
  }),
  S('tm_moon', 'Tome of the Moon', 'quick', 'common', {
    ...tm(), text: 'Freeze 1 unit your opponent controls, then draw 1 card.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.freeze(c.target); yield* c.draw(1); }, { target: oppUnit() })],
    art: ['icon', { i: 'moon', c: 0x9ff7ff, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  T('tm_seal', 'Tome Seal', 'normal', 'rare', {
    ...tm(), text: 'When your opponent activates a Spell card: negate it, then add 1 Tome Spell from your grave to your hand.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); yield* c.recover(TOME); }, { when: 'spell' })],
    art: ['icon', { i: 'seal', c: 0x2f5fa8, c2: 0x15101f, a: 0xffe066 }],
  }),
  B('tm_grandarchmage', 'Tome Grand Archmage', 'lumen', 'Mage', 7, 2700, 5000, 'epic', [{ kin: 'Mage' }, { kin: 'Mage' }], '2 Mages', {
    ...tm(), text: 'Bond: 2 Mages.\nArrive: Add 1 Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ kind: 'spell' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell' }).length > 0 })],
    art: ['mage', pal('lumen', { c: 0x2f5fa8, c2: 0xffffff, hat: 'crown', staff: true, size: 1.3 })],
  }),

  // ================================================================ STARLET IDOLS
  U('ts_lilybell', 'Starlet Lilybell', 'lumen', 'Fairy', 2, 800, 1500, 'common', {
    ...ts(), kw: ['swift'], text: 'Swift.\nWhen this deals battle damage to your opponent: add 1 Starlet card from your grave to your hand.',
    fx: [hit(function* (c) { yield* c.recover({ arch: 'starlet' }); }, { nameOnce: true, cond: (c) => c.grave(c.me, { arch: 'starlet' }).length > 0 })],
    art: ['spirit', pal('lumen', { c: 0xffe0ff, c2: 0xffe066, size: 0.55 })],
  }),
  U('ts_bloom', 'Starlet Bloom', 'lumen', 'Fairy', 3, 1200, 2000, 'common', {
    ...ts(), text: 'Ambush: When your opponent activates a card or effect: summon this card from your hand, then deal 300 damage to your opponent.',
    fx: [ambushSelf('activate', function* (c) { yield* c.damage(c.opp, 300); })],
    art: ['spirit', pal('lumen', { c: 0xff86dd, c2: 0xffffff, size: 0.65 })],
  }),
  U('ts_candy', 'Starlet Candy', 'lumen', 'Fairy', 4, 1800, 2000, 'rare', {
    ...ts(), text: 'Arrive: Add 1 Starlet Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'starlet', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['mage', pal('lumen', { c: 0xff86dd, c2: 0xffe066, hat: 'crown' })],
  }),
  U('ts_holly', 'Starlet Holly', 'lumen', 'Fairy', 4, 1600, 2500, 'rare', {
    ...ts(), text: 'Your opponent\'s units lose 200 ATK for each card in their hand.\nArrive: Deal 200 damage to your opponent for each card in their hand.',
    fx: [
      aura((s, src, t) => (theirsUp(src, t) ? { atk: -200 * handOf(s, t.side) } : null)),
      arrive(function* (c) { yield* c.damage(c.opp, 200 * c.hand(c.opp).length); }, { cond: (c) => c.hand(c.opp).length > 0 }),
    ],
    art: ['mage', pal('lumen', { c: 0x9fd88a, c2: 0xffffff, hat: 'point' })],
  }),
  U('ts_nova', 'Starlet Diva Nova', 'lumen', 'Fairy', 8, 2800, 6000, 'legendary', {
    ...ts(), limit: 1, text: 'Arrive: Deal 200 damage to your opponent for each card in their hand and on their field.\nAt the end of each turn: deal 300 damage to your opponent.',
    fx: [
      arrive(function* (c) { const n = handOf(c.s, c.opp) + c.units(c.opp).length + c.backs(c.opp).length; if (n) yield* c.damage(c.opp, 200 * n); }),
      atEnd(function* (c) { yield* c.damage(c.opp, 300); }, { both: true, own: true }),
    ],
    art: ['knight', pal('lumen', { c: 0xffe0ff, c2: 0xffe066, helm: 'crown', wings: true, size: 1.4 })],
  }),
  S('ts_fanfare', 'Starlet Fanfare', 'normal', 'common', {
    ...ts(), text: 'Summon 1 Tier 4 or lower Starlet unit from your deck, then deal 300 damage to your opponent.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('starlet', { maxTier: 4 })); yield* c.damage(c.opp, 300); }, { cond: (c) => c.canSummonFrom('deck', UF('starlet', { maxTier: 4 })) })],
    art: ['icon', { i: 'horn', c: 0xffe066, c2: 0xff86dd, a: 0xffffff }],
  }),
  S('ts_spotlight', 'Starlet Spotlight', 'quick', 'common', {
    ...ts(), text: 'Return 1 Starlet unit you control to your hand; deal 500 damage to your opponent.',
    fx: [cast(function* (c) { if (live(c, c.target)) { yield* c.bounce(c.target); yield* c.damage(c.opp, 500); } }, { target: myUnit({ filter: { arch: 'starlet' } }) })],
    art: ['icon', { i: 'star', c: 0xffe066, c2: 0x15101f, a: 0xff86dd }],
  }),
  S('ts_stage', 'Starlet Light Stage', 'terrain', 'rare', {
    ...ts(), text: 'Starlet units gain 300 ATK.\nAt the end of its controller\'s turn: deal 200 damage to their opponent for each card in that opponent\'s hand.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'starlet') ? { atk: 300 } : null)),
      atEnd(function* (c) { const n = handOf(c.s, c.opp); if (n) yield* c.damage(c.opp, 200 * n); })],
    art: ['icon', { i: 'arena', c: 0xff86dd, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('ts_encore', 'Encore Reincarnation', 'normal', 'rare', {
    ...ts(), text: 'When your opponent summons a unit: your opponent discards 1 card, then deal 500 damage to them.',
    fx: [onSummon(function* (c) { yield* c.discard(c.opp, 1); yield* c.damage(c.opp, 500); })],
    art: ['icon', { i: 'note', c: 0xff86dd, c2: 0x15101f, a: 0xffffff }],
  }),
  B('ts_galaxy', 'Starlet Galaxy Unit', 'lumen', 'Fairy', 6, 2200, 4500, 'epic', [{ arch: 'starlet' }, { arch: 'starlet' }], '2 Starlet units', {
    ...ts(), text: 'Bond: 2 Starlet units.\nArrive: Deal 1000 damage to your opponent.',
    fx: [arrive(function* (c) { yield* c.damage(c.opp, 1000); })],
    art: ['spirit', pal('lumen', { c: 0xff86dd, c2: 0x9ff7ff, storm: true, size: 1.2 })],
  }),

  // ================================================================ RYZEAL
  U('rz_ice', 'Ryzeal Ice', 'lumen', 'Warrior', 4, 1600, 2500, 'common', {
    ...rz(), text: 'Arrive: Summon 1 Tier 4 Ryzeal unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('ryzeal', { minTier: 4, maxTier: 4, notId: 'rz_ice' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('ryzeal', { minTier: 4, maxTier: 4, notId: 'rz_ice' })) })],
    art: ['knight', pal('lumen', { c: 0x9ff7ff, c2: 0xffffff, weapon: 'sword', helm: 'visor' })],
  }),
  U('rz_flame', 'Ryzeal Flame', 'lumen', 'Warrior', 4, 1700, 2000, 'common', {
    ...rz(), text: 'Fall: If this card was used as a Stack material, add 1 Ryzeal card from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'ryzeal' }); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' && c.deck(c.me, { arch: 'ryzeal' }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xff7a2c, c2: 0xffffff, weapon: 'sword', helm: 'horned' })],
  }),
  U('rz_thunder', 'Ryzeal Thunder', 'lumen', 'Warrior', 4, 1800, 2500, 'rare', {
    ...rz(), text: 'Arrive: If you control another Ryzeal unit, destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack(), cond: (c) => c.units(c.me, { arch: 'ryzeal' }).some((u) => u !== c.uid) })],
    art: ['knight', pal('lumen', { c: 0xffe066, c2: 0x2f5fa8, weapon: 'spear', helm: 'visor' })],
  }),
  U('rz_plasma', 'Ryzeal Plasma', 'lumen', 'Warrior', 4, 1500, 3000, 'rare', {
    ...rz(), text: 'Ambush: When your opponent activates a card or effect: summon this card from your hand.\nArrive: Summon 1 Tier 4 Ryzeal unit from your grave. Once per turn by name.',
    fx: [ambushSelf('activate'), arrive(function* (c) { yield* c.summonFrom('grave', UF('ryzeal', { minTier: 4, maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('ryzeal', { minTier: 4, maxTier: 4 })) })],
    art: ['knight', pal('lumen', { c: 0xff86dd, c2: 0xffffff, weapon: 'staff', helm: 'visor' })],
  }),
  U('rz_node', 'Ryzeal Node', 'lumen', 'Machine', 4, 1400, 2500, 'common', {
    ...rz(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Send 1 Ryzeal card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'ryzeal' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'ryzeal' }).length > 0 })],
    art: ['bot', pal('lumen', { c: 0xffffff, c2: 0x9ff7ff, type: 'drone' })],
  }),
  S('rz_cross', 'Ryzeal Cross', 'normal', 'common', {
    ...rz(), text: 'Summon 1 Tier 4 Ryzeal unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('ryzeal', { minTier: 4, maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('ryzeal', { minTier: 4, maxTier: 4 })) })],
    art: ['icon', { i: 'sword', c: 0xffffff, c2: 0x2f5fa8, a: 0x9ff7ff }],
  }),
  S('rz_overdrive', 'Ryzeal Overdrive', 'quick', 'rare', {
    ...rz(), text: 'Stack Summon 1 Ryzeal Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'ryzeal' } }); }, { cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'ryzeal' }) })],
    art: ['icon', { i: 'bolt', c: 0x9ff7ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('rz_guard', 'Ryzeal Guard', 'normal', 'common', {
    ...rz(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Ryzeal unit from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', UF('ryzeal')); })],
    art: ['icon', { i: 'shield', c: 0x9ff7ff, c2: 0x15101f, a: 0xffffff }],
  }),
  M('rz_duofang', 'Ryzeal Duo Fang', 'lumen', 'Machine', 8, 2800, 5500, 'epic', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...rz(), text: 'Stack: 2 Tier 4 units.\nForge Ambush: When your opponent activates a card or effect: Stack Summon this card, then negate that activation.\nArrive: Destroy 1 card your opponent controls.',
    fx: [forgeAmbush('activate', function* (c) { if (yield* c.stackSelf()) c.negateLink(c.eventLink()); }, { cond: (c) => c.canStackSelf() }), arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['bot', pal('lumen', { c: 0xffffff, c2: 0xd8432f, type: 'mech', size: 1.3 })],
  }),
  M('rz_detonator', 'Ryzeal Detonator', 'lumen', 'Machine', 8, 3000, 6000, 'legendary', { min: 2, max: 2, each: (d) => d.tier === 4, some: (d) => d.arch === 'ryzeal' }, {
    ...rz(), limit: 1, text: 'Stack: 2 Tier 4 units, including a Ryzeal unit.\nArrive: Destroy up to 2 cards your opponent controls.\nYour opponent\'s units summoned from their Forge lose 1000 ATK.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }), aura((s, src, t) => (theirsUp(src, t) && ['stack', 'bond'].includes(t.how) ? { atk: -1000 } : null))],
    art: ['bot', pal('lumen', { c: 0x15101f, c2: 0xffe066, a: 0x9ff7ff, type: 'mech', size: 1.5 })],
  }),
];

export const NX_LUMEN_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_LUMEN = {
  dogma: { name: 'Dogma Saints', el: 'lumen', blurb: 'Saints who punish Forge summons by sending their own Forge to the grave.' },
  starengine: { name: 'Star Engines', el: 'lumen', blurb: 'Machine stars that launch each other and Rite Summon a meteor.' },
  manna: { name: 'Manna', el: 'lumen', blurb: 'Spring spirits that Stack into great Forge units, even from the grave.' },
  tome: { name: 'Prophet Tomes', el: 'lumen', blurb: 'Mages whose power is the Spells in their grave.' },
  starlet: { name: 'Starlet Idols', el: 'lumen', blurb: 'Idols who burn your opponent for every card in their hand.' },
  ryzeal: { name: 'Ryzeal', el: 'lumen', blurb: 'Tier 4 fighters that Stack into Tier 8 machines on either turn.' },
};
export const DECKS_LUMEN = buildDecks(LIST, {
  dogma: { name: 'Dogma Cathedral', master: 'Dogma Grand Mass', mascot: 'dg_nexus', blurb: 'Punish every Forge summon your opponent makes.' },
  starengine: { name: 'Star Engine Launch', master: 'Star Engine Meteor', mascot: 'se_meteonis', blurb: 'Launch the engines and Rite Summon the meteor.' },
  manna: { name: 'Manna Spring', master: 'Manna Seraphim', mascot: 'mn_abel', blurb: 'Spring spirits that Stack from field and grave.' },
  tome: { name: 'Prophet Tomes', master: 'Prophet Grand Library', mascot: 'tm_rasu', blurb: 'Fill your grave with Tomes and read them all back.' },
  starlet: { name: 'Starlet Stage', master: 'Starlet Superstars', mascot: 'ts_nova', blurb: 'Burn for every card in your opponent\'s hand.' },
  ryzeal: { name: 'Ryzeal Strike', master: 'Ryzeal Detonation', mascot: 'rz_detonator', blurb: 'Tier 4 fighters that Stack on either turn.' },
});
export const SOLO_LUMEN = buildSolo(LIST, {
  dogma: { path: 'The Dogma Cathedral', people: [['Fleur', 'Paladin', 'Fleur tithes her own Forge for the faith.'], ['Ecclia', 'Saint', 'She arrives the moment you call on your Forge.'], ['Theo', 'Knight', 'He judges every Forge unit on the field.'], ['Nexus', 'Grand Saint', 'The grand saint forbids the Forge entirely.']] },
  starengine: { path: 'The Star Engine Dock', people: [['Gamma', 'Engine', 'A small star with a big engine.'], ['Zeta', 'Engine', 'Zeta launches and breaks your Traps on the way.'], ['Cyber Seraph', 'Rite Angel', 'An angel built from starlight and steel.'], ['Meteonis', 'The Meteor', 'Twelve Tiers of falling star.']] },
  manna: { path: 'The Manna Spring', people: [['Meek', 'Spring Spirit', 'Meek falls and pulls a friend back up.'], ['Visas', 'Starfrost Knight', 'Visas walks between springs with a cold blade.'], ['Trimind', 'Three Minds', 'Three minds, one banishing thought.'], ['Abel', 'Seraph', 'The seraph of the spring guards all of them.']] },
  tome: { path: 'The Prophet Library', people: [['Jowgen', 'Librarian', 'He shelves books and summons mages.'], ['Magician', 'Prophet', 'The magician reads the future, one Tome at a time.'], ['Priestess', 'High Priestess', 'Three Tomes in her grave, and she appears.'], ['Rasu', 'Archmage', 'Every Tome ever written is in his grave.']] },
  starlet: { path: 'The Starlet Stage', people: [['Lilybell', 'Trainee', 'She sings straight past your units.'], ['Bloom', 'Backup Dancer', 'Every card you play is her cue.'], ['Holly', 'Lead Singer', 'The more you hold, the weaker you get.'], ['Nova', 'The Diva', 'Every card in your hand is a ticket she cashes.']] },
  ryzeal: { path: 'The Ryzeal Arena', people: [['Node', 'Recruit', 'The node plugs into any Stack.'], ['Ice', 'Fighter', 'Ice calls a partner every time.'], ['Duo Fang', 'Champion', 'Two fighters, one machine, any turn.'], ['Detonator', 'Grand Champion', 'It detonates every Forge unit you own.']] },
});
