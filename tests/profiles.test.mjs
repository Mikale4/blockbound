// Profile tests: names, passwords, saves per profile and moving the old single save over.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import '../js/data/cards.js';
import {
  useStorage, newMemoryStore, listProfiles, getProfile, lastProfile, createProfile, nameProblem, passProblem, renameProfile, setPassword,
  deleteProfile, checkPassword, touchProfile, loadProfileSave, writeProfileSave, migrateLegacy, saveKey, sha256, MAX_PROFILES,
} from '../js/meta/profiles.js';
import { LEGACY_KEY, freshSave } from '../js/meta/save.js';

// A throwaway password used only by these tests (and for trying the sign-in screen by hand).
const TEST_PASS = 'cubling-test-4821';

const fresh = () => { const st = newMemoryStore(); useStorage(st); return st; };

test('sha256 matches node:crypto', () => {
  for (const s of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'b'.repeat(63), 'c'.repeat(64), 'd'.repeat(1000), 'Bløckbound ✦ 方块']) {
    assert.equal(sha256(s), createHash('sha256').update(s, 'utf8').digest('hex'), `length ${s.length}`);
  }
});

test('creating profiles checks names and keeps a save for each', () => {
  fresh();
  const a = createProfile('  Mika  ');
  assert.ok(a.profile);
  assert.equal(a.profile.name, 'Mika');
  assert.equal(loadProfileSave(a.profile.id).name, 'Mika');
  assert.match(createProfile('mika').error, /already used/);
  assert.match(createProfile('   ').error, /Enter a name/);
  assert.match(createProfile('x'.repeat(17)).error, /16 characters/);
  assert.equal(nameProblem('MIKA', a.profile.id), null, 'renaming to itself is fine');
  const b = createProfile('Rin');
  const save = loadProfileSave(b.profile.id);
  save.crystals = 4321;
  writeProfileSave(b.profile.id, save);
  assert.equal(loadProfileSave(b.profile.id).crystals, 4321);
  assert.equal(loadProfileSave(a.profile.id).crystals, freshSave().crystals, 'saves are separate');
});

test('passwords lock a profile and can be changed or removed', () => {
  fresh();
  assert.match(passProblem('abc'), /at least/);
  assert.match(passProblem(TEST_PASS, TEST_PASS + 'x'), /do not match/);
  const { profile } = createProfile('Locked', TEST_PASS);
  assert.ok(profile.pass && profile.pass.hash !== TEST_PASS, 'only a hash is stored');
  assert.ok(checkPassword(getProfile(profile.id), TEST_PASS));
  assert.ok(!checkPassword(getProfile(profile.id), 'wrong-pass'));
  setPassword(profile.id, 'another-pass');
  assert.ok(!checkPassword(getProfile(profile.id), TEST_PASS));
  assert.ok(checkPassword(getProfile(profile.id), 'another-pass'));
  setPassword(profile.id, '');
  assert.ok(checkPassword(getProfile(profile.id), ''), 'no password: anyone may sign in');
  const open = createProfile('Open');
  assert.equal(open.profile.pass, null);
  assert.ok(checkPassword(open.profile, ''));
});

test('signing in orders profiles and remembers only locked ones', () => {
  fresh();
  const a = createProfile('First', TEST_PASS).profile;
  const b = createProfile('Second').profile;
  touchProfile(a.id, true);
  assert.equal(lastProfile().id, a.id);
  assert.equal(getProfile(a.id).remember, true);
  touchProfile(b.id, true);
  assert.equal(getProfile(b.id).remember, false, 'nothing to remember without a password');
  assert.equal(listProfiles()[0].id, b.id);
});

test('rename, delete and the profile limit', () => {
  fresh();
  const a = createProfile('One').profile;
  createProfile('Two');
  assert.match(renameProfile(a.id, 'two').error, /already used/);
  assert.equal(renameProfile(a.id, 'Uno').profile.name, 'Uno');
  deleteProfile(a.id);
  assert.equal(getProfile(a.id), null);
  assert.equal(listProfiles().length, 1);
  for (let i = listProfiles().length; i < MAX_PROFILES; i++) assert.ok(createProfile(`P${i}`).profile);
  assert.match(createProfile('Extra').error, /already has/);
});

test('the old single save becomes the first profile', () => {
  const st = fresh();
  const old = freshSave();
  old.name = 'Veteran';
  old.crystals = 777;
  old.starter = 'cinder';
  st.setItem(LEGACY_KEY, JSON.stringify(old));
  const p = migrateLegacy();
  assert.equal(p.name, 'Veteran');
  assert.equal(p.pass, null);
  assert.equal(loadProfileSave(p.id).crystals, 777);
  assert.equal(st.getItem(LEGACY_KEY), null, 'old key removed');
  assert.ok(st.getItem(saveKey(p.id)));
  assert.equal(migrateLegacy(), null, 'only once');
  assert.equal(lastProfile().id, p.id);
});

test('an old save that never chose a starter is dropped, not migrated', () => {
  const st = fresh();
  st.setItem(LEGACY_KEY, JSON.stringify(freshSave()));
  assert.equal(migrateLegacy(), null);
  assert.equal(listProfiles().length, 0);
  assert.equal(st.getItem(LEGACY_KEY), null);
});
