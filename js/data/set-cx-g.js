// Combo expansion, part G: new support for three older decks, with exact lists and second Solo paths.
//   Rankbreaker     Tier 3 umbra Warriors with grave effects, a Trap that stands up as a Tier 4 Warrior, a
//                   Rank 3 bridge that raises two Warriors to Tier 4, a Rank 3 that hands its Charge to a
//                   Rank 4, and the Iron Warlord, whose Charge thresholds end in a summon lock
//   Sky Ace         a second pilot who tags into a form at quick speed, forms with their own jobs, and Spells
//                   that need an empty field (only Sky Ace Forge units), including a steal
//   Mischief Kids   four Kids that call a different Kid when they become Bond material, a Bond chain from
//                   1 to 3, a Bond Spell for your opponent's turn and the Grand Prankster
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, act, cast, aura, handAct, quick, canSelf, U, M, B, S, T, echo, fall, atStart, atEnd, bondMat,
} from './cardkit.js';
import { A, live, setTrap, buildSolo } from './nxkit.js';
import { starterOf } from './set-cx-a.js';

const rk = A('rankbreaker'), sa = A('skyace'), pk = A('mischief');
const oppCards = (c) => [...c.units(c.opp), ...c.backs(c.opp)];

// ================================================================ Rankbreaker helpers
const UW = { kind: 'unit', el: 'umbra', kin: 'Warrior' };
const UW3 = { ...UW, maxTier: 3, minTier: 3, mono: false };
const RK_RANK = { arch: 'rankbreaker', fn: (s, u, card, d) => !!(d.stack && d.stack.rank != null) };
const RK_RANK4 = { arch: 'rankbreaker', fn: (s, u, card, d) => !!(d.stack && d.stack.rank === 4) };
const RK_T3 = { arch: 'rankbreaker', kind: 'unit', minTier: 3, maxTier: 3, mono: false };
const RK_ST = { arch: 'rankbreaker', fn: (s, u, card, d) => d.kind === 'spell' || d.kind === 'trap' };
const charge = (s, src) => (src && src.counters) || 0;
// Hollow Banner: destroy itself (and up to 1 other card), then 2 Warriors with the same Tier from the grave,
// each 1 Tier higher. Only umbra units for the rest of the turn.
function* banner(c) {
  const others = [...c.units(c.me), ...c.backs(c.me), ...oppCards(c)].filter((u) => u !== c.uid);
  const [t] = others.length && (yield* c.ask('Destroy 1 other card on the field too?', c.units(c.opp).length + c.backs(c.opp).length > 0))
    ? yield* c.choose(others, { kind: 'target', ai: (s, u) => (s.cards[u].side !== c.me ? 10 : -10), prompt: 'Destroy 1 other card on the field' }) : [];
  c.lock(c.me, 'only:umbra');
  yield* c.destroy([c.uid, t].filter((u) => u != null));
  const g = c.grave(c.me, { kind: 'unit', kin: 'Warrior', mono: false }).filter((u) => c.canSummon(u));
  const tiers = [...new Set(g.map((u) => c.d(u).tier))].filter((n) => g.filter((u) => c.d(u).tier === n).length >= 2);
  if (!tiers.length || c.free(c.me) < 2) return;
  const [first] = yield* c.choose(g.filter((u) => tiers.includes(c.d(u).tier)), { kind: 'summon', ai: 'best', prompt: 'Summon 2 Warriors with the same Tier: choose the first' });
  if (first == null) return;
  const [second] = yield* c.choose(g.filter((u) => u !== first && c.d(u).tier === c.d(first).tier), { kind: 'summon', ai: 'best', prompt: 'Choose the second' });
  for (const u of [first, second]) if (u != null && (yield* c.summon(u))) c.flag(u, 'tierUp', 1);
}
// Relay Phantom: this card and its Charge go to a Rank 4: it gains this card's Charge plus 1.
function* relay(c) {
  const [t] = yield* c.choose(c.units(c.me, RK_RANK4).filter((u) => u !== c.uid), { kind: 'target', ai: 'best', prompt: 'Choose 1 Rankbreaker Rank 4: it takes this card and its Charge' });
  if (t == null) return;
  const n = c.counters(c.uid) + 1;
  yield* c.toGrave(c.uid);
  if (live(c, t)) yield* c.addCharge(t, n);
}
const relayCond = (c) => c.units(c.me, RK_RANK4).some((u) => u !== c.uid);

// ================================================================ Sky Ace helpers
const PILOT = { kind: 'unit', fn: (s, u, card, d) => d.id === 'sa_raye' || d.id === 'sa_kaede' };
const FORM = { arch: 'skyace', mono: true, fn: (s, u, card, d) => !!d.form };
const SPELL = { kind: 'spell' };
const spells = (c) => c.grave(c.me, SPELL).length;
// "If you control no units, or only Sky Ace Forge units" (the Forge units stand where the pilot flies from).
const clear = (c) => c.units(c.me).every((u) => c.d(u).arch === 'skyace' && !!c.d(u).mono);
const CLEAR_TEXT = 'If you control no units, or only Sky Ace Forge units';

// ================================================================ Mischief helpers
const KID = { arch: 'mischief', kind: 'unit', mono: false, fn: (s, u, card, d) => d.name.startsWith('Mischief Kid') };
const kidOther = (c) => ({ ...KID, fn: (s, u, card, d) => d.name.startsWith('Mischief Kid') && d.name !== c.d(c.uid).name });
const byMischief = (c) => c.extra.by != null && c.s.cards[c.extra.by] && c.d(c.extra.by).arch === 'mischief';
// "When this card is sent to the grave as material for a Mischief Bond: summon 1 Mischief Kid with a different
// name from your deck, then (its own job)."
const kidMat = (side) => bondMat(function* (c) {
  yield* c.summonFrom('deck', kidOther(c));
  yield* side(c);
}, { nameOnce: true, cond: (c) => byMischief(c) });
const kidText = (side) => `When this card is used as material for a Mischief Bond Summon: summon 1 Mischief Kid with a different name from your deck, then ${side} Once per turn by name.`;
const PK_BOND = { arch: 'mischief', mono: true, fn: (s, u, card, d) => !!d.bond };
const names3 = (s, set) => new Set(set.map((u) => CARDS[s.cards[u].id].name)).size === set.length;

const LIST = [
  // ================================================================ RANKBREAKER
  U('rk_shade', 'Rankbreaker Shade Lancer', 'umbra', 'Warrior', 3, 1300, 2000, 'rare', {
    ...rk(), text: 'Echo: If you control an umbra Warrior, summon this card from your grave. Once per turn by name.\nFall: If this card was used as a Stack material, send 1 Rankbreaker card from your deck to the grave. Once per turn by name.',
    fx: [
      echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, UW).length > 0 }),
      fall(function* (c) { yield* c.bury({ arch: 'rankbreaker' }); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' && c.deck(c.me, { arch: 'rankbreaker' }).length > 0 }),
    ],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0x8f958c, a: 0xff4fd8, helm: 'visor', weapon: 'spear', size: 0.8 })],
  }),
  U('rk_gauntlet', 'Rankbreaker Rusted Gauntlet', 'umbra', 'Warrior', 3, 1000, 2200, 'common', {
    ...rk(), text: 'Echo: If you control a Rankbreaker Rank, summon this card from your grave. Once per turn by name.',
    fx: [echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.units(c.me, RK_RANK).length > 0 })],
    art: ['knight', pal('umbra', { c: 0x6e4a28, c2: 0x2e1f4a, a: 0xd8432f, helm: 'horn', shield: true, size: 0.8 })],
  }),
  U('rk_squire', 'Rankbreaker Ash Squire', 'umbra', 'Warrior', 3, 1100, 1800, 'common', {
    ...rk(), text: 'Hand Act: Send this card from your hand to the grave; send 1 Tier 3 Rankbreaker unit from your deck to the grave. Once per turn by name.\nEcho: Banish this card; add 1 Rankbreaker Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [
      handAct(function* (c) { yield* c.discardCards(c.uid); yield* c.bury(RK_T3); }, { nameOnce: true, cond: (c) => c.deck(c.me, RK_T3).length > 0 }),
      echo(function* (c) { yield* c.banish(c.uid); yield* c.search(RK_ST); }, { nameOnce: true, cond: (c) => c.deck(c.me, RK_ST).length > 0 }),
    ],
    art: ['knight', pal('umbra', { c: 0x5f645e, c2: 0x2e1f4a, a: 0xff8a3c, helm: 'hood', weapon: 'sword', size: 0.75 })],
  }),
  S('rk_horn', 'Rankbreaker Rally Horn', 'quick', 'rare', {
    ...rk(), text: 'Summon 1 Tier 3 umbra Warrior from your deck or grave. You can activate only 1 Rankbreaker Rally Horn per turn.',
    fx: [cast(function* (c) { yield* c.summonFrom(['deck', 'grave'], UW3); }, { nameOnce: true, cond: (c) => c.canSummonFrom(['deck', 'grave'], UW3) })],
    art: ['icon', { i: 'horn', c: 0x8f958c, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),
  T('rk_armor', 'Rankbreaker Revenant Armor', 'normal', 'rare', {
    ...rk(), text: 'Summon this card as a unit (umbra Warrior, Tier 4, 1600 ATK / 2400 HP; it is a Trap again when it leaves the field).',
    fx: [cast(function* (c) { yield* c.becomeUnit('rk_armor_u'); }, { when: 'any', cond: (c) => c.canBecomeUnit('rk_armor_u') })],
    art: ['icon', { i: 'shield', c: 0x2e1f4a, c2: 0x8f958c, a: 0xff4fd8 }],
  }),
  U('rk_armor_u', 'Rankbreaker Revenant Armor', 'umbra', 'Warrior', 4, 1600, 2400, 'rare', {
    ...rk(), collectible: false, text: 'A Trap that summoned itself as a unit. When it leaves the field, it is Rankbreaker Revenant Armor (a Trap) again.',
    fx: [],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0x8f958c, a: 0xff4fd8, helm: 'visor', shield: true, size: 0.9 })],
  }),
  T('rk_stand', 'Rankbreaker Last Stand', 'normal', 'rare', {
    ...rk(), text: 'When your opponent activates a card or effect, if you control a Rankbreaker Rank: negate it. Then 1 Rankbreaker Rank you control gains 1 Charge.',
    fx: [cast(function* (c) {
      c.negateLink(c.eventLink());
      const [r] = yield* c.choose(c.units(c.me, RK_RANK), { kind: 'target', ai: 'best', prompt: 'Choose 1 Rankbreaker Rank to gain 1 Charge' });
      if (r != null) yield* c.addCharge(r, 1);
    }, { when: 'activate', cond: (c) => !!c.eventLink() && c.units(c.me, RK_RANK).length > 0 })],
    art: ['icon', { i: 'banner', c: 0xff4fd8, c2: 0x2e1f4a, a: 0x8f958c }],
  }),
  M('rk_banner', 'Rankbreaker Hollow Banner', 'umbra', 'Warrior', 3, 1800, 3000, 'rare', { rank: 3, min: 2, max: 3, each: (d) => d.kin === 'Warrior' }, {
    ...rk(), text: 'Rank Stack 3: 2 or 3 Tier 3 Warriors. It enters with 1 Charge for each.\nAct (once per turn): Destroy this card and up to 1 other card on the field; then summon 2 Warriors with the same Tier from your grave. They are 1 Tier higher while on the field. For the rest of this turn, you cannot summon units except umbra units.',
    fx: [act(banner, { once: true })],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0xff4fd8, a: 0x8f958c, helm: 'visor', cape: 0x5a3d8f, weapon: 'spear', size: 1.05 })],
  }),
  M('rk_relay', 'Rankbreaker Relay Phantom', 'umbra', 'Warrior', 3, 1600, 2800, 'rare', { rank: 3, min: 2, max: 3, each: (d) => d.kin === 'Warrior' }, {
    ...rk(), text: 'Rank Stack 3: 2 or 3 Tier 3 Warriors. It enters with 1 Charge for each.\nAct, or Quick in answer to your opponent (once per turn): Choose 1 Rankbreaker Rank 4 you control. Send this card to the grave; that unit gains this card\'s Charge, plus 1 (this card itself becomes material).',
    fx: [act(relay, { once: true, cond: relayCond }), quick('any', relay, { cond: relayCond })],
    art: ['spirit', pal('umbra', { c: 0x5a3d8f, c2: 0xff4fd8, a: 0xffffff, size: 1.0 })],
  }),
  M('rk_warlord', 'Rankbreaker Iron Warlord', 'umbra', 'Warrior', 4, 2600, 5200, 'legendary', { rank: 4, min: 2, max: 3, each: (d) => d.kin === 'Warrior' }, {
    ...rk(), limit: 1,
    // 5 or more Charge: your opponent cannot Normal or Special Summon.
    lock: (s, src, { p }) => p !== src.side && src.zone === 'unit' && charge(s, src) >= 5,
    text: 'Rank Stack 4: 2 or 3 Tier 4 Warriors. It enters with 1 Charge for each.\n1 or more Charge: gains 300 ATK for each Charge.\n3 or more Charge: cannot be destroyed by card effects.\n5 or more Charge: your opponent cannot Normal or Special Summon units.\nAt the start of your turn: remove 1 Charge from this card.',
    fx: [
      aura((s, src, t) => (t === src && src.zone === 'unit' && charge(s, src) > 0 ? { atk: 300 * charge(s, src), ...(charge(s, src) >= 3 ? { effectSafe: true } : {}) } : null)),
      atStart(function* (c) { yield* c.spendCharge(c.uid, 1); }, { cond: (c) => c.counters(c.uid) > 0 }),
    ],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0x8f958c, a: 0xff4fd8, helm: 'horn', armor: true, weapon: 'hammer', size: 1.4 })],
  }),

  // ================================================================ SKY ACE
  U('sa_kaede', 'Sky Ace Kaede', 'volt', 'Warrior', 4, 1500, 2500, 'rare', {
    ...sa(), text: 'Quick (once per turn by name, either player\'s turn): Bond Summon 1 Sky Ace form (Bond: 1 Sky Ace pilot) using this card.\nEcho: ' + CLEAR_TEXT + ', summon this card from your grave. Once per turn by name.',
    fx: [
      quick('any', function* (c) { yield* c.bondUsing([c.uid], FORM); }, { nameOnce: true, cond: (c) => c.canBondUsing([c.uid], FORM) }),
      act(function* (c) { yield* c.bondUsing([c.uid], FORM); }, { nameOnce: true, cond: (c) => c.canBondUsing([c.uid], FORM) }),
      echo(function* (c) { if (canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && clear(c) }),
    ],
    art: ['knight', pal('volt', { c: 0xd8432f, c2: 0xf4f8ff, a: 0xffe066, helm: 'visor', size: 0.85 })],
  }),
  B('sa_tsubame', 'Sky Ace Tsubame', 'volt', 'Machine', 4, 1500, 2000, 'rare', [PILOT], 'Sky Ace Raye or Sky Ace Kaede', {
    ...sa(), form: true, text: 'Bond: 1 Sky Ace pilot (Raye or Kaede).\nEnd Phase (your turn): Add 1 Sky Ace card from your deck to your hand. Once per turn by name.',
    fx: [atEnd(function* (c) { yield* c.search({ arch: 'skyace' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'skyace' }).length > 0 })],
    art: ['bot', pal('volt', { c: 0x2f9fd8, c2: 0xf4f8ff, a: 0xffe066, type: 'mech', size: 0.95 })],
  }),
  B('sa_akane', 'Sky Ace Akane', 'volt', 'Machine', 4, 1600, 2000, 'rare', [PILOT], 'Sky Ace Raye or Sky Ace Kaede', {
    ...sa(), form: true, text: 'Bond: 1 Sky Ace pilot (Raye or Kaede).\nArrive: Add 1 Sky Ace Spell from your grave to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.recover({ arch: 'skyace', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.grave(c.me, { arch: 'skyace', kind: 'spell' }).length > 0 })],
    art: ['bot', pal('volt', { c: 0xff4fd8, c2: 0xf4f8ff, a: 0xffe066, type: 'mech', size: 0.95 })],
  }),
  B('sa_hibana', 'Sky Ace Hibana', 'volt', 'Machine', 4, 1800, 2200, 'rare', [PILOT], 'Sky Ace Raye or Sky Ace Kaede', {
    ...sa(), form: true, text: 'Bond: 1 Sky Ace pilot (Raye or Kaede).\nArrive: If your opponent controls more units than you do, destroy 1 card they control. Once per turn by name.',
    fx: [arrive(function* (c) {
      const [t] = yield* c.choose(oppCards(c), { kind: 'target', ai: 'high', prompt: 'Destroy 1 card your opponent controls' });
      if (t != null) yield* c.destroy(t);
    }, { nameOnce: true, cond: (c) => c.units(c.opp).length > c.units(c.me).length && oppCards(c).length > 0 })],
    art: ['bot', pal('volt', { c: 0xff8a3c, c2: 0x15101f, a: 0xffe066, type: 'mech', size: 0.95 })],
  }),
  S('sa_briefing', 'Sky Ace Briefing', 'normal', 'common', {
    ...sa(), text: 'Add 1 Sky Ace pilot (Raye or Kaede) from your deck to your hand. Then, if there are 3 or more Spells in your grave, add 1 Sky Ace Spell from your deck to your hand too. You can activate only 1 Sky Ace Briefing per turn.',
    fx: [cast(function* (c) {
      const strong = spells(c) >= 3;
      yield* c.search(PILOT);
      if (strong) yield* c.search({ arch: 'skyace', kind: 'spell' });
    }, { nameOnce: true, cond: (c) => c.deck(c.me, PILOT).length > 0 })],
    art: ['icon', { i: 'map', c: 0x2f9fd8, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('sa_hijack', 'Sky Ace Signal Hijack', 'normal', 'epic', {
    ...sa(), text: CLEAR_TEXT + ': take control of 1 unit your opponent controls until the end of this turn. If there are 3 or more Spells in your grave, its effects are negated this turn too.\nWhile you control the stolen unit, your Spells that need an empty field cannot be activated: cast them first, or use the stolen unit as material.',
    fx: [cast(function* (c) {
      const strong = spells(c) >= 3;
      const [t] = yield* c.choose(c.units(c.opp).filter((u) => c.canTakeControl(u)), { kind: 'target', ai: 'high', prompt: 'Take control of 1 unit' });
      if (t == null) return;
      if ((yield* c.takeControl(t)) && strong) c.muteTurn(t);
    }, { cond: (c) => clear(c) && c.units(c.opp).some((u) => c.canTakeControl(u)) })],
    art: ['icon', { i: 'plug', c: 0xffe066, c2: 0x15101f, a: 0x2f9fd8 }],
  }),
  S('sa_overdrive', 'Sky Ace Overdrive', 'quick', 'rare', {
    ...sa(), text: CLEAR_TEXT + ': destroy 1 card your opponent controls. If there are 3 or more Spells in your grave, banish it instead.',
    fx: [cast(function* (c) {
      const strong = spells(c) >= 3;
      const [t] = yield* c.choose(oppCards(c), { kind: 'target', ai: 'high', prompt: 'Choose 1 card your opponent controls' });
      if (t == null) return;
      if (strong && c.canBanish(t)) yield* c.banish(t); else yield* c.destroy(t);
    }, { cond: (c) => clear(c) && oppCards(c).length > 0 })],
    art: ['icon', { i: 'bolt', c: 0xffe066, c2: 0xd8432f, a: 0xf4f8ff }],
  }),

  // ================================================================ MISCHIEF KIDS
  U('pk_fizz', 'Mischief Kid Fizz', 'tide', 'Spirit', 1, 300, 800, 'common', {
    ...pk(), text: kidText('deal 300 damage to your opponent.'),
    fx: [kidMat(function* (c) { yield* c.damage(c.opp, 300); })],
    art: ['spirit', pal('tide', { c: 0x9fe3ff, c2: 0xff4fd8, a: 0xffe066, size: 0.45 })],
  }),
  U('pk_puddle', 'Mischief Kid Puddle', 'tide', 'Aqua', 1, 200, 1000, 'common', {
    ...pk(), text: kidText('gain 500 LP.'),
    fx: [kidMat(function* (c) { yield* c.heal(c.me, 500); })],
    art: ['spirit', pal('tide', { c: 0x2f9fd8, c2: 0x9fe3ff, a: 0xffffff, size: 0.45 })],
  }),
  U('pk_scribble', 'Mischief Kid Scribble', 'tide', 'Psychic', 1, 400, 600, 'common', {
    ...pk(), text: kidText('you can discard 1 card to draw 1 card.'),
    fx: [kidMat(function* (c) { if (c.hand(c.me).length && (yield* c.ask('Discard 1 card to draw 1?', false))) { yield* c.discard(c.me, 1); yield* c.draw(1); } })],
    art: ['imp', pal('tide', { c: 0xffe066, c2: 0x2f9fd8, a: 0xff4fd8, size: 0.45 })],
  }),
  U('pk_tumble', 'Mischief Kid Tumble', 'tide', 'Beast', 1, 500, 700, 'common', {
    ...pk(), text: kidText('send 1 Mischief card from your deck to the grave.'),
    fx: [kidMat(function* (c) { yield* c.bury({ arch: 'mischief' }); })],
    art: ['beast', pal('tide', { c: 0xff8a3c, c2: 0x9fe3ff, a: 0xffe066, ears: 'round', size: 0.45 })],
  }),
  B('pk_lookout', 'Mischief Lookout', 'tide', 'Bird', 2, 800, 1500, 'common', [KID], '1 Mischief Kid', {
    ...pk(), text: 'Bond: 1 Mischief Kid (Bond Rating 1).',
    fx: [],
    art: ['bird', pal('tide', { c: 0x9fe3ff, c2: 0xffe066, a: 0xff4fd8, size: 0.6 })],
  }),
  B('pk_jester', 'Mischief Jester', 'tide', 'Fiend', 4, 1600, 2400, 'rare', [{ arch: 'mischief', kind: 'unit' }, { arch: 'mischief', kind: 'unit' }], '2 Mischief units', {
    ...pk(), text: 'Bond: 2 Mischief units (Bond Rating 2).\nArrive: Add 1 Mischief Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'mischief', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'mischief', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['imp', pal('tide', { c: 0xff4fd8, c2: 0x2f9fd8, a: 0xffe066, size: 0.9 })],
  }),
  B('pk_nanny', 'Mischief Nanny Bot', 'tide', 'Machine', 4, 1200, 3000, 'rare', [{ arch: 'mischief', kind: 'unit' }, { arch: 'mischief', kind: 'unit' }], '2 Mischief units', {
    ...pk(), text: 'Bond: 2 Mischief units (Bond Rating 2).\nQuick (once per turn, during your opponent\'s turn): Send this card to the grave; summon up to 2 Mischief Kids with different names from your grave.',
    fx: [quick('any', function* (c) {
      yield* c.toGrave(c.uid);
      const first = yield* c.summonFrom('grave', KID);
      if (first.length) yield* c.summonFrom('grave', { ...KID, fn: (s, u, card, d) => d.name.startsWith('Mischief Kid') && d.name !== CARDS[s.cards[first[0]].id].name });
    }, { cond: (c) => c.s.active !== c.me && c.grave(c.me, KID).length > 0 })],
    art: ['bot', pal('tide', { c: 0xf4f8ff, c2: 0x9fe3ff, a: 0xff4fd8, type: 'drone', size: 0.9 })],
  }),
  S('pk_pileup', 'Mischief Pile-Up', 'quick', 'epic', {
    ...pk(), text: 'Activate only during your opponent\'s turn: Bond Summon 1 Mischief Bond unit, using units you control as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing(c.units(c.me), PK_BOND); }, { cond: (c) => c.s.active !== c.me && c.canBondUsing(c.units(c.me), PK_BOND) })],
    art: ['icon', { i: 'blocks', c: 0xff4fd8, c2: 0x2f9fd8, a: 0xffe066 }],
  }),
  B('pk_prankster', 'Mischief Grand Prankster', 'tide', 'Fiend', 8, 3000, 5500, 'legendary', [KID, KID, KID], '3 Mischief Kids with different names', {
    ...pk(), limit: 1, bondCheck: names3,
    text: 'Bond: 3 Mischief Kids with different names.\nArrive: If this card was summoned during your opponent\'s turn, destroy every unit they control. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp)); }, { nameOnce: true, cond: (c) => c.s.active !== c.me && c.units(c.opp).length > 0 })],
    art: ['imp', pal('tide', { c: 0x15101f, c2: 0xff4fd8, a: 0xffe066, crown: true, size: 1.35 })],
  }),
];

export const CX_G_SET = LIST.map((c) => ({ set: 'cx', ...c }));
export const SOLO_CX_G = buildSolo(LIST, {
  rankbreaker2: { arch: 'rankbreaker', path: 'The Iron Relay', rewards: ['rk_shade', 'rk_banner', 'rk_relay', 'rk_warlord'], people: [['Shade Lancer', 'Rankbreaker', 'One shadow calls the next.'], ['Hollow Banner', 'Rankbreaker', 'Fall, and rise one step higher.'], ['Relay Phantom', 'Rankbreaker', 'I give the Warlord everything I hold.'], ['Iron Warlord', 'Rankbreaker', 'Five Charges, and no one else may come.']] },
  skyace2: { arch: 'skyace', path: 'The Empty Sky', rewards: ['sa_kaede', 'sa_tsubame', 'sa_hijack', 'sa_hibana'], people: [['Kaede', 'Sky Ace', 'Clear the field. I fly better alone.'], ['Tsubame', 'Sky Ace', 'Every night I bring back a new plan.'], ['Hijack', 'Sky Ace', 'Your best unit flies with me today.'], ['Hibana', 'Sky Ace', 'Outnumbered? Good.']] },
  mischief2: { arch: 'mischief', path: 'The Grand Prank', rewards: ['pk_fizz', 'pk_jester', 'pk_nanny', 'pk_prankster'], people: [['Fizz', 'Mischief Kid', 'Tag, you are it.'], ['Jester', 'Mischief', 'I always have the next trick.'], ['Nanny Bot', 'Mischief', 'Bedtime is over. Everyone up.'], ['Grand Prankster', 'Mischief', 'On your turn, the joke is on you.']] },
});

export const EXACT_CX_G = {
  rankbreaker: {
    starter: starterOf([['rk_shade', 3], ['rk_gauntlet', 2], ['rk_squire', 2], ['rk_phantom', 3], ['rk_horn', 2], ['rk_armor', 2], ['rk_stand', 2], ['rk_ryzeal', 2], ['rk_raptor', 2], ['rk_onomat', 2], ['rk_rankup', 2], ['rk_fogblade', 2]],
      [['rk_banner', 1], ['rk_relay', 1], ['rk_warlord', 1]]),
    champion: {
      name: 'Rankbreaker Iron Relay',
      main: [['rk_shade', 3], ['rk_gauntlet', 2], ['rk_squire', 2], ['rk_phantom', 3], ['rk_horn', 2], ['rk_armor', 2], ['rk_stand', 2], ['rk_ryzeal', 2], ['rk_raptor', 2], ['rk_onomat', 1], ['rk_mist', 2], ['rk_rankup', 2], ['rk_fogblade', 2],
        ['ht_gamma', 2], ['ht_bell', 2], ['ht_ogre', 3], ['mg_echo', 2], ['n_nullwisp', 2]],
      forge: [['rk_banner', 2], ['rk_relay', 2], ['rk_warlord', 1], ['rk_arc', 1], ['rk_duodrive', 1], ['rk_falcon', 1], ['n_ziggurat', 1], ['fg_relay', 1]],
    },
  },
  skyace: {
    starter: starterOf([['sa_kaede', 3], ['sa_raye', 3], ['sa_roze', 2], ['sa_briefing', 3], ['sa_hijack', 2], ['sa_overdrive', 2], ['sa_engage', 3], ['sa_widow', 2], ['sa_jamming', 2], ['sa_afterburn', 2], ['sa_hornet', 2]],
      [['sa_tsubame', 1], ['sa_akane', 1], ['sa_hibana', 1], ['sa_kagari', 1]]),
    champion: {
      name: 'Sky Ace Empty Sky',
      main: [['sa_kaede', 3], ['sa_raye', 3], ['sa_roze', 2], ['sa_scramble', 1], ['sa_briefing', 3], ['sa_hijack', 2], ['sa_overdrive', 2], ['sa_engage', 3], ['sa_widow', 3], ['sa_jamming', 2], ['sa_afterburn', 2], ['sa_hornet', 1], ['sa_hangar', 1],
        ['ht_gamma', 2], ['ht_bell', 2], ['ht_ogre', 3], ['mg_echo', 2], ['n_nullwisp', 2]],
      forge: [['sa_tsubame', 2], ['sa_akane', 2], ['sa_hibana', 2], ['sa_kagari', 1], ['sa_hayate', 1], ['sa_zeke', 1], ['sa_thunderhawk', 1], ['n_ziggurat', 1], ['fg_relay', 1]],
    },
  },
  mischief: {
    starter: starterOf([['pk_fizz', 3], ['pk_puddle', 3], ['pk_scribble', 2], ['pk_tumble', 3], ['pk_lampy', 2], ['pk_ripple', 2], ['pk_bandleader', 2], ['pk_pileup', 3], ['pk_playtime', 3], ['pk_candy', 2], ['pk_bigprank', 2]],
      [['pk_lookout', 2], ['pk_jester', 1], ['pk_nanny', 1], ['pk_prankster', 1]]),
    champion: {
      name: 'Mischief Grand Prank',
      main: [['pk_fizz', 3], ['pk_puddle', 3], ['pk_scribble', 2], ['pk_tumble', 3], ['pk_lampy', 2], ['pk_ripple', 2], ['pk_bandleader', 2], ['pk_whoosh', 1], ['pk_pileup', 3], ['pk_playtime', 3], ['pk_candy', 2], ['pk_bigprank', 2],
        ['ht_gamma', 2], ['ht_bell', 2], ['ht_ogre', 3], ['mg_echo', 2], ['n_nullwisp', 2]],
      forge: [['pk_lookout', 3], ['pk_jester', 2], ['pk_nanny', 2], ['pk_prankster', 1], ['pk_liger', 1], ['pk_rocketlord', 1], ['n_ziggurat', 1], ['fg_relay', 1]],
    },
  },
};
