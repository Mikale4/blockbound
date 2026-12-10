// The 3D duel field: a voxel platform, card slabs, voxel units standing on them, and effects.
// The human is always player 0, at the bottom of the screen.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Vox } from './vox.js';
import { CARDS, slotLocked } from '../engine/core.js';
import { modelGroup, animateModel, cardTexture, backTexture, VOXEL, modelInfo } from './art.js';

export const CARD_W = 0.96, CARD_H = 1.34, CARD_T = 0.05;
export const GAP = 1.44;
const ROW = { unit: 1.02, back: 2.66, mid: 0 };
const MARGIN = 0.42;
// Piles beside the rows, as in Master Duel: the Terrain zone and the Forge on the left, the grave
// and the deck on the right, and the banished pile lying sideways on the centre line by the grave.
// The opponent's side is the same turned round. [column, row, scale]
export const PILES = { terrain: [-3, 'unit', 1], forge: [-3, 'back', 1], grave: [3, 'unit', 1], deck: [3, 'back', 1], banished: [3, 'mid', 0.6] };
const PILE_LIST = ['deck', 'forge', 'grave', 'banished'];
// Half the size of a zone's floor tile.
const pileHalf = (zone) => (zone === 'banished' ? [(CARD_H * 0.6) / 2 + 0.05, (CARD_W * 0.6) / 2 + 0.05] : [(GAP - 0.14) / 2, (GAP - 0.14) / 2]);

const THEMES = {
  plain: { top: [0x3b4a6e, 0x34405f], mine: 0x2f5fa8, theirs: 0xa83f4f, rim: 0x1c2238, bg: ['#24305c', '#0d1020'], deco: 'pillars', accent: 0x8fb8ff },
  lava: { top: [0x4a2a24, 0x3a201c], mine: 0xc8553d, theirs: 0x8c2a1f, rim: 0x1e1210, bg: ['#5a2018', '#140806'], deco: 'lava', accent: 0xff7a2c },
  water: { top: [0x1d4f8c, 0x18406f], mine: 0x2f7fd8, theirs: 0x2fa39a, rim: 0x0d1f3a, bg: ['#164a7a', '#06101f'], deco: 'coral', accent: 0x7ffcff },
  forest: { top: [0x3f6b34, 0x355c2c], mine: 0x5fa03e, theirs: 0x8a6a45, rim: 0x1f2a17, bg: ['#2f5a34', '#0c140c'], deco: 'trees', accent: 0xffd23c },
  quarry: { top: [0x6b6a62, 0x5f5e57], mine: 0x9aa3a8, theirs: 0xa0826a, rim: 0x2b2a26, bg: ['#5a5850', '#141412'], deco: 'rocks', accent: 0x7cf0ff },
  temple: { top: [0xc9c3b5, 0xb9b3a5], mine: 0xd9a03c, theirs: 0x8fb8d8, rim: 0x5f645e, bg: ['#6a7aa8', '#1a1f38'], deco: 'columns', accent: 0xffe066 },
  void: { top: [0x2e1f4a, 0x261a3e], mine: 0x7a55b0, theirs: 0x9b4dff, rim: 0x120c1f, bg: ['#2a1450', '#07040f'], deco: 'graves', accent: 0xff4fd8 },
  ice: { top: [0xbfdbe8, 0xaecfdf], mine: 0x5fa8cf, theirs: 0x8f7ab0, rim: 0x3a5a6f, bg: ['#5f8fb0', '#0f1f2f'], deco: 'icicles', accent: 0x9ff7ff },
  storm: { top: [0x3b4252, 0x333a48], mine: 0x9fb82a, theirs: 0x6f7c99, rim: 0x15171f, bg: ['#3a4060', '#07080f'], deco: 'pylons', accent: 0xd8ff3a },
  cosmos: { top: [0x24183f, 0x1e1436], mine: 0xb05be6, theirs: 0xff7ad9, rim: 0x0a0618, bg: ['#2a1048', '#030108'], deco: 'stars', accent: 0x9ff7ff },
  crimson: { top: [0x3a1820, 0x30141b], mine: 0x9a2a3a, theirs: 0x5a3d8f, rim: 0x14060a, bg: ['#5a1020', '#0a0204'], deco: 'graves', accent: 0xff4f6a },
  foundry: { top: [0x5a4a3a, 0x4e4032], mine: 0xd9a03c, theirs: 0x8f958c, rim: 0x2b2018, bg: ['#5a3a20', '#120a04'], deco: 'chimneys', accent: 0xff9838 },
  harbor: { top: [0x7a5a3a, 0x6a4e32], mine: 0x2f7fd8, theirs: 0xd8432f, rim: 0x2b2018, bg: ['#1d4f8c', '#06101f'], deco: 'masts', accent: 0x9fe3ff },
  arena: { top: [0xc9a46a, 0xb8955e], mine: 0x2f5fa8, theirs: 0xa83f4f, rim: 0x6e4a28, bg: ['#8a6a45', '#1a1208'], deco: 'flags', accent: 0xffe066 },
  library: { top: [0x4a2f5a, 0x40284e], mine: 0x6a3f9a, theirs: 0x2f5fa8, rim: 0x1a1020, bg: ['#3a2050', '#08040c'], deco: 'shelves', accent: 0xffe066 },
};

// ------------------------------------------------------------------ tiny tweens
const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; },
  in: (t) => t * t * t,
  lin: (t) => t,
};

export class Board {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x3a4060, 1.9));
    const sun = new THREE.DirectionalLight(0xffffff, 2.0);
    sun.position.set(3, 10, 6);
    this.scene.add(sun);
    this.speed = 1;
    this.tweens = [];
    this.fx = [];
    this.cards = new Map(); // uid -> { group, slab, model, side, zone, slot, faceUp, pos }
    this.insets = { top: 90, bottom: 190 };
    this.shake = 0;
    this.theme = null;
    this.time = 0;
    this.highlights = new Map();
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.buildPickPlanes();
    this.buildFloaters();
    this.setTheme('plain');
    this.resize();
    this.last = performance.now();
    this.running = true;
    const loop = () => { if (!this.running) return; requestAnimationFrame(loop); this.frame(); };
    requestAnimationFrame(loop);
  }

  dispose() { this.running = false; this.renderer.dispose(); }

  // -------------------------------------------------------------- layout
  // Screen side: 0 = bottom (human), 1 = top (opponent).
  slotPos(side, zone, slot) {
    if (PILES[zone]) {
      const [col, row] = PILES[zone];
      const k = side === 0 ? 1 : -1;
      return new THREE.Vector3(col * GAP * k, 0.12, ROW[row] * k);
    }
    const x = (slot - 2) * GAP;
    const z = side === 0 ? ROW[zone] : -ROW[zone];
    return new THREE.Vector3(x, 0.12, z);
  }

  resize() {
    const W = this.canvas.clientWidth || window.innerWidth, H = this.canvas.clientHeight || window.innerHeight;
    this.W = W; this.H = H;
    this.renderer.setSize(W, H, false);
    this.fit();
  }

  setInsets(top, bottom) { this.insets = { top, bottom }; this.fit(); }

  fit() {
    const { W, H } = this;
    if (!W || !H) return;
    const cam = this.camera;
    cam.aspect = W / H;
    cam.clearViewOffset();
    const portrait = H > W * 1.1;
    const tilt = portrait ? 0.5 : 0.62; // radians from straight down
    const target = new THREE.Vector3(0, 0, 0.15);
    const half = 3.5 * GAP + MARGIN, deep = ROW.back + GAP / 2 + MARGIN * 0.6;
    const pts = [];
    for (const x of [-half, half]) for (const z of [-deep, deep]) { pts.push(new THREE.Vector3(x, 0, z)); pts.push(new THREE.Vector3(x * 0.8, 1.1, z)); }
    const safe = { top: this.insets.top, bottom: H - this.insets.bottom, left: 6, right: W - 6 };
    const sw = safe.right - safe.left, sh = Math.max(80, safe.bottom - safe.top);
    const place = (d) => {
      cam.position.set(target.x, target.y + Math.cos(tilt) * d, target.z + Math.sin(tilt) * d);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        const v = p.clone().project(cam);
        const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      return { x0, x1, y0, y1 };
    };
    let lo = 2, hi = 80, box = null;
    for (let i = 0; i < 32; i++) {
      const d = (lo + hi) / 2;
      const b = place(d);
      if (b.x1 - b.x0 <= sw && b.y1 - b.y0 <= sh) hi = d; else lo = d;
    }
    box = place(hi);
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    const tx = (safe.left + safe.right) / 2, ty = (safe.top + safe.bottom) / 2;
    cam.setViewOffset(W, H, cx - tx, cy - ty, W, H);
    cam.updateProjectionMatrix();
    this.camBase = cam.position.clone();
  }

  // World point -> CSS pixels.
  toScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.W, y: (-p.y * 0.5 + 0.5) * this.H, z: p.z };
  }

  // -------------------------------------------------------------- field build
  buildPickPlanes() {
    this.picks = [];
    const geo = new THREE.PlaneGeometry(GAP * 0.96, GAP * 0.96);
    geo.rotateX(-Math.PI / 2);
    for (const side of [0, 1]) for (const zone of ['unit', 'back']) for (let slot = 0; slot < 5; slot++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const m = new THREE.Mesh(geo, mat);
      const p = this.slotPos(side, zone, slot);
      m.position.set(p.x, 0.135, p.z);
      m.userData = { side, zone, slot };
      m.renderOrder = 2;
      this.root.add(m);
      this.picks.push(m);
    }
    // Locked zones: a red cross over the slot while a zone lock holds it.
    this.lockMarks = [];
    const bar = new THREE.PlaneGeometry(GAP * 0.8, GAP * 0.09);
    bar.rotateX(-Math.PI / 2);
    for (const side of [0, 1]) for (const zone of ['unit', 'back']) for (let slot = 0; slot < 5; slot++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0xff3b4a, transparent: true, opacity: 0.75, depthWrite: false });
      for (const r of [Math.PI / 4, -Math.PI / 4]) { const m = new THREE.Mesh(bar, mat); m.rotation.y = r; g.add(m); }
      const p = this.slotPos(side, zone, slot);
      g.position.set(p.x, 0.14, p.z);
      g.visible = false;
      g.userData = { side, zone, slot };
      this.root.add(g);
      this.lockMarks.push(g);
    }
    for (const side of [0, 1]) for (const zone of Object.keys(PILES)) {
      const [hx, hz] = pileHalf(zone);
      const g2 = new THREE.PlaneGeometry(hx * 2, hz * 2);
      g2.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      const p = this.slotPos(side, zone, 0);
      m.position.set(p.x, 0.135, p.z);
      m.userData = { side, zone, slot: 0 };
      m.renderOrder = 2;
      this.root.add(m);
      this.picks.push(m);
    }
  }

  buildBase(theme) {
    if (this.base) { this.root.remove(this.base); this.base.geometry.dispose(); }
    if (this.deco) { this.root.remove(this.deco); this.deco.geometry.dispose(); }
    const T = THEMES[theme];
    const v = new Vox();
    const S = 0.125; // metres per voxel
    const W = 7 * GAP + 2 * MARGIN, D = 2 * (ROW.back + GAP / 2 + MARGIN);
    const nx = Math.ceil(W / S), nz = Math.ceil(D / S);
    const tileHalf = (GAP - 0.14) / 2;
    const zone = (x, z) => {
      const wx = (x + 0.5) * S - nx * S / 2, wz = (z + 0.5) * S - nz * S / 2;
      for (const side of [0, 1]) for (const zn of ['unit', 'back']) {
        const zc = side === 0 ? ROW[zn] : -ROW[zn];
        const dz = Math.abs(wz - zc);
        if (dz > tileHalf) continue;
        for (let k = 0; k < 5; k++) {
          const dx = Math.abs(wx - (k - 2) * GAP);
          if (dx <= tileHalf) return { side, zn, edge: dx > tileHalf - S * 1.01 || dz > tileHalf - S * 1.01 };
        }
      }
      // The pile zones: darker tiles with a bright rim.
      for (const side of [0, 1]) for (const pz of Object.keys(PILES)) {
        const p = this.slotPos(side, pz, 0);
        const [hx, hz] = pileHalf(pz);
        const dx = Math.abs(wx - p.x), dz = Math.abs(wz - p.z);
        if (dx <= hx && dz <= hz) return { side, zn: 'pile', edge: dx > hx - S * 1.01 || dz > hz - S * 1.01 };
      }
      return null;
    };
    const midZ = Math.floor(nz / 2);
    for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) {
      const rim = x === 0 || z === 0 || x === nx - 1 || z === nz - 1;
      const zn = zone(x, z);
      v.set(x, -2, z, T.rim);
      if (rim) { v.set(x, -1, z, T.rim).set(x, 0, z, T.rim); continue; }
      if (zn) {
        const col = zn.side === 0 ? T.mine : T.theirs;
        v.set(x, -1, z, T.top[1]);
        if (zn.zn === 'pile') v.set(x, 0, z, zn.edge ? shade(col, 1.2) : shade(col, ((x >> 1) + (z >> 1)) & 1 ? 0.5 : 0.56));
        else v.set(x, 0, z, zn.edge ? shade(col, 1.35) : shade(col, ((x >> 1) + (z >> 1)) & 1 ? 0.92 : 1));
      } else if (Math.abs(z - midZ + 0.5) < 1) {
        v.set(x, -1, z, T.accent);
      } else {
        v.set(x, -1, z, ((x >> 2) + (z >> 2)) & 1 ? T.top[0] : T.top[1]);
      }
    }
    const g = v.geometry({ scale: S, jitter: 0.05 });
    g.translate(-nx * S / 2, 0, -nz * S / 2);
    this.base = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.base.position.y = 0.12 - S;
    this.root.add(this.base);
    this.deco = new THREE.Mesh(decoGeometry(T, W, D), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.root.add(this.deco);
  }

  setTheme(theme) {
    theme = THEMES[theme] ? theme : 'plain';
    if (theme === this.theme) return;
    this.theme = theme;
    this.buildBase(theme);
    const T = THEMES[theme];
    const stage = this.canvas.parentElement;
    if (stage) stage.style.background = `radial-gradient(120% 80% at 50% 40%, ${T.bg[0]}, ${T.bg[1]})`;
    if (this.floaters) {
      const c = new THREE.Color(T.accent);
      for (let i = 0; i < this.floaters.count; i++) this.floaters.setColorAt(i, c.clone().multiplyScalar(0.28 + (i % 5) * 0.07));
      this.floaters.instanceColor.needsUpdate = true;
    }
  }

  buildFloaters() {
    const n = 40;
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    this.floatData = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = 6.5 + (i % 7) * 0.9;
      this.floatData.push({ a, r: r + 1.5, y: -2.5 - (i % 5) * 1.3, s: 0.35 + (i % 4) * 0.25, sp: 0.03 + (i % 3) * 0.02 });
      m.setColorAt(i, new THREE.Color(0x8fb8ff));
    }
    this.floaters = m;
    this.root.add(m);
  }

  // -------------------------------------------------------------- cards
  makeCard(uid, id) {
    const group = new THREE.Group();
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x15171f });
    const faceMat = new THREE.MeshLambertMaterial({ map: cardTexture(id) });
    const backMat = new THREE.MeshLambertMaterial({ map: backTexture() });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(CARD_W, CARD_T, CARD_H), [sideMat, sideMat, faceMat, backMat, sideMat, sideMat]);
    slab.position.y = CARD_T / 2;
    group.add(slab);
    this.root.add(group);
    const rec = { uid, id, group, slab, model: null, side: null, zone: null, slot: -1, faceUp: null, pos: null, busy: false };
    this.cards.set(uid, rec);
    return rec;
  }

  ensureModel(rec) {
    if (rec.model) return rec.model;
    const d = CARDS[rec.id];
    if (!d || d.kind !== 'unit') return null;
    const g = modelGroup(rec.id);
    const info = modelInfo(rec.id);
    const h = info.box.y1 - Math.min(0, info.box.y0);
    const span = Math.max(info.box.x1 - info.box.x0, info.box.z1 - info.box.z0);
    // Fit the model to the card: taller for higher tiers, never wider than the zone.
    const want = 1.1 + Math.min(d.tier, 9) * 0.075 + (d.mono ? 0.15 : 0);
    let s = (want * (g.userData.size > 1.2 ? 1.08 : 1)) / Math.max(h * 0.85, 12);
    s = Math.min(s, 1.7 / span);
    g.scale.setScalar(s);
    g.userData.baseScale = s;
    rec.model = g;
    rec.group.add(g);
    return g;
  }

  // Bring the 3D field in line with the duel state. `instant` skips tweens.
  sync(s, instant = false) {
    const seen = new Set();
    for (const side of [0, 1]) {
      const P = s.players[side];
      for (const zone of ['unit', 'back']) {
        P[zone === 'unit' ? 'units' : 'back'].forEach((uid, slot) => {
          if (uid == null) return;
          const c = s.cards[uid];
          seen.add(uid);
          let rec = this.cards.get(uid);
          const fresh = !rec;
          if (!rec) rec = this.makeCard(uid, c.id);
          if (rec.id !== c.id) { rec.id = c.id; }
          this.placeCard(rec, side, zone, slot, c.faceUp, c.pos, instant || (!fresh && rec.busy));
          if (fresh && !instant) this.enterCard(rec, side);
        });
      }
    }
    // Each player has their own terrain; the arena takes the look of the active player's (or the other one).
    const up = [0, 1].map((side) => s.terrains[side]).filter((u) => u != null && s.cards[u]);
    for (const uid of up) {
      const tc = s.cards[uid];
      seen.add(uid);
      let rec = this.cards.get(uid);
      const fresh = !rec;
      if (!rec) rec = this.makeCard(uid, tc.id);
      this.placeCard(rec, tc.side, 'terrain', 0, true, 'atk', instant || (!fresh && rec.busy));
      if (fresh && !instant) this.enterCard(rec, tc.side);
    }
    const lead = s.terrains[s.active] ?? s.terrains[1 - s.active];
    this.setTheme(lead != null && s.cards[lead] ? CARDS[s.cards[lead].id].theme || 'plain' : 'plain');
    this.syncPiles(s);
    for (const g of this.lockMarks || []) { const u = g.userData; g.visible = slotLocked(s, u.side, u.zone, u.slot); }
    for (const [uid, rec] of this.cards) {
      if (!seen.has(uid)) this.removeCard(uid);
    }
  }

  placeCard(rec, side, zone, slot, faceUp, pos, instant) {
    const p = this.slotPos(side, zone, slot);
    const rotY = pos === 'def' && zone === 'unit' ? Math.PI / 2 : 0;
    const rotZ = faceUp ? 0 : Math.PI;
    const changed = rec.side !== side || rec.zone !== zone || rec.slot !== slot || rec.faceUp !== faceUp || rec.pos !== pos;
    rec.side = side; rec.zone = zone; rec.slot = slot; rec.faceUp = faceUp; rec.pos = pos;
    const showModel = zone === 'unit' && faceUp;
    const d = CARDS[rec.id];
    if (showModel && d && d.kind === 'unit') {
      const m = this.ensureModel(rec);
      const facing = side === 0 ? Math.PI : 0;
      m.rotation.y = pos === 'def' ? facing + (side === 0 ? -1 : 1) * 1.1 : facing + (side === 0 ? 0.35 : -0.35);
      const target = m.userData.baseScale * (pos === 'def' ? 0.78 : 1);
      if (instant || !changed) m.scale.setScalar(target);
      else this.tween(m.scale, { x: target, y: target, z: target }, 0.25);
      m.visible = true;
      m.position.y = CARD_T;
    } else if (rec.model) {
      rec.model.visible = false;
    }
    if (!changed && !instant) {
      // An animation that was cut short (say, an attack that began before the unit finished
      // dropping in) can leave a card off its slot. Nothing else moves it, so bring it home.
      const pos3 = rec.group.position;
      if (!rec.busy && pos3.distanceToSquared(p) > 1e-4 && !this.tweens.some((t) => t.obj === pos3)) this.tween(pos3, { x: p.x, y: p.y, z: p.z }, 0.25, ease.out);
      return;
    }
    if (instant || rec.busy) {
      rec.group.position.copy(p);
      rec.group.rotation.set(0, rotY, 0);
      rec.slab.rotation.set(0, 0, rotZ);
    } else {
      this.tween(rec.group.position, { x: p.x, y: p.y, z: p.z }, 0.3, ease.out);
      this.tween(rec.group.rotation, { y: rotY }, 0.3, ease.out);
      this.tween(rec.slab.rotation, { z: rotZ }, 0.3, ease.out);
    }
  }

  // Deck, Forge, grave and banished piles: a stack as thick as the pile, showing the top card of the
  // grave and the banished pile, and card backs for the deck and the Forge.
  syncPiles(s) {
    if (!this.piles) this.piles = new Map();
    for (const side of [0, 1]) {
      const P = s.players[side];
      for (const zone of PILE_LIST) {
        const list = P[zone] || [];
        let pile = this.piles.get(side + zone);
        if (!pile) { pile = this.makePile(side, zone); this.piles.set(side + zone, pile); }
        const n = list.length;
        pile.group.visible = n > 0;
        const h = Math.min(0.36, 0.03 + n * 0.006);
        pile.slab.scale.y = h / CARD_T;
        pile.slab.position.y = h / 2;
        const top = (zone === 'grave' || zone === 'banished') && n && s.cards[list[n - 1]] ? s.cards[list[n - 1]].id : null;
        if (top !== pile.top) { pile.top = top; pile.face.map = top ? cardTexture(top) : backTexture(); pile.face.needsUpdate = true; }
      }
    }
  }

  makePile(side, zone) {
    const sc = PILES[zone][2];
    const group = new THREE.Group();
    const sideMat = new THREE.MeshLambertMaterial({ color: zone === 'banished' ? 0x5a3d8f : 0x15171f });
    const face = new THREE.MeshLambertMaterial({ map: backTexture() });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(CARD_W * sc, CARD_T, CARD_H * sc), [sideMat, sideMat, face, sideMat, sideMat, sideMat]);
    group.add(slab);
    group.position.copy(this.slotPos(side, zone, 0));
    if (zone === 'banished') group.rotation.y = Math.PI / 2;
    this.root.add(group);
    return { group, slab, face, top: undefined };
  }

  // Screen position at the inner edge of a pile (towards the middle of the field), for its count.
  pileAnchor(side, zone) {
    const p = this.slotPos(side, zone, 0);
    const sc = PILES[zone][2];
    const depth = zone === 'banished' ? CARD_W * sc : CARD_H * sc;
    p.z += (side === 0 ? -1 : 1) * (depth / 2 + 0.02);
    return this.toScreen(p);
  }

  enterCard(rec, side) {
    const target = this.slotPos(rec.side, rec.zone, rec.slot);
    rec.group.position.set(target.x * 0.3, 2.6, side === 0 ? 5.5 : -5.5);
    rec.group.rotation.x = side === 0 ? -0.8 : 0.8;
    this.tween(rec.group.position, { x: target.x, y: target.y, z: target.z }, 0.35, ease.out);
    this.tween(rec.group.rotation, { x: 0 }, 0.35, ease.out);
  }

  removeCard(uid) {
    const rec = this.cards.get(uid);
    if (!rec) return;
    this.cards.delete(uid);
    const g = rec.group;
    this.tween(g.position, { y: g.position.y + 0.6 }, 0.25, ease.out);
    this.tween(g.scale, { x: 0.01, y: 0.01, z: 0.01 }, 0.25, ease.in).then(() => {
      this.root.remove(g);
      rec.slab.geometry.dispose();
      rec.slab.material[2].dispose();
      rec.slab.material[3].dispose();
      rec.slab.material[0].dispose();
    });
  }

  // Menu backdrop: a few units standing on the field, turning slowly.
  showcase(ids) {
    if (this.show) { this.root.remove(this.show); this.show = null; }
    if (!ids || !ids.length) return;
    const g = new THREE.Group();
    ids.forEach((id, i) => {
      const m = modelGroup(id);
      const info = modelInfo(id);
      const h = info.box.y1 - Math.min(0, info.box.y0);
      const span = Math.max(info.box.x1 - info.box.x0, info.box.z1 - info.box.z0);
      const s = Math.min(1.9 / Math.max(h, 12), 2.2 / span) * (i === 1 ? 1.25 : 1);
      m.scale.setScalar(s);
      const x = (i - (ids.length - 1) / 2) * 2.4;
      m.position.set(x, 0.12, i === 1 ? -0.2 : 0.4);
      m.rotation.y = -x * 0.18;
      g.add(m);
    });
    this.show = g;
    this.root.add(g);
  }

  clear() {
    this.showcase(null);
    if (this.piles) for (const p of this.piles.values()) p.group.visible = false;
    for (const uid of [...this.cards.keys()]) {
      const rec = this.cards.get(uid);
      this.root.remove(rec.group);
    }
    this.cards.clear();
    this.setTheme('plain');
  }

  cardPos(uid) {
    const rec = this.cards.get(uid);
    return rec ? rec.group.position.clone() : null;
  }

  // Screen position of the bottom edge of a card, for labels.
  labelAnchor(uid) {
    const rec = this.cards.get(uid);
    if (!rec) return null;
    const p = rec.group.position.clone();
    const def = rec.pos === 'def';
    p.z += (def ? CARD_W : CARD_H) / 2 + 0.02;
    return this.toScreen(p);
  }

  zoneAnchor(side, zone, slot) { return this.toScreen(this.slotPos(side, zone, slot)); }

  // -------------------------------------------------------------- picking and highlights
  pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x, y }, this.camera);
    // Units stand up off the card, so test their models too.
    let best = null;
    const hitModels = [];
    for (const rec of this.cards.values()) if (rec.model && rec.model.visible) hitModels.push(rec.model);
    const mh = ray.intersectObjects(hitModels, true);
    if (mh.length) {
      let o = mh[0].object;
      while (o && !o.userData.id) o = o.parent;
      for (const rec of this.cards.values()) if (rec.model && (rec.model === o || rec.model === o?.parent)) best = { side: rec.side, zone: rec.zone, slot: rec.slot };
    }
    if (!best) {
      const hits = ray.intersectObjects(this.picks, false);
      if (hits.length) best = { ...hits[0].object.userData };
    }
    return best;
  }

  highlight(list) {
    // list: [{ side, zone, slot, color }]
    for (const m of this.picks) m.userData.hl = null;
    for (const h of list) {
      const m = this.picks.find((p) => p.userData.side === h.side && p.userData.zone === h.zone && p.userData.slot === h.slot);
      if (m) m.userData.hl = h.color || 0xffe066;
    }
  }

  // -------------------------------------------------------------- tweens and frame loop
  tween(obj, to, dur, fn = ease.out) {
    return new Promise((resolve) => {
      const from = {};
      for (const k in to) from[k] = obj[k];
      this.tweens = this.tweens.filter((t) => !(t.obj === obj && Object.keys(t.to).some((k) => k in to)));
      this.tweens.push({ obj, from, to, dur: Math.max(0.001, dur / this.speed), t: 0, fn, resolve });
    });
  }
  wait(sec) { return new Promise((r) => setTimeout(r, (sec * 1000) / this.speed)); }

  frame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    for (const tw of this.tweens.slice()) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      const e = tw.fn(k);
      for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e;
      if (k >= 1) { this.tweens.splice(this.tweens.indexOf(tw), 1); tw.resolve(); }
    }
    for (const rec of this.cards.values()) if (rec.model && rec.model.visible) animateModel(rec.model, this.time, rec.pos === 'def' ? 0.4 : 1);
    if (this.show) for (const m of this.show.children) animateModel(m, this.time, 1);
    for (const m of this.picks) {
      const hl = m.userData.hl;
      if (hl) { m.material.color.setHex(hl); m.material.opacity = 0.35 + Math.sin(this.time * 6) * 0.15; }
      else m.material.opacity = 0;
    }
    if (this.floaters) {
      const o = new THREE.Object3D();
      this.floatData.forEach((f, i) => {
        f.a += f.sp * dt;
        o.position.set(Math.cos(f.a) * f.r, f.y + Math.sin(this.time * 0.7 + i) * 0.4, Math.sin(f.a) * f.r * 0.8);
        o.rotation.set(this.time * 0.3 + i, this.time * 0.2, 0);
        o.scale.setScalar(f.s);
        o.updateMatrix();
        this.floaters.setMatrixAt(i, o.matrix);
      });
      this.floaters.instanceMatrix.needsUpdate = true;
    }
    this.stepFx(dt);
    if (this.camBase) {
      this.shake = Math.max(0, this.shake - dt * 2.5);
      const s = this.shake * 0.12;
      this.camera.position.set(this.camBase.x + (Math.random() - 0.5) * s, this.camBase.y + (Math.random() - 0.5) * s, this.camBase.z + (Math.random() - 0.5) * s);
    }
    this.renderer.render(this.scene, this.camera);
  }

  // -------------------------------------------------------------- effects
  stepFx(dt) {
    for (const f of this.fx.slice()) {
      f.t += dt * this.speed;
      if (f.step(f, dt * this.speed) === false || f.t >= f.life) {
        this.root.remove(f.obj);
        if (f.dispose) f.dispose();
        this.fx.splice(this.fx.indexOf(f), 1);
      }
    }
  }

  // Cubes thrown out from a point.
  burst(pos, color = 0xffe066, n = 24, power = 1) {
    const cols = Array.isArray(color) ? color : [color];
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    const parts = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, up = 0.6 + Math.random() * 1.6;
      parts.push({ p: pos.clone().add(new THREE.Vector3(0, 0.3, 0)), v: new THREE.Vector3(Math.cos(a) * (0.8 + Math.random()) * power, up * power * 1.4, Math.sin(a) * (0.8 + Math.random()) * power), s: 0.6 + Math.random() * 0.9 });
      mesh.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    }
    this.root.add(mesh);
    const o = new THREE.Object3D();
    this.fx.push({
      obj: mesh, t: 0, life: 0.9,
      step: (f, dt) => {
        const k = 1 - f.t / f.life;
        parts.forEach((q, i) => {
          q.v.y -= 6 * dt;
          q.p.addScaledVector(q.v, dt);
          if (q.p.y < 0.12) { q.p.y = 0.12; q.v.y *= -0.3; q.v.x *= 0.7; q.v.z *= 0.7; }
          o.position.copy(q.p);
          o.rotation.set(f.t * 5 + i, f.t * 3, 0);
          o.scale.setScalar(q.s * Math.max(0.01, k));
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
      dispose: () => { mesh.geometry.dispose(); mesh.material.dispose(); },
    });
  }

  // Break a unit's model into its voxels.
  shatter(uid) {
    const rec = this.cards.get(uid);
    if (!rec) return;
    const pos = rec.group.position.clone();
    const color = [];
    if (rec.model && rec.model.visible) {
      const info = modelInfo(rec.id);
      const cells = [];
      for (const part of info.parts) part.vox.each((x, y, z, c) => cells.push([x + part.at[0], y + part.at[1], z + part.at[2], c]));
      const step = Math.max(1, Math.floor(cells.length / 260));
      const pick = cells.filter((_, i) => i % step === 0);
      const s = rec.model.scale.x;
      const n = pick.length;
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
      const cx = (info.box.x0 + info.box.x1) / 2, cz = (info.box.z0 + info.box.z1) / 2;
      const rot = rec.model.rotation.y;
      const parts = pick.map(([x, y, z, c], i) => {
        mesh.setColorAt(i, new THREE.Color(c));
        const lx = (x - cx) * s, lz = (z - cz) * s;
        const wx = lx * Math.cos(rot) + lz * Math.sin(rot), wz = -lx * Math.sin(rot) + lz * Math.cos(rot);
        const p = new THREE.Vector3(pos.x + wx, pos.y + CARD_T + y * s, pos.z + wz);
        const v = new THREE.Vector3(wx * 4 + (Math.random() - 0.5) * 2, 1 + Math.random() * 3, wz * 4 + (Math.random() - 0.5) * 2);
        return { p, v, s: s * step ** 0.33 * 1.1 };
      });
      rec.model.visible = false;
      this.root.add(mesh);
      const o = new THREE.Object3D();
      this.fx.push({
        obj: mesh, t: 0, life: 1.3,
        step: (f, dt) => {
          const k = Math.min(1, (f.life - f.t) / 0.5);
          parts.forEach((q, i) => {
            q.v.y -= 9 * dt;
            q.p.addScaledVector(q.v, dt);
            if (q.p.y < 0.13) { q.p.y = 0.13; q.v.y *= -0.35; q.v.x *= 0.6; q.v.z *= 0.6; }
            o.position.copy(q.p);
            o.rotation.set(f.t * 4 + i, f.t * 2, 0);
            o.scale.setScalar(q.s * Math.max(0.01, k));
            o.updateMatrix();
            mesh.setMatrixAt(i, o.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
        },
        dispose: () => { mesh.geometry.dispose(); mesh.material.dispose(); },
      });
    } else {
      color.push(0x9aa3b5, 0xdff1ff);
      this.burst(pos, color, 26, 0.9);
    }
    this.shake = Math.max(this.shake, 0.6);
  }

  ring(pos, color = 0xffe066, size = 1.6, life = 0.6) {
    const geo = new THREE.RingGeometry(0.4, 0.55, 32);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pos).add(new THREE.Vector3(0, 0.2, 0));
    this.root.add(m);
    this.fx.push({
      obj: m, t: 0, life,
      step: (f) => { const k = f.t / f.life; m.scale.setScalar(0.5 + k * size * 2); mat.opacity = 0.9 * (1 - k); },
      dispose: () => { geo.dispose(); mat.dispose(); },
    });
  }

  pillar(pos, color = 0xffe066, life = 0.9) {
    const geo = new THREE.CylinderGeometry(0.55, 0.7, 5, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pos).add(new THREE.Vector3(0, 2.5, 0));
    this.root.add(m);
    this.fx.push({
      obj: m, t: 0, life,
      step: (f) => { const k = f.t / f.life; m.scale.set(1 - k * 0.6, 1, 1 - k * 0.6); mat.opacity = 0.7 * (1 - k); },
      dispose: () => { geo.dispose(); mat.dispose(); },
    });
  }

  // -------------------------------------------------------------- choreography
  async summonFx(uid, how) {
    const rec = this.cards.get(uid);
    if (!rec) return;
    const d = CARDS[rec.id];
    const col = elColor(d);
    const pos = rec.group.position.clone();
    if (rec.model && rec.model.visible) {
      const m = rec.model;
      const s = m.scale.x;
      m.scale.setScalar(0.01);
      this.tween(m.scale, { x: s, y: s, z: s }, 0.45, ease.back);
    }
    if (how === 'stack') { this.pillar(pos, col, 1.2); this.burst(pos, [col, 0xffffff, 0xffe066], 40, 1.3); this.shake = 0.7; }
    else if (how === 'offer' || d.tier >= 5) { this.pillar(pos, col, 0.8); this.burst(pos, [col, 0xffffff], 30, 1.1); this.shake = 0.4; }
    else if (how === 'token') this.burst(pos, [0x86c456, 0xc8e07a], 12, 0.6);
    else this.burst(pos, [col, 0xffffff], 20, 0.9);
    this.ring(pos, col, 1.2);
    await this.wait(0.45);
  }

  async activateFx(uid) {
    const rec = this.cards.get(uid);
    if (!rec) return;
    const pos = rec.zone ? this.slotPos(rec.side, rec.zone, rec.slot) : rec.group.position.clone();
    const d = CARDS[rec.id];
    const col = d.kind === 'trap' ? 0xff5d8a : d.kind === 'spell' ? 0x45e0d0 : elColor(d);
    this.tween(rec.group.position, { y: 0.5 }, 0.15).then(() => this.tween(rec.group.position, { y: pos.y }, 0.2));
    this.ring(pos, col, 1.4);
    this.burst(pos, [col, 0xffffff], 14, 0.6);
  }

  async attackFx(a, d, side) {
    const rec = this.cards.get(a);
    if (!rec) return;
    // Lunge from and back to the unit's slot, not wherever it is mid-animation.
    const from = rec.zone ? this.slotPos(rec.side, rec.zone, rec.slot) : rec.group.position.clone();
    const to = d != null && this.cards.get(d) ? this.cards.get(d).group.position.clone() : new THREE.Vector3(from.x * 0.5, 0.12, side === 0 ? -3.6 : 3.6);
    const dir = to.clone().sub(from);
    const hitAt = from.clone().addScaledVector(dir, 0.78);
    rec.busy = true;
    if (rec.model) {
      const ang = Math.atan2(dir.x, dir.z);
      rec.model.rotation.y = ang;
    }
    await this.tween(rec.group.position, { y: 0.6, z: from.z - Math.sign(dir.z) * 0.25 }, 0.18, ease.out);
    await this.tween(rec.group.position, { x: hitAt.x, y: 0.4, z: hitAt.z }, 0.2, ease.in);
    this.burst(to, [0xffffff, 0xffe066, 0xff9838], 18, 1);
    this.ring(to, 0xffffff, 1.4, 0.4);
    this.shake = Math.max(this.shake, 0.5);
    this.tween(rec.group.position, { x: from.x, y: from.y, z: from.z }, 0.3, ease.inOut).then(() => {
      rec.busy = false;
      if (rec.model) { const facing = rec.side === 0 ? Math.PI : 0; rec.model.rotation.y = rec.pos === 'def' ? facing + (rec.side === 0 ? -1 : 1) * 1.1 : facing + (rec.side === 0 ? 0.35 : -0.35); }
    });
    await this.wait(0.12);
  }

  async stackFx(mats, monoSide) {
    const center = new THREE.Vector3(0, 0.5, monoSide === 0 ? ROW.unit : -ROW.unit);
    const moves = [];
    for (const u of mats) {
      const rec = this.cards.get(u);
      if (!rec) continue;
      rec.busy = true;
      moves.push(this.tween(rec.group.position, { x: center.x, y: 1.2 + moves.length * 0.4, z: center.z }, 0.4, ease.inOut));
    }
    await Promise.all(moves);
    this.burst(center, [0xffe066, 0xffffff, 0x7cf0ff], 36, 1.3);
    this.pillar(center, 0xffe066, 1);
    this.shake = 0.6;
    await this.wait(0.2);
  }

  offerFx(uids) {
    for (const u of uids) {
      const rec = this.cards.get(u);
      if (!rec) continue;
      const p = rec.group.position.clone();
      this.burst(p, [0xb9a7ff, 0xffffff], 20, 0.8);
      this.pillar(p, 0xb9a7ff, 0.6);
    }
  }
}

function shade(hex, k) {
  const c = new THREE.Color(hex);
  c.r = Math.min(1, c.r * k); c.g = Math.min(1, c.g * k); c.b = Math.min(1, c.b * k);
  return c.getHex();
}

export function elColor(d) {
  return { ember: 0xff7a2c, tide: 0x5cc6ff, grove: 0x8ee66a, stone: 0xd8d2c2, lumen: 0xffe066, umbra: 0xc49cff, frost: 0xbff4ff, volt: 0xd8ff3a, aether: 0xff86dd }[d && d.el] || 0xffe066;
}

// Decorations around the platform for each terrain.
function decoGeometry(T, w, dpt) {
  const v = new Vox();
  const S = 0.25;
  const hw = Math.ceil(w / S / 2) + 2, hd = Math.ceil(dpt / S / 2) + 2;
  let seed = 7;
  const r = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const spots = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 4;
    const t = r() * 2 - 1;
    let x, z;
    if (side === 0) { x = Math.round(t * hw); z = -hd - 1 - Math.floor(r() * 4); }
    else if (side === 1) { x = Math.round(t * hw); z = hd + 1 + Math.floor(r() * 3); }
    else if (side === 2) { x = -hw - 1 - Math.floor(r() * 4); z = Math.round(t * hd); }
    else { x = hw + 1 + Math.floor(r() * 4); z = Math.round(t * hd); }
    spots.push([x, z]);
  }
  for (const [x, z] of spots) {
    const k = r();
    switch (T.deco) {
      case 'lava': {
        const h = 2 + Math.floor(k * 5);
        v.box(x, -4, z, x + 1, h - 4, z + 1, 0x3a201c);
        v.box(x, h - 3, z, x + 1, h - 3, z + 1, k > 0.5 ? 0xff7a2c : 0xffb259);
        break;
      }
      case 'coral': {
        const h = 2 + Math.floor(k * 6);
        const col = [0xff8f8f, 0xc77dff, 0x7ffcff, 0xffd23c][Math.floor(k * 4)];
        v.box(x, -4, z, x, h - 4, z, col).set(x + 1, h - 5, z, col).set(x - 1, h - 6, z, col);
        break;
      }
      case 'trees': {
        const h = 3 + Math.floor(k * 4);
        v.box(x, -4, z, x, h - 4, z, 0x6e4a28);
        v.blob(x + 0.5, h - 2.5, z + 0.5, 2, 2, 2, k > 0.5 ? 0x4f9a3e : 0x5fc55a);
        break;
      }
      case 'rocks': {
        v.blob(x + 0.5, -3, z + 0.5, 1.5 + k * 1.5, 1.2 + k, 1.5 + k, k > 0.6 ? 0x8f958c : 0x6b6a62);
        if (k > 0.7) v.set(x, -1, z, 0x7cf0ff);
        break;
      }
      case 'columns': {
        const h = 4 + Math.floor(k * 5);
        v.box(x, -4, z, x + 1, h - 4, z + 1, 0xe9e4d4).box(x - 1, h - 3, z - 1, x + 2, h - 3, z + 2, 0xd9a03c);
        break;
      }
      case 'graves': {
        if (k > 0.5) v.box(x, -4, z, x + 1, -1, z, 0x5f645e).set(x, 0, z, 0x5f645e);
        else v.box(x, -4, z, x, -2, z, 0x3d2466).set(x, -1, z, 0xff4fd8);
        break;
      }
      case 'icicles': {
        const h = 2 + Math.floor(k * 6);
        v.box(x, -4, z, x + 1, h - 5, z + 1, k > 0.5 ? 0xdff4ff : 0xaecfdf).set(x, h - 4, z, 0xffffff);
        break;
      }
      case 'pylons': {
        const h = 4 + Math.floor(k * 5);
        v.box(x, -4, z, x, h - 4, z, 0x5a6272).box(x - 1, h - 4, z, x + 1, h - 4, z, 0x5a6272);
        if (k > 0.4) v.set(x, h - 3, z, 0xd8ff3a);
        break;
      }
      case 'stars': {
        const h = Math.floor(k * 8);
        v.set(x, h - 2, z, k > 0.6 ? 0xffffff : k > 0.3 ? 0xff9fe8 : 0x9ff7ff);
        if (k > 0.75) v.set(x + 1, h - 2, z, 0xffffff).set(x, h - 1, z, 0xffffff);
        break;
      }
      case 'chimneys': {
        const h = 3 + Math.floor(k * 6);
        v.box(x, -4, z, x + 1, h - 4, z + 1, 0x6e4a28).box(x, h - 3, z, x + 1, h - 3, z + 1, 0x3b2a1e);
        if (k > 0.5) v.set(x, h - 2, z, 0xff9838);
        break;
      }
      case 'masts': {
        // Dock posts, and now and then a mast with a furled sail.
        const h = k > 0.75 ? 9 + Math.floor(k * 4) : 1 + Math.floor(k * 3);
        v.box(x, -4, z, x, h - 4, z, 0x6e4a28);
        if (h > 6) v.box(x - 2, h - 7, z, x + 2, h - 7, z, 0x8a5a34).box(x - 1, h - 9, z, x + 1, h - 8, z, 0xf2e6c8);
        else v.set(x, h - 3, z, 0x9aa3b5);
        break;
      }
      case 'flags': {
        const h = 3 + Math.floor(k * 5);
        v.box(x, -4, z, x + 1, h - 4, z + 1, 0xc9a46a).box(x, h - 3, z, x + 1, h - 3, z + 1, 0xe8dcc0);
        if (k > 0.4) v.box(x, h - 2, z, x, h + 1, z, 0x6e4a28).box(x + 1, h, z, x + 2, h + 1, z, k > 0.7 ? 0xd8432f : 0x2f7fd8);
        break;
      }
      case 'shelves': {
        const h = 3 + Math.floor(k * 5);
        v.box(x, -4, z, x + 1, h - 4, z + 1, 0x3b2a1e);
        for (let y = -3; y < h - 4; y += 2) v.set(x, y, z, [0xd8432f, 0x2f7fd8, 0x5fa03e, 0xffe066][(y + 8) % 4]);
        if (k > 0.8) v.set(x, h - 3, z, 0xffe066);
        break;
      }
      default: {
        const h = 2 + Math.floor(k * 6);
        v.box(x, -4, z, x + 1, h - 6, z + 1, 0x232a4a).box(x, h - 5, z, x + 1, h - 5, z + 1, shade(T.accent, 0.5));
      }
    }
  }
  const g = v.geometry({ scale: S, jitter: 0.08 });
  return g;
}
