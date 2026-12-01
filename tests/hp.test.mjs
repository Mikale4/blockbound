// HP battles: units have ATK and HP (2.5 times the old DEF), no positions. Damage to HP stays until
// a unit leaves the field; at 0 HP it is destroyed. Cards reworked for these rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, CARDS, LP_START, DECK_MIN, hpOf, maxHpOf, atkOf } from '../js/engine/core.js';
import { attack, activateCard, doAction, mainActions, makeCtx, attackOptions } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';

const filler = Array(DECK_MIN).fill('n_squire');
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
const ender = (s, req) => {
  if (req.decide === 'choose') return req.options.slice(0, req.min);
  if (req.decide === 'respond') return null;
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};
const run = (s, gen, decide = ender) => runSync(gen, s, decide);
// Respond with the first option that is the given card.
const respondWith = (uid) => (s, req) => (req.decide === 'respond' ? req.options.find((o) => o.uid === uid) || null : ender(s, req));

test('every unit has HP (2.5 times its old DEF), and none starts at 0', () => {
  for (const d of Object.values(CARDS)) {
    if (d.kind !== 'unit' || d.id.startsWith('__')) continue;
    assert.ok(d.hp > 0, `${d.id} has HP`);
    assert.ok(Number.isInteger(d.hp), `${d.id}: a whole number`);
    assert.equal(d.def, undefined, `${d.id}: no DEF left`);
  }
  assert.equal(CARDS.l_templar.hp, 3250);
  assert.equal(CARDS.l_templar.atk, 1700);
});

test('effect damage and healing: c.hurt destroys at 0 HP, c.mend restores up to the maximum', () => {
  const s = setup();
  const sq = give(s, 1, 'n_squire', 'unit'); // 2500 HP
  const ctx = makeCtx(s, 0, sq);
  run(s, ctx.hurt(sq, 1000));
  assert.equal(hpOf(s, sq), 1500);
  run(s, ctx.mend(sq, 400));
  assert.equal(hpOf(s, sq), 1900);
  run(s, ctx.mend(sq));
  assert.equal(hpOf(s, sq), 2500, 'never above the maximum');
  run(s, ctx.hurt(sq, 2500));
  assert.equal(s.cards[sq].zone, 'grave');
});

test('Fortify: the unit recovers all its HP and gains 2500 HP for the turn; losing the boost does not destroy it', () => {
  const s = setup();
  s.active = 1;
  const sq = give(s, 0, 'n_squire', 'unit'); // 1700 / 2500
  s.cards[sq].dmg = 1500;
  const fort = give(s, 0, 's_fortify', 'back', { faceUp: false, setTurn: 1 });
  const ogre = give(s, 1, 'wb_ogre', 'unit'); // 2400 ATK
  run(s, attack(s, 1, ogre, sq), respondWith(fort));
  assert.equal(maxHpOf(s, sq), 5000);
  assert.equal(hpOf(s, sq), 5000 - 2400, 'healed, boosted, then hit');
  // The end of the turn: the 2500 boost goes and takes the 2400 damage with it.
  for (const c of Object.values(s.cards)) {
    for (const m of c.mods) if (m.turn && m.hp > 0) c.dmg = Math.max(0, c.dmg - m.hp);
    c.mods = c.mods.filter((m) => !m.turn);
  }
  assert.equal(hpOf(s, sq), 2500);
});

test('Radiant Aegis: the equipped unit cannot be destroyed by battle and holds on with 1 HP', () => {
  const s = setup();
  const sq = give(s, 1, 'n_squire', 'unit');
  const aegis = give(s, 1, 'l_aegis', 'back');
  s.cards[aegis].attach = sq;
  assert.equal(maxHpOf(s, sq), 3500);
  s.cards[sq].dmg = 3000;
  const ogre = give(s, 0, 'wb_ogre', 'unit');
  run(s, attack(s, 0, ogre, sq));
  assert.equal(s.cards[sq].zone, 'unit');
  assert.equal(hpOf(s, sq), 1);
});

test('Hiemal: the opponent\'s Frozen units lose 1000 ATK and 1250 HP, which can destroy them', () => {
  const s = setup();
  const sq = give(s, 1, 'n_squire', 'unit'); // 1700 / 2500
  const hurt = give(s, 1, 'n_squire', 'unit');
  s.cards[hurt].dmg = 1500;
  give(s, 0, 'r_hiemal', 'unit');
  s.cards[sq].flags.frozen = s.turn + 1;
  s.cards[hurt].flags.frozen = s.turn + 1;
  assert.equal(atkOf(s, sq), 700);
  assert.equal(hpOf(s, sq), 1250);
  // Anything that checks HP (the end of an action, a chain) destroys the unit left at 0.
  const spell = give(s, 0, 'n_secondwind', 'hand');
  run(s, activateCard(s, 0, spell));
  assert.equal(s.cards[hurt].zone, 'grave');
  assert.equal(s.cards[sq].zone, 'unit');
});

test('Avalanche springs only when a Stone unit you control is attacked', () => {
  const s = setup();
  s.active = 1;
  const peb = give(s, 0, 's_pebble', 'unit'); // Stone
  const sq = give(s, 0, 'n_squire', 'unit'); // Lumen
  const av = give(s, 0, 's_avalanche', 'back', { faceUp: false, setTurn: 1 });
  const ogre = give(s, 1, 'wb_ogre', 'unit');
  let offered = false;
  run(s, attack(s, 1, ogre, sq), (st, req) => { if (req.decide === 'respond') offered ||= req.options.some((o) => o.uid === av); return ender(st, req); });
  assert.equal(offered, false, 'not when a Lumen unit is attacked');
  s.cards[ogre].attacks = 0;
  run(s, attack(s, 1, ogre, peb), respondWith(av));
  assert.equal(s.cards[ogre].zone, 'grave');
  assert.equal(hpOf(s, peb), 2500, 'the attack never landed');
});

test('Holy Glare negates the attack and ends the Battle Phase', () => {
  const s = setup();
  s.active = 1; s.phase = 'battle';
  const sq = give(s, 0, 'n_squire', 'unit');
  const glare = give(s, 0, 'l_glare', 'back', { faceUp: false, setTurn: 1 });
  const ogre = give(s, 1, 'wb_ogre', 'unit');
  run(s, attack(s, 1, ogre, sq), respondWith(glare));
  assert.equal(hpOf(s, sq), 2500);
  assert.equal(s.endBattle, s.turn);
});

test('a unit returned to the hand comes back unhurt', () => {
  const s = setup();
  const sq = give(s, 1, 'n_squire', 'unit');
  s.cards[sq].dmg = 1000;
  const eel = give(s, 0, 't_eel', 'hand');
  run(s, doAction(s, 0, { type: 'summon', uid: eel }));
  assert.equal(s.cards[sq].zone, 'hand');
  place(s, sq, 'unit', { side: 1 });
  assert.equal(hpOf(s, sq), 2500);
});

test('the AI attacks where it wins the trade, and not into a unit with more ATK', () => {
  for (const level of ['normal', 'auto']) {
    const s = setup(5);
    s.phase = 'battle';
    const mine = give(s, 0, 'n_squire', 'unit'); // 1700
    const weak = give(s, 1, 's_pebble', 'unit'); // 200 ATK
    const pick = makeAI(level)(s, { decide: 'battle', player: 0, attacks: attackOptions(s, 0), actions: [] });
    assert.equal(pick.type, 'attack', `${level}: attacks`);
    assert.equal(pick.target, weak, `${level}: into the 200 ATK unit`);
    const s2 = setup(6);
    s2.phase = 'battle';
    give(s2, 0, 'n_squire', 'unit'); // 1700
    give(s2, 1, 'wb_ogre', 'unit'); // 2400
    const pick2 = makeAI(level)(s2, { decide: 'battle', player: 0, attacks: attackOptions(s2, 0), actions: [] });
    assert.notEqual(pick2.type, 'attack', `${level}: does not attack the 2400 ATK unit`);
  }
});

test('the AI does not spend an "until the end of this turn" ATK boost when its units cannot attack', () => {
  for (const level of ['normal', 'auto']) {
    const s = setup(7);
    s.turn = 1; // the first turn: no attacks
    give(s, 0, 'n_squire', 'unit');
    const vow = give(s, 0, 'l_vow', 'hand');
    const a = makeAI(level)(s, { decide: 'main', player: 0, phase: 'main1', actions: mainActions(s, 0) });
    assert.ok(!(a.uid === vow && a.type === 'cast'), `${level}: keeps Knight's Vow`);
  }
});

test('Cold Snap: a unit Frozen after declaring its attack can no longer attack, so the attack stops', () => {
  const s = setup();
  s.active = 1; s.phase = 'battle';
  const sq = give(s, 0, 'n_squire', 'unit');
  const snap = give(s, 0, 'n_coldsnap', 'back', { faceUp: false, setTurn: 1 });
  const ogre = give(s, 1, 'wb_ogre', 'unit');
  run(s, attack(s, 1, ogre, sq), respondWith(snap));
  assert.equal(hpOf(s, sq), 2500, 'no damage to the defender');
  assert.equal(s.players[0].lp, LP_START, 'no battle damage');
  // A direct attack stops too, and the AI answers an attack with Cold Snap.
  const s2 = setup(2);
  s2.active = 1; s2.phase = 'battle';
  const snap2 = give(s2, 0, 'n_coldsnap', 'back', { faceUp: false, setTurn: 1 });
  const ogre2 = give(s2, 1, 'wb_ogre', 'unit');
  const ai = makeAI('normal');
  run(s2, attack(s2, 1, ogre2, null), (st, req) => (req.decide === 'respond' && req.player === 0 ? ai(st, req) : ender(st, req)));
  assert.equal(s2.cards[snap2].zone, 'grave', 'the AI used Cold Snap');
  assert.equal(s2.players[0].lp, LP_START, 'the direct attack did not land');
});
