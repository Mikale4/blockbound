// Moonrise's old Charge cards became their own archetype, Silvertide: saves move over to the new ids.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { upgradeSave } from '../js/meta/save.js';

test('saves move the old Moonrise Charge cards and Solo progress to Silvertide, once', () => {
  const old = {
    v: 1, rules: 2, coll: { mr_wolf: 3, mr_selenia: 1, mr_omen: 2 }, seen: { mr_wolf: 1 }, avatar: 'mr_selenia',
    decks: [{ name: 'Moon', main: ['mr_wolf', 'mr_wolf', 'mr_omen'], forge: ['mr_leviathan'] }],
    solo: { 'moonrise-0': 1, 'moonrise-1': 1, 'moonrise2-0': 1 },
  };
  const s = upgradeSave(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(s.coll, { st_wolf: 3, st_selenia: 1, mr_omen: 2 });
  assert.ok(s.seen.st_wolf && !('mr_wolf' in s.seen));
  assert.equal(s.avatar, 'st_selenia');
  assert.deepEqual(s.decks[0].main, ['st_wolf', 'st_wolf', 'mr_omen']);
  assert.deepEqual(s.decks[0].forge, ['st_leviathan']);
  assert.deepEqual(s.solo, { 'silvertide-0': 1, 'silvertide-1': 1, 'moonrise2-0': 1 }, 'the old path\'s progress is Silvertide\'s now');
  // Later progress on the new Moonrise path stays put.
  s.solo['moonrise-0'] = 1;
  const again = upgradeSave(JSON.parse(JSON.stringify(s)));
  assert.equal(again.solo['moonrise-0'], 1);
  assert.equal(upgradeSave(null).tideSplit, 1, 'new saves never move Moonrise progress');
});
