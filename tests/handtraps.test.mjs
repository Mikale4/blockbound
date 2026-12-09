// The AI and hand traps: answers are saved for summons the opponent cannot simply repeat.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { doAction, duel, mainActions } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { makeAI } from '../js/engine/ai.js';

const filler = Array(DECK_MIN).fill('n_squire');
// Player 1 is taking their turn (Main Phase 1); player 0 holds the hand trap.
function setup(seed = 1) {
  const s = createDuel({ seed, first: 1, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 4; s.active = 1; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit') place(s, u, 'unit', { side: p });
  else place(s, u, zone);
  return u;
}
const ender = (s, req) => {
  if (req.decide === 'choose') return req.options.slice(0, req.min);
  if (req.decide === 'respond') return null;
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};
// Player 0's answers come from the AI; player 1 just plays.
const withAI = (level) => { const ai = makeAI(level); return (s, req) => (req.player === 0 && req.decide === 'respond' ? ai(s, req) : ender(s, req)); };

for (const level of ['normal', 'auto']) {
  test(`${level}: Undertow Siren is not wasted on a unit that can just be Normal Summoned again`, () => {
    const s = setup(3);
    const siren = give(s, 0, 't_siren', 'hand');
    const sq = give(s, 1, 'n_squire', 'hand');
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'wb_raider', 'hand');
    runSync(doAction(s, 1, { type: 'summon', uid: sq }), s, withAI(level));
    assert.equal(s.cards[siren].zone, 'hand', 'Siren is kept');
  });

  test(`${level}: Undertow Siren answers a Forge summon`, () => {
    const s = setup(4);
    const siren = give(s, 0, 't_siren', 'hand');
    give(s, 1, 'n_squire', 'unit'); // Tier 4
    give(s, 1, 'cs_bosun', 'unit'); // Tier 3
    const zig = give(s, 1, 'n_ziggurat', 'forge');
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'wb_raider', 'hand');
    runSync(doAction(s, 1, { type: 'stack', uid: zig }), s, withAI(level));
    assert.equal(s.cards[siren].zone, 'grave', 'Siren was used');
    assert.equal(s.cards[zig].zone, 'forge', 'the Monolith went back to the Forge');
  });

  test(`${level}: Undertow Siren answers a summon that needed an offering`, () => {
    const s = setup(5);
    const siren = give(s, 0, 't_siren', 'hand');
    give(s, 1, 'n_squire', 'unit');
    const ogre = give(s, 1, 'wb_ogre', 'hand'); // Tier 6: 1 offering
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'wb_raider', 'hand');
    runSync(doAction(s, 1, { type: 'summon', uid: ogre }), s, withAI(level));
    assert.equal(s.cards[siren].zone, 'grave', 'Siren was used');
    assert.equal(s.cards[ogre].zone, 'hand');
  });

  test(`${level}: Oneira wipes the attacker's board on the first attack`, () => {
    const s = setup(6);
    const oneira = give(s, 0, 'mg_oneira', 'hand');
    const a = give(s, 1, 'n_squire', 'unit');
    const b = give(s, 1, 'wb_ogre', 'unit');
    for (const u of [a, b]) s.cards[u].faceUp = true;
    const ai = makeAI(level);
    let attacked = false;
    // Player 1's turn through the real turn loop: straight to battle, one attack, then stop.
    runSync((function* () { s.phase = 'start'; yield* duel(s); })(), s, (st, req) => {
      if (req.player === 0 && req.decide === 'respond') return ai(st, req);
      if (req.decide === 'main' && st.active === 1) return attacked ? (st.winner = 0, { type: 'end' }) : { type: 'battle' };
      if (req.decide === 'battle' && !attacked && req.attacks.length) { attacked = true; return { type: 'attack', uid: a, target: null }; }
      return ender(st, req);
    }, { maxSteps: 4000 });
    assert.ok(attacked);
    assert.equal(s.cards[oneira].zone, 'grave', 'Oneira was used');
    assert.equal(s.players[1].units.filter((u) => u != null).length, 0, 'their units are gone');
  });

  // Snowball Ogre destroys the card that activated, but the effect still resolves. A Normal or
  // Quick Spell or a Normal Trap goes to the grave once it resolves anyway: destroying it is wasted.
  const ogreCase = (id, set) => {
    const s = setup(7);
    const ogre = give(s, 0, 'ht_ogre', 'hand');
    give(s, 0, 'n_squire', 'hand'); give(s, 0, 'n_squire', 'unit');
    give(s, 1, 'n_squire', 'unit'); give(s, 1, 'n_squire', 'hand'); give(s, 1, 'n_squire', 'deck');
    const card = set ? newCard(s, id, 1, 'limbo') : give(s, 1, id, 'hand');
    if (set) { place(s, card, 'back', { side: 1, faceUp: false }); s.cards[card].setTurn = 1; }
    const act = mainActions(s, 1).find((a) => a.uid === card);
    assert.ok(act, id);
    const ai = makeAI(level);
    let offered = false, used = false;
    runSync(doAction(s, 1, act), s, (st, req) => {
      if (req.player === 0 && req.decide === 'respond' && req.options.some((o) => st.cards[o.uid].id === 'ht_ogre')) offered = true;
      return req.player === 0 ? ai(st, req) : ender(st, req);
    }, { onEvent: (ev) => { if (ev.t === 'activate' && ev.uid === ogre) used = true; } });
    assert.ok(offered, `${id}: Ogre could answer it`);
    return used;
  };
  test(`${level}: Snowball Ogre is not wasted on a Spell or Trap that leaves the field anyway`, () => {
    for (const id of ['n_secondwind', 'n_crusher', 'n_patch', 'u_witheringcurse']) assert.equal(ogreCase(id, false), false, id);
    assert.equal(ogreCase('n_retreat', false), false, 'Quick Spell');
    assert.equal(ogreCase('n_rebuild', true), false, 'Normal Trap');
  });
  test(`${level}: Snowball Ogre destroys an Equip Spell that would stay on the field`, () => {
    assert.equal(ogreCase('n_crown', false), true);
  });

  // Arrive effects are activations on the field: Snowball Ogre can answer them.
  const arriveCase = (answer, how) => {
    const s = setup(4);
    const a = give(s, 0, answer, 'hand');
    give(s, 0, 'n_squire', 'hand'); give(s, 0, 'n_squire', 'unit');
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'k9_callout', 'deck');
    let u, act;
    if (how === 'normal') { u = give(s, 1, 'k9_rookie', 'hand'); act = { type: 'summon', uid: u }; } else {
      u = give(s, 1, 'k9_rookie', 'grave');
      act = { type: 'cast', uid: give(s, 1, 'n_rekindle', 'hand') };
    }
    const ai = makeAI(level);
    let offered = false, used = false;
    runSync(doAction(s, 1, act), s, (st, req) => {
      if (req.player === 0 && req.decide === 'respond' && req.event.t === 'activate' && req.event.uid === u) offered = true;
      return req.player === 0 ? ai(st, req) : ender(st, req);
    }, { onEvent: (ev) => { if (ev.t === 'activate' && ev.uid === a) used = true; } });
    return { s, u, offered, used };
  };
  for (const how of ['normal', 'revive']) {
    test(`${level}: Snowball Ogre answers an Arrive effect (${how === 'normal' ? 'Normal Summon' : 'summoned by an effect'})`, () => {
      const { s, u, offered, used } = arriveCase('ht_ogre', how);
      assert.ok(offered, 'the Arrive opened a response window');
      assert.ok(used, 'Ogre was used');
      assert.equal(s.cards[u].zone, 'grave', 'the unit was destroyed');
      assert.ok(s.players[1].hand.some((x) => s.cards[x].id === 'k9_callout'), 'its effect still resolved');
    });
  }

  // A bounce answers nothing against a unit that can just be Normal Summoned again without
  // offerings, however it was summoned this time.
  const bounceCase = (answer, what) => {
    const s = setup(4);
    const a = give(s, 0, answer, 'hand');
    give(s, 0, 'n_squire', 'hand'); give(s, 0, 'n_squire', 'unit');
    give(s, 1, 'n_squire', 'hand'); give(s, 1, 'wb_raider', 'hand');
    let act;
    if (what === 'revive') { give(s, 1, 'n_trooper', 'grave'); act = { type: 'cast', uid: give(s, 1, 'n_rekindle', 'hand') }; }
    if (what === 'normal') act = { type: 'summon', uid: give(s, 1, 'n_trooper', 'hand') };
    if (what === 'offer') { give(s, 1, 'n_squire', 'unit'); act = { type: 'summon', uid: give(s, 1, 'wb_ogre', 'hand') }; }
    let used = false;
    runSync(doAction(s, 1, act), s, withAI(level), { onEvent: (ev) => { if (ev.t === 'activate' && ev.uid === a) used = true; } });
    return used;
  };
  test(`${level}: Illusoria and Siren keep away from units that can be Normal Summoned again`, () => {
    for (const answer of ['mg_illusoria', 't_siren']) {
      assert.equal(bounceCase(answer, 'revive'), false, `${answer}: Tier 3 revived from the grave`);
      assert.equal(bounceCase(answer, 'normal'), false, `${answer}: Tier 3 Normal Summoned`);
      assert.equal(bounceCase(answer, 'offer'), true, `${answer}: Tier 6 that needed an offering`);
    }
  });
}
