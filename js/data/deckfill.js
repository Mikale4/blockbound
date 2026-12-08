// Filling a deck's empty slots with cards that fit how it plays, instead of generic staples.
// Used by the Starter and Champion lists (decks.js) and by Auto-fill for the player's own decks.
//
// Order of preference for an empty slot:
//   1. the deck's own archetype cards (more copies, then the ones it is missing);
//   2. a few hand traps that take an opposing unit off the field (destroy, banish, bounce) or draw;
//   3. strong support: other archetypes' units that share the deck's kin and element, or that the
//      archetype's own cards ask for by name ("Add 1 Dragon...");
//   4. weaker support (shares the deck's kin or its element), then more of those hand traps.
// Generic spells, traps and vanilla units (Sinkhole, Second Wind, Treasure Map and the like) are not
// used to pad decks at all.
import { CARDS } from '../engine/core.js';
import { COLLECTIBLE, ARCHES, ELEMENTS, cardLimit } from './cards.js';

// Hand traps worth a slot in any deck, with how many copies a deck takes at most.
export const REMOVAL_HAND_TRAPS = [
  ['ht_gamma', 2], // banish a unit summoned other than by Normal Summon
  ['ht_bell', 2], // destroy a Stack or Bond Summoned unit
  ['ht_ogre', 2], // destroy a card whose effect is activated on the field
  ['ht_reaper', 2], // destroy a summoned unit with 2500 or more ATK
  ['ht_grudgeimp', 2], // draw for each unit they summon from deck, grave or banished pile
  ['ht_swarmscout', 1], // draw for each unit they summon
  ['ht_puff', 2], // return a Forge-summoned unit to the Forge
  ['ht_lynx', 2], // banish a unit summoned from the grave
  ['ht_marsh', 2], // shuffle an effect unit summoned from the hand into the deck
  ['ht_mole', 2], // destroy a unit Normal Summoned by offering
];
const HT = new Map(REMOVAL_HAND_TRAPS);
export const isRemovalHandTrap = (id) => HT.has(id);

// A generic main-deck card that only pads a deck: no archetype, and not one of the hand traps above.
export const isPadding = (id) => !!CARDS[id] && !CARDS[id].arch && !CARDS[id].mono && !HT.has(id);

const RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
const words = (s) => s.toLowerCase();

// What an archetype is made of and what its cards talk about.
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
    arch, n: Math.max(1, units.length), kin, el, text,
    saysKin: (k) => says(k),
    saysEl: (e) => !!ELEMENTS[e] && says(ELEMENTS[e].name),
    equip: /equip/.test(text), token: /token/.test(text),
  };
  profiles.set(arch, p);
  return p;
}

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
function locked(d) {
  if (!d.text) return false;
  const text = words(d.text);
  return archKeywords(d.arch).some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?\\b`).test(text));
}

// How well a card from outside the archetype supports it. Below 0 means not at all.
export function supportScore(arch, id) {
  const d = CARDS[id];
  if (!d || d.mono || d.token || d.collectible === false) return -1;
  if (d.arch === arch) return 100;
  if (!d.arch || locked(d)) return -1;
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
    // Another archetype's Spell or Trap only fits if this deck plays its kind of card.
    if (!(d.sub === 'equip' && p.equip) && !(p.token && /token/.test(words(d.text || '')))) return -1;
    v += 2.5;
  }
  v += d.fx && d.fx.length ? 0.5 : -1.5;
  v += RANK[d.rarity] * 0.15;
  return v;
}

const STRONG = 3.5, WEAK = 2;

// Copies of an archetype card a list wants: Starters skip Legendaries they do not already hold.
function wantOwn(d, starter) {
  if (cardLimit(d.id) === 1 || d.rarity === 'legendary') return 1;
  if (starter && d.rarity === 'epic') return 2;
  return 3;
}

// Fill `count` ({ id: copies }) up to `size` cards for archetype `arch`. `starter` keeps Legendaries
// out unless the list already has them. `canUse(id, n)` can cap copies (Auto-fill: what is owned).
export function fillCounts(arch, count, size, { starter = false, handTraps = 4, canUse = () => Infinity } = {}) {
  let total = Object.values(count).reduce((a, b) => a + b, 0);
  const has = (id) => count[id] || 0;
  const add = (id, upTo) => {
    const cap = Math.min(upTo, cardLimit(id), canUse(id));
    while (total < size && has(id) < cap) { count[id] = has(id) + 1; total++; }
  };
  const htIn = () => REMOVAL_HAND_TRAPS.reduce((n, [id]) => n + has(id), 0);
  if (arch) {
    const own = COLLECTIBLE.filter((id) => CARDS[id].arch === arch && !CARDS[id].mono && !CARDS[id].token)
      .filter((id) => !(starter && CARDS[id].rarity === 'legendary' && !has(id)))
      .sort((a, b) => (has(b) > 0) - (has(a) > 0) || (CARDS[b].kind === 'unit') - (CARDS[a].kind === 'unit') || RANK[CARDS[a].rarity] - RANK[CARDS[b].rarity]);
    for (const id of own) add(id, wantOwn(CARDS[id], starter));
  }
  const ranked = arch ? COLLECTIBLE.map((id) => [id, supportScore(arch, id)]).filter(([id, v]) => v >= WEAK && v < 100 && !CARDS[id].mono)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) : [];
  const copiesFor = (id) => (CARDS[id].rarity === 'legendary' ? 1 : 3);
  // A few removal or draw hand traps, spread over different cards so they answer different plays.
  for (let pass = 1; pass <= 3 && htIn() < handTraps; pass++) {
    for (const [id, n] of REMOVAL_HAND_TRAPS) { if (htIn() >= handTraps) break; add(id, Math.min(n, pass)); }
  }
  for (const [id, v] of ranked) if (v >= STRONG) add(id, copiesFor(id));
  for (const [id] of ranked) add(id, copiesFor(id));
  for (const [id, n] of REMOVAL_HAND_TRAPS) add(id, n);
  for (const [id] of REMOVAL_HAND_TRAPS) add(id, cardLimit(id));
  return count;
}

// Take the padding out of a list and fill it back up to `size` with fitting cards.
export function refineList(arch, list, size, opts = {}) {
  const count = {};
  for (const id of list) if (!isPadding(id)) count[id] = (count[id] || 0) + 1;
  fillCounts(arch, count, size, opts);
  const out = [];
  for (const [id, n] of Object.entries(count)) for (let i = 0; i < n; i++) out.push(id);
  return out;
}
