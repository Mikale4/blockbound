// Expansion A: the first requested decks.
//   Whitescale     great white dragons, their priestess, and Spells that call them back
//   Duskmage       a master of dusk magic, his apprentice, and the Spells and Traps that guard them
//   Showpal        performing animal pals with Scales, dragon pals, and Traps for the show
// and new cards for existing archetypes: a Conjurer engine for Shadow Puppet, more Arcanum Scale
// support, and two more Wyrmlords with their hatchlings.
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, ambush, flash, quick, handAct, backAct, vanish, canSelf, activation,
  unitUp, mineUp, theirsUp, isArch, oppUnit, oppField, oppBack, attacker, summoned, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, backSlot, setTrap, arriveSearch, fallSearch, castSearch, onAttack, onSummon, buildDecks, buildSolo, scaleFx, scaleText, scalesOf } from './nxkit.js';

const pp = A('puppet'), ws = A('whitescale'), dm = A('duskmage'), ar = A('arcanum'), pl = A('showpal'), wy = A('wyrmlord');
const isId = (id) => ({ kind: 'unit', fn: (s, u, card, d) => d.id === id });
const DRAGON = { kind: 'unit', kin: 'Dragon' };

// ---- Shadow Puppet: the Conjurer and the Forge units only it can call.
const CONJURER = 'pp_conjurer';
const BY_EFFECT = ['effect', 'destroy', 'bond', 'stack', 'offer'];
const puppetSent = (run, o = {}) => [
  fall(run, { ...o, cond: (c) => BY_EFFECT.includes(c.extra.reason) && (!o.cond || o.cond(c)) }),
  { kind: 'buried', run, ...o },
];
const conjurePool = (c) => [...c.units(c.me), ...c.grave(c.me, { kind: 'unit' }), ...c.grave(c.opp, { kind: 'unit' })].filter((u) => c.onField(u) || c.canBanish(u));

// ---- Whitescale
const WS_DRAGON = isId('ws_dragon');
// ---- Duskmage
const DM_MASTER = isId('dm_master');
const duskPool = (c) => [
  ...c.units(c.me), ...c.hand(c.me, { kind: 'unit' }), ...c.grave(c.me, { kind: 'unit' }).filter((u) => c.canBanish(u)),
  ...(c.units(c.me, DM_MASTER).length ? c.deck(c.me, { kind: 'unit' }) : []),
];
const namesMaster = { fn: (s, u, card, d) => (d.kind === 'spell' || d.kind === 'trap') && /Duskmage Archmaster/.test(d.text || '') };
const mastersIn = (s, side) => s.players[side].grave.filter((u) => s.cards[u].id === 'dm_master').length;
// ---- Wyrmlord: banish 2 other Dragons from the hand or grave to summon a lord.
const fuel = (c) => [...c.hand(c.me, DRAGON), ...c.grave(c.me, DRAGON)].filter((u) => u !== c.uid && c.canBanish(u));
const lordAct = () => ({
  kind: 'handAct',
  run: function* (c) {
    const picks = yield* c.choose(fuel(c), { count: 2, min: 2, ai: 'low', prompt: 'Banish 2 Dragons from your hand or grave' });
    yield* c.banish(picks);
    if (picks.length === 2 && canSelf(c)) { c.flag(c.uid, 'ruler'); yield* c.summon(c.uid); }
  },
  cond: (c) => fuel(c).length >= 2 && canSelf(c),
});
const LORD_TEXT = 'Hand Act: Banish 2 other Dragons from your hand or grave; summon this card.';

const LIST = [
  // ================================================================ SHADOW PUPPET: the Conjurer
  U(CONJURER, 'Puppet Conjurer Alder', 'umbra', 'Mage', 4, 1000, 2500, 'rare', {
    ...pp(), text: 'Arrive: Add 1 Strings Conjuring from your deck to your hand. Once per turn by name.\nWhen this card is sent to the grave by a card effect (or from your hand or deck): add 1 Puppet Spell from your grave to your hand. Once per turn by name.',
    fx: [
      arriveSearch(isId('pp_conjuring'), {}),
      ...puppetSent(function* (c) { yield* c.recover({ arch: 'puppet', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.grave(c.me, { arch: 'puppet', kind: 'spell' }).length > 0 }),
    ],
    art: ['mage', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, a: 0xff4fd8, staff: true, hat: true })],
  }),
  S('pp_conjuring', 'Strings Conjuring', 'normal', 'rare', {
    ...pp(), text: 'Bond Summon 1 Puppet Forge unit, using units from your field and/or either player\'s grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondUsing(conjurePool(c), { arch: 'puppet' }); }, { cond: (c) => c.free(c.me) > 0 && c.canBondUsing(conjurePool(c), { arch: 'puppet' }) })],
    art: ['icon', { i: 'portal', c: 0x9b8ac0, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  B('pp_arbiter', 'Conjured Arbiter of Strings', 'umbra', 'Fairy', 8, 2800, 6000, 'legendary', [isId(CONJURER), { kind: 'unit', el: 'lumen' }], 'Puppet Conjurer Alder + 1 Lumen unit', {
    ...pp(), limit: 1, text: 'Bond: Puppet Conjurer Alder + 1 Lumen unit.\nQuick (once per turn): When your opponent activates a card or effect: negate it.',
    fx: [quick('activate', function* (c) { c.negateLink(c.eventLink()); })],
    art: ['knight', pal('umbra', { c: 0xe9e4d4, c2: 0x2e1f4a, a: 0xff4fd8, helm: 'halo', wings: true, weapon: 'staff', size: 1.35 })],
  }),
  B('pp_inferno', 'Conjured Inferno Marionette', 'umbra', 'Fiend', 7, 2600, 5000, 'rare', [isId(CONJURER), { kind: 'unit', el: 'ember' }], 'Puppet Conjurer Alder + 1 Ember unit', {
    ...pp(), text: 'Bond: Puppet Conjurer Alder + 1 Ember unit.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [arrive(function* (c) { if (live(c, c.target) || c.zone(c.target) === 'back') yield* c.bounce(c.target); }, { target: oppField() })],
    art: ['imp', pal('ember', { c: 0x2b2f3a, c2: 0xd8432f, a: 0xff4fd8, wings: true, size: 1.2 })],
  }),
  B('pp_tidal', 'Conjured Tidal Puppeteer', 'umbra', 'Aqua', 7, 2500, 5500, 'rare', [isId(CONJURER), { kind: 'unit', el: 'tide' }], 'Puppet Conjurer Alder + 1 Tide unit', {
    ...pp(), kw: ['ward'], text: 'Bond: Puppet Conjurer Alder + 1 Tide unit.\nWard.\nArrive: Banish up to 2 cards from your opponent\'s grave.',
    fx: [arrive(function* (c) {
      const g = c.grave(c.opp).filter((u) => c.canBanish(u));
      if (g.length) yield* c.banish(yield* c.choose(g, { count: Math.min(2, g.length), min: 1, ai: 'best', prompt: 'Banish up to 2 cards from your opponent\'s grave' }));
    }, { cond: (c) => c.grave(c.opp).length > 0 })],
    art: ['kraken', pal('tide', { c: 0x2b2f3a, c2: 0x2f7fd8, a: 0xff4fd8, size: 1.2 })],
  }),
  B('pp_umbral', 'Conjured Umbral Regent', 'umbra', 'Fiend', 9, 3000, 6500, 'epic', [isId(CONJURER), { kind: 'unit', el: 'umbra' }], 'Puppet Conjurer Alder + 1 Umbra unit', {
    ...pp(), text: 'Bond: Puppet Conjurer Alder + 1 Umbra unit.\nArrive: Send 1 Puppet unit from your deck to the grave.\nUnits your opponent controls that were summoned from their Forge lose 1000 ATK.',
    fx: [
      arrive(function* (c) { yield* c.bury({ arch: 'puppet', kind: 'unit', mono: false }); }, { cond: (c) => c.deck(c.me, { arch: 'puppet', kind: 'unit', mono: false }).length > 0 }),
      aura((s, src, t) => (theirsUp(src, t) && ['stack', 'bond', 'ascend'].includes(t.how) && CARDS[t.id].mono ? { atk: -1000 } : null)),
    ],
    art: ['golem', pal('umbra', { c: 0x2b2f3a, c2: 0x5a3d8f, a: 0xff4fd8, crown: true, horns: true, size: 1.4 })],
  }),

  // ================================================================ WHITESCALE
  U('ws_dragon', 'Whitescale Dragon', 'lumen', 'Dragon', 8, 3000, 6000, 'rare', {
    ...ws(), text: '',
    art: ['drake', pal('lumen', { c: 0xf4f8ff, c2: 0x9fc8e0, c3: 0xffffff, a: 0x4f9fff, wings: true, horns: true, size: 1.35 })],
  }),
  U('ws_priestess', 'Whitescale Priestess', 'lumen', 'Mage', 1, 0, 1500, 'common', {
    ...ws(), text: 'Arrive: Add 1 Whitescale Dragon from your deck to your hand. Once per turn by name.\nAct (once per turn): Send this card to the grave; summon 1 Whitescale Dragon from your hand or grave.',
    fx: [
      arriveSearch(WS_DRAGON),
      act(function* (c) { yield* c.toGrave(c.uid); yield* c.summonFrom(['hand', 'grave'], WS_DRAGON); }, { once: true, cond: (c) => c.canSummonFrom(['hand', 'grave'], WS_DRAGON) || (c.hand(c.me, WS_DRAGON).length + c.grave(c.me, WS_DRAGON).length > 0) }),
    ],
    art: ['mage', pal('lumen', { c: 0xf4f8ff, c2: 0x4f9fff, a: 0x9fe3ff, staff: true, size: 0.8 })],
  }),
  U('ws_acolyte', 'Whitescale Acolyte', 'lumen', 'Fairy', 4, 1600, 2500, 'common', {
    ...ws(), text: 'Arrive: Send 1 Whitescale unit from your deck to the grave. Once per turn by name.\nFall: Add 1 Whitescale Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.bury(UF('whitescale')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('whitescale')).length > 0 }),
      fallSearch({ arch: 'whitescale', fn: (s, u, card, d) => d.kind !== 'unit' }),
    ],
    art: ['knight', pal('lumen', { c: 0xf4f8ff, c2: 0x9fc8e0, a: 0x4f9fff, helm: 'halo', wings: true, weapon: 'staff' })],
  }),
  U('ws_oracle', 'Whitescale Oracle', 'lumen', 'Mage', 3, 1000, 2000, 'common', {
    ...ws(), text: 'Arrive: Send 1 Whitescale Dragon from your deck to the grave. Once per turn by name.\nOnce per turn, when a Whitescale Dragon is summoned to your field: draw 1 card.',
    fx: [
      arrive(function* (c) { yield* c.bury(WS_DRAGON); }, { nameOnce: true, cond: (c) => c.deck(c.me, WS_DRAGON).length > 0 }),
      watch('summon', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && c.s.cards[c.extra.uid] && c.s.cards[c.extra.uid].id === 'ws_dragon' }),
    ],
    art: ['mage', pal('lumen', { c: 0xe9e4d4, c2: 0x4f9fff, a: 0xffe066, lantern: true })],
  }),
  U('ws_wardmaiden', 'Whitescale Wardmaiden', 'lumen', 'Fairy', 4, 1200, 3000, 'rare', {
    ...ws(), text: 'Ambush: When your opponent activates a card or effect, if you control a Whitescale Dragon: summon this card from your hand. Whitescale units you control cannot be destroyed by card effects this turn.',
    fx: [ambush('activate', function* (c) {
      if (yield* c.summon(c.uid)) for (const u of c.units(c.me, { arch: 'whitescale' })) c.flag(u, 'effectSafe');
    }, { cond: (c) => canSelf(c) && c.units(c.me, WS_DRAGON).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xf4f8ff, c2: 0xd9a03c, a: 0x4f9fff, helm: 'plume', shield: true })],
  }),
  U('ws_spirit', 'Whitescale Shrine Dragon', 'lumen', 'Dragon', 8, 2500, 6000, 'epic', {
    ...ws(), noNormal: true, kw: ['ward'], text: 'Cannot be Normal Summoned.\nHand Act: If you control a Whitescale Dragon, summon this card.\nWard.\nQuick (once per turn): When your opponent activates a Spell or Trap card: negate it.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && c.units(c.me, WS_DRAGON).length > 0 }),
      quick('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => { const a = activation(c); return !!a && (a.d.kind === 'spell' || a.d.kind === 'trap'); } }),
    ],
    art: ['drake', pal('lumen', { c: 0xdff4ff, c2: 0x7fe9ff, c3: 0xffffff, a: 0x4f9fff, wings: true, neck: 2, size: 1.3 })],
  }),
  U('ws_chaos', 'Whitescale Dawn Sovereign', 'lumen', 'Dragon', 8, 4000, 7000, 'legendary', {
    ...ws(), rite: true, limit: 1, kw: ['ward', 'pierce'], text: 'Rite unit.\nWard. Pierce.\nArrive: Destroy up to 2 cards your opponent controls.\nFall: Summon 1 Whitescale Dragon from your hand or grave.',
    fx: [
      arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
      fall(function* (c) { yield* c.summonFrom(['hand', 'grave'], WS_DRAGON); }, { cond: (c) => c.canSummonFrom(['hand', 'grave'], WS_DRAGON) }),
    ],
    art: ['drake', pal('lumen', { c: 0xf4f8ff, c2: 0x2e1f4a, c3: 0xffffff, a: 0xff4fd8, wings: true, horns: true, armor: true, size: 1.5 })],
  }),
  S('ws_rite', 'Rite of the White Dawn', 'normal', 'rare', {
    ...ws(), text: 'Rite Summon 1 Whitescale Rite unit from your hand or deck, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({ arch: 'whitescale' }, { from: ['hand', 'deck'] }); }, { cond: (c) => c.canRite({ arch: 'whitescale' }, { from: ['hand', 'deck'] }) })],
    art: ['icon', { i: 'sun', c: 0xfff6e0, c2: 0x4f9fff, a: 0xffffff }],
  }),
  S('ws_call', 'Call of the White', 'normal', 'common', {
    ...ws(), text: 'Add 1 Whitescale unit from your deck to your hand.',
    fx: [castSearch(UF('whitescale'))],
    art: ['icon', { i: 'horn', c: 0xf4f8ff, c2: 0x4f9fff, a: 0xffe066 }],
  }),
  S('ws_return', 'Return of the White', 'quick', 'rare', {
    ...ws(), text: 'Summon 1 Whitescale Dragon from your hand or grave. It cannot attack this turn.',
    fx: [cast(function* (c) { const got = yield* c.summonFrom(['hand', 'grave'], WS_DRAGON); for (const u of got) c.flag(u, 'noAttack'); }, { cond: (c) => c.canSummonFrom(['hand', 'grave'], WS_DRAGON) })],
    art: ['icon', { i: 'phoenix', c: 0xf4f8ff, c2: 0x9fc8e0, a: 0x4f9fff }],
  }),
  S('ws_sanctum', 'White Dawn Sanctum', 'terrain', 'rare', {
    ...ws(), theme: 'temple', text: 'Dragons gain 300 ATK.\nOnce per turn (Act): Send 1 Whitescale card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].kin === 'Dragon' ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'whitescale' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Whitescale card from your hand to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'whitescale' }).length > 0 }),
    ],
    art: ['icon', { i: 'temple', c: 0xf4f8ff, c2: 0x4f9fff, a: 0xffe066 }],
  }),
  T('ws_burst', 'Whitefire Breath', 'normal', 'epic', {
    ...ws(), text: 'If you control a Whitescale Dragon: destroy all face-up units your opponent controls.',
    fx: [cast(function* (c) { yield* c.destroy(c.units(c.opp, { faceUp: true })); }, { cond: (c) => c.units(c.me, WS_DRAGON).length > 0 && c.units(c.opp, { faceUp: true }).length > 0 })],
    art: ['icon', { i: 'bolt', c: 0xf4f8ff, c2: 0x2f7fd8, a: 0xffffff }],
  }),
  B('ws_twin', 'Twin Whitescale Dragon', 'lumen', 'Dragon', 10, 3500, 7000, 'epic', [WS_DRAGON, WS_DRAGON], '2 Whitescale Dragons', {
    ...ws(), kw: ['twin'], text: 'Bond: 2 Whitescale Dragons.\nTwin.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { if (c.zone(c.target) === 'back' || c.zone(c.target) === 'terrain') yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['drake', pal('lumen', { c: 0xf4f8ff, c2: 0x9fc8e0, a: 0x4f9fff, wings: true, horns: true, neck: 2, size: 1.5 })],
  }),
  B('ws_ultimate', 'Whitescale Triad Dragon', 'lumen', 'Dragon', 12, 4500, 9000, 'legendary', [WS_DRAGON, WS_DRAGON, WS_DRAGON], '3 Whitescale Dragons', {
    ...ws(), limit: 1, text: 'Bond: 3 Whitescale Dragons.\nArrive: Destroy all cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy([...c.units(c.opp), ...c.backs(c.opp)]); }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['drake', pal('lumen', { c: 0xf4f8ff, c2: 0x4f9fff, a: 0xffe066, wings: true, horns: true, neck: 3, armor: true, size: 1.7 })],
  }),
  M('ws_galewyrm', 'Whitescale Gale Wyrm', 'lumen', 'Dragon', 8, 2800, 5500, 'rare', { min: 2, some: (d) => d.arch === 'whitescale' }, {
    ...ws(), text: 'Stack: 2 or more units, including a Whitescale unit, with Tiers totalling 8.\nAct (once per turn): Summon 1 Whitescale Dragon from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', WS_DRAGON); }, { once: true, cond: (c) => c.canSummonFrom('grave', WS_DRAGON) })],
    art: ['drake', pal('lumen', { c: 0xdff4ff, c2: 0x2f7fd8, a: 0xffffff, wings: true, size: 1.3 })],
  }),

  // ================================================================ DUSKMAGE
  U('dm_master', 'Duskmage Archmaster', 'umbra', 'Mage', 7, 2500, 5500, 'rare', {
    ...dm(), text: '',
    art: ['mage', pal('umbra', { c: 0x5a3d8f, c2: 0x2e1f4a, a: 0x9ff7ff, staff: true, hat: true, size: 1.2 })],
  }),
  U('dm_apprentice', 'Duskmage Apprentice Lyra', 'umbra', 'Mage', 6, 2000, 4000, 'rare', {
    ...dm(), text: 'Hand Act: If you control a Duskmage Archmaster, summon this card. Once per turn by name.\nGains 300 ATK for each Duskmage Archmaster in either player\'s grave.\nFall: Summon 1 Duskmage Archmaster from your hand, deck or grave. Once per turn by name.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, DM_MASTER).length > 0 }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * (mastersIn(s, 0) + mastersIn(s, 1)) } : null)),
      fall(function* (c) { yield* c.summonFrom(['hand', 'deck', 'grave'], DM_MASTER); }, { nameOnce: true, cond: (c) => c.canSummonFrom(['hand', 'deck', 'grave'], DM_MASTER) }),
    ],
    art: ['mage', pal('aether', { c: 0x2f7fd8, c2: 0xff86dd, a: 0xffe066, staff: true, hat: true })],
  }),
  U('dm_wand', 'Duskmage Wandbearer', 'umbra', 'Mage', 3, 600, 1500, 'common', {
    ...dm(), text: 'Arrive: Add 1 Spell or Trap that names Duskmage Archmaster from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(namesMaster)],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0x9b8ac0, a: 0x9ff7ff, staff: true, size: 0.85 })],
  }),
  U('dm_disciple', 'Duskmage Disciple', 'umbra', 'Mage', 4, 1700, 2500, 'common', {
    ...dm(), text: 'Arrive: Send 1 Duskmage unit from your deck to the grave. Once per turn by name.\nFall: Summon 1 Duskmage Archmaster from your deck. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.bury(UF('duskmage')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('duskmage')).length > 0 }),
      fall(function* (c) { yield* c.summonFrom('deck', DM_MASTER); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', DM_MASTER) }),
    ],
    art: ['mage', pal('umbra', { c: 0x5a3d8f, c2: 0xd9a03c, a: 0x9ff7ff, hat: true })],
  }),
  U('dm_familiar', 'Duskmage Familiar', 'umbra', 'Fiend', 2, 1000, 1000, 'common', {
    ...dm(), text: 'Fall: Add 1 Duskmage unit from your deck to your hand. Once per turn by name.',
    fx: [fallSearch(UF('duskmage'))],
    art: ['imp', pal('umbra', { c: 0x2e1f4a, c2: 0x9ff7ff, wings: true, size: 0.6 })],
  }),
  U('dm_keeper', 'Duskmage Soul Keeper', 'umbra', 'Mage', 6, 1800, 4000, 'epic', {
    ...dm(), text: 'Ambush: When an opponent\'s unit declares an attack, if you control a Duskmage unit: summon this card from your hand, then summon 1 Duskmage Archmaster from your grave.',
    fx: [ambush('attack', function* (c) {
      if (yield* c.summon(c.uid)) yield* c.summonFrom('grave', DM_MASTER);
    }, { cond: (c) => canSelf(c) && c.units(c.me, { arch: 'duskmage' }).length > 0 })],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0x5a3d8f, a: 0xff4fd8, lantern: true, bone: true })],
  }),
  S('dm_strike', 'Dusk Magic Strike', 'normal', 'rare', {
    ...dm(), text: 'If you control a Duskmage unit: destroy all Spell and Trap cards your opponent controls. Then, if you control a Duskmage Archmaster, destroy 1 unit your opponent controls.',
    fx: [cast(function* (c) {
      yield* c.destroy(c.backs(c.opp));
      const them = c.units(c.opp);
      if (c.units(c.me, DM_MASTER).length && them.length) {
        const [u] = yield* c.choose(them, { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit' });
        if (u != null && live(c, u)) yield* c.destroy(u);
      }
    }, { cond: (c) => c.units(c.me, UF('duskmage')).length > 0 && (c.backs(c.opp).length > 0 || (c.units(c.me, DM_MASTER).length > 0 && c.units(c.opp).length > 0)) })],
    art: ['icon', { i: 'whirl', c: 0x9b8ac0, c2: 0x2e1f4a, a: 0x9ff7ff }],
  }),
  S('dm_circle', 'Dusk Circle', 'cont', 'epic', {
    ...dm(), text: 'When this card is activated: look at the top 3 cards of your deck; add 1 Duskmage card among them to your hand, and put the rest on the bottom.\nEach time a Duskmage Archmaster is summoned to your field: banish 1 card your opponent controls.',
    fx: [
      cast(function* (c) { yield* c.excavate(3, { arch: 'duskmage' }); }),
      watch('summon', function* (c) {
        const t = [...c.units(c.opp), ...c.backs(c.opp)].filter((u) => c.canBanish(u));
        if (t.length) yield* c.banish(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Banish 1 card your opponent controls' }));
      }, { cond: (c) => c.extra.player === c.me && c.s.cards[c.extra.uid] && c.s.cards[c.extra.uid].id === 'dm_master' }),
    ],
    art: ['icon', { i: 'rings', c: 0x9b8ac0, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  S('dm_illusion', 'Duskmage Illusion', 'quick', 'rare', {
    ...dm(), text: 'Summon 1 Duskmage Archmaster from your hand or grave.',
    fx: [cast(function* (c) { yield* c.summonFrom(['hand', 'grave'], DM_MASTER); }, { cond: (c) => c.canSummonFrom(['hand', 'grave'], DM_MASTER) })],
    art: ['icon', { i: 'mirror', c: 0x9b8ac0, c2: 0x2e1f4a, a: 0x9ff7ff }],
  }),
  S('dm_bond', 'Duskmage Pact', 'normal', 'rare', {
    ...dm(), text: 'Bond Summon 1 Duskmage Forge unit, using units from your hand, field and/or grave as materials (grave materials are banished). It must use Duskmage Archmaster. If you control a Duskmage Archmaster, you can also use units from your deck (they are sent to the grave).',
    fx: [cast(function* (c) {
      yield* c.bondUsing(duskPool(c), { arch: 'duskmage' });
    }, { cond: (c) => c.free(c.me) > 0 && c.canBondUsing(duskPool(c), { arch: 'duskmage' }) })],
    art: ['icon', { i: 'scroll', c: 0x9b8ac0, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  T('dm_eternal', 'Everdusk Seal', 'cont', 'epic', {
    ...dm(), text: 'Duskmage Archmasters you control have Ward.\nAct (once per turn): Summon 1 Duskmage Archmaster from your hand or grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (mineUp(src, t) && t.id === 'dm_master' ? { kw: ['ward'] } : null)),
      act(function* (c) { yield* c.summonFrom(['hand', 'grave'], DM_MASTER); }, { once: true, cond: (c) => c.canSummonFrom(['hand', 'grave'], DM_MASTER) }),
    ],
    art: ['icon', { i: 'coffin', c: 0x5a3d8f, c2: 0x2e1f4a, a: 0x9ff7ff }],
  }),
  T('dm_barrier', 'Duskmage Barrier', 'normal', 'rare', {
    ...dm(), text: 'When an opponent\'s unit declares an attack, if you control a Duskmage unit: destroy the attacker and up to 1 other unit your opponent controls, then summon 1 Duskmage Archmaster from your hand or grave.',
    fx: [onAttack(function* (c, a) {
      const more = c.units(c.opp).filter((u) => u !== a);
      const extra = more.length ? yield* c.choose(more, { kind: 'target', count: 1, min: 0, ai: 'high', prompt: 'Destroy up to 1 other unit' }) : [];
      yield* c.destroy([a, ...extra]);
      if (c.canSummonFrom(['hand', 'grave'], DM_MASTER)) yield* c.summonFrom(['hand', 'grave'], DM_MASTER);
    }, (c) => c.units(c.me, { arch: 'duskmage' }).length > 0)],
    art: ['icon', { i: 'shield', c: 0x9b8ac0, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  B('dm_dragonknight', 'Duskmage Wyrmrider', 'umbra', 'Dragon', 8, 3000, 6000, 'epic', [DM_MASTER, DRAGON], 'Duskmage Archmaster + 1 Dragon', {
    ...dm(), text: 'Bond: Duskmage Archmaster + 1 Dragon.\nQuick (once per turn): When your opponent activates a Spell or Trap card: send 1 card from your hand to the grave; negate it.',
    fx: [quick('activate', function* (c) {
      yield* c.discardCards(yield* c.choose(c.hand(c.me), { kind: 'discard', ai: 'low', prompt: 'Send 1 card from your hand to the grave' }));
      c.negateLink(c.eventLink());
    }, { cond: (c) => { const a = activation(c); return !!a && (a.d.kind === 'spell' || a.d.kind === 'trap') && c.hand(c.me).length > 0; } })],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0x5a3d8f, a: 0x9ff7ff, helm: 'horns', wings: true, weapon: 'spear', size: 1.35 })],
  }),
  B('dm_twinmasters', 'Duskmage Twin Masters', 'umbra', 'Mage', 9, 3000, 6500, 'legendary', [DM_MASTER, isId('dm_apprentice')], 'Duskmage Archmaster + Duskmage Apprentice Lyra', {
    ...dm(), limit: 1, text: 'Bond: Duskmage Archmaster + Duskmage Apprentice Lyra.\nAct (once per turn): Destroy 1 card on the field.',
    fx: [act(function* (c) { yield* c.destroy(c.target); }, { once: true, target: { side: 'any', zone: 'field' } })],
    art: ['mage', pal('umbra', { c: 0x5a3d8f, c2: 0xff86dd, a: 0x9ff7ff, staff: true, hat: true, size: 1.35 })],
  }),
  B('dm_sageknight', 'Duskmage Sage Knight', 'umbra', 'Warrior', 7, 2600, 5000, 'rare', [DM_MASTER, { kind: 'unit', kin: 'Warrior' }], 'Duskmage Archmaster + 1 Warrior', {
    ...dm(), text: 'Bond: Duskmage Archmaster + 1 Warrior.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: oppField() })],
    art: ['knight', pal('umbra', { c: 0x5a3d8f, c2: 0xd9a03c, a: 0x9ff7ff, helm: 'visor', weapon: 'sword', shield: true, size: 1.25 })],
  }),
  M('dm_ebony', 'Ebony Mirror Mage', 'umbra', 'Mage', 7, 2500, 5000, 'rare', { min: 2, some: (d) => d.arch === 'duskmage' }, {
    ...dm(), text: 'Stack: 2 or more units, including a Duskmage unit, with Tiers totalling 7.\nAct (once per turn): Summon 1 Tier 7 or lower Duskmage unit from your deck.',
    fx: [act(function* (c) { yield* c.summonFrom('deck', UF('duskmage', { maxTier: 7 })); }, { once: true, cond: (c) => c.canSummonFrom('deck', UF('duskmage', { maxTier: 7 })) })],
    art: ['mage', pal('umbra', { c: 0x15101f, c2: 0x5a3d8f, a: 0xff4fd8, staff: true, hat: true, size: 1.2 })],
  }),

  // ================================================================ ARCANUM: more Scale support
  U('ar_spellweaver', 'Arcanum Spellweaver', 'aether', 'Mage', 4, 1400, 2500, 'rare', {
    ...ar(), scale: 2, text: `${scaleText(2)}\nEach time you activate a Spell card, put 1 Charge on each Arcanum Endymion you control.`,
    fx: [
      ...scaleFx(),
      watch('activate', function* (c) { for (const u of c.units(c.me, isId('ar_endymion'))) yield* c.addCharge(u, 1); }, { cond: (c) => c.extra.player === c.me && c.extra.kind === 'spell' }),
    ],
    art: ['mage', pal('aether', { c: 0x2f7fd8, c2: 0xff7ad9, a: 0x9ff7ff, staff: true, hat: true })],
  }),
  S('ar_archive', 'Endymion\'s Archive', 'cont', 'rare', {
    ...ar(), text: 'Each time you activate a Spell card, put 1 Charge on this card.\nAct (once per turn): Remove 3 Charge from this card; summon 1 Arcanum Endymion from your hand, deck or grave.',
    fx: [
      cast(function* () {}),
      watch('activate', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.player === c.me && c.extra.kind === 'spell' && c.extra.uid !== c.uid }),
      act(function* (c) { yield* c.spendCharge(c.uid, 3); yield* c.summonFrom(['hand', 'deck', 'grave'], isId('ar_endymion')); }, { once: true, cond: (c) => c.counters(c.uid) >= 3 && c.canSummonFrom(['hand', 'deck', 'grave'], isId('ar_endymion')) }),
    ],
    art: ['icon', { i: 'book', c: 0xff7ad9, c2: 0x3a1f5f, a: 0x9ff7ff }],
  }),
  B('ar_electrum', 'Arcanum Electrum Magus', 'aether', 'Mage', 5, 1800, 3500, 'epic', [{ kind: 'unit', fn: (s, u, card, d) => d.scale != null }, { kind: 'unit', fn: (s, u, card, d) => d.scale != null }], '2 units with a Scale', {
    ...ar(), text: 'Bond: 2 units with a Scale.\nArrive: Put 1 unit with a Scale from your deck face-up in your back row.\nAct (once per turn): Return 1 unit with a Scale from your back row to your hand; draw 1 card.',
    fx: [
      arrive(function* (c) {
        const opts = c.deck(c.me, { kind: 'unit', fn: (s, u, card, d) => d.scale != null });
        if (!opts.length || !backSlot(c)) return;
        const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Put 1 unit with a Scale in your back row' });
        if (u != null) yield* c.toBack(u);
      }, { cond: (c) => backSlot(c) && c.deck(c.me, { kind: 'unit', fn: (s, u, card, d) => d.scale != null }).length > 0 }),
      act(function* (c) {
        const [u] = yield* c.choose(scalesOf(c), { kind: 'pick', ai: 'low', prompt: 'Return 1 Scale to your hand' });
        if (u != null) { yield* c.bounce(u); yield* c.draw(1); }
      }, { once: true, cond: (c) => scalesOf(c).length > 0 }),
    ],
    art: ['mage', pal('volt', { c: 0xd9a03c, c2: 0x3a1f5f, a: 0x7cf0ff, staff: true, hat: true })],
  }),

  // ================================================================ SHOWPAL
  U('pl_jester', 'Showpal Mask Jester', 'aether', 'Fiend', 4, 1800, 2000, 'common', {
    ...pl(), text: 'Arrive: Add 1 Showpal or Arcanum unit with a Scale from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ kind: 'unit', fn: (s, u, card, d) => d.scale != null && (d.arch === 'showpal' || d.arch === 'arcanum') })],
    art: ['imp', pal('aether', { c: 0xf4f8ff, c2: 0x3a1f5f, a: 0xffe066, horns: true })],
  }),
  U('pl_monkey', 'Showpal Drum Monkey', 'aether', 'Beast', 4, 1000, 2500, 'rare', {
    ...pl(), scale: 1, text: `${scaleText(1)}\nBack Act (once per turn): Add 1 Tier 4 or lower Showpal unit from your deck to your hand.`,
    fx: [...scaleFx(), backAct(function* (c) { yield* c.search(UF('showpal', { maxTier: 4 })); }, { once: true, cond: (c) => c.deck(c.me, UF('showpal', { maxTier: 4 })).length > 0 })],
    art: ['beast', pal('aether', { c: 0xb98c5a, c2: 0x5a3d2a, a: 0xff7ad9, ears: true, tail: true })],
  }),
  U('pl_drakepal', 'Showpal Drake Pal', 'aether', 'Dragon', 4, 1500, 2500, 'common', {
    ...pl(), scale: 2, text: `${scaleText(2)}\nFall: Summon 1 Dragon with a Scale from your deck. Once per turn by name.`,
    fx: [...scaleFx(), fall(function* (c) { yield* c.summonFrom('deck', { kind: 'unit', kin: 'Dragon', fn: (s, u, card, d) => d.scale != null }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { kind: 'unit', kin: 'Dragon', fn: (s, u, card, d) => d.scale != null }) })],
    art: ['drake', pal('aether', { c: 0xff7ad9, c2: 0x3a1f5f, a: 0xffe066, wings: true, size: 0.8 })],
  }),
  U('pl_wyrmpal', 'Showpal Wyrm Pal', 'aether', 'Dragon', 7, 2500, 5000, 'epic', {
    ...pl(), scale: 8, text: `${scaleText(8)}\nArrive: Destroy 1 Spell or Trap card your opponent controls.`,
    fx: [...scaleFx(), arrive(function* (c) { if (c.zone(c.target) === 'back' || c.zone(c.target) === 'terrain') yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['drake', pal('aether', { c: 0x9b8ac0, c2: 0xff7ad9, a: 0xffe066, wings: true, horns: true, size: 1.25 })],
  }),
  U('pl_unicorn', 'Showpal Unicorn', 'aether', 'Beast', 4, 1600, 2000, 'common', {
    ...pl(), scale: 6, text: `${scaleText(6)}\nArrive: Return 1 Spell or Trap card your opponent controls to the hand. Once per turn by name.`,
    fx: [...scaleFx(), arrive(function* (c) { if (c.zone(c.target) === 'back' || c.zone(c.target) === 'terrain') yield* c.bounce(c.target); }, { nameOnce: true, target: oppBack() })],
    art: ['beast', pal('aether', { c: 0xf4f8ff, c2: 0xff7ad9, a: 0x9ff7ff, horns: true, tail: true })],
  }),
  U('pl_fairy', 'Showpal Fairy Aria', 'aether', 'Fairy', 4, 1200, 2500, 'rare', {
    ...pl(), scale: 4,
    text: `${scaleText(4)}\nBack Act (once per turn): Set 1 Showpal Trap from your deck. It can be used this turn.`,
    fx: [...scaleFx(), backAct(function* (c) { yield* setTrap(c, 'deck', { arch: 'showpal' }, true); }, { once: true, cond: (c) => backSlot(c) && c.deck(c.me, { arch: 'showpal', kind: 'trap' }).length > 0 })],
    art: ['spirit', pal('aether', { c: 0xffd6f4, c2: 0xff7ad9, a: 0x9ff7ff })],
  }),
  U('pl_ringmaster', 'Showpal Ringmaster', 'aether', 'Warrior', 6, 2200, 4000, 'epic', {
    ...pl(), text: 'Arrive: Summon 1 Tier 4 or lower Showpal unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('showpal', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('showpal', { maxTier: 4 })) })],
    art: ['knight', pal('aether', { c: 0xd8432f, c2: 0x15101f, a: 0xffe066, helm: 'tricorn', cape: 0xd8432f, weapon: 'staff' })],
  }),
  S('pl_showtime', 'Showtime Call', 'normal', 'common', {
    ...pl(), text: 'Add 2 Showpal units with a Scale and different names from your deck to your hand.',
    fx: [cast(function* (c) {
      const f = { arch: 'showpal', kind: 'unit', fn: (s, u, card, d) => d.scale != null };
      const [a] = yield* c.search(f);
      if (a != null) yield* c.search({ ...f, fn: (s, u, card, d) => d.scale != null && d.id !== c.s.cards[a].id });
    }, { cond: (c) => c.deck(c.me, { arch: 'showpal', kind: 'unit', fn: (s, u, card, d) => d.scale != null }).length > 0 })],
    art: ['icon', { i: 'curtain', c: 0xd8432f, c2: 0x3a1f5f, a: 0xffe066 }],
  }),
  S('pl_bigtop', 'Showpal Big Top', 'terrain', 'rare', {
    ...pl(), theme: 'arena', text: 'Showpal units gain 300 ATK.\nOnce per turn (Act): Put 1 unit with a Scale from your hand face-up in your back row; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'showpal') ? { atk: 300 } : null)),
      act(function* (c) {
        const [u] = yield* c.choose(c.hand(c.me, { kind: 'unit', fn: (s, x, card, d) => d.scale != null }), { kind: 'pick', ai: 'best', prompt: 'Put 1 Scale in your back row' });
        if (u != null) { yield* c.toBack(u); yield* c.draw(1); }
      }, { once: true, cond: (c) => backSlot(c) && c.hand(c.me, { kind: 'unit', fn: (s, x, card, d) => d.scale != null }).length > 0 }),
    ],
    art: ['icon', { i: 'arena', c: 0xd8432f, c2: 0xffe066, a: 0xff7ad9 }],
  }),
  T('pl_showstopper', 'Showstopper', 'normal', 'epic', {
    ...pl(), text: 'When your opponent activates a card or effect, if you have 2 Scales in your back row: negate it.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'activate', cond: (c) => scalesOf(c).length >= 2 })],
    art: ['icon', { i: 'hand', c: 0xffe066, c2: 0x3a1f5f, a: 0xff7ad9 }],
  }),
  T('pl_ovation', 'Standing Ovation', 'normal', 'common', {
    ...pl(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Showpal unit from your hand.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('hand', UF('showpal')); })],
    art: ['icon', { i: 'note', c: 0xffe066, c2: 0xd8432f, a: 0xff7ad9 }],
  }),
  T('pl_curtain', 'Curtain Drop', 'normal', 'rare', {
    ...pl(), text: 'When your opponent summons a unit, if you have a Scale in your back row: destroy that unit.',
    fx: [onSummon(function* (c, u) { yield* c.destroy(u); }, (c) => scalesOf(c).length > 0)],
    art: ['icon', { i: 'curtain', c: 0x8c2a1f, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('pl_juggler', 'Showpal Star Juggler', 'aether', 'Fiend', 8, 2800, 5500, 'epic', { min: 2, some: (d) => d.arch === 'showpal' }, {
    ...pl(), text: 'Stack: 2 or more units, including a Showpal unit, with Tiers totalling 8.\nArrive: Put up to 2 units with a Scale from your grave face-up in your back row.',
    fx: [arrive(function* (c) {
      for (let i = 0; i < 2 && backSlot(c); i++) {
        const opts = c.grave(c.me, { kind: 'unit', fn: (s, u, card, d) => d.scale != null });
        if (!opts.length) return;
        const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Put 1 Scale in your back row' });
        if (u == null) return;
        yield* c.toBack(u);
      }
    }, { cond: (c) => backSlot(c) && c.grave(c.me, { kind: 'unit', fn: (s, u, card, d) => d.scale != null }).length > 0 })],
    art: ['imp', pal('aether', { c: 0xffe066, c2: 0x3a1f5f, a: 0xff7ad9, wings: true, size: 1.25 })],
  }),
  B('pl_maestro', 'Showpal Dragon Maestro', 'aether', 'Dragon', 8, 3000, 6000, 'epic', [{ arch: 'showpal', kind: 'unit' }, DRAGON], '1 Showpal unit + 1 Dragon', {
    ...pl(), kw: ['pierce'], text: 'Bond: 1 Showpal unit + 1 Dragon.\nPierce.\nAct (once per turn): Destroy 1 Spell or Trap card on the field.',
    fx: [act(function* (c) { yield* c.destroy(c.target); }, { once: true, target: { side: 'any', zone: 'back' } })],
    art: ['drake', pal('aether', { c: 0xff7ad9, c2: 0x15101f, a: 0xffe066, wings: true, horns: true, armor: true, size: 1.4 })],
  }),
  B('pl_finale', 'Showpal Grand Finale', 'aether', 'Fiend', 10, 3500, 7000, 'legendary', [{ arch: 'showpal', kind: 'unit', fn: (s, u, card, d) => d.scale != null }, { arch: 'showpal', kind: 'unit', fn: (s, u, card, d) => d.scale != null }], '2 Showpal units with a Scale', {
    ...pl(), limit: 1, text: 'Bond: 2 Showpal units with a Scale.\nArrive: Destroy all Spell and Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['imp', pal('aether', { c: 0xffe066, c2: 0xd8432f, a: 0xff7ad9, wings: true, horns: true, size: 1.5 })],
  }),

  // ================================================================ WYRMLORD: storm and stone
  U('wy_galescale', 'Galescale Wyrmlord', 'volt', 'Dragon', 7, 2800, 6000, 'epic', {
    ...wy(), text: `${LORD_TEXT}\nArrive: If this was summoned from the hand by its own effect, destroy 1 Spell or Trap card your opponent controls.`,
    fx: [lordAct(), arrive(function* (c) { if (c.zone(c.target) === 'back' || c.zone(c.target) === 'terrain') yield* c.destroy(c.target); }, { target: oppBack(), cond: (c) => !!c.card.flags.ruler })],
    art: ['drake', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, a: 0x7cf0ff, wings: true, horns: true, spikes: true, size: 1.3 })],
  }),
  U('wy_stonescale', 'Stonescale Wyrmlord', 'stone', 'Dragon', 7, 2600, 7000, 'epic', {
    ...wy(), text: `${LORD_TEXT}\nArrive: If this was summoned from the hand by its own effect, banish up to 2 cards from your opponent's grave, then draw 1 card.`,
    fx: [lordAct(), arrive(function* (c) {
      const g = c.grave(c.opp).filter((u) => c.canBanish(u));
      if (g.length) yield* c.banish(yield* c.choose(g, { count: Math.min(2, g.length), min: 1, ai: 'best', prompt: 'Banish up to 2 cards from your opponent\'s grave' }));
      yield* c.draw(1);
    }, { cond: (c) => !!c.card.flags.ruler })],
    art: ['drake', pal('stone', { c: 0x5f645e, c2: 0x8f958c, a: 0xffb259, wings: true, horns: true, armor: true, size: 1.3 })],
  }),
  U('wy_galeling', 'Galescale Hatchling', 'volt', 'Dragon', 3, 1000, 1500, 'common', {
    ...wy(), text: 'When this card is banished: add 1 Wyrmlord Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [vanish(function* (c) { yield* c.search({ arch: 'wyrmlord', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'wyrmlord', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['drake', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, wings: true, size: 0.6 })],
  }),
  U('wy_stoneling', 'Stonescale Hatchling', 'stone', 'Dragon', 3, 900, 2000, 'common', {
    ...wy(), text: 'When this card is banished: summon 1 Tier 4 or lower Dragon from your deck. Once per turn by name.',
    fx: [vanish(function* (c) { yield* c.summonFrom('deck', { ...DRAGON, maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', { ...DRAGON, maxTier: 4, mono: false }) })],
    art: ['drake', pal('stone', { c: 0x5f645e, c2: 0xc9c3b5, wings: true, size: 0.6 })],
  }),
  S('wy_awakening', 'Wyrmlord Awakening', 'normal', 'rare', {
    ...wy(), text: 'Banish 1 Dragon from your hand or grave; summon 1 Wyrmlord unit from your grave.',
    fx: [cast(function* (c) {
      const [x] = yield* c.choose(fuel(c), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dragon from your hand or grave' });
      if (x == null) return;
      yield* c.banish(x);
      yield* c.summonFrom('grave', UF('wyrmlord'));
    }, { cond: (c) => fuel(c).length > 0 && c.grave(c.me, UF('wyrmlord')).some((u) => c.canSummon(u)) && c.free(c.me) > 0 })],
    art: ['icon', { i: 'volcano', c: 0xd8432f, c2: 0x5f645e, a: 0xd8ff3a }],
  }),
  B('wy_primeval', 'Primeval Wyrmlord', 'ember', 'Dragon', 10, 3500, 8000, 'legendary', [{ arch: 'wyrmlord', kind: 'unit', minTier: 7 }, { arch: 'wyrmlord', kind: 'unit', minTier: 7 }], '2 Tier 7 or higher Wyrmlord units', {
    ...wy(), limit: 1, kw: ['ward'], text: 'Bond: 2 Tier 7 or higher Wyrmlord units.\nWard.\nAct (once per turn): Banish 1 Dragon from your grave; destroy 1 card on the field.',
    fx: [act(function* (c) {
      const g = c.grave(c.me, DRAGON).filter((u) => c.canBanish(u));
      const [x] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dragon from your grave' });
      if (x == null) return;
      yield* c.banish(x);
      if (c.s.cards[c.target]) yield* c.destroy(c.target);
    }, { once: true, target: { side: 'any', zone: 'field' }, cond: (c) => c.grave(c.me, DRAGON).some((u) => c.canBanish(u)) })],
    art: ['drake', pal('ember', { c: 0x2b2f3a, c2: 0xd8432f, a: 0xd8ff3a, wings: true, horns: true, spikes: true, armor: true, crown: true, size: 1.6 })],
  }),
];

for (const c of LIST) if (!c.kw) c.kw = [];

export const EX_A_SET = LIST.map((c) => ({ set: 'ex', ...c }));
export const ARCHES_EX_A = {
  whitescale: { name: 'Whitescale', el: 'lumen', blurb: 'Great white dragons, the priestess who calls them, and Spells that bring them back.' },
  duskmage: { name: 'Duskmage', el: 'umbra', blurb: 'A master of dusk magic and his apprentice, guarded by Spells and Traps that name him.' },
  showpal: { name: 'Showpals', el: 'aether', blurb: 'Performing pals with Scales, their dragon pals, and Traps for the big show.' },
};
export const DECKS_EX_A = buildDecks(LIST, {
  whitescale: { name: 'Whitescale Legend', master: 'Whitescale Ascendant', mascot: 'ws_dragon', blurb: 'Call great white dragons, then Bond them into something greater.' },
  duskmage: { name: 'Duskmage Academy', master: 'Duskmage Grand Arcana', mascot: 'dm_master', blurb: 'One master mage, and a hundred Spells that name him.' },
  showpal: { name: 'Showpal Circus', master: 'Showpal Grand Gala', mascot: 'pl_finale', blurb: 'Set two Scales, then send the whole troupe on stage.' },
});
export const SOLO_EX_A = buildSolo(LIST, {
  whitescale: { path: 'The White Dawn', mascot: 'ws_dragon', people: [['Elowen', 'Priestess', 'She whispers, and a white dragon answers.'], ['Corin', 'Dragon Keeper', 'He has raised three white dragons from eggs.'], ['Varick', 'Sky Lord', 'Varick only trusts his dragons.'], ['Azura', 'White Sovereign', 'Three white dragons fly at her side.']] },
  duskmage: { path: 'The Dusk Academy', mascot: 'dm_master', people: [['Wren', 'First Year', 'Wren has read every Spell and cast none of them.'], ['Lyra', 'Apprentice', 'She learned her master\'s tricks and a few of her own.'], ['Osric', 'Headmaster', 'He keeps a Spell for every answer.'], ['Morvain', 'Archmaster', 'The master of dusk magic takes the stage.']] },
  showpal: { path: 'The Showpal Circus', mascot: 'pl_finale', people: [['Pip', 'Stagehand', 'Pip sets up both Scales before the show.'], ['Bongo', 'Drum Monkey', 'Bongo plays, and the pals come running.'], ['Aria', 'Fairy Usher', 'Her Traps are ready before the curtain rises.'], ['Ringmaster Rex', 'The Showman', 'The whole troupe takes the stage at once.']] },
});
// New cards for archetypes that already have decks: their starters take them in (2 copies each).
// Forge add-ons go in the Forge.
export const EX_A_ADDS = {
  puppet: ['pp_conjurer', 'pp_conjuring', 'pp_umbral', 'pp_arbiter', 'pp_inferno', 'pp_tidal'],
  arcanum: ['ar_spellweaver', 'ar_archive', 'ar_electrum'],
  wyrmlord: ['wy_galescale', 'wy_stonescale', 'wy_galeling', 'wy_stoneling', 'wy_primeval'],
};
// The Showpals play the Arcanum Scales alongside their own (a performer-and-magician deck).
DECKS_EX_A.showpal.main.push(['ar_stargazer', 2], ['ar_timegazer', 2], ['ar_call', 1]);
DECKS_EX_A.showpal.forge.unshift(['ar_electrum', 1]);
