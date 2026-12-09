// New support for archetypes that already stood for decks on the list: Wyrmlord (dragon lords),
// Lament (mourners who Bond from the grave), Plumewild (winged Normal Summons), Delvers (miners),
// Ashmark (exiles who fuse with the enemy), Melody (musicians), Riftbound (rift walkers),
// Fathom (ancient sea life and its Traps) and Sunforged (with Odion's traps).
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, flash, ambush, echo, handAct, vanish, buried, canSelf,
  unitUp, mineUp, isArch, oppUnit, myUnit, oppField, attacker, summoned, fromForge, U, M, B, S, T,
  bounceWaste,
} from './cardkit.js';
import { archOffer } from './nxkit.js';

const A = (arch) => (o = {}) => ({ arch, ...o });
const wy = A('wyrmlord'), lm = A('lament'), pw = A('plumewild'), dv = A('delver'), br = A('ashmark'), ml = A('melody'), rf = A('riftbound'), fa = A('fathom'), sf = A('sunforged');
const live = (c, u) => u != null && c.onField(u);
const UF = (a, o = {}) => ({ arch: a, kind: 'unit', mono: false, ...o });
const DRAGON = { kind: 'unit', kin: 'Dragon' };
const backSlot = (c) => c.s.players[c.me].back.indexOf(null) >= 0;
// Dragons in the hand or grave that can pay a Wyrmlord's banish cost.
const fuel = (c, f) => [...c.hand(c.me, f), ...c.grave(c.me, f)].filter((u) => u !== c.uid && c.canBanish(u));
function* setTrap(c, zone, f = {}) {
  const opts = (zone === 'deck' ? c.deck(c.me, f) : c.grave(c.me, f)).filter((u) => c.d(u).kind === 'trap');
  if (!opts.length || !backSlot(c)) return null;
  const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Set 1 Trap' });
  if (u != null) yield* c.setCard(u);
  return u;
}
const topOf = (c, p) => { const d = c.s.players[p].deck; return d.length ? d[d.length - 1] : null; };

const LIST = [
  // ================================================================ WYRMLORD (Dragon Ruler)
  U('wy_dustscale', 'Dustscale Wyrmlord', 'ember', 'Dragon', 7, 2700, 6500, 'epic', {
    ...wy(), text: 'Hand Act: Banish 2 other Dragons from your hand or grave; summon this card.\nArrive: Send 1 Dragon from your deck to the grave.',
    fx: [
      handAct(function* (c) { const p = yield* c.choose(fuel(c, DRAGON), { count: 2, min: 2, ai: 'low', prompt: 'Banish 2 Dragons from your hand or grave' }); yield* c.banish(p); if (p.length === 2 && canSelf(c)) yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => fuel(c, DRAGON).length >= 2 && canSelf(c) }),
      arrive(function* (c) { yield* c.bury(DRAGON); }, { cond: (c) => c.deck(c.me, DRAGON).length > 0 }),
    ],
    art: ['drake', pal('ember', { c: 0x9a8a6a, c2: 0x3b2a1a, wings: true, horns: true, armor: true, size: 1.35 })],
  }),
  U('wy_emberling', 'Wyrmlord Emberling', 'ember', 'Dragon', 3, 1200, 2000, 'common', {
    ...wy(), text: 'When this card is banished: add 1 Wyrmlord unit from your deck to your hand. Once per turn by name.',
    fx: [vanish(function* (c) { yield* c.search(UF('wyrmlord')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('wyrmlord')).length > 0 })],
    art: ['drake', pal('ember', { c: 0xff9a3c, c2: 0x3b2a1a, size: 0.6 })],
  }),
  U('wy_ascendant', 'Wyrmlord Ascendant', 'ember', 'Dragon', 9, 3200, 7000, 'legendary', {
    ...wy(), limit: 1, text: 'Hand Act: Banish 3 Dragons from your hand or grave; summon this card.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [
      handAct(function* (c) { const p = yield* c.choose(fuel(c, DRAGON), { count: 3, min: 3, ai: 'low', prompt: 'Banish 3 Dragons from your hand or grave' }); yield* c.banish(p); if (p.length === 3 && canSelf(c)) yield* c.summon(c.uid); }, { cond: (c) => fuel(c, DRAGON).length >= 3 && canSelf(c) }),
      arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
    ],
    art: ['drake', pal('ember', { c: 0x15101f, c2: 0xffe066, a: 0xff7a2c, wings: true, horns: true, spikes: true, armor: true, size: 1.6 })],
  }),
  S('wy_pact', 'Wyrmlord Pact', 'normal', 'rare', {
    ...wy(), text: 'Add 1 Wyrmlord unit from your deck to your hand, then send 1 Dragon from your hand to the grave.',
    fx: [cast(function* (c) {
      yield* c.search(UF('wyrmlord'));
      const h = c.hand(c.me, DRAGON);
      if (h.length) { const [u] = yield* c.choose(h, { kind: 'pick', ai: 'low', prompt: 'Send 1 Dragon from your hand to the grave' }); if (u != null) yield* c.toGrave(u); }
    }, { cond: (c) => c.deck(c.me, UF('wyrmlord')).length > 0 })],
    art: ['icon', { i: 'seal', c: 0xff7a2c, c2: 0x3b2a1a, a: 0xffe066 }],
  }),
  T('wy_retribution', 'Scale Retribution', 'normal', 'common', {
    ...wy(), text: 'When an opponent\'s unit declares an attack: banish 1 Dragon from your grave; destroy the attacker.',
    fx: [cast(function* (c) {
      const g = c.grave(c.me, DRAGON).filter((u) => c.canBanish(u));
      const [u] = yield* c.choose(g, { kind: 'pick', ai: 'low', prompt: 'Banish 1 Dragon from your grave' });
      if (u == null) return;
      yield* c.banish(u);
      const a = attacker(c); if (live(c, a)) yield* c.destroy(a);
    }, { when: 'attack', cond: (c) => live(c, attacker(c)) && c.grave(c.me, DRAGON).some((u) => c.canBanish(u)) })],
    art: ['icon', { i: 'fang', c: 0xff7a2c, c2: 0x15101f, a: 0xffffff }],
  }),

  // ================================================================ LAMENT (Tearlament)
  U('lm_tidebell', 'Lament Tidebell', 'tide', 'Aqua', 3, 1100, 2000, 'common', {
    ...lm(), text: 'When this card is sent to the grave from your deck: send the top 2 cards of your deck to the grave. Once per turn by name.',
    fx: [buried(function* (c) { yield* c.mill(2); }, { nameOnce: true, cond: (c) => c.extra.from === 'deck' })],
    art: ['spirit', pal('tide', { c: 0x9fe3ff, c2: 0x2f5fa8, size: 0.6 })],
  }),
  U('lm_kallia', 'Lament Siren Kallia', 'tide', 'Fiend', 5, 2000, 3500, 'rare', {
    ...lm(), text: 'Arrive: Send the top 3 cards of your deck to the grave.\nWhen this card is sent to the grave from your deck: Bond Summon 1 Lament Forge unit, using units from your field and grave as materials (grave materials are banished). Once per turn by name.',
    fx: [
      arrive(function* (c) { yield* c.mill(3); }),
      buried(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'lament' } }); }, { nameOnce: true, cond: (c) => c.extra.from === 'deck' && c.canBondFromForge(true, false, { arch: 'lament' }) }),
    ],
    art: ['serpent', pal('tide', { c: 0x2f5fa8, c2: 0x9a2a3a, size: 1.0 })],
  }),
  U('lm_sorrowqueen', 'Queen of Sorrows', 'tide', 'Aqua', 8, 2800, 6500, 'legendary', {
    ...lm(), limit: 1, text: 'Arrive: Send the top 5 cards of your deck to the grave, then summon 1 Lament unit from your grave.',
    fx: [arrive(function* (c) { yield* c.mill(5); yield* c.summonFrom('grave', UF('lament')); })],
    art: ['mage', pal('tide', { c: 0x2f5fa8, c2: 0xffffff, hat: 'crown', staff: true, size: 1.4 })],
  }),
  S('lm_tearfall', 'Tearfall', 'normal', 'rare', {
    ...lm(), text: 'Send the top 3 cards of your deck to the grave, then add 1 Lament card from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.mill(3); yield* c.recover({ arch: 'lament' }); })],
    art: ['icon', { i: 'drop', c: 0x9fe3ff, c2: 0x1a1f38, a: 0xffffff }],
  }),
  T('lm_heartbreak', 'Heartbreak Tide', 'normal', 'common', {
    ...lm(), text: 'When your opponent summons a unit: send the top 2 cards of your deck to the grave, then return that unit to the hand.',
    fx: [cast(function* (c) { const u = summoned(c); yield* c.mill(2); if (live(c, u)) yield* c.bounce(u); }, { when: 'summon', aiValue: bounceWaste, cond: (c) => live(c, summoned(c)) })],
    art: ['icon', { i: 'wave', c: 0x2f5fa8, c2: 0x9a2a3a, a: 0xffffff }],
  }),

  // ================================================================ PLUMEWILD (Floowandereeze)
  U('pw_wren', 'Plumewild Wren', 'grove', 'Bird', 1, 300, 1000, 'common', {
    ...pw(), text: 'Arrive: If this card was Normal Summoned, add 1 Plumewild Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'plumewild', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.how(c.uid) === 'normal' && c.deck(c.me, { arch: 'plumewild', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['bird', pal('grove', { c: 0x9a6a3c, c2: 0xffd23c, size: 0.45 })],
  }),
  U('pw_owlet', 'Plumewild Owlet', 'grove', 'Bird', 3, 1100, 2000, 'rare', {
    ...pw(), text: 'Arrive: If this card was Normal Summoned, banish 1 card from your opponent\'s grave, then draw 1 card.',
    fx: [arrive(function* (c) { const g = c.grave(c.opp).filter((u) => c.canBanish(u)); if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from their grave' })); yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.how(c.uid) === 'normal' })],
    art: ['bird', pal('grove', { c: 0x6e4a28, c2: 0xffd23c, kind: 'owl', size: 0.7 })],
  }),
  U('pw_skyemperor', 'Plumewild Sky Emperor', 'grove', 'Bird', 10, 3300, 7500, 'legendary', {
    ...pw(), limit: 1, text: 'Arrive: If this card was Normal Summoned, return every card your opponent controls to the hand.',
    fx: [arrive(function* (c) { yield* c.bounce([...c.units(c.opp), ...c.backs(c.opp)]); }, { cond: (c) => c.how(c.uid) === 'normal' && [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['bird', pal('grove', { c: 0xffffff, c2: 0xffd23c, kind: 'hawk', size: 1.6 })],
  }),
  S('pw_greatmigration', 'Great Migration', 'normal', 'rare', {
    ...pw(), text: 'Add 1 Plumewild unit from your deck to your hand, then add 1 Plumewild unit from your grave to your hand.',
    fx: [cast(function* (c) { yield* c.search(UF('plumewild')); yield* c.recover(UF('plumewild')); }, { cond: (c) => c.deck(c.me, UF('plumewild')).length > 0 })],
    art: ['icon', { i: 'feather', c: 0xffd23c, c2: 0x2e4a1f, a: 0xffffff }],
  }),
  T('pw_featherstorm', 'Feather Storm', 'normal', 'common', {
    ...pw(), text: 'When your opponent summons a unit, if you control a Normal Summoned Plumewild unit: return that unit to the hand.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.bounce(u); }, { when: 'summon', aiValue: bounceWaste, cond: (c) => live(c, summoned(c)) && c.units(c.me, { arch: 'plumewild' }).some((u) => c.how(u) === 'normal') })],
    art: ['icon', { i: 'tornado', c: 0xffd23c, c2: 0x2e4a1f, a: 0xffffff }],
  }),

  // ================================================================ DELVERS (Adamancipator)
  U('dv_shardseeker', 'Delver Shardseeker', 'stone', 'Golem', 2, 700, 2000, 'common', {
    ...dv(), text: 'Arrive: Look at the top 3 cards of your deck; add 1 Stone unit among them to your hand. Put the rest on the bottom. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.excavate(3, { kind: 'unit', el: 'stone' }); }, { nameOnce: true })],
    art: ['golem', pal('stone', { c: 0x9a8a7a, c2: 0x7cf0ff, crystal: true, size: 0.6 })],
  }),
  U('dv_rockmancer', 'Delver Rockcaller', 'stone', 'Mage', 4, 1600, 3000, 'rare', {
    ...dv(), text: 'Act (once per turn): Look at the top 5 cards of your deck; summon 1 Tier 4 or lower Stone unit among them. Put the rest on the bottom.',
    fx: [act(function* (c) { yield* c.excavate(5, { kind: 'unit', el: 'stone', maxTier: 4, mono: false }, { to: 'summon' }); }, { once: true, cond: (c) => c.free(c.me) > 0 })],
    art: ['mage', pal('stone', { c: 0x6e4a28, c2: 0x7cf0ff, hat: 'point', staff: true })],
  }),
  U('dv_crystalwyrm', 'Delver Crystal Wyrm', 'stone', 'Dragon', 7, 2700, 5500, 'legendary', {
    ...dv(), limit: 1, text: 'Hand Act: If you have 3 or more Stone units in your grave, summon this card.\nArrive: Destroy 1 card your opponent controls.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { kind: 'unit', el: 'stone' }).length >= 3 }),
      arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() }),
    ],
    art: ['drake', pal('stone', { c: 0x7cf0ff, c2: 0x3b4252, wings: true, crystal: true, size: 1.35 })],
  }),
  S('dv_deepdig', 'Deep Survey', 'quick', 'rare', {
    ...dv(), text: 'Look at the top 5 cards of your deck; add 1 card among them to your hand. Put the rest on the bottom.',
    fx: [cast(function* (c) { yield* c.excavate(5, {}); }, { cond: (c) => c.deck(c.me).length > 0 })],
    art: ['icon', { i: 'shovel', c: 0x9a8a7a, c2: 0x3b2a1a, a: 0x7cf0ff }],
  }),
  T('dv_seismic', 'Seismic Trap', 'normal', 'common', {
    ...dv(), text: 'When an opponent\'s unit declares an attack, if you control a Stone unit: destroy the attacker, then draw 1 card.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); yield* c.draw(1); }, { when: 'attack', cond: (c) => live(c, attacker(c)) && c.units(c.me, { el: 'stone' }).length >= 1 })],
    art: ['icon', { i: 'quake', c: 0x9a8a7a, c2: 0x3b2a1a, a: 0xffe066 }],
  }),

  // ================================================================ ASHMARK (Branded)
  U('br_wanderer', 'Ashmark Wanderer', 'umbra', 'Dragon', 4, 1800, 2500, 'rare', {
    ...br(), text: 'Arrive: Add 1 Ashmark Spell from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'ashmark', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'ashmark', kind: 'spell' }).length > 0 })],
    art: ['drake', pal('umbra', { c: 0xd9a03c, c2: 0x2e1f4a, wings: true, size: 0.95 })],
  }),
  U('br_cinderclaw', 'Ashmark Cinderclaw', 'umbra', 'Fiend', 2, 600, 1500, 'common', {
    ...br(), text: 'Flash: When your opponent summons a unit from their Forge: Bond Summon 1 Ashmark Forge unit, using that unit and units you control as materials.',
    fx: [flash('summon', function* (c) { yield* c.bondUsing([summoned(c), ...c.units(c.me)].filter((u) => live(c, u)), { arch: 'ashmark', mono: true }); }, {
      cond: (c) => fromForge(c) && live(c, summoned(c)) && c.canBondUsing([summoned(c), ...c.units(c.me)], { arch: 'ashmark', mono: true }),
    })],
    art: ['imp', pal('umbra', { c: 0xff7a2c, c2: 0x2e1f4a, size: 0.55 })],
  }),
  B('br_dragonemperor', 'Ashmark Dragon Emperor', 'umbra', 'Dragon', 9, 3200, 7000, 'legendary', [{ arch: 'ashmark' }, { kind: 'unit' }, { kind: 'unit' }], '1 Ashmark unit + 2 units', {
    ...br(), limit: 1, text: 'Bond: 1 Ashmark unit + 2 units.\nArrive: Destroy every unit your opponent controls that was summoned from their Forge.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.d(u).mono)); }, { cond: (c) => c.units(c.opp).some((u) => c.d(u).mono) })],
    art: ['drake', pal('umbra', { c: 0x15101f, c2: 0xd9a03c, a: 0xff4fd8, wings: true, horns: true, armor: true, size: 1.6 })],
  }),
  S('br_brandofexile', 'Brand of Exile', 'quick', 'common', {
    ...br(), text: 'Bond Summon 1 Ashmark Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondFromForge({ grave: true, f: { arch: 'ashmark' } }); }, { cond: (c) => c.canBondFromForge(true, false, { arch: 'ashmark' }) })],
    art: ['icon', { i: 'seal', c: 0xff4fd8, c2: 0x2e1f4a, a: 0xd9a03c }],
  }),
  T('br_ashretribution', 'Ashmark Retribution', 'normal', 'rare', {
    ...br(), text: 'When your opponent summons a unit from their Forge: Bond Summon 1 Ashmark Forge unit, using that unit and units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.bondUsing([summoned(c), ...c.forgePool({ grave: true })].filter((u) => c.s.cards[u]), { arch: 'ashmark', mono: true }); }, {
      when: 'summon', cond: (c) => fromForge(c) && live(c, summoned(c)) && c.canBondUsing([summoned(c), ...c.forgePool({ grave: true })], { arch: 'ashmark', mono: true }),
    })],
    art: ['icon', { i: 'chain', c: 0xd9a03c, c2: 0x2e1f4a, a: 0xff4fd8 }],
  }),

  // ================================================================ MELODY (Kewl Tune)
  U('ml_backbeat', 'Melody Backbeat', 'aether', 'Mage', 2, 600, 1500, 'common', {
    ...ml(), graveStack: true, text: 'It can be used as a Stack material from your grave (it is banished).\nArrive: Send 1 Melody unit from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury(UF('melody')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('melody')).length > 0 })],
    art: ['mage', pal('aether', { c: 0xff86dd, c2: 0x2a1048, hat: 'point', size: 0.6 })],
  }),
  U('ml_remixdj', 'Melody Remix DJ', 'aether', 'Mage', 4, 1600, 3000, 'rare', {
    ...ml(), text: 'Act (once per turn): Stack Summon 1 Melody Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [act(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'melody' } }); }, { once: true, cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'melody' }) })],
    art: ['mage', pal('aether', { c: 0x2a1048, c2: 0x9ff7ff, hat: 'crown', lantern: true })],
  }),
  M('ml_anthem', 'Melody Anthem Dragon', 'aether', 'Dragon', 8, 3000, 6000, 'legendary', { min: 2, some: (d) => d.arch === 'melody' }, {
    ...ml(), limit: 1, text: 'Stack: 2 or more units, including a Melody unit, with Tiers totalling 8.\nArrive: Summon up to 2 Melody units from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('melody'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('melody')) })],
    art: ['drake', pal('aether', { c: 0xff86dd, c2: 0xffffff, wings: true, size: 1.45 })],
  }),
  S('ml_encorecall', 'Encore!', 'normal', 'common', {
    ...ml(), text: 'Add 1 Melody unit from your grave to your hand, then send 1 Melody card from your deck to the grave.',
    fx: [cast(function* (c) { yield* c.recover(UF('melody')); yield* c.bury({ arch: 'melody' }); }, { cond: (c) => c.grave(c.me, UF('melody')).length > 0 })],
    art: ['icon', { i: 'note', c: 0xff86dd, c2: 0x2a1048, a: 0xffffff }],
  }),
  T('ml_feedbackloop', 'Amp Feedback', 'normal', 'rare', {
    ...ml(), text: 'When your opponent summons a unit: Stack Summon 1 Melody Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'melody' } }); }, { when: 'summon', cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'melody' }) })],
    art: ['icon', { i: 'loop', c: 0x9ff7ff, c2: 0x2a1048, a: 0xff86dd }],
  }),

  // ================================================================ RIFTBOUND (Kashtira)
  U('rf_shardling', 'Riftbound Shardling', 'aether', 'Fiend', 2, 800, 1500, 'common', {
    ...rf(), text: 'Arrive: Banish the top card of your opponent\'s deck.\nFall: Draw 1 card.',
    fx: [
      arrive(function* (c) { const t = topOf(c, c.opp); if (t != null) yield* c.banish(t); }, { cond: (c) => topOf(c, c.opp) != null }),
      fall(function* (c) { yield* c.draw(1); }),
    ],
    art: ['imp', pal('aether', { c: 0x2a1048, c2: 0x9ff7ff, size: 0.55 })],
  }),
  U('rf_forgeseer', 'Riftbound Forgeseer', 'aether', 'Mage', 4, 1600, 3000, 'rare', {
    ...rf(), text: 'Arrive: Banish 1 random card from your opponent\'s Forge.',
    fx: [arrive(function* (c) { const f = c.s.players[c.opp].forge.filter((u) => c.canBanish(u)); if (f.length) yield* c.banish(f[Math.floor(c.rand() * f.length)]); }, { nameOnce: true, cond: (c) => c.s.players[c.opp].forge.length > 0 })],
    art: ['mage', pal('aether', { c: 0x2a1048, c2: 0xff86dd, hat: 'point', lantern: true })],
  }),
  U('rf_zenith', 'Riftlord Zenith', 'aether', 'Fiend', 8, 2900, 6000, 'legendary', {
    ...rf(), limit: 1, offer: archOffer('riftbound'), text: 'If you control a Riftbound unit, this needs only 1 offering.\nArrive: Banish the top 3 cards of your opponent\'s deck and 1 random card from their Forge.',
    fx: [arrive(function* (c) {
      for (let i = 0; i < 3; i++) { const t = topOf(c, c.opp); if (t != null) yield* c.banish(t); }
      const f = c.s.players[c.opp].forge.filter((u) => c.canBanish(u)); if (f.length) yield* c.banish(f[Math.floor(c.rand() * f.length)]);
    })],
    art: ['imp', pal('aether', { c: 0x15101f, c2: 0x9ff7ff, wings: true, crown: true, size: 1.45 })],
  }),
  S('rf_rupture', 'Rift Rupture', 'quick', 'common', {
    ...rf(), text: 'Banish 1 card from your opponent\'s grave and the top card of their deck.',
    fx: [cast(function* (c) {
      const g = c.grave(c.opp).filter((u) => c.canBanish(u));
      if (g.length) yield* c.banish(yield* c.choose(g, { kind: 'pick', ai: 'best', prompt: 'Banish 1 card from their grave' }));
      const t = topOf(c, c.opp); if (t != null) yield* c.banish(t);
    })],
    art: ['icon', { i: 'portal', c: 0x9ff7ff, c2: 0x2a1048, a: 0xff86dd }],
  }),
  T('rf_voidlock', 'Void Lock', 'normal', 'rare', {
    ...rf(), text: 'When your opponent summons a unit from their Forge: banish it.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.banish(u); }, { when: 'summon', cond: (c) => fromForge(c) && live(c, summoned(c)) })],
    art: ['icon', { i: 'cage', c: 0x9ff7ff, c2: 0x15101f, a: 0xff86dd }],
  }),

  // ================================================================ FATHOM (Ghoti and Paleozoic)
  U('fa_minnow', 'Fathom Minnow', 'tide', 'Fish', 1, 400, 1000, 'common', {
    ...fa(), text: 'When this card is banished: it returns to your field at the end of the turn.\nArrive: If this card came back from banishment, draw 1 card.',
    fx: [
      vanish(function* (c) { c.returnLater(c.uid); }, { cond: (c) => !c.phasedOut(c.uid) }),
      arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.from(c.uid) === 'banished' }),
    ],
    art: ['serpent', pal('tide', { c: 0x9fe3ff, c2: 0xffe066, size: 0.4 })],
  }),
  U('fa_ghotieel', 'Fathom Ghoti Eel', 'tide', 'Fish', 3, 1300, 2000, 'rare', {
    ...fa(), text: 'Arrive: Banish 1 Fathom unit from your deck; it returns to your field at the end of the turn. Once per turn by name.',
    fx: [arrive(function* (c) {
      const opts = c.deck(c.me, UF('fathom')).filter((u) => c.canBanish(u));
      const [u] = yield* c.choose(opts, { kind: 'pick', ai: 'best', prompt: 'Banish 1 Fathom unit from your deck' });
      if (u == null) return;
      yield* c.banish(u);
      if (c.s.cards[u] && c.s.cards[u].zone === 'banished') c.returnLater(u);
    }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('fathom')).length > 0 })],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0x9fe3ff, size: 0.75 })],
  }),
  U('fa_abyssking', 'Fathom Abyss King', 'tide', 'Fish', 8, 2900, 6000, 'legendary', {
    ...fa(), limit: 1, text: 'Arrive: Phase out up to 2 units your opponent controls.\nWhen this card is banished: it returns to your field at the end of the turn.',
    fx: [
      arrive(function* (c) { yield* c.phaseOut(c.targets.filter((u) => live(c, u))); }, { target: oppUnit({ count: 2, min: 1 }) }),
      vanish(function* (c) { c.returnLater(c.uid); }, { cond: (c) => !c.phasedOut(c.uid) }),
    ],
    art: ['serpent', pal('tide', { c: 0x15101f, c2: 0x9fe3ff, a: 0xffe066, crown: true, size: 1.5 })],
  }),
  T('fa_paletrilobite', 'Paleozoic Trilobite', 'normal', 'rare', {
    ...fa(), text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Fathom unit from your banished cards.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.summonFrom('banished', UF('fathom')); }, { when: 'attack', cond: (c) => live(c, attacker(c)) })],
    art: ['icon', { i: 'pearl', c: 0x9a8a6a, c2: 0x1a1f38, a: 0x9fe3ff }],
  }),
  T('fa_opabinia', 'Paleozoic Opabinia', 'normal', 'epic', {
    ...fa(), text: 'When your opponent summons a unit: banish it, then send 1 Trap from your deck to the grave.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.banish(u); yield* c.bury({ kind: 'trap' }); }, { when: 'summon', cond: (c) => live(c, summoned(c)) })],
    art: ['icon', { i: 'eye', c: 0x9fe3ff, c2: 0x1a1f38, a: 0xff86dd }],
  }),
  T('fa_dinomischus', 'Paleozoic Dinomischus', 'normal', 'common', {
    ...fa(), text: 'When an opponent\'s unit declares an attack: return it to the hand.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.bounce(a); }, { when: 'attack', cond: (c) => live(c, attacker(c)) })],
    art: ['icon', { i: 'flower', c: 0x9fe3ff, c2: 0x1a1f38, a: 0xffe066 }],
  }),
  M('fa_ghotiking', 'Fathom Ghoti Sovereign', 'tide', 'Fish', 7, 2600, 5500, 'epic', { min: 2, some: (d) => d.arch === 'fathom' }, {
    ...fa(), text: 'Stack: 2 or more units, including a Fathom unit, with Tiers totalling 7.\nAct (once per turn): Phase out 1 unit your opponent controls.',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.phaseOut(c.target); }, { once: true, target: oppUnit() })],
    art: ['serpent', pal('tide', { c: 0x2f7fd8, c2: 0xffe066, crown: true, size: 1.3 })],
  }),

  // ================================================================ SUNFORGED (Odion's traps)
  U('sf_tombwarden', 'Tomb Warden', 'lumen', 'Warrior', 3, 1200, 2500, 'common', {
    ...sf(), text: 'Arrive: Set 1 Trap from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* setTrap(c, 'deck'); }, { nameOnce: true, cond: (c) => backSlot(c) && c.deck(c.me, { kind: 'trap' }).length > 0 })],
    art: ['knight', pal('lumen', { c: 0xd9a03c, c2: 0x6e4a28, weapon: 'spear', helm: 'hood' })],
  }),
  U('sf_apophis', 'Sunforged Serpent of Apep', 'lumen', 'Serpent', 4, 1600, 3500, 'rare', {
    ...sf(), text: 'Ambush: When your opponent activates a Spell card: summon this card from your hand, then set 1 Trap from your grave.',
    fx: [ambush('spell', function* (c) { if (yield* c.summon(c.uid)) yield* setTrap(c, 'grave'); }, { cond: canSelf })],
    art: ['serpent', pal('lumen', { c: 0xd9a03c, c2: 0x2e1f14, crown: true })],
  }),
  U('sf_keeper', 'Odion, Keeper of Traps', 'lumen', 'Warrior', 7, 2500, 5500, 'legendary', {
    ...sf(), limit: 1, quickTraps: (s, src, { p }) => p === src.side,
    text: 'Your Traps can be activated the turn they are set.\nOnce per turn, when you activate a Trap card: draw 1 card.',
    fx: [watch('activate', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.me && c.extra.kind === 'trap' })],
    art: ['knight', pal('lumen', { c: 0x2e1f14, c2: 0xd9a03c, weapon: 'staff', helm: 'hood', cape: 0x9a2a3a, size: 1.35 })],
  }),
  S('sf_suntemple', 'Temple of the Sun Kings', 'terrain', 'rare', {
    ...sf(), quickTraps: (s, src, { p }) => p === src.side,
    text: 'Sunforged units gain 300 ATK.\nIts controller\'s Traps can be activated the turn they are set.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'sunforged') ? { atk: 300 } : null))],
    art: ['icon', { i: 'temple', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  T('sf_tombcurse', 'Curse of the Sun Tomb', 'normal', 'common', {
    ...sf(), text: 'When your opponent summons a unit, if you control a Sunforged unit: destroy it.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.destroy(u); }, { when: 'summon', cond: (c) => live(c, summoned(c)) && c.units(c.me, { arch: 'sunforged' }).length > 0 })],
    art: ['icon', { i: 'coffin', c: 0xd9a03c, c2: 0x15101f, a: 0xff4f6a }],
  }),
];

export const MDPLUS_SET = LIST.map((c) => ({ set: 'md', ...c }));
// New cards for these archetypes' starters (2 copies each, in place of generic cards) and their Forge units.
export const MDPLUS_ADDS = {
  wyrmlord: ['wy_dustscale', 'wy_emberling', 'wy_pact', 'wy_retribution'], lament: ['lm_tidebell', 'lm_kallia', 'lm_tearfall', 'lm_heartbreak'],
  plumewild: ['pw_wren', 'pw_owlet', 'pw_greatmigration', 'pw_featherstorm'], delver: ['dv_shardseeker', 'dv_rockmancer', 'dv_deepdig', 'dv_seismic'],
  ashmark: ['br_wanderer', 'br_cinderclaw', 'br_brandofexile', 'br_ashretribution'], melody: ['ml_backbeat', 'ml_remixdj', 'ml_encorecall', 'ml_feedbackloop'],
  riftbound: ['rf_shardling', 'rf_forgeseer', 'rf_rupture', 'rf_voidlock'], fathom: ['fa_minnow', 'fa_ghotieel', 'fa_paletrilobite', 'fa_dinomischus', 'fa_opabinia'],
  sunforged: ['sf_tombwarden', 'sf_apophis', 'sf_suntemple', 'sf_tombcurse'],
};
