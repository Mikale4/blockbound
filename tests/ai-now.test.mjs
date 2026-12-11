// Hand traps that watch the rest of the turn (Moonrise Omen and Night Heron, Swarm Scout, Grudge Imp) are worth more
// the earlier they are used: the AI uses them at its first chance on the opponent's turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { doAction, mainActions, playTurn } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';

const filler = Array(DECK_MIN).fill('n_squire');
function give(s, p, id, zone) { const u = newCard(s, id, p, 'limbo'); place(s, u, zone); return u; }

for (const level of ['normal', 'hard', 'master']) {
  test(`the ${level} AI uses Omen, Night Heron, Swarm Scout and Grudge Imp at the first window of the opponent's turn`, () => {
    const s = createDuel({ seed: 3, first: 0, players: [{ name: 'AI', main: filler }, { name: 'B', main: filler }] });
    s.turn = 4; s.active = 1; s.phase = 'main1';
    const traps = ['mr_omen', 'mr_heron', 'ht_swarmscout', 'ht_grudgeimp'].map((id) => give(s, 0, id, 'hand'));
    const squire = give(s, 1, 'n_squire', 'hand');
    const ai = makeAI(level);
    const drive = (st, req) => {
      if (req.player === 0) return ai(st, req);
      if (req.decide === 'choose') return req.options.slice(0, Math.max(req.min, 1));
      if (req.decide === 'yesno') return true;
      return null;
    };
    const a = mainActions(s, 1).find((x) => x.type === 'summon' && x.uid === squire);
    runSync(doAction(s, 1, a), s, drive);
    for (const u of traps) assert.equal(s.cards[u].zone, 'grave', `${s.cards[u].id} was used at the first window`);
  });
}

test('the AI uses Night Heron right after the opponent draws, like Omen', () => {
  const s = createDuel({ seed: 3, first: 0, players: [{ name: 'AI', main: filler }, { name: 'B', main: filler }] });
  for (const p of [0, 1]) for (const u of s.players[p].hand.splice(0)) place(s, u, 'deck');
  s.turn = 4; s.active = 1;
  const heron = give(s, 0, 'mr_heron', 'hand');
  const ai = makeAI('normal');
  let used = null;
  runSync(playTurn(s), s, (st, req) => {
    if (req.player === 0) {
      const a = ai(st, req);
      if (req.decide === 'respond' && a && used == null) used = req.event.t === 'phase' ? req.event.phase : req.event.t;
      return a;
    }
    if (req.decide === 'choose') return req.options.slice(0, Math.max(req.min, 1));
    if (req.decide === 'yesno') return true;
    return req.decide === 'main' || req.decide === 'battle' ? { type: 'end' } : null;
  });
  assert.equal(used, 'draw', 'used in the Draw Phase window');
  assert.equal(s.cards[heron].zone, 'grave');
});
