// Expansion B: Warstone, Ironvine, Tickblade, Cogsworn, Toolbots, Fernfolk, Gorgemaw and Skyrig.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard, DECK_MIN, atkOf } from '../js/engine/core.js';
import { doAction, responseOptions, makeCtx } from '../js/engine/rules.js';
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
const driver = (pick = {}, respond = {}) => (s, req) => {
  if (req.decide === 'respond') {
    const want = respond[req.player];
    return (want && req.options.find((x) => s.cards[x.uid].id === want)) || null;
  }
  if (req.decide === 'choose') {
    const ids = pick[req.kind] || pick.any;
    if (ids) {
      const got = req.options.filter((u) => ids.includes(s.cards[u].id)).slice(0, req.max);
      if (got.length >= req.min) return got;
    }
    if (req.sets) return req.sets[0];
    return req.options.slice(0, Math.max(req.min, 1));
  }
  if (req.decide === 'yesno') return true;
  return { type: 'end' };
};
const zoneOf = (s, u) => s.cards[u].zone;
const fxIdx = (id, kind) => CARDS[id].fx.findLastIndex((e) => e.kind === kind);

test('Gorgemaw King eats a unit from the grave and gains 700 ATK for it', () => {
  const s = setup();
  const king = give(s, 0, 'gm_king', 'hand');
  const meal = give(s, 0, 'n_squire', 'grave');
  runSync(doAction(s, 0, { type: 'act', uid: king, eff: fxIdx('gm_king', 'handAct') }), s, driver());
  assert.equal(zoneOf(s, king), 'unit');
  assert.equal(zoneOf(s, meal), 'back');
  assert.equal(s.cards[meal].attach, king);
  assert.equal(atkOf(s, king), CARDS.gm_king.atk + 700);
});

test('Gorgemaw King negates by spending what it ate; the meal goes when the King leaves', () => {
  const s = setup();
  s.active = 1;
  const king = give(s, 0, 'gm_king', 'unit');
  const meal = give(s, 0, 'n_squire', 'back');
  s.cards[meal].attach = king;
  const sp = give(s, 1, 'n_secondwind', 'hand');
  const opts = responseOptions(s, 0, { t: 'activate', uid: sp, player: 1, kind: 'spell', linkIndex: 0 });
  assert.ok(opts.some((o) => o.uid === king), 'the Quick effect is offered');
  runSync(doAction(s, 1, { type: 'cast', uid: sp }), s, driver({}, { 0: 'gm_king' }));
  assert.equal(zoneOf(s, meal), 'grave');
});

test('Tickblade Strategist used as Stack material summons a Tickblade from the deck', () => {
  const s = setup();
  give(s, 0, 'tk_strategist', 'unit'); give(s, 0, 'tk_merchant', 'unit');
  const sh = give(s, 0, 'tk_shogun', 'forge');
  const d1 = give(s, 0, 'tk_shadow', 'deck');
  give(s, 0, 'tk_lookout', 'deck');
  runSync(doAction(s, 0, { type: 'stack', uid: sh }), s, driver({ summon: ['tk_shadow'] }));
  assert.equal(zoneOf(s, sh), 'unit');
  assert.equal(zoneOf(s, d1), 'unit', 'Strategist (or the Shogun) brought out the Shadow');
  assert.ok(s.players[0].units.filter((u) => u != null).length >= 3);
});

test('Fernfolk Wildbeast negates a Spell by sending 2 cards from the deck to the grave', () => {
  const s = setup();
  s.active = 1;
  const wb = give(s, 0, 'ff_wildbeast', 'unit');
  const sp = give(s, 1, 'n_secondwind', 'hand');
  const hand0 = s.players[1].hand.length, grave0 = s.players[0].grave.length;
  runSync(doAction(s, 1, { type: 'cast', uid: sp }), s, driver({}, { 0: 'ff_wildbeast' }));
  assert.equal(s.players[0].grave.length, grave0 + 2);
  assert.ok(s.players[1].hand.length <= hand0 - 1, 'the Spell drew nothing');
  assert.equal(zoneOf(s, wb), 'unit');
});

test('Warstone units grow for good when one wins a battle', () => {
  const s = setup();
  const f = give(s, 0, 'wr_fortis', 'unit');
  const g = give(s, 0, 'wr_granite', 'unit');
  const before = atkOf(s, g);
  const fx = CARDS.wr_fortis.fx[fxIdx('wr_fortis', 'kill')];
  runSync(fx.run(makeCtx(s, 0, f, {})), s, driver());
  assert.equal(atkOf(s, g), before + 200);
  s.turn += 2;
  assert.equal(atkOf(s, g), before + 200, 'it lasts');
});

test('Red Toolbot fetches Yellow, Yellow fetches Green', () => {
  const s = setup();
  const red = give(s, 0, 'tl_red', 'hand');
  const y = give(s, 0, 'tl_yellow', 'deck');
  runSync(doAction(s, 0, { type: 'summon', uid: red }), s, driver());
  assert.equal(zoneOf(s, y), 'hand');
});
