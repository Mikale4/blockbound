// Combo expansion B: Lament, Riftbound and Doodle support.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, run, zoneIds, lp } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS, openCount } from '../js/engine/core.js';
import { attack, toGrave } from '../js/engine/rules.js';

test('Lament, Riftbound and Doodle have exact 40-card Starter and Champion lists', () => {
  for (const a of ['lament', 'riftbound', 'doodle']) {
    assert.equal(STARTERS[a].main.length, 40, a);
    assert.equal(MASTER[a].main.length, 40, a);
    assert.ok(MASTER[a].main.filter((id) => CARDS[id].arch === a).length >= 26, a);
  }
  const lm = MASTER.lament.main;
  const count = (f) => lm.filter((id) => f(CARDS[id])).length;
  assert.ok(count((d) => /Bond Summon 1 Lament Forge unit/.test(d.text)) >= 6, 'Lament: 6+ Bond triggers');
  assert.ok(['lm_shellcaller', 'lm_dirge', 'lm_grotto', 'lm_tablet', 'lm_reino'].reduce((n, id) => n + lm.filter((x) => x === id).length, 0) >= 9, 'Lament: 9+ starters');
});

// ---------------------------------------------------------------- Lament
const lamentDriver = (extra = {}) => driver({
  prefer: ['lm_requiem', 'lm_coralheart'],
  yes: (s, req) => !(req.source != null && s.cards[req.source] && s.cards[req.source].id === 'lm_mourner'),
  by: { lm_shellcaller: ['lm_siren'], lm_siren: ['lm_coralheart'], lm_coralheart: ['lm_lullaby', 'lm_dolor'], lm_dolor: ['lm_requiem'], lm_mourner: ['lm_requiem'], lm_dirge: ['lm_grotto'], lm_grotto: ['lm_mourner', 'lm_dolor'] },
  ...extra,
});

test('Lament: Shellcaller -> Sirenling -> Coral-Heart (Lullaby, Dolorine) -> Requiem; Grotto loads Mourner', () => {
  const s = duel({ main: MASTER.lament.main, forge: MASTER.lament.forge, oppMain: ['dd_draft'] });
  take(s, 0, 'lm_shellcaller'); take(s, 0, 'lm_dirge');
  const deck0 = s.players[0].deck.length;
  const drv = lamentDriver();
  act(s, 0, 'summon', 'lm_shellcaller', drv);
  // Sirenling's trigger made Coral-Heart from itself + Shellcaller; Coral-Heart searched Lullaby and
  // sent Dolorine; Dolorine's trigger made Requiem from itself + Coral-Heart.
  assert.deepEqual(zoneIds(s, 0, 'unit'), ['lm_requiem']);
  assert.ok(zoneIds(s, 0, 'hand').includes('lm_lullaby'));
  assert.equal(s.players[0].grave.length, 0, 'every material went back into the deck');
  assert.ok(zoneIds(s, 0, 'forge').filter((id) => id === 'lm_coralheart').length === 3, 'Coral-Heart went back to the Forge');
  assert.equal(s.players[0].deck.length, deck0 - 1 + 2 - 1, 'Sirenling, Shellcaller and Dolorine are back in the deck; Lullaby left it');
  act(s, 0, 'cast', 'lm_dirge', drv);
  act(s, 0, 'cast', 'lm_grotto', drv);
  act(s, 0, 'act', 'lm_grotto', drv);
  assert.deepEqual(zoneIds(s, 0, 'grave').filter((id) => id === 'lm_mourner'), ['lm_mourner'], 'Grotto sent Mourner (its trigger was declined)');
  act(s, 0, 'setBack', 'lm_lullaby', drv);

  // The opponent's turn: Rough Draft is answered by Requiem, which shuffles Mourner back in.
  s.turn = 2; s.active = 1;
  take(s, 1, 'dd_draft');
  const hand1 = s.players[1].hand.length;
  const fuel = s.players[0].grave.filter((u) => CARDS[s.cards[u].id].arch === 'lament').length;
  act(s, 1, 'cast', 'dd_draft', lamentDriver({ respond: { 0: ['lm_requiem'] }, by: { lm_requiem: ['lm_dirge', 'lm_mourner'] } }));
  assert.equal(s.players[1].hand.length, hand1 - 1, 'Rough Draft was negated (no draws)');
  assert.equal(s.players[0].grave.filter((u) => CARDS[s.cards[u].id].arch === 'lament').length, fuel - 1, 'Requiem shuffled 1 Lament card from the grave into the deck');
});

test('Lament: Lullaby on the opponent\'s turn sends Sirenling, whose trigger makes Maelstrom from the grave', () => {
  const s = duel({ main: MASTER.lament.main, forge: MASTER.lament.forge, oppMain: ['lm_dolor'] });
  take(s, 0, 'lm_mourner', 'grave');
  take(s, 0, 'lm_lullaby', 'back', { faceUp: false });
  s.cards[s.players[0].back.find((u) => u != null)].setTurn = 0;
  s.turn = 2; s.active = 1;
  take(s, 1, 'n_squire', 'unit'); take(s, 1, 'n_squire', 'unit');
  take(s, 1, 'lm_dolor');
  act(s, 1, 'summon', 'lm_dolor', lamentDriver({ respond: { 0: ['lm_lullaby'] }, by: { lm_lullaby: ['lm_siren'], lm_siren: ['lm_maelstrom'] },
    pick: (st, req) => (req.source != null && st.cards[req.source].id === 'lm_maelstrom' && req.kind === 'pick' ? req.options.slice(0, 2) : undefined) }));
  assert.ok(zoneIds(s, 0, 'unit').includes('lm_maelstrom'), 'Sirenling + Mourner (grave) made Maelstrom on the opponent\'s turn');
  assert.ok(s.players[1].units.filter((u) => u != null).length <= 1, 'Maelstrom shuffled up to 2 of their cards away');
});

test('Lament fallback: if Coral-Heart is stopped, Grotto sends Dolorine and Requiem still arrives', () => {
  const s = duel({ main: MASTER.lament.main, forge: MASTER.lament.forge, oppMain: ['ht_bell'] });
  take(s, 0, 'lm_shellcaller'); take(s, 0, 'lm_dirge'); take(s, 1, 'ht_bell');
  const drv = lamentDriver({ respond: { 1: ['ht_bell'] }, by: { lm_shellcaller: ['lm_siren'], lm_siren: ['lm_coralheart'], lm_dirge: ['lm_grotto'], lm_grotto: ['lm_dolor'], lm_dolor: ['lm_requiem'] } });
  act(s, 0, 'summon', 'lm_shellcaller', drv);
  assert.ok(zoneIds(s, 0, 'grave').includes('lm_coralheart'), 'Silence Bell destroyed Coral-Heart before its Arrive');
  assert.ok(!zoneIds(s, 0, 'hand').includes('lm_lullaby'));
  act(s, 0, 'cast', 'lm_dirge', drv);
  act(s, 0, 'cast', 'lm_grotto', drv);
  act(s, 0, 'act', 'lm_grotto', drv);
  assert.ok(zoneIds(s, 0, 'unit').includes('lm_requiem'), 'Dolorine + Coral-Heart from the grave made Requiem');
});

// ---------------------------------------------------------------- Riftbound
test('Riftbound: Vigil + Rift Breach makes Rift Warden and Void Reaver with 3 locked zones by the opponent\'s turn', () => {
  const s = duel({ main: MASTER.riftbound.main, forge: MASTER.riftbound.forge, oppMain: ['dd_draft'], oppForge: ['dd_fusion', 'lm_requiem'] });
  take(s, 0, 'rf_vigil'); take(s, 0, 'rf_breach');
  const drv = driver({ prefer: ['rf_strider', 'rf_vigil'], by: { rf_warden: ['rf_vigil'] } });
  act(s, 0, 'act', 'rf_vigil', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('rf_strider'), 'Vigil found Strider');
  act(s, 0, 'act', 'rf_strider', drv);
  assert.equal(s.players[1].banished.filter((u) => s.cards[u].flags.fd).length, 1, 'Strider banished their top card face-down');
  act(s, 0, 'stack', 'rf_warden', driver({ prefer: ['rf_vigil', 'rf_strider'] }));
  const warden = s.players[0].units.find((u) => u != null && s.cards[u].id === 'rf_warden');
  assert.equal(s.cards[warden].counters, 2);
  act(s, 0, 'act', 'rf_warden', drv);
  assert.ok(zoneIds(s, 0, 'unit').includes('rf_vigil'), 'Warden brought Vigil back from the grave');
  act(s, 0, 'cast', 'rf_breach', drv);
  assert.equal(s.zoneLocks.filter((l) => l.p === 1).length, 1, 'Strider #2: lock 1');
  act(s, 0, 'stack', 'rf_reaver', driver({ prefer: ['rf_vigil', 'rf_strider'] }));
  assert.equal(s.players[1].forge.length, 1, 'Reaver banished a card from their Forge face-down');
  assert.equal(s.zoneLocks.filter((l) => l.p === 1).length, 2, 'Reaver: lock 2');

  s.turn = 2; s.active = 1;
  take(s, 1, 'dd_draft');
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['rf_reaver'] } }));
  assert.equal(s.zoneLocks.filter((l) => l.p === 1).length, 3, 'Reaver\'s Quick on their turn: lock 3');
  assert.equal(openCount(s, 1, 'unit'), 2, 'they have 2 usable unit zones');
  assert.ok(s.zoneLocks.every((l) => l.until >= 2), 'the locks last into the opponent\'s turn');
});

test('Riftbound: Void Sovereign banishes the opponent\'s cards instead of sending them to the grave', () => {
  const s = duel({ main: MASTER.riftbound.main, forge: MASTER.riftbound.forge, oppMain: ['dd_draft'] });
  take(s, 0, 'rf_vigil', 'unit'); take(s, 0, 'rf_strider', 'unit');
  act(s, 0, 'stack', 'rf_sovereign', driver({ prefer: ['rf_vigil', 'rf_strider'] }));
  s.turn = 2; s.active = 1;
  take(s, 1, 'dd_draft');
  act(s, 1, 'cast', 'dd_draft', driver({}));
  assert.equal(s.players[1].grave.length, 0, 'their Rough Draft and discard were banished');
  assert.ok(s.players[1].banished.length >= 2);
});

// ---------------------------------------------------------------- Doodle
test('Doodle: Studio A finds Stagehand, which swaps in Studio B; Prop Master twice with Eraser; Toon Chimera', () => {
  const s = duel({ main: MASTER.doodle.main, forge: MASTER.doodle.forge, oppMain: ['dd_draft'] });
  const a = take(s, 0, 'dd_studio'); take(s, 0, 'dd_eraser');
  const drv = driver({ prefer: ['dd_stagehand', 'dd_gag'], by: { dd_eraser: ['dd_propmaster'], dd_fusion: ['dd_stagehand', 'dd_eraser'] } });
  act(s, 0, 'cast', 'dd_studio', drv);
  act(s, 0, 'act', 'dd_studio', drv, 2);
  act(s, 0, 'summon', 'dd_stagehand', drv);
  assert.equal(s.cards[a].zone, 'grave', 'Studio A went to the grave');
  const b = s.terrains[0];
  assert.ok(b !== a && s.cards[b].id === 'dd_studio', 'Studio B came from the deck');
  act(s, 0, 'act', 'dd_studio', driver({ prefer: ['dd_propmaster'] }), 2);
  assert.ok(zoneIds(s, 0, 'hand').includes('dd_propmaster'), 'the new copy could search this turn');
  act(s, 0, 'summon', 'dd_propmaster', drv);
  act(s, 0, 'summon', 'dd_eraser', drv);
  act(s, 0, 'act', 'dd_eraser', drv);
  assert.equal(zoneIds(s, 0, 'hand').filter((id) => id === 'dd_gag').length, 2, 'Prop Master searched twice');
  act(s, 0, 'bond', 'dd_fusion', drv);
  act(s, 0, 'act', 'dd_studio', driver({ prefer: ['dd_fusion'] }), 3);
  assert.equal(lp(s, 0), 7500);
  act(s, 0, 'setBack', 'dd_gag', drv); act(s, 0, 'setBack', 'dd_gag', drv);
  assert.deepEqual(zoneIds(s, 0, 'unit').sort(), ['dd_fusion', 'dd_propmaster']);
  for (const u of s.players[0].back) if (u != null) s.cards[u].setTurn = 0;

  // Their turn: Gag Reel negates and destroys their Spell.
  s.turn = 2; s.active = 1;
  take(s, 1, 'dd_draft');
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['dd_gag'] } }));
  assert.equal(s.players[1].hand.length, h - 1, 'Gag Reel negated Rough Draft');

  // Next turn: Studio B searches again, Stagehand swaps in Studio C, which finds Grand Finale.
  s.turn = 3; s.active = 0;
  for (const u of s.players[0].units) if (u != null) s.cards[u].attacks = 0;
  act(s, 0, 'act', 'dd_studio', driver({ prefer: ['dd_stagehand'] }), 2);
  act(s, 0, 'summon', 'dd_stagehand', drv);
  act(s, 0, 'act', 'dd_studio', driver({ prefer: ['dd_finale'] }), 2);
  act(s, 0, 'summon', 'dd_finale', driver({ prefer: ['dd_stagehand'] }));
  s.phase = 'battle';
  for (const u of s.players[0].units.filter((x) => x != null)) run(s, attack(s, 0, u, null), driver({}));
  assert.equal(8000 - lp(s, 1), 1600 + 2800 + 3500, 'Prop Master 1600 + Toon Chimera 2800 + Grand Finale 2500+1000 = 7900');
});

test('Doodle: Grand Finale cannot attack while no Doodle World is in play', () => {
  const s = duel({ main: MASTER.doodle.main, forge: MASTER.doodle.forge });
  take(s, 0, 'dd_studio');
  act(s, 0, 'cast', 'dd_studio', driver({}));
  take(s, 0, 'dd_propmaster', 'unit');
  const f = take(s, 0, 'dd_finale');
  act(s, 0, 'summon', 'dd_finale', driver({ prefer: ['dd_propmaster'] }));
  s.turn = 3;
  s.phase = 'battle';
  run(s, toGrave(s, [s.terrains[0]]), driver({}));
  assert.equal(s.terrains[0], null);
  assert.equal(s.cards[f].zone, 'unit');
  run(s, attack(s, 0, f, null), driver({}));
  assert.equal(lp(s, 1), 8000, 'no attack without a World');
});
