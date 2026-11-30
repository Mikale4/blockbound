// The draw-to-5 rules: refilling the hand each turn, a hand limit of 5, unlimited Normal Summons in
// Attack or Defense Position (never set), Brace, the turn limit, 40-60 card decks and the save
// migration, and the AI using draw and search effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, CARDS, HAND_LIMIT, HAND_START, DECK_MIN, TURN_LIMIT, FORGE_MAX } from '../js/engine/core.js';
import { COLLECTIBLE } from '../js/data/cards.js';
import { duel, doAction, mainActions, canStack } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';
import { upgradeSave, deckProblems, freshSave, grant, canAdd } from '../js/meta/save.js';

const filler = Array(DECK_MIN).fill('n_squire');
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
const ender = (s, req) => {
  if (req.decide === 'choose') return req.options.slice(0, req.min);
  if (req.decide === 'respond') return null;
  if (req.decide === 'yesno') return false;
  return req.decide === 'pos' ? 'atk' : { type: 'end' };
};
const run = (s, gen, decide = ender) => runSync(gen, s, decide);

test('the turn player draws until they hold 5 cards, and nothing when they already do', () => {
  const s = createDuel({ seed: 2, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  assert.equal(s.players[0].hand.length, 0);
  let turns = 0;
  runSync(duel(s), s, (st, req) => {
    if (req.decide === 'main' && st.active === 1 && turns === 0) {
      turns++;
      assert.equal(st.players[1].hand.length, HAND_START, 'second player starts with 5 and draws none');
      for (const u of st.players[0].hand.slice(0, 3)) place(st, u, 'grave'); // player A plays three cards away
      return { type: 'end' };
    }
    if (req.decide === 'main' && st.active === 0 && st.turn === 3) {
      assert.equal(st.players[0].hand.length, HAND_START, 'refilled from 2 back to 5');
      st.winner = 0;
    }
    return ender(st, req);
  }, { maxSteps: 20000 });
  assert.equal(HAND_START, 5);
});

test('the hand limit is 5: extra cards are discarded at the end of the turn', () => {
  const s = createDuel({ seed: 4, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  let checked = false;
  runSync(duel(s), s, (st, req) => {
    if (req.decide === 'main' && st.turn === 1) {
      for (let i = 0; i < 3; i++) give(st, 0, 'n_squire', 'hand');
      return { type: 'end' };
    }
    if (req.decide === 'main' && st.turn === 2 && !checked) { checked = true; assert.equal(st.players[0].hand.length, HAND_LIMIT); st.winner = 1; }
    return ender(st, req);
  }, { maxSteps: 20000 });
  assert.ok(checked);
});

test('Normal Summons are unlimited, face-up, in Attack or Defense Position; units are never set', () => {
  const s = setup();
  const a = give(s, 0, 'wb_raider', 'hand'), b = give(s, 0, 'wb_boar', 'hand'), c = give(s, 0, 'cs_bosun', 'hand');
  const acts = mainActions(s, 0);
  assert.ok(!acts.some((x) => x.type === 'set'), 'no set action');
  assert.ok(acts.some((x) => x.type === 'summon' && x.uid === a && x.pos === 'def'));
  run(s, doAction(s, 0, { type: 'summon', uid: a, pos: 'atk' }));
  run(s, doAction(s, 0, { type: 'summon', uid: b, pos: 'def' }));
  assert.ok(mainActions(s, 0).some((x) => x.type === 'summon' && x.uid === c), 'still more summons');
  assert.equal(s.cards[a].pos, 'atk');
  assert.equal(s.cards[b].pos, 'def');
  assert.ok(s.cards[b].faceUp, 'Defense Position is face-up');
  assert.ok(!mainActions(s, 0).some((x) => x.type === 'flip'));
});

test('Brace effects happen only when summoned in Defense Position', () => {
  const s = setup();
  const foe = give(s, 1, 'n_squire', 'unit');
  const eel = give(s, 0, 't_eel', 'hand');
  run(s, doAction(s, 0, { type: 'summon', uid: eel, pos: 'atk' }));
  assert.equal(s.cards[foe].zone, 'unit', 'Attack Position: no Brace');
  const eel2 = give(s, 0, 't_eel', 'hand');
  run(s, doAction(s, 0, { type: 'summon', uid: eel2, pos: 'def' }));
  assert.equal(s.cards[foe].zone, 'hand', 'Defense Position: the opponent\'s unit is returned');
});

test('Stack Summons still use units on the field only (hand cards need an effect)', () => {
  const s = setup();
  const mono = give(s, 0, 'n_construct', 'forge');
  give(s, 0, 'n_squire', 'hand');
  give(s, 0, 'n_squire', 'hand');
  assert.equal(canStack(s, 0, mono), false);
});

test('a duel that reaches the turn limit goes to the duelist with more LP', () => {
  const s = createDuel({ seed: 5, first: 0, players: [{ name: 'A', main: Array(60).fill('n_stonewall') }, { name: 'B', main: Array(60).fill('n_stonewall') }] });
  s.players[1].lp -= 100;
  runSync(duel(s), s, ender, { maxSteps: 200000 });
  assert.equal(s.turn, TURN_LIMIT);
  assert.equal(s.winner, 0);
});

test('old saves: decks below 40 cards are topped up and stay legal', () => {
  const expand = (l) => l.flatMap(([id, n]) => Array(n).fill(id));
  const main = expand([['e_whelp', 3], ['e_salamander', 3], ['e_drake', 3], ['e_egg', 2], ['e_lancer', 2], ['e_wyvern', 2], ['e_breath', 2], ['e_nest', 2], ['n_shatter', 2], ['e_backdraft', 2], ['n_sinkhole', 2], ['n_stonewall', 1], ['n_squire', 3], ['e_magma', 1]]);
  const coll = {};
  for (const id of main) coll[id] = (coll[id] || 0) + 1;
  const s = upgradeSave({ v: 1, starter: 'cinder', coll, seen: {}, crystals: 0, fragments: 0, xp: 0, decks: [{ id: 'a', name: 'Old', arch: 'cinder', main, forge: [] }], active: 'a' });
  assert.ok(s.decks[0].main.length >= DECK_MIN);
  assert.deepEqual(deckProblems(s, s.decks[0]), []);
  assert.equal(s.rules, 2);
});

// The AI should use draw and search effects when they are on offer, not hold them. It plays a
// whole turn (both Main Phases) with the card in hand; the card must get used.
for (const [id, setupExtra] of [
  ['u_bargain', null], ['n_treasure', null], ['vs_feast', null], ['t_divers', null],
  ['vs_pact', (s) => { for (let i = 0; i < 3; i++) s.players[0].deck.push(newCard(s, 'vs_bat', 0, 'deck')); }],
  ['n_gravedig', (s) => give(s, 0, 'wb_raider', 'grave')],
  ['mg_smoke', (s) => { for (let i = 0; i < 3; i++) s.players[0].deck.push(newCard(s, 'mg_jester', 0, 'deck')); }],
]) {
  test(`the AI uses ${CARDS[id].name}`, () => {
    const s = setup(9);
    if (setupExtra) setupExtra(s);
    const sp = give(s, 0, id, 'hand');
    give(s, 0, 'n_stonewall', 'hand');
    give(s, 0, 'n_squire', 'hand');
    const ai = makeAI('normal');
    let used = false;
    for (const phase of ['main1', 'main2']) {
      s.phase = phase;
      for (let i = 0; i < 8 && !used; i++) {
        const a = ai(s, { decide: 'main', player: 0, phase, actions: mainActions(s, 0) });
        if (a.uid === sp && a.type === 'cast') { used = true; break; }
        if (a.type === 'end' || a.type === 'battle') break;
        runSync(doAction(s, 0, a), s, ai, { maxSteps: 4000 });
      }
    }
    assert.ok(used, `${CARDS[id].name} was cast`);
  });
}

test('the AI sets Rebuild and then uses it', () => {
  const s = setup(11);
  const rb = give(s, 0, 'n_rebuild', 'hand');
  const ai = makeAI('normal');
  const req = { decide: 'main', player: 0, phase: 'main1', actions: mainActions(s, 0) };
  const a = ai(s, req);
  assert.equal(a.uid, rb);
  assert.equal(a.type, 'setBack');
  place(s, rb, 'back', { side: 0, faceUp: false });
  s.cards[rb].setTurn = 1;
  const b = ai(s, { decide: 'main', player: 0, phase: 'main1', actions: mainActions(s, 0) });
  assert.equal(b.uid, rb, 'activates it from the field');
});

test('the Forge holds up to 20 cards', () => {
  assert.equal(FORGE_MAX, 20);
  const s = freshSave();
  const monos = COLLECTIBLE.filter((id) => CARDS[id].mono);
  for (const id of monos) grant(s, [id, id, id]);
  const deck = { id: 'f', name: 'f', main: [], forge: [] };
  for (const id of monos) while (canAdd(s, deck, id)) deck.forge.push(id);
  assert.equal(deck.forge.length, FORGE_MAX);
  assert.ok(!deckProblems(s, deck).some((p) => /Forge/.test(p)));
  deck.forge.push(monos[0]);
  assert.ok(deckProblems(s, deck).some((p) => /Forge can hold at most 20/.test(p)));
});
