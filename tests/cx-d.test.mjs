// Combo expansion D: Galeward, Duskrite and Scrapheap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, run, zoneIds, lp, can } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS, createDuel } from '../js/engine/core.js';
import { attack, mainActions } from '../js/engine/rules.js';
import { DUSKRITE_SERPENT_SWAP } from '../js/data/set-cx-d.js';

const mats = (ids) => (st, req) => ((req.kind === 'stack' || req.kind === 'bond' || req.kind === 'rite') && req.sets ? req.sets.find((x) => x.map((u) => st.cards[u].id).sort().join() === ids.slice().sort().join()) : undefined);
const withMats = (ids, o = {}) => driver({ ...o, pick: (st, req) => { const r = mats(ids)(st, req); return r !== undefined ? r : o.pick ? o.pick(st, req) : undefined; } });
const units = (s, p) => zoneIds(s, p, 'unit').sort();

test('Galeward, Duskrite and Scrapheap have exact Starter and Champion lists (Scrapheap: 60 cards)', () => {
  for (const [a, n] of [['galeward', 40], ['duskrite', 40], ['scrapheap', 60]]) {
    assert.equal(STARTERS[a].main.length, n, a);
    assert.equal(MASTER[a].main.length, n, a);
    assert.equal(MASTER[a].forge.length, 20, a);
    assert.ok(MASTER[a].main.filter((id) => CARDS[id].arch === a).length >= 26, a);
  }
});

// ---------------------------------------------------------------- Galeward
const gvBy = { gv_footman: ['gv_officer'], gv_officer: ['gv_orders'], gv_orders: ['gv_shield'], gv_shield: ['gv_callarms'], gv_callarms: ['gv_lancer'], gv_lancer: ['gv_footman', 'gv_muster'],
  gv_stormguard: ['gv_footman', 'gv_pincer', 'gv_rally'], gv_banneret: ['gv_pincer', 'gv_shield'] };

test('Galeward: Footman -> Officer -> Orders -> Shieldbearer -> Call to Arms -> Lancer -> Muster -> Stormguard -> Banneret (1 card)', () => {
  const s = duel({ main: MASTER.galeward.main, forge: MASTER.galeward.forge, oppMain: ['dd_draft', 'ag_lamplighter'] });
  take(s, 0, 'gv_footman');
  const drv = driver({ by: gvBy });
  act(s, 0, 'summon', 'gv_footman', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('gv_officer'));
  act(s, 0, 'act', 'gv_officer', drv);
  assert.ok(zoneIds(s, 0, 'back').includes('gv_orders'), 'Officer set Marching Orders');
  act(s, 0, 'activate', 'gv_orders', drv);
  assert.deepEqual(units(s, 0), ['gv_footman', 'gv_shield'], 'Orders summoned Shieldbearer and returned Officer to the hand');
  assert.ok(zoneIds(s, 0, 'hand').includes('gv_officer'));
  assert.ok(zoneIds(s, 0, 'back').includes('gv_callarms'), 'Shieldbearer set Call to Arms');
  act(s, 0, 'activate', 'gv_callarms', drv);
  act(s, 0, 'act', 'gv_lancer', drv);
  assert.deepEqual(units(s, 0), ['gv_lancer', 'gv_shield'], 'Lancer returned Footman to the hand and summoned itself');
  assert.deepEqual(zoneIds(s, 0, 'hand').sort(), ['gv_footman', 'gv_muster', 'gv_officer'].sort());
  act(s, 0, 'cast', 'gv_muster', withMats(['gv_officer', 'gv_footman'], { by: gvBy }));
  assert.deepEqual(units(s, 0), ['gv_footman', 'gv_lancer', 'gv_shield', 'gv_stormguard'].sort(), 'Stormguard (from the two Warriors in hand) summoned Footman from the deck');
  act(s, 0, 'stack', 'gv_banneret', withMats(['gv_shield', 'gv_footman'], { by: gvBy }));
  assert.ok(zoneIds(s, 0, 'back').includes('gv_pincer'), 'Banneret set Pincer Strike');
  act(s, 0, 'act', 'gv_banneret', driver({ prefer: ['gv_shield'] }));
  assert.deepEqual(units(s, 0), ['gv_banneret', 'gv_lancer', 'gv_shield', 'gv_stormguard'].sort(), 'Banneret revived the stone Shieldbearer next to the volt Lancer');
  // Galeward-only lock from Marching Orders: a generic Forge unit cannot be summoned this turn.
  assert.equal(s.locks[0]['only:galeward'], s.turn);
  assert.ok(!mainActions(s, 0).some((a) => a.uid != null && s.cards[a.uid].zone === 'forge' && CARDS[s.cards[a.uid].id].arch !== 'galeward'));

  // Opponent's turn: Stormguard negates (volt + stone on the field); Pincer Strike clears their units.
  s.turn = 2; s.active = 1;
  for (const u of s.players[0].back) if (u != null) s.cards[u].setTurn = 0;
  take(s, 1, 'dd_draft'); take(s, 1, 'ag_lamplighter');
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['gv_stormguard'] } }));
  assert.equal(s.players[1].hand.length, h - 1, 'Stormguard negated Rough Draft');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['gv_pincer'] } }));
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'Pincer Strike destroyed every unit they control');
});

test('Galeward: Pincer Strike needs both families; Rally revives across them', () => {
  const s = duel({ main: MASTER.galeward.main, forge: MASTER.galeward.forge, oppMain: ['ag_lamplighter'] });
  take(s, 0, 'gv_footman', 'unit');
  const p = take(s, 0, 'gv_pincer', 'back', { faceUp: false }); s.cards[p].setTurn = 0;
  take(s, 0, 'gv_lancer', 'grave');
  s.turn = 2; s.active = 1;
  take(s, 1, 'ag_lamplighter');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['gv_pincer'] } }));
  assert.equal(s.players[1].units.filter((u) => u != null).length, 1, 'only a stone Warrior: Pincer Strike could not be activated');
  s.turn = 3; s.active = 0;
  take(s, 0, 'gv_rally');
  act(s, 0, 'cast', 'gv_rally', driver({}));
  assert.deepEqual(units(s, 0), ['gv_footman', 'gv_lancer'], 'Rally summoned the volt Lancer next to the stone Footman');
});

// ---------------------------------------------------------------- Duskrite
const drBy = { dr_acolyte: ['dr_sovereign'], dr_union: ['dr_votary', 'dr_chimera'], dr_chimera: ['dr_rite', 'dr_acolyte'], dr_lantern: ['dr_herald'] };

test('Duskrite: Acolyte -> Union (Votary) -> Chimera -> Penumbra -> Twilight Rite from the grave -> Eclipse Sovereign (2 cards)', () => {
  const s = duel({ main: MASTER.duskrite.main, forge: MASTER.duskrite.forge, oppMain: ['dd_draft'], oppForge: ['gv_banneret'] });
  take(s, 0, 'dr_acolyte'); take(s, 0, 'dr_union');
  act(s, 0, 'summon', 'dr_acolyte', driver({ by: drBy }));
  assert.ok(zoneIds(s, 0, 'hand').includes('dr_sovereign'), 'Acolyte added the missing half: the Rite unit');
  act(s, 0, 'cast', 'dr_union', withMats(['dr_acolyte', 'dr_votary'], { by: drBy }));
  assert.ok(zoneIds(s, 0, 'banished').includes('dr_votary'), 'Union sent Votary to the grave, and Chimera banished it as material');
  assert.ok(zoneIds(s, 0, 'hand').includes('dr_rite'), 'Chimera added Twilight Rite');
  assert.deepEqual(units(s, 0), ['dr_acolyte', 'dr_chimera'], 'and summoned Acolyte back from the grave');
  act(s, 0, 'bond', 'dr_penumbra', withMats(['dr_chimera', 'dr_acolyte']));
  // Twilight Rite: banish Chimera (Tier 6) and Acolyte (Tier 4) from the grave = 10 >= 8.
  act(s, 0, 'cast', 'dr_rite', driver({ pick: (st, req) => (req.kind === 'rite' ? req.options.filter((u) => ['dr_chimera', 'dr_acolyte'].includes(st.cards[u].id)) : undefined) }));
  assert.deepEqual(units(s, 0), ['dr_penumbra', 'dr_sovereign']);
  assert.deepEqual(zoneIds(s, 1, 'unit'), ['dr_penitent'], 'Sovereign gave the opponent a Penitent token');

  // Opponent's turn: the Penitent locks their Forge; Penumbra negates and banishes.
  s.turn = 2; s.active = 1;
  take(s, 1, 'gv_footman', 'unit'); take(s, 1, 'gv_footman', 'unit');
  take(s, 1, 'dd_draft');
  assert.ok(!can(s, 1, 'stack', 'gv_banneret'), 'two Tier 4s, but no Rank Stack while they control the Penitent');
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['dr_penumbra'] } }));
  assert.equal(s.players[1].hand.length, h - 1, 'Penumbra banished a Duskrite card from the grave and negated Rough Draft');
  assert.ok(zoneIds(s, 1, 'banished').includes('dd_draft'), 'then banished Rough Draft');
  // Destroying the token ends the lock: Sovereign (3000) attacks the Penitent (1000 HP) on your next turn.
  s.turn = 3; s.active = 0; s.phase = 'battle';
  const sov = s.players[0].units.find((u) => u != null && s.cards[u].id === 'dr_sovereign');
  const tok = s.players[1].units.find((u) => u != null && s.cards[u].id === 'dr_penitent');
  run(s, attack(s, 0, sov, tok), driver({}));
  assert.ok(!zoneIds(s, 1, 'unit').includes('dr_penitent'));
  s.turn = 4; s.active = 1; s.phase = 'main1';
  assert.ok(can(s, 1, 'stack', 'gv_banneret'), 'the lock is gone with the token');
});

test('Duskrite Rite line: Lantern Bearer and Votary are offered for Dawn Herald and replace themselves', () => {
  const s = duel({ main: MASTER.duskrite.main, forge: MASTER.duskrite.forge });
  take(s, 0, 'dr_herald'); take(s, 0, 'dr_rite'); take(s, 0, 'dr_lantern'); take(s, 0, 'dr_votary');
  const hand = s.players[0].hand.length;
  act(s, 0, 'cast', 'dr_rite', driver({ by: { dr_lantern: ['dr_union'], dr_herald: ['dr_codex'] }, pick: (st, req) => (req.kind === 'rite' ? req.options.filter((u) => ['dr_lantern', 'dr_votary'].includes(st.cards[u].id)) : undefined) }));
  assert.deepEqual(units(s, 0), ['dr_herald']);
  // Hand: -Rite -Herald -Lantern -Votary +1 draw (Votary) +Union (Lantern) +Codex (Herald)
  assert.equal(s.players[0].hand.length, hand - 4 + 3);
  assert.ok(['dr_union', 'dr_codex'].every((id) => zoneIds(s, 0, 'hand').includes(id)));
  // Twilight Rite's Echo: banish it from the grave to add a Rite unit back.
  take(s, 0, 'dr_sovereign', 'grave');
  act(s, 0, 'act', 'dr_rite', driver({}));
  assert.ok(zoneIds(s, 0, 'hand').includes('dr_sovereign'));
});

// Apply the exact Serpent swap to a list of ids.
const swap = (list, { out, in: add }) => {
  const l = list.slice();
  for (const [id, n] of out) for (let i = 0; i < n; i++) { const k = l.indexOf(id); assert.ok(k >= 0, `${id} is in the list`); l.splice(k, 1); }
  for (const [id, n] of add) for (let i = 0; i < n; i++) l.push(id);
  return l;
};

test('Duskrite, Serpent version: the exact swap; Serpent Rite Blade alone is offered for the Sovereign; Yamata from the field', () => {
  const main = swap(MASTER.duskrite.main, DUSKRITE_SERPENT_SWAP.main), forge = swap(MASTER.duskrite.forge, DUSKRITE_SERPENT_SWAP.forge);
  assert.equal(main.length, 40);
  for (const id of new Set(main)) assert.ok(main.filter((x) => x === id).length <= 3, id);
  const s = duel({ main, forge });
  take(s, 0, 'dr_acolyte'); take(s, 0, 'dr_rite'); take(s, 0, 'sr_blade');
  act(s, 0, 'summon', 'dr_acolyte', driver({ by: drBy }));
  act(s, 0, 'cast', 'dr_rite', driver({ pick: (st, req) => (req.kind === 'rite' ? req.options.filter((u) => st.cards[u].id === 'sr_blade') : undefined) }));
  assert.deepEqual(units(s, 0), ['dr_acolyte', 'dr_sovereign'], 'Blade (Tier 4, offered as Tier 8) was enough for the Tier 8 Sovereign');
  assert.deepEqual(zoneIds(s, 1, 'unit'), ['dr_penitent']);
  const t = duel({ main, forge });
  take(t, 0, 'dr_herald'); take(t, 0, 'dr_rite'); take(t, 0, 'sr_maiden', 'unit'); take(t, 0, 'dr_lantern');
  const hand = t.players[0].hand.length;
  act(t, 0, 'cast', 'dr_rite', driver({ by: { dr_lantern: ['dr_codex'], dr_herald: ['dr_absolution'] }, pick: (st, req) => (req.kind === 'rite' ? req.options.filter((u) => ['sr_maiden', 'dr_lantern'].includes(st.cards[u].id)) : undefined) }));
  assert.equal(t.players[0].hand.length, hand - 3 + 3, 'Shrine Maiden drew 1, Lantern Bearer and Herald each added 1');
  // Yamata: Bond Summon from the field with the Rite unit + a Reptile.
  take(t, 0, 'sr_blade', 'unit');
  act(t, 0, 'bond', 'sr_yamata', driver({}));
  assert.ok(zoneIds(t, 0, 'unit').includes('sr_yamata'));
});

// ---------------------------------------------------------------- Scrapheap
// Exact first turn: Scrapheap 60 cards, opponent 40. Going first, opening hand of 5:
// Landfill, Conveyor, Scavenger, Gamma, Ogre. Decks: 55 vs 35, so Landfill mills 20.
function scrapDuel(top20) {
  const s = createDuel({ seed: 11, first: 0, players: [{ name: 'A', main: MASTER.scrapheap.main, forge: MASTER.scrapheap.forge }, { name: 'B', main: MASTER.galeward.main, forge: MASTER.galeward.forge }] });
  s.turn = 1; s.active = 0; s.phase = 'main1';
  const deal = (p, ids) => { for (const id of ids) { const d = s.players[p].deck; const i = d.findIndex((u) => s.cards[u].id === id); const [u] = d.splice(i, 1); s.players[p].hand.push(u); s.cards[u].zone = 'hand'; } };
  deal(0, ['sq_landfill', 'sq_conveyor', 'sq_scavenger', 'ht_gamma', 'ht_ogre']);
  for (let i = 0; i < 5; i++) { const u = s.players[1].deck.pop(); s.players[1].hand.push(u); s.cards[u].zone = 'hand'; }
  // Put these on top of the deck (the last one listed is the top card).
  for (const id of top20) { const d = s.players[0].deck; const i = d.findIndex((u) => s.cards[u].id === id); const [u] = d.splice(i, 1); d.push(u); }
  return s;
}

test('Scrapheap FTK: Landfill mills 20; Furnace 3000 + Crane 2500 + Crane 2500 = 8000 before the opponent\'s turn', () => {
  const top = ['ht_puff', 'mg_dragon', 'sq_magnet', 'ht_reaper', 't_siren', 'sq_salvage', 'vs_bloodrite', 'sq_shortcircuit', 'mg_echo', 'ht_puff',
    'sq_cograt', 'sq_colossus', 'sq_gearhulk', 'sq_crusher', 'sq_rustbot', 'ht_marsh', 'mg_dragon', 'sq_gearhulk', 'vs_bloodrite', 't_siren'];
  const s = scrapDuel(top);
  assert.equal(s.players[0].deck.length, 55); assert.equal(s.players[1].deck.length, 35);
  const drv = driver({ by: { sq_cograt: ['sq_salvage'] } });
  act(s, 0, 'cast', 'sq_landfill', drv);
  assert.equal(s.players[0].deck.length, 34, 'Landfill milled 55 - 35 = 20, then Cog Rat added Salvage from the deck');
  assert.ok(zoneIds(s, 0, 'hand').includes('sq_salvage'));
  assert.deepEqual(units(s, 0), ['sq_colossus', 'sq_crusher', 'sq_gearhulk', 'sq_rustbot'], 'Rustbot, Crusher, Gearhulk and Colossus climbed out of the grave');
  assert.equal(lp(s, 1), 8000);
  // Machine-only lock: a non-Machine Forge unit cannot be summoned this turn.
  assert.equal(s.locks[0]['only:machine'], s.turn);
  assert.ok(!mainActions(s, 0).some((a) => a.uid != null && s.cards[a.uid].zone === 'forge' && CARDS[s.cards[a.uid].id].kin !== 'Machine'));
  act(s, 0, 'stack', 'sq_furnace', withMats(['sq_gearhulk', 'sq_colossus']));
  assert.equal(lp(s, 1), 5000, 'Furnace: 300 x (10 or more cards in the grave), capped at 3000 -> 5000');
  act(s, 0, 'stack', 'sq_wrecker', withMats(['sq_rustbot', 'sq_crusher'], { prefer: ['sq_gearhulk'] }));
  assert.deepEqual(units(s, 0), ['sq_furnace', 'sq_gearhulk', 'sq_wrecker'], 'Wrecker (Rustbot 2 + Crusher 8) summoned a Gearhulk from the grave');
  act(s, 0, 'act', 'sq_colossus', driver({ prefer: ['ht_puff', 'mg_dragon'] }));
  assert.deepEqual(units(s, 0), ['sq_colossus', 'sq_furnace', 'sq_gearhulk', 'sq_wrecker'], 'Colossus banished 2 cards from the grave to climb back out');
  act(s, 0, 'stack', 'sq_crane', withMats(['sq_gearhulk', 'sq_colossus'], { prefer: ['ht_reaper', 't_siren', 'vs_bloodrite', 'mg_echo', 'ht_marsh'] }));
  assert.equal(lp(s, 1), 2500, 'Crane banished 5 cards from the grave: 2500 -> 2500 left');
  act(s, 0, 'act', 'sq_crane', driver({}));
  assert.equal(lp(s, 1), 0, 'Crane removed 2 Charge: 2500 -> 0');
  assert.equal(s.winner, 0);
});

test('Scrapheap fallback without Landfill: Scavenger sends Crusher, which summons itself, into Wrecker', () => {
  const s = scrapDuel([]);
  const drv = driver({ by: { sq_scavenger: ['sq_crusher'], sq_conveyor: ['sq_scavenger'] } });
  act(s, 0, 'summon', 'sq_scavenger', drv);
  assert.deepEqual(units(s, 0), ['sq_crusher', 'sq_scavenger']);
  act(s, 0, 'stack', 'sq_wrecker', withMats(['sq_scavenger', 'sq_crusher']));
  assert.deepEqual(units(s, 0), ['sq_wrecker']);
});
