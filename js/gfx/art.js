// Card art: voxel models turned into meshes for the board and into thumbnails for card faces.
import * as THREE from '../../vendor/three/three.module.min.js';
import { CARDS } from '../engine/core.js';
import { buildModel } from './models.js';
import { buildIcon } from './icons.js';

export const VOXEL = 1 / 14;
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const geoCache = new Map();

export const EL_COLORS = {
  ember: ['#ff8a4d', '#a3261b'], tide: ['#5cc6ff', '#1a4a9a'], grove: ['#8ee66a', '#24683a'],
  stone: ['#d8d2c2', '#5f645e'], lumen: ['#fff1a8', '#c98a1c'], umbra: ['#c49cff', '#2e1a5a'],
  frost: ['#e4fbff', '#3f8fb0'], volt: ['#e8ff6a', '#4a5a14'], aether: ['#ffb0ea', '#4a1a6a'],
};
export const KIND_COLORS = {
  unit: ['#c9a46a', '#6b4a28'], mono: ['#4b5470', '#1c2030'], spell: ['#45c7c0', '#11655f'], trap: ['#e0566b', '#6e1a35'],
};

function specOf(id) {
  const d = CARDS[id];
  if (!d) return { kind: 'icon', build: () => buildIcon({ i: 'cube', c: 0x888888, c2: 0x444444, a: 0xffffff }) };
  if (d.art && d.art[0] === 'icon') return { kind: 'icon', build: () => buildIcon(d.art[1]) };
  return { kind: 'unit', build: () => buildModel(d.art) };
}

// Geometry for each part of a card's model, built once.
function geometryFor(id) {
  let g = geoCache.get(id);
  if (!g) {
    const spec = specOf(id);
    const m = spec.build();
    g = {
      kind: spec.kind, size: m.size || 1,
      parts: m.parts.map((p) => ({ geo: p.vox.geometry(), at: p.at, anim: p.anim, vox: p.vox })),
    };
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (const p of g.parts) {
      p.geo.computeBoundingBox();
      const b = p.geo.boundingBox;
      x0 = Math.min(x0, b.min.x + p.at[0]); x1 = Math.max(x1, b.max.x + p.at[0]);
      y0 = Math.min(y0, b.min.y + p.at[1]); y1 = Math.max(y1, b.max.y + p.at[1]);
      z0 = Math.min(z0, b.min.z + p.at[2]); z1 = Math.max(z1, b.max.z + p.at[2]);
    }
    g.box = { x0, y0, z0, x1, y1, z1 };
    geoCache.set(id, g);
  }
  return g;
}

// A fresh group for card `id`. Scale is in voxels; the caller scales the group.
export function modelGroup(id) {
  const g = geometryFor(id);
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);
  // Centre on x/z, feet on the ground.
  const cx = (g.box.x0 + g.box.x1) / 2, cz = (g.box.z0 + g.box.z1) / 2;
  inner.position.set(-cx, g.kind === 'icon' ? -g.box.y0 : -Math.min(0, g.box.y0), -cz);
  const anims = [];
  for (const p of g.parts) {
    const pivot = new THREE.Group();
    pivot.position.set(p.at[0], p.at[1], p.at[2]);
    const mesh = new THREE.Mesh(p.geo, material);
    pivot.add(mesh);
    inner.add(pivot);
    if (p.anim) anims.push({ pivot, anim: p.anim });
  }
  root.userData = { anims, kind: g.kind, box: g.box, size: g.size, inner, id };
  return root;
}

export function modelHeight(id) {
  const g = geometryFor(id);
  return g.box.y1 - Math.min(0, g.box.y0);
}
export function modelInfo(id) { return geometryFor(id); }

// Idle motion: wings flap, tails sway, heads bob, icons turn.
export function animateModel(group, t, energy = 1) {
  const u = group.userData;
  if (!u || !u.anims) return;
  const ph = (u.id ? u.id.length * 1.7 : 0);
  for (const a of u.anims) {
    const p = a.pivot;
    switch (a.anim) {
      case 'wingL': p.rotation.z = Math.sin(t * 4 + ph) * 0.35 * energy; break;
      case 'wingR': p.rotation.z = -Math.sin(t * 4 + ph) * 0.35 * energy; break;
      case 'tail': p.rotation.y = Math.sin(t * 2 + ph) * 0.3 * energy; break;
      case 'head': p.rotation.x = Math.sin(t * 2.2 + ph) * 0.06 * energy; p.position.y = p.position.y; break;
      case 'armL': p.rotation.x = Math.sin(t * 2 + ph) * 0.12 * energy; break;
      case 'armR': p.rotation.x = -Math.sin(t * 2 + ph) * 0.12 * energy; break;
      case 'cape': p.rotation.x = 0.1 + Math.sin(t * 2.5 + ph) * 0.06 * energy; break;
      case 'lid': p.rotation.x = -0.25 - Math.abs(Math.sin(t * 3 + ph)) * 0.35 * energy; break;
      case 'spin': p.rotation.y = t * 0.8; break;
      case 'icon': p.rotation.y = Math.sin(t * 1.2 + ph) * 0.35; break;
      default: break;
    }
  }
  if (u.inner) u.inner.position.y = (u.kind === 'icon' ? -u.box.y0 : -Math.min(0, u.box.y0)) + Math.sin(t * 2 + ph) * 0.35 * energy;
}

// ------------------------------------------------------------------ thumbnails
let thumb = null;
function thumbRig() {
  if (thumb) return thumb;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(256, 256, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.9);
  rim.position.set(-6, 3, -4);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 400);
  thumb = { canvas, renderer, scene, camera };
  return thumb;
}

const plinths = new Map();
function plinth(el) {
  if (plinths.has(el)) return plinths.get(el);
  const top = new THREE.Color(EL_COLORS[el] ? EL_COLORS[el][0] : '#cccccc');
  const side = new THREE.Color(EL_COLORS[el] ? EL_COLORS[el][1] : '#666666');
  const g = new THREE.Group();
  for (let x = -6; x < 6; x++) for (let z = -6; z < 6; z++) {
    const d = Math.hypot(x + 0.5, z + 0.5);
    if (d > 6.2) continue;
    const h = 1 + ((x * 7 + z * 13) & 1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1), new THREE.MeshLambertMaterial({ color: d > 5 ? side : top.clone().lerp(side, ((x + z) & 1) * 0.18) }));
    m.position.set(x + 0.5, -h / 2, z + 0.5);
    g.add(m);
  }
  plinths.set(el, g);
  return g;
}

// Thumbnails are kept for the most recently used cards only (a Map keeps insertion order, so the first
// key is the oldest): scrolling through every card in the game must not keep 2400 images in memory.
// A card whose thumbnail was dropped is simply drawn again when it is needed.
const ART_KEEP = 500;
const artUrls = new Map();
const waiting = new Map();
let queue = [];
let pumping = false;
function keepArt(id, url) {
  artUrls.delete(id);
  artUrls.set(id, url);
  while (artUrls.size > ART_KEEP) artUrls.delete(artUrls.keys().next().value);
}
// How much art is held, for tests and checks.
export const artInfo = () => ({ thumbs: artUrls.size, models: geoCache.size, gpu: thumb ? thumb.renderer.info.memory.geometries : 0 });

function renderThumb(id) {
  const { renderer, scene, camera, canvas } = thumbRig();
  const d = CARDS[id];
  // A model built only for its thumbnail is thrown away afterwards (board models stay cached):
  // otherwise every card ever shown in a list would keep its geometry, on the GPU too.
  const keep = geoCache.has(id);
  const group = modelGroup(id);
  const info = geometryFor(id);
  const isIcon = info.kind === 'icon';
  animateModel(group, 0.6, 0);
  const holder = new THREE.Group();
  holder.add(group);
  let base = null;
  if (!isIcon) {
    base = plinth(d ? d.el : 'stone');
    const s = Math.max(1, (info.box.x1 - info.box.x0) / 11, (info.box.z1 - info.box.z0) / 11);
    base.scale.set(s, 1, s);
    holder.add(base);
  }
  scene.add(holder);
  const b = info.box;
  const w = b.x1 - b.x0, h = b.y1 - Math.min(0, b.y0), dpt = b.z1 - b.z0;
  const radius = isIcon ? Math.max(w, h) * 0.62 + 1.5 : Math.max(Math.hypot(w, dpt) * 0.4, h * 0.6, 6) + 1.2;
  const fov = (camera.fov * Math.PI) / 180;
  const dist = radius / Math.tan(fov / 2) * 1.02;
  const yaw = isIcon ? 0.35 : 0.62, pitch = isIcon ? 0.12 : 0.36;
  const cy = isIcon ? h / 2 : h * 0.48;
  camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, cy + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(0, cy, 0);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  scene.remove(holder);
  if (base) holder.remove(base);
  if (!keep) {
    for (const p of geoCache.get(id).parts) p.geo.dispose();
    geoCache.delete(id);
  }
  return url;
}

function pump() {
  if (pumping) return;
  pumping = true;
  const step = () => {
    const t0 = performance.now();
    while (queue.length && performance.now() - t0 < 12) {
      const id = queue.shift();
      if (artUrls.has(id)) continue;
      let url = '';
      try { url = renderThumb(id); } catch (e) { console.warn('art failed', id, e); }
      keepArt(id, url);
      const cbs = waiting.get(id) || [];
      waiting.delete(id);
      for (const cb of cbs) cb(url);
    }
    if (queue.length) requestAnimationFrame(step);
    else pumping = false;
  };
  requestAnimationFrame(step);
}

// Calls cb(url) once the art is ready (synchronously if it already is). Returns the url if ready.
export function withArt(id, cb, urgent = false) {
  if (artUrls.has(id)) { const url = artUrls.get(id); keepArt(id, url); if (cb) cb(url); return url; }
  if (cb) { if (!waiting.has(id)) waiting.set(id, []); waiting.get(id).push(cb); }
  const at = queue.indexOf(id);
  // Urgent requests jump the queue, even if the card was already waiting further back.
  if (urgent) { if (at > 0) queue.splice(at, 1); if (at !== 0) queue.unshift(id); } else if (at < 0) queue.push(id);
  pump();
  return null;
}
export const artReady = (id) => artUrls.get(id) || null;
export function preloadArt(ids) { for (const id of ids) withArt(id, null); }

// ------------------------------------------------------------------ card face textures for the board
const texCache = new Map();
const imgCache = new Map();
function loadImg(url) {
  let im = imgCache.get(url);
  if (!im) { im = new Image(); im.src = url; imgCache.set(url, im); }
  return im;
}

export function frameColors(d) {
  if (d.kind === 'unit') return d.mono ? KIND_COLORS.mono : KIND_COLORS.unit;
  return KIND_COLORS[d.kind];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawCardFace(ctx, id, W = 256, H = 358) {
  const d = CARDS[id];
  const [f0, f1] = frameColors(d);
  const el = d.el && EL_COLORS[d.el] ? EL_COLORS[d.el] : ['#9fb3c8', '#3b4a5e'];
  ctx.clearRect(0, 0, W, H);
  roundRect(ctx, 0, 0, W, H, 16);
  ctx.fillStyle = '#12141c';
  ctx.fill();
  const gr = ctx.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, f0); gr.addColorStop(1, f1);
  roundRect(ctx, 7, 7, W - 14, H - 14, 11);
  ctx.fillStyle = gr;
  ctx.fill();
  // art window
  const ax = 18, ay = 52, aw = W - 36, ah = 206;
  const ag = ctx.createLinearGradient(0, ay, 0, ay + ah);
  ag.addColorStop(0, el[0]); ag.addColorStop(1, el[1]);
  ctx.fillStyle = '#12141c';
  ctx.fillRect(ax - 4, ay - 4, aw + 8, ah + 8);
  ctx.fillStyle = d.kind === 'unit' ? ag : (d.kind === 'spell' ? '#1b5f73' : '#5a1a35');
  ctx.fillRect(ax, ay, aw, ah);
  const url = artUrls.get(id);
  if (url) {
    const im = loadImg(url);
    if (im.complete && im.naturalWidth) {
      const s = Math.min(aw, ah) * 1.04;
      ctx.drawImage(im, ax + (aw - s) / 2, ay + (ah - s) / 2 + 4, s, s);
    }
  }
  // name
  ctx.fillStyle = 'rgba(10,12,20,0.78)';
  roundRect(ctx, 14, 12, W - 28, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  let fs = 22;
  ctx.font = `700 ${fs}px Rubik, system-ui, sans-serif`;
  while (ctx.measureText(d.name).width > W - 60 && fs > 12) { fs--; ctx.font = `700 ${fs}px Rubik, system-ui, sans-serif`; }
  ctx.textBaseline = 'middle';
  ctx.fillText(d.name, 22, 30);
  // element gem
  if (d.el) {
    ctx.fillStyle = el[1]; ctx.fillRect(W - 40, 18, 22, 22);
    ctx.fillStyle = el[0]; ctx.fillRect(W - 37, 21, 16, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(W - 37, 21, 6, 6);
  }
  // tier pips
  if (d.kind === 'unit') {
    for (let i = 0; i < d.tier; i++) {
      const x = W - 30 - i * 17, y = 266;
      ctx.fillStyle = '#7a4d10'; ctx.fillRect(x, y, 13, 13);
      ctx.fillStyle = '#ffd24a'; ctx.fillRect(x + 2, y + 2, 9, 9);
    }
    ctx.fillStyle = 'rgba(10,12,20,0.78)';
    roundRect(ctx, 14, 290, W - 28, 52, 6); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = '700 26px Rubik, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillText(`${d.atk}`, 26, 317);
    ctx.textAlign = 'right'; ctx.fillText(`${d.hp}`, W - 26, 317);
    ctx.textAlign = 'left';
    ctx.font = '600 13px Rubik, system-ui, sans-serif';
    ctx.fillStyle = '#ffb259'; ctx.fillText('ATK', 26, 300);
    ctx.fillStyle = '#7fe08a'; ctx.textAlign = 'right'; ctx.fillText('HP', W - 26, 300);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = 'rgba(10,12,20,0.78)';
    roundRect(ctx, 14, 290, W - 28, 52, 6); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = '700 22px Rubik, system-ui, sans-serif';
    ctx.textAlign = 'center';
    const sub = { normal: '', quick: 'Quick ', equip: 'Equip ', cont: 'Lasting ', terrain: 'Terrain ' }[d.sub] || '';
    ctx.fillText(`${sub}${d.kind === 'spell' ? 'Spell' : 'Trap'}`.toUpperCase(), W / 2, 317);
    ctx.textAlign = 'left';
  }
}

export function cardTexture(id) {
  let t = texCache.get(id);
  if (t) return t;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 358;
  const ctx = canvas.getContext('2d');
  drawCardFace(ctx, id);
  t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(id, t);
  withArt(id, (url) => {
    const im = loadImg(url);
    const done = () => { drawCardFace(ctx, id); t.needsUpdate = true; };
    if (im.complete) done(); else im.onload = done;
  }, true);
  return t;
}

let backTex = null;
export function backTexture() {
  if (backTex) return backTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 358;
  const ctx = canvas.getContext('2d');
  drawCardBack(ctx, 256, 358);
  backTex = new THREE.CanvasTexture(canvas);
  backTex.colorSpace = THREE.SRGBColorSpace;
  return backTex;
}

export function drawCardBack(ctx, W, H) {
  roundRect(ctx, 0, 0, W, H, 16);
  ctx.fillStyle = '#12141c'; ctx.fill();
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#2b3a78'); g.addColorStop(1, '#151a3a');
  roundRect(ctx, 7, 7, W - 14, H - 14, 11);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,90,0.55)'; ctx.lineWidth = 4;
  roundRect(ctx, 18, 18, W - 36, H - 36, 8); ctx.stroke();
  // isometric cube emblem
  const cx = W / 2, cy = H / 2, s = 46;
  const face = (pts, col) => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
  face([[cx, cy - s], [cx + s, cy - s / 2], [cx, cy], [cx - s, cy - s / 2]], '#ffe58a');
  face([[cx - s, cy - s / 2], [cx, cy], [cx, cy + s], [cx - s, cy + s / 2]], '#f2b53a');
  face([[cx + s, cy - s / 2], [cx, cy], [cx, cy + s], [cx + s, cy + s / 2]], '#c98a1c');
  ctx.fillStyle = 'rgba(255,214,90,0.25)';
  for (let i = 0; i < 6; i++) ctx.fillRect(30 + i * 34, 34, 12, 12), ctx.fillRect(30 + i * 34, H - 46, 12, 12);
}
