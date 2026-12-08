// Newest Ember archetypes.
//   Emberknight  knights who ride into the back row as equipment when they fall   (Infernoble Knight)
//   Hellfuel     fiends that summon themselves by burning Tiers from hand and grave (Infernoid)
//   Calamity     kings who destroy their own cards to come out                    (True King)
//   Six Blades   a band of samurai, stronger together                            (Six Samurai)
//   Jadewyrm     wyrm siblings: when one falls, the next one comes                (Yang Zing)
//   Tilewyrm     battle dragons that summon each other mid-battle                 (Tenpai Dragon)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atEnd, watch, ambush, echo, handAct, buried, leave, hit, kill, canSelf, forgeAmbush,
  unitUp, mineUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, isA, countArch, arriveSearch, fallSearch, castSearch, onAttack, onSummon, buildDecks, buildSolo } from './nxkit.js';

const ek = A('emberknight'), hf = A('hellfuel'), ck = A('calamity'), sb = A('sixblade'), jw = A('jadewyrm'), tn = A('tilewyrm');

// ---- Emberknight: in the back row, an Emberknight unit is equipment: the unit it is attached to gains 500 ATK.
const equipsOf = (s, uid) => Object.values(s.cards).filter((x) => x.attach === uid && x.zone === 'back').length;
const EK_EQUIP = (atk = 500) => ({ kind: 'backAura', aura: (s, src, t) => (src.attach === t.uid && unitUp(t) ? { atk } : null) });
// Put Emberknight unit u face-up in the back row, equipped to unit `to`.
function* equipTo(c, u, to) {
  if (!live(c, to) || !c.s.cards[u]) return false;
  if (!(yield* c.toBack(u))) return false;
  if (c.s.cards[u] && c.s.cards[u].zone === 'back') c.s.cards[u].attach = to;
  return true;
}
const ekUnits = (c) => c.units(c.me, { arch: 'emberknight' });

// ---- Hellfuel: banish Hellfuel units from hand and/or grave whose Tiers total at least n.
const hfFuel = (c) => [...c.hand(c.me, UF('hellfuel')), ...c.grave(c.me, UF('hellfuel'))].filter((u) => u !== c.uid && c.canBanish(u));
const tiers = (c, list) => list.reduce((k, u) => k + (c.d(u).tier || 0), 0);
const hfSelf = (n) => function* (c) {
  const picks = yield* c.choose(hfFuel(c), { kind: 'pick', count: hfFuel(c).length, min: 1, need: n, ai: 'sum', prompt: `Banish Hellfuel units with Tiers totalling ${n} or more` });
  if (tiers(c, picks) < n) return;
  yield* c.banish(picks);
  if (canSelf(c)) yield* c.summon(c.uid);
};
const hfCond = (n) => (c) => canSelf(c) && tiers(c, hfFuel(c)) >= n;
// Tier 4 and lower Hellfuel units could simply be Normal Summoned, so they only summon themselves
// from the grave (Echo); the bigger ones also skip their offerings from the hand.
const hfFx = (n) => (n <= 4 ? [] : [handAct(hfSelf(n), { nameOnce: true, cond: hfCond(n) })]).concat(echo(hfSelf(n), { nameOnce: true, cond: hfCond(n) }));
const hfText = (n) => (n <= 4
  ? `Echo: Banish other Hellfuel units from your hand and/or grave whose Tiers total ${n} or more; summon this card from your grave. Once per turn by name.`
  : `Hand Act / Echo: Banish Hellfuel units from your hand and/or grave whose Tiers total ${n} or more; summon this card. Once per turn by name.`);

// ---- Calamity: send other cards from your hand (discarded) and/or field (destroyed) to the grave.
const ckCost = (c) => [...c.hand(c.me), ...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
function* ckPay(c, n, el = null) {
  const opts = ckCost(c);
  const picks = yield* c.choose(opts, { kind: 'pick', count: n, min: n, ai: 'low', prompt: `Destroy ${n} other cards in your hand and/or field${el ? `, including an ${el} unit` : ''}` });
  if (picks.length < n) return null;
  const hand = picks.filter((u) => c.zone(u) === 'hand'), field = picks.filter((u) => c.zone(u) !== 'hand');
  if (hand.length) yield* c.discardCards(hand);
  if (field.length) yield* c.destroy(field);
  return picks;
}
const elUnit = (c, u, el) => c.d(u).kind === 'unit' && c.d(u).el === el;
const ckKing = (el, bonusText, bonus) => [
  handAct(function* (c) {
    const picks = yield* ckPay(c, 2, el);
    if (!picks || !canSelf(c)) return;
    const both = picks.every((u) => elUnit(c, u, el));
    if (yield* c.summon(c.uid)) { if (both) yield* bonus(c); }
  }, { nameOnce: true, cond: (c) => canSelf(c) && ckCost(c).length >= 2 && ckCost(c).some((u) => elUnit(c, u, el)) }),
  fall(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', mono: false, fn: (s, u, card, d) => d.el !== el && u !== c.uid }); }, {
    nameOnce: true, cond: (c) => c.extra.reason === 'effect' && c.canSummonFrom('grave', { kind: 'unit', mono: false, fn: (s, u, card, d) => d.el !== el && u !== c.uid }),
  }),
];
const ckText = (elName, bonusText) => `Hand Act: Destroy 2 other cards in your hand and/or field, including an ${elName} unit; summon this card. If both were ${elName} units, ${bonusText}. Once per turn by name.\nFall: If this card was destroyed by a card effect, summon 1 non-${elName} unit from your grave. Once per turn by name.`;
const ckDestroyed = (c) => (c.extra.from === 'hand') || c.extra.reason === 'effect';

// ---- Six Blades.
const sbOthers = (s, src) => Object.values(s.cards).filter((x) => x.zone === 'unit' && x.side === src.side && x.uid !== src.uid && CARDS[x.id].arch === 'sixblade');

// ---- Tilewyrm: summons in the Battle Phase.
const inBattle = (c) => c.s.phase === 'battle';

const LIST = [
  // ================================================================ EMBERKNIGHT
  U('ek_squire', 'Emberknight Squire', 'ember', 'Warrior', 2, 1000, 1500, 'common', {
    ...ek(), text: 'Arrive: Add 1 Emberknight Spell from your deck to your hand. Once per turn by name.\nIn your back row: the unit it is equipped to gains 500 ATK.',
    fx: [arriveSearch({ arch: 'emberknight', kind: 'spell' }), EK_EQUIP()],
    art: ['knight', pal('ember', { c: 0xffd23c, c2: 0x9a2a3a, weapon: 'sword', size: 0.75 })],
  }),
  U('ek_page', 'Emberknight Page', 'ember', 'Warrior', 3, 1200, 2000, 'common', {
    ...ek(), text: 'Fall: Put this card face-up in your back row, equipped to an Emberknight unit you control.\nIn your back row: the unit it is equipped to gains 500 ATK.',
    fx: [
      fall(function* (c) { const [t] = yield* c.choose(ekUnits(c), { kind: 'target', ai: 'best', prompt: 'Equip this card to an Emberknight unit' }); if (t != null) yield* equipTo(c, c.uid, t); }, { cond: (c) => c.zone(c.uid) === 'grave' && ekUnits(c).length > 0 && c.freeBack(c.me) > 0 }),
      EK_EQUIP(),
    ],
    art: ['knight', pal('ember', { c: 0xff9a3c, c2: 0xffe066, weapon: 'spear', helm: 'plume', size: 0.85 })],
  }),
  U('ek_lancer', 'Emberknight Lancer', 'ember', 'Warrior', 4, 1800, 3000, 'rare', {
    ...ek(), text: 'While this card is equipped, it has Pierce.\nAct (once per turn): Send 1 card equipped to this card to the grave; destroy 1 card your opponent controls.\nIn your back row: the unit it is equipped to gains 500 ATK.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) && equipsOf(s, t.uid) > 0 ? { kw: ['pierce'] } : null)),
      act(function* (c) {
        const eq = Object.values(c.s.cards).filter((x) => x.attach === c.uid && x.zone === 'back').map((x) => x.uid);
        const [e] = yield* c.choose(eq, { kind: 'pick', ai: 'low', prompt: 'Send 1 equipped card to the grave' });
        if (e == null) return;
        yield* c.toGrave(e);
        if (live(c, c.target)) yield* c.destroy(c.target);
      }, { once: true, target: oppField(), cond: (c) => equipsOf(c.s, c.uid) > 0 }),
      EK_EQUIP(),
    ],
    art: ['knight', pal('ember', { c: 0xd8432f, c2: 0xffe066, weapon: 'spear', helm: 'visor' })],
  }),
  U('ek_paladin', 'Emberknight Paladin', 'ember', 'Warrior', 4, 1700, 3500, 'rare', {
    ...ek(), text: 'Arrive: Equip 1 Emberknight unit from your grave to this card (it goes face-up in your back row). Once per turn by name.\nIn your back row: the unit it is equipped to gains 500 ATK.',
    fx: [
      arrive(function* (c) { const [u] = yield* c.choose(c.grave(c.me, UF('emberknight')), { kind: 'pick', ai: 'best', prompt: 'Equip 1 Emberknight unit from your grave' }); if (u != null) yield* equipTo(c, u, c.uid); }, { nameOnce: true, cond: (c) => c.freeBack(c.me) > 0 && c.grave(c.me, UF('emberknight')).length > 0 }),
      EK_EQUIP(),
    ],
    art: ['knight', pal('ember', { c: 0xffffff, c2: 0xd8432f, weapon: 'hammer', helm: 'crown', shield: true })],
  }),
  U('ek_charlis', 'Emberknight Paragon Charlis', 'ember', 'Warrior', 8, 3000, 6000, 'legendary', {
    ...ek(), limit: 1, text: 'Arrive: Equip up to 2 Emberknight units from your grave to this card.\nWhile 2 or more cards are equipped to this card, it has Twin.',
    fx: [
      arrive(function* (c) {
        const picks = yield* c.choose(c.grave(c.me, UF('emberknight')).filter((u) => u !== c.uid), { kind: 'pick', count: Math.min(2, c.freeBack(c.me)), min: 1, ai: 'best', prompt: 'Equip up to 2 Emberknight units from your grave' });
        for (const u of picks) yield* equipTo(c, u, c.uid);
      }, { cond: (c) => c.freeBack(c.me) > 0 && c.grave(c.me, UF('emberknight')).some((u) => u !== c.uid) }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) && equipsOf(s, t.uid) >= 2 ? { kw: ['twin'] } : null)),
    ],
    art: ['knight', pal('ember', { c: 0xffd23c, c2: 0x9a2a3a, weapon: 'sword', helm: 'crown', cape: 0xd8432f, wings: true, size: 1.5 })],
  }),
  S('ek_blade', 'Noble Ember Blade', 'equip', 'rare', {
    ...ek(), text: 'Equip to an Emberknight unit you control. It gains 800 ATK.\nWhen this card leaves the field for the grave: add 1 Emberknight unit from your deck to your hand.',
    fx: [
      cast(function* (c) { c.attach(c.target); }, { target: myUnit({ filter: { arch: 'emberknight', faceUp: true } }) }),
      aura((s, src, t) => (src.attach === t.uid ? { atk: 800 } : null)),
      leave(function* (c) { yield* c.search(UF('emberknight')); }, { nameOnce: true, cond: (c) => c.zone(c.uid) === 'grave' && c.deck(c.me, UF('emberknight')).length > 0 }),
    ],
    art: ['icon', { i: 'sword', c: 0xffd23c, c2: 0x9a2a3a, a: 0xffffff }],
  }),
  S('ek_oath', 'Emberknight Oath', 'normal', 'common', {
    ...ek(), text: 'Add 1 Emberknight unit from your deck to your hand. Then you may equip 1 Emberknight unit from your grave to an Emberknight unit you control.',
    fx: [cast(function* (c) {
      yield* c.search(UF('emberknight'));
      const g = c.grave(c.me, UF('emberknight'));
      if (g.length && ekUnits(c).length && c.freeBack(c.me) > 0 && (yield* c.ask('Equip an Emberknight unit from your grave?'))) {
        const [u] = yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Choose a unit to equip' });
        const [t] = yield* c.choose(ekUnits(c), { kind: 'target', ai: 'best', prompt: 'Equip it to' });
        if (u != null && t != null) yield* equipTo(c, u, t);
      }
    }, { cond: (c) => c.deck(c.me, UF('emberknight')).length > 0 })],
    art: ['icon', { i: 'banner', c: 0xd8432f, c2: 0x3a201c, a: 0xffd23c }],
  }),
  T('ek_rally', 'Knightfall Rally', 'normal', 'common', {
    ...ek(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Emberknight unit from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', UF('emberknight')); })],
    art: ['icon', { i: 'shield', c: 0xd8432f, c2: 0x3a201c, a: 0xffe066 }],
  }),
  B('ek_emperor', 'Emberknight Emperor', 'ember', 'Warrior', 8, 2700, 6000, 'epic', [{ arch: 'emberknight' }, { kin: 'Warrior' }], '1 Emberknight unit + 1 Warrior', {
    ...ek(), text: 'Bond: 1 Emberknight unit + 1 Warrior.\nArrive: Equip 1 Emberknight unit from your deck to this card.\nGains 500 ATK for each card equipped to it.',
    fx: [
      arrive(function* (c) { const [u] = yield* c.choose(c.deck(c.me, UF('emberknight')), { kind: 'pick', ai: 'best', prompt: 'Equip 1 Emberknight unit from your deck' }); if (u != null) yield* equipTo(c, u, c.uid); }, { cond: (c) => c.freeBack(c.me) > 0 && c.deck(c.me, UF('emberknight')).length > 0 }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 500 * equipsOf(s, t.uid) } : null)),
    ],
    art: ['knight', pal('ember', { c: 0x9a2a3a, c2: 0xffd23c, weapon: 'sword', helm: 'crown', cape: 0xffe066, size: 1.35 })],
  }),
  M('ek_bastion', 'Emberknight Bastion', 'ember', 'Golem', 6, 2100, 6000, 'rare', { min: 2, some: (d) => d.arch === 'emberknight' }, {
    ...ek(), text: 'Stack: 2 or more units, including an Emberknight unit, with Tiers totalling 6.\nArrive: Add 1 Equip Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ kind: 'spell', sub: 'equip' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell', sub: 'equip' }).length > 0 })],
    art: ['tower', pal('ember', { c: 0x9a2a3a, c2: 0xffd23c, size: 1.2 })],
  }),

  // ================================================================ HELLFUEL
  U('hf_pyre', 'Hellfuel Pyre', 'ember', 'Fiend', 1, 300, 1000, 'common', {
    ...hf(), text: hfText(1) + '\nArrive: Send 1 Hellfuel unit from your deck to the grave.',
    fx: [...hfFx(1), arrive(function* (c) { yield* c.bury(UF('hellfuel')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('hellfuel')).length > 0 })],
    art: ['imp', pal('ember', { c: 0x2b1a14, c2: 0xff4f6a, size: 0.45 })],
  }),
  U('hf_ignition', 'Hellfuel Ignition', 'ember', 'Fiend', 3, 1200, 2000, 'common', {
    ...hf(), text: hfText(3) + '\nArrive: Add 1 Hellfuel Spell or Trap from your deck to your hand.',
    fx: [...hfFx(3), arriveSearch({ arch: 'hellfuel', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['imp', pal('ember', { c: 0x15101f, c2: 0xff7a2c, horns: true, size: 0.7 })],
  }),
  U('hf_conduit', 'Hellfuel Conduit', 'ember', 'Fiend', 4, 1500, 3000, 'rare', {
    ...hf(), text: 'Act (once per turn): Banish 1 Hellfuel unit from your grave; destroy 1 Spell or Trap your opponent controls.',
    fx: [act(function* (c) {
      const g = c.grave(c.me, UF('hellfuel')).filter((u) => c.canBanish(u));
      const [u] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Hellfuel unit from your grave' });
      if (u == null) return;
      yield* c.banish(u);
      if (live(c, c.target)) yield* c.destroy(c.target);
    }, { once: true, target: oppBack(), cond: (c) => c.grave(c.me, UF('hellfuel')).some((u) => c.canBanish(u)) })],
    art: ['bot', pal('ember', { c: 0x15101f, c2: 0xff4f6a, type: 'walker' })],
  }),
  U('hf_furnace', 'Hellfuel Furnace', 'ember', 'Fiend', 5, 2000, 3000, 'rare', {
    ...hf(), text: hfText(5) + '\nArrive: Banish 1 card from your opponent\'s grave.',
    fx: [...hfFx(5), arrive(function* (c) { if (c.target != null) yield* c.banish(c.target); }, { target: { side: 'opp', zone: 'grave', ai: 'best' }, cond: (c) => c.grave(c.opp).length > 0 })],
    art: ['golem', pal('ember', { c: 0x2b1a14, c2: 0xff7a2c, windows: true })],
  }),
  U('hf_reaver', 'Hellfuel Reaver', 'ember', 'Fiend', 7, 2600, 4500, 'epic', {
    ...hf(), text: hfText(7) + '\nArrive: Destroy 1 card your opponent controls.',
    fx: [...hfFx(7), arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['imp', pal('ember', { c: 0x15101f, c2: 0xff4f6a, wings: true, horns: true, size: 1.2 })],
  }),
  U('hf_primarch', 'Hellfuel Primarch', 'ember', 'Fiend', 10, 3300, 7000, 'legendary', {
    ...hf(), limit: 1, text: hfText(10) + '\nArrive: Banish every card in your opponent\'s back row.',
    fx: [...hfFx(10), arrive(function* (c) { yield* c.banish(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 })],
    art: ['imp', pal('ember', { c: 0x0d0a14, c2: 0xff4f6a, a: 0xffe066, wings: true, horns: true, crown: true, size: 1.6 })],
  }),
  S('hf_voidfurnace', 'Void Furnace', 'terrain', 'rare', {
    ...hf(), theme: 'crimson', text: 'Hellfuel units gain 500 ATK.\nOnce per turn (Act): Send 1 Hellfuel unit from your deck to the grave.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'hellfuel') ? { atk: 500 } : null)),
      act(function* (c) { yield* c.bury(UF('hellfuel')); }, { once: true, cond: (c) => c.deck(c.me, UF('hellfuel')).length > 0 })],
    art: ['icon', { i: 'volcano', c: 0xff4f6a, c2: 0x15101f, a: 0xff7a2c }],
  }),
  S('hf_infuse', 'Infuse the Void', 'quick', 'common', {
    ...hf(), text: 'Summon 1 Hellfuel unit from your banished cards.',
    fx: [cast(function* (c) { yield* c.summonFrom('banished', UF('hellfuel')); }, { cond: (c) => c.canSummonFrom('banished', UF('hellfuel')) })],
    art: ['icon', { i: 'portal', c: 0xff4f6a, c2: 0x15101f, a: 0xffffff }],
  }),
  T('hf_onslaught', 'Hellfuel Onslaught', 'normal', 'rare', {
    ...hf(), text: 'When your opponent summons a unit: banish 1 Hellfuel unit from your grave; banish that unit.',
    fx: [onSummon(function* (c, u) {
      const g = c.grave(c.me, UF('hellfuel')).filter((x) => c.canBanish(x));
      const [x] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Hellfuel unit from your grave' });
      if (x == null) return;
      yield* c.banish(x);
      if (live(c, u)) yield* c.banish(u);
    }, (c) => c.grave(c.me, UF('hellfuel')).some((x) => c.canBanish(x)))],
    art: ['icon', { i: 'flame', c: 0xff4f6a, c2: 0x15101f, a: 0xffe066 }],
  }),
  B('hf_titanus', 'Hellfuel Titanus', 'ember', 'Fiend', 9, 3100, 6500, 'epic', [{ arch: 'hellfuel' }, { arch: 'hellfuel' }, { arch: 'hellfuel' }], '3 Hellfuel units', {
    ...hf(), text: 'Bond: 3 Hellfuel units.\nArrive: Banish 1 card your opponent controls and 1 card from their grave.',
    fx: [arrive(function* (c) {
      if (live(c, c.target)) yield* c.banish(c.target);
      const g = c.grave(c.opp).filter((u) => c.canBanish(u));
      if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from their grave' }));
    }, { target: oppField() })],
    art: ['golem', pal('ember', { c: 0x15101f, c2: 0xff4f6a, horns: true, size: 1.5 })],
  }),

  // ================================================================ CALAMITY KINGS
  U('ck_herald', 'Calamity Herald', 'ember', 'Wyrm', 3, 1200, 2000, 'common', {
    ...ck(), text: 'When this card is discarded, or destroyed by a card effect: add 1 Calamity card from your deck to your hand. Once per turn by name.',
    fx: [
      buried(function* (c) { yield* c.search({ arch: 'calamity' }); }, { nameOnce: true, cond: (c) => c.extra.from === 'hand' && c.deck(c.me, { arch: 'calamity' }).length > 0 }),
      fall(function* (c) { yield* c.search({ arch: 'calamity' }); }, { nameOnce: true, cond: (c) => c.extra.reason === 'effect' && c.deck(c.me, { arch: 'calamity' }).length > 0 }),
    ],
    art: ['drake', pal('ember', { c: 0xff9a3c, c2: 0x2b1a14, size: 0.7 })],
  }),
  U('ck_spark', 'Calamity Spark', 'ember', 'Wyrm', 2, 800, 1500, 'common', {
    ...ck(), text: 'Arrive: Discard 1 card; draw 2 cards. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.discard(c.me, 1); yield* c.draw(2); }, { nameOnce: true, cond: (c) => c.hand(c.me).length > 0 })],
    art: ['lizard', pal('ember', { c: 0xff7a2c, c2: 0x2b1a14, size: 0.55 })],
  }),
  U('ck_ignis', 'Calamity King Ignis', 'ember', 'Wyrm', 7, 2700, 5500, 'epic', {
    ...ck(), text: ckText('Ember', 'also destroy 1 card your opponent controls'),
    fx: ckKing('ember', '', function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); }),
    art: ['drake', pal('ember', { c: 0xd8432f, c2: 0xffe066, wings: true, horns: true, size: 1.35 })],
  }),
  U('ck_maris', 'Calamity King Maris', 'tide', 'Wyrm', 7, 2600, 6000, 'epic', {
    ...ck(), text: ckText('Tide', 'also return 1 card your opponent controls to the hand'),
    fx: ckKing('tide', '', function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.bounce(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Return 1 card to the hand' })); }),
    art: ['serpent', pal('tide', { c: 0x1f5fa8, c2: 0x9fe3ff, crown: true, size: 1.35 })],
  }),
  U('ck_terra', 'Calamity King Terra', 'stone', 'Wyrm', 7, 2500, 6500, 'epic', {
    ...ck(), text: ckText('Stone', 'also draw 2 cards'),
    fx: ckKing('stone', '', function* (c) { yield* c.draw(2); }),
    art: ['drake', pal('stone', { c: 0x9a8a7a, c2: 0x3b2a1a, horns: true, armor: true, size: 1.35 })],
  }),
  U('ck_dracorex', 'Calamity Emperor Dracorex', 'ember', 'Wyrm', 9, 3200, 7000, 'legendary', {
    ...ck(), limit: 1, text: 'Hand Act: Destroy 3 other cards in your hand and/or field; summon this card.\nArrive: Destroy every Spell and Trap your opponent controls.',
    fx: [
      handAct(function* (c) { const p = yield* ckPay(c, 3); if (p && canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && ckCost(c).length >= 3 }),
      arrive(function* (c) { yield* c.destroy(c.backs(c.opp)); }, { cond: (c) => c.backs(c.opp).length > 0 }),
    ],
    art: ['drake', pal('ember', { c: 0x15101f, c2: 0xffe066, a: 0xff4f6a, wings: true, horns: true, spikes: true, armor: true, size: 1.6 })],
  }),
  S('ck_gate', 'Cataclysm Gate', 'normal', 'rare', {
    ...ck(), text: 'Discard 1 card; add 1 Calamity unit from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.discard(c.me, 1); yield* c.search(UF('calamity')); }, { cond: (c) => c.hand(c.me).filter((u) => u !== c.uid).length > 0 && c.deck(c.me, UF('calamity')).length > 0 })],
    art: ['icon', { i: 'volcano', c: 0xff7a2c, c2: 0x2b1a14, a: 0xffe066 }],
  }),
  S('ck_rampage', 'Calamity Rampage', 'quick', 'common', {
    ...ck(), text: 'Destroy 1 card you control; destroy 1 card your opponent controls.',
    fx: [cast(function* (c) {
      const mine = [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
      const [u] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 card you control' });
      if (u == null) return;
      yield* c.destroy(u);
      if (live(c, c.target)) yield* c.destroy(c.target);
    }, { target: oppField(), cond: (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => u !== c.uid) })],
    art: ['icon', { i: 'quake', c: 0xff7a2c, c2: 0x15101f, a: 0xffffff }],
  }),
  T('ck_dayofruin', 'Day of Calamity', 'normal', 'rare', {
    ...ck(), text: 'When your opponent summons a unit: destroy 1 Calamity unit you control; destroy that unit.',
    fx: [onSummon(function* (c, u) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'calamity' }), { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Calamity unit you control' });
      if (m == null) return;
      yield* c.destroy(m);
      if (live(c, u)) yield* c.destroy(u);
    }, (c) => c.units(c.me, { arch: 'calamity' }).length > 0)],
    art: ['icon', { i: 'skull', c: 0xff7a2c, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('ck_overlord', 'Calamity Overlord', 'ember', 'Wyrm', 9, 3000, 7000, 'epic', { min: 2, some: (d) => d.arch === 'calamity' }, {
    ...ck(), text: 'Stack: 2 or more units, including a Calamity unit, with Tiers totalling 9.\nArrive: Destroy up to 2 other cards on the field.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u) && u !== c.uid)); }, { target: { side: 'any', zone: 'field', count: 2, min: 1, ai: 'high' } })],
    art: ['drake', pal('ember', { c: 0x2b1a14, c2: 0xff7a2c, wings: true, horns: true, armor: true, size: 1.5 })],
  }),

  // ================================================================ SIX BLADES
  U('sb_kaze', 'Six Blades Kaze', 'ember', 'Warrior', 3, 1400, 2000, 'common', {
    ...sb(), text: 'Arrive: If you control another Six Blades unit, summon 1 Tier 3 or lower Six Blades unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('sixblade', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.units(c.me, { arch: 'sixblade' }).some((u) => u !== c.uid) && c.canSummonFrom('deck', UF('sixblade', { maxTier: 3 })) })],
    art: ['knight', pal('ember', { c: 0x2b2f3a, c2: 0xd8432f, weapon: 'sword', helm: 'hood', size: 0.85 })],
  }),
  U('sb_hayame', 'Six Blades Hayame', 'ember', 'Warrior', 3, 1300, 1500, 'common', {
    ...sb(), kw: ['swift'], text: 'Swift.\nWhile you control another Six Blades unit, this card gains 400 ATK.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) && sbOthers(s, src).length ? { atk: 400 } : null))],
    art: ['knight', pal('ember', { c: 0x4a6a2a, c2: 0xffe066, weapon: 'spear', helm: 'hood', size: 0.85 })],
  }),
  U('sb_kizo', 'Six Blades Kizo', 'ember', 'Warrior', 4, 1800, 2500, 'rare', {
    ...sb(), text: 'While you control another Six Blades unit with a different name, this card has Twin.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) && sbOthers(s, src).some((x) => x.id !== src.id) ? { kw: ['twin'] } : null))],
    art: ['knight', pal('ember', { c: 0x9a2a3a, c2: 0x2b2f3a, weapon: 'sword', helm: 'horned' })],
  }),
  U('sb_zanshi', 'Six Blades Zanshi', 'ember', 'Warrior', 4, 1800, 3000, 'rare', {
    ...sb(), text: 'Act (once per turn): If you control 3 or more Six Blades units, destroy 1 card on the field.',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: { side: 'any', zone: 'field', ai: 'high' }, cond: (c) => c.units(c.me, { arch: 'sixblade' }).length >= 3 })],
    art: ['knight', pal('ember', { c: 0x6a3f9a, c2: 0xd9a03c, weapon: 'spear', helm: 'visor' })],
  }),
  U('sb_enishi', 'Six Blades Enishi', 'ember', 'Warrior', 4, 1700, 3000, 'rare', {
    ...sb(), text: 'Fall: Summon 1 Six Blades unit from your grave, other than Six Blades Enishi. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', UF('sixblade', { notId: 'sb_enishi' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('sixblade', { notId: 'sb_enishi' })) })],
    art: ['knight', pal('ember', { c: 0x2f5fa8, c2: 0xffffff, weapon: 'sword', helm: 'hood' })],
  }),
  U('sb_shien', 'Six Blades Grandmaster Shien', 'ember', 'Warrior', 5, 2500, 4000, 'legendary', {
    ...sb(), limit: 1, text: 'Hand Act: If you control 2 or more Six Blades units, summon this card.\nOnce per turn, when your opponent summons a unit: destroy it.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, { arch: 'sixblade' }).length >= 2 }),
      watch('summon', function* (c) { if (live(c, c.extra.uid)) yield* c.destroy(c.extra.uid); }, { once: true, cond: (c) => c.extra.player === c.opp && live(c, c.extra.uid) }),
    ],
    art: ['knight', pal('ember', { c: 0x9a2a3a, c2: 0xffe066, weapon: 'sword', helm: 'crown', cape: 0x2b2f3a, size: 1.25 })],
  }),
  S('sb_dojo', 'Six Blades Dojo', 'terrain', 'rare', {
    ...sb(), text: 'Six Blades units gain 300 ATK.\nOnce per turn (Act): If you control a Six Blades unit, add 1 Six Blades unit from your deck to your hand.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'sixblade') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.search(UF('sixblade')); }, { once: true, cond: (c) => c.units(c.me, { arch: 'sixblade' }).length > 0 && c.deck(c.me, UF('sixblade')).length > 0 })],
    art: ['icon', { i: 'temple', c: 0x9a2a3a, c2: 0x2b2f3a, a: 0xffe066 }],
  }),
  S('sb_united', 'Blades United', 'quick', 'common', {
    ...sb(), text: 'Summon 1 Six Blades unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('sixblade')); }, { cond: (c) => c.canSummonFrom('grave', UF('sixblade')) })],
    art: ['icon', { i: 'sword', c: 0xd8432f, c2: 0x2b2f3a, a: 0xffffff }],
  }),
  T('sb_returnofsix', 'Return of the Six', 'normal', 'rare', {
    ...sb(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon up to 2 Six Blades units from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', UF('sixblade'), { count: 2, min: 1 }); })],
    art: ['icon', { i: 'banner', c: 0x9a2a3a, c2: 0x2b2f3a, a: 0xffe066 }],
  }),
  B('sb_shogun', 'Six Blades Shogun', 'ember', 'Warrior', 7, 2700, 5000, 'epic', [{ arch: 'sixblade' }, { arch: 'sixblade' }], '2 Six Blades units', {
    ...sb(), text: 'Bond: 2 Six Blades units.\nArrive: Destroy 1 card your opponent controls for each other Six Blades unit you control (up to 2).',
    fx: [arrive(function* (c) {
      const n = Math.min(2, c.units(c.me, { arch: 'sixblade' }).filter((u) => u !== c.uid).length);
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      if (n && t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', count: n, min: 1, ai: 'high', prompt: `Destroy up to ${n} cards` }));
    }, { cond: (c) => c.units(c.me, { arch: 'sixblade' }).some((u) => u !== c.uid) })],
    art: ['knight', pal('ember', { c: 0x2b2f3a, c2: 0xd8432f, weapon: 'sword', helm: 'horned', cape: 0x9a2a3a, size: 1.4 })],
  }),

  // ================================================================ JADEWYRM
  U('jw_bixi', 'Jadewyrm Bixi', 'ember', 'Wyrm', 1, 0, 2000, 'common', {
    ...jw(), text: 'Fall: Summon 1 Jadewyrm unit with a different name from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', UF('jadewyrm', { notId: 'jw_bixi' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('jadewyrm', { notId: 'jw_bixi' })) })],
    art: ['serpent', pal('ember', { c: 0x4fd88a, c2: 0x2b1a14, size: 0.6 })],
  }),
  U('jw_pulao', 'Jadewyrm Pulao', 'ember', 'Wyrm', 1, 0, 1500, 'common', {
    ...jw(), text: 'Fall: Add 1 Jadewyrm Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [fallSearch({ arch: 'jadewyrm', fn: (s, u, card, d) => d.kind !== 'unit' })],
    art: ['serpent', pal('ember', { c: 0x2fbf6a, c2: 0xffe066, size: 0.55 })],
  }),
  U('jw_jiaotu', 'Jadewyrm Jiaotu', 'ember', 'Wyrm', 2, 0, 3000, 'common', {
    ...jw(), kw: ['guard'], text: 'Guard.\nFall: Draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true })],
    art: ['serpent', pal('ember', { c: 0x1f8a4a, c2: 0x9a8a6a, size: 0.7 })],
  }),
  U('jw_chiwen', 'Jadewyrm Chiwen', 'ember', 'Wyrm', 4, 1600, 3000, 'rare', {
    ...jw(), text: 'Your other Jadewyrm units have Ward.\nFall: Summon 1 Jadewyrm unit with a different name from your deck. Once per turn by name.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'jadewyrm') ? { kw: ['ward'] } : null)),
      fall(function* (c) { yield* c.summonFrom('deck', UF('jadewyrm', { notId: 'jw_chiwen' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('jadewyrm', { notId: 'jw_chiwen' })) }),
    ],
    art: ['serpent', pal('ember', { c: 0x4fd88a, c2: 0xffe066, crown: true })],
  }),
  U('jw_suanni', 'Jadewyrm Suanni', 'ember', 'Wyrm', 5, 1900, 4000, 'rare', {
    ...jw(), text: 'Act (once per turn): Destroy 1 other Jadewyrm unit you control; destroy 1 card your opponent controls.',
    fx: [act(function* (c) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'jadewyrm' }).filter((u) => u !== c.uid), { kind: 'pick', ai: 'low', prompt: 'Destroy 1 other Jadewyrm unit' });
      if (m == null) return;
      yield* c.destroy(m);
      if (live(c, c.target)) yield* c.destroy(c.target);
    }, { once: true, target: oppField(), cond: (c) => c.units(c.me, { arch: 'jadewyrm' }).some((u) => u !== c.uid) })],
    art: ['beast', pal('ember', { c: 0x4fd88a, c2: 0xd8432f, horns: true, tail: 'bushy' })],
  }),
  U('jw_mother', 'Jadewyrm Mother Longmu', 'ember', 'Wyrm', 8, 2900, 6500, 'legendary', {
    ...jw(), limit: 1, text: 'Arrive: Summon up to 2 Jadewyrm units with different names from your grave.\nYour Jadewyrm units gain 500 ATK.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', UF('jadewyrm'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('jadewyrm')) }),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'jadewyrm') ? { atk: 500 } : null)),
    ],
    art: ['serpent', pal('ember', { c: 0x2fbf6a, c2: 0xffe066, a: 0xffffff, crown: true, size: 1.5 })],
  }),
  S('jw_path', 'Jadewyrm Path', 'terrain', 'rare', {
    ...jw(), text: 'Jadewyrm units gain 300 ATK and 500 HP.\nOnce per turn (Act): Destroy 1 Jadewyrm unit you control; draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'jadewyrm') ? { atk: 300, hp: 500 } : null)),
      act(function* (c) { const [m] = yield* c.choose(c.units(c.me, { arch: 'jadewyrm' }), { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Jadewyrm unit' }); if (m == null) return; yield* c.destroy(m); yield* c.draw(1); }, { once: true, cond: (c) => c.units(c.me, { arch: 'jadewyrm' }).length > 0 })],
    art: ['icon', { i: 'temple', c: 0x4fd88a, c2: 0x1a2f1a, a: 0xffe066 }],
  }),
  S('jw_unleashed', 'Jade Unleashed', 'quick', 'common', {
    ...jw(), text: 'Destroy 1 Jadewyrm unit you control; summon 1 Jadewyrm unit with a different name from your deck.',
    fx: [cast(function* (c) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'jadewyrm' }), { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Jadewyrm unit' });
      if (m == null) return;
      const id = c.d(m).id;
      yield* c.destroy(m);
      yield* c.summonFrom('deck', UF('jadewyrm', { notId: id }));
    }, { cond: (c) => c.units(c.me, { arch: 'jadewyrm' }).length > 0 && c.deck(c.me, UF('jadewyrm')).length > 0 })],
    art: ['icon', { i: 'whirl', c: 0x4fd88a, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('jw_creation', 'Jade Creation', 'normal', 'rare', {
    ...jw(), text: 'When an opponent\'s unit declares an attack: destroy 1 Jadewyrm unit you control; destroy the attacker.',
    fx: [onAttack(function* (c, a) {
      const [m] = yield* c.choose(c.units(c.me, { arch: 'jadewyrm' }), { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Jadewyrm unit you control' });
      if (m == null) return;
      yield* c.destroy(m);
      if (live(c, a)) yield* c.destroy(a);
    }, (c) => c.units(c.me, { arch: 'jadewyrm' }).length > 0)],
    art: ['icon', { i: 'gem', c: 0x4fd88a, c2: 0x15101f, a: 0xffffff }],
  }),
  M('jw_chaofeng', 'Jadewyrm Chaofeng', 'ember', 'Wyrm', 6, 2400, 5000, 'epic', { min: 2, some: (d) => d.arch === 'jadewyrm' }, {
    ...jw(), text: 'Stack: 2 or more units, including a Jadewyrm unit, with Tiers totalling 6.\nForge Ambush: When your opponent summons a unit: Stack Summon this card, then destroy that unit.\nArrive: Destroy 1 unit your opponent controls with 2000 or less ATK.',
    fx: [
      forgeAmbush('summon', function* (c) { const t = summoned(c); if ((yield* c.stackSelf()) && live(c, t)) yield* c.destroy(t); }, { cond: (c) => c.canStackSelf() && live(c, summoned(c)) }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppUnit({ filter: { maxAtk: 2000 } }) }),
    ],
    art: ['drake', pal('ember', { c: 0x4fd88a, c2: 0xd8432f, wings: true, size: 1.25 })],
  }),

  // ================================================================ TILEWYRM
  U('tn_pinwyrm', 'Tilewyrm Pin', 'ember', 'Dragon', 3, 1400, 2000, 'common', {
    ...tn(), text: 'Act (once per turn, Battle Phase only): Summon 1 Tier 4 or lower Tilewyrm unit from your deck.',
    fx: [act(function* (c) { yield* c.summonFrom('deck', UF('tilewyrm', { maxTier: 4 })); }, { once: true, battle: true, cond: (c) => inBattle(c) && c.canSummonFrom('deck', UF('tilewyrm', { maxTier: 4 })) })],
    art: ['drake', pal('ember', { c: 0xff7a2c, c2: 0xffffff, size: 0.75 })],
  }),
  U('tn_bamboo', 'Tilewyrm Bamboo', 'ember', 'Dragon', 3, 1300, 2000, 'common', {
    ...tn(), text: 'Arrive: If it is the Battle Phase, this card gains 1000 ATK until the end of the turn. Otherwise, add 1 Tilewyrm Spell from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { if (inBattle(c)) yield* c.buff(c.uid, 1000, 0); else yield* c.search({ arch: 'tilewyrm', kind: 'spell' }); }, { nameOnce: true })],
    art: ['drake', pal('ember', { c: 0x4fd88a, c2: 0xff7a2c, size: 0.75 })],
  }),
  U('tn_character', 'Tilewyrm Character', 'ember', 'Dragon', 4, 1800, 2500, 'rare', {
    ...tn(), text: 'Arrive: If it is the Battle Phase, your Tilewyrm units gain 500 ATK until the end of the turn.',
    fx: [arrive(function* (c) { yield* c.buff(c.units(c.me, { arch: 'tilewyrm' }), 500, 0); }, { cond: inBattle })],
    art: ['drake', pal('ember', { c: 0xd8432f, c2: 0xffe066, horns: true })],
  }),
  U('tn_dragonhand', 'Tilewyrm Dragon Hand', 'ember', 'Dragon', 5, 2100, 3500, 'rare', {
    ...tn(), text: 'When this deals battle damage to your opponent: summon 1 Tilewyrm unit from your deck.',
    fx: [hit(function* (c) { yield* c.summonFrom('deck', UF('tilewyrm')); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('tilewyrm')) })],
    art: ['drake', pal('ember', { c: 0xff7a2c, c2: 0x2b1a14, wings: true, size: 1.05 })],
  }),
  U('tn_mangan', 'Tilewyrm Grand Mangan', 'ember', 'Dragon', 8, 3000, 6000, 'legendary', {
    ...tn(), limit: 1, kw: ['twin'], text: 'Twin.\nAct (once per turn, Battle Phase only): Summon up to 2 Tilewyrm units from your grave; they gain 500 ATK until the end of the turn.',
    fx: [act(function* (c) { const got = yield* c.summonFrom('grave', UF('tilewyrm'), { count: 2, min: 1 }); yield* c.buff(got, 500, 0); }, { once: true, battle: true, cond: (c) => inBattle(c) && c.canSummonFrom('grave', UF('tilewyrm')) })],
    art: ['drake', pal('ember', { c: 0xffd23c, c2: 0xd8432f, wings: true, horns: true, armor: true, size: 1.5 })],
  }),
  S('tn_riichi', 'Riichi!', 'quick', 'common', {
    ...tn(), text: 'Summon 1 Tier 4 or lower Tilewyrm unit from your deck. It can attack this turn even if summoned in the Battle Phase.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('tilewyrm', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('tilewyrm', { maxTier: 4 })) })],
    art: ['icon', { i: 'cards', c: 0xffffff, c2: 0xd8432f, a: 0x4fd88a }],
  }),
  S('tn_parlor', 'Tilewyrm Parlor', 'terrain', 'rare', {
    ...tn(), text: 'Tilewyrm units gain 300 ATK.\nOnce per turn, when a Tilewyrm unit you control destroys a unit by battle: draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'tilewyrm') ? { atk: 300 } : null)),
      watch('fall', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.reason === 'battle' && c.extra.side === c.opp && c.s.battle && isA(c, c.s.battle.attacker, 'tilewyrm') })],
    art: ['icon', { i: 'dice', c: 0xd8432f, c2: 0x1a2f1a, a: 0xffffff }],
  }),
  T('tn_ron', 'Ron!', 'normal', 'rare', {
    ...tn(), text: 'When an opponent\'s unit declares an attack: destroy it, then summon 1 Tilewyrm unit from your deck.',
    fx: [onAttack(function* (c, a) { if (live(c, a)) yield* c.destroy(a); yield* c.summonFrom('deck', UF('tilewyrm')); })],
    art: ['icon', { i: 'cards', c: 0xd8432f, c2: 0x15101f, a: 0xffe066 }],
  }),
  B('tn_yakuman', 'Tilewyrm Yakuman', 'ember', 'Dragon', 9, 3300, 6500, 'epic', [{ arch: 'tilewyrm' }, { arch: 'tilewyrm' }, { kin: 'Dragon' }], '2 Tilewyrm units + 1 Dragon', {
    ...tn(), kw: ['pierce'], text: 'Bond: 2 Tilewyrm units + 1 Dragon.\nPierce.\nWhen this destroys a unit by battle: deal 1000 damage to your opponent.',
    fx: [kill(function* (c) { yield* c.damage(c.opp, 1000); })],
    art: ['drake', pal('ember', { c: 0xffffff, c2: 0xd8432f, a: 0x4fd88a, wings: true, horns: true, size: 1.5 })],
  }),
];

export const NX_EMBER_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_EMBER = {
  emberknight: { name: 'Emberknight', el: 'ember', blurb: 'Knights who ride into the back row as equipment when they fall.' },
  hellfuel: { name: 'Hellfuel', el: 'ember', blurb: 'Fiends that summon themselves by burning Tiers from your hand and grave.' },
  calamity: { name: 'Calamity Kings', el: 'ember', blurb: 'Wyrm kings who destroy your own cards to come out, and strike back when destroyed.' },
  sixblade: { name: 'Six Blades', el: 'ember', blurb: 'A band of samurai who grow stronger the more of them stand together.' },
  jadewyrm: { name: 'Jadewyrm', el: 'ember', blurb: 'Wyrm siblings: when one falls, the next one takes its place.' },
  tilewyrm: { name: 'Tilewyrm', el: 'ember', blurb: 'Battle dragons that call each other out in the middle of the Battle Phase.' },
};
export const DECKS_EMBER = buildDecks(LIST, {
  emberknight: { name: 'Emberknight Crusade', master: 'Emberknight Paragons', mascot: 'ek_charlis', blurb: 'Fallen knights become blades for the living.' },
  hellfuel: { name: 'Hellfuel Engine', master: 'Hellfuel Inferno', mascot: 'hf_primarch', blurb: 'Burn Tiers from hand and grave to call ever bigger fiends.' },
  calamity: { name: 'Calamity Court', master: 'Calamity Dominion', mascot: 'ck_dracorex', blurb: 'Destroy your own cards and let the kings come.' },
  sixblade: { name: 'Six Blades Band', master: 'Six Blades Shogunate', mascot: 'sb_shien', blurb: 'Samurai who fight best side by side.' },
  jadewyrm: { name: 'Jadewyrm Siblings', master: 'Jadewyrm Dynasty', mascot: 'jw_mother', blurb: 'Each fallen wyrm calls the next.' },
  tilewyrm: { name: 'Tilewyrm Table', master: 'Tilewyrm Grand Slam', mascot: 'tn_mangan', blurb: 'Dragons that join the fight mid-battle.' },
});
export const SOLO_EMBER = buildSolo(LIST, {
  emberknight: { path: 'The Ember Order', people: [['Pip', 'Squire', 'Pip polishes armor that is still on fire.'], ['Dame Coral', 'Knight', 'She rides with her fallen friends strapped to her saddle.'], ['Sir Roland', 'Paladin', 'Every blade he carries was once a knight.'], ['Charlis', 'Paragon', 'The order\'s last paragon, and its loudest.']] },
  hellfuel: { path: 'The Hellfuel Pits', people: [['Cinders', 'Stoker', 'Cinders feeds the furnace and the furnace feeds him.'], ['Ash', 'Furnace Keeper', 'Ash measures power in Tiers burned.'], ['Ruin', 'Reaver', 'Ruin leaves nothing in your grave worth keeping.'], ['The Primarch', 'Engine Lord', 'Ten Tiers of fire, wearing a crown.']] },
  calamity: { path: 'The Calamity Court', people: [['Herald', 'Court Herald', 'He announces disasters, then causes them.'], ['Maris', 'Tide King', 'The sea king floods his own halls to rise.'], ['Terra', 'Stone King', 'Terra breaks mountains to stand on the rubble.'], ['Dracorex', 'The Emperor', 'Three cards burned, one emperor born.']] },
  sixblade: { path: 'The Six Blades Dojo', people: [['Kaze', 'Student', 'Kaze trains with five friends and five swords.'], ['Hayame', 'Scout', 'Hayame strikes before you see the second blade.'], ['Kizo', 'Duelist', 'Two blades, two strikes, every turn.'], ['Shien', 'Grandmaster', 'He has seen every move, twice.']] },
  jadewyrm: { path: 'The Jade Palace', people: [['Pulao', 'Little Sibling', 'Pulao rings the bell when a sibling falls.'], ['Bixi', 'Carrier', 'Bixi carries the next wyrm on its back.'], ['Chiwen', 'Guardian', 'Nothing touches the family while Chiwen watches.'], ['Longmu', 'The Mother', 'The mother of nine wyrms, and all of them come home.']] },
  tilewyrm: { path: 'The Tile Parlor', people: [['Pin', 'Rookie', 'Pin draws a tile and hopes it is a dragon.'], ['Bamboo', 'Regular', 'Bamboo plays fast and wins faster.'], ['Character', 'Shark', 'He knows what you are holding.'], ['Mangan', 'Grand Champion', 'Every hand a winning hand, every battle a dragon.']] },
});
