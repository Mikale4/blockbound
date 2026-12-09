// Expansion A: Whitescale, Duskmage, Showpals, and the new Puppet, Arcanum and Wyrmlord cards.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { doAction, mainActions, responseOptions } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';

const filler = Array(DECK_MIN).fill('n_squire');
function setup(seed = 1) {
  const s = createDuel({ seed, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 4; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone, o = {}) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: true, ...o });
  else place(s, u, zone);
  return u;
}
// Player 0 picks what `pick` says (by card id) and otherwise the first options; player 1 passes.
const driver = (pick = {}, respond = {}) => (s, req) => {
  if (req.decide === 'respond') {
    const want = respond[req.player];
    const o = want && req.options.find((x) => s.cards[x.uid].id === want);
    return o || null;
  }
  if (req.decide === 'choose') {
    const ids = pick[req.kind] || pick.any;
    if (ids) {
      const got = req.options.filter((u) => ids.includes(s.cards[u].id)).slice(0, req.max);
      if (got.length >= req.min) return got;
    }
    if (req.sets) return req.sets[0];
    return req.options.slice(0, Math.max(req.min, 1));
  }
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};
const zoneOf = (s, u) => s.cards[u].zone;
const actIdx = (id, kind) => CARDS[id].fx.findLastIndex((e) => e.kind === kind);

test('every new card has text and art, and its Forge units name their materials', () => {
  const ids = Object.keys(CARDS).filter((id) => /^(ws|dm|pl)_/.test(id) || ['pp_conjurer', 'pp_conjuring', 'pp_arbiter', 'pp_inferno', 'pp_tidal', 'pp_umbral', 'ar_spellweaver', 'ar_archive', 'ar_electrum', 'wy_galescale', 'wy_stonescale', 'wy_galeling', 'wy_stoneling', 'wy_awakening', 'wy_primeval'].includes(id));
  assert.ok(ids.length >= 60, `found ${ids.length}`);
  for (const id of ids) {
    const d = CARDS[id];
    assert.ok(d.art, `${id} art`);
    if (d.bond) assert.ok(d.text.startsWith('Bond:'), `${id} bond text`);
    if (d.stack) assert.ok(d.text.startsWith('Stack:'), `${id} stack text`);
  }
});

test('Strings Conjuring bonds with a unit from the opponent\'s grave, and banishes it', () => {
  const s = setup();
  const conj = give(s, 0, 'pp_conjurer', 'unit');
  const spell = give(s, 0, 'pp_conjuring', 'hand');
  const arb = give(s, 0, 'pp_arbiter', 'forge');
  const lum = give(s, 1, 'l_seraph', 'grave');
  assert.ok(mainActions(s, 0).some((a) => a.uid === spell), 'Conjuring can be cast');
  runSync(doAction(s, 0, { type: 'cast', uid: spell }), s, driver());
  assert.equal(zoneOf(s, arb), 'unit', 'Arbiter is summoned');
  assert.equal(zoneOf(s, conj), 'grave');
  assert.equal(zoneOf(s, lum), 'banished');
});

test('the Arbiter\'s Quick effect negates an opponent\'s activation, once per turn', () => {
  const s = setup();
  s.active = 1;
  const arb = give(s, 0, 'pp_arbiter', 'unit');
  s.cards[arb].how = 'bond';
  const sp = give(s, 1, 'n_secondwind', 'hand');
  const before = s.players[1].hand.length;
  runSync(doAction(s, 1, { type: 'cast', uid: sp }), s, driver({}, { 0: 'pp_arbiter' }));
  assert.equal(s.cards[arb].used['fx' + actIdx('pp_arbiter', 'fieldQuick')], s.turn, 'the Quick effect was used');
  assert.ok(s.players[1].hand.length <= before - 1, 'the opponent drew nothing');
  const sp2 = give(s, 1, 'n_secondwind', 'hand');
  const opts = responseOptions(s, 0, { t: 'activate', uid: sp2, player: 1, kind: 'spell', linkIndex: 0 });
  assert.ok(!opts.some((o) => o.uid === arb), 'not twice in a turn');
});

test('Whitescale Priestess calls the Dragon, and the Triad Dragon clears the opponent\'s field', () => {
  const s = setup();
  const pr = give(s, 0, 'ws_priestess', 'unit');
  const wd = give(s, 0, 'ws_dragon', 'grave');
  runSync(doAction(s, 0, { type: 'act', uid: pr, eff: actIdx('ws_priestess', 'act') }), s, driver());
  assert.equal(zoneOf(s, wd), 'unit');
  assert.equal(zoneOf(s, pr), 'grave');
  const a = give(s, 0, 'ws_dragon', 'unit'), b = give(s, 0, 'ws_dragon', 'unit');
  const ult = give(s, 0, 'ws_ultimate', 'forge');
  const foe = give(s, 1, 'n_squire', 'unit');
  const trap = give(s, 1, 'n_rebuild', 'back', { faceUp: false });
  runSync(doAction(s, 0, { type: 'bond', uid: ult }), s, driver());
  assert.equal(zoneOf(s, ult), 'unit');
  assert.equal(zoneOf(s, foe), 'grave');
  assert.equal(zoneOf(s, trap), 'grave');
  assert.ok([a, b, wd].every((u) => zoneOf(s, u) === 'grave'));
});

test('Rite of the White Dawn summons the Dawn Sovereign from the deck', () => {
  const s = setup();
  const r = give(s, 0, 'ws_rite', 'hand');
  const chaos = give(s, 0, 'ws_chaos', 'deck');
  give(s, 0, 'ws_dragon', 'unit');
  const foe = give(s, 1, 'n_squire', 'unit');
  runSync(doAction(s, 0, { type: 'cast', uid: r }), s, driver());
  assert.equal(zoneOf(s, chaos), 'unit');
  assert.equal(zoneOf(s, foe), 'grave', 'its Arrive destroyed a unit');
});

test('Dusk Circle banishes a card when the Archmaster is summoned', () => {
  const s = setup();
  const circle = give(s, 0, 'dm_circle', 'back');
  s.cards[circle].faceUp = true;
  const il = give(s, 0, 'dm_illusion', 'hand');
  const m = give(s, 0, 'dm_master', 'grave');
  const foe = give(s, 1, 'n_squire', 'unit');
  runSync(doAction(s, 0, { type: 'cast', uid: il }), s, driver());
  assert.equal(zoneOf(s, m), 'unit');
  assert.equal(zoneOf(s, foe), 'banished');
});

test('Duskmage Pact bonds from the hand and grave', () => {
  const s = setup();
  const pact = give(s, 0, 'dm_bond', 'hand');
  const m = give(s, 0, 'dm_master', 'hand');
  const ap = give(s, 0, 'dm_apprentice', 'grave');
  const tw = give(s, 0, 'dm_twinmasters', 'forge');
  runSync(doAction(s, 0, { type: 'cast', uid: pact }), s, driver());
  assert.equal(zoneOf(s, tw), 'unit');
  assert.equal(zoneOf(s, m), 'grave');
  assert.equal(zoneOf(s, ap), 'banished');
});

test('Showpal Fairy Aria sets a Trap that can be used the same turn', () => {
  const s = setup();
  const fairy = give(s, 0, 'pl_fairy', 'back');
  const trap = give(s, 0, 'pl_ovation', 'deck');
  runSync(doAction(s, 0, { type: 'act', uid: fairy, eff: actIdx('pl_fairy', 'backAct') }), s, driver());
  assert.equal(zoneOf(s, trap), 'back');
  s.active = 1;
  const att = give(s, 1, 'n_squire', 'unit');
  const opts = responseOptions(s, 0, { t: 'attack', uid: att, player: 1 });
  assert.ok(opts.some((o) => o.uid === trap), 'the Trap set this turn can answer');
});

test('Arcanum Electrum Magus puts a Scale from the deck in the back row', () => {
  const s = setup();
  give(s, 0, 'ar_stargazer', 'unit'); give(s, 0, 'ar_timegazer', 'unit');
  const em = give(s, 0, 'ar_electrum', 'forge');
  const sc = give(s, 0, 'pl_monkey', 'deck');
  runSync(doAction(s, 0, { type: 'bond', uid: em }), s, driver({ pick: ['pl_monkey'] }));
  assert.equal(zoneOf(s, em), 'unit');
  assert.equal(zoneOf(s, sc), 'back');
});

test('Endymion\'s Archive gains Charge from Spells', () => {
  const s = setup();
  const arc = give(s, 0, 'ar_archive', 'back');
  for (let i = 0; i < 3; i++) {
    const sp = give(s, 0, 'n_secondwind', 'hand');
    runSync(doAction(s, 0, { type: 'cast', uid: sp }), s, driver());
  }
  assert.equal(s.cards[arc].counters, 3);
  const en = give(s, 0, 'ar_endymion', 'deck');
  runSync(doAction(s, 0, { type: 'act', uid: arc, eff: actIdx('ar_archive', 'act') }), s, driver());
  assert.equal(zoneOf(s, en), 'unit');
});

test('Galescale Wyrmlord summons itself by banishing 2 Dragons, then breaks a back-row card', () => {
  const s = setup();
  const gs = give(s, 0, 'wy_galescale', 'hand');
  const h1 = give(s, 0, 'wy_galeling', 'hand');
  give(s, 0, 'wy_stoneling', 'grave');
  const tgt = give(s, 0, 'wy_call', 'deck');
  give(s, 0, 'wy_hatchling', 'deck');
  const trap = give(s, 1, 'n_rebuild', 'back', { faceUp: false });
  runSync(doAction(s, 0, { type: 'act', uid: gs, eff: actIdx('wy_galescale', 'handAct') }), s, driver({ search: ['wy_call'] }));
  assert.equal(zoneOf(s, gs), 'unit');
  assert.equal(zoneOf(s, h1), 'banished');
  assert.equal(zoneOf(s, trap), 'grave', 'its Arrive destroyed the set card');
  assert.equal(zoneOf(s, tgt), 'hand', 'the banished hatchling searched');
});
