// Rules tests for Blockbound: battle maths, summoning, stacking, chains and the AI.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, LP_START, place, atkOf, hpOf, maxHpOf, CARDS, stackValid, newCard } from '../js/engine/core.js';
import { duel, attack, doAction, mainActions, activateCard, attackOptions } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { COLLECTIBLE } from '../js/data/cards.js';

const filler = Array(30).fill('n_squire');

function setup(seed = 1) {
  const s = createDuel({ seed, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 3; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone, o = {}) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: o.faceUp ?? true });
  else place(s, u, zone);
  if (o.setTurn != null) s.cards[u].setTurn = o.setTurn;
  return u;
}
// Answers come from a queue; anything unexpected falls back to passing or the first option.
function scripted(answers = []) {
  return (s, req) => {
    if (answers.length && (answers[0].decide === req.decide || !answers[0].decide)) {
      const a = answers.shift();
      return typeof a.value === 'function' ? a.value(req) : a.value;
    }
    if (req.decide === 'respond') return null;
    if (req.decide === 'choose') return req.options.slice(0, req.min);
    if (req.decide === 'yesno') return true;
    return { type: 'end' };
  };
}
const run = (s, gen, answers) => runSync(gen, s, scripted(answers));

test('units trade blows on each other\'s HP; the weaker side takes the ATK difference', () => {
  const s = setup();
  const a = give(s, 0, 'n_squire', 'unit'); // 1700 ATK / 2500 HP
  const b = give(s, 1, 's_pebble', 'unit'); // 200 ATK / 2500 HP
  assert.equal(hpOf(s, b), 2500);
  run(s, attack(s, 0, a, b));
  assert.equal(hpOf(s, b), 800);
  assert.equal(hpOf(s, a), 2300);
  assert.equal(s.cards[b].zone, 'unit');
  assert.equal(s.cards[a].zone, 'unit');
  assert.equal(s.players[1].lp, LP_START - 1500);
  assert.equal(s.players[0].lp, LP_START);
});

test('damage stays until the unit leaves the field; a unit at 0 HP is destroyed by battle', () => {
  const s = setup();
  const a = give(s, 0, 'n_squire', 'unit'); // 1700 / 2500
  const b = give(s, 1, 'n_sentinel', 'unit'); // 800 / 4750
  for (let i = 0; i < 2; i++) { s.cards[a].attacks = 0; run(s, attack(s, 0, a, b)); }
  assert.equal(hpOf(s, a), 2500 - 1600);
  assert.equal(hpOf(s, b), 4750 - 3400);
  s.cards[a].attacks = 0;
  run(s, attack(s, 0, a, b)); // the Sentinel has 1350 HP left and takes 1700
  assert.equal(s.cards[b].zone, 'grave', 'out of HP: destroyed by battle');
  assert.equal(hpOf(s, a), 100);
  assert.equal(s.players[1].lp, LP_START - 2700);
  // Back on the field it is unhurt.
  place(s, a, 'hand');
  place(s, a, 'unit', { side: 0 });
  assert.equal(hpOf(s, a), 2500);
});

test('attacking a stronger unit costs the attacker LP; Pierce doubles damage to HP; Sturdy holds on with 1 HP', () => {
  const s = setup();
  const a = give(s, 0, 'n_sentinel', 'unit'); // 800 / 4750
  const d = give(s, 1, 'n_squire', 'unit'); // 1700 / 2500
  run(s, attack(s, 0, a, d));
  assert.equal(s.players[0].lp, LP_START - 900);
  assert.equal(hpOf(s, d), 1700);
  assert.equal(hpOf(s, a), 3050);
  const p = give(s, 0, 'e_drake', 'unit'); // 1800 / 2750, Pierce
  const w = give(s, 1, 's_pebble', 'unit'); // 200 / 2500
  run(s, attack(s, 0, p, w));
  assert.equal(s.cards[w].zone, 'grave', '3600 damage: more than its 2500 HP');
  assert.equal(hpOf(s, p), 2550);
  assert.equal(s.players[1].lp, LP_START - 1600);
  const g = give(s, 1, 's_granite', 'unit'); // 2200 / 6500, Sturdy
  s.cards[g].dmg = 6000;
  s.cards[p].attacks = 0;
  run(s, attack(s, 0, p, g));
  assert.equal(s.cards[g].zone, 'unit', 'Sturdy: not destroyed by battle once per turn');
  assert.equal(hpOf(s, g), 1);
});

test('guard units must be attacked first; swift attacks directly', () => {
  const s = setup();
  give(s, 0, 'l_archer', 'unit');
  give(s, 1, 'n_squire', 'unit');
  const g = give(s, 1, 'n_sentinel', 'unit');
  const acts = mainActions(s, 0);
  assert.ok(acts.find((x) => x.type === 'battle'));
  const opts = attackOptions(s, 0);
  assert.deepEqual(opts[0].targets, [g]);
  assert.equal(opts[0].direct, false);
});

test('high tier units need offerings', () => {
  const s = setup();
  const big = give(s, 0, 'e_magma', 'hand'); // tier 7: two offerings
  assert.ok(!mainActions(s, 0).some((x) => x.type === 'summon' && x.uid === big));
  const f1 = give(s, 0, 'n_cubling', 'unit');
  const f2 = give(s, 0, 's_pebble', 'unit');
  assert.ok(mainActions(s, 0).some((x) => x.type === 'summon' && x.uid === big));
  give(s, 1, 'n_squire', 'unit');
  run(s, doAction(s, 0, { type: 'summon', uid: big }));
  assert.equal(s.cards[big].zone, 'unit');
  assert.equal(s.cards[f1].zone, 'grave');
  assert.equal(s.cards[f2].zone, 'grave');
  // Cubling's Fall drew a card; Magmaheart's Arrive destroyed the opposing unit.
  assert.equal(s.players[0].hand.length, 1);
  assert.equal(s.players[1].units.filter(Boolean).length, 0);
});

test('stack summon needs tiers that add up exactly, with Pebble able to count as 2', () => {
  const s = setup();
  const mono = CARDS.n_construct; // tier 4
  const a = give(s, 0, 's_pebble', 'unit'); // tier 1 or 2
  const b = give(s, 0, 's_mason', 'unit'); // tier 2
  const c = give(s, 0, 'n_cubling', 'unit'); // tier 1
  assert.ok(stackValid(s, mono, [a, b])); // 2 + 2
  assert.ok(stackValid(s, mono, [a, b, c])); // 1 + 2 + 1
  assert.ok(!stackValid(s, mono, [b, c]));
  assert.ok(!stackValid(s, mono, [a]));
  const m = give(s, 0, 'n_construct', 'forge');
  run(s, doAction(s, 0, { type: 'stack', uid: m }), [{ decide: 'choose', value: [a, b] }]);
  assert.equal(s.cards[m].zone, 'unit');
  assert.equal(s.cards[a].zone, 'grave');
});

test('a set trap answers an attack through the chain', () => {
  const s = setup();
  const a = give(s, 0, 'n_wyrmling', 'unit');
  give(s, 1, 'n_stonewall', 'back', { faceUp: false, setTurn: 2 });
  run(s, attack(s, 0, a, null), [{ decide: 'respond', value: (req) => req.options[0] }]);
  assert.equal(s.players[1].lp, LP_START);
  assert.equal(s.endBattle, s.turn);
});

test('traps cannot be used the turn they are set', () => {
  const s = setup();
  const a = give(s, 0, 'n_wyrmling', 'unit');
  give(s, 1, 'n_stonewall', 'back', { faceUp: false, setTurn: 3 });
  let asked = false;
  runSync(attack(s, 0, a, null), s, (st, req) => { if (req.decide === 'respond') asked = true; return null; });
  assert.equal(asked, false);
  assert.equal(s.players[1].lp, LP_START - 1900);
});

test('Null Cube negates a spell', () => {
  const s = setup();
  const t = give(s, 1, 'n_squire', 'unit');
  const spell = give(s, 0, 'n_crusher', 'hand');
  give(s, 1, 'n_nullcube', 'back', { faceUp: false, setTurn: 1 });
  run(s, activateCard(s, 0, spell), [{ decide: 'choose', value: [t] }, { decide: 'respond', value: (req) => req.options[0] }]);
  assert.equal(s.cards[t].zone, 'unit');
  assert.equal(s.cards[spell].zone, 'grave');
});

test('equips fall away with their unit; tokens vanish when they leave', () => {
  const s = setup();
  const k = give(s, 0, 'l_knight', 'unit');
  const blade = give(s, 0, 'l_blade', 'hand');
  run(s, activateCard(s, 0, blade), [{ decide: 'choose', value: [k] }]);
  assert.equal(s.cards[blade].zone, 'back');
  assert.equal(atkOf(s, k), 1700 + 700 + 500);
  const bloom = give(s, 0, 'g_bloom', 'hand');
  run(s, activateCard(s, 0, bloom));
  const tokens = s.players[0].units.filter((u) => u != null && s.cards[u].token);
  assert.equal(tokens.length, 2);
  const quake = give(s, 0, 'n_tremor', 'hand');
  run(s, activateCard(s, 0, quake));
  assert.equal(s.cards[blade].zone, 'grave');
  for (const u of tokens) assert.equal(s.cards[u], undefined);
});

test('terrain changes stats for an element', () => {
  const s = setup();
  const t = give(s, 0, 't_crab', 'unit');
  const g = give(s, 1, 't_sunken', 'hand');
  s.active = 1;
  run(s, activateCard(s, 1, g));
  assert.equal(s.terrains[1], g);
  assert.equal(atkOf(s, t), 700);
  assert.equal(maxHpOf(s, t), 5250);
  assert.equal(hpOf(s, t), 5250);
});

test('each player has their own terrain: a new one replaces only its player\'s own', () => {
  const s = setup();
  const mine = give(s, 0, 't_sunken', 'hand');
  run(s, activateCard(s, 0, mine));
  s.active = 1;
  const theirs = give(s, 1, 'lm_grotto', 'hand');
  run(s, activateCard(s, 1, theirs));
  assert.equal(s.terrains[0], mine, 'your terrain stays when the opponent plays one');
  assert.equal(s.terrains[1], theirs);
  assert.equal(s.cards[mine].zone, 'terrain');
  const next = give(s, 1, 'rf_nexus', 'hand');
  run(s, activateCard(s, 1, next));
  assert.equal(s.cards[theirs].zone, 'grave', 'their second terrain replaced their first');
  assert.equal(s.terrains[0], mine);
  assert.equal(s.terrains[1], next);
});

test('drawing from an empty deck loses the duel', () => {
  const s = createDuel({ seed: 3, first: 0, players: [{ name: 'A', main: ['n_squire'] }, { name: 'B', main: filler }] });
  runSync(duel(s), s, scripted());
  assert.equal(s.winner, 1);
});

test('every collectible card has text or is a plain unit, plus art', () => {
  for (const id of COLLECTIBLE) {
    const d = CARDS[id];
    assert.ok(d.art, `${id} has art`);
    if (d.kind !== 'unit') assert.ok(d.text, `${id} has text`);
    if (d.fx.length) assert.ok(d.text, `${id} explains its effect`);
  }
});

test('AI duels finish for every starter and master deck', () => {
  const ai = makeAI('normal');
  const decks = [...Object.values(STARTERS), ...Object.values(MASTER)];
  for (let i = 0; i < decks.length; i++) {
    const a = decks[i], b = decks[(i + 5) % decks.length];
    const s = createDuel({ seed: 100 + i, players: [{ name: 'A', main: a.main, forge: a.forge }, { name: 'B', main: b.main, forge: b.forge }] });
    runSync(duel(s), s, ai, { maxSteps: 200000 });
    assert.ok(s.winner === 0 || s.winner === 1, `duel ${i} ended`);
  }
});
