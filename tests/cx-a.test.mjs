// Combo expansion A: Feintblade, Eclipse, Crimson Mint (first-turn kill) and Sealed One.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, run, zoneIds, lp, expand, can, idOf } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS } from '../js/engine/core.js';
import { mainActions, doAction } from '../js/engine/rules.js';

test('the new decks have exact 40-card Starter and Champion lists', () => {
  for (const a of ['feint', 'eclipse', 'mint', 'sealed']) {
    assert.equal(STARTERS[a].main.length, 40, a);
    assert.equal(MASTER[a].main.length, 40, a);
    assert.ok(MASTER[a].main.filter((id) => CARDS[id].arch === a || CARDS[id].piece).length >= 20, a);
  }
});

// ---------------------------------------------------------------- Feintblade
test('Feintblade: Novice -> Lunger -> Parrier sets Counter-Thrust; Valcor and Duel Captain; Squire finds En Garde', () => {
  const s = duel({ main: MASTER.feint.main, forge: MASTER.feint.forge });
  take(s, 0, 'fb_novice'); take(s, 0, 'fb_squire');
  const drv = driver({ prefer: ['fb_lunge', 'fb_parry', 'fb_counter', 'fb_garde', 'fb_salle', 'fb_novice', 'fb_squire'] });
  act(s, 0, 'summon', 'fb_novice', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('fb_lunge'), 'Novice found Lunger');
  act(s, 0, 'act', 'fb_lunge', drv);
  assert.ok(zoneIds(s, 0, 'unit').includes('fb_parry'), 'Lunger summoned Parrier from the deck');
  assert.ok(zoneIds(s, 0, 'back').includes('fb_counter'), 'Parrier set Counter-Thrust');
  // Valcor: Novice (4) + Lunger (4) = 8.
  act(s, 0, 'stack', 'fb_valcor', driver({ prefer: ['fb_novice', 'fb_lunge'] }));
  assert.ok(zoneIds(s, 0, 'unit').includes('fb_valcor'));
  act(s, 0, 'summon', 'fb_squire', drv);
  act(s, 0, 'bond', 'fb_captain', driver({ prefer: ['fb_parry', 'fb_squire'], by: { fb_squire: ['fb_garde'], fb_captain: ['fb_salle'] } }));
  assert.ok(zoneIds(s, 0, 'unit').includes('fb_captain'));
  assert.ok(zoneIds(s, 0, 'hand').includes('fb_garde'), 'Squire fell and found En Garde');
  assert.ok(zoneIds(s, 0, 'hand').includes('fb_salle'), 'Duel Captain found the Salle');
});

test('Feintblade: a Flash on your turn sets off Riposte from the hand, field and grave', () => {
  const s = duel({ main: MASTER.feint.main, forge: MASTER.feint.forge, oppMain: ['ht_ogre'] });
  take(s, 0, 'fb_parry', 'grave');
  take(s, 0, 'fb_novice'); const second = take(s, 0, 'fb_novice'); take(s, 0, 'fb_riposter');
  take(s, 1, 'ht_ogre');
  const hand0 = s.players[0].hand.length;
  // The opponent answers Novice's Arrive with Snowball Ogre (destroy the card): Ripostes follow.
  const drv = driver({ prefer: ['fb_lunge', 'ht_ogre'], respond: { 1: ['ht_ogre'] } });
  act(s, 0, 'summon', 'fb_novice', drv);
  assert.equal(s.cards[second].zone, 'unit', 'the second Novice summoned itself from the hand');
  assert.ok(zoneIds(s, 0, 'unit').includes('fb_riposter'), 'Riposter summoned itself');
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0);
  assert.ok(s.players[0].hand.length >= hand0 - 2, 'Parrier in the grave drew a card');
});

// ---------------------------------------------------------------- Eclipse
test('Eclipse: Acolyte banishes Herald, Herald summons from the deck; against a Forge unit the Forge is banished instead', () => {
  const s = duel({ main: MASTER.eclipse.main, forge: MASTER.eclipse.forge });
  take(s, 0, 'ec_acolyte');
  const drv = driver({ prefer: ['ec_herald'], by: { ec_herald: ['ec_corona'] } });
  act(s, 0, 'summon', 'ec_acolyte', drv);
  assert.ok(zoneIds(s, 0, 'banished').includes('ec_herald'));
  assert.ok(zoneIds(s, 0, 'unit').includes('ec_corona'), 'Herald\'s Eclipse summoned Corona Dancer from the deck');
  // Corona: banish Shadowfall from the hand; summon Herald back from the banished cards.
  take(s, 0, 'ec_shadowfall');
  act(s, 0, 'act', 'ec_corona', driver({ prefer: ['ec_shadowfall', 'ec_herald'] }));
  assert.ok(zoneIds(s, 0, 'unit').includes('ec_herald'), 'Herald came back from banishment');

  const t = duel({ main: MASTER.eclipse.main, forge: MASTER.eclipse.forge, oppForge: ['fb_captain', 'cm_tycoon'] });
  take(t, 1, 'fb_captain', 'unit');
  take(t, 0, 'ec_acolyte');
  const forgeBefore = t.players[1].forge.length;
  act(t, 0, 'summon', 'ec_acolyte', driver({ prefer: ['ec_herald'] }));
  assert.equal(t.players[1].forge.length, forgeBefore - 1, 'Herald\'s Eclipse banished a card from the opponent\'s Forge');
  assert.ok(!zoneIds(t, 0, 'unit').includes('ec_corona'), 'and did not summon');
});

// ---------------------------------------------------------------- Crimson Mint
test('Crimson Mint: the exact opening hand deals 8400 before the opponent\'s first turn', () => {
  const s = duel({ main: MASTER.mint.main, forge: MASTER.mint.forge });
  for (const id of ['cm_mintmaster', 'cm_furnace', 'cm_ledger', 'cm_apprentice', 'cm_hush']) take(s, 0, id);
  const drv = driver({ prefer: ['cm_sovereign', 'cm_ingot'] });
  const log = [];
  const note = (what) => log.push(`${what}: my LP ${lp(s, 0)}, their LP ${lp(s, 1)} (dealt ${8000 - lp(s, 1)})`);
  act(s, 0, 'summon', 'cm_mintmaster', drv);
  act(s, 0, 'cast', 'cm_furnace', drv);
  const steps = [];
  for (let i = 0; i < 5 && s.winner == null; i++) {
    act(s, 0, 'act', 'cm_mintmaster', drv);
    const m = s.players[0].units.find((u) => u != null && s.cards[u].flags.minted);
    note(`pay 1000, mint ${CARDS[s.cards[m].id].name}`);
    steps.push(s.cards[m].id);
    act(s, 0, 'act', 'cm_furnace', drv);
    note('Furnace');
  }
  assert.deepEqual(steps, ['cm_sovereign', 'cm_sovereign', 'cm_sovereign', 'cm_ingot', 'cm_ingot']);
  assert.equal(s.winner, 0, log.join('\n'));
  assert.equal(lp(s, 0), 3000);
  assert.equal(s.stats[0].burn, 8400, 'Sovereign 600+1200 three times, Ingot 500+1000 twice');
  if (process.env.SHOW) console.log(log.join('\n'));
});

// ---------------------------------------------------------------- Sealed One
// Plays the turn with a fixed order of preference and returns the cards it drew.
function sealedTurn(s, drv) {
  const order = [['summon', 'se_scribe'], ['act', 'se_scribe'], ['cast', 'se_archive'], ['act', 'se_archive'], ['cast', 'sf_ankh'], ['summon', 'se_golem'], ['cast', 'se_chain'], ['cast', 'se_keystone'],
    ['cast', 'se_insight'], ['cast', 'sf_pot'], ['cast', 'se_sift'], ['cast', 'se_glyph'], ['summon', 'se_eye'], ['cast', 'se_rewrite']];
  for (let guard = 0; guard < 80 && s.winner == null; guard++) {
    const acts = mainActions(s, 0);
    let a = null;
    for (const [type, id] of order) { a = acts.find((x) => x.type === type && s.cards[x.uid].id === id); if (a) break; }
    if (!a) break;
    run(s, doAction(s, 0, a), drv);
  }
}
test('Sealed One: the sample opening hand gathers all five pieces on the first turn', () => {
  let wins = 0, firstWin = null;
  for (let seed = 1; seed <= 20; seed++) {
    const s = duel({ main: MASTER.sealed.main, forge: MASTER.sealed.forge, seed });
    for (const id of ['se_scribe', 'se_chain', 'se_archive', 'se_insight', 'sf_ankh']) take(s, 0, id);
    const drew = [];
    const drv = driver({ prefer: ['sf_piece0', 'sf_piece1', 'sf_piece2', 'sf_piece3', 'sf_piece4', 'se_chain', 'se_keystone'] });
    sealedTurn(s, (st, req) => drv(st, req));
    if (s.winner === 0) { wins++; if (firstWin == null) firstWin = seed; }
    void drew;
  }
  assert.ok(wins >= 10, `won on the first turn in ${wins} of 20 shuffles`);
});

test('Sealed One: the Obliterator summons itself when drawn on your turn and silences the opponent', () => {
  const s = duel({ main: ['se_obliterator', ...Array(39).fill('n_squire')] });
  const ob = s.players[0].deck.find((u) => s.cards[u].id === 'se_obliterator');
  s.players[0].deck.splice(s.players[0].deck.indexOf(ob), 1); s.players[0].deck.push(ob);
  take(s, 0, 'se_glyph');
  act(s, 0, 'cast', 'se_glyph', driver());
  assert.equal(s.cards[ob].zone, 'unit');
  assert.ok(s.locks[1].silenced === s.turn && s.locks[0].noSummon === s.turn);
  assert.ok(!can(s, 0, 'summon', 'n_squire'));
  void idOf;
});
