// Voxel icons for Spell and Trap art. Drawn mostly in the x/y plane, facing +z, a little deep.
import { Vox } from './vox.js';

const INK = 0x20232b, WHITE = 0xf7f5ee, GOLD = 0xf2c14e;

// Pixel-art rows -> voxels. Each character picks a colour from `key`; '.' is empty.
function sprite(v, rows, key, { z0 = -1, z1 = 0, ox = null, oy = 0 } = {}) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const x0 = ox ?? -Math.floor(w / 2);
  rows.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) {
      const ch = row[j];
      if (ch === '.' || ch === ' ') continue;
      const c = key[ch];
      if (c == null) continue;
      v.box(x0 + j, oy + h - 1 - i, z0, x0 + j, oy + h - 1 - i, z1, c);
    }
  });
  return v;
}

const ICONS = {
  flame: (o) => sprite(new Vox(), [
    '.....a.....',
    '....aa.....',
    '...aab..a..',
    '...abb.aa..',
    '..abbbbab..',
    '..abbcbbba.',
    '.abbccbbba.',
    '.abbcccbba.',
    '.abccwccba.',
    '.abccwwcba.',
    '..abcccba..',
    '...aaaaa...',
  ], { a: o.c2, b: o.c, c: o.c3 || o.a, w: o.a }, { z0: -1, z1: 1 }),
  bolt: (o) => sprite(new Vox(), [
    '......aaa',
    '.....aab.',
    '....aab..',
    '...aab...',
    '..aabbbaa',
    '..aaaaab.',
    '.....aab.',
    '....aab..',
    '...aab...',
    '..ab.....',
    '.a.......',
  ], { a: o.c, b: o.a }, { z0: -1, z1: 0 }),
  hammer: (o) => sprite(new Vox(), [
    '.bbbbbbbb.',
    'baaaaaaaab',
    'baaaaaaaab',
    'baaawaaaab',
    '.bbbccbbb.',
    '....cc....',
    '....cc....',
    '....cc....',
    '....cc....',
    '....dd....',
  ], { a: o.c, b: 0x6f7c99, c: o.c2, d: o.a, w: WHITE }, { z0: -1, z1: 1 }),
  tornado: (o) => sprite(new Vox(), [
    'aaaaaaaaaaa',
    '.bbbbbbbbb.',
    '..aaaaaaaa.',
    '...bbbbbb..',
    '...aaaaa...',
    '....bbbb...',
    '....aaa....',
    '.....bb....',
    '.....a.....',
  ], { a: o.c, b: o.c2 }, { z0: -1, z1: 0 }),
  heart: (o) => sprite(new Vox(), [
    '.aaa...aaa.',
    'abbba.abbba',
    'abwbbabbbba',
    'abwbbbbbbba',
    'abbbbbbbbba',
    '.abbbbbbba.',
    '..abbbbba..',
    '...abbba...',
    '....aba....',
    '.....a.....',
  ], { a: o.c2, b: o.c, w: o.a }, { z0: -1, z1: 1 }),
  banner: (o) => sprite(new Vox(), [
    'd.........',
    'caaaaaaa..',
    'caaabaaa..',
    'caabbbaa..',
    'caaabaaa..',
    'caaaaaaa..',
    'caaa.aaa..',
    'caa...aa..',
    'c.........',
    'c.........',
    'c.........',
  ], { a: o.c, b: o.a, c: o.c2, d: GOLD }, { z0: 0, z1: 0 }),
  shield: (o) => {
    const v = sprite(new Vox(), [
      'aaaaaaaaa',
      'abbbbbbba',
      'abbbcbbba',
      'abbcccbba',
      'abbbcbbba',
      'abbbbbbba',
      '.abbbbba.',
      '..abbba..',
      '...aba...',
      '....a....',
    ], { a: o.c2, b: o.c, c: o.a }, { z0: -1, z1: 0 });
    if (o.brick) for (let y = 2; y < 10; y += 2) v.paint(-4, y, 0, 4, y, 0, o.c2);
    if (o.halo) for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; v.set(Math.round(Math.cos(t) * 2.5) - 1, 12, Math.round(Math.sin(t) * 2.5) - 1, o.a); }
    return v;
  },
  quake: (o) => {
    const v = new Vox();
    v.box(-6, 0, -3, 5, 1, 2, o.c);
    v.box(-6, 2, -3, -2, 3, 2, o.c).box(1, 2, -3, 5, 4, 2, o.c);
    for (const [x, y] of [[-1, 1], [0, 2], [-1, 3], [0, 0]]) v.box(x, y, -3, x, y, 2, o.a);
    v.box(-5, 4, -1, -3, 6, 0, o.c2).box(2, 6, -1, 4, 8, 0, o.c2).box(-1, 7, -1, 0, 9, 0, o.c2);
    return v;
  },
  phoenix: (o) => sprite(new Vox(), [
    '.....a.....',
    '....aba....',
    'a...aca...a',
    'ab..aba..ba',
    'abb.aaa.bba',
    '.abbbabbba.',
    '..abbbbba..',
    '....bbb....',
    '...b.b.b...',
    '..a..a..a..',
  ], { a: o.c2, b: o.c, c: o.a }, { z0: -1, z1: 0 }),
  whirl: (o) => {
    const v = new Vox();
    for (let i = 0; i < 70; i++) {
      const t = i * 0.28, r = 0.5 + i * 0.085;
      v.box(Math.round(Math.cos(t) * r), Math.round(Math.sin(t) * r) + 6, -1, Math.round(Math.cos(t) * r), Math.round(Math.sin(t) * r) + 6, 0, i % 7 < 4 ? o.c : o.c2);
    }
    v.box(-1, 5, -1, 0, 6, 0, o.a);
    return v;
  },
  map: (o) => sprite(new Vox(), [
    'aaaaaaaaaaa',
    'abbbbbbbbba',
    'ab.c.bbbbba',
    'abbbc.bbbba',
    'abbbbbc.bba',
    'abbbbbbbcba',
    'abbbbbbdbda',
    'abbbbbbbdba',
    'abbbbbbdbda',
    'aaaaaaaaaaa',
  ], { a: o.c2, b: o.c, c: 0x8a5a34, d: o.a }, { z0: 0, z1: 0 }),
  scroll: (o) => sprite(new Vox(), [
    '.cccccccc.',
    'cbbbbbbbbc',
    '.aaaaaaaa.',
    '.adddddda.',
    '.aaaaaaaa.',
    '.addddda..',
    '.aaaaaaaa.',
    '.adddddda.',
    'cbbbbbbbbc',
    '.cccccccc.',
  ], { a: o.c, b: o.c2, c: 0x6e4a28, d: o.a }, { z0: 0, z1: 0 }),
  pit: (o) => {
    const v = new Vox();
    v.box(-6, 0, -6, 5, 1, 5, o.c);
    v.box(-4, 1, -4, 3, 1, 3, null).box(-4, 0, -4, 3, 0, 3, o.c2);
    for (const [x, z] of [[-3, -3], [2, 2], [-3, 2], [2, -3], [0, 0]]) v.box(x, 1, z, x, 3, z, 0x9aa3b5).set(x, 4, z, o.a);
    return v;
  },
  wall: (o) => {
    const v = new Vox();
    for (let y = 0; y < 10; y++) for (let x = -6; x < 6; x++) {
      const brick = ((x + (y % 2 ? 1 : 0)) & 3) === 0 || y % 3 === 2;
      v.box(x, y, -1, x, y, 0, brick ? o.c2 : o.c);
    }
    for (let x = -6; x < 6; x += 3) v.box(x, 10, -1, x + 1, 11, 0, o.c);
    v.box(-1, 4, 1, 0, 5, 1, o.a);
    return v;
  },
  mirror: (o) => sprite(new Vox(), [
    '..ccccccc..',
    '.cbbbbbbbc.',
    'cbaaaaaaabc',
    'cbawaaaaabc',
    'cbaawaaaabc',
    'cbaaawaaabc',
    'cbaaaaaaabc',
    'cbaaaaaaabc',
    '.cbbbbbbbc.',
    '..ccccccc..',
    '....ccc....',
    '...ccccc...',
  ], { a: o.c, b: o.c2, c: GOLD, w: o.a }, { z0: -1, z1: 0 }),
  prism: (o) => {
    const v = new Vox();
    for (let y = 0; y < 11; y++) { const r = Math.floor((11 - y) / 2); v.box(-r, y, -1, r - 1, y, 0, y % 3 ? o.c : o.c2); }
    v.box(-1, 3, 1, 0, 5, 1, o.a);
    for (let i = 0; i < 6; i++) v.set(3 + i, 3 - Math.floor(i / 2), 0, [0xff5d73, 0xffe066, 0x6fe08a][i % 3]);
    return v;
  },
  cube: (o) => {
    const v = new Vox();
    v.box(-4, 0, -4, 3, 7, 3, o.c);
    v.box(-4, 7, -4, 3, 7, 3, o.c2).box(3, 0, -4, 3, 7, 3, o.c2);
    for (let i = -4; i <= 3; i++) v.set(i, 3, 4, o.a).set(-1, i + 4, 4, o.a);
    v.box(-2, 2, 4, 1, 5, 4, o.a).box(-1, 3, 4, 0, 4, 4, WHITE);
    return v;
  },
  chain: (o) => {
    const v = new Vox();
    for (let k = 0; k < 4; k++) {
      const y = 1 + k * 3, x = k % 2 ? 1 : -2;
      if (k % 2) { v.box(x - 1, y - 1, -1, x + 1, y + 2, -1, o.c); v.box(x, y, -1, x, y + 1, -1, null); }
      else { v.box(x - 1, y, -2, x + 1, y + 1, 0, o.c); v.box(x, y, -1, x, y + 1, -1, null); }
    }
    v.box(-3, 12, -2, 2, 13, 0, o.c2).set(-1, 14, -1, o.a);
    return v;
  },
  blocks: (o) => {
    const v = new Vox();
    v.box(-6, 0, -2, -3, 3, 1, o.c).box(-2, 0, -2, 1, 3, 1, o.c2).box(2, 0, -2, 5, 3, 1, o.a);
    v.box(-4, 4, -2, -1, 7, 1, o.c2).box(0, 4, -2, 3, 7, 1, o.c);
    v.box(-2, 8, -2, 1, 11, 1, o.a);
    return v;
  },
  nest: (o) => {
    const v = new Vox();
    for (let i = 0; i < 26; i++) { const t = (i / 26) * Math.PI * 2; v.set(Math.round(Math.cos(t) * 5) - 1, i % 2, Math.round(Math.sin(t) * 5) - 1, i % 3 ? o.c : o.c2); v.set(Math.round(Math.cos(t) * 4.3) - 1, 2, Math.round(Math.sin(t) * 4.3) - 1, o.c); }
    v.blob(-1.5, 4, 0, 1.8, 2.4, 1.8, 0xd8432f).blob(1.8, 3.8, -0.5, 1.6, 2.2, 1.6, 0xffb259);
    v.set(-2, 6, 0, o.a).set(1, 6, 0, o.a).set(0, 7, -1, 0xffe066);
    return v;
  },
  volcano: (o) => {
    const v = new Vox();
    for (let y = 0; y < 8; y++) { const r = 7 - y * 0.7; v.blob(0, y, 0, r, 0.6, r, y > 5 ? o.c2 : 0x5a3b36); }
    v.box(-1, 6, -1, 0, 8, 0, o.a);
    v.box(-1, 9, -1, 0, 11, 0, o.c).set(1, 12, 0, o.c3).set(-2, 13, -1, o.c);
    for (const [x, z] of [[-3, 3], [2, 4], [4, -2]]) v.box(x, 0, z, x, 3 - Math.abs(x) / 3, z, o.c);
    return v;
  },
  wave: (o) => sprite(new Vox(), [
    '......aaaa.',
    '....aabbbba',
    '...abbbccba',
    '..abbbc..a.',
    '..abbc.....',
    '.abbbc.....',
    'abbbbbc..a.',
    'abbbbbbccba',
    'aaaaaaaaaaa',
  ], { a: o.c2, b: o.c, c: o.c3 || o.a }, { z0: -1, z1: 1 }),
  pearl: (o) => {
    const v = new Vox();
    v.box(-6, 0, -3, 5, 1, 3, o.c2).box(-6, 2, -3, 5, 2, -3, o.c2);
    for (let i = 0; i < 6; i++) v.box(-6 + i * 2, 1, -4, -5 + i * 2, 6 - Math.abs(i - 2.5), -4, o.c2);
    v.blob(0, 4, 0, 2.4, 2.4, 2.4, o.c);
    v.set(-1, 5, 2, WHITE).set(0, 5, 2, o.a);
    return v;
  },
  reef: (o) => {
    const v = new Vox();
    v.box(-6, 0, -4, 5, 0, 3, 0xd9b56a);
    for (const [x, z, h, col] of [[-4, -2, 7, 0xff8f8f], [-1, 1, 5, o.c3], [2, -1, 8, 0xc77dff], [4, 2, 4, 0xff8f8f]]) {
      v.box(x, 1, z, x, h, z, col);
      v.set(x - 1, h - 2, z, col).set(x + 1, h - 3, z, col).set(x - 1, h - 1, z, col);
    }
    v.box(-6, 9, -4, 5, 9, 3, o.c).paint(-6, 9, -4, 5, 9, 3, (x, y, z) => ((x + z) % 3 ? o.c : o.c3));
    return v;
  },
  flower: (o) => sprite(new Vox(), [
    '...aaa.....',
    '..abbba....',
    '..abcba.aa.',
    '..abbba.ab.',
    '...aaa..aa.',
    '....d..d...',
    '.aa.d.d....',
    '.aad.dd....',
    '....dd.....',
    '....d......',
    '...eee.....',
  ], { a: o.c, b: o.c, c: o.a, d: o.c2, e: 0x8a5a34 }, { z0: -1, z1: 0 }),
  potion: (o) => sprite(new Vox(), [
    '...ccc...',
    '...ddd...',
    '...aaa...',
    '..aabaa..',
    '.aabbbaa.',
    'aabbwbbaa',
    'abbbbbbba',
    'abbbbbbba',
    '.abbbbba.',
    '..aaaaa..',
  ], { a: 0xdff1ff, b: o.c, c: o.c2, d: 0x6e4a28, w: o.a }, { z0: -1, z1: 1 }),
  leaf: (o) => sprite(new Vox(), [
    '.......aa',
    '.....aabb',
    '...aabbba',
    '..abbbcba',
    '.abbbcbba',
    '.abbcbbba',
    'abbcbbba.',
    'abcbbaa..',
    'acaaa....',
    'c........',
  ], { a: o.c2, b: o.c, c: o.c3 || o.a }, { z0: -1, z1: 0 }),
  forest: (o) => {
    const v = new Vox();
    v.box(-6, 0, -4, 5, 0, 3, 0x6b5138);
    for (const [x, z, h] of [[-4, -2, 5], [0, 1, 7], [3, -2, 4], [-2, 2, 3]]) {
      v.box(x, 1, z, x, h - 1, z, 0x6e4a28);
      v.blob(x + 0.5, h + 1, z + 0.5, 2.2, 2.6, 2.2, o.c);
      v.set(x, h + 2, z + 2, o.a);
    }
    return v;
  },
  thorn: (o) => {
    const v = new Vox();
    for (let i = 0; i < 40; i++) {
      const t = i * 0.3;
      const x = Math.round(Math.sin(t) * 4), y = Math.round(i * 0.3);
      v.box(x, y, -1, x, y, 0, o.c2);
      if (i % 5 === 0) v.set(x + (x > 0 ? 1 : -1), y + 1, 0, o.c).set(x + (x > 0 ? 2 : -2), y + 1, 0, o.a);
    }
    v.blob(0, 12.5, 0, 1.6, 1.4, 1.2, o.a);
    return v;
  },
  anvil: (o) => {
    const v = new Vox();
    v.box(-3, 0, -2, 2, 1, 1, o.c2).box(-2, 2, -1, 1, 4, 0, o.c2);
    v.box(-5, 5, -2, 4, 7, 1, o.c).box(5, 6, -2, 6, 7, 1, o.c).set(7, 7, -1, o.c);
    v.box(-2, 8, -1, 1, 9, 0, o.a).set(-3, 10, -1, 0xffe066).set(2, 11, 0, 0xffe066).set(0, 12, -1, 0xff5d73);
    return v;
  },
  quarry: (o) => {
    const v = new Vox();
    v.box(-6, 0, -4, 5, 0, 3, o.c2);
    for (let k = 0; k < 4; k++) v.box(-6 + k, 1 + k, -4, 5, 1 + k, -4 + (3 - k), k % 2 ? o.c : o.c3);
    v.box(-5, 1, 1, -3, 3, 3, o.c).box(1, 1, 1, 3, 2, 3, o.c3);
    v.box(-1, 5, -2, 0, 6, -1, o.a);
    return v;
  },
  rocks: (o) => {
    const v = new Vox();
    for (const [x, y, r] of [[-3, 9, 1.8], [2, 11, 1.4], [0, 6, 2.4], [-4, 3, 1.6], [3, 2, 2]]) v.blob(x, y, 0, r, r, r, y > 7 ? o.c : o.c2);
    for (let x = -6; x < 6; x++) v.set(x, 0, 0, o.a);
    return v;
  },
  sword: (o) => sprite(new Vox(), [
    '.....a.....',
    '....aba....',
    '....aba....',
    '....aba....',
    '....aba....',
    '....aba....',
    '....aba....',
    '..ccccccc..',
    '....ddd....',
    '....ddd....',
    '.....c.....',
  ], { a: o.c, b: o.a, c: o.c2, d: 0x6e4a28 }, { z0: -1, z1: 0 }),
  star: (o) => sprite(new Vox(), [
    '.....a.....',
    '....aba....',
    '....aba....',
    'aaaabbbaaaa',
    '.abbbwbbba.',
    '..abbbbba..',
    '...abbba...',
    '..abbabba..',
    '.abba.abba.',
    '.aa.....aa.',
  ], { a: o.c2, b: o.c, w: o.a }, { z0: -1, z1: 0 }),
  temple: (o) => {
    const v = new Vox();
    v.box(-6, 0, -3, 5, 1, 2, o.c);
    for (const x of [-5, -2, 1, 4]) v.box(x, 2, 0, x, 8, 1, o.c3 || WHITE);
    v.box(-6, 9, -3, 5, 9, 2, o.c2);
    for (let y = 10; y < 13; y++) { const r = 13 - y; v.box(-r * 2, y, -2, r * 2 - 1, y, 1, o.c); }
    v.set(-1, 13, 0, o.a).set(0, 13, 0, o.a);
    return v;
  },
  sun: (o) => {
    const v = new Vox();
    v.blob(0, 6, 0, 3.4, 3.4, 1.2, o.c);
    v.blob(0, 6, 0.5, 2, 2, 1, o.a);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; line2(v, Math.cos(t) * 4.5, 6 + Math.sin(t) * 4.5, Math.cos(t) * 6.5, 6 + Math.sin(t) * 6.5, o.c2); }
    return v;
  },
  grave: (o) => {
    const v = new Vox();
    v.box(-6, 0, -3, 5, 0, 2, 0x5a3b36);
    v.box(-3, 1, -1, 2, 8, 0, o.c).box(-2, 9, -1, 1, 9, 0, o.c);
    v.box(-1, 4, 1, 0, 7, 1, o.c2).box(-2, 6, 1, 1, 6, 1, o.c2);
    v.set(4, 1, 1, o.a).set(4, 2, 1, o.a).set(-5, 1, 1, o.a);
    return v;
  },
  eye: (o) => sprite(new Vox(), [
    '...aaaaa...',
    '.aabbbbbaa.',
    'abbbcccbbba',
    'abbcwddcbba',
    'abbcdddcbba',
    'abbbcccbbba',
    '.aabbbbbaa.',
    '...aaaaa...',
  ], { a: o.c2, b: 0xe8e4dc, c: o.c, d: o.a, w: WHITE }, { z0: -1, z1: 0, oy: 3 }),
  skull: (o) => sprite(new Vox(), [
    '..aaaaaaa..',
    '.aaaaaaaaa.',
    'aaaaaaaaaaa',
    'aabbaaabbaa',
    'aabcaaacbaa',
    'aaaaaaaaaaa',
    '.aaaabaaaa.',
    '..aaaaaaa..',
    '..ababab...',
    '...aaaaa...',
  ], { a: o.c, b: INK, c: o.a }, { z0: -2, z1: 1 }),
  graveyard: (o) => {
    const v = new Vox();
    v.box(-6, 0, -4, 5, 0, 3, o.c2);
    for (const [x, z, h] of [[-4, -2, 4], [0, 1, 5], [3, -3, 3]]) { v.box(x, 1, z, x + 1, h, z, 0x8f958c); v.set(x, h + 1, z, 0x8f958c); }
    v.blob(-1, 8, -1, 2.2, 1.6, 1.4, o.c3 || o.c);
    v.set(-2, 8, 0, o.a).set(0, 8, 0, o.a);
    return v;
  },
  hand: (o) => sprite(new Vox(), [
    '..a.a.a....',
    '.abababa...',
    '.abababa.a.',
    '.abababaab.',
    '.abbbbbbba.',
    '.abbbbbba..',
    '..abbbba...',
    '..abbbba...',
    'ccccccccccc',
    'c.c.c.c.c.c',
  ], { a: o.c2, b: o.c, c: 0x5a3b36 }, { z0: -1, z1: 0 }),
  // ---------------------------------------------------------------- expansion icons
  snowflake: (o) => {
    const v = sprite(new Vox(), [
      '.....a.....',
      '...a.a.a...',
      '....aba....',
      '.a..aba..a.',
      '..aabbbaa..',
      'aaabbcbbaaa',
      '..aabbbaa..',
      '.a..aba..a.',
      '....aba....',
      '...a.a.a...',
      '.....a.....',
    ], { a: o.c, b: o.c2, c: o.a }, { z0: -1, z1: 0 });
    if (o.burst) for (const [x, y] of [[-6, 11], [5, 11], [-6, -1], [5, -1]]) v.set(x, y, 0, o.a);
    return v;
  },
  paw: (o) => sprite(new Vox(), [
    '..aa.aa..',
    '..aa.aa..',
    'aa.....aa',
    'aa.....aa',
    '...bbb...',
    '..bbbbb..',
    '.bbbbbbb.',
    '.bbbbbbb.',
    '..bb.bb..',
  ], { a: o.c2, b: o.a }, { z0: -1, z1: 0 }),
  glacier: (o) => sprite(new Vox(), [
    '.....a.....',
    '....aab....',
    '...aabbb...',
    '..aaccbbb..',
    '..acccbbbb.',
    '.aaccccbbb.',
    '.acccccbbbb',
    'aaccccccbbb',
    'ddddddddddd',
  ], { a: o.a, b: o.c2, c: o.c, d: o.c2 }, { z0: -2, z1: 1 }),
  cloud: (o) => {
    const v = sprite(new Vox(), [
      '....aaa....',
      '..aabbbaa..',
      '.abbbbbbba.',
      'abbbbbbbbba',
      'abbbbbbbbba',
      '.aaaaaaaaa.',
    ], { a: o.c2, b: o.c }, { z0: -1, z1: 1, oy: 5 });
    if (o.sun) v.blob(3, 11, -2, 2.4, 2.4, 1, o.a);
    if (o.snow) for (const [x, y] of [[-4, 3], [-1, 1], [2, 3], [4, 0], [-3, 0], [0, 4]]) v.set(x, y, 0, o.a);
    if (o.rain) for (const x of [-4, -1, 2]) v.box(x, 0, 0, x, 3, 0, o.a);
    if (o.bolt) for (const [x, y] of [[0, 4], [-1, 3], [-1, 2], [0, 2], [1, 2], [0, 1], [0, 0], [-1, -1]]) v.box(x, y, -1, x, y, 0, o.a);
    return v;
  },
  shards: (o) => sprite(new Vox(), [
    '.....a.....',
    '.a...aa..a.',
    '.aa..aba.aa',
    '.aba.abaaba',
    'abbaabbaabb',
    'abbbabbbabb',
    'ccccccccccc',
  ], { a: o.a, b: o.c, c: o.c2 }, { z0: -1, z1: 1 }),
  crystal: (o) => {
    const v = sprite(new Vox(), [
      '....a....',
      '...aab...',
      '..aabbb..',
      '..acbbb..',
      '.aacbbbb.',
      '.acccbbb.',
      '.acccbbb.',
      '..accbb..',
      '...abb...',
      '....b....',
    ], { a: o.a, b: o.c2, c: o.c }, { z0: -2, z1: 1 });
    if (o.cave) for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI; v.set(Math.round(Math.cos(t) * 7) - 1, Math.round(Math.sin(t) * 9), -3, o.c2); }
    return v;
  },
  gem: (o) => sprite(new Vox(), [
    '..aaaaa..',
    '.abcbcba.',
    'abbcccbba',
    '.bbcccbb.',
    '..bbcbb..',
    '...bcb...',
    '....b....',
  ], { a: o.a, b: o.c2, c: o.c }, { z0: -1, z1: 1 }),
  cage: (o) => sprite(new Vox(), [
    '...aaaaa...',
    '..a.....a..',
    '.aaaaaaaaa.',
    '.a.b.b.b.a.',
    '.a.b.b.b.a.',
    '.a.b.c.b.a.',
    '.a.b.b.b.a.',
    '.aaaaaaaaa.',
  ], { a: o.c2, b: o.c, c: o.a }, { z0: -2, z1: 1 }),
  battery: (o) => sprite(new Vox(), [
    '...aaa...',
    '.bbbbbbb.',
    '.b...c.b.',
    '.b..cc.b.',
    '.b.cc..b.',
    '.b.cccbb.',
    '.b..cc.b.',
    '.b..c..b.',
    '.b.c...b.',
    '.bbbbbbb.',
  ], { a: o.c2, b: o.c2, c: o.c }, { z0: -1, z1: 1 }),
  plug: (o) => sprite(new Vox(), [
    '..a...a..',
    '..a...a..',
    '.bbbbbbb.',
    '.bcccccb.',
    '.bcccccb.',
    '..bcccb..',
    '...bbb...',
    '....d....',
    '....d....',
    '...dd....',
  ], { a: o.a, b: o.c2, c: o.c, d: o.c2 }, { z0: -1, z1: 0 }),
  pylon: (o) => sprite(new Vox(), [
    '....a....',
    '...aba...',
    '.bbbbbbb.',
    '...b.b...',
    '.bbbbbbb.',
    '..b...b..',
    '..bb.bb..',
    '.b..b..b.',
    'b.......b',
  ], { a: o.a, b: o.c }, { z0: -1, z1: 0 }),
  spark: (o) => sprite(new Vox(), [
    '....a....',
    '.a..a..a.',
    '..a.b.a..',
    '...bcb...',
    'aabcccbaa',
    '...bcb...',
    '..a.b.a..',
    '.a..a..a.',
    '....a....',
  ], { a: o.c, b: o.a, c: o.c2 }, { z0: -1, z1: 1 }),
  loop: (o) => sprite(new Vox(), [
    '...aaaa..',
    '..a....a.',
    '.a.....aa',
    '.a....aaa',
    '.a.......',
    'aaa....a.',
    'aa.....a.',
    '.a....a..',
    '..bbbb...',
  ], { a: o.c, b: o.a }, { z0: -1, z1: 0 }),
  feather: (o) => sprite(new Vox(), [
    '.......aa',
    '......aba',
    '.....abba',
    '....abba.',
    '...abba..',
    '..abba...',
    '.abba....',
    '.cba.....',
    'c........',
  ], { a: o.c2, b: o.c, c: o.a }, { z0: -1, z1: 0 }),
  rod: (o) => sprite(new Vox(), [
    '..a......',
    '...a.....',
    '..a.a....',
    '....b....',
    '...bbb...',
    '....b....',
    '....b....',
    '...bbb...',
    '..ccccc..',
    '.ccccccc.',
  ], { a: o.a, b: o.c, c: o.c2 }, { z0: -1, z1: 0 }),
  portal: (o) => sprite(new Vox(), [
    '...aaaaa...',
    '..a.....a..',
    '.a..bbb..a.',
    'a..b...b..a',
    'a.b..c..b.a',
    'a.b.ccc.b.a',
    'a.b..c..b.a',
    'a..b...b..a',
    '.a..bbb..a.',
    '..a.....a..',
    '...aaaaa...',
  ], { a: o.c, b: o.a, c: 0xffffff }, { z0: -1, z1: 0 }),
  orbit: (o) => {
    const v = sprite(new Vox(), [
      '....aaa....',
      '...abbba...',
      '..abbbbba..',
      'ccabbbbbacc',
      '.cabbbbbac.',
      '..cabbbac..',
      '...caaac...',
      '....ccc....',
    ], { a: o.c2, b: o.c, c: o.a }, { z0: -2, z1: 1 });
    if (o.lock) v.box(3, -3, 0, 5, -1, 0, o.a).box(3, 0, 0, 3, 1, 0, o.a).box(5, 0, 0, 5, 1, 0, o.a).set(4, 2, 0, o.a);
    return v;
  },
  comet: (o) => sprite(new Vox(), [
    '........c..',
    '......c..c.',
    '....cc..c..',
    '..bbcc.c...',
    '.babbcc....',
    'abaab......',
    'aaab.......',
    '.aa........',
  ], { a: o.c, b: o.a, c: o.c2 }, { z0: -1, z1: 1 }),
  mask: (o) => sprite(new Vox(), [
    '.aaaaaaa.',
    'aaaaaaaaa',
    'aabaaabaa',
    'abbbabbba',
    'aaaaaaaaa',
    'aaaacaaaa',
    '.aacccaa.',
    '..aaaaa..',
    '...aaa...',
  ], { a: o.c, b: o.c2, c: o.a }, { z0: -1, z1: 0 }),
  curtain: (o) => sprite(new Vox(), [
    'ddddddddddd',
    'bcb.....bcb',
    'bcbb...bbcb',
    'bcbb...bbcb',
    'bcb.....bcb',
    'bcbb...bbcb',
    'bcb.....bcb',
    'bb.......bb',
  ], { b: o.c2, c: o.c, d: o.a }, { z0: -1, z1: 0 }),
  smoke: (o) => sprite(new Vox(), [
    '..aa.......',
    '.abba..aa..',
    '.abba.abba.',
    '..aa..abba.',
    '....aa.aa..',
    '...abba....',
    '...abba.aa.',
    '....aa.abba',
    '........aa.',
  ], { a: o.c2, b: o.c }, { z0: -1, z1: 1 }),
  trapdoor: (o) => sprite(new Vox(), [
    'aaaaaaaaa',
    'abbbbbbba',
    'ab.....ba',
    'ab.ccc.ba',
    'ab.c.c.ba',
    'ab.....ba',
    'abbbbbbba',
    'aaaaaaaaa',
  ], { a: o.c2, b: o.c, c: o.a }, { z0: -1, z1: 0 }),
  cocoon: (o) => {
    const v = sprite(new Vox(), [
      '....a....',
      '....a....',
      '...bbb...',
      '..bcbcb..',
      '..bbbbb..',
      '..bcbcb..',
      '..bbbbb..',
      '...bcb...',
      '....b....',
    ], { a: o.c2, b: o.c, c: o.c2 }, { z0: -2, z1: 1 });
    if (o.wings) for (let i = 0; i < 3; i++) v.box(-6 + i, 3 + i, 0, -4, 6 - i, 0, o.a).box(3, 3 + i, 0, 5 - i, 6 - i, 0, o.a);
    if (o.burst) for (const [x, y] of [[-5, 8], [4, 8], [-5, 1], [4, 1]]) v.set(x, y, 0, o.a);
    return v;
  },
  web: (o) => sprite(new Vox(), [
    'a...a...a',
    '.a..a..a.',
    '..aaaaa..',
    '.aa.a.aa.',
    'aaaabaaaa',
    '.aa.a.aa.',
    '..aaaaa..',
    '.a..a..a.',
    'a...a...a',
  ], { a: o.c, b: o.a }, { z0: -1, z1: 0 }),
  bug: (o) => sprite(new Vox(), [
    '.a.....a.',
    '..a...a..',
    '...bbb...',
    '..bcbcb..',
    'a.bcbcb.a',
    '.abcbcba.',
    'a.bcbcb.a',
    '..bbbbb..',
    '...b.b...',
  ], { a: o.c2, b: o.c2, c: o.c }, { z0: -1, z1: 1 }),
  goblet: (o) => sprite(new Vox(), [
    'aaaaaaa',
    'abbbbba',
    'abbbbba',
    '.abbba.',
    '..aaa..',
    '...a...',
    '...a...',
    '..aaa..',
    '.aaaaa.',
  ], { a: o.c, b: o.a }, { z0: -1, z1: 1 }),
  moon: (o) => {
    const v = sprite(new Vox(), [
      '...aaaa..',
      '..aaa....',
      '.aaa.....',
      '.aa......',
      '.aa......',
      '.aaa.....',
      '..aaa....',
      '...aaaa..',
    ], { a: o.c }, { z0: -1, z1: 1 });
    for (const [x, y] of [[3, 6], [2, 2], [4, 1]]) v.set(x, y, 0, o.a);
    return v;
  },
  drop: (o) => sprite(new Vox(), [
    '....a....',
    '....a....',
    '...aaa...',
    '..aabaa..',
    '.aabbaaa.',
    '.aabaaaa.',
    '.aaaaaaa.',
    '..aaaaa..',
    '...aaa...',
  ], { a: o.c, b: o.a }, { z0: -1, z1: 1 }),
  coffin: (o) => sprite(new Vox(), [
    '...aaaa..',
    '..abbbba.',
    '.abbcbbba',
    '.abcccbba',
    '.abbcbbba',
    '..abbbba.',
    '..abbbba.',
    '...abba..',
    '....aa...',
  ], { a: o.c2, b: o.c, c: o.a }, { z0: -1, z1: 1 }),
  fang: (o) => sprite(new Vox(), [
    'ccccccccc',
    'abbbbbbba',
    '.bb...bb.',
    '.bb...bb.',
    '..b...b..',
    '..d...d..',
  ], { a: o.c2, b: o.c, c: o.c2, d: o.a }, { z0: -1, z1: 0 }),
  gear: (o) => {
    const v = sprite(new Vox(), [
      '...a.a...',
      '..aaaaa..',
      '.aabbbaa.',
      'aab...baa',
      '.ab.c.ba.',
      'aab...baa',
      '.aabbbaa.',
      '..aaaaa..',
      '...a.a...',
    ], { a: o.c, b: o.c2, c: o.a }, { z0: -1, z1: 0 });
    if (o.double) sprite(v, ['.a.a.', 'aaaaa', 'ab.ba', 'aaaaa', '.a.a.'], { a: o.c2, b: o.a }, { z0: -2, z1: -1, ox: 2, oy: 6 });
    if (o.jam) for (let i = -5; i <= 5; i++) v.set(i, 4 + Math.round(i * 0.4), 1, o.a);
    return v;
  },
  oilcan: (o) => sprite(new Vox(), [
    '.......a.',
    '......a..',
    '.bbbbba..',
    'bbccbbb..',
    'bbccbbb..',
    'bbbbbbb..',
    'bbbbbbb..',
    '.bbbbb...',
  ], { a: o.a, b: o.c, c: o.c2 }, { z0: -2, z1: 1 }),
  blueprint: (o) => sprite(new Vox(), [
    'aaaaaaaaa',
    'abbbbbbba',
    'abcbcbcba',
    'abbbbbbba',
    'abcccccba',
    'abbbcbbba',
    'abbbbbbba',
    'aaaaaaaaa',
  ], { a: o.c2, b: o.c, c: o.a }, { z0: -1, z1: 0 }),
  wrench: (o) => sprite(new Vox(), [
    '.a.....a.',
    '.aa...aa.',
    '..aaaaa..',
    '...aaa...',
    '....b....',
    '....b....',
    '....b....',
    '...bbb...',
    '...b.b...',
  ], { a: o.c, b: o.c2 }, { z0: -1, z1: 0 }),
  seal: (o) => sprite(new Vox(), [
    '...aaaaa...',
    '..a.....a..',
    '.a..bbb..a.',
    'a..b.c.b..a',
    'a.b.ccc.b.a',
    'a.bcc.ccb.a',
    'a.b.ccc.b.a',
    'a..b.c.b..a',
    '.a..bbb..a.',
    '..a.....a..',
    '...aaaaa...',
  ], { a: o.c, b: o.c2, c: o.a }, { z0: -1, z1: 0 }),
  shovel: (o) => sprite(new Vox(), [
    '....a....',
    '...aaa...',
    '....b....',
    '....b....',
    '....b....',
    '...ccc...',
    '..ccccc..',
    '..ccccc..',
    '...ccc...',
    '....c....',
  ], { a: o.a, b: o.c2, c: o.c }, { z0: -1, z1: 0 }),
  rings: (o) => sprite(new Vox(), [
    '.aaa..bbb.',
    'a...ab...b',
    'a...ab...b',
    'a...ab...b',
    '.aaa..bbb.',
  ], { a: o.c, b: o.a }, { z0: -1, z1: 0, oy: 3 }),
  crown: (o) => sprite(new Vox(), [
    'a...a...a',
    'aa.aaa.aa',
    'aaaaaaaaa',
    'abacabaca',
    'aaaaaaaaa',
  ], { a: o.c, b: o.a, c: o.c2 }, { z0: -1, z1: 1, oy: 3 }),
  // ---- summoning expansion
  horn: (o) => sprite(new Vox(), [
    '.......bb',
    '......bab',
    '.....aaab',
    '....aaa..',
    'b..aaa...',
    'baaaa....',
    'baaa.....',
    'b........',
  ], { a: o.c, b: o.c2 }, { z0: -1, z1: 1 }),
  bonfire: (o) => sprite(new Vox(), [
    '....c....',
    '...ccc...',
    '..cdcdc..',
    '..cdddc..',
    '.ccdddcc.',
    'a.ccccc.a',
    '.aabbbaa.',
    'aab...baa',
  ], { a: o.c, b: o.c2, c: o.a, d: 0xffe066 }, { z0: -2, z1: 1 }),
  note: (o) => sprite(new Vox(), [
    '...aaaaa',
    '...abbba',
    '...a...a',
    '...a...a',
    '...a...a',
    '.aaa.aaa',
    'aaaaaaaa',
    '.aa..aa.',
  ], { a: o.c2, b: o.a }, { z0: -1, z1: 0 }),
  chest: (o) => sprite(new Vox(), [
    '.aaaaaaa.',
    'abbbbbbba',
    'acccccccc',
    'abbbdbbba',
    'abbbdbbba',
    'abbbbbbba',
    'aaaaaaaaa',
  ], { a: o.c2, b: o.c, c: 0x3b2a1e, d: o.a }, { z0: -2, z1: 1 }),
  cannon: (o) => sprite(new Vox(), [
    '......aaa',
    '....aaaab',
    '..aaaaa..',
    'aaaaaa...',
    'aaaa.....',
    '.cc.cc...',
    'c..cc..c.',
    '.cc..cc..',
  ], { a: o.c, b: o.a, c: 0x6e4a28 }, { z0: -1, z1: 1 }),
  anchor: (o) => sprite(new Vox(), [
    '...aaa...',
    '...a.a...',
    '...aaa...',
    '.aaaaaaa.',
    '....a....',
    '....a....',
    'a...a...a',
    'aa..a..aa',
    '.aaaaaaa.',
  ], { a: o.c }, { z0: -1, z1: 0 }),
  hook: (o) => sprite(new Vox(), [
    '....b....',
    '....a....',
    '....a....',
    '....a....',
    '....a...a',
    '....a..aa',
    '.a..a.aa.',
    '.aa.aaa..',
    '..aaa....',
  ], { a: o.c, b: o.a }, { z0: -1, z1: 0 }),
  reliquary: (o) => sprite(new Vox(), [
    '....c....',
    '...ccc...',
    '..aaaaa..',
    '.abbbbba.',
    '.abcccba.',
    '.abbbbba.',
    '.aaaaaaa.',
    '..a...a..',
  ], { a: o.c, b: o.c2, c: o.a }, { z0: -2, z1: 1 }),
  candle: (o) => sprite(new Vox(), [
    '....c....',
    '...ccc...',
    '....d....',
    '...aaa...',
    '...aaa...',
    '...aaa...',
    '...aaa...',
    '.bbbbbbb.',
    '..bbbbb..',
  ], { a: o.c, b: o.c2, c: o.a, d: 0x3b2a1e }, { z0: -1, z1: 1 }),
  dice: (o) => sprite(new Vox(), [
    'aaaaaaa',
    'abaaaba',
    'aaaaaaa',
    'aaabaaa',
    'aaaaaaa',
    'abaaaba',
    'aaaaaaa',
  ], { a: o.c, b: o.c2 }, { z0: -3, z1: 3 }),
  weight: (o) => sprite(new Vox(), [
    '...bbb...',
    '...b.b...',
    '..aaaaa..',
    '.aaaaaaa.',
    '.aacccaa.',
    'aaaaaaaaa',
    'aaaaaaaaa',
  ], { a: o.c, b: o.c2, c: o.a }, { z0: -2, z1: 2 }),
  dove: (o) => sprite(new Vox(), [
    'aa.......',
    '.aaa...b.',
    '..aaaaaab',
    '.aaaaaaa.',
    'aaaaaaa..',
    '...cc....',
    '....c....',
  ], { a: o.c, b: o.a, c: 0x5fa03e }, { z0: -1, z1: 0 }),
  arena: (o) => sprite(new Vox(), [
    '.a.a.a.a.',
    'aaaaaaaaa',
    'abababab.',
    'aaaaaaaaa',
    'abababab.',
    'aaaaaaaaa',
    'ccccccccc',
  ], { a: o.c, b: o.c2, c: o.a }, { z0: -2, z1: 1 }),
  book: (o) => sprite(new Vox(), [
    '.aaa.aaa.',
    'abbbabbba',
    'abccacbba',
    'abbbabbba',
    'abccaccba',
    'abbbabbba',
    'aaaaaaaaa',
  ], { a: o.c, b: 0xf2e6c8, c: o.c2 }, { z0: -1, z1: 0 }),
  tower: (o) => sprite(new Vox(), [
    '....c....',
    '...aaa...',
    '..aaaaa..',
    '...bab...',
    '...aba...',
    '...bab...',
    '..bbbbb..',
    '.bbbbbbb.',
  ], { a: o.c, b: o.c2, c: o.a }, { z0: -2, z1: 1 }),
  scale: (o) => sprite(new Vox(), [
    '....b....',
    'aaaaaaaaa',
    'a...a...a',
    'a...a...a',
    'ccc.a.ccc',
    '....a....',
    '..aaaaa..',
  ], { a: o.c, b: o.a, c: o.c2 }, { z0: -1, z1: 0 }),
  cards: (o) => sprite(new Vox(), [
    '..bbbbb..',
    '.abbcbb..',
    '.abcccb..',
    '.abbcbb..',
    '.abbbbba.',
    '.aaaaaaa.',
  ], { a: o.c2, b: 0xf4f8ff, c: o.c }, { z0: -1, z1: 0 }),
  lantern: (o) => sprite(new Vox(), [
    '...aaa...',
    '...a.a...',
    '..bbbbb..',
    '.bcccccb.',
    '.bcdddcb.',
    '.bcdddcb.',
    '.bcccccb.',
    '..bbbbb..',
    '...bbb...',
  ], { a: o.c2, b: o.c2, c: o.c, d: o.a }, { z0: -2, z1: 1 }),
};

function line2(v, x0, y0, x1, y1, c) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let i = 0; i <= n; i++) { const t = i / n; const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t); v.box(x, y, -1, x, y, 0, c); }
}

export function buildIcon(opts) {
  const fn = ICONS[opts.i] || ICONS.cube;
  const vox = fn(opts);
  return { parts: [{ vox, at: [0, 0, 0], anim: 'icon' }], kind: 'icon', size: 1 };
}
export const ICON_KINDS = Object.keys(ICONS);
