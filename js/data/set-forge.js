// Generic Forge units any deck can use, each with a twist on how it is summoned or what it does once
// it is out: Forge units that summon themselves on the opponent's turn, ones that climb from other
// Forge units, ones that use the opponent's units or the grave as materials, and ones that bring
// their materials back. Plus the two Spells that open the unusual ones up.
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, echo, forgeAmbush, oppUnit, U, M, B, S, mineUp, self, summoned,
} from './cardkit.js';

const live = (c, u) => u != null && c.onField(u);

const els = (s, set) => new Set(set.map((u) => CARDS[s.cards[u].id].el)).size;
const graveEls = (c) => new Set(c.grave(c.me, { kind: 'unit' }).map((u) => c.d(u).el)).size;

const LIST = [
  // ================================================================ Forge units that answer on the opponent's turn
  M('fg_bastion', 'Bastion Prime', 'stone', 'Golem', 6, 2000, 6000, 'epic', { min: 2 }, {
    kw: ['guard'], text: 'Stack: 2 or more units with Tiers totalling 6.\nGuard.\nForge Ambush: When an opponent\'s unit declares an attack: Stack Summon this card using units you control, then negate the attack and end the Battle Phase.',
    fx: [forgeAmbush('attack', function* (c) { if (yield* c.stackSelf()) c.negateAttack(true); }, { cond: (c) => c.canStackSelf() })],
    art: ['golem', pal('stone', { c: 0x8f958c, c2: 0x5f645e, a: 0x7cf0ff, shield: true, crown: true, size: 1.3 })],
  }),
  B('fg_rapid', 'Rapid Bond Sentinel', 'volt', 'Machine', 5, 2400, 4500, 'epic', [{ kind: 'unit' }, { kind: 'unit' }], '2 units', {
    limit: 1, text: 'Bond: 2 units.\nForge Ambush: When your opponent summons a unit: Bond Summon this card using that unit and 1 unit you control as materials.',
    fx: [forgeAmbush('summon', function* (c) { const t = summoned(c); if (live(c, t)) yield* c.bondSelf([t, ...c.units(c.me)], t); }, { cond: (c) => live(c, summoned(c)) && c.canBondSelf([summoned(c), ...c.units(c.me)], summoned(c)) })],
    art: ['bot', pal('volt', { type: 'mech', charge: true, size: 1.1 })],
  }),
  M('fg_reactor', 'Counterstrike Reactor', 'ember', 'Machine', 5, 2300, 4000, 'rare', { min: 2, some: (d) => d.el === 'ember' }, {
    text: 'Stack: 2 or more units, including an Ember unit, with Tiers totalling 5.\nForge Ambush: When your opponent activates a Spell card: Stack Summon this card using units you control, then negate that Spell and deal 800 damage to your opponent.',
    fx: [forgeAmbush('spell', function* (c) { if (yield* c.stackSelf()) { c.negateLink(c.eventLink()); yield* c.damage(c.opp, 800); } }, { cond: (c) => c.canStackSelf() })],
    art: ['bot', pal('ember', { type: 'tower', size: 1.05 })],
  }),

  // ================================================================ climbing from other Forge units
  B('fg_overlink', 'Overlink Wyrm', 'aether', 'Dragon', 7, 2700, 5000, 'epic', [{ mono: true }, { kind: 'unit' }], '1 Forge unit + 1 unit', {
    text: 'Bond: 1 Forge unit + 1 unit.\nArrive: Destroy 1 card your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets); }, { target: { side: 'opp', zone: 'field' } })],
    art: ['drake', pal('aether', { c: 0x3a1f5f, c2: 0x9ff7ff, wings: true, spikes: true, size: 1.3 })],
  }),
  U('fg_paragon', 'Ascendant Paragon', 'lumen', 'Warrior', 9, 3200, 6500, 'legendary', {
    mono: true, collectible: true, limit: 1, ascend: { mono: true, minTier: 6 },
    text: 'Ascend: from a face-up Forge unit with Tier 6 or higher (straight from your Forge).\nArrive: Units your opponent controls lose 1000 ATK until the end of this turn.\nIt cannot be destroyed by your opponent\'s card effects.',
    fx: [
      arrive(function* (c) { yield* c.buff(c.units(c.opp), -1000, 0); }, { cond: (c) => c.units(c.opp).length > 0 }),
      aura((s, src, t) => (self(src, t) ? { effectSafe: true } : null)),
    ],
    art: ['knight', pal('lumen', { c: 0xfff6e0, c2: 0xd9a03c, weapon: 'sword', helm: 'crown', wings: true, cape: 0xffe066, size: 1.45 })],
  }),
  U('fg_mirrorplate', 'Mirrorplate Knight', 'frost', 'Warrior', 7, 2600, 5000, 'epic', {
    mono: true, ascend: { mono: true, maxTier: 5 },
    text: 'Ascend: from a face-up Forge unit with Tier 5 or lower (straight from your Forge).\nArrive: It gains Ward and Pierce until the end of this turn.',
    fx: [arrive(function* (c) { yield* c.buff(c.uid, 0, 0, { kw: ['ward', 'pierce'] }); })],
    art: ['knight', pal('frost', { c: 0xdff4ff, c2: 0x5fa8cf, weapon: 'sword', shield: true, crystal: true, size: 1.25 })],
  }),

  // ================================================================ unusual materials
  B('fg_chimera', 'Chimera of Ages', 'grove', 'Beast', 8, 2700, 6000, 'legendary', [{ kind: 'unit' }, { kind: 'unit' }, { kind: 'unit' }], '3 units with different Elements', {
    limit: 1, bondCheck: (s, set) => els(s, set) === 3,
    text: 'Bond: 3 units with different Elements.\nGains 300 ATK for each different Element among units in your grave.',
    fx: [aura((s, src, t) => {
      if (!self(src, t)) return null;
      const n = new Set(s.players[src.side].grave.map((u) => CARDS[s.cards[u].id]).filter((d) => d.kind === 'unit').map((d) => d.el)).size;
      return n ? { atk: n * 300 } : null;
    })],
    art: ['beast', pal('grove', { c: 0x9a6a3c, c2: 0x4f9a3e, a: 0xff5d73, horns: true, wings: true, tail: 'bushy', bulk: 2, size: 1.4 })],
  }),
  B('fg_tokentitan', 'Token Titan', 'stone', 'Golem', 6, 2400, 5000, 'rare', [{ token: true }, { token: true }], '2 tokens', {
    text: 'Bond: 2 tokens.\nArrive: Draw 2 cards.',
    fx: [arrive(function* (c) { yield* c.draw(2); })],
    art: ['golem', pal('stone', { c: 0xb9b4a6, c2: 0x6f7c99, a: 0xffe066, crystals: true, size: 1.25 })],
  }),
  B('fg_twinlink', 'Twinlink Sentinel', 'volt', 'Machine', 5, 2000, 4000, 'rare', [{ kind: 'unit' }, { kind: 'unit' }], '2 units with the same name', {
    kw: ['twin'], bondCheck: (s, set) => s.cards[set[0]].id === s.cards[set[1]].id,
    text: 'Bond: 2 units with the same name.\nTwin.',
    art: ['bot', pal('volt', { type: 'mech', size: 1.1 })],
  }),
  B('fg_contract', 'Contract Fiend', 'umbra', 'Fiend', 7, 2600, 5500, 'epic', [{ kind: 'unit' }, { kind: 'unit' }], '1 unit you control + 1 unit your opponent controls', {
    bondCheck: (s, set) => set.some((u) => s.cards[u].zone === 'unit' && s.cards[u].side === s.active) && set.some((u) => s.cards[u].zone === 'unit' && s.cards[u].side !== s.active),
    text: 'Bond: 1 unit you control + 1 unit your opponent controls (only with an effect, such as Hostile Takeover).\nArrive: Your opponent discards 1 random card.',
    fx: [arrive(function* (c) { yield* c.discard(c.opp, 1, { random: true }); })],
    art: ['imp', pal('umbra', { c: 0x2e1f4a, c2: 0xd9a03c, wings: true, horns: true, size: 1.25 })],
  }),
  B('fg_lich', 'Gravebound Lich', 'umbra', 'Mage', 6, 2400, 4500, 'rare', [{ kind: 'unit' }, { kind: 'unit' }], '2 units in your grave', {
    bondCheck: (s, set) => set.every((u) => s.cards[u].zone === 'grave'),
    text: 'Bond: 2 units in your grave (only with an effect, such as Necro Bond).\nArrive: Summon 1 Tier 4 or lower unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', maxTier: 4, mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { kind: 'unit', maxTier: 4, mono: false }) })],
    art: ['mage', pal('umbra', { c: 0xe8e4dc, c2: 0x3d2466, bone: true, staff: true, size: 1.2 })],
  }),
  M('fg_handforge', 'Graveforge Warden', 'lumen', 'Golem', 4, 1600, 4000, 'rare', { min: 2, max: 2 }, {
    stackGrave: true, text: 'Stack: 2 units with Tiers totalling 4. Units in your grave can be used as materials (they are banished).\nArrive: Draw 1 card.',
    fx: [arrive(function* (c) { yield* c.draw(1); })],
    art: ['golem', pal('lumen', { c: 0xe9e4d4, c2: 0xd9a03c, round: true, size: 1.0 })],
  }),

  // ================================================================ Forge units that give their materials back
  M('fg_encore', 'Encore Colossus', 'stone', 'Golem', 8, 2800, 6000, 'epic', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 8.\nFall: Summon as many of the units used to summon this as you can from your grave.',
    fx: [fall(function* (c) {
      for (const u of c.mats(c.uid)) if (c.zone(u) === 'grave' && c.canSummon(u)) yield* c.summon(u);
    }, { cond: (c) => c.mats(c.uid).some((u) => c.zone(u) === 'grave') })],
    art: ['golem', pal('stone', { c: 0x6a6f7a, c2: 0x3b4252, a: 0xffe066, gears: true, crown: true, size: 1.4 })],
  }),
  M('fg_relay', 'Relay Construct', 'volt', 'Machine', 3, 1300, 3500, 'common', { min: 2, max: 2 }, {
    text: 'Stack: 2 units with Tiers totalling 3.\nArrive: Draw 1 card.\nFall: Summon 1 Tier 2 or lower unit from your grave.',
    fx: [
      arrive(function* (c) { yield* c.draw(1); }),
      fall(function* (c) { yield* c.summonFrom('grave', { kind: 'unit', maxTier: 2, mono: false }); }, { cond: (c) => c.canSummonFrom('grave', { kind: 'unit', maxTier: 2, mono: false }) }),
    ],
    art: ['bot', pal('volt', { type: 'cart', size: 0.9 })],
  }),

  // ================================================================ big finishers
  B('fg_balance', 'Paragon of Balance', 'lumen', 'Fairy', 8, 3000, 6000, 'epic', [{ el: 'lumen' }, { el: 'umbra' }], '1 Lumen unit + 1 Umbra unit', {
    text: 'Bond: 1 Lumen unit + 1 Umbra unit.\nAct (once per turn): Banish 1 card on the field.',
    fx: [act(function* (c) { yield* c.banish(c.targets); }, { once: true, target: { side: 'any', zone: 'field' } })],
    art: ['spirit', pal('lumen', { c: 0xfff6e0, c2: 0x2e1f4a, twin: true, storm: true })],
  }),
  M('fg_stormheart', 'Stormheart Engine', 'volt', 'Machine', 10, 3500, 8000, 'legendary', { min: 3 }, {
    limit: 1, text: 'Stack: 3 or more units with Tiers totalling 10.\nArrive: Destroy every unit your opponent controls with less ATK than this card.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid))); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['bot', pal('volt', { type: 'tower', charge: true, crown: true, size: 1.5 })],
  }),
  B('fg_shieldwall', 'Shieldwall Bastion', 'stone', 'Golem', 7, 1500, 12000, 'epic', [{ kind: 'unit' }, { kind: 'unit' }, { kind: 'unit' }], '3 units', {
    kw: ['guard', 'sturdy'], text: 'Bond: 3 units.\nGuard. Sturdy.\nOther units you control cannot be destroyed by your opponent\'s card effects.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid ? { effectSafe: true } : null))],
    art: ['golem', pal('stone', { c: 0x9aa3a8, c2: 0x5f645e, shield: true, round: true, size: 1.4 })],
  }),
  M('fg_phoenix', 'Phoenix Engine', 'ember', 'Machine', 7, 2600, 5000, 'epic', { min: 2 }, {
    text: 'Stack: 2 or more units with Tiers totalling 7.\nEcho (once per duel): Banish 3 other cards from your grave; summon this card from your grave.',
    fx: [echo(function* (c) {
      const picks = yield* c.banishFrom('grave', {}, { count: 3, min: 3, prompt: 'Banish 3 cards from your grave' });
      if (picks.length === 3 && c.canSummon(c.uid)) yield* c.summon(c.uid);
    }, { duelOnce: true, cond: (c) => c.grave(c.me).filter((u) => u !== c.uid && c.canBanish(u)).length >= 3 && c.canSummon(c.uid) })],
    art: ['drake', pal('ember', { c: 0xff7a2c, c2: 0x8c2a1f, a: 0xffe066, wings: true, armor: true, size: 1.3 })],
  }),

  // ================================================================ the Spells that unlock unusual Forge summons
  S('fg_hostile', 'Hostile Takeover', 'normal', 'epic', {
    text: 'Bond Summon 1 unit from your Forge, using units from either player\'s field as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing([...c.units(c.me), ...c.units(c.opp)]); }, { cond: (c) => c.canBondUsing([...c.units(c.me), ...c.units(c.opp)]) })],
    art: ['icon', { i: 'hand', c: 0x2e1f4a, c2: 0xd9a03c, a: 0xff4fd8 }],
  }),
  S('fg_necrobond', 'Necro Bond', 'normal', 'rare', {
    text: 'Bond Summon 1 unit from your Forge, using units in your grave as materials.',
    fx: [cast(function* (c) { yield* c.bondUsing(c.grave(c.me, { kind: 'unit' })); }, { cond: (c) => c.free(c.me) > 0 && c.canBondUsing(c.grave(c.me, { kind: 'unit' })) })],
    art: ['icon', { i: 'graveyard', c: 0x8f958c, c2: 0x3d2466, a: 0x9ff7ff }],
  }),
];

export const FORGE_SET = LIST.map((c) => ({ set: 'forge', ...c }));
void graveEls; void oppUnit;
