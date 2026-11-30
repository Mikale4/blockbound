// Tests for the expansion mechanics (Freeze, Drain, Veil, Flash, Bond, Ascend, Banish, Charge,
// generic Monoliths) and a fuzz run that plays every card in random decks.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, LP_START, place, atkOf, CARDS, newCard, bondValid, stackValid, isFrozen } from '../js/engine/core.js';
import { duel, attack, doAction, mainActions, activateCard, attackOptions, canAttack } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';
import { COLLECTIBLE } from '../js/data/cards.js';

const filler = Array(30).fill('n_squire');
function setup(seed = 1) {
  const s = createDuel({ seed, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 3; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone, o = {}) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: o.faceUp ?? true, pos: o.pos ?? 'atk' });
  else place(s, u, zone);
  if (o.setTurn != null) s.cards[u].setTurn = o.setTurn;
  return u;
}
function scripted(answers = []) {
  return (s, req) => {
    if (answers.length && (answers[0].decide === req.decide || !answers[0].decide)) {
      const a = answers.shift();
      return typeof a.value === 'function' ? a.value(req) : a.value;
    }
    if (req.decide === 'respond') return null;
    if (req.decide === 'choose') return req.options.slice(0, req.min);
    if (req.decide === 'yesno') return true;
    if (req.decide === 'pos') return 'atk';
    return { type: 'end' };
  };
}
const run = (s, gen, answers) => runSync(gen, s, scripted(answers));

test('Freeze stops attacks and position changes until the end of its controller\'s next turn', () => {
  const s = setup();
  const kit = give(s, 0, 'r_kit', 'hand');
  const foe = give(s, 1, 'n_squire', 'unit');
  run(s, doAction(s, 0, { type: 'summon', uid: kit }), [{ decide: 'choose', value: [foe] }]);
  assert.ok(isFrozen(s, foe));
  s.turn = 4; s.active = 1; // their next turn
  assert.equal(canAttack(s, foe), false);
  assert.ok(!mainActions(s, 1).some((a) => a.type === 'pos' && a.uid === foe));
  s.turn = 5; s.active = 0;
  assert.ok(!isFrozen(s, foe), 'thawed after their turn');
});

test('Drain gains the battle damage as LP', () => {
  const s = setup();
  const bat = give(s, 0, 'vs_courtier', 'unit'); // 1600, Drain
  run(s, attack(s, 0, bat, null));
  assert.equal(s.players[1].lp, LP_START - 1600);
  assert.equal(s.players[0].lp, LP_START + 1600);
});

test('Veil units cannot be attacked while their controller has a unit without Veil', () => {
  const s = setup();
  const a = give(s, 0, 'n_squire', 'unit');
  const veiled = give(s, 1, 'mg_specter', 'unit');
  const plain = give(s, 1, 'n_cubling', 'unit');
  const opt = attackOptions(s, 0).find((o) => o.uid === a);
  assert.deepEqual(opt.targets, [plain]);
  place(s, plain, 'grave');
  assert.deepEqual(attackOptions(s, 0).find((o) => o.uid === a).targets, [veiled], 'alone, it can be attacked');
});

test('Flash: a card in the hand negates an attack and is discarded', () => {
  const s = setup();
  const a = give(s, 0, 'n_wyrmling', 'unit');
  const weaver = give(s, 1, 'mg_veilweaver', 'hand');
  run(s, attack(s, 0, a, null), [{ decide: 'respond', value: (req) => req.options.find((o) => o.uid === weaver) }]);
  assert.equal(s.players[1].lp, LP_START);
  assert.equal(s.cards[weaver].zone, 'grave');
});

test('Bond Summon needs one unit for each listed material', () => {
  const s = setup();
  const fen = CARDS.r_fenrir; // 1 Rime unit + 1 Beast
  const wolf = give(s, 0, 'r_wolf', 'unit'); // Rime Beast
  const owl = give(s, 0, 'r_owl', 'unit'); // Rime Bird
  const boar = give(s, 0, 'g_boar', 'unit'); // Beast
  assert.ok(bondValid(s, fen, [owl, wolf]));
  assert.ok(bondValid(s, fen, [wolf, boar]));
  assert.ok(!bondValid(s, fen, [owl, boar].slice(0, 1)));
  assert.ok(!bondValid(s, fen, [owl, give(s, 0, 'n_squire', 'unit')]), 'needs a Beast');
  const m = give(s, 0, 'r_fenrir', 'forge');
  assert.ok(mainActions(s, 0).some((a) => a.type === 'bond' && a.uid === m));
  run(s, doAction(s, 0, { type: 'bond', uid: m }), [{ decide: 'choose', value: [owl, wolf] }]);
  assert.equal(s.cards[m].zone, 'unit');
  assert.equal(s.cards[m].how, 'bond');
  assert.equal(s.cards[owl].zone, 'grave');
  assert.equal(s.stats[0].bonds, 1);
});

test('Crystallize Bond Summons with hand cards too; Chimera needs different Elements', () => {
  const s = setup();
  const sentry = give(s, 0, 'sh_sentry', 'unit');
  const mote = give(s, 0, 'sh_mote', 'hand');
  const colossus = give(s, 0, 'sh_colossus', 'forge');
  const spell = give(s, 0, 'sh_crystallize', 'hand');
  run(s, activateCard(s, 0, spell), [{ decide: 'choose', value: [colossus] }, { decide: 'choose', value: [sentry, mote] }]);
  assert.equal(s.cards[colossus].zone, 'unit');
  assert.equal(s.cards[mote].zone, 'grave');
  const chim = CARDS.n_chimera;
  const a = give(s, 0, 'n_squire', 'unit'), b = give(s, 0, 'l_knight', 'unit'), c = give(s, 0, 'e_drake', 'unit');
  assert.ok(!bondValid(s, chim, [a, b]), 'both Lumen');
  assert.ok(bondValid(s, chim, [a, c]));
});

test('Ascend Summon replaces a matching unit in its slot without the Normal Summon', () => {
  const s = setup();
  const grub = give(s, 0, 'mk_grub', 'unit'); // Tier 1 Mothkin
  const slot = s.cards[grub].slot;
  const cocoon = give(s, 0, 'mk_cocoon', 'hand');
  const handBefore = s.players[0].hand.length;
  assert.ok(mainActions(s, 0).some((a) => a.type === 'ascend' && a.uid === cocoon));
  run(s, doAction(s, 0, { type: 'ascend', uid: cocoon }), [{ decide: 'choose', value: [grub] }]);
  assert.equal(s.cards[cocoon].zone, 'unit');
  assert.equal(s.cards[cocoon].slot, slot);
  assert.equal(s.cards[grub].zone, 'grave');
  assert.equal(s.players[0].normalUsed, false);
  assert.equal(s.players[0].hand.length, handBefore - 1 + 1, 'Leafgrub drew a card when it fell');
  // Duskwing needs Tier 3 or 4: it can ascend from the cocoon, and its effect fires.
  const trap = give(s, 1, 'n_stonewall', 'back', { faceUp: false });
  const dusk = give(s, 0, 'mk_duskwing', 'hand');
  run(s, doAction(s, 0, { type: 'ascend', uid: dusk }), [{ decide: 'choose', value: [cocoon] }, { decide: 'choose', value: [trap] }]);
  assert.equal(s.cards[dusk].how, 'ascend');
  assert.equal(s.cards[trap].zone, 'grave');
});

test('Banished cards leave play without Fall effects and power Void Gazer', () => {
  const s = setup();
  const egg = give(s, 1, 'e_egg', 'unit'); // Fall: search
  const exile = give(s, 0, 'n_exile', 'hand');
  const deckBefore = s.players[1].deck.length;
  run(s, activateCard(s, 0, exile), [{ decide: 'choose', value: [egg] }]);
  assert.equal(s.cards[egg].zone, 'banished');
  assert.equal(s.players[1].deck.length, deckBefore, 'no Fall search');
  const gazer = give(s, 1, 'nb_gazer', 'unit');
  give(s, 1, 'n_squire', 'banished');
  assert.equal(atkOf(s, gazer), 1600 + 200);
});

test('Charge: Coilbot stores 2 and spends them for 500 damage', () => {
  const s = setup();
  const coil = give(s, 0, 'dy_coil', 'hand');
  run(s, doAction(s, 0, { type: 'summon', uid: coil }));
  assert.equal(s.cards[coil].counters, 2);
  const act = mainActions(s, 0).find((a) => a.type === 'act' && a.uid === coil);
  assert.ok(act);
  run(s, doAction(s, 0, act));
  assert.equal(s.cards[coil].counters, 0);
  assert.equal(s.players[1].lp, LP_START - 500);
  assert.ok(!mainActions(s, 0).some((a) => a.type === 'act' && a.uid === coil), 'no Charge left');
});

test('generic Monoliths stack from any units whose Tiers add up', () => {
  const s = setup();
  const gate = CARDS.n_gatekeeper; // Tier 6, any units
  const a = give(s, 0, 'r_lynx', 'unit'); // Frost 3
  const b = give(s, 0, 'gw_bomber', 'unit'); // Stone 3
  const c = give(s, 0, 'mg_dancer', 'unit'); // Aether 3
  assert.ok(stackValid(s, gate, [a, b]));
  assert.ok(stackValid(s, gate, [b, c]));
  assert.ok(!stackValid(s, gate, [a]));
  const generic = COLLECTIBLE.filter((id) => CARDS[id].stack && !CARDS[id].stack.some && !CARDS[id].stack.each && !CARDS[id].arch);
  assert.ok(generic.length >= 15, `${generic.length} generic Monoliths`);
});

// The four cards random play rarely reaches.
test('Feedback Loop spends 3 Charge to negate a Spell', () => {
  const s = setup();
  s.active = 1;
  const tesla = give(s, 0, 'dy_tesla', 'unit');
  s.cards[tesla].counters = 3;
  give(s, 0, 'dy_feedback', 'back', { faceUp: false, setTurn: 1 });
  const spell = give(s, 1, 'n_crusher', 'hand');
  run(s, activateCard(s, 1, spell), [{ decide: 'choose', value: [tesla] }, { decide: 'respond', value: (req) => req.options[0] }, { decide: 'choose', value: [tesla] }]);
  assert.equal(s.cards[tesla].zone, 'unit', 'Cube Crusher was negated');
  assert.equal(s.cards[tesla].counters, 0);
});

test('Sudden Molt Ascend Summons from the hand when the opponent summons', () => {
  const s = setup();
  s.active = 1;
  const grub = give(s, 0, 'mk_grub', 'unit');
  const cocoon = give(s, 0, 'mk_cocoon', 'hand');
  give(s, 0, 'mk_molt', 'back', { faceUp: false, setTurn: 1 });
  const squire = give(s, 1, 'n_squire', 'hand');
  run(s, doAction(s, 1, { type: 'summon', uid: squire }), [{ decide: 'respond', value: (req) => req.options[0] }, { decide: 'choose', value: [cocoon] }, { decide: 'choose', value: [grub] }]);
  assert.equal(s.cards[cocoon].zone, 'unit');
  assert.equal(s.cards[grub].zone, 'grave');
});

test('The Grand Artificer Bond Summons with hand cards when it arrives', () => {
  const s = setup();
  const o1 = give(s, 0, 'n_squire', 'unit'), o2 = give(s, 0, 'n_squire', 'unit');
  const drill = give(s, 0, 'gw_drill', 'hand'), clock = give(s, 0, 'gw_clock', 'hand');
  const jack = give(s, 0, 'gw_steamjack', 'forge');
  const art = give(s, 0, 'gw_artificer', 'hand');
  run(s, doAction(s, 0, { type: 'summon', uid: art }), [{ decide: 'choose', value: [o1, o2] }, { decide: 'choose', value: [jack] }, { decide: 'choose', value: [drill, clock] }]);
  assert.equal(s.cards[art].zone, 'unit');
  assert.equal(s.cards[jack].zone, 'unit');
  assert.equal(s.cards[drill].zone, 'grave');
});

test('Emergency Overhaul Bond Summons on the opponent\'s turn', () => {
  const s = setup();
  s.active = 1;
  const drill = give(s, 0, 'gw_drill', 'unit'), clock = give(s, 0, 'gw_clock', 'unit');
  const jack = give(s, 0, 'gw_steamjack', 'forge');
  give(s, 0, 'gw_overhaul', 'back', { faceUp: false, setTurn: 1 });
  const squire = give(s, 1, 'n_squire', 'hand');
  run(s, doAction(s, 1, { type: 'summon', uid: squire }), [{ decide: 'respond', value: (req) => req.options[0] }, { decide: 'choose', value: [jack] }, { decide: 'choose', value: [drill, clock] }]);
  assert.equal(s.cards[jack].zone, 'unit');
});

// ------------------------------------------------------------------ fuzz
function rngFrom(seed) { let x = seed | 0 || 1; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; }
function randomDeck(r) {
  const main = COLLECTIBLE.filter((id) => !CARDS[id].mono);
  const forge = COLLECTIBLE.filter((id) => CARDS[id].mono);
  const pick = (pool, n) => Array.from({ length: n }, () => pool[Math.floor(r() * pool.length)]);
  return { main: pick(main, 34), forge: pick(forge, 8) };
}
// Picks anything legal at random, so every branch of every card gets a turn.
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
      case 'choose': {
        if (req.sets && req.sets.length) return any(req.sets);
        const opts = req.options.slice().sort(() => r() - 0.5);
        const n = req.min + Math.floor(r() * (req.max - req.min + 1));
        return opts.slice(0, n);
      }
      case 'respond': return r() < 0.6 ? any(req.options) : null;
      case 'yesno': return r() < 0.7;
      case 'pos': return r() < 0.5 ? 'atk' : 'def';
      default: return null;
    }
  };
}

test('fuzz: random decks of every card, played at random, never crash', () => {
  for (let i = 0; i < 260; i++) {
    const r = rngFrom(9000 + i);
    const A = randomDeck(r), B = randomDeck(r);
    const s = createDuel({ seed: 500 + i, players: [{ name: 'A', ...A }, { name: 'B', ...B }] });
    const agent = monkey(r);
    try {
      runSync(duel(s), s, agent, { maxSteps: 60000 });
    } catch (e) {
      if (/step limit/.test(e.message)) continue; // a random player can stall; that is not a bug
      const last = s.log.slice(-6).map((l) => l.text).join(' | ');
      throw new Error(`duel ${i}: ${e.stack}\nlast log: ${last}`);
    }
  }
});

test('fuzz: the AI plays random decks of every card to the end', () => {
  const ai = makeAI('easy');
  for (let i = 0; i < 30; i++) {
    const r = rngFrom(7000 + i);
    const A = randomDeck(r), B = randomDeck(r);
    const s = createDuel({ seed: 900 + i, players: [{ name: 'A', ...A }, { name: 'B', ...B }] });
    runSync(duel(s), s, ai, { maxSteps: 200000 });
    assert.ok(s.winner === 0 || s.winner === 1, `duel ${i} ended`);
  }
});
