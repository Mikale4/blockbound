// Expansion C: Coralcode, Bistro, Oathkin, Dinobrawlers, Morphosaurs, Wayfarers, the Verdict Choir,
// new cards for older archetypes, Lush Pastures and the 60-card Piles.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN, DECK_MAX, atkOf } from '../js/engine/core.js';
import { doAction, responseOptions, mainActions } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { PILES } from '../js/data/decks.js';
import { cardLimit } from '../js/data/cards.js';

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
const driver = (pick = {}, respond = {}) => (s, req) => {
  if (req.decide === 'respond') {
    const want = respond[req.player];
    return (want && req.options.find((x) => s.cards[x.uid].id === want)) || null;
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
const fxIdx = (id, kind) => CARDS[id].fx.findLastIndex((e) => e.kind === kind);

test('Bistro Roast Boar is Rite Summoned by its Recipe and sends a 2000+ ATK unit to the grave', () => {
  const s = setup();
  const boar = give(s, 0, 'bi_roast', 'hand');
  give(s, 0, 'bi_chef', 'unit'); give(s, 0, 'bi_sous', 'unit');
  const big = give(s, 1, 's_juggernaut', 'unit');
  const small = give(s, 1, 'n_squire', 'unit');
  const rec = give(s, 0, 'bi_special', 'hand');
  runSync(doAction(s, 0, { type: 'cast', uid: rec }), s, driver({ rite: ['bi_chef', 'bi_sous'] }));
  assert.equal(zoneOf(s, boar), 'unit');
  assert.equal(zoneOf(s, big), 'grave');
  assert.equal(zoneOf(s, small), 'unit', 'Roast Boar only takes a unit with 2000 or more ATK');
});

test('Dinobrawlers come back from the grave only while the opponent controls more units', () => {
  const s = setup();
  const v = give(s, 0, 'db_valeon', 'grave');
  const usable = () => mainActions(s, 0).some((x) => x.uid === v && x.type === 'act');
  assert.ok(!usable(), 'not outnumbered: no Echo');
  give(s, 1, 'n_squire', 'unit');
  assert.ok(usable(), 'outnumbered: Echo is offered');
  runSync(doAction(s, 0, { type: 'act', uid: v, eff: fxIdx('db_valeon', 'echo') }), s, driver());
  assert.equal(zoneOf(s, v), 'unit');
});

test('Morphosaur Alarm costs half your LP and summons a Morphosaur from the deck', () => {
  const s = setup();
  const lp = s.players[0].lp;
  const t = give(s, 0, 'mp_alarm', 'back', { faceUp: false });
  s.cards[t].setTurn = 1;
  const d = give(s, 0, 'mp_kentro', 'deck');
  runSync(doAction(s, 0, { type: 'cast', uid: t }), s, driver());
  assert.equal(s.players[0].lp, lp - Math.floor(lp / 2));
  assert.equal(zoneOf(s, d), 'unit');
});

test('Wayfarer\'s Oath makes a Wayfarer token; with one out, it searches instead', () => {
  const s = setup();
  const o1 = give(s, 0, 'wf_oath', 'hand');
  const dragon = give(s, 0, 'wf_tidedragon', 'deck');
  runSync(doAction(s, 0, { type: 'cast', uid: o1 }), s, driver());
  assert.equal(s.players[0].units.filter((u) => u != null && s.cards[u].id === 'wf_token').length, 1);
  const o2 = give(s, 0, 'wf_oath', 'hand');
  runSync(doAction(s, 0, { type: 'cast', uid: o2 }), s, driver({ search: ['wf_tidedragon'] }));
  assert.equal(zoneOf(s, dragon), 'hand');
  runSync(doAction(s, 0, { type: 'act', uid: dragon, eff: fxIdx('wf_tidedragon', 'handAct') }), s, driver());
  assert.equal(zoneOf(s, dragon), 'unit', 'the Tide Dragon travels with the token');
});

test('Verdict Sentinel lets a Counter Trap be used the turn it is set, and the High Judge draws for it', () => {
  const s = setup();
  s.active = 1;
  give(s, 0, 'vc_sentinel', 'unit');
  const judge = give(s, 0, 'vc_judge', 'unit');
  const tr = give(s, 0, 'vc_exile', 'back', { faceUp: false });
  s.cards[tr].setTurn = s.turn;
  const sp = give(s, 1, 'n_secondwind', 'hand');
  const opts = responseOptions(s, 0, { t: 'activate', uid: sp, player: 1, kind: 'spell', linkIndex: 0 });
  assert.ok(opts.some((o) => o.uid === tr), 'the Counter Trap can answer the Spell this turn');
  const hand = s.players[0].hand.length;
  runSync(doAction(s, 1, { type: 'cast', uid: sp }), s, driver({}, { 0: 'vc_exile' }));
  assert.equal(zoneOf(s, sp), 'banished');
  assert.equal(s.players[0].hand.length, hand + 1, 'High Judge drew a card');
  assert.ok(judge != null);
});

test('Lush Pastures mills the difference between the two decks', () => {
  const s = setup();
  for (let i = 0; i < 10; i++) give(s, 0, 'n_squire', 'deck');
  const diff = s.players[0].deck.length - s.players[1].deck.length;
  const grave = s.players[0].grave.length;
  const lp = give(s, 0, 'lp_pastures', 'hand');
  runSync(doAction(s, 0, { type: 'cast', uid: lp }), s, driver());
  assert.equal(s.players[0].grave.length, grave + diff + 1);
});

test('the 60-card Piles are legal 60-card decks', () => {
  assert.ok(Object.keys(PILES).length >= 4);
  for (const [arch, p] of Object.entries(PILES)) {
    assert.equal(p.main.length, DECK_MAX, `${arch} has ${p.main.length} cards`);
    const counts = {};
    for (const id of [...p.main, ...p.forge]) { assert.ok(CARDS[id], `${arch}: ${id} exists`); counts[id] = (counts[id] || 0) + 1; }
    for (const [id, n] of Object.entries(counts)) assert.ok(n <= cardLimit(id), `${arch}: ${id} within limit`);
  }
});
