// Combo expansion E: new support for Star Engine, Zodiac and Labyrinth (Gilded Eldlich).
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, zoneIds, lp, can } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS, place } from '../js/engine/core.js';
import { attack } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';

const units = (s, p) => zoneIds(s, p, 'unit').sort();
const idsIn = (st, opts, ids) => opts.filter((u) => ids.includes(st.cards[u].id));
// Pick these card ids for choices of this kind made by this card: { 'se_kappa:cost': ['se_courier'] }.
const picks = (map) => (st, req) => {
  const src = req.source != null && st.cards[req.source] ? st.cards[req.source].id : '';
  const want = map[`${src}:${req.kind}`] || map[`*:${req.kind}`];
  if (!want) return undefined;
  const got = idsIn(st, req.options, want);
  return got.length ? got.slice(0, Math.max(req.min, Math.min(req.max, want.length))) : undefined;
};
const oppTurn = (s) => { s.turn += 1; s.active = 1; for (const u of s.players[0].back) if (u != null) s.cards[u].setTurn = 0; };

test('Star Engine, Zodiac and Labyrinth have exact Starter and Champion lists', () => {
  for (const a of ['starengine', 'zodiac', 'labyrinth']) {
    assert.equal(STARTERS[a].main.length, 40, a);
    assert.equal(MASTER[a].main.length, 40, a);
    assert.equal(MASTER[a].forge.length, 20, a);
    assert.ok(MASTER[a].main.filter((id) => CARDS[id].arch === a).length >= 26, a);
  }
  assert.ok(MASTER.zodiac.main.includes('pw_kitt'), 'Zodiac runs the Tri-Plume grave engine');
});

// ---------------------------------------------------------------- Star Engine
test('Star Engine: Kappa (offers Courier) -> Alpha -> Orrery -> Gamma -> Orbit Rite -> Paragon Seraph, then Fairies pay for negations (3 cards)', () => {
  const s = duel({ main: MASTER.starengine.main, forge: MASTER.starengine.forge, oppMain: ['dd_draft', 'dd_draft', 'dd_draft'] });
  take(s, 0, 'se_kappa'); take(s, 0, 'se_courier'); take(s, 0, 'se_alpha');
  const drv = driver({
    by: { se_kappa: ['se_paragon'], se_courier: ['se_halowisp'], se_alpha: ['se_courier', 'se_orbitrite'], se_orrery: ['se_gamma'], se_gamma: ['se_alpha'], se_orbitrite: ['se_paragon', 'se_kappa'] },
    pick: picks({ 'se_kappa:cost': ['se_courier'], 'se_paragon:rite': ['se_orrery', 'se_gamma'] }),
  });
  // 1. Kappa offers Dawn Courier from the hand: Courier finds Halo Wisp, Kappa finds Paragon Seraph.
  act(s, 0, 'act', 'se_kappa', drv);
  assert.deepEqual(units(s, 0), ['se_kappa']);
  assert.deepEqual(zoneIds(s, 0, 'hand').sort(), ['se_alpha', 'se_halowisp', 'se_paragon']);
  // 2. Alpha banishes Courier from the grave and finds Orbit Rite; Orrery (Kappa + Alpha) sends Gamma; Gamma's Echo banishes Alpha and draws.
  act(s, 0, 'act', 'se_alpha', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('se_orbitrite'));
  act(s, 0, 'stack', 'se_orrery', drv);
  const orr = s.players[0].units.find((u) => u != null && s.cards[u].id === 'se_orrery');
  assert.equal(s.cards[orr].counters, 2, 'Orrery enters with 2 Charge');
  assert.ok(zoneIds(s, 0, 'grave').includes('se_gamma'));
  take(s, 0, 'ht_bell', 'deck'); // the card Gamma draws
  act(s, 0, 'act', 'se_gamma', drv);
  assert.deepEqual(units(s, 0), ['se_gamma', 'se_orrery']);
  assert.ok(zoneIds(s, 0, 'hand').includes('ht_bell'), 'Gamma drew 1');
  // 3. Orbit Rite: Orrery 2600 + Gamma 2000 = 4600 >= Paragon's 3500.
  act(s, 0, 'cast', 'se_orbitrite', drv);
  assert.deepEqual(units(s, 0), ['se_paragon']);
  // 4. Orbit Rite comes back by banishing Kappa from the grave.
  act(s, 0, 'act', 'se_orbitrite', drv);
  assert.deepEqual(zoneIds(s, 0, 'hand').sort(), ['ht_bell', 'se_halowisp', 'se_orbitrite']);
  assert.ok(zoneIds(s, 0, 'banished').includes('se_kappa'));
  // Opponent's turn: Halo Wisp pays for the first negation and finds Courier, which pays for the second.
  oppTurn(s);
  for (let i = 0; i < 3; i++) take(s, 1, 'dd_draft');
  const res = driver({ respond: { 0: ['se_paragon'] }, by: { se_paragon: ['se_courier', 'se_halowisp'], se_halowisp: ['se_courier'] } });
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', res);
  assert.equal(s.players[1].hand.length, h - 1, 'negation 1');
  assert.ok(zoneIds(s, 0, 'hand').includes('se_courier'), 'Halo Wisp, sent as the cost, found Courier');
  act(s, 1, 'cast', 'dd_draft', res);
  assert.equal(s.players[1].hand.length, h - 2, 'negation 2 in the same turn');
  assert.ok(!zoneIds(s, 0, 'hand').some((id) => CARDS[id].kin === 'Fairy'), 'no Fairy left');
  const h3 = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', res);
  assert.notEqual(s.players[1].hand.length, h3 - 1, 'the third resolves: no Fairy to pay with');
});

test('Star Engine short line: Kappa\'s search is stopped; Orrery sends Flawless Herald and Orbit Rite offers Orrery alone (2600 >= 2600)', () => {
  const s = duel({ main: MASTER.starengine.main, forge: MASTER.starengine.forge });
  take(s, 0, 'se_kappa'); take(s, 0, 'se_courier'); take(s, 0, 'se_alpha');
  const stop = (st, req) => (req.kind === 'search' && st.cards[req.source].id === 'se_kappa' ? [] : undefined);
  const drv = driver({ by: { se_courier: ['se_halowisp'], se_alpha: ['se_courier', 'se_orbitrite'], se_orrery: ['se_herald'], se_orbitrite: ['se_herald', 'se_kappa'] },
    pick: (st, req) => stop(st, req) ?? picks({ 'se_kappa:cost': ['se_courier'], 'se_herald:rite': ['se_orrery'] })(st, req) });
  act(s, 0, 'act', 'se_kappa', drv);
  assert.ok(!zoneIds(s, 0, 'hand').some((id) => CARDS[id].rite), 'no Rite unit was added');
  act(s, 0, 'act', 'se_alpha', drv);
  act(s, 0, 'stack', 'se_orrery', drv);
  assert.ok(zoneIds(s, 0, 'grave').includes('se_herald'), 'Orrery sent Flawless Herald');
  act(s, 0, 'cast', 'se_orbitrite', drv);
  assert.deepEqual(units(s, 0), ['se_herald'], 'Herald from the grave: 1 negation, paid with Halo Wisp');
  assert.ok(zoneIds(s, 0, 'hand').includes('se_halowisp'));
  act(s, 0, 'act', 'se_orbitrite', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('se_orbitrite'), 'Orbit Rite is back for next turn');
});

// ---------------------------------------------------------------- Zodiac
const zdBy = { zd_rat: ['zd_monkey'], zd_monkey: ['zd_dog'], zd_dog: ['pw_kitt'], zd_rider: ['zd_rooster'], zd_starchart: ['zd_lynx'], zd_lynx: ['zd_stampede'], zd_stampede: ['zd_steed'] };
const charge = (s, id) => { const u = s.players[0].units.find((x) => x != null && s.cards[x].id === id); return u == null ? null : s.cards[u].counters; };

test('Zodiac going first: Rat -> Monkey -> Dog -> Rider (1) -> Stallion (2) -> Star Chart -> Lynx -> Stampede on their turn (2 cards)', () => {
  const s = duel({ main: MASTER.zodiac.main, forge: MASTER.zodiac.forge, oppMain: ['ag_lamplighter'] });
  take(s, 0, 'zd_rat'); take(s, 0, 'zd_starchart');
  const drv = driver({ by: zdBy, pick: (st, req) => (req.kind === 'bond' && req.sets ? req.sets.find((x) => x.map((u) => st.cards[u].id).sort().join() === 'pw_kitt,zd_dog') : undefined) });
  act(s, 0, 'summon', 'zd_rat', drv);
  assert.deepEqual(units(s, 0), ['zd_monkey', 'zd_rat'], 'Rat summoned Monkey');
  assert.deepEqual(zoneIds(s, 0, 'grave').sort(), ['pw_kitt', 'zd_dog'], 'Monkey sent Dog; Dog sent Kitt');
  act(s, 0, 'ascend', 'zd_rider', driver({ by: zdBy, pick: picks({ 'zd_rider:ascend': ['zd_rat'] }) }));
  assert.equal(charge(s, 'zd_rider'), 1, 'Rider: 1 Charge (from 1 unit)');
  assert.ok(zoneIds(s, 0, 'grave').includes('zd_rooster'), 'Rider sent Rooster');
  act(s, 0, 'ascend', 'zd_stallion', drv);
  assert.equal(charge(s, 'zd_stallion'), 2, 'Stallion: 1 + 1 = 2 Charge');
  act(s, 0, 'cast', 'zd_starchart', drv);
  assert.ok(units(s, 0).includes('zd_lynx'));
  assert.deepEqual(zoneIds(s, 0, 'banished').sort(), ['pw_kitt', 'zd_dog'], 'Star Chart banished its materials');
  assert.ok(zoneIds(s, 0, 'hand').includes('zd_stampede'), 'Lynx found Stampede');
  assert.equal(s.locks[0]['only:beastBird'], s.turn, 'Star Chart: only Beasts and Birds for the rest of the turn');
  assert.ok(!can(s, 0, 'stack', 'zd_drident'), 'the Dragon (Drident) is locked out');
  act(s, 0, 'setBack', 'zd_stampede', drv);
  // Their turn: Stampede brings back the banished Dog + Kitt as Celestial Steed, which banishes a card.
  oppTurn(s);
  take(s, 1, 'ag_lamplighter');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['zd_stampede'] }, by: { zd_stampede: ['zd_steed'], zd_steed: ['ag_lamplighter'] }, pick: (st, req) => (req.kind === 'bond' && req.sets ? req.sets[0] : undefined) }));
  assert.ok(units(s, 0).includes('zd_steed'), 'Steed Bond Summoned on their turn');
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'Steed banished their unit');
});

test('Zodiac going second: Monkey -> Rider (1) -> Stallion (2) attacks directly -> Grand Eclipse (3) wipes (-2) -> Star Chart Steed', () => {
  const s = duel({ main: MASTER.zodiac.main, forge: MASTER.zodiac.forge, oppMain: ['ag_lamplighter', 'gv_footman', 'dd_draft'], turn: 2 });
  take(s, 1, 'ag_lamplighter', 'unit'); take(s, 1, 'gv_footman', 'unit');
  const st = take(s, 1, 'dd_draft', 'back', { faceUp: false });
  take(s, 0, 'zd_monkey'); take(s, 0, 'zd_starchart');
  const drv = driver({ by: zdBy });
  act(s, 0, 'summon', 'zd_monkey', drv);
  act(s, 0, 'ascend', 'zd_rider', driver({ by: zdBy, pick: picks({ 'zd_rider:ascend': ['zd_monkey'] }) }));
  act(s, 0, 'ascend', 'zd_stallion', drv);
  assert.equal(charge(s, 'zd_stallion'), 2);
  const stal = s.players[0].units.find((u) => u != null && s.cards[u].id === 'zd_stallion');
  s.phase = 'battle';
  runSync(attack(s, 0, stal, null), s, driver({}));
  assert.equal(lp(s, 1), 8000 - 2200, 'Sky Stallion attacks directly for 2200');
  s.phase = 'main2';
  act(s, 0, 'ascend', 'zd_eclipse', drv);
  assert.equal(charge(s, 'zd_eclipse'), 3, 'Grand Eclipse: 2 + 1 = 3 Charge');
  act(s, 0, 'act', 'zd_eclipse', drv);
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'every unit they control is destroyed');
  assert.equal(charge(s, 'zd_eclipse'), 1, '3 - 2 = 1 Charge: no second wipe');
  act(s, 0, 'cast', 'zd_starchart', driver({ by: { ...zdBy, zd_starchart: ['zd_steed'], zd_steed: ['dd_draft'] } }));
  assert.ok(units(s, 0).includes('zd_steed'));
  assert.equal(s.cards[st].zone, 'banished', 'Steed banished their set card');
});

// ---------------------------------------------------------------- Labyrinth
const lbBy = { lb_butler: ['lb_procession'], lb_procession: ['lb_aurum', 'lb_warden'], lb_warden_u: ['ag_lamplighter'], lb_warden: ['lb_rebuke'], lb_rebuke: ['lb_keeper'], lb_aurum: ['lb_aurum'] };
const unitOf = (s, p, id) => s.players[p].units.find((u) => u != null && s.cards[u].id === id);

test('Labyrinth: Lair + Butler -> Procession (Aurum Lich from the deck) -> Echo sets Warden -> Warden stands up and destroys a unit (2 cards)', () => {
  const s = duel({ main: MASTER.labyrinth.main, forge: MASTER.labyrinth.forge, oppMain: ['dd_draft', 'ag_lamplighter'] });
  take(s, 1, 'ag_lamplighter', 'unit');
  take(s, 0, 'lb_lair'); take(s, 0, 'lb_butler');
  act(s, 0, 'cast', 'lb_lair', driver({}));
  act(s, 0, 'summon', 'lb_butler', driver({ by: lbBy }));
  assert.ok(zoneIds(s, 0, 'back').includes('lb_procession'), '1. Butler set Procession');
  act(s, 0, 'activate', 'lb_procession', driver({ by: lbBy }));
  assert.deepEqual(units(s, 0), ['lb_aurum', 'lb_butler'], '2. Procession summoned Aurum Lich from the deck');
  act(s, 0, 'act', 'lb_procession', driver({ by: lbBy }));
  assert.ok(zoneIds(s, 0, 'back').includes('lb_warden'), '3. Procession\'s Echo set a Sepulchre Trap');
  act(s, 0, 'activate', 'lb_warden', driver({ by: lbBy }));
  assert.deepEqual(units(s, 0), ['lb_aurum', 'lb_butler', 'lb_warden_u'], '4. Warden is a Zombie unit');
  assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'with Aurum, Warden destroyed a unit (not just a Spell or Trap)');
  // The opponent destroys Aurum. Its Echo sends Warden (a Trap that became a unit) and summons Aurum back.
  const au = unitOf(s, 0, 'lb_aurum'), w = unitOf(s, 0, 'lb_warden_u');
  place(s, au, 'grave');
  act(s, 0, 'act', 'lb_aurum', driver({ by: lbBy, pick: picks({ 'lb_aurum:cost': ['lb_warden_u'] }) }));
  assert.equal(s.cards[w].id, 'lb_warden', 'Warden left the field and is a Trap again');
  assert.equal(s.cards[w].zone, 'grave');
  assert.ok(units(s, 0).includes('lb_aurum'), 'Aurum went to the hand and was summoned again');
  act(s, 0, 'act', 'lb_warden', driver({ by: lbBy }));
  assert.ok(zoneIds(s, 0, 'back').includes('lb_rebuke'), 'Warden\'s Echo set an Aurum Trap');
});

test('Labyrinth without the boss: Butler sets Rebuke; Warden stands up as a Zombie, so Rebuke can negate (no destroy without Aurum)', () => {
  const s = duel({ main: MASTER.labyrinth.main, forge: MASTER.labyrinth.forge, oppMain: ['dd_draft', 'ag_lamplighter'] });
  take(s, 0, 'lb_butler'); take(s, 0, 'lb_warden');
  act(s, 0, 'summon', 'lb_butler', driver({ by: { lb_butler: ['lb_rebuke'] } }));
  act(s, 0, 'setBack', 'lb_warden', driver({}));
  oppTurn(s);
  take(s, 1, 'ag_lamplighter'); take(s, 1, 'dd_draft');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['lb_warden'] } }));
  assert.ok(units(s, 0).includes('lb_warden_u'), 'Warden stood up');
  assert.equal(s.players[1].units.filter((u) => u != null).length, 1, 'without Aurum, Warden can only destroy a Spell or Trap');
  const h = s.players[1].hand.length;
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['lb_rebuke'] } }));
  assert.equal(s.players[1].hand.length, h - 1, 'Rebuke negated Rough Draft (a Zombie: Warden)');
  assert.ok(zoneIds(s, 1, 'grave').includes('dd_draft'));
});

test('Labyrinth recovery after the back row is cleared: Warden -> Procession; Aurum\'s Echo sends it; Procession -> Keeper; Rebuke -> Warden', () => {
  const s = duel({ main: MASTER.labyrinth.main, forge: MASTER.labyrinth.forge });
  for (const id of ['lb_aurum', 'lb_warden', 'lb_procession', 'lb_rebuke']) take(s, 0, id, 'grave');
  act(s, 0, 'act', 'lb_warden', driver({ by: { lb_warden: ['lb_procession'] } }));
  assert.deepEqual(zoneIds(s, 0, 'back'), ['lb_procession']);
  act(s, 0, 'act', 'lb_aurum', driver({ by: lbBy }));
  assert.deepEqual(units(s, 0), ['lb_aurum'], 'Aurum sent the set Procession, went to the hand and was summoned');
  act(s, 0, 'act', 'lb_procession', driver({ by: { lb_procession: ['lb_keeper'] } }));
  act(s, 0, 'act', 'lb_rebuke', driver({ by: { lb_rebuke: ['lb_warden'] } }));
  assert.deepEqual(zoneIds(s, 0, 'back').sort(), ['lb_keeper', 'lb_warden']);
  // Aurum Edict: while you control Aurum, your own grave is sealed too.
  const e = take(s, 0, 'lb_edict', 'back');
  take(s, 0, 'lb_keeper', 'grave');
  assert.ok(!can(s, 0, 'act', 'lb_keeper'), 'Edict + Aurum: no Echo from your grave either');
  place(s, e, 'grave');
  assert.ok(can(s, 0, 'act', 'lb_keeper'), 'with Edict gone, the Echo works again');
});
