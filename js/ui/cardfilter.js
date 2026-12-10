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
  ['type', 'Type, then Tier'], ['name', 'Name (A–Z)'], ['atk', 'ATK (high first)'], ['hp', 'HP (high first)'],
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

// ------------------------------------------------------------------ effect tags
// When an effect works (from the card's effects) and what it does (from its text).
export const TIMINGS = [
  ['flash', 'Flash (hand trap)'], ['ambush', 'Ambush'], ['handAct', 'Hand Act'], ['arrive', 'Arrive'], ['fall', 'Fall'],
  ['act', 'Act'], ['echo', 'Echo (grave)'], ['beyond', 'Beyond (banished)'], ['when', 'Watches others'],
  ['turn', 'Start / end of turn'], ['battle', 'In battle'], ['lasting', 'Always on'], ['respond', 'Answers the opponent'],
];
export const DOES = [
  ['draw', 'Draw'], ['search', 'Search'], ['summon', 'Summon from zones'], ['destroy', 'Destroy'], ['negate', 'Negate'],
  ['banish', 'Banish'], ['bounce', 'Return to hand'], ['freeze', 'Freeze'], ['burn', 'Damage'], ['heal', 'Gain LP'],
  ['hp', 'HP damage / heal'], ['boost', 'ATK / HP boost'], ['token', 'Tokens'], ['charge', 'Charge'], ['mill', 'Deck to grave'],
  ['stop', 'Stop attacks'], ['lock', 'Rules for both players'],
];
export const KWS = [['guard', 'Guard'], ['pierce', 'Pierce'], ['twin', 'Twin'], ['swift', 'Swift'], ['ward', 'Ward'], ['sturdy', 'Sturdy'], ['drain', 'Drain'], ['veil', 'Veil']];
const TIMING_OF = { flash: 'flash', ambush: 'ambush', handAct: 'handAct', arrive: 'arrive', fall: 'fall', act: 'act', echo: 'echo', beyond: 'beyond', when: 'when', turnStart: 'turn', turnEnd: 'turn', hit: 'battle', kill: 'battle', aura: 'lasting', vanish: 'when', buried: 'when', leave: 'when' };
const DOES_RE = {
  draw: /\bdraws? \d|\bdraw (1|2|3|a)\b|\bdraws? cards?\b/i,
  search: /from your deck to your hand|\badd (1|2|a) [^.\n]*(from your deck|to your hand)/i,
  summon: /\bsummon[^.\n]*\bfrom (your|their|the|either player's) (deck|grave|hand|banished)|\bsummon (this|that) card\b|\bsummon it\b/i,
  destroy: /\bdestroy/i, negate: /\bnegate/i, banish: /\bbanish/i,
  bounce: /\breturns? [^.\n]*to (the|its owner's|their|your) hand/i,
  freeze: /\bfreeze|\bfrozen\b/i,
  burn: /\bdeals? \d+[^.\n]*damage|\bdamage to your opponent|\btakes? \d+ damage/i,
  heal: /\bgains? \d+ LP|\bgain LP/i,
  hp: /\bdamage to [^.\n]*\bHP\b|\brecovers?\b[^.\n]*\bHP\b|\bloses? \d+ (ATK and \d+ )?HP/i,
  boost: /\bgains? \d+ ATK|\bgains? \d+ HP|\bgain \d+ ATK/i,
  token: /\btoken/i, charge: /\bCharge\b/,
  mill: /from (the top of )?your deck to the grave|\bsend the top/i,
  stop: /\bnegate the attack|\bend the Battle Phase|\bcannot attack/i,
};
const tagCache = {};
export function effectTags(id) {
  if (tagCache[id]) return tagCache[id];
  const d = CARDS[id];
  const out = new Set();
  for (const e of d.fx || []) {
    if (TIMING_OF[e.kind]) out.add(TIMING_OF[e.kind]);
    if (e.kind === 'cast' && e.when && e.when !== 'any' && e.when !== 'main') out.add('respond');
    if (e.kind === 'flash' || e.kind === 'ambush') out.add('respond');
  }
  if (d.kind === 'spell' && (d.sub === 'cont' || d.sub === 'terrain' || d.sub === 'equip')) out.add('lasting');
  if (d.kind === 'trap' && d.sub === 'cont') out.add('lasting');
  const text = d.text || '';
  for (const [k, re] of Object.entries(DOES_RE)) if (re.test(text)) out.add(k);
  if (d.lock || d.graveSeal || d.exile || d.shield || d.spellLock) out.add('lock');
  for (const k of d.kw || []) out.add('kw:' + k);
  tagCache[id] = out;
  return out;
}

// A card grid that builds its tiles a page at a time as its scroller nears the end, so a list of every
// card in the game opens at once instead of building thousands of tiles up front.
//   const pg = pagedGrid(grid, scroller, tileFor)
//   pg.set(ids, y)  show these ids (tile elements come from tileFor and may be reused), built far enough
//                   to scroll to y
//   pg.built()      the ids whose tiles are in the grid now
export function pagedGrid(grid, scroller, tileFor, { page = 96, ahead = 900 } = {}) {
  let ids = [], n = 0;
  const end = h('div.grid-end');
  // Only a grid that is on screen is measured; a hidden or detached one keeps its first page.
  const shown = () => scroller.isConnected && scroller.clientHeight > 0 && end.offsetParent !== null;
  const near = () => end.getBoundingClientRect().top - scroller.getBoundingClientRect().top < scroller.clientHeight + ahead;
  function grow() {
    const frag = document.createDocumentFragment();
    const to = Math.min(ids.length, n + page);
    for (; n < to; n++) frag.append(tileFor(ids[n]));
    end.before(frag);
  }
  // Keep building while the end of the grid is near the bottom of the scroller, or (to come back to a
  // place in the list) until the list is long enough to scroll to y.
  function fill(y = null) {
    for (let guard = 0; guard < 100 && n < ids.length && shown() && (near() || (y != null && scroller.scrollHeight < y + scroller.clientHeight * 2)); guard++) grow();
  }
  scroller.addEventListener('scroll', () => fill(), { passive: true });
  return {
    set(list, y = null) {
      ids = list; n = 0;
      clear(grid).append(end);
      grow();
      fill(y);
      requestAnimationFrame(() => fill(y)); // once the screen is laid out
    },
    built: () => ids.slice(0, n),
    fill,
  };
}

export function cardFilter({ onChange: onChangeOuter, owned = null, inDeck = null, isNew = null, defaults = {}, memory = null }) {
  const f = { q: '', kind: 'all', els: new Set(), arch: 'all', rars: new Set(), tier: 'all', own: false, deck: 'all', fresh: false, sort: 'type', fx: new Set(), does: new Set(), kws: new Set(), ...defaults };
  if (memory && memory.f) Object.assign(f, memory.f, { els: new Set(memory.f.els), rars: new Set(memory.f.rars), fx: new Set(memory.f.fx || []), does: new Set(memory.f.does || []), kws: new Set(memory.f.kws || []) });
  let open = !!(memory && memory.open);
  const remember = () => { if (memory) { memory.f = { ...f, els: [...f.els], rars: [...f.rars], fx: [...f.fx], does: [...f.does], kws: [...f.kws] }; memory.open = open; } };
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

  const flip = (set, k) => { if (set.has(k)) set.delete(k); else set.add(k); };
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
      line('Effect', ...TIMINGS.map(([k, l]) => chip(l, f.fx.has(k), () => { flip(f.fx, k); fire(); }))),
      line('Does', ...DOES.map(([k, l]) => chip(l, f.does.has(k), () => { flip(f.does, k); fire(); }))),
      line('Keyword', ...KWS.map(([k, l]) => chip(l, f.kws.has(k), () => { flip(f.kws, k); fire(); }))),
      h('p.cf-note', 'Several choices on one line show cards with any of them; choices on different lines must all match.'),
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
    for (const k of f.fx) out.push(TIMINGS.find(([x]) => x === k)[1]);
    for (const k of f.does) out.push(DOES.find(([x]) => x === k)[1]);
    for (const k of f.kws) out.push(KWS.find(([x]) => x === k)[1]);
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
    Object.assign(f, { kind: 'all', els: new Set(), arch: 'all', rars: new Set(), tier: 'all', own: defaults.own ?? false, deck: 'all', fresh: false, fx: new Set(), does: new Set(), kws: new Set() });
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
    if (f.fx.size || f.does.size || f.kws.size) {
      const tags = effectTags(id);
      if (f.fx.size && ![...f.fx].some((k) => tags.has(k))) return false;
      if (f.does.size && ![...f.does].some((k) => tags.has(k))) return false;
      if (f.kws.size && ![...f.kws].some((k) => tags.has('kw:' + k))) return false;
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
      case 'hp': return (B.hp ?? -1) - (A.hp ?? -1) || typeKey(a) - typeKey(b);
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
    // Is a search typed or any filter picked?
    filtered: () => !!f.q || active().length > 0,
    state: f,
  };
}
