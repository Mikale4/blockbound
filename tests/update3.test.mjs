// The third big update: Terrains as Spells, grave materials, Scales from the grave, Battle Phase
// Acts, Lasting-card offerings, tournaments, the new packs and decks, and the newest archetypes.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { COLLECTIBLE, CARD_LIST, cardLimit } from '../js/data/cards.js';
import { duel, doAction, mainActions, targetOptions, attack } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { PACKS, packById, openPack, SOLO } from '../js/data/meta.js';
import { NX_DECKS, NX_ARCHES } from '../js/data/nx.js';
import { newTourney, setResult, simulate, myMatch, pendingCPU, matchesOf } from '../js/meta/tourney.js';

const filler = Array(DECK_MIN).fill('n_squire');
function setup(seed = 1) {
  const s = createDuel({ seed, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 3; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone, o = {}) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back' || zone === 'terrain') place(s, u, zone, { side: p, faceUp: o.faceUp ?? true });
  else place(s, u, zone);
  return u;
}
const pickAll = (answers) => { const q = answers.slice(); return (s, req) => (req.decide === 'choose' ? (q.length ? q.shift() : req.options.slice(0, req.min)) : req.decide === 'yesno' ? true : null); };

test('a Terrain is a Spell its controller holds: Spell/Trap removal can target it', () => {
  const s = setup();
  const t = give(s, 1, 'tr_ridge', 'terrain');
  const col = give(s, 0, 'e_colossus', 'unit');
  assert.deepEqual(targetOptions(s, 0, col, { side: 'opp', zone: 'back' }, null), [t]);
});

test('Graveforge Warden Stacks with grave units, which are banished', () => {
  const s = setup();
  const a = give(s, 0, 'e_whelp', 'grave'), b = give(s, 0, 'e_whelp', 'grave');
  const w = give(s, 0, 'fg_handforge', 'forge');
  assert.ok(mainActions(s, 0).some((x) => x.type === 'stack' && x.uid === w), 'Stack is offered from grave materials');
  runSync(doAction(s, 0, { type: 'stack', uid: w }), s, pickAll([[a, b]]));
  assert.equal(s.cards[w].zone, 'unit');
  assert.equal(s.cards[a].zone, 'banished');
  assert.equal(s.cards[b].zone, 'banished');
});

test('Scales summon from the grave too, with no offerings', () => {
  const s = setup();
  const lo = give(s, 0, 'ar_stargazer', 'back'), hi = give(s, 0, 'ar_timegazer', 'back');
  const big = give(s, 0, 'ar_sorcerer', 'grave');
  const act = mainActions(s, 0).find((x) => x.type === 'act' && (x.uid === lo || x.uid === hi));
  assert.ok(act, 'the Scale Back Act is offered');
  runSync(doAction(s, 0, act), s, pickAll([[big]]));
  assert.equal(s.cards[big].zone, 'unit');
});

test('Battle Phase Acts are offered in the Battle Phase, not the Main Phase', () => {
  const s = setup();
  s.players[0].deck.push(newCard(s, 'tn_bamboo', 0, 'deck'));
  const pin = give(s, 0, 'tn_pinwyrm', 'unit');
  assert.ok(!mainActions(s, 0).some((x) => x.type === 'act' && x.uid === pin));
  s.phase = 'battle';
  assert.ok(mainActions(s, 0).some((x) => x.type === 'act' && x.uid === pin));
});

test('Elder Draco units can be offered Lasting Spells and Traps', () => {
  const s = setup();
  const a = give(s, 0, 'ed_heritage', 'back'), b = give(s, 0, 'ed_ward', 'back');
  const king = give(s, 0, 'ed_agnimar', 'hand');
  assert.ok(mainActions(s, 0).some((x) => x.type === 'summon' && x.uid === king));
  runSync(doAction(s, 0, { type: 'summon', uid: king }), s, pickAll([[a, b]]));
  assert.equal(s.cards[king].zone, 'unit');
  assert.equal(s.cards[a].zone, 'grave');
});

test('Lovelorn Devotee cannot be destroyed by battle and reflects the attack', () => {
  const s = setup();
  s.active = 1; s.phase = 'battle';
  const dev = give(s, 0, 'lv_devotee', 'unit');
  const atk = give(s, 1, 'e_magma', 'unit');
  const lp = s.players[1].lp;
  runSync(attack(s, 1, atk, dev), s, pickAll([]));
  assert.equal(s.cards[dev].zone, 'unit');
  assert.ok(s.players[1].lp < lp, 'the attacker\'s controller took damage');
});

test('tournaments: brackets of 8 and 16 run to a champion', () => {
  for (const size of [8, 16]) {
    const t = newTourney({ size, playing: true, list: 'starter', level: 'easy', me: { name: 'Me' } });
    assert.equal(t.entrants.length, size);
    assert.equal(t.entrants.filter((e) => e.me).length, 1);
    assert.equal(matchesOf(t).length, size / 2);
    let rounds = 0;
    while (t.champion == null && rounds < 10) {
      const mine = myMatch(t);
      if (mine) setResult(t, mine, t.entrants[mine.a].me ? 0 : 1);
      for (const m of pendingCPU(t)) setResult(t, m, 0);
      rounds++;
    }
    assert.ok(t.entrants[t.champion].me, 'the player who won every match is champion');
    assert.equal(t.rounds.length, Math.log2(size));
  }
});

test('a CPU tournament match can be simulated to a winner', () => {
  const t = newTourney({ size: 8, playing: false, list: 'starter', level: 'easy' });
  const m = pendingCPU(t)[0];
  const w = simulate(t, m, 7);
  assert.ok(w === 0 || w === 1);
});

test('Spell, Trap, Echo and new archetype packs lean towards their cards', () => {
  for (const id of ['spells', 'traps', 'echoes', 'nx_embertide', 'nx_grovestone', 'nx_lumbra', 'nx_frostvolt', 'nx_aether', 'legacy']) {
    const p = packById(id);
    assert.ok(p, id);
    const got = Array.from({ length: 10 }, () => openPack(id)).flat();
    const on = got.filter((c) => (p.arches ? p.arches.includes(CARDS[c].arch) : p.pick(CARDS[c]))).length;
    assert.ok(on >= got.length * 0.5, `${id}: ${on}/${got.length}`);
  }
});

test('every new archetype has a legal starter, a full champion list and a Solo path', () => {
  for (const a of Object.keys(NX_DECKS)) {
    const st = STARTERS[a], ch = MASTER[a];
    // A few decks are built at a larger size on purpose (Scrapheap's 60-card mill).
    const size = (NX_ARCHES[a] && NX_ARCHES[a].deckSize) || 40;
    assert.equal(st.main.length, size, a);
    assert.equal(ch.main.length, size, a);
    assert.equal(ch.forge.length, 20, a);
    const n = {};
    for (const id of [...ch.main, ...ch.forge]) n[id] = (n[id] || 0) + 1;
    for (const [id, k] of Object.entries(n)) assert.ok(k <= cardLimit(id), `${a}: ${id}`);
    assert.equal(SOLO[a].stages.length, 4, a);
    assert.equal(SOLO[a].stages[3].level, 'master', a);
  }
});

// ------------------------------------------------------------------ fuzz
function seeded(seed) { let x = seed; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; }
function monkey(r) {
  return (s, req) => {
    const any = (arr) => arr[Math.floor(r() * arr.length)];
    switch (req.decide) {
      case 'main': return any(req.actions);
      case 'battle': {
        if (req.attacks.length && r() < 0.8) { const a = any(req.attacks); const t = a.targets.length && (!a.direct || r() < 0.5) ? any(a.targets) : null; return { type: 'attack', uid: a.uid, target: t }; }
        if (req.actions.length && r() < 0.3) return any(req.actions);
        return { type: r() < 0.5 ? 'main2' : 'end' };
      }
      case 'choose': { const opts = req.options.slice().sort(() => r() - 0.5); const n = req.min + Math.floor(r() * (req.max - req.min + 1)); return opts.slice(0, n); }
      case 'respond': return r() < 0.7 ? any(req.options) : null;
      case 'replay': return req.targets.length ? any(req.targets) : req.direct ? 'direct' : null;
      case 'yesno': return r() < 0.7;
      default: return null;
    }
  };
}
const setOf = (id) => CARD_LIST.find((c) => c.id === id).set;

test('fuzz: the newest archetypes and the Legacy support, played at random, never crash', () => {
  const arches = [...Object.keys(NX_DECKS), 'cinder', 'reef', 'moss', 'brick', 'halo', 'hex', 'rime', 'shard', 'dynamo', 'tempest', 'nebula', 'mirage', 'mothkin', 'vesper', 'gear', 'warband', 'corsair', 'relic', 'blink'];
  const r = seeded(21);
  const used = new Set();
  for (let i = 0; i < arches.length * 2; i++) {
    const A = arches[i % arches.length], B = arches[(i * 7 + 5) % arches.length];
    const deck = (a) => (r() < 0.5 ? MASTER : STARTERS)[a];
    const s = createDuel({ seed: 3000 + i, players: [{ name: 'A', ...deck(A) }, { name: 'B', ...deck(B) }] });
    const gen = duel(s);
    const pick = monkey(r);
    let res = gen.next(), steps = 0;
    while (!res.done && steps++ < 30000) {
      const v = res.value;
      if (v.ev && (v.ev.t === 'trigger' || v.ev.t === 'activate')) used.add(s.cards[v.ev.uid] ? s.cards[v.ev.uid].id : null);
      res = v.ev ? gen.next() : gen.next(pick(s, v));
    }
  }
  const NEW = COLLECTIBLE.filter((id) => ['nx', 'legacy'].includes(setOf(id)) && CARDS[id].fx.some((e) => e.kind !== 'aura' && e.kind !== 'backAura'));
  const unused = NEW.filter((id) => !used.has(id));
  assert.ok(unused.length <= Math.ceil(NEW.length * 0.25), `effects never used (${unused.length} of ${NEW.length})`);
});

test('fuzz: the Master AI plays champion lists of the newest archetypes to the end', () => {
  const arches = Object.keys(NX_DECKS);
  const ai = makeAI('master');
  for (let i = 0; i < 4; i++) {
    const A = arches[(i * 13) % arches.length], B = arches[(i * 13 + 7) % arches.length];
    const s = createDuel({ seed: 90 + i, players: [{ name: 'A', ...MASTER[A] }, { name: 'B', ...MASTER[B] }] });
    runSync(duel(s), s, ai, { maxSteps: 300000 });
    assert.ok(s.winner === 0 || s.winner === 1, `${A} vs ${B} ended`);
  }
});
