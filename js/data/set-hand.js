// Hand traps: neutral units that answer the opponent from the hand (Flash: discarded to use; Ambush:
// the card summons itself). Each one answers something different, so a deck picks the ones that
// stop what its opponents rely on.
import { CARDS } from '../engine/core.js';
import {
  pal, flash, ambush, oppUnit, U, attacker, attacked, summoned, activation, actSays, MENTIONS, howSummoned, fromForge, theirMain, canSelf,
} from './cardkit.js';

const live = (c, u) => u != null && c.onField(u);
const sum = (c) => summoned(c);
const theirs = (c, u) => live(c, u) && c.sideOf(u) === c.opp;
const fxKind = (c) => { const a = activation(c); return a && a.fx ? a.fx.kind : null; };

const LIST = [
  // ================================================================ tokens
  U('tok_star', 'Star Fragment', 'aether', 'Elemental', 1, 1500, 1000, 'common', {
    collectible: false, token: true, text: 'A Star Fragment token.', art: ['orb', pal('aether', { kind: 'star', size: 0.5 })],
  }),
  U('tok_mirror', 'Mirror Double', 'aether', 'Spirit', 1, 0, 250, 'common', {
    collectible: false, token: true, text: 'A Mirror Double token.', art: ['spirit', pal('aether', { c: 0xdff4ff, twin: true })],
  }),

  // ================================================================ answers to searching, drawing and the deck
  U('ht_ashwisp', 'Cinder Wisp', 'ember', 'Spirit', 1, 0, 500, 'epic', {
    limit: 2, text: 'Flash: When your opponent activates a card or effect that takes cards from their deck (adding, summoning or sending them): negate that effect.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => actSays(c, MENTIONS.deck) })],
    art: ['spirit', pal('ember', { c: 0xffb259, c2: 0xd8432f, a: 0xfff6e0 })],
  }),
  U('ht_owl', 'Gatekeeper Owl', 'lumen', 'Bird', 2, 400, 1000, 'epic', {
    limit: 1, text: 'Flash: When your opponent activates a card or effect that adds a card from their deck to their hand: negate it, and for the rest of this turn they cannot activate cards or effects that do that.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); c.lock(c.opp, 'noSearch'); }, { cond: (c) => actSays(c, MENTIONS.search) })],
    art: ['bird', pal('lumen', { c: 0xd9a03c, c2: 0x6e4a28, crest: true, size: 0.75 })],
  }),
  U('ht_monkey', 'Pickpocket Monkey', 'grove', 'Beast', 2, 800, 750, 'rare', {
    text: 'Flash: When your opponent activates a card or effect that adds a card from their deck to their hand: look at their hand and discard 1 card from it.',
    fx: [flash('activate', function* (c) {
      const hand = c.hand(c.opp);
      if (!hand.length) return;
      const picks = yield* c.choose(hand, { kind: 'pick', prompt: 'Discard 1 card from your opponent\'s hand', ai: 'best' });
      yield* c.discardCards(picks);
    }, { cond: (c) => actSays(c, MENTIONS.search) && c.hand(c.opp).length > 0 })],
    art: ['beast', pal('grove', { c: 0x9a6a3c, c2: 0x6e4a28, ears: 'round', tail: 'thin', size: 0.6 })],
  }),
  U('ht_collector', 'Debt Collector', 'umbra', 'Fiend', 3, 1300, 1250, 'rare', {
    text: 'Flash: When your opponent activates a card or effect that draws cards: they discard 1 random card.',
    fx: [flash('activate', function* (c) { yield* c.discard(c.opp, 1, { random: true }); }, { cond: (c) => actSays(c, MENTIONS.draw) && c.hand(c.opp).length > 0 })],
    art: ['imp', pal('umbra', { c: 0x3a2a4a, c2: 0xd9a03c, size: 0.85 })],
  }),
  U('ht_lamb', 'Soft Lamb', 'lumen', 'Beast', 2, 300, 1250, 'rare', {
    text: 'Flash: When your opponent summons a unit from their deck: for the rest of this turn, they cannot summon units from their deck.',
    fx: [flash('summon', function* (c) { c.lock(c.opp, 'noDeckSummon'); }, { cond: (c) => live(c, sum(c)) && c.from(sum(c)) === 'deck', aiValue: (c) => (c.deck(c.opp).length ? 0.9 : 0) })],
    art: ['beast', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, ears: 'round', tail: 'puff', size: 0.6 })],
  }),

  // ================================================================ answers to summons
  U('ht_starfall', 'Starfall Colossus', 'aether', 'Golem', 7, 3000, 2500, 'legendary', {
    limit: 1, text: 'Ambush: When your opponent summons a unit, if they have summoned 5 or more times this turn: send every unit on the field to the grave, summon this card from your hand, then your opponent summons 1 Star Fragment token (Tier 1, 1500 ATK / 1000 HP).',
    fx: [ambush('summon', function* (c) {
      yield* c.toGrave([...c.units(c.me), ...c.units(c.opp)]);
      if (canSelf(c)) yield* c.summon(c.uid);
      yield* c.token('tok_star', 1, { side: c.opp });
    }, { cond: (c) => c.summonsThisTurn(c.opp) >= 5 })],
    art: ['golem', pal('aether', { c: 0x2a1048, c2: 0xff86dd, c3: 0x9ff7ff, crystals: true, crown: true, size: 1.35 })],
  }),
  U('ht_gamma', 'Static Gamma', 'volt', 'Machine', 2, 1000, 1000, 'epic', {
    limit: 2, text: 'Ambush: When your opponent summons a unit, except by Normal Summon: summon this card from your hand, then banish that unit. At the end of this turn, banish this card.',
    fx: [ambush('summon', function* (c) {
      const u = sum(c);
      if (canSelf(c)) yield* c.summon(c.uid, { until: 'banish' });
      if (live(c, u)) yield* c.banish(u);
    }, { cond: (c) => live(c, sum(c)) && howSummoned(c) !== 'normal' && howSummoned(c) !== 'token' && canSelf(c) })],
    art: ['bot', pal('volt', { type: 'drone', charge: true, size: 0.7 })],
  }),
  U('ht_mourn', 'Mournful Wisp', 'umbra', 'Spirit', 1, 0, 500, 'rare', {
    text: 'Flash: When your opponent summons a unit from their Forge: its ATK becomes 0 until the end of this turn.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) yield* c.buff(u, -c.atk(u), 0); }, { cond: (c) => live(c, sum(c)) && fromForge(c) })],
    art: ['spirit', pal('umbra', { c: 0x9b8ac0, c2: 0x3d2466 })],
  }),
  U('ht_puff', 'Bounce Puff', 'tide', 'Spirit', 2, 600, 1000, 'epic', {
    text: 'Flash: When your opponent summons a unit from their Forge: return it to the Forge.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) yield* c.bounce(u); }, { cond: (c) => live(c, sum(c)) && fromForge(c) })],
    art: ['orb', pal('tide', { c: 0x9fe3ff, kind: 'spark', size: 0.6 })],
  }),
  U('ht_bell', 'Silence Bell', 'lumen', 'Spirit', 3, 0, 2000, 'epic', {
    limit: 2, text: 'Flash: When your opponent Stack or Bond Summons a unit: destroy it.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) yield* c.destroy(u); }, { cond: (c) => live(c, sum(c)) && ['stack', 'bond'].includes(howSummoned(c)) })],
    art: ['orb', pal('lumen', { c: 0xd9a03c, c2: 0x6e4a28, kind: 'crystal', size: 0.7 })],
  }),
  U('ht_mole', 'Crater Mole', 'stone', 'Beast', 2, 800, 1000, 'common', {
    text: 'Flash: When your opponent Normal Summons a unit by offering units: destroy it.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) yield* c.destroy(u); }, {
      cond: (c) => { const u = sum(c); return live(c, u) && howSummoned(c) === 'normal' && c.tier(u) >= 5; },
    })],
    art: ['beast', pal('stone', { c: 0x8a6a55, c2: 0x5a4030, ears: 'round', tail: 'thin', size: 0.6 })],
  }),
  U('ht_lynx', 'Ashfall Lynx', 'ember', 'Beast', 3, 1300, 1500, 'rare', {
    text: 'Flash: When your opponent summons a unit from their grave: banish it.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) yield* c.banish(u); }, { cond: (c) => live(c, sum(c)) && c.from(sum(c)) === 'grave' && c.canBanish(sum(c)) })],
    art: ['beast', pal('ember', { c: 0x5a4a4a, c2: 0xff7a2c, ears: 'point', tail: 'bushy', size: 0.75 })],
  }),
  U('ht_hushimp', 'Hushed Imp', 'umbra', 'Imp', 1, 300, 500, 'common', {
    text: 'Flash: When your opponent summons a unit: negate its effects until the end of this turn (its Arrive effect does not happen).',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) c.muteTurn(u); }, { cond: (c) => live(c, sum(c)) && c.d(sum(c)).fx.length > 0 })],
    art: ['imp', pal('umbra', { c: 0x2b2f3a, c2: 0x5a3d8f, size: 0.6 })],
  }),
  U('ht_sundial', 'Sundial Sprite', 'lumen', 'Fairy', 2, 500, 1000, 'rare', {
    text: 'Flash: When your opponent summons a unit: it cannot attack this turn.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) c.flag(u, 'noAttack'); }, { cond: (c) => live(c, sum(c)) && c.atk(sum(c)) >= 1500 && c.s.phase !== 'main2' })],
    art: ['spirit', pal('lumen', { c: 0xffe066, c2: 0xd9a03c })],
  }),
  U('ht_reaper', 'Soul Reaper Wisp', 'umbra', 'Spirit', 2, 500, 750, 'epic', {
    text: 'Flash: When your opponent summons a unit with 2500 or more ATK: destroy it.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) yield* c.destroy(u); }, { cond: (c) => live(c, sum(c)) && c.atk(sum(c)) >= 2500 })],
    art: ['spirit', pal('umbra', { c: 0x15101f, c2: 0xff4fd8, storm: true })],
  }),
  U('ht_marsh', 'Marsh Hand', 'grove', 'Plant', 2, 500, 1500, 'rare', {
    text: 'Flash: When your opponent summons a unit that has an effect from their hand (any kind of summon): shuffle it into their deck.',
    fx: [flash('summon', function* (c) { const u = sum(c); if (live(c, u)) yield* c.shuffleIn(u); }, {
      cond: (c) => { const u = sum(c); return live(c, u) && c.from(u) === 'hand' && !c.s.cards[u].token && CARDS[c.s.cards[u].id].fx.length > 0; },
    })],
    art: ['treant', pal('grove', { c: 0x3f5a2a, c2: 0x2f4a20, size: 0.6 })],
  }),
  U('ht_mirrorimp', 'Mirror Imp', 'aether', 'Fiend', 2, 0, 500, 'epic', {
    text: 'Flash: When your opponent summons a unit: summon 1 Mirror Double token with the same ATK and HP as that unit.',
    fx: [flash('summon', function* (c) {
      const u = sum(c);
      if (!live(c, u)) return;
      const [t] = yield* c.token('tok_mirror', 1);
      if (t != null) yield* c.buff(t, c.atk(u), Math.max(0, c.maxHp(u) - 250), { perm: true });
    }, { cond: (c) => live(c, sum(c)) && c.free(c.me) > 0 })],
    art: ['imp', pal('aether', { c: 0xdff4ff, c2: 0xff86dd, size: 0.7 })],
  }),
  U('ht_twinspark', 'Twin Spark', 'volt', 'Elemental', 3, 1300, 1500, 'rare', {
    text: 'Ambush: When your opponent summons a unit: summon this card from your hand. It gains Guard.',
    fx: [ambush('summon', function* (c) { if (yield* c.summon(c.uid)) yield* c.buff(c.uid, 0, 0, { perm: true, kw: ['guard'] }); }, { cond: canSelf })],
    art: ['spirit', pal('volt', { twin: true, storm: true })],
  }),

  // ================================================================ answers to activations
  U('ht_hushmoth', 'Hush Moth', 'grove', 'Insect', 1, 0, 750, 'rare', {
    limit: 2, text: 'Flash: When your opponent activates the effect of a unit on the field: negate that effect, and that unit\'s effects are negated until the end of this turn.',
    fx: [flash('effect', function* (c) { const a = activation(c); c.negateLink(c.eventLink()); if (a && c.onField(a.uid)) c.muteTurn(a.uid); }, {
      cond: (c) => { const a = activation(c); return !!a && c.onField(a.uid) && c.zone(a.uid) === 'unit'; },
    })],
    art: ['insect', pal('grove', { c: 0xb9c8a0, c2: 0x6a7a50, kind: 'moth', glow: true, size: 0.6 })],
  }),
  U('ht_lantern', 'Grave Lantern', 'umbra', 'Spirit', 2, 500, 1250, 'rare', {
    text: 'Flash: When your opponent activates a card or effect that uses their grave (an Echo effect, or one that summons or returns cards from the grave): negate it.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => fxKind(c) === 'echo' || actSays(c, MENTIONS.grave) })],
    art: ['orb', pal('umbra', { c: 0xff9838, c2: 0x3d2466, kind: 'eye', size: 0.6 })],
  }),
  U('ht_ogre', 'Snowball Ogre', 'frost', 'Fiend', 3, 1200, 1500, 'rare', {
    text: 'Flash: When your opponent activates a card or effect on the field: destroy that card.',
    fx: [flash('activate', function* (c) { const a = activation(c); if (a && c.onField(a.uid)) yield* c.destroy(a.uid); }, { cond: (c) => { const a = activation(c); return !!a && c.onField(a.uid); } })],
    art: ['golem', pal('frost', { c: 0xeef8ff, c2: 0x9fc8e0, round: true, horns: true, size: 0.85 })],
  }),
  U('ht_mirrorbat', 'Mirror Bat', 'umbra', 'Bat', 2, 600, 750, 'rare', {
    text: 'Flash: When your opponent activates a card or effect that deals damage: negate it, and they take 500 damage.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); yield* c.damage(c.opp, 500); }, { cond: (c) => actSays(c, MENTIONS.damage) })],
    art: ['bat', pal('umbra', { c: 0xb7e8ff, c2: 0x5a3d8f })],
  }),
  U('ht_spelleater', 'Spell Eater', 'aether', 'Fiend', 3, 1100, 1500, 'rare', {
    text: 'Flash: When your opponent activates a Spell card: negate the activation, then they draw 1 card.',
    fx: [flash('spell', function* (c) { c.negateLink(c.eventLink()); yield* c.draw(1, c.opp); })],
    art: ['imp', pal('aether', { c: 0x7a3d8f, c2: 0xff86dd, wings: true, size: 0.8 })],
  }),
  U('ht_trapeater', 'Trap Eater', 'umbra', 'Fiend', 3, 1100, 1500, 'rare', {
    text: 'Flash: When your opponent activates a Trap card: negate the activation and destroy it.',
    fx: [flash('trap', function* (c) { c.negateLink(c.eventLink()); })],
    art: ['imp', pal('umbra', { c: 0x5a3d8f, c2: 0x2e1f4a, wings: true, size: 0.8 })],
  }),
  U('ht_echobreaker', 'Echo Breaker', 'stone', 'Golem', 2, 600, 1500, 'rare', {
    text: 'Flash: When your opponent activates an Echo or Beyond effect: negate it and banish that card.',
    fx: [flash('activate', function* (c) { const a = activation(c); c.negateLink(c.eventLink()); if (a && c.s.cards[a.uid] && c.canBanish(a.uid)) yield* c.banish(a.uid); }, { cond: (c) => ['echo', 'beyond'].includes(fxKind(c)) })],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x5f645e, size: 0.7 })],
  }),
  U('ht_snapcrab', 'Snapjaw Crab', 'tide', 'Crab', 3, 1000, 2000, 'common', {
    text: 'Flash: When your opponent activates an Equip Spell: negate it, and destroy the unit it would have been equipped to.',
    fx: [flash('spell', function* (c) {
      const a = activation(c);
      c.negateLink(c.eventLink());
      const t = a && a.link.targets[0] ? a.link.targets[0][0] : null;
      if (live(c, t)) yield* c.destroy(t);
    }, { cond: (c) => { const a = activation(c); return !!a && a.d.sub === 'equip'; } })],
    art: ['crab', pal('tide', { c: 0xd8432f, c2: 0x8c2a1f, size: 0.75 })],
  }),
  U('ht_terrainwisp', 'Terrain Wisp', 'grove', 'Spirit', 1, 0, 500, 'rare', {
    text: 'Flash: When your opponent activates a Terrain: negate it and destroy it.',
    fx: [flash('spell', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => { const a = activation(c); return !!a && a.d.sub === 'terrain'; } })],
    art: ['spirit', pal('grove', { c: 0xc8e07a, c2: 0x4f9a3e })],
  }),
  U('ht_hollowecho', 'Hollow Echo', 'aether', 'Spirit', 1, 0, 500, 'epic', {
    text: 'Flash: When your opponent activates a Flash or Ambush effect: negate it.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => ['flash', 'ambush'].includes(fxKind(c)) })],
    art: ['spirit', pal('aether', { c: 0x9ff7ff, c2: 0x3a1f5f, twin: true })],
  }),
  U('ht_coil', 'Overload Coil', 'volt', 'Machine', 2, 600, 1000, 'rare', {
    text: 'Flash: When your opponent activates their third or later card or effect this turn: negate it and destroy that card.',
    fx: [flash('activate', function* (c) { c.negateLink(c.eventLink()); }, { cond: (c) => c.actsThisTurn(c.opp) >= 3 })],
    art: ['bot', pal('volt', { type: 'coil', charge: true, size: 0.7 })],
  }),
  U('ht_shieldbeetle', 'Shield Beetle', 'stone', 'Insect', 2, 300, 2000, 'rare', {
    text: 'Flash: When your opponent activates a card or effect: units you control cannot be destroyed this turn.',
    fx: [flash('activate', function* (c) { for (const u of c.units(c.me)) c.flag(u, 'safe'); }, { cond: (c) => c.units(c.me).length > 0 && /\bdestroy/i.test((activation(c) || { d: {} }).d.text || '') })],
    art: ['insect', pal('stone', { c: 0x5f645e, c2: 0x8f958c, kind: 'beetle', size: 0.65 })],
  }),
  U('ht_wardmoth', 'Ward Moth', 'grove', 'Insect', 2, 400, 1000, 'common', {
    text: 'Flash: When your opponent activates a card or effect: units you control gain Ward until the end of this turn.',
    fx: [flash('activate', function* (c) { yield* c.buff(c.units(c.me), 0, 0, { kw: ['ward'] }); }, { cond: (c) => { const a = activation(c); return c.units(c.me).length > 0 && !!a && a.link.targets.some(([u]) => c.s.cards[u] && c.sideOf(u) === c.me); } })],
    art: ['insect', pal('grove', { c: 0x9ff7ff, c2: 0x4f9a3e, kind: 'moth', size: 0.6 })],
  }),
  U('ht_static', 'Static Pulse', 'volt', 'Elemental', 1, 300, 500, 'rare', {
    text: 'Flash: When your opponent activates a card or effect: deal 300 damage to them for each card in their hand.',
    fx: [flash('activate', function* (c) { yield* c.damage(c.opp, 300 * c.hand(c.opp).length); }, { cond: (c) => c.hand(c.opp).length >= 3 })],
    art: ['spirit', pal('volt', { storm: true })],
  }),
  U('ht_glaciershade', 'Glacier Shade', 'frost', 'Spirit', 2, 400, 1250, 'epic', {
    limit: 1, text: 'Flash: When your opponent activates a card or effect while they control 3 or more units: Freeze all units your opponent controls.',
    fx: [flash('activate', function* (c) { yield* c.freeze(c.units(c.opp)); }, { cond: (c) => c.units(c.opp).length >= 3 })],
    art: ['spirit', pal('frost', { c: 0xcff4ff, c2: 0x5fa8cf, storm: true })],
  }),
  U('ht_crow', 'Rift Crow', 'umbra', 'Bird', 1, 100, 250, 'common', {
    text: 'Flash: When your opponent activates a card or effect: banish 1 card from their grave.',
    fx: [flash('activate', function* (c) { if (c.target != null) yield* c.banish(c.target); }, { target: { side: 'opp', zone: 'grave', ai: 'best' }, cond: (c) => fxKind(c) === 'echo' || actSays(c, MENTIONS.grave) })],
    art: ['bird', pal('umbra', { c: 0x2b2f3a, c2: 0x5a3d8f, size: 0.55 })],
  }),

  // ================================================================ answers in battle
  U('ht_fluff', 'Fluffbit', 'lumen', 'Beast', 1, 300, 500, 'common', {
    text: 'Flash: When an opponent\'s unit declares an attack: you take no battle damage this turn.',
    fx: [flash('attack', function* (c) { c.lock(c.me, 'noBattleDamage'); }, { aiValue: (c) => { const a = attacker(c); return a != null && attacked(c) == null ? c.atk(a) / 600 : 0.2; } })],
    art: ['beast', pal('lumen', { c: 0xffe6c0, c2: 0xd9a03c, ears: 'long', tail: 'puff', size: 0.5 })],
  }),
  U('ht_reflector', 'Radiant Reflector', 'lumen', 'Fairy', 2, 600, 1000, 'epic', {
    text: 'Flash: When an opponent\'s unit attacks a unit you control: your unit gains ATK equal to the attacker\'s ATK until the end of this turn.',
    fx: [flash('attack', function* (c) { const a = attacker(c), d = attacked(c); if (live(c, a) && live(c, d)) yield* c.buff(d, c.atk(a), 0); }, {
      cond: (c) => { const d = attacked(c); return live(c, d) && c.sideOf(d) === c.me; },
    })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0xffd95a, twin: true })],
  }),
  U('ht_hare', 'Lifeguard Hare', 'tide', 'Beast', 1, 200, 750, 'common', {
    text: 'Flash: When an opponent\'s unit declares a direct attack: gain LP equal to its ATK.',
    fx: [flash('attack', function* (c) { const a = attacker(c); if (live(c, a)) yield* c.heal(c.me, c.atk(a)); }, { cond: (c) => attacked(c) == null })],
    art: ['beast', pal('tide', { c: 0xffffff, c2: 0x2f7fd8, ears: 'long', tail: 'puff', size: 0.5 })],
  }),
  U('ht_frostimp', 'Frost Imp', 'frost', 'Fiend', 2, 700, 1000, 'common', {
    text: 'Flash: When an opponent\'s unit declares an attack: Freeze it (it can no longer attack, so the attack stops).',
    fx: [flash('attack', function* (c) { const a = attacker(c); if (live(c, a)) yield* c.freeze(a); })],
    art: ['imp', pal('frost', { c: 0xaee6f8, c2: 0x5fa8cf, size: 0.65 })],
  }),
  U('ht_diver', 'Deep Diver', 'tide', 'Aqua', 3, 1200, 2000, 'common', {
    text: 'Flash: When an opponent\'s unit declares an attack: its ATK becomes 0 until the end of this turn.',
    fx: [flash('attack', function* (c) { const a = attacker(c); if (live(c, a)) yield* c.buff(a, -c.atk(a), 0); })],
    art: ['serpent', pal('tide', { c: 0x1d4f8c, c2: 0x9fe3ff, fins: true, size: 0.7 })],
  }),
  U('ht_retort', 'Retort Golem', 'stone', 'Golem', 3, 1000, 2000, 'rare', {
    text: 'Flash: When an opponent\'s unit declares an attack: deal damage to your opponent equal to half its ATK.',
    fx: [flash('attack', function* (c) { const a = attacker(c); if (live(c, a)) yield* c.damage(c.opp, Math.floor(c.atk(a) / 2)); })],
    art: ['golem', pal('stone', { c: 0xa0826a, c2: 0x6b5138, a: 0xff7a2c, size: 0.8 })],
  }),
  U('ht_fox', 'Quickdraw Fox', 'ember', 'Beast', 2, 900, 750, 'rare', {
    text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand (the attacker must choose its target again).',
    fx: [ambush('attack', function* (c) { yield* c.summon(c.uid); }, { cond: canSelf })],
    art: ['beast', pal('ember', { c: 0xff7a2c, c2: 0xffe6c0, ears: 'point', tail: 'bushy', size: 0.6 })],
  }),

  // ================================================================ answers that last the rest of the turn
  U('ht_swarmscout', 'Swarm Scout', 'grove', 'Insect', 2, 500, 1000, 'epic', {
    limit: 1, text: 'Flash: During your opponent\'s Main Phase: for the rest of this turn, each time your opponent summons a unit, draw 1 card (up to 3).',
    fx: [flash('any', function* (c) { c.watchTurn(); }, {
      nameOnce: true, cond: theirMain, aiNow: true,
      watch: { on: 'summon', max: 3, cond: (c) => c.extra.player === c.opp, run: function* (c) { yield* c.draw(1); } },
      aiValue: (c) => Math.min(3, c.hand(c.opp).length) * 0.8,
    })],
    art: ['insect', pal('grove', { c: 0x6a5a3a, c2: 0xd9a03c, kind: 'beetle', size: 0.6 })],
  }),
  U('ht_grudgeimp', 'Grudge Imp', 'umbra', 'Fiend', 2, 700, 1000, 'epic', {
    text: 'Flash: During your opponent\'s Main Phase: for the rest of this turn, each time your opponent summons a unit from their deck, grave or banished pile, draw 1 card (up to 2).',
    fx: [flash('any', function* (c) { c.watchTurn(); }, {
      nameOnce: true, cond: theirMain, aiNow: true,
      watch: { on: 'summon', max: 2, cond: (c) => c.extra.player === c.opp && ['deck', 'grave', 'banished'].includes(c.extra.from), run: function* (c) { yield* c.draw(1); } },
      aiValue: (c) => (c.grave(c.opp, { kind: 'unit' }).length + Math.min(3, c.deck(c.opp).length)) > 3 ? 0.9 : 0.3,
    })],
    art: ['imp', pal('umbra', { c: 0x3d2466, c2: 0x9b4dff, crown: true, size: 0.7 })],
  }),
  U('ht_hourglass', 'Hourglass Owl', 'frost', 'Bird', 3, 1000, 1250, 'epic', {
    limit: 1, text: 'Flash: During your opponent\'s Main Phase 1: they skip their Battle Phase this turn.',
    fx: [flash('any', function* (c) { c.s.endBattle = c.s.turn; }, { cond: (c) => c.s.active === c.opp && c.s.phase === 'main1' && c.s.turn > 1 })],
    art: ['bird', pal('frost', { c: 0xdff4ff, c2: 0x8f7ab0, crest: true, size: 0.75 })],
  }),
  U('ht_voidgate', 'Void Gate', 'aether', 'Spirit', 2, 0, 1000, 'epic', {
    limit: 1, text: 'Flash: During your opponent\'s turn, if you control no cards: until the end of this turn, any card sent to the grave is banished instead.',
    fx: [flash('any', function* (c) { c.turnRule('exile'); }, {
      nameOnce: true, cond: (c) => c.s.active === c.opp && !c.units(c.me).length && !c.backs(c.me).length,
      aiValue: (c) => (c.grave(c.opp).length > 2 || c.hand(c.opp).length > 2 ? 0.8 : 0),
    })],
    art: ['orb', pal('aether', { c: 0x15101f, c2: 0xff86dd, kind: 'eye', size: 0.7 })],
  }),
  U('ht_edgewyvern', 'Edge Wyvern', 'lumen', 'Dragon', 6, 2500, 2500, 'epic', {
    text: 'Ambush: When your opponent activates a card or effect: banish 1 unit from either player\'s grave, then summon this card from your hand.',
    fx: [ambush('activate', function* (c) { if (c.target != null) yield* c.banish(c.target); if (canSelf(c)) yield* c.summon(c.uid); }, {
      target: { side: 'any', zone: 'grave', filter: { kind: 'unit' }, ai: 'best' }, cond: canSelf,
    })],
    art: ['drake', pal('lumen', { c: 0xfff6e0, c2: 0x2e1f4a, a: 0xffe066, wings: true, horns: true, size: 1.1 })],
  }),
  U('ht_tortoise', 'Patience Tortoise', 'tide', 'Reptile', 4, 1200, 3500, 'common', {
    text: 'Ambush: At the end of your opponent\'s turn: summon this card from your hand.',
    fx: [ambush('end', function* (c) { yield* c.summon(c.uid); }, { cond: (c) => c.s.active === c.opp && canSelf(c) })],
    art: ['lizard', pal('tide', { c: 0x2fa39a, c2: 0x5a4030, size: 0.8 })],
  }),
];

export const HAND_SET = LIST.map((c) => ({ set: 'hand', ...c }));
// All the hand trap units here (the tokens aside).
export const HAND_TRAPS = HAND_SET.filter((c) => c.collectible !== false).map((c) => c.id);
void CARDS;
