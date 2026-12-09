// Expansion F: new cards for twelve archetypes that already have decks.
//   Zodiac Beasts, Sky Ace, Codex Engines, Sprightlings, Riftbound, Ashmark, Labyrinth,
//   Tilewyrms, Lovelorn, Ryzeal, Looking-Glass and Frostblade.
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, flash, ambush, handAct, echo, vanish, canSelf, unitUp, mineUp, theirsUp, isArch,
  fromForge, oppField, myUnit, U, M, B, S, T,
} from './cardkit.js';
import { A, live, UF, backSlot, topOf, setTrap, arriveSearch, onAttack, onSummon, scaleFx, scaleText } from './nxkit.js';

const zd = A('zodiac'), sa = A('skyace'), cx = A('codex'), sl = A('sprightling'), rf = A('riftbound'), br = A('ashmark');
const lb = A('labyrinth'), tn = A('tilewyrm'), lv = A('lovelorn'), rz = A('ryzeal'), ms = A('glass'), fz = A('frostblade');
const byId = (id) => ({ fn: (s, u, card, d) => d.id === id });
const notId = (f, id) => ({ ...f, fn: (s, u, card, d) => d.id !== id && (!f.fn || f.fn(s, u, card, d)) });
const ST = (arch) => ({ arch, fn: (s, u, card, d) => d.kind !== 'unit' });
const anyCard = (c) => [...c.units(c.opp), ...c.backs(c.opp)];
const stackText = (name, n) => `Stack: 2 or more units, including a ${name} unit, with Tiers totalling ${n}.`;
const stackOf = (arch) => ({ min: 2, some: (d) => d.arch === arch });
const asStack = (c) => c.extra.reason === 'stack';
const asBond = (c) => c.extra.reason === 'bond';
const inBattle = (c) => c.s.phase === 'battle';
function* pickDestroy(c, pool, prompt = 'Destroy 1 card') {
  const [t] = yield* c.choose(pool, { kind: 'target', ai: 'high', prompt });
  if (t != null) yield* c.destroy(t);
}
function* sendFromHand(c, f, prompt) {
  const [u] = yield* c.choose(c.hand(c.me, f).filter((x) => x !== c.uid), { kind: 'discard', ai: 'low', prompt });
  if (u == null) return false;
  yield* c.discardCards(u);
  return true;
}

// Zodiac: Forge units that Ascend from each other.
const ZFORGE = { arch: 'zodiac', mono: true };
const T4 = { min: 2, max: 2, each: (d) => d.tier === 4 };
// Sky Ace.
const spellsInGrave = (c) => c.grave(c.me, { kind: 'spell' }).length;
const onlyAces = (c) => c.units(c.me).every((u) => c.d(u).arch === 'skyace');
const RAYE = { kind: 'unit', fn: (s, u, card, d) => d.id === 'sa_raye' };
// Codex: "summoned by an effect".
const bySkill = (c, u = c.uid) => c.how(u) === 'special';
// Sprightlings.
const hasT2 = (c) => c.units(c.me).some((u) => c.tier(u) === 2);
const T2 = { kind: 'unit', fn: (s, u, card, d) => d.tier === 2 && !d.mono };
// Lovelorn: cannot be destroyed by battle.
const SAFE = aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { battleSafe: true } : null));
// Looking-Glass: banish until the end of the turn.
function* blink(c, u) {
  if (!c.canBanish(u)) return false;
  yield* c.banish(u);
  if (c.s.cards[u] && c.s.cards[u].zone === 'banished') c.returnLater(u);
  return true;
}
// Frostblade.
const FZ_GRAVE = (c) => c.grave(c.me, { arch: 'frostblade' }).filter((u) => c.canBanish(u));
function* payBlade(c) {
  const [g] = yield* c.choose(FZ_GRAVE(c), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Frostblade card from your grave' });
  if (g == null) return false;
  yield* c.banish(g);
  return true;
}

const LIST = [
  // ================================================================ ZODIAC BEASTS
  U('zd_hare', 'Zodiac Hare', 'frost', 'Beast', 4, 1100, 1800, 'common', {
    ...zd(), text: 'Fall: If this card was used as a Stack material, summon 1 Zodiac unit from your grave (not Zodiac Hare). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', notId(UF('zodiac'), 'zd_hare')); }, { nameOnce: true, cond: (c) => asStack(c) && c.canSummonFrom('grave', notId(UF('zodiac'), 'zd_hare')) })],
    art: ['beast', pal('frost', { c: 0xffffff, c2: 0x9fe3ff, ears: 'long', tail: 'puff', size: 0.7 })],
  }),
  U('zd_rooster', 'Zodiac Rooster', 'frost', 'Bird', 4, 1300, 1800, 'rare', {
    ...zd(), text: 'Arrive: If you control a Zodiac Forge unit, draw 1 card. Once per turn by name.\nFall: If this card was used as a Stack material, Freeze 1 unit your opponent controls.',
    fx: [
      arrive(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.units(c.me, ZFORGE).length > 0 }),
      fall(function* (c) { const [t] = yield* c.choose(c.units(c.opp), { kind: 'target', ai: 'high', prompt: 'Freeze 1 unit' }); if (t != null) yield* c.freeze(t); }, { cond: (c) => asStack(c) && c.units(c.opp).length > 0 }),
    ],
    art: ['bird', pal('frost', { c: 0xd8432f, c2: 0xffe066, a: 0x9fe3ff, crest: true, size: 0.8 })],
  }),
  S('zd_wheel', 'Zodiac Wheel Turn', 'quick', 'common', {
    ...zd(), text: 'Return 1 Zodiac Forge unit you control to the Forge; summon 1 Zodiac unit from your grave.',
    fx: [cast(function* (c) {
      const [u] = yield* c.choose(c.units(c.me, ZFORGE), { kind: 'pick', ai: 'low', prompt: 'Return 1 Zodiac Forge unit to the Forge' });
      if (u == null) return;
      yield* c.bounce(u);
      yield* c.summonFrom('grave', UF('zodiac'));
    }, { cond: (c) => c.units(c.me, ZFORGE).length > 0 && c.grave(c.me, UF('zodiac')).length > 0 })],
    art: ['icon', { i: 'orbit', c: 0xffe066, c2: 0x15101f, a: 0x9fe3ff }],
  }),
  M('zd_hound', 'Zodiac Houndstar', 'frost', 'Beast', 8, 2700, 5000, 'epic', T4, {
    ...zd(), ascend: ZFORGE, text: 'Stack: 2 Tier 4 units.\nAscend: from a face-up Zodiac Forge unit (straight from your Forge).\nArrive: Add 1 Zodiac Spell or Trap from your deck to your hand.\nAct (once per turn): Send 1 Zodiac card from your hand to the grave; destroy 1 Spell or Trap your opponent controls.',
    fx: [
      arrive(function* (c) { yield* c.search(ST('zodiac')); }, { cond: (c) => c.deck(c.me, ST('zodiac')).length > 0 }),
      act(function* (c) { if (yield* sendFromHand(c, { arch: 'zodiac' }, 'Send 1 Zodiac card to the grave')) yield* pickDestroy(c, c.backs(c.opp), 'Destroy 1 Spell or Trap'); }, { once: true, cond: (c) => c.hand(c.me, { arch: 'zodiac' }).length > 0 && c.backs(c.opp).length > 0 }),
    ],
    art: ['beast', pal('frost', { c: 0x8f958c, c2: 0x9fe3ff, a: 0xffe066, ears: 'point', armor: true, size: 1.25 })],
  }),

  // ================================================================ SKY ACE
  B('sa_wren', 'Sky Ace Wren', 'volt', 'Machine', 4, 1600, 2500, 'rare', [RAYE], 'Sky Ace Raye', {
    ...sa(), text: 'Bond: Sky Ace Raye.\nArrive: Add 1 Sky Ace Spell from your deck to your hand.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'skyace', kind: 'spell' }); }, { cond: (c) => c.deck(c.me, { arch: 'skyace', kind: 'spell' }).length > 0 })],
    art: ['bot', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, a: 0x7cf0ff, type: 'mech', size: 0.9 })],
  }),
  B('sa_thunderhawk', 'Sky Ace Thunderhawk', 'volt', 'Machine', 8, 2800, 6000, 'epic', [RAYE, { kind: 'unit', kin: 'Machine' }], 'Sky Ace Raye + 1 Machine', {
    ...sa(), text: 'Bond: Sky Ace Raye + 1 Machine.\nGains 100 ATK for each Spell in your grave.\nArrive: Destroy 1 card your opponent controls.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 100 * s.players[src.side].grave.filter((u) => CARDS[s.cards[u].id].kind === 'spell').length } : null)),
      arrive(function* (c) { if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { target: oppField() }),
    ],
    art: ['bot', pal('volt', { c: 0x15101f, c2: 0x2f5fa8, a: 0xffe066, type: 'drone', size: 1.25 })],
  }),
  S('sa_afterburn', 'Sky Ace Afterburner', 'normal', 'common', {
    ...sa(), text: 'Summon 1 Sky Ace Raye from your grave. Then, if there are 3 or more Spells in your grave, draw 1 card.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', RAYE); if (spellsInGrave(c) >= 3) yield* c.draw(1); }, { cond: (c) => c.canSummonFrom('grave', RAYE) })],
    art: ['icon', { i: 'flame', c: 0x7cf0ff, c2: 0x2f5fa8, a: 0xffe066 }],
  }),
  S('sa_sortie', 'Sky Ace Sortie', 'quick', 'rare', {
    ...sa(), text: 'If you control only Sky Ace units: Bond Summon 1 Sky Ace Forge unit, using units you control as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing(c.units(c.me), { arch: 'skyace', mono: true }); }, { cond: (c) => c.units(c.me).length > 0 && onlyAces(c) && c.canBondUsing(c.units(c.me), { arch: 'skyace', mono: true }) })],
    art: ['icon', { i: 'comet', c: 0x2f5fa8, c2: 0x15101f, a: 0x7cf0ff }],
  }),

  // ================================================================ CODEX ENGINES
  U('cx_relay', 'Codex Relay', 'stone', 'Machine', 4, 1100, 2800, 'common', {
    ...cx(), scale: 1, text: `${scaleText(1)}\nFall: Add 1 Codex unit with a Scale from your deck to your hand. Once per turn by name.`,
    fx: [...scaleFx(), fall(function* (c) { yield* c.search({ arch: 'codex', kind: 'unit', fn: (s, u, card, d) => d.scale != null }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'codex', kind: 'unit', fn: (s, u, card, d) => d.scale != null }).length > 0 })],
    art: ['bot', pal('stone', { c: 0xeeeeee, c2: 0x9ff7ff, a: 0xffd23c, type: 'drone', size: 0.75 })],
  }),
  U('cx_kernel', 'Codex Kernel', 'stone', 'Machine', 7, 2700, 5500, 'epic', {
    ...cx(), text: 'Arrive: If this card was summoned by an effect, return 1 card your opponent controls to the hand.\nFall: If this card was offered, add 1 Codex card from your grave to your hand.',
    fx: [
      arrive(function* (c) { if (c.s.cards[c.target]) yield* c.bounce(c.target); }, { target: oppField(), cond: (c) => bySkill(c) }),
      fall(function* (c) { yield* c.recover({ arch: 'codex' }); }, { cond: (c) => c.extra.reason === 'offer' && c.grave(c.me, { arch: 'codex' }).length > 0 }),
    ],
    art: ['golem', pal('stone', { c: 0xeeeeee, c2: 0x15101f, a: 0x9ff7ff, size: 1.2 })],
  }),
  T('cx_patch', 'Codex Patch', 'normal', 'rare', {
    ...cx(), text: 'When your opponent activates a card or effect, if you control a Codex unit that was summoned by an effect: negate it.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); }, { when: 'activate', cond: (c) => c.units(c.me, { arch: 'codex' }).some((u) => bySkill(c, u)) })],
    art: ['icon', { i: 'wrench', c: 0x9ff7ff, c2: 0x5f645e, a: 0xffd23c }],
  }),
  M('cx_mainframe', 'Codex Mainframe', 'stone', 'Machine', 8, 3000, 6500, 'epic', stackOf('codex'), {
    ...cx(), text: `${stackText('Codex', 8)}\nArrive: Add 1 Codex unit with a Scale from your deck to your hand.\nAct (once per turn): Offer 1 other unit you control; destroy 1 card your opponent controls.`,
    fx: [
      arrive(function* (c) { yield* c.search({ arch: 'codex', kind: 'unit', fn: (s, u, card, d) => d.scale != null }); }, { cond: (c) => c.deck(c.me, { arch: 'codex', kind: 'unit', fn: (s, u, card, d) => d.scale != null }).length > 0 }),
      act(function* (c) { if (c.s.cards[c.target]) yield* c.destroy(c.target); }, { once: true, cost: { offer: { count: 1 } }, target: oppField() }),
    ],
    art: ['tower', pal('stone', { c: 0xeeeeee, c2: 0x15101f, a: 0x9ff7ff, size: 1.3 })],
  }),

  // ================================================================ SPRIGHTLINGS
  U('sl_green', 'Sprightling Green', 'volt', 'Fairy', 2, 1000, 1000, 'common', {
    ...sl(), text: 'Echo: If you control a Tier 2 unit, summon this card from your grave. Once per turn by name.\nArrive: Return 1 Spell or Trap your opponent controls to the hand.',
    fx: [
      echo(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && hasT2(c) }),
      arrive(function* (c) { const [t] = yield* c.choose(c.backs(c.opp), { kind: 'target', ai: 'high', prompt: 'Return 1 Spell or Trap to the hand' }); if (t != null) yield* c.bounce(t); }, { cond: (c) => c.backs(c.opp).length > 0 }),
    ],
    art: ['spirit', pal('volt', { c: 0x6fd35a, c2: 0xffe066, a: 0x7cf0ff })],
  }),
  S('sl_wand', 'Sprightling Wand', 'quick', 'common', {
    ...sl(), text: 'Tier 2 units you control gain Ward until the end of this turn. Then draw 1 card.',
    fx: [cast(function* (c) { yield* c.buff(c.units(c.me).filter((u) => c.tier(u) === 2), 0, 0, { kw: ['ward'] }); yield* c.draw(1); }, { cond: hasT2 })],
    art: ['icon', { i: 'rod', c: 0xffe066, c2: 0x7cf0ff, a: 0xffffff }],
  }),
  T('sl_swing', 'Sprightling Swing', 'normal', 'rare', {
    ...sl(), text: 'When your opponent summons a unit from their Forge, if you control a Tier 2 unit: return it to the Forge.',
    fx: [onSummon(function* (c, u) { if (live(c, u)) yield* c.bounce(u); }, (c) => fromForge(c) && hasT2(c))],
    art: ['icon', { i: 'whirl', c: 0x7cf0ff, c2: 0xffe066, a: 0xffffff }],
  }),
  M('sl_colossus', 'Sprightling Colossus', 'volt', 'Fairy', 6, 2600, 5000, 'epic', { min: 3, max: 3, each: (d) => d.tier === 2 }, {
    ...sl(), text: 'Stack: 3 Tier 2 units.\nArrive: Destroy up to 2 cards your opponent controls.\nAct (once per turn): Summon 1 Tier 2 unit from your grave.',
    fx: [
      arrive(function* (c) { const p = anyCard(c); yield* c.destroy(yield* c.choose(p, { kind: 'target', count: Math.min(2, p.length), min: 1, ai: 'high', prompt: 'Destroy up to 2 cards' })); }, { cond: (c) => anyCard(c).length > 0 }),
      act(function* (c) { yield* c.summonFrom('grave', T2); }, { once: true, cond: (c) => c.canSummonFrom('grave', T2) }),
    ],
    art: ['golem', pal('volt', { c: 0x7cf0ff, c2: 0xffe066, a: 0xffffff, size: 1.3 })],
  }),

  // ================================================================ RIFTBOUND
  U('rf_lantern', 'Riftbound Lantern Wyrm', 'aether', 'Dragon', 7, 2600, 5500, 'epic', {
    ...rf(), text: 'Hand Act: If you control no units, summon this card.\nArrive: Banish 1 card from your opponent\'s grave and the top 2 cards of their deck.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { cond: (c) => canSelf(c) && c.units(c.me).length === 0 }),
      arrive(function* (c) {
        const [g] = yield* c.choose(c.grave(c.opp).filter((u) => c.canBanish(u)), { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' });
        if (g != null) yield* c.banish(g);
        for (let i = 0; i < 2; i++) { const t = topOf(c, c.opp); if (t != null && c.canBanish(t)) yield* c.banish(t); }
      }),
    ],
    art: ['drake', pal('aether', { c: 0x2e1f4a, c2: 0xffe066, a: 0xff86dd, wings: true, size: 1.3 })],
  }),
  U('rf_wanderer', 'Riftbound Wanderer', 'aether', 'Warrior', 3, 1200, 2200, 'common', {
    ...rf(), text: 'Arrive: Add 1 Riftbound Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('riftbound'))],
    art: ['knight', pal('aether', { c: 0x5a3d8f, c2: 0xe9e4d4, a: 0xff86dd, helm: 'hood', weapon: 'staff' })],
  }),
  S('rf_seal', 'Rift Seal', 'quick', 'common', {
    ...rf(), text: 'Banish 1 card from your opponent\'s grave. Then, if you control a Riftbound unit, banish 1 random card from their Forge.',
    fx: [cast(function* (c) {
      const [g] = yield* c.choose(c.grave(c.opp).filter((u) => c.canBanish(u)), { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' });
      if (g != null) yield* c.banish(g);
      const f = c.s.players[c.opp].forge.filter((u) => c.canBanish(u));
      if (c.units(c.me, { arch: 'riftbound' }).length && f.length) yield* c.banish(f[Math.floor(c.rand() * f.length)]);
    }, { cond: (c) => c.grave(c.opp).some((u) => c.canBanish(u)) })],
    art: ['icon', { i: 'seal', c: 0xff86dd, c2: 0x2e1f4a, a: 0xffe066 }],
  }),
  M('rf_emperor', 'Riftbound Rift Emperor', 'aether', 'Warrior', 7, 2800, 6000, 'epic', stackOf('riftbound'), {
    ...rf(), text: `${stackText('Riftbound', 7)}\nAct (once per turn): Banish 1 card your opponent controls.`,
    fx: [act(function* (c) { if (c.s.cards[c.target] && c.canBanish(c.target)) yield* c.banish(c.target); }, { once: true, target: oppField() })],
    art: ['knight', pal('aether', { c: 0x2e1f4a, c2: 0xffe066, a: 0xff86dd, helm: 'crown', weapon: 'sword', cape: 0x5a3d8f, size: 1.35 })],
  }),

  // ================================================================ ASHMARK
  U('br_sentinel', 'Ashmark Ember Sentinel', 'umbra', 'Warrior', 4, 1600, 2800, 'rare', {
    ...br(), text: 'Arrive: Send 1 Ashmark card from your deck to the grave. Once per turn by name.\nFall: If this card was used as a Bond material, add 1 Ashmark Spell or Trap from your grave to your hand.',
    fx: [
      arrive(function* (c) { yield* c.bury({ arch: 'ashmark' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'ashmark' }).length > 0 }),
      fall(function* (c) { yield* c.recover(ST('ashmark')); }, { cond: (c) => asBond(c) && c.grave(c.me, ST('ashmark')).length > 0 }),
    ],
    art: ['knight', pal('umbra', { c: 0x2e1f4a, c2: 0xd8432f, a: 0xffb259, helm: 'visor', weapon: 'sword', shield: true })],
  }),
  U('br_penitent', 'Ashmark Penitent', 'umbra', 'Fiend', 3, 1200, 2200, 'common', {
    ...br(), text: 'Ambush: When your opponent activates a card or effect: summon this card from your hand. Then, if you control another Ashmark unit, draw 1 card.',
    fx: [ambush('activate', function* (c) { if ((yield* c.summon(c.uid)) && c.units(c.me, { arch: 'ashmark' }).some((u) => u !== c.uid)) yield* c.draw(1); }, { nameOnce: true, cond: canSelf })],
    art: ['imp', pal('umbra', { c: 0xe9e4d4, c2: 0x2e1f4a, a: 0xd8432f })],
  }),
  S('br_brandflare', 'Ashmark Brand Flare', 'quick', 'rare', {
    ...br(), text: 'Bond Summon 1 Ashmark Forge unit, using units you control and units your opponent controls as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing([...c.units(c.me), ...c.units(c.opp)], { arch: 'ashmark', mono: true }); }, { cond: (c) => c.canBondUsing([...c.units(c.me), ...c.units(c.opp)], { arch: 'ashmark', mono: true }) })],
    art: ['icon', { i: 'bonfire', c: 0xd8432f, c2: 0x2e1f4a, a: 0xffb259 }],
  }),
  B('br_lionheart', 'Ashmark Lionheart', 'umbra', 'Beast', 8, 2900, 6000, 'epic', [{ arch: 'ashmark', kind: 'unit' }, { kind: 'unit', minTier: 6 }], '1 Ashmark unit + 1 Tier 6 or higher unit', {
    ...br(), text: 'Bond: 1 Ashmark unit + 1 Tier 6 or higher unit.\nArrive: Return 1 card your opponent controls to the hand.\nFall: Add 1 Ashmark Spell from your grave to your hand.',
    fx: [
      arrive(function* (c) { if (c.s.cards[c.target]) yield* c.bounce(c.target); }, { target: oppField() }),
      fall(function* (c) { yield* c.recover({ arch: 'ashmark', kind: 'spell' }); }, { cond: (c) => c.grave(c.me, { arch: 'ashmark', kind: 'spell' }).length > 0 }),
    ],
    art: ['beast', pal('umbra', { c: 0xe9e4d4, c2: 0xd8432f, a: 0xffb259, ears: 'point', armor: true, size: 1.35 })],
  }),

  // ================================================================ LABYRINTH
  U('lb_footman', 'Labyrinth Footman', 'umbra', 'Fiend', 4, 1500, 2600, 'rare', {
    ...lb(), text: 'Once per turn, when you activate a Trap card: draw 1 card.',
    fx: [watch('activate', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.kind === 'trap' })],
    art: ['knight', pal('umbra', { c: 0x15101f, c2: 0xe9e4d4, a: 0xd9a03c, helm: 'plume', weapon: 'staff' })],
  }),
  T('lb_trapdoor', 'Labyrinth Trapdoor', 'normal', 'common', {
    ...lb(), text: 'When an opponent\'s unit declares an attack: destroy it. Then, if you control a Labyrinth unit, set 1 Normal Trap from your grave.',
    fx: [onAttack(function* (c, a) {
      yield* c.destroy(a);
      if (c.units(c.me, { arch: 'labyrinth' }).length && backSlot(c)) yield* setTrap(c, 'grave', { fn: (s, u, card, d) => d.kind === 'trap' && d.sub === 'normal' && d.id !== 'lb_trapdoor' });
    })],
    art: ['icon', { i: 'trapdoor', c: 0xd9a03c, c2: 0x15101f, a: 0xe9e4d4 }],
  }),
  T('lb_banquet', 'Labyrinth Banquet', 'normal', 'rare', {
    ...lb(), text: 'Summon 1 Labyrinth unit from your grave. Then, if you control Lady of the Labyrinth, draw 1 card.',
    fx: [cast(function* (c) {
      yield* c.summonFrom('grave', UF('labyrinth'));
      if (c.units(c.me, byId('lb_lady')).length) yield* c.draw(1);
    }, { cond: (c) => c.canSummonFrom('grave', UF('labyrinth')) })],
    art: ['icon', { i: 'goblet', c: 0xd9a03c, c2: 0x8c2a1f, a: 0xe9e4d4 }],
  }),
  M('lb_mistress', 'Labyrinth Silver Mistress', 'umbra', 'Fiend', 6, 2400, 5000, 'rare', stackOf('labyrinth'), {
    ...lb(), text: `${stackText('Labyrinth', 6)}\nArrive: Set 1 Labyrinth Trap from your deck. It can be activated this turn.`,
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck', { arch: 'labyrinth' }, true); }, { cond: (c) => backSlot(c) && c.deck(c.me, { arch: 'labyrinth', kind: 'trap' }).length > 0 })],
    art: ['mage', pal('umbra', { c: 0xe9e4d4, c2: 0x5a3d8f, a: 0xd9a03c, hat: 'crown', staff: true, size: 1.2 })],
  }),

  // ================================================================ TILEWYRMS
  U('tn_eastwind', 'Tilewyrm East Wind', 'ember', 'Dragon', 4, 1800, 2500, 'rare', {
    ...tn(), text: 'Act (once per turn, Battle Phase only): Return this card to the hand; summon 1 Tilewyrm unit from your hand (not Tilewyrm East Wind).',
    fx: [act(function* (c) {
      yield* c.bounce(c.uid);
      yield* c.summonFrom('hand', notId(UF('tilewyrm'), 'tn_eastwind'));
    }, { once: true, battle: true, cond: (c) => inBattle(c) && c.hand(c.me, notId(UF('tilewyrm'), 'tn_eastwind')).some((u) => c.canSummon(u)) })],
    art: ['drake', pal('ember', { c: 0x4fd88a, c2: 0xffe066, a: 0xd8432f, wings: true })],
  }),
  U('tn_redfive', 'Tilewyrm Red Five', 'ember', 'Dragon', 3, 1300, 1800, 'common', {
    ...tn(), text: 'Fall: If this card was destroyed by battle, summon 1 Tier 4 or lower Tilewyrm unit from your deck. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('deck', UF('tilewyrm', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.extra.reason === 'battle' && c.canSummonFrom('deck', UF('tilewyrm', { maxTier: 4 })) })],
    art: ['drake', pal('ember', { c: 0xd8432f, c2: 0xffffff, a: 0xffe066, size: 0.8 })],
  }),
  S('tn_tsumo', 'Tsumo!', 'quick', 'common', {
    ...tn(), text: 'Draw 1 card. Then, if it is the Battle Phase, summon 1 Tier 4 or lower Tilewyrm unit from your hand.',
    fx: [cast(function* (c) { yield* c.draw(1); if (inBattle(c)) yield* c.summonFrom('hand', UF('tilewyrm', { maxTier: 4 })); })],
    art: ['icon', { i: 'blocks', c: 0xffffff, c2: 0xd8432f, a: 0x4fd88a }],
  }),
  M('tn_fullflush', 'Tilewyrm Full Flush', 'ember', 'Dragon', 8, 2900, 6000, 'epic', stackOf('tilewyrm'), {
    ...tn(), kw: ['twin'], text: `${stackText('Tilewyrm', 8)}\nTwin.\nAct (once per turn, Battle Phase only): Summon 1 Tilewyrm unit from your grave.`,
    fx: [act(function* (c) { yield* c.summonFrom('grave', UF('tilewyrm')); }, { once: true, battle: true, cond: (c) => inBattle(c) && c.canSummonFrom('grave', UF('tilewyrm')) })],
    art: ['drake', pal('ember', { c: 0x4fd88a, c2: 0xd8432f, a: 0xffe066, wings: true, horns: true, size: 1.35 })],
  }),

  // ================================================================ LOVELORN
  U('lv_suitor', 'Lovelorn Suitor', 'umbra', 'Fiend', 3, 1000, 2000, 'common', {
    ...lv(), text: 'Fall: Add 1 Lovelorn Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search(ST('lovelorn')); }, { nameOnce: true, cond: (c) => c.deck(c.me, ST('lovelorn')).length > 0 })],
    art: ['imp', pal('umbra', { c: 0x5a3d8f, c2: 0xff86dd, a: 0xffe066, wings: true })],
  }),
  S('lv_heartbreak', 'Lovelorn Heartbreak', 'quick', 'rare', {
    ...lv(), text: 'Destroy 1 Lovelorn unit you control. Then draw 1 card.',
    fx: [cast(function* (c) {
      const [u] = yield* c.choose(c.units(c.me, { arch: 'lovelorn' }), { kind: 'pick', ai: 'low', prompt: 'Destroy 1 Lovelorn unit you control' });
      if (u == null) return;
      yield* c.destroy(u);
      yield* c.draw(1);
    }, { cond: (c) => c.units(c.me, { arch: 'lovelorn' }).length > 0 })],
    art: ['icon', { i: 'heart', c: 0xff86dd, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('lv_vow', 'Vow of Devotion', 'normal', 'common', {
    ...lv(), text: 'When an opponent\'s unit declares an attack, if you control a Lovelorn unit: summon 1 Lovelorn unit from your hand or grave.',
    fx: [onAttack(function* (c) { yield* c.summonFrom(['hand', 'grave'], UF('lovelorn')); }, (c) => c.units(c.me, { arch: 'lovelorn' }).length > 0 && c.canSummonFrom(['hand', 'grave'], UF('lovelorn')))],
    art: ['icon', { i: 'rings', c: 0xff86dd, c2: 0x5a3d8f, a: 0xffe066 }],
  }),
  B('lv_wraith', 'Lovelorn Wraith', 'umbra', 'Fiend', 6, 0, 6000, 'rare', [{ arch: 'lovelorn', kind: 'unit' }, { kind: 'unit' }], '1 Lovelorn unit + 1 unit', {
    ...lv(), kw: ['guard'], reflect: true, text: 'Bond: 1 Lovelorn unit + 1 unit.\nGuard.\nCannot be destroyed by battle.\nWhen this card is attacked: the attacker\'s controller takes damage equal to its ATK.',
    fx: [SAFE],
    art: ['spirit', pal('umbra', { c: 0x5a3d8f, c2: 0xff86dd, a: 0xffffff, size: 1.2 })],
  }),

  // ================================================================ RYZEAL
  U('rz_gale', 'Ryzeal Gale', 'lumen', 'Warrior', 4, 1600, 2200, 'common', {
    ...rz(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Add 1 Ryzeal Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(ST('ryzeal'))],
    art: ['knight', pal('lumen', { c: 0x9fe3ff, c2: 0xffffff, a: 0xffe066, helm: 'visor', weapon: 'spear' })],
  }),
  U('rz_storm', 'Ryzeal Storm', 'lumen', 'Warrior', 4, 1700, 2500, 'rare', {
    ...rz(), text: 'Fall: If this card was used as a Stack material, summon 1 Tier 4 Ryzeal unit from your grave (not Ryzeal Storm). Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', notId(UF('ryzeal', { minTier: 4, maxTier: 4 }), 'rz_storm')); }, { nameOnce: true, cond: (c) => asStack(c) && c.canSummonFrom('grave', notId(UF('ryzeal', { minTier: 4, maxTier: 4 }), 'rz_storm')) })],
    art: ['knight', pal('lumen', { c: 0x2f5fa8, c2: 0xffe066, a: 0x7cf0ff, helm: 'plume', weapon: 'sword' })],
  }),
  T('rz_rally', 'Ryzeal Rally', 'normal', 'rare', {
    ...rz(), text: 'When your opponent summons a unit: Stack Summon 1 Ryzeal Forge unit, using units you control as materials.',
    fx: [onSummon(function* (c) { yield* c.stackFromForgeWith({ grave: false, f: { arch: 'ryzeal' } }); }, (c) => c.canStackFromForgeWith(false, false, { arch: 'ryzeal' }))],
    art: ['icon', { i: 'banner', c: 0xffe066, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  M('rz_cyclone', 'Ryzeal Cyclone Lord', 'lumen', 'Machine', 8, 2900, 5500, 'epic', T4, {
    ...rz(), kw: ['twin'], text: 'Stack: 2 Tier 4 units.\nTwin.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [arrive(function* (c) { if (c.s.cards[c.target]) yield* c.bounce(c.target); }, { target: oppField() })],
    art: ['bot', pal('lumen', { c: 0xffffff, c2: 0x2f5fa8, a: 0xffe066, type: 'mech', size: 1.3 })],
  }),

  // ================================================================ LOOKING-GLASS
  U('ms_turtle', 'Looking-Glass Mock Turtle', 'frost', 'Reptile', 3, 1000, 2500, 'common', {
    ...ms(), text: 'When this card is banished: draw 1 card. Once per turn by name.',
    fx: [vanish(function* (c) { yield* c.draw(1); }, { nameOnce: true })],
    art: ['lizard', pal('frost', { c: 0x8f958c, c2: 0x9fe3ff, a: 0xffffff, size: 0.8 })],
  }),
  U('ms_caterpillar', 'Looking-Glass Caterpillar', 'frost', 'Insect', 4, 1500, 2500, 'rare', {
    ...ms(), text: 'Act (once per turn): Banish 1 card from your opponent\'s grave. Then banish this card; it returns to your field at the end of the turn.',
    fx: [act(function* (c) {
      const [g] = yield* c.choose(c.grave(c.opp).filter((u) => c.canBanish(u)), { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from your opponent\'s grave' });
      if (g != null) yield* c.banish(g);
      yield* blink(c, c.uid);
    }, { once: true, cond: (c) => c.grave(c.opp).some((u) => c.canBanish(u)) })],
    art: ['insect', pal('frost', { c: 0x4f9a3e, c2: 0x9fe3ff, a: 0xffe066 })],
  }),
  T('ms_croquet', 'Croquet Match', 'normal', 'rare', {
    ...ms(), text: 'When your opponent summons a unit: banish 1 Looking-Glass unit you control (it returns to your field at the end of the turn); return the summoned unit to the hand.',
    fx: [onSummon(function* (c, u) {
      const [m] = yield* c.choose(c.units(c.me, UF('glass')).filter((x) => c.canBanish(x)), { kind: 'pick', ai: 'low', prompt: 'Banish 1 Looking-Glass unit until the end of the turn' });
      if (m == null || !(yield* blink(c, m))) return;
      if (live(c, u)) yield* c.bounce(u);
    }, (c) => c.units(c.me, UF('glass')).some((x) => c.canBanish(x)))],
    art: ['icon', { i: 'hammer', c: 0xff4f6a, c2: 0xffffff, a: 0x9fe3ff }],
  }),
  B('ms_jabber', 'Looking-Glass Jabberwyrm', 'frost', 'Dragon', 8, 2900, 6000, 'epic', [UF('glass'), UF('glass')], '2 Looking-Glass units', {
    ...ms(), text: 'Bond: 2 Looking-Glass units.\nArrive: Summon 1 Looking-Glass unit from your banished cards.\nAct (once per turn): Phase out 1 unit your opponent controls (it comes back at the end of the turn).',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('banished', UF('glass')); }, { cond: (c) => c.canSummonFrom('banished', UF('glass')) }),
      act(function* (c) { if (live(c, c.target)) yield* c.phaseOut(c.target); }, { once: true, target: { side: 'opp', zone: 'unit' } }),
    ],
    art: ['drake', pal('frost', { c: 0x6a3f9a, c2: 0x15101f, a: 0xff86dd, wings: true, horns: true, size: 1.35 })],
  }),

  // ================================================================ FROSTBLADE
  U('fz_zhanlu', 'Frostblade Zhanlu', 'frost', 'Wyrm', 4, 1700, 2500, 'rare', {
    ...fz(), text: 'Arrive: If you control a token, add 1 Frostblade Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search(ST('frostblade')); }, { nameOnce: true, cond: (c) => c.units(c.me).some((u) => c.s.cards[u].token) && c.deck(c.me, ST('frostblade')).length > 0 })],
    art: ['knight', pal('frost', { c: 0x9ff7ff, c2: 0x2f6f8f, a: 0xffe066, helm: 'horns', weapon: 'sword' })],
  }),
  U('fz_chunjun', 'Frostblade Chunjun', 'frost', 'Wyrm', 6, 2400, 4000, 'epic', {
    ...fz(), text: 'Hand Act: Banish 1 Frostblade card from your grave; summon this card.\nArrive: Destroy 1 Spell or Trap your opponent controls.',
    fx: [
      handAct(function* (c) { if (yield* payBlade(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && FZ_GRAVE(c).length > 0 }),
      arrive(function* (c) { yield* pickDestroy(c, c.backs(c.opp), 'Destroy 1 Spell or Trap'); }, { cond: (c) => c.backs(c.opp).length > 0 }),
    ],
    art: ['knight', pal('frost', { c: 0x2f6f8f, c2: 0x9ff7ff, a: 0xffe066, helm: 'crown', weapon: 'sword', cape: 0x2f6f8f, size: 1.15 })],
  }),
  T('fz_stance', 'Frostblade Mirror Stance', 'normal', 'rare', {
    ...fz(), text: 'When your opponent activates a card or effect: banish 1 Frostblade card from your grave; negate it.',
    fx: [cast(function* (c) { const l = c.eventLink(); if (yield* payBlade(c)) c.negateLink(l); }, { when: 'activate', cond: (c) => FZ_GRAVE(c).length > 0 })],
    art: ['icon', { i: 'mirror', c: 0x9ff7ff, c2: 0x2f6f8f, a: 0xffffff }],
  }),
  B('fz_twinedge', 'Frostblade Twin Edge', 'frost', 'Wyrm', 6, 2300, 4500, 'rare', [{ kind: 'unit', kin: 'Wyrm' }, { kind: 'unit', token: true }], '1 Wyrm + 1 token', {
    ...fz(), text: 'Bond: 1 Wyrm + 1 token.\nWyrm units you control gain 300 ATK.\nArrive: Summon 1 Frostblade Wyrm token.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && CARDS[t.id].kin === 'Wyrm' ? { atk: 300 } : null)),
      arrive(function* (c) { yield* c.token('tok_blade', 1); }, { cond: (c) => c.free(c.me) > 0 }),
    ],
    art: ['serpent', pal('frost', { c: 0x9ff7ff, c2: 0xffe066, a: 0x2f6f8f, size: 1.25 })],
  }),
];

for (const c of LIST) if (!c.kw) c.kw = [];

export const EX_F_SET = LIST.map((c) => ({ set: 'ex', ...c }));
// New cards for archetypes that already have decks (Forge add-ons go in the Forge).
export const EX_F_ADDS = {
  zodiac: ['zd_hare', 'zd_rooster', 'zd_wheel', 'zd_hound'],
  skyace: ['sa_wren', 'sa_thunderhawk', 'sa_afterburn', 'sa_sortie'],
  codex: ['cx_relay', 'cx_kernel', 'cx_patch', 'cx_mainframe'],
  sprightling: ['sl_green', 'sl_wand', 'sl_swing', 'sl_colossus'],
  riftbound: ['rf_lantern', 'rf_wanderer', 'rf_seal', 'rf_emperor'],
  ashmark: ['br_sentinel', 'br_penitent', 'br_brandflare', 'br_lionheart'],
  labyrinth: ['lb_footman', 'lb_trapdoor', 'lb_banquet', 'lb_mistress'],
  tilewyrm: ['tn_eastwind', 'tn_redfive', 'tn_tsumo', 'tn_fullflush'],
  lovelorn: ['lv_suitor', 'lv_heartbreak', 'lv_vow', 'lv_wraith'],
  ryzeal: ['rz_gale', 'rz_storm', 'rz_rally', 'rz_cyclone'],
  glass: ['ms_turtle', 'ms_caterpillar', 'ms_croquet', 'ms_jabber'],
  frostblade: ['fz_zhanlu', 'fz_chunjun', 'fz_stance', 'fz_twinedge'],
};
