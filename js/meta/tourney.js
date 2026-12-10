// Tournaments: a knockout bracket of 8 or 16 duelists. The player can take a seat or leave the
// whole bracket to the CPUs. CPU matches can be simulated (played out instantly by the AI) or watched.
// The state lives in save.tourney so a tournament survives leaving the screen.
import { STARTERS, cpuDecks, cpuList } from '../data/decks.js';
import { RIVAL_NAMES } from '../data/meta.js';
import { createDuel } from '../engine/core.js';
import { tossChoice } from '../data/deckfill.js';
import { duel } from '../engine/rules.js';
import { runSync } from '../engine/runner.js';
import { makeAI } from '../engine/ai.js';

export const SIZES = [8, 16];
export const ROUND_NAMES = { 16: ['Round of 16', 'Quarterfinals', 'Semifinals', 'Final'], 8: ['Quarterfinals', 'Semifinals', 'Final'] };
// What the player earns: each match won, and the title.
export const TOURNEY_PAY = { match: { crystals: 40 }, 8: { crystals: 300, tickets: 1 }, 16: { crystals: 600, tickets: 2 } };

const shuffled = (arr, rnd) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// A CPU entrant's deck: e.list 'master' (Champion list), 'pile' (60-card Pile) or 'starter'.
export function entrantDeck(e) {
  const d = cpuList(e.arch, e.list);
  return { name: e.name, main: d.main.slice(), forge: (d.forge || []).slice() };
}

// o: { size: 8 | 16, playing: bool, level: 'easy'|'normal'|'hard'|'master'|'mix', list: 'master'|'starter'|'mix', me: { name, avatar } }
// The CPU decks are drawn from that pool (cpuDecks: 'master' includes the 60-card Piles), one per archetype.
export function newTourney(o, rnd = Math.random) {
  const size = SIZES.includes(o.size) ? o.size : 8;
  const seen = new Set();
  const decks = shuffled(cpuDecks(o.list === 'master' || o.list === 'starter' ? o.list : 'mix'), rnd)
    .filter((d) => !seen.has(d.arch) && seen.add(d.arch));
  const names = shuffled(RIVAL_NAMES, rnd);
  const levels = ['easy', 'normal', 'hard', 'master'];
  const entrants = [];
  if (o.playing) entrants.push({ me: true, name: (o.me && o.me.name) || 'You', avatar: o.me && o.me.avatar });
  for (let i = 0; entrants.length < size; i++) {
    const { arch, list } = decks[i % decks.length];
    // Champion lists and Piles are played by the Master AI when the level is mixed.
    const level = o.level === 'mix' || !o.level ? (list !== 'starter' ? 'master' : levels[1 + Math.floor(rnd() * 2)]) : o.level;
    const deckName = cpuList(arch, list).name;
    entrants.push({ name: `${names[i % names.length]}`, deckName, arch, list, level, avatar: STARTERS[arch].mascot });
  }
  const seats = shuffled(entrants.map((_, i) => i), rnd);
  const first = [];
  for (let i = 0; i < size; i += 2) first.push({ a: seats[i], b: seats[i + 1], w: null });
  return { size, playing: !!o.playing, entrants, rounds: [first], round: 0, champion: null, paid: false, started: Date.now() };
}

export const roundName = (t, r = t.round) => ROUND_NAMES[t.size][r] || `Round ${r + 1}`;
export const matchesOf = (t, r = t.round) => t.rounds[r] || [];
export const isMine = (t, m) => !!(t.entrants[m.a].me || t.entrants[m.b].me);
export const myMatch = (t) => matchesOf(t).find((m) => m.w == null && isMine(t, m)) || null;
export const pendingCPU = (t) => matchesOf(t).filter((m) => m.w == null && !isMine(t, m));
export const winnerOf = (m) => (m.w == null ? null : m.w === 0 ? m.a : m.b);
// Is the player still in it?
export function stillIn(t) {
  if (!t.playing) return false;
  const me = t.entrants.findIndex((e) => e.me);
  for (const r of t.rounds) for (const m of r) if (m.w != null && (m.a === me || m.b === me) && winnerOf(m) !== me) return false;
  return true;
}

// Record a match result (w: 0 = a won, 1 = b won). When the round is complete the next one is drawn
// up; after the final the champion is set. Returns the new round index (or -1 when it is over).
export function setResult(t, m, w) {
  m.w = w;
  const cur = matchesOf(t);
  if (cur.some((x) => x.w == null)) return t.round;
  const winners = cur.map(winnerOf);
  if (winners.length === 1) { t.champion = winners[0]; return -1; }
  const next = [];
  for (let i = 0; i < winners.length; i += 2) next.push({ a: winners[i], b: winners[i + 1], w: null });
  t.rounds.push(next);
  t.round += 1;
  return t.round;
}

// Play a CPU match out instantly. Returns 0 if a won, 1 if b won. Long duels end on the turn
// limit (the rules decide a winner there), and a step cap guards the rest.
export function simulate(t, m, seed = (Math.random() * 2 ** 31) | 0) {
  const A = t.entrants[m.a], B = t.entrants[m.b];
  // Coin toss: the winner picks first or second by their deck's plan.
  const w = seed & 1;
  const s = createDuel({ seed, first: tossChoice(w, w ? entrantDeck(B) : entrantDeck(A)), players: [entrantDeck(A), entrantDeck(B)] });
  const ais = [makeAI(A.level || 'normal'), makeAI(B.level || 'normal')];
  try { runSync(duel(s), s, (st, req) => ais[req.player](st, req), { maxSteps: 400000 }); } catch { /* step cap: decided on LP below */ }
  if (s.winner == null) s.winner = s.players[0].lp >= s.players[1].lp ? 0 : 1;
  m.turns = s.turn;
  return s.winner;
}
