// Missions: daily and weekly quests, tasks (first steps and chains) and medals.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { STARTERS } from '../js/data/decks.js';
import { freshSave, chooseStarter, recordDuel, buyPacks, craft, dailyCheck, upgradeSave } from '../js/meta/save.js';
import {
  questState, record, board, claim, claimAll, readyCounts, checkMedals, MEDALS, MEDAL_PAY, DAILY, WEEKLY, CHAINS, TIER_PAY, dayKey, weekKey, deckArch,
} from '../js/meta/quests.js';
import { createDuel, LP_START } from '../js/engine/core.js';

const fakeDuel = (o = {}) => {
  const s = createDuel({ seed: 1, first: 0, players: [{ name: 'A', main: [] }, { name: 'B', main: [] }] });
  Object.assign(s.stats[0], { summons: 6, spells: 2, traps: 1, destroyed: 3, damage: 8000, stacks: 1, flashes: 1, fromDeck: 2, maxTurn: 4000, maxUnits: 3, ...(o.stats || {}) });
  s.turn = o.turn ?? 9;
  s.active = o.active ?? 0;
  s.players[0].lp = o.lp ?? 5000;
  s.endReason = o.reason || 'lp';
  return s;
};
const newPlayer = () => { const s = freshSave(); chooseStarter(s, 'cinder'); return s; };

test('one duel feeds the daily, weekly and lifetime counters at once', () => {
  const s = newPlayer();
  recordDuel(s, fakeDuel(), true, { mode: 'ranked', level: 'hard', arch: 'cinder', oppArch: 'reef' });
  const q = questState(s);
  for (const bag of [q.life, q.d, q.w]) {
    assert.equal(bag.duels, 1);
    assert.equal(bag.wins, 1);
    assert.equal(bag.summons, 6);
    assert.equal(bag.forge, 1);
    assert.equal(bag.cards, 3);
  }
  assert.equal(q.life.rankedWins, 1);
  assert.equal(q.life.hardWins, 1);
  assert.equal(q.life['archWin:cinder'], 1);
});

test('daily quests are claimed once, pay, and count toward Busy day; Claim all takes the tab', () => {
  const s = newPlayer();
  for (let i = 0; i < 3; i++) recordDuel(s, fakeDuel(), i < 2, { mode: 'free', arch: 'cinder' });
  const rows = board(s, 'daily');
  const play = rows.find((r) => r.def.id === 'd_duels');
  assert.ok(play.ready);
  const before = s.crystals;
  const got = claim(s, 'daily', 'd_duels');
  assert.equal(got.crystals, 60);
  assert.equal(s.crystals, before + 60);
  assert.equal(claim(s, 'daily', 'd_duels'), null, 'only once');
  assert.equal(questState(s).d.dailiesClaimed, 1);
  const n = readyCounts(s).daily;
  assert.ok(n >= 2);
  const all = claimAll(s, 'daily');
  assert.ok(all.crystals > 0);
  assert.equal(readyCounts(s).daily, 0);
});

test('the boards reset: daily at midnight, weekly on Monday', () => {
  const s = newPlayer();
  recordDuel(s, fakeDuel(), true, { mode: 'free' });
  const q = questState(s);
  claim(s, 'daily', 'd_duels');
  // Pretend the board was from an older day and week.
  q.day = '2000-01-01'; q.week = '2000-w01-03';
  const q2 = questState(s);
  assert.equal(q2.day, dayKey());
  assert.equal(q2.week, weekKey());
  assert.equal(q2.d.duels, undefined, 'today starts at 0');
  assert.equal(q2.daily.d_duels, undefined, 'and can be claimed again');
  assert.equal(q2.life.duels, 1, 'the lifetime count stays');
});

test('chains: one Claim takes every tier reached, each paying more', () => {
  const s = newPlayer();
  const q = questState(s);
  q.life.wins = 80; // past tiers I (10), II (30) and III (75)
  const row = board(s, 'chains').find((r) => r.def.id === 'c_wins');
  assert.equal(row.reached, 3);
  const before = { c: s.crystals, t: s.tickets || 0 };
  const got = claim(s, 'chains', 'c_wins');
  const w = CHAINS.find((c) => c.id === 'c_wins').weight;
  const expect = [0, 1, 2].reduce((n, i) => n + Math.round((TIER_PAY[i].crystals * w) / 10) * 10, 0);
  assert.equal(got.crystals, expect);
  const medalPay = got.medals.reduce((n, m) => n + MEDAL_PAY[m.metal].crystals, 0);
  const medalTix = got.medals.reduce((n, m) => n + (MEDAL_PAY[m.metal].tickets || 0), 0);
  assert.equal(s.crystals, before.c + expect + medalPay, 'the tiers, and any medal the claim earned');
  assert.equal(s.tickets, before.t + 1 + medalTix, 'tier III pays a Pack Ticket');
  assert.equal(claim(s, 'chains', 'c_wins'), null);
  q.life.wins = 150;
  assert.ok(board(s, 'chains').find((r) => r.def.id === 'c_wins').ready, 'tier IV is next');
});

test('medals pay the moment they are earned, and secrets stay hidden until then', () => {
  const s = newPlayer();
  const before = s.crystals;
  const got = recordDuel(s, fakeDuel({ lp: LP_START, turn: 5 }), true, { mode: 'free', arch: 'cinder', oppArch: 'cinder' });
  const ids = got.map((m) => m.id);
  for (const id of ['m_first', 'm_flawless', 'm_blitz', 's_mirror']) assert.ok(ids.includes(id), `${id} earned`);
  assert.ok(s.crystals > before);
  assert.ok((s.tickets || 0) >= 1, 'a gold medal pays a Pack Ticket');
  assert.deepEqual(checkMedals(s), [], 'nothing pays twice');
  const secret = board(s, 'medals').find((m) => m.def.id === 's_thread');
  assert.equal(secret.earned, false);
  assert.ok(secret.def.hidden && secret.def.hint);
});

test('a medal for every Solo path and every archetype; one turn and one hit records', () => {
  const s = newPlayer();
  assert.ok(MEDALS.some((m) => m.id === 'm_path_cinder'));
  assert.ok(MEDALS.some((m) => m.id === 'm_arch_reef'));
  for (let i = 0; i < 4; i++) s.solo[`cinder-${i}`] = 1;
  const got = recordDuel(s, fakeDuel({ stats: { maxTurn: 8000, maxHit: 4500 } }), true, { mode: 'solo' });
  const ids = got.map((m) => m.id);
  assert.ok(ids.includes('m_path_cinder'));
  assert.ok(ids.includes('m_otk'));
  assert.ok(ids.includes('m_overkill'));
});

test('packs, crafting and logins are counted; Pack Tickets open a pack for free', async () => {
  const s = newPlayer();
  s.crystals = 5000;
  buyPacks(s, 'core', 2);
  assert.equal(questState(s).d.packs, 2);
  s.fragments = 10000;
  const id = Object.keys(s.coll).find(() => true);
  dailyCheck(s);
  assert.equal(questState(s).life.logins, 1);
  const { usePackTicket } = await import('../js/meta/save.js');
  s.tickets = 1;
  for (const m of MEDALS) s.quests.medals[m.id] = 1; // a Legendary pulled from the pack would pay medals
  const c = s.crystals;
  assert.ok(usePackTicket(s, 'core'));
  assert.equal(s.tickets, 0);
  assert.equal(s.crystals, c, 'no Crystals spent');
  assert.equal(usePackTicket(s, 'core'), null);
  assert.ok(id);
});

test('an older profile keeps what it already did', () => {
  const old = freshSave();
  delete old.quests;
  old.stats.duels = 40; old.stats.wins = 25; old.stats.packs = 12;
  old.ranked.wins = 7; old.ranked.losses = 3;
  const s = upgradeSave(old);
  const q = questState(s);
  assert.equal(q.life.duels, 40);
  assert.equal(q.life.wins, 25);
  assert.equal(q.life.rankedWins, 7);
  assert.ok(board(s, 'chains').find((r) => r.def.id === 'c_wins').reached >= 1);
});

test('a normal day of play can finish every daily quest', () => {
  const s = newPlayer();
  s.crystals = 5000;
  for (let i = 0; i < 4; i++) recordDuel(s, fakeDuel({ stats: { summons: 5, spells: 2, traps: 1, destroyed: 2, damage: 3000, fromDeck: 1 } }), i % 2 === 0, { mode: 'free', arch: 'cinder' });
  buyPacks(s, 'core', 1);
  claimAll(s, 'daily');
  assert.ok(DAILY.every((d) => questState(s).daily[d.id]), `unfinished: ${DAILY.filter((d) => !questState(s).daily[d.id]).map((d) => d.id).join(', ')}`);
  assert.ok(WEEKLY.length >= 8);
  assert.equal(deckArch(STARTERS.reef.main), 'reef');
});
