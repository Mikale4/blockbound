// Filling a deck's empty slots, and each deck's plan for the coin toss.
// Used by the Starter and Champion lists (decks.js), Auto-fill (save.js) and the coin toss (duel.js).
//
// Every deck has a plan: go FIRST (build a board behind Traps, protection and draw power) or go
// SECOND (break the board the opponent built, with removal, hand traps and Ambush). The plan is read
// from the deck's own archetype cards.
//
// Order of preference for an empty main-deck slot:
//   1. the deck's own archetype cards (more copies, then the ones it is missing), leaving a few
//      slots free for the next step;
//   2. the generic main-deck cards below (hand traps, Ambush and draw power), in the order the
//      deck's plan prefers: draw power first for going first, answers first for going second;
//   3. only if still short: other archetypes' units of the deck's kin and Element.
// Generic Spells, Traps and vanilla units (Sinkhole, Second Wind, Treasure Map and the like) are
// never used to pad a deck.
import { CARDS } from '../engine/core.js';
import { COLLECTIBLE, ARCHES, ELEMENTS, cardLimit } from './cards.js';

// ------------------------------------------------------------------ the generic cards
// Main-deck cards any deck may run, with how many copies a deck takes. Some come from an archetype
// but work in any deck.
const DRAW = [['vs_bloodrite', 3], ['ht_grudgeimp', 2], ['mg_echo', 2], ['vs_feast', 2]];
const ANSWERS = [
  ['ht_gamma', 2], ['ht_bell', 2], ['ht_ogre', 2], ['t_siren', 2], ['mg_dragon', 2], ['ht_reaper', 2],
  ['ht_puff', 2], ['ht_marsh', 2], ['py_coil', 2], ['n_nullwisp', 2],
  ['cs_morrow', 1], ['mg_illusoria', 1], ['k9_chief', 1], ['ht_starfall', 1], ['mg_oneira', 1],
];
// Ashmark Exile Albin only works with Ashmark Forge units in the Forge, so it comes last and brings them.
const ALBIN = 'br_albin';
export const ASHMARK_FORGE = [['br_mirrorjade', 1], ['br_titan', 1], ['br_dragonemperor', 1]];
export const GENERIC_MAIN = [...DRAW, ...ANSWERS, [ALBIN, 2]].map(([id]) => id);
const GENERIC = new Set(GENERIC_MAIN);

// The order each plan reaches for them: [id, copies so far]. Repeating an id raises its copies.
const ORDER = {
  first: [['vs_bloodrite', 2], ['ht_grudgeimp', 2], ['mg_echo', 2], ['ht_gamma', 2], ['ht_bell', 2], ['ht_ogre', 2], ['mg_oneira', 1],
    ['vs_feast', 1], ['t_siren', 2], ['n_nullwisp', 2], ['ht_reaper', 2], ['mg_dragon', 1], ['cs_morrow', 1], ['mg_illusoria', 1],
    ['k9_chief', 1], ['ht_marsh', 2], ['ht_puff', 1], ['py_coil', 1], ['vs_bloodrite', 3], ['vs_feast', 2], ['ht_puff', 2], ['py_coil', 2],
    ['mg_dragon', 2], ['ht_starfall', 1], [ALBIN, 2]],
  second: [['ht_gamma', 2], ['ht_bell', 2], ['ht_ogre', 2], ['t_siren', 2], ['mg_dragon', 2], ['mg_oneira', 1], ['ht_reaper', 2], ['cs_morrow', 1],
    ['mg_illusoria', 1], ['k9_chief', 1], ['ht_puff', 2], ['ht_marsh', 2], ['py_coil', 2], ['ht_grudgeimp', 2], ['vs_bloodrite', 2],
    ['n_nullwisp', 2], ['mg_echo', 1], ['vs_feast', 1], ['ht_starfall', 1], ['mg_echo', 2], ['vs_bloodrite', 3], ['vs_feast', 2], [ALBIN, 2]],
};
// Free slots kept for the generic cards when the archetype could fill the whole deck by itself.
export const RESERVE = { starter: { first: 4, second: 6 }, champion: { first: 6, second: 9 } };

// Generic Forge units: one set builds a board when going first (draw, Ward, protection), the other
// answers a board the opponent has already built when going second.
export const FORGE_FIRST = [['fg_relay', 3], ['fg_handforge', 3], ['fb_tree', 2], ['n_omnicube', 2], ['fg_paragon', 1], ['n_lastblock', 1]];
export const FORGE_SECOND = [['fg_rapid', 1], ['n_ziggurat', 3], ['n_chimera', 3], ['n_eclipse', 3], ['n_skyreach', 2], ['fg_stormheart', 1]];

const SECOND_SET = new Set(FORGE_SECOND.map(([id]) => id));
export const isGenericFiller = (id) => GENERIC.has(id);
// A generic main-deck card that only pads a deck: no archetype, and not one of the cards above.
export const isPadding = (id) => !!CARDS[id] && !CARDS[id].arch && !CARDS[id].mono && !GENERIC.has(id);

const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
const words = (s) => s.toLowerCase();

// ------------------------------------------------------------------ archetype profile
const profiles = new Map();
export function profileOf(arch) {
  if (profiles.has(arch)) return profiles.get(arch);
  const cards = COLLECTIBLE.map((id) => CARDS[id]).filter((d) => d.arch === arch && !d.token);
  const units = cards.filter((d) => d.kind === 'unit' && !d.mono);
  const kin = {}, el = {};
  for (const d of units) { kin[d.kin] = (kin[d.kin] || 0) + 1; el[d.el] = (el[d.el] || 0) + 1; }
  const text = words(cards.map((d) => d.text || '').join(' \n '));
  const says = (w) => !!w && new RegExp(`\\b${w.toLowerCase()}s?\\b`).test(text);
  const p = {
    arch, cards, n: Math.max(1, units.length), kin, el, text,
    saysKin: (k) => says(k),
    saysEl: (e) => !!ELEMENTS[e] && says(ELEMENTS[e].name),
    equip: /equip/.test(text), token: /token/.test(text),
  };
  profiles.set(arch, p);
  return p;
}

// ------------------------------------------------------------------ going first or second
// Leaning towards going first: Traps and Lasting cards set up before the opponent moves, walls and
// protection, and combo engines that summon from the deck. Towards going second: answers to a
// board already built (removal of the opponent's cards, Flash and Ambush), burn and direct attacks.
function leanOf(cards) {
  let first = 0, second = 0;
  for (const d of cards) {
    const t = words(d.text || '');
    const kinds = (d.fx || []).map((e) => e.kind);
    if (d.kind === 'trap') first += 1;
    if (d.kind === 'spell' && (d.sub === 'cont' || d.sub === 'terrain')) first += 0.6;
    if (/cannot be destroyed|\bward\b|\bguard\b/.test(t) || (d.kw || []).some((k) => k === 'ward' || k === 'guard')) first += 0.6;
    if (/\bset\b/.test(t)) first += 0.4;
    if (/from your deck/.test(t) && /summon/.test(t)) first += 0.4;
    if (kinds.includes('flash') || kinds.includes('ambush') || kinds.includes('forgeAmbush')) second += 1;
    if (/(destroy|banish|return|shuffle)[^.]*(your opponent controls|opponent's (unit|card))/.test(t)) second += 0.8;
    if (/damage to your opponent|attack directly|attacks directly/.test(t)) second += 0.5;
  }
  return { first, second };
}

const plans = new Map();
// 'first' or 'second' for an archetype.
export function planOf(arch) {
  if (plans.has(arch)) return plans.get(arch);
  const { first, second } = leanOf(profileOf(arch).cards);
  const p = second > first ? 'second' : 'first';
  plans.set(arch, p);
  return p;
}

// The archetype a list of cards is built around, if most of them share one.
export function mainArchetype(main) {
  const n = {};
  for (const id of main) { const a = CARDS[id] && CARDS[id].arch; if (a && !GENERIC.has(id)) n[a] = (n[a] || 0) + 1; }
  const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  return best && n[best] >= Math.max(4, main.length * 0.25) ? best : null;
}

// The plan for any deck: its archetype's, or read from the cards themselves.
export function deckPlan(deck) {
  const arch = (deck.arch && ARCHES[deck.arch] && deck.arch) || mainArchetype(deck.main || []);
  if (arch) return planOf(arch);
  const { first, second } = leanOf([...(deck.main || []), ...(deck.forge || [])].map((id) => CARDS[id]).filter(Boolean));
  return second > first ? 'second' : 'first';
}

// Whoever wins the coin toss picks by their deck's plan. Returns the player who goes first.
export function tossChoice(winner, deck) {
  return deckPlan(deck) === 'first' ? winner : 1 - winner;
}

// ------------------------------------------------------------------ support from other archetypes
// The words an archetype's cards use to name it: its name, the name without a plural, its first
// word, and the opening shared by most of its cards' names ("Blitz Clique Nitro" -> "blitz").
const STOP = new Set(['the', 'of', 'and', 'star', 'sky', 'king', 'kings', 'lord', 'dark', 'light', 'great', 'grand', 'high', 'old', 'new']);
const keywordCache = new Map();
export function archKeywords(arch) {
  if (keywordCache.has(arch)) return keywordCache.get(arch);
  const a = ARCHES[arch];
  const out = new Set();
  if (a) {
    const name = a.name.toLowerCase();
    out.add(name);
    out.add(name.replace(/s$/, ''));
    const first = name.split(/[\s-]+/)[0];
    if (first.length >= 4 && !STOP.has(first)) out.add(first.replace(/s$/, ''));
    const names = COLLECTIBLE.map((id) => CARDS[id]).filter((d) => d.arch === arch).map((d) => d.name.toLowerCase());
    for (const k of [1, 2]) {
      const tally = {};
      for (const n of names) { const pre = n.split(/\s+/).slice(0, k).join(' '); if (n.split(/\s+/).length > k) tally[pre] = (tally[pre] || 0) + 1; }
      for (const [pre, c] of Object.entries(tally)) if (c >= Math.max(3, names.length * 0.5) && pre.length >= 4 && !STOP.has(pre)) out.add(pre.replace(/s$/, ''));
    }
  }
  const list = [...out].filter((w) => w.length >= 3);
  keywordCache.set(arch, list);
  return list;
}

// Cards that only work inside their own archetype name it in their text ("Add 1 Cinder unit").
export function lockedToArchetype(d) {
  if (!d.arch || !d.text) return false;
  const text = words(d.text);
  return archKeywords(d.arch).some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`).test(text));
}

// How well another archetype's card supports this one (kin, Element, what its cards ask for).
// Below 0 means not at all. Only used when the generic cards run out.
export function supportScore(arch, id) {
  const d = CARDS[id];
  if (!d || d.mono || d.token || d.collectible === false) return -1;
  if (d.arch === arch) return 100;
  if (!d.arch || lockedToArchetype(d)) return -1;
  const p = profileOf(arch);
  let v = 0;
  if (d.kind === 'unit') {
    const kinShare = (p.kin[d.kin] || 0) / p.n, elShare = (p.el[d.el] || 0) / p.n;
    v += 4 * kinShare + 2.5 * elShare;
    if (p.saysKin(d.kin)) v += 3;
    if (p.saysEl(d.el)) v += 1.5;
    if (!kinShare && !elShare && !p.saysKin(d.kin) && !p.saysEl(d.el)) return -1;
    if (d.tier <= 4) v += 0.5;
  } else {
    if (!(d.sub === 'equip' && p.equip) && !(p.token && /token/.test(words(d.text || '')))) return -1;
    v += 2.5;
  }
  v += d.fx && d.fx.length ? 0.5 : -1.5;
  v += RANK[d.rarity] * 0.15;
  return v;
}

// ------------------------------------------------------------------ filling a list
// Copies of an archetype card a list wants: Starters skip Legendaries they do not already hold.
function wantOwn(d, starter) {
  if (cardLimit(d.id) === 1 || d.rarity === 'legendary') return 1;
  if (starter && d.rarity === 'epic') return 2;
  return 3;
}

// Fill `count` ({ id: copies }) up to `size` cards for archetype `arch` with plan `plan`.
// `reserve` slots are kept for the generic cards; `starter` keeps Legendaries out unless the list
// already has them; `canUse(id)` caps copies (Auto-fill: what is owned); `allowAlbin` lets
// Ashmark Exile Albin in (the caller then adds its Ashmark Forge units).
export function fillCounts(arch, count, size, { plan = null, starter = false, reserve = 0, canUse = () => Infinity, allowAlbin = false } = {}) {
  plan = plan || (arch ? planOf(arch) : 'first');
  let total = Object.values(count).reduce((a, b) => a + b, 0);
  const has = (id) => count[id] || 0;
  const add = (id, upTo, limitTo = size) => {
    if (!CARDS[id]) return;
    const cap = Math.min(upTo, cardLimit(id), canUse(id));
    while (total < limitTo && has(id) < cap) { count[id] = has(id) + 1; total++; }
  };
  const genericIn = () => GENERIC_MAIN.reduce((n, id) => n + (CARDS[id] && CARDS[id].arch !== arch ? has(id) : 0), 0);
  const room = Math.max(0, reserve - genericIn());
  if (arch) {
    const own = COLLECTIBLE.filter((id) => CARDS[id].arch === arch && !CARDS[id].mono && !CARDS[id].token)
      .filter((id) => !(starter && CARDS[id].rarity === 'legendary' && !has(id)))
      .sort((a, b) => (has(b) > 0) - (has(a) > 0) || (CARDS[b].kind === 'unit') - (CARDS[a].kind === 'unit') || RANK[CARDS[a].rarity] - RANK[CARDS[b].rarity]);
    for (const id of own) add(id, wantOwn(CARDS[id], starter), size - room);
  }
  for (const [id, n] of ORDER[plan]) {
    if (id === ALBIN && !allowAlbin && arch !== 'ashmark') continue;
    if (starter && CARDS[id] && CARDS[id].rarity === 'legendary' && !has(id)) continue;
    add(id, n);
  }
  // Only when the generic cards run out (Auto-fill with few cards owned): kindred support.
  if (arch && total < size) {
    const ranked = COLLECTIBLE.map((id) => [id, supportScore(arch, id)]).filter(([id, v]) => v >= 2 && v < 100 && !CARDS[id].mono)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    for (const [id] of ranked) add(id, CARDS[id].rarity === 'legendary' ? 1 : 3);
  }
  return count;
}

// Bring an archetype list to `size`: padding out, then trimmed so `reserve` slots stay for generic
// cards (third copies of its lowest rarity cards go first), then filled back up.
export function refineList(arch, list, size, opts = {}) {
  const count = {};
  for (const id of list) if (!isPadding(id)) count[id] = (count[id] || 0) + 1;
  const plan = opts.plan || planOf(arch);
  const reserve = opts.reserve ?? 0;
  const total = () => Object.values(count).reduce((a, b) => a + b, 0);
  const genericIn = () => Object.entries(count).reduce((n, [id, k]) => n + (GENERIC.has(id) && CARDS[id].arch !== arch ? k : 0), 0);
  for (let guard = 0; guard < 80 && total() - genericIn() > size - reserve; guard++) {
    const pick = (min) => Object.keys(count).filter((id) => CARDS[id].arch === arch && !GENERIC.has(id) && count[id] >= min)
      .sort((a, b) => RANK[CARDS[a].rarity] - RANK[CARDS[b].rarity] || (CARDS[a].kind === 'unit') - (CARDS[b].kind === 'unit'))[0];
    const id = pick(3) || pick(2);
    if (!id) break;
    count[id]--;
  }
  fillCounts(arch, count, size, { ...opts, plan, reserve });
  const out = [];
  for (const [id, n] of Object.entries(count)) for (let i = 0; i < n; i++) out.push(id);
  return out;
}

// ------------------------------------------------------------------ Forge units: answers and setup
// A Forge unit whose worth is answering the opponent's board: its Arrive (or its Act) destroys,
// banishes, returns or weakens their cards, and it brings no draw or protection of its own. The AI
// holds these while the opponent has nothing on the field for them to hit. `need` says what they hit.
const answerCache = new Map();
export function forgeAnswer(id) {
  if (answerCache.has(id)) return answerCache.get(id);
  const d = CARDS[id];
  let out = null;
  if (d && d.mono) {
    const lines = words(d.text || '').split('\n').filter((l) => !/^(stack|bond|ascend):/.test(l));
    const hits = lines.filter((l) => /^(arrive|act)/.test(l) && /(destroy|banish|return|shuffle|lose|loses|cannot attack|freeze)/.test(l) && /(your opponent controls|opponent's (unit|card)|on the field)/.test(l));
    const setup = lines.some((l) => /\bdraw\b|add 1|cannot be destroyed|\bward\b|\bguard\b|from your (deck|grave)/.test(l)) || (d.kw || []).some((k) => k === 'ward' || k === 'guard');
    const needOf = (l) => (/units? your opponent controls|opponent's units?/.test(l) ? 'unit' : /spells? (and|or) traps?/.test(l) ? 'back' : 'card');
    if (hits.length && !setup) out = { need: hits.map(needOf).includes('card') ? 'card' : needOf(hits[0]) };
  }
  // The going-second set always waits for something to answer (Rapid Bond Sentinel's answer is
  // its Forge Ambush, which takes one of the opponent's units).
  if (!out && SECOND_SET.has(id)) out = { need: 'unit' };
  answerCache.set(id, out);
  return out;
}
