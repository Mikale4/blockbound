// Blockbound Originals: Letters (Ravenpost), Steep (Steepwood), Blight (Rustbloom), Beacons and
// Kindle (Lanternkeep), Goldseam and Scar.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN, LP_START, atkOf, hpOf, beaconTop, lettersIn } from '../js/engine/core.js';
import { doAction, mainActions, responseOptions, playTurn, attack, makeCtx, drawPhase } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { ORIGINALS } from '../js/data/set-bb.js';

const filler = Array(DECK_MIN).fill('n_squire');
function setup(seed = 1) {
  const s = createDuel({ seed, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 4; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone, o = {}) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: true, ...o });
  else place(s, u, zone, o);
  return u;
}
const driver = (s, req) => {
  if (req.decide === 'respond') return null;
  if (req.decide === 'choose') return req.options.slice(0, Math.max(req.min, 1));
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};
const run = (s, gen) => runSync(gen, s, driver);
// Empty a player's hand (back into the deck) so draws are easy to count.
const clearHand = (s, p) => { for (const u of s.players[p].hand.slice()) place(s, u, 'deck', { bottom: true }); };

test('The five Originals have starter and champion decks of 40, with Forge units', () => {
  assert.deepEqual(ORIGINALS, ['lantern', 'rustbloom', 'goldseam', 'ravenpost', 'steepwood']);
  for (const a of ORIGINALS) {
    assert.equal(STARTERS[a].main.length, 40, a);
    assert.equal(MASTER[a].main.length, 40, a);
    assert.ok(MASTER[a].forge.some((id) => CARDS[id].arch === a), `${a} champion has its own Forge units`);
    assert.ok(STARTERS[a].main.filter((id) => CARDS[id].arch === a).length >= 28, `${a} starter is mostly its own cards`);
  }
});

// ---------------------------------------------------------------- Letters
test('A Letter is delivered into the opponent\'s hand: they cannot play it, and they draw fewer', () => {
  const s = setup();
  clearHand(s, 0); clearHand(s, 1);
  const debt = give(s, 0, 'rp_debt', 'hand');
  assert.ok(mainActions(s, 0).some((a) => a.type === 'cast' && a.uid === debt));
  assert.ok(!mainActions(s, 0).some((a) => a.type === 'setBack' && a.uid === debt), 'Letters are not set');
  run(s, doAction(s, 0, { type: 'cast', uid: debt }));
  const c = s.cards[debt];
  assert.equal(c.zone, 'hand');
  assert.equal(c.owner, 0);
  assert.equal(c.side, 1);
  assert.ok(s.players[1].hand.includes(debt));
  assert.deepEqual(lettersIn(s, 1), [debt]);
  // The holder cannot play it, and it is not theirs to discard or count.
  s.active = 1;
  assert.ok(!mainActions(s, 1).some((a) => a.uid === debt));
  assert.deepEqual(makeCtx(s, 1, null).hand(1), []);
  // Their Draw Phase fills the hand to 5: the Letter takes a place.
  run(s, drawPhase(s, 1));
  assert.equal(s.players[1].hand.length, 5);
  assert.equal(s.players[1].hand.filter((u) => s.cards[u].owner === 1).length, 4);
});

test('A Letter opens at the end of its holder\'s turn, for its sender, then goes to the sender\'s grave', () => {
  const s = setup();
  const debt = give(s, 0, 'rp_debt', 'hand');
  run(s, doAction(s, 0, { type: 'cast', uid: debt }));
  s.active = 1; s.turn = 5;
  run(s, playTurn(s));
  assert.equal(s.players[1].lp, LP_START - 800);
  assert.equal(s.cards[debt].zone, 'grave');
  assert.ok(s.players[0].grave.includes(debt), 'back to its owner');
  assert.ok(!s.players[1].hand.includes(debt));
});

test('Invitation opens and summons a Ravenpost unit from the sender\'s deck; Postmaster Corvin weakens the holder', () => {
  const s = setup();
  const courier = give(s, 0, 'rp_courier', 'deck');
  give(s, 0, 'rp_corvin', 'unit');
  const foe = give(s, 1, 'n_squire', 'unit');
  const base = atkOf(s, foe);
  const inv = give(s, 0, 'rp_invite', 'hand');
  run(s, doAction(s, 0, { type: 'cast', uid: inv }));
  assert.equal(atkOf(s, foe), base - 300, '300 ATK less for the Letter in their hand');
  s.active = 1; s.turn = 5;
  run(s, playTurn(s));
  assert.equal(s.cards[courier].zone, 'unit');
  assert.equal(s.cards[courier].side, 0);
});

test('A random discard never takes a Letter', () => {
  const s = setup();
  clearHand(s, 1);
  const ash = give(s, 0, 'rp_ash', 'hand');
  run(s, doAction(s, 0, { type: 'cast', uid: ash }));
  const mine = give(s, 1, 'n_squire', 'hand');
  const ctx = makeCtx(s, 0, null);
  run(s, ctx.discard(1, 1, { random: true }));
  assert.equal(s.cards[mine].zone, 'grave');
  assert.equal(s.cards[ash].zone, 'hand');
});

// ---------------------------------------------------------------- Steep
test('Steep: a card held through the end of its owner\'s turn gains 1 (up to 3), and keeps it when summoned', () => {
  const s = setup();
  const dancer = give(s, 0, 'st_leafdancer', 'hand');
  assert.equal(s.cards[dancer].flags.steep, 0);
  for (let t = 0; t < 4; t++) { s.active = 0; s.turn = 4 + 2 * t; run(s, playTurn(s)); }
  assert.equal(s.cards[dancer].flags.steep, 3, 'capped at 3');
  s.active = 0; s.phase = 'main1';
  run(s, doAction(s, 0, { type: 'summon', uid: dancer }));
  assert.equal(atkOf(s, dancer), 1300 + 1500);
  assert.equal(hpOf(s, dancer), 2400 + 1500);
});

test('Steep starts again at 0 when a card returns to the hand; Second Steeping keeps it, plus 1', () => {
  const s = setup();
  const dancer = give(s, 0, 'st_leafdancer', 'hand');
  s.cards[dancer].flags.steep = 2;
  run(s, doAction(s, 0, { type: 'summon', uid: dancer }));
  assert.equal(s.cards[dancer].flags.steep, 2);
  const second = give(s, 0, 'st_second', 'hand');
  run(s, doAction(s, 0, { type: 'cast', uid: second }));
  assert.equal(s.cards[dancer].zone, 'hand');
  assert.equal(s.cards[dancer].flags.steep, 3);
  place(s, dancer, 'grave'); place(s, dancer, 'hand');
  assert.equal(s.cards[dancer].flags.steep, 0);
});

test('Matcha Sage summons itself from the hand only with 2 Steep', () => {
  const s = setup();
  const sage = give(s, 0, 'st_matcha', 'hand');
  const actOf = () => mainActions(s, 0).find((a) => a.type === 'act' && a.uid === sage);
  assert.ok(!actOf());
  s.cards[sage].flags.steep = 2;
  assert.ok(actOf());
  run(s, doAction(s, 0, actOf()));
  assert.equal(s.cards[sage].zone, 'unit');
});

// ---------------------------------------------------------------- Blight
test('Blight deals 200 per Blight at the end of the turn, then spreads to the next unit; Sporeborn units are immune', () => {
  const s = setup();
  const a = give(s, 1, 'n_squire', 'unit', { slot: 0 });
  const b = give(s, 1, 'n_squire', 'unit', { slot: 1 });
  const far = give(s, 1, 'n_squire', 'unit', { slot: 3 });
  const spore = give(s, 0, 'rb_puffcap', 'unit');
  const ctx = makeCtx(s, 0, null);
  run(s, ctx.blight([a, spore], 2));
  assert.equal(s.cards[a].flags.blight, 2);
  assert.ok(!s.cards[spore].flags.blight, 'Sporeborn');
  const hp = hpOf(s, a);
  run(s, playTurn(s));
  assert.equal(hpOf(s, a), hp - 400);
  assert.equal(s.cards[b].flags.blight, 1, 'spread to the unit beside it');
  assert.ok(!s.cards[far].flags.blight, 'not two zones away');
});

test('Harvester grows with the Blight on their side and destroys a unit with 3 Blight', () => {
  const s = setup();
  const foe = give(s, 1, 'n_squire', 'unit');
  const h = give(s, 0, 'rb_harvester', 'unit');
  run(s, makeCtx(s, 0, null).blight(foe, 3));
  assert.equal(atkOf(s, h), 1500 + 600, '200 ATK per Blight on their side');
  const act = mainActions(s, 0).find((x) => x.type === 'act' && x.uid === h);
  assert.ok(act);
  run(s, doAction(s, 0, act));
  assert.equal(s.cards[foe].zone, 'grave');
});

// ---------------------------------------------------------------- Beacons and Kindle
test('A Beacon works from the top of the deck, and Kindle summons it when drawn', () => {
  const s = setup();
  clearHand(s, 0);
  const foe = give(s, 1, 'n_squire', 'unit');
  const base = atkOf(s, foe);
  const halden = give(s, 0, 'lk_halden', 'deck');
  assert.equal(beaconTop(s, 0), halden);
  assert.equal(atkOf(s, foe), base - 400);
  run(s, playTurn(s));
  assert.equal(s.cards[halden].zone, 'unit', 'Kindle: summoned when drawn');
  assert.equal(atkOf(s, foe), base);
});

test('Lamplighter hangs a Beacon at the end of the turn', () => {
  const s = setup();
  give(s, 0, 'lk_lamplighter', 'unit');
  const hound = give(s, 0, 'lk_hound', 'hand');
  run(s, playTurn(s));
  assert.equal(s.cards[hound].zone, 'deck');
  assert.equal(beaconTop(s, 0), hound);
});

test('Warden Ilse answers an attack from the top of the deck and comes out of the grave', () => {
  const s = setup();
  const ilse = give(s, 0, 'lk_ilse', 'deck');
  const a = give(s, 1, 'n_squire', 'unit');
  s.active = 1; s.phase = 'battle';
  const opts = responseOptions(s, 0, { t: 'attack', uid: a, target: null, player: 1 });
  assert.ok(opts.some((o) => o.uid === ilse));
  const lp = s.players[0].lp;
  runSync(attack(s, 1, a, null), s, (st, req) => (req.decide === 'respond' && req.player === 0 ? req.options.find((o) => o.uid === ilse) : driver(st, req)));
  assert.equal(s.players[0].lp, lp, 'the attack was negated');
  assert.equal(s.cards[ilse].zone, 'unit');
});

// ---------------------------------------------------------------- Goldseam and Scar
test('Goldseam: Shardpup cracks itself and gains ATK equal to its damage; Brawler hits back on Scar', () => {
  const s = setup();
  const pup = give(s, 0, 'gs_pup', 'hand');
  run(s, doAction(s, 0, { type: 'summon', uid: pup }));
  assert.equal(atkOf(s, pup), 600 + 1200);
  assert.equal(hpOf(s, pup), 3000 - 1200);
  const brawler = give(s, 0, 'gs_brawler', 'unit');
  const foe = give(s, 1, 'n_squire', 'unit');
  const fatk = atkOf(s, foe), fhp = hpOf(s, foe);
  s.active = 1; s.phase = 'battle'; s.turn = 5;
  run(s, attack(s, 1, foe, brawler));
  assert.equal(s.cards[brawler].dmg, fatk);
  assert.equal(atkOf(s, brawler), 1300 + fatk);
  if (s.cards[foe].zone === 'unit') assert.equal(hpOf(s, foe), Math.max(0, fhp - 1300 - fatk));
});
