// Newest Aether archetypes.
//   Enneacraft       nine artisans who grow with every different craft in the grave     (Enneacraft)
//   Art Patrons      painters, bards, sculptors, critics and the patrons who fund them (Ars Magna, Artmage, Elfnote, Power Patron, DoomZ)
//   Radiant Typhoon  storm heroes who answer every Quick Spell you cast              (Radiant Typhoon)
//   Vanquish Soul    brawlers who show Ember, Stone and Umbra cards to act           (Vanquish Soul)
//   Soundword        heroes named for sounds who Stack into a hope warrior           (Onomat)
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, watch, ambush, handAct, canSelf, forgeAmbush,
  unitUp, mineUp, theirsUp, isArch, oppUnit, myUnit, oppField, oppBack, attacker, summoned, U, M, B, S, T,
  bounceWaste,
} from './cardkit.js';
import { A, live, UF, isA, arriveSearch, castSearch, onAttack, onSummon, ambushSelf, buildDecks, buildSolo } from './nxkit.js';

const en = A('ennea'), ap = A('patron'), rt = A('typhoon'), vq = A('vsoul'), sw = A('soundword');
// Enneacraft: how many different Enneacraft cards are in a player's grave.
const crafts = (s, side) => new Set(s.players[side].grave.filter((u) => CARDS[s.cards[u].id].arch === 'ennea').map((u) => s.cards[u].id)).size;
// Art Patrons: once per turn, when another Art Patron unit is summoned to your field.
const funded = (run) => watch('summon', run, { once: true, cond: (c) => c.extra.player === c.me && c.extra.uid !== c.uid && isA(c, c.extra.uid, 'patron') });
// Radiant Typhoon: once per turn, when you activate a Quick Spell.
const onQuick = (run, o = {}) => watch('activate', run, { once: true, ...o, cond: (c) => c.extra.player === c.me && c.extra.kind === 'spell' && c.extra.sub === 'quick' && (!o.cond || o.cond(c)) });
const QUICK = { kind: 'spell', sub: 'quick' };
// Vanquish Soul: show cards of an Element from your hand.
const shows = (c, el, n = 1) => c.hand(c.me).filter((u) => u !== c.uid && c.d(u).el === el).length >= n;

const LIST = [
  // ================================================================ ENNEACRAFT
  U('en_apprentice', 'Enneacraft Apprentice', 'aether', 'Mage', 1, 300, 1000, 'common', {
    ...en(), text: 'Arrive: Add 1 Enneacraft card from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'ennea', notId: 'en_apprentice' })],
    art: ['mage', pal('aether', { c: 0x9ff7ff, c2: 0x6e4a28, hat: 'hood', size: 0.45 })],
  }),
  U('en_gemcutter', 'Enneacraft Gemcutter', 'aether', 'Warrior', 2, 800, 1500, 'common', {
    ...en(), text: 'Fall: Add 1 Enneacraft Spell from your deck to your hand. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.search({ arch: 'ennea', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'ennea', kind: 'spell' }).length > 0 })],
    art: ['knight', pal('aether', { c: 0x9ff7ff, c2: 0xff86dd, weapon: 'hammer', size: 0.6 })],
  }),
  U('en_smith', 'Enneacraft Smith', 'aether', 'Warrior', 3, 1200, 2000, 'common', {
    ...en(), text: 'Arrive: If you control another Enneacraft unit, summon 1 Enneacraft unit with a different name from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('ennea', { notId: 'en_smith', maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.units(c.me, { arch: 'ennea' }).some((u) => u !== c.uid) && c.canSummonFrom('deck', UF('ennea', { notId: 'en_smith', maxTier: 4 })) })],
    art: ['knight', pal('aether', { c: 0x6e4a28, c2: 0xffe066, weapon: 'hammer', helm: 'visor', size: 0.8 })],
  }),
  U('en_weaver', 'Enneacraft Weaver', 'aether', 'Mage', 4, 1500, 3000, 'rare', {
    ...en(), text: 'Gains 200 ATK for each Enneacraft card with a different name in your grave.\nArrive: Send 1 Enneacraft card from your deck to the grave. Once per turn by name.',
    fx: [
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 200 * crafts(s, src.side) } : null)),
      arrive(function* (c) { yield* c.bury({ arch: 'ennea' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'ennea' }).length > 0 }),
    ],
    art: ['mage', pal('aether', { c: 0xff86dd, c2: 0x9ff7ff, hat: 'point', staff: true })],
  }),
  U('en_grandmaster', 'Enneacraft Grandmaster', 'aether', 'Mage', 8, 2800, 6000, 'legendary', {
    ...en(), limit: 1, text: 'Arrive: If there are 5 or more Enneacraft cards with different names in your grave, destroy every card your opponent controls. Otherwise, destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) {
      const t = [...c.units(c.opp), ...c.backs(c.opp)];
      if (crafts(c.s, c.me) >= 5) yield* c.destroy(t);
      else if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' }));
    }, { cond: (c) => [...c.units(c.opp), ...c.backs(c.opp)].length > 0 })],
    art: ['mage', pal('aether', { c: 0xffe066, c2: 0x2a1048, hat: 'crown', staff: true, size: 1.45 })],
  }),
  S('en_workshop', 'Ninefold Workshop', 'terrain', 'rare', {
    ...en(), text: 'Enneacraft units gain 100 ATK for each Enneacraft card with a different name in their controller\'s grave.\nOnce per turn (Act): Send 1 Enneacraft card from your deck to the grave.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'ennea') ? { atk: 100 * crafts(s, t.side) } : null)),
      act(function* (c) { yield* c.bury({ arch: 'ennea' }); }, { once: true, cond: (c) => c.deck(c.me, { arch: 'ennea' }).length > 0 })],
    art: ['icon', { i: 'anvil', c: 0x9ff7ff, c2: 0x2a1048, a: 0xffe066 }],
  }),
  S('en_tools', 'Craft Tools', 'normal', 'common', {
    ...en(), text: 'Send 1 Enneacraft card from your deck to the grave, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.bury({ arch: 'ennea' }); yield* c.draw(1); }, { cond: (c) => c.deck(c.me, { arch: 'ennea' }).length > 0 })],
    art: ['icon', { i: 'wrench', c: 0x9ff7ff, c2: 0x6e4a28, a: 0xffffff }],
  }),
  S('en_masterwork', 'Masterwork', 'quick', 'rare', {
    ...en(), text: 'Summon 1 Enneacraft unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('ennea')); }, { cond: (c) => c.canSummonFrom('grave', UF('ennea')) })],
    art: ['icon', { i: 'gem', c: 0xffe066, c2: 0x2a1048, a: 0x9ff7ff }],
  }),
  T('en_snare', 'Enneacraft Snare', 'normal', 'common', {
    ...en(), text: 'When an opponent\'s unit declares an attack: negate the attack, then send 1 Enneacraft card from your deck to the grave.',
    fx: [onAttack(function* (c) { c.negateAttack(); yield* c.bury({ arch: 'ennea' }); })],
    art: ['icon', { i: 'web', c: 0x9ff7ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  M('en_golem', 'Enneacraft Golem', 'aether', 'Golem', 6, 2300, 5500, 'epic', { min: 2, some: (d) => d.arch === 'ennea' }, {
    ...en(), text: 'Stack: 2 or more units, including an Enneacraft unit, with Tiers totalling 6.\nArrive: Summon up to 2 Enneacraft units from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('ennea'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('ennea')) })],
    art: ['golem', pal('aether', { c: 0x9ff7ff, c2: 0xffe066, crystal: true, size: 1.3 })],
  }),

  // ================================================================ ART PATRONS
  U('ap_elfnote', 'Elfnote Bard', 'aether', 'Fairy', 2, 800, 1500, 'common', {
    ...ap(), text: 'Arrive: Add 1 Art Patron Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch({ arch: 'patron', kind: 'spell' })],
    art: ['spirit', pal('aether', { c: 0x9fd88a, c2: 0xffe066, size: 0.55 })],
  }),
  U('ap_artmage', 'Artmage Painter', 'aether', 'Mage', 3, 1200, 2000, 'common', {
    ...ap(), text: 'Arrive: Summon 1 Tier 2 or lower Art Patron unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('patron', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('patron', { maxTier: 2 })) })],
    art: ['mage', pal('aether', { c: 0xff86dd, c2: 0x9ff7ff, hat: 'point', staff: true, size: 0.75 })],
  }),
  U('ap_sculptor', 'Ars Magna Sculptor', 'aether', 'Mage', 4, 1700, 2500, 'rare', {
    ...ap(), text: 'Once per turn, when another Art Patron unit is summoned to your field: draw 1 card.',
    fx: [funded(function* (c) { yield* c.draw(1); })],
    art: ['mage', pal('aether', { c: 0xeeeeee, c2: 0x6a3f9a, hat: 'hood', lantern: true })],
  }),
  U('ap_critic', 'DoomZ Critic', 'aether', 'Fiend', 4, 1600, 2500, 'rare', {
    ...ap(), text: 'Ambush: When your opponent summons a unit: summon this card from your hand; that unit loses 1000 ATK until the end of the turn.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if ((yield* c.summon(c.uid)) && live(c, u)) yield* c.buff(u, -1000, 0); }, { cond: canSelf })],
    art: ['imp', pal('aether', { c: 0x15101f, c2: 0xff86dd, horns: true })],
  }),
  U('ap_mogul', 'Power Patron Mogul', 'aether', 'Warrior', 5, 2000, 3500, 'rare', {
    ...ap(), text: 'Your other Art Patron units gain 500 ATK.\nArrive: Summon 1 Tier 2 or lower Art Patron unit from your grave. Once per turn by name.',
    fx: [
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'patron') ? { atk: 500 } : null)),
      arrive(function* (c) { yield* c.summonFrom('grave', UF('patron', { maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('patron', { maxTier: 2 })) }),
    ],
    art: ['knight', pal('aether', { c: 0xffe066, c2: 0x15101f, weapon: 'staff', helm: 'crown' })],
  }),
  U('ap_masterpiece', 'Ars Magna Masterpiece', 'aether', 'Fairy', 8, 2900, 6000, 'legendary', {
    ...ap(), limit: 1, text: 'Arrive: Summon up to 2 Art Patron units from your grave.\nYour Art Patron units have Ward.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('patron'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('patron')) }), aura((s, src, t) => (mineUp(src, t) && isArch(t, 'patron') ? { kw: ['ward'] } : null))],
    art: ['knight', pal('aether', { c: 0xffffff, c2: 0xff86dd, helm: 'crown', wings: true, size: 1.45 })],
  }),
  S('ap_gallery', 'Grand Gallery', 'terrain', 'rare', {
    ...ap(), text: 'Art Patron units gain 300 ATK.\nOnce per turn (Act): Add 1 Art Patron unit from your grave to your hand.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'patron') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.recover(UF('patron')); }, { once: true, cond: (c) => c.grave(c.me, UF('patron')).length > 0 })],
    art: ['icon', { i: 'temple', c: 0xff86dd, c2: 0x2a1048, a: 0xffe066 }],
  }),
  S('ap_commission', 'Commission', 'normal', 'common', {
    ...ap(), text: 'Summon 1 Tier 4 or lower Art Patron unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('patron', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('patron', { maxTier: 4 })) })],
    art: ['icon', { i: 'scroll', c: 0xffe066, c2: 0x2a1048, a: 0xff86dd }],
  }),
  T('ap_review', 'Critical Review', 'normal', 'rare', {
    ...ap(), text: 'When your opponent summons a unit, if you control an Art Patron unit: return it to the hand.',
    fx: [{ ...onSummon(function* (c, u) { if (live(c, u)) yield* c.bounce(u); }, (c) => c.units(c.me, { arch: 'patron' }).length > 0), aiValue: bounceWaste }],
    art: ['icon', { i: 'eye', c: 0xff86dd, c2: 0x15101f, a: 0xffffff }],
  }),
  B('ap_opus', 'Magnum Opus', 'aether', 'Fairy', 7, 2600, 5000, 'epic', [{ arch: 'patron' }, { arch: 'patron' }], '2 Art Patron units', {
    ...ap(), text: 'Bond: 2 Art Patron units.\nArrive: Destroy up to 2 Spells or Traps your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppBack({ count: 2, min: 1 }) })],
    art: ['spirit', pal('aether', { c: 0xff86dd, c2: 0xffe066, storm: true, size: 1.25 })],
  }),

  // ================================================================ RADIANT TYPHOON
  U('rt_scout', 'Radiant Gale Scout', 'aether', 'Bird', 2, 900, 1500, 'common', {
    ...rt(), text: 'Arrive: Add 1 Quick Spell from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(QUICK)],
    art: ['bird', pal('aether', { c: 0x9ff7ff, c2: 0xffe066, size: 0.55 })],
  }),
  U('rt_visionary', 'Radiant Typhoon Visionary', 'aether', 'Mage', 3, 1200, 2000, 'common', {
    ...rt(), text: 'Once per turn, when you activate a Quick Spell: summon 1 Tier 4 or lower Radiant Typhoon unit from your deck.',
    fx: [onQuick(function* (c) { yield* c.summonFrom('deck', UF('typhoon', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('typhoon', { maxTier: 4 })) })],
    art: ['mage', pal('aether', { c: 0xffe066, c2: 0x2f5fa8, hat: 'point', staff: true, size: 0.8 })],
  }),
  U('rt_heroine', 'Radiant Typhoon Heroine', 'aether', 'Warrior', 4, 1800, 2500, 'rare', {
    ...rt(), text: 'Once per turn, when you activate a Quick Spell: this card gains 800 ATK until the end of the turn, then draw 1 card.',
    fx: [onQuick(function* (c) { yield* c.buff(c.uid, 800, 0); yield* c.draw(1); })],
    art: ['knight', pal('aether', { c: 0xffffff, c2: 0x9ff7ff, weapon: 'spear', helm: 'plume', wings: true })],
  }),
  U('rt_zephyr', 'Radiant Typhoon Lord Zephyr', 'aether', 'Bird', 8, 3000, 6000, 'legendary', {
    ...rt(), limit: 1, text: 'Hand Act: If there are 3 or more Quick Spells in your grave, summon this card.\nOnce per turn, when you activate a Quick Spell: destroy 1 card your opponent controls.',
    fx: [
      handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, QUICK).length >= 3 }),
      onQuick(function* (c) { const t = [...c.units(c.opp), ...c.backs(c.opp)]; if (t.length) yield* c.destroy(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Destroy 1 card' })); }),
    ],
    art: ['bird', pal('aether', { c: 0xffffff, c2: 0xffe066, kind: 'hawk', size: 1.5 })],
  }),
  S('rt_gust', 'Typhoon Gust', 'quick', 'common', {
    ...rt(), text: 'Return 1 card your opponent controls to the hand.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { target: oppField() })],
    art: ['icon', { i: 'tornado', c: 0x9ff7ff, c2: 0x2a1048, a: 0xffffff }],
  }),
  S('rt_vortex', 'Radiant Vortex', 'quick', 'rare', {
    ...rt(), text: 'Destroy 1 Spell or Trap your opponent controls, then draw 1 card if you control a Radiant Typhoon unit.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); if (c.units(c.me, { arch: 'typhoon' }).length) yield* c.draw(1); }, { target: oppBack() })],
    art: ['icon', { i: 'whirl', c: 0xffe066, c2: 0x2a1048, a: 0x9ff7ff }],
  }),
  S('rt_eye', 'Eye of the Storm', 'quick', 'common', {
    ...rt(), text: 'Freeze up to 2 units your opponent controls.',
    fx: [cast(function* (c) { yield* c.freeze(c.targets.filter((u) => live(c, u))); }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['icon', { i: 'eye', c: 0x9ff7ff, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('rt_warning', 'Typhoon Warning', 'normal', 'common', {
    ...rt(), text: 'When your opponent activates a Spell card: negate it, then add 1 Quick Spell from your grave to your hand.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); yield* c.recover(QUICK); }, { when: 'spell' })],
    art: ['icon', { i: 'cloud', c: 0x9ff7ff, c2: 0x15101f, a: 0xff4f6a }],
  }),
  M('rt_cyclone', 'Radiant Cyclone Dragon', 'aether', 'Dragon', 7, 2600, 5000, 'epic', { min: 2, some: (d) => d.arch === 'typhoon' }, {
    ...rt(), text: 'Stack: 2 or more units, including a Radiant Typhoon unit, with Tiers totalling 7.\nArrive: Add up to 2 Quick Spells from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover(QUICK, { count: 2, min: 1 }); }, { cond: (c) => c.grave(c.me, QUICK).length > 0 })],
    art: ['drake', pal('aether', { c: 0x9ff7ff, c2: 0xffffff, wings: true, size: 1.35 })],
  }),
  B('rt_stormeye', 'Radiant Typhoon Stormeye', 'aether', 'Bird', 6, 2200, 4500, 'rare', [{ arch: 'typhoon' }, { arch: 'typhoon' }], '2 Radiant Typhoon units', {
    ...rt(), text: 'Bond: 2 Radiant Typhoon units.\nOnce per turn, when you activate a Quick Spell: deal 500 damage to your opponent.',
    fx: [onQuick(function* (c) { yield* c.damage(c.opp, 500); })],
    art: ['bird', pal('aether', { c: 0x2f5fa8, c2: 0x9ff7ff, kind: 'hawk', size: 1.15 })],
  }),

  // ================================================================ VANQUISH SOUL
  U('vq_madlove', 'Vanquish Soul Dr. Mad Love', 'umbra', 'Fiend', 2, 600, 1500, 'common', {
    ...vq(), text: 'Arrive: Add 1 Vanquish Soul unit from your deck to your hand. Once per turn by name.',
    fx: [arriveSearch(UF('vsoul', { notId: 'vq_madlove' }))],
    art: ['imp', pal('umbra', { c: 0xff86dd, c2: 0x15101f, size: 0.55 })],
  }),
  U('vq_pantera', 'Vanquish Soul Pantera', 'umbra', 'Beast', 3, 1200, 2000, 'common', {
    ...vq(), text: 'Act (once per turn): If you have an Umbra card in your hand, add 1 Vanquish Soul card from your deck to your hand.',
    fx: [act(function* (c) { yield* c.search({ arch: 'vsoul' }); }, { once: true, cond: (c) => shows(c, 'umbra') && c.deck(c.me, { arch: 'vsoul' }).length > 0 })],
    art: ['beast', pal('umbra', { c: 0x15101f, c2: 0xffe066, ears: 'point', tail: 'long' })],
  }),
  U('vq_razen', 'Vanquish Soul Razen', 'ember', 'Warrior', 4, 1800, 2500, 'rare', {
    ...vq(), text: 'Ambush: When your opponent activates a card or effect: summon this card from your hand.\nAct (once per turn): If you have an Ember card in your hand, destroy 1 unit your opponent controls with less ATK than this card.',
    fx: [ambushSelf('activate'), act(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: oppUnit({ test: (c, u) => c.atk(u) < c.atk(c.uid) }), cond: (c) => shows(c, 'ember') })],
    art: ['knight', pal('ember', { c: 0xd8432f, c2: 0xffe066, weapon: 'sword', helm: 'horned' })],
  }),
  U('vq_jiaolong', 'Vanquish Soul Jiaolong', 'ember', 'Dragon', 5, 2200, 3000, 'rare', {
    ...vq(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand; the attacker loses 1000 ATK until the end of the turn.',
    fx: [ambush('attack', function* (c) { const a = attacker(c); if ((yield* c.summon(c.uid)) && live(c, a)) yield* c.buff(a, -1000, 0); }, { cond: canSelf })],
    art: ['drake', pal('ember', { c: 0xff7a2c, c2: 0x15101f, wings: true })],
  }),
  U('vq_caesar', 'Vanquish Soul Caesar Valius', 'stone', 'Warrior', 6, 2500, 4500, 'epic', {
    ...vq(), text: 'Hand Act: If you have 2 or more other Stone cards in your hand, summon this card.\nArrive: Destroy 1 Spell or Trap your opponent controls.',
    fx: [handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && shows(c, 'stone', 2) }), arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppBack() })],
    art: ['knight', pal('stone', { c: 0x9a8a7a, c2: 0xd9a03c, weapon: 'hammer', helm: 'crown', size: 1.15 })],
  }),
  U('vq_borger', 'Vanquish Soul Heavy Borger', 'stone', 'Golem', 8, 3000, 7000, 'legendary', {
    ...vq(), limit: 1, text: 'Hand Act: If you have an Ember, a Stone and an Umbra card in your hand (other than this card), summon this card.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [handAct(function* (c) { yield* c.summon(c.uid); }, { nameOnce: true, cond: (c) => canSelf(c) && shows(c, 'ember') && shows(c, 'stone') && shows(c, 'umbra') }), arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['golem', pal('stone', { c: 0x3b4252, c2: 0xd8432f, crown: true, size: 1.5 })],
  }),
  S('vq_arena', 'Vanquish Soul Arena', 'terrain', 'rare', {
    ...vq(), text: 'Vanquish Soul units gain 300 ATK.\nOnce per turn (Act): Add 1 Vanquish Soul unit from your grave to your hand.',
    fx: [cast(function* () {}), aura((s, src, t) => (unitUp(t) && isArch(t, 'vsoul') ? { atk: 300 } : null)),
      act(function* (c) { yield* c.recover(UF('vsoul')); }, { once: true, cond: (c) => c.grave(c.me, UF('vsoul')).length > 0 })],
    art: ['icon', { i: 'arena', c: 0xd8432f, c2: 0x15101f, a: 0xffe066 }],
  }),
  S('vq_rise', 'Rise of the Vanquished', 'normal', 'common', {
    ...vq(), text: 'Summon 1 Tier 4 or lower Vanquish Soul unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('vsoul', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('vsoul', { maxTier: 4 })) })],
    art: ['icon', { i: 'banner', c: 0xd8432f, c2: 0x2a1048, a: 0xffe066 }],
  }),
  T('vq_showdown', 'Vanquish Soul Showdown', 'normal', 'rare', {
    ...vq(), text: 'When your opponent summons a unit, if you have an Umbra card in your hand: destroy that unit.',
    fx: [onSummon(function* (c, u) { if (live(c, u)) yield* c.destroy(u); }, (c) => shows(c, 'umbra'))],
    art: ['icon', { i: 'sword', c: 0xd8432f, c2: 0x15101f, a: 0xffffff }],
  }),
  B('vq_triforce', 'Vanquish Soul Tri-Force', 'aether', 'Warrior', 7, 2800, 5500, 'epic', [{ el: 'ember' }, { el: 'stone' }, { el: 'umbra' }], '1 Ember unit + 1 Stone unit + 1 Umbra unit', {
    ...vq(), kw: ['ward'], text: 'Bond: 1 Ember unit + 1 Stone unit + 1 Umbra unit.\nWard.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['knight', pal('aether', { c: 0xd8432f, c2: 0x9a8a7a, a: 0x6a3f9a, weapon: 'sword', helm: 'crown', size: 1.35 })],
  }),

  // ================================================================ SOUNDWORD
  U('sw_gagaga', 'Soundword Gagaga Mage', 'aether', 'Mage', 4, 1500, 2000, 'common', {
    ...sw(), text: 'Arrive: Summon 1 Tier 4 Soundword unit with a different name from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('soundword', { minTier: 4, maxTier: 4, notId: 'sw_gagaga' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('soundword', { minTier: 4, maxTier: 4, notId: 'sw_gagaga' })) })],
    art: ['mage', pal('aether', { c: 0x2a1048, c2: 0xffe066, hat: 'point', staff: true })],
  }),
  U('sw_dododo', 'Soundword Dododo Bot', 'aether', 'Machine', 4, 1700, 2500, 'rare', {
    ...sw(), text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand and negate the attack.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) c.negateAttack(); }, { cond: canSelf })],
    art: ['bot', pal('aether', { c: 0x9a8a6a, c2: 0x2a1048, type: 'walker' })],
  }),
  U('sw_zubaba', 'Soundword Zubaba Knight', 'aether', 'Warrior', 4, 1600, 2500, 'rare', {
    ...sw(), kw: ['swift'], text: 'Swift.\nFall: If this card was used as a Stack material, draw 1 card. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.reason === 'stack' })],
    art: ['knight', pal('aether', { c: 0x2a1048, c2: 0x9ff7ff, weapon: 'sword', helm: 'visor' })],
  }),
  U('sw_gogogo', 'Soundword Gogogo Golem', 'aether', 'Golem', 4, 1800, 3000, 'common', {
    ...sw(), kw: ['guard'], text: 'Guard.\nFall: Summon 1 Soundword unit from your grave, other than Soundword Gogogo Golem. Once per turn by name.',
    fx: [fall(function* (c) { yield* c.summonFrom('grave', UF('soundword', { notId: 'sw_gogogo' })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('soundword', { notId: 'sw_gogogo' })) })],
    art: ['golem', pal('aether', { c: 0x9a8a6a, c2: 0x2a1048, size: 1.0 })],
  }),
  S('sw_chain', 'Onomato Chain', 'normal', 'common', {
    ...sw(), text: 'Add 1 Soundword unit from your deck to your hand.',
    fx: [castSearch(UF('soundword'))],
    art: ['icon', { i: 'chain', c: 0xffe066, c2: 0x2a1048, a: 0xffffff }],
  }),
  S('sw_overlay', 'Soundword Overlay', 'quick', 'rare', {
    ...sw(), text: 'Stack Summon 1 Soundword Forge unit, using units from your field and grave as materials (grave materials are banished).',
    fx: [cast(function* (c) { yield* c.stackFromForgeWith({ grave: true, f: { arch: 'soundword' } }); }, { cond: (c) => c.canStackFromForgeWith(true, false, { arch: 'soundword' }) })],
    art: ['icon', { i: 'note', c: 0xffe066, c2: 0x15101f, a: 0x9ff7ff }],
  }),
  T('sw_shout', 'Soundword Shout', 'normal', 'common', {
    ...sw(), text: 'When your opponent summons a unit, if you control a Soundword unit: destroy it.',
    fx: [onSummon(function* (c, u) { if (live(c, u)) yield* c.destroy(u); }, (c) => c.units(c.me, { arch: 'soundword' }).length >= 1)],
    art: ['icon', { i: 'horn', c: 0xffe066, c2: 0x15101f, a: 0xff4f6a }],
  }),
  M('sw_ray', 'Soundword Hope Ray', 'aether', 'Warrior', 8, 2800, 5500, 'epic', { min: 2, max: 2, each: (d) => d.tier === 4 }, {
    ...sw(), kw: ['twin'], text: 'Stack: 2 Tier 4 units.\nTwin.\nArrive: Your opponent\'s units lose 1000 ATK until the end of the turn.',
    fx: [arrive(function* (c) { yield* c.buff(c.units(c.opp), -1000, 0); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['knight', pal('aether', { c: 0x2a1048, c2: 0xffffff, weapon: 'sword', helm: 'crown', wings: true, size: 1.3 })],
  }),
  M('sw_hope', 'Soundword Hope Warrior', 'aether', 'Warrior', 8, 3000, 6000, 'legendary', { min: 2, max: 2, each: (d) => d.tier === 4, some: (d) => d.arch === 'soundword' }, {
    ...sw(), limit: 1, text: 'Stack: 2 Tier 4 units, including a Soundword unit.\nForge Ambush: When an opponent\'s unit declares an attack: Stack Summon this card, then negate the attack.\nArrive: Destroy 1 card your opponent controls.',
    fx: [forgeAmbush('attack', function* (c) { if (yield* c.stackSelf()) c.negateAttack(); }, { cond: (c) => c.canStackSelf() }), arrive(function* (c) { if (live(c, c.target)) yield* c.destroy(c.target); }, { target: oppField() })],
    art: ['knight', pal('aether', { c: 0xffffff, c2: 0xffe066, weapon: 'sword', helm: 'crown', wings: true, size: 1.45 })],
  }),
];

export const NX_AETHER_SET = LIST.map((c) => ({ set: 'nx', ...c }));
export const ARCHES_AETHER = {
  ennea: { name: 'Enneacraft', el: 'aether', blurb: 'Nine artisans who grow with every different craft in their grave.' },
  patron: { name: 'Art Patrons', el: 'aether', blurb: 'Painters, bards, sculptors and critics, and the patrons who fund them.' },
  typhoon: { name: 'Radiant Typhoon', el: 'aether', blurb: 'Storm heroes who answer every Quick Spell you cast.' },
  vsoul: { name: 'Vanquish Soul', el: 'aether', blurb: 'Brawlers who show Ember, Stone and Umbra cards from the hand to act.' },
  soundword: { name: 'Soundword', el: 'aether', blurb: 'Heroes named for sounds who Stack into a warrior of hope.' },
};
export const DECKS_AETHER = buildDecks(LIST, {
  ennea: { name: 'Enneacraft Guild', master: 'Enneacraft Grand Guild', mascot: 'en_grandmaster', blurb: 'Fill the grave with nine crafts.' },
  patron: { name: 'Art Patron Salon', master: 'Art Patron Masterworks', mascot: 'ap_masterpiece', blurb: 'Artists and the patrons who fund them.' },
  typhoon: { name: 'Radiant Typhoon', master: 'Radiant Typhoon Eye', mascot: 'rt_zephyr', blurb: 'Cast Quick Spells and ride the storm.' },
  vsoul: { name: 'Vanquish Soul Gang', master: 'Vanquish Soul Champions', mascot: 'vq_borger', blurb: 'Show the right Elements and brawl.' },
  soundword: { name: 'Soundword Heroes', master: 'Soundword Hope', mascot: 'sw_hope', blurb: 'Tier 4 heroes that Stack into hope.' },
});
export const SOLO_AETHER = buildSolo(LIST, {
  ennea: { path: 'The Enneacraft Guild', people: [['Apprentice', 'First Craft', 'She has learned one craft of nine.'], ['Smith', 'Fourth Craft', 'He forges and calls the next artisan.'], ['Weaver', 'Seventh Craft', 'Every craft in the grave is a thread.'], ['Grandmaster', 'Ninth Craft', 'Nine crafts mastered, one field cleared.']] },
  patron: { path: 'The Grand Gallery', people: [['Elfnote', 'Bard', 'The bard sings for her supper and a Spell.'], ['Artmage', 'Painter', 'He paints friends onto the field.'], ['Mogul', 'Power Patron', 'He funds the whole gallery.'], ['Masterpiece', 'Ars Magna', 'The masterpiece of the gallery comes alive.']] },
  typhoon: { path: 'The Radiant Storm', people: [['Gale Scout', 'Scout', 'It carries a Quick Spell in its beak.'], ['Visionary', 'Storm Seer', 'Every Quick Spell calls another hero.'], ['Heroine', 'Storm Rider', 'She rides each spell like a gust.'], ['Zephyr', 'Typhoon Lord', 'The eye of the storm, and its fury.']] },
  vsoul: { path: 'The Vanquish Arena', people: [['Dr. Mad Love', 'Doctor', 'She patches the brawlers up and sends them back.'], ['Pantera', 'Street Cat', 'Show it the dark and it hunts.'], ['Razen', 'Brawler', 'Show it fire and it burns.'], ['Heavy Borger', 'Champion', 'All three Elements, all at once.']] },
  soundword: { path: 'The Soundword Stage', people: [['Gogogo', 'Golem', 'GO GO GO.'], ['Gagaga', 'Mage', 'GA GA GA.'], ['Hope Ray', 'Ray of Hope', 'A warrior made of sound.'], ['Hope Warrior', 'Hope', 'The hope that stops every attack.']] },
});
