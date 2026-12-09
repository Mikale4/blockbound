// Tests for the summoning expansion: summons from the deck, hand, grave and banished zone
// (Echo, Beyond, Ambush, Phase out, discards), the rule-changing Terrains, and a fuzz run
// that plays the new cards heavily.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/data/cards.js';
import { createDuel, LP_START, place, atkOf, hpOf, maxHpOf, CARDS, newCard } from '../js/engine/core.js';
import {
  duel, attack, doAction, mainActions, activateCard, responseOptions, specialSummon, destroy, banish, endOfTurnFates, dealDamage,
} from '../js/engine/rules.js';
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
  if (zone === 'unit' || zone === 'back') place(s, u, zone, { side: p, faceUp: o.faceUp ?? true });
  else if (zone === 'terrain') place(s, u, 'terrain', { side: p });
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
    return { type: 'end' };
  };
}
const run = (s, gen, answers) => runSync(gen, s, scripted(answers));
const actOf = (s, p, uid) => mainActions(s, p).find((a) => a.type === 'act' && a.uid === uid);

test('Warband Drummer summons from the deck, once per turn by name', () => {
  const s = setup();
  const d1 = give(s, 0, 'wb_drummer', 'hand');
  const d2 = give(s, 0, 'wb_drummer', 'deck');
  const sl = give(s, 0, 'wb_slinger', 'deck');
  run(s, doAction(s, 0, { type: 'summon', uid: d1 }), [{ decide: 'choose', value: [d2] }]);
  assert.equal(s.cards[d2].zone, 'unit');
  assert.equal(s.cards[d2].flags.from, 'deck');
  assert.equal(s.cards[sl].zone, 'deck', 'the second Drummer did not trigger');
  assert.equal(s.stats[0].fromDeck, 1);
});

test('Rallying Horn units fall at the end of the turn; Warband Outrider recruits only when destroyed', () => {
  const s = setup();
  const horn = give(s, 0, 'wb_horn', 'hand');
  const out = give(s, 0, 'wb_outrider', 'deck');
  const shaman = give(s, 0, 'wb_shaman', 'deck');
  run(s, activateCard(s, 0, horn), [{ decide: 'choose', value: [out] }]);
  assert.equal(s.cards[out].zone, 'unit');
  run(s, endOfTurnFates(s));
  assert.equal(s.cards[out].zone, 'grave', 'destroyed at the end of the turn');
  assert.equal(s.cards[shaman].zone, 'unit', 'destroyed (by the Horn): recruits');
  const s2 = setup();
  s2.active = 1;
  const out2 = give(s2, 0, 'wb_outrider', 'unit');
  // 1300 ATK / 2000 HP: the 2400 ATK Ogre destroys it in one hit.
  const sham2 = give(s2, 0, 'wb_shaman', 'deck');
  const big = give(s2, 1, 'wb_ogre', 'unit');
  run(s2, attack(s2, 1, big, out2), [{ decide: 'choose', value: [sham2] }]);
  assert.equal(s2.cards[out2].zone, 'grave');
  assert.equal(s2.cards[sham2].zone, 'unit', 'destroyed by battle: recruits');
  const s3 = setup();
  const boar = give(s3, 0, 'wb_boar', 'deck');
  const small = give(s3, 1, 'r_hare', 'unit');
  const big3 = give(s3, 1, 'wb_ogre', 'unit');
  run(s3, specialSummon(s3, 0, boar), [{ decide: 'choose', value: [small] }]);
  assert.equal(s3.cards[small].zone, 'grave', 'Boar from the deck destroys a unit with 1500 or less ATK');
  assert.equal(s3.cards[big3].zone, 'unit');
});

test('Echo: Reliquary Squire summons itself from the grave by banishing another Reliquary card', () => {
  const s = setup();
  const sq = give(s, 0, 'rl_squire', 'grave');
  const fodder = give(s, 0, 'rl_restore', 'grave');
  const a = actOf(s, 0, sq);
  assert.ok(a, 'Echo is offered from the grave');
  run(s, doAction(s, 0, a), [{ decide: 'choose', value: [fodder] }]);
  assert.equal(s.cards[sq].zone, 'unit');
  assert.equal(s.cards[fodder].zone, 'banished');
  assert.ok(!actOf(s, 0, sq));
});

test('Sealed Necropolis stops Echo, banishing from graves and summoning from graves', () => {
  const s = setup();
  give(s, 1, 'tr_necropolis', 'terrain');
  const sq = give(s, 0, 'rl_squire', 'grave');
  give(s, 0, 'rl_restore', 'grave');
  assert.ok(!actOf(s, 0, sq), 'no Echo');
  run(s, banish(s, [sq], 0));
  assert.equal(s.cards[sq].zone, 'grave', 'cannot be banished');
  const ok = run(s, specialSummon(s, 0, sq)).value;
  assert.equal(ok, false);
  const rk = give(s, 0, 'n_rekindle', 'hand');
  assert.ok(!mainActions(s, 0).some((x) => x.uid === rk && x.type === 'cast'), 'Rekindle has no target');
});

test('Ambush: Lookout Parrot summons itself from the hand when the opponent summons', () => {
  const s = setup();
  s.active = 1;
  const parrot = give(s, 0, 'cs_parrot', 'hand');
  const sq = give(s, 1, 'n_squire', 'hand');
  let offered = false;
  run(s, doAction(s, 1, { type: 'summon', uid: sq }), [{ decide: 'respond', value: (req) => { offered = req.options.some((o) => o.uid === parrot); return req.options.find((o) => o.uid === parrot); } }]);
  assert.ok(offered);
  assert.equal(s.cards[parrot].zone, 'unit');
});

test('Corsair Gunner ambushes an attack and deals 400', () => {
  const s = setup();
  s.active = 1;
  const gun = give(s, 0, 'cs_gunner', 'hand');
  const foe = give(s, 1, 'n_squire', 'unit');
  run(s, attack(s, 1, foe, null), [{ decide: 'respond', value: (req) => req.options.find((o) => o.uid === gun) }]);
  assert.equal(s.cards[gun].zone, 'unit');
  assert.equal(s.players[1].lp, LP_START - 400);
});

test('Powder Monkey summons itself when discarded; Stowaway summons a Corsair from the hand without offerings', () => {
  const s = setup();
  const bosun = give(s, 0, 'cs_bosun', 'hand');
  const monkey = give(s, 0, 'cs_monkey', 'hand');
  run(s, doAction(s, 0, { type: 'summon', uid: bosun }), [{ decide: 'choose', value: [monkey] }]);
  assert.equal(s.cards[monkey].zone, 'unit');
  const s2 = setup();
  const qm = give(s2, 0, 'cs_quartermaster', 'unit');
  const stow = give(s2, 0, 'cs_stowaway', 'hand');
  const kraken = give(s2, 0, 'cs_kraken', 'hand'); // Tier 7, summoned with no offerings
  const gunner = give(s2, 0, 'cs_gunner', 'grave');
  // Quartermaster discards Stowaway, which summons the Kraken; then Quartermaster's effect brings back the Gunner.
  run(s2, doAction(s2, 0, actOf(s2, 0, qm)), [{ decide: 'choose', value: [stow] }, { decide: 'choose', value: [kraken] }, { decide: 'choose', value: [gunner] }]);
  assert.equal(s2.cards[kraken].zone, 'unit');
  assert.equal(s2.cards[gunner].zone, 'unit');
});

test('Hand Act: Usurper Drake summons itself only when the opponent has units and you have none', () => {
  const s = setup();
  const dr = give(s, 0, 'n_usurper', 'hand');
  assert.ok(!actOf(s, 0, dr), 'no enemy units');
  give(s, 1, 'n_squire', 'unit');
  assert.ok(actOf(s, 0, dr));
  run(s, doAction(s, 0, actOf(s, 0, dr)));
  assert.equal(s.cards[dr].zone, 'unit');
  assert.equal(s.cards[dr].flags.from, 'hand');
  const dr2 = give(s, 0, 'n_usurper', 'hand');
  assert.ok(!actOf(s, 0, dr2), 'you have a unit now');
});

test('Corsair Deckhand ambushes a direct attack', () => {
  const s = setup();
  s.active = 1;
  const dh = give(s, 0, 'cs_deckhand', 'hand');
  const foe = give(s, 1, 'n_squire', 'unit');
  run(s, attack(s, 1, foe, null), [{ decide: 'respond', value: (req) => req.options.find((o) => o.uid === dh) }]);
  assert.equal(s.cards[dh].zone, 'unit');
});

test('Phase out: Warp Engineer banishes a unit until the end of the turn', () => {
  const s = setup();
  const eng = give(s, 0, 'bl_engineer', 'unit');
  const foe = give(s, 1, 'n_squire', 'unit');
  s.cards[foe].dmg = 1000;
  run(s, doAction(s, 0, actOf(s, 0, eng)), [{ decide: 'choose', value: [foe] }]);
  assert.equal(s.cards[foe].zone, 'banished');
  run(s, endOfTurnFates(s));
  assert.equal(s.cards[foe].zone, 'unit');
  assert.equal(s.cards[foe].side, 1);
  assert.equal(hpOf(s, foe), 2500, 'back unhurt');
});

test('Blinkbot draws when banished and comes back with Beyond; Rift Jumper returns by itself', () => {
  const s = setup();
  const bot = give(s, 0, 'bl_bot', 'unit');
  const jumper = give(s, 0, 'bl_jumper', 'unit');
  const hand = s.players[0].hand.length;
  run(s, banish(s, [bot, jumper], 0));
  assert.equal(s.players[0].hand.length, hand + 1);
  const a = actOf(s, 0, bot);
  assert.ok(a, 'Beyond is offered while banished');
  run(s, doAction(s, 0, a));
  assert.equal(s.cards[bot].zone, 'unit');
  assert.equal(s.cards[bot].flags.from, 'banished');
  run(s, endOfTurnFates(s));
  assert.equal(s.cards[jumper].zone, 'unit');
});

test('Fissure of the Void banishes destroyed units instead of sending them to the grave', () => {
  const s = setup();
  give(s, 0, 'tr_fissure', 'terrain');
  const sq = give(s, 1, 'n_squire', 'unit');
  const out = give(s, 0, 'wb_outrider', 'unit');
  give(s, 0, 'wb_boar', 'deck');
  run(s, destroy(s, [sq, out], 'effect', 0));
  assert.equal(s.cards[sq].zone, 'banished');
  assert.equal(s.cards[out].zone, 'banished');
  assert.equal(s.players[0].units.filter((u) => u != null).length, 0, 'no Fall: Outrider did not recruit');
});

test('Colosseum of Equals and Banner Clash stop summons', () => {
  const s = setup();
  give(s, 1, 'tr_colosseum', 'terrain');
  give(s, 1, 'n_squire', 'unit');
  give(s, 0, 'n_squire', 'unit');
  const h = give(s, 0, 'wb_boar', 'hand');
  assert.ok(!mainActions(s, 0).some((a) => a.uid === h && a.type === 'summon'), 'as many units as the opponent');
  const s2 = setup();
  give(s2, 1, 'tr_banners', 'terrain');
  give(s2, 0, 'wb_raider', 'unit'); // Ember
  const tide = give(s2, 0, 'cs_bosun', 'hand');
  const ember = give(s2, 0, 'wb_boar', 'hand');
  const acts = mainActions(s2, 0);
  assert.ok(!acts.some((a) => a.uid === tide && a.type === 'summon'));
  assert.ok(acts.some((a) => a.uid === ember && a.type === 'summon'));
});

test('Gambler\'s Ridge: either player may draw for LP, and the player behind takes no damage', () => {
  const s = setup();
  const ridge = give(s, 1, 'tr_ridge', 'terrain');
  const a = mainActions(s, 0).find((x) => x.type === 'act' && x.uid === ridge);
  assert.ok(a, 'the opponent\'s Terrain is usable');
  const hand = s.players[0].hand.length;
  run(s, doAction(s, 0, a));
  assert.equal(s.players[0].hand.length, hand + 1);
  assert.equal(s.players[0].lp, LP_START - 1000);
  run(s, dealDamage(s, 0, 500));
  assert.equal(s.players[0].lp, LP_START - 1000, 'behind on LP: no damage');
  run(s, dealDamage(s, 1, 500));
  assert.equal(s.players[1].lp, LP_START - 500);
});

test('Grave Calling: when the trap leaves the field, its unit is destroyed', () => {
  const s = setup();
  const gc = give(s, 0, 'n_gravecall', 'back', { faceUp: false, setTurn: 1 });
  const ogre = give(s, 0, 'wb_ogre', 'grave');
  run(s, activateCard(s, 0, gc), [{ decide: 'choose', value: [ogre] }]);
  assert.equal(s.cards[ogre].zone, 'unit');
  assert.equal(s.cards[gc].zone, 'back', 'stays while its unit does');
  run(s, destroy(s, [gc], 'effect', 1));
  assert.equal(s.cards[ogre].zone, 'grave');
});

test('Negated units: Draft Notice summons with effects negated', () => {
  const s = setup();
  const draft = give(s, 0, 'n_draft', 'hand');
  const drum = give(s, 0, 'wb_drummer', 'deck');
  const sl = give(s, 0, 'wb_slinger', 'deck');
  run(s, activateCard(s, 0, draft), [{ decide: 'choose', value: [drum] }]);
  assert.equal(s.cards[drum].zone, 'unit');
  assert.ok(s.cards[drum].flags.mute);
  assert.equal(s.cards[sl].zone, 'deck', 'Drummer\'s Arrive did not happen');
});

test('Hall of Ancestors works on both players\' turns; Topsy-Turvy Grove swaps ATK and HP', () => {
  const s = createDuel({ seed: 3, first: 0, players: [{ name: 'A', main: filler }, { name: 'B', main: filler }] });
  give(s, 0, 'tr_ancestors', 'terrain');
  const g = give(s, 1, 'wb_raider', 'grave');
  s.turn = 2; s.active = 1;
  // Run player 1's turn start through the real turn loop until their main phase.
  const gen = duel(s);
  runSync((function* () { s.phase = 'start'; yield* gen; })(), s, (st, req) => {
    if (req.decide === 'yesno') return true;
    if (req.decide === 'choose') return req.options.slice(0, req.min || 1);
    if (req.decide === 'main' && st.active === 1 && st.cards[g].zone === 'unit') { st.winner = 0; return { type: 'end' }; }
    return req.decide === 'main' || req.decide === 'battle' ? { type: 'end' } : null;
  }, { maxSteps: 4000 });
  assert.equal(s.cards[g].zone, 'unit');
  const s2 = setup();
  give(s2, 0, 'tr_topsy', 'terrain');
  const anchor = give(s2, 0, 'bl_anchor', 'unit'); // 500 ATK / 4000 HP
  assert.equal(atkOf(s2, anchor), 1600);
  assert.equal(maxHpOf(s2, anchor), 1250);
});

test('Burrow Rabbit summons two copies that are destroyed at the end of the turn', () => {
  const s = setup();
  const rab = give(s, 0, 'n_rabbit', 'unit');
  const b1 = give(s, 0, 'wb_boar', 'deck'), b2 = give(s, 0, 'wb_boar', 'deck');
  run(s, doAction(s, 0, actOf(s, 0, rab)), [{ decide: 'choose', value: (req) => [req.options.find((u) => s.cards[u].id === 'wb_boar')] }]);
  assert.equal(s.cards[rab].zone, 'banished');
  assert.equal(s.cards[b1].zone, 'unit');
  assert.equal(s.cards[b2].zone, 'unit');
  run(s, endOfTurnFates(s));
  assert.equal(s.cards[b1].zone, 'grave');
});

test('Arcane Library gathers Charge from every Spell and draws', () => {
  const s = setup();
  const lib = give(s, 0, 'tr_library', 'terrain');
  for (let i = 0; i < 3; i++) run(s, activateCard(s, 0, give(s, 0, 'cs_plunder', 'hand')));
  assert.equal(s.cards[lib].counters, 3);
  assert.ok(actOf(s, 0, lib));
});

test('Mage Quarter stops the opponent\'s Spells while only you have a Mage', () => {
  const s = setup();
  give(s, 1, 'tr_quarter', 'terrain');
  give(s, 1, 'rl_acolyte', 'unit');
  const sp = give(s, 0, 'cs_plunder', 'hand');
  assert.ok(!mainActions(s, 0).some((a) => a.uid === sp && a.type === 'cast'));
  give(s, 0, 'wb_shaman', 'unit');
  assert.ok(mainActions(s, 0).some((a) => a.uid === sp && a.type === 'cast'));
});

// ------------------------------------------------------------------ fuzz
const NEW = COLLECTIBLE.filter((id) => (/^(wb_|cs_|rl_|bl_|tr_)/.test(id) && CARDS[id].set !== 'legacy') || [
  'n_salamander', 'n_tidecrab', 'n_sprite', 'n_grinimp', 'n_wayfinder', 'n_usurper', 'n_gong', 'n_puffseed', 'n_trooper', 'n_rabbit', 'n_colossus',
  'n_bulb', 'n_borrowed', 'n_breach', 'n_bargain', 'n_bonetoss', 'n_draft', 'n_exchange', 'n_surge', 'n_gate', 'n_wish', 'n_gravecall', 'n_reinforce', 'n_graveside',
].includes(id));

test('the new set has 100 cards', () => assert.equal(NEW.length, 100));

function rngFrom(seed) { let x = seed | 0 || 1; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; }
// Decks of 10 neighbouring new cards (so archetype cards meet their partners), 3 copies each,
// plus a few random older cards. Duel i starts at a different place in the list.
function newDeck(r, i = Math.floor(r() * 1000)) {
  const main = NEW.filter((id) => !CARDS[id].mono);
  const old = COLLECTIBLE.filter((id) => !CARDS[id].mono && !NEW.includes(id));
  const forge = COLLECTIBLE.filter((id) => CARDS[id].mono);
  const pick = (pool, n) => Array.from({ length: n }, () => pool[Math.floor(r() * pool.length)]);
  const start = (i * 7) % main.length;
  const block = Array.from({ length: 10 }, (_, k) => main[(start + k) % main.length]);
  return { main: [...block, ...block, ...block, ...pick(old, 4)], forge: [...pick(NEW.filter((id) => CARDS[id].mono), 4), ...pick(forge, 4)] };
}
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
        const opts = req.options.slice().sort(() => r() - 0.5);
        const n = req.min + Math.floor(r() * (req.max - req.min + 1));
        return opts.slice(0, n);
      }
      case 'respond': return r() < 0.7 ? any(req.options) : null;
      case 'yesno': return r() < 0.7;
      default: return null;
    }
  };
}

test('fuzz: decks of the new cards, played at random, never crash, and every effect gets used', () => {
  const seen = new Set();
  const note = (ev, s) => {
    const u = ev.uid;
    if ((ev.t === 'trigger' || ev.t === 'activate') && u != null && s.cards[u]) seen.add(s.cards[u].id);
  };
  for (let i = 0; i < 420; i++) {
    const r = rngFrom(31000 + i);
    const A = newDeck(r, i), B = newDeck(r, i + 5);
    const s = createDuel({ seed: 700 + i, players: [{ name: 'A', ...A }, { name: 'B', ...B }] });
    try {
      runSync(duel(s), s, monkey(r), { maxSteps: 60000, onEvent: note });
    } catch (e) {
      if (/step limit/.test(e.message)) continue;
      const last = s.log.slice(-8).map((l) => l.text).join(' | ');
      throw new Error(`duel ${i}: ${e.stack}\nlast log: ${last}`);
    }
  }
  // Cards whose only effects are auras or rules never "trigger"; everything else should have run.
  const passive = (id) => CARDS[id].fx.every((e) => e.kind === 'aura' || (e.kind === 'cast' && !e.target && !e.cond && e.run.toString().replace(/\s/g, '') === 'function*(){}'));
  const missing = NEW.filter((id) => CARDS[id].fx.length && !seen.has(id) && !passive(id));
  assert.deepEqual(missing, [], `effects never used: ${missing.join(', ')}`);
});

test('fuzz: the AI plays decks of the new cards to the end', () => {
  const ai = makeAI('easy');
  for (let i = 0; i < 20; i++) {
    const r = rngFrom(41000 + i);
    const A = newDeck(r), B = newDeck(r);
    const s = createDuel({ seed: 1300 + i, players: [{ name: 'A', ...A }, { name: 'B', ...B }] });
    runSync(duel(s), s, ai, { maxSteps: 200000 });
    assert.ok(s.winner === 0 || s.winner === 1, `duel ${i} ended`);
  }
});
