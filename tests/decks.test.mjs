// Deck lists, Auto-fill and the coin toss: decks fill their empty slots with their own archetype,
// then the chosen generic cards in the order their plan (going first or second) prefers; Forges take
// the going-first or going-second generic set; and the AI plays the answer cards at the right time.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard } from '../js/engine/core.js';
import { doAction } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { answerReady } from '../js/engine/ai.js';
import { makeCtx } from '../js/engine/rules.js';
import { COLLECTIBLE } from '../js/data/cards.js';
import { STARTERS, MASTER } from '../js/data/decks.js';
import {
  isPadding, isGenericFiller, GENERIC_MAIN, FORGE_FIRST, FORGE_SECOND, ASHMARK_FORGE, planOf, deckPlan, tossChoice, forgeAnswer, padGeneric,
} from '../js/data/deckfill.js';
import { freshSave, fillDeck } from '../js/meta/save.js';

const lists = () => [...Object.entries(STARTERS).map(([a, d]) => ['starter', a, d]), ...Object.entries(MASTER).map(([a, d]) => ['champion', a, d])];
const SETS = new Set([...FORGE_FIRST, ...FORGE_SECOND, ...ASHMARK_FORGE].map(([id]) => id));

test('the generic main-deck cards are the ones the player chose', () => {
  const chosen = ['n_nullwisp', 'ht_marsh', 'ht_reaper', 'ht_puff', 'mg_echo', 'ht_grudgeimp', 'py_coil', 'ht_gamma', 'ht_bell', 'ht_ogre',
    't_siren', 'br_albin', 'k9_chief', 'mg_dragon', 'ht_starfall', 'mg_illusoria', 'cs_morrow', 'vs_bloodrite', 'vs_feast', 'mg_oneira',
    'n_wish', 'ht_swarmscout'];
  assert.deepEqual([...GENERIC_MAIN].sort(), [...chosen].sort());
  for (const id of ['ht_ashwisp', 'ht_hourglass', 'ht_lynx', 'n_sinkhole', 'n_secondwind', 'n_treasure', 'n_shatter']) assert.ok(isPadding(id), id);
  // Sleight of Hand is a Mirage card, not a generic draw card.
  assert.ok(!GENERIC_MAIN.includes('mg_sleight'));
});

test('fills reach for Swarm Scout with the draw hand traps (1 copy), but never for Desperate Wish', () => {
  for (const plan of ['first', 'second']) {
    const out = padGeneric([], plan, 60);
    assert.equal(out.filter((id) => id === 'ht_swarmscout').length, 1, plan);
    assert.ok(out.indexOf('ht_swarmscout') > out.indexOf('ht_grudgeimp'), `${plan}: after Grudge Imp`);
    assert.ok(!out.includes('n_wish'), plan);
  }
  // Every list that fills its own generic slots runs it, except the few whose plan never reaches it.
  const runs = lists().filter(([, , d]) => d.main.includes('ht_swarmscout')).length;
  assert.ok(runs >= lists().length * 0.4, `${runs}/${lists().length} lists run Swarm Scout`);
});

test('no list is padded with other generic cards', () => {
  for (const [kind, a, d] of lists()) {
    const bad = d.main.filter(isPadding);
    assert.deepEqual(bad, [], `${kind} ${a}: ${[...new Set(bad)].join(', ')}`);
    for (const id of d.main) if (!CARDS[id].arch) assert.ok(isGenericFiller(id), `${kind} ${a}: ${id}`);
  }
});

test('archetypes split between going first and going second, and the lists follow their plan', () => {
  const plans = Object.keys(STARTERS).map(planOf);
  const second = plans.filter((p) => p === 'second').length;
  assert.ok(second >= plans.length * 0.25 && second <= plans.length * 0.75, `${second}/${plans.length} go second`);
  const draw = new Set(['vs_bloodrite', 'ht_grudgeimp', 'mg_echo', 'vs_feast']);
  const answer = new Set(['ht_gamma', 'ht_bell', 'ht_ogre']);
  // Lists whose generic cards are picked by hand for the deck: Moonrise runs draw Spells and draw hand
  // traps on either turn.
  const handPicked = new Set(['moonrise']);
  for (const [kind, a, d] of lists()) {
    assert.equal(d.plan, planOf(a), `${kind} ${a}`);
    if (handPicked.has(a)) continue;
    const generic = d.main.filter((id) => isGenericFiller(id) && CARDS[id].arch !== a);
    if (generic.length < 4) continue;
    const want = d.plan === 'first' ? draw : answer;
    assert.ok(generic.some((id) => want.has(id)), `${kind} ${a} (${d.plan}) leads with the wrong generic cards`);
  }
});

test('Forges use the going-first and going-second sets, and Albin brings Ashmark Forge units', () => {
  for (const [kind, a, d] of lists()) {
    const mine = d.plan === 'second' ? FORGE_SECOND : FORGE_FIRST;
    const generic = d.forge.filter((id) => CARDS[id].arch !== a && !(CARDS[id].arch && !SETS.has(id)));
    if (kind === 'champion') assert.ok(mine.some(([id]) => d.forge.includes(id)), `${kind} ${a} has no Forge unit from its plan's set`);
    for (const id of generic) assert.ok(SETS.has(id) || kind === 'champion', `${kind} ${a}: ${id} is not from a chosen set`);
    if (d.main.includes('br_albin') && a !== 'ashmark') assert.ok(d.forge.some((id) => CARDS[id].arch === 'ashmark'), `${kind} ${a} runs Albin without Ashmark Forge units`);
    if (kind === 'starter') for (const id of d.forge) assert.ok(CARDS[id].arch === a || CARDS[id].rarity !== 'legendary', `${kind} ${a}: ${id}`);
  }
});

test('the coin toss winner picks by their plan', () => {
  const first = Object.keys(STARTERS).find((a) => planOf(a) === 'first'), second = Object.keys(STARTERS).find((a) => planOf(a) === 'second');
  assert.equal(deckPlan(STARTERS[first]), 'first');
  assert.equal(deckPlan(STARTERS[second]), 'second');
  assert.equal(tossChoice(0, STARTERS[first]), 0);
  assert.equal(tossChoice(1, STARTERS[first]), 1);
  assert.equal(tossChoice(0, STARTERS[second]), 1);
  assert.equal(tossChoice(1, STARTERS[second]), 0);
});

// ------------------------------------------------------------------ AI
const filler = Array(40).fill('n_squire');
function setup() {
  const s = createDuel({ seed: 1, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 3; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: true }); else place(s, u, zone);
  return u;
}

test('answer Forge units wait for something to answer, archetype ones included', () => {
  for (const [id] of FORGE_SECOND) assert.ok(forgeAnswer(id), id);
  for (const [id] of FORGE_FIRST) assert.equal(forgeAnswer(id), null, id);
  const arch = COLLECTIBLE.filter((id) => CARDS[id].mono && CARDS[id].arch && forgeAnswer(id));
  assert.ok(arch.length >= 20, `${arch.length} archetype answer units`);
  const s = setup();
  assert.equal(answerReady(s, 0, 'n_ziggurat'), false);
  assert.equal(answerReady(s, 0, 'n_eclipse'), false);
  assert.equal(answerReady(s, 0, 'fg_relay'), true);
  give(s, 1, 'n_sinkhole', 'back');
  assert.equal(answerReady(s, 0, 'n_eclipse'), true);
  assert.equal(answerReady(s, 0, 'n_ziggurat'), false, 'a unit is needed');
  give(s, 1, 'n_squire', 'unit');
  assert.equal(answerReady(s, 0, 'n_ziggurat'), true);
});

test('Illusoria and Undertow Siren are not spent on a free Normal Summon', () => {
  const s = setup();
  s.active = 1;
  const t = give(s, 1, 'n_squire', 'hand');
  runSync(doAction(s, 1, { type: 'summon', uid: t }), s, (st, req) => null);
  const illusoria = give(s, 0, 'mg_illusoria', 'hand');
  const fx = CARDS.mg_illusoria.fx[0];
  const value = (u) => fx.aiValue(makeCtx(s, 0, illusoria, { event: { t: 'summon', uid: u, player: 1 } }));
  assert.ok(value(t) < 0, 'normal-summoned Tier 4');
  const big = give(s, 1, 'n_ziggurat', 'unit');
  s.cards[big].how = 'stack';
  assert.equal(value(big), 0, 'Forge summon');
  assert.ok(CARDS.t_siren.fx[0].aiValue);
});

test('Marsh Hand answers any effect unit summoned from the hand, Normal Summons included', () => {
  const s = setup();
  give(s, 1, 'ht_marsh', 'hand');
  const plain = give(s, 0, 'n_squire', 'hand');
  const effect = give(s, 0, 'e_whelp', 'hand');
  const asked = [];
  const decide = (st, req) => {
    if (req.decide === 'respond') asked.push({ uid: req.event.uid, ids: req.options.map((o) => st.cards[o.uid].id) });
    return null;
  };
  runSync(doAction(s, 0, { type: 'summon', uid: plain }), s, decide);
  runSync(doAction(s, 0, { type: 'summon', uid: effect }), s, decide);
  const at = (u) => asked.filter((x) => x.uid === u).flatMap((x) => x.ids);
  assert.ok(!at(plain).includes('ht_marsh'), 'a unit without effects is not a target');
  assert.ok(at(effect).includes('ht_marsh'), 'an effect unit Normal Summoned from the hand is');
});

test('Auto-fill takes the archetype, then the generic cards for its plan', () => {
  const s = freshSave();
  const arch = 'wyrmtail';
  const own = COLLECTIBLE.filter((id) => CARDS[id].arch === arch && !CARDS[id].mono);
  for (const id of COLLECTIBLE) if (!CARDS[id].mono) s.coll[id] = 3;
  const deck = { id: 'd', name: 'x', arch, main: own.slice(0, 4), forge: [] };
  fillDeck(s, deck, 40);
  assert.equal(deck.main.length, 40);
  assert.equal(deck.main.filter(isPadding).length, 0);
  for (const id of own) assert.ok(deck.main.includes(id), `missing own card ${id}`);
  for (const id of deck.main) assert.ok(CARDS[id].arch === arch || isGenericFiller(id), id);
});

// Forge units borrowed from another archetype must work outside it: not one that only Ascends from that
// archetype's Forge units, and not one whose effects name that archetype ("add 1 Zodiac card").
const borrowedForgeProblems = (master) => {
  const bad = [];
  for (const [arch, deck] of Object.entries(master)) {
    const units = deck.main.map((id) => CARDS[id]).filter((d) => d.kind === 'unit' && !d.mono);
    for (const id of new Set(deck.forge)) {
      const d = CARDS[id];
      if (!d.arch || d.arch === arch) continue;
      // A Rank Stack needs main-deck units of that Tier that meet its filter.
      const other = d.stack && d.stack.rank != null ? units.filter((u) => u.tier === d.stack.rank && (!d.stack.each || d.stack.each(u))).length >= 2 : !!(d.stack || d.bond);
      const ascendOnly = d.ascend && d.ascend.mono && d.ascend.arch && !other;
      const family = d.name.split(' ')[0].toLowerCase();
      const effects = d.text.toLowerCase().split('\n').filter((l) => !/^(rank )?(stack|bond|ascend)( \d+)?:/.test(l)).join('\n');
      if (ascendOnly || new RegExp(`\\b${family}\\b`).test(effects)) bad.push(`${arch}: ${id}`);
    }
  }
  return bad;
};
test('Champion Forges borrow no other archetype\'s Forge units that only work inside it', () => {
  assert.deepEqual(borrowedForgeProblems(MASTER), []);
});

// A 60-card Pile is its Champion list grown to 60: nothing of the Champion list is cut, and the mill
// Piles keep the Lush Pastures they are built around.
test('every 60-card Pile holds its whole Champion list (and Lush Pastures where it mills)', async () => {
  const { PILES } = await import('../js/data/decks.js');
  const count = (l, id) => l.filter((x) => x === id).length;
  for (const [arch, pile] of Object.entries(PILES)) {
    assert.equal(pile.main.length, 60, arch);
    for (const id of new Set(MASTER[arch].main)) assert.ok(count(pile.main, id) >= count(MASTER[arch].main, id), `${arch} Pile is short of ${id}`);
  }
  for (const arch of ['delver', 'lament']) assert.equal(count(PILES[arch].main, 'lp_pastures'), 3, arch);
});

// Every 60-card CPU deck (the Piles and Scrapheap's own lists) can come up as a Ranked rival and as a
// tournament entrant, played by the Master AI unless it is a Starter list.
test('every 60-card CPU deck, Pile or not, is in the Ranked and tournament pools', async () => {
  const { PILES, cpuDecks, cpuList } = await import('../js/data/decks.js');
  const { RANKS } = await import('../js/data/meta.js');
  const { newTourney, entrantDeck, simulate } = await import('../js/meta/tourney.js');
  const key = (d) => `${d.arch}/${d.list}`;
  const sixty = cpuDecks('mix').filter((d) => cpuList(d.arch, d.list).main.length === 60).map(key).sort();
  assert.deepEqual(sixty, [...Object.keys(PILES).map((a) => `${a}/pile`), 'scrapheap/master', 'scrapheap/starter'].sort());
  const ranked = new Set(RANKS.flatMap((r) => cpuDecks(r.pool).map(key)));
  for (const k of sixty) assert.ok(ranked.has(k), `${k} is never a Ranked rival`);
  assert.ok(!cpuDecks('starter').some((d) => d.list === 'pile'), 'Piles are Champion-grade: not in Starter pools');
  // Tournaments: across seeded brackets, every 60-card deck shows up (one deck per archetype per bracket).
  let seed = 1;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const met = new Set();
  let pileMatch = null;
  for (let i = 0; i < 400 && met.size < sixty.length; i++) {
    const t = newTourney({ size: 16, playing: false, list: i % 2 ? 'mix' : (i % 4 ? 'master' : 'starter'), level: 'mix' }, rnd);
    assert.equal(new Set(t.entrants.map((e) => e.arch)).size, 16, 'one deck per archetype');
    for (const e of t.entrants) {
      const d = entrantDeck(e);
      assert.equal(d.main.length, cpuList(e.arch, e.list).main.length);
      if (e.list !== 'starter') assert.equal(e.level, 'master', `${key(e)} under the Master AI`);
      if (sixty.includes(key(e))) met.add(key(e));
    }
    if (!pileMatch) {
      const m = t.rounds[0].find((x) => t.entrants[x.a].list === 'pile' || t.entrants[x.b].list === 'pile');
      if (m) pileMatch = { t, m };
    }
  }
  assert.deepEqual([...met].sort(), sixty);
  // A bracket match with a Pile in it plays out to a winner.
  assert.ok(pileMatch, 'some bracket drew a Pile');
  for (const e of [pileMatch.t.entrants[pileMatch.m.a], pileMatch.t.entrants[pileMatch.m.b]]) e.level = 'easy';
  const w = simulate(pileMatch.t, pileMatch.m, 11);
  assert.ok(w === 0 || w === 1);
});
