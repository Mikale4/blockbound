// Forge Ambush effects that pay off, and own-turn Stack Summon effects that do more than a
// manual Stack Summon (which Normal Summons, being unlimited, always make possible).
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, place, newCard, DECK_MIN } from '../js/engine/core.js';
import { doAction, mainActions, attack } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';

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
// Player 0 answers with the card `id` when it can; choices take the first legal set of materials.
const answerWith = (id) => (s, req) => {
  if (req.decide === 'respond') return req.player === 0 ? req.options.find((o) => s.cards[o.uid].id === id) || null : null;
  if (req.decide === 'choose') return req.sets && req.sets.length ? req.sets[0] : req.options.slice(0, req.min);
  if (req.decide === 'yesno') return true;
  return null;
};

test('Rapid Bond Sentinel Bonds away the unit the opponent just summoned, before its Arrive', () => {
  const s = setup();
  s.active = 1;
  const mine = give(s, 0, 'n_squire', 'unit');
  const rapid = give(s, 0, 'fg_rapid', 'forge');
  const otter = give(s, 1, 't_ottershell', 'hand');
  const hand = s.players[1].hand.length;
  runSync(doAction(s, 1, { type: 'summon', uid: otter }), s, answerWith('fg_rapid'));
  assert.equal(s.cards[rapid].zone, 'unit');
  assert.equal(s.cards[otter].zone, 'grave', 'their unit was a material');
  assert.equal(s.cards[otter].owner, 1);
  assert.equal(s.cards[mine].zone, 'grave');
  assert.equal(s.players[1].hand.length, hand - 1, 'its Arrive (draw 1) never happened');
});

test('Rapid Bond Sentinel needs a unit of your own besides the summoned one', () => {
  const s = setup();
  s.active = 1;
  give(s, 0, 'fg_rapid', 'forge');
  const otter = give(s, 1, 't_ottershell', 'hand');
  let offered = false;
  runSync(doAction(s, 1, { type: 'summon', uid: otter }), s, (st, req) => { if (req.decide === 'respond' && req.player === 0) offered = true; return null; });
  assert.equal(offered, false);
});

test('Bastion Prime negates the attack and ends the Battle Phase', () => {
  const s = setup();
  s.active = 1; s.phase = 'battle';
  const a = give(s, 0, 'n_squire', 'unit'), b = give(s, 0, 'e_whelp', 'unit');
  const bastion = give(s, 0, 'fg_bastion', 'forge');
  const atk = give(s, 1, 'e_magma', 'unit');
  const lp = s.players[0].lp;
  runSync(attack(s, 1, atk, a), s, answerWith('fg_bastion'));
  assert.equal(s.cards[bastion].zone, 'unit');
  assert.equal(s.cards[b].zone, 'grave');
  assert.equal(s.endBattle, s.turn, 'the Battle Phase is over');
  assert.equal(s.players[0].lp, lp);
  assert.equal(s.cards[bastion].dmg || 0, 0);
});

test('Counterstrike Reactor negates the Spell and burns 800', () => {
  const s = setup();
  s.active = 1;
  give(s, 0, 'e_whelp', 'unit'); give(s, 0, 't_crab', 'unit');
  const reactor = give(s, 0, 'fg_reactor', 'forge');
  const spell = give(s, 1, 'n_secondwind', 'hand');
  const hand = s.players[1].hand.length, lp = s.players[1].lp;
  runSync(doAction(s, 1, { type: 'cast', uid: spell }), s, answerWith('fg_reactor'));
  assert.equal(s.cards[reactor].zone, 'unit');
  assert.equal(s.players[1].hand.length, hand - 1, 'no cards were drawn');
  assert.equal(s.players[1].lp, lp - 800);
});

test('Jadewyrm Chaofeng destroys the unit that was summoned', () => {
  const s = setup();
  s.active = 1;
  const chao = give(s, 0, 'jw_chaofeng', 'forge');
  give(s, 0, 'jw_jiaotu', 'unit'); give(s, 0, 'n_squire', 'unit');
  const big = give(s, 1, 'e_magma', 'hand');
  // Tier 7 needs offerings: give the opponent two to offer.
  give(s, 1, 'n_squire', 'unit'); give(s, 1, 'n_squire', 'unit');
  runSync(doAction(s, 1, { type: 'summon', uid: big }), s, answerWith('jw_chaofeng'));
  assert.equal(s.cards[chao].zone, 'unit');
  assert.equal(s.cards[big].zone, 'grave');
});

test('Prism Halqifibrax stops the summoned unit\'s Arrive', () => {
  const s = setup();
  s.active = 1;
  const halqi = give(s, 0, 'cy_halqi', 'forge');
  give(s, 0, 'cy_citree', 'unit'); give(s, 0, 'n_squire', 'unit');
  const otter = give(s, 1, 't_ottershell', 'hand');
  const hand = s.players[1].hand.length;
  runSync(doAction(s, 1, { type: 'summon', uid: otter }), s, answerWith('cy_halqi'));
  assert.equal(s.cards[halqi].zone, 'unit');
  assert.equal(s.cards[otter].zone, 'unit');
  assert.equal(s.players[1].hand.length, hand - 1, 'no card was drawn');
});

test('Melody Stage Stacks with grave units (they are banished)', () => {
  const s = setup();
  const stage = give(s, 0, 'ml_stage', 'terrain');
  const a = give(s, 0, 'ml_encore', 'grave'), b = give(s, 0, 'ml_encore', 'grave');
  const wyrm = give(s, 0, 'ml_loudness', 'forge');
  const act = mainActions(s, 0).find((x) => x.type === 'act' && x.uid === stage);
  assert.ok(act, 'the Act is offered with nothing on the field');
  runSync(doAction(s, 0, act), s, answerWith(null));
  assert.equal(s.cards[wyrm].zone, 'unit');
  assert.equal(s.cards[a].zone, 'banished');
  assert.equal(s.cards[b].zone, 'banished');
});

test('K-9 Alpha Unit negates the activation it answers', () => {
  const s = setup();
  s.active = 1;
  give(s, 0, 'n_squire', 'unit'); give(s, 0, 'n_wyrmling', 'unit');
  const alpha = give(s, 0, 'k9_alpha', 'forge');
  const spell = give(s, 1, 'n_secondwind', 'hand');
  const hand = s.players[1].hand.length;
  runSync(doAction(s, 1, { type: 'cast', uid: spell }), s, answerWith('k9_alpha'));
  assert.equal(s.cards[alpha].zone, 'unit');
  assert.equal(s.players[1].hand.length, hand - 1, 'no cards were drawn');
});

test('Rapid Bond Sentinel is limited to 1: saves keep 1 copy and turn the rest into Fragments', async () => {
  const { cardLimit } = await import('../js/data/cards.js');
  const { upgradeSave, freshSave } = await import('../js/meta/save.js');
  const { MASTER } = await import('../js/data/decks.js');
  assert.equal(cardLimit('fg_rapid'), 1);
  const s = freshSave();
  s.coll.fg_rapid = 3; s.fragments = 0;
  s.decks = [{ id: 'd1', name: 'x', main: [], forge: ['fg_rapid', 'fg_rapid', 'fg_rapid', 'fg_bastion'] }];
  const u = upgradeSave(s);
  assert.equal(u.coll.fg_rapid, 1);
  assert.ok(u.fragments > 0);
  assert.deepEqual(u.decks[0].forge, ['fg_rapid', 'fg_bastion']);
  for (const d of Object.values(MASTER)) assert.ok(d.forge.filter((x) => x === 'fg_rapid').length <= 1);
});

test('every Forge Ambush card is limited to 1, and no Starter or Champion list breaks a limit', async () => {
  const { CARDS } = await import('../js/engine/core.js');
  const { cardLimit } = await import('../js/data/cards.js');
  const { STARTERS, MASTER } = await import('../js/data/decks.js');
  const amb = Object.values(CARDS).filter((d) => d.fx && d.fx.some((e) => e.kind === 'forgeAmbush'));
  assert.ok(amb.length >= 10);
  for (const d of amb) assert.equal(cardLimit(d.id), 1, d.id);
  for (const L of [STARTERS, MASTER]) for (const [a, dk] of Object.entries(L)) {
    const n = {};
    for (const id of [...dk.main, ...(dk.forge || [])]) n[id] = (n[id] || 0) + 1;
    for (const [id, k] of Object.entries(n)) assert.ok(k <= cardLimit(id), `${a}: ${id} x${k}`);
  }
});
