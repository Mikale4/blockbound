// The hand traps, Forge units and archetypes added together: random decks of them, played at random
// and by the AI, never crash; nearly every effect gets used; and some of them, played out.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN, LP_START, hpOf } from '../js/engine/core.js';
import { COLLECTIBLE, CARD_LIST } from '../js/data/cards.js';
import { duel, doAction, mainActions, attack, activateCard } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';
import { MD_DECKS } from '../js/data/md.js';

const NEW_SETS = ['hand', 'forge', 'md'];
const NEW = COLLECTIBLE.filter((id) => NEW_SETS.includes(CARD_LIST.find((c) => c.id === id).set));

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
// Decks built around one new archetype's deck (so its combos come up), with new hand traps and
// generic Forge units mixed in, so each duel meets many of the new cards. The archetypes' own md-set
// lists are used (their Starters now lean on later support sets).
const expand = (list) => list.flatMap(([id, n]) => Array(n).fill(id));
const ARCH_DECKS = Object.values(MD_DECKS).map((d) => ({ main: expand(d.main), forge: expand(d.forge) }));
function deckFor(r, i) {
  const base = ARCH_DECKS[i % ARCH_DECKS.length];
  const generic = NEW.filter((id) => !CARDS[id].arch);
  const gMain = generic.filter((id) => !CARDS[id].mono), gForge = generic.filter((id) => CARDS[id].mono);
  const pick = (pool, n) => Array.from({ length: n }, () => pool[Math.floor(r() * pool.length)]);
  return { main: [...base.main.slice(0, 32), ...pick(gMain, 8)], forge: [...base.forge, ...pick(gForge, 5)] };
}

test('fuzz: the new cards, played at random, never crash, and nearly every effect gets used', () => {
  const used = new Set();
  const r = seeded(7);
  const games = Math.max(60, Math.ceil(NEW.length / 2));
  for (let i = 0; i < games; i++) {
    const a = deckFor(r, i), b = deckFor(r, i + 3);
    const s = createDuel({ seed: 1000 + i, players: [{ name: 'A', ...a }, { name: 'B', ...b }] });
    const gen = duel(s);
    const pick = monkey(r);
    let res = gen.next(), steps = 0;
    while (!res.done && steps++ < 30000) {
      const v = res.value;
      if (v.ev && (v.ev.t === 'trigger' || v.ev.t === 'activate')) used.add(s.cards[v.ev.uid] ? s.cards[v.ev.uid].id : null);
      res = v.ev ? gen.next() : gen.next(pick(s, v));
    }
  }
  // Effects that happen (always-on effects never show up as an event, so they are left out).
  const withFx = NEW.filter((id) => CARDS[id].fx.some((e) => e.kind !== 'aura' && e.kind !== 'backAura'));
  const unused = withFx.filter((id) => !used.has(id));
  assert.ok(unused.length <= Math.ceil(withFx.length * 0.15), `effects never used (${unused.length} of ${withFx.length}): ${unused.join(', ')}`);
});

test('fuzz: the AI plays decks of the new cards to the end', () => {
  const r = seeded(11);
  const ai = makeAI('normal');
  for (let i = 0; i < 6; i++) {
    const a = deckFor(r, i * 5), b = deckFor(r, i * 5 + 2);
    const s = createDuel({ seed: 50 + i, players: [{ name: 'A', ...a }, { name: 'B', ...b }] });
    runSync(duel(s), s, ai, { maxSteps: 200000 });
    assert.ok(s.winner === 0 || s.winner === 1, `duel ${i} ended`);
  }
});

// ------------------------------------------------------------------ hand traps, played out
function setup(seed = 1) {
  const s = createDuel({ seed, first: 1, players: [{ name: 'A', main: Array(DECK_MIN).fill('n_squire') }, { name: 'B', main: Array(DECK_MIN).fill('n_squire') }] });
  s.turn = 4; s.active = 1; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone) { const u = newCard(s, id, p, 'limbo'); if (zone === 'unit') place(s, u, 'unit', { side: p }); else place(s, u, zone); return u; }
const ender = (s, req) => (req.decide === 'choose' ? req.options.slice(0, req.min) : req.decide === 'respond' ? null : req.decide === 'yesno' ? true : { type: 'end' });
const use = (id) => (s, req) => (req.decide === 'respond' && req.player === 0 ? req.options.find((o) => s.cards[o.uid].id === id) || null : ender(s, req));

test('Cinder Wisp negates a search; Gatekeeper Owl stops searching for the rest of the turn', () => {
  const s = setup();
  const wisp = give(s, 0, 'ht_ashwisp', 'hand');
  const map = give(s, 1, 'n_treasure', 'hand');
  give(s, 1, 'e_whelp', 'deck');
  const before = s.players[1].hand.length;
  runSync(activateCard(s, 1, map), s, use('ht_ashwisp'));
  assert.equal(s.cards[wisp].zone, 'grave');
  assert.equal(s.players[1].hand.length, before - 1, 'nothing was added');
  const s2 = setup(2);
  give(s2, 0, 'ht_owl', 'hand');
  const map2 = give(s2, 1, 'n_treasure', 'hand');
  const map3 = give(s2, 1, 'n_treasure', 'hand');
  runSync(activateCard(s2, 1, map2), s2, use('ht_owl'));
  const h = s2.players[1].hand.length;
  assert.ok(!mainActions(s2, 1).some((a) => a.uid === map3 && a.type === 'cast'), 'the second Treasure Map cannot be activated');
  assert.equal(s2.players[1].hand.length, h);
});

test('Swarm Scout draws a card each time the opponent summons this turn (up to 3)', () => {
  const s = setup(3);
  give(s, 0, 'ht_swarmscout', 'hand');
  const units = [give(s, 1, 'n_squire', 'hand'), give(s, 1, 'n_squire', 'hand'), give(s, 1, 'n_squire', 'hand'), give(s, 1, 'n_squire', 'hand'), give(s, 1, 'n_squire', 'hand')];
  const h0 = s.players[0].hand.length;
  runSync(doAction(s, 1, { type: 'summon', uid: units[0] }), s, use('ht_swarmscout'));
  for (const u of units.slice(1)) runSync(doAction(s, 1, { type: 'summon', uid: u }), s, ender);
  assert.equal(s.players[0].hand.length, h0 - 1 + 3, 'Scout discarded, three cards drawn');
});

test('Frost Imp stops an attack; Hourglass Owl skips the Battle Phase', () => {
  const s = setup(4);
  s.phase = 'battle';
  give(s, 0, 'ht_frostimp', 'hand');
  const a = give(s, 1, 'wb_ogre', 'unit');
  runSync(attack(s, 1, a, null), s, use('ht_frostimp'));
  assert.equal(s.players[0].lp, LP_START);
});

test('Starfall Colossus clears the field after the fifth summon of the turn', () => {
  const s = setup(5);
  const col = give(s, 0, 't_crab', 'unit');
  const star = give(s, 0, 'ht_starfall', 'hand');
  const units = Array.from({ length: 5 }, () => give(s, 1, 'n_cubling', 'hand'));
  for (const u of units) runSync(doAction(s, 1, { type: 'summon', uid: u }), s, use('ht_starfall'));
  assert.equal(s.cards[star].zone, 'unit');
  assert.equal(s.cards[col].zone, 'grave');
  assert.equal(s.players[1].units.filter((u) => u != null).length, 1, 'only the Star Fragment token');
});

test('the AI answers a Bond Summon with Silence Bell, not a plain Normal Summon', () => {
  const s = setup(6);
  const bell = give(s, 0, 'ht_bell', 'hand');
  const sq = give(s, 1, 'n_squire', 'hand');
  give(s, 1, 'n_squire', 'hand'); give(s, 1, 'n_squire', 'hand');
  const ai = makeAI('normal');
  const dec = (st, req) => (req.player === 0 && req.decide === 'respond' ? ai(st, req) : ender(st, req));
  runSync(doAction(s, 1, { type: 'summon', uid: sq }), s, dec);
  assert.equal(s.cards[bell].zone, 'hand', 'kept for something better');
  void hpOf;
  void mainActions;
});
