// One player's progress: collection, decks, currencies, progress. Each profile has its own
// (see profiles.js, which stores them in localStorage).
import { CARDS, DECK_MIN, DECK_MAX, FORGE_MAX } from '../engine/core.js';
import { COLLECTIBLE, RARITY, ARCHES, cardLimit } from '../data/cards.js';
import { STARTERS } from '../data/decks.js';
import { fillCounts, isPadding, isGenericFiller, deckPlan, RESERVE } from '../data/deckfill.js';
import { RANKS, STARS_PER_RANK, PACK_COST, KIT_COST, openPack } from '../data/meta.js';
import { record, questState, freshState, seedQuests } from './quests.js';
import { RENAMED_TIDE } from '../data/set-nx-tide.js';

// Where the single save lived before profiles existed; profiles.js moves it into the first profile.
export const LEGACY_KEY = 'blockbound-save-v1';

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function freshSave() {
  return {
    v: 1, rules: RULES, name: 'Duelist', created: Date.now(), crystals: 1000, fragments: 0, tickets: 0, xp: 0,
    starter: null, avatar: null, coll: {}, seen: {}, decks: [], active: null, tideSplit: 1,
    solo: {}, ranked: { tier: 0, stars: 0, best: 0, wins: 0, losses: 0, streak: 0 },
    quests: freshState(), login: { day: null, streak: 0 },
    stats: { duels: 0, wins: 0, losses: 0, packs: 0, crafted: 0, summons: 0, destroyed: 0, damage: 0 },
    settings: { sound: true, music: true, speed: 1, prompts: 'smart', haptics: true },
  };
}

// Rules version. 2: decks hold 40 to 60 cards (they used to hold 30 to 40).
export const RULES = 2;

// Fills in anything an older save is missing.
export function upgradeSave(s) {
  const base = freshSave();
  if (!s || typeof s !== 'object') return base;
  const out = { ...base, ...s, settings: { ...base.settings, ...(s.settings || {}) }, ranked: { ...base.ranked, ...(s.ranked || {}) }, stats: { ...base.stats, ...(s.stats || {}) } };
  if ((s.rules || 1) < 2) { out.rules = 1; migrateDecks(out); }
  // Profiles from before quests start with what they had already done.
  if (!s.quests) out.quests = seedQuests(out);
  renameCards(out, RENAMED_TIDE);
  if (!s.tideSplit) splitTideSolo(out);
  applyLimits(out);
  return out;
}

// The first Moonrise Solo path was the Charge deck, which is Silvertide now: progress made on it
// moves to the Silvertide path (once), so the new Moonrise path and its rewards are still to play.
function splitTideSolo(save) {
  const solo = save.solo || {};
  for (const key of Object.keys(solo)) {
    const m = /^moonrise-(\d+)$/.exec(key);
    if (!m) continue;
    if (!solo[`silvertide-${m[1]}`]) solo[`silvertide-${m[1]}`] = solo[key];
    delete solo[key];
  }
  save.tideSplit = 1;
}

// Cards whose id changed (the Charge cards that left Moonrise for Silvertide): owned copies, "new"
// marks, decks and the avatar move to the new id. Copies over the limit become Fragments (applyLimits).
export function renameCards(save, map) {
  const coll = save.coll || {};
  for (const [from, to] of Object.entries(map)) {
    if (coll[from]) { coll[to] = (coll[to] || 0) + coll[from]; delete coll[from]; }
    if (save.seen && from in save.seen) { if (!(to in save.seen)) save.seen[to] = save.seen[from]; delete save.seen[from]; }
    if (save.avatar === from) save.avatar = to;
  }
  for (const deck of save.decks || []) for (const part of ['main', 'forge']) if (Array.isArray(deck[part])) deck[part] = deck[part].map((id) => map[id] || id);
}

// A card whose copy limit went down: decks keep only the copies allowed, and owned copies over
// the limit are turned into Fragments (as extra copies from packs are).
export function applyLimits(save) {
  for (const [id, n] of Object.entries(save.coll || {})) {
    if (!CARDS[id] || n <= cardLimit(id)) continue;
    save.fragments = (save.fragments || 0) + (n - cardLimit(id)) * RARITY[CARDS[id].rarity].dust;
    save.coll[id] = cardLimit(id);
  }
  for (const deck of save.decks || []) {
    for (const part of ['main', 'forge']) {
      if (!Array.isArray(deck[part])) continue;
      const seen = {};
      deck[part] = deck[part].filter((id) => !CARDS[id] || (seen[id] = (seen[id] || 0) + 1) <= cardLimit(id));
    }
  }
}

// The 40-card minimum: top up every deck that is now too small. A starter or kit deck gets the
// cards its archetype's starter deck gained (given to the player if they do not own them); then
// owned cards that suit the deck; then, if still short, common cards are given to fill it.
export function migrateDecks(save) {
  for (const deck of save.decks || []) {
    if (deck.main.length >= DECK_MIN) continue;
    const st = deck.arch && STARTERS[deck.arch];
    if (st) {
      const have = {};
      for (const id of deck.main) have[id] = (have[id] || 0) + 1;
      for (const id of st.main) {
        if (deck.main.length >= DECK_MIN) break;
        if ((have[id] || 0) >= st.main.filter((x) => x === id).length) continue;
        if (owned(save, id) <= (have[id] || 0)) grant(save, [id]);
        if (owned(save, id) <= (have[id] || 0)) continue;
        deck.main.push(id);
        have[id] = (have[id] || 0) + 1;
      }
    }
    fillDeck(save, deck, DECK_MIN);
    if (deck.main.length < DECK_MIN) fillDeck(save, deck, DECK_MIN, { give: true });
  }
  save.rules = RULES;
}

// The archetype a deck is built around: its own `arch`, or the one most of its cards belong to.
export function deckArchetype(deck) {
  if (deck.arch && ARCHES[deck.arch]) return deck.arch;
  const n = {};
  for (const id of deck.main) { const a = CARDS[id] && CARDS[id].arch; if (a) n[a] = (n[a] || 0) + 1; }
  const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  return best && n[best] >= Math.max(4, deck.main.length * 0.25) ? best : null;
}

// Fill a deck's main to `target` with cards that suit what is already in it (see deckfill.js): its
// archetype's cards, then the generic hand traps, Ambush and draw cards in the order its plan
// (going first or second) prefers, then cards of its kin and element. Only owned
// cards are used; with `give`, common cards the player lacks are given to them. Generic padding
// (Sinkhole, Second Wind and the like) is used only when nothing else is owned. Returns how many were added.
export function fillDeck(save, deck, target = DECK_MIN, { give = false } = {}) {
  const before = deck.main.length;
  const count = {};
  for (const id of deck.main) count[id] = (count[id] || 0) + 1;
  const usable = (id) => Math.max(owned(save, id), give && CARDS[id].rarity === 'common' ? cardLimit(id) : 0);
  const arch = deckArchetype(deck);
  const plan = deckPlan(deck);
  if (arch) fillCounts(arch, count, target, { plan, reserve: RESERVE.starter[plan], canUse: usable });
  const add = (id) => {
    if (give && owned(save, id) <= deck.main.filter((x) => x === id).length) grant(save, [id]);
    deck.main.push(id);
  };
  for (const [id, n] of Object.entries(count)) {
    const have = deck.main.filter((x) => x === id).length;
    for (let i = have; i < n && deck.main.length < target; i++) add(id);
  }
  if (deck.main.length >= target) return deck.main.length - before;
  // Still short (no archetype, or not enough of its cards owned): owned cards by element and kind.
  const els = {};
  for (const id of deck.main) if (CARDS[id] && CARDS[id].el) els[CARDS[id].el] = (els[CARDS[id].el] || 0) + 1;
  const favourite = Object.keys(els).sort((a, b) => els[b] - els[a])[0];
  const score = (id) => {
    const d = CARDS[id];
    let v = { common: 1, rare: 2, epic: 3, legendary: 4 }[d.rarity];
    if (favourite && (d.el === favourite || (d.arch && ARCHES[d.arch].el === favourite))) v += 5;
    if (arch && d.arch === arch) v += 3;
    if (isGenericFiller(id)) v += 3;
    if (isPadding(id)) v -= 8;
    if (d.kind === 'unit' && d.tier <= 4) v += 1;
    return v;
  };
  const pool = give ? COLLECTIBLE.filter((id) => CARDS[id].rarity === 'common' || owned(save, id) > 0) : COLLECTIBLE.filter((id) => owned(save, id) > 0);
  const cands = pool.filter((id) => !CARDS[id].mono).sort((a, b) => score(b) - score(a));
  for (const id of cands) {
    while (deck.main.length < target) {
      if (give && owned(save, id) < cardLimit(id) && deck.main.filter((x) => x === id).length >= owned(save, id)) grant(save, [id]);
      if (!canAdd(save, deck, id)) break;
      const units = deck.main.filter((x) => CARDS[x].kind === 'unit').length;
      if (CARDS[id].kind !== 'unit' && units < target / 2 && deck.main.length > target / 2) break;
      deck.main.push(id);
    }
    if (deck.main.length >= target) break;
  }
  return deck.main.length - before;
}

// ------------------------------------------------------------------ collection
export const owned = (save, id) => save.coll[id] || 0;

// Adds cards. Copies beyond the deck limit are turned into fragments. Returns per-card results.
export function grant(save, ids) {
  const out = [];
  for (const id of ids) {
    const have = owned(save, id);
    const lim = cardLimit(id);
    const isNew = have === 0;
    if (have >= lim) {
      const dust = RARITY[CARDS[id].rarity].dust;
      save.fragments += dust;
      out.push({ id, isNew: false, dust });
    } else {
      save.coll[id] = have + 1;
      if (isNew) save.seen[id] = false;
      out.push({ id, isNew, dust: 0 });
    }
  }
  return out;
}

export function craft(save, id) {
  const cost = RARITY[CARDS[id].rarity].craft;
  if (save.fragments < cost || owned(save, id) >= cardLimit(id)) return false;
  save.fragments -= cost;
  save.coll[id] = owned(save, id) + 1;
  save.stats.crafted++;
  record(save, 'craft', { rarity: CARDS[id].rarity });
  return true;
}

export function dismantle(save, id) {
  if (owned(save, id) <= 0) return false;
  save.coll[id]--;
  save.fragments += RARITY[CARDS[id].rarity].dust;
  record(save, 'dismantle');
  // Keep decks legal: remove the copy from any deck that now has too many.
  for (const d of save.decks) {
    for (const list of [d.main, d.forge]) {
      const n = list.filter((x) => x === id).length;
      if (n > owned(save, id)) list.splice(list.lastIndexOf(id), 1);
    }
  }
  return true;
}

export function buyPacks(save, packId, n, rand = Math.random, { ticket = false } = {}) {
  if (ticket) { if ((save.tickets || 0) < n) return null; save.tickets -= n; } else {
    const cost = PACK_COST * n;
    if (save.crystals < cost) return null;
    save.crystals -= cost;
  }
  const packs = [];
  for (let i = 0; i < n; i++) {
    const ids = openPack(packId, rand);
    packs.push(grant(save, ids));
  }
  save.stats.packs += n;
  record(save, 'packs', { n, legend: packs.some((p) => p.some((g) => CARDS[g.id].rarity === 'legendary')) });
  return packs;
}
// A Pack Ticket (from quests and medals) opens one pack of your choice for free.
export const usePackTicket = (save, packId, rand = Math.random) => buyPacks(save, packId, 1, rand, { ticket: true });

// Spotlight packs unlock once you own any card from their archetype.
export function spotlightOpen(save, arch) {
  return COLLECTIBLE.some((id) => CARDS[id].arch === arch && owned(save, id) > 0);
}

// Deck Kits: every card of an archetype's starter deck, plus the deck itself the first time.
export function buyKit(save, arch) {
  const st = STARTERS[arch];
  if (!st || save.crystals < KIT_COST) return null;
  save.crystals -= KIT_COST;
  const got = grant(save, [...st.main, ...st.forge]);
  for (const g of got) if (g.isNew) save.seen[g.id] = false;
  record(save, 'kit', { arch });
  let deck = null;
  if (!save.decks.some((d) => d.kit === arch)) {
    deck = { id: newDeckId(), name: st.name, main: st.main.slice(), forge: st.forge.slice(), arch, kit: arch };
    save.decks.push(deck);
  }
  return { got, deck };
}

// ------------------------------------------------------------------ decks
let deckSeq = 0;
export function newDeckId() { return `d${Date.now().toString(36)}${(deckSeq++).toString(36)}`; }

export function chooseStarter(save, arch) {
  const st = STARTERS[arch];
  save.starter = arch;
  grant(save, [...st.main, ...st.forge]);
  const deck = { id: newDeckId(), name: st.name, main: st.main.slice(), forge: st.forge.slice(), arch };
  save.decks.push(deck);
  save.active = deck.id;
  save.avatar = st.mascot;
  for (const id of [...st.main, ...st.forge]) save.seen[id] = true;
}

export function activeDeck(save) {
  return save.decks.find((d) => d.id === save.active) || save.decks[0] || null;
}

export function deckProblems(save, deck) {
  const out = [];
  if (!deck) return ['No deck selected.'];
  if (deck.main.length < DECK_MIN) out.push(`Main deck needs at least ${DECK_MIN} cards (${deck.main.length}).`);
  if (deck.main.length > DECK_MAX) out.push(`Main deck can have at most ${DECK_MAX} cards.`);
  if (deck.forge.length > FORGE_MAX) out.push(`The Forge can hold at most ${FORGE_MAX} cards.`);
  const counts = {};
  for (const id of [...deck.main, ...deck.forge]) counts[id] = (counts[id] || 0) + 1;
  for (const [id, n] of Object.entries(counts)) {
    if (!CARDS[id]) { out.push('Unknown card in deck.'); continue; }
    if (n > cardLimit(id)) out.push(`${CARDS[id].name}: at most ${cardLimit(id)} cop${cardLimit(id) > 1 ? 'ies' : 'y'}.`);
    if (n > owned(save, id)) out.push(`${CARDS[id].name}: you own ${owned(save, id)}.`);
  }
  return out;
}

export function canAdd(save, deck, id) {
  const d = CARDS[id];
  const list = d.mono ? deck.forge : deck.main;
  const n = [...deck.main, ...deck.forge].filter((x) => x === id).length;
  if (n >= cardLimit(id) || n >= owned(save, id)) return false;
  if (d.mono ? list.length >= FORGE_MAX : list.length >= DECK_MAX) return false;
  return true;
}

// ------------------------------------------------------------------ daily things
// Returns crystals granted for logging in today (0 if already claimed). Also rolls the quest boards.
export function dailyCheck(save) {
  const day = today();
  questState(save);
  if (save.login.day === day) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  save.login.streak = save.login.day === yKey ? save.login.streak + 1 : 1;
  save.login.day = day;
  const gift = 100 + Math.min(6, save.login.streak - 1) * 20;
  save.crystals += gift;
  record(save, 'login', { streak: save.login.streak });
  return gift;
}

// After a duel: fold the duel's stats into the profile, quests and medals. `info`: { mode, level,
// arch, oppArch, surrendered }. Returns the medals the duel earned.
export function recordDuel(save, s, won, info = {}) {
  const st = s.stats[0];
  save.stats.duels++;
  if (won) save.stats.wins++; else save.stats.losses++;
  save.stats.summons += st.summons;
  save.stats.destroyed += st.destroyed;
  save.stats.damage += st.damage;
  save.xp += won ? 40 : 15;
  const first = s.turn % 2 === 1 ? s.active : 1 - s.active;
  return record(save, 'duel', {
    won, mode: info.mode, level: info.level, stats: st, turns: s.turn, lp: s.players[0].lp, reason: s.endReason || null,
    wentFirst: first === 0, surrendered: !!info.surrendered, arch: info.arch || null, oppArch: info.oppArch || null,
  });
}

export function level(save) { return 1 + Math.floor(Math.sqrt(save.xp / 60)); }

// ------------------------------------------------------------------ ranked
export function rankResult(save, won) {
  const R = save.ranked;
  const out = { promoted: false, reward: 0, from: { tier: R.tier, stars: R.stars } };
  if (won) {
    R.wins++; R.streak = Math.max(1, R.streak + 1);
    const gain = R.streak >= 3 && R.tier < 3 ? 2 : 1;
    R.stars += gain;
    if (R.tier < RANKS.length - 1 && R.stars >= STARS_PER_RANK) {
      out.reward = RANKS[R.tier].reward;
      save.crystals += out.reward;
      R.tier++; R.stars = 0; out.promoted = true;
    }
    if (R.tier === RANKS.length - 1) R.stars = Math.min(R.stars, 999);
  } else {
    R.losses++; R.streak = 0;
    R.stars = Math.max(0, R.stars - 1);
  }
  R.best = Math.max(R.best, R.tier);
  return out;
}
