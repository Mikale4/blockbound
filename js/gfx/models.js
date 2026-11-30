// Voxel creatures for unit cards, built in code from a handful of body plans.
// Each builder returns { parts: [{ vox, at: [x, y, z], anim }] } with +Z facing forward and
// y = 0 on the ground. Cells are mirrored across x = 0 with the *S helpers.
import { Vox } from './vox.js';

const INK = 0x20232b, WHITE = 0xf7f5ee, BONE = 0xe8e4dc, GOLD = 0xf2c14e, GOLD_D = 0xb98a22;

function rng(seed) {
  let s = seed | 0 || 1;
  return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
}

function speckle(v, color, n, seed = 1) {
  const cells = [];
  v.each((x, y, z) => cells.push([x, y, z]));
  const r = rng(seed);
  for (let i = 0; i < n && cells.length; i++) {
    const [x, y, z] = cells[Math.floor(r() * cells.length)];
    v.set(x, y, z, color);
  }
}

// Thick line between two points (cell-centre space), radius r.
function line(v, x0, y0, z0, x1, y1, z1, c, r = 0.6) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0, z1 - z0) * 2) + 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.blob(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, r, r, r, c);
  }
}
function lineS(v, x0, y0, z0, x1, y1, z1, c, r) {
  line(v, x0, y0, z0, x1, y1, z1, c, r);
  line(v, -x0, y0, z0, -x1, y1, z1, c, r);
}

const one = (vox, extra = {}) => ({ parts: [{ vox, at: [0, 0, 0] }], ...extra });

// ------------------------------------------------------------------ dragon
function drake(o) {
  const { c, c2, c3, a } = o;
  const neck = o.neck ?? 1;
  const v = new Vox();
  v.blob(0, 6, 0, 3.3, 2.9, 4.7, c);
  v.paint(-4, 3, -5, 3, 4, 5, c3);
  // legs
  v.boxS(1, 0, 2, 2, 4, 3, c2).boxS(1, 0, -3, 2, 4, -2, c2);
  v.boxS(1, 0, 4, 2, 0, 4, c3).boxS(1, 0, -1, 2, 0, -1, c3);
  // neck and head
  for (let i = 0; i <= neck + 1; i++) v.box(-1, 7 + i, 3 + i, 0, 8 + i, 4 + i, c);
  const hy = 9 + neck, hz = 5 + neck;
  v.box(-2, hy, hz, 1, hy + 2, hz + 3, c);
  v.box(-1, hy, hz + 4, 0, hy + 1, hz + 5, c);
  v.box(-2, hy - 1, hz + 1, 1, hy - 1, hz + 4, c3);
  v.set(-2, hy + 2, hz + 2, a).set(1, hy + 2, hz + 2, a);
  v.set(-1, hy + 1, hz + 5, INK).set(0, hy + 1, hz + 5, INK);
  if (o.horns !== false) v.setS(1, hy + 3, hz, c3).setS(1, hy + 4, hz - 1, c3).setS(2, hy + 4, hz - 1, c3);
  if (o.crown) v.boxS(0, hy + 3, hz + 1, 1, hy + 3, hz + 2, GOLD).setS(1, hy + 4, hz + 2, GOLD).setS(0, hy + 4, hz + 1, a);
  if (o.spikes) for (let z = -4; z <= 3; z += 2) v.box(-1, 9, z, 0, 9, z, a);
  else for (let z = -3; z <= 2; z += 3) v.box(-1, 9, z, 0, 9, z, c2);
  if (o.armor) {
    v.paint(-4, 5, -3, 3, 8, 3, (x, y, z) => ((x + z) & 1 ? c : c2));
    v.boxS(3, 6, -2, 3, 7, 2, c2).setS(3, 7, 0, a);
  }
  // tail
  const tail = new Vox();
  line(tail, 0, 0, 0, 0, -1.5, -4, c, 1.3);
  line(tail, 0, -1.5, -4, 0, -2.5, -8, c, 0.9);
  line(tail, 0, -2.5, -8, 0, -2.6, -10.5, c2, 0.6);
  tail.set(-1, -1, -11, a).set(0, -1, -11, a).set(0, 0, -11, a);
  const parts = [{ vox: v, at: [0, 0, 0] }, { vox: tail, at: [0, 6, -4], anim: 'tail' }];
  if (o.wings) {
    const w = new Vox();
    for (let i = 0; i < 8; i++) {
      const span = Math.max(1, 6 - Math.abs(i - 3));
      for (let z = -span; z <= 1; z++) w.set(i, Math.floor(i / 2), z, (i + z) % 3 === 0 ? c : c2);
      w.set(i, Math.floor(i / 2) + 1, 1, c3);
    }
    const wr = new Vox();
    w.each((x, y, z, col) => wr.set(-x - 1, y, z, col));
    parts.push({ vox: w, at: [3, 8, 0], anim: 'wingL' }, { vox: wr, at: [-3, 8, 0], anim: 'wingR' });
  }
  return { parts };
}

function egg(o) {
  const { c, c2, c3, a } = o;
  const v = new Vox();
  // nest
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * Math.PI * 2;
    v.set(Math.round(Math.cos(t) * 4.5) - 1, 0, Math.round(Math.sin(t) * 4.5) - 1, i % 3 ? 0x8a5a34 : 0x6e4a28);
    v.set(Math.round(Math.cos(t + 0.3) * 4) - 1, 1, Math.round(Math.sin(t + 0.3) * 4) - 1, 0x9a6a3c);
  }
  v.blob(0, 5.5, 0, 3.2, 4.6, 3.2, c);
  speckle(v, c2, 26, 4);
  v.paint(-3, 1, -3, 2, 2, 2, 0x6e4a28);
  // a glowing crack
  for (const [x, y] of [[-2, 7], [-1, 6], [0, 7], [1, 6], [2, 7]]) v.set(x, y, 3, a);
  v.set(-1, 9, 0, c3).set(0, 10, 0, a).set(-1, 10, -1, c3);
  return one(v);
}

function lizard(o) {
  const { c, c2, c3, a } = o;
  const v = new Vox();
  v.blob(0, 3.2, 0, 2.6, 2, 4.2, c);
  v.paint(-3, 1, -5, 2, 2, 5, c3);
  v.boxS(2, 0, 2, 3, 2, 3, c2).boxS(2, 0, -3, 3, 2, -2, c2);
  v.box(-2, 3, 4, 1, 5, 7, c).box(-1, 3, 8, 0, 4, 8, c);
  v.set(-2, 5, 6, INK).set(1, 5, 6, INK).set(-2, 6, 6, WHITE).set(1, 6, 6, WHITE);
  for (let z = -3; z <= 3; z += 2) v.set(-1, 5, z, c2).set(0, 5, z, c2);
  const tail = new Vox();
  line(tail, 0, 0, 0, 0, 0, -5, c, 1);
  line(tail, 0, 0, -5, 0, 2, -8, c, 0.7);
  tail.blob(0, 4, -8.5, 1.4, 2, 1.4, a).blob(0, 4.5, -8.5, 0.8, 1.4, 0.8, 0xffffff);
  tail.set(0, 6, -9, 0xff7a2c);
  return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: tail, at: [0, 3, -4], anim: 'tail' }] };
}

// ------------------------------------------------------------------ beasts
function beast(o) {
  const { c, c2, c3, a } = o;
  const bulk = o.bulk || 0;
  const v = new Vox();
  const bw = 3 + bulk * 0.6, bh = 2.8 + bulk * 0.7, bl = 4.6 + bulk * 0.5;
  const by = 5.5 + bulk * 0.5;
  v.blob(0, by, 0, bw, bh, bl, c);
  v.paint(-5, by - bh, -6, 4, by - bh + 1, 6, c3);
  const legH = Math.round(by - bh + 1);
  v.boxS(1 + bulk, 0, 2, 2 + bulk, legH, 3 + Math.floor(bulk / 2), c2).boxS(1 + bulk, 0, -3 - Math.floor(bulk / 2), 2 + bulk, legH, -2, c2);
  // head
  const hy = Math.round(by + 0.5), hz = Math.round(bl) - 1;
  const hw = 3 + (bulk > 1 ? 1 : 0);
  v.box(-hw, hy, hz, hw - 1, hy + 3, hz + 4, c);
  v.box(-2, hy, hz + 5, 1, hy + 1, hz + 6, c3);
  v.set(-1, hy + 1, hz + 7, INK).set(0, hy + 1, hz + 7, INK);
  v.set(-hw + 1, hy + 2, hz + 5, INK).set(hw - 2, hy + 2, hz + 5, INK);
  v.set(-hw + 1, hy + 3, hz + 5, o.shadow ? a : WHITE).set(hw - 2, hy + 3, hz + 5, o.shadow ? a : WHITE);
  if (o.shadow) v.set(-hw + 1, hy + 2, hz + 5, a).set(hw - 2, hy + 2, hz + 5, a);
  if (o.ears === 'point') v.boxS(hw - 2, hy + 4, hz + 1, hw - 1, hy + 5, hz + 2, c).setS(hw - 1, hy + 6, hz + 1, c2);
  if (o.ears === 'round') v.boxS(hw - 1, hy + 4, hz + 1, hw - 1, hy + 4, hz + 2, c2);
  if (o.ears === 'long') v.boxS(hw - 2, hy + 4, hz + 1, hw - 2, hy + 9, hz + 2, c).boxS(hw - 2, hy + 5, hz + 2, hw - 2, hy + 8, hz + 2, o.a || c2);
  if (o.tusks) v.setS(2, hy, hz + 6, BONE).setS(2, hy + 1, hz + 6, BONE).setS(2, hy + 2, hz + 6, BONE);
  if (o.horns) v.boxS(hw - 1, hy + 3, hz + 1, hw, hy + 3, hz + 1, BONE).setS(hw + 1, hy + 4, hz + 1, BONE).setS(hw + 1, hy + 5, hz, BONE);
  if (o.moss) {
    v.paint(-5, Math.round(by + bh) - 1, -6, 4, Math.round(by + bh) + 1, 6, 0x5fa03e);
    speckle(v, 0x86c456, 14, 9);
    v.set(-1, Math.round(by + bh) + 1, 0, 0xffd23c).set(1, Math.round(by + bh) + 1, -2, 0xff9fb8);
  }
  if (o.leaves) v.set(-2, Math.round(by + bh), -1, 0x5fa03e).set(1, Math.round(by + bh), 1, 0x86c456).set(0, Math.round(by + bh) + 1, 1, 0x5fa03e);
  if (o.trees) {
    for (const [x, z] of [[-3, -2], [2, 0], [-1, 2]]) {
      const top = Math.round(by + bh);
      v.box(x, top, z, x, top + 2, z, 0x6e4a28);
      v.blob(x + 0.5, top + 3.5, z + 0.5, 1.6, 1.4, 1.6, 0x5fc55a);
    }
  }
  if (o.shadow) speckle(v, 0x3d2466, 16, 5);
  const tail = new Vox();
  if (o.tail === 'bushy') { line(tail, 0, 0, 0, 0, 2, -4, c, 1.3); tail.blob(0, 3, -5, 1.4, 1.4, 1.4, c3); }
  else if (o.tail === 'thin') { line(tail, 0, 0, 0, 0, 1, -4, c2, 0.5); tail.set(0, 2, -5, c2); }
  else if (o.tail === 'puff') tail.blob(0, 1, -1, 1.5, 1.5, 1.5, o.c3 || WHITE);
  else tail.box(-1, 0, -1, 0, 1, 0, c);
  const parts = [{ vox: v, at: [0, 0, 0] }, { vox: tail, at: [0, Math.round(by + 1), -Math.round(bl)], anim: 'tail' }];
  if (o.wings) {
    const wl = new Vox();
    for (let i = 0; i < 7; i++) for (let j = 0; j < 8 - i; j++) wl.set(i, j - Math.floor(i / 2), 0, j === 7 - i ? a : c3);
    const wr = new Vox();
    wl.each((x, y, z, col) => wr.set(-x - 1, y, z, col));
    parts.push({ vox: wl, at: [2, Math.round(by + bh) - 1, -1], anim: 'wingL' }, { vox: wr, at: [-2, Math.round(by + bh) - 1, -1], anim: 'wingR' });
  }
  return { parts };
}

// ------------------------------------------------------------------ humanoids
function knight(o) {
  const { c, c2, c3, a } = o;
  const skin = c3;
  const body = new Vox();
  // legs
  body.boxS(0, 0, -1, 1, 4, 0, c2).boxS(0, 0, -1, 1, 0, 1, INK);
  // torso
  body.box(-3, 5, -2, 2, 10, 1, c);
  body.box(-3, 5, -2, 2, 5, 1, c2);
  body.box(-1, 7, 2, 0, 9, 2, a);
  // shoulders
  body.boxS(3, 9, -2, 4, 11, 1, c);
  if (o.crystal) body.boxS(4, 11, -1, 4, 13, 0, a);
  // head
  const head = new Vox();
  const hy = 0;
  if (o.head === 'fish') {
    head.box(-3, hy, -3, 2, hy + 5, 3, skin);
    head.box(-2, hy, 4, 1, hy + 2, 4, skin);
    head.set(-3, hy + 3, 2, WHITE).set(2, hy + 3, 2, WHITE).set(-3, hy + 3, 1, INK).set(2, hy + 3, 1, INK);
    head.box(-1, hy + 6, -2, 0, hy + 7, 2, c);
    head.setS(3, hy + 2, -1, c).setS(4, hy + 3, -2, c);
  } else if (o.head === 'skull') {
    head.box(-3, hy, -3, 2, hy + 5, 2, BONE);
    head.set(-2, hy + 2, 3, INK).set(-1, hy + 2, 3, INK).set(1, hy + 2, 3, INK).set(0, hy + 2, 3, INK);
    head.box(-2, hy, 3, 1, hy, 3, BONE);
    head.set(-2, hy + 2, 3, a).set(1, hy + 2, 3, a);
  } else {
    head.box(-3, hy, -3, 2, hy + 5, 2, skin);
    head.set(-2, hy + 2, 3, INK).set(1, hy + 2, 3, INK);
    head.box(-2, hy + 2, 3, -2, hy + 3, 3, INK).box(1, hy + 2, 3, 1, hy + 3, 3, INK);
    if (o.hair) { head.box(-3, hy + 5, -3, 2, hy + 6, 2, o.hair).box(-3, hy + 1, -3, 2, hy + 5, -3, o.hair).boxS(3, hy + 3, -3, 3, hy + 5, 0, o.hair); }
    if (o.head === 'mask') head.box(-3, hy + 2, 3, 2, hy + 3, 3, a).set(-2, hy + 2, 3, INK).set(1, hy + 2, 3, INK).box(-3, hy + 4, 3, 2, hy + 4, 3, o.c2);
    // Goblin ears and a pirate's eye patch.
    if (o.ears) head.boxS(3, hy + 2, -1, 4, hy + 3, 0, skin).setS(5, hy + 4, -1, skin);
    if (o.patch) head.box(-3, hy + 2, 3, -2, hy + 3, 3, INK).box(-3, hy + 4, -3, 2, hy + 4, 3, INK);
  }
  const helm = o.helm || 'none';
  if (helm === 'visor' || helm === 'plume' || helm === 'horns' || helm === 'crown') {
    head.box(-4, hy + 3, -4, 3, hy + 6, 3, c);
    head.box(-3, hy + 3, 3, 2, hy + 3, 3, INK);
    head.set(-2, hy + 3, 3, a).set(1, hy + 3, 3, a);
    head.box(-4, hy, -4, -4, hy + 6, 1, c).box(3, hy, -4, 3, hy + 6, 1, c);
  }
  if (helm === 'plume') head.box(-1, hy + 7, -3, 0, hy + 9, 1, o.cape || a).box(-1, hy + 8, -4, 0, hy + 8, -4, o.cape || a);
  if (helm === 'horns') head.setS(4, hy + 6, 0, BONE).setS(5, hy + 7, 0, BONE).setS(5, hy + 8, -1, BONE);
  if (helm === 'crown' || helm === 'sun') {
    head.box(-3, hy + 7, -3, 2, hy + 7, 2, GOLD);
    for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2], [-1, 2], [0, -3]]) head.set(x, hy + 8, z, GOLD);
    head.set(-1, hy + 8, 2, a).set(0, hy + 8, 2, a);
  }
  if (helm === 'sun') {
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * Math.PI * 2;
      head.set(Math.round(Math.cos(t) * 6) - 1, hy + 5 + Math.round(Math.sin(t) * 6), -4, i % 2 ? GOLD : a);
    }
  }
  if (helm === 'bandana') { head.box(-3, hy + 5, -3, 2, hy + 6, 2, o.cape || a).box(-1, hy + 4, -4, 0, hy + 5, -5, o.cape || a); }
  if (helm === 'tricorn') {
    head.box(-5, hy + 6, -4, 4, hy + 6, 3, INK).box(-3, hy + 7, -3, 2, hy + 9, 2, INK).box(-3, hy + 7, -3, 2, hy + 7, 2, a);
    head.box(-6, hy + 7, -1, -5, hy + 7, 1, INK).box(4, hy + 7, -1, 5, hy + 7, 1, INK).box(-1, hy + 7, 4, 0, hy + 7, 4, INK);
    head.set(-1, hy + 9, 3, WHITE).set(0, hy + 8, 3, WHITE);
  }
  if (helm === 'hood') { head.box(-4, hy + 2, -4, 3, hy + 6, 2, o.c2).box(-4, hy + 6, -4, 3, hy + 6, 3, o.c2); head.box(-4, hy, -4, -4, hy + 5, 1, o.c2).box(3, hy, -4, 3, hy + 5, 1, o.c2); }
  if (helm === 'halo') {
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * Math.PI * 2;
      head.set(Math.round(Math.cos(t) * 3.2) - 1 + 0.5 | 0, hy + 9, Math.round(Math.sin(t) * 3.2) - 1, a);
    }
  }
  // arms
  const armL = new Vox().box(0, -6, -1, 1, 0, 0, c).box(0, -6, -1, 1, -6, 0, skin);
  const armR = new Vox().box(-2, -6, -1, -1, 0, 0, c).box(-2, -6, -1, -1, -6, 0, skin);
  // weapons in the right hand (camera side, -x), shield on the left
  const w = o.weapon || 'none';
  if (w === 'sword') { armR.box(-2, -6, 1, -1, -6, 1, GOLD_D).box(-2, -7, 2, -1, -5, 2, GOLD).box(-2, -6, 3, -1, -6, 10, 0xdff1ff); }
  if (w === 'spear' || w === 'lance') {
    armR.box(-2, -6, -4, -1, -6, 10, 0x8a5a34);
    armR.box(-2, -6, 11, -1, -6, 13, w === 'lance' ? a : 0xdff1ff).box(-2, -7, 11, -1, -5, 11, w === 'lance' ? a : 0xdff1ff);
    if (w === 'lance') armR.box(-3, -7, 4, 0, -5, 5, c2);
  }
  if (w === 'axe') { armR.box(-2, -6, 1, -1, -6, 8, 0x6e4a28); armR.box(-2, -9, 6, -1, -3, 8, 0x9aa3b5).box(-2, -8, 9, -1, -4, 9, 0xc9d3e0); armR.set(-2, -6, 7, a); }
  if (w === 'hammer') { armR.box(-2, -6, 1, -1, -6, 7, 0x6e4a28); armR.box(-3, -8, 7, 0, -4, 10, GOLD).set(-2, -6, 11, a).set(-1, -6, 11, a); }
  if (w === 'staff') { armR.box(-2, -12, 1, -1, 4, 1, 0x8a5a34); armR.blob(-1, 6, 1.5, 1.6, 1.6, 1.6, a); }
  if (w === 'bow') {
    for (let i = -5; i <= 5; i++) armR.set(-2, -6 + i, 2 + Math.round(2 - Math.abs(i) * 0.45), 0x8a5a34);
    armR.box(-2, -11, 2, -2, -1, 2, WHITE);
  }
  if (o.shield) { armL.box(2, -8, -2, 2, -2, 3, c2).box(2, -7, -1, 2, -3, 2, c).set(2, -5, 0, a).set(2, -5, 1, a); }
  // A war drum on the belly, and a banner on a pole held in the left hand.
  if (o.drum) { body.blob(-0.5, 6.5, 3.5, 2.6, 2, 1.6, 0xc9a46a); body.box(-3, 8, 3, 2, 8, 4, 0x8c2a1f).box(-3, 5, 3, 2, 5, 4, 0x8c2a1f); }
  if (o.banner) {
    armL.box(1, -6, -1, 1, 12, -1, 0x6e4a28);
    armL.box(2, 6, -1, 2, 11, 4, o.banner).box(2, 6, 4, 2, 9, 5, o.banner).set(2, 9, 1, a).set(2, 8, 2, a);
  }
  const parts = [
    { vox: body, at: [0, 0, 0] },
    { vox: head, at: [0, 11, 0], anim: 'head' },
    { vox: armL, at: [5, 11, 0], anim: 'armL' },
    { vox: armR, at: [-5, 11, 0], anim: 'armR' },
  ];
  if (o.cape) { const cape = new Vox().box(-3, -9, -1, 2, 0, -1, o.cape).box(-4, -9, -1, 3, -9, -1, o.cape); parts.push({ vox: cape, at: [0, 11, -2], anim: 'cape' }); }
  if (o.wings) {
    const wl = new Vox();
    for (let i = 0; i < 7; i++) for (let j = 0; j < 9 - i; j++) wl.set(i, j - Math.floor(i / 2), 0, j === 8 - i ? (o.crystal ? a : WHITE) : (o.crystal ? o.c2 : 0xf4f8ff));
    const wr = new Vox();
    wl.each((x, y, z, col) => wr.set(-x - 1, y, z, col));
    parts.push({ vox: wl, at: [2, 8, -3], anim: 'wingL' }, { vox: wr, at: [-2, 8, -3], anim: 'wingR' });
  }
  return { parts };
}

function mage(o) {
  const { c, c2, c3, a } = o;
  const body = new Vox();
  // robe, wide at the hem
  for (let y = 0; y <= 9; y++) {
    const r = y < 3 ? 4 : y < 6 ? 3 : 3;
    body.box(-r, y, -r + 1, r - 1, y, r - 1, c);
  }
  body.box(-4, 0, -3, 3, 0, 3, c2);
  body.box(-1, 1, 3, 0, 9, 3, c2);
  body.boxS(3, 8, -2, 4, 10, 1, c);
  const head = new Vox();
  const skin = o.bone ? BONE : c3;
  head.box(-3, 0, -3, 2, 4, 2, skin);
  if (o.bone) { head.set(-2, 2, 3, INK).set(1, 2, 3, INK).set(-2, 2, 3, a).set(1, 2, 3, a); head.box(-1, 0, 3, 0, 0, 3, INK); }
  else { head.set(-2, 2, 3, INK).set(1, 2, 3, INK); }
  const hat = o.hat || 'hood';
  if (hat === 'point') {
    head.box(-5, 5, -5, 4, 5, 4, c);
    head.box(-3, 6, -3, 2, 7, 2, c).box(-2, 8, -2, 1, 9, 1, c).box(-1, 10, -2, 0, 11, -1, c).set(-1, 12, -3, c);
    head.box(-3, 6, 2, 2, 6, 2, c2);
  } else if (hat === 'hood') {
    head.box(-4, 1, -4, 3, 6, -4, c).box(-4, 5, -4, 3, 6, 3, c).box(-4, 1, -4, -4, 5, 2, c).box(3, 1, -4, 3, 5, 2, c);
    head.set(-1, 6, 3, c2).set(0, 6, 3, c2);
  } else if (hat === 'top') {
    head.box(-4, 5, -4, 3, 5, 3, c2).box(-3, 6, -3, 2, 10, 2, c2).box(-3, 7, -3, 2, 7, 2, a);
  } else if (hat === 'mitre') {
    head.box(-3, 5, -3, 2, 8, 2, c3 === WHITE ? c : WHITE).box(-2, 9, -2, 1, 10, 1, c3 === WHITE ? c : WHITE).box(-1, 11, -1, 0, 11, 0, GOLD);
    head.box(-1, 5, 3, 0, 9, 3, GOLD).box(-2, 7, 3, 1, 7, 3, GOLD);
  } else if (hat === 'crown') {
    head.box(-3, 5, -3, 2, 5, 2, GOLD);
    for (const [x, z] of [[-3, -3], [2, -3], [-3, 2], [2, 2], [-1, 2], [0, 2]]) head.set(x, 6, z, GOLD);
    head.set(-1, 7, 2, a).set(0, 7, 2, a);
    head.box(-4, 0, -4, 3, 3, -4, c);
  }
  if (o.bone) head.box(-2, -1, 2, 1, -1, 2, BONE);
  const armL = new Vox().box(0, -5, -1, 1, 0, 1, c).box(0, -5, -1, 1, -5, 1, skin);
  const armR = new Vox().box(-2, -5, -1, -1, 0, 1, c).box(-2, -5, -1, -1, -5, 1, skin);
  if (o.staff) { armR.box(-2, -10, 2, -1, 6, 2, o.bone ? BONE : 0x8a5a34); armR.blob(-1, 8, 2.5, 1.7, 1.7, 1.7, a); armR.set(-2, 10, 2, WHITE); }
  if (o.lantern) { armR.box(-2, -7, 2, -1, -7, 2, 0x4b5263); armR.box(-3, -11, 1, 0, -8, 4, 0x4b5263); armR.box(-2, -10, 2, -1, -9, 3, a); }
  if (o.bone) { body.paint(-4, 4, 3, 3, 7, 3, BONE); for (let y = 4; y <= 7; y += 2) body.box(-3, y, 3, 2, y, 3, INK); }
  return {
    parts: [
      { vox: body, at: [0, 0, 0] },
      { vox: head, at: [0, 10, 0], anim: 'head' },
      { vox: armL, at: [5, 10, 0], anim: 'armL' },
      { vox: armR, at: [-5, 10, 0], anim: 'armR' },
    ],
  };
}

function imp(o) {
  const { c, c2, c3, a } = o;
  const v = new Vox();
  v.boxS(0, 0, -1, 1, 3, 0, c2).boxS(0, 0, 1, 1, 0, 1, INK);
  v.box(-3, 4, -2, 2, 8, 1, c);
  v.box(-2, 5, 2, 1, 7, 2, c3);
  v.boxS(3, 6, -1, 3, 8, 0, c).setS(3, 5, 0, c2).setS(3, 5, 1, BONE);
  const head = new Vox();
  head.box(-4, 0, -3, 3, 6, 3, c);
  head.set(-3, 3, 4, a).set(-2, 3, 4, a).set(2, 3, 4, a).set(1, 3, 4, a);
  head.box(-2, 1, 4, 1, 1, 4, INK).set(-2, 0, 4, WHITE).set(1, 0, 4, WHITE);
  head.setS(3, 7, 0, c3).setS(4, 8, 0, c3).setS(4, 9, -1, c3);
  head.setS(4, 4, 0, c).setS(5, 5, 0, c);
  if (o.crown) { head.box(-3, 7, -2, 2, 7, 1, GOLD); head.set(-1, 8, 1, a).set(0, 8, 1, a).setS(2, 8, -2, GOLD); }
  const tail = new Vox();
  line(tail, 0, 0, 0, 0, -1, -4, c2, 0.5);
  line(tail, 0, -1, -4, 0, 1, -6, c2, 0.5);
  tail.box(-1, 1, -8, 0, 2, -6, a);
  const wl = new Vox(), wr = new Vox();
  if (o.wings !== false) {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6 - i; j++) wl.set(i, j, 0, j === 5 - i ? c3 : c2);
    wl.each((x, y, z, col) => wr.set(-x - 1, y, z, col));
  }
  return {
    parts: [
      { vox: v, at: [0, 0, 0] },
      { vox: head, at: [0, 9, 0], anim: 'head' },
      { vox: tail, at: [0, 5, -2], anim: 'tail' },
      { vox: wl, at: [2, 6, -3], anim: 'wingL' },
      { vox: wr, at: [-2, 6, -3], anim: 'wingR' },
    ],
  };
}

// ------------------------------------------------------------------ golems and machines
function golem(o) {
  const { c, c2, c3, a } = o;
  const v = new Vox();
  if (o.round) {
    v.blob(0, 4.5, 0, 4.2, 4.2, 3.8, c);
    speckle(v, c2, 30, 2);
    v.box(-3, 5, 3, -2, 6, 3, INK).box(1, 5, 3, 2, 6, 3, INK).set(-3, 6, 3, a).set(2, 6, 3, a);
    v.boxS(1, 0, 0, 2, 1, 1, c2);
    v.set(-1, 9, 0, 0x86c456).set(0, 9, 0, 0x5fa03e).set(0, 10, 0, 0x86c456);
    return one(v);
  }
  v.boxS(1, 0, -2, 3, 5, 1, c2);
  v.box(-5, 6, -3, 4, 13, 2, c);
  v.box(-4, 5, -2, 3, 5, 1, c2);
  speckle(v, c2, 40, 7);
  if (o.windows) {
    for (const x of [-3, 2]) v.box(x, 8, 3, x, 11, 3, a).set(x, 12, 3, c3);
    v.box(-1, 7, 3, 0, 12, 3, a).box(-1, 13, 3, 0, 13, 3, c3);
  } else {
    v.box(-2, 9, 3, 1, 10, 3, c2);
  }
  // head
  v.box(-2, 14, -2, 1, 16, 2, c);
  v.box(-2, 15, 3, 1, 15, 3, INK).set(-2, 15, 3, a).set(1, 15, 3, a);
  if (o.horns) v.setS(2, 16, 0, c3).setS(3, 17, 0, c3).setS(3, 18, -1, c3);
  if (o.crown) { v.box(-3, 17, -2, 2, 17, 2, GOLD); for (const [x, z] of [[-3, -2], [2, -2], [-3, 2], [2, 2], [0, 2], [-1, 2]]) v.set(x, 18, z, GOLD); v.set(-1, 19, 2, a).set(0, 19, 2, a); }
  if (o.bone) { for (let y = 7; y <= 12; y += 2) v.box(-4, y, 3, 3, y, 3, c3); v.box(-1, 7, 3, 0, 12, 3, BONE); }
  if (o.moss) speckle(v, o.moss, 18, 3);
  const armL = new Vox().box(0, -11, -2, 3, 0, 1, c).box(0, -12, -2, 3, -11, 2, c2);
  const armR = new Vox().box(-4, -11, -2, -1, 0, 1, c).box(-4, -12, -2, -1, -11, 2, c2);
  speckle(armL, c2, 10, 3); speckle(armR, c2, 10, 4);
  if (o.crystals) {
    armL.box(1, 1, -1, 2, 3, 0, a).set(1, 4, -1, WHITE);
    armR.box(-3, 1, -1, -2, 3, 0, a).set(-2, 4, -1, WHITE);
    v.box(-1, 14, -3, 0, 17, -3, a);
  }
  if (o.shield) armL.box(4, -12, -3, 4, -1, 4, c3).box(4, -9, -2, 4, -4, 3, c2).set(4, -7, 0, a);
  if (o.gears) {
    for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; v.set(Math.round(Math.cos(t) * (i % 2 ? 3 : 2.4)) - 1, 10 + Math.round(Math.sin(t) * (i % 2 ? 3 : 2.4)), 3, i % 2 ? GOLD : GOLD_D); }
    v.set(-1, 10, 3, a);
  }
  return {
    parts: [
      { vox: v, at: [0, 0, 0] },
      { vox: armL, at: [5, 13, 0], anim: 'armL' },
      { vox: armR, at: [-5, 13, 0], anim: 'armR' },
    ],
  };
}

function bot(o) {
  const { c, c2, a } = o;
  const v = new Vox();
  if (o.type === 'tower') {
    v.box(-3, 0, -3, 2, 1, 2, c2);
    v.box(-2, 2, -2, 1, 11, 1, c);
    v.box(-3, 12, -3, 2, 15, 2, c);
    v.box(-2, 13, 3, 1, 14, 3, INK).box(-1, 13, 3, 0, 14, 3, a);
    v.boxS(3, 8, -1, 4, 9, 0, c2).boxS(5, 5, -1, 5, 9, 0, c2).boxS(5, 4, -1, 5, 4, 2, a);
    for (let y = 3; y <= 10; y += 3) v.box(-3, y, -3, 2, y, 2, c2);
    v.set(-1, 16, -1, a).set(0, 17, -1, a);
    return one(v);
  }
  if (o.type === 'cart') {
    v.box(-4, 2, -4, 3, 6, 4, c);
    v.box(-3, 7, -3, 2, 7, 3, 0x8f958c).box(-2, 8, -2, 1, 8, 1, 0x9aa3a8);
    for (const z of [-3, 2]) for (const x of [-5, 4]) v.box(x, 0, z, x, 2, z + 1, INK);
    v.box(-2, 4, 5, 1, 6, 5, c2).set(-2, 5, 5, a).set(1, 5, 5, a);
    v.box(-1, 7, 5, 0, 12, 5, c2).box(-2, 12, 5, 1, 13, 6, a);
    return one(v);
  }
  if (o.type === 'battery') {
    v.box(-3, 0, -3, 2, 9, 2, c);
    v.box(-3, 0, -3, 2, 1, 2, c2).box(-3, 8, -3, 2, 9, 2, c2);
    v.box(-1, 10, -1, 0, 11, 0, 0x9aa3b5);
    for (let y = 3; y <= 6; y++) v.box(-2, y, 3, 1, y, 3, y <= 4 + (o.charge || 1) ? a : INK);
    v.set(-1, 7, 3, a).set(0, 7, 3, a);
    return one(v);
  }
  if (o.type === 'drone') {
    v.box(-1, 0, -1, 0, 2, 0, c2);
    v.blob(0, 6, 0, 3, 2, 3, c);
    v.box(-2, 6, 3, 1, 6, 3, INK).set(-1, 6, 3, a).set(0, 6, 3, a);
    const rotor = new Vox();
    for (const [x, z] of [[-5, -5], [4, -5], [-5, 4], [4, 4]]) { rotor.box(x, 0, z, x + 1, 0, z + 1, c2); rotor.box(x - 1, 1, z, x + 2, 1, z + 1, a); }
    line(v, 0, 7, 0, -4, 8, -4, c2, 0.5); line(v, 0, 7, 0, 4, 8, -4, c2, 0.5); line(v, 0, 7, 0, -4, 8, 4, c2, 0.5); line(v, 0, 7, 0, 4, 8, 4, c2, 0.5);
    return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: rotor, at: [0, 8, 0], anim: 'spin' }] };
  }
  if (o.type === 'coil') {
    v.boxS(1, 0, -1, 2, 3, 1, c2);
    v.box(-3, 4, -2, 2, 9, 2, c);
    v.box(-2, 6, 3, 1, 8, 3, INK).set(-2, 7, 3, a).set(1, 7, 3, a);
    for (let y = 10; y <= 16; y++) v.box(-1, y, -1, 0, y, 0, y % 2 ? 0xc87533 : 0xe8a060);
    v.blob(0, 17.5, -0.5, 1.6, 1.6, 1.6, a);
    return one(v);
  }
  if (o.type === 'cog') {
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 5 : 4;
      v.box(Math.round(Math.cos(t) * r) - 1, Math.round(Math.sin(t) * r) + 6, -1, Math.round(Math.cos(t) * r), Math.round(Math.sin(t) * r) + 6, 0, c);
    }
    v.blob(0, 6, -0.5, 3, 3, 1, c2);
    v.box(-1, 5, 1, 0, 7, 1, a).set(-2, 7, 1, INK).set(1, 7, 1, INK);
    v.box(-1, 0, -1, 0, 1, 0, c2);
    return one(v);
  }
  if (o.type === 'drill') {
    v.box(-4, 0, -4, 3, 1, 3, INK);
    v.box(-4, 2, -4, 3, 7, 2, c);
    v.box(-3, 8, -3, 2, 10, 1, c2).box(-2, 9, 2, 1, 9, 2, a);
    const drill = new Vox();
    for (let z = 0; z < 6; z++) { const r = Math.max(0, 2 - Math.floor(z / 2)); drill.box(-r - 1, -r, z, r, r, z, z % 2 ? a : 0xc9d3e0); }
    return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: drill, at: [0, 5, 3], anim: 'head' }] };
  }
  if (o.type === 'clock') {
    v.box(-3, 0, -3, 2, 13, 2, c);
    v.box(-4, 14, -4, 3, 14, 3, c2).box(-2, 15, -2, 1, 17, 1, c2).set(-1, 18, -1, a);
    v.blob(-0.5, 9, 3, 2.6, 2.6, 0.6, 0xfff6e0);
    v.box(-1, 9, 3, -1, 11, 3, INK).box(-1, 9, 3, 0, 9, 3, INK);
    v.box(-2, 3, 3, 1, 5, 3, c2).set(-1, 4, 3, a).set(0, 4, 3, a);
    return one(v);
  }
  if (o.type === 'crane') {
    v.box(-4, 0, -4, 3, 2, 3, c2);
    v.box(-2, 3, -2, 1, 14, 1, c);
    for (let y = 4; y <= 13; y += 3) v.box(-2, y, -2, 1, y, 1, c2);
    v.box(-2, 15, -6, 1, 16, 8, c);
    v.box(-1, 7, 8, 0, 14, 8, INK).box(-2, 5, 7, 1, 6, 9, a);
    v.box(-2, 13, -7, 1, 14, -6, 0x5a6272);
    return one(v);
  }
  if (o.type === 'mech') {
    v.boxS(1, 0, -2, 3, 6, 1, c2).boxS(1, 0, 2, 4, 1, 3, c2);
    v.box(-5, 7, -3, 4, 15, 3, c);
    v.box(-3, 10, 4, 2, 13, 4, INK).box(-2, 11, 4, 1, 12, 4, a);
    v.box(-2, 16, -2, 1, 18, 2, c2).set(-1, 17, 3, a).set(0, 17, 3, a);
    if (o.crown) { v.box(-3, 19, -2, 2, 19, 2, GOLD); for (const x of [-3, 0, 2]) v.set(x, 20, 2, GOLD); }
    speckle(v, c2, 18, 6);
    const armL = new Vox().box(0, -9, -2, 3, 0, 1, c2).box(0, -11, -2, 3, -10, 2, a);
    const armR = new Vox().box(-4, -9, -2, -1, 0, 1, c2).box(-4, -11, -2, -1, -10, 2, a);
    return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: armL, at: [5, 15, 0], anim: 'armL' }, { vox: armR, at: [-5, 15, 0], anim: 'armR' }] };
  }
  // walker
  v.boxS(1, 0, -1, 2, 4, 1, c2).boxS(1, 0, 2, 2, 0, 2, c2);
  v.box(-4, 5, -3, 3, 11, 3, c);
  v.box(-3, 7, 4, 2, 10, 4, INK).box(-2, 8, 4, -2, 9, 4, a).box(1, 8, 4, 1, 9, 4, a);
  v.box(-1, 12, 0, 0, 14, 0, c2).box(-1, 15, -1, 0, 15, 0, a);
  v.boxS(4, 8, -1, 5, 9, 1, c2);
  speckle(v, c2, 12, 5);
  const arm = new Vox().box(0, -5, -1, 1, 0, 0, c2);
  if (o.trowel) arm.box(0, -6, 1, 1, -6, 4, 0x9aa3b5).box(-1, -7, 4, 2, -5, 5, 0xc9d3e0);
  return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: arm, at: [-6, 10, 0], anim: 'armR' }] };
}

// ------------------------------------------------------------------ sea
function serpent(o) {
  const { c, c2, c3, a } = o;
  const v = new Vox();
  const coils = o.coils || 1;
  // coiled base
  for (let i = 0; i < 40 * coils; i++) {
    const t = (i / 40) * Math.PI * 2;
    const r = 4.2 - i * 0.03;
    const y = 1 + i * 0.06;
    v.blob(Math.cos(t) * r, y, Math.sin(t) * r - 1, 1.5, 1.5, 1.5, i % 6 < 3 ? c : c2);
  }
  v.paint(-6, 0, -6, 5, 1, 5, c3);
  const heads = o.heads || 1;
  const top = 1 + 40 * coils * 0.06;
  for (let h = 0; h < heads; h++) {
    const dx = heads === 1 ? 0 : (h - (heads - 1) / 2) * 4.5;
    const ny = top + 6 + (heads > 1 && h === 1 ? 2 : 0);
    line(v, dx * 0.3, top, 2, dx, ny, 3, c, 1.4);
    const hx = Math.round(dx), hy = Math.round(ny);
    v.box(hx - 2, hy, 2, hx + 1, hy + 2, 6, c);
    v.box(hx - 2, hy - 1, 3, hx + 1, hy - 1, 6, c3);
    v.set(hx - 2, hy + 2, 5, a).set(hx + 1, hy + 2, 5, a);
    v.set(hx - 1, hy + 1, 7, INK).set(hx, hy + 1, 7, INK).box(hx - 1, hy, 7, hx, hy, 7, c);
    if (o.fins) { v.box(hx - 3, hy + 1, 2, hx - 3, hy + 3, 3, c2).box(hx + 2, hy + 1, 2, hx + 2, hy + 3, 3, c2); v.box(hx - 1, hy + 3, 1, hx, hy + 4, 3, c3); }
    if (o.crown) { v.box(hx - 2, hy + 3, 3, hx + 1, hy + 3, 5, GOLD); v.set(hx - 2, hy + 4, 3, GOLD).set(hx + 1, hy + 4, 3, GOLD).set(hx - 1, hy + 4, 5, a).set(hx, hy + 4, 5, a); }
  }
  if (o.fins) for (let y = 3; y < top; y += 3) v.set(-1, Math.round(y) + 2, -6, c2);
  return one(v);
}

function crab(o) {
  const { c, c2, a } = o;
  const v = new Vox();
  if (o.shell === 'turtle') {
    v.blob(0, 4.5, 0, 5.2, 3.6, 5.2, c);
    v.paint(-6, 1, -6, 5, 2, 5, c2);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; v.blob(Math.cos(t) * 2.8, 7, Math.sin(t) * 2.8, 1, 0.6, 1, c2); }
    v.blob(0, 8, 0, 1.3, 0.6, 1.3, a);
    v.boxS(3, 0, 2, 4, 2, 4, o.c3 || 0x9fe3ff).boxS(3, 0, -4, 4, 2, -2, o.c3 || 0x9fe3ff);
    v.box(-2, 3, 5, 1, 6, 8, o.c3 || 0x9fe3ff);
    v.set(-2, 5, 8, INK).set(1, 5, 8, INK);
    v.box(-1, 2, -7, 0, 3, -6, o.c3 || 0x9fe3ff);
    return one(v);
  }
  v.blob(0, 4, 0, 5, 2.4, 3.6, c);
  v.paint(-6, 1, -4, 5, 2, 4, c2);
  for (const z of [-2, 0, 2]) { v.boxS(5, 0, z, 6, 3, z, c2); }
  v.boxS(1, 6, 2, 1, 8, 2, c2).setS(1, 9, 2, INK).setS(2, 9, 2, WHITE);
  const clawL = new Vox().box(0, 0, 0, 2, 2, 3, c).box(0, 0, 4, 2, 0, 6, c).box(0, 2, 4, 2, 3, 6, c).set(1, 1, 6, a);
  const clawR = new Vox();
  clawL.each((x, y, z, col) => clawR.set(-x - 1, y, z, col));
  return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: clawL, at: [4, 3, 3], anim: 'armL' }, { vox: clawR, at: [-4, 3, 3], anim: 'armR' }] };
}

function kraken(o) {
  const { c, c2, a } = o;
  const v = new Vox();
  v.blob(0, 11, 0, 4.6, 5.6, 4.6, c);
  speckle(v, c2, 34, 6);
  v.box(-4, 10, 4, -2, 12, 4, WHITE).box(1, 10, 4, 3, 12, 4, WHITE);
  v.set(-3, 11, 5, INK).set(2, 11, 5, INK);
  v.blob(0, 16.5, -1, 1.2, 1, 1.2, a);
  for (let k = 0; k < 8; k++) {
    const t = (k / 8) * Math.PI * 2 + 0.2;
    const x1 = Math.cos(t) * 3, z1 = Math.sin(t) * 3;
    const x2 = Math.cos(t) * 7, z2 = Math.sin(t) * 7;
    line(v, x1, 7, z1, x2, 1, z2, k % 2 ? c : c2, 1);
    line(v, x2, 1, z2, Math.cos(t + 0.5) * 8, 3, Math.sin(t + 0.5) * 8, c, 0.6);
    v.set(Math.round(Math.cos(t + 0.5) * 8), 4, Math.round(Math.sin(t + 0.5) * 8), a);
  }
  return one(v);
}

// ------------------------------------------------------------------ plants and spirits
function treant(o) {
  const { c, c2, a } = o;
  const v = new Vox();
  const tall = o.tower ? 5 : 0;
  v.boxS(1, 0, -1, 2, 3, 1, c);
  v.box(-3, 3, -2, 2, 12 + tall, 2, c);
  speckle(v, 0x4a3220, 24, 3);
  v.box(-2, 9 + tall, 3, -1, 10 + tall, 3, INK).box(1, 9 + tall, 3, 1, 10 + tall, 3, INK);
  v.set(-2, 9 + tall, 3, a).set(1, 9 + tall, 3, a);
  v.box(-1, 6 + tall, 3, 0, 6 + tall, 3, INK);
  // roots
  v.boxS(3, 0, -1, 4, 0, 1, c).setS(5, 0, 0, c).box(-1, 0, 3, 0, 0, 4, c);
  // canopy
  const cy = 15 + tall;
  v.blob(0, cy, 0, 6, 3.6, 5.2, c2);
  v.blob(-2, cy + 2.5, 1, 3.4, 2.4, 3, c2);
  v.blob(3, cy + 1.5, -1, 3, 2.2, 3, c2);
  speckle(v, 0x3f8a3a, 30, 4);
  if (o.flowers) speckle(v, a, 16, 11);
  if (o.mother) speckle(v, 0xff9fb8, 26, 8);
  if (o.tower) { v.box(-1, cy + 4, -1, 0, cy + 8, 0, c); v.blob(0, cy + 8, 0, 2.6, 2.2, 2.6, c2); speckle(v, a, 6, 2); }
  const armL = new Vox();
  line(armL, 0, 0, 0, 4, 3, 1, c, 0.7);
  armL.blob(4.5, 4, 1, 1.6, 1.4, 1.6, c2);
  const armR = new Vox();
  armL.each((x, y, z, col) => armR.set(-x - 1, y, z, col));
  return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: armL, at: [3, 9 + tall, 0], anim: 'armL' }, { vox: armR, at: [-3, 9 + tall, 0], anim: 'armR' }] };
}

function sprout(o) {
  const { c, c2, c3, a } = o;
  const v = new Vox();
  v.blob(0, 2.6, 0, 2.6, 2.6, 2.4, c3 || 0xc8e07a);
  v.set(-2, 3, 2, INK).set(1, 3, 2, INK).set(-1, 2, 2, 0xff9fb8).set(0, 2, 2, 0xff9fb8);
  v.box(-1, 5, 0, 0, 6, 0, c2);
  const leaves = new Vox();
  leaves.box(0, 0, 0, 2, 0, 1, c).box(1, 1, 0, 3, 1, 1, c);
  leaves.box(-3, 0, 0, -1, 0, 1, c).box(-4, 1, 0, -2, 1, 1, c);
  if (o.flower) leaves.box(-1, 1, 0, 0, 2, 1, a).set(-1, 3, 0, 0xff9fb8).set(0, 3, 1, 0xff9fb8);
  return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: leaves, at: [0, 7, -1], anim: 'head' }] };
}

function spirit(o) {
  const { c, c2, a } = o;
  const v = new Vox();
  v.blob(0, 7, 0, 3.2, 3.4, 3.2, c);
  line(v, 0, 4, 0, 1, 2, -2, c, 2);
  line(v, 1, 2, -2, -1, 1.5, -4, c2, 1.2);
  v.set(-2, 7, 3, INK).set(1, 7, 3, INK).set(-2, 8, 3, a).set(1, 8, 3, a);
  v.box(-1, 5, 3, 0, 5, 3, INK);
  v.blob(0, 10.5, 0, 1.6, 2, 1.6, a);
  v.set(0, 12, 0, 0xffffff);
  speckle(v, c2, 12, 3);
  if (o.twin) { v.blob(4.5, 6, -2, 2.2, 2.4, 2.2, c2); v.set(3, 6, 0, INK).set(5, 6, 0, INK); }
  if (o.storm) {
    const ring = new Vox();
    for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; line(ring, 0, 0, 0, Math.cos(t) * 6, (i % 3) - 1, Math.sin(t) * 6, i % 2 ? a : c2, 0.4); }
    return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: ring, at: [0, 7, 0], anim: 'spin' }] };
  }
  return one(v);
}

function mimic(o) {
  const { c, c2, c3, a } = o;
  const v = new Vox();
  v.box(-5, 0, -4, 4, 5, 3, c);
  v.box(-5, 0, -4, 4, 0, 3, c2);
  for (const x of [-5, 4]) v.box(x, 0, -4, x, 5, 3, c2);
  v.box(-1, 3, 4, 0, 5, 4, a);
  const lid = new Vox();
  lid.box(-5, 0, -8, 4, 2, -1, c).box(-5, 2, -8, 4, 2, -1, c2);
  for (let x = -4; x <= 3; x += 2) lid.set(x, -1, -1, WHITE);
  for (let x = -5; x <= 4; x += 2) v.set(x, 6, 3, WHITE);
  v.box(-2, 5, 0, 1, 5, 3, c3).box(-1, 6, 3, 0, 6, 5, c3);
  lid.set(-3, 1, -1, INK).set(2, 1, -1, INK).set(-3, 2, -1, a).set(2, 2, -1, a);
  return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: lid, at: [0, 6, 4], anim: 'lid' }] };
}

// Monolith constructs: stacked blocks around a glowing core.
function tower(o) {
  const { c, c2, a } = o;
  const v = new Vox();
  v.box(-4, 0, -4, 3, 1, 3, c2);
  v.box(-3, 2, -3, 2, 5, 2, c);
  v.box(-4, 6, -4, 3, 7, 3, c2);
  v.box(-3, 8, -3, 2, 12, 2, c);
  v.box(-2, 13, -2, 1, 16, 1, c);
  v.box(-1, 17, -1, 0, 19, 0, a);
  v.box(-2, 9, 3, 1, 11, 3, a).box(-1, 10, 3, 0, 10, 3, 0xffffff);
  v.box(-2, 3, 3, 1, 4, 3, INK).set(-2, 3, 3, a).set(1, 3, 3, a);
  speckle(v, c2, 20, 4);
  if (o.coral) { for (const [x, z] of [[-4, 0], [3, 1], [0, -4]]) { v.box(x, 8, z, x, 14, z, c); v.set(x, 15, z, a); v.set(x + (x < 0 ? -1 : 1), 12, z, c); } }
  if (o.bells) { v.boxS(3, 12, 0, 3, 13, 0, GOLD).setS(3, 11, 0, GOLD); }
  if (o.turbine) { for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI * 2; line(v, -0.5, 15, 3, -0.5 + Math.cos(t) * 5, 15 + Math.sin(t) * 5, 3, i % 2 ? a : 0xdfe8ee, 0.6); } }
  if (o.reactor) { v.blob(-0.5, 15, -0.5, 3, 2.4, 3, a); v.blob(-0.5, 15, -0.5, 1.8, 1.6, 1.8, 0xffffff); }
  if (o.portal) { for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2; v.set(Math.round(Math.cos(t) * 4) - 1, 12 + Math.round(Math.sin(t) * 4), 3, i % 2 ? a : c); } v.box(-3, 10, 3, 2, 14, 3, 0x1a0f2f); }
  if (o.stars) { for (const [x, y, z] of [[-5, 16, 0], [4, 18, -1], [0, 21, 1], [-3, 20, -2], [3, 14, 2]]) v.set(x, y, z, 0xffffff).set(x, y - 1, z, a); }
  if (o.mirrors) { for (const x of [-5, 4]) v.box(x, 4, -1, x, 12, 1, 0xdff4ff).box(x, 4, -2, x, 12, -2, c2); }
  if (o.nest) { for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2; v.set(Math.round(Math.cos(t) * 3.5) - 1, 17, Math.round(Math.sin(t) * 3.5) - 1, i % 2 ? 0x8a5a34 : 0x6e4a28); } v.blob(-0.5, 18, -0.5, 1.4, 1.2, 1.4, 0xfff6e0); }
  if (o.cocoons) { for (const [x, z] of [[-5, 0], [4, 1], [0, -5]]) { v.box(x, 9, z, x, 15, z, 0x8a6a45); v.blob(x + 0.5, 8, z + 0.5, 1.3, 2, 1.3, 0xfff6e0); } }
  if (o.orrery) { for (const [x, y, z, col] of [[-6, 14, 0, a], [5, 17, 1, 0xff9838], [0, 20, -4, 0x9ff7ff]]) { line(v, -0.5, 16, -0.5, x, y, z, GOLD_D, 0.3); v.blob(x, y, z, 1.2, 1.2, 1.2, col); } }
  const ring = new Vox();
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    ring.set(Math.round(Math.cos(t) * 6) - 1, 0, Math.round(Math.sin(t) * 6) - 1, i % 4 === 0 ? a : c2);
  }
  return { parts: [{ vox: v, at: [0, 0, 0] }, { vox: ring, at: [0, 10, 0], anim: 'spin' }] };
}


// ------------------------------------------------------------------ expansion body plans
function bird(o) {
  const { c, c2, a } = o;
  const c3 = o.c3 || WHITE;
  const k = o.kind || 'hawk';
  const big = k === 'roc' || k === 'gryphon';
  const legC = k === 'heron' ? 0x9aa3b5 : k === 'gryphon' ? c2 : 0xe8a03c;
  const legH = k === 'heron' ? 6 : k === 'owl' || k === 'finch' ? 1 : 2;
  const v = new Vox();
  v.boxS(1, 0, 0, 1, legH, 0, legC).boxS(1, 0, 1, 2, 0, 2, legC);
  const by = legH + 1;
  if (k === 'gryphon') {
    v.boxS(2, 0, -6, 3, by + 1, -5, c2);
    v.blob(0, by + 3, -2, 3.6, 3.2, 6, c2);
    v.blob(0, by + 4, 2, 3.4, 3.4, 3, c);
  } else if (k === 'owl') v.blob(0, by + 4, 0, 4, 5, 3.6, c);
  else if (k === 'finch') v.blob(0, by + 3, 0, 3.2, 3, 3.2, c);
  else v.blob(0, by + 3, -0.5, big ? 4 : 3, big ? 3.6 : 3, big ? 5.5 : 4.4, c);
  v.blob(0, by + (k === 'owl' ? 3 : 2.6), k === 'gryphon' ? 3.5 : 2, k === 'owl' ? 3 : 2.2, k === 'owl' ? 3.4 : 2.4, 1.8, c3);
  if (k === 'heron') line(v, 0, by + 4, 2, 0, by + 9, 3, c, 0.8);
  // head
  const head = new Vox();
  const hr = k === 'owl' ? 3.4 : k === 'finch' ? 2.4 : big ? 3 : 2.5;
  const R = Math.round(hr);
  head.blob(0, 0, 0, hr, hr, hr, c);
  if (k === 'owl') {
    head.blob(-1.6, 0.4, 2.2, 1.5, 1.5, 0.8, c3).blob(0.6, 0.4, 2.2, 1.5, 1.5, 0.8, c3);
    head.set(-2, 0, 3, a).set(1, 0, 3, a).set(-2, 1, 3, INK).set(1, 1, 3, INK);
    head.setS(2, 3, 0, c2).setS(3, 4, 0, c2);
    head.box(-1, -1, 3, 0, -1, 4, 0xe8a03c);
  } else {
    head.set(-2, 1, R - 1, INK).set(1, 1, R - 1, INK);
    const beak = k === 'heron' ? 5 : 2;
    head.box(-1, 0, R, 0, 0, R + beak, k === 'gull' ? 0xf2c14e : 0xe8a03c);
    if (k === 'hawk' || big) head.set(-1, -1, R + beak, 0xe8a03c).set(0, -1, R + beak, 0xe8a03c);
    if (k === 'shrike') head.box(-3, 1, 1, 2, 1, 2, INK);
  }
  if (o.crest || k === 'roc') head.box(-1, R, -1, 0, R + 2, 0, a).box(-1, R + 1, -2, 0, R + 2, -2, a);
  if (o.crown) { head.box(-2, R + 1, -1, 1, R + 1, 1, GOLD); head.setS(1, R + 2, 1, GOLD).set(-1, R + 2, 1, a); }
  // tail
  const tail = new Vox();
  if (k === 'gryphon') { line(tail, 0, 0, 0, 0, 2, -4, c2, 0.6); tail.blob(0, 3, -5, 1.2, 1.2, 1.2, c); }
  else { tail.box(-2, 0, -3, 1, 0, 0, c2).box(-1, 0, -5, 0, 0, -4, c2); if (k !== 'owl') tail.set(-1, 0, -6, a).set(0, 0, -6, a); }
  // wings: flat, spread to the sides, flapping about the body
  const span = big ? 9 : k === 'finch' ? 4 : k === 'owl' ? 5 : 7, depth = big ? 6 : k === 'finch' ? 3 : 4;
  const wl = new Vox();
  for (let i = 0; i < span; i++) {
    const d = Math.max(2, depth - Math.floor((i * depth) / (span * 1.4)));
    for (let j = 0; j < d; j++) wl.set(i, 0, 1 - j, j === d - 1 || i === span - 1 ? c2 : c);
  }
  wl.set(span - 1, 0, 1, a);
  const wr = new Vox();
  wl.each((x, y, z, col) => wr.set(-x - 1, y, z, col));
  const hy = k === 'heron' ? by + 10 : k === 'owl' ? by + 9 : by + 6;
  const hz = k === 'heron' ? 3 : k === 'gryphon' ? 4 : k === 'owl' ? 0 : 3;
  return {
    parts: [
      { vox: v, at: [0, 0, 0] },
      { vox: head, at: [0, hy, hz], anim: 'head' },
      { vox: tail, at: [0, by + 3, k === 'gryphon' ? -8 : -4], anim: 'tail' },
      { vox: wl, at: [3, by + 4, 0], anim: 'wingL' },
      { vox: wr, at: [-3, by + 4, 0], anim: 'wingR' },
    ],
  };
}

function insect(o) {
  const { c, c2, a } = o;
  const k = o.kind || 'beetle';
  const v = new Vox();
  const parts = [{ vox: v, at: [0, 0, 0] }];
  const legs = (y, zs, reach = 3) => { for (const z of zs) v.setS(reach - 1, y, z, INK).setS(reach, y - 1, z, INK).setS(reach, 0, z, INK); };
  const flatWings = (span, depth, col, edge, y, z) => {
    const wl = new Vox();
    for (let i = 0; i < span; i++) for (let j = 0; j < depth; j++) wl.set(i, 0, -j, j === 0 || i === span - 1 ? edge : col);
    const wr = new Vox();
    wl.each((x, yy, zz, cc) => wr.set(-x - 1, yy, zz, cc));
    parts.push({ vox: wl, at: [1, y, z], anim: 'wingL' }, { vox: wr, at: [-1, y, z], anim: 'wingR' });
  };
  if (k === 'grub') {
    for (let i = 0; i < 5; i++) v.blob(0, 2.2, 3 - i * 1.7, 2.3 - i * 0.18, 2.1 - i * 0.1, 1.3, i % 2 ? c : c2);
    v.blob(0, 2.6, 4.6, 2, 2, 1.4, c);
    v.set(-2, 3, 5, INK).set(1, 3, 5, INK);
    if (o.glow) v.blob(0, 2, -4.2, 1.6, 1.6, 1.2, a);
  } else if (k === 'cocoon') {
    v.blob(0, 6.5, 0, 3, 6, 3, c);
    for (let y = 2; y <= 11; y += 2) v.box(-3, y, 2, 2, y, 2, c2);
    v.box(-1, 12, 0, 0, 15, 0, 0x8a6a45).box(-3, 15, 0, 2, 15, 0, 0x6e4a28);
    v.set(-1, 7, 3, a).set(0, 6, 3, a);
  } else if (k === 'spider') {
    v.blob(0, 3, -2, 3, 2.6, 3.4, c);
    v.blob(0, 3, 2.2, 2, 1.8, 1.8, c2);
    v.set(-1, 4, 4, a).set(0, 4, 4, a).set(-2, 3, 4, a).set(1, 3, 4, a);
    for (const z of [-3, -1, 1, 3]) {
      line(v, 1, 3, z * 0.6, 5, 4, z, INK, 0.5); line(v, 5, 4, z, 6, 0, z * 1.2, INK, 0.5);
      line(v, -2, 3, z * 0.6, -6, 4, z, INK, 0.5); line(v, -6, 4, z, -7, 0, z * 1.2, INK, 0.5);
    }
    v.set(-1, 5, -2, c2).set(0, 5, -1, a);
  } else if (k === 'mantis') {
    v.blob(0, 3, -3, 1.8, 1.8, 3.6, c);
    v.box(-1, 3, 0, 0, 9, 1, c);
    v.blob(0, 11, 1, 2.2, 1.6, 1.6, c);
    v.set(-3, 11, 1, a).set(2, 11, 1, a);
    legs(3, [-4, -1], 3);
    const armL = new Vox().box(0, -1, 0, 0, 0, 3, c2).box(0, -3, 3, 0, 0, 3, c2).set(0, -3, 2, a);
    const armR = new Vox();
    armL.each((x, y, z, col) => armR.set(-x - 1, y, z, col));
    parts.push({ vox: armL, at: [1, 8, 1], anim: 'armL' }, { vox: armR, at: [-1, 8, 1], anim: 'armR' });
  } else if (k === 'dragonfly') {
    v.box(-1, 4, -8, 0, 4, 2, c);
    v.box(-1, 5, -3, 0, 5, 2, c2);
    v.blob(0, 5, 3.5, 1.8, 1.6, 1.4, c);
    v.set(-2, 5, 4, a).set(1, 5, 4, a);
    v.box(-1, 0, 0, 0, 3, 0, INK);
    flatWings(7, 2, 0xdff4ff, a, 6, 2);
    flatWings(6, 2, 0xdff4ff, a, 6, -1);
  } else if (k === 'moth' || k === 'queen') {
    if (k === 'queen') { v.blob(0, 4, -3, 3, 3, 4.4, c); v.paint(-3, 2, -7, 2, 3, 1, a); }
    v.blob(0, 7, 0, 1.8, 4, 1.8, c2);
    v.blob(0, 11.5, 0.5, 2, 1.8, 1.8, c2);
    v.set(-2, 12, 2, a).set(1, 12, 2, a);
    v.box(-2, 13, 1, -2, 15, 2, c2).box(1, 13, 1, 1, 15, 2, c2).set(-3, 15, 2, c).set(2, 15, 2, c);
    v.boxS(0, 0, 0, 0, 4, 0, INK);
    if (o.crown) v.box(-2, 14, -1, 1, 14, 1, GOLD).set(-1, 15, 0, a).set(0, 15, 0, a);
    const wl = new Vox();
    const span = k === 'queen' ? 7 : 8, h = 9;
    for (let i = 0; i < span; i++) {
      const top = h - Math.floor(i * 0.5), bot = o.tails ? -4 + Math.floor(i * 0.4) : -1 + Math.floor(i * 0.3);
      for (let y = bot; y <= top; y++) wl.set(i, y, 0, y === top || i === span - 1 ? c2 : c);
    }
    wl.blob(4, 5, 0, 1.4, 1.4, 0.5, a).set(4, 5, 1, INK);
    if (o.tails) wl.box(2, -7, 0, 2, -4, 0, c).set(2, -8, 0, a);
    const wr = new Vox();
    wl.each((x, y, z, col) => wr.set(-x - 1, y, z, col));
    parts.push({ vox: wl, at: [1, 5, -1], anim: 'wingL' }, { vox: wr, at: [-1, 5, -1], anim: 'wingR' });
  } else {
    // beetle and firefly
    const fire = k === 'firefly';
    v.blob(0, 3, -0.5, fire ? 2.6 : 3.6, fire ? 2.2 : 2.6, fire ? 3.4 : 4.2, c);
    v.box(0, 4, -4, 0, fire ? 5 : 6, 3, c2);
    v.blob(0, 2.6, fire ? 3 : 4, 1.9, 1.7, 1.5, c2);
    v.set(-2, 3, fire ? 4 : 5, a).set(1, 3, fire ? 4 : 5, a);
    if (!fire) v.box(-1, 4, 5, 0, 6, 6, c2).set(-1, 7, 6, a);
    legs(2, [-2, 1], fire ? 3 : 4);
    if (fire) { v.blob(0, 2.6, -3.6, 2, 1.8, 1.6, a); flatWings(4, 3, 0xdff4ff, c2, 5, 1); }
    if (o.glow && !fire) v.set(-1, 6, -2, a).set(0, 6, 0, a);
  }
  return { parts };
}

function bat(o) {
  const { c, c2, a } = o;
  const v = new Vox();
  v.box(-1, 0, -1, 0, 2, 0, 0x3b2a1e).box(-2, 3, -2, 1, 3, 1, 0x3b2a1e);
  v.blob(0, 8, 0, 2.6, 3.2, 2.3, c);
  v.blob(0, 12, 0.5, 2.4, 2.2, 2.2, c);
  v.setS(1, 14, 0, c).setS(2, 15, 0, c).setS(2, 14, 0, c2);
  v.set(-2, 12, 3, a).set(1, 12, 3, a).set(-1, 10, 3, WHITE).set(0, 10, 3, WHITE);
  v.boxS(0, 4, 0, 0, 5, 0, c2);
  if (o.crown) v.box(-2, 15, -1, 1, 15, 1, GOLD).set(-1, 16, 0, a).set(0, 16, 0, a);
  const wl = new Vox();
  for (let i = 0; i < 9; i++) {
    const top = 4 - Math.floor(Math.abs(i - 2) * 0.5), bot = -2 + (i % 3 === 2 ? 1 : 0) + Math.floor(i * 0.2);
    for (let y = bot; y <= top; y++) wl.set(i, y, 0, y === top ? c : c2);
  }
  const wr = new Vox();
  wl.each((x, y, z, col) => wr.set(-x - 1, y, z, col));
  const parts = [
    { vox: v, at: [0, 0, 0] },
    { vox: wl, at: [2, 8, -1], anim: 'wingL' },
    { vox: wr, at: [-2, 8, -1], anim: 'wingR' },
  ];
  if (o.swarm) {
    for (const [x, y, z] of [[-7, 14, -2], [6, 16, 1], [-5, 18, 2]]) {
      const b = new Vox().blob(0, 0, 0, 1.2, 1.2, 1.2, c).box(-3, 0, 0, -2, 1, 0, c2).box(1, 0, 0, 2, 1, 0, c2).set(0, 0, 1, a);
      parts.push({ vox: b, at: [x, y, z], anim: 'head' });
    }
  }
  return { parts };
}

function orb(o) {
  const { c, c2, a } = o;
  const k = o.kind || 'crystal';
  const v = new Vox();
  const parts = [{ vox: v, at: [0, 0, 0] }];
  if (k === 'crystal') {
    for (let y = -6; y <= 6; y++) {
      const r = Math.max(1, Math.round(4 - Math.abs(y) * 0.6));
      v.box(-r, y + 8, -r, r - 1, y + 8, r - 1, Math.abs(y) % 3 === 0 ? c2 : c);
    }
    v.box(-1, 7, 3, 0, 9, 3, a).set(-1, 8, 4, WHITE);
    v.box(-1, 0, -1, 0, 1, 0, c2);
  } else if (k === 'spark') {
    v.blob(0, 6, 0, 2.6, 2.6, 2.6, a);
    v.blob(0, 6, 0, 1.6, 1.6, 1.6, WHITE);
    for (const [x, y, z] of [[5, 6, 0], [-5, 6, 0], [0, 11, 0], [0, 1, 0], [3, 9, 3], [-3, 3, -3], [3, 3, 3], [-3, 9, -3]]) line(v, 0, 6, 0, x, y, z, c, 0.45);
    v.set(-2, 7, 3, INK).set(1, 7, 3, INK);
  } else if (k === 'star') {
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * Math.PI * 2 + Math.PI / 2;
      line(v, 0, 7, 0, Math.cos(t) * 5, 7 + Math.sin(t) * 5, 0, c, 1.1);
    }
    v.blob(0, 7, 0, 2.4, 2.4, 1.6, c);
    v.set(-2, 8, 2, INK).set(1, 8, 2, INK).set(-1, 6, 2, a).set(0, 6, 2, a);
    speckle(v, c2, 8, 3);
  } else if (k === 'comet') {
    v.blob(0, 7, 2, 2.6, 2.6, 2.6, c);
    v.blob(0, 7, 2, 1.6, 1.6, 1.6, a);
    for (let i = 1; i <= 8; i++) { const r = Math.max(0.6, 2.2 - i * 0.22); v.blob(0, 7 + i * 0.4, 2 - i * 1.1, r, r, 0.7, i < 4 ? c : c2); }
    v.set(-2, 8, 4, INK).set(1, 8, 4, INK);
  } else if (k === 'eye') {
    v.blob(0, 8, 0, 4, 4, 4, c);
    v.blob(0, 8, 3.2, 2.4, 2.4, 1.2, WHITE);
    v.box(-1, 7, 4, 0, 9, 4, a).set(-1, 8, 5, INK).set(0, 8, 5, INK);
    v.box(-4, 11, 1, 3, 12, 3, c2);
    for (const [x, z] of [[-2, -1], [1, 1], [0, -2], [-1, 2]]) line(v, x, 5, z, x * 1.6, 0, z * 1.6, c2, 0.5);
  } else {
    // singularity
    v.blob(0, 8, 0, 4.4, 4.4, 4.4, c);
    v.blob(0, 8, 0, 2.6, 2.6, 2.6, c2);
    v.set(-2, 9, 4, a).set(1, 9, 4, a);
    const ring = new Vox();
    for (let i = 0; i < 36; i++) {
      const t = (i / 36) * Math.PI * 2;
      ring.set(Math.round(Math.cos(t) * 8) - 1, 0, Math.round(Math.sin(t) * 8) - 1, i % 3 === 0 ? a : i % 3 === 1 ? 0xffffff : 0xff9fe8);
    }
    parts.push({ vox: ring, at: [0, 8, 0], anim: 'spin' });
  }
  return { parts };
}

const BUILDERS = { drake, egg, lizard, beast, knight, mage, imp, golem, bot, serpent, crab, kraken, treant, sprout, spirit, mimic, tower, bird, insect, bat, orb };

// Size of a model in voxels before scaling: used to frame thumbnails and to scale on the board.
export function buildModel(art) {
  const [kind, opts = {}] = art || ['golem', {}];
  const fn = BUILDERS[kind] || golem;
  const m = fn(opts);
  m.kind = kind;
  m.size = opts.size || 1;
  return m;
}

export const MODEL_KINDS = Object.keys(BUILDERS);
