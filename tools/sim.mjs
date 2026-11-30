// AI-vs-AI duels between every pair of decks, for balance and crash testing.
//   node tools/sim.mjs [games-per-pair] [level] [master|starter] [only=deck,deck]
// With only=..., just the pairs that include one of those decks are played.
import '../js/data/cards.js';
import { createDuel } from '../js/engine/core.js';
import { duel } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';
import { STARTERS, MASTER } from '../js/data/decks.js';

const games = Number(process.argv[2] || 6);
const level = process.argv[3] || 'normal';
const pool = process.argv[4] === 'master' ? MASTER : STARTERS;
const keys = Object.keys(pool);
const onlyArg = process.argv.find((x) => x.startsWith('only='));
const only = onlyArg ? onlyArg.slice(5).split(',') : null;

export function play(a, b, seed, levels = [level, level]) {
  const s = createDuel({ seed, players: [{ name: a.name, main: a.main, forge: a.forge }, { name: b.name, main: b.main, forge: b.forge }] });
  const ais = [makeAI(levels[0]), makeAI(levels[1])];
  runSync(duel(s), s, (st, req) => ais[req.player](st, req), { maxSteps: 200000 });
  return s;
}

const wins = Object.fromEntries(keys.map((k) => [k, 0]));
const played = Object.fromEntries(keys.map((k) => [k, 0]));
let turns = 0, n = 0, firstWins = 0;
const t0 = Date.now();
for (let i = 0; i < keys.length; i++) {
  for (let j = i + 1; j < keys.length; j++) {
    if (only && !only.includes(keys[i]) && !only.includes(keys[j])) continue;
    for (let g = 0; g < games; g++) {
      const swap = g % 2 === 1;
      const A = swap ? keys[j] : keys[i], B = swap ? keys[i] : keys[j];
      const s = play(pool[A], pool[B], 1000 + g * 7919 + i * 31 + j);
      played[A]++; played[B]++;
      if (s.winner === 0) wins[A]++;
      else if (s.winner === 1) wins[B]++;
      if (s.winner != null && s.winner >= 0) {
        const firstPlayer = (s.turn % 2 === 1) ? s.active : 1 - s.active;
        if (s.winner === firstPlayer) firstWins++;
      }
      turns += s.turn; n++;
    }
  }
}
console.log(`${n} duels, ${((Date.now() - t0) / n).toFixed(0)} ms each, average ${(turns / n).toFixed(1)} turns, first player won ${(100 * firstWins / n).toFixed(0)}%`);
for (const k of keys) if (played[k] && (!only || only.includes(k))) console.log(`${k.padEnd(8)} ${(100 * wins[k] / played[k]).toFixed(0).padStart(3)}%  (${wins[k]}/${played[k]})`);
