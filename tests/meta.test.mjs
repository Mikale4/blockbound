// Collection and progression tests: packs, crafting, decks, missions and ranks.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, DECK_MIN, DECK_MAX, FORGE_MAX } from '../js/engine/core.js';
import { COLLECTIBLE, RARITY, cardLimit } from '../js/data/cards.js';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { PACKS, openPack, SOLO, MISSIONS, RANKS, STARS_PER_RANK } from '../js/data/meta.js';
import {
  freshSave, grant, craft, dismantle, buyPacks, chooseStarter, activeDeck, deckProblems, canAdd, dailyCheck, bump, claimMission, rankResult,
} from '../js/meta/save.js';

function seeded(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
}

test('every starter and champion deck is legal', () => {
  for (const d of [...Object.values(STARTERS), ...Object.values(MASTER)]) {
    assert.ok(d.main.length >= DECK_MIN && d.main.length <= DECK_MAX, `${d.name} size`);
    assert.ok(d.forge.length <= FORGE_MAX, `${d.name} forge`);
    const counts = {};
    for (const id of [...d.main, ...d.forge]) {
      assert.ok(CARDS[id], `${d.name}: ${id} exists`);
      counts[id] = (counts[id] || 0) + 1;
    }
    for (const [id, n] of Object.entries(counts)) assert.ok(n <= cardLimit(id), `${d.name}: ${id} within limit`);
    for (const id of d.forge) assert.ok(CARDS[id].mono, `${id} is a Monolith`);
    for (const id of d.main) assert.ok(!CARDS[id].mono, `${id} is not a Monolith`);
  }
});

test('choosing a starter gives a legal, active deck', () => {
  for (const arch of Object.keys(STARTERS)) {
    const s = freshSave();
    chooseStarter(s, arch);
    const d = activeDeck(s);
    assert.equal(d.name, STARTERS[arch].name);
    assert.deepEqual(deckProblems(s, d), []);
  }
});

test('packs hold 8 collectible cards and the last is rare or better', () => {
  const r = seeded(7);
  for (const p of PACKS) {
    for (let i = 0; i < 40; i++) {
      const ids = openPack(p.id, r);
      assert.equal(ids.length, 8);
      for (const id of ids) assert.ok(COLLECTIBLE.includes(id));
      assert.notEqual(CARDS[ids[7]].rarity, 'common');
      assert.notEqual(CARDS[ids[6]].rarity, 'common');
    }
  }
});

test('focus packs lean towards their archetypes', () => {
  const r = seeded(11);
  let hit = 0, total = 0;
  for (let i = 0; i < 200; i++) for (const id of openPack('forge', r)) { total++; if (['cinder', 'brick'].includes(CARDS[id].arch)) hit++; }
  assert.ok(hit / total > 0.55, `focus share ${hit / total}`);
});

test('buying packs spends crystals; extra copies become fragments', () => {
  const s = freshSave();
  const packs = buyPacks(s, 'core', 3, seeded(3));
  assert.equal(packs.length, 3);
  assert.equal(s.crystals, 1000 - 300);
  assert.equal(buyPacks(s, 'core', 10), null);
  const id = 'n_squire';
  s.coll[id] = 3;
  const before = s.fragments;
  const [res] = grant(s, [id]);
  assert.equal(s.coll[id], 3);
  assert.equal(res.dust, RARITY.common.dust);
  assert.equal(s.fragments, before + RARITY.common.dust);
});

test('crafting and dismantling move fragments and keep decks legal', () => {
  const s = freshSave();
  chooseStarter(s, 'cinder');
  s.fragments = RARITY.legendary.craft;
  assert.ok(craft(s, 'e_sovereign'));
  assert.equal(s.fragments, 0);
  assert.ok(!craft(s, 'e_sovereign'), 'limit 1');
  const deck = activeDeck(s);
  const n = deck.main.filter((x) => x === 'e_whelp').length;
  assert.ok(dismantle(s, 'e_whelp'));
  assert.equal(deck.main.filter((x) => x === 'e_whelp').length, n - 1);
  assert.equal(s.fragments, RARITY.common.dust);
});

test('canAdd respects ownership, limits and the forge', () => {
  const s = freshSave();
  const deck = { id: 'x', name: 'x', main: [], forge: [] };
  assert.ok(!canAdd(s, deck, 'n_squire'));
  s.coll.n_squire = 5;
  for (let i = 0; i < 3; i++) { assert.ok(canAdd(s, deck, 'n_squire')); deck.main.push('n_squire'); }
  assert.ok(!canAdd(s, deck, 'n_squire'));
  s.coll.n_titan = 1;
  assert.ok(canAdd(s, deck, 'n_titan'));
});

test('daily missions: three a day, progress and claim once', () => {
  const s = freshSave();
  const gift = dailyCheck(s);
  assert.ok(gift >= 100);
  assert.equal(dailyCheck(s), 0);
  assert.equal(s.missions.list.length, 3);
  const m = s.missions.list[0];
  const def = MISSIONS.find((x) => x.id === m.id);
  bump(s, def.stat, def.goal);
  const before = s.crystals;
  assert.equal(claimMission(s, m.id), def.reward);
  assert.equal(s.crystals, before + def.reward);
  assert.equal(claimMission(s, m.id), 0);
});

test('ranked: stars, promotion rewards and no demotion below a rank', () => {
  const s = freshSave();
  rankResult(s, false);
  assert.equal(s.ranked.stars, 0);
  let promoted = false;
  for (let i = 0; i < STARS_PER_RANK; i++) promoted = rankResult(s, true).promoted || promoted;
  assert.ok(promoted);
  assert.equal(s.ranked.tier, 1);
  for (let i = 0; i < 100; i++) rankResult(s, true);
  assert.equal(s.ranked.tier, RANKS.length - 1);
});

test('solo rewards are real cards', () => {
  for (const path of Object.values(SOLO)) {
    assert.equal(path.stages.length, 4);
    for (const st of path.stages) for (const id of st.cards) assert.ok(CARDS[id] && CARDS[id].collectible !== false, id);
  }
});
