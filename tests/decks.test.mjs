// Deck lists and Auto-fill fill empty slots with cards that suit the deck, not generic padding.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS } from '../js/engine/core.js';
import { COLLECTIBLE } from '../js/data/cards.js';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { isPadding, isRemovalHandTrap, supportScore, archKeywords } from '../js/data/deckfill.js';
import { freshSave, fillDeck } from '../js/meta/save.js';

const lists = () => [...Object.entries(STARTERS).map(([a, d]) => ['starter', a, d]), ...Object.entries(MASTER).map(([a, d]) => ['champion', a, d])];

test('no Starter or Champion list is padded with generic cards', () => {
  for (const [kind, a, d] of lists()) {
    const bad = d.main.filter(isPadding);
    assert.deepEqual(bad, [], `${kind} ${a} has generic padding: ${[...new Set(bad)].join(', ')}`);
    for (const id of d.main) if (!CARDS[id].arch) assert.ok(isRemovalHandTrap(id), `${kind} ${a}: ${id}`);
  }
});

test('the hand traps used as filler remove a unit or draw cards', () => {
  for (const id of ['ht_gamma', 'ht_bell', 'ht_ogre', 'ht_reaper', 'ht_grudgeimp', 'ht_swarmscout', 'ht_puff', 'ht_lynx', 'ht_marsh', 'ht_mole']) {
    assert.ok(isRemovalHandTrap(id), id);
    assert.match(CARDS[id].text, /destroy|banish|return it|shuffle it|draw/i, id);
  }
  for (const id of ['ht_ashwisp', 'ht_hourglass', 'n_sinkhole', 'n_secondwind', 'n_treasure', 'n_shatter']) assert.ok(isPadding(id), id);
});

test('cards from other archetypes in a list share its kin or element and are not locked to their own archetype', () => {
  for (const [kind, a, d] of lists()) {
    const mine = d.main.map((id) => CARDS[id]).filter((c) => c.arch === a && c.kind === 'unit');
    const kins = new Set(mine.map((c) => c.kin)), els = new Set(mine.map((c) => c.el));
    for (const id of new Set(d.main)) {
      const c = CARDS[id];
      if (!c.arch || c.arch === a) continue;
      if (c.kind === 'unit') assert.ok(kins.has(c.kin) || els.has(c.el), `${kind} ${a}: ${id} (${c.kin}/${c.el})`);
      const own = archKeywords(c.arch);
      assert.ok(!own.some((w) => new RegExp(`\\b${w}s?\\b`, 'i').test(c.text || '')) || supportScore(a, id) < 0 && STARTERS[a].main.includes(id), `${kind} ${a}: ${id} only works in its own archetype`);
    }
  }
});

test('every list is mostly its own archetype when the archetype has the cards', () => {
  for (const [kind, a, d] of lists()) {
    const own = COLLECTIBLE.filter((id) => CARDS[id].arch === a && !CARDS[id].mono);
    if (own.length < 14) continue;
    const n = d.main.filter((id) => CARDS[id].arch === a).length;
    assert.ok(n >= d.main.length * 0.6, `${kind} ${a}: ${n}/${d.main.length} own cards`);
  }
});

test('Auto-fill picks the archetype, hand traps and kindred cards before generic ones', () => {
  const s = freshSave();
  const arch = 'wyrmtail';
  const own = COLLECTIBLE.filter((id) => CARDS[id].arch === arch && !CARDS[id].mono);
  for (const id of COLLECTIBLE) if (!CARDS[id].mono) s.coll[id] = 3;
  const deck = { id: 'd', name: 'x', arch, main: own.slice(0, 4), forge: [] };
  fillDeck(s, deck, 40);
  assert.equal(deck.main.length, 40);
  assert.equal(deck.main.filter(isPadding).length, 0);
  for (const id of own) assert.ok(deck.main.includes(id), `missing own card ${id}`);
  assert.ok(deck.main.some(isRemovalHandTrap));
  // With only generic cards owned beyond the archetype, Auto-fill still reaches 40.
  const s2 = freshSave();
  for (const id of own) s2.coll[id] = 3;
  for (const id of ['n_sinkhole', 'n_secondwind', 'n_shatter', 'n_treasure', 'n_stonewall', 'n_patch', 'n_quickshield', 'n_squire', 'n_wyrmling', 'n_sentinel', 'n_cubling', 'n_scavenger']) s2.coll[id] = 3;
  const d2 = { id: 'e', name: 'y', arch, main: [], forge: [] };
  fillDeck(s2, d2, 40);
  assert.equal(d2.main.length, 40);
});
