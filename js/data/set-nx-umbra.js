// Newest Umbra archetypes.
//   Lovelorn     a devoted fiend that cannot die in battle, and evolves when destroyed (Yubel)
//   Gloomworld   fiends who are strongest when discarded                             (Dark World)
//   Dirge        bone machines that banish themselves from the grave to call others   (Orcust)
//   Doom Lords   fiend kings with Scales and dangerous contracts                     (D/D/D)
//   Bone Servants a horde of skeletons, and the king who counts them                 (Skull Servant)
//   Lunarcats    cat dancers that Bond under the moon                                (Lunalight)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atStart, atEnd, watch, echo, handAct, buried, backAct, canSelf,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, fromForge, U, M, B, S, T,
  bounceWaste,
} from './cardkit.js';
import { A, live, UF, isA, setTrap, graveArch, arriveSearch, castSearch, onAttack, onSummon, scaleFx, scaleText, buildDecks, buildSolo } from './nxkit.js';

const lv = A('lovelorn'), dw = A('gloom'), og = A('dirge'), dk = A('doomlord'), bs = A('bone'), lc = A('lunarcat');
const SAFE = aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { battleSafe: true } : null));
const byId = (id) => ({ fn: (s, u, card, d) => d.id === id });
// Lovelorn: when destroyed, the next form comes from the hand, deck or grave.
const evolve = (id) => fall(function* (c) { yield* c.summonFrom(['hand', 'deck', 'grave'], byId(id)); }, { cond: (c) => c.canSummonFrom(['hand', 'deck', 'grave'], byId(id)) });
// Gloomworld: when this card is discarded from the hand.
const discarded = (run, o = {}) => buried(run, { nameOnce: true, ...o, cond: (c) => c.extra.from === 'hand' && (!o.cond || o.cond(c)) });
// Dirge: banish this card from the grave as the cost of its Echo.
const selfBanish = function* (c) { if (!c.canBanish(c.uid)) return false; yield* c.banish(c.uid); return true; };
const bones = (s, side) => graveArch(s, side, 'bone');

const LIST = [
  // ================================================================ LOVELORN
  U('lv_wingling', 'Lovelorn Wingling', 'umbra', 'Fiend', 2, 800, 1500, 'common', {
    ...lv(), text: 'Arrive: Add 1 Lovelorn card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'lovelorn', notId: 'lv_wingling' })],
    art: ['imp', pal('umbra', { c: 0xff86dd, c2: 0x2e1f4a, wings: true, size: 0.55 })],
  }),
  U('lv_keeper', 'Lovelorn Keeper', 'umbra', 'Fiend', 4, 1500, 3000, 'rare', {
    ...lv(), text: 'Arrive: Send 1 Lovelorn unit from your deck to the grave. Once per turn by name.\nYour Tier 10 or higher Lovelorn units cannot be destroyed by battle.',
    fx: [arrive(function* (c) { yield* c.bury(UF('lovelorn')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('lovelorn')).length > 0 }),
      aura((s, src, t) => (mineUp(src, t) && isArch(t, 'lovelorn') && CARDS[t.id].tier >= 10 ? { battleSafe: true } : null))],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0xff86dd, hat: 'hood', staff: true })],
  }),
  U('lv_devotee', 'Lovelorn Devotee', 'umbra', 'Fiend', 10, 0, 8000, 'epic', {
    ...lv(), reflect: true, text: 'Cannot be destroyed by battle.\nWhen this card is attacked: the attacker\'s controller takes damage equal to its ATK.\nHand Act: Send 1 other card from your hand to the grave; summon this card.\nFall: Summon 1 Lovelorn Terror from your hand, deck or grave.',
    fx: [SAFE,
      handAct(function* (c) { const [u] = yield* c.choose(c.hand(c.me).filter((x) => x !== c.uid), { kind: 'pick', ai: 'low', prompt: 'Send 1 card from your hand to the grave' }); if (u == null) return; yield* c.toGrave(u); if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.hand(c.me).some((x) => x !== c.uid) }),
      evolve('lv_terror')],
    art: ['imp', pal('umbra', { c: 0xff86dd, c2: 0x15101f, wings: true, horns: true, size: 1.35 })],
  }),
  U('lv_terror', 'Lovelorn Terror', 'umbra', 'Fiend', 11, 0, 9000, 'epic', {
    ...lv(), reflect: true, noNormal: true, text: 'Cannot be Normal Summoned.\nCannot be destroyed by battle.\nWhen this card is attacked: the attacker\'s controller takes damage equal to its ATK.\nAt the end of your turn: destroy 1 other unit on the field.\nFall: Summon 1 Lovelorn Nightmare from your hand, deck or grave.',
    fx: [SAFE,
      atEnd(function* (c) { const t = [...c.units(c.opp), ...c.units(c.me)].filter((u) => u !== c.uid); if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 other unit' })); }, { cond: (c) => [...c.units(c.opp), ...c.units(c.me)].some((u) => u !== c.uid) }),
      evolve('lv_nightmare')],
    art: ['imp', pal('umbra', { c: 0x9a2a3a, c2: 0x15101f, wings: true, horns: true, size: 1.45 })],
  }),
  U('lv_nightmare', 'Lovelorn Phantom Nightmare', 'umbra', 'Fiend', 12, 0, 10000, 'legendary', {
    ...lv(), reflect: true, noNormal: true, limit: 1, text: 'Cannot be Normal Summoned.\nCannot be destroyed by battle.\nWhen this card is attacked: the attacker\'s controller takes damage equal to its ATK.\nAt the end of each turn: deal 500 damage to your opponent for each unit they control.',
    fx: [SAFE, atEnd(function* (c) { const n = c.units(c.opp).length; if (n) yield* c.damage(c.opp, 500 * n); }, { both: true, own: true })],
    art: ['imp', pal('umbra', { c: 0x15101f, c2: 0xff86dd, a: 0xffe066, wings: true, horns: true, crown: true, size: 1.6 })],
  }),
  S('lv_wings', 'Wings of Devotion', 'normal', 'rare', {
    ...lv(), text: 'Summon 1 Lovelorn Devotee from your hand or deck.',
    fx: [cast(function* (c) { yield* c.summonFrom(['hand', 'deck'], byId('lv_devotee')); }, { cond: (c) => c.canSummonFrom(['hand', 'deck'], byId('lv_devotee')) })],
    art: ['icon', { i: 'feather', c: 0xff86dd, c2: 0x15101f, a: 0xffffff }],
  }),
  S('lv_mirror', 'Mirror of Devotion', 'quick', 'common', {
    ...lv(), text: 'Choose 1 Lovelorn unit you control: it gains Guard until the end of the turn (your opponent\'s units must attack it). Then draw 1 card.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, 0, 0, { kw: ['guard'] }); yield* c.draw(1); }, { target: myUnit({ filter: { arch: 'lovelorn' } }) })],
    art: ['icon', { i: 'mirror', c: 0xff86dd, c2: 0x2e1f4a, a: 0xffffff }],
  }),
  T('lv_curse', 'Lovelorn Curse', 'normal', 'rare', {
    ...lv(), text: 'When an opponent\'s unit declares an attack: your opponent takes damage equal to its ATK.',
    fx: [onAttack(function* (c, a) { const n = c.atk(a); if (n > 0) yield* c.damage(c.opp, n); })],
    art: ['icon', { i: 'heart', c: 0x9a2a3a, c2: 0x15101f, a: 0xff86dd }],
  }),
  M('lv_spectre', 'Lovelorn Spectre', 'umbra', 'Fiend', 6, 2200, 5000, 'rare', { min: 2, some: (d) => d.arch === 'lovelorn' }, {
    ...lv(), text: 'Stack: 2 or more units, including a Lovelorn unit, with Tiers totalling 6.\nArrive: Add 1 Lovelorn unit from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover(UF('lovelorn')); }, { cond: (c) => c.grave(c.me, UF('lovelorn')).length > 0 })],
    art: ['spirit', pal('umbra', { c: 0xff86dd, c2: 0x2e1f4a, storm: true, size: 1.1 })],
  }),
  B('lv_twinhearts', 'Lovelorn Twin Hearts', 'umbra', 'Fiend', 9, 2800, 7000, 'epic', [{ arch: 'lovelorn' }, { kin: 'Fiend' }], '1 Lovelorn unit + 1 Fiend', {
    ...lv(), reflect: true, text: 'Bond: 1 Lovelorn unit + 1 Fiend.\nCannot be destroyed by battle.\nWhen this card is attacked: the attacker\'s controller takes damage equal to its ATK.\nArrive: Deal 1000 damage to your opponent.',
    fx: [SAFE, arrive(function* (c) { yield* c.damage(c.opp, 1000); })],
    art: ['imp', pal('umbra', { c: 0xff86dd, c2: 0x9a2a3a, wings: true, size: 1.4 })],
  }),

  // ================================================================ GLOOMWORLD
  U('dw_scout', 'Gloomworld Scout', 'umbra', 'Fiend', 2, 900, 1000, 'common', {
    ...dw(), text: 'When this card is discarded: draw 1 card. Once per turn by name.',
    fx: [discarded(function* (c) { yield* c.draw(1); })],
    art: ['imp', pal('umbra', { c: 0x4a3a5a, c2: 0x9fd88a, size: 0.55 })],
  }),
  U('dw_imp', 'Gloomworld Imp', 'umbra', 'Fiend', 3, 1200, 1500, 'common', {
    ...dw(), text: 'Arrive: Discard 1 card; draw 1 card. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.discard(c.me, 1); yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.hand(c.me).length > 0 })],
    art: ['imp', pal('umbra', { c: 0x2e1f4a, c2: 0xff7a2c, horns: true, size: 0.65 })],
  }),
  U('dw_brute', 'Gloomworld Brute', 'umbra', 'Fiend', 4, 2000, 2000, 'rare', {
    ...dw(), text: 'When this card is discarded: summon it. Once per turn by name.',
    fx: [discarded(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { cond: canSelf })],
    art: ['imp', pal('umbra', { c: 0x4a6a2a, c2: 0x2e1f4a, horns: true, size: 0.95 })],
  }),
  U('dw_sorcerer', 'Gloomworld Sorcerer', 'umbra', 'Fiend', 5, 2300, 3000, 'rare', {
    ...dw(), text: 'When this card is discarded: summon it, then destroy 1 Spell or Trap your opponent controls. Once per turn by name.',
    fx: [discarded(function* (c) { if ((yield* c.summon(c.uid))) { const t = c.backs(c.opp); if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 Spell or Trap' })); } }, { cond: canSelf })],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0x9fd88a, hat: 'point', staff: true })],
  }),
  U('dw_grapha', 'Gloomworld Lord Grapha', 'umbra', 'Fiend', 8, 2800, 6000, 'legendary', {
    ...dw(), limit: 1, text: 'When this card is discarded: summon it, then destroy 1 card your opponent controls.\nAct (once per turn): Return 1 other Gloomworld unit you control to the hand; your opponent discards 1 random card.',
    fx: [
      discarded(function* (c) { if ((yield* c.summon(c.uid))) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); } }, { cond: canSelf }),
      act(function* (c) { const [m] = yield* c.choose(c.units(c.me, { arch: 'gloom' }).filter((u) => u !== c.uid), { kind: 'pick', ai: 'low', prompt: 'Return 1 Gloomworld unit to the hand' }); if (m == null) return; yield* c.bounce(m); yield* c.discard(c.opp, 1, { random: true }); }, { once: true, cond: (c) => c.units(c.me, { arch: 'gloom' }).some((u) => u !== c.uid) }),
    ],
    art: ['imp', pal('umbra', { c: 0x15101f, c2: 0x9fd88a, a: 0xff7a2c, wings: true, horns: true, crown: true, size: 1.5 })],
  }),
  S('dw_dealings', 'Gloom Dealings', 'normal', 'common', {
    ...dw(), text: 'Each player draws 1 card, then discards 1 card.',
    fx: [cast(function* (c) { yield* c.draw(1, c.me); yield* c.draw(1, c.opp); yield* c.discard(c.me, 1); yield* c.discard(c.opp, 1); })],
    art: ['icon', { i: 'cards', c: 0x9fd88a, c2: 0x15101f, a: 0xff7a2c }],
  }),
  S('dw_gate', 'Gloomworld Gate', 'terrain', 'rare', {
    ...dw(), theme: 'crimson', text: 'Gloomworld units gain 300 ATK.\nOnce per turn (Act): Discard 1 Gloomworld unit; draw 1 card.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'gloom') ? { atk: 300 } : null)),
      act(function* (c) { const [u] = yield* c.choose(c.hand(c.me, UF('gloom')), { kind: 'pick', ai: 'best', prompt: 'Discard 1 Gloomworld unit' }); if (u == null) return; yield* c.discardCards(u); yield* c.draw(1); }, { once: true, cond: (c) => c.hand(c.me, UF('gloom')).length > 0 })],
    art: ['icon', { i: 'portal', c: 0x9fd88a, c2: 0x15101f, a: 0xff7a2c }],
  }),
  S('dw_tribute', 'Gloom Tribute', 'quick', 'common', {
    ...dw(), text: 'Discard 1 card; draw 1 card.',
    fx: [cast(function* (c) { yield* c.discard(c.me, 1); yield* c.draw(1); }, { cond: (c) => c.hand(c.me).filter((u) => u !== c.uid).length > 0 })],
    art: ['icon', { i: 'hand', c: 0x9fd88a, c2: 0x2e1f4a, a: 0xffffff }],
  }),
  T('dw_ambush', 'Gloomworld Ambush', 'normal', 'rare', {
    ...dw(), text: 'When an opponent\'s unit declares an attack: discard 1 Gloomworld unit; destroy the attacker.',
    fx: [onAttack(function* (c, a) { const [u] = yield* c.choose(c.hand(c.me, UF('gloom')), { kind: 'pick', ai: 'best', prompt: 'Discard 1 Gloomworld unit' }); if (u == null) return; yield* c.discardCards(u); if (live(c, a)) yield* c.destroy(a); }, (c) => c.hand(c.me, UF('gloom')).length > 0)],
    art: ['icon', { i: 'skull', c: 0x9fd88a, c2: 0x15101f, a: 0xff7a2c }],
  }),
  B('dw_beast', 'Gloomworld Beast', 'umbra', 'Fiend', 7, 2700, 5000, 'epic', [{ kin: 'Fiend' }, { kin: 'Fiend' }], '2 Fiends', {
    ...dw(), text: 'Bond: 2 Fiends.\nArrive: Your opponent discards 1 random card.',
    fx: [arrive(function* (c) { yield* c.discard(c.opp, 1, { random: true }); }, { cond: (c) => c.hand(c.opp).length > 0 })],
    art: ['beast', pal('umbra', { c: 0x2e1f4a, c2: 0x9fd88a, horns: true, size: 1.3 })],
  }),

  // ================================================================ DIRGE
  U('og_cymbal', 'Dirge Cymbal Skeleton', 'umbra', 'Machine', 2, 600, 1500, 'common', {
    ...og(), text: 'Echo: Banish this card from your grave; summon 1 Dirge unit from your grave, other than Dirge Cymbal Skeleton. Once per turn by name.',
    fx: [echo(function* (c) { if (yield* selfBanish(c)) yield* c.summonFrom('grave', UF('dirge', { notId: 'og_cymbal' })); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.canSummonFrom('grave', UF('dirge', { notId: 'og_cymbal' })) })],
    art: ['bot', pal('umbra', { c: 0xeeeeee, c2: 0x2e1f4a, type: 'walker', size: 0.6 })],
  }),
  U('og_harp', 'Dirge Harp Horror', 'umbra', 'Machine', 4, 1300, 2000, 'common', {
    ...og(), text: 'Echo: Banish this card from your grave; summon 1 Tier 4 or lower Dirge unit from your deck. Once per turn by name.',
    fx: [echo(function* (c) { if (yield* selfBanish(c)) yield* c.summonFrom('deck', UF('dirge', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.canSummonFrom('deck', UF('dirge', { maxTier: 4 })) })],
    art: ['bot', pal('umbra', { c: 0xd9a03c, c2: 0x2e1f4a, type: 'walker' })],
  }),
  U('og_knight', 'Dirge Knight', 'umbra', 'Machine', 5, 2000, 3000, 'rare', {
    ...og(), text: 'Arrive: Send 1 Dirge card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'dirge' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'dirge' }).length > 0 })],
    art: ['knight', pal('umbra', { c: 0xeeeeee, c2: 0x15101f, weapon: 'sword', helm: 'visor' })],
  }),
  U('og_brass', 'Dirge Brass Bombard', 'umbra', 'Machine', 4, 1800, 2500, 'rare', {
    ...og(), text: 'Arrive: If this card was summoned from the deck or grave, destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack(), cond: (c) => ['deck', 'grave'].includes(c.from(c.uid)) })],
    art: ['bot', pal('umbra', { c: 0xd9a03c, c2: 0x15101f, type: 'mech' })],
  }),
  U('og_worldhorror', 'Dirge World Horror', 'umbra', 'Machine', 7, 2700, 5000, 'epic', {
    ...og(), text: 'Echo: Banish 2 other Dirge cards from your grave; summon this card from your grave. Once per turn by name.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [
      echo(function* (c) { const g = c.grave(c.me, { arch: 'dirge' }).filter((u) => u !== c.uid && c.canBanish(u)); const p = yield* c.choose(g, { kind: 'pick', count: 2, min: 2, ai: 'low', prompt: 'Banish 2 Dirge cards' }); if (p.length < 2) return; yield* c.banish(p); if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { arch: 'dirge' }).filter((u) => u !== c.uid && c.canBanish(u)).length >= 2 }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { target: oppField() }),
    ],
    art: ['golem', pal('umbra', { c: 0xeeeeee, c2: 0x2e1f4a, windows: true, size: 1.3 })],
  }),
  S('og_dirge', 'Dirge of the Dead', 'normal', 'common', {
    ...og(), text: 'Send 1 Dirge unit from your deck to the grave, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.bury(UF('dirge')); yield* c.draw(1); }, { cond: (c) => c.deck(c.me, UF('dirge')).length > 0 })],
    art: ['icon', { i: 'note', c: 0xeeeeee, c2: 0x15101f, a: 0xd9a03c }],
  }),
  S('og_crescendo', 'Dirge Crescendo', 'quick', 'rare', {
    ...og(), text: 'Banish 1 Dirge unit from your grave; destroy 1 card your opponent controls.',
    fx: [cast(function* (c) { const g = c.grave(c.me, UF('dirge')).filter((u) => c.canBanish(u)); const [u] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dirge unit' }); if (u == null) return; yield* c.banish(u); if (live(c, c.target)) yield* c.destroy(c.target); }, {
      target: oppField(), cond: (c) => c.grave(c.me, UF('dirge')).some((u) => c.canBanish(u)),
    })],
    art: ['icon', { i: 'horn', c: 0xd9a03c, c2: 0x15101f, a: 0xffffff }],
  }),
  T('og_requiem', 'Dirge Requiem', 'normal', 'common', {
    ...og(), text: 'When your opponent summons a unit: banish 1 Dirge card from your grave; return that unit to the hand.',
    fx: [{ ...onSummon(function* (c, u) { const g = c.grave(c.me, { arch: 'dirge' }).filter((x) => c.canBanish(x)); const [x] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dirge card' }); if (x == null) return; yield* c.banish(x); if (live(c, u)) yield* c.bounce(u); }, (c) => c.grave(c.me, { arch: 'dirge' }).some((x) => c.canBanish(x))), aiValue: bounceWaste }],
    art: ['icon', { i: 'coffin', c: 0xeeeeee, c2: 0x15101f, a: 0xff86dd }],
  }),
  B('og_galatea', 'Dirge Galatea', 'umbra', 'Machine', 5, 2000, 3500, 'rare', [{ kin: 'Machine' }, { kin: 'Machine' }], '2 Machines', {
    ...og(), text: 'Bond: 2 Machines.\nArrive: Banish 1 Dirge unit from your grave; set 1 Dirge Spell or Trap from your deck.',
    fx: [arrive(function* (c) {
      const g = c.grave(c.me, UF('dirge')).filter((u) => c.canBanish(u)); const [u] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dirge unit' }); if (u == null) return; yield* c.banish(u);
      const opts = c.deck(c.me, { arch: 'dirge', fn: (s, x, card, d) => d.kind !== 'unit' }); const [x] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Dirge Spell or Trap' }); if (x != null) yield* c.setCard(x);
    }, { cond: (c) => c.freeBack(c.me) > 0 && c.grave(c.me, UF('dirge')).some((u) => c.canBanish(u)) })],
    art: ['knight', pal('umbra', { c: 0xeeeeee, c2: 0xff86dd, weapon: 'staff', helm: 'crown' })],
  }),
  M('og_dingirsu', 'Dirge Lord Dingirsu', 'umbra', 'Machine', 8, 3000, 6000, 'legendary', { min: 2, some: (d) => d.arch === 'dirge' }, {
    ...og(), limit: 1, text: 'Stack: 2 or more units, including a Dirge unit, with Tiers totalling 8.\nArrive: Banish 1 card your opponent controls.\nFall: Summon 1 Dirge unit from your grave.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.banish(c.target); }, { target: oppField() }), fall(function* (c) { yield* c.summonFrom('grave', UF('dirge')); }, { cond: (c) => c.canSummonFrom('grave', UF('dirge')) })],
    art: ['drake', pal('umbra', { c: 0xeeeeee, c2: 0x15101f, a: 0xd9a03c, wings: true, armor: true, size: 1.5 })],
  }),

  // ================================================================ DOOM LORDS
  U('dk_orthros', 'Doom Hound Orthros', 'umbra', 'Fiend', 4, 1700, 2500, 'common', {
    ...dk(), scale: 3, text: scaleText(3) + '\nBack Act (once per turn): Destroy 1 other card you control; destroy 1 card your opponent controls.',
    fx: [...scaleFx(), backAct(function* (c) {
      const mine = [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid);
      const [m] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 other card you control' });
      if (m == null) return;
      yield* c.destroy(m);
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }));
    }, { once: true, cond: (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => u !== c.uid) && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['beast', pal('umbra', { c: 0x2e1f4a, c2: 0xd8432f, horns: true, size: 0.9 })],
  }),
  U('dk_kepler', 'Doom Lord Kepler', 'umbra', 'Fiend', 5, 1900, 3000, 'rare', {
    ...dk(), scale: 10, text: scaleText(10) + '\nBack Act (once per turn): Add 1 Doom Lord Spell from your deck to your hand.',
    fx: [...scaleFx(), backAct(function* (c) { yield* c.search({ arch: 'doomlord', kind: 'spell' }); }, { once: true, cond: (c) => c.deck(c.me, { arch: 'doomlord', kind: 'spell' }).length > 0 })],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0xffe066, hat: 'crown', lantern: true })],
  }),
  U('dk_necroslime', 'Doom Necro Slime', 'umbra', 'Fiend', 1, 300, 1000, 'common', {
    ...dk(), text: 'Echo: Banish this card from your grave; Bond Summon 1 Doom Lord Forge unit, using units from your field and grave as materials (grave materials are banished). Once per turn by name.',
    fx: [echo(function* (c) { if (yield* selfBanish(c)) yield* c.bondFromForge({ grave: true, f: { arch: 'doomlord' } }); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.canBondFromForge(true, false, { arch: 'doomlord' }) })],
    art: ['orb', pal('umbra', { c: 0x4fd88a, c2: 0x2e1f4a, size: 0.45 })],
  }),
  U('dk_swirlslime', 'Doom Swirl Slime', 'umbra', 'Fiend', 2, 600, 1500, 'common', {
    ...dk(), text: 'Arrive: Add 1 Doom Lord unit from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(UF('doomlord', { notId: 'dk_swirlslime' }))],
    art: ['orb', pal('umbra', { c: 0x9a2a3a, c2: 0x2e1f4a, size: 0.5 })],
  }),
  U('dk_gilgamesh', 'Doom Lord Gilgamesh', 'umbra', 'Fiend', 6, 2400, 4000, 'epic', {
    ...dk(), text: 'Arrive: Summon 1 Tier 5 or lower Doom Lord unit from your deck; you take 1000 damage. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('doomlord', { maxTier: 5 })); yield* c.damage(c.me, 1000); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('doomlord', { maxTier: 5 })) })],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0xd9a03c, weapon: 'sword', helm: 'crown', size: 1.15 })],
  }),
  S('dk_ruin', 'Doom Contract of Ruin', 'cont', 'rare', {
    ...dk(), text: 'Lasting Spell. At the start of your turn: you take 1000 damage.\nOnce per turn (Act): Destroy 1 card your opponent controls.',
    fx: [cast(function* () {}), atStart(function* (c) { yield* c.damage(c.me, 1000); }), act(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: oppField() })],
    art: ['icon', { i: 'scroll', c: 0x9a2a3a, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('dk_gate', 'Doom Gate of Overlords', 'cont', 'common', {
    ...dk(), text: 'Lasting Spell. Doom Lord units gain 500 ATK.\nAt the start of your turn: you take 500 damage.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'doomlord') ? { atk: 500 } : null)), atStart(function* (c) { yield* c.damage(c.me, 500); })],
    art: ['icon', { i: 'portal', c: 0x9a2a3a, c2: 0x15101f, a: 0xd9a03c }],
  }),
  T('dk_breach', 'Doom Contract Breach', 'normal', 'common', {
    ...dk(), text: 'When an opponent\'s unit declares an attack: destroy 1 card you control; destroy the attacker.',
    fx: [onAttack(function* (c, a) { const mine = [...c.units(c.me), ...c.backs(c.me)].filter((u) => u !== c.uid); const [m] = yield* c.choose(mine, { kind: 'pick', ai: 'low', prompt: 'Destroy 1 card you control' }); if (m == null) return; yield* c.destroy(m); if (live(c, a)) yield* c.destroy(a); }, (c) => [...c.units(c.me), ...c.backs(c.me)].some((u) => u !== c.uid))],
    art: ['icon', { i: 'chain', c: 0x9a2a3a, c2: 0x15101f, a: 0xffffff }],
  }),
  B('dk_caesar', 'Doom Emperor Caesar', 'umbra', 'Fiend', 8, 2800, 6000, 'epic', [{ arch: 'doomlord' }, { arch: 'doomlord' }], '2 Doom Lord units', {
    ...dk(), text: 'Bond: 2 Doom Lord units.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0x9a2a3a, weapon: 'sword', helm: 'crown', cape: 0xd9a03c, size: 1.35 })],
  }),
  B('dk_overlord', 'Doom Super Overlord', 'umbra', 'Fiend', 10, 3400, 8000, 'legendary', [{ arch: 'doomlord' }, { arch: 'doomlord' }, { arch: 'doomlord' }], '3 Doom Lord units', {
    ...dk(), limit: 1, kw: ['ward'], text: 'Bond: 3 Doom Lord units.\nWard.\nArrive: Summon up to 2 Doom Lord units from your grave.\nOnce per turn, when your opponent summons a unit: destroy it.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('grave', UF('doomlord'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('doomlord')) }),
      watch('summon', function* (c) { if (live(c, c.extra.uid)) yield* c.destroy(c.extra.uid); }, { once: true, cond: (c) => c.extra.player === c.opp && live(c, c.extra.uid) }),
    ],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0xffe066, a: 0x9a2a3a, weapon: 'sword', helm: 'crown', wings: true, size: 1.6 })],
  }),

  // ================================================================ BONE SERVANTS
  U('bs_servant', 'Bone Servant', 'umbra', 'Zombie', 1, 300, 500, 'common', {
    ...bs(), text: 'Fall: Send 1 Bone card from your deck to the grave.',
    fx: [fall(function* (c) { yield* c.bury({ arch: 'bone' }); }, { cond: (c) => c.deck(c.me, { arch: 'bone' }).length > 0 })],
    art: ['golem', pal('umbra', { c: 0xeeeeee, c2: 0x2e1f4a, size: 0.5 })],
  }),
  U('bs_wightling', 'Bone Wightling', 'umbra', 'Zombie', 2, 400, 1000, 'common', {
    ...bs(), text: 'Arrive: Send 1 Bone card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'bone' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'bone' }).length > 0 })],
    art: ['golem', pal('umbra', { c: 0xd9c8a0, c2: 0x2e1f4a, size: 0.55 })],
  }),
  U('bs_prince', 'Bone Wight Prince', 'umbra', 'Zombie', 3, 1000, 2000, 'rare', {
    ...bs(), text: 'When this card is sent from your deck to the grave: send 1 Bone card from your deck to the grave.\nEcho: Banish this card from your grave; summon 1 King of the Bone Servants from your deck or grave. Once per turn by name.',
    fx: [
      buried(function* (c) { yield* c.bury({ arch: 'bone', notId: 'bs_prince' }); }, { nameOnce: true, cond: (c) => c.extra.from === 'deck' && c.deck(c.me, { arch: 'bone', notId: 'bs_prince' }).length > 0 }),
      echo(function* (c) { if (yield* selfBanish(c)) yield* c.summonFrom(['deck', 'grave'], byId('bs_king')); }, { nameOnce: true, cond: (c) => c.canBanish(c.uid) && c.canSummonFrom(['deck', 'grave'], byId('bs_king')) }),
    ],
    art: ['knight', pal('umbra', { c: 0xeeeeee, c2: 0xd9a03c, weapon: 'sword', helm: 'crown', size: 0.8 })],
  }),
  U('bs_lady', 'Bone Lady of Lament', 'umbra', 'Zombie', 4, 1300, 2500, 'rare', {
    ...bs(), text: 'Arrive: Summon 1 Bone unit from your grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('bone')); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('bone')) })],
    art: ['mage', pal('umbra', { c: 0xeeeeee, c2: 0x9a2a3a, hat: 'hood' })],
  }),
  U('bs_king', 'King of the Bone Servants', 'umbra', 'Zombie', 5, 0, 4000, 'legendary', {
    ...bs(), text: 'Gains 1000 ATK for each Bone card in your grave.\nEcho: Banish 1 other Bone card from your grave; summon this card from your grave. Once per turn by name.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 1000 * bones(s, src.side) } : null)),
      echo(function* (c) { const g = c.grave(c.me, { arch: 'bone' }).filter((u) => u !== c.uid && c.canBanish(u)); const [u] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Bone card' }); if (u == null) return; yield* c.banish(u); if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { arch: 'bone' }).some((u) => u !== c.uid && c.canBanish(u)) }),
    ],
    art: ['golem', pal('umbra', { c: 0xeeeeee, c2: 0xffe066, crown: true, size: 1.2 })],
  }),
  S('bs_call', 'Call of the Bones', 'normal', 'common', {
    ...bs(), text: 'Send up to 2 Bone cards from your deck to the grave.',
    fx: [cast(function* (c) { yield* c.bury({ arch: 'bone' }, { count: 2, min: 1 }); }, { cond: (c) => c.deck(c.me, { arch: 'bone' }).length > 0 })],
    art: ['icon', { i: 'skull', c: 0xeeeeee, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('bs_crypt', 'Bone Crypt', 'terrain', 'rare', {
    ...bs(), text: 'Bone units gain 200 ATK.\nOnce per turn (Act): Send 1 Bone card from your deck to the grave.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'bone') ? { atk: 200 } : null)),
      act(function* (c) { yield* c.bury({ arch: 'bone' }); }, { once: true, cond: (c) => c.deck(c.me, { arch: 'bone' }).length > 0 })],
    art: ['icon', { i: 'graveyard', c: 0xeeeeee, c2: 0x15101f, a: 0x9fd88a }],
  }),
  T('bs_wall', 'Wall of Bones', 'normal', 'common', {
    ...bs(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Bone unit from your grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.summonFrom('grave', UF('bone')); })],
    art: ['icon', { i: 'wall', c: 0xeeeeee, c2: 0x15101f, a: 0xffffff }],
  }),
  M('bs_colossus', 'Bone Colossus', 'umbra', 'Zombie', 6, 2200, 5500, 'epic', { min: 2, some: (d) => d.arch === 'bone' }, {
    ...bs(), text: 'Stack: 2 or more units, including a Bone unit, with Tiers totalling 6.\nArrive: Summon 1 Bone unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('bone')); }, { cond: (c) => c.canSummonFrom('grave', UF('bone')) })],
    art: ['golem', pal('umbra', { c: 0xeeeeee, c2: 0x2e1f4a, size: 1.35 })],
  }),
  B('bs_dragon', 'Bone Dragon of Ages', 'umbra', 'Zombie', 8, 2500, 6000, 'epic', [{ kin: 'Zombie' }, { kin: 'Zombie' }], '2 Zombies', {
    ...bs(), text: 'Bond: 2 Zombies.\nGains 300 ATK for each Bone card in your grave.\nArrive: Send up to 2 Bone cards from your deck to the grave.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * bones(s, src.side) } : null)),
      arrive(function* (c) { yield* c.bury({ arch: 'bone' }, { count: 2, min: 1 }); }, { cond: (c) => c.deck(c.me, { arch: 'bone' }).length > 0 }),
    ],
    art: ['drake', pal('umbra', { c: 0xeeeeee, c2: 0x2e1f4a, wings: true, size: 1.4 })],
  }),

  // ================================================================ LUNARCATS
  U('lc_kitten', 'Lunarcat Kitten', 'umbra', 'Beast', 2, 800, 1500, 'common', {
    ...lc(), text: 'Arrive: Add 1 Lunarcat Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'lunarcat', kind: 'spell' })],
    art: ['beast', pal('umbra', { c: 0x2e1f4a, c2: 0xff86dd, ears: 'point', size: 0.5 })],
  }),
  U('lc_owl', 'Lunarcat Purple Owl', 'umbra', 'Bird', 3, 1200, 2000, 'common', {
    ...lc(), text: 'Arrive: Send 1 Lunarcat card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'lunarcat' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'lunarcat' }).length > 0 })],
    art: ['bird', pal('umbra', { c: 0x6a3f9a, c2: 0xffe066, size: 0.65 })],
  }),
  U('lc_tiger', 'Lunarcat Tiger', 'umbra', 'Beast', 4, 1800, 2500, 'rare', {
    ...lc(), text: 'Fall: Summon 1 Lunarcat unit from your grave, other than Lunarcat Tiger. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', UF('lunarcat', { notId: 'lc_tiger' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('lunarcat', { notId: 'lc_tiger' })) })],
    art: ['beast', pal('umbra', { c: 0x2e1f4a, c2: 0xffe066, ears: 'point', tail: 'bushy' })],
  }),
  U('lc_panther', 'Lunarcat Panther', 'umbra', 'Beast', 4, 1700, 3000, 'rare', {
    ...lc(), text: 'Fall: If this card was used as a Bond material, draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.reason === 'bond' })],
    art: ['beast', pal('umbra', { c: 0x15101f, c2: 0xff86dd, ears: 'point', tail: 'long' })],
  }),
  S('lc_fusion', 'Lunarcat Fusion', 'normal', 'rare', {
    ...lc(), text: 'Bond Summon 1 Lunarcat Forge unit, using units from your field and grave as materials (grave materials are banished). If your opponent controls a unit summoned from their Forge, you can use units from your deck too.',
    fx: [cast(function* (c) { const deck = c.units(c.opp).some((u) => ['stack', 'bond'].includes(c.how(u))); yield* c.bondFromForge({ grave: true, deck, f: { arch: 'lunarcat' } }); }, {
      cond: (c) => c.canBondFromForge(true, c.units(c.opp).some((u) => ['stack', 'bond'].includes(c.how(u))), { arch: 'lunarcat' }),
    })],
    art: ['icon', { i: 'moon', c: 0xff86dd, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('lc_dance', 'Moonlit Dance', 'quick', 'common', {
    ...lc(), text: 'Add 1 Lunarcat unit from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.recover(UF('lunarcat')); }, { cond: (c) => c.grave(c.me, UF('lunarcat')).length > 0 })],
    art: ['icon', { i: 'star', c: 0xff86dd, c2: 0x2e1f4a, a: 0xffffff }],
  }),
  T('lc_ambush', 'Moonlit Ambush', 'normal', 'common', {
    ...lc(), text: 'When an opponent\'s unit declares an attack: negate the attack, then Bond Summon 1 Lunarcat Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.bondFromForge({ grave: true, f: { arch: 'lunarcat' } }); })],
    art: ['icon', { i: 'moon', c: 0x6a3f9a, c2: 0x15101f, a: 0xffe066 }],
  }),
  B('lc_sabre', 'Lunarcat Sabre Dancer', 'umbra', 'Beast', 5, 2000, 3500, 'rare', [{ arch: 'lunarcat' }, { kin: 'Beast' }], '1 Lunarcat unit + 1 Beast', {
    ...lc(), text: 'Bond: 1 Lunarcat unit + 1 Beast.\nGains 300 ATK for each Beast in your grave.\nArrive: Add 1 Lunarcat Spell from your grave to your hand.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * s.players[src.side].grave.filter((u) => CARDS[s.cards[u].id].kin === 'Beast').length } : null)),
      arrive(function* (c) { yield* c.recover({ kind: 'spell', arch: 'lunarcat' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell', arch: 'lunarcat' }).length > 0 }),
    ],
    art: ['beast', pal('umbra', { c: 0x6a3f9a, c2: 0xd9a03c, ears: 'point', tail: 'bushy', size: 1.1 })],
  }),
  B('lc_catdancer', 'Lunarcat Cat Dancer', 'umbra', 'Beast', 7, 2600, 5000, 'epic', [{ arch: 'lunarcat' }, { arch: 'lunarcat' }], '2 Lunarcat units', {
    ...lc(), kw: ['twin'], text: 'Bond: 2 Lunarcat units.\nTwin.\nArrive: Destroy 1 Spell or Trap your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['beast', pal('umbra', { c: 0x15101f, c2: 0xff86dd, ears: 'point', tail: 'long', size: 1.3 })],
  }),
  B('lc_leo', 'Lunarcat Leo Dancer', 'umbra', 'Beast', 10, 3500, 7000, 'legendary', [{ arch: 'lunarcat' }, { arch: 'lunarcat' }, { arch: 'lunarcat' }], '3 Lunarcat units', {
    ...lc(), limit: 1, kw: ['ward', 'twin'], text: 'Bond: 3 Lunarcat units.\nWard.\nTwin.\nArrive: Destroy every unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp)); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['beast', pal('umbra', { c: 0xffe066, c2: 0x2e1f4a, ears: 'point', tail: 'bushy', horns: true, size: 1.55 })],
  }),
];

export const NX_UMBRA_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_UMBRA = {
  lovelorn: { name: 'Lovelorn', el: 'umbra', blurb: 'A devoted fiend that cannot die in battle, and grows worse each time it is destroyed.' },
  gloom: { name: 'Gloomworld', el: 'umbra', blurb: 'Fiends who are strongest when they are discarded.' },
  dirge: { name: 'Dirge', el: 'umbra', blurb: 'Bone machines that banish themselves from the grave to call the others.' },
  doomlord: { name: 'Doom Lords', el: 'umbra', blurb: 'Fiend kings with Scales and dangerous contracts.' },
  bone: { name: 'Bone Servants', el: 'umbra', blurb: 'A horde of skeletons, and the king who counts every one in the grave.' },
  lunarcat: { name: 'Lunarcats', el: 'umbra', blurb: 'Cat dancers who Bond under the moon.' },
};
export const DECKS_UMBRA = buildDecks(LIST, {
  lovelorn: { name: 'Lovelorn Devotion', master: 'Lovelorn Nightmare', mascot: 'lv_nightmare', blurb: 'A devotion that cannot die in battle.' },
  gloom: { name: 'Gloomworld Court', master: 'Gloomworld Dominion', mascot: 'dw_grapha', blurb: 'Discard your fiends and watch them return.' },
  dirge: { name: 'Dirge Orchestra', master: 'Dirge Requiem', mascot: 'og_dingirsu', blurb: 'Bones that banish themselves to play on.' },
  doomlord: { name: 'Doom Lord Pact', master: 'Doom Overlord Throne', mascot: 'dk_overlord', blurb: 'Sign the contracts and summon the kings.' },
  bone: { name: 'Bone Servant Horde', master: 'Bone King\'s Court', mascot: 'bs_king', blurb: 'Fill the grave with bones and crown the king.' },
  lunarcat: { name: 'Lunarcat Ballet', master: 'Lunarcat Grand Ballet', mascot: 'lc_leo', blurb: 'Cats that Bond under the moonlight.' },
});
export const SOLO_UMBRA = buildSolo(LIST, {
  lovelorn: { path: 'The Lovelorn Abyss', people: [['Wingling', 'Messenger', 'It carries love letters to the abyss.'], ['Keeper', 'Guardian', 'The keeper makes sure nothing harms its master.'], ['Devotee', 'The Devoted', 'Hit it and you hit yourself.'], ['Nightmare', 'Phantom Nightmare', 'Every unit you hold is a wound it opens.']] },
  gloom: { path: 'The Gloomworld', people: [['Scout', 'Hand Imp', 'It loves being thrown away.'], ['Brute', 'Bruiser', 'Discard it and it comes right back.'], ['Sorcerer', 'Shadow Mage', 'Even your traps are a discard away from gone.'], ['Grapha', 'Lord of Gloom', 'The lord who rules from the bottom of the hand.']] },
  dirge: { path: 'The Dirge Hall', people: [['Cymbal', 'Percussion', 'Clang. And another skeleton stands up.'], ['Harp', 'Strings', 'Every string pulls a bone from the deck.'], ['Galatea', 'Conductor', 'She sets the score in the back row.'], ['Dingirsu', 'Bone Lord', 'The orchestra\'s final, banishing note.']] },
  doomlord: { path: 'The Doom Throne', people: [['Slime', 'Contract Slime', 'It oozes through the fine print.'], ['Orthros', 'Hound', 'Two heads, two Scales, one contract.'], ['Gilgamesh', 'Doom Lord', 'He pays in LP and smiles.'], ['Super Overlord', 'The Throne', 'Three kings in one, and every contract signed.']] },
  bone: { path: 'The Bone Crypt', people: [['Servant', 'Skeleton', 'Just a skeleton. There are thousands more.'], ['Wightling', 'Gravedigger', 'It digs its own grave and its friends\'.'], ['Lady', 'Lament', 'She sings and the bones dance.'], ['The King', 'Bone King', 'A thousand ATK for every bone in the crypt.']] },
  lunarcat: { path: 'The Moonlit Ballet', people: [['Kitten', 'Student', 'The kitten practices pirouettes at midnight.'], ['Owl', 'Choreographer', 'The owl plans every step.'], ['Cat Dancer', 'Prima', 'Two strikes, every dance.'], ['Leo', 'Star Dancer', 'When Leo dances, nothing is left standing.']] },
});
