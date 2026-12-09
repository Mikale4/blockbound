// Expansion B: eight new archetypes.
//   Warstone    mountain warriors who grow stronger with every battle
//   Ironvine    jungle warrior women: battle damage, Pierce and a queen
//   Tickblade   clockwork ninjas that act when used as Stack material
//   Cogsworn    machine soldiers that call the next one when they fall
//   Toolbots    three coloured robots that fetch each other, and their Trinity
//   Fernfolk    tiny forest folk that Stack into guardians who negate
//   Gorgemaw    beasts that eat units from the grave and wear them as armour
//   Skyrig      an airship crew that Stacks into captains and ships
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, ambush, quick, handAct, hit, kill, canSelf, activation,
  unitUp, mineUp, isArch, oppUnit, oppField, oppBack, myUnit, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, backSlot, countArch, arriveSearch, fallSearch, castSearch, onAttack, onSummon, buildDecks, buildSolo } from './nxkit.js';

const wr = A('warstone'), iv = A('ironvine'), tk = A('tickblade'), cg = A('cogsworn'), tl = A('toolbot'), ff = A('fernfolk'), gm = A('gorgemaw'), sk = A('skyrig');
const isId = (id) => ({ kind: 'unit', fn: (s, u, card, d) => d.id === id });
const notId = (f, id) => ({ ...f, fn: (s, u, card, d) => d.id !== id && (!f.fn || f.fn(s, u, card, d)) });
const ST = (arch) => ({ arch, fn: (s, u, card, d) => d.kind !== 'unit' });
const asMat = (c) => c.extra.reason === 'stack';
const stackOf = (arch, n) => ({ min: 2, some: (d) => d.arch === arch });
const stackText = (name, n) => `Stack: 2 or more units, including a ${name} unit, with Tiers totalling ${n}.`;
const forgeUnit = (arch) => (c) => c.units(c.me, { arch, mono: true }).length > 0;

// ---- Warstone: every win in battle makes the whole war band stronger, for good.
const rally = (n = 200) => function* (c) { yield* c.buff(c.units(c.me, { arch: 'warstone' }), n, 0, { perm: true }); };
// ---- Ironvine
const ivCount = (s, side) => countArch(s, side, 'ironvine');
// ---- Gorgemaw: units equipped to a Gorgemaw sit face-up in the back row, attached to it.
const equipsOf = (s, uid) => Object.values(s.cards).filter((x) => x.attach === uid && x.zone === 'back' && CARDS[x.id].kind === 'unit');
function* equipTo(c, u, to = c.uid) {
  if (!live(c, to) || !c.s.cards[u] || !backSlot(c)) return false;
  if (!(yield* c.toBack(u))) return false;
  if (c.s.cards[u] && c.s.cards[u].zone === 'back') c.s.cards[u].attach = to;
  return true;
}
const edible = (u, c) => c.d(u).kind === 'unit' && c.d(u).scale == null && !c.s.cards[u].token;
const preyIn = (sides, f = {}) => (c) => sides(c).flatMap((p) => c.grave(p, { kind: 'unit', ...f })).filter((u) => edible(u, c));
const mine = (c) => [c.me], both = (c) => [c.me, c.opp], theirs = (c) => [c.opp];
const devour = (pool) => handAct(function* (c) {
  const [u] = yield* c.choose(pool(c), { kind: 'pick', ai: 'best', prompt: 'Choose a unit in the grave to equip' });
  if (u == null) return;
  if (yield* c.summon(c.uid)) yield* equipTo(c, u);
}, { nameOnce: true, cond: (c) => canSelf(c) && backSlot(c) && pool(c).length > 0 });
const mawAura = aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 700 * equipsOf(s, src.uid).length } : null));
const spendEquip = function* (c) {
  const eq = equipsOf(c.s, c.uid).map((x) => x.uid);
  const [u] = yield* c.choose(eq, { kind: 'pick', ai: 'low', prompt: 'Send 1 equipped unit to the grave' });
  if (u == null) return false;
  yield* c.toGrave(u);
  return true;
};
const hasEquip = (c) => equipsOf(c.s, c.uid).length > 0;
const MAW_TEXT = (what) => `Hand Act: Choose ${what}; summon this card, then equip that unit to it. Once per turn by name.\nGains 700 ATK for each unit equipped to it.`;
const myMaws = (c) => c.units(c.me, { arch: 'gorgemaw', faceUp: true });
function* feedOne(c, pool) {
  const [u] = yield* c.choose(pool, { kind: 'pick', ai: 'best', prompt: 'Choose a unit in the grave to equip' });
  if (u == null) return false;
  const [to] = yield* c.choose(myMaws(c), { kind: 'pick', ai: 'best', prompt: 'Equip it to which Gorgemaw?' });
  return to != null && (yield* equipTo(c, u, to));
}

const LIST = [
  // ================================================================ WARSTONE
  U('wr_fortis', 'Warstone Fortis', 'stone', 'Warrior', 4, 1800, 3500, 'common', {
    ...wr(), text: 'Arrive: Add 1 Warstone Spell or Trap from your deck to your hand. Once per turn by name.\nWhen this card destroys a unit by battle: all Warstone units you control gain 200 ATK.',
    fx: [arriveSearch(ST('warstone')), kill(rally())],
    art: ['knight', pal('stone', { c: 0x8f6a4a, c2: 0x5f645e, a: 0xffb259, helm: 'horns', weapon: 'axe', shield: true })],
  }),
  U('wr_basalt', 'Warstone Basalt', 'stone', 'Warrior', 4, 2000, 3000, 'common', {
    ...wr(), text: 'Arrive: If you control no other units, summon 1 Tier 4 or lower Warstone unit from your hand. Once per turn by name.\nWhen this card deals battle damage: all Warstone units you control gain 200 ATK.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('hand', UF('warstone', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.units(c.me).length === 1 && c.canSummonFrom('hand', UF('warstone', { maxTier: 4 })) }),
      hit(rally()),
    ],
    art: ['knight', pal('stone', { c: 0x3b3f45, c2: 0x8f958c, a: 0xd8432f, helm: 'visor', weapon: 'hammer' })],
  }),
  U('wr_granite', 'Warstone Granite', 'stone', 'Warrior', 4, 1600, 4000, 'rare', {
    ...wr(), kw: ['guard'], text: 'Guard.\nFall: Add 1 Warstone unit from your deck to your hand. Once per turn by name.',
    fx: [fallSearch(notId(UF('warstone'), 'wr_granite'))],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x5f645e, a: 0xffb259, shield: true })],
  }),
  U('wr_obsidian', 'Warstone Obsidian', 'stone', 'Warrior', 3, 1400, 2500, 'common', {
    ...wr(), text: 'Arrive: Summon 1 Tier 4 or lower Warstone unit from your hand. Once per turn by name.\nAct (once per turn): 1 Warstone unit you control gains 600 ATK until the end of this turn.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('hand', UF('warstone', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('hand', UF('warstone', { maxTier: 4 })) }),
      act(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, 600, 0); }, { once: true, target: myUnit({ filter: { arch: 'warstone', faceUp: true } }) }),
    ],
    art: ['knight', pal('stone', { c: 0x15101f, c2: 0x5a3d8f, a: 0xffb259, helm: 'bandana', weapon: 'spear' })],
  }),
  U('wr_shaman', 'Warstone Shaman', 'stone', 'Mage', 4, 1500, 3000, 'rare', {
    ...wr(), text: 'Once per turn, when a Warstone unit you control is destroyed by battle: summon 1 Tier 4 or lower Warstone unit from your deck.',
    fx: [watch('fall', function* (c) { yield* c.summonFrom('deck', UF('warstone', { maxTier: 4 })); }, { once: true, cond: (c) => c.extra.side === c.me && c.extra.reason === 'battle' && isA(c, c.extra.uid, 'warstone') && c.canSummonFrom('deck', UF('warstone', { maxTier: 4 })) })],
    art: ['mage', pal('stone', { c: 0x8f6a4a, c2: 0xd8432f, a: 0xffb259, staff: true, bone: true })],
  }),
  U('wr_king', 'Warstone Summit King', 'stone', 'Warrior', 8, 3000, 6500, 'legendary', {
    ...wr(), limit: 1, text: 'Hand Act: If your opponent controls more units than you and you control a Warstone unit, summon this card.\nWarstone units you control cannot be destroyed by card effects.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && c.units(c.opp).length > c.units(c.me).length && c.units(c.me, { arch: 'warstone' }).length > 0 }),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'warstone') ? { effectSafe: true } : null)),
    ],
    art: ['knight', pal('stone', { c: 0x5f645e, c2: 0xd9a03c, a: 0xffb259, helm: 'crown', weapon: 'axe', cape: 0x8c2a1f, size: 1.4 })],
  }),
  S('wr_peaks', 'Warstone Peaks', 'terrain', 'rare', {
    ...wr(), theme: 'quarry', text: 'Warstone units gain 300 ATK.\nOnce per turn (Act): Send 1 Warstone card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'warstone') ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'warstone' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Warstone card to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'warstone' }).length > 0 }),
    ],
    art: ['icon', { i: 'quarry', c: 0x8f958c, c2: 0x5f645e, a: 0xffb259 }],
  }),
  S('wr_ordeal', 'Warstone Ordeal', 'normal', 'common', {
    ...wr(), text: 'Add 1 Warstone unit from your deck to your hand. If you control no units, add 1 more with a different name.',
    fx: [cast(function* (c) {
      const none = c.units(c.me).length === 0;
      const [a] = yield* c.search(UF('warstone'));
      if (none && a != null) yield* c.search(notId(UF('warstone'), c.s.cards[a].id));
    }, { cond: (c) => c.deck(c.me, UF('warstone')).length > 0 })],
    art: ['icon', { i: 'rocks', c: 0x8f958c, c2: 0x8f6a4a, a: 0xffb259 }],
  }),
  S('wr_warcry', 'Warstone War Cry', 'quick', 'common', {
    ...wr(), text: 'Warstone units you control gain 400 ATK until the end of this turn, and cannot be destroyed by battle this turn.',
    fx: [cast(function* (c) { const us = c.units(c.me, { arch: 'warstone' }); yield* c.buff(us, 400, 0); for (const u of us) c.flag(u, 'battleSafe'); }, { cond: (c) => c.units(c.me, { arch: 'warstone' }).length > 0 })],
    art: ['icon', { i: 'horn', c: 0x8f6a4a, c2: 0x5f645e, a: 0xd8432f }],
  }),
  T('wr_laststand', 'Warstone Last Stand', 'normal', 'rare', {
    ...wr(), text: 'When an opponent\'s unit declares an attack, if you control a Warstone unit: destroy the attacking unit, then summon 1 Tier 4 or lower Warstone unit from your deck, then all Warstone units you control gain 300 ATK.',
    fx: [onAttack(function* (c, a) {
      yield* c.destroy(a);
      if (c.canSummonFrom('deck', UF('warstone', { maxTier: 4 }))) yield* c.summonFrom('deck', UF('warstone', { maxTier: 4 }));
      yield* rally(300)(c);
    }, (c) => c.units(c.me, { arch: 'warstone' }).length > 0)],
    art: ['icon', { i: 'shield', c: 0x8f958c, c2: 0x8c2a1f, a: 0xffb259 }],
  }),
  T('wr_ground', 'Warstone Proving Ground', 'cont', 'epic', {
    ...wr(), text: 'Each time a unit is destroyed by battle: all Warstone units you control gain 200 ATK.',
    fx: [cast(function* () {}), watch('fall', rally(), { cond: (c) => c.extra.reason === 'battle' && c.units(c.me, { arch: 'warstone' }).length > 0 })],
    art: ['icon', { i: 'arena', c: 0x8f6a4a, c2: 0x5f645e, a: 0xffb259 }],
  }),
  M('wr_titan', 'Warstone Titan Warlord', 'stone', 'Warrior', 8, 3200, 6500, 'epic', stackOf('warstone'), {
    ...wr(), text: `${stackText('Warstone', 8)}\nArrive: All Warstone units you control gain 500 ATK.\nAct (once per turn): Destroy 1 unit your opponent controls with less ATK than this card.`,
    fx: [
      arrive(rally(500)),
      act(function* (c) {
        const t = c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid));
        const [u] = yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit with less ATK' });
        if (u != null) yield* c.destroy(u);
      }, { once: true, cond: (c) => c.units(c.opp).some((u) => c.atk(u) < c.atk(c.uid)) }),
    ],
    art: ['golem', pal('stone', { c: 0x5f645e, c2: 0x8f6a4a, a: 0xd8432f, horns: true, crown: true, size: 1.4 })],
  }),
  B('wr_quake', 'Warstone Earthshaker', 'stone', 'Warrior', 7, 2800, 5500, 'rare', [UF('warstone'), UF('warstone')], '2 Warstone units', {
    ...wr(), kw: ['twin'], text: 'Bond: 2 Warstone units.\nTwin.\nWhen this card destroys a unit by battle: all Warstone units you control gain 300 ATK.',
    fx: [kill(rally(300))],
    art: ['knight', pal('stone', { c: 0x8f6a4a, c2: 0x3b3f45, a: 0xffb259, helm: 'horns', weapon: 'hammer', size: 1.3 })],
  }),

  // ================================================================ IRONVINE
  U('iv_swords', 'Ironvine Swordmaiden', 'grove', 'Warrior', 4, 1500, 4000, 'rare', {
    ...iv(), kw: ['sturdy'], text: 'Sturdy.\nWhen this card deals battle damage: your opponent takes 500 more damage.',
    fx: [hit(function* (c) { yield* c.damage(c.opp, 500); })],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0x4f9a3e, a: 0xd9a03c, helm: 'bandana', weapon: 'sword', shield: true, hair: 0x5a3d2a })],
  }),
  U('iv_princess', 'Ironvine Princess', 'grove', 'Warrior', 3, 1200, 2000, 'common', {
    ...iv(), text: 'Arrive: Add 1 Ironvine Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('ironvine'))],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0xd9a03c, a: 0x4f9a3e, helm: 'crown', weapon: 'bow', hair: 0x8c2a1f })],
  }),
  U('iv_scout', 'Ironvine Scout', 'grove', 'Warrior', 2, 700, 1500, 'common', {
    ...iv(), text: 'Arrive: Add 1 Ironvine unit from your deck to your hand (not Ironvine Scout). Once per turn by name.',
    fx: [arriveSearch(notId(UF('ironvine'), 'iv_scout'))],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0x3b6a2a, a: 0xd9a03c, helm: 'bandana', weapon: 'spear', hair: 0x2b2f3a, size: 0.85 })],
  }),
  U('iv_tiger', 'Ironvine Tiger', 'grove', 'Beast', 4, 1100, 3000, 'rare', {
    ...iv(), kw: ['guard'], text: 'Guard.\nGains 400 ATK for each Ironvine unit you control.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 400 * ivCount(s, src.side) } : null))],
    art: ['beast', pal('grove', { c: 0xd98c3a, c2: 0x15101f, a: 0x4f9a3e, ears: true, tail: true, bulk: 1.1 })],
  }),
  U('iv_chain', 'Ironvine Chain Mistress', 'grove', 'Warrior', 4, 1500, 3000, 'common', {
    ...iv(), text: 'Fall: Your opponent discards 1 random card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.discard(c.opp, 1, { random: true }); }, { nameOnce: true, cond: (c) => c.hand(c.opp).length > 0 })],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0x5f645e, a: 0x4f9a3e, helm: 'bandana', weapon: 'lance', hair: 0xd9a03c })],
  }),
  U('iv_paladin', 'Ironvine Paladin', 'grove', 'Warrior', 4, 1700, 3200, 'common', {
    ...iv(), kw: ['pierce'], text: 'Pierce.\nGains 100 ATK for each Ironvine unit on the field.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 100 * (ivCount(s, 0) + ivCount(s, 1)) } : null))],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0xc9c3b5, a: 0xd9a03c, helm: 'plume', weapon: 'sword', shield: true, hair: 0x5a3d2a })],
  }),
  U('iv_queen', 'Ironvine Queen', 'grove', 'Warrior', 6, 2400, 5000, 'epic', {
    ...iv(), text: 'Other Ironvine units you control gain 300 ATK.\nArrive: Summon 1 Tier 4 or lower Ironvine unit from your grave. Once per turn by name.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'ironvine') ? { atk: 300 } : null)),
      arrive(function* (c) { yield* c.summonFrom('grave', UF('ironvine', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('ironvine', { maxTier: 4 })) }),
    ],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0xd9a03c, a: 0xff4fd8, helm: 'crown', weapon: 'sword', cape: 0x3b6a2a, hair: 0x15101f, size: 1.2 })],
  }),
  S('iv_village', 'Ironvine Village', 'terrain', 'rare', {
    ...iv(), theme: 'forest', text: 'Ironvine units gain 200 ATK.\nOnce per turn (Act): Summon 1 Tier 4 or lower Ironvine unit from your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'ironvine') ? { atk: 200 } : null)),
      act(function* (c) { yield* c.summonFrom('hand', UF('ironvine', { maxTier: 4 })); }, { once: true, cond: (c) => c.canSummonFrom('hand', UF('ironvine', { maxTier: 4 })) }),
    ],
    art: ['icon', { i: 'forest', c: 0x4f9a3e, c2: 0xb98c5a, a: 0xd9a03c }],
  }),
  S('iv_pact', 'Ironvine Blood Pact', 'normal', 'rare', {
    ...iv(), text: 'Bond Summon 1 Ironvine Forge unit, using units from your hand or field as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing([...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })], { arch: 'ironvine' }); }, { cond: (c) => c.free(c.me) > 0 && c.canBondUsing([...c.units(c.me), ...c.hand(c.me, { kind: 'unit' })], { arch: 'ironvine' }) })],
    art: ['icon', { i: 'goblet', c: 0x8c2a1f, c2: 0x4f9a3e, a: 0xd9a03c }],
  }),
  S('iv_call', 'Call of the Ironvine', 'normal', 'common', {
    ...iv(), text: 'Add 1 Ironvine unit from your deck to your hand.',
    fx: [castSearch(UF('ironvine'))],
    art: ['icon', { i: 'horn', c: 0xb98c5a, c2: 0x4f9a3e, a: 0xd9a03c }],
  }),
  T('iv_ambuscade', 'Ironvine Ambuscade', 'normal', 'rare', {
    ...iv(), text: 'When an opponent\'s unit declares an attack, if you control an Ironvine unit: destroy the attacking unit and your opponent takes 500 damage. Then summon 1 Tier 4 or lower Ironvine unit from your grave.',
    fx: [onAttack(function* (c, a) {
      yield* c.destroy(a);
      yield* c.damage(c.opp, 500);
      if (c.canSummonFrom('grave', UF('ironvine', { maxTier: 4 }))) yield* c.summonFrom('grave', UF('ironvine', { maxTier: 4 }));
    }, (c) => c.units(c.me, { arch: 'ironvine' }).length > 0)],
    art: ['icon', { i: 'thorn', c: 0x4f9a3e, c2: 0x15101f, a: 0xd9a03c }],
  }),
  T('iv_drums', 'Ironvine War Drums', 'cont', 'common', {
    ...iv(), text: 'Ironvine units you control gain 300 ATK and Pierce.',
    fx: [cast(function* () {}), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'ironvine') ? { atk: 300, kw: ['pierce'] } : null))],
    art: ['icon', { i: 'note', c: 0xb98c5a, c2: 0x8c2a1f, a: 0xd9a03c }],
  }),
  B('iv_empress', 'Ironvine Empress', 'grove', 'Warrior', 9, 3300, 7000, 'legendary', [isId('iv_queen'), UF('ironvine')], 'Ironvine Queen + 1 Ironvine unit', {
    ...iv(), limit: 1, kw: ['pierce', 'twin'], text: 'Bond: Ironvine Queen + 1 Ironvine unit.\nPierce. Twin.\nOther Ironvine units you control cannot be destroyed by battle.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'ironvine') ? { battleSafe: true } : null))],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0xd9a03c, a: 0xff4fd8, helm: 'crown', weapon: 'lance', cape: 0x8c2a1f, wings: true, hair: 0x15101f, size: 1.4 })],
  }),
  B('iv_warchief', 'Ironvine Warchief', 'grove', 'Warrior', 7, 2600, 5000, 'epic', [UF('ironvine'), UF('ironvine')], '2 Ironvine units', {
    ...iv(), text: 'Bond: 2 Ironvine units.\nAct (once per turn): Summon 1 Ironvine unit from your grave.',
    fx: [act(function* (c) { yield* c.summonFrom('grave', UF('ironvine')); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('ironvine')) })],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0x5f645e, a: 0xd9a03c, helm: 'horns', weapon: 'axe', cape: 0x3b6a2a, hair: 0x8c2a1f, size: 1.3 })],
  }),
  M('iv_huntress', 'Ironvine Huntress', 'grove', 'Warrior', 6, 2200, 4500, 'rare', stackOf('ironvine'), {
    ...iv(), text: `${stackText('Ironvine', 6)}\nArrive: Destroy 1 Spell or Trap card your opponent controls.`,
    fx: [arrive(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['knight', pal('grove', { c: 0xb98c5a, c2: 0x3b6a2a, a: 0xd9a03c, helm: 'hood', weapon: 'bow', hair: 0xd9a03c, size: 1.2 })],
  }),

  // ================================================================ TICKBLADE
  U('tk_lookout', 'Tickblade Lookout', 'stone', 'Machine', 2, 800, 1500, 'common', {
    ...tk(), text: 'When this card is sent to the grave as Stack material: draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: asMat })],
    art: ['bot', pal('stone', { c: 0xb98c5a, c2: 0x2b2f3a, a: 0xd8432f, type: 'clock', size: 0.75 })],
  }),
  U('tk_strategist', 'Tickblade Strategist', 'stone', 'Machine', 4, 1500, 2800, 'common', {
    ...tk(), text: 'Arrive: Add 1 Tickblade Spell or Trap from your deck to your hand. Once per turn by name.\nWhen this card is sent to the grave as Stack material: summon 1 Tier 4 or lower Tickblade unit from your deck. Once per turn by name.',
    fx: [
      arriveSearch(ST('tickblade')),
      fall(function* (c) { yield* c.summonFrom('deck', UF('tickblade', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => asMat(c) && c.canSummonFrom('deck', UF('tickblade', { maxTier: 4 })) }),
    ],
    art: ['bot', pal('stone', { c: 0xb98c5a, c2: 0x8c2a1f, a: 0xffe066, type: 'mech' })],
  }),
  U('tk_merchant', 'Tickblade Merchant', 'stone', 'Machine', 3, 1100, 2000, 'common', {
    ...tk(), text: 'Arrive: Add 1 Tickblade unit from your deck to your hand (not Tickblade Merchant). Once per turn by name.',
    fx: [arriveSearch(notId(UF('tickblade'), 'tk_merchant'))],
    art: ['bot', pal('stone', { c: 0xd9a03c, c2: 0x2b2f3a, a: 0xd8432f, type: 'cart' })],
  }),
  U('tk_shadow', 'Tickblade Shadow', 'stone', 'Machine', 4, 1700, 2500, 'rare', {
    ...tk(), kw: ['swift'], text: 'Swift.\nWhen this card deals battle damage: add 1 Tickblade card from your grave to your hand.',
    fx: [hit(function* (c) { yield* c.recover({ arch: 'tickblade' }); }, { cond: (c) => c.grave(c.me, { arch: 'tickblade' }).length > 0 })],
    art: ['bot', pal('stone', { c: 0x15101f, c2: 0x5f645e, a: 0xd8432f, type: 'drone' })],
  }),
  U('tk_chancellor', 'Tickblade Chancellor', 'stone', 'Machine', 3, 1000, 3000, 'rare', {
    ...tk(), kw: ['guard'], text: 'Guard.\nWhen this card is sent to the grave as Stack material: summon 1 Tickblade unit from your grave (not Tickblade Chancellor). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', notId(UF('tickblade'), 'tk_chancellor')); }, { nameOnce: true, cond: (c) => asMat(c) && c.canSummonFrom('grave', notId(UF('tickblade'), 'tk_chancellor')) })],
    art: ['bot', pal('stone', { c: 0xb98c5a, c2: 0xd9a03c, a: 0xd8432f, type: 'tower', crown: true })],
  }),
  U('tk_spearhead', 'Tickblade Spearhead', 'stone', 'Machine', 5, 2100, 3500, 'common', {
    ...tk(), kw: ['pierce'], text: 'Pierce.\nArrive: If this card was Normal Summoned, summon 1 Tier 3 or lower Tickblade unit from your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('hand', UF('tickblade', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.card.how === 'normal' && c.canSummonFrom('hand', UF('tickblade', { maxTier: 3 })) })],
    art: ['bot', pal('stone', { c: 0xb98c5a, c2: 0x8c2a1f, a: 0xc9c3b5, type: 'drill' })],
  }),
  S('tk_keep', 'Tickblade Keep', 'terrain', 'rare', {
    ...tk(), theme: 'foundry', text: 'Tickblade units gain 300 ATK.\nOnce per turn, when a Tickblade Forge unit is Stack Summoned to your field: draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'tickblade') ? { atk: 300 } : null)),
      watch('summon', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.how === 'stack' && isA(c, c.extra.uid, 'tickblade') }),
    ],
    art: ['icon', { i: 'tower', c: 0xb98c5a, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('tk_blueprints', 'Tickblade Blueprints', 'normal', 'common', {
    ...tk(), text: 'Add 1 Tickblade unit from your deck to your hand.',
    fx: [castSearch(UF('tickblade'))],
    art: ['icon', { i: 'blueprint', c: 0x2f7fd8, c2: 0xb98c5a, a: 0xffe066 }],
  }),
  S('tk_smoke', 'Tickblade Smoke Bomb', 'quick', 'rare', {
    ...tk(), text: 'Summon 1 Tier 4 or lower Tickblade unit from your hand or grave.',
    fx: [cast(function* (c) { yield* c.summonFrom(['hand', 'grave'], UF('tickblade', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom(['hand', 'grave'], UF('tickblade', { maxTier: 4 })) })],
    art: ['icon', { i: 'smoke', c: 0x8f958c, c2: 0x2b2f3a, a: 0xd8432f }],
  }),
  T('tk_trapdoor', 'Tickblade Trapdoor', 'normal', 'rare', {
    ...tk(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Tickblade unit from your hand.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('hand', UF('tickblade')); })],
    art: ['icon', { i: 'trapdoor', c: 0xb98c5a, c2: 0x2b2f3a, a: 0xffe066 }],
  }),
  M('tk_shogun', 'Tickblade Shogun', 'stone', 'Machine', 7, 2600, 5000, 'epic', stackOf('tickblade'), {
    ...tk(), text: `${stackText('Tickblade', 7)}\nArrive: Summon 1 Tier 4 or lower Tickblade unit from your deck.`,
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('tickblade', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('tickblade', { maxTier: 4 })) })],
    art: ['bot', pal('stone', { c: 0xb98c5a, c2: 0x8c2a1f, a: 0xffe066, type: 'mech', crown: true, size: 1.3 })],
  }),
  M('tk_ironshogun', 'Tickblade Iron Shogun', 'stone', 'Machine', 8, 3000, 6000, 'legendary', stackOf('tickblade'), {
    ...tk(), limit: 1, text: `${stackText('Tickblade', 8)}\nEach time you Stack Summon another unit: draw 1 card.\nAct (once per turn): Destroy 1 card your opponent controls.`,
    fx: [
      watch('summon', function* (c) { yield* c.draw(1); }, { cond: (c) => c.extra.player === c.me && c.extra.how === 'stack' && c.extra.uid !== c.uid }),
      act(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { once: true, target: oppField() }),
    ],
    art: ['bot', pal('stone', { c: 0x5f645e, c2: 0x15101f, a: 0xd8432f, type: 'mech', crown: true, size: 1.45 })],
  }),
  M('tk_daimyo', 'Tickblade Daimyo', 'stone', 'Machine', 5, 2000, 4000, 'rare', stackOf('tickblade'), {
    ...tk(), text: `${stackText('Tickblade', 5)}\nQuick (once per turn): When an opponent's unit declares an attack: negate the attack.`,
    fx: [quick('attack', function* (c) { c.negateAttack(); })],
    art: ['bot', pal('stone', { c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066, type: 'tower', size: 1.15 })],
  }),

  // ================================================================ COGSWORN
  U('cg_armor', 'Cogsworn Armor', 'stone', 'Machine', 4, 1100, 4500, 'common', {
    ...cg(), kw: ['guard'], text: 'Guard.\nFall: Summon 1 Cogsworn unit from your deck (not Cogsworn Armor). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', notId(UF('cogsworn'), 'cg_armor')); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', notId(UF('cogsworn'), 'cg_armor')) })],
    art: ['golem', pal('stone', { c: 0x6f7c99, c2: 0x3b3f45, a: 0x7cf0ff, gears: true, shield: true })],
  }),
  U('cg_smith', 'Cogsworn Gearsmith', 'stone', 'Machine', 4, 1600, 3000, 'common', {
    ...cg(), text: 'Arrive: Add 1 Cogsworn Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('cogsworn'))],
    art: ['bot', pal('stone', { c: 0x6f7c99, c2: 0xd9a03c, a: 0x7cf0ff, type: 'cog', trowel: true })],
  }),
  U('cg_accel', 'Cogsworn Accelerator', 'stone', 'Machine', 4, 1400, 3000, 'rare', {
    ...cg(), text: 'Arrive: Send 1 Cogsworn unit from your deck to the grave. Once per turn by name.\nFall: Add 1 Cogsworn unit from your deck to your hand. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.bury(UF('cogsworn')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('cogsworn')).length > 0 }),
      fallSearch(UF('cogsworn')),
    ],
    art: ['bot', pal('stone', { c: 0x6f7c99, c2: 0xd8432f, a: 0x7cf0ff, type: 'coil' })],
  }),
  U('cg_arsenal', 'Cogsworn Arsenal', 'stone', 'Machine', 4, 1800, 3000, 'rare', {
    ...cg(), text: 'Act (once per turn): Send this card to the grave; summon 1 Cogsworn unit from your deck (not Cogsworn Arsenal).',
    fx: [act(function* (c) { yield* c.toGrave(c.uid); yield* c.summonFrom('deck', notId(UF('cogsworn'), 'cg_arsenal')); }, { once: true, cond: (c) => c.deck(c.me, notId(UF('cogsworn'), 'cg_arsenal')).length > 0 })],
    art: ['bot', pal('stone', { c: 0x3b3f45, c2: 0x6f7c99, a: 0xd8432f, type: 'mech' })],
  }),
  U('cg_magnum', 'Cogsworn Magnum', 'stone', 'Machine', 4, 1700, 3200, 'common', {
    ...cg(), text: 'When this card destroys a unit by battle: summon 1 Tier 4 or lower Cogsworn unit from your grave.',
    fx: [kill(function* (c) { yield* c.summonFrom('grave', UF('cogsworn', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('grave', UF('cogsworn', { maxTier: 4 })) })],
    art: ['bot', pal('stone', { c: 0x6f7c99, c2: 0x15101f, a: 0xffb259, type: 'drill' })],
  }),
  U('cg_carbon', 'Cogsworn Carbon', 'stone', 'Machine', 3, 1000, 2500, 'common', {
    ...cg(), text: 'Fall: Add 1 Cogsworn card from your grave to your hand (not Cogsworn Carbon). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.recover({ arch: 'cogsworn', fn: (s, u, card, d) => d.id !== 'cg_carbon' }); }, { nameOnce: true, cond: (c) => c.grave(c.me, { arch: 'cogsworn', fn: (s, u, card, d) => d.id !== 'cg_carbon' }).length > 0 })],
    art: ['bot', pal('stone', { c: 0x2b2f3a, c2: 0x6f7c99, a: 0x7cf0ff, type: 'battery' })],
  }),
  S('cg_foundry', 'Cogsworn Foundry', 'terrain', 'rare', {
    ...cg(), theme: 'foundry', text: 'Machines gain 300 ATK.\nOnce per turn (Act): Summon 1 Cogsworn unit from your grave. It cannot attack this turn.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && CARDS[t.id].kin === 'Machine' ? { atk: 300 } : null)),
      act(function* (c) { const got = yield* c.summonFrom('grave', UF('cogsworn')); for (const u of got) c.flag(u, 'noAttack'); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('cogsworn')) }),
    ],
    art: ['icon', { i: 'gear', c: 0x6f7c99, c2: 0x3b3f45, a: 0x7cf0ff }],
  }),
  S('cg_mobilize', 'Cogsworn Mobilize', 'normal', 'common', {
    ...cg(), text: 'Add 1 Cogsworn unit from your deck to your hand.',
    fx: [castSearch(UF('cogsworn'))],
    art: ['icon', { i: 'wrench', c: 0x6f7c99, c2: 0xd9a03c, a: 0x7cf0ff }],
  }),
  S('cg_reload', 'Cogsworn Reload', 'quick', 'common', {
    ...cg(), text: 'Summon 1 Cogsworn unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('cogsworn')); }, { cond: (c) => c.canSummonFrom('grave', UF('cogsworn')) })],
    art: ['icon', { i: 'battery', c: 0x6f7c99, c2: 0x3b3f45, a: 0xffe066 }],
  }),
  T('cg_counter', 'Cogsworn Countermeasure', 'normal', 'rare', {
    ...cg(), text: 'When your opponent summons a unit, if you control a Cogsworn unit: destroy that unit.',
    fx: [onSummon(function* (c, u) { yield* c.destroy(u); }, (c) => c.units(c.me, { arch: 'cogsworn' }).length > 0)],
    art: ['icon', { i: 'cannon', c: 0x6f7c99, c2: 0x3b3f45, a: 0xd8432f }],
  }),
  M('cg_gigant', 'Cogsworn Gigant', 'stone', 'Machine', 8, 3000, 6000, 'epic', stackOf('cogsworn'), {
    ...cg(), text: `${stackText('Cogsworn', 8)}\nArrive: Add 1 Tier 4 or lower Machine from your deck or grave to your hand.\nFall: Summon up to 2 Tier 4 or lower Cogsworn units from your grave.`,
    fx: [
      arrive(function* (c) {
        const f = { kind: 'unit', kin: 'Machine', maxTier: 4, mono: false };
        if (c.deck(c.me, f).length) yield* c.search(f); else yield* c.recover(f);
      }, { cond: (c) => c.deck(c.me, { kind: 'unit', kin: 'Machine', maxTier: 4, mono: false }).length + c.grave(c.me, { kind: 'unit', kin: 'Machine', maxTier: 4, mono: false }).length > 0 }),
      fall(function* (c) { yield* c.summonFrom('grave', UF('cogsworn', { maxTier: 4 }), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('cogsworn', { maxTier: 4 })) }),
    ],
    art: ['golem', pal('stone', { c: 0x6f7c99, c2: 0x3b3f45, a: 0x7cf0ff, gears: true, crown: true, size: 1.45 })],
  }),
  M('cg_knight', 'Cogsworn Gear Knight', 'stone', 'Machine', 7, 2500, 5000, 'rare', stackOf('cogsworn'), {
    ...cg(), text: `${stackText('Cogsworn', 7)}\nAct (once per turn): Summon 1 Tier 4 or lower Cogsworn unit from your hand.`,
    fx: [act(function* (c) { yield* c.summonFrom('hand', UF('cogsworn', { maxTier: 4 })); }, { once: true, cond: (c) => c.canSummonFrom('hand', UF('cogsworn', { maxTier: 4 })) })],
    art: ['knight', pal('stone', { c: 0x6f7c99, c2: 0x3b3f45, a: 0x7cf0ff, helm: 'visor', weapon: 'lance', shield: true, size: 1.25 })],
  }),
  B('cg_emperor', 'Cogsworn Gearframe Emperor', 'stone', 'Machine', 10, 3500, 7500, 'legendary', [isId('cg_gigant'), UF('cogsworn')], 'Cogsworn Gigant + 1 Cogsworn unit', {
    ...cg(), limit: 1, kw: ['ward'], text: 'Bond: Cogsworn Gigant + 1 Cogsworn unit.\nWard.\nArrive: Destroy all Spell and Trap cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['golem', pal('stone', { c: 0x3b3f45, c2: 0xd9a03c, a: 0x7cf0ff, gears: true, crown: true, horns: true, size: 1.6 })],
  }),

  // ================================================================ TOOLBOTS
  U('tl_red', 'Red Toolbot', 'stone', 'Machine', 4, 1300, 3000, 'common', {
    ...tl(), text: 'Arrive: Add 1 Yellow Toolbot from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(isId('tl_yellow'))],
    art: ['bot', pal('stone', { c: 0xd8432f, c2: 0x3b3f45, a: 0xffe066, type: 'cog' })],
  }),
  U('tl_yellow', 'Yellow Toolbot', 'stone', 'Machine', 4, 1200, 3200, 'common', {
    ...tl(), text: 'Arrive: Add 1 Green Toolbot from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(isId('tl_green'))],
    art: ['bot', pal('stone', { c: 0xffe066, c2: 0x3b3f45, a: 0xd8432f, type: 'battery' })],
  }),
  U('tl_green', 'Green Toolbot', 'stone', 'Machine', 4, 1400, 2800, 'common', {
    ...tl(), text: 'Arrive: Add 1 Red Toolbot from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(isId('tl_red'))],
    art: ['bot', pal('stone', { c: 0x4f9a3e, c2: 0x3b3f45, a: 0xffe066, type: 'drill' })],
  }),
  U('tl_gold', 'Gold Toolbot', 'stone', 'Machine', 4, 1500, 3000, 'rare', {
    ...tl(), text: 'Arrive: Add 1 Toolbot Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('toolbot'))],
    art: ['bot', pal('stone', { c: 0xd9a03c, c2: 0xffe066, a: 0x7cf0ff, type: 'crane', crown: true })],
  }),
  U('tl_mechanic', 'Toolbot Mechanic', 'stone', 'Machine', 3, 1000, 2000, 'common', {
    ...tl(), text: 'Act (once per turn): Send this card to the grave; summon 1 Tier 4 or lower Toolbot unit from your hand.',
    fx: [act(function* (c) { yield* c.toGrave(c.uid); yield* c.summonFrom('hand', UF('toolbot', { maxTier: 4 })); }, { once: true, cond: (c) => c.hand(c.me, UF('toolbot', { maxTier: 4 })).some((u) => c.canSummon(u)) })],
    art: ['bot', pal('stone', { c: 0x6f7c99, c2: 0xd9a03c, a: 0xffe066, type: 'cart', trowel: true })],
  }),
  S('tl_kit', 'Toolbot Kit', 'normal', 'common', {
    ...tl(), text: 'Add 1 Toolbot unit from your deck to your hand.',
    fx: [castSearch(UF('toolbot'))],
    art: ['icon', { i: 'wrench', c: 0xd8432f, c2: 0xffe066, a: 0x4f9a3e }],
  }),
  S('tl_workshop', 'Toolbot Workshop', 'terrain', 'rare', {
    ...tl(), theme: 'foundry', text: 'Toolbot units gain 300 ATK.\nOnce per turn (Act): Send 1 Toolbot card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'toolbot') ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'toolbot' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Toolbot card to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'toolbot' }).length > 0 }),
    ],
    art: ['icon', { i: 'anvil', c: 0x6f7c99, c2: 0xd8432f, a: 0xffe066 }],
  }),
  S('tl_line', 'Toolbot Assembly Line', 'cont', 'epic', {
    ...tl(), text: 'Once per turn, when a Toolbot unit is summoned to your field: summon 1 Toolbot unit with a different name from your hand.',
    fx: [cast(function* () {}), watch('summon', function* (c) {
      const id = c.s.cards[c.extra.uid] && c.s.cards[c.extra.uid].id;
      yield* c.summonFrom('hand', notId(UF('toolbot'), id));
    }, { once: true, cond: (c) => c.extra.player === c.me && isA(c, c.extra.uid, 'toolbot') && c.canSummonFrom('hand', notId(UF('toolbot'), c.s.cards[c.extra.uid].id)) })],
    art: ['icon', { i: 'gear', c: 0xffe066, c2: 0x4f9a3e, a: 0xd8432f }],
  }),
  T('tl_recall', 'Toolbot Recall', 'normal', 'common', {
    ...tl(), text: 'When an opponent\'s unit declares an attack: negate the attack, then add 1 Toolbot unit from your grave to your hand.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.recover(UF('toolbot')); })],
    art: ['icon', { i: 'loop', c: 0x4f9a3e, c2: 0x3b3f45, a: 0xffe066 }],
  }),
  T('tl_overload', 'Toolbot Overload', 'normal', 'rare', {
    ...tl(), text: 'If you control a Toolbot unit: destroy up to 2 cards your opponent controls. Then, if you control 3 or more Toolbot units, draw 1 card.',
    fx: [cast(function* (c) {
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Destroy up to 2 cards' }));
      if (c.units(c.me, { arch: 'toolbot' }).length >= 3) yield* c.draw(1);
    }, { cond: (c) => c.units(c.me, { arch: 'toolbot' }).length >= 1 && c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['icon', { i: 'bolt', c: 0xffe066, c2: 0xd8432f, a: 0x4f9a3e }],
  }),
  B('tl_trinity', 'Toolbot Trinity', 'stone', 'Machine', 9, 3300, 6500, 'legendary', [isId('tl_red'), isId('tl_yellow'), isId('tl_green')], 'Red, Yellow and Green Toolbot', {
    ...tl(), limit: 1, kw: ['ward'], text: 'Bond: Red, Yellow and Green Toolbot.\nWard.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) {
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      yield* c.destroy(yield* c.choose(t, { kind: 'target', count: Math.min(2, t.length), min: 1, ai: 'high', prompt: 'Destroy up to 2 cards' }));
    }, { cond: (c) => c.units(c.opp).length + c.backs(c.opp).length > 0 })],
    art: ['bot', pal('stone', { c: 0xd8432f, c2: 0x4f9a3e, a: 0xffe066, type: 'mech', crown: true, size: 1.5 })],
  }),
  M('tl_overseer', 'Toolbot Overseer', 'stone', 'Machine', 8, 2800, 6000, 'epic', stackOf('toolbot'), {
    ...tl(), text: `${stackText('Toolbot', 8)}\nAct (once per turn): Summon 1 Toolbot unit from your grave.`,
    fx: [act(function* (c) { yield* c.summonFrom('grave', UF('toolbot')); }, { once: true, cond: (c) => c.canSummonFrom('grave', UF('toolbot')) })],
    art: ['bot', pal('stone', { c: 0x6f7c99, c2: 0xffe066, a: 0xd8432f, type: 'tower', size: 1.35 })],
  }),
  M('tl_forklift', 'Toolbot Forklift', 'stone', 'Machine', 7, 2400, 5000, 'rare', stackOf('toolbot'), {
    ...tl(), text: `${stackText('Toolbot', 7)}\nArrive: Add 1 Toolbot card from your grave to your hand.`,
    fx: [arrive(function* (c) { yield* c.recover({ arch: 'toolbot' }); }, { cond: (c) => c.grave(c.me, { arch: 'toolbot' }).length > 0 })],
    art: ['bot', pal('stone', { c: 0xffe066, c2: 0x3b3f45, a: 0xd8432f, type: 'crane', size: 1.2 })],
  }),

  // ================================================================ FERNFOLK
  U('ff_snail', 'Fernfolk Snail', 'grove', 'Insect', 2, 500, 2500, 'common', {
    ...ff(), text: 'Arrive: Add 1 Fernfolk unit from your deck to your hand (not Fernfolk Snail). Once per turn by name.',
    fx: [arriveSearch(notId(UF('fernfolk'), 'ff_snail'))],
    art: ['insect', pal('grove', { c: 0x7cc96a, c2: 0xb98c5a, a: 0xffe066, kind: 'grub' })],
  }),
  U('ff_seedling', 'Fernfolk Seedling', 'grove', 'Plant', 2, 600, 1500, 'common', {
    ...ff(), text: 'Ambush: When your opponent activates a Spell card: summon this card from your hand.',
    fx: [ambush('spell', function* (c) { yield* c.summon(c.uid); }, { cond: canSelf })],
    art: ['sprout', pal('grove', { c: 0x7cc96a, c2: 0x3b6a2a, a: 0xff86dd })],
  }),
  U('ff_bee', 'Fernfolk Bumblebee', 'grove', 'Insect', 3, 1200, 1800, 'common', {
    ...ff(), text: 'Arrive: Summon 1 Tier 2 Fernfolk unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('fernfolk', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('fernfolk', { maxTier: 2 })) })],
    art: ['insect', pal('grove', { c: 0xffe066, c2: 0x15101f, a: 0x7cc96a, kind: 'beetle', glow: true })],
  }),
  U('ff_cherries', 'Fernfolk Cherries', 'grove', 'Plant', 2, 300, 1200, 'rare', {
    ...ff(), text: 'Fall: If this card was not used as Stack material, summon 1 Tier 3 or lower Fernfolk unit from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', UF('fernfolk', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => !asMat(c) && c.canSummonFrom('deck', UF('fernfolk', { maxTier: 3 })) })],
    art: ['sprout', pal('grove', { c: 0xd8432f, c2: 0x3b6a2a, a: 0xff86dd, size: 0.8 })],
  }),
  U('ff_moth', 'Fernfolk Mothwing', 'grove', 'Insect', 3, 1300, 2000, 'common', {
    ...ff(), text: 'When this card is sent to the grave as Stack material: add 1 Fernfolk Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search(ST('fernfolk')); }, { nameOnce: true, cond: (c) => asMat(c) && c.deck(c.me, ST('fernfolk')).length > 0 })],
    art: ['insect', pal('grove', { c: 0x9fe3a0, c2: 0x3b6a2a, a: 0xffe066, kind: 'moth' })],
  }),
  U('ff_bamboo', 'Fernfolk Bamboo Sentinel', 'grove', 'Plant', 4, 1800, 3000, 'epic', {
    ...ff(), text: 'Quick (once per turn): When your opponent activates a Spell or Trap card: send this card to the grave; negate it.',
    fx: [quick('activate', function* (c) { yield* c.toGrave(c.uid); c.negateLink(c.eventLink()); }, { cond: (c) => { const a = activation(c); return !!a && (a.d.kind === 'spell' || a.d.kind === 'trap'); } })],
    art: ['treant', pal('grove', { c: 0x7cc96a, c2: 0x3b6a2a, a: 0xffe066, size: 0.9 })],
  }),
  S('ff_glade', 'Fernfolk Glade', 'terrain', 'rare', {
    ...ff(), theme: 'forest', text: 'Fernfolk units gain 200 ATK.\nOnce per turn (Act): Add 1 Tier 3 or lower Fernfolk unit from your deck to your hand.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'fernfolk') ? { atk: 200 } : null)),
      act(function* (c) { yield* c.search(UF('fernfolk', { maxTier: 3 })); }, { once: true, cond: (c) => c.deck(c.me, UF('fernfolk', { maxTier: 3 })).length > 0 }),
    ],
    art: ['icon', { i: 'leaf', c: 0x7cc96a, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  S('ff_bloom', 'Fernfolk Bloom', 'normal', 'common', {
    ...ff(), text: 'Summon 1 Tier 3 or lower Fernfolk unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('fernfolk', { maxTier: 3 })); }, { cond: (c) => c.canSummonFrom('deck', UF('fernfolk', { maxTier: 3 })) })],
    art: ['icon', { i: 'flower', c: 0xff86dd, c2: 0x3b6a2a, a: 0xffe066 }],
  }),
  T('ff_thicket', 'Fernfolk Thicket', 'normal', 'common', {
    ...ff(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Tier 3 or lower Fernfolk unit from your deck.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('deck', UF('fernfolk', { maxTier: 3 })); })],
    art: ['icon', { i: 'thorn', c: 0x3b6a2a, c2: 0x7cc96a, a: 0xffe066 }],
  }),
  T('ff_pollen', 'Fernfolk Pollen Veil', 'normal', 'rare', {
    ...ff(), text: 'When your opponent activates a card or effect, if you control a Fernfolk unit: negate it. Then, if you control a Fernfolk Forge unit, summon 1 Tier 3 or lower Fernfolk unit from your deck.',
    fx: [cast(function* (c) {
      c.negateLink(c.eventLink());
      if (forgeUnit('fernfolk')(c) && c.canSummonFrom('deck', UF('fernfolk', { maxTier: 3 }))) yield* c.summonFrom('deck', UF('fernfolk', { maxTier: 3 }));
    }, { when: 'activate', cond: (c) => c.units(c.me, { arch: 'fernfolk' }).length > 0 })],
    art: ['icon', { i: 'cloud', c: 0xffe066, c2: 0x7cc96a, a: 0xff86dd }],
  }),
  M('ff_wildbeast', 'Fernfolk Wildbeast', 'grove', 'Beast', 5, 2200, 4000, 'epic', stackOf('fernfolk'), {
    ...ff(), text: `${stackText('Fernfolk', 5)}\nQuick (once per turn): When your opponent activates a Spell card: send the top 2 cards of your deck to the grave; negate it.`,
    fx: [quick('spell', function* (c) { yield* c.mill(2); c.negateLink(c.eventLink()); }, { cond: (c) => c.deck(c.me).length >= 2 })],
    art: ['beast', pal('grove', { c: 0x7cc96a, c2: 0x3b6a2a, a: 0xffe066, horns: true, leaves: true, tail: true })],
  }),
  M('ff_barkguard', 'Fernfolk Barkguard', 'grove', 'Beast', 6, 2400, 5000, 'epic', stackOf('fernfolk'), {
    ...ff(), text: `${stackText('Fernfolk', 6)}\nQuick (once per turn): When your opponent activates a Trap card: banish 2 cards from your grave; negate it.`,
    fx: [quick('trap', function* (c) {
      const g = c.grave(c.me).filter((u) => c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', count: 2, min: 2, ai: 'low', prompt: 'Banish 2 cards from your grave' }));
      c.negateLink(c.eventLink());
    }, { cond: (c) => c.grave(c.me).filter((u) => c.canBanish(u)).length >= 2 })],
    art: ['beast', pal('grove', { c: 0x8f6a4a, c2: 0x3b6a2a, a: 0x7cc96a, bulk: 1.3, moss: true, trees: true })],
  }),
  M('ff_mossback', 'Fernfolk Mossback', 'grove', 'Beast', 7, 2600, 6000, 'rare', stackOf('fernfolk'), {
    ...ff(), text: `${stackText('Fernfolk', 7)}\nQuick (once per turn): When your opponent activates a unit effect: send 1 Fernfolk card from your hand to the grave; negate it.`,
    fx: [quick('effect', function* (c) {
      yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'fernfolk' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Fernfolk card to the grave' }));
      c.negateLink(c.eventLink());
    }, { cond: (c) => c.hand(c.me, { arch: 'fernfolk' }).length > 0 })],
    art: ['beast', pal('grove', { c: 0x5f645e, c2: 0x7cc96a, a: 0xffe066, bulk: 1.5, moss: true, trees: true })],
  }),
  B('ff_elder', 'Fernfolk Elder Grove', 'grove', 'Plant', 9, 3000, 7000, 'legendary', [UF('fernfolk', { mono: true }), UF('fernfolk', { mono: true })], '2 Fernfolk Forge units', {
    ...ff(), limit: 1, text: 'Bond: 2 Fernfolk Forge units.\nQuick (once per turn): When your opponent activates a card or effect: banish 1 card from your grave; negate it.',
    fx: [quick('activate', function* (c) {
      const g = c.grave(c.me).filter((u) => c.canBanish(u));
      yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 card from your grave' }));
      c.negateLink(c.eventLink());
    }, { cond: (c) => c.grave(c.me).some((u) => c.canBanish(u)) })],
    art: ['treant', pal('grove', { c: 0x5a3d2a, c2: 0x7cc96a, a: 0xff86dd, size: 1.5 })],
  }),

  // ================================================================ GORGEMAW
  U('gm_king', 'Gorgemaw King', 'ember', 'Beast', 8, 3000, 6000, 'legendary', {
    ...gm(), limit: 1, text: `${MAW_TEXT('1 unit in your grave')}\nQuick (once per turn): When your opponent activates a card or effect: send 1 unit equipped to this card to the grave; negate it.`,
    fx: [devour(preyIn(mine)), mawAura, quick('activate', function* (c) { if (yield* spendEquip(c)) c.negateLink(c.eventLink()); }, { cond: hasEquip })],
    art: ['beast', pal('ember', { c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066, horns: true, bulk: 1.4, shadow: true })],
  }),
  U('gm_bull', 'Gorgemaw Bullhorn', 'ember', 'Warrior', 7, 2600, 5000, 'epic', {
    ...gm(), text: `${MAW_TEXT('1 Warrior or Gorgemaw unit in your grave')}\nAct (once per turn): Send 1 unit equipped to this card to the grave; add 1 Gorgemaw card from your deck to your hand.`,
    fx: [
      devour(preyIn(mine, { fn: (s, u, card, d) => d.kin === 'Warrior' || d.arch === 'gorgemaw' })), mawAura,
      act(function* (c) { if (yield* spendEquip(c)) yield* c.search({ arch: 'gorgemaw' }); }, { once: true, cond: (c) => hasEquip(c) && c.deck(c.me, { arch: 'gorgemaw' }).length > 0 }),
    ],
    art: ['knight', pal('ember', { c: 0x8c2a1f, c2: 0x3b3f45, a: 0xffb259, helm: 'horns', weapon: 'axe', size: 1.25 })],
  }),
  U('gm_reaper', 'Gorgemaw Reaper', 'ember', 'Fiend', 7, 2500, 5000, 'epic', {
    ...gm(), text: `${MAW_TEXT('1 unit in your opponent\'s grave')}\nAct (once per turn): Send 1 unit equipped to this card to the grave; destroy 1 Spell or Trap card your opponent controls.`,
    fx: [
      devour(preyIn(theirs)), mawAura,
      act(function* (c) { if (yield* spendEquip(c)) { const [t] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' }); if (t != null) yield* c.destroy(t); } }, { once: true, cond: (c) => hasEquip(c) && c.backs(c.opp).length > 0 }),
    ],
    art: ['imp', pal('ember', { c: 0x2b2f3a, c2: 0x8c2a1f, a: 0xffb259, horns: true, wings: true, size: 1.2 })],
  }),
  U('gm_thornbloom', 'Gorgemaw Thornbloom', 'ember', 'Plant', 7, 2400, 5500, 'rare', {
    ...gm(), text: `${MAW_TEXT('1 Plant or Gorgemaw unit in your grave')}\nAct (once per turn): Send 1 unit equipped to this card to the grave; summon 1 Gorgemaw unit from your grave (not Gorgemaw Thornbloom).`,
    fx: [
      devour(preyIn(mine, { fn: (s, u, card, d) => d.kin === 'Plant' || d.arch === 'gorgemaw' })), mawAura,
      act(function* (c) { if (yield* spendEquip(c)) yield* c.summonFrom('grave', notId(UF('gorgemaw'), 'gm_thornbloom')); }, { once: true, cond: (c) => hasEquip(c) && c.canSummonFrom('grave', notId(UF('gorgemaw'), 'gm_thornbloom')) }),
    ],
    art: ['treant', pal('ember', { c: 0x8c2a1f, c2: 0x3b6a2a, a: 0xff86dd, size: 1.15 })],
  }),
  U('gm_scalewyrm', 'Gorgemaw Scalewyrm', 'ember', 'Dragon', 7, 2700, 5000, 'rare', {
    ...gm(), text: `${MAW_TEXT('1 Dragon or Gorgemaw unit in your grave')}\nAct (once per turn): Send 1 unit equipped to this card to the grave; destroy 1 unit your opponent controls.`,
    fx: [
      devour(preyIn(mine, { fn: (s, u, card, d) => d.kin === 'Dragon' || d.arch === 'gorgemaw' })), mawAura,
      act(function* (c) { if (yield* spendEquip(c)) { const [t] = yield* c.choose(c.units(c.opp), { kind: 'target', ai: 'high', prompt: 'Destroy 1 unit' }); if (t != null) yield* c.destroy(t); } }, { once: true, cond: (c) => hasEquip(c) && c.units(c.opp).length > 0 }),
    ],
    art: ['drake', pal('ember', { c: 0x8c2a1f, c2: 0xd9a03c, a: 0xffe066, wings: true, spikes: true, size: 1.2 })],
  }),
  U('gm_stray', 'Gorgemaw Stray', 'ember', 'Beast', 4, 1500, 2500, 'common', {
    ...gm(), text: 'Arrive: Send 1 Gorgemaw unit from your deck to the grave. Once per turn by name.\nFall: Equip this card to a Gorgemaw unit you control. Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.bury(UF('gorgemaw')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('gorgemaw')).length > 0 }),
      fall(function* (c) {
        const [to] = yield* c.choose(myMaws(c), { kind: 'pick', ai: 'best', prompt: 'Equip to which Gorgemaw?' });
        if (to != null) yield* equipTo(c, c.uid, to);
      }, { nameOnce: true, cond: (c) => myMaws(c).length > 0 && backSlot(c) }),
    ],
    art: ['beast', pal('ember', { c: 0xb98c5a, c2: 0x8c2a1f, a: 0xffe066, ears: true, tail: true })],
  }),
  U('gm_cub', 'Gorgemaw Cub', 'ember', 'Beast', 3, 1000, 2000, 'common', {
    ...gm(), text: 'Arrive: Add 1 Gorgemaw unit from your deck to your hand (not Gorgemaw Cub). Once per turn by name.',
    fx: [arriveSearch(notId(UF('gorgemaw'), 'gm_cub'))],
    art: ['beast', pal('ember', { c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066, ears: true, size: 0.7 })],
  }),
  S('gm_hunt', 'Gorgemaw Hunt', 'normal', 'common', {
    ...gm(), text: 'Add 1 Gorgemaw card from your deck to your hand, then send 1 unit from your deck to the grave.',
    fx: [cast(function* (c) { yield* c.search({ arch: 'gorgemaw' }); yield* c.bury({ kind: 'unit', mono: false }); }, { cond: (c) => c.deck(c.me, { arch: 'gorgemaw' }).length > 0 })],
    art: ['icon', { i: 'fang', c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  S('gm_den', 'Gorgemaw Den', 'terrain', 'rare', {
    ...gm(), theme: 'crimson', text: 'Gorgemaw units gain 300 ATK.\nOnce per turn (Act): Equip 1 unit from your grave to a Gorgemaw unit you control.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'gorgemaw') ? { atk: 300 } : null)),
      act(function* (c) { yield* feedOne(c, preyIn(mine)(c)); }, { once: true, cond: (c) => myMaws(c).length > 0 && backSlot(c) && preyIn(mine)(c).length > 0 }),
    ],
    art: ['icon', { i: 'nest', c: 0x8c2a1f, c2: 0x3b3f45, a: 0xffe066 }],
  }),
  S('gm_feast', 'Gorgemaw Feast', 'quick', 'rare', {
    ...gm(), text: 'Equip 1 unit from either player\'s grave to a Gorgemaw unit you control, then draw 1 card.',
    fx: [cast(function* (c) { if (yield* feedOne(c, preyIn(both)(c))) yield* c.draw(1); }, { cond: (c) => myMaws(c).length > 0 && backSlot(c) && preyIn(both)(c).length > 0 })],
    art: ['icon', { i: 'goblet', c: 0x8c2a1f, c2: 0xd9a03c, a: 0xffe066 }],
  }),
  T('gm_roar', 'Gorgemaw Roar', 'normal', 'common', {
    ...gm(), text: 'When an opponent\'s unit declares an attack: destroy the attacking unit. Then, if you control a Gorgemaw unit, equip the destroyed unit to it; otherwise, summon 1 Gorgemaw unit from your hand or grave.',
    fx: [onAttack(function* (c, a) {
      yield* c.destroy(a);
      if (!myMaws(c).length) {
        if (c.canSummonFrom(['hand', 'grave'], UF('gorgemaw'))) yield* c.summonFrom(['hand', 'grave'], UF('gorgemaw'));
        return;
      }
      if (c.s.cards[a] && c.s.cards[a].zone === 'grave' && backSlot(c)) {
        const [to] = yield* c.choose(myMaws(c), { kind: 'pick', ai: 'best', prompt: 'Equip it to which Gorgemaw?' });
        if (to != null) yield* equipTo(c, a, to);
      }
    })],
    art: ['icon', { i: 'paw', c: 0xd9a03c, c2: 0x8c2a1f, a: 0xffe066 }],
  }),
  B('gm_chimera', 'Gorgemaw Chimera', 'ember', 'Beast', 9, 3000, 6500, 'epic', [UF('gorgemaw'), UF('gorgemaw')], '2 Gorgemaw units', {
    ...gm(), text: 'Bond: 2 Gorgemaw units.\nArrive: Equip up to 2 units from either player\'s grave to this card.\nGains 700 ATK for each unit equipped to it.',
    fx: [
      arrive(function* (c) {
        for (let i = 0; i < 2 && backSlot(c); i++) {
          const [u] = yield* c.choose(preyIn(both)(c), { kind: 'pick', ai: 'best', prompt: 'Equip 1 unit from a grave' });
          if (u == null || !(yield* equipTo(c, u))) return;
        }
      }, { cond: (c) => backSlot(c) && preyIn(both)(c).length > 0 }),
      mawAura,
    ],
    art: ['beast', pal('ember', { c: 0xd9a03c, c2: 0x2b2f3a, a: 0xffe066, horns: true, wings: true, tail: true, bulk: 1.4 })],
  }),
  M('gm_packleader', 'Gorgemaw Packleader', 'ember', 'Beast', 7, 2600, 5000, 'rare', stackOf('gorgemaw'), {
    ...gm(), text: `${stackText('Gorgemaw', 7)}\nArrive: Equip 1 unit from your grave to this card.\nGains 700 ATK for each unit equipped to it.`,
    fx: [arrive(function* (c) { const [u] = yield* c.choose(preyIn(mine)(c), { kind: 'pick', ai: 'best', prompt: 'Equip 1 unit from your grave' }); if (u != null) yield* equipTo(c, u); }, { cond: (c) => backSlot(c) && preyIn(mine)(c).length > 0 }), mawAura],
    art: ['beast', pal('ember', { c: 0x8c2a1f, c2: 0xd9a03c, a: 0xffe066, ears: true, tail: true, bulk: 1.2 })],
  }),

  // ================================================================ SKYRIG
  U('sk_gadgeteer', 'Skyrig Gadgeteer', 'ember', 'Machine', 3, 1000, 1500, 'common', {
    ...sk(), text: 'Arrive: Add 1 Skyrig Spell or Trap from your deck to your hand. Once per turn by name.\nWhen this card is sent to the grave as Stack material: add 1 Skyrig unit from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('skyrig')), fall(function* (c) { yield* c.search(UF('skyrig')); }, { nameOnce: true, cond: (c) => asMat(c) && c.deck(c.me, UF('skyrig')).length > 0 })],
    art: ['bot', pal('ember', { c: 0xd9a03c, c2: 0x2f7fd8, a: 0xffe066, type: 'drone', size: 0.8 })],
  }),
  U('sk_rocketeer', 'Skyrig Rocketeer', 'ember', 'Beast', 4, 1600, 2500, 'common', {
    ...sk(), text: 'Arrive: Send 1 Skyrig card from your deck to the grave. Once per turn by name.\nWhen this card is sent to the grave as Stack material: summon 1 Tier 4 or lower Skyrig unit from your grave (not Skyrig Rocketeer). Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.bury({ arch: 'skyrig' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'skyrig' }).length > 0 }),
      fall(function* (c) { yield* c.summonFrom('grave', notId(UF('skyrig', { maxTier: 4 }), 'sk_rocketeer')); }, { nameOnce: true, cond: (c) => asMat(c) && c.canSummonFrom('grave', notId(UF('skyrig', { maxTier: 4 }), 'sk_rocketeer')) }),
    ],
    art: ['beast', pal('ember', { c: 0xb98c5a, c2: 0xd8432f, a: 0x2f7fd8, ears: true, tail: true, wings: true })],
  }),
  U('sk_hound', 'Skyrig Sea Hound', 'ember', 'Beast', 4, 1700, 2800, 'common', {
    ...sk(), text: 'Ambush: When your opponent summons a unit, if you control a Skyrig Forge unit: summon this card from your hand.',
    fx: [ambush('summon', function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && forgeUnit('skyrig')(c) })],
    art: ['beast', pal('ember', { c: 0x5f645e, c2: 0x2f7fd8, a: 0xffe066, ears: true, tail: true })],
  }),
  U('sk_deckhand', 'Skyrig Deckhand', 'ember', 'Warrior', 4, 1500, 3000, 'rare', {
    ...sk(), text: 'When this card is sent to the grave as Stack material: draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: asMat })],
    art: ['knight', pal('ember', { c: 0xb98c5a, c2: 0x2f7fd8, a: 0xffe066, helm: 'bandana', weapon: 'hammer', patch: true })],
  }),
  U('sk_parrot', 'Skyrig Parrot', 'ember', 'Bird', 2, 600, 1200, 'common', {
    ...sk(), text: 'Arrive: Add 1 Skyrig unit from your deck to your hand (not Skyrig Parrot). Once per turn by name.',
    fx: [arriveSearch(notId(UF('skyrig'), 'sk_parrot'))],
    art: ['bird', pal('ember', { c: 0xd8432f, c2: 0x2f7fd8, a: 0xffe066, kind: 'finch', crest: true })],
  }),
  S('sk_map', 'Skyrig Treasure Map', 'normal', 'common', {
    ...sk(), text: 'Add 1 Skyrig unit from your deck to your hand.',
    fx: [castSearch(UF('skyrig'))],
    art: ['icon', { i: 'map', c: 0xd9a03c, c2: 0x8c2a1f, a: 0x2f7fd8 }],
  }),
  S('sk_hangar', 'Skyrig Hangar', 'terrain', 'rare', {
    ...sk(), theme: 'harbor', text: 'Skyrig units gain 300 ATK.\nOnce per turn (Act): Send 1 Skyrig card from your hand to the grave; draw 1 card.',
    fx: [
      cast(function* () {}),
      aura((s, src, t) => (unitUp(t) && isArch(t, 'skyrig') ? { atk: 300 } : null)),
      act(function* (c) {
        yield* c.discardCards(yield* c.choose(c.hand(c.me, { arch: 'skyrig' }), { kind: 'discard', ai: 'low', prompt: 'Send 1 Skyrig card to the grave' }));
        yield* c.draw(1);
      }, { once: true, cond: (c) => c.hand(c.me, { arch: 'skyrig' }).length > 0 }),
    ],
    art: ['icon', { i: 'anchor', c: 0x2f7fd8, c2: 0xd9a03c, a: 0xffe066 }],
  }),
  S('sk_flare', 'Skyrig Flare', 'quick', 'rare', {
    ...sk(), text: 'If you control a Skyrig Forge unit: destroy 1 Spell or Trap card your opponent controls.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { target: oppBack(), cond: forgeUnit('skyrig') })],
    art: ['icon', { i: 'comet', c: 0xd8432f, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  T('sk_salvage', 'Skyrig Salvage', 'normal', 'common', {
    ...sk(), text: 'Summon 1 Skyrig unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('skyrig')); }, { cond: (c) => c.canSummonFrom('grave', UF('skyrig')) })],
    art: ['icon', { i: 'hook', c: 0x8f958c, c2: 0x2f7fd8, a: 0xffe066 }],
  }),
  M('sk_captain', 'Skyrig Captain Corva', 'ember', 'Beast', 8, 3000, 6000, 'legendary', stackOf('skyrig'), {
    ...sk(), limit: 1, text: `${stackText('Skyrig', 8)}\nArrive: Summon 1 Skyrig unit from your grave.\nAct (once per turn): Destroy 1 card your opponent controls.`,
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', UF('skyrig')); }, { cond: (c) => c.canSummonFrom('grave', UF('skyrig')) }),
      act(function* (c) { if (c.target != null) yield* c.destroy(c.target); }, { once: true, target: oppField() }),
    ],
    art: ['knight', pal('ember', { c: 0xb98c5a, c2: 0x2f7fd8, a: 0xffe066, helm: 'tricorn', weapon: 'sword', cape: 0x8c2a1f, ears: true, size: 1.35 })],
  }),
  M('sk_flagship', 'Skyrig Flagship', 'ember', 'Machine', 8, 2800, 6500, 'epic', stackOf('skyrig'), {
    ...sk(), text: `${stackText('Skyrig', 8)}\nArrive: Return 1 card your opponent controls to the hand.\nFall: Add 1 Skyrig card from your grave to your hand.`,
    fx: [
      arrive(function* (c) { if (c.target != null) yield* c.bounce(c.target); }, { target: oppField() }),
      fall(function* (c) { yield* c.recover({ arch: 'skyrig' }); }, { cond: (c) => c.grave(c.me, { arch: 'skyrig', fn: (s, u) => u !== c.uid }).length > 0 }),
    ],
    art: ['bot', pal('ember', { c: 0xb98c5a, c2: 0x2f7fd8, a: 0xffe066, type: 'drone', size: 1.5 })],
  }),
  M('sk_gunner', 'Skyrig Gunner', 'ember', 'Machine', 6, 2200, 4500, 'rare', stackOf('skyrig'), {
    ...sk(), text: `${stackText('Skyrig', 6)}\nWhen this card destroys a unit by battle: your opponent takes 800 damage.`,
    fx: [kill(function* (c) { yield* c.damage(c.opp, 800); })],
    art: ['bot', pal('ember', { c: 0x5f645e, c2: 0xd8432f, a: 0xffe066, type: 'mech' })],
  }),
  M('sk_pilot', 'Skyrig Ace Pilot', 'ember', 'Bird', 7, 2500, 5000, 'rare', stackOf('skyrig'), {
    ...sk(), text: `${stackText('Skyrig', 7)}\nArrive: Add 1 Skyrig card from your grave to your hand.`,
    fx: [arrive(function* (c) { yield* c.recover({ arch: 'skyrig' }); }, { cond: (c) => c.grave(c.me, { arch: 'skyrig' }).length > 0 })],
    art: ['bird', pal('ember', { c: 0xd9a03c, c2: 0x2f7fd8, a: 0xffe066, kind: 'hawk', crest: true })],
  }),
];

for (const c of LIST) if (!c.kw) c.kw = [];

export const EX_B_SET = LIST.map((c) => ({ set: 'ex', ...c }));
export const ARCHES_EX_B = {
  warstone: { name: 'Warstone', el: 'stone', blurb: 'Mountain warriors who grow stronger, for good, with every battle they win.' },
  ironvine: { name: 'Ironvine', el: 'grove', blurb: 'Jungle warrior women who hit hard, pierce through and answer to their queen.' },
  tickblade: { name: 'Tickblade', el: 'stone', blurb: 'Clockwork ninjas that act when they are used as Stack material.' },
  cogsworn: { name: 'Cogsworn', el: 'stone', blurb: 'Machine soldiers: when one falls, the next one marches in from the deck.' },
  toolbot: { name: 'Toolbots', el: 'stone', blurb: 'Red, Yellow and Green robots that fetch each other, and Bond into their Trinity.' },
  fernfolk: { name: 'Fernfolk', el: 'grove', blurb: 'Tiny forest folk that Stack into guardians who negate Spells, Traps and effects.' },
  gorgemaw: { name: 'Gorgemaw', el: 'ember', blurb: 'Great beasts that eat units from the grave and wear them as armour.' },
  skyrig: { name: 'Skyrig Crew', el: 'ember', blurb: 'An airship crew that Stacks into its captain and flagship, and acts as Stack material.' },
};
export const DECKS_EX_B = buildDecks(LIST, {
  warstone: { name: 'Warstone Warband', master: 'Warstone Summit', mascot: 'wr_king', blurb: 'Win a battle, and every Warstone gets stronger for good.' },
  ironvine: { name: 'Ironvine Tribe', master: 'Ironvine Empire', mascot: 'iv_queen', blurb: 'Hard-hitting warriors with Pierce, led by their queen.' },
  tickblade: { name: 'Tickblade Clan', master: 'Tickblade Shogunate', mascot: 'tk_shogun', blurb: 'Stack Summon again and again: the ninjas act as they go.' },
  cogsworn: { name: 'Cogsworn Legion', master: 'Cogsworn Iron Legion', mascot: 'cg_gigant', blurb: 'Every Cogsworn that falls calls the next one.' },
  toolbot: { name: 'Toolbot Trio', master: 'Toolbot Factory', mascot: 'tl_trinity', blurb: 'Red finds Yellow, Yellow finds Green, Green finds Red.' },
  fernfolk: { name: 'Fernfolk Grove', master: 'Fernfolk Elders', mascot: 'ff_wildbeast', blurb: 'Small forest folk Stack into guardians that say no.' },
  gorgemaw: { name: 'Gorgemaw Pack', master: 'Gorgemaw Royal Feast', mascot: 'gm_king', blurb: 'Eat units from the grave and grow 700 ATK for each one.' },
  skyrig: { name: 'Skyrig Crew', master: 'Skyrig Armada', mascot: 'sk_captain', blurb: 'Stack into the captain and the flagship, again and again.' },
});
export const SOLO_EX_B = buildSolo(LIST, {
  warstone: { path: 'The Warstone Summit', mascot: 'wr_king', people: [['Brok', 'Recruit', 'Brok has never lost a fight. He has had one.'], ['Hild', 'Shield Wall', 'Her warriors only get stronger.'], ['Thane Orrin', 'War Chief', 'He climbed the summit one battle at a time.'], ['The Summit King', 'Mountain Lord', 'Every battle he wins, his whole band grows.']] },
  ironvine: { path: 'The Ironvine Jungle', mascot: 'iv_queen', people: [['Tala', 'Scout', 'She saw you before you saw the jungle.'], ['Mira', 'Swordmaiden', 'Her blade bites deeper than it should.'], ['Sabeth', 'Tiger Rider', 'She and her tiger hunt as one.'], ['Queen Ysolde', 'Ironvine Queen', 'The whole tribe answers to her.']] },
  tickblade: { path: 'The Clockwork Castle', mascot: 'tk_shogun', people: [['Kiri', 'Lookout', 'Kiri winds up the guards at dawn.'], ['Hachi', 'Merchant', 'He sells blueprints, and the ninjas to build them.'], ['Lord Tenmon', 'Chancellor', 'He Stacks his guards into a shogun.'], ['The Iron Shogun', 'Clockwork Lord', 'Every Stack Summon draws him another card.']] },
  cogsworn: { path: 'The Cogsworn Front', mascot: 'cg_gigant', people: [['Pike', 'Gearsmith', 'Pike oils every soldier before the march.'], ['Vosk', 'Accelerator', 'When one soldier falls, Vosk sends the next.'], ['Marshal Brann', 'Commander', 'His legion never runs out of soldiers.'], ['The Gearframe', 'Iron Emperor', 'The giant of the legion, built from all of them.']] },
  toolbot: { path: 'The Toolbot Factory', mascot: 'tl_trinity', people: [['Rusty', 'Apprentice', 'Rusty has only built the red one so far.'], ['Ada', 'Line Manager', 'Her assembly line never stops.'], ['Professor Volt', 'Inventor', 'He built all three, and one more in gold.'], ['The Trinity', 'Three in One', 'Red, Yellow and Green, together at last.']] },
  fernfolk: { path: 'The Fernfolk Grove', mascot: 'ff_wildbeast', people: [['Pip', 'Snail Keeper', 'Pip moves slowly, but brings friends.'], ['Bramble', 'Beekeeper', 'Her bees call the little folk out.'], ['Old Moss', 'Grove Warden', 'He says no to Spells, and to Traps.'], ['The Elder Grove', 'Forest Heart', 'Nothing happens in the grove without her say.']] },
  gorgemaw: { path: 'The Gorgemaw Feast', mascot: 'gm_king', people: [['Grub', 'Cub Handler', 'Grub feeds the cubs, and keeps his fingers.'], ['Rhoska', 'Bull Tamer', 'Her bull wears its last meal as armour.'], ['Morg', 'Reaper', 'He eats from your grave, not his.'], ['The Gorgemaw King', 'Feast Lord', 'Every unit it eats makes it stronger.']] },
  skyrig: { path: 'The Skyrig Voyage', mascot: 'sk_captain', people: [['Wren', 'Deckhand', 'Wren swabs the deck between Stack Summons.'], ['Gizmo', 'Gadgeteer', 'He builds the ships from spare parts.'], ['First Mate Dace', 'Gunner', 'Her cannons fire every time she wins a battle.'], ['Captain Corva', 'Skyrig Captain', 'The captain of the airship takes the wheel.']] },
});
