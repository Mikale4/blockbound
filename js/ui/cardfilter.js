// The card search, sort and filter bar shared by the deck editor and the Cards screen.
//   const cf = cardFilter({ onChange, owned: (id) => n, inDeck: (id) => n, isNew: (id) => bool, defaults, memory })
//   memory: an object kept by the caller; the search, sort, filters and open panel are saved in it and
//   restored from it, so they survive the screen being redrawn or visited again.
//   cf.el          the bar (search, sort, Filters button, count, collapsible panel)
//   cf.apply(ids)  the ids that pass the filters, sorted
//   cf.setCount(n) shows how many cards match
import { CARDS } from '../engine/core.js';
import { ARCHES, ELEMENTS, RARITY } from '../data/cards.js';
import { h, clear } from './dom.js';

const KINDS = [['all', 'All'], ['unit', 'Units'], ['spell', 'Spells'], ['trap', 'Traps'], ['mono', 'Forge']];
const TIERS = [['all', 'Any'], ['1-2', '1–2'], ['3-4', '3–4'], ['5-6', '5–6'], ['7-12', '7+']];
const SPELL_SUBS = { normal: 'spell', quick: 'quick spell', equip: 'equip spell', cont: 'lasting', terrain: 'terrain' };
export const SORTS = [
  ['type', 'Type, then Tier'], ['name', 'Name (A–Z)'], ['atk', 'ATK (high first)'], ['def', 'DEF (high first)'],
  ['tier', 'Tier (high first)'], ['rarity', 'Rarity (rarest first)'], ['element', 'Element'], ['owned', 'Most owned'],
];
const RAR_ORDER = { legendary: 0, epic: 1, rare: 2, common: 3 };
const EL_ORDER = Object.fromEntries(Object.keys(ELEMENTS).map((k, i) => [k, i]));

const typeRank = (d) => (d.kind === 'unit' ? (d.mono ? 3 : 0) : d.kind === 'spell' ? 1 : 2);
export const typeKey = (id) => { const d = CARDS[id]; return typeRank(d) * 1000 + (d.tier || 0) * 10 + (d.atk || 0) / 1000; };

// Everything a search can match: name, text, kind of creature, archetype, Element and card type.
const haystack = {};
function words(id) {
  if (haystack[id]) return haystack[id];
  const d = CARDS[id];
  const parts = [d.name, d.text, d.kin, d.arch && ARCHES[d.arch] ? ARCHES[d.arch].name : 'neutral', d.el && ELEMENTS[d.el] ? ELEMENTS[d.el].name : '',
    d.kind === 'unit' ? (d.bond ? 'bond' : d.mono ? 'monolith forge' : 'unit') : d.kind === 'spell' ? SPELL_SUBS[d.sub] || 'spell' : 'trap', RARITY[d.rarity] ? RARITY[d.rarity].name : ''];
  haystack[id] = parts.filter(Boolean).join(' ').toLowerCase();
  return haystack[id];
}
const elOf = (d) => d.el || (d.arch && ARCHES[d.arch] ? ARCHES[d.arch].el : null);

export function cardFilter({ onChange: onChangeOuter, owned = null, inDeck = null, isNew = null, defaults = {}, memory = null }) {
  const f = { q: '', kind: 'all', els: new Set(), arch: 'all', rars: new Set(), tier: 'all', own: false, deck: 'all', fresh: false, sort: 'type', ...defaults };
  if (memory && memory.f) Object.assign(f, memory.f, { els: new Set(memory.f.els), rars: new Set(memory.f.rars) });
  let open = !!(memory && memory.open);
  const remember = () => { if (memory) { memory.f = { ...f, els: [...f.els], rars: [...f.rars] }; memory.open = open; } };
  const onChange = () => { remember(); onChangeOuter(); };
  const fire = () => { drawPanel(); drawSummary(); onChange(); };

  const search = h('input.search', { type: 'search', value: f.q, placeholder: 'Search name, text, kind…', 'aria-label': 'Search cards', oninput: () => { f.q = search.value.trim().toLowerCase(); onChange(); } });
  const sort = h('select.cf-sort', { 'aria-label': 'Sort cards', onchange: () => { f.sort = sort.value; onChange(); } },
    SORTS.filter(([k]) => k !== 'owned' || owned).map(([k, l]) => h('option', { value: k, selected: k === f.sort }, l)));
  const toggle = h('button.cf-toggle', { 'aria-expanded': String(open), onclick: () => { open = !open; panel.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); remember(); drawSummary(); } });
  const count = h('span.cf-count');
  const summary = h('div.cf-summary');
  const panel = h('div.cf-panel');
  panel.hidden = !open;

  const chip = (label, on, onclick, color = null) => h('button', { class: on ? 'on' : '', style: color && !on ? { color } : {}, 'aria-pressed': String(!!on), onclick }, label);
  const line = (label, ...items) => h('div.cf-line', h('span.cf-lbl', label), h('div.filters.cf-chips', ...items));
  const archSel = () => h('select.cf-select', { 'aria-label': 'Archetype', onchange: (e) => { f.arch = e.target.value; fire(); } },
    h('option', { value: 'all', selected: f.arch === 'all' }, 'All archetypes'),
    h('option', { value: 'none', selected: f.arch === 'none' }, 'Neutral (no archetype)'),
    Object.entries(ARCHES).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([k, a]) => h('option', { value: k, selected: f.arch === k }, `${a.name} (${ELEMENTS[a.el].name})`)));

  function drawPanel() {
    clear(panel).append(
      line('Type', ...KINDS.map(([k, l]) => chip(l, f.kind === k, () => { f.kind = k; fire(); }))),
      line('Element', ...Object.entries(ELEMENTS).map(([k, e]) => chip(e.name, f.els.has(k), () => { if (f.els.has(k)) f.els.delete(k); else f.els.add(k); fire(); }, e.color))),
      line('Archetype', archSel()),
      line('Rarity', ...Object.entries(RARITY).map(([k, r]) => chip(r.name, f.rars.has(k), () => { if (f.rars.has(k)) f.rars.delete(k); else f.rars.add(k); fire(); }, r.color))),
      line('Tier', ...TIERS.map(([k, l]) => chip(l, f.tier === k, () => { f.tier = k; fire(); }))),
      line('Show',
        owned ? chip('Owned only', f.own, () => { f.own = !f.own; fire(); }) : null,
        inDeck ? chip('In this deck', f.deck === 'in', () => { f.deck = f.deck === 'in' ? 'all' : 'in'; fire(); }) : null,
        inDeck ? chip('Not in deck', f.deck === 'out', () => { f.deck = f.deck === 'out' ? 'all' : 'out'; fire(); }) : null,
        isNew ? chip('New', f.fresh, () => { f.fresh = !f.fresh; fire(); }) : null),
      h('div.cf-line', h('span.cf-lbl', ''), h('button.btn.ghost.small', { onclick: () => reset() }, 'Clear filters')));
  }

  // Filters that differ from the defaults, as short labels.
  function active() {
    const out = [];
    if (f.kind !== 'all') out.push(KINDS.find(([k]) => k === f.kind)[1]);
    for (const k of f.els) out.push(ELEMENTS[k].name);
    if (f.arch !== 'all') out.push(f.arch === 'none' ? 'Neutral' : ARCHES[f.arch].name);
    for (const k of f.rars) out.push(RARITY[k].name);
    if (f.tier !== 'all') out.push(`Tier ${TIERS.find(([k]) => k === f.tier)[1]}`);
    if (owned && f.own !== (defaults.own ?? false)) out.push(f.own ? 'Owned' : 'All cards');
    if (f.deck === 'in') out.push('In deck');
    if (f.deck === 'out') out.push('Not in deck');
    if (f.fresh) out.push('New');
    return out;
  }
  function drawSummary() {
    const a = active();
    toggle.textContent = `Filters${a.length ? ` (${a.length})` : ''} ${open ? '▴' : '▾'}`;
    toggle.classList.toggle('on', a.length > 0);
    clear(summary);
    summary.hidden = open || !a.length;
    if (!open && a.length) summary.append(h('span', a.join(' · ')), h('button.cf-x', { 'aria-label': 'Clear filters', onclick: () => reset() }, '×'));
  }
  function reset() {
    Object.assign(f, { kind: 'all', els: new Set(), arch: 'all', rars: new Set(), tier: 'all', own: defaults.own ?? false, deck: 'all', fresh: false });
    search.value = ''; f.q = '';
    fire();
  }

  function pass(id) {
    const d = CARDS[id];
    if (f.kind === 'mono' && !d.mono) return false;
    if (f.kind === 'unit' && (d.kind !== 'unit' || d.mono)) return false;
    if ((f.kind === 'spell' || f.kind === 'trap') && d.kind !== f.kind) return false;
    if (f.els.size && !f.els.has(elOf(d))) return false;
    if (f.arch === 'none' && d.arch) return false;
    if (f.arch !== 'all' && f.arch !== 'none' && d.arch !== f.arch) return false;
    if (f.rars.size && !f.rars.has(d.rarity)) return false;
    if (f.tier !== 'all') {
      const [lo, hi] = f.tier.split('-').map(Number);
      if (d.kind !== 'unit' || d.tier < lo || d.tier > hi) return false;
    }
    if (owned && f.own && owned(id) === 0) return false;
    if (inDeck && f.deck === 'in' && !inDeck(id)) return false;
    if (inDeck && f.deck === 'out' && inDeck(id)) return false;
    if (isNew && f.fresh && !isNew(id)) return false;
    if (f.q && !f.q.split(/\s+/).every((w) => words(id).includes(w))) return false;
    return true;
  }
  function compare(a, b) {
    const A = CARDS[a], B = CARDS[b];
    switch (f.sort) {
      case 'name': return A.name.localeCompare(B.name);
      case 'atk': return (B.atk ?? -1) - (A.atk ?? -1) || typeKey(a) - typeKey(b);
      case 'def': return (B.def ?? -1) - (A.def ?? -1) || typeKey(a) - typeKey(b);
      case 'tier': return (B.tier || 0) - (A.tier || 0) || typeKey(a) - typeKey(b);
      case 'rarity': return RAR_ORDER[A.rarity] - RAR_ORDER[B.rarity] || typeKey(a) - typeKey(b);
      case 'element': return (EL_ORDER[elOf(A)] ?? 99) - (EL_ORDER[elOf(B)] ?? 99) || typeKey(a) - typeKey(b);
      case 'owned': return (owned ? owned(b) - owned(a) : 0) || typeKey(a) - typeKey(b);
      default: return typeKey(a) - typeKey(b) || A.name.localeCompare(B.name);
    }
  }

  const el = h('div.cf',
    search,
    h('div.cf-row', sort, toggle, count),
    summary,
    panel);
  drawPanel(); drawSummary();
  return {
    el,
    apply: (ids) => ids.filter(pass).sort(compare),
    setCount: (n, total = null) => { count.textContent = `${n}${total != null ? ` of ${total}` : ''} card${n === 1 ? '' : 's'}`; },
    state: f,
  };
}
