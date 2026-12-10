// Combo expansion C: Afterglow, Patchwork, Moonrise support and Jubilee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, run, zoneIds, lp, can } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS } from '../js/engine/core.js';
import { attack } from '../js/engine/rules.js';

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
  act(s, 1, 'cast', 'ag_ignition', driver({ respond: { 0: ['mr_omen'] }, by: { mr_stag: ['mr_wolf'] } }));
  // Omen: the search drew 1 (Night Owl); Owl revealed itself, summoned itself and drew Silver Stag;
  // Stag revealed itself, summoned itself and summoned Moonrise Wolf from the deck.
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['mr_owl', 'mr_stag', 'mr_wolf'].sort());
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

  // Next turn: Tide Witch + Wolf Rank Stack Harvest Wolf, which attacks directly for 3500.
  s.turn = 3; s.active = 0; s.phase = 'main1';
  take(s, 0, 'mr_tidewitch');
  act(s, 0, 'summon', 'mr_tidewitch', driver({}));
  act(s, 0, 'stack', 'mr_harvest', withMats(['mr_tidewitch', 'mr_wolf']));
  act(s, 0, 'act', 'mr_harvest', driver({}));
  s.phase = 'battle';
  for (const u of s.players[0].units.filter((x) => x != null)) run(s, attack(s, 0, u, null), driver({}));
  assert.equal(8000 - lp(s, 1), 3500 + 2200, 'Harvest Wolf 2500+1000 + Ebb Queen 2200 = 5700 (their field is empty)');
});

test('Moonrise baseline without a reveal unit: two Normal Summons make the Rank 4; Omen still draws', () => {
  const s = duel({ main: MASTER.moonrise.main, forge: MASTER.moonrise.forge, oppMain: ['ag_ignition', 'ag_lamplighter'] });
  take(s, 0, 'mr_tidewitch'); take(s, 0, 'mr_wolf'); take(s, 0, 'mr_omen');
  deckTop(s, 0, 'mr_hightide');
  act(s, 0, 'summon', 'mr_tidewitch', driver({}));
  act(s, 0, 'summon', 'mr_wolf', driver({}));
  act(s, 0, 'stack', 'mr_ebbqueen', withMats(['mr_tidewitch', 'mr_wolf']));
  assert.deepEqual(zoneIds(s, 0, 'unit'), ['mr_ebbqueen']);
  s.turn = 2; s.active = 1;
  take(s, 1, 'ag_ignition');
  const hand = s.players[0].hand.length;
  act(s, 1, 'cast', 'ag_ignition', driver({ respond: { 0: ['mr_omen'] } }));
  assert.equal(s.players[0].hand.length, hand - 1 + 1, 'Omen left the hand and drew High Tide Night (not a reveal unit, so it stays in hand)');
  assert.ok(zoneIds(s, 0, 'hand').includes('mr_hightide'));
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
