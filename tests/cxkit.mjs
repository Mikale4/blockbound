// Helpers for the combo-expansion tests: build a duel from exact lists, put cards where a line needs
// them, and drive choices by card id so each test reads like the combo it checks.
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard } from '../js/engine/core.js';
import { doAction, mainActions } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';

export const expand = (list) => list.flatMap(([id, n]) => Array(n).fill(id));
// A duel on turn 1 (or `turn`), player 0's Main Phase, both hands empty.
export function duel({ main = [], forge = [], oppMain = [], oppForge = [], seed = 7, turn = 1 } = {}) {
  const fill = (l) => (l.length >= 40 ? l : [...l, ...Array(40 - l.length).fill('n_squire')]);
  const s = createDuel({ seed, first: 0, players: [{ name: 'A', main: fill(main), forge }, { name: 'B', main: fill(oppMain), forge: oppForge }] });
  s.turn = turn; s.active = 0; s.phase = 'main1';
  return s;
}
// Move a card with this id from the player's deck (or make one) into `zone`.
export function take(s, p, id, zone = 'hand', o = {}) {
  let u = s.players[p].deck.find((x) => s.cards[x].id === id) ?? s.players[p].forge.find((x) => s.cards[x].id === id);
  if (u == null) u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: true, ...o });
  else place(s, u, zone, o);
  return u;
}
export const idOf = (s, u) => s.cards[u].id;
export const ids = (s, list) => list.map((u) => s.cards[u].id);
export const zoneIds = (s, p, zone) => (zone === 'unit' ? s.players[p].units.filter((u) => u != null) : zone === 'back' ? s.players[p].back.filter((u) => u != null) : s.players[p][zone]).map((u) => s.cards[u].id);

// A driver: `prefer` lists card ids in order of preference for every choice; `respond` (per player)
// is a list of card ids that player answers with when it can; yes/no questions get `yes`.
// `by` gives a choice made by one card its own preference list: { sourceCardId: [ids] }.
export function driver({ prefer = [], respond = {}, yes = true, pick = null, by = {} } = {}) {
  let list = prefer;
  const rank = (s, u) => { const i = list.indexOf(s.cards[u] ? s.cards[u].id : ''); return i < 0 ? 999 : i; };
  return (s, req) => {
    const src = req.source != null && s.cards[req.source] ? s.cards[req.source].id : null;
    list = src && by[src] ? by[src] : prefer;
    if (req.decide === 'respond' || req.decide === 'response') {
      const want = respond[req.player] || [];
      const o = (req.options || []).find((x) => want.includes(s.cards[x.uid].id));
      return o || null;
    }
    if (req.decide === 'yesno') return typeof yes === 'function' ? yes(s, req) : yes;
    if (req.decide === 'choose') {
      if (pick) { const r = pick(s, req); if (r !== undefined) return r; }
      if (req.sets && req.sets.length) {
        const best = req.sets.slice().sort((a, b) => a.reduce((n, u) => n + rank(s, u), 0) - b.reduce((n, u) => n + rank(s, u), 0))[0];
        return best;
      }
      // Discards and costs give up the least wanted cards first.
      const away = req.kind === 'discard' || req.kind === 'cost';
      const opts = req.options.slice().sort((a, b) => (away ? rank(s, b) - rank(s, a) : rank(s, a) - rank(s, b)));
      return opts.slice(0, Math.max(req.min, req.max ? Math.min(req.max, Math.max(req.min, 1)) : 1));
    }
    return { type: 'end' };
  };
}
export const run = (s, gen, drv) => runSync(gen, s, drv);
// Do the main action of `type` for the card with this id (and effect index `eff`, for acts).
export function act(s, p, type, id, drv, eff = null) {
  const a = mainActions(s, p).find((x) => x.type === type && s.cards[x.uid].id === id && (eff == null || x.eff === eff));
  if (!a) throw new Error(`no ${type} action for ${id}: ${mainActions(s, p).map((x) => `${x.type}:${s.cards[x.uid] ? s.cards[x.uid].id : ''}`).join(', ')}`);
  run(s, doAction(s, p, a), drv);
  return a;
}
export const can = (s, p, type, id) => mainActions(s, p).some((x) => x.type === type && x.uid != null && s.cards[x.uid] && s.cards[x.uid].id === id);
export const lp = (s, p) => s.players[p].lp;
export const def = (id) => CARDS[id];
