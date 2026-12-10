// Reworked older cards: cheaper offerings for archetype bosses, Kiln Drake's Egg, Volcanic Rift's
// burn and Halo Knight's Equip from the deck.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN, offeringsFor, LP_START } from '../js/engine/core.js';
import { doAction, attack } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';

const filler = Array(DECK_MIN).fill('n_squire');
function setup(seed = 1) {
  const s = createDuel({ seed, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 4; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone, o = {}) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: true, ...o });
  else place(s, u, zone);
  return u;
}
const driver = (s, req) => {
  if (req.decide === 'respond') return null;
  if (req.decide === 'choose') return req.options.slice(0, Math.max(req.min, 1));
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};

test('Magmaheart Dragon needs 1 offering while you control a Cinder unit', () => {
  const s = setup();
  assert.equal(offeringsFor(s, 0, CARDS.e_magma), 2);
  give(s, 0, 'e_egg', 'unit');
  assert.equal(offeringsFor(s, 0, CARDS.e_magma), 1);
  assert.equal(offeringsFor(s, 1, CARDS.e_magma), 2, 'only its own side counts');
});

test('Kiln Drake summons an Ember Egg from the deck when you control another Dragon', () => {
  const s = setup();
  give(s, 0, 'e_whelp', 'unit');
  const egg = give(s, 0, 'e_egg', 'deck');
  const drake = give(s, 0, 'e_drake', 'hand');
  runSync(doAction(s, 0, { type: 'summon', uid: drake }), s, driver);
  assert.equal(s.cards[drake].zone, 'unit');
  assert.equal(s.cards[egg].zone, 'unit');
});

test('Volcanic Rift burns 400 when you summon a Cinder unit, once per turn', () => {
  const s = setup();
  give(s, 0, 'e_rift', 'back');
  const a = give(s, 0, 'e_lancer', 'hand');
  const b = give(s, 0, 'e_lancer', 'hand');
  runSync(doAction(s, 0, { type: 'summon', uid: a }), s, driver);
  assert.equal(s.players[1].lp, LP_START - 400);
  runSync(doAction(s, 0, { type: 'summon', uid: b }), s, driver);
  assert.equal(s.players[1].lp, LP_START - 400, 'once per turn');
});

test('Halo Knight equips an Equip Spell from the deck to itself', () => {
  const s = setup();
  const blade = give(s, 0, 'l_blade', 'deck');
  const knight = give(s, 0, 'l_knight', 'hand');
  runSync(doAction(s, 0, { type: 'summon', uid: knight }), s, driver);
  assert.equal(s.cards[blade].zone, 'back');
  assert.equal(s.cards[blade].attach, knight);
});

test('Sky Ace Drone tokens count as Sky Ace units, so Jamming Wave still works with them', () => {
  const s = setup();
  assert.equal(CARDS.tok_drone.arch, 'skyace');
  const drone = newCard(s, 'tok_drone', 0, 'limbo');
  place(s, drone, 'unit', { side: 0, faceUp: true });
  const foe = give(s, 1, 'n_squire', 'unit');
  const trap = give(s, 1, 'e_backdraft', 'back', { faceUp: false });
  const wave = give(s, 0, 'sa_jamming', 'hand');
  runSync(doAction(s, 0, { type: 'cast', uid: wave }), s, driver);
  assert.equal(s.cards[foe].zone, 'grave');
  assert.equal(s.cards[trap].zone, 'grave');
});

test('Overlord bosses need 1 offering with an Overlord out; Codex Apocrypha drops from 3 to 2', () => {
  const s = setup();
  assert.equal(offeringsFor(s, 0, CARDS.ov_dragons), 2);
  assert.equal(offeringsFor(s, 0, CARDS.cx_apocrypha), 3);
  give(s, 0, 'ov_minion', 'unit');
  assert.equal(offeringsFor(s, 0, CARDS.ov_dragons), 1);
  assert.equal(offeringsFor(s, 0, CARDS.cx_apocrypha), 3, 'Codex needs its own archetype');
  const s2 = setup();
  const codex = Object.keys(CARDS).find((id) => CARDS[id].arch === 'codex' && CARDS[id].kind === 'unit' && CARDS[id].tier <= 4 && !CARDS[id].token);
  give(s2, 0, codex, 'unit');
  assert.equal(offeringsFor(s2, 0, CARDS.cx_apocrypha), 2);
});

// Player 0 answers with the card named `use` when asked to respond; choices take the first valid set.
const answer = (use) => (s, req) => {
  if (req.decide === 'respond') return (use && req.player === 0 && req.options.find((o) => s.cards[o.uid].id === use)) || null;
  if (req.decide === 'choose') return req.sets ? req.sets[0] : req.options.slice(0, req.kind === 'target' ? req.max : Math.max(req.min, 1));
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};

test('Duskmage Pact can use deck materials while you control an Archmaster', () => {
  const s = setup();
  const pact = give(s, 0, 'dm_bond', 'hand');
  const m = give(s, 0, 'dm_master', 'unit');
  const ap = give(s, 0, 'dm_apprentice', 'deck');
  const tw = give(s, 0, 'dm_twinmasters', 'forge');
  runSync(doAction(s, 0, { type: 'cast', uid: pact }), s, answer());
  assert.equal(s.cards[tw].zone, 'unit');
  assert.equal(s.cards[m].zone, 'grave');
  assert.equal(s.cards[ap].zone, 'grave', 'deck materials go to the grave');
});

test('Hollowhand Break empties the hand and destroys 2 cards', () => {
  const s = setup();
  const br = give(s, 0, 'hh_break', 'back', { faceUp: false });
  s.cards[br].setTurn = 2;
  give(s, 0, 'n_squire', 'hand'); give(s, 0, 'n_squire', 'hand');
  const a = give(s, 1, 'n_squire', 'unit'), b = give(s, 1, 'n_squire', 'unit');
  runSync(doAction(s, 0, { type: 'cast', uid: br }), s, answer());
  assert.equal(s.players[0].hand.length, 0);
  assert.equal(s.cards[a].zone, 'grave');
  assert.equal(s.cards[b].zone, 'grave');
});

test('Warstone Last Stand destroys the attacker and summons a Warstone unit from the deck', () => {
  const s = setup();
  const me = give(s, 0, 'wr_fortis', 'unit');
  const ls = give(s, 0, 'wr_laststand', 'back', { faceUp: false });
  s.cards[ls].setTurn = 2;
  const basalt = give(s, 0, 'wr_basalt', 'deck');
  const foe = give(s, 1, 'n_squire', 'unit');
  s.active = 1; s.phase = 'battle';
  runSync(attack(s, 1, foe, me), s, answer('wr_laststand'));
  assert.equal(s.cards[foe].zone, 'grave');
  assert.equal(s.cards[basalt].zone, 'unit');
});

test('Verdict High Judge needs 1 offering with a Verdict unit out', () => {
  const s = setup();
  assert.equal(offeringsFor(s, 0, CARDS.vc_judge), 2);
  give(s, 0, 'vc_herald', 'unit');
  assert.equal(offeringsFor(s, 0, CARDS.vc_judge), 1);
});

test('Two Illusorias answering each other stop after one use each per turn', () => {
  const s = setup();
  const any = (s, req) => {
    if (req.decide === 'respond') return req.options.find((o) => s.cards[o.uid].id === 'mg_illusoria') || null;
    return answer()(s, req);
  };
  for (let i = 0; i < 2; i++) { give(s, 0, 'mg_illusoria', 'hand'); give(s, 1, 'mg_illusoria', 'hand'); }
  const sq = give(s, 0, 'n_squire', 'hand');
  runSync(doAction(s, 0, { type: 'summon', uid: sq }), s, any);
  const up = (p) => s.players[p].units.filter((u) => u != null && s.cards[u].id === 'mg_illusoria').length;
  assert.ok(up(0) <= 1 && up(1) <= 1, 'each side used Illusoria at most once');
  assert.equal(s.cards[sq].zone, 'hand', 'the first summon was returned');
});
