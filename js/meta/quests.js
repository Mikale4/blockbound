// Missions: daily and weekly quests, duelist tasks and medals.
//
// Everything the player does is reported here through one call, record(save, event, data), which
// adds to a set of counters and then checks every medal against them. Nothing else in the game
// needs to know what a quest or a medal is.
//
// Counters are kept in three scopes at once: `life` (never reset), `d` (today) and `w` (this week,
// from Monday). Daily and weekly quests read the short scopes; tasks and medals read the lifetime
// one, so the same event feeds all of them. A few numbers are read live from the save instead of
// counted (cards owned, Solo stages cleared, best rank), because the save already knows them.
//
// Four boards:
//   Daily    reset at midnight: small jobs from a normal day's play, and "Busy day" for claiming most of them
//   Weekly   reset on Monday: the week's bigger goals
//   Tasks    First steps for a new duelist, then chains: tiered goals (I to V) in categories, each
//            tier a higher target and a bigger reward
//   Medals   one-off feats, paid the moment they are earned; some are secret until then
//
// Quests and tiers have to be claimed (a reward nobody saw arrive may as well not have been given);
// medals pay at once. Rewards are Crystals, Fragments and Pack Tickets (a free pack of your choice).
import { CARDS, LP_START } from '../engine/core.js';
import { COLLECTIBLE, ARCHES } from '../data/cards.js';
import { SOLO, RANKS } from '../data/meta.js';

export const QUESTS_V = 1;

// ------------------------------------------------------------------ periods
const pad = (n) => String(n).padStart(2, '0');
export function dayKey(t = Date.now()) { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function weekStart(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
export function weekKey(t = Date.now()) { const d = weekStart(t); return `${d.getFullYear()}-w${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
// Milliseconds until the daily and weekly quests come back.
export function resets(t = Date.now()) {
  const d = new Date(t); d.setHours(24, 0, 0, 0);
  const w = weekStart(t); w.setDate(w.getDate() + 7);
  return { day: d.getTime() - t, week: w.getTime() - t };
}

// ------------------------------------------------------------------ live numbers
// The archetype a deck is built around: the one most of its cards belong to.
export function deckArch(ids) {
  const n = {};
  for (const id of ids || []) { const a = CARDS[id] && CARDS[id].arch; if (a) n[a] = (n[a] || 0) + 1; }
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null;
}
const ARCH_CARDS = {};
for (const id of COLLECTIBLE) { const a = CARDS[id].arch; if (a) (ARCH_CARDS[a] ||= []).push(id); }
const has = (save, id) => (save.coll[id] || 0) > 0;
function live(save) {
  const owned = COLLECTIBLE.filter((id) => has(save, id));
  const pathDone = (arch) => SOLO[arch].stages.every((_, i) => save.solo[`${arch}-${i}`]);
  return {
    owned: owned.length,
    legends: owned.filter((id) => CARDS[id].rarity === 'legendary').length,
    stages: Object.keys(save.solo || {}).length,
    paths: Object.keys(SOLO).filter(pathDone).length,
    pathDone,
    rank: save.ranked ? save.ranked.best : 0,
    sets: Object.keys(ARCH_CARDS).filter((a) => ARCH_CARDS[a].every((id) => has(save, id))).length,
  };
}
const archWins = (bag) => Object.keys(bag || {}).filter((k) => k.startsWith('archWin:')).length;

// ------------------------------------------------------------------ quests
// A quest counts one key in its scope (or `val(bag)` for anything else), up to `goal`.
const Q = (id, text, key, goal, pay) => ({ id, text, key, goal, pay: typeof pay === 'number' ? { crystals: pay } : pay });
export const DAILY = [
  Q('d_duels', 'Play 3 duels', 'duels', 3, 60),
  Q('d_wins', 'Win 2 duels', 'wins', 2, 100),
  Q('d_summons', 'Summon 15 units', 'summons', 15, 50),
  Q('d_cards', 'Activate 6 Spells or Traps', 'cards', 6, 50),
  Q('d_damage', 'Deal 10,000 damage', 'damage', 10000, 60),
  Q('d_destroy', 'Destroy 6 of your opponents\' units', 'destroyed', 6, 50),
  Q('d_forge', 'Stack or Bond Summon a Forge unit', 'forge', 1, 60),
  Q('d_zone', 'Summon 3 units with effects (from the deck, grave, hand or banished pile)', 'zoneSummons', 3, 60),
  Q('d_flash', 'Use a Flash or Ambush effect from your hand', 'flashes', 1, 50),
  Q('d_pack', 'Open a pack', 'packs', 1, 40),
  Q('d_busy', 'Busy day: claim 6 other daily quests', 'dailiesClaimed', 6, { crystals: 150, tickets: 1 }),
];
export const WEEKLY = [
  Q('w_wins', 'Win 12 duels', 'wins', 12, 400),
  Q('w_duels', 'Play 25 duels', 'duels', 25, 300),
  Q('w_ranked', 'Win 4 Ranked duels', 'rankedWins', 4, 300),
  Q('w_solo', 'Win 3 Solo duels', 'soloWins', 3, 300),
  Q('w_hard', 'Win 3 duels against Hard opponents', 'hardWins', 3, 400),
  Q('w_forge', 'Stack or Bond Summon 8 Forge units', 'forge', 8, 300),
  Q('w_damage', 'Deal 80,000 damage', 'damage', 80000, 300),
  Q('w_zone', 'Summon 20 units with effects', 'zoneSummons', 20, 300),
  { ...Q('w_arch', 'Win with 3 different archetypes', null, 3, 400), val: archWins },
  Q('w_packs', 'Open 10 packs', 'packs', 10, 250),
  Q('w_dailies', 'Claim 25 daily quests', 'dailiesClaimed', 25, { crystals: 600, tickets: 2 }),
];
// First steps: one-off tasks for a new duelist, read from the lifetime counters.
export const FIRST = [
  Q('f_rules', 'Read How to play', 'rules', 1, 100),
  Q('f_win', 'Win your first duel', 'wins', 1, 200),
  Q('f_solo', 'Win a Solo duel', 'soloWins', 1, 150),
  Q('f_ranked', 'Play a Ranked duel', 'rankedDuels', 1, 150),
  Q('f_pack', 'Open a pack', 'packs', 1, 100),
  Q('f_craft', 'Craft a card', 'crafted', 1, 100),
  Q('f_deck', 'Make a new deck', 'decksMade', 1, 100),
  Q('f_forge', 'Stack or Bond Summon a Forge unit', 'forge', 1, 150),
  Q('f_flash', 'Use a Flash or Ambush effect', 'flashes', 1, 150),
  Q('f_daily', 'Claim a daily quest', 'dailiesClaimed', 1, 100),
  Q('f_kit', 'Buy a Deck Kit', 'kits', 1, 200),
];

// ------------------------------------------------------------------ chains
// A chain is one number and five targets. What a tier pays is a shared schedule times the chain's
// weight; tiers III to V add Pack Tickets. One Claim takes every tier reached.
export const TIER_PAY = [{ crystals: 100 }, { crystals: 250 }, { crystals: 500, tickets: 1 }, { crystals: 1000, tickets: 2 }, { crystals: 2000, tickets: 3 }];
export const CHAIN_CATS = [
  { id: 'duels', name: 'Duels' }, { id: 'ranked', name: 'Ranked' }, { id: 'solo', name: 'Solo' }, { id: 'summon', name: 'Summoning' },
  { id: 'battle', name: 'Battle' }, { id: 'cards', name: 'Spells and Traps' }, { id: 'collect', name: 'Collection' },
  { id: 'arch', name: 'Archetypes' }, { id: 'dedication', name: 'Dedication' },
];
const C = (cat, id, name, text, read, tiers, weight = 1) => ({ cat, id, name, text, read: typeof read === 'string' ? (c) => c.life[read] || 0 : read, tiers, weight });
export const CHAINS = [
  C('duels', 'c_wins', 'Victories', (n) => `Win ${fmt(n)} duels`, 'wins', [10, 30, 75, 150, 300], 1.2),
  C('duels', 'c_duels', 'Duelist', (n) => `Play ${fmt(n)} duels`, 'duels', [20, 60, 150, 300, 600]),
  C('duels', 'c_hard', 'Giant Slayer', (n) => `Win ${fmt(n)} duels against Hard opponents`, 'hardWins', [3, 10, 30, 75, 150], 1.2),
  C('ranked', 'c_ranked', 'Ladder Climber', (n) => `Win ${fmt(n)} Ranked duels`, 'rankedWins', [5, 15, 40, 100, 200], 1.2),
  C('ranked', 'c_rank', 'Rising Star', (n) => `Reach ${RANKS[n].name} rank`, (c) => c.live.rank, [1, 2, 3, 4, 5], 1.5),
  C('solo', 'c_stages', 'Storyteller', (n) => `Clear ${fmt(n)} Solo stages`, (c) => c.live.stages, [4, 16, 40, 80, 160]),
  C('solo', 'c_paths', 'Path Walker', (n) => `Finish ${fmt(n)} Solo path${n > 1 ? 's' : ''}`, (c) => c.live.paths, [1, 4, 10, 20, 40], 1.2),
  C('summon', 'c_summons', 'Summoner', (n) => `Summon ${fmt(n)} units`, 'summons', [100, 300, 750, 2000, 5000]),
  C('summon', 'c_forge', 'Forgemaster', (n) => `Stack or Bond Summon ${fmt(n)} Forge units`, 'forge', [5, 20, 50, 120, 300], 1.2),
  C('summon', 'c_zone', 'From Anywhere', (n) => `Summon ${fmt(n)} units with effects`, 'zoneSummons', [10, 40, 100, 250, 600]),
  C('battle', 'c_damage', 'Heavy Hitter', (n) => `Deal ${fmt(n)} damage`, 'damage', [50000, 150000, 400000, 1000000, 2500000]),
  C('battle', 'c_destroy', 'Demolisher', (n) => `Destroy ${fmt(n)} units`, 'destroyed', [50, 150, 400, 1000, 2500]),
  C('cards', 'c_cards', 'Spellslinger', (n) => `Activate ${fmt(n)} Spells or Traps`, 'cards', [50, 150, 400, 1000, 2500]),
  C('cards', 'c_flash', 'Quick Hands', (n) => `Use ${fmt(n)} Flash or Ambush effects`, 'flashes', [5, 20, 60, 150, 400], 1.2),
  C('collect', 'c_owned', 'Collector', (n) => `Own ${fmt(n)} different cards`, (c) => c.live.owned, [60, 150, 250, 400, 550], 1.5),
  C('collect', 'c_packs', 'Pack Rat', (n) => `Open ${fmt(n)} packs`, 'packs', [10, 40, 100, 250, 600]),
  C('collect', 'c_crafted', 'Artisan', (n) => `Craft ${fmt(n)} cards`, 'crafted', [5, 20, 50, 120, 300]),
  C('arch', 'c_arch', 'Versatile', (n) => `Win with ${fmt(n)} different archetypes`, (c) => archWins(c.life), [3, 8, 15, 25, 40], 1.5),
  C('arch', 'c_sets', 'Completionist', (n) => `Own every card of ${fmt(n)} archetype${n > 1 ? 's' : ''}`, (c) => c.live.sets, [1, 3, 8, 15, 30], 1.5),
  C('dedication', 'c_login', 'Regular', (n) => `Log in on ${fmt(n)} days`, 'logins', [5, 15, 40, 100, 250]),
  C('dedication', 'c_dailies', 'Busy Bee', (n) => `Claim ${fmt(n)} daily quests`, 'dailiesClaimed', [20, 80, 250, 600, 1500]),
];
function fmt(n) { return Number(n).toLocaleString('en-US'); }

// ------------------------------------------------------------------ medals
// `check(c)` reads the counters (c.life, c.feats, c.best, c.live); `goal(c)` gives [have, need]
// for a progress bar. `hidden` medals show only their hint until they are earned.
export const MEDAL_CATS = [
  { id: 'duels', name: 'Duels' }, { id: 'battle', name: 'Battle' }, { id: 'summon', name: 'Summoning' }, { id: 'tricks', name: 'Tricks' },
  { id: 'solo', name: 'Solo' }, { id: 'ranked', name: 'Ranked' }, { id: 'arch', name: 'Archetypes' }, { id: 'collect', name: 'Collection' },
  { id: 'dedication', name: 'Dedication' }, { id: 'secrets', name: 'Secrets' },
];
export const MEDAL_PAY = { bronze: { crystals: 150 }, silver: { crystals: 400 }, gold: { crystals: 1000, tickets: 1 } };
const feat = (k) => (c) => !!c.feats[k];
const best = (k, n) => ({ check: (c) => (c.best[k] || 0) >= n, goal: (c) => [Math.min(n, c.best[k] || 0), n] });
const life = (k, n) => ({ check: (c) => (c.life[k] || 0) >= n, goal: (c) => [Math.min(n, c.life[k] || 0), n] });
const M = (cat, id, name, metal, desc, test, more = {}) => ({ cat, id, name, metal, desc, ...(typeof test === 'function' ? { check: test } : test), ...more });
const BASE_MEDALS = [
  M('duels', 'm_first', 'First Victory', 'bronze', 'Win a duel.', life('wins', 1)),
  M('duels', 'm_flawless', 'Untouchable', 'gold', 'Win a duel without losing any LP.', feat('flawless')),
  M('duels', 'm_comeback', 'Last Stand', 'silver', 'Win a duel with 1000 LP or less.', feat('comeback')),
  M('duels', 'm_blitz', 'Blitz', 'silver', 'Win a duel by turn 6.', feat('blitz')),
  M('duels', 'm_tourney', 'Contender', 'bronze', 'Finish a tournament you entered.', life('tourneys', 1)),
  M('duels', 'm_champion', 'Champion', 'silver', 'Win a tournament.', life('tourneyWins', 1)),
  M('duels', 'm_grandchamp', 'Grand Champion', 'gold', 'Win a 16-player tournament.', feat('grandChamp')),
  M('duels', 'm_marathon', 'Marathon', 'bronze', 'Win a duel that lasts 30 turns or more.', feat('marathon')),
  M('duels', 'm_time', 'Out of Time', 'bronze', 'Win a duel at the turn limit.', feat('time')),
  M('duels', 'm_deckout', 'Empty Library', 'silver', 'Win because your opponent could not draw.', feat('deckout')),
  M('duels', 'm_second', 'Second Wind', 'bronze', 'Win a duel going second.', feat('second')),
  M('duels', 'm_streak3', 'On a Roll', 'bronze', 'Win 3 duels in a row.', best('streak', 3)),
  M('duels', 'm_streak10', 'Unstoppable', 'gold', 'Win 10 duels in a row.', best('streak', 10)),
  M('duels', 'm_hundred', 'Centurion', 'silver', 'Play 100 duels.', life('duels', 100)),
  M('battle', 'm_overkill', 'Overkill', 'silver', 'Deal 4000 damage or more at once.', best('maxHit', 4000)),
  M('battle', 'm_otk', 'One Turn', 'gold', 'Deal 8000 damage in a single turn.', best('maxTurn', 8000)),
  M('battle', 'm_burn', 'Scorched Earth', 'silver', 'Deal 3000 damage with effects in one duel.', best('burn', 3000)),
  M('battle', 'm_wreck', 'Wrecking Crew', 'silver', 'Destroy 6 units in one duel.', best('destroyed', 6)),
  M('battle', 'm_tenk', 'Ten Thousand', 'bronze', 'Deal 10,000 damage in one duel.', best('damage', 10000)),
  M('summon', 'm_full', 'Full House', 'silver', 'Control 5 units at once.', best('maxUnits', 5)),
  M('summon', 'm_forge3', 'Forge Fire', 'silver', 'Stack or Bond Summon 3 times in one duel.', best('forge', 3)),
  M('summon', 'm_stack', 'Stacked', 'bronze', 'Stack Summon a Monolith.', life('stacks', 1)),
  M('summon', 'm_bond', 'Bound Together', 'bronze', 'Bond Summon a unit.', life('bonds', 1)),
  M('summon', 'm_ascend', 'Ascendant', 'bronze', 'Ascend Summon a unit.', life('ascends', 1)),
  M('summon', 'm_offer', 'Great Offering', 'bronze', 'Offer 3 units in one duel.', best('offerings', 3)),
  M('summon', 'm_grave', 'Rise Again', 'bronze', 'Summon 3 units from your grave in one duel.', best('fromGrave', 3)),
  M('summon', 'm_deck', 'Deck Caller', 'bronze', 'Summon 3 units from your deck in one duel.', best('fromDeck', 3)),
  M('summon', 'm_banished', 'Back from Beyond', 'silver', 'Summon 2 units from the banished pile in one duel.', best('fromBanished', 2)),
  M('summon', 'm_swarm', 'Swarm', 'gold', 'Summon 12 units in one duel.', best('summons', 12)),
  M('tricks', 'm_flash', 'Not So Fast', 'bronze', 'Use a Flash or Ambush effect.', life('flashes', 1)),
  M('tricks', 'm_flash3', 'Hand Full of Tricks', 'silver', 'Use 3 Flash or Ambush effects in one duel.', best('flashes', 3)),
  M('tricks', 'm_traps', 'Trap Master', 'silver', 'Activate 5 Traps in one duel.', best('traps', 5)),
  M('tricks', 'm_spells', 'Spell Storm', 'silver', 'Activate 8 Spells in one duel.', best('spells', 8)),
  M('tricks', 'm_freeze', 'Deep Freeze', 'bronze', 'Freeze 4 units in one duel.', best('freezes', 4)),
  M('tricks', 'm_banish', 'Gone for Good', 'bronze', 'Banish 5 cards in one duel.', best('banishes', 5)),
  M('ranked', 'm_rank1', 'Cobble', 'bronze', 'Reach Cobble rank.', (c) => c.live.rank >= 1),
  M('ranked', 'm_rank2', 'Iron', 'silver', 'Reach Iron rank.', (c) => c.live.rank >= 2),
  M('ranked', 'm_rank3', 'Gold', 'silver', 'Reach Gold rank.', (c) => c.live.rank >= 3),
  M('ranked', 'm_rank4', 'Diamond', 'gold', 'Reach Diamond rank.', (c) => c.live.rank >= 4),
  M('ranked', 'm_rank5', 'Obsidian', 'gold', 'Reach Obsidian, the top rank.', (c) => c.live.rank >= 5),
  M('collect', 'm_legend', 'Legendary', 'bronze', 'Own a Legendary card.', { check: (c) => c.live.legends >= 1 }),
  M('collect', 'm_legend10', 'Hall of Legends', 'silver', 'Own 10 Legendary cards.', { check: (c) => c.live.legends >= 10, goal: (c) => [Math.min(10, c.live.legends), 10] }),
  M('collect', 'm_set', 'Full Set', 'silver', 'Own every card of one archetype.', (c) => c.live.sets >= 1),
  M('collect', 'm_all', 'Grid Archivist', 'gold', 'Own every card in Blockbound.', { check: (c) => c.live.owned >= COLLECTIBLE.length, goal: (c) => [c.live.owned, COLLECTIBLE.length] }),
  M('collect', 'm_pull', 'Lucky Pull', 'bronze', 'Pull a Legendary card from a pack.', feat('legendPull')),
  M('collect', 'm_craftleg', 'Master Craftsman', 'silver', 'Craft a Legendary card.', feat('craftLegend')),
  M('dedication', 'm_login7', 'Week Streak', 'silver', 'Log in 7 days in a row.', best('loginStreak', 7)),
  M('dedication', 'm_sweep', 'Clean Sweep', 'silver', 'Claim every daily quest in one day.', feat('dailySweep')),
  M('dedication', 'm_week', 'Week Well Spent', 'gold', 'Claim every weekly quest in one week.', feat('weeklySweep')),
  M('secrets', 's_thread', 'By a Thread', 'gold', 'Win a duel with 100 LP or less.', feat('thread'), { hidden: true, hint: 'Win when one more hit would have ended you.' }),
  M('secrets', 's_hands', 'Hands Off', 'gold', 'Win a duel without summoning a unit.', feat('nosummon'), { hidden: true, hint: 'Win without a single unit of your own.' }),
  M('secrets', 's_steel', 'Pure Steel', 'silver', 'Win a duel without activating a Spell or Trap.', feat('nospell'), { hidden: true, hint: 'Let your units do all the work.' }),
  M('secrets', 's_flash', 'Lightning', 'gold', 'Win a duel by turn 3.', feat('lightning'), { hidden: true, hint: 'End it before it starts.' }),
  M('secrets', 's_retreat', 'Tactical Retreat', 'bronze', 'Surrender a duel.', feat('surrender'), { hidden: true, hint: 'Sometimes the best move is to leave.' }),
  M('secrets', 's_mirror', 'Mirror Match', 'bronze', 'Win with an archetype against the same archetype.', feat('mirror'), { hidden: true, hint: 'Beat them at their own game.' }),
  M('secrets', 's_sealed', 'The Sealed One', 'gold', 'Win by holding all five Sealed pieces.', feat('sealed'), { hidden: true, hint: 'Five pieces, one hand.' }),
];
// One medal for each Solo path's champion and each archetype's adepts, so new ones appear by themselves.
function generated() {
  const out = [];
  for (const [arch, p] of Object.entries(SOLO)) out.push(M('solo', `m_path_${arch}`, p.name, 'silver', `Beat every duelist on ${p.name}, champion included.`, (c) => c.live.pathDone(arch)));
  out.push(M('solo', 'm_paths_all', 'Legend of the Grid', 'gold', 'Finish every Solo path.', { check: (c) => c.live.paths >= Object.keys(SOLO).length, goal: (c) => [c.live.paths, Object.keys(SOLO).length] }));
  for (const [arch, a] of Object.entries(ARCHES)) out.push(M('arch', `m_arch_${arch}`, `${a.name} Adept`, 'bronze', `Win 5 duels with a ${a.name} deck.`, life(`archWin:${arch}`, 5)));
  out.push(M('arch', 'm_arch_all', 'Master of All', 'gold', 'Win with every archetype.', { check: (c) => archWins(c.life) >= Object.keys(ARCHES).length, goal: (c) => [archWins(c.life), Object.keys(ARCHES).length] }));
  return out;
}
export const MEDALS = [...BASE_MEDALS, ...generated()];

// ------------------------------------------------------------------ state
export function freshState() {
  return { v: QUESTS_V, day: null, week: null, life: {}, d: {}, w: {}, feats: {}, best: {}, daily: {}, weekly: {}, first: {}, chains: {}, medals: {} };
}
// An older profile starts with what its save already counted, so nothing done is lost.
export function seedQuests(save) {
  const q = freshState();
  const st = save.stats || {};
  for (const k of ['duels', 'wins', 'packs', 'crafted', 'summons', 'destroyed', 'damage']) if (st[k]) q.life[k] = st[k];
  if (save.ranked) { q.life.rankedWins = save.ranked.wins || 0; q.life.rankedDuels = (save.ranked.wins || 0) + (save.ranked.losses || 0); }
  if (save.decks && save.decks.length > 1) q.life.decksMade = save.decks.length - 1;
  return q;
}

// The save's quest state, with today's and this week's boards fresh.
export function questState(save, t = Date.now()) {
  if (!save.quests || save.quests.v !== QUESTS_V) save.quests = seedQuests(save);
  const q = save.quests;
  const dk = dayKey(t), wk = weekKey(t);
  if (q.day !== dk) { q.day = dk; q.d = {}; q.daily = {}; }
  if (q.week !== wk) { q.week = wk; q.w = {}; q.weekly = {}; }
  return q;
}

const ctx = (save, q) => ({ life: q.life, feats: q.feats, best: q.best, live: live(save) });

// ------------------------------------------------------------------ events
// What each event adds to the counters (in all three scopes), and the feats and bests it sets.
function apply(q, add, feats = [], bests = {}) {
  for (const [k, n] of Object.entries(add)) {
    if (!n) continue;
    for (const bag of [q.life, q.d, q.w]) bag[k] = (bag[k] || 0) + n;
  }
  for (const f of feats) q.feats[f] = (q.feats[f] || 0) + 1;
  for (const [k, n] of Object.entries(bests)) if (n > (q.best[k] || 0)) q.best[k] = n;
}

// data for 'duel': { won, mode, level, stats, turns, lp, reason, wentFirst, surrendered, arch, oppArch }
function duelEvent(q, data) {
  const st = data.stats || {};
  const won = !!data.won;
  const forge = (st.stacks || 0) + (st.bonds || 0);
  const zone = (st.fromDeck || 0) + (st.fromGrave || 0) + (st.fromBanished || 0) + (st.fromHand || 0);
  const add = {
    duels: 1, wins: won ? 1 : 0, summons: st.summons, forge, stacks: st.stacks, bonds: st.bonds, ascends: st.ascends, offerings: st.offerings,
    spells: st.spells, traps: st.traps, cards: (st.spells || 0) + (st.traps || 0), flashes: st.flashes, destroyed: st.destroyed, damage: st.damage,
    attacks: st.attacks, freezes: st.freezes, banishes: st.banishes, zoneSummons: zone, burn: st.burn,
  };
  if (data.mode) { add[`${data.mode}Duels`] = 1; if (won) add[`${data.mode}Wins`] = 1; }
  if (won && (data.level === 'hard' || data.level === 'master')) add.hardWins = 1;
  if (won && data.arch) add[`archWin:${data.arch}`] = 1;
  const feats = [];
  if (won) {
    if (data.lp >= LP_START) feats.push('flawless');
    if (data.lp <= 1000) feats.push('comeback');
    if (data.lp <= 100) feats.push('thread');
    if (data.turns <= 6) feats.push('blitz');
    if (data.turns <= 3) feats.push('lightning');
    if (data.turns >= 30) feats.push('marathon');
    if (data.reason === 'time') feats.push('time');
    if (data.reason === 'deckout') feats.push('deckout');
    if (data.wentFirst === false) feats.push('second');
    if (!st.summons) feats.push('nosummon');
    if (!(st.spells || st.traps)) feats.push('nospell');
    if (data.arch && data.arch === data.oppArch) feats.push('mirror');
    if (data.reason === 'sealed') feats.push('sealed');
  }
  if (data.surrendered) feats.push('surrender');
  q.life.streak = won ? (q.life.streak || 0) + 1 : 0;
  const bests = { streak: q.life.streak, forge, summons: st.summons, damage: st.damage };
  for (const k of ['maxHit', 'maxTurn', 'maxUnits', 'burn', 'destroyed', 'offerings', 'fromGrave', 'fromDeck', 'fromBanished', 'flashes', 'traps', 'spells', 'freezes', 'banishes']) bests[k] = st[k] || 0;
  apply(q, add, feats, bests);
}

const EVENTS = {
  duel: duelEvent,
  packs: (q, d) => apply(q, { packs: d.n || 1 }, d.legend ? ['legendPull'] : []),
  craft: (q, d) => apply(q, { crafted: 1 }, d.rarity === 'legendary' ? ['craftLegend'] : []),
  dismantle: (q) => apply(q, { dismantled: 1 }),
  kit: (q) => apply(q, { kits: 1 }),
  deck: (q) => apply(q, { decksMade: 1 }),
  rules: (q) => apply(q, { rules: 1 }),
  login: (q, d) => apply(q, { logins: 1 }, [], { loginStreak: d.streak || 1 }),
  tourney: (q, d) => apply(q, { tourneys: 1, tourneyWins: d.won ? 1 : 0 }, d.won && d.size === 16 ? ['grandChamp'] : []),
};

// Report something that happened. Returns the medals it earned (already paid).
export function record(save, event, data = {}) {
  const q = questState(save);
  if (EVENTS[event]) EVENTS[event](q, data);
  return checkMedals(save);
}

// ------------------------------------------------------------------ rewards
export function pay(save, p, times = 1) {
  if (!p) return { crystals: 0, fragments: 0, tickets: 0 };
  const out = { crystals: Math.round((p.crystals || 0) * times), fragments: Math.round((p.fragments || 0) * times), tickets: p.tickets || 0 };
  save.crystals += out.crystals;
  save.fragments += out.fragments;
  save.tickets = (save.tickets || 0) + out.tickets;
  return out;
}
export function payText(p) {
  const parts = [];
  if (p.crystals) parts.push(`${fmt(p.crystals)} Crystals`);
  if (p.fragments) parts.push(`${fmt(p.fragments)} Fragments`);
  if (p.tickets) parts.push(`${p.tickets} Pack Ticket${p.tickets > 1 ? 's' : ''}`);
  return parts.join(' + ') || 'Nothing';
}
const addPay = (a, b) => ({ crystals: (a.crystals || 0) + (b.crystals || 0), fragments: (a.fragments || 0) + (b.fragments || 0), tickets: (a.tickets || 0) + (b.tickets || 0) });
const scaled = (p, w) => ({ ...p, crystals: Math.round((p.crystals || 0) * w / 10) * 10 });

// Medals pay the moment they are earned. Retroactive: anything already true is caught next time.
export function checkMedals(save) {
  const q = questState(save);
  const c = ctx(save, q);
  const got = [];
  for (const m of MEDALS) {
    if (q.medals[m.id]) continue;
    let ok = false;
    try { ok = !!m.check(c); } catch { ok = false; }
    if (!ok) continue;
    q.medals[m.id] = Date.now();
    pay(save, MEDAL_PAY[m.metal]);
    got.push(m);
  }
  return got;
}

// ------------------------------------------------------------------ boards
const questRow = (def, bag, claimed) => {
  const have = def.val ? def.val(bag) : bag[def.key] || 0;
  return { def, have: Math.min(have, def.goal), goal: def.goal, ready: have >= def.goal && !claimed, claimed: !!claimed };
};
export function board(save, name) {
  const q = questState(save);
  if (name === 'daily') return DAILY.map((d) => questRow(d, q.d, q.daily[d.id]));
  if (name === 'weekly') return WEEKLY.map((d) => questRow(d, q.w, q.weekly[d.id]));
  if (name === 'first') return FIRST.map((d) => questRow(d, q.life, q.first[d.id]));
  if (name === 'chains') {
    const c = ctx(save, q);
    return CHAINS.map((def) => {
      const value = def.read(c);
      const done = q.chains[def.id] || 0;
      const reached = def.tiers.filter((n) => value >= n).length;
      return { def, value, claimedTiers: done, reached, ready: reached > done, next: def.tiers[Math.min(done, def.tiers.length - 1)], maxed: done >= def.tiers.length };
    });
  }
  if (name === 'medals') {
    const c = ctx(save, q);
    return MEDALS.map((m) => {
      let g = null;
      try { g = m.goal ? m.goal(c) : null; } catch { g = null; }
      return { def: m, earned: !!q.medals[m.id], when: q.medals[m.id] || null, goal: g };
    });
  }
  return [];
}
// First steps show until every one is claimed; after that the Tasks tab is just the chains.
export const firstStepsLeft = (save) => board(save, 'first').some((r) => !r.claimed);

export function readyCounts(save) {
  const daily = board(save, 'daily').filter((r) => r.ready).length;
  const weekly = board(save, 'weekly').filter((r) => r.ready).length;
  const tasks = board(save, 'first').filter((r) => r.ready).length + board(save, 'chains').filter((r) => r.ready).length;
  return { daily, weekly, tasks, total: daily + weekly + tasks };
}

// Claim one quest or chain. Returns what it paid (and any medals the claim earned), or null.
export function claim(save, name, id) {
  const q = questState(save);
  let p = null;
  if (name === 'daily' || name === 'weekly' || name === 'first') {
    const row = board(save, name).find((r) => r.def.id === id);
    if (!row || !row.ready) return null;
    (name === 'daily' ? q.daily : name === 'weekly' ? q.weekly : q.first)[id] = true;
    p = pay(save, row.def.pay);
    if (name === 'daily') {
      apply(q, { dailiesClaimed: 1 });
      if (DAILY.every((d) => q.daily[d.id])) q.feats.dailySweep = (q.feats.dailySweep || 0) + 1;
    }
    if (name === 'weekly' && WEEKLY.every((d) => q.weekly[d.id])) q.feats.weeklySweep = (q.feats.weeklySweep || 0) + 1;
  } else if (name === 'chains') {
    const row = board(save, 'chains').find((r) => r.def.id === id);
    if (!row || !row.ready) return null;
    let total = {};
    for (let t = row.claimedTiers; t < row.reached; t++) total = addPay(total, scaled(TIER_PAY[t], row.def.weight));
    q.chains[id] = row.reached;
    p = pay(save, total);
  }
  if (!p) return null;
  return { ...p, medals: checkMedals(save) };
}

// Claim everything ready on one tab ('daily', 'weekly' or 'tasks'). Returns the total paid.
export function claimAll(save, tab) {
  let total = { crystals: 0, fragments: 0, tickets: 0 };
  const medals = [];
  const take = (name, rows) => { for (const r of rows) if (r.ready) { const got = claim(save, name, r.def.id); if (got) { total = addPay(total, got); medals.push(...got.medals); } } };
  if (tab === 'tasks') { take('first', board(save, 'first')); take('chains', board(save, 'chains')); }
  else {
    // Busy day and the weekly dailies-claimed quest count the others, so they go last.
    const rows = board(save, tab);
    take(tab, rows.filter((r) => !['d_busy', 'w_dailies'].includes(r.def.id)));
    take(tab, board(save, tab));
  }
  return { ...total, medals };
}
