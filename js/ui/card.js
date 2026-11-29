// The card as a DOM element: used in the hand, the deck builder, the collection and packs.
import { CARDS } from '../engine/core.js';
import { withArt } from '../gfx/art.js';
import { ELEMENTS, RARITY } from '../data/cards.js';
import { h } from './dom.js';

const SUB = { normal: 'Spell', quick: 'Quick Spell', equip: 'Equip Spell', cont: 'Lasting', terrain: 'Terrain Spell' };
const KW = {
  guard: ['Guard', 'Opponents must attack this unit first.'],
  pierce: ['Pierce', 'Deals the difference as damage when it destroys a Defense Position unit.'],
  twin: ['Twin', 'Can attack twice each Battle Phase.'],
  swift: ['Swift', 'Can attack directly even if your opponent has units.'],
  ward: ['Ward', 'Cannot be targeted by your opponent\'s effects.'],
  sturdy: ['Sturdy', 'Once per turn, it is not destroyed by battle.'],
};
export const KEYWORDS = KW;

export function typeLine(d) {
  if (d.kind === 'unit') return `${d.mono ? 'Monolith · ' : ''}${d.kin} · ${ELEMENTS[d.el].name}`;
  if (d.kind === 'spell') return SUB[d.sub] || 'Spell';
  return d.sub === 'cont' ? 'Lasting Trap' : 'Trap';
}

// size: 's' (hand / grids), 'm' (with text), 'l' (detail view)
export function cardEl(id, { size = 's', atk = null, def = null, count = null, dim = false, badge = null, foil = null } = {}) {
  const d = CARDS[id];
  const kindCls = d.kind === 'unit' ? (d.mono ? 'k-mono' : 'k-unit') : d.kind === 'spell' ? 'k-spell' : 'k-trap';
  const el = h(`div.card.sz-${size}.${kindCls}.r-${d.rarity}`, { dataset: { id } });
  if (d.el) el.classList.add('el-' + d.el);
  if (dim) el.classList.add('dim');
  if (foil ?? d.rarity === 'legendary') el.classList.add('foil');
  const img = h('img', { alt: '', draggable: 'false' });
  const art = h('div.c-art', img);
  withArt(id, (url) => { img.src = url; }, size !== 's');
  el.append(
    h('div.c-head', h('span.c-name', d.name), d.el ? h('i.c-gem') : null),
    d.kind === 'unit' ? h('div.c-tier', Array.from({ length: d.tier }, () => h('i'))) : h('div.c-tier.none'),
    art,
    h('div.c-type', typeLine(d)),
  );
  if (size !== 's') el.append(h('div.c-text', textBlock(d)));
  if (d.kind === 'unit') {
    const a = atk ?? d.atk, df = def ?? d.def;
    el.append(h('div.c-stats',
      h('b.atk', { class: atk != null && atk !== d.atk ? (atk > d.atk ? 'up' : 'down') : '' }, String(a)),
      h('b.def', { class: def != null && def !== d.def ? (def > d.def ? 'up' : 'down') : '' }, String(df))));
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
  return h('div.detail',
    cardEl(id, { size: 'l', ...(extra || {}) }),
    h('div.d-info',
      h('h3', d.name),
      h('div.d-type', typeLine(d), d.kind === 'unit' ? ` · Tier ${d.tier}` : '', ' · ', h('span', { style: { color: RARITY[d.rarity].color } }, RARITY[d.rarity].name)),
      d.kind === 'unit' ? h('div.d-stats', h('b.atk', `ATK ${extra && extra.atk != null ? extra.atk : d.atk}`), h('b.def', `DEF ${extra && extra.def != null ? extra.def : d.def}`)) : null,
      d.mono ? h('p.d-note', 'Monolith: kept in your Forge, not your deck. Stack Summon it during your Main Phase by sending units you control whose Tiers add up exactly to its Tier.') : null,
      d.kind === 'unit' && !d.mono && d.tier >= 5 ? h('p.d-note', `Needs ${d.tier >= 7 ? 2 : 1} offering${d.tier >= 7 ? 's' : ''} to summon or set.`) : null,
      h('div.d-text', textBlock(d)),
      kws.length ? h('div.d-kws', kws.map(([n, t]) => h('p', h('b', n + ': '), t))) : null,
      d.flavor && d.text ? h('p.flavor', d.flavor) : null,
      d.limit === 1 ? h('p.d-note', 'Limit 1 copy per deck.') : null,
    ));
}
