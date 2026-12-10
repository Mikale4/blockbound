// Shorthands for writing cards. Every set file builds its cards with these.
import { CARDS, offeringsFor } from '../engine/core.js';

// ------------------------------------------------------------------ palettes
export const PAL = {
  ember: { c: 0xd8432f, c2: 0x8c2a1f, c3: 0xffb259, a: 0xffe066 },
  tide: { c: 0x2f7fd8, c2: 0x1d4f8c, c3: 0x9fe3ff, a: 0x7ffcff },
  grove: { c: 0x4f9a3e, c2: 0x2f6a2a, c3: 0xc8e07a, a: 0xffd23c },
  stone: { c: 0x8f958c, c2: 0x5f645e, c3: 0xc9c3b5, a: 0x7cf0ff },
  lumen: { c: 0xe9e4d4, c2: 0xd9a03c, c3: 0xfff6e0, a: 0x8ff3ff },
  umbra: { c: 0x5a3d8f, c2: 0x2e1f4a, c3: 0xb9a7ff, a: 0xff4fd8 },
  frost: { c: 0xcff4ff, c2: 0x5fa8cf, c3: 0xffffff, a: 0x7fe9ff },
  volt: { c: 0xd8ff3a, c2: 0x3b4a1a, c3: 0xf6ffc0, a: 0x7cf0ff },
  aether: { c: 0xff7ad9, c2: 0x3a1f5f, c3: 0xffd6f4, a: 0x9ff7ff },
};
export const pal = (el, o = {}) => ({ ...PAL[el], ...o });

// ------------------------------------------------------------------ effects
export const arrive = (run, o = {}) => ({ kind: 'arrive', run, ...o });
export const fall = (run, o = {}) => ({ kind: 'fall', run, ...o });
export const flip = (run, o = {}) => ({ kind: 'flip', run, ...o });
export const hit = (run, o = {}) => ({ kind: 'hit', run, ...o });
export const kill = (run, o = {}) => ({ kind: 'kill', run, ...o });
export const act = (run, o = {}) => ({ kind: 'act', run, ...o });
export const cast = (run, o = {}) => ({ kind: 'cast', run, ...o });
export const aura = (fn) => ({ kind: 'aura', aura: fn });
export const atStart = (run, o = {}) => ({ kind: 'turnStart', run, ...o });
export const atEnd = (run, o = {}) => ({ kind: 'turnEnd', run, ...o });
// Watches other cards: on 'summon' or 'fall'.
export const watch = (on, run, o = {}) => ({ kind: 'when', on, run, ...o });
// Flash: used from the hand in answer to the opponent (the card is discarded to use it).
export const flash = (when, run, o = {}) => ({ kind: 'flash', when, run, ...o });
// Ambush: used from the hand in answer to the opponent; the card stays in the hand (it usually summons itself).
export const ambush = (when, run, o = {}) => ({ kind: 'ambush', when, run, ...o });
// Main-phase effects used from the hand, from the grave (Echo) and while banished (Beyond).
export const handAct = (run, o = {}) => ({ kind: 'handAct', run, ...o });
export const echo = (run, o = {}) => ({ kind: 'echo', run, ...o });
export const beyond = (run, o = {}) => ({ kind: 'beyond', run, ...o });
// When this card is banished (from anywhere) / sent to the grave from the hand or deck.
export const vanish = (run, o = {}) => ({ kind: 'vanish', run, ...o });
export const buried = (run, o = {}) => ({ kind: 'buried', run, ...o });
// Forge units that summon themselves in answer to the opponent (on their turn too).
export const forgeAmbush = (when, run, o = {}) => ({ kind: 'forgeAmbush', when, run, ...o });
// Units kept face-up in the back row (as Lasting cards): a Main Phase effect there, a quick effect there
// (answering the opponent, like a Trap), and a continuous effect there.
export const backAct = (run, o = {}) => ({ kind: 'backAct', run, ...o });
export const backQuick = (when, run, o = {}) => ({ kind: 'backQuick', when, run, ...o });
// Quick: a face-up unit on the field answers the opponent, like a Trap (once per turn).
export const quick = (when, run, o = {}) => ({ kind: 'fieldQuick', when, run, ...o });
export const backAura = (fn) => ({ kind: 'backAura', aura: fn });
// When this Spell or Trap leaves the field for the grave (c.extra.attach is what it was attached to).
export const leave = (run, o = {}) => ({ kind: 'leave', run, ...o });
// Blockbound's own mechanics.
// Beacon: a continuous effect that works while this card is the top card of its owner's deck.
export const beacon = (fn) => ({ kind: 'beacon', aura: fn });
// Beacon Quick: answers the opponent from the top of the deck (the card is snuffed: sent to the grave).
export const beaconQuick = (when, run, o = {}) => ({ kind: 'beaconQuick', when, run, ...o });
// Kindle: when this card is drawn (not in the opening hand).
export const kindle = (run, o = {}) => ({ kind: 'kindle', run, ...o });
// Scar: after this unit takes battle damage and is still on the field (c.extra.dmg, c.extra.foe).
export const scar = (run, o = {}) => ({ kind: 'scar', run, ...o });
// Opened: a Letter's effect when it opens in the opponent's hand (it works for the sender).
export const opened = (run, o = {}) => ({ kind: 'opened', run, ...o });
// Riposte: works from the hand, the field or the grave when the opponent uses a Flash or Ambush
// effect during your turn (c.extra.uid is the card they used, c.extra.rzone where this card is).
export const riposte = (run, o = {}) => ({ kind: 'riposte', run, ...o });
// When this card is offered (to Normal Summon a unit, or for a Rite Summon: c.extra.rite).
export const offered = (run, o = {}) => ({ kind: 'offered', run, ...o });
// "When this card is returned from the field to the hand."
export const returned = (run, o = {}) => ({ kind: 'returned', run, ...o });
// "When this card is used as material for a Bond Summon" (from the hand, deck or field).
export const bondMat = (run, o = {}) => ({ kind: 'bondMat', run, ...o });
// When this Forge unit returns from the field to the Forge.
export const reforge = (run, o = {}) => ({ kind: 'reforge', run, ...o });
// Reveal: when this card is drawn outside the Draw Phase (by a card effect), on either player's turn.
export const reveal = (run, o = {}) => ({ kind: 'kindle', run, ...o, cond: (c) => !c.extra.phase && (!o.cond || o.cond(c)) });
// Strike: when this unit attacks and the attack was not stopped (c.extra.target: the unit attacked, or null).
export const strike = (run, o = {}) => ({ kind: 'strike', run, ...o });
// Was player p answered by an opponent's Flash or Ambush during this turn (see Riposte)?
export const wasRiposted = (c, p = c.me) => !!(c.s.ripostes && c.s.ripostes[p] === c.s.turn);
// "Summon this card" as an effect body, with the matching condition.
export const summonSelf = (o = {}) => function* (c) { yield* c.summon(c.uid, o); };
export const canSelf = (c) => c.free(c.me) > 0 && c.canSummon(c.uid);

// ------------------------------------------------------------------ aura helpers
export const unitUp = (t) => t.zone === 'unit' && t.faceUp;
export const mineUp = (src, t) => unitUp(t) && t.side === src.side;
export const theirsUp = (src, t) => unitUp(t) && t.side !== src.side;
export const isEl = (t, el) => CARDS[t.id].el === el;
export const isArch = (t, a) => CARDS[t.id].arch === a;
export const isKin = (t, k) => CARDS[t.id].kin === k;
export const frozenNow = (s, t) => t.zone === 'unit' && (t.flags.frozen || 0) >= s.turn;
export const equipped = (s, t) => Object.values(s.cards).some((c) => c.attach === t.uid && c.zone === 'back' && CARDS[c.id].sub === 'equip');
// "this unit" in an aura: fn(s, src, t) runs for every card, so most self-buffs check this first.
export const self = (src, t) => t.uid === src.uid && unitUp(t);
// Is the unit attacking right now (optionally: directly / into a Frozen unit)?
export const attacking = (s, t, how = null) => {
  if (!s.dmgStep || s.dmgStep.a !== t.uid) return false;
  if (how === 'direct') return s.dmgStep.t == null;
  const d = s.dmgStep.t != null ? s.cards[s.dmgStep.t] : null;
  if (how === 'frozen') return !!d && frozenNow(s, d);
  return true;
};

// ------------------------------------------------------------------ targets
export const oppUnit = (o = {}) => ({ side: 'opp', zone: 'unit', ...o });
export const myUnit = (o = {}) => ({ side: 'me', zone: 'unit', ...o });
export const anyUnit = (o = {}) => ({ side: 'any', zone: 'unit', ...o });
export const oppBack = (o = {}) => ({ side: 'opp', zone: 'back', ...o });
export const oppField = (o = {}) => ({ side: 'opp', zone: 'field', ...o });
export const myGrave = (filter, o = {}) => ({ side: 'me', zone: 'grave', filter, ai: 'best', ...o });
export const anyGrave = (filter, o = {}) => ({ side: 'any', zone: 'grave', filter, ai: 'best', ...o });
export const myBanished = (filter, o = {}) => ({ side: 'me', zone: 'banished', filter, ai: 'best', ...o });
export const attacker = (c) => (c.event && c.event.t === 'attack' ? c.event.uid : c.event && c.event.base && c.event.base.t === 'attack' ? c.event.base.uid : null);
// The unit being attacked (null for a direct attack).
export const attacked = (c) => (c.event && c.event.t === 'attack' ? c.event.target ?? null : c.event && c.event.base && c.event.base.t === 'attack' ? c.event.base.target ?? null : null);
export const summoned = (c) => (c.event && c.event.t === 'summon' ? c.event.uid : null);
// A unit its controller can simply summon again for nothing once it is back in the hand: one that
// can be Normal Summoned without offerings (Normal Summons are unlimited), however it got onto the
// field this time. Sending it back answers nothing and may hand them its Arrive again. The AI keeps
// bounce answers for Forge units (back to the Forge), tokens, units that needed offerings, and
// units that cannot be Normal Summoned (see aiValue).
export const resummonable = (c, u) => {
  const t = u != null && c.s.cards[u];
  if (!t || t.token) return false;
  const d = CARDS[t.id];
  if (d.kind !== 'unit' || d.mono || d.rite || d.noNormal || (d.summonCond && !d.summonCond(c.s, t.side))) return false;
  return offeringsFor(c.s, t.side, d) === 0;
};
// Only on the summoner's own turn: on the other player's turn the bounce still clears the way.
// Large enough to outweigh what else the card brings (Illusoria's own big body), so it is held
// unless holding it would lose the duel.
export const BOUNCE_WASTE = 30;
export const bounceWaste = (c) => {
  const u = summoned(c);
  return resummonable(c, u) && c.s.active === c.s.cards[u].side ? -BOUNCE_WASTE : 0;
};
// The activation being answered (timings 'activate', 'effect', 'spell', 'trap'): its chain link, the
// card it came from (uid and definition) and the effect used.
export const activation = (c) => {
  const l = c.eventLink();
  if (!l) return null;
  const d = CARDS[l.id];
  return { link: l, uid: l.uid, d, fx: d.fx[l.eff], player: l.player };
};
// What an activated card's text talks about (the whole card's text, so a close guess).
export const MENTIONS = {
  deck: /\b(from|of) (your|their) deck\b|\bdeck to (your|their) hand\b/i,
  search: /\bfrom your deck to your hand\b|\badd (1|2|a)\b[^.\n]*\bfrom your deck\b|\bof your deck\b[^\n]*\bto your hand\b/i,
  grave: /\b(from|in) (your|their|either player's) grave\b|(^|\n)Echo:/i,
  draw: /\bdraws? (\d|a|cards?)\b/i,
  damage: /\bdamage to your opponent\b|\bdeal \d+ damage\b|\bdeals? \d+ damage\b/i,
};
export const actSays = (c, re) => { const a = activation(c); return !!a && re.test(a.d.text || ''); };
// How a summoned unit got there ('normal', 'special', 'stack', 'bond', 'ascend', 'rite', 'token').
export const howSummoned = (c) => { const u = summoned(c); return u != null && c.s.cards[u] ? (c.s.cards[u].token ? 'token' : c.s.cards[u].how) : null; };
export const fromForge = (c) => ['stack', 'bond'].includes(howSummoned(c)) || (howSummoned(c) === 'ascend' && !!CARDS[c.s.cards[summoned(c)].id].mono);
// On the opponent's turn, in their Main Phase.
export const theirMain = (c) => c.s.active === c.opp && (c.s.phase === 'main1' || c.s.phase === 'main2');

// ------------------------------------------------------------------ card constructors
export const U = (id, name, el, kin, tier, atk, hp, rarity, o = {}) => ({ id, name, kind: 'unit', el, kin, tier, atk, hp, rarity, ...o });
// Forge units with a Forge Ambush are limited to 1 copy per deck.
const ambushLimit = (c) => (c.fx && c.fx.some((e) => e.kind === 'forgeAmbush') ? { ...c, limit: 1 } : c);
export const M = (id, name, el, kin, tier, atk, hp, rarity, stack, o = {}) => ambushLimit({ id, name, kind: 'unit', mono: true, el, kin, tier, atk, hp, rarity, stack, ...o });
// Bond units live in the Forge like Monoliths. `bond` is one filter per material.
export const B = (id, name, el, kin, tier, atk, hp, rarity, bond, bondText, o = {}) => ambushLimit({ id, name, kind: 'unit', mono: true, el, kin, tier, atk, hp, rarity, bond, bondText, ...o });
export const S = (id, name, sub, rarity, o = {}) => ({ id, name, kind: 'spell', sub, rarity, ...o });
export const T = (id, name, sub, rarity, o = {}) => ({ id, name, kind: 'trap', sub, rarity, ...o });

// Common effect bodies.
export const searchFx = (f, rarityText = null) => cast(function* (c) { yield* c.search(f); }, { cond: (c) => c.deck(c.me, f).length > 0 });
export const terrainFx = (fn) => [cast(function* () {}), aura(fn)];
export const equipFx = (fn, target = myUnit({ filter: { faceUp: true } })) => [
  cast(function* (c) { c.attach(c.target); }, { target }),
  aura((s, src, t) => (src.attach === t.uid ? fn(s, src, t) : null)),
];
