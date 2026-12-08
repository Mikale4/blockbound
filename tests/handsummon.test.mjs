// With unlimited Normal Summons, a Tier 4 or lower unit summoning itself from the hand on its own
// turn does nothing a Normal Summon cannot. Those effects summon from the grave (Echo) instead.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { CARDS, createDuel, place, newCard } from '../js/engine/core.js';
import { mainActions, doAction } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';
import { COLLECTIBLE } from '../js/data/cards.js';

test('no Normal-Summonable unit of Tier 4 or lower summons itself from the hand on its own turn', () => {
  const bad = [];
  for (const id of COLLECTIBLE) {
    const d = CARDS[id];
    if (d.kind !== 'unit' || d.mono || d.tier > 4 || d.noNormal) continue;
    const lines = (d.text || '').split('\n').filter((l) => /^hand act/i.test(l) && /summon (this card|it)\b/i.test(l) && !/from your grave/i.test(l));
    if (lines.length) bad.push(`${id}: ${lines.join(' / ')}`);
    if ((d.fx || []).some((e) => e.kind === 'handAct') && /^hand act[^\n]*summon this card/im.test(d.text || '') && !/from your grave/i.test(d.text)) bad.push(id);
  }
  assert.deepEqual(bad, []);
});

const filler = Array(40).fill('n_squire');
function setup() {
  const s = createDuel({ seed: 1, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  s.turn = 3; s.active = 0; s.phase = 'main1';
  return s;
}
function give(s, p, id, zone) {
  const u = newCard(s, id, p, 'limbo');
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: true }); else place(s, u, zone);
  return u;
}
const pass = (st, req) => (req.decide === 'choose' ? req.options.slice(0, req.min) : req.decide === 'yesno' ? true : null);

test('the reworked units summon themselves from the grave under their old condition', () => {
  const s = setup();
  const blue = give(s, 0, 'sl_blue', 'grave');
  assert.ok(!mainActions(s, 0).some((a) => a.uid === blue), 'needs a Tier 2 unit');
  give(s, 0, 'sl_red', 'unit');
  const a = mainActions(s, 0).find((x) => x.uid === blue);
  assert.ok(a, 'Echo is offered');
  runSync(doAction(s, 0, a), s, pass);
  assert.equal(s.cards[blue].zone, 'unit');
  const inHand = give(s, 0, 'sl_pixie', 'hand');
  assert.ok(!mainActions(s, 0).some((x) => x.uid === inHand && x.type !== 'summon' && x.type !== 'set'), 'no Hand Act from the hand any more');
});

test('Storm Chupa: discarding itself summons it from the grave, anything else draws', () => {
  for (let seed = 1; seed < 12; seed++) {
    const s = setup();
    s.seed = seed;
    const chupa = give(s, 0, 'tw_chupa', 'hand');
    give(s, 0, 'n_squire', 'hand');
    const hand = s.players[0].hand.length;
    const a = mainActions(s, 0).find((x) => x.uid === chupa && x.type !== 'summon' && x.type !== 'set');
    runSync(doAction(s, 0, a), s, pass);
    if (s.cards[chupa].zone === 'unit') assert.equal(s.players[0].hand.length, hand - 1);
    else { assert.equal(s.cards[chupa].zone, 'hand'); assert.equal(s.players[0].hand.length, hand); }
  }
});
