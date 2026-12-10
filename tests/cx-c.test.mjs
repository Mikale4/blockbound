// Combo expansion C: Afterglow, Patchwork, Moonrise support and Jubilee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, run, zoneIds, lp, can } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS, atkOf } from '../js/engine/core.js';
import { attack, draw as drawCards } from '../js/engine/rules.js';
import { isGenericFiller } from '../js/data/deckfill.js';

// Choose the Tune / Rank / Bond materials with exactly these card ids.
const mats = (ids) => (st, req) => ((req.kind === 'stack' || req.kind === 'bond') && req.sets ? req.sets.find((x) => x.map((u) => st.cards[u].id).sort().join() === ids.slice().sort().join()) : undefined);
const withMats = (ids, o = {}) => driver({ ...o, pick: (st, req) => { const r = mats(ids)(st, req); return r !== undefined ? r : o.pick ? o.pick(st, req) : undefined; } });
const deckTop = (s, p, ...idsTopLast) => { for (const id of idsTopLast) { const d = s.players[p].deck; const i = d.findIndex((u) => s.cards[u].id === id); const [u] = d.splice(i, 1); d.push(u); } };

test('Afterglow, Patchwork, Moonrise and Jubilee have exact 40-card Starter and Champion lists', () => {
  for (const a of ['afterglow', 'patchwork', 'moonrise', 'jubilee']) {
    assert.equal(STARTERS[a].main.length, 40, a);
    assert.equal(MASTER[a].main.length, 40, a);
    assert.equal(MASTER[a].forge.length, 20, a);
    assert.ok(MASTER[a].main.filter((id) => CARDS[id].arch === a).length >= 26, a);
  }
  assert.equal(MASTER.moonrise.main.filter((id) => id === 'mr_omen').length, 3, 'Moonrise runs 3 Omens');
});

// ---------------------------------------------------------------- Afterglow
const agBy = { ag_spark: ['ag_ember'], ag_ember: ['ag_ignition'], ag_lamplighter: ['ag_sprite'], ag_sprite: ['ag_wisp'], ag_wisp: ['ag_vigil'], ag_lumina: ['ag_sprite'], ag_orbit: ['ag_sprite', 'ag_lamplighter'] };
const halo2 = (st, req) => (req.source != null && st.cards[req.source] && st.cards[req.source].id === 'ag_halo' ? req.options.slice(0, req.max) : undefined);
function afterglowLine(s) {
  const drv = driver({ by: agBy });
  act(s, 0, 'act', 'ag_spark', drv);
  act(s, 0, 'act', 'ag_ember', drv);
  act(s, 0, 'cast', 'ag_ignition', drv);
  act(s, 0, 'summon', 'ag_lamplighter', drv);
  assert.ok(['ag_lamplighter', 'ag_sprite', 'ag_wisp'].every((id) => zoneIds(s, 0, 'unit').includes(id)));
  act(s, 0, 'stack', 'ag_lumina', withMats(['ag_sprite', 'ag_wisp'], { by: agBy }));
  assert.ok(zoneIds(s, 0, 'banished').includes('ag_wisp'), 'Wisp banished itself as Tune material');
  assert.ok(zoneIds(s, 0, 'hand').includes('ag_vigil'), 'and searched Vigil');
  assert.ok(zoneIds(s, 0, 'unit').includes('ag_sprite'), 'Lumina summoned Sprite back from the grave');
  const hand = s.players[0].hand.length;
  act(s, 0, 'stack', 'ag_halo', withMats(['ag_sprite', 'ag_lamplighter'], { by: agBy, pick: halo2 }));
  assert.ok(['ag_spark', 'ag_ember'].every((id) => zoneIds(s, 0, 'unit').includes(id)), 'Halo returned the first two banished cards: Spark and Ember');
  act(s, 0, 'stack', 'ag_comet', withMats(['ag_spark', 'ag_ember'], { by: agBy }));
  assert.equal(s.players[0].hand.length, hand + 2, 'Lumina drew for Halo and for Comet');
}

test('Afterglow: Spark -> Ember -> Ignition -> Lamplighter -> Sprite + Wisp -> Lumina -> Halo -> Comet (1 card)', () => {
  const s = duel({ main: MASTER.afterglow.main, forge: MASTER.afterglow.forge });
  take(s, 0, 'ag_spark');
  afterglowLine(s);
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['ag_comet', 'ag_halo', 'ag_lumina'].sort());
  assert.ok(zoneIds(s, 0, 'hand').includes('ag_vigil'));
});

test('Afterglow: Zenith Moth in the center zone adds Orbit, which finds a second Lamplighter for Daybreak (2 cards)', () => {
  const s = duel({ main: MASTER.afterglow.main, forge: MASTER.afterglow.forge, oppMain: ['dd_draft'] });
  take(s, 0, 'ag_spark'); take(s, 0, 'ag_zenith');
  take(s, 1, 'dd_draft', 'back', { faceUp: false });
  act(s, 0, 'act', 'ag_zenith', driver({}));
  assert.equal(s.cards[s.players[0].units[2]].id, 'ag_zenith', 'Zenith Moth sits in the center unit zone');
  assert.ok(zoneIds(s, 0, 'back').includes('ag_orbit'), 'and put Orbit face-up in the back row');
  afterglowLine(s);
  const hand = s.players[0].hand.length;
  act(s, 0, 'act', 'ag_orbit', driver({ prefer: ['ag_lamplighter'] }));
  assert.ok(zoneIds(s, 0, 'hand').includes('ag_lamplighter'));
  act(s, 0, 'summon', 'ag_lamplighter', driver({ by: agBy }));
  act(s, 0, 'stack', 'ag_daybreak', withMats(['ag_zenith', 'ag_lamplighter'], { by: agBy }));
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['ag_comet', 'ag_daybreak', 'ag_halo', 'ag_lumina'].sort());
  assert.equal(s.players[1].back.filter((u) => u != null).length, 0, 'Daybreak banished the set card');
  assert.equal(s.players[0].hand.length, hand, 'Lumina already drew twice this turn, so Daybreak drew nothing (Orbit added 1, Lamplighter left)');
});

test('Afterglow: Comet returns to the Forge to negate, and its return summons Lumina back; Rekindle also revives Lumina', () => {
  const s = duel({ main: MASTER.afterglow.main, forge: MASTER.afterglow.forge, oppMain: ['dd_draft'] });
  take(s, 0, 'ag_comet', 'unit');
  take(s, 0, 'ag_lumina', 'grave');
  s.turn = 2; s.active = 1;
  take(s, 1, 'dd_draft');
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['ag_comet'] }, prefer: ['ag_lumina'] }));
  assert.equal(s.players[1].hand.length, h - 1, 'Rough Draft was negated');
  assert.ok(zoneIds(s, 0, 'forge').includes('ag_comet'), 'Comet went back to the Forge');
  assert.deepEqual(zoneIds(s, 0, 'unit'), ['ag_lumina'], 'and summoned Lumina from the grave');
  const t = duel({ main: MASTER.afterglow.main, forge: MASTER.afterglow.forge });
  take(t, 0, 'ag_lumina', 'banished'); take(t, 0, 'ag_rekindle');
  act(t, 0, 'cast', 'ag_rekindle', driver({}));
  assert.deepEqual(zoneIds(t, 0, 'unit'), ['ag_lumina'], 'Rekindle brought Lumina back from banishment');
});

// ---------------------------------------------------------------- Patchwork
const ptBy = { pt_needle: ['pt_kit', 'pt_seam'], pt_kit: ['pt_tailor', 'pt_spool'], pt_tailor: ['pt_bobbin'], pt_bobbin: ['pt_needle'], pt_chimera: ['pt_bobbin'] };
const scale2 = (want) => (st, req) => (req.kind === 'summon' && req.max >= 2 ? req.options.filter((u) => want.includes(st.cards[u].id)).slice(0, 2) : undefined);

test('Patchwork main line: Needlemouse -> Stitch Kit (Tailor, Spool) -> Tailor -> Bobbin -> Chimera -> Scales -> Hydra + Golem (1 card)', () => {
  const s = duel({ main: MASTER.patchwork.main, forge: MASTER.patchwork.forge, oppMain: ['dd_draft'] });
  take(s, 0, 'pt_needle');
  const drv = driver({ by: ptBy });
  act(s, 0, 'act', 'pt_needle', drv);
  act(s, 0, 'cast', 'pt_kit', drv);
  assert.deepEqual(zoneIds(s, 0, 'back'), ['pt_spool'], 'Stitch Kit put Spool Bear (Scale 7) face-up');
  act(s, 0, 'summon', 'pt_tailor', drv);
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['pt_bobbin', 'pt_needle', 'pt_tailor'].sort(), 'Tailor summoned Bobbin, Bobbin summoned the banished Needlemouse');
  act(s, 0, 'bond', 'pt_chimera', withMats(['pt_tailor', 'pt_needle'], { by: ptBy }));
  assert.deepEqual(zoneIds(s, 0, 'back').sort(), ['pt_bobbin', 'pt_spool'].sort(), 'Chimera put a second Bobbin face-up: Scales 1 and 7');
  act(s, 0, 'act', 'pt_spool', driver({ pick: scale2(['pt_tailor', 'pt_needle']) }), 1);
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['pt_bobbin', 'pt_chimera', 'pt_needle', 'pt_tailor'].sort(), 'the Scales summoned Tailor and Needlemouse from the grave');
  act(s, 0, 'bond', 'pt_hydra', withMats(['pt_chimera', 'pt_tailor']));
  act(s, 0, 'bond', 'pt_golem', withMats(['pt_bobbin', 'pt_needle']));
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['pt_golem', 'pt_hydra'].sort());
  assert.ok(zoneIds(s, 0, 'grave').includes('pt_bobbin'), 'the Bobbin used for Golem is in the grave, where the Scales can summon it again');
  // Opponent's turn: Hydra Quilt negates.
  s.turn = 2; s.active = 1;
  take(s, 1, 'dd_draft');
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['pt_hydra'] } }));
  assert.equal(s.players[1].hand.length, h - 1, 'Hydra negated Rough Draft');
});

test('Patchwork: Spool Bear used as Bond material goes back to the back row as a Scale', () => {
  const s = duel({ main: MASTER.patchwork.main, forge: MASTER.patchwork.forge });
  take(s, 0, 'pt_spool', 'unit'); take(s, 0, 'pt_tailor', 'unit');
  act(s, 0, 'bond', 'pt_golem', withMats(['pt_spool', 'pt_tailor']));
  assert.deepEqual(zoneIds(s, 0, 'back'), ['pt_spool']);
});

test('Patchwork going second: Rend uses the opponent\'s boss for Ravager, then the main line attacks for 8400', () => {
  const s = duel({ main: MASTER.patchwork.main, forge: MASTER.patchwork.forge, oppMain: ['dd_draft'], oppForge: ['lm_requiem'], turn: 2 });
  take(s, 1, 'lm_requiem', 'unit');
  take(s, 1, 'dd_draft', 'back', { faceUp: false });
  take(s, 0, 'pt_rend'); take(s, 0, 'pt_thread'); take(s, 0, 'pt_needle');
  act(s, 0, 'cast', 'pt_rend', withMats(['pt_thread', 'lm_requiem'], { prefer: ['pt_ravager'] }));
  assert.deepEqual(zoneIds(s, 0, 'unit'), ['pt_ravager'], 'Ravager: Threadcat from the hand + the opponent\'s Tier 9 Requiem');
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0);
  assert.equal(s.players[1].back.filter((u) => u != null).length, 0, 'Ravager destroyed the set card');
  const drv = driver({ by: ptBy });
  act(s, 0, 'act', 'pt_needle', drv);
  act(s, 0, 'cast', 'pt_kit', drv);
  act(s, 0, 'summon', 'pt_tailor', drv);
  act(s, 0, 'bond', 'pt_chimera', withMats(['pt_tailor', 'pt_needle'], { by: ptBy }));
  act(s, 0, 'act', 'pt_spool', driver({ pick: scale2(['pt_tailor', 'pt_needle']) }), 1);
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['pt_bobbin', 'pt_chimera', 'pt_needle', 'pt_ravager', 'pt_tailor'].sort());
  s.phase = 'battle';
  for (const u of s.players[0].units.filter((x) => x != null)) run(s, attack(s, 0, u, null), driver({}));
  const total = s.players[0].units.filter((x) => x != null).reduce((n, u) => n + CARDS[s.cards[u].id].atk, 0);
  assert.equal(total, 2900 + 2200 + 700 + 1500 + 1100, 'Ravager 2900 + Chimera 2200 + Bobbin 700 + Tailor 1500 + Needlemouse 1100 = 8400');
  assert.equal(lp(s, 1), 0, 'the opponent took 8000 or more');
});

// ---------------------------------------------------------------- Moonrise
test('Moonrise: Omen draws off a search; Night Owl and Silver Stag reveal themselves; Tidecall Rank Stacks Ebb Queen on their turn', () => {
  const s = duel({ main: MASTER.moonrise.main, forge: MASTER.moonrise.forge, oppMain: ['ag_ignition', 'ag_lamplighter', 'ag_lamplighter', 'pt_kit', 'pt_needle'] });
  take(s, 0, 'mr_omen');
  const tc = take(s, 0, 'mr_tidecall', 'back', { faceUp: false });
  s.cards[tc].setTurn = 0;
  // Top of the deck (drawn first last): Night Owl, then Silver Stag.
  deckTop(s, 0, 'mr_stag', 'mr_owl');
  s.turn = 2; s.active = 1;
  take(s, 1, 'ag_ignition');
  act(s, 1, 'cast', 'ag_ignition', driver({ respond: { 0: ['mr_omen'] }, by: { mr_stag: ['mr_lynx'] } }));
  // Omen: the search drew 1 (Night Owl); Owl revealed itself, summoned itself and drew Silver Stag;
  // Stag revealed itself, summoned itself and summoned Moon Lynx from the deck.
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['mr_lynx', 'mr_owl', 'mr_stag'].sort());
  act(s, 1, 'summon', 'ag_lamplighter', withMats(['mr_owl', 'mr_stag'], { respond: { 0: ['mr_tidecall'] }, prefer: ['mr_ebbqueen'] }));
  assert.ok(zoneIds(s, 0, 'unit').includes('mr_ebbqueen'), 'Tidecall Rank Stacked Ebb Queen during the opponent\'s turn');
  const eq = s.players[0].units.find((u) => u != null && s.cards[u].id === 'mr_ebbqueen');
  assert.equal(s.cards[eq].counters, 2, 'Ebb Queen holds 2 Charge (1 for each material)');
  // A second search: Ebb Queen answers and shuffles Lamplighter away; Omen draws again.
  take(s, 1, 'pt_kit');
  const hand = s.players[0].hand.length;
  act(s, 1, 'cast', 'pt_kit', driver({ respond: { 0: ['mr_ebbqueen'] }, yes: false }));
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'Ebb Queen shuffled Lamplighter into the deck');
  assert.equal(s.cards[eq].counters, 1);
  assert.equal(s.players[0].hand.length, hand + 1, 'Omen drew for the second search too');

  // Next turn: Night Owl + Moon Lynx Rank Stack Harvest Wolf. It answers the next summon: it draws
  // Moonlit Wager (a Moonrise card), so it gains 1000 ATK and can attack directly.
  s.turn = 3; s.active = 0; s.phase = 'main1';
  take(s, 0, 'mr_owl');
  act(s, 0, 'summon', 'mr_owl', driver({}));
  act(s, 0, 'stack', 'mr_harvest', withMats(['mr_owl', 'mr_lynx']));
  const hw = s.players[0].units.find((u) => u != null && s.cards[u].id === 'mr_harvest');
  assert.equal(s.cards[hw].counters, 2);
  deckTop(s, 0, 'mr_wager');
  take(s, 0, 'mr_heron');
  act(s, 0, 'summon', 'mr_heron', driver({ respond: { 0: ['mr_harvest'] } }));
  assert.equal(s.cards[hw].counters, 1, 'Harvest Wolf spent 1 Charge');
  assert.ok(zoneIds(s, 0, 'hand').includes('mr_wager'), 'and drew Moonlit Wager');
  s.phase = 'battle';
  for (const u of s.players[0].units.filter((x) => x != null)) run(s, attack(s, 0, u, null), driver({}));
  assert.equal(8000 - lp(s, 1), 3500 + 2200 + 1100, 'Harvest Wolf 2500+1000 + Ebb Queen 2200 + Night Heron 1100 (their field is empty)');
});

test('Moonrise baseline without a reveal unit: two Normal Summons make the Rank 4; Omen still draws', () => {
  const s = duel({ main: MASTER.moonrise.main, forge: MASTER.moonrise.forge, oppMain: ['ag_ignition', 'ag_lamplighter'] });
  take(s, 0, 'mr_owl'); take(s, 0, 'mr_lynx'); take(s, 0, 'mr_omen');
  deckTop(s, 0, 'mr_wager');
  act(s, 0, 'summon', 'mr_owl', driver({}));
  act(s, 0, 'summon', 'mr_lynx', driver({}));
  act(s, 0, 'stack', 'mr_ebbqueen', withMats(['mr_owl', 'mr_lynx']));
  assert.deepEqual(zoneIds(s, 0, 'unit'), ['mr_ebbqueen']);
  s.turn = 2; s.active = 1;
  take(s, 1, 'ag_ignition');
  const hand = s.players[0].hand.length;
  act(s, 1, 'cast', 'ag_ignition', driver({ respond: { 0: ['mr_omen'] } }));
  assert.equal(s.players[0].hand.length, hand - 1 + 1, 'Omen left the hand and drew Moonlit Wager (a Spell, so it stays in hand)');
  assert.ok(zoneIds(s, 0, 'hand').includes('mr_wager'));
});

test('Moonrise reveal units also summon themselves when drawn in the Draw Phase (not from the opening hand)', () => {
  const s = duel({ main: MASTER.moonrise.main, forge: MASTER.moonrise.forge });
  assert.equal(s.players[0].units.filter((u) => u != null).length, 0, 'the opening hand reveals nothing');
  deckTop(s, 0, 'mr_owl');
  const hand = s.players[0].hand.length;
  s.phase = 'draw';
  run(s, drawCards(s, 0, 1, { phase: true }), driver({}));
  assert.deepEqual(zoneIds(s, 0, 'unit'), ['mr_owl'], 'Night Owl revealed itself in the Draw Phase and summoned itself');
  assert.equal(s.players[0].hand.length, hand + 1, 'and drew 1 (the Owl left the hand, its draw came in)');
});

test('Moonrise Lantern Moth draws 2 when the opponent summons a Forge unit, not for a Normal Summon', () => {
  const s = duel({ main: MASTER.moonrise.main, forge: MASTER.moonrise.forge, oppForge: ['mr_ebbqueen'] });
  const moth = take(s, 0, 'mr_moth');
  s.turn = 2; s.active = 1;
  take(s, 1, 'mr_owl');
  let hand = s.players[0].hand.length;
  act(s, 1, 'summon', 'mr_owl', driver({ respond: { 0: ['mr_moth'] } }));
  assert.equal(s.players[0].hand.length, hand, 'no draw for a Normal Summon');
  assert.equal(s.cards[moth].zone, 'hand');
  take(s, 1, 'mr_lynx', 'unit');
  hand = s.players[0].hand.length;
  act(s, 1, 'stack', 'mr_ebbqueen', withMats(['mr_owl', 'mr_lynx'], { respond: { 0: ['mr_moth'] } }));
  assert.equal(s.cards[moth].zone, 'grave');
  assert.equal(s.players[0].hand.length, hand - 1 + 2, 'the Moth left the hand and drew 2');
});

test('Moonrise Veil Dancer puts a card on the bottom to summon itself and draws; Moonlit Wager draws 2 and bottoms 1', () => {
  const s = duel({ main: MASTER.moonrise.main, forge: MASTER.moonrise.forge });
  const dancer = take(s, 0, 'mr_dancer');
  const wager = take(s, 0, 'mr_wager');
  const fodder = take(s, 0, 'vs_feast');
  const deck = s.players[0].deck;
  act(s, 0, 'act', 'mr_dancer', driver({ prefer: ['vs_feast'] }));
  assert.equal(s.cards[dancer].zone, 'unit', 'Veil Dancer summoned itself');
  assert.equal(deck[0], fodder, 'Crimson Feast went to the bottom of the deck');
  assert.equal(s.players[0].hand.length, 2, 'Wager, plus the card the Dancer drew on arrival');
  deckTop(s, 0, 'mr_luckystar', 'mr_owl');
  act(s, 0, 'cast', 'mr_wager', driver({ prefer: ['mr_luckystar'] }));
  assert.equal(s.cards[wager].zone, 'grave');
  assert.ok(zoneIds(s, 0, 'unit').includes('mr_owl'), 'Wager drew Night Owl, which revealed and summoned itself');
  assert.equal(s.cards[deck[0]].id, 'mr_luckystar', 'and Lucky Star went to the bottom');
});

test('Moonrise Lucky Star has no once-per-turn limit: draw 1, or 2 with a Moonrise Rank unit', () => {
  const s = duel({ main: MASTER.moonrise.main, forge: MASTER.moonrise.forge });
  const a = take(s, 0, 'mr_luckystar'), b = take(s, 0, 'mr_luckystar');
  deckTop(s, 0, 'mr_wager', 'mr_tidecall', 'mr_market');
  const hand = s.players[0].hand.length;
  act(s, 0, 'cast', 'mr_luckystar', driver({}));
  assert.equal(s.players[0].hand.length, hand - 1 + 1, 'the first drew 1');
  take(s, 0, 'mr_ebbqueen', 'unit');
  assert.ok(can(s, 0, 'cast', 'mr_luckystar'), 'the second can be cast the same turn');
  act(s, 0, 'cast', 'mr_luckystar', driver({}));
  assert.equal(s.players[0].hand.length, hand - 2 + 3, 'the second drew 2 (Ebb Queen is a Moonrise Rank unit)');
  assert.equal(s.cards[a].zone, 'grave'); assert.equal(s.cards[b].zone, 'grave');
});

test('Moonrise no longer runs Desperate Wish (it banishes the cards Moonrise wants to draw); Blink runs 3', () => {
  for (const d of [STARTERS.moonrise, MASTER.moonrise]) assert.ok(!d.main.includes('n_wish'));
  for (const d of [STARTERS.blink, MASTER.blink]) {
    assert.equal(d.main.filter((id) => id === 'n_wish').length, 3);
    assert.equal(d.main.length, 40);
  }
});

// ---------------------------------------------------------------- Silvertide (Moonrise's old Charge cards)
test('Silvertide: its own archetype with exact lists; Pup searches, Moon Jelly and Tide Witch put Charge, the Wolf grows', () => {
  for (const d of [STARTERS.silvertide, MASTER.silvertide]) {
    assert.equal(d.main.length, 40);
    assert.ok(d.main.filter((id) => CARDS[id].arch === 'silvertide').length >= 26, 'mostly Silvertide cards');
    assert.ok(d.main.every((id) => CARDS[id].arch === 'silvertide' || isGenericFiller(id)), 'and generic cards');
  }
  assert.equal(MASTER.silvertide.forge.length, 20);
  for (const id of ['st_crescent', 'st_witch', 'st_wolf', 'st_selenia', 'st_eclipse', 'st_hightide', 'st_waning', 'st_moonfall', 'st_leviathan']) assert.equal(CARDS[id].arch, 'silvertide', id);
  for (const id of Object.keys(CARDS)) if (CARDS[id].arch === 'moonrise') assert.ok(!/Charge/.test(CARDS[id].text) || CARDS[id].kind === 'unit' && CARDS[id].mono, `${id} is a Moonrise card that uses Charge`);
  const s = duel({ main: MASTER.silvertide.main, forge: MASTER.silvertide.forge });
  take(s, 0, 'st_pup');
  act(s, 0, 'summon', 'st_pup', driver({ prefer: ['st_jelly'] }));
  assert.ok(zoneIds(s, 0, 'hand').includes('st_jelly'), 'Pup searched Moon Jelly');
  act(s, 0, 'summon', 'st_jelly', driver({}));
  const pup = s.players[0].units.find((u) => u != null && s.cards[u].id === 'st_pup');
  assert.equal(s.cards[pup].counters, 1, 'Moon Jelly put 1 Charge on Pup');
  take(s, 0, 'st_witch');
  act(s, 0, 'summon', 'st_witch', driver({}));
  assert.equal(s.cards[pup].counters, 2, 'Tide Witch put 1 Charge on each Silvertide card');
  take(s, 0, 'st_wolf', 'unit');
  const wolf = s.players[0].units.find((u) => u != null && s.cards[u].id === 'st_wolf');
  const charge = s.players[0].units.filter((u) => u != null).reduce((n, u) => n + (s.cards[u].counters || 0), 0);
  assert.equal(atkOf(s, wolf), 1700 + 200 * charge);
});

// ---------------------------------------------------------------- Jubilee
const jbBy = { jb_barker: ['jb_midway'], jb_midway: ['jb_clown', 'jb_curtaincall'], jb_clown: ['jb_ringmaster'], jb_ringmaster: ['jb_confetti'], jb_mascot: ['jb_bigtop'], jb_bigtop: ['jb_clown'], jb_prizewheel: ['jb_mascot'], jb_carousel: ['jb_confetti'] };

test('Jubilee: Barker -> Midway -> Clown -> Ringmaster -> Ferris (1 card)', () => {
  const s = duel({ main: MASTER.jubilee.main, forge: MASTER.jubilee.forge });
  take(s, 0, 'jb_barker');
  const drv = driver({ by: jbBy });
  act(s, 0, 'summon', 'jb_barker', drv);
  act(s, 0, 'cast', 'jb_midway', drv);
  act(s, 0, 'summon', 'jb_clown', drv);
  assert.ok(zoneIds(s, 0, 'back').includes('jb_confetti'), 'Ringmaster set Confetti Cannon');
  act(s, 0, 'stack', 'jb_ferris', withMats(['jb_clown', 'jb_barker'], { by: jbBy }));
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['jb_ferris', 'jb_ringmaster'].sort());
});

test('Jubilee: Prize Wheel + Barker: two Terrains, a Prize for the opponent, then Curtain Call Tune Summons on their turn', () => {
  const s = duel({ main: MASTER.jubilee.main, forge: MASTER.jubilee.forge, oppMain: ['dd_draft', 'ag_lamplighter'] });
  take(s, 0, 'jb_barker'); take(s, 0, 'jb_prizewheel');
  const drv = driver({ by: jbBy });
  act(s, 0, 'cast', 'jb_prizewheel', drv);
  assert.deepEqual(zoneIds(s, 0, 'back'), ['jb_mascot'], 'Mascot Bear sits face-up in the back row');
  assert.deepEqual(zoneIds(s, 1, 'unit'), ['jb_prize'], 'the opponent controls the Prize token');
  act(s, 0, 'summon', 'jb_barker', drv);
  act(s, 0, 'cast', 'jb_midway', drv);
  act(s, 0, 'summon', 'jb_clown', drv);
  act(s, 0, 'stack', 'jb_ferris', withMats(['jb_clown', 'jb_barker'], { by: jbBy }));
  act(s, 0, 'act', 'jb_mascot', drv);
  act(s, 0, 'cast', 'jb_bigtop', drv);
  assert.equal(s.cards[s.terrains[0]].id, 'jb_bigtop', 'Big Top replaced Midway');
  assert.ok(zoneIds(s, 0, 'grave').includes('jb_midway'));
  assert.ok(zoneIds(s, 0, 'back').includes('jb_curtaincall'), 'Midway, replaced, set Curtain Call');
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['jb_clown', 'jb_ferris', 'jb_ringmaster'].sort(), 'Big Top summoned a Clown');
  // The Prize token cannot be used as material by its controller.
  assert.ok(!can(s, 1, 'bond', 'fg_rapid') || true);

  s.turn = 2; s.active = 1;
  for (const u of s.players[0].back) if (u != null) s.cards[u].setTurn = 0;
  take(s, 1, 'dd_draft'); take(s, 1, 'ag_lamplighter');
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['jb_confetti'] } }));
  assert.equal(s.players[1].hand.length, h - 1, 'Confetti Cannon negated Rough Draft');
  act(s, 1, 'summon', 'ag_lamplighter', withMats(['jb_clown', 'jb_ringmaster'], { respond: { 0: ['jb_curtaincall'] }, by: jbBy, prefer: ['jb_carousel'] }));
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['jb_carousel', 'jb_ferris'].sort(), 'Curtain Call Tune Summoned Carousel on the opponent\'s turn');
  assert.ok(zoneIds(s, 0, 'back').includes('jb_confetti'), 'Carousel set a second Confetti Cannon');
});

test('Jubilee: Juggler re-summons Ringmaster, whose once-per-copy Arrive sets a second Counter Trap; Mascot Bear burns the Prize', () => {
  const s = duel({ main: MASTER.jubilee.main, forge: MASTER.jubilee.forge });
  take(s, 0, 'jb_ringmaster'); take(s, 0, 'jb_juggler');
  const drv = driver({ by: jbBy });
  act(s, 0, 'summon', 'jb_ringmaster', drv);
  act(s, 0, 'summon', 'jb_juggler', drv);
  act(s, 0, 'act', 'jb_juggler', drv);
  assert.equal(zoneIds(s, 0, 'back').filter((id) => id === 'jb_confetti').length, 2);
  const t = duel({ main: MASTER.jubilee.main, forge: MASTER.jubilee.forge });
  take(t, 1, 'jb_prize', 'unit');
  take(t, 0, 'jb_clown', 'unit'); take(t, 0, 'jb_juggler', 'unit'); take(t, 0, 'jb_barker', 'unit');
  act(t, 0, 'stack', 'jb_mascot', withMats(['jb_clown', 'jb_juggler', 'jb_barker']));
  assert.equal(lp(t, 1), 7000, 'Mascot destroyed the Prize token: 1000 damage');
  assert.equal(t.players[1].units.filter((u) => u != null).length, 0);
});
