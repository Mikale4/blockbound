// The draw-to-5 rules: refilling the hand each turn, a hand limit of 5, unlimited Normal Summons in
// Attack or Defense Position (never set), Brace, the turn limit, 40-60 card decks and the save
// migration, and the AI using draw and search effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, CARDS, HAND_LIMIT, HAND_START, DECK_MIN, TURN_LIMIT, FORGE_MAX, LP_START } from '../js/engine/core.js';
import { COLLECTIBLE } from '../js/data/cards.js';
import { duel, doAction, mainActions, canStack, attack, activateCard, drawPhase } from '../js/engine/rules.js';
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

test('the AI Stack Summons in Attack Position when the summon removes the stronger enemy', () => {
  const s = setup(21);
  // Opponent: one unit stronger than Sunken Ziggurat (2500 ATK). Ziggurat's Arrive returns it to the hand.
  const big = COLLECTIBLE.find((id) => CARDS[id].kind === 'unit' && !CARDS[id].mono && CARDS[id].atk >= 2800 && !CARDS[id].fx.length && !CARDS[id].kw.length)
    || COLLECTIBLE.find((id) => CARDS[id].kind === 'unit' && !CARDS[id].mono && CARDS[id].atk >= 2800);
  give(s, 1, big, 'unit');
  give(s, 0, 'n_squire', 'unit'); // Tier 4
  give(s, 0, 'cs_bosun', 'unit'); // Tier 3
  const zig = give(s, 0, 'n_ziggurat', 'forge');
  for (const level of ['normal', 'auto']) {
    const ai = makeAI(level);
    const a = ai(s, { decide: 'main', player: 0, phase: 'main1', actions: mainActions(s, 0) });
    assert.equal(a.type, 'stack', `${level}: Stack Summons`);
    assert.equal(a.uid, zig);
    assert.equal(a.pos, 'atk', `${level}: in Attack Position`);
  }
});

test('in Main Phase 2 against an empty field, the AI summons attackers in Attack and walls in Defense', () => {
  for (const level of ['normal', 'auto']) {
    const s = setup(23);
    s.phase = 'main2';
    const squire = give(s, 0, 'n_wyrmling', 'hand'); // 1900 ATK / 600 DEF, no effects
    const ai = makeAI(level);
    const a = ai(s, { decide: 'main', player: 0, phase: 'main2', actions: mainActions(s, 0) });
    assert.equal(a.uid, squire, `${level}: summons it`);
    assert.equal(a.pos, 'atk', `${level}: 1900 / 600 goes in Attack Position`);
    const s2 = setup(24);
    s2.phase = 'main2';
    const crab = give(s2, 0, 't_crab', 'hand'); // 500 ATK / 1700 DEF
    const b = makeAI(level)(s2, { decide: 'main', player: 0, phase: 'main2', actions: mainActions(s2, 0) });
    assert.equal(b.uid, crab, `${level}: summons the wall`);
    assert.equal(b.pos, 'def', `${level}: 500 / 1700 goes in Defense Position`);
  }
});

test('replay: Warpath Ambush puts a unit on the field, so a direct attack must pick a new target or stop', () => {
  const s = setup(31);
  s.active = 1; s.phase = 'battle';
  const raider = give(s, 0, 'wb_raider', 'deck');
  give(s, 0, 'wb_warpath', 'back', { faceUp: false, setTurn: 1 });
  const foe = give(s, 1, 'n_squire', 'unit');
  let asked = null;
  run(s, attack(s, 1, foe, null), (st, req) => {
    if (req.decide === 'respond') return req.options.find((o) => st.cards[o.uid].id === 'wb_warpath') || null;
    if (req.decide === 'choose') return [raider];
    if (req.decide === 'replay') { asked = req; return null; }
    return ender(st, req);
  });
  assert.ok(asked, 'a replay was offered');
  assert.equal(asked.direct, false, 'no more direct attack: there is a unit now');
  assert.ok(asked.targets.includes(raider));
  assert.equal(s.players[0].lp, LP_START, 'the direct attack did not go through');
  assert.equal(s.cards[foe].attacks, 0, 'calling it off leaves the attack unused');
  // Choosing the new target instead: the attack goes on against it.
  const s2 = setup(32);
  s2.active = 1; s2.phase = 'battle';
  const r2 = give(s2, 0, 'wb_raider', 'deck');
  give(s2, 0, 'wb_warpath', 'back', { faceUp: false, setTurn: 1 });
  const big = give(s2, 1, 'wb_ogre', 'unit'); // 2400 ATK
  run(s2, attack(s2, 1, big, null), (st, req) => {
    if (req.decide === 'respond') return req.options.find((o) => st.cards[o.uid].id === 'wb_warpath') || null;
    if (req.decide === 'choose') return [r2];
    if (req.decide === 'replay') return r2;
    return ender(st, req);
  });
  assert.equal(s2.cards[r2].pos, 'atk', 'Warpath Ambush summons in Attack Position');
  assert.equal(s2.cards[r2].zone, 'grave', 'the new target was attacked and destroyed');
  assert.equal(s2.players[0].lp, LP_START - (2400 - 1700), 'in Attack Position, the defender takes the difference');
});

test('a unit that attacked this turn cannot change its position', () => {
  const s = setup(33);
  s.phase = 'battle';
  const u = give(s, 0, 'n_squire', 'unit');
  s.cards[u].turnIn = 1;
  run(s, attack(s, 0, u, null));
  s.phase = 'main2';
  assert.ok(!mainActions(s, 0).some((a) => a.type === 'pos' && a.uid === u));
});

test('Special Summons can be answered: Sinkhole destroys a unit brought back by Rekindle', () => {
  const s = setup(34);
  const raider = give(s, 0, 'wb_raider', 'grave'); // 1700 ATK
  give(s, 1, 'n_sinkhole', 'back', { faceUp: false, setTurn: 1 });
  const rk = give(s, 0, 'n_rekindle', 'hand');
  let window = false;
  run(s, activateCard(s, 0, rk), (st, req) => {
    if (req.decide === 'respond' && req.event.t === 'summon') { window = true; return req.options.find((o) => st.cards[o.uid].id === 'n_sinkhole') || null; }
    if (req.decide === 'choose') return [raider];
    return ender(st, req);
  });
  assert.ok(window, 'the opponent got a response window after the Special Summon');
  assert.equal(s.cards[raider].zone, 'grave', 'Sinkhole destroyed it');
});

test('Draw Phase: a full hand with no playable card is shuffled into the deck and a new hand of 5 is drawn', () => {
  const s = setup(41);
  s.phase = 'draw';
  // Five Tier 7 units and no units to offer: nothing can be played.
  const stuck = [0, 1, 2, 3, 4].map(() => give(s, 0, 'e_magma', 'hand'));
  const deckBefore = s.players[0].deck.length;
  run(s, drawPhase(s, 0));
  assert.equal(s.players[0].hand.length, 5);
  assert.equal(s.players[0].deck.length, deckBefore, 'the 5 went in and 5 came out');
  assert.ok(stuck.some((u) => s.cards[u].zone === 'deck'), 'the old hand went into the deck');
  assert.ok(s.log.some((l) => /no card they can play/.test(l.text)));
});

test('Draw Phase: no redraw when any card in a full hand can be played', () => {
  const s = setup(42);
  s.phase = 'draw';
  const hand = [0, 1, 2, 3].map(() => give(s, 0, 'e_magma', 'hand'));
  hand.push(give(s, 0, 'n_stonewall', 'hand')); // a Trap can be set
  run(s, drawPhase(s, 0));
  assert.deepEqual(s.players[0].hand.slice().sort(), hand.slice().sort(), 'same hand: setting the Trap is a play');
  // Back row full: the Trap can no longer be set, so the hand is stuck and gets redrawn.
  const s2 = setup(43);
  s2.phase = 'draw';
  for (let i = 0; i < 5; i++) give(s2, 0, 'n_sinkhole', 'back', { faceUp: false, setTurn: 1 });
  [0, 1, 2, 3].forEach(() => give(s2, 0, 'e_magma', 'hand'));
  give(s2, 0, 'n_stonewall', 'hand');
  run(s2, drawPhase(s2, 0));
  assert.ok(s2.log.some((l) => /no card they can play/.test(l.text)));
  // A hand below 5 just refills, whatever is in it.
  const s3 = setup(44);
  s3.phase = 'draw';
  [0, 1, 2].forEach(() => give(s3, 0, 'e_magma', 'hand'));
  run(s3, drawPhase(s3, 0));
  assert.equal(s3.players[0].hand.length, 5);
  assert.ok(!s3.log.some((l) => /no card they can play/.test(l.text)));
});

test('the AI activates a set Lasting Trap with no trigger, like Blood Pact', () => {
  for (const level of ['normal', 'auto']) {
    const s = setup(51);
    const pact = give(s, 0, 'wb_pact', 'back', { faceUp: false, setTurn: 1 });
    const ai = makeAI(level);
    const a = ai(s, { decide: 'main', player: 0, phase: 'main1', actions: mainActions(s, 0) });
    assert.equal(a.uid, pact, `${level}: activates Blood Pact`);
    assert.equal(a.type, 'activate');
  }
});

test('the AI summons Templar of Dawn in Attack Position when it will equip it, and equips it', () => {
  for (const level of ['normal', 'auto']) {
    const s = setup(61);
    const tem = give(s, 0, 'l_templar', 'hand'); // 1700 / 1300
    give(s, 0, 'l_blade', 'grave'); // Prism Blade: +700 ATK, fetched by Templar's Arrive
    const ai = makeAI(level);
    const a = ai(s, { decide: 'main', player: 0, phase: 'main1', actions: mainActions(s, 0) });
    assert.equal(a.uid, tem, `${level}: summons Templar`);
    assert.equal(a.pos, 'atk', `${level}: in Attack Position`);
    runSync(doAction(s, 0, a), s, ai);
    const b = ai(s, { decide: 'main', player: 0, phase: 'main1', actions: mainActions(s, 0) });
    assert.equal(CARDS[s.cards[b.uid].id].id, 'l_blade', `${level}: then equips Prism Blade`);
  }
});
