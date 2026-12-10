// New support for the Legacy archetypes (the first nineteen): six cards each, keeping to what
// each one already does.
import { CARDS } from '../engine/core.js';
import {
  pal, arrive, fall, act, cast, aura, atStart, atEnd, watch, flash, ambush, echo, vanish, buried, hit, kill, canSelf,
  unitUp, mineUp, theirsUp, isArch, frozenNow, equipped, oppUnit, myUnit, oppBack, oppField, attacker, attacked, summoned, bounceWaste, U, M, B, S, T, leave
} from './cardkit.js';
import { archOffer } from './nxkit.js';

const A = (arch) => (o = {}) => ({ arch, ...o });
const live = (c, u) => u != null && c.onField(u);
const arch = (c, u, a) => c.s.cards[u] && CARDS[c.s.cards[u].id].arch === a;
const archUnits = (c, a, side = c.me) => c.units(side, { arch: a });
const UF = (a, o = {}) => ({ arch: a, kind: 'unit', mono: false, ...o });
const banishedCount = (s) => s.players[0].banished.length + s.players[1].banished.length;
const chargeOf = (s, side) => Object.values(s.cards).filter((x) => x.side === side && (x.zone === 'unit' || x.zone === 'back')).reduce((n, x) => n + (x.counters || 0), 0);
const atkOf = (c, u) => c.atk(u);
// Negate an attack and stop: the Trap's answer to "When an opponent's unit declares an attack".
const ATTACK = { when: 'attack', cond: (c) => live(c, attacker(c)) };

const LIST = [
  // ================================================================ CINDER
  U('e_cinderling', 'Cinderling Scout', 'ember', 'Dragon', 2, 900, 1500, 'common', {
    arch: 'cinder', text: 'Arrive: Add 1 Cinder Spell from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'cinder', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'cinder', kind: 'spell' }).length > 0 })],
    art: ['drake', pal('ember', { c: 0xff9a3c, c2: 0x7a2a1a, wings: true, size: 0.6 })],
  }),
  U('e_pyrehorn', 'Pyrehorn Drake', 'ember', 'Dragon', 4, 1800, 3000, 'rare', {
    arch: 'cinder', text: 'Act (once per turn): Offer 1 other Cinder unit you control; deal 800 damage to your opponent.',
    fx: [act(function* (c) { yield* c.damage(c.opp, 800); }, { once: true, cost: { offer: { count: 1, filter: { arch: 'cinder' } } } })],
    art: ['drake', pal('ember', { c: 0xc8553d, c2: 0x3a201c, horns: true, spikes: true, size: 0.95 })],
  }),
  U('e_infernax', 'Infernax, Cinder Tyrant', 'ember', 'Dragon', 8, 3000, 6000, 'legendary', {
    arch: 'cinder', limit: 1, text: 'Arrive: Destroy every unit your opponent controls with less ATK than this card, then deal 200 damage to your opponent for each one destroyed.',
    fx: [arrive(function* (c) {
      const t = c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid));
      const gone = yield* c.destroy(t);
      const n = Array.isArray(gone) ? gone.length : t.filter((u) => !c.onField(u)).length;
      if (n) yield* c.damage(c.opp, 200 * n);
    }, { cond: (c) => c.units(c.opp).some((u) => c.atk(u) < c.atk(c.uid)) })],
    art: ['drake', pal('ember', { c: 0x2b1a14, c2: 0xff7a2c, a: 0xffe066, wings: true, horns: true, spikes: true, armor: true, size: 1.5 })],
  }),
  S('e_kindle', 'Kindle the Nest', 'normal', 'rare', {
    arch: 'cinder', text: 'Summon 1 Tier 4 or lower Cinder unit from your deck.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('cinder', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('deck', UF('cinder', { maxTier: 4 })) })],
    art: ['icon', { i: 'nest', c: 0xff7a2c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  T('e_flareback', 'Flareback', 'normal', 'common', {
    arch: 'cinder', text: 'When an opponent\'s unit declares an attack, if you control a Cinder unit: destroy the attacker, then deal 500 damage to your opponent.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); yield* c.damage(c.opp, 500); }, { when: 'attack', cond: (c) => live(c, attacker(c)) && archUnits(c, 'cinder').length > 0 })],
    art: ['icon', { i: 'flame', c: 0xff7a2c, c2: 0x7a2a1a, a: 0xffe066 }],
  }),
  B('e_hearthwyrm', 'Hearthwyrm', 'ember', 'Dragon', 7, 2700, 5000, 'epic', [{ arch: 'cinder' }, { arch: 'cinder' }], '2 Cinder units', {
    arch: 'cinder', text: 'Bond: 2 Cinder units.\nAt the end of your turn: deal 600 damage to your opponent.',
    fx: [atEnd(function* (c) { yield* c.damage(c.opp, 600); })],
    art: ['drake', pal('ember', { c: 0xd8432f, c2: 0xffe066, wings: true, horns: true, size: 1.3 })],
  }),

  // ================================================================ REEF
  U('t_ottershell', 'Ottershell Diver', 'tide', 'Aqua', 2, 700, 2000, 'common', {
    arch: 'reef', text: 'Arrive: Draw 1 card. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.draw(1); }, { nameOnce: true })],
    art: ['crab', pal('tide', { c: 0x9a6a3c, c2: 0x2f7fd8, size: 0.6 })],
  }),
  U('t_tidecaller', 'Tidecaller Siren', 'tide', 'Mage', 4, 1600, 3000, 'rare', {
    arch: 'reef', text: 'Act (once per turn): Return 1 unit your opponent controls with 1500 or less ATK to the hand.',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { once: true, target: oppUnit({ filter: { maxAtk: 1500 } }) })],
    art: ['mage', pal('tide', { c: 0x2f7fd8, c2: 0x9fe3ff, hat: 'point', staff: true })],
  }),
  U('t_maelor', 'Maelor, Reef Monarch', 'tide', 'Serpent', 8, 2900, 7000, 'legendary', {
    arch: 'reef', limit: 1, text: 'Arrive: Return up to 2 cards your opponent controls to the hand.\nOnce per turn, when your opponent summons a unit: draw 1 card.',
    fx: [
      arrive(function* (c) { yield* c.bounce(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) }),
      watch('summon', function* (c) { yield* c.draw(1); }, { once: true, cond: (c) => c.extra.player === c.opp }),
    ],
    art: ['serpent', pal('tide', { c: 0x1f5fa8, c2: 0x9fe3ff, a: 0xffe066, crown: true, size: 1.5 })],
  }),
  S('t_risingtide', 'Rising Tide', 'quick', 'common', {
    arch: 'reef', text: 'Return 1 unit you control to your hand, then draw 1 card.',
    fx: [cast(function* (c) { if (live(c, c.target)) { yield* c.bounce(c.target); yield* c.draw(1); } }, { target: myUnit() })],
    art: ['icon', { i: 'wave', c: 0x2f7fd8, c2: 0x1a1f38, a: 0x9fe3ff }],
  }),
  T('t_backwash', 'Backwash', 'normal', 'rare', {
    arch: 'reef', text: 'When your opponent summons a unit: return it to the hand. If you control a Reef unit, draw 1 card.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.bounce(u); if (archUnits(c, 'reef').length) yield* c.draw(1); }, { when: 'summon', aiValue: bounceWaste, cond: (c) => live(c, summoned(c)) })],
    art: ['icon', { i: 'whirl', c: 0x2f7fd8, c2: 0x0d2b33, a: 0xffffff }],
  }),
  M('t_coralbastion', 'Coral Bastion', 'tide', 'Aqua', 6, 2000, 6500, 'epic', { min: 2, some: (d) => d.arch === 'reef' }, {
    arch: 'reef', kw: ['guard'], text: 'Stack: 2 or more units, including a Reef unit, with Tiers totalling 6.\nGuard.\nAt the start of your turn: draw 1 card.',
    fx: [atStart(function* (c) { yield* c.draw(1); })],
    art: ['tower', pal('tide', { c: 0xff86a8, c2: 0x2f7fd8, size: 1.2 })],
  }),

  // ================================================================ MOSS
  U('g_sproutling', 'Sproutling Swarm', 'grove', 'Plant', 1, 400, 750, 'common', {
    arch: 'moss', text: 'Arrive: Summon 1 Sprout token.',
    fx: [arrive(function* (c) { yield* c.token('tok_sprout', 1); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['sprout', pal('grove', { size: 0.5 })],
  }),
  U('g_mossstag', 'Mossback Stag', 'grove', 'Beast', 4, 1700, 3500, 'rare', {
    arch: 'moss', text: 'Moss units and Sprout tokens you control gain 200 ATK.',
    fx: [aura((s, src, t) => (mineUp(src, t) && (isArch(t, 'moss') || t.id === 'tok_sprout') ? { atk: 200 } : null))],
    art: ['beast', pal('grove', { c: 0x6e4a28, c2: 0x4f9a3e, horns: true, size: 1.0 })],
  }),
  U('g_verdantia', 'Verdantia, Grove Mother', 'grove', 'Plant', 8, 2600, 8000, 'legendary', {
    arch: 'moss', limit: 1, text: 'Arrive: Summon up to 3 Sprout tokens.\nAt the start of your turn: gain 500 LP for each Plant you control.',
    fx: [
      arrive(function* (c) { yield* c.token('tok_sprout', Math.min(3, c.free(c.me))); }, { cond: (c) => c.free(c.me) > 0 }),
      atStart(function* (c) { yield* c.heal(c.me, 500 * c.units(c.me, { kin: 'Plant' }).length); }),
    ],
    art: ['treant', pal('grove', { c: 0x4f9a3e, c2: 0xffd23c, size: 1.5 })],
  }),
  S('g_harvest', 'Harvest Moon', 'normal', 'common', {
    arch: 'moss', text: 'Send 1 token you control to the grave; draw 2 cards.',
    fx: [cast(function* (c) {
      const [t] = yield* c.choose(c.units(c.me, { token: true }), { kind: 'pick', ai: 'low', prompt: 'Send 1 token to the grave' });
      if (t == null) return;
      yield* c.toGrave(t);
      yield* c.draw(2);
    }, { cond: (c) => c.units(c.me, { token: true }).length > 0 })],
    art: ['icon', { i: 'moon', c: 0xffd23c, c2: 0x2e4a1f, a: 0x4f9a3e }],
  }),
  T('g_rootsnare', 'Root Snare', 'normal', 'rare', {
    arch: 'moss', text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 2 Sprout tokens.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.token('tok_sprout', Math.min(2, c.free(c.me))); }, ATTACK)],
    art: ['icon', { i: 'thorn', c: 0x4f9a3e, c2: 0x2e1f14, a: 0xffd23c }],
  }),
  M('g_ancientoak', 'Ancient Oak', 'grove', 'Plant', 6, 2400, 7000, 'epic', { min: 3 }, {
    arch: 'moss', text: 'Stack: 3 or more units with Tiers totalling 6.\nArrive: Gain 1500 LP, then summon up to 2 Sprout tokens.',
    fx: [arrive(function* (c) { yield* c.heal(c.me, 1500); yield* c.token('tok_sprout', Math.min(2, c.free(c.me))); })],
    art: ['treant', pal('grove', { c: 0x6e4a28, c2: 0x4f9a3e, size: 1.3 })],
  }),

  // ================================================================ BRICK
  U('s_gravelpup', 'Gravel Pup', 'stone', 'Golem', 2, 600, 3000, 'common', {
    arch: 'brick', text: 'Arrive: Add 1 Tier 4 or lower Brick unit from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search(UF('brick', { maxTier: 4 })); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('brick', { maxTier: 4 })).length > 0 })],
    art: ['golem', pal('stone', { c: 0x9a8a7a, round: true, size: 0.6 })],
  }),
  U('s_bulwarkmason', 'Bulwark Mason', 'stone', 'Machine', 4, 1200, 5000, 'rare', {
    arch: 'brick', kw: ['guard'], text: 'Guard.\nYour other Brick units gain 1000 HP.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'brick') ? { hp: 1000 } : null))],
    art: ['bot', pal('stone', { c: 0xd9a03c, c2: 0x5a6272, type: 'walker', trowel: true })],
  }),
  U('s_granitemonarch', 'Granite Monarch', 'stone', 'Golem', 8, 2800, 9000, 'legendary', {
    arch: 'brick', limit: 1, kw: ['sturdy'], offer: archOffer('brick'), text: 'If you control a Brick unit, this needs only 1 offering.\nSturdy.\nArrive: Summon 1 Tier 4 or lower Stone unit from your grave, then your other Brick units gain 1000 ATK until the end of the turn.',
    fx: [arrive(function* (c) {
      yield* c.summonFrom('grave', { kind: 'unit', el: 'stone', maxTier: 4, mono: false });
      yield* c.buff(c.units(c.me, { arch: 'brick' }).filter((u) => u !== c.uid), 1000, 0);
    })],
    art: ['golem', pal('stone', { c: 0x6f7c99, c2: 0x3b4252, crown: true, shield: true, size: 1.5 })],
  }),
  S('s_reinforce', 'Reinforce', 'quick', 'common', {
    arch: 'brick', text: 'Choose 1 unit you control: it recovers all its HP, gains 2000 HP and cannot be destroyed until the end of the turn. Then summon 1 Tier 2 or lower Stone unit from your deck.',
    fx: [cast(function* (c) {
      if (live(c, c.target)) { yield* c.mend(c.target); yield* c.buff(c.target, 0, 2000); c.flag(c.target, 'safe'); }
      yield* c.summonFrom('deck', { kind: 'unit', el: 'stone', maxTier: 2, mono: false });
    }, { target: myUnit() })],
    art: ['icon', { i: 'wall', c: 0x9a8a7a, c2: 0x3b4252, a: 0xffe066 }],
  }),
  T('s_rockslide', 'Rockslide', 'normal', 'rare', {
    arch: 'brick', text: 'When an opponent\'s unit declares an attack: it takes 2000 HP damage (3000 if you control a Brick unit).',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.hurt(a, archUnits(c, 'brick').length ? 3000 : 2000); }, ATTACK)],
    art: ['icon', { i: 'rocks', c: 0x9a8a7a, c2: 0x3b2a1a, a: 0xffffff }],
  }),
  M('s_bastionlord', 'Bastion Lord', 'stone', 'Golem', 7, 2200, 10000, 'epic', { min: 2, some: (d) => d.arch === 'brick' }, {
    arch: 'brick', kw: ['guard'], text: 'Stack: 2 or more units, including a Brick unit, with Tiers totalling 7.\nGuard.\nAt the end of each turn: this card recovers all its HP.',
    fx: [atEnd(function* (c) { yield* c.mend(c.uid); }, { both: true, own: true })],
    art: ['golem', pal('stone', { c: 0x5a6272, c2: 0xd9a03c, windows: true, size: 1.4 })],
  }),

  // ================================================================ HALO
  U('l_armorer', 'Halo Armorer', 'lumen', 'Warrior', 3, 1300, 2500, 'common', {
    arch: 'halo', text: 'Arrive: Add 1 Equip Spell from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ kind: 'spell', sub: 'equip' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { kind: 'spell', sub: 'equip' }).length > 0 })],
    art: ['knight', pal('lumen', { weapon: 'hammer', size: 0.85 })],
  }),
  U('l_vanguard', 'Halo Vanguard', 'lumen', 'Warrior', 4, 1800, 3000, 'rare', {
    arch: 'halo', text: 'While this card is equipped, it has Twin.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) && equipped(s, t) ? { kw: ['twin'] } : null))],
    art: ['knight', pal('lumen', { weapon: 'sword', helm: 'plume', cape: 0xffe066 })],
  }),
  U('l_aurelia', 'Aurelia, Halo Highlord', 'lumen', 'Fairy', 8, 2900, 6500, 'legendary', {
    arch: 'halo', limit: 1, text: 'Arrive: Add 1 Equip Spell from your grave to your hand.\nGains 500 ATK for each Equip Spell equipped to it.',
    fx: [
      arrive(function* (c) { yield* c.recover({ kind: 'spell', sub: 'equip' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell', sub: 'equip' }).length > 0 }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 500 * Object.values(s.cards).filter((x) => x.attach === t.uid && x.zone === 'back').length } : null)),
    ],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0xffe066, weapon: 'sword', helm: 'crown', wings: true, size: 1.45 })],
  }),
  S('l_sunsteel', 'Sunsteel Halberd', 'equip', 'rare', {
    arch: 'halo', text: 'Equip to a unit you control. It gains 500 ATK and Pierce.\nWhen this card is sent to the grave: draw 1 card.',
    fx: [
      cast(function* (c) { c.attach(c.target); }, { target: myUnit({ filter: { faceUp: true } }) }),
      aura((s, src, t) => (src.attach === t.uid ? { atk: 500, kw: ['pierce'] } : null)),
      leave(function* (c) { yield* c.draw(1); }),
    ],
    art: ['icon', { i: 'sword', c: 0xffe066, c2: 0x6e4a28, a: 0xffffff }],
  }),
  T('l_judgment', 'Halo Judgment', 'normal', 'common', {
    arch: 'halo', text: 'When an opponent\'s unit declares an attack, if you control an equipped unit: destroy the attacker.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); }, { when: 'attack', cond: (c) => live(c, attacker(c)) && c.units(c.me).some((u) => equipped(c.s, c.s.cards[u])) })],
    art: ['icon', { i: 'sun', c: 0xffe066, c2: 0x9a6a1a, a: 0xffffff }],
  }),
  B('l_twinblade', 'Halo Twinblade', 'lumen', 'Warrior', 7, 2600, 5000, 'epic', [{ arch: 'halo' }, { kin: 'Warrior' }], '1 Halo unit + 1 Warrior', {
    arch: 'halo', kw: ['twin'], text: 'Bond: 1 Halo unit + 1 Warrior.\nTwin.\nArrive: Add 1 Equip Spell from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ kind: 'spell', sub: 'equip' }); }, { cond: (c) => c.grave(c.me, { kind: 'spell', sub: 'equip' }).length > 0 })],
    art: ['knight', pal('lumen', { weapon: 'sword', helm: 'plume', wings: true, size: 1.3 })],
  }),

  // ================================================================ HEX
  U('u_ghoulkin', 'Ghoulkin', 'umbra', 'Fiend', 2, 800, 1500, 'common', {
    arch: 'hex', text: 'Fall: Your opponent discards 1 random card.',
    fx: [fall(function* (c) { yield* c.discard(c.opp, 1, { random: true }); })],
    art: ['imp', pal('umbra', { c: 0x4a3a5a, c2: 0x9b8ac0, size: 0.6 })],
  }),
  U('u_soulbinder', 'Soulbinder', 'umbra', 'Mage', 4, 1600, 3000, 'rare', {
    arch: 'hex', text: 'Arrive: Summon 1 Tier 3 or lower Hex unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('hex', { maxTier: 3 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('grave', UF('hex', { maxTier: 3 })) })],
    art: ['mage', pal('umbra', { c: 0x2e1f4a, c2: 0x9b8ac0, hat: 'point', lantern: true })],
  }),
  U('u_maldrex', 'Maldrex, Hex Sovereign', 'umbra', 'Fiend', 8, 3000, 6000, 'legendary', {
    arch: 'hex', limit: 1, text: 'Arrive: Your opponent discards 2 cards.\nEcho: Banish 3 Hex cards from your grave; summon this card from your grave. Once per duel.',
    fx: [
      arrive(function* (c) { yield* c.discard(c.opp, 2); }),
      echo(function* (c) {
        const g = c.grave(c.me, { arch: 'hex' }).filter((u) => u !== c.uid && c.canBanish(u));
        yield* c.banish(yield* c.choose(g, { kind: 'pick', count: 3, min: 3, ai: 'low', prompt: 'Banish 3 Hex cards from your grave' }));
        if (canSelf(c)) yield* c.summon(c.uid);
      }, { duelOnce: true, cond: (c) => canSelf(c) && c.grave(c.me, { arch: 'hex' }).filter((u) => u !== c.uid && c.canBanish(u)).length >= 3 }),
    ],
    art: ['imp', pal('umbra', { c: 0x15101f, c2: 0x9a2a3a, wings: true, horns: true, crown: true, size: 1.5 })],
  }),
  S('u_witheringcurse', 'Withering Curse', 'normal', 'common', {
    arch: 'hex', text: 'Your opponent discards 1 card. If you control a Hex unit, they discard 1 more.',
    fx: [cast(function* (c) { yield* c.discard(c.opp, archUnits(c, 'hex').length ? 2 : 1); }, { cond: (c) => c.hand(c.opp).length > 0 })],
    art: ['icon', { i: 'skull', c: 0x9b8ac0, c2: 0x2e1f4a, a: 0xff4f6a }],
  }),
  T('u_fromshadow', 'Return from Shadow', 'normal', 'rare', {
    arch: 'hex', text: 'When your opponent summons a unit: summon 1 Hex unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('hex')); }, { when: 'summon', cond: (c) => c.canSummonFrom('grave', UF('hex')) })],
    art: ['icon', { i: 'grave', c: 0x9b8ac0, c2: 0x15101f, a: 0xffffff }],
  }),
  M('u_hexbeast', 'Abyssal Hexbeast', 'umbra', 'Fiend', 7, 2700, 5000, 'epic', { min: 2, some: (d) => d.arch === 'hex' }, {
    arch: 'hex', text: 'Stack: 2 or more units, including a Hex unit, with Tiers totalling 7.\nArrive: Summon 1 Hex unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('hex')); }, { cond: (c) => c.canSummonFrom('grave', UF('hex')) })],
    art: ['beast', pal('umbra', { c: 0x2e1f4a, c2: 0x9a2a3a, horns: true, size: 1.3 })],
  }),

  // ================================================================ RIME
  U('r_frostpup', 'Frostbite Pup', 'frost', 'Beast', 2, 900, 1500, 'common', {
    arch: 'rime', text: 'Arrive: Freeze 1 unit your opponent controls.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.freeze(c.target); }, { target: oppUnit() })],
    art: ['beast', pal('frost', { c: 0xeefaff, c2: 0x5fa8cf, ears: 'point', size: 0.6 })],
  }),
  U('r_glacierhunter', 'Glacier Hunter', 'frost', 'Warrior', 4, 1700, 3000, 'rare', {
    arch: 'rime', text: 'When this destroys a unit by battle: Freeze 1 unit your opponent controls.',
    fx: [kill(function* (c) { const t = c.units(c.opp); if (t.length) yield* c.freeze(yield* c.choose(t, { kind: 'target', ai: 'high', prompt: 'Freeze 1 unit' })); })],
    art: ['knight', pal('frost', { weapon: 'spear', helm: 'hood' })],
  }),
  U('r_borealis', 'Borealis, Winter Queen', 'frost', 'Mage', 8, 2800, 6000, 'legendary', {
    arch: 'rime', limit: 1, text: 'Arrive: Freeze every unit your opponent controls.\nYour opponent\'s Frozen units lose 800 ATK.',
    fx: [
      arrive(function* (c) { yield* c.freeze(c.units(c.opp)); }, { cond: (c) => c.units(c.opp).length > 0 }),
      aura((s, src, t) => (theirsUp(src, t) && frozenNow(s, t) ? { atk: -800 } : null)),
    ],
    art: ['mage', pal('frost', { c: 0xeefaff, c2: 0x9fe3ff, hat: 'crown', staff: true, size: 1.4 })],
  }),
  S('r_hailstorm', 'Hailstorm', 'normal', 'common', {
    arch: 'rime', text: 'Freeze up to 2 units your opponent controls. Then each Frozen unit your opponent controls takes 1000 HP damage.',
    fx: [cast(function* (c) {
      yield* c.freeze(c.targets.filter((u) => live(c, u)));
      const fr = c.units(c.opp, { frozen: true });
      if (fr.length) yield* c.hurt(fr, 1000);
    }, { target: oppUnit({ count: 2, min: 1 }) })],
    art: ['icon', { i: 'snowflake', c: 0xeefaff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  T('r_permafrost', 'Permafrost Snare', 'normal', 'rare', {
    arch: 'rime', text: 'When an opponent\'s unit declares an attack: negate the attack and Freeze every unit your opponent controls.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.freeze(c.units(c.opp)); }, ATTACK)],
    art: ['icon', { i: 'glacier', c: 0x9fe3ff, c2: 0x1a2f48, a: 0xffffff }],
  }),
  B('r_glacialtitan', 'Glacial Titan', 'frost', 'Beast', 8, 2900, 7000, 'epic', [{ arch: 'rime' }, { arch: 'rime' }], '2 Rime units', {
    arch: 'rime', text: 'Bond: 2 Rime units.\nArrive: Destroy every Frozen unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp, { frozen: true })); }, { cond: (c) => c.units(c.opp, { frozen: true }).length > 0 })],
    art: ['beast', pal('frost', { c: 0xeefaff, c2: 0x5fa8cf, horns: true, size: 1.5 })],
  }),

  // ================================================================ SHARD
  U('sh_glint', 'Shard Glint', 'frost', 'Construct', 1, 300, 2500, 'common', {
    arch: 'shard', kw: ['veil'], text: 'Veil.\nFall: Add 1 Shard unit from your deck to your hand.',
    fx: [fall(function* (c) { yield* c.search(UF('shard')); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('shard')).length > 0 })],
    art: ['orb', pal('frost', { c: 0xcff4ff, c2: 0x5fa8cf, kind: 'spark', size: 0.5 })],
  }),
  U('sh_prismguard', 'Prism Guard', 'frost', 'Golem', 4, 1400, 5000, 'rare', {
    arch: 'shard', kw: ['guard'], text: 'Guard.\nYour other Shard units have Veil.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'shard') ? { kw: ['veil'] } : null))],
    art: ['golem', pal('frost', { c: 0xcff4ff, c2: 0x5fa8cf, crystal: true })],
  }),
  U('sh_diamondia', 'Diamondia, Shard Empress', 'frost', 'Fairy', 8, 2700, 7500, 'legendary', {
    arch: 'shard', limit: 1, kw: ['ward'], text: 'Ward.\nArrive: Summon 1 Shard unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('shard')); }, { cond: (c) => c.canSummonFrom('grave', UF('shard')) })],
    art: ['knight', pal('frost', { c: 0xeefaff, c2: 0x7fe9ff, helm: 'crown', wings: true, crystal: true, size: 1.4 })],
  }),
  S('sh_facetcut', 'Facet Cut', 'quick', 'common', {
    arch: 'shard', text: 'Choose 1 Shard unit you control: it gains 1000 ATK and Sturdy until the end of the turn.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, 1000, 0, { kw: ['sturdy'] }); }, { target: myUnit({ filter: { arch: 'shard' } }) })],
    art: ['icon', { i: 'gem', c: 0xcff4ff, c2: 0x5fa8cf, a: 0xffffff }],
  }),
  T('sh_shatterback', 'Shatterback', 'normal', 'rare', {
    arch: 'shard', text: 'When an opponent\'s unit attacks a Shard unit: destroy the attacker.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); }, { when: 'attack', cond: (c) => live(c, attacker(c)) && attacked(c) != null && arch(c, attacked(c), 'shard') })],
    art: ['icon', { i: 'shards', c: 0xcff4ff, c2: 0x1a2f48, a: 0xffffff }],
  }),
  B('sh_geodeking', 'Geode King', 'frost', 'Golem', 8, 2800, 8000, 'epic', [{ arch: 'shard' }, { kin: 'Golem' }], '1 Shard unit + 1 Golem', {
    arch: 'shard', kw: ['guard'], text: 'Bond: 1 Shard unit + 1 Golem.\nGuard.\nYour other units have Ward.',
    fx: [aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid ? { kw: ['ward'] } : null))],
    art: ['golem', pal('frost', { c: 0x7fe9ff, c2: 0x3b4252, crown: true, crystal: true, size: 1.5 })],
  }),

  // ================================================================ DYNAMO
  U('dy_sparkplug', 'Spark Plug', 'volt', 'Machine', 1, 200, 1000, 'common', {
    arch: 'dynamo', text: 'Arrive: Put 1 Charge on a Dynamo card you control.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.addCharge(c.target, 1); }, { target: { side: 'me', zone: 'field', filter: { arch: 'dynamo' }, self: true } })],
    art: ['bot', pal('volt', { c: 0xffe066, c2: 0x5a6272, type: 'drone', size: 0.5 })],
  }),
  U('dy_arcwelder', 'Arc Welder', 'volt', 'Warrior', 4, 1700, 3000, 'rare', {
    arch: 'dynamo', text: 'When a Dynamo unit is summoned to your field: put 1 Charge on this card.\nAct (once per turn): Spend 2 Charge from this card: destroy 1 Spell or Trap your opponent controls.',
    fx: [
      watch('summon', function* (c) { yield* c.addCharge(c.uid, 1); }, { cond: (c) => c.extra.player === c.me && arch(c, c.extra.uid, 'dynamo') }),
      act(function* (c) { if (yield* c.spendCharge(c.uid, 2)) yield* c.destroy(c.targets); }, { once: true, target: oppBack(), cond: (c) => c.counters(c.uid) >= 2 }),
    ],
    art: ['knight', pal('volt', { weapon: 'hammer', helm: 'visor' })],
  }),
  U('dy_overvolt', 'Overvolt Titan', 'volt', 'Machine', 8, 3000, 6000, 'legendary', {
    arch: 'dynamo', limit: 1, offer: archOffer('dynamo'), text: 'If you control a Dynamo unit, this needs only 1 offering.\nArrive: Put 3 Charge on this card.\nGains 300 ATK for each Charge on cards you control.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 3); }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * chargeOf(s, src.side) } : null)),
    ],
    art: ['bot', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, type: 'mech', size: 1.5 })],
  }),
  S('dy_chargeup', 'Charge Up', 'quick', 'common', {
    arch: 'dynamo', text: 'Put 2 Charge on 1 Dynamo card you control, then draw 1 card.',
    fx: [cast(function* (c) { if (c.target != null) yield* c.addCharge(c.target, 2); yield* c.draw(1); }, { target: { side: 'me', zone: 'field', filter: { arch: 'dynamo' } } })],
    art: ['icon', { i: 'battery', c: 0xffe066, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  T('dy_groundrod', 'Grounding Rod', 'normal', 'rare', {
    arch: 'dynamo', text: 'When your opponent activates a Spell card: negate it, then put 1 Charge on each Dynamo card you control.',
    fx: [cast(function* (c) { c.negateLink(c.eventLink()); for (const u of [...c.units(c.me, { arch: 'dynamo' }), ...c.backs(c.me, { arch: 'dynamo' })]) yield* c.addCharge(u, 1); }, { when: 'spell' })],
    art: ['icon', { i: 'rod', c: 0xffe066, c2: 0x3b4252, a: 0xffffff }],
  }),
  M('dy_stormcore', 'Storm Core', 'volt', 'Machine', 6, 2200, 5000, 'epic', { min: 2, some: (d) => d.kin === 'Machine' }, {
    arch: 'dynamo', text: 'Stack: 2 or more units, including a Machine, with Tiers totalling 6.\nArrive: Put 3 Charge on this card.\nAct: Spend 1 Charge from this card: it gains 500 ATK until the end of the turn.',
    fx: [
      arrive(function* (c) { yield* c.addCharge(c.uid, 3); }),
      act(function* (c) { if (yield* c.spendCharge(c.uid, 1)) yield* c.buff(c.uid, 500, 0); }, { cond: (c) => c.counters(c.uid) >= 1 }),
    ],
    art: ['tower', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, size: 1.2 })],
  }),

  // ================================================================ TEMPEST
  U('tp_gustling', 'Gustling', 'volt', 'Bird', 2, 1000, 1000, 'common', {
    arch: 'tempest', text: 'Arrive: Add 1 Tempest Spell from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'tempest', kind: 'spell' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'tempest', kind: 'spell' }).length > 0 })],
    art: ['bird', pal('volt', { c: 0x9fe3ff, c2: 0x2f5fa8, size: 0.55 })],
  }),
  U('tp_stormcaller', 'Stormcaller', 'volt', 'Mage', 4, 1500, 2500, 'rare', {
    arch: 'tempest', text: 'Your Tempest units have Swift.',
    fx: [aura((s, src, t) => (mineUp(src, t) && isArch(t, 'tempest') ? { kw: ['swift'] } : null))],
    art: ['mage', pal('volt', { c: 0x2f5fa8, c2: 0xffe066, hat: 'point', staff: true })],
  }),
  U('tp_skyreaver', 'Skyreaver, Roc Lord', 'volt', 'Bird', 8, 2800, 5000, 'legendary', {
    arch: 'tempest', limit: 1, kw: ['swift', 'twin'], text: 'Swift.\nTwin.\nWhen this deals battle damage to your opponent: draw 1 card.',
    fx: [hit(function* (c) { yield* c.draw(1); })],
    art: ['bird', pal('volt', { c: 0x1a1f30, c2: 0xffe066, kind: 'hawk', size: 1.5 })],
  }),
  S('tp_jetstream', 'Jetstream', 'quick', 'common', {
    arch: 'tempest', text: 'Choose 1 Tempest unit you control: it gains 800 ATK and Swift until the end of the turn. Then draw 1 card.',
    fx: [cast(function* (c) { if (live(c, c.target)) yield* c.buff(c.target, 800, 0, { kw: ['swift'] }); yield* c.draw(1); }, { target: myUnit({ filter: { arch: 'tempest' } }) })],
    art: ['icon', { i: 'tornado', c: 0x9fe3ff, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  T('tp_galeforce', 'Galeforce', 'normal', 'rare', {
    arch: 'tempest', text: 'When an opponent\'s unit declares an attack: return it to the hand.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.bounce(a); }, ATTACK)],
    art: ['icon', { i: 'cloud', c: 0xffffff, c2: 0x2f5fa8, a: 0x9fe3ff }],
  }),
  B('tp_tempestdragon', 'Tempest Dragon', 'volt', 'Bird', 7, 2600, 4500, 'epic', [{ kin: 'Bird' }, { kin: 'Bird' }], '2 Birds', {
    arch: 'tempest', kw: ['swift'], text: 'Bond: 2 Birds.\nSwift.\nArrive: Return 1 card your opponent controls to the hand.',
    fx: [arrive(function* (c) { if (live(c, c.target)) yield* c.bounce(c.target); }, { target: oppField() })],
    art: ['bird', pal('volt', { c: 0x2f5fa8, c2: 0x9fe3ff, kind: 'hawk', size: 1.3 })],
  }),

  // ================================================================ NEBULA
  U('nb_voidling', 'Voidling', 'aether', 'Elemental', 2, 800, 1500, 'common', {
    arch: 'nebula', text: 'Arrive: Banish 1 card from your opponent\'s grave.',
    fx: [arrive(function* (c) { if (c.target != null) yield* c.banish(c.target); }, { target: { side: 'opp', zone: 'grave', ai: 'best' }, cond: (c) => c.grave(c.opp).length > 0 })],
    art: ['orb', pal('aether', { c: 0x2a1048, c2: 0xff86dd, kind: 'spark', size: 0.5 })],
  }),
  U('nb_stargatekeeper', 'Stargate Keeper', 'aether', 'Construct', 4, 1500, 3500, 'rare', {
    arch: 'nebula', text: 'Gains 100 ATK for each banished card (both players).',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 100 * banishedCount(s) } : null))],
    art: ['tower', pal('aether', { c: 0x2a1048, c2: 0x9ff7ff, size: 1.0 })],
  }),
  U('nb_cosmara', 'Cosmara, Void Queen', 'aether', 'Aberration', 8, 2900, 6000, 'legendary', {
    arch: 'nebula', limit: 1, text: 'Arrive: Banish 1 card your opponent controls.\nGains 100 ATK for each banished card (both players).',
    fx: [
      arrive(function* (c) { if (live(c, c.target)) yield* c.banish(c.target); }, { target: oppField() }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 100 * banishedCount(s) } : null)),
    ],
    art: ['spirit', pal('aether', { c: 0x2a1048, c2: 0xff86dd, storm: true, size: 1.4 })],
  }),
  S('nb_eventhorizon', 'Event Horizon', 'normal', 'common', {
    arch: 'nebula', text: 'Banish up to 3 cards from your opponent\'s grave, then draw 1 card.',
    fx: [cast(function* (c) { yield* c.banish(c.targets); yield* c.draw(1); }, { target: { side: 'opp', zone: 'grave', count: 3, min: 1, ai: 'best' } })],
    art: ['icon', { i: 'portal', c: 0xff86dd, c2: 0x2a1048, a: 0xffffff }],
  }),
  T('nb_collapsar', 'Collapsar', 'normal', 'rare', {
    arch: 'nebula', text: 'When your opponent summons a Tier 4 or lower unit: banish it.',
    fx: [cast(function* (c) { const u = summoned(c); if (live(c, u)) yield* c.banish(u); }, { when: 'summon', cond: (c) => live(c, summoned(c)) && (c.d(summoned(c)).tier || 0) <= 4 })],
    art: ['icon', { i: 'orbit', c: 0x2a1048, c2: 0xff86dd, a: 0xffffff }],
  }),
  M('nb_spiralgalaxy', 'Spiral Galaxy', 'aether', 'Aberration', 7, 2600, 5500, 'epic', { min: 2, some: (d) => d.arch === 'nebula' }, {
    arch: 'nebula', text: 'Stack: 2 or more units, including a Nebula unit, with Tiers totalling 7.\nArrive: Banish up to 2 cards from either player\'s grave; this card gains 300 ATK for each until the end of the turn.',
    fx: [arrive(function* (c) { const n = c.targets.length; yield* c.banish(c.targets); if (n) yield* c.buff(c.uid, 300 * n, 0); }, { target: { side: 'any', zone: 'grave', count: 2, min: 1, ai: 'best' } })],
    art: ['orb', pal('aether', { c: 0xff86dd, c2: 0x2a1048, size: 1.2 })],
  }),

  // ================================================================ MIRAGE
  U('mg_glimmer', 'Glimmer Wisp', 'aether', 'Spirit', 2, 700, 1000, 'common', {
    arch: 'mirage', text: 'Flash: When your opponent summons a unit: it loses 800 ATK until the end of the turn.',
    fx: [flash('summon', function* (c) { const u = summoned(c); if (live(c, u)) yield* c.buff(u, -800, 0); }, { cond: (c) => live(c, summoned(c)) })],
    art: ['spirit', pal('aether', { c: 0xffe0ff, c2: 0x9ff7ff, size: 0.55 })],
  }),
  U('mg_phantasm', 'Phantasm Duelist', 'aether', 'Spirit', 4, 1600, 2500, 'rare', {
    arch: 'mirage', text: 'Ambush: When an opponent\'s unit declares an attack: summon this card from your hand and negate the attack.',
    fx: [ambush('attack', function* (c) { if (yield* c.summon(c.uid)) c.negateAttack(); }, { cond: canSelf })],
    art: ['knight', pal('aether', { c: 0xffe0ff, c2: 0x6a3f9a, weapon: 'sword', helm: 'hood' })],
  }),
  U('mg_illusoria', 'Illusoria, Grand Mirage', 'aether', 'Fairy', 8, 2700, 6000, 'legendary', {
    arch: 'mirage', limit: 1, text: 'Ambush: When your opponent summons a unit: summon this card from your hand (no offerings), then return that unit to the hand. Once per turn by name.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if ((yield* c.summon(c.uid)) && live(c, u)) yield* c.bounce(u); }, { nameOnce: true, cond: canSelf, aiValue: bounceWaste })],
    art: ['knight', pal('aether', { c: 0xffe0ff, c2: 0xff86dd, helm: 'crown', wings: true, size: 1.4 })],
  }),
  S('mg_misdirection', 'Misdirection', 'normal', 'common', {
    arch: 'mirage', text: 'Add 1 Mirage unit with a Flash or Ambush effect from your deck to your hand.',
    fx: [cast(function* (c) { yield* c.search(UF('mirage', { fn: (s, u, card, d) => d.fx.some((e) => e.kind === 'flash' || e.kind === 'ambush') })); }, {
      cond: (c) => c.deck(c.me, UF('mirage', { fn: (s, u, card, d) => d.fx.some((e) => e.kind === 'flash' || e.kind === 'ambush') })).length > 0,
    })],
    art: ['icon', { i: 'mask', c: 0xffe0ff, c2: 0x6a3f9a, a: 0xffffff }],
  }),
  T('mg_falsefloor', 'False Floor', 'normal', 'rare', {
    arch: 'mirage', text: 'When an opponent\'s unit declares an attack, if you have a Mirage card in your hand: destroy the attacker.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); }, { when: 'attack', cond: (c) => live(c, attacker(c)) && c.hand(c.me, { arch: 'mirage' }).length > 0 })],
    art: ['icon', { i: 'trapdoor', c: 0x6a3f9a, c2: 0x1a1020, a: 0xffe0ff }],
  }),
  B('mg_mirrorlord', 'Mirror Lord', 'aether', 'Mage', 7, 2500, 5000, 'epic', [{ arch: 'mirage' }, { kin: 'Spirit' }], '1 Mirage unit + 1 Spirit', {
    arch: 'mirage', text: 'Bond: 1 Mirage unit + 1 Spirit.\nArrive: Add 1 Mirage card from your grave to your hand.',
    fx: [arrive(function* (c) { yield* c.recover({ arch: 'mirage' }); }, { cond: (c) => c.grave(c.me, { arch: 'mirage' }).length > 0 })],
    art: ['mage', pal('aether', { c: 0x6a3f9a, c2: 0xffe0ff, hat: 'crown', staff: true, size: 1.3 })],
  }),

  // ================================================================ MOTHKIN
  U('mk_silkling', 'Silkling', 'grove', 'Insect', 1, 300, 1000, 'common', {
    arch: 'mothkin', text: 'Arrive: Add 1 Mothkin unit that can Ascend from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search(UF('mothkin', { fn: (s, u, card, d) => !!d.ascend })); }, { nameOnce: true, cond: (c) => c.deck(c.me, UF('mothkin', { fn: (s, u, card, d) => !!d.ascend })).length > 0 })],
    art: ['insect', pal('grove', { c: 0xffffff, c2: 0x9a8a6a, size: 0.45 })],
  }),
  U('mk_chrysalis', 'Gilded Chrysalis', 'grove', 'Insect', 4, 800, 6000, 'rare', {
    arch: 'mothkin', kw: ['guard'], ascend: { arch: 'mothkin', maxTier: 3 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 3 or lower.\nGuard.\nAt the start of your turn: summon 1 Tier 2 or lower Mothkin unit from your deck.',
    fx: [atStart(function* (c) { yield* c.summonFrom('deck', UF('mothkin', { maxTier: 2 })); }, { cond: (c) => c.canSummonFrom('deck', UF('mothkin', { maxTier: 2 })) })],
    art: ['insect', pal('grove', { c: 0xd9a03c, c2: 0x6e4a28, size: 0.8 })],
  }),
  U('mk_lumina', 'Moth Empress Lumina', 'grove', 'Insect', 8, 2900, 6000, 'legendary', {
    arch: 'mothkin', limit: 1, ascend: { arch: 'mothkin', minTier: 5 },
    text: 'Ascend: from a face-up Mothkin unit with Tier 5 or higher.\nArrive: Destroy every unit your opponent controls with less ATK than this card.',
    fx: [arrive(function* (c) { yield* c.destroy(c.units(c.opp).filter((u) => c.atk(u) < c.atk(c.uid))); }, { cond: (c) => c.units(c.opp).some((u) => c.atk(u) < c.atk(c.uid)) })],
    art: ['insect', pal('grove', { c: 0xeefaff, c2: 0xffd23c, size: 1.4 })],
  }),
  S('mk_pupate', 'Pupate', 'quick', 'common', {
    arch: 'mothkin', text: 'Ascend Summon 1 Mothkin unit from your deck.',
    fx: [cast(function* (c) {
      const opts = c.deck(c.me, UF('mothkin')).filter((u) => c.d(u).ascend && c.canAscend(u));
      const [u] = yield* c.choose(opts, { kind: 'summon', ai: 'best', prompt: 'Ascend Summon a Mothkin unit from your deck' });
      if (u != null) yield* c.ascend(u);
    }, { cond: (c) => c.deck(c.me, UF('mothkin')).some((u) => c.d(u).ascend && c.canAscend(u)) })],
    art: ['icon', { i: 'cocoon', c: 0xd9a03c, c2: 0x2e4a1f, a: 0xffffff }],
  }),
  T('mk_stingerswarm', 'Stinger Swarm', 'normal', 'rare', {
    arch: 'mothkin', text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Grub token.',
    fx: [cast(function* (c) { c.negateAttack(); if (c.free(c.me) > 0) yield* c.token('tok_grub', 1); }, ATTACK)],
    art: ['icon', { i: 'bug', c: 0xd9a03c, c2: 0x2e4a1f, a: 0xff4f6a }],
  }),
  M('mk_hivequeen', 'Hive Queen', 'grove', 'Insect', 6, 2200, 5000, 'epic', { min: 2, each: (d) => d.kin === 'Insect' }, {
    arch: 'mothkin', text: 'Stack: 2 or more Insects with Tiers totalling 6.\nArrive: Summon 2 Grub tokens.',
    fx: [arrive(function* (c) { yield* c.token('tok_grub', Math.min(2, c.free(c.me))); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['insect', pal('grove', { c: 0x6e4a28, c2: 0xffd23c, size: 1.2 })],
  }),

  // ================================================================ VESPER
  U('vs_nightling', 'Nightling', 'umbra', 'Bat', 2, 900, 1000, 'common', {
    arch: 'vesper', kw: ['drain'], text: 'Drain.\nArrive: Pay 500 LP; add 1 Vesper card from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.payLp(500); yield* c.search({ arch: 'vesper' }); }, { nameOnce: true, cond: (c) => c.lp(c.me) > 500 && c.deck(c.me, { arch: 'vesper' }).length > 0 })],
    art: ['bat', pal('umbra', { c: 0x3b2d5a, c2: 0xff4f6a, size: 0.6 })],
  }),
  U('vs_bloodknight', 'Blood Knight', 'umbra', 'Warrior', 4, 1900, 3000, 'rare', {
    arch: 'vesper', kw: ['drain'], text: 'Drain.\nAct (once per turn): Pay 1000 LP: this card gains 1000 ATK until the end of the turn.',
    fx: [act(function* (c) { yield* c.payLp(1000); yield* c.buff(c.uid, 1000, 0); }, { once: true, cond: (c) => c.lp(c.me) > 1000 })],
    art: ['knight', pal('umbra', { c: 0x9a2a3a, c2: 0x15101f, weapon: 'sword', helm: 'horned' })],
  }),
  U('vs_nosferia', 'Nosferia, Blood Queen', 'umbra', 'Fiend', 8, 3000, 6000, 'legendary', {
    arch: 'vesper', limit: 1, kw: ['drain'], text: 'Drain.\nAt the end of your turn: if you have more LP than your opponent, deal 800 damage to them.',
    fx: [atEnd(function* (c) { yield* c.damage(c.opp, 800); }, { cond: (c) => c.lp(c.me) > c.lp(c.opp) })],
    art: ['mage', pal('umbra', { c: 0x15101f, c2: 0xff4f6a, hat: 'crown', size: 1.4 })],
  }),
  S('vs_bloodrite', 'Blood Rite', 'quick', 'common', {
    arch: 'vesper', text: 'Pay 1000 LP: draw 2 cards.',
    fx: [cast(function* (c) { yield* c.payLp(1000); yield* c.draw(2); }, { cond: (c) => c.lp(c.me) > 1000 })],
    art: ['icon', { i: 'goblet', c: 0xff4f6a, c2: 0x15101f, a: 0xffe066 }],
  }),
  T('vs_crimsonveil', 'Crimson Veil', 'normal', 'rare', {
    arch: 'vesper', text: 'When an opponent\'s unit declares an attack: negate the attack and gain LP equal to its ATK.',
    fx: [cast(function* (c) { const a = attacker(c); const n = live(c, a) ? c.atk(a) : 0; c.negateAttack(); if (n > 0) yield* c.heal(c.me, n); }, ATTACK)],
    art: ['icon', { i: 'curtain', c: 0x9a2a3a, c2: 0x15101f, a: 0xff4f6a }],
  }),
  B('vs_bloodlord', 'Crimson Bloodlord', 'umbra', 'Fiend', 7, 2700, 5000, 'epic', [{ arch: 'vesper' }, { arch: 'vesper' }], '2 Vesper units', {
    arch: 'vesper', kw: ['drain'], text: 'Bond: 2 Vesper units.\nDrain.\nAct (once per turn): Pay 1000 LP: destroy 1 unit your opponent controls.',
    fx: [act(function* (c) { yield* c.payLp(1000); if (live(c, c.target)) yield* c.destroy(c.target); }, { once: true, target: oppUnit(), cond: (c) => c.lp(c.me) > 1000 })],
    art: ['imp', pal('umbra', { c: 0x9a2a3a, c2: 0x15101f, wings: true, horns: true, size: 1.3 })],
  }),

  // ================================================================ GEARWRIGHT
  U('gw_pinion', 'Pinion', 'stone', 'Machine', 1, 300, 1000, 'common', {
    arch: 'gear', text: 'Arrive: Summon 1 Cog token.',
    fx: [arrive(function* (c) { yield* c.token('tok_cog', 1); }, { cond: (c) => c.free(c.me) > 0 })],
    art: ['bot', pal('stone', { c: 0xd9a03c, c2: 0x6e4a28, type: 'drone', size: 0.45 })],
  }),
  U('gw_mainspring', 'Mainspring Knight', 'stone', 'Machine', 4, 1700, 3500, 'rare', {
    arch: 'gear', text: 'Arrive: Add 1 Gearwright Spell or Trap from your deck to your hand. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.search({ arch: 'gear', fn: (s, u, card, d) => d.kind !== 'unit' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'gear', fn: (s, u, card, d) => d.kind !== 'unit' }).length > 0 })],
    art: ['knight', pal('stone', { c: 0xd9a03c, c2: 0x6e4a28, weapon: 'hammer', helm: 'visor' })],
  }),
  U('gw_colossus', 'Clockwork Colossus', 'stone', 'Machine', 8, 2900, 7500, 'legendary', {
    arch: 'gear', limit: 1, text: 'Arrive: Summon up to 2 Cog tokens.\nGains 300 ATK for each other Machine you control.',
    fx: [
      arrive(function* (c) { yield* c.token('tok_cog', Math.min(2, c.free(c.me))); }, { cond: (c) => c.free(c.me) > 0 }),
      aura((s, src, t) => (t.uid === src.uid && unitUp(t) ? { atk: 300 * Object.values(s.cards).filter((x) => x.zone === 'unit' && x.side === src.side && x.uid !== src.uid && CARDS[x.id].kin === 'Machine').length } : null)),
    ],
    art: ['bot', pal('stone', { c: 0xd9a03c, c2: 0x6e4a28, type: 'mech', size: 1.5 })],
  }),
  S('gw_rewind', 'Rewind the Clock', 'quick', 'common', {
    arch: 'gear', text: 'Summon 1 Gearwright unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('gear')); }, { cond: (c) => c.canSummonFrom('grave', UF('gear')) })],
    art: ['icon', { i: 'gear', c: 0xd9a03c, c2: 0x2e1f14, a: 0x7cf0ff }],
  }),
  T('gw_cogtrap', 'Cog Trap', 'normal', 'rare', {
    arch: 'gear', text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Cog token.',
    fx: [cast(function* (c) { c.negateAttack(); if (c.free(c.me) > 0) yield* c.token('tok_cog', 1); }, ATTACK)],
    art: ['icon', { i: 'wrench', c: 0xd9a03c, c2: 0x3b4252, a: 0xffffff }],
  }),
  B('gw_titanframe', 'Titan Frame', 'stone', 'Machine', 9, 3200, 8000, 'epic', [{ kin: 'Machine' }, { kin: 'Machine' }, { kin: 'Machine' }], '3 Machines', {
    arch: 'gear', kw: ['ward'], text: 'Bond: 3 Machines.\nWard.\nArrive: Destroy up to 2 cards your opponent controls.',
    fx: [arrive(function* (c) { yield* c.destroy(c.targets.filter((u) => live(c, u))); }, { target: oppField({ count: 2, min: 1 }) })],
    art: ['bot', pal('stone', { c: 0x6e4a28, c2: 0xd9a03c, type: 'mech', size: 1.6 })],
  }),

  // ================================================================ WARBAND
  U('wb_scout', 'Warband Scout', 'ember', 'Warrior', 1, 400, 1000, 'common', {
    arch: 'warband', text: 'Arrive: Summon 1 Tier 2 Warband unit from your deck. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('warband', { minTier: 2, maxTier: 2 })); }, { nameOnce: true, cond: (c) => c.canSummonFrom('deck', UF('warband', { minTier: 2, maxTier: 2 })) })],
    art: ['imp', pal('ember', { c: 0x6a8a3a, c2: 0x6e4a28, size: 0.5 })],
  }),
  U('wb_berserker', 'Warband Berserker', 'ember', 'Warrior', 4, 2000, 2500, 'rare', {
    arch: 'warband', text: 'While you control 3 or more Warband units, this card has Twin.',
    fx: [aura((s, src, t) => (t.uid === src.uid && unitUp(t) && Object.values(s.cards).filter((x) => x.zone === 'unit' && x.side === src.side && CARDS[x.id].arch === 'warband').length >= 3 ? { kw: ['twin'] } : null))],
    art: ['imp', pal('ember', { c: 0x6a8a3a, c2: 0x9a2a3a, horns: true, size: 0.9 })],
  }),
  U('wb_grukk', 'Grukk, Warband Overking', 'ember', 'Warrior', 8, 3000, 6000, 'legendary', {
    arch: 'warband', limit: 1, text: 'Arrive: Summon up to 2 Tier 3 or lower Warband units from your deck.\nYour other Warband units gain 300 ATK.',
    fx: [
      arrive(function* (c) { yield* c.summonFrom('deck', UF('warband', { maxTier: 3 }), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('deck', UF('warband', { maxTier: 3 })) }),
      aura((s, src, t) => (mineUp(src, t) && t.uid !== src.uid && isArch(t, 'warband') ? { atk: 300 } : null)),
    ],
    art: ['imp', pal('ember', { c: 0x4a6a2a, c2: 0xd9a03c, crown: true, horns: true, size: 1.5 })],
  }),
  S('wb_muster', 'Muster the Horde', 'normal', 'common', {
    arch: 'warband', text: 'Summon 1 Tier 3 or lower Warband unit from your deck. Then, if you control 3 or more units, draw 1 card.',
    fx: [cast(function* (c) { yield* c.summonFrom('deck', UF('warband', { maxTier: 3 })); if (c.units(c.me).length >= 3) yield* c.draw(1); }, { cond: (c) => c.canSummonFrom('deck', UF('warband', { maxTier: 3 })) })],
    art: ['icon', { i: 'horn', c: 0xd9a03c, c2: 0x3a201c, a: 0xffe066 }],
  }),
  T('wb_ambushline', 'Ambush Line', 'normal', 'rare', {
    arch: 'warband', text: 'When an opponent\'s unit declares an attack: negate the attack, then summon 1 Tier 4 or lower Warband unit from your deck.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.summonFrom('deck', UF('warband', { maxTier: 4 })); }, ATTACK)],
    art: ['icon', { i: 'banner', c: 0x6a8a3a, c2: 0x3a201c, a: 0xff7a2c }],
  }),
  M('wb_warmachine', 'Goblin War Machine', 'ember', 'Machine', 7, 2600, 6000, 'epic', { min: 2, some: (d) => d.arch === 'warband' }, {
    arch: 'warband', kw: ['pierce'], text: 'Stack: 2 or more units, including a Warband unit, with Tiers totalling 7.\nPierce.\nArrive: Summon 1 Tier 3 or lower Warband unit from your deck.',
    fx: [arrive(function* (c) { yield* c.summonFrom('deck', UF('warband', { maxTier: 3 })); }, { cond: (c) => c.canSummonFrom('deck', UF('warband', { maxTier: 3 })) })],
    art: ['bot', pal('ember', { c: 0x6e4a28, c2: 0x6a8a3a, type: 'walker', size: 1.3 })],
  }),

  // ================================================================ CORSAIR
  U('cs_lookout', 'Crow\'s Nest Lookout', 'tide', 'Bird', 2, 800, 1000, 'common', {
    arch: 'corsair', text: 'Arrive: Draw 1 card, then discard 1 card. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.draw(1); yield* c.discard(c.me, 1); }, { nameOnce: true })],
    art: ['bird', pal('tide', { c: 0x2b2f3a, c2: 0xd9a03c, size: 0.55 })],
  }),
  U('cs_cutlass', 'Cutlass Duelist', 'tide', 'Warrior', 4, 1800, 2500, 'rare', {
    arch: 'corsair', text: 'When this card is discarded from your hand: deal 600 damage to your opponent.',
    fx: [buried(function* (c) { yield* c.damage(c.opp, 600); }, { cond: (c) => c.extra.from === 'hand' })],
    art: ['knight', pal('tide', { c: 0x9a2a3a, c2: 0xd9a03c, weapon: 'sword', helm: 'hat' })],
  }),
  U('cs_morrow', 'Dread Captain Morrow', 'tide', 'Warrior', 8, 3000, 6000, 'legendary', {
    arch: 'corsair', limit: 1, text: 'Ambush: When your opponent summons a unit: summon this card from your hand (no offerings), then destroy that unit.',
    fx: [ambush('summon', function* (c) { const u = summoned(c); if ((yield* c.summon(c.uid)) && live(c, u)) yield* c.destroy(u); }, { cond: canSelf })],
    art: ['knight', pal('tide', { c: 0x15101f, c2: 0xd9a03c, weapon: 'sword', helm: 'hat', cape: 0x9a2a3a, size: 1.45 })],
  }),
  S('cs_buriedtreasure', 'Buried Treasure', 'normal', 'common', {
    arch: 'corsair', text: 'Discard 1 card; draw 2 cards.',
    fx: [cast(function* (c) { yield* c.discard(c.me, 1); yield* c.draw(2); }, { cond: (c) => c.hand(c.me).filter((u) => u !== c.uid).length > 0 })],
    art: ['icon', { i: 'chest', c: 0xd9a03c, c2: 0x6e4a28, a: 0xffe066 }],
  }),
  T('cs_cannonade', 'Cannonade', 'normal', 'rare', {
    arch: 'corsair', text: 'When an opponent\'s unit declares an attack: destroy the attacker, then deal 300 damage to your opponent for each Corsair unit you control.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.destroy(a); const n = archUnits(c, 'corsair').length; if (n) yield* c.damage(c.opp, 300 * n); }, ATTACK)],
    art: ['icon', { i: 'cannon', c: 0x3b4252, c2: 0x9a2a3a, a: 0xffe066 }],
  }),
  B('cs_ghostgalleon', 'Ghost Galleon', 'tide', 'Machine', 7, 2600, 6000, 'epic', [{ arch: 'corsair' }, { arch: 'corsair' }], '2 Corsair units', {
    arch: 'corsair', text: 'Bond: 2 Corsair units.\nArrive: Your opponent discards 1 card.',
    fx: [arrive(function* (c) { yield* c.discard(c.opp, 1); }, { cond: (c) => c.hand(c.opp).length > 0 })],
    art: ['icon', { i: 'anchor', c: 0x9fe3ff, c2: 0x1a1f38, a: 0xffffff }],
  }),

  // ================================================================ RELIQUARY
  U('rl_bonechoir', 'Bone Choir', 'lumen', 'Fairy', 2, 700, 1500, 'common', {
    arch: 'relic', text: 'When this card is sent to the grave from your deck: draw 1 card. Once per turn by name.',
    fx: [buried(function* (c) { yield* c.draw(1); }, { nameOnce: true, cond: (c) => c.extra.from === 'deck' })],
    art: ['spirit', pal('lumen', { c: 0xffffff, c2: 0xffe066, size: 0.55 })],
  }),
  U('rl_templeguard', 'Temple Guard', 'lumen', 'Warrior', 4, 1700, 3500, 'rare', {
    arch: 'relic', text: 'Arrive: Send 1 Reliquary card from your deck to the grave. Once per turn by name.',
    fx: [arrive(function* (c) { yield* c.bury({ arch: 'relic' }); }, { nameOnce: true, cond: (c) => c.deck(c.me, { arch: 'relic' }).length > 0 })],
    art: ['knight', pal('lumen', { weapon: 'spear', helm: 'plume' })],
  }),
  U('rl_valerie', 'Archsaint Valerie', 'lumen', 'Fairy', 8, 2800, 6500, 'legendary', {
    arch: 'relic', limit: 1, text: 'Arrive: Summon up to 2 Reliquary units from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('relic'), { count: 2, min: 1 }); }, { cond: (c) => c.canSummonFrom('grave', UF('relic')) })],
    art: ['knight', pal('lumen', { c: 0xffffff, c2: 0xffe066, helm: 'crown', wings: true, size: 1.45 })],
  }),
  S('rl_resurrection', 'Resurrection', 'quick', 'rare', {
    arch: 'relic', text: 'Summon 1 Reliquary unit from your grave.',
    fx: [cast(function* (c) { yield* c.summonFrom('grave', UF('relic')); }, { cond: (c) => c.canSummonFrom('grave', UF('relic')) })],
    art: ['icon', { i: 'reliquary', c: 0xffe066, c2: 0x6e4a28, a: 0xffffff }],
  }),
  T('rl_martyrdom', 'Martyrdom', 'normal', 'common', {
    arch: 'relic', text: 'When an opponent\'s unit declares an attack: negate the attack, then send 1 Reliquary card from your deck to the grave.',
    fx: [cast(function* (c) { c.negateAttack(); yield* c.bury({ arch: 'relic' }); }, ATTACK)],
    art: ['icon', { i: 'candle', c: 0xffe066, c2: 0x2e1f14, a: 0xffffff }],
  }),
  M('rl_sanctumguard', 'Sanctum Guardian', 'lumen', 'Fairy', 6, 2200, 5500, 'epic', { min: 2, some: (d) => d.arch === 'relic' }, {
    arch: 'relic', text: 'Stack: 2 or more units, including a Reliquary unit, with Tiers totalling 6.\nArrive: Summon 1 Tier 4 or lower Reliquary unit from your grave.',
    fx: [arrive(function* (c) { yield* c.summonFrom('grave', UF('relic', { maxTier: 4 })); }, { cond: (c) => c.canSummonFrom('grave', UF('relic', { maxTier: 4 })) })],
    art: ['knight', pal('lumen', { c: 0xffe066, c2: 0xffffff, helm: 'crown', size: 1.2 })],
  }),

  // ================================================================ BLINK
  U('bl_flicker', 'Flicker Bot', 'volt', 'Machine', 2, 800, 1500, 'common', {
    arch: 'blink', text: 'When this card is banished: it returns to your field at the end of the turn.\nArrive: If this card was summoned from the banished zone, draw 1 card.',
    fx: [
      vanish(function* (c) { c.returnLater(c.uid); }, { cond: (c) => !c.phasedOut(c.uid) }),
      arrive(function* (c) { yield* c.draw(1); }, { cond: (c) => c.from(c.uid) === 'banished' }),
    ],
    art: ['bot', pal('volt', { c: 0x9ff7ff, c2: 0x2f5fa8, type: 'drone', size: 0.55 })],
  }),
  U('bl_phasewarden', 'Phase Warden', 'volt', 'Machine', 4, 1600, 3000, 'rare', {
    arch: 'blink', text: 'Act (once per turn): Phase out 1 unit (either player\'s).',
    fx: [act(function* (c) { if (live(c, c.target)) yield* c.phaseOut(c.target); }, { once: true, target: { side: 'any', zone: 'unit', ai: 'high' } })],
    art: ['bot', pal('volt', { c: 0x2f5fa8, c2: 0x9ff7ff, type: 'walker' })],
  }),
  U('bl_omegacore', 'Omega Blink Core', 'volt', 'Machine', 8, 2900, 6000, 'legendary', {
    arch: 'blink', limit: 1, text: 'Arrive: Phase out every unit your opponent controls.',
    fx: [arrive(function* (c) { yield* c.phaseOut(c.units(c.opp)); }, { cond: (c) => c.units(c.opp).length > 0 })],
    art: ['bot', pal('volt', { c: 0x1a1f30, c2: 0x9ff7ff, type: 'mech', size: 1.5 })],
  }),
  S('bl_teleport', 'Emergency Teleport', 'quick', 'common', {
    arch: 'blink', text: 'Phase out 1 unit you control, then draw 1 card.',
    fx: [cast(function* (c) { if (live(c, c.target)) { yield* c.phaseOut(c.target); yield* c.draw(1); } }, { target: myUnit() })],
    art: ['icon', { i: 'portal', c: 0x9ff7ff, c2: 0x2f5fa8, a: 0xffffff }],
  }),
  T('bl_blinkrift', 'Blink Rift', 'normal', 'rare', {
    arch: 'blink', text: 'When an opponent\'s unit declares an attack: phase it out.',
    fx: [cast(function* (c) { const a = attacker(c); if (live(c, a)) yield* c.phaseOut(a); }, ATTACK)],
    art: ['icon', { i: 'loop', c: 0x9ff7ff, c2: 0x1a1f30, a: 0xffffff }],
  }),
  B('bl_quantum', 'Quantum Paradox Engine', 'volt', 'Machine', 7, 2600, 5000, 'epic', [{ arch: 'blink' }, { arch: 'blink' }], '2 Blink units', {
    arch: 'blink', text: 'Bond: 2 Blink units.\nArrive: Summon 1 Blink unit from your banished cards.',
    fx: [arrive(function* (c) { yield* c.summonFrom('banished', UF('blink')); }, { cond: (c) => c.canSummonFrom('banished', UF('blink')) })],
    art: ['bot', pal('volt', { c: 0x9ff7ff, c2: 0x6a3f9a, type: 'mech', size: 1.3 })],
  }),
];

export const LEGACY_SET = LIST.map((c) => ({ set: 'legacy', ...c }));
// Extra deck slots for the Legacy starters: [arch, [[id, n]]] (swapped in for generic cards).
export const LEGACY_ADDS = {
  cinder: ['e_cinderling', 'e_pyrehorn', 'e_kindle', 'e_flareback'], reef: ['t_ottershell', 't_tidecaller', 't_risingtide', 't_backwash'],
  moss: ['g_sproutling', 'g_mossstag', 'g_harvest', 'g_rootsnare'], brick: ['s_gravelpup', 's_bulwarkmason', 's_reinforce', 's_rockslide'],
  halo: ['l_armorer', 'l_vanguard', 'l_sunsteel', 'l_judgment'], hex: ['u_ghoulkin', 'u_soulbinder', 'u_witheringcurse', 'u_fromshadow'],
  rime: ['r_frostpup', 'r_glacierhunter', 'r_hailstorm', 'r_permafrost'], shard: ['sh_glint', 'sh_prismguard', 'sh_facetcut', 'sh_shatterback'],
  dynamo: ['dy_sparkplug', 'dy_arcwelder', 'dy_chargeup', 'dy_groundrod'], tempest: ['tp_gustling', 'tp_stormcaller', 'tp_jetstream', 'tp_galeforce'],
  nebula: ['nb_voidling', 'nb_stargatekeeper', 'nb_eventhorizon', 'nb_collapsar'], mirage: ['mg_glimmer', 'mg_phantasm', 'mg_misdirection', 'mg_falsefloor'],
  mothkin: ['mk_silkling', 'mk_chrysalis', 'mk_pupate', 'mk_stingerswarm'], vesper: ['vs_nightling', 'vs_bloodknight', 'vs_bloodrite', 'vs_crimsonveil'],
  gear: ['gw_pinion', 'gw_mainspring', 'gw_rewind', 'gw_cogtrap'], warband: ['wb_scout', 'wb_berserker', 'wb_muster', 'wb_ambushline'],
  corsair: ['cs_lookout', 'cs_cutlass', 'cs_buriedtreasure', 'cs_cannonade'], relic: ['rl_bonechoir', 'rl_templeguard', 'rl_resurrection', 'rl_martyrdom'],
  blink: ['bl_flicker', 'bl_phasewarden', 'bl_teleport', 'bl_blinkrift'],
};
// The bosses and Forge units, for the champion lists.
export const LEGACY_BOSSES = {
  cinder: ['e_infernax', 'e_hearthwyrm'], reef: ['t_maelor', 't_coralbastion'], moss: ['g_verdantia', 'g_ancientoak'], brick: ['s_granitemonarch', 's_bastionlord'],
  halo: ['l_aurelia', 'l_twinblade'], hex: ['u_maldrex', 'u_hexbeast'], rime: ['r_borealis', 'r_glacialtitan'], shard: ['sh_diamondia', 'sh_geodeking'],
  dynamo: ['dy_overvolt', 'dy_stormcore'], tempest: ['tp_skyreaver', 'tp_tempestdragon'], nebula: ['nb_cosmara', 'nb_spiralgalaxy'], mirage: ['mg_illusoria', 'mg_mirrorlord'],
  mothkin: ['mk_lumina', 'mk_hivequeen'], vesper: ['vs_nosferia', 'vs_bloodlord'], gear: ['gw_colossus', 'gw_titanframe'], warband: ['wb_grukk', 'wb_warmachine'],
  corsair: ['cs_morrow', 'cs_ghostgalleon'], relic: ['rl_valerie', 'rl_sanctumguard'], blink: ['bl_omegacore', 'bl_quantum'],
};
