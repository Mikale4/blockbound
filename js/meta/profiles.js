// Duelist profiles on this device. Each has a name, an optional password and its own save, all
// kept in this browser's localStorage. There is no server: a password keeps people who share a
// device out of each other's progress, it is not account security.
import { freshSave, upgradeSave, LEGACY_KEY } from './save.js';

const INDEX_KEY = 'blockbound-profiles-v1';
export const MAX_PROFILES = 8;
export const NAME_MAX = 16;
export const PASS_MIN = 4;
const ROUNDS = 2000;

export const saveKey = (id) => `${LEGACY_KEY}:${id}`;

// ------------------------------------------------------------------ storage
// localStorage when the browser allows it, otherwise memory (private modes, tests).
function memoryStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
}
function defaultStore() {
  try {
    const s = globalThis.localStorage;
    if (s) { s.setItem('__bb', '1'); s.removeItem('__bb'); return s; }
  } catch { /* blocked */ }
  return memoryStore();
}
let store = defaultStore();
export function useStorage(s) { store = s || memoryStore(); }
export const newMemoryStore = memoryStore;

const readJSON = (k) => { try { const raw = store.getItem(k); return raw ? JSON.parse(raw) : null; } catch { return null; } };
const writeJSON = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

function readIndex() {
  const ix = readJSON(INDEX_KEY);
  return ix && Array.isArray(ix.list) ? ix : { v: 1, list: [], last: null };
}
const writeIndex = (ix) => writeJSON(INDEX_KEY, ix);

// ------------------------------------------------------------------ profiles
// Most recently used first.
export function listProfiles() {
  return readIndex().list.slice().sort((a, b) => (b.last || 0) - (a.last || 0));
}
export function getProfile(id) { return readIndex().list.find((p) => p.id === id) || null; }
export function lastProfile() { const ix = readIndex(); return ix.list.find((p) => p.id === ix.last) || null; }

export const cleanName = (name) => String(name || '').replace(/\s+/g, ' ').trim();

// Why a name cannot be used, or null if it can.
export function nameProblem(name, exceptId = null) {
  const n = cleanName(name);
  if (!n) return 'Enter a name.';
  if (n.length > NAME_MAX) return `Names can be up to ${NAME_MAX} characters.`;
  if (readIndex().list.some((p) => p.id !== exceptId && p.name.toLowerCase() === n.toLowerCase())) return 'That name is already used on this device.';
  return null;
}

export function passProblem(pass, confirm) {
  if (!pass) return null;
  if (pass.length < PASS_MIN) return `Passwords need at least ${PASS_MIN} characters.`;
  if (confirm !== undefined && pass !== confirm) return 'The two passwords do not match.';
  return null;
}

let seq = 0;
const newId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

// Returns { profile } or { error }.
export function createProfile(name, pass = '') {
  const ix = readIndex();
  if (ix.list.length >= MAX_PROFILES) return { error: `This device already has ${MAX_PROFILES} profiles. Delete one in Settings first.` };
  const err = nameProblem(name) || passProblem(pass);
  if (err) return { error: err };
  const profile = { id: newId(), name: cleanName(name), created: Date.now(), last: 0, pass: pass ? hashPass(pass) : null, remember: false };
  const save = freshSave();
  save.name = profile.name;
  writeJSON(saveKey(profile.id), save);
  ix.list.push(profile);
  writeIndex(ix);
  return { profile };
}

function update(id, fn) {
  const ix = readIndex();
  const p = ix.list.find((x) => x.id === id);
  if (!p) return null;
  fn(p, ix);
  writeIndex(ix);
  return p;
}

// Marks a sign-in: this profile becomes the one offered first next time.
export function touchProfile(id, remember = false) {
  return update(id, (p, ix) => {
    p.last = Math.max(Date.now(), ...ix.list.map((x) => (x.last || 0) + 1));
    p.remember = !!(remember && p.pass);
    ix.last = id;
  });
}
export function forgetDevice(id) { return update(id, (p) => { p.remember = false; }); }

export function renameProfile(id, name) {
  const err = nameProblem(name, id);
  if (err) return { error: err };
  const p = update(id, (x) => { x.name = cleanName(name); });
  return p ? { profile: p } : { error: 'Profile not found.' };
}

// pass = '' removes the password.
export function setPassword(id, pass) {
  const err = passProblem(pass);
  if (err) return { error: err };
  const p = update(id, (x) => { x.pass = pass ? hashPass(pass) : null; if (!pass) x.remember = false; });
  return p ? { profile: p } : { error: 'Profile not found.' };
}

export function deleteProfile(id) {
  const ix = readIndex();
  ix.list = ix.list.filter((p) => p.id !== id);
  if (ix.last === id) ix.last = null;
  writeIndex(ix);
  try { store.removeItem(saveKey(id)); } catch { /* ignore */ }
}

export function checkPassword(profile, pass) {
  if (!profile || !profile.pass) return true;
  const { salt, hash, n } = profile.pass;
  return stretch(salt, String(pass || ''), n || ROUNDS) === hash;
}

// ------------------------------------------------------------------ saves
export function loadProfileSave(id) { return upgradeSave(readJSON(saveKey(id))); }
export function writeProfileSave(id, save) { return writeJSON(saveKey(id), save); }

// The save from before profiles existed becomes the first profile, with no password.
// One that never got past choosing a starter deck holds nothing worth keeping.
export function migrateLegacy() {
  const ix = readIndex();
  if (ix.list.length) return null;
  const old = readJSON(LEGACY_KEY);
  if (!old || typeof old !== 'object' || !old.starter) {
    try { store.removeItem(LEGACY_KEY); } catch { /* ignore */ }
    return null;
  }
  const save = upgradeSave(old);
  const name = cleanName(save.name).slice(0, NAME_MAX) || 'Duelist';
  const profile = { id: newId(), name, created: save.created || Date.now(), last: Date.now(), pass: null, remember: false };
  save.name = name;
  if (!writeJSON(saveKey(profile.id), save)) return null;
  ix.list.push(profile);
  ix.last = profile.id;
  writeIndex(ix);
  try { store.removeItem(LEGACY_KEY); } catch { /* ignore */ }
  return profile;
}

// ------------------------------------------------------------------ hashing
// SHA-256 in plain JavaScript, so passwords also work where crypto.subtle is missing
// (pages served over plain http to a phone on the local network).
const K = [], H0 = [];
{
  const prime = (x) => { for (let i = 2; i * i <= x; i++) if (x % i === 0) return false; return true; };
  for (let n = 2; K.length < 64; n++) {
    if (!prime(n)) continue;
    if (H0.length < 8) H0.push(((Math.sqrt(n) % 1) * 2 ** 32) | 0);
    K.push(((Math.cbrt(n) % 1) * 2 ** 32) | 0);
  }
}
const ror = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(text) {
  const msg = new TextEncoder().encode(String(text));
  const len = msg.length;
  const total = Math.ceil((len + 9) / 64) * 64;
  const buf = new Uint8Array(total);
  buf.set(msg);
  buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, Math.floor(len / 0x20000000));
  dv.setUint32(total - 4, (len * 8) >>> 0);
  const H = H0.slice();
  const W = new Int32Array(64);
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getInt32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const x = W[i - 15], y = W[i - 2];
      W[i] = (W[i - 16] + (ror(x, 7) ^ ror(x, 18) ^ (x >>> 3)) + W[i - 7] + (ror(y, 17) ^ ror(y, 19) ^ (y >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

function stretch(salt, pass, n) {
  let x = sha256(`${salt}:${pass}`);
  for (let i = 1; i < n; i++) x = sha256(salt + x);
  return x;
}

function randomSalt() {
  const b = new Uint8Array(12);
  try { globalThis.crypto.getRandomValues(b); } catch { for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256); }
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function hashPass(pass) {
  const salt = randomSalt();
  return { salt, hash: stretch(salt, pass, ROUNDS), n: ROUNDS };
}
