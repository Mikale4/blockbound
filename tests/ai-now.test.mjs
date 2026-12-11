// Hand traps that watch the rest of the turn (Moonrise Omen, Swarm Scout, Grudge Imp) are worth more
// the earlier they are used: the AI uses them at its first chance on the opponent's turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { doAction, mainActions } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';

const filler = Array(DECK_MIN).fill('n_squire');
function give(s, p, id, zone) { const u = newCard(s, id, p, 'limbo'); place(s, u, zone); return u; }

for (const level of ['normal', 'hard', 'master']) {
  test(`the ${level} AI uses Omen, Swarm Scout and Grudge Imp at the first window of the opponent's turn`, () => {
    const s = createDuel({ seed: 3, first: 0, players: [{ name: 'AI', main: filler }, { name: 'B', main: filler }] });
    s.turn = 4; s.active = 1; s.phase = 'main1';
    const traps = ['mr_omen', 'ht_swarmscout', 'ht_grudgeimp'].map((id) => give(s, 0, id, 'hand'));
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
