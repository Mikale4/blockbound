// Newest Tide archetypes.
//   Night Parade   yokai who climb back out of the grave for a price in LP       (Mayakashi)
//   Genesis Wave   units whose ATK becomes exactly 2500                           (Regenesis)
//   Virtual Realm  wyrms and seers who banish each other to appear               (Virtual World)
//   Mischief Kids  kids who Bond together and tag each other in and out          (Prank-Kid)
//   Serpent Rite   shrine priests who Rite Summon the serpent gods               (Mitsurugi)
//   Moonrise       moon creatures you draw, which reveal and summon themselves  (Raise Moon; most of
//                  its cards are in set-cx-c.js)
//   Silvertide     moonlit sea creatures that gather Charge every turn and spend it on power
//                  (Blockbound's own; these cards began as Moonrise cards)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atStart, atEnd, watch, echo, handAct, vanish, canSelf,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, countArch, arriveSearch, fallSearch, castSearch, onAttack, onSummon, buildDecks, buildSolo, archOffer } from './nxkit.js';

const np = A('nightparade'), gn = A('genesis'), vr = A('vrealm'), pk = A('mischief'), sr = A('serprite'), mr = A('moonrise'), st = A('silvertide');

// ---- Night Parade: Echo, pay LP to come back from the grave.
const npEcho = (lp) => echo(function* (c) { yield* c.payLp(lp); if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.lp(c.me) > lp });
// ---- Genesis: set a unit's ATK to exactly 2500 until the end of the turn.
function* to2500(c, u) { if (live(c, u)) { const d = 2500 - c.atk(u); if (d) yield* c.buff(u, d, 0); } }
const printed2500 = (s, u) => !!s.cards[u] && CARDS[s.cards[u].id].atk === 2500;
// ---- Virtual Realm: banish Virtual Realm cards from the hand and/or grave as a cost.
const vrFuel = (c) => [...c.hand(c.me, { arch: 'vrealm' }), ...c.grave(c.me, { arch: 'vrealm' })].filter((u) => u !== c.uid && c.canBanish(u));
const vrSelf = (n) => handAct(function* (c) {
  const p = yield* c.choose(vrFuel(c), { kind: 'pick', count: n, min: n, ai: 'low', prompt: `Banish ${n} Virtual Realm card${n > 1 ? 's' : ''} from your hand and/or grave` });
  if (p.length < n) return;
  yield* c.banish(p);
  if (canSelf(c)) yield* c.summon(c.uid);
}, { nameOnce: true, cond: (c) => canSelf(c) && vrFuel(c).length >= n });
const vrText = (n) => `Hand Act: Banish ${n} other Virtual Realm card${n > 1 ? 's' : ''} from your hand and/or grave; summon this card. Once per turn by name.`;
// ---- Silvertide: Charge on Silvertide cards (units, back row and Terrain).
const tideCharge = (s, side) => Object.values(s.cards).filter((x) => x.side === side && (x.zone === 'unit' || x.zone === 'back' || x.zone === 'terrain') && CARDS[x.id].arch === 'silvertide').reduce((n, x) => n + (x.counters || 0), 0);
const tideCards = (c) => [...c.units(c.me, { arch: 'silvertide' }), ...c.backs(c.me, { arch: 'silvertide' })];
function* spendTide(c, n) {
  for (const u of tideCards(c)) { if (n <= 0) break; const k = Math.min(n, c.counters(u)); if (k > 0 && (yield* c.spendCharge(u, k))) n -= k; }
  return n <= 0;
}

const LIST = [
  // ================================================================ NIGHT PARADE
  U('np_kappa', 'Night Parade Kappa', 'tide', 'Zombie', 2, 700, 1500, 'common', {
    ...np(), text: 'Arrive: Send 1 Night Parade unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(UF('nightparade')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('nightparade')).length > 0 })],
    art: ['lizard', pal('tide', { c: 0x4f9a3e, c2: 0x2f7fd8, size: 0.6 })],
  }),
  U('np_lantern', 'Night Parade Lantern', 'tide', 'Zombie', 3, 1200, 2000, 'common', {
    ...np(), text: 'Echo: Pay 800 LP; summon this card from your grave. Once per turn by name.',
    fx: [npEcho(800)],
    art: ['spirit', pal('tide', { c: 0xffe066, c2: 0x9a2a3a, size: 0.65 })],
  }),
  U('np_nurikabe', 'Night Parade Nurikabe', 'tide', 'Zombie', 4, 1000, 6000, 'rare', {
    ...np(), kw: ['guard'], text: 'Guard.\nFall: Summon 1 Night Parade Forge unit from your grave. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', { arch: 'nightparade', mono: true }); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', { arch: 'nightparade', mono: true }) })],
    art: ['golem', pal('tide', { c: 0x5a6272, c2: 0x2f7fd8, windows: true })],
  }),
  U('np_yukionna', 'Night Parade Yuki-Onna', 'tide', 'Zombie', 4, 1700, 3000, 'rare', {
    ...np(), text: 'Arrive: If this card was summoned from the grave, Freeze 1 unit your opponent controls.\nEcho: Pay 1000 LP; summon this card from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.freeze(c.target); }, { target: oppUnit(), cond: (c) => c.from(c.uid) === 'grave' }), npEcho(1000)],
    art: ['spirit', pal('tide', { c: 0xeefaff, c2: 0x9fe3ff, size: 0.9 })],
  }),
  U('np_gashadokuro', 'Night Parade Gashadokuro', 'tide', 'Zombie', 7, 2700, 5000, 'epic', {
    ...np(), text: 'Echo: Banish 2 other Night Parade cards from your grave; summon this card from your grave. Once per turn by name.\nArrive: Destroy 1 unit your opponent controls.',
    fx: [
      echo(function* (c) {
        const g = c.grave(c.me, { arch: 'nightparade' }).filter((u) => u !== c.uid && c.canBanish(u));
        const p = yield* c.choose(g, { kind: 'pick', count: 2, min: 2, ai: 'low', prompt: 'Banish 2 Night Parade cards from your grave' });
        if (p.length < 2) return;
        yield* c.banish(p);
        if (canSelf(c)) yield* c.summon(c.uid);
      }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { arch: 'nightparade' }).filter((u) => u !== c.uid && c.canBanish(u)).length >= 2 }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppUnit() }),
    ],
    art: ['golem', pal('tide', { c: 0xeeeeee, c2: 0x15101f, size: 1.4 })],
  }),
  U('np_nurarihyon', 'Night Parade Lord Nurarihyon', 'tide', 'Zombie', 8, 2900, 6000, 'legendary', {
    ...np(), limit: 1, offer: archOffer('nightparade'), text: 'If you control a Night Parade unit, this needs only 1 offering.\nYour Night Parade units that were summoned from the grave gain 800 ATK.\nAt the end of your turn: summon 1 Night Parade unit from your grave.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'nightparade') && t.flags.from === 'grave' ? { atk: 800 } : null)),
      atEnd(function* (c) { yield* c.summonFrom('grave', UF('nightparade')); }, { cond: (c) => c.canSummonFrom('grave', UF('nightparade')) }),
    ],
    art: ['mage', pal('tide', { c: 0x15101f, c2: 0x9fe3ff, hat: 'crown', staff: true, size: 1.45 })],
  }),
  S('np_march', 'Hundred Demons March', 'normal', 'rare', {
    ...np(), text: 'Pay 500 LP; summon up to 2 Night Parade units from your grave.',
    fx: [cast(function* (c) { yield* c.payLp(500); yield* c.summonFrom('grave', UF('nightparade'), { count: 2, min: 1 }); }, { cond: (c) => c.lp(c.me) > 500 && c.canSummonFrom('grave', UF('nightparade')) })],
    art: ['icon', { i: 'lantern', c: 0xffe066, c2: 0x15101f, a: 0x9a2a3a }],
  }),
  S('np_shrine', 'Haunted Shrine', 'terrain', 'rare', {
    ...np(), theme: 'crimson', text: 'Night Parade units gain 300 ATK.\nOnce per turn (Act): Pay 1000 LP; summon 1 Night Parade Forge unit from your grave.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'nightparade') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.payLp(1000); yield* c.summonFrom('grave', { arch: 'nightparade', mono: true }); }, { once: true, cond: (c) => c.lp(c.me) > 1000 && c.canSummonFrom('grave', { arch: 'nightparade', mono: true }) })],
    art: ['icon', { i: 'temple', c: 0x9a2a3a, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('np_curses', 'Parade of Curses', 'normal', 'common', {
    ...np(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Night Parade unit from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', UF('nightparade')); })],
    art: ['icon', { i: 'skull', c: 0x9fe3ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('np_tengu', 'Night Parade Great Tengu', 'tide', 'Zombie', 6, 2300, 5000, 'epic', { min: 2, some: (d) => d.arch === 'nightparade' }, {
    ...np(), text: 'Stack: 2 or more units, including a Night Parade unit, with Tiers totalling 6.\nEcho: Pay 1000 LP; summon this card from your grave. Once per turn by name.\nArrive: Destroy 1 Spell or Trap your opponent controls.',
    fx: [npEcho(1000), arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['bird', pal('tide', { c: 0x9a2a3a, c2: 0x15101f, kind: 'hawk', size: 1.2 })],
  }),
  B('np_shuten', 'Night Parade Shuten-doji', 'tide', 'Zombie', 8, 2900, 6000, 'epic', [{ kin: 'Zombie' }, { kin: 'Zombie' }], '2 Zombies', {
    ...np(), text: 'Bond: 2 Zombies.\nEcho: Pay 1500 LP; summon this card from your grave. Once per turn by name.\nArrive: Destroy 1 unit your opponent controls.',
    fx: [npEcho(1500), arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppUnit() })],
    art: ['imp', pal('tide', { c: 0x9a2a3a, c2: 0x15101f, horns: true, size: 1.4 })],
  }),

  // ================================================================ GENESIS WAVE
  U('gn_seedling', 'Genesis Seedling', 'tide', 'Aqua', 2, 500, 1500, 'common', {
    ...gn(), text: 'Arrive: Add 1 Genesis Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'genesis', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['sprout', pal('tide', { c: 0x9fe3ff, c2: 0xffffff, size: 0.5 })],
  }),
  U('gn_tidecaller', 'Genesis Tidecaller', 'tide', 'Aqua', 4, 1500, 3000, 'rare', {
    ...gn(), text: 'Act (once per turn): Choose 1 unit you control: its ATK becomes 2500 until the end of the turn.',
    fx: [act(function* (c) { yield* to2500(c, c.target); }, { once: true, target: myUnit({ filter: { maxAtk: 2499 } }) })],
    art: ['mage', pal('tide', { c: 0x9fe3ff, c2: 0x2f5fa8, hat: 'point', staff: true })],
  }),
  U('gn_warden', 'Genesis Warden', 'tide', 'Warrior', 4, 2500, 2500, 'rare', {
    ...gn(), kw: ['sturdy'], text: 'Sturdy.\nFall: Summon 1 Genesis unit with 2500 printed ATK from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', UF('genesis', { fn: (s, u, card, d) => d.atk === 2500 && d.tier <= 5 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('genesis', { fn: (s, u, card, d) => d.atk === 2500 && d.tier <= 5 })) })],
    art: ['knight', pal('tide', { c: 0xffffff, c2: 0x2f5fa8, weapon: 'spear', helm: 'visor' })],
  }),
  U('gn_lord', 'Genesis Lord', 'tide', 'Warrior', 5, 2500, 4000, 'epic', {
    ...gn(), text: 'Hand Act: If you control a unit with exactly 2500 ATK, summon this card.\nArrive: Destroy 1 card your opponent controls.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me).some((u) => c.atk(u) === 2500) }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }),
    ],
    art: ['knight', pal('tide', { c: 0x2f5fa8, c2: 0xffffff, weapon: 'sword', helm: 'crown', size: 1.1 })],
  }),
  U('gn_tyrant', 'Genesis Tyrant', 'tide', 'Dragon', 7, 2500, 6000, 'epic', {
    ...gn(), offer: archOffer('genesis'), text: 'If you control a Genesis unit, this needs only 1 offering.\nYour units whose printed ATK is 2500 have Pierce.\nArrive: Summon 1 Genesis unit with 2500 printed ATK from your deck.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && printed2500(s, t.uid) ? { kw: ['pierce'] } : null)),
      arrive(function* (c) { yield* c.summonFrom('deck', UF('genesis', { fn: (s, u, card, d) => d.atk === 2500 && d.tier <= 5 })); }, { cond: (c) => c.canSummonFrom('deck', UF('genesis', { fn: (s, u, card, d) => d.atk === 2500 && d.tier <= 5 })) }),
    ],
    art: ['drake', pal('tide', { c: 0x2f5fa8, c2: 0x9fe3ff, wings: true, size: 1.3 })],
  }),
  U('gn_prime', 'Regenesis Prime', 'tide', 'Dragon', 8, 2500, 7500, 'legendary', {
    ...gn(), limit: 1, text: 'Arrive: Destroy every unit your opponent controls with 2500 or less ATK.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) <= 2500)); }, { cond: (c) => c.units(c.opp).some((u) => c.atk(u) <= 2500) })],
    art: ['drake', pal('tide', { c: 0xffffff, c2: 0x9fe3ff, a: 0xffe066, wings: true, horns: true, size: 1.55 })],
  }),
  S('gn_wave', 'Wave of Genesis', 'normal', 'common', {
    ...gn(), text: 'Summon 1 Genesis unit with 2500 printed ATK from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('genesis', { fn: (s, u, card, d) => d.atk === 2500 && d.tier <= 5 })); }, { cond: (c) => c.canSummonFrom('deck', UF('genesis', { fn: (s, u, card, d) => d.atk === 2500 && d.tier <= 5 })) })],
    art: ['icon', { i: 'wave', c: 0x9fe3ff, c2: 0x1a1f38, a: 0xffffff }],
  }),
  S('gn_regenesis', 'Regenesis', 'quick', 'rare', {
    ...gn(), text: 'Choose 1 unit on the field: its ATK becomes 2500 until the end of the turn. Then draw 1 card.',
    fx: [cast(function* (c) { yield* to2500(c, c.target); yield* c.draw(1); }, { target: { side: 'any', zone: 'unit', ai: 'high' } })],
    art: ['icon', { i: 'star', c: 0xffffff, c2: 0x2f5fa8, a: 0xffe066 }],
  }),
  T('gn_judgment', 'Genesis Judgment', 'normal', 'rare', {
    ...gn(), text: 'When an opponent\'s unit with more than 2500 ATK declares an attack: destroy it.',
    fx: [onAttack(function* (c, a) { if (live(c, a)) yield* c.destroy(a); }, (c) => c.atk(attacker(c)) > 2500)],
    art: ['icon', { i: 'scale', c: 0x9fe3ff, c2: 0x15101f, a: 0xffffff }],
  }),
  B('gn_titan', 'Genesis Titan', 'tide', 'Aqua', 8, 2500, 8000, 'epic', [{ arch: 'genesis' }, { arch: 'genesis' }], '2 Genesis units', {
    ...gn(), kw: ['guard'], text: 'Bond: 2 Genesis units.\nGuard.\nArrive: Your units with less than 2500 ATK have their ATK become 2500 until the end of the turn.',
    fx: [arrive(function* (c) { for (const u of c.units(c.me).filter((x) => c.atk(x) < 2500)) yield* to2500(c, u); })],
    art: ['golem', pal('tide', { c: 0x2f5fa8, c2: 0xffffff, crown: true, size: 1.5 })],
  }),

  // ================================================================ VIRTUAL REALM
  U('vr_shenshen', 'Virtual Realm Shenshen', 'tide', 'Psychic', 2, 800, 1500, 'common', {
    ...vr(), text: 'When this card is banished: add 1 Virtual Realm card from your deck to your hand. Once per turn by name.',
    fx: [vanish(function* (c) { yield* c.search({ arch: 'vrealm' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'vrealm' }).length > 0 })],
    art: ['spirit', pal('tide', { c: 0x9ff7ff, c2: 0x6a3f9a, size: 0.55 })],
  }),
  U('vr_lulu', 'Virtual Realm Lulu', 'tide', 'Psychic', 5, 1900, 3500, 'rare', {
    ...vr(), text: vrText(1) + '\nArrive: Add 1 Virtual Realm card from your banished cards to your hand.',
    fx: [vrSelf(1), arrive(function* (c) { yield* c.returnBanished({ arch: 'vrealm' }); }, { cond: (c) => c.banished(c.me, { arch: 'vrealm' }).length > 0 })],
    art: ['mage', pal('tide', { c: 0x9ff7ff, c2: 0x6a3f9a, hat: 'point', lantern: true })],
  }),
  U('vr_jiji', 'Virtual Realm Jiji', 'tide', 'Wyrm', 5, 2000, 3000, 'rare', {
    ...vr(), text: vrText(1) + '\nArrive: Send 1 Virtual Realm card from your deck to the grave.',
    fx: [vrSelf(1), arrive(function* (c) { yield* c.bury({ arch: 'vrealm' }); }, { cond: (c) => c.deck(c.me, { arch: 'vrealm' }).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x6a3f9a, c2: 0x9ff7ff, size: 0.9 })],
  }),
  U('vr_xiezhi', 'Virtual Realm Xiezhi', 'tide', 'Wyrm', 6, 2400, 4000, 'epic', {
    ...vr(), text: vrText(2) + '\nArrive: Banish 1 card your opponent controls.',
    fx: [vrSelf(2), arrive(function* (c) { if (live(c, c.target)) yield* c.banish(c.target); }, { target: oppField() })],
    art: ['beast', pal('tide', { c: 0x9ff7ff, c2: 0x2a1048, horns: true, size: 1.1 })],
  }),
  U('vr_qilin', 'Virtual Realm Qilin Emperor', 'tide', 'Wyrm', 8, 2900, 6000, 'legendary', {
    ...vr(), limit: 1, text: vrText(3) + '\nArrive: Banish every Spell and Trap your opponent controls.',
    fx: [vrSelf(3), arrive(function* (c) { yield* c.banish(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['beast', pal('tide', { c: 0xffe066, c2: 0x6a3f9a, horns: true, size: 1.5 })],
  }),
  S('vr_gate', 'Virtual Realm Gate', 'normal', 'rare', {
    ...vr(), text: 'Banish 1 Virtual Realm card from your hand; draw 2 cards.',
    fx: [cast(function* (c) {
      const h = c.hand(c.me, { arch: 'vrealm' }).filter((u) => u !== c.uid && c.canBanish(u));
      const [u] = yield* c.choose(h, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Virtual Realm card from your hand' });
      if (u == null) return;
      yield* c.banish(u); yield* c.draw(2);
    }, { cond: (c) => c.hand(c.me, { arch: 'vrealm' }).some((u) => u !== c.uid && c.canBanish(u)) })],
    art: ['icon', { i: 'portal', c: 0x9ff7ff, c2: 0x2a1048, a: 0xffe066 }],
  }),
  S('vr_portal', 'Virtual Realm Portal', 'quick', 'common', {
    ...vr(), text: 'Summon 1 Virtual Realm unit from your banished cards.',
    fx: [cast(function* (c) { yield* c.summonFrom('banished', UF('vrealm')); }, { cond: (c) => c.canSummonFrom('banished', UF('vrealm')) })],
    art: ['icon', { i: 'orbit', c: 0x9ff7ff, c2: 0x6a3f9a, a: 0xffffff }],
  }),
  T('vr_hexagram', 'Virtual Realm Hexagram', 'normal', 'common', {
    ...vr(), text: 'When your opponent summons a unit: banish 1 Virtual Realm card from your grave; banish that unit.',
    fx: [onSummon(function* (c, u) {
      const g = c.grave(c.me, { arch: 'vrealm' }).filter((x) => c.canBanish(x));
      const [x] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Virtual Realm card from your grave' });
      if (x == null) return;
      yield* c.banish(x);
      if (live(c, u)) yield* c.banish(u);
    }, (c) => c.grave(c.me, { arch: 'vrealm' }).some((x) => c.canBanish(x)))],
    art: ['icon', { i: 'star', c: 0x9ff7ff, c2: 0x15101f, a: 0xff86dd }],
  }),
  M('vr_long', 'Virtual Realm Long', 'tide', 'Wyrm', 8, 2800, 6000, 'epic', { min: 2, some: (d) => d.arch === 'vrealm' }, {
    ...vr(), text: 'Stack: 2 or more units, including a Virtual Realm unit, with Tiers totalling 8.\nArrive: Add up to 2 Virtual Realm cards from your banished cards to your hand.',
    fx: [arrive(function* (c) { yield* c.returnBanished({ arch: 'vrealm' }, { count: 2, min: 1 }); }, { cond: (c) => c.banished(c.me, { arch: 'vrealm' }).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x9ff7ff, c2: 0xffe066, crown: true, size: 1.4 })],
  }),
  B('vr_kauwloon', 'Virtual Realm Kauwloon', 'tide', 'Psychic', 6, 2200, 4500, 'rare', [{ kin: 'Wyrm' }, { kin: 'Psychic' }], '1 Wyrm + 1 Psychic', {
    ...vr(), text: 'Bond: 1 Wyrm + 1 Psychic.\nAct (once per turn): Banish 1 card from your opponent\'s grave; draw 1 card.',
    fx: [act(function* (c) { const g = c.grave(c.opp).filter((u) => c.canBanish(u)); yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from their grave' })); yield* c.draw(1); }, { once: true, cond: (c) => c.grave(c.opp).some((u) => c.canBanish(u)) })],
    art: ['tower', pal('tide', { c: 0x6a3f9a, c2: 0x9ff7ff, size: 1.2 })],
  }),

  // ================================================================ MISCHIEF KIDS
  U('pk_lampy', 'Mischief Kid Lampy', 'tide', 'Spirit', 1, 300, 1000, 'common', {
    ...pk(), text: 'Fall: Summon 1 Mischief Kid unit with a different name from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', UF('mischief', { notId: 'pk_lampy' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('mischief', { notId: 'pk_lampy' })) })],
    art: ['spirit', pal('tide', { c: 0xff7a2c, c2: 0xffe066, size: 0.5 })],
  }),
  U('pk_ripple', 'Mischief Kid Ripple', 'tide', 'Aqua', 2, 600, 1000, 'common', {
    ...pk(), text: 'Arrive: Add 1 Mischief Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'mischief', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['crab', pal('tide', { c: 0x9fe3ff, c2: 0xff86dd, size: 0.5 })],
  }),
  U('pk_whoosh', 'Mischief Kid Whoosh', 'tide', 'Bird', 2, 700, 1000, 'common', {
    ...pk(), text: 'Fall: Return 1 card your opponent controls to the hand. Once per turn by name.',
    fx: [fall(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.bounce(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Return 1 card to the hand' })); }, { nameOnce: true, cond: (c) => [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['bird', pal('tide', { c: 0xd8ff3a, c2: 0x2f5fa8, size: 0.5 })],
  }),
  U('pk_bandleader', 'Mischief Kid Bandleader', 'tide', 'Warrior', 4, 1500, 2500, 'rare', {
    ...pk(), text: 'Act (once per turn): Send 1 other Mischief Kid unit you control to the grave; summon 1 Mischief Kid unit with a different name from your deck.',
    fx: [act(function* (c) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'mischief' }).filter((u) => u !== c.uid), { kind: 'pick', ai: 'low', prompt: 'Send 1 Mischief Kid unit to the grave' });
      if (m == null) return;
      const id = c.d(m).id;
      yield* c.toGrave(m);
      yield* c.summonFrom('deck', UF('mischief', { notId: id }));
    }, { once: true, cond: (c) => c.units(c.me, { arch: 'mischief' }).some((u) => u !== c.uid) && c.deck(c.me, UF('mischief')).length > 0 })],
    art: ['imp', pal('tide', { c: 0xff86dd, c2: 0x2f5fa8, crown: true, size: 0.8 })],
  }),
  S('pk_playtime', 'Playtime!', 'normal', 'rare', {
    ...pk(), text: 'Summon 1 Mischief Kid unit from your deck.',
    fx: [castSummonDeck()],
    art: ['icon', { i: 'dice', c: 0xff86dd, c2: 0x2f5fa8, a: 0xffe066 }],
  }),
  S('pk_candy', 'Candy Break', 'quick', 'common', {
    ...pk(), text: 'Summon 1 Mischief Kid unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('mischief')); }, { cond: (c) => c.canSummonFrom('grave', UF('mischief')) })],
    art: ['icon', { i: 'goblet', c: 0xff86dd, c2: 0xffffff, a: 0xd8ff3a }],
  }),
  T('pk_bigprank', 'Big Prank', 'normal', 'common', {
    ...pk(), text: 'When your opponent summons a unit: Bond Summon 1 Mischief Forge unit, using units you control as materials.',
    fx: [onSummon(function* (c) { yield* c.bondFromForge({ grave: false, f: { arch: 'mischief' } }); }, (c) => c.canBondFromForge(false, false, { arch: 'mischief' }))],
    art: ['icon', { i: 'mask', c: 0xff86dd, c2: 0x15101f, a: 0xffe066 }],
  }),
  B('pk_dodo', 'Mischief Dodo Doodle-Doo', 'tide', 'Bird', 4, 1600, 3000, 'rare', [{ arch: 'mischief' }, { arch: 'mischief' }], '2 Mischief Kid units', {
    ...pk(), text: 'Bond: 2 Mischief Kid units.\nArrive: Summon 1 Mischief Kid unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('mischief')); }, { cond: (c) => c.canSummonFrom('grave', UF('mischief')) })],
    art: ['bird', pal('tide', { c: 0xffe066, c2: 0xff86dd, size: 0.9 })],
  }),
  B('pk_liger', 'Mischief Handsome Liger', 'tide', 'Beast', 6, 2300, 4500, 'epic', [{ arch: 'mischief' }, { arch: 'mischief' }], '2 Mischief cards', {
    ...pk(), text: 'Bond: 2 Mischief units.\nArrive: Destroy 1 card your opponent controls.\nFall: Summon 1 Mischief Kid unit from your grave.',
    fx: [
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }),
      fall(function* (c) { yield* c.summonFrom('grave', UF('mischief')); }, { cond: (c) => c.canSummonFrom('grave', UF('mischief')) }),
    ],
    art: ['beast', pal('tide', { c: 0xff7a2c, c2: 0x2f5fa8, ears: 'point', tail: 'bushy', size: 1.2 })],
  }),
  B('pk_rocketlord', 'Mischief Rocket Lord', 'tide', 'Machine', 8, 2900, 6000, 'legendary', [{ arch: 'mischief' }, { arch: 'mischief' }, { arch: 'mischief' }], '3 Mischief units', {
    ...pk(), limit: 1, text: 'Bond: 3 Mischief units.\nArrive: Return up to 2 cards your opponent controls to the hand.\nYour other Mischief units gain 500 ATK.',
    fx: [
      arrive(function* (c) { yield* c.bounce(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'mischief') ? { atk: 500 } : null)),
    ],
    art: ['bot', pal('tide', { c: 0xff86dd, c2: 0xffe066, type: 'mech', size: 1.4 })],
  }),

  // ================================================================ SERPENT RITE
  U('sr_priestess', 'Serpent Rite Priestess', 'tide', 'Reptile', 2, 600, 1500, 'common', {
    ...sr(), text: 'Arrive: Add 1 Serpent Rite Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'serprite', kind: 'spell' })],
    art: ['mage', pal('tide', { c: 0xffffff, c2: 0x9a2a3a, hat: 'hood', size: 0.6 })],
  }),
  U('sr_maiden', 'Serpent Rite Shrine Maiden', 'tide', 'Reptile', 3, 1100, 2000, 'common', {
    ...sr(), text: 'Fall: If this card was offered, draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.reason === 'offer' })],
    art: ['mage', pal('tide', { c: 0x9a2a3a, c2: 0xffffff, hat: 'hood', size: 0.7 })],
  }),
  U('sr_blade', 'Serpent Rite Blade', 'tide', 'Reptile', 4, 1800, 3000, 'rare', {
    ...sr(), riteTier: 8, text: 'When offered for a Rite Summon, this card counts as Tier 8.',
    fx: [],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0xd9a03c, size: 0.9 })],
  }),
  U('sr_kusanagi', 'Serpent Rite Kusanagi', 'tide', 'Reptile', 6, 2400, 4500, 'epic', {
    ...sr(), rite: true, kw: ['twin'], text: 'Rite unit.\nTwin.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['serpent', pal('tide', { c: 0xd9a03c, c2: 0x2f7fd8, crown: true, size: 1.2 })],
  }),
  U('sr_habakiri', 'Serpent Rite Habakiri', 'tide', 'Reptile', 7, 2600, 5500, 'epic', {
    ...sr(), rite: true, kw: ['ward'], text: 'Rite unit.\nWard.\nArrive: Draw 2 cards.',
    fx: [arrive(function* (c) { yield* c.draw(2); })],
    art: ['serpent', pal('tide', { c: 0x9fe3ff, c2: 0xffffff, crown: true, size: 1.3 })],
  }),
  U('sr_orochi', 'Serpent Rite Eight-Headed Orochi', 'tide', 'Reptile', 9, 3300, 7000, 'legendary', {
    ...sr(), rite: true, limit: 1, text: 'Rite unit.\nArrive: Destroy every unit your opponent controls with less ATK than this card.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid))); }, { cond: (c) => c.units(c.opp).some((u) => c.atk(u) < c.atk(c.uid)) })],
    art: ['serpent', pal('tide', { c: 0x15101f, c2: 0x9a2a3a, a: 0xffe066, crown: true, size: 1.6 })],
  }),
  S('sr_ceremony', 'Serpent Rite Ceremony', 'normal', 'rare', {
    ...sr(), text: 'Rite Summon 1 Serpent Rite unit from your hand or deck, offering units from your hand or field whose Tiers total its Tier or more.',
    fx: [cast(function* (c) { yield* c.rite({ arch: 'serprite' }, { from: ['hand', 'deck'] }); }, { cond: (c) => c.canRite({ arch: 'serprite' }, { from: ['hand', 'deck'] }) })],
    art: ['icon', { i: 'temple', c: 0x9a2a3a, c2: 0xffffff, a: 0xd9a03c }],
  }),
  S('sr_rain', 'Purifying Rain', 'quick', 'common', {
    ...sr(), text: 'Add 1 Serpent Rite unit from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.recover(UF('serprite')); }, { cond: (c) => c.grave(c.me, UF('serprite')).length > 0 })],
    art: ['icon', { i: 'drop', c: 0x9fe3ff, c2: 0x9a2a3a, a: 0xffffff }],
  }),
  T('sr_sacrifice', 'Serpent Sacrifice', 'normal', 'rare', {
    ...sr(), text: 'When an opponent\'s unit declares an attack: offer 1 Reptile you control; destroy the attacker.',
    fx: [onAttack(function* (c, a) {
      const [m] = yield* c.choose(c.units(c.me, { kin: 'Reptile' }), { kind: 'pick', ai: 'low', prompt: 'Offer 1 Reptile' });
      if (m == null) return;
      yield* c.toGrave(m);
      if (live(c, a)) yield* c.destroy(a);
    }, (c) => c.units(c.me, { kin: 'Reptile' }).length > 0)],
    art: ['icon', { i: 'fang', c: 0x9a2a3a, c2: 0x15101f, a: 0xffffff }],
  }),
  B('sr_yamata', 'Serpent Rite Yamata', 'tide', 'Reptile', 9, 3200, 7000, 'epic', [{ fn: (s, u, card, d) => !!d.rite }, { kin: 'Reptile' }], '1 Rite unit + 1 Reptile', {
    ...sr(), text: 'Bond: 1 Rite unit + 1 Reptile.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['serpent', pal('tide', { c: 0x2b2f3a, c2: 0xd9a03c, crown: true, size: 1.5 })],
  }),

  // ================================================================ MOONRISE (the rest is in set-cx-c.js)
  U('mr_hare', 'Moonrise Hare', 'tide', 'Beast', 1, 300, 1000, 'common', {
    ...mr(), text: 'Arrive: Add 1 Moonrise card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'moonrise' })],
    art: ['beast', pal('tide', { c: 0xeefaff, c2: 0x9fe3ff, ears: 'long', size: 0.45 })],
  }),

  // ================================================================ SILVERTIDE (Charge; these were Moonrise cards)
  U('st_pup', 'Silvertide Pup', 'tide', 'Beast', 1, 300, 1000, 'common', {
    ...st(), text: 'Arrive: Add 1 Silvertide card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'silvertide' })],
    art: ['beast', pal('tide', { c: 0xc9c3b5, c2: 0x9fe3ff, ears: 'point', tail: 'bushy', size: 0.45 })],
  }),
  U('st_crescent', 'Silvertide Crescent', 'tide', 'Spirit', 2, 800, 1500, 'common', {
    ...st(), text: 'At the start of your turn: put 1 Charge on this card.\nGains 300 ATK for each Charge on it.',
    fx: [atStart(function* (c) { yield* c.addCharge(c.uid, 1); }), aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * (t.counters || 0) } : null))],
    art: ['orb', pal('tide', { c: 0xeefaff, c2: 0xffe066, kind: 'moon', size: 0.6 })],
  }),
  U('st_jelly', 'Silvertide Moon Jelly', 'tide', 'Aqua', 3, 1000, 2000, 'common', {
    ...st(), text: 'Arrive: Put 1 Charge on 1 other Silvertide card you control.\nFall: Put 2 Charge on 1 Silvertide card you control. Once per turn by name.',
    fx: [
      arrive(function* (c) {
        const [u] = yield* c.choose(tideCards(c).filter((x) => x !== c.uid), { kind: 'pick', ai: 'high', prompt: 'Put 1 Charge on 1 Silvertide card' });
        if (u != null) yield* c.addCharge(u, 1);
      }, { cond: (c) => tideCards(c).some((x) => x !== c.uid) }),
      fall(function* (c) {
        const [u] = yield* c.choose(tideCards(c), { kind: 'pick', ai: 'high', prompt: 'Put 2 Charge on 1 Silvertide card' });
        if (u != null) yield* c.addCharge(u, 2);
      }, { nameOnce: true, cond: (c) => tideCards(c).length > 0 }),
    ],
    art: ['spirit', pal('tide', { c: 0xeefaff, c2: 0x9fe3ff, a: 0xffe066, size: 0.6 })],
  }),
  U('st_witch', 'Silvertide Witch', 'tide', 'Mage', 4, 1500, 3000, 'rare', {
    ...st(), text: 'Arrive: Put 1 Charge on each Silvertide card you control.',
    fx: [arrive(function* (c) { for (const u of tideCards(c)) yield* c.addCharge(u, 1); })],
    art: ['mage', pal('tide', { c: 0x2a1048, c2: 0xeefaff, hat: 'point', staff: true })],
  }),
  U('st_wolf', 'Silvertide Wolf', 'tide', 'Beast', 4, 1700, 2500, 'rare', {
    ...st(), text: 'Gains 200 ATK for each Charge on Silvertide cards you control.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 200 * tideCharge(s, src.side) } : null))],
    art: ['beast', pal('tide', { c: 0x9fe3ff, c2: 0x2a1048, ears: 'point', tail: 'bushy' })],
  }),
  U('st_selenia', 'Selenia, the Full Moon', 'tide', 'Fairy', 8, 2800, 6000, 'legendary', {
    ...st(), limit: 1, text: 'At the start of your turn: put 2 Charge on this card.\nAct: Spend 3 Charge from this card: destroy 1 card your opponent controls.',
    fx: [
      atStart(function* (c) { yield* c.addCharge(c.uid, 2); }),
      act(function* (c) { if (yield* c.spendCharge(c.uid, 3)) { if (live(c, c.target)) yield* c.destroy(c.target); } }, { target: oppField(), cond: (c) => c.counters(c.uid) >= 3 }),
    ],
    art: ['knight', pal('tide', { c: 0xeefaff, c2: 0xffe066, helm: 'crown', wings: true, size: 1.45 })],
  }),
  S('st_eclipse', 'Lunar Eclipse', 'normal', 'rare', {
    ...st(), text: 'Put 2 Charge on each Silvertide card you control.',
    fx: [cast(function* (c) { for (const u of tideCards(c)) yield* c.addCharge(u, 2); }, { cond: (c) => tideCards(c).length > 0 })],
    art: ['icon', { i: 'moon', c: 0xeefaff, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('st_hightide', 'High Tide Night', 'terrain', 'rare', {
    ...st(), text: 'Silvertide units gain 200 ATK.\nAt the start of its controller\'s turn: put 1 Charge on each Silvertide card they control.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'silvertide') ? { atk: 200 } : null)),
      atStart(function* (c) { for (const u of tideCards(c)) yield* c.addCharge(u, 1); }, { cond: (c) => tideCards(c).length > 0 })],
    art: ['icon', { i: 'wave', c: 0xeefaff, c2: 0x1a1f38, a: 0xffe066 }],
  }),
  S('st_waning', 'Waning Gift', 'quick', 'common', {
    ...st(), text: 'Spend 1 Charge from a Silvertide card you control: draw 1 card.',
    fx: [cast(function* (c) { if (yield* spendTide(c, 1)) yield* c.draw(1); }, { cond: (c) => tideCharge(c.s, c.me) >= 1 })],
    art: ['icon', { i: 'star', c: 0xeefaff, c2: 0x2a1048, a: 0xffffff }],
  }),
  T('st_moonfall', 'Moonfall', 'normal', 'common', {
    ...st(), text: 'When an opponent\'s unit declares an attack: spend 2 Charge from Silvertide cards you control; destroy the attacker.',
    fx: [onAttack(function* (c, a) { if ((yield* spendTide(c, 2)) && live(c, a)) yield* c.destroy(a); }, (c) => tideCharge(c.s, c.me) >= 2)],
    art: ['icon', { i: 'comet', c: 0xeefaff, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('st_leviathan', 'Silvertide Leviathan', 'tide', 'Serpent', 7, 2400, 6000, 'epic', { min: 2, some: (d) => d.arch === 'silvertide' }, {
    ...st(), text: 'Stack: 2 or more units, including a Silvertide unit, with Tiers totalling 7.\nArrive: Put 3 Charge on this card.\nGains 300 ATK for each Charge on it.',
    fx: [arrive(function* (c) { yield* c.addCharge(c.uid, 3); }), aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * (t.counters || 0) } : null))],
    art: ['serpent', pal('tide', { c: 0x2a1048, c2: 0xeefaff, crown: true, size: 1.4 })],
  }),
];

// Card ids that changed when the Charge cards left Moonrise for Silvertide (saves are moved over).
export const RENAMED_TIDE = {
  mr_crescent: 'st_crescent', mr_tidewitch: 'st_witch', mr_wolf: 'st_wolf', mr_selenia: 'st_selenia', mr_eclipse: 'st_eclipse',
  mr_hightide: 'st_hightide', mr_waning: 'st_waning', mr_moonfall: 'st_moonfall', mr_leviathan: 'st_leviathan',
};

function castSummonDeck() {
  return cast(function* (c) { yield* c.summonFrom('deck', UF('mischief')); }, { cond: (c) => c.canSummonFrom('deck', UF('mischief')) });
}

export const NX_TIDE_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_TIDE = {
  nightparade: { name: 'Night Parade', el: 'tide', blurb: 'Yokai who climb back out of the grave for a price in LP.' },
  genesis: { name: 'Genesis Wave', el: 'tide', blurb: 'Units whose ATK becomes exactly 2500, and the lords who rule them.' },
  vrealm: { name: 'Virtual Realm', el: 'tide', blurb: 'Wyrms and seers who banish each other to appear, and return from banishment.' },
  mischief: { name: 'Mischief Kids', el: 'tide', blurb: 'Kids who Bond together and tag each other in and out.' },
  serprite: { name: 'Serpent Rite', el: 'tide', blurb: 'Shrine priests who offer themselves to Rite Summon the serpent gods.' },
  moonrise: { name: 'Moonrise', el: 'tide', blurb: 'Moon creatures that summon themselves when you draw them, and the draw power to find them on either turn.' },
  silvertide: { name: 'Silvertide', el: 'tide', blurb: 'Moonlit sea creatures that gather Charge every turn and spend it on power.' },
};
export const DECKS_TIDE = buildDecks(LIST, {
  nightparade: { name: 'Night Parade March', master: 'Night Parade Hundred Demons', mascot: 'np_nurarihyon', blurb: 'Pay LP and the yokai keep coming back.' },
  genesis: { name: 'Genesis Wave', master: 'Regenesis Prime', mascot: 'gn_prime', blurb: 'Everything at 2500 ATK, then wash it away.' },
  vrealm: { name: 'Virtual Realm Link', master: 'Virtual Realm Empire', mascot: 'vr_qilin', blurb: 'Banish one card to call the next.' },
  mischief: { name: 'Mischief Kids Club', master: 'Mischief Rocket Party', mascot: 'pk_rocketlord', blurb: 'Kids who Bond, fall and tag back in.' },
  serprite: { name: 'Serpent Rite Shrine', master: 'Serpent Rite Eight Heads', mascot: 'sr_orochi', blurb: 'Offer the faithful, summon the serpent gods.' },
  moonrise: { name: 'Moonrise Tide', master: 'Moonrise Full Moon', mascot: 'mr_dancer', blurb: 'Draw, and the moon creatures you draw summon themselves.' },
  silvertide: { name: 'Silvertide Shore', master: 'Silvertide Full Moon', mascot: 'st_selenia', blurb: 'Every turn the moon grows, and so do they.' },
});
export const SOLO_TIDE = buildSolo(LIST, {
  nightparade: { path: 'The Night Parade', people: [['Kappa', 'Pond Imp', 'Kappa bows politely, then drags you under.'], ['Yuki', 'Snow Woman', 'Yuki\'s breath freezes duelists mid-turn.'], ['Gasha', 'Bone Giant', 'A skeleton of a thousand lost duels.'], ['Nurarihyon', 'Lord of Yokai', 'He walks into your home and you offer him tea.']] },
  genesis: { path: 'The Genesis Shore', people: [['Seedling', 'Shore Gardener', 'Everything she plants grows to exactly 2500.'], ['Tidecaller', 'Wave Priest', 'He sets every wave to the same height.'], ['Genesis Lord', 'Tide Lord', 'Balance, he says, and draws a sword.'], ['Regenesis', 'The Prime', 'The first wave, and the last.']] },
  vrealm: { path: 'The Virtual Realm', people: [['Shenshen', 'Avatar', 'Shenshen logs in and out of reality.'], ['Lulu', 'Seer', 'Lulu sees the cards you banished.'], ['Xiezhi', 'Judge', 'Xiezhi judges, and banishes.'], ['Qilin', 'Emperor', 'The realm\'s emperor, rendered in full detail.']] },
  mischief: { path: 'The Mischief Clubhouse', people: [['Lampy', 'Prankster', 'Lampy sets your cards on fire for fun.'], ['Ripple', 'Splasher', 'Ripple soaks your hand, then laughs.'], ['Bandleader', 'Ringleader', 'He tags in a new kid every turn.'], ['Rocket Lord', 'Big Kid', 'Three kids in a rocket costume.']] },
  serprite: { path: 'The Serpent Shrine', people: [['Priestess', 'Acolyte', 'She sweeps the shrine and feeds the snakes.'], ['Shrine Maiden', 'Maiden', 'She offers herself and smiles about it.'], ['Kusanagi', 'Serpent Blade', 'A sword with a serpent\'s temper.'], ['Orochi', 'Eight Heads', 'Eight heads, eight appetites.']] },
  moonrise: { path: 'The Moonlit Casino', rewards: ['mr_hare', 'mr_lynx', 'mr_harvest', 'mr_dancer'], mascot: 'mr_dancer', people: [['Hare', 'Moon Rabbit', 'The hare deals the cards and counts the draws.'], ['Moon Lynx', 'Moonrise', 'Draw her and she pounces straight off the deck.'], ['Harvest Wolf', 'Moonrise', 'Every card it draws makes it hungrier.'], ['Veil Dancer', 'Moonrise', 'She trades a card for the stage, then draws another.']] },
  silvertide: { path: 'The Moonlit Bay', people: [['Pup', 'Silvertide', 'The pup fetches whatever the tide brings in.'], ['Tide Witch', 'Witch', 'She pulls the tide with a silver thread.'], ['Moon Wolf', 'Hunter', 'It howls louder every night.'], ['Selenia', 'Full Moon', 'At full moon, nothing stands against her.']] },
});
// Exact Silvertide lists (padded with the plan's generics; the Champion Forge to 20).
export const EXACT_TIDE = {
  silvertide: {
    starter: {
      main: [['st_pup', 3], ['st_crescent', 3], ['st_jelly', 3], ['st_witch', 3], ['st_wolf', 3], ['st_selenia', 1], ['st_eclipse', 3], ['st_hightide', 3], ['st_waning', 3], ['st_moonfall', 3]],
      forge: [['st_leviathan', 2]],
    },
    champion: {
      name: 'Silvertide Full Moon',
      main: [['st_pup', 3], ['st_crescent', 3], ['st_jelly', 3], ['st_witch', 3], ['st_wolf', 3], ['st_selenia', 1], ['st_eclipse', 3], ['st_hightide', 3], ['st_waning', 3], ['st_moonfall', 3]],
      forge: [['st_leviathan', 3]],
    },
  },
};
