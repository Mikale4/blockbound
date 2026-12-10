// Combo expansion G: new support for Rankbreaker, Sky Ace and Mischief Kids.
import test from 'node:test';
import assert from 'node:assert/strict';
import { duel, take, driver, act, zoneIds, lp, can } from './cxkit.mjs';
import { STARTERS, MASTER } from '../js/data/decks.js';
import { CARDS, atkOf, restricted, tierOf } from '../js/engine/core.js';
import { attack, triggerField } from '../js/engine/rules.js';
import { runSync } from '../js/engine/runner.js';

const units = (s, p) => zoneIds(s, p, 'unit').sort();
const unitOf = (s, p, id) => s.players[p].units.find((u) => u != null && s.cards[u].id === id);
const sameIds = (st, set, ids) => set.map((u) => st.cards[u].id).sort().join() === ids.slice().sort().join();
const picks = (map) => (st, req) => {
  const src = req.source != null && st.cards[req.source] ? st.cards[req.source].id : '';
  if (req.sets) {
    const want = map[`${src}:sets`];
    return want ? req.sets.find((x) => sameIds(st, x, want)) : undefined;
  }
  const want = map[`${src}:${req.kind}`];
  if (!want || !req.options) return undefined;
  const got = req.options.filter((u) => want.includes(st.cards[u].id));
  return got.length ? got.slice(0, Math.max(req.min, Math.min(req.max, want.length))) : undefined;
};
const oppTurn = (s) => { s.turn += 1; s.active = 1; s.phase = 'main1'; for (const u of s.players[0].back) if (u != null) s.cards[u].setTurn = 0; };
const myTurn = (s) => { s.turn += 1; s.active = 0; s.phase = 'main1'; for (const u of s.players[1].back) if (u != null) s.cards[u].setTurn = 0; };
const spellsIn = (s, p) => s.players[p].grave.filter((u) => CARDS[s.cards[u].id].kind === 'spell').length;

test('Rankbreaker, Sky Ace and Mischief have exact Starter and Champion lists', () => {
  for (const a of ['rankbreaker', 'skyace', 'mischief']) {
    assert.equal(STARTERS[a].main.length, 40, a);
    assert.equal(MASTER[a].main.length, 40, a);
    assert.equal(MASTER[a].forge.length, 20, a);
    assert.ok(MASTER[a].main.filter((id) => CARDS[id].arch === a).length >= 26, a);
  }
});

// ---------------------------------------------------------------- Rankbreaker
const rkBy = { rk_phantom: ['rk_horn'], rk_shade: ['rk_gauntlet'], rk_banner: ['rk_phantom', 'rk_shade'], rk_horn: ['rk_squire'], rk_relay: ['rk_warlord'], rk_squire: ['rk_stand'] };
const rkPick = picks({ 'rk_banner:sets': ['rk_phantom', 'rk_shade'], 'rk_warlord:sets': ['rk_phantom', 'rk_shade'], 'rk_relay:sets': ['rk_gauntlet', 'rk_squire'] });
// Phantom + Shade Lancer up to the Iron Warlord (2 Charge) and a Relay Phantom (2 Charge) beside it.
function rankbreakerToRelay(s, drv, beforeRelay = () => {}) {
  take(s, 0, 'rk_phantom'); take(s, 0, 'rk_shade');
  act(s, 0, 'summon', 'rk_phantom', drv);
  act(s, 0, 'summon', 'rk_shade', drv);
  act(s, 0, 'stack', 'rk_banner', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('rk_horn'), 'Phantom (Stack material) found Rally Horn');
  assert.ok(zoneIds(s, 0, 'grave').includes('rk_gauntlet'), 'Shade Lancer (Stack material) sent Rusted Gauntlet');
  act(s, 0, 'act', 'rk_banner', drv);
  assert.deepEqual(units(s, 0), ['rk_phantom', 'rk_shade']);
  for (const u of s.players[0].units.filter((x) => x != null)) assert.equal(tierOf(s, u), 4, 'Banner raised them to Tier 4');
  assert.equal(s.locks[0]['only:umbra'], s.turn, 'only umbra units for the rest of the turn');
  act(s, 0, 'stack', 'rk_warlord', drv);
  const w = unitOf(s, 0, 'rk_warlord');
  assert.equal(s.cards[w].counters, 2, 'Warlord enters with 2 Charge');
  assert.equal(atkOf(s, w), 2600 + 2 * 300);
  assert.ok(!restricted(s, w, 'effectSafe'), 'under 3 Charge it can still be destroyed by effects');
  // The extra Tier 3 bodies: Gauntlet from the grave (you control a Rank) and Squire from the deck (Rally Horn).
  act(s, 0, 'act', 'rk_gauntlet', drv);
  act(s, 0, 'cast', 'rk_horn', drv);
  beforeRelay();
  act(s, 0, 'stack', 'rk_relay', drv);
  return w;
}

test('Rankbreaker: Phantom + Shade -> Hollow Banner -> 2 Warriors at Tier 4 -> Iron Warlord (2) -> Gauntlet + Rally Horn -> Relay Phantom -> 5 Charge lock (2 cards)', () => {
  const s = duel({ main: MASTER.rankbreaker.main, forge: MASTER.rankbreaker.forge, oppMain: ['ag_lamplighter'] });
  const drv = driver({ by: rkBy, pick: rkPick });
  const w = rankbreakerToRelay(s, drv);
  assert.equal(s.cards[unitOf(s, 0, 'rk_relay')].counters, 2, 'Relay enters with 2 Charge');
  // Relay Phantom hands itself and its 2 Charge to the Warlord: 2 + (2 + 1) = 5.
  act(s, 0, 'act', 'rk_relay', drv);
  assert.equal(s.cards[w].counters, 5);
  assert.equal(atkOf(s, w), 2600 + 5 * 300, '300 ATK for each Charge');
  assert.ok(restricted(s, w, 'effectSafe'), '3 or more: cannot be destroyed by card effects');
  // Squire (Relay material) banishes itself from the grave for Last Stand; set it.
  act(s, 0, 'act', 'rk_squire', drv);
  act(s, 0, 'setBack', 'rk_stand', drv);
  // Their turn: 5 Charge, they cannot summon.
  oppTurn(s);
  take(s, 1, 'ag_lamplighter');
  assert.ok(!can(s, 1, 'summon', 'ag_lamplighter'), '5 or more: no Normal or Special Summons');
  // Your next turn: the first Charge comes off at the start of the turn (5 -> 4) and the lock ends.
  myTurn(s);
  runSync(triggerField(s, 'turnStart', 0), s, driver({}));
  assert.equal(s.cards[w].counters, 4);
  assert.ok(restricted(s, w, 'effectSafe'));
  s.active = 1;
  assert.ok(can(s, 1, 'summon', 'ag_lamplighter'), 'at 4 Charge they can summon again');
});

test('Rankbreaker fallback: Silence Bell on the Relay Phantom; it answers by moving to the Warlord anyway (5 Charge)', () => {
  const s = duel({ main: MASTER.rankbreaker.main, forge: MASTER.rankbreaker.forge, oppMain: ['ht_bell'] });
  const w = rankbreakerToRelay(s, driver({ by: rkBy, pick: rkPick, respond: { 0: ['rk_relay'], 1: ['ht_bell'] } }), () => take(s, 1, 'ht_bell'));
  assert.equal(unitOf(s, 0, 'rk_relay'), undefined, 'the Relay left in answer to the Bell');
  assert.ok(zoneIds(s, 1, 'grave').includes('ht_bell'));
  assert.equal(s.cards[w].counters, 5);
});

test('Rankbreaker alternate boss: Revenant Armor stands up on their turn as a Tier 4 Warrior, then Ryzeal Breaker + Armor make the Warlord', () => {
  const s = duel({ main: MASTER.rankbreaker.main, forge: MASTER.rankbreaker.forge, oppMain: ['dd_draft'] });
  const a = take(s, 0, 'rk_armor', 'back', { faceUp: false });
  oppTurn(s);
  take(s, 1, 'dd_draft');
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['rk_armor'] } }));
  assert.deepEqual(units(s, 0), ['rk_armor_u']);
  assert.equal(tierOf(s, a), 4);
  myTurn(s);
  take(s, 0, 'rk_ryzeal');
  act(s, 0, 'summon', 'rk_ryzeal', driver({}));
  act(s, 0, 'stack', 'rk_warlord', driver({}));
  assert.deepEqual(units(s, 0), ['rk_warlord']);
  assert.equal(s.cards[a].id, 'rk_armor', 'the Armor is a Trap again in the grave');
  assert.equal(s.cards[a].zone, 'grave');
});

test('Rankbreaker grave engine: Ash Squire sends itself and Shade Lancer; Shade\'s Echo (you control an umbra Warrior); Squire\'s Echo finds Rally Horn', () => {
  const s = duel({ main: MASTER.rankbreaker.main, forge: MASTER.rankbreaker.forge });
  take(s, 0, 'rk_squire'); take(s, 0, 'rk_phantom');
  const drv = driver({ by: { rk_squire: ['rk_shade', 'rk_horn'] } });
  act(s, 0, 'act', 'rk_squire', drv);
  assert.deepEqual(zoneIds(s, 0, 'grave').sort(), ['rk_shade', 'rk_squire']);
  assert.ok(!can(s, 0, 'act', 'rk_shade'), 'no umbra Warrior yet');
  act(s, 0, 'summon', 'rk_phantom', drv);
  act(s, 0, 'act', 'rk_shade', drv);
  assert.deepEqual(units(s, 0), ['rk_phantom', 'rk_shade']);
  act(s, 0, 'act', 'rk_squire', drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('rk_horn'));
  assert.ok(zoneIds(s, 0, 'banished').includes('rk_squire'));
});

// ---------------------------------------------------------------- Sky Ace
test('Sky Ace going first: Briefing -> Engage -> Kaede tags into Tsubame (End Phase search); turn 3: Overdrive, Widow Anchor at 3 Spells, Akane recovers Briefing, Briefing at 3 Spells', () => {
  const s = duel({ main: MASTER.skyace.main, forge: MASTER.skyace.forge, oppMain: ['ag_lamplighter', 'dd_draft'] });
  take(s, 0, 'sa_briefing'); take(s, 0, 'sa_engage');
  const drv = driver({ by: { sa_briefing: ['sa_kaede', 'sa_hijack'], sa_engage: ['sa_widow'], sa_kaede: ['sa_tsubame'], sa_tsubame: ['sa_overdrive'], sa_akane: ['sa_briefing'], sa_overdrive: ['dd_draft'] } });
  // Turn 1. Briefing (0 Spells in the grave: pilot only) -> Kaede; Engage (1 Spell: no draw) -> Widow Anchor.
  act(s, 0, 'cast', 'sa_briefing', drv);
  act(s, 0, 'cast', 'sa_engage', drv);
  assert.equal(spellsIn(s, 0), 2);
  act(s, 0, 'summon', 'sa_kaede', drv);
  act(s, 0, 'act', 'sa_kaede', drv, 1);
  assert.deepEqual(units(s, 0), ['sa_tsubame'], 'only a Sky Ace Forge unit: the empty-field Spells stay live');
  s.phase = 'end';
  runSync(triggerField(s, 'turnEnd', 0), s, drv);
  assert.ok(zoneIds(s, 0, 'hand').includes('sa_overdrive'), 'Tsubame searched in the End Phase');
  // Their turn: they set a card and summon a unit.
  oppTurn(s);
  take(s, 1, 'dd_draft', 'back', { faceUp: false });
  const l = take(s, 1, 'ag_lamplighter', 'unit');
  // Turn 3. Overdrive (2 Spells before it resolves: destroy) -> 3 in the grave.
  myTurn(s);
  act(s, 0, 'cast', 'sa_overdrive', drv);
  assert.equal(zoneIds(s, 1, 'back').length, 0);
  assert.equal(spellsIn(s, 0), 3);
  // Widow Anchor (3 Spells before it resolves: destroy instead of negate).
  act(s, 0, 'cast', 'sa_widow', drv);
  assert.equal(s.cards[l].zone, 'grave');
  assert.equal(spellsIn(s, 0), 4);
  // Kaede returns (only Sky Ace Forge units) and tags into Akane, which takes Briefing back (4 -> 3).
  act(s, 0, 'act', 'sa_kaede', drv, 2);
  act(s, 0, 'act', 'sa_kaede', driver({ by: { sa_kaede: ['sa_akane'], sa_akane: ['sa_briefing'] } }), 1);
  assert.deepEqual(units(s, 0), ['sa_akane', 'sa_tsubame']);
  assert.equal(spellsIn(s, 0), 3);
  // Briefing with 3 Spells in the grave: a pilot and a Sky Ace Spell.
  act(s, 0, 'cast', 'sa_briefing', drv);
  const hand = zoneIds(s, 0, 'hand');
  assert.ok(hand.includes('sa_kaede') || hand.includes('sa_raye'));
  assert.ok(hand.includes('sa_hijack'), 'the boosted Briefing also found a Spell');
});

test('Sky Ace going second: Overdrive -> Kaede tags into Hibana (destroys) -> Signal Hijack steals -> attack -> Zeke clears the stolen unit -> Overdrive is live again', () => {
  const s = duel({ main: MASTER.skyace.main, forge: MASTER.skyace.forge, oppMain: ['ag_lamplighter', 'gv_footman', 'dd_draft', 'dd_draft'], turn: 2 });
  const l = take(s, 1, 'ag_lamplighter', 'unit'); const f = take(s, 1, 'gv_footman', 'unit');
  const set1 = take(s, 1, 'dd_draft', 'back', { faceUp: false }); const set2 = take(s, 1, 'dd_draft', 'back', { faceUp: false });
  const od = take(s, 0, 'sa_overdrive'); take(s, 0, 'sa_kaede'); take(s, 0, 'sa_hijack');
  // 1. Spells that need an empty field first: Overdrive (0 Spells: destroy) on a set card.
  act(s, 0, 'cast', 'sa_overdrive', driver({ pick: (st, req) => (req.source === od ? [set1] : undefined) }));
  assert.equal(s.cards[set1].zone, 'grave');
  // 2. Kaede tags into Hibana: they have 2 units to your 1, so it destroys one.
  act(s, 0, 'summon', 'sa_kaede', driver({}));
  act(s, 0, 'act', 'sa_kaede', driver({ by: { sa_kaede: ['sa_hibana'], sa_hibana: ['gv_footman'] } }), 1);
  assert.equal(s.cards[f].zone, 'grave');
  // 3. Hijack last (only Hibana, a Sky Ace Forge unit, so it is live): take Lamplighter.
  act(s, 0, 'cast', 'sa_hijack', driver({}));
  assert.equal(s.cards[l].side, 0);
  take(s, 0, 'sa_overdrive');
  assert.ok(!can(s, 0, 'cast', 'sa_overdrive'), 'with the stolen unit on your field the empty-field Spells are off');
  // 4. Attack with both: 1800 + Lamplighter.
  s.phase = 'battle';
  for (const u of s.players[0].units.filter((x) => x != null)) runSync(attack(s, 0, u, null), s, driver({}));
  assert.equal(lp(s, 1), 8000 - CARDS.sa_hibana.atk - CARDS.ag_lamplighter.atk);
  // 5. Main 2: Zeke from Hibana + the stolen unit; it goes to its owner's grave and the Spells are live again.
  s.phase = 'main2';
  act(s, 0, 'bond', 'sa_zeke', driver({}));
  assert.deepEqual(units(s, 0), ['sa_zeke']);
  assert.equal(s.cards[l].zone, 'grave');
  assert.equal(s.cards[l].side, 1, 'the stolen unit went to its owner\'s grave');
  act(s, 0, 'cast', 'sa_overdrive', driver({}));
  assert.equal(s.cards[set2].zone, 'grave', 'only a Sky Ace Forge unit again: Overdrive cleared the last card');
});

// ---------------------------------------------------------------- Mischief Kids
const pkBy = { pk_fizz: ['pk_puddle'], pk_puddle: ['pk_scribble'], pk_scribble: ['pk_tumble'], pk_tumble: ['pk_lampy'], pk_jester: ['pk_pileup'], pk_nanny: ['pk_fizz', 'pk_puddle'], pk_pileup: ['pk_prankster'], pk_playtime: ['pk_puddle'] };
const pkPick = picks({
  'pk_lookout:sets': ['pk_fizz'], 'pk_jester:sets': ['pk_lookout', 'pk_puddle'], 'pk_nanny:sets': ['pk_jester', 'pk_scribble'],
  'pk_prankster:sets': ['pk_fizz', 'pk_puddle', 'pk_tumble'], 'pk_pileup:sets': ['pk_fizz', 'pk_puddle', 'pk_tumble'],
});
const noDiscard = (st, req) => !req.prompt.startsWith('Discard');

test('Mischief: Fizz -> Lookout (Puddle) -> Jester (Scribble, finds Pile-Up) -> Nanny Bot (Tumble); their turn: Nanny -> Pile-Up -> Grand Prankster clears (1 card)', () => {
  const s = duel({ main: MASTER.mischief.main, forge: MASTER.mischief.forge, oppMain: ['ag_lamplighter', 'dd_draft'] });
  take(s, 0, 'pk_fizz');
  const drv = driver({ by: pkBy, yes: noDiscard, pick: pkPick });
  act(s, 0, 'summon', 'pk_fizz', drv);
  // 1. Lookout (Bond 1) from Fizz: Fizz calls Puddle and burns 300.
  act(s, 0, 'bond', 'pk_lookout', drv);
  assert.deepEqual(units(s, 0), ['pk_lookout', 'pk_puddle']);
  assert.equal(lp(s, 1), 8000 - 300);
  // 2. Jester (Lookout + Puddle): Puddle calls Scribble and heals 500; Jester finds Pile-Up.
  act(s, 0, 'bond', 'pk_jester', drv);
  assert.deepEqual(units(s, 0), ['pk_jester', 'pk_scribble']);
  assert.equal(lp(s, 0), 8500);
  assert.ok(zoneIds(s, 0, 'hand').includes('pk_pileup'));
  // 3. Nanny Bot (Jester + Scribble): Scribble calls Tumble. Set Pile-Up.
  act(s, 0, 'bond', 'pk_nanny', drv);
  assert.deepEqual(units(s, 0), ['pk_nanny', 'pk_tumble']);
  act(s, 0, 'setBack', 'pk_pileup', drv);
  // Their turn: Nanny answers their summon and brings Fizz + Puddle back (3 names with Tumble).
  oppTurn(s);
  take(s, 1, 'ag_lamplighter'); take(s, 1, 'dd_draft');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['pk_nanny'] }, by: pkBy, pick: pkPick }));
  assert.deepEqual(units(s, 0), ['pk_fizz', 'pk_puddle', 'pk_tumble']);
  const lpOpp = lp(s, 1), lpMe = lp(s, 0);
  // Pile-Up answers their Spell: the Grand Prankster from 3 different names, on their turn.
  act(s, 1, 'cast', 'dd_draft', driver({ respond: { 0: ['pk_pileup'] }, by: pkBy, yes: noDiscard, pick: pkPick }));
  assert.ok(units(s, 0).includes('pk_prankster'));
  assert.equal(zoneIds(s, 1, 'unit').length, 0, 'summoned on their turn: every unit they control is destroyed');
  // 4. It is a new turn, so Fizz, Puddle and Tumble trigger again as materials.
  assert.equal(lp(s, 1), lpOpp - 300, 'Fizz burned again');
  assert.equal(lp(s, 0), lpMe + 500, 'Puddle healed again');
  assert.deepEqual(units(s, 0), ['pk_lampy', 'pk_prankster', 'pk_puddle', 'pk_scribble'], 'each called a different Kid from the deck');
});

test('Mischief fallback: Cinder Wisp negates Fizz\'s first material trigger; Playtime! replaces the Kid, Jester still finds Pile-Up, and Pile-Up makes the Nanny Bot on their turn', () => {
  const s = duel({ main: MASTER.mischief.main, forge: MASTER.mischief.forge, oppMain: ['ht_ashwisp', 'ag_lamplighter'] });
  take(s, 0, 'pk_fizz'); take(s, 0, 'pk_playtime'); take(s, 1, 'ht_ashwisp');
  const fbBy = { ...pkBy, pk_pileup: ['pk_nanny'] };
  const fbPick = picks({ 'pk_lookout:sets': ['pk_fizz'], 'pk_jester:sets': ['pk_lookout', 'pk_puddle'], 'pk_nanny:sets': ['pk_jester', 'pk_scribble'], 'pk_pileup:sets': ['pk_jester', 'pk_scribble'] });
  const drv = driver({ by: fbBy, yes: noDiscard, respond: { 1: ['ht_ashwisp'] }, pick: fbPick });
  act(s, 0, 'summon', 'pk_fizz', drv);
  act(s, 0, 'bond', 'pk_lookout', drv);
  assert.deepEqual(units(s, 0), ['pk_lookout'], 'the Kid was not summoned');
  assert.equal(lp(s, 1), 8000, 'and no burn');
  act(s, 0, 'cast', 'pk_playtime', drv);
  act(s, 0, 'bond', 'pk_jester', drv);
  assert.deepEqual(units(s, 0), ['pk_jester', 'pk_scribble']);
  act(s, 0, 'setBack', 'pk_pileup', drv);
  oppTurn(s);
  take(s, 1, 'ag_lamplighter');
  act(s, 1, 'summon', 'ag_lamplighter', driver({ respond: { 0: ['pk_pileup'] }, by: fbBy, yes: noDiscard, pick: fbPick }));
  assert.deepEqual(units(s, 0), ['pk_nanny', 'pk_tumble'], 'Nanny Bot, and Scribble (new turn) called Tumble');
});
