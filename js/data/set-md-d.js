// Archetypes inspired by the strongest decks of the card-game world: Umbra and Volt.
//   Ashmark       exiles who Bond Summon using their opponent's units as materials
//   Shadow Puppet puppets that act when sent to the grave by an effect, pulled by Forge masters
//   Labyrinth     a manor of Traps that can be sprung the turn they are set
//   Rankbreaker   phantom knights and raptors that climb from Forge unit to Forge unit
//   Sprightling   Tier 2 sprites that call each other out and Bond together
//   Thunderwyrm   storm dragons that act when discarded or banished from the hand
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, flash, ambush, echo, buried, vanish, canSelf,
  unitUp, mineUp, isArch, self, oppUnit, myUnit, attacker, summoned, activation, fromForge, U, M, B, S, T,
  bounceWaste,
} from './cardkit.js';

const A = (arch) => (o = {}) => ({ arch, ...o });
const br = A('ashmark'), pp = A('puppet'), lb = A('labyrinth'), rk = A('rankbreaker'), sl = A('sprightling'), tw = A('thunderwyrm');
const live = (c, u) => u != null && c.onField(u);
const backSlot = (c) => c.s.players[c.me].back.indexOf(null) >= 0;
const T2 = { kind: 'unit', fn: (s, u, card, d) => d.tier === 2 && !d.mono };
const hasT2 = (c) => c.units(c.me).some((u) => c.tier(u) === 2);
// Puppets: effects when sent to the grave by a card effect (from the field, hand or deck).
const BY_EFFECT = ['effect', 'destroy', 'bond', 'stack', 'offer'];
const puppetFx = (run, o = {}) => [
  fall(run, { ...o, cond: (c) => BY_EFFECT.includes(c.extra.reason) && (!o.cond || o.cond(c)) }),
  buried(run, o),
];
// Thunderwyrm: effects when discarded or banished from the hand.
const stormFx = (run, o = {}) => [
  buried(run, { ...o, cond: (c) => c.extra.from === 'hand' && (!o.cond || o.cond(c)) }),
  vanish(run, { ...o, cond: (c) => c.extra.from === 'hand' && (!o.cond || o.cond(c)) }),
];
// Set a Trap from the deck or grave, ready to use this turn (o.now).
function* setTrap(c, zone, f, now = false) {
  const opts = (zone === 'deck' ? c.deck(c.me, f) : c.grave(c.me, f)).filter((u) => c.d(u).kind === 'trap');
  if (!opts.length || !backSlot(c)) return null;
  const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Trap' });
  if (u == null) return null;
  yield* c.setCard(u);
  if (now && c.s.cards[u]) c.s.cards[u].setTurn = 0;
  return u;
}

const LIST = [
  // ================================================================ ASHMARK (Umbra exiles who fuse with the enemy)
  U('br_albin', 'Ashmark Exile Albin', 'umbra', 'Warrior', 4, 1800, 3000, 'epic', {
    ...br(), text: 'Ambush: When your opponent activates a card or effect: Bond Summon 1 Ashmark Forge unit, using this card from your hand and units your opponent controls as materials.',
    fx: [ambush('activate', function* (c) { yield* c.bondUsing([c.uid, ...c.units(c.opp)], { arch: 'ashmark', mono: true }); }, {
      nameOnce: true, cond: (c) => c.canBondUsing([c.uid, ...c.units(c.opp)], { arch: 'ashmark', mono: true }),
    })],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0xd9a03c, c3: 0xf2d0b0, weapon: 'sword', cape: 0x8c2a1f, hair: 0xffe6c0, size: 0.95 })],
  }),
  U('br_despian', 'Ashmark Despian Tragedy', 'umbra', 'Fiend', 4, 1500, 2500, 'rare', {
    ...br(), value: 0.3, text: 'Arrive: Add 1 Ashmark Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'ashmark', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'ashmark', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['imp', pal('umbra', { c: 0x5a3d8f, c2: 0xff4fd8, crown: true, size: 0.85 })],
  }),
  U('br_quaeritis', 'Ashmark Quaeritis', 'umbra', 'Fiend', 7, 2700, 6000, 'epic', {
    ...br(), offerOpp: true, text: 'You can offer units your opponent controls to Normal Summon this card.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['imp', pal('umbra', { c: 0x2e1f4a, c2: 0xd9a03c, a: 0xff4fd8, wings: true, horns: true, size: 1.3 })],
  }),
  U('br_jester', 'Ashmark Lunatic Jester', 'umbra', 'Fiend', 2, 500, 1500, 'common', {
    ...br(), value: 0.3, text: 'Fall: Add 1 Ashmark unit from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'ashmark', kind: 'unit', mono: false, notId: 'br_jester' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'ashmark', kind: 'unit', mono: false, notId: 'br_jester' }).length > 0 })],
    art: ['imp', pal('umbra', { c: 0xff4fd8, c2: 0x2e1f4a, size: 0.65 })],
  }),
  U('br_yuvel', 'Ashmark Yuvel, Spirit of Scars', 'umbra', 'Fiend', 6, 0, 10000, 'legendary', {
    ...br(), limit: 1, reflect: true, text: 'It cannot be destroyed by battle (it holds on with 1 HP).\nWhen it is attacked, the attacker\'s controller takes damage equal to the attacker\'s ATK.',
    fx: [aura((s, src, t) => (self(src, t) ? { battleSafe: true } : null))],
    art: ['imp', pal('umbra', { c: 0x9b8ac0, c2: 0x2e1f4a, a: 0xff4fd8, wings: true, horns: true, crown: true, size: 1.25 })],
  }),
  U('br_imp', 'Ashmark Branded Imp', 'umbra', 'Imp', 2, 700, 1250, 'epic', {
    ...br(), limit: 2, text: 'Flash: When your opponent summons a unit: Bond Summon 1 Ashmark Forge unit, using that unit and units you control as materials.',
    fx: [flash('summon', function* (c) { const u = summoned(c); yield* c.bondUsing([u, ...c.units(c.me)].filter((x) => live(c, x)), { arch: 'ashmark', mono: true }); }, {
      cond: (c) => live(c, summoned(c)) && c.canBondUsing([summoned(c), ...c.units(c.me)], { arch: 'ashmark', mono: true }),
    })],
    art: ['imp', pal('umbra', { c: 0x8c2a1f, c2: 0xd9a03c, size: 0.6 })],
  }),
  U('br_scarwisp', 'Ashmark Scar Wisp', 'umbra', 'Spirit', 1, 300, 750, 'rare', {
    ...br(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand. It gains Guard.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) yield* c.buff(c.uid, 0, 0, { perm: true, kw: ['guard'] }); }, { cond: canSelf })],
    art: ['spirit', pal('umbra', { c: 0xd9a03c, c2: 0x2e1f4a })],
  }),
  S('br_branding', 'Ashmark Branding', 'normal', 'rare', {
    ...br(), text: 'Bond Summon 1 Ashmark Forge unit, using units from your field, your grave (banish them) and your opponent\'s field as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing([...c.forgePool({ grave: true }), ...c.units(c.opp)], { arch: 'ashmark', mono: true }); }, {
      cond: (c) => c.canBondUsing([...c.forgePool({ grave: true }), ...c.units(c.opp)], { arch: 'ashmark', mono: true }),
    })],
    art: ['icon', { i: 'seal', c: 0xd9a03c, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  S('br_lake', 'Lake of the Ashmark', 'terrain', 'rare', {
    ...br(), theme: 'void', text: 'Ashmark units gain 300 ATK.\nOnce per turn (Act): Send 1 Ashmark card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'ashmark') ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'ashmark' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Ashmark card from your hand to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'ashmark' }).length > 0 && c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'moon', c: 0x2e1f4a, c2: 0x5a3d8f, a: 0xd9a03c }],
  }),
  T('br_retribution', 'Ashmark Retribution', 'normal', 'rare', {
    ...br(), text: 'When your opponent summons a unit from their Forge: return it to the Forge, then draw 1 card.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.bounce(u); yield* c.draw(1); }, { when: 'summon', cond: (c) => live(c, summoned(c)) && fromForge(c) })],
    art: ['icon', { i: 'seal', c: 0xff4fd8, c2: 0x2e1f4a, a: 0xffffff }],
  }),
  B('br_mirrorjade', 'Ashmark Mirrorjade', 'umbra', 'Dragon', 8, 3000, 6000, 'legendary', [{ arch: 'ashmark' }, { kind: 'unit' }], '1 Ashmark unit + 1 unit', {
    ...br(), limit: 1, text: 'Bond: 1 Ashmark unit + 1 unit.\nAct (once per turn): Banish 1 unit on the field.',
    fx: [act(function* (c) { yield* c.banish(c.targets); }, { once: true, target: oppUnit() })],
    art: ['drake', pal('umbra', { c: 0x2e1f4a, c2: 0x9ff7ff, a: 0xd9a03c, wings: true, horns: true, crown: true, size: 1.4 })],
  }),
  B('br_albion', 'Ashmark Albion, Fallen Dragon', 'umbra', 'Dragon', 8, 3000, 5500, 'epic', [{ arch: 'ashmark' }, { kind: 'unit', fn: (s, u, card, d) => d.el === 'lumen' || d.el === 'umbra' }], '1 Ashmark unit + 1 Lumen or Umbra unit', {
    ...br(), text: 'Bond: 1 Ashmark unit + 1 Lumen or Umbra unit.\nArrive: Summon 1 Ashmark unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { arch: 'ashmark', mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { arch: 'ashmark', mono: false }) })],
    art: ['drake', pal('umbra', { c: 0xd9a03c, c2: 0x2e1f4a, wings: true, horns: true, size: 1.35 })],
  }),
  B('br_titan', 'Ashmark Titan of Embers', 'umbra', 'Fiend', 9, 3300, 7000, 'epic', [{ arch: 'ashmark' }, { kind: 'unit', minAtk: 2500 }], '1 Ashmark unit + 1 unit with 2500 or more ATK', {
    ...br(), text: 'Bond: 1 Ashmark unit + 1 unit with 2500 or more ATK.\nArrive: Add 1 Ashmark unit from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'ashmark', kind: 'unit', mono: false }); }, { cond: (c) => c.deck(c.me, { arch: 'ashmark', kind: 'unit', mono: false }).length > 0 })],
    art: ['golem', pal('umbra', { c: 0x8c2a1f, c2: 0x2e1f4a, a: 0xff7a2c, horns: true, crown: true, size: 1.45 })],
  }),

  // ================================================================ SHADOW PUPPET (Umbra puppets moved by effects)
  U('pp_falco', 'Puppet Falco', 'umbra', 'Bird', 2, 600, 1500, 'common', {
    ...pp(), text: 'When this card is sent to the grave by a card effect (or from your hand or deck): set 1 Puppet Trap from your grave. Once per turn by name.',
    fx: puppetFx(function* (c) { yield* setTrap(c, 'grave', { arch: 'puppet' }); }, { nameOnce: true, cond: (c) => backSlot(c) && c.grave(c.me, { arch: 'puppet', kind: 'trap' }).length > 0 }),
    art: ['bird', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, kind: 'hawk', size: 0.6 })],
  }),
  U('pp_beast', 'Puppet Beast', 'umbra', 'Beast', 5, 2200, 4000, 'rare', {
    ...pp(), text: 'When this card is sent to the grave by a card effect (or from your hand or deck): draw 1 card. Once per turn by name.',
    fx: puppetFx(function* (c) { yield* c.draw(1); }, { nameOnce: true }),
    art: ['beast', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, horns: true, bulk: 2, size: 1.05 })],
  }),
  U('pp_dragon', 'Puppet Dragon', 'umbra', 'Dragon', 4, 1900, 2500, 'rare', {
    ...pp(), text: 'When this card is sent to the grave by a card effect (or from your hand or deck): destroy 1 Spell or Trap card your opponent controls. Once per turn by name.',
    fx: puppetFx(function* (c) { if (c.target != null) yield* c.destroy(c.target); else { const b = c.backs(c.opp); if (b.length) yield* c.destroy(yield* c.choose(b, { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap card' })); } }, { nameOnce: true, cond: (c) => c.backs(c.opp).length > 0 }),
    art: ['drake', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, wings: true, size: 0.95 })],
  }),
  U('pp_hedgehog', 'Puppet Hedgehog', 'umbra', 'Beast', 3, 800, 2000, 'common', {
    ...pp(), value: 0.3, text: 'Arrive: Add 1 Puppet Spell or Trap from your deck to your hand. Once per turn by name.\nWhen this card is sent to the grave by a card effect (or from your hand or deck): add 1 Puppet unit from your deck to your hand. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.search({ arch: 'puppet', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'puppet', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 }),
      ...puppetFx(function* (c) { yield* c.search({ arch: 'puppet', kind: 'unit', mono: false, notId: 'pp_hedgehog' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'puppet', kind: 'unit', mono: false, notId: 'pp_hedgehog' }).length > 0 }),
    ],
    art: ['beast', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, ears: 'round', size: 0.65 })],
  }),
  U('pp_hand', 'Puppet Hand of Strings', 'umbra', 'Spirit', 2, 500, 1250, 'epic', {
    ...pp(), text: 'Flash: When your opponent summons a unit from their Forge: Bond Summon 1 Puppet Forge unit, using units from your hand and field as materials.',
    fx: [flash('summon', function* (c) { yield* c.bondUsing([...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })], { arch: 'puppet', mono: true }); }, {
      cond: (c) => fromForge(c) && c.canBondUsing([...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })], { arch: 'puppet', mono: true }),
    })],
    art: ['spirit', pal('umbra', { c: 0x9b8ac0, c2: 0x2b2f3a, twin: true })],
  }),
  U('pp_maiden', 'Dogma Maiden', 'lumen', 'Fairy', 4, 1500, 3000, 'rare', {
    ...pp(), text: 'Ambush: When your opponent summons a unit from their Forge: summon this card from your hand, then add 1 Puppet Spell or Trap from your deck to your hand.',
    fx: [ambush('summon', function* (c) { if (yield* c.summon(c.uid)) yield* c.search({ arch: 'puppet', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { cond: (c) => canSelf(c) && fromForge(c) })],
    art: ['mage', pal('lumen', { c: 0xffffff, c2: 0xd9a03c, hat: 'hood', staff: true, size: 0.9 })],
  }),
  U('pp_azamina', 'Azamina Saint', 'umbra', 'Fairy', 6, 2300, 4500, 'epic', {
    ...pp(), text: 'Arrive: Send 1 Puppet unit from your deck to the grave.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'puppet', kind: 'unit', mono: false }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'puppet', kind: 'unit', mono: false }).length > 0 })],
    art: ['knight', pal('umbra', { c: 0x2b2f3a, c2: 0xffffff, weapon: 'staff', helm: 'halo', cape: 0x9b8ac0, size: 1.15 })],
  }),
  S('pp_fusion', 'Puppet Fusion', 'normal', 'epic', {
    ...pp(), text: 'Bond Summon 1 Puppet Forge unit, using units from your field and/or grave as materials (grave materials are banished). If your opponent controls a unit summoned from their Forge, you can use units from your deck too.',
    fx: [cast(function* (c) {
      const deck = c.units(c.opp).some((u) => ['stack', 'bond', 'ascend'].includes(c.how(u)));
      yield* c.bondFromForge({ grave: true, deck, f: { arch: 'puppet' } });
    }, { cond: (c) => c.canBondFromForge(true, c.units(c.opp).some((u) => ['stack', 'bond', 'ascend'].includes(c.how(u))), { arch: 'puppet' }) })],
    art: ['icon', { i: 'chain', c: 0x9b8ac0, c2: 0x2b2f3a, a: 0xffffff }],
  }),
  T('pp_strings', 'Puppet Strings', 'normal', 'rare', {
    ...pp(), text: 'When your opponent activates a card or effect: send 1 Puppet unit from your hand or field to the grave; negate the activation.',
    fx: [cast(function* (c) {
      const own = [...c.hand(c.me, { arch: 'puppet', kind: 'unit' }), ...c.units(c.me, { arch: 'puppet' })];
      const [u] = yield* c.choose(own, { kind: 'pick', ai: 'low', prompt: 'Send 1 Puppet unit to the grave' });
      if (u == null) return;
      if (c.zone(u) === 'hand') yield* c.discardCards(u); else yield* c.toGrave(u);
      c.negateLink(c.eventLink());
    }, { when: 'activate', cond: (c) => [...c.hand(c.me, { arch: 'puppet', kind: 'unit' }), ...c.units(c.me, { arch: 'puppet' })].length > 0 })],
    art: ['icon', { i: 'web', c: 0x9b8ac0, c2: 0x2b2f3a, a: 0xffffff }],
  }),
  S('pp_theater', 'Puppet Theater', 'terrain', 'rare', {
    ...pp(), theme: 'void', text: 'Puppet units gain 300 ATK.\nOnce per turn (Act): Send 1 Puppet card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'puppet') ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'puppet' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Puppet card from your hand to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'puppet' }).length > 0 && c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'curtain', c: 0x2b2f3a, c2: 0x9b8ac0, a: 0xff4fd8 }],
  }),
  B('pp_construct', 'Puppet Construct', 'umbra', 'Fairy', 8, 2800, 5500, 'epic', [{ arch: 'puppet' }, { kind: 'unit', el: 'lumen' }], '1 Puppet unit + 1 Lumen unit', {
    ...pp(), text: 'Bond: 1 Puppet unit + 1 Lumen unit.\nArrive: Send 1 Puppet unit from your deck to the grave.\nAct (once per turn): Banish 1 card from either player\'s grave.',
    fx: [
      arrive(function* (c) { yield* c.bury({ arch: 'puppet', kind: 'unit', mono: false }); }, { cond: (c) => c.deck(c.me, { arch: 'puppet', kind: 'unit', mono: false }).length > 0 }),
      act(function* (c) { if (c.target != null) yield* c.banish(c.target); }, { once: true, target: { side: 'opp', zone: 'grave', ai: 'best' } }),
    ],
    art: ['golem', pal('umbra', { c: 0xffffff, c2: 0x9b8ac0, crystals: true, crown: true, size: 1.35 })],
  }),
  B('pp_winda', 'Puppet Winda', 'umbra', 'Mage', 5, 2200, 3500, 'epic', [{ arch: 'puppet' }, { kind: 'unit', el: 'umbra' }], '1 Puppet unit + 1 Umbra unit', {
    ...pp(), limit: 1, text: 'Bond: 1 Puppet unit + 1 Umbra unit.\nDuring your opponent\'s turn, they can summon only once.',
    lock: (s, src, { p }) => p !== src.side && s.active === p && !!(s.tSum && s.tSum.turn === s.turn && s.tSum.n[p] >= 1),
    art: ['mage', pal('umbra', { c: 0x2b2f3a, c2: 0x9b8ac0, hat: 'point', staff: true, size: 1.1 })],
  }),
  B('pp_mudragon', 'Puppet Mudragon', 'umbra', 'Dragon', 7, 2600, 5000, 'rare', [{ arch: 'puppet' }, { kind: 'unit' }], '1 Puppet unit + 1 unit with a different Element', {
    ...pp(), bondCheck: (s, set) => CARDS[s.cards[set[0]].id].el !== CARDS[s.cards[set[1]].id].el,
    text: 'Bond: 1 Puppet unit + 1 unit with a different Element.\nOther units you control gain Ward.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid ? { kw: ['ward'] } : null))],
    art: ['drake', pal('umbra', { c: 0x5a4030, c2: 0x9b8ac0, wings: true, size: 1.25 })],
  }),

  // ================================================================ LABYRINTH (Umbra manor of Traps)
  U('lb_lady', 'Lady of the Labyrinth', 'umbra', 'Fiend', 8, 3000, 6000, 'legendary', {
    ...lb(), limit: 1, quickTraps: (s, src, { p }) => p === src.side,
    text: 'Your Traps can be activated the turn they are set.\nOnce per turn, when you activate a Normal Trap: destroy 1 card your opponent controls.',
    fx: [watch('activate', function* (c) {
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card your opponent controls' }));
    }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.kind === 'trap' && c.extra.sub === 'normal' && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['mage', pal('umbra', { c: 0x9a2a3a, c2: 0x2e1f4a, hat: 'crown', staff: true, size: 1.35 })],
  }),
  U('lb_butler', 'Labyrinth Butler', 'umbra', 'Fiend', 3, 1100, 2500, 'rare', {
    ...lb(), text: 'Arrive: Set 1 Labyrinth Trap from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'labyrinth' }); }, { nameOnce: true, cond: (c) => backSlot(c) && c.deck(c.me, { arch: 'labyrinth', kind: 'trap' }).length > 0 })],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0xffffff, c3: 0x9b8ac0, size: 0.85 })],
  }),
  U('lb_chandelier', 'Labyrinth Chandelier', 'umbra', 'Fiend', 2, 800, 1500, 'common', {
    ...lb(), text: 'Fall: Set 1 Normal Trap from your grave.',
    fx: [fall(function* (c) { yield* setTrap(c, 'grave', { sub: 'normal' }); }, { nameOnce: true, cond: (c) => backSlot(c) && c.grave(c.me, { kind: 'trap', sub: 'normal' }).length > 0 })],
    art: ['orb', pal('umbra', { c: 0xffe066, c2: 0x9a2a3a, kind: 'spark', size: 0.6 })],
  }),
  U('lb_eldlich', 'Gilded Eldlich', 'umbra', 'Golem', 5, 2300, 4000, 'epic', {
    ...lb(), text: 'Echo: Banish 1 Trap from your grave; summon this card from your grave. Once per turn by name.',
    fx: [echo(function* (c) {
      const g = c.grave(c.me, { kind: 'trap' }).filter((u) => c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Trap from your grave' }));
      if (canSelf(c)) yield* c.summon(c.uid);
    }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { kind: 'trap' }).some((u) => c.canBanish(u)) })],
    art: ['golem', pal('umbra', { c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066, crown: true, size: 1.1 })],
  }),
  U('lb_teacup', 'Labyrinth Teacup Imp', 'umbra', 'Imp', 2, 600, 1000, 'epic', {
    ...lb(), text: 'Flash: When your opponent activates a card or effect: set 1 Labyrinth Trap from your deck. It can be activated this turn.',
    fx: [flash('activate', function* (c) { yield* setTrap(c, 'deck', { arch: 'labyrinth' }, true); }, { cond: (c) => backSlot(c) && c.deck(c.me, { arch: 'labyrinth', kind: 'trap' }).length > 0 })],
    art: ['imp', pal('umbra', { c: 0xffffff, c2: 0x9a2a3a, size: 0.55 })],
  }),
  U('lb_haunt', 'Altergeist Haunt', 'umbra', 'Spirit', 2, 900, 1000, 'rare', {
    ...lb(), text: 'Ambush: When your opponent activates a Spell card: summon this card from your hand, then add 1 Trap from your grave to your hand.',
    fx: [ambush('spell', function* (c) { if (yield* c.summon(c.uid)) yield* c.recover({ kind: 'trap' }); }, { cond: canSelf })],
    art: ['spirit', pal('umbra', { c: 0x9ff7ff, c2: 0x9a2a3a, storm: true })],
  }),
  U('lb_ringleader', 'Clown Crew Ringleader', 'umbra', 'Fiend', 4, 1600, 2500, 'rare', {
    ...lb(), text: 'Arrive: Set 1 Trap from your grave.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'grave', {}); }, { nameOnce: true, cond: (c) => backSlot(c) && c.grave(c.me, { kind: 'trap' }).length > 0 })],
    art: ['imp', pal('umbra', { c: 0xff4f6a, c2: 0xffe066, crown: true, size: 0.9 })],
  }),
  T('lb_welcome', 'Welcome to the Labyrinth', 'normal', 'rare', {
    ...lb(), text: 'Summon 1 Labyrinth unit from your hand or deck (Tier 5 or lower).',
    fx: [cast(function* (c) { yield* c.summonFrom(['hand', 'deck'], { arch: 'labyrinth', maxTier: 5, mono: false }); }, { cond: (c) => c.canSummonFrom(['hand', 'deck'], { arch: 'labyrinth', maxTier: 5, mono: false }) })],
    art: ['icon', { i: 'trapdoor', c: 0x9a2a3a, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  T('lb_closet', 'Labyrinth Closet', 'normal', 'common', {
    ...lb(), text: 'When your opponent summons a unit: return it to the hand.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.bounce(u); }, { when: 'summon', aiValue: bounceWaste, cond: (c) => live(c, summoned(c)) })],
    art: ['icon', { i: 'trapdoor', c: 0x6e4a28, c2: 0x2e1f4a, a: 0xffffff }],
  }),
  S('lb_lair', 'Lair of the Labyrinth', 'terrain', 'rare', {
    ...lb(), theme: 'crimson', quickTraps: (s, src, { p }) => p === src.side,
    text: 'Labyrinth units gain 300 ATK.\nIts controller\'s Traps can be activated the turn they are set.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'labyrinth') ? { atk: 300 } : null))],
    art: ['icon', { i: 'graveyard', c: 0x9a2a3a, c2: 0x2e1f4a, a: 0xff4f6a }],
  }),
  B('lb_archfiend', 'Labyrinth Archfiend', 'umbra', 'Fiend', 7, 2700, 5000, 'epic', [{ arch: 'labyrinth' }, { kind: 'unit', kin: 'Fiend' }], '1 Labyrinth unit + 1 Fiend', {
    ...lb(), text: 'Bond: 1 Labyrinth unit + 1 Fiend.\nOnce per turn, when you activate a Normal Trap: summon 1 Labyrinth unit from your grave.',
    fx: [watch('activate', function* (c) { yield* c.summonFrom('grave', { arch: 'labyrinth', mono: false }); }, {
      once: true, cond: (c) => c.extra.player === c.me && c.extra.kind === 'trap' && c.extra.sub === 'normal' && c.canSummonFrom('grave', { arch: 'labyrinth', mono: false }),
    })],
    art: ['imp', pal('umbra', { c: 0x9a2a3a, c2: 0x15101f, wings: true, horns: true, size: 1.25 })],
  }),
  M('lb_wall', 'Labyrinth Wall Shadow', 'umbra', 'Golem', 8, 2500, 9000, 'epic', { min: 2, some: (d) => d.arch === 'labyrinth' }, {
    ...lb(), kw: ['guard'], text: 'Stack: 2 or more units, including a Labyrinth unit, with Tiers totalling 8.\nGuard.\nArrive: Set up to 2 Traps from your grave.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'grave', {}); yield* setTrap(c, 'grave', {}); }, { cond: (c) => backSlot(c) && c.grave(c.me, { kind: 'trap' }).length > 0 })],
    art: ['golem', pal('umbra', { c: 0x2e1f4a, c2: 0x9a2a3a, windows: true, size: 1.4 })],
  }),
  B('lb_lovely', 'Lovely Labyrinth', 'umbra', 'Fiend', 9, 3000, 7000, 'legendary', [{ arch: 'labyrinth' }, { arch: 'labyrinth' }], '2 Labyrinth units', {
    ...lb(), limit: 1, text: 'Bond: 2 Labyrinth units.\nAct (once per turn): Set 1 Normal Trap from your deck; it can be activated this turn.',
    fx: [act(function* (c) { yield* setTrap(c, 'deck', { sub: 'normal' }, true); }, { once: true, cond: (c) => backSlot(c) && c.deck(c.me, { kind: 'trap', sub: 'normal' }).length > 0 })],
    art: ['mage', pal('umbra', { c: 0xff4f6a, c2: 0x2e1f4a, hat: 'crown', staff: true, size: 1.4 })],
  }),

  // ================================================================ RANKBREAKER (Umbra knights and raptors that climb)
  U('rk_raptor', 'Rankbreaker Vanishing Raptor', 'umbra', 'Bird', 4, 1700, 2500, 'common', {
    ...rk(), text: 'Arrive: Summon 1 Tier 4 Rankbreaker unit from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { arch: 'rankbreaker', minTier: 4, maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { arch: 'rankbreaker', minTier: 4, maxTier: 4, mono: false }) })],
    art: ['bird', pal('umbra', { c: 0x2b2f3a, c2: 0xd8432f, kind: 'hawk', size: 0.85 })],
  }),
  U('rk_phantom', 'Phantom Knight of Rank', 'umbra', 'Warrior', 3, 1300, 2000, 'common', {
    ...rk(), value: 0.3, text: 'Fall: Add 1 Rankbreaker Spell or Trap from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'rankbreaker', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'rankbreaker', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0x9b4dff, c3: 0x9ff7ff, weapon: 'sword', helm: 'visor', cape: 0x2e1f4a, size: 0.9 })],
  }),
  U('rk_ryzeal', 'Ryzeal Breaker', 'umbra', 'Warrior', 4, 1900, 2000, 'rare', {
    ...rk(), text: 'Echo: If you control a Tier 4 unit, summon this card from your grave. Once per turn by name.',
    fx: [{ kind: 'echo', run: function* (c) { yield* c.summon(c.uid); }, nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me).some((u) => c.tier(u) === 4) }],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0xff4fd8, weapon: 'sword', helm: 'visor', size: 0.95 })],
  }),
  U('rk_onomat', 'Onomat Rookie', 'umbra', 'Mage', 4, 1500, 2500, 'common', {
    ...rk(), text: 'Arrive: Summon 1 Tier 4 unit from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', minTier: 4, maxTier: 4, mono: false }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { kind: 'unit', minTier: 4, maxTier: 4, mono: false }) })],
    art: ['mage', pal('umbra', { c: 0x2f5fa8, c2: 0xffe066, hat: 'point', staff: true, size: 0.9 })],
  }),
  U('rk_ghostwing', 'Rankbreaker Ghost Wing', 'umbra', 'Spirit', 2, 600, 1500, 'epic', {
    ...rk(), text: 'Flash: When your opponent activates a card or effect: Ascend Summon 1 Rankbreaker unit from your Forge onto a matching unit you control.',
    fx: [flash('activate', function* (c) { yield* c.ascendFromForge({ arch: 'rankbreaker' }); }, { cond: (c) => c.canAscendFromForge({ arch: 'rankbreaker' }) })],
    art: ['spirit', pal('umbra', { c: 0x9b4dff, c2: 0x15101f, storm: true })],
  }),
  U('rk_mist', 'Phantom Mist Helm', 'umbra', 'Spirit', 2, 0, 1500, 'rare', {
    ...rk(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand, then negate the attack.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) c.negateAttack(false); }, { cond: canSelf })],
    art: ['spirit', pal('umbra', { c: 0x2e1f4a, c2: 0x9ff7ff })],
  }),
  U('rk_infernoble', 'Infernoble Charge Knight', 'ember', 'Warrior', 5, 2100, 4000, 'rare', {
    ...rk(), text: 'Arrive: Send 1 Rankbreaker card from your deck to the grave.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'rankbreaker' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'rankbreaker' }).length > 0 })],
    art: ['knight', pal('ember', { c: 0xd8432f, c2: 0xffe066, weapon: 'sword', shield: true, helm: 'plume', size: 1.05 })],
  }),
  S('rk_rankup', 'Rank-Up Rite', 'quick', 'rare', {
    ...rk(), text: 'Ascend Summon 1 Rankbreaker unit from your Forge onto a matching unit you control, then draw 1 card.',
    fx: [cast(function* (c) { if (yield* c.ascendFromForge({ arch: 'rankbreaker' })) yield* c.draw(1); }, { cond: (c) => c.canAscendFromForge({ arch: 'rankbreaker' }) })],
    art: ['icon', { i: 'star', c: 0x9b4dff, c2: 0xd8432f, a: 0xffffff }],
  }),
  T('rk_fogblade', 'Phantom Fog Blade', 'normal', 'common', {
    ...rk(), text: 'When your opponent activates the effect of a unit: negate it, then summon 1 Rankbreaker unit from your grave.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); yield* c.summonFrom('grave', { arch: 'rankbreaker', mono: false }); }, { when: 'effect' })],
    art: ['icon', { i: 'smoke', c: 0x9b4dff, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  S('rk_nest', 'Raptor\'s Nest', 'terrain', 'rare', {
    ...rk(), theme: 'void', text: 'Rankbreaker units gain 300 ATK.\nOnce per turn (Act): Summon 1 Tier 4 Rankbreaker unit from your grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'rankbreaker') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.summonFrom('grave', { arch: 'rankbreaker', minTier: 4, maxTier: 4, mono: false }); }, { once: true, cond: (c) => c.canSummonFrom('grave', { arch: 'rankbreaker', minTier: 4, maxTier: 4, mono: false }) }),
    ],
    art: ['icon', { i: 'nest', c: 0x2b2f3a, c2: 0x9b4dff, a: 0xd8432f }],
  }),
  M('rk_arc', 'Rankbreaker Arc Rebellion', 'umbra', 'Bird', 8, 2800, 5000, 'rare', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...rk(), text: 'Stack: 2 Tier 4 units.\nArrive: Destroy 1 Spell or Trap card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'back' } })],
    art: ['bird', pal('umbra', { c: 0x2b2f3a, c2: 0xd8432f, a: 0xffe066, kind: 'roc', crest: true, size: 1.2 })],
  }),
  U('rk_falcon', 'Rankbreaker Ultimate Falcon', 'umbra', 'Bird', 10, 3500, 7000, 'legendary', {
    ...rk(), mono: true, limit: 1, ascend: { arch: 'rankbreaker', mono: true },
    text: 'Ascend: from a face-up Rankbreaker Forge unit (straight from your Forge).\nIt cannot be destroyed by your opponent\'s card effects.\nArrive: Destroy every unit your opponent controls with less ATK than this card.',
    fx: [
      aura((s, src, t) => (self(src, t) ? { effectSafe: true } : null)),
      arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid))); }, { cond: (c) => c.units(c.opp).length > 0 }),
    ],
    art: ['bird', pal('umbra', { c: 0x15101f, c2: 0xd8432f, a: 0xffe066, kind: 'roc', crest: true, crown: true, size: 1.5 })],
  }),
  M('rk_duodrive', 'Ryzeal Duo Drive', 'umbra', 'Warrior', 8, 2700, 5000, 'rare', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...rk(), text: 'Stack: 2 Tier 4 units.\nAct (once per turn): Summon 1 Tier 4 unit from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', minTier: 4, maxTier: 4, mono: false }); }, { once: true, cond: (c) => c.canSummonFrom('grave', { kind: 'unit', minTier: 4, maxTier: 4, mono: false }) })],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0xff4fd8, weapon: 'sword', helm: 'crown', wings: true, size: 1.25 })],
  }),

  // ================================================================ SPRIGHTLING (Volt Tier 2 sprites)
  U('sl_blue', 'Sprightling Blue', 'volt', 'Fairy', 2, 1100, 1000, 'common', {
    ...sl(), text: 'Echo: If you control a Tier 2 unit, summon this card from your grave. Once per turn by name.\nArrive: Add 1 Sprightling unit from your deck to your hand. Once per turn by name.',
    fx: [
      { kind: 'echo', run: function* (c) { yield* c.summon(c.uid); }, nameOnce: true, cond: (c) => canSelf(c) && hasT2(c) },
      arrive(function* (c) { yield* c.search({ arch: 'sprightling', kind: 'unit', mono: false, notId: 'sl_blue' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'sprightling', kind: 'unit', mono: false, notId: 'sl_blue' }).length > 0 }),
    ],
    art: ['spirit', pal('volt', { c: 0x7cf0ff, c2: 0x2f5fa8 })],
  }),
  U('sl_red', 'Sprightling Red', 'volt', 'Fairy', 2, 1200, 1000, 'common', {
    ...sl(), text: 'Echo: If you control a Tier 2 unit, summon this card from your grave. Once per turn by name.\nArrive: Banish 1 card from your opponent\'s grave.',
    fx: [
      { kind: 'echo', run: function* (c) { yield* c.summon(c.uid); }, nameOnce: true, cond: (c) => canSelf(c) && hasT2(c) },
      arrive(function* (c) { if (c.target != null) yield* c.banish(c.target); }, { target: { side: 'opp', zone: 'grave', ai: 'best' } }),
    ],
    art: ['spirit', pal('volt', { c: 0xff4f4f, c2: 0xd8ff3a })],
  }),
  U('sl_pixie', 'Sprightling Pixie', 'volt', 'Fairy', 2, 1000, 1250, 'rare', {
    ...sl(), text: 'Echo: If you control a Tier 2 unit, summon this card from your grave. Once per turn by name.\nArrive: Send 1 Sprightling card from your deck to the grave, then draw 1 card. Once per turn by name.',
    fx: [
      { kind: 'echo', run: function* (c) { yield* c.summon(c.uid); }, nameOnce: true, cond: (c) => canSelf(c) && hasT2(c) },
      arrive(function* (c) { yield* c.bury({ arch: 'sprightling' }); yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'sprightling' }).length > 0 }),
    ],
    art: ['spirit', pal('volt', { c: 0xd8ff3a, c2: 0xff86dd, twin: true })],
  }),
  U('sl_carrot', 'Sprightling Carrot', 'volt', 'Fairy', 2, 900, 1000, 'epic', {
    ...sl(), limit: 1, text: 'Ambush: When your opponent activates a card or effect, if you control a Tier 2 unit: summon this card from your hand, then negate the activation.',
    fx: [ambush('activate', function* (c) { if (yield* c.summon(c.uid)) c.negateLink(c.eventLink()); }, { cond: (c) => canSelf(c) && hasT2(c) })],
    art: ['spirit', pal('volt', { c: 0xff9838, c2: 0x4f9a3e })],
  }),
  U('sl_jet', 'Sprightling Jet', 'volt', 'Fairy', 2, 800, 750, 'epic', {
    ...sl(), text: 'Flash: When your opponent summons a unit from their Forge: send 1 Tier 2 unit you control to the grave; return that unit to the Forge.',
    fx: [flash('summon', function* (c) { if (live(c, c.target)) yield* c.toGrave(c.target); const u = summoned(c); if (live(c, u)) yield* c.bounce(u); }, {
      target: myUnit({ filter: T2, ai: 'low' }), cond: (c) => fromForge(c),
    })],
    art: ['spirit', pal('volt', { c: 0x9ff7ff, c2: 0xd8ff3a, storm: true })],
  }),
  U('sl_purrely', 'Purrely Sprite', 'volt', 'Beast', 1, 100, 500, 'common', {
    ...sl(), value: 0.3, text: 'Arrive: Look at the top 3 cards of your deck; add 1 Sprightling card or Quick Spell among them to your hand. Put the rest on the bottom.',
    fx: [arrive(function* (c) { yield* c.excavate(3, { fn: (s, u, card, d) => d.arch === 'sprightling' || d.sub === 'quick' }); }, { nameOnce: true, cond: (c) => c.deck(c.me).length > 0 })],
    art: ['beast', pal('volt', { c: 0xffe6c0, c2: 0xd8ff3a, ears: 'round', tail: 'puff', size: 0.5 })],
  }),
  U('sl_mathmech', 'Mathmech Sprite', 'volt', 'Machine', 2, 1000, 1500, 'common', {
    ...sl(), text: 'Arrive: Summon 1 Tier 2 unit from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', T2); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', T2) })],
    art: ['bot', pal('volt', { type: 'drone', size: 0.6 })],
  }),
  S('sl_gift', 'Sprightling Gift', 'quick', 'common', {
    ...sl(), text: 'Summon 1 Tier 2 unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', T2); }, { cond: (c) => c.canSummonFrom('deck', T2) })],
    art: ['icon', { i: 'spark', c: 0xd8ff3a, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  S('sl_garden', 'Sprightling Garden', 'terrain', 'rare', {
    ...sl(), theme: 'storm', text: 'Tier 2 units gain 400 ATK.\nOnce per turn (Act): Summon 1 Tier 2 unit from your grave.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].tier === 2 ? { atk: 400 } : null)),
      act(function* (c) { yield* c.summonFrom('grave', T2); }, { once: true, cond: (c) => c.canSummonFrom('grave', T2) }),
    ],
    art: ['icon', { i: 'flower', c: 0xd8ff3a, c2: 0x2f5fa8, a: 0xff86dd }],
  }),
  S('sl_runic', 'Runic Spark', 'quick', 'rare', {
    ...sl(), text: 'If you control a Sprightling Forge unit: destroy 1 card on the field.',
    fx: [cast(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'any', zone: 'field' }, cond: (c) => c.units(c.me, { arch: 'sprightling', mono: true }).length > 0 })],
    art: ['icon', { i: 'bolt', c: 0xd8ff3a, c2: 0x9b4dff, a: 0xffffff }],
  }),
  B('sl_elf', 'Sprightling Elf', 'volt', 'Fairy', 4, 1400, 3000, 'rare', [T2, T2], '2 Tier 2 units', {
    ...sl(), text: 'Bond: 2 Tier 2 units.\nOther units you control gain Ward.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid ? { kw: ['ward'] } : null))],
    art: ['spirit', pal('volt', { c: 0x9ff7ff, c2: 0xd8ff3a, twin: true, storm: true })],
  }),
  M('sl_gigantic', 'Gigantic Sprightling', 'volt', 'Fairy', 4, 2500, 4000, 'epic', { min: 2, max: 2, each: (d) => d.tier === 2 }, {
    ...sl(), text: 'Stack: 2 Tier 2 units.\nArrive: Summon 1 Tier 2 unit from your deck.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', T2); }, { cond: (c) => c.canSummonFrom('deck', T2) })],
    art: ['golem', pal('volt', { c: 0x7cf0ff, c2: 0xd8ff3a, crystals: true, size: 1.3 })],
  }),
  B('sl_ripple', 'Sprightling Double Ripple', 'volt', 'Fairy', 6, 2700, 5000, 'legendary', [{ arch: 'sprightling', mono: true }, T2], '1 Sprightling Forge unit + 1 Tier 2 unit', {
    ...sl(), limit: 1, kw: ['twin'], text: 'Bond: 1 Sprightling Forge unit + 1 Tier 2 unit.\nTwin.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['spirit', pal('volt', { c: 0xff86dd, c2: 0xd8ff3a, twin: true, storm: true })],
  }),

  // ================================================================ THUNDERWYRM (Volt storm dragons)
  U('tw_spark', 'Thunderwyrm Spark', 'volt', 'Dragon', 5, 1600, 3000, 'common', {
    ...tw(), text: 'When this card is discarded or banished from your hand: add 1 Thunderwyrm card from your deck to your hand. Once per turn by name.',
    fx: stormFx(function* (c) { yield* c.search({ arch: 'thunderwyrm', notId: 'tw_spark' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'thunderwyrm', notId: 'tw_spark' }).length > 0 }),
    art: ['drake', pal('volt', { c: 0xd8ff3a, c2: 0x3b4a1a, wings: true, size: 1.0 })],
  }),
  U('tw_shade', 'Thunderwyrm Shade', 'volt', 'Dragon', 5, 1600, 3000, 'common', {
    ...tw(), text: 'Hand Act: Discard this card; add 1 Thunderwyrm unit from your deck to your hand.',
    fx: [{ kind: 'handAct', run: function* (c) { yield* c.discardCards(c.uid); yield* c.search({ arch: 'thunderwyrm', kind: 'unit', mono: false, notId: 'tw_shade' }); }, nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'thunderwyrm', kind: 'unit', mono: false, notId: 'tw_shade' }).length > 0 }],
    art: ['drake', pal('volt', { c: 0x2b2f3a, c2: 0xd8ff3a, wings: true, size: 1.0 })],
  }),
  U('tw_hawk', 'Thunderwyrm Hawk', 'volt', 'Dragon', 6, 2100, 3500, 'rare', {
    ...tw(), text: 'When this card is discarded or banished from your hand: summon it.',
    fx: stormFx(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) }),
    art: ['bird', pal('volt', { c: 0xd8ff3a, c2: 0x2b2f3a, kind: 'hawk', crest: true, size: 1.0 })],
  }),
  U('tw_chupa', 'Danger! Storm Chupa', 'volt', 'Beast', 3, 1200, 2500, 'rare', {
    ...tw(), text: 'Hand Act: Discard 1 random card from your hand. If it was this card, summon it from your grave; if it was not, draw 1 card.',
    fx: [{ kind: 'handAct', run: function* (c) {
      const [d] = yield* c.discard(c.me, 1, { random: true });
      if (d === c.uid) { if (canSelf(c)) yield* c.summon(c.uid); } else yield* c.draw(1);
    }, nameOnce: true, cond: (c) => c.hand(c.me).length > 1 }],
    art: ['beast', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, ears: 'point', tail: 'thin', size: 0.8 })],
  }),
  U('tw_jolt', 'Thunderwyrm Jolt', 'volt', 'Dragon', 2, 800, 1000, 'epic', {
    ...tw(), text: 'Flash: When your opponent summons a unit: it takes 2000 damage.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (live(c, u)) yield* c.hurt(u, 2000); }, { cond: (c) => live(c, summoned(c)) })],
    art: ['drake', pal('volt', { c: 0xffe066, c2: 0xd8ff3a, size: 0.55 })],
  }),
  U('tw_hand', 'Thunderwyrm Thunder Hand', 'volt', 'Dragon', 3, 1000, 2000, 'rare', {
    ...tw(), text: 'Ambush: When your opponent activates a card or effect: banish 1 other Thunderwyrm card from your hand; summon this card from your hand.',
    fx: [ambush('activate', function* (c) {
      const h = c.hand(c.me, { arch: 'thunderwyrm' }).filter((u) => u !== c.uid);
      yield* c.banish(yield* c.choose(h, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Thunderwyrm card from your hand' }));
      if (canSelf(c)) yield* c.summon(c.uid);
    }, { cond: (c) => canSelf(c) && c.hand(c.me, { arch: 'thunderwyrm' }).some((u) => u !== c.uid) })],
    art: ['drake', pal('volt', { c: 0x3b4a1a, c2: 0xffe066, horns: true, size: 0.75 })],
  }),
  U('tw_courier', 'Blitzclique Courier', 'volt', 'Machine', 4, 1700, 2000, 'rare', {
    ...tw(), text: 'Arrive: Discard 1 card, then draw 1 card.',
    fx: [arrive(function* (c) { yield* c.discard(c.me, 1); yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.hand(c.me).length > 0 && c.deck(c.me).length > 0 })],
    art: ['bot', pal('volt', { type: 'cart', charge: true, size: 0.85 })],
  }),
  S('tw_shrine', 'Thunderwyrm Shrine', 'terrain', 'rare', {
    ...tw(), theme: 'storm', text: 'Thunderwyrm units gain 300 ATK.\nOnce per turn (Act): Discard 1 Thunderwyrm card; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'thunderwyrm') ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'thunderwyrm' }), { kind: 'discard', ai: 'low', prompt: 'Discard 1 Thunderwyrm card' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'thunderwyrm' }).length > 0 && c.deck(c.me).length > 0 }),
    ],
    art: ['icon', { i: 'pylon', c: 0xd8ff3a, c2: 0x3b4a1a, a: 0xffffff }],
  }),
  S('tw_discharge', 'Thunder Discharge', 'quick', 'rare', {
    ...tw(), text: 'Banish 1 Thunderwyrm card from your hand; destroy 1 card on the field.',
    fx: [cast(function* (c) {
      yield* c.banish(yield* c.choose(c.hand(c.me, { arch: 'thunderwyrm' }), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Thunderwyrm card from your hand' }));
      yield* c.destroy(c.targets);
    }, { target: { side: 'any', zone: 'field' }, cond: (c) => c.hand(c.me, { arch: 'thunderwyrm' }).length > 0 })],
    art: ['icon', { i: 'bolt', c: 0xffe066, c2: 0x3b4a1a, a: 0xffffff }],
  }),
  T('tw_clap', 'Thunderclap Snare', 'normal', 'common', {
    ...tw(), text: 'When an opponent\'s unit declares an attack: discard 1 card; destroy the attacker.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); }, { when: 'attack', cost: { discard: 1 } })],
    art: ['icon', { i: 'bolt', c: 0xd8ff3a, c2: 0x2b2f3a, a: 0xffe066 }],
  }),
  B('tw_titan', 'Thunderwyrm Titan', 'volt', 'Dragon', 10, 3200, 6500, 'legendary', [{ arch: 'thunderwyrm' }, { arch: 'thunderwyrm' }], '2 Thunderwyrm units', {
    ...tw(), limit: 1, text: 'Bond: 2 Thunderwyrm units.\nAct (once per turn): Destroy 1 card on the field.',
    fx: [act(function* (c) { yield* c.destroy(c.targets); }, { once: true, target: { side: 'opp', zone: 'field' } })],
    art: ['drake', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, a: 0xffffff, wings: true, horns: true, spikes: true, crown: true, size: 1.5 })],
  }),
  B('tw_colossus', 'Thunderwyrm Colossus', 'volt', 'Dragon', 8, 2600, 6000, 'epic', [{ arch: 'thunderwyrm' }, { kind: 'unit', el: 'volt' }], '1 Thunderwyrm unit + 1 Volt unit', {
    ...tw(), text: 'Bond: 1 Thunderwyrm unit + 1 Volt unit.\nYour opponent cannot add cards from their deck to their hand, except by drawing.',
    searchLock: (s, src, { p }) => p !== src.side,
    art: ['golem', pal('volt', { c: 0x3b4a1a, c2: 0xd8ff3a, horns: true, crystals: true, size: 1.4 })],
  }),
  M('tw_bound', 'Thunderwyrm Bound', 'volt', 'Dragon', 8, 3000, 6000, 'epic', { min: 2, some: (d) => d.arch === 'thunderwyrm' }, {
    ...tw(), text: 'Stack: 2 or more units, including a Thunderwyrm unit, with Tiers totalling 8.\nArrive: Banish up to 2 Thunderwyrm cards from your grave; destroy that many cards your opponent controls.',
    fx: [arrive(function* (c) {
      const g = c.grave(c.me, { arch: 'thunderwyrm' }).filter((u) => c.canBanish(u));
      const picks = yield* c.choose(g, { kind: 'pick', count: 2, min: 1, ai: 'low', prompt: 'Banish up to 2 Thunderwyrm cards from your grave' });
      yield* c.banish(picks);
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      if (t.length && picks.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', count: picks.length, min: 1, ai: 'high', prompt: 'Destroy cards your opponent controls' }));
    }, { cond: (c) => c.grave(c.me, { arch: 'thunderwyrm' }).some((u) => c.canBanish(u)) })],
    art: ['drake', pal('volt', { c: 0xd8ff3a, c2: 0x2b2f3a, wings: true, armor: true, size: 1.35 })],
  }),
];

export const MD_D_SET = LIST.map((c) => ({ set: 'md', ...c }));

export const ARCHES_D = {
  ashmark: { name: 'Ashmark', el: 'umbra', blurb: 'Exiles who Bond Summon using their opponent\'s units as materials.' },
  puppet: { name: 'Shadow Puppet', el: 'umbra', blurb: 'Puppets that act when sent to the grave by an effect, pulled by Forge masters.' },
  labyrinth: { name: 'Labyrinth', el: 'umbra', blurb: 'A manor of Traps that can be sprung the turn they are set.' },
  rankbreaker: { name: 'Rankbreaker', el: 'umbra', blurb: 'Phantom knights and raptors that climb from Forge unit to Forge unit.' },
  sprightling: { name: 'Sprightling', el: 'volt', blurb: 'Tier 2 sprites that call each other out and Bond together.' },
  thunderwyrm: { name: 'Thunderwyrm', el: 'volt', blurb: 'Storm dragons that act when discarded or banished from the hand.' },
};

const N = (id, n) => [id, n];
export const DECKS_D = {
  ashmark: {
    name: 'Ashmark Exiles', mascot: 'br_albin', blurb: 'Bond Summon with your opponent\'s own units as the materials.',
    main: [N('br_albin', 3), N('br_despian', 3), N('br_quaeritis', 2), N('br_jester', 3), N('br_yuvel', 1), N('br_imp', 2), N('br_scarwisp', 3), N('br_branding', 3), N('br_lake', 2), N('br_retribution', 3), N('u_imp', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_reaper', 2), N('ht_mourn', 2), N('n_stonewall', 1), N('ht_crow', 2)],
    forge: [N('br_mirrorjade', 1), N('br_albion', 2), N('br_titan', 1), N('fg_contract', 1)],
    master: { name: 'Ashmark Scorched Kingdom', extra: [N('ht_ashwisp', 1), N('fg_hostile', 1)] },
  },
  puppet: {
    name: 'Shadow Puppet Theater', mascot: 'pp_construct', blurb: 'Every puppet sent to the grave by an effect pulls another string.',
    main: [N('pp_falco', 3), N('pp_beast', 3), N('pp_dragon', 3), N('pp_hedgehog', 3), N('pp_hand', 2), N('pp_maiden', 2), N('pp_azamina', 2), N('pp_fusion', 3), N('pp_strings', 3), N('pp_theater', 2), N('l_squire', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_puff', 2), N('ht_bell', 2), N('n_stonewall', 1), N('ht_mourn', 1)],
    forge: [N('pp_construct', 1), N('pp_winda', 1), N('pp_mudragon', 2), N('n_construct', 1)],
    master: { name: 'Shadow Puppet Grand Guignol', extra: [N('ht_ashwisp', 1), N('fg_necrobond', 1)] },
  },
  labyrinth: {
    name: 'Labyrinth Manor', mascot: 'lb_lady', blurb: 'Set your Traps and spring them at once, while the manor fights back.',
    main: [N('lb_lady', 1), N('lb_butler', 3), N('lb_chandelier', 3), N('lb_eldlich', 2), N('lb_teacup', 2), N('lb_haunt', 2), N('lb_ringleader', 3), N('lb_welcome', 3), N('lb_closet', 3), N('lb_lair', 2), N('n_sinkhole', 3), N('n_stonewall', 2), N('n_prism', 1), N('n_secondwind', 3), N('u_imp', 3), N('ht_trapeater', 1), N('ht_fluff', 3)],
    forge: [N('lb_archfiend', 2), N('lb_wall', 1), N('lb_lovely', 1), N('n_construct', 1)],
    master: { name: 'Labyrinth Grand Manor', extra: [N('ht_ashwisp', 1), N('ht_hourglass', 1)] },
  },
  rankbreaker: {
    name: 'Rankbreaker Squadron', mascot: 'rk_raptor', blurb: 'Stack Tier 4s, then climb from Forge unit to Forge unit.',
    main: [N('rk_raptor', 3), N('rk_phantom', 3), N('rk_ryzeal', 3), N('rk_onomat', 3), N('rk_ghostwing', 2), N('rk_mist', 2), N('rk_infernoble', 2), N('rk_rankup', 3), N('rk_fogblade', 3), N('rk_nest', 2), N('n_squire', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_bell', 2), N('n_stonewall', 1), N('ht_fox', 3)],
    forge: [N('rk_arc', 2), N('rk_falcon', 1), N('rk_duodrive', 2), N('n_construct', 1)],
    master: { name: 'Rankbreaker Ultimate Wing', extra: [N('ht_ashwisp', 1), N('ht_puff', 1)] },
  },
  sprightling: {
    name: 'Sprightling Swarm', mascot: 'sl_blue', blurb: 'Tier 2 sprites call each other out and Bond into bigger sprites.',
    main: [N('sl_blue', 3), N('sl_red', 3), N('sl_pixie', 3), N('sl_carrot', 1), N('sl_jet', 2), N('sl_purrely', 3), N('sl_mathmech', 3), N('sl_gift', 3), N('sl_garden', 2), N('sl_runic', 3), N('ht_sundial', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_owl', 1), N('ht_coil', 2), N('ht_twinspark', 3)],
    forge: [N('sl_elf', 2), N('sl_gigantic', 2), N('sl_ripple', 1), N('n_construct', 1)],
    master: { name: 'Sprightling Runic Court', extra: [N('ht_ashwisp', 1), N('ht_bell', 1)] },
  },
  thunderwyrm: {
    name: 'Thunderwyrm Storm', mascot: 'tw_hawk', blurb: 'Discard and banish your dragons from the hand, and they strike back.',
    main: [N('tw_spark', 3), N('tw_shade', 3), N('tw_hawk', 3), N('tw_chupa', 3), N('tw_jolt', 2), N('tw_hand', 2), N('tw_courier', 3), N('tw_shrine', 2), N('tw_discharge', 3), N('tw_clap', 3), N('dy_coil', 3), N('n_sinkhole', 2), N('n_secondwind', 3), N('ht_static', 2), N('ht_coil', 2), N('n_stonewall', 1)],
    forge: [N('tw_titan', 1), N('tw_colossus', 1), N('tw_bound', 2), N('n_construct', 1)],
    master: { name: 'Thunderwyrm Tempest', extra: [N('ht_ashwisp', 1), N('ht_gamma', 1)] },
  },
};

const L = (name, title, deck, level, crystals, cards, blurb) => ({ name, title, deck, level, crystals, cards, blurb });
export const SOLO_D = {
  ashmark: { name: 'The Scorched Lake', mascot: 'br_mirrorjade', stages: [
    L('Tess', 'Lake Guard', 'starter', 'easy', 120, ['br_jester'], 'Tess guards the lake shore. She has never seen it calm.'),
    L('Despa', 'Tragedian', 'starter', 'normal', 160, ['br_despian'], 'Despa performs the same tragedy every night. It always ends badly.'),
    L('Albin', 'The Exile', 'master', 'normal', 220, ['br_albion'], 'Albin was cast out with nothing. Now he takes what he needs.'),
    L('Mirrorjade', 'Fallen Dragon', 'master', 'hard', 400, ['br_mirrorjade'], 'The lake\'s oldest secret, made of light and scars.'),
  ] },
  puppet: { name: 'The Shadow Theater', mascot: 'pp_construct', stages: [
    L('Pinn', 'Stagehand', 'starter', 'easy', 120, ['pp_hedgehog'], 'Pinn pulls the curtain. Lately the curtain pulls back.'),
    L('Marion', 'Puppeteer', 'starter', 'normal', 160, ['pp_falco'], 'Marion\'s puppets bow when she does. Exactly when.'),
    L('Ecclesia', 'Dogma Maiden', 'master', 'normal', 220, ['pp_maiden'], 'A maiden of faith, tangled in the theater\'s strings.'),
    L('The Construct', 'Master of Strings', 'master', 'hard', 400, ['pp_construct'], 'Every puppet in the theater answers to it.'),
  ] },
  labyrinth: { name: 'The Labyrinth Manor', mascot: 'lb_lovely', stages: [
    L('Ari', 'Lost Guest', 'starter', 'easy', 120, ['lb_chandelier'], 'Ari came for tea and has been lost for a week.'),
    L('Jeeves', 'Manor Butler', 'starter', 'normal', 160, ['lb_butler'], 'He sets the table. He also sets the traps.'),
    L('Lady Ariane', 'Mistress of the Manor', 'master', 'normal', 220, ['lb_lady'], 'Every door in the manor answers to her, and none of them open.'),
    L('Lovely', 'Heart of the Labyrinth', 'master', 'hard', 400, ['lb_lovely'], 'The manor\'s true owner. She would love for you to stay.'),
  ] },
  rankbreaker: { name: 'The Phantom Barracks', mascot: 'rk_falcon', stages: [
    L('Rook', 'Recruit', 'starter', 'easy', 120, ['rk_phantom'], 'Rook polishes armour that has nobody inside it.'),
    L('Kestrel', 'Raptor Captain', 'starter', 'normal', 160, ['rk_raptor'], 'Kestrel\'s raptors fly in pairs, and fight as one.'),
    L('Ryza', 'Duo Driver', 'master', 'normal', 220, ['rk_duodrive'], 'She ranks up mid-battle, and never ranks down.'),
    L('The Falcon', 'Ultimate Wing', 'master', 'hard', 400, ['rk_falcon'], 'At the top of every rank, a single falcon waits.'),
  ] },
  sprightling: { name: 'The Sprite Garden', mascot: 'sl_ripple', stages: [
    L('Pip', 'Sprite Keeper', 'starter', 'easy', 120, ['sl_purrely'], 'Pip feeds the sprites. The sprites feed Pip ideas.'),
    L('Blu', 'Sprightling Blue', 'starter', 'normal', 160, ['sl_blue'], 'Blu never shows up alone. Never.'),
    L('Runa', 'Rune Gardener', 'master', 'normal', 220, ['sl_gigantic'], 'Runa grows sprites from runes and patience.'),
    L('Ripple', 'Double Ripple', 'master', 'hard', 400, ['sl_ripple'], 'Two sprites, one ripple, and the garden shakes.'),
  ] },
  thunderwyrm: { name: 'The Storm Peaks', mascot: 'tw_titan', stages: [
    L('Zap', 'Storm Chaser', 'starter', 'easy', 120, ['tw_shade'], 'Zap runs toward lightning. On purpose.'),
    L('Chupa', 'Danger Tracker', 'starter', 'normal', 160, ['tw_chupa'], 'Chupa hides in your hand until it is too late.'),
    L('Volta', 'Thunder Priestess', 'master', 'normal', 220, ['tw_bound'], 'She calls dragons down from the storm and sends them back.'),
    L('The Titan', 'Thunderwyrm Titan', 'master', 'hard', 400, ['tw_titan'], 'The storm itself, with wings.'),
  ] },
};
