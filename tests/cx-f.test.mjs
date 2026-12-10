// Combo expansion F: new support for Virtual Realm, Delver and Plumewild.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, zoneIds, lp } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS, isMuted, restricted } from '../js/engine/core.js';
import { attack, triggerField } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';

const units = (s, p) => zoneIds(s, p, 'unit').sort();
const unitOf = (s, p, id) => s.players[p].units.find((u) => u != null && s.cards[u].id === id);
const sameIds = (st, set, ids) => set.map((u) => st.cards[u].id).sort().join() === ids.slice().sort().join();
// Choices by card id: { 'source:kind': [ids] } picks those options; stack/bond material sets by { 'source:sets': [ids] }.
const picks = (map) => (st, req) => {
  const src = req.source != null && st.cards[req.source] ? st.cards[req.source].id : '';
  if (req.sets && map[`${src}:sets`]) return req.sets.find((x) => sameIds(st, x, map[`${src}:sets`]));
  const want = map[`${src}:${req.kind}`];
  if (!want || !req.options) return undefined;
  const got = req.options.filter((u) => want.includes(st.cards[u].id));
  return got.length ? got.slice(0, Math.max(req.min, Math.min(req.max, want.length))) : undefined;
};
const oppTurn = (s) => { s.turn += 1; s.active = 1; s.phase = 'main1'; for (const u of s.players[0].back) if (u != null) s.cards[u].setTurn = 0; };
// Put these cards on top of the deck, the first one on top.
const stackTop = (s, p, ids) => { for (const id of ids.slice().reverse()) take(s, p, id, 'deck'); };

test('Virtual Realm, Delver and Plumewild have exact Starter and Champion lists', () => {
  for (const a of ['vrealm', 'delver', 'plumewild']) {
    assert.equal(STARTERS[a].main.length, 40, a);
    assert.equal(MASTER[a].main.length, 40, a);
    assert.equal(MASTER[a].forge.length, 20, a);
    assert.ok(MASTER[a].main.filter((id) => CARDS[id].arch === a).length >= 26, a);
  }
});

// ---------------------------------------------------------------- Virtual Realm
const vrBy = { vr_crane: ['vr_pagoda'], vr_fox: ['vr_pagoda', 'vr_tortoise'], vr_azure: ['vr_carp'], vr_carp: ['vr_pagoda', 'vr_hexagram'], vr_vermilion: ['vr_tortoise'], vr_arbiter: ['ag_lamplighter'] };

test('Virtual Realm: Crane (Pagoda) -> Fox (sends Tortoise) -> Tortoise -> Azure 9 -> Carp -> Vermilion 9 -> Heavenly Arbiter locks an Element on their turn (2 cards)', () => {
  const s = duel({ main: MASTER.vrealm.main, forge: MASTER.vrealm.forge, oppMain: ['ag_lamplighter', 'ag_lamplighter'] });
  take(s, 0, 'vr_crane'); take(s, 0, 'vr_fox');
  const drv = driver({ by: vrBy, pick: picks({ 'vr_azure:sets': ['vr_tortoise', 'vr_crane'], 'vr_vermilion:sets': ['vr_fox', 'vr_carp'], 'vr_arbiter:sets': ['vr_azure', 'vr_vermilion'] }) });
  // 1. Crane places Jade Pagoda (a Spell) face-up; Fox arrives, points at it and sends Tortoise (a unit).
  act(s, 0, 'summon', 'vr_crane', drv);
  const pag = s.players[0].back.find((u) => u != null && s.cards[u].id === 'vr_pagoda');
  assert.ok(pag != null && s.cards[pag].faceUp, 'Pagoda is face-up');
  act(s, 0, 'summon', 'vr_fox', drv);
  assert.ok(zoneIds(s, 0, 'grave').includes('vr_tortoise'));
  act(s, 0, 'act', 'vr_tortoise', drv);
  assert.deepEqual(units(s, 0), ['vr_crane', 'vr_fox', 'vr_tortoise'], 'Fox (Tier 3 Tuner), Crane (Tier 3), Tortoise (Tier 6 Tuner)');
  // 2. Azure = Tortoise (Tuner 6) + Crane (3); it adds Carp. Carp points at Pagoda and sends Hexagram (a Trap).
  act(s, 0, 'stack', 'vr_azure', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('vr_carp'));
  act(s, 0, 'act', 'vr_carp', drv);
  assert.ok(zoneIds(s, 0, 'grave').includes('vr_hexagram'));
  // Vermilion = Fox (Tuner 3) + Carp (6); it brings Tortoise back.
  act(s, 0, 'stack', 'vr_vermilion', drv);
  assert.deepEqual(units(s, 0), ['vr_azure', 'vr_tortoise', 'vr_vermilion']);
  // 3. Heavenly Arbiter: Rank Stack 9 from the two Tune 9s (2 Charge).
  act(s, 0, 'stack', 'vr_arbiter', drv);
  const arb = unitOf(s, 0, 'vr_arbiter');
  assert.equal(s.cards[arb].counters, 2);
  // Their turn: they summon Lamplighter; Arbiter answers, locking its Element for the turn.
  oppTurn(s);
  const l1 = take(s, 1, 'ag_lamplighter'); const l2 = take(s, 1, 'ag_lamplighter');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['vr_arbiter'] }, by: vrBy }));
  assert.equal(s.cards[arb].counters, 1, 'Arbiter removed 1 Charge');
  const on = [l1, l2].find((u) => s.cards[u].zone === 'unit');
  assert.ok(isMuted(s, s.cards[on]) && restricted(s, on, 'noAttack'), 'the summoned unit is negated and cannot attack');
  assert.ok(s.elMute[1].el === CARDS.ag_lamplighter.el);
});

test('Virtual Realm short line: Crane (Firewall) -> Fox -> Tortoise -> Vermilion 9 (brings Tortoise back); Firewall destroys on their turn', () => {
  const s = duel({ main: MASTER.vrealm.main, forge: MASTER.vrealm.forge, oppMain: ['ag_lamplighter'] });
  take(s, 0, 'vr_crane'); take(s, 0, 'vr_fox');
  const drv = driver({ by: { ...vrBy, vr_crane: ['vr_firewall'], vr_fox: ['vr_firewall', 'vr_tortoise'] }, pick: picks({ 'vr_vermilion:sets': ['vr_tortoise', 'vr_crane'] }) });
  act(s, 0, 'summon', 'vr_crane', drv);
  act(s, 0, 'summon', 'vr_fox', drv);
  act(s, 0, 'act', 'vr_tortoise', drv);
  act(s, 0, 'stack', 'vr_vermilion', drv);
  assert.deepEqual(units(s, 0), ['vr_fox', 'vr_tortoise', 'vr_vermilion']);
  assert.ok(zoneIds(s, 0, 'back').includes('vr_firewall'));
  oppTurn(s);
  take(s, 1, 'ag_lamplighter');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['vr_firewall'] }, by: { vr_firewall: ['vr_crane', 'ag_lamplighter'] } }));
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'Firewall banished Crane from the grave and destroyed their unit');
  assert.ok(zoneIds(s, 0, 'banished').includes('vr_crane'));
});

// ---------------------------------------------------------------- Delver
const dvBy = { dv_pebblet: ['dv_bulwark'], dv_faultrift: ['dv_shaleling', 'dv_laputite'], dv_colossus: ['dv_flintling', 'dv_micaling'] };
const dvPick = picks({ 'dv_faultrift:pick': ['dv_shaleling', 'dv_laputite'], 'dv_colossus:pick': ['dv_laputite', 'dv_bulwark'], 'dv_faultrift:sets': ['dv_pebblet', 'dv_bulwark'], 'dv_quakeheart:sets': ['dv_shaleling', 'dv_colossus'] });

test('Delver: Pebblet digs Bulwark -> Fault Rift (Shaleling + Laputite) -> Shaleling -> Colossus -> Quakeheart 9 -> Colossus finds Flintling + Micaling (2 cards)', () => {
  const s = duel({ main: MASTER.delver.main, forge: MASTER.delver.forge });
  take(s, 0, 'dv_pebblet'); take(s, 0, 'dv_colossus');
  stackTop(s, 0, ['dv_bulwark', 'dv_signs', 'dv_seismic', 'dv_laputite']);
  // Colossus' search: Flintling first, then Micaling (2 + 2).
  const order = ['dv_flintling', 'dv_micaling'];
  const four = (st, req) => {
    if (req.kind !== 'search' || st.cards[req.source].id !== 'dv_colossus' || req.options.length < 2) return undefined;
    const u = req.options.find((x) => st.cards[x].id === order[0]);
    if (u == null) return undefined;
    order.shift();
    return [u];
  };
  // Shaleling's own dig is a favorable reveal; this line does not count on it (it takes nothing).
  const skip = (st, req) => (st.cards[req.source].id === 'dv_shaleling' && req.kind === 'pick' ? [] : undefined);
  const drv = driver({ by: dvBy, pick: (st, req) => skip(st, req) ?? four(st, req) ?? dvPick(st, req) });
  // 1. Pebblet (Normal Summon) digs: it reveals Bulwark, Delver Signs, Seismic Trap, Laputite: Bulwark is the hit.
  act(s, 0, 'summon', 'dv_pebblet', drv);
  assert.deepEqual(units(s, 0), ['dv_bulwark', 'dv_pebblet']);
  assert.deepEqual(s.players[0].deck.slice(0, 3).map((u) => s.cards[u].id).sort(), ['dv_laputite', 'dv_seismic', 'dv_signs'], 'the rest went to the bottom');
  // 2. Fault Rift (Pebblet + Bulwark) sends Shaleling and Laputite; Shaleling summons itself.
  act(s, 0, 'bond', 'dv_faultrift', drv);
  assert.ok(units(s, 0).includes('dv_shaleling'), 'Shaleling climbed back out of the grave');
  assert.ok(zoneIds(s, 0, 'grave').includes('dv_laputite'));
  // 3. Colossus banishes Laputite + Bulwark from the grave.
  act(s, 0, 'act', 'dv_colossus', drv);
  assert.ok(units(s, 0).includes('dv_colossus'));
  assert.deepEqual(zoneIds(s, 0, 'banished').sort(), ['dv_bulwark', 'dv_laputite']);
  // 4. Quakeheart = Shaleling (Tuner 1) + Colossus (8) = 9; Colossus goes to the grave: Flintling (2) + Micaling (2) = 4.
  act(s, 0, 'stack', 'dv_quakeheart', drv);
  assert.ok(units(s, 0).includes('dv_quakeheart'));
  const hand = zoneIds(s, 0, 'hand');
  assert.ok(hand.includes('dv_flintling') && hand.includes('dv_micaling'), 'Colossus searched Tiers 2 + 2 = 4');
  // 5. Normal Summon Flintling and Micaling; each digs (their Echoes bring them back from the grave later).
  act(s, 0, 'summon', 'dv_flintling', drv);
  act(s, 0, 'summon', 'dv_micaling', drv);
  for (const id of ['dv_faultrift', 'dv_quakeheart', 'dv_flintling', 'dv_micaling']) assert.ok(units(s, 0).includes(id), id);
});

test('Delver fallback: Pebblet misses; Normal Summon Seeker, Fault Rift, Shaleling, Colossus from the two materials', () => {
  const s = duel({ main: MASTER.delver.main, forge: MASTER.delver.forge });
  take(s, 0, 'dv_pebblet'); take(s, 0, 'dv_seeker'); take(s, 0, 'dv_colossus');
  stackTop(s, 0, ['dv_signs', 'dv_seismic', 'dv_laputite', 'dv_signs']);
  const drv = driver({ by: { ...dvBy, dv_faultrift: ['dv_shaleling', 'dv_quartzling'] }, pick: picks({ 'dv_faultrift:pick': ['dv_shaleling', 'dv_quartzling'], 'dv_colossus:pick': ['dv_pebblet', 'dv_seeker'], 'dv_faultrift:sets': ['dv_pebblet', 'dv_seeker'], 'dv_quakeheart:sets': ['dv_shaleling', 'dv_colossus'] }) });
  act(s, 0, 'summon', 'dv_pebblet', drv);
  assert.deepEqual(units(s, 0), ['dv_pebblet'], 'no non-Tuner Golem among the 4: a miss');
  act(s, 0, 'summon', 'dv_seeker', drv);
  act(s, 0, 'bond', 'dv_faultrift', drv);
  assert.ok(units(s, 0).includes('dv_shaleling'));
  act(s, 0, 'act', 'dv_colossus', drv);
  assert.ok(units(s, 0).includes('dv_colossus'), 'Colossus banished Pebblet + Seeker (Fault Rift\'s materials)');
  act(s, 0, 'stack', 'dv_quakeheart', drv);
  assert.ok(units(s, 0).includes('dv_quakeheart'));
});

// ---------------------------------------------------------------- Plumewild
const pwBy = { pw_robin: ['pw_finch'], pw_chorus: ['pw_featherfall'], pw_finch: ['pw_swallow'], pw_featherfall: ['pw_matriarch'], pw_matriarch: ['pw_cardinal'], pw_cardinal: ['pw_swallow'] };
const pwPick = picks({ 'pw_chorus:sets': ['pw_robin', 'pw_swallow'], 'pw_kestrel:sets': ['pw_finch', 'pw_swallow'], 'pw_matriarch:sets': ['pw_robin', 'pw_finch'] });

test('Plumewild: Robin -> Swallow -> Dawn Chorus (Featherfall) -> Finch (Swallow) -> Kestrel -> Featherfall -> Matriarch; End Phase Cardinal; 2 negates (2 cards)', () => {
  const s = duel({ main: MASTER.plumewild.main, forge: MASTER.plumewild.forge, oppMain: ['dd_draft', 'dd_draft', 'dd_draft'] });
  take(s, 0, 'pw_robin'); take(s, 0, 'pw_swallow');
  const drv = driver({ by: pwBy, pick: pwPick });
  // 1. Robin finds Finch; Swallow joins; Dawn Chorus (2 Charge) removes 1 for Featherfall.
  act(s, 0, 'summon', 'pw_robin', drv);
  act(s, 0, 'summon', 'pw_swallow', drv);
  act(s, 0, 'stack', 'pw_chorus', drv);
  act(s, 0, 'act', 'pw_chorus', drv);
  assert.equal(s.cards[unitOf(s, 0, 'pw_chorus')].counters, 1);
  assert.ok(zoneIds(s, 0, 'hand').includes('pw_featherfall'));
  // Finch (Normal Summon) brings Swallow back from the grave; Kestrel from the two.
  act(s, 0, 'summon', 'pw_finch', drv);
  assert.deepEqual(units(s, 0), ['pw_chorus', 'pw_finch', 'pw_swallow']);
  act(s, 0, 'stack', 'pw_kestrel', drv);
  // 2. Featherfall banishes Robin + Finch from the grave: Sky Matriarch.
  act(s, 0, 'cast', 'pw_featherfall', drv);
  assert.deepEqual(units(s, 0), ['pw_chorus', 'pw_kestrel', 'pw_matriarch']);
  // End Phase: 5 open back-row zones (3 needed): Cardinal from the deck, and Cardinal brings Swallow back.
  assert.ok(s.players[0].back.filter((u) => u == null).length >= 3);
  s.phase = 'end';
  runSync(triggerField(s, 'turnEnd', 0), s, drv);
  assert.deepEqual(units(s, 0), ['pw_cardinal', 'pw_chorus', 'pw_kestrel', 'pw_matriarch', 'pw_swallow']);
  // 3. Their turn: Swallow pays for negate 1 and flies back at once; Swallow pays for negate 2; a third is not possible.
  oppTurn(s);
  for (let i = 0; i < 3; i++) take(s, 1, 'dd_draft');
  const res = driver({ respond: { 0: ['pw_cardinal'] }, pick: picks({ 'pw_cardinal:cost': ['pw_swallow'] }) });
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', res);
  assert.equal(s.players[1].hand.length, h - 1, 'negate 1');
  assert.ok(units(s, 0).includes('pw_swallow'), 'Swallow was returned and summoned itself again');
  act(s, 1, 'cast', 'dd_draft', res);
  assert.equal(s.players[1].hand.length, h - 2, 'negate 2');
  assert.ok(zoneIds(s, 0, 'hand').includes('pw_swallow'), 'the second time Swallow stays in the hand');
  const h3 = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', res);
  assert.notEqual(s.players[1].hand.length, h3 - 1, 'Cardinal works twice a turn');
});

test('Plumewild going second: Arrow Sparrow attacks directly, then Tempest Roc (3 Charge) returns their board (-2)', () => {
  const s = duel({ main: MASTER.plumewild.main, forge: MASTER.plumewild.forge, oppMain: ['ag_lamplighter', 'gv_footman'], turn: 2 });
  take(s, 1, 'ag_lamplighter', 'unit'); take(s, 1, 'gv_footman', 'unit');
  take(s, 0, 'pw_robin'); take(s, 0, 'pw_swallow');
  const drv = driver({ by: pwBy, pick: picks({ 'pw_sparrow:sets': ['pw_robin', 'pw_swallow'] }) });
  act(s, 0, 'summon', 'pw_robin', drv);
  act(s, 0, 'summon', 'pw_swallow', drv);
  act(s, 0, 'stack', 'pw_sparrow', drv);
  const sp = unitOf(s, 0, 'pw_sparrow');
  assert.equal(s.cards[sp].counters, 2);
  s.phase = 'battle';
  runSync(attack(s, 0, sp, null), s, driver({}));
  assert.equal(lp(s, 1), 8000 - 1000, 'Arrow Sparrow attacks directly');
  s.phase = 'main2';
  act(s, 0, 'ascend', 'pw_roc', drv);
  const roc = unitOf(s, 0, 'pw_roc');
  assert.equal(s.cards[roc].counters, 3, '2 + 1');
  act(s, 0, 'act', 'pw_roc', drv);
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'every unit they control returned to the hand');
  assert.equal(s.cards[roc].counters, 1, 'no second wipe');
});

test('Plumewild going second, bounce line: Gust Kestrel returns their Special Summoned boss', () => {
  const s = duel({ main: MASTER.plumewild.main, forge: MASTER.plumewild.forge, oppForge: ['gv_banneret'], turn: 2 });
  const b = take(s, 1, 'gv_banneret', 'unit'); s.cards[b].how = 'special';
  take(s, 0, 'pw_robin'); take(s, 0, 'pw_swallow');
  act(s, 0, 'summon', 'pw_robin', driver({ by: pwBy }));
  act(s, 0, 'summon', 'pw_swallow', driver({}));
  act(s, 0, 'stack', 'pw_kestrel', driver({ pick: picks({ 'pw_kestrel:sets': ['pw_robin', 'pw_swallow'] }) }));
  assert.equal(s.cards[b].zone, 'forge', 'their Forge unit went back to the Forge');
});
