// The AI and hand traps: answers are saved for summons the opponent cannot simply repeat.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { doAction, duel } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';

const filler = Array(DECK_MIN).fill('n_squire');
// Player 1 is taking their turn (Main Phase 1); player 0 holds the hand trap.
function setup(seed = 1) {
  const s = createDuel({ seed, first: 1, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 4; s.active = 1; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit') place(s, u, 'unit', { side: p });
  else place(s, u, zone);
  return u;
}
const ender = (s, req) => {
  if (req.decide === 'choose') return req.options.slice(0, req.min);
  if (req.decide === 'respond') return null;
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};
// Player 0's answers come from the AI; player 1 just plays.
const withAI = (level) => { const ai = makeAI(level); return (s, req) => (req.player === 0 && req.decide === 'respond' ? ai(s, req) : ender(s, req)); };

for (const level of ['normal', 'auto']) {
  test(`${level}: Undertow Siren is not wasted on a unit that can just be Normal Summoned again`, () => {
    const s = setup(3);
    const siren = give(s, 0, 't_siren', 'hand');
    const sq = give(s, 1, 'n_squire', 'hand');
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'wb_raider', 'hand');
    runSync(doAction(s, 1, { type: 'summon', uid: sq }), s, withAI(level));
    assert.equal(s.cards[siren].zone, 'hand', 'Siren is kept');
  });

  test(`${level}: Undertow Siren answers a Forge summon`, () => {
    const s = setup(4);
    const siren = give(s, 0, 't_siren', 'hand');
    give(s, 1, 'n_squire', 'unit'); // Tier 4
    give(s, 1, 'cs_bosun', 'unit'); // Tier 3
    const zig = give(s, 1, 'n_ziggurat', 'forge');
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'wb_raider', 'hand');
    runSync(doAction(s, 1, { type: 'stack', uid: zig }), s, withAI(level));
    assert.equal(s.cards[siren].zone, 'grave', 'Siren was used');
    assert.equal(s.cards[zig].zone, 'forge', 'the Monolith went back to the Forge');
  });

  test(`${level}: Undertow Siren answers a summon that needed an offering`, () => {
    const s = setup(5);
    const siren = give(s, 0, 't_siren', 'hand');
    give(s, 1, 'n_squire', 'unit');
    const ogre = give(s, 1, 'wb_ogre', 'hand'); // Tier 6: 1 offering
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'wb_raider', 'hand');
    runSync(doAction(s, 1, { type: 'summon', uid: ogre }), s, withAI(level));
    assert.equal(s.cards[siren].zone, 'grave', 'Siren was used');
    assert.equal(s.cards[ogre].zone, 'hand');
  });

  test(`${level}: Oneira wipes the attacker's board on the first attack`, () => {
    const s = setup(6);
    const oneira = give(s, 0, 'mg_oneira', 'hand');
    const a = give(s, 1, 'n_squire', 'unit');
    const b = give(s, 1, 'wb_ogre', 'unit');
    for (const u of [a, b]) s.cards[u].faceUp = true;
    const ai = makeAI(level);
    let attacked = false;
    // Player 1's turn through the real turn loop: straight to battle, one attack, then stop.
    runSync((function* () { s.phase = 'start'; yield* duel(s); })(), s, (st, req) => {
      if (req.player === 0 && req.decide === 'respond') return ai(st, req);
      if (req.decide === 'main' && st.active === 1) return attacked ? (st.winner = 0, { type: 'end' }) : { type: 'battle' };
      if (req.decide === 'battle' && !attacked && req.attacks.length) { attacked = true; return { type: 'attack', uid: a, target: null }; }
      return ender(st, req);
    }, { maxSteps: 4000 });
    assert.ok(attacked);
    assert.equal(s.cards[oneira].zone, 'grave', 'Oneira was used');
    assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'their units are gone');
  });
}
