// Voxel grids and the mesher that turns them into geometry.
// Cells are integer coordinates; cell (x,y,z) fills the unit cube from (x,y,z) to (x+1,y+1,z+1).
import * as THREE from '../../vendor/three/three.module.min.js';

const OFF = 512;
const key = (x, y, z) => ((x + OFF) << 20) | ((y + OFF) << 10) | (z + OFF);

// Face table: normal n and tangents u, v with u x v = n, so corners wind counter-clockwise.
const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_LEVEL = [0.52, 0.7, 0.86, 1];

const colorCache = new Map();
function linear(hex) {
  let c = colorCache.get(hex);
  if (!c) { const t = new THREE.Color(hex); c = [t.r, t.g, t.b]; colorCache.set(hex, c); }
  return c;
}

function hash3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export class Vox {
  constructor() { this.m = new Map(); }

  set(x, y, z, c) {
    if (c == null) this.m.delete(key(x, y, z)); else this.m.set(key(x, y, z), c);
    return this;
  }
  get(x, y, z) { return this.m.get(key(x, y, z)); }
  has(x, y, z) { return this.m.has(key(x, y, z)); }

  // Inclusive box between two corners. Pass c = null to carve.
  box(x0, y0, z0, x1, y1, z1, c) {
    const [ax, bx] = x0 <= x1 ? [x0, x1] : [x1, x0];
    const [ay, by] = y0 <= y1 ? [y0, y1] : [y1, y0];
    const [az, bz] = z0 <= z1 ? [z0, z1] : [z1, z0];
    for (let x = ax; x <= bx; x++) for (let y = ay; y <= by; y++) for (let z = az; z <= bz; z++) this.set(x, y, z, c);
    return this;
  }

  // Symmetric variants: draw on one side, get the mirror image across x = 0 for free.
  setS(x, y, z, c) { return this.set(x, y, z, c).set(-x - 1, y, z, c); }
  boxS(x0, y0, z0, x1, y1, z1, c) { return this.box(x0, y0, z0, x1, y1, z1, c).box(-x0 - 1, y0, z0, -x1 - 1, y1, z1, c); }

  // Recolour existing cells in a box (leaves empty space empty).
  paint(x0, y0, z0, x1, y1, z1, c) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
      if (this.has(x, y, z)) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
    }
    return this;
  }

  // Filled ellipsoid centred on (cx,cy,cz) in cell-centre space.
  blob(cx, cy, cz, rx, ry, rz, c) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, dz = (z + 0.5 - cz) / rz;
          if (dx * dx + dy * dy + dz * dz <= 1) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
        }
      }
    }
    return this;
  }

  each(fn) {
    for (const [k, c] of this.m) fn(((k >> 20) & 1023) - OFF, ((k >> 10) & 1023) - OFF, (k & 1023) - OFF, c);
  }

  // Copy every cell across the x = 0 plane so models only need one half drawn.
  mirrorX() {
    const add = [];
    this.each((x, y, z, c) => add.push([-x - 1, y, z, c]));
    for (const [x, y, z, c] of add) if (!this.has(x, y, z)) this.set(x, y, z, c);
    return this;
  }

  paste(other, dx = 0, dy = 0, dz = 0) {
    other.each((x, y, z, c) => this.set(x + dx, y + dy, z + dz, c));
    return this;
  }

  bounds() {
    const b = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
    this.each((x, y, z) => {
      b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.z0 = Math.min(b.z0, z);
      b.x1 = Math.max(b.x1, x + 1); b.y1 = Math.max(b.y1, y + 1); b.z1 = Math.max(b.z1, z + 1);
    });
    return b;
  }

  // Face-culled mesh with baked ambient occlusion in the vertex colours.
  //   scale   number or [sx, sy, sz]
  //   jitter  per-voxel brightness variation (0..1), handy for terrain
  geometry({ scale = 1, jitter = 0, ao = true } = {}) {
    const [sx, sy, sz] = Array.isArray(scale) ? scale : [scale, scale, scale];
    const pos = [], nor = [], col = [], idx = [];
    let count = 0;
    this.each((x, y, z, c) => {
      const rgb = linear(c);
      const shade = jitter ? 1 - jitter + hash3(x, y, z) * jitter * 2 : 1;
      for (const f of FACES) {
        const qx = x + f.n[0], qy = y + f.n[1], qz = z + f.n[2];
        if (this.has(qx, qy, qz)) continue;
        const lit = [];
        for (const [a, b] of CORNERS) {
          const ua = a ? 1 : -1, vb = b ? 1 : -1;
          let level = 3;
          if (ao) {
            const s1 = this.has(qx + f.u[0] * ua, qy + f.u[1] * ua, qz + f.u[2] * ua) ? 1 : 0;
            const s2 = this.has(qx + f.v[0] * vb, qy + f.v[1] * vb, qz + f.v[2] * vb) ? 1 : 0;
            const cn = this.has(qx + f.u[0] * ua + f.v[0] * vb, qy + f.u[1] * ua + f.v[1] * vb, qz + f.u[2] * ua + f.v[2] * vb) ? 1 : 0;
            level = s1 && s2 ? 0 : 3 - (s1 + s2 + cn);
          }
          lit.push(level);
          const px = x + (f.n[0] > 0 ? 1 : 0) + f.u[0] * a + f.v[0] * b;
          const py = y + (f.n[1] > 0 ? 1 : 0) + f.u[1] * a + f.v[1] * b;
          const pz = z + (f.n[2] > 0 ? 1 : 0) + f.u[2] * a + f.v[2] * b;
          pos.push(px * sx, py * sy, pz * sz);
          nor.push(f.n[0], f.n[1], f.n[2]);
          const k = AO_LEVEL[level] * shade;
          col.push(rgb[0] * k, rgb[1] * k, rgb[2] * k);
        }
        // Split the quad along the brighter diagonal so AO gradients do not flip.
        if (lit[0] + lit[2] >= lit[1] + lit[3]) idx.push(count, count + 1, count + 2, count, count + 2, count + 3);
        else idx.push(count + 1, count + 2, count + 3, count + 1, count + 3, count);
        count += 4;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    return g;
  }
}

export const voxMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true });
