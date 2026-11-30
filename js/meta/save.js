// One player's progress: collection, decks, currencies, progress. Each profile has its own
// (see profiles.js, which stores them in localStorage).
import { CARDS, DECK_MIN, DECK_MAX, FORGE_MAX } from '../engine/core.js';
import { COLLECTIBLE, RARITY, ARCHES, cardLimit } from '../data/cards.js';
import { STARTERS } from '../data/decks.js';
import { MISSIONS, RANKS, STARS_PER_RANK, PACK_COST, KIT_COST, openPack } from '../data/meta.js';

// Where the single save lived before profiles existed; profiles.js moves it into the first profile.
export const LEGACY_KEY = 'blockbound-save-v1';

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function freshSave() {
  return {
    v: 1, rules: RULES, name: 'Duelist', created: Date.now(), crystals: 1000, fragments: 0, xp: 0,
    starter: null, avatar: null, coll: {}, seen: {}, decks: [], active: null,
    solo: {}, ranked: { tier: 0, stars: 0, best: 0, wins: 0, losses: 0, streak: 0 },
    missions: { day: null, list: [] }, login: { day: null, streak: 0 },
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
  return out;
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

// Fill a deck's main to `target` with cards that suit what is already in it: owned cards, or with
// `give`, common cards given to the player. Returns how many were added.
export function fillDeck(save, deck, target = DECK_MIN, { give = false } = {}) {
  const els = {};
  for (const id of deck.main) if (CARDS[id] && CARDS[id].el) els[CARDS[id].el] = (els[CARDS[id].el] || 0) + 1;
  const favourite = Object.keys(els).sort((a, b) => els[b] - els[a])[0];
  const score = (id) => {
    const d = CARDS[id];
    let v = { common: 1, rare: 2, epic: 3, legendary: 4 }[d.rarity];
    if (favourite && (d.el === favourite || (d.arch && ARCHES[d.arch].el === favourite))) v += 5;
    if (deck.arch && d.arch === deck.arch) v += 3;
    if (!d.arch) v += 2;
    if (d.kind === 'unit' && d.tier <= 4) v += 1;
    return v;
  };
  const pool = give ? COLLECTIBLE.filter((id) => CARDS[id].rarity === 'common') : COLLECTIBLE.filter((id) => owned(save, id) > 0);
  const cands = pool.filter((id) => !CARDS[id].mono).sort((a, b) => score(b) - score(a));
  const before = deck.main.length;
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
  return true;
}

export function dismantle(save, id) {
  if (owned(save, id) <= 0) return false;
  save.coll[id]--;
  save.fragments += RARITY[CARDS[id].rarity].dust;
  // Keep decks legal: remove the copy from any deck that now has too many.
  for (const d of save.decks) {
    for (const list of [d.main, d.forge]) {
      const n = list.filter((x) => x === id).length;
      if (n > owned(save, id)) list.splice(list.lastIndexOf(id), 1);
    }
  }
  return true;
}

export function buyPacks(save, packId, n, rand = Math.random) {
  const cost = PACK_COST * n;
  if (save.crystals < cost) return null;
  save.crystals -= cost;
  const packs = [];
  for (let i = 0; i < n; i++) {
    const ids = openPack(packId, rand);
    packs.push(grant(save, ids));
  }
  save.stats.packs += n;
  bump(save, 'packs', n);
  return packs;
}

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
  if (deck.forge.length > FORGE_MAX) out.push(`Forge can hold at most ${FORGE_MAX} Monoliths.`);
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
function pickMissions(dayKey) {
  let h = 0;
  for (const ch of dayKey) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const pool = MISSIONS.slice();
  const out = [];
  while (out.length < 3 && pool.length) {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out.map((m) => ({ id: m.id, progress: 0, claimed: false }));
}

// Returns crystals granted for logging in today (0 if already claimed).
export function dailyCheck(save) {
  const day = today();
  if (save.missions.day !== day) save.missions = { day, list: pickMissions(day) };
  if (save.login.day === day) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  save.login.streak = save.login.day === yKey ? save.login.streak + 1 : 1;
  save.login.day = day;
  const gift = 100 + Math.min(6, save.login.streak - 1) * 20;
  save.crystals += gift;
  return gift;
}

export function bump(save, stat, n) {
  if (!save.missions || !save.missions.list) return;
  for (const m of save.missions.list) {
    const def = MISSIONS.find((x) => x.id === m.id);
    if (def && def.stat === stat && !m.claimed) m.progress = Math.min(def.goal, m.progress + n);
  }
}

export function claimMission(save, id) {
  const m = save.missions.list.find((x) => x.id === id);
  const def = MISSIONS.find((x) => x.id === id);
  if (!m || !def || m.claimed || m.progress < def.goal) return 0;
  m.claimed = true;
  save.crystals += def.reward;
  return def.reward;
}

// After a duel: fold the duel's stats into the profile and missions.
export function recordDuel(save, s, won) {
  const st = s.stats[0];
  save.stats.duels++;
  if (won) save.stats.wins++; else save.stats.losses++;
  save.stats.summons += st.summons;
  save.stats.destroyed += st.destroyed;
  save.stats.damage += st.damage;
  bump(save, 'duels', 1);
  if (won) bump(save, 'wins', 1);
  for (const k of ['summons', 'destroyed', 'traps', 'spells', 'stacks', 'damage', 'offerings', 'bonds', 'ascends', 'freezes', 'banishes', 'flashes', 'fromDeck', 'fromGrave', 'fromBanished', 'fromHand']) bump(save, k, st[k] || 0);
  save.xp += won ? 40 : 15;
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
