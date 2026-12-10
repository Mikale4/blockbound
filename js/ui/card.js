// The card as a DOM element: used in the hand, the deck builder, the collection and packs.
import { CARDS } from '../engine/core.js';
import { withArt, artReady } from '../gfx/art.js';
import { ELEMENTS, RARITY } from '../data/cards.js';
import { h } from './dom.js';

// How many offerings a Normal Summon needs, as printed on the card (some cards need fewer in play).
function offerNote(d) {
  const base = d.tier >= 7 ? 2 : 1;
  const n = typeof d.offer === 'number' ? d.offer : typeof d.offer === 'function' ? (d.offer.base ?? base) : base;
  if (n <= 0) return null;
  return h('p.d-note', `Needs ${n} offering${n > 1 ? 's' : ''} to Normal Summon${typeof d.offer === 'function' ? ' (fewer when its text says so)' : ''}${d.ascend ? ', or Ascend Summon it instead' : ''}.`);
}

const SUB = { normal: 'Spell', quick: 'Quick Spell', equip: 'Equip Spell', cont: 'Lasting', terrain: 'Terrain Spell', letter: 'Letter Spell' };
const KW = {
  guard: ['Guard', 'Opponents must attack this unit first.'],
  pierce: ['Pierce', 'Deals double damage to units\' HP in battle.'],
  twin: ['Twin', 'Can attack twice each Battle Phase.'],
  swift: ['Swift', 'Can attack directly even if your opponent has units.'],
  ward: ['Ward', 'Cannot be targeted by your opponent\'s effects.'],
  sturdy: ['Sturdy', 'Once per turn, it is not destroyed by battle: it holds on with 1 HP.'],
  drain: ['Drain', 'Battle damage this unit deals is also gained as LP by its controller.'],
  veil: ['Veil', 'Cannot be attacked while its controller has a unit without Veil.'],
};
// Mechanics named in card text (not keywords a unit has), explained in the detail view.
const TERMS = [
  [/\bFreeze|\bFrozen\b/, 'Freeze', 'A Frozen unit cannot attack until the end of its controller\'s next turn.'],
  [/\bHP\b/, 'HP', 'A unit\'s health. In battle each unit deals its ATK as damage to the other\'s HP. Damage stays until the unit leaves the field; at 0 HP it is destroyed.'],
  [/\bCharge\b/, 'Charge', 'Counters on a card. Effects add them and spend them. They are lost when the card leaves the field.'],
  [/\b[Bb]anish/, 'Banish', 'Removed from play into the banished pile instead of the grave, so Fall effects do not happen.'],
  [/(^|\n)Flash:/, 'Flash', 'Used from your hand when the opponent does the named thing: discard this card to use the effect.'],
  [/\bAscend\b/, 'Ascend Summon', 'Summon this from your hand in place of a matching face-up unit you control, which goes to the grave. It needs no offerings.'],
  [/\bBond\b/, 'Bond Summon', 'Bond units wait in your Forge. In your Main Phase, send units you control that match each listed material to the grave to summon it.'],
  [/(^|\n)Echo:/, 'Echo', 'An effect used from your grave during your Main Phase. Open your Grave to use it.'],
  [/(^|\n)Beyond:/, 'Beyond', 'An effect used while this card is banished, during your Main Phase. Open your Grave (banished cards are listed there) to use it.'],
  [/(^|\n)Ambush:/, 'Ambush', 'Used from your hand when the opponent does the named thing. Unlike Flash, the card is not discarded: it usually summons itself.'],
  [/(^|\n)Hand Act:/, 'Hand Act', 'An effect used from your hand during your Main Phase.'],
  [/\bPhase out\b/i, 'Phase out', 'The unit is banished, then returns to its controller\'s field at the end of the turn (its Arrive effects happen again).'],
  [/\bRite\b/, 'Rite Summon', 'Rite units cannot be Normal Summoned. A Rite Spell or effect summons one by offering units (from your hand or field, sometimes your grave) whose Tiers add up to its Tier or more.'],
  [/(^|\n)Back Act|\bBack Quick\b|\bback row\b/, 'Back row', 'Some units can be put face-up in your back row, where they act like Lasting cards. A Back Act is used there in your Main Phase; a Back Quick answers your opponent from there, like a Trap. Either can bring the unit back out.'],
  [/(^|\n)Quick \(once per turn\):/, 'Quick', 'Used by this unit while it is face-up on the field, when the opponent does the named thing, even on their turn. Once per turn.'],
  [/\bCounter Trap/, 'Counter Trap', 'A Trap that stops something your opponent does. Some cards act whenever you activate one, and Verdict Sentinel lets yours be used the turn they are set.'],
  [/\bWayfarer token/, 'Wayfarer token', 'A Tier 4 Fairy token (2000 ATK / 4000 HP) made by Wayfarer cards. Like other tokens, it vanishes if it leaves the field.'],
  [/\bSpirit:/, 'Spirit', 'Torii Spirits only visit: at the end of the turn one was summoned, it returns to its owner\'s hand, ready to be summoned again.'],
  [/\bTag out:/, 'Tag out', 'Colosseum Beasts fight in shifts: at the end of your turn, one that attacked is shuffled into your deck and a fresh Colosseum Beast with a different name comes out of the deck.'],
  [/\bForge Ambush\b/, 'Forge Ambush', 'A Forge unit that summons itself from your Forge (Stack or Bond) when your opponent does the named thing, even on their turn.'],
  [/\bScale \d/, 'Scale', 'Put a unit with a Scale in your back row. With 2 Scales there, once per turn you can summon up to 2 units from your hand and/or grave whose Tiers are between their numbers, with no offerings.'],
  [/\bSealed piece/, 'Sealed pieces', 'Five Sealed pieces exist (the Head, both Arms and both Legs). Holding all five in your hand wins the duel.'],
  [/straight from your Forge/, 'Ascend from the Forge', 'This Forge unit Ascends from your Forge onto a matching unit you control (no Stack or Bond needed).'],
  [/\bStack material from your grave\b/, 'Stack from the grave', 'This unit can be used as a Stack Summon material while it is in your grave. It is banished when used.'],
  [/\bby name\b/, 'Once per turn by name', 'Counts every copy of the card you have: only one of them can use that effect each turn.'],
  [/\bOnce per duel\b/i, 'Once per duel', 'Only one use of that effect in the whole duel, for all copies of the card.'],
  [/\beffects are negated\b/, 'Negated', 'While it stays on the field, the unit\'s effects do nothing (Fall effects still happen once it leaves).'],
  [/(^|\n)Beacon\b|\bBeacon\b/, 'Beacon', 'Works while this card is the top card of your deck. A Beacon on top of a deck is shown to both players. A "Beacon Quick" answers from there: the card is snuffed (sent from the top of your deck to the grave) to use it.'],
  [/\b[Hh]ang\b/, 'Hang', 'Put a card from your hand on top of your deck, where a Beacon shines until you draw it.'],
  [/(^|\n)Kindle:/, 'Kindle', 'Happens when you draw this card (not in your opening hand).'],
  [/\bBlight/, 'Blight', 'At the end of every turn, a unit takes 200 damage for each Blight on it (up to 5). Then Blight spreads: each unit beside a blighted one (same side, next zone) with no Blight gets 1. It is lost when the unit leaves the field.'],
  [/\bSporeborn\b/, 'Sporeborn', 'Rustbloom units grow from the spores: they never carry Blight.'],
  [/(^|\n)Scar:/, 'Scar', 'Happens after this unit takes battle damage and is still on the field.'],
  [/\bGoldseam\b/, 'Goldseam', 'Goldseam Golems are mended with gold: each gains ATK equal to the damage on it.'],
  [/\bLetter\b|\bdeliver/i, 'Letter', 'Delivering a Letter puts it into your opponent\'s hand. They cannot play it, and it takes up a place there, so they draw fewer cards (the Draw Phase fills the hand to 5). At the end of their turn it opens: its Opened effect works for you, then it goes to your grave.'],
  [/\bSteep/, 'Steep', 'Steepwood cards steep in your hand: each one you still hold at the end of your turn gains 1 Steep (up to 3), and their effects grow with it. A card keeps its Steep when it is played, and starts again at 0 when it returns to a hand.'],
  [/(^|\n)Riposte\b/, 'Riposte', 'Happens when your opponent uses a Flash or Ambush effect on your turn. A Riposte works from where the card says (your hand, field, grave or back row).'],
  [/(^|\n)Eclipse:/, 'Eclipse', 'Happens when this card is banished face-up. If your opponent has a Forge unit on the field, it instead banishes 1 card from their Forge.'],
  [/\bMinted\b/, 'Minted', 'A unit summoned from the Forge by a Mint effect, with no materials. Mint Furnace can melt Minted units into damage.'],
  [/\bRelic\b/, 'Relic', 'A unit that waits face-up in your back row. Pay 2000 LP (or use an effect) to summon it from there.'],
  [/(^|\n)Strike:/, 'Strike', 'Happens after this unit attacks (once the attack is not stopped).'],
  [/\bUnblockable\b/, 'Unblockable', 'Guard units do not stop this unit attacking directly.'],
  [/\bRank Stack\b/, 'Rank Stack', 'A Forge unit made from 2 or more units of the same Tier (its Rank). It enters with 1 Charge for each material, and its effects spend that Charge.'],
  [/\bTune Summon\b/, 'Tune Summon', 'A Forge unit made from exactly 1 Tuner and other units whose Tiers add up to its Tier exactly.'],
  [/\bTuner\b/, 'Tuner', 'A unit used for Tune Summons. A Tune Summon needs exactly 1 Tuner among its materials.'],
  [/\bface-down\b/, 'Face-down', 'A card banished face-down cannot be used or summoned while it is there, and has no "when banished" effects. Face-down cards in the field work as usual.'],
  [/\block(ed)? (1 of )?(their|your)? ?(empty )?(unit|back row)? ?zones?\b/i, 'Locked zone', 'A locked zone cannot be used until the lock ends (the card says when). Cards already there stay.'],
  [/(^|\n)Reveal:/, 'Reveal', 'Happens when you draw this card, in your Draw Phase or by a card effect, on either player\'s turn (not from your opening hand).'],
  [/\bReveal\b(?!:)/, 'Reveal', 'Show the card to your opponent; it stays where it is.'],
  [/\bany number of times\b/, 'Any number of times', 'This effect has no once-per-turn limit: use it as often as you can pay for it.'],
  [/\bTrigger:/, 'Lament Trigger', 'When this card is sent to the grave by a card effect (from the deck, hand or field), you may Bond Summon a Lament Forge unit with it; the materials are shuffled into the deck instead of going to the grave.'],
  [/\bsummoned from the (deck|grave|banished zone|hand)|came from the hand/, 'Summoned from', 'Units remember where they were summoned from (a Normal Summon comes from the hand) until they leave the field.'],
];

export const KEYWORDS = KW;

// Art for a small card is drawn (a 3D render) only once the card comes near the screen, so a list of
// hundreds of cards does not queue hundreds of renders, and it is let go again once the card is far off
// screen, so scrolling a list of every card does not keep thousands of images in memory.
let lazyObs = null;
function lazyArt(img, id) {
  if (typeof IntersectionObserver === 'undefined') { withArt(id, (url) => { img.src = url; }); return; }
  lazyObs ||= new IntersectionObserver((entries) => {
    for (const e of entries) {
      const box = e.target, im = box.firstChild;
      if (e.isIntersecting) {
        box.dataset.near = '1';
        if (!im.getAttribute('src')) withArt(box.dataset.art, (url) => { if (box.dataset.near === '1') im.src = url; }, true);
      } else {
        box.dataset.near = '';
        if (im.getAttribute('src')) im.removeAttribute('src');
        if (!box.isConnected) lazyObs.unobserve(box);
      }
    }
  }, { rootMargin: '600px' });
  img.parentNode.dataset.art = id; // watch the art box: it has a size even before the image does
  lazyObs.observe(img.parentNode);
}

export function typeLine(d) {
  if (d.kind === 'unit') return `${d.bond ? 'Bond · ' : d.mono ? 'Monolith · ' : d.ascend ? 'Ascend · ' : ''}${d.kin} · ${ELEMENTS[d.el].name}`;
  if (d.kind === 'spell') return SUB[d.sub] || 'Spell';
  return d.sub === 'cont' ? 'Lasting Trap' : 'Trap';
}

// size: 's' (hand / grids), 'm' (with text), 'l' (detail view)
// atk / hp: current values on the field (hp is the HP left; maxHp its most).
export function cardEl(id, { size = 's', atk = null, hp = null, maxHp = null, count = null, dim = false, badge = null, foil = null } = {}) {
  const d = CARDS[id];
  const kindCls = d.kind === 'unit' ? (d.mono ? 'k-mono' : 'k-unit') : d.kind === 'spell' ? 'k-spell' : 'k-trap';
  const el = h(`div.card.sz-${size}.${kindCls}.r-${d.rarity}`, { dataset: { id } });
  if (d.el) el.classList.add('el-' + d.el);
  if (dim) el.classList.add('dim');
  if (foil ?? d.rarity === 'legendary') el.classList.add('foil');
  const img = h('img', { alt: '', draggable: 'false' });
  const art = h('div.c-art', img);
  const ready = artReady(id);
  if (ready) img.src = ready;
  if (size === 's') lazyArt(img, id); // small cards come in long lists: art only while near the screen
  else if (!ready) withArt(id, (url) => { img.src = url; }, true);
  el.append(
    h('div.c-head', h('span.c-name', d.name), d.el ? h('i.c-gem') : null),
    d.kind === 'unit' ? h('div.c-tier', Array.from({ length: d.tier }, () => h('i'))) : h('div.c-tier.none'),
    art,
    h('div.c-type', typeLine(d)),
  );
  if (size !== 's') el.append(h('div.c-text', textBlock(d)));
  if (d.kind === 'unit') {
    const a = atk ?? d.atk, hv = hp ?? d.hp;
    const hc = hp != null && hp < (maxHp ?? d.hp) ? 'down' : maxHp != null && maxHp > d.hp ? 'up' : '';
    el.append(h('div.c-stats',
      h('b.atk', { class: atk != null && atk !== d.atk ? (atk > d.atk ? 'up' : 'down') : '' }, String(a)),
      h('b.hp', { class: hc }, String(hv))));
  } else {
    el.append(h('div.c-stats.st', h('span', d.kind === 'spell' ? 'SPELL' : 'TRAP')));
  }
  el.append(h('i.c-rar', { title: RARITY[d.rarity].name }));
  if (count != null) el.append(h('span.c-count', count));
  if (badge) el.append(h('span.c-badge', badge));
  return el;
}

export function textBlock(d) {
  const out = [];
  const lines = (d.text || '').split('\n').filter(Boolean);
  for (const ln of lines) out.push(h('p', ln));
  if (!lines.length && d.flavor) out.push(h('p.flavor', d.flavor));
  return out;
}

// Full detail: big card plus rules text and keyword glossary.
export function detailEl(id, extra = null) {
  const d = CARDS[id];
  const kws = (d.kw || []).map((k) => KW[k]).filter(Boolean);
  for (const [re, n, t] of TERMS) if (re.test(d.text || '') && !(n === 'Bond Summon' && !d.bond && !/Bond Summon/.test(d.text))) kws.push([n, t]);
  return h('div.detail',
    cardEl(id, { size: 'l', ...(extra || {}) }),
    h('div.d-info',
      h('h3', d.name),
      h('div.d-type', typeLine(d), d.kind === 'unit' ? ` · Tier ${d.tier}` : '', ' · ', h('span', { style: { color: RARITY[d.rarity].color } }, RARITY[d.rarity].name)),
      d.kind === 'unit' ? h('div.d-stats', h('b.atk', `ATK ${extra && extra.atk != null ? extra.atk : d.atk}`), h('b.hp', `HP ${extra && extra.hp != null ? (extra.hp < extra.maxHp ? `${extra.hp} / ${extra.maxHp}` : extra.hp) : d.hp}`)) : null,
      d.bond ? h('p.d-note', `Bond unit: kept in your Forge, not your deck. Bond Summon it in your Main Phase by sending ${d.bondText} you control to the grave.`) : null,
      d.mono && !d.bond ? h('p.d-note', 'Monolith: kept in your Forge, not your deck. Stack Summon it during your Main Phase by sending units you control whose Tiers add up exactly to its Tier.') : null,
      d.kind === 'unit' && !d.mono && d.tier >= 5 ? offerNote(d) : null,
      h('div.d-text', textBlock(d)),
      kws.length ? h('div.d-kws', kws.map(([n, t]) => h('p', h('b', n + ': '), t))) : null,
      d.flavor && d.text ? h('p.flavor', d.flavor) : null,
      d.limit === 1 ? h('p.d-note', 'Limit 1 copy per deck.') : null,
    ));
}
