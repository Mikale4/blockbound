// Expansions D, E and F: the Torii crow's skipped Draw Phase, Doodle World Deluxe, Mirrorveil Rites,
// Merrow giants, Hollowhand, the Hellsmiths, the Tomb Seers, Primal Rescue Hare and some of the new
// cards for older decks.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN, bondValid } from '../js/engine/core.js';
import { doAction, drawPhase, attack, destroy } from '../js/engine/rules.js';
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
const driver = (pick = {}) => (s, req) => {
  if (req.decide === 'respond') return null;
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
const fxIdx = (id, kind) => CARDS[id].fx.findIndex((e) => e.kind === kind);
const emptyHand = (s, p) => { for (const u of s.players[p].hand.slice()) place(s, u, 'deck'); };

test('Torii Three-Legged Crow: a direct hit makes the opponent skip their next Draw Phase only', () => {
  const s = setup();
  const crow = give(s, 0, 'to_crow', 'unit');
  emptyHand(s, 1);
  s.phase = 'battle';
  runSync(attack(s, 0, crow, null), s, driver());
  s.turn += 1; s.active = 1;
  runSync(drawPhase(s, 1), s, driver());
  assert.equal(s.players[1].hand.length, 0, 'no draw on their next turn');
  s.turn += 2;
  runSync(drawPhase(s, 1), s, driver());
  assert.equal(s.players[1].hand.length, 5, 'they draw as usual after that');
});

test('Doodle Copycat puts Doodle World Deluxe into play, which counts as Doodle World', () => {
  const s = setup();
  const cat = give(s, 0, 'dd_copycat', 'unit');
  const fodder = give(s, 0, 'n_squire', 'unit');
  const deluxe = give(s, 0, 'dd_deluxe', 'deck');
  assert.ok(!CARDS.dd_goblin.summonCond(s), 'no Doodle World yet');
  runSync(doAction(s, 0, { type: 'act', uid: cat, eff: fxIdx('dd_copycat', 'act') }), s, driver({ cost: ['n_squire'] }));
  assert.equal(s.terrains[0], deluxe);
  assert.equal(zoneOf(s, fodder), 'grave', 'the offered unit');
  assert.ok(CARDS.dd_goblin.summonCond(s), 'Doodle units can be summoned in Doodle World Deluxe');
});

test('Mirrorveil Seer fetches the Mirror, which Rite Summons using the hand and the grave', () => {
  const s = setup();
  emptyHand(s, 0);
  const seer = give(s, 0, 'mv_seer', 'hand');
  const mirror = give(s, 0, 'mv_mirror', 'deck');
  runSync(doAction(s, 0, { type: 'act', uid: seer, eff: fxIdx('mv_seer', 'handAct') }), s, driver());
  assert.equal(zoneOf(s, seer), 'grave');
  assert.equal(zoneOf(s, mirror), 'hand');
  const lancer = give(s, 0, 'mv_lancer', 'hand');
  const shard = give(s, 0, 'mv_shard', 'unit');
  const hand = s.players[0].hand.length;
  runSync(doAction(s, 0, { type: 'cast', uid: mirror }), s, driver({ rite: ['mv_shard', 'mv_seer'] }));
  assert.equal(zoneOf(s, lancer), 'unit', 'Shardling (counts as Tier 4) + Seer (Tier 3) cover Tier 6');
  assert.equal(s.cards[lancer].how, 'rite');
  assert.equal(zoneOf(s, seer), 'banished', 'grave offerings are banished');
  assert.equal(zoneOf(s, shard), 'grave');
  assert.equal(s.players[0].hand.length, hand - 2 + 1, 'Mirror and Lancer left the hand; Shardling drew 1');
});

test('Merrow giants summon themselves by sending 2 Tide units from the hand', () => {
  const s = setup();
  emptyHand(s, 0);
  const titan = give(s, 0, 'me_titan', 'hand');
  const a = give(s, 0, 'me_marksman', 'hand');
  const b = give(s, 0, 'me_dragoon', 'hand');
  const fetched = give(s, 0, 'me_spear', 'deck');
  runSync(doAction(s, 0, { type: 'act', uid: titan, eff: fxIdx('me_titan', 'handAct') }), s, driver({ discard: ['me_marksman', 'me_dragoon'] }));
  assert.equal(zoneOf(s, titan), 'unit');
  assert.equal(zoneOf(s, a), 'grave');
  assert.equal(zoneOf(s, b), 'grave');
  assert.equal(zoneOf(s, fetched), 'hand', 'the Titan (or the Dragoon) added a Merrow unit');
});

test('Hollowhand Guardian cannot be destroyed by effects while its controller\'s hand is empty', () => {
  const s = setup();
  emptyHand(s, 0);
  const g = give(s, 0, 'hh_guard', 'unit');
  runSync(destroy(s, [g], 'effect', 1), s, driver());
  assert.equal(zoneOf(s, g), 'unit', 'empty hand: safe');
  give(s, 0, 'n_squire', 'hand');
  runSync(destroy(s, [g], 'effect', 1), s, driver());
  assert.equal(zoneOf(s, g), 'grave', 'a card in hand: no protection');
});

test('Hellsmith Ember Hymn is a Bond of 1 Lumen Fiend', () => {
  const s = setup();
  const fiend = give(s, 0, 'py_hellsmith', 'unit');
  const squire = give(s, 0, 'n_squire', 'unit');
  assert.ok(bondValid(s, CARDS.py_requiem, [fiend]));
  assert.ok(!bondValid(s, CARDS.py_requiem, [squire]));
  assert.ok(!bondValid(s, CARDS.py_requiem, [fiend, squire]));
});

test('Tomb Seer Keeper summons itself when sent from the hand to the grave (by Hollow Out)', () => {
  const s = setup();
  emptyHand(s, 0);
  const keeper = give(s, 0, 'lm_keeper', 'hand');
  const out = give(s, 0, 'hh_hollowout', 'hand');
  const theirs = give(s, 1, 'n_squire', 'grave');
  runSync(doAction(s, 0, { type: 'cast', uid: out }), s, driver());
  assert.equal(zoneOf(s, keeper), 'unit');
  assert.equal(zoneOf(s, theirs), 'deck', 'summoned from the grave: it shuffles their grave cards into the deck');
});

test('Primal Rescue Hare summons 2 copies of the same plain unit, which cannot attack this turn', () => {
  const s = setup();
  const hare = give(s, 0, 'pr_hare', 'unit');
  const deckSabres = [give(s, 0, 'pr_sabre', 'deck'), give(s, 0, 'pr_sabre', 'deck')];
  runSync(doAction(s, 0, { type: 'act', uid: hare, eff: fxIdx('pr_hare', 'act') }), s, driver({ pick: ['pr_sabre'] }));
  assert.equal(zoneOf(s, hare), 'banished');
  for (const u of deckSabres) {
    assert.equal(zoneOf(s, u), 'unit');
    assert.equal(s.cards[u].flags.noAttack, s.turn);
  }
});

test('Lovelorn Wraith is a Guard that survives battle and reflects the attacker\'s ATK', () => {
  const s = setup();
  const w = give(s, 0, 'lv_wraith', 'unit');
  const a = give(s, 1, 's_juggernaut', 'unit');
  s.active = 1; s.phase = 'battle';
  const lp = s.players[1].lp;
  runSync(attack(s, 1, a, w), s, driver());
  assert.equal(zoneOf(s, w), 'unit');
  assert.equal(s.players[1].lp, lp - CARDS.s_juggernaut.atk);
});

test('Labyrinth Footman draws a card when its controller activates a Trap', () => {
  const s = setup();
  give(s, 0, 'lb_footman', 'unit');
  const butler = give(s, 0, 'lb_butler', 'grave');
  const t = give(s, 0, 'lb_banquet', 'back', { faceUp: false });
  s.cards[t].setTurn = 1;
  const hand = s.players[0].hand.length;
  runSync(doAction(s, 0, { type: 'cast', uid: t }), s, driver());
  assert.equal(zoneOf(s, butler), 'unit');
  assert.equal(s.players[0].hand.length, hand + 1);
});
