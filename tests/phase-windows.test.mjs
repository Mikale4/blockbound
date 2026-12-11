// Phase changes, as in the card game: the turn player acts first in every phase, and when they move on
// (after the Draw Phase draw, and leaving Main Phase 1, the Battle Phase or Main Phase 2) the opponent
// may use a fast effect. If they do, the turn player acts again in the same phase.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { mainActions, playTurn } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';

const filler = Array(DECK_MIN).fill('n_squire');
function give(s, p, id, zone) { const u = newCard(s, id, p, 'limbo'); place(s, u, zone); return u; }
function setup() {
  const s = createDuel({ seed: 5, first: 0, players: [{ name: 'AI', main: filler }, { name: 'B', main: filler }] });
  for (const p of [0, 1]) for (const u of s.players[p].hand.splice(0)) place(s, u, 'deck');
  s.turn = 4; s.active = 1;
  return s;
}
// Player 1 plays the turn from a script of main-phase choices; player 0 is the AI.
function play(s, script, level = 'normal') {
  const ai = makeAI(level), log = { used: [], offered: [], mains: [] };
  const drive = (st, req) => {
    if (req.player === 0) {
      if (req.decide === 'respond') log.offered.push(req.event.t === 'phase' ? req.event.phase : req.event.t);
      const a = ai(st, req);
      if (req.decide === 'respond' && a) log.used.push([st.cards[a.uid].id, req.event.t === 'phase' ? req.event.phase : req.event.t]);
      return a;
    }
    if (req.decide === 'main') { log.mains.push(st.phase); return script(st, req) || { type: 'end' }; }
    if (req.decide === 'battle') return { type: 'end' };
    if (req.decide === 'choose') return req.options.slice(0, Math.max(req.min, 1));
    if (req.decide === 'yesno') return true;
    return null;
  };
  runSync(playTurn(s), s, drive);
  return log;
}

test('after the Draw Phase draw the opponent can answer: the AI uses Moonrise Omen there, and it counts the first search', () => {
  const s = setup();
  const omen = give(s, 0, 'mr_omen', 'hand');
  give(s, 1, 'e_nest', 'hand');
  const unit = give(s, 1, 'e_cinderling', 'deck');
  const deck = s.players[1].deck; // draws come off the end: keep the Cinder unit at the bottom for the search
  deck.splice(deck.indexOf(unit), 1); deck.unshift(unit);
  const log = play(s, (st) => mainActions(st, 1).find((a) => a.type === 'cast' && st.cards[a.uid].id === 'e_nest'));
  assert.deepEqual(log.used[0], ['mr_omen', 'draw'], 'Omen was used in the Draw Phase, before the opponent did anything');
  assert.equal(s.cards[omen].zone, 'grave');
  assert.equal(s.cards[unit].zone, 'hand', 'the opponent searched in Main Phase 1');
  assert.equal(s.players[0].hand.length, 1, 'Omen drew 1 for that search');
});

test('Swarm Scout keeps its Main Phase limit: not offered after the draw; the AI uses it when the opponent tries to leave Main Phase 1, and they play on', () => {
  const s = setup();
  const scout = give(s, 0, 'ht_swarmscout', 'hand');
  let n = 0;
  const log = play(s, (st) => {
    n++;
    if (n === 1) return { type: 'end' }; // try to leave Main Phase 1 at once
    if (n === 2) return mainActions(st, 1).find((a) => a.type === 'summon');
    return { type: 'end' };
  });
  assert.ok(!log.offered.includes('draw'), 'no Draw Phase window: Swarm Scout is Main Phase only');
  assert.deepEqual(log.used[0], ['ht_swarmscout', 'main1'], 'used as the opponent tried to leave Main Phase 1');
  assert.equal(s.cards[scout].zone, 'grave');
  assert.deepEqual(log.mains.slice(0, 3), ['main1', 'main1', 'main1'], 'the turn player acted again in Main Phase 1');
  assert.equal(s.players[0].hand.length, 1, 'their Normal Summon then drew 1');
});

test('no window opens when the opponent has nothing to use', () => {
  const s = setup();
  give(s, 0, 'n_squire', 'hand');
  const log = play(s, () => null);
  assert.deepEqual(log.offered, []);
});
