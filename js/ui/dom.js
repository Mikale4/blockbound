// Small DOM helpers.

// h('div.card.big#id', { onclick, style, dataset, ...attrs }, ...children)
export function h(spec, attrs, ...kids) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) {
    if (attrs != null) kids.unshift(attrs);
    attrs = {};
  }
  const m = spec.match(/^([a-z0-9-]*)((?:[.#][\w-]+)*)$/i);
  const el = document.createElement((m && m[1]) || 'div');
  if (m && m[2]) {
    for (const part of m[2].match(/[.#][\w-]+/g)) {
      if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
    }
  }
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'class') el.className += ' ' + v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

// Tap and long-press on one element without the two firing together.
// Only the main button counts: a right-click means "back" (see App.back), not a tap.
export function press(el, { tap, hold, holdMs = 420 }) {
  let timer = null, held = false, down = false, sx = 0, sy = 0;
  el.addEventListener('pointerdown', (e) => {
    down = e.button === 0;
    if (!down) return;
    held = false; sx = e.clientX; sy = e.clientY;
    if (hold) timer = setTimeout(() => { held = true; hold(e); }, holdMs);
  });
  const cancel = () => { clearTimeout(timer); timer = null; };
  el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 12) cancel(); });
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('pointercancel', () => { cancel(); down = false; });
  el.addEventListener('pointerup', (e) => {
    const wasHeld = held;
    cancel();
    if (!down || e.button !== 0) return;
    down = false;
    if (!wasHeld && tap && Math.hypot(e.clientX - sx, e.clientY - sy) <= 12) tap(e);
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  return el;
}

let toastTimer = null;
export function toast(text, ms = 2200) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), ms);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const fmt = (n) => Number(n).toLocaleString('en-US');
