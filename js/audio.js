// Synthesised sound: no audio files. Effects plus two small looping tunes.
let ctx = null, master = null, musicGain = null;
let settings = { sound: true, music: true };
let track = null, timer = null, step = 0, nextAt = 0;

export function audioSettings(s) { settings = s; if (musicGain) musicGain.gain.value = s.music ? 0.12 : 0; if (master) master.gain.value = s.sound ? 0.5 : 0.0001; }

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = settings.sound ? 0.5 : 0.0001;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = settings.music ? 0.12 : 0;
    musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone({ type = 'square', f = 440, to = null, dur = 0.1, vol = 0.2, at = 0, out = null }) {
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(out || master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.1, vol = 0.2, at = 0, freq = 1200, q = 0.7, type = 'bandpass' }) {
  const t0 = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

const SFX = {
  click: () => tone({ type: 'square', f: 880, dur: 0.04, vol: 0.06 }),
  draw: () => { noise({ dur: 0.08, vol: 0.12, freq: 3000 }); tone({ type: 'triangle', f: 660, to: 990, dur: 0.08, vol: 0.06 }); },
  set: () => { noise({ dur: 0.07, vol: 0.14, freq: 900 }); tone({ type: 'triangle', f: 220, dur: 0.07, vol: 0.08 }); },
  summon: () => { tone({ type: 'square', f: 330, to: 660, dur: 0.18, vol: 0.09 }); tone({ type: 'triangle', f: 495, to: 990, dur: 0.22, vol: 0.08, at: 0.06 }); noise({ dur: 0.2, vol: 0.12, freq: 600, at: 0.05 }); },
  stack: () => { for (let i = 0; i < 5; i++) tone({ type: 'square', f: 262 * 2 ** (i / 4), dur: 0.12, vol: 0.08, at: i * 0.06 }); noise({ dur: 0.5, vol: 0.18, freq: 400, at: 0.3 }); tone({ type: 'sawtooth', f: 130, to: 520, dur: 0.5, vol: 0.08, at: 0.3 }); },
  flip: () => tone({ type: 'triangle', f: 520, to: 780, dur: 0.1, vol: 0.08 }),
  spell: () => { tone({ type: 'sine', f: 880, to: 1320, dur: 0.25, vol: 0.09 }); tone({ type: 'sine', f: 1320, to: 1760, dur: 0.25, vol: 0.06, at: 0.08 }); },
  trap: () => { tone({ type: 'square', f: 300, to: 150, dur: 0.22, vol: 0.09 }); noise({ dur: 0.18, vol: 0.12, freq: 1600 }); },
  attack: () => { noise({ dur: 0.18, vol: 0.18, freq: 2200, q: 1.2 }); tone({ type: 'sawtooth', f: 220, to: 440, dur: 0.15, vol: 0.06 }); },
  hit: () => { noise({ dur: 0.16, vol: 0.3, freq: 500, type: 'lowpass' }); tone({ type: 'square', f: 140, to: 60, dur: 0.16, vol: 0.12 }); },
  shatter: () => { for (let i = 0; i < 6; i++) noise({ dur: 0.07, vol: 0.14, freq: 2500 + i * 700, at: i * 0.035, q: 4 }); tone({ type: 'square', f: 200, to: 50, dur: 0.3, vol: 0.08 }); },
  damage: () => { tone({ type: 'square', f: 200, to: 100, dur: 0.2, vol: 0.12 }); noise({ dur: 0.15, vol: 0.18, freq: 300, type: 'lowpass' }); },
  bigdamage: () => { tone({ type: 'sawtooth', f: 180, to: 45, dur: 0.5, vol: 0.14 }); noise({ dur: 0.45, vol: 0.3, freq: 250, type: 'lowpass' }); },
  heal: () => { for (let i = 0; i < 3; i++) tone({ type: 'sine', f: 660 * 2 ** (i * 4 / 12), dur: 0.16, vol: 0.07, at: i * 0.07 }); },
  buff: () => tone({ type: 'triangle', f: 600, to: 900, dur: 0.12, vol: 0.06 }),
  offer: () => { tone({ type: 'sine', f: 400, to: 200, dur: 0.3, vol: 0.08 }); noise({ dur: 0.3, vol: 0.08, freq: 1200 }); },
  turn: () => { tone({ type: 'triangle', f: 523, dur: 0.09, vol: 0.07 }); tone({ type: 'triangle', f: 784, dur: 0.12, vol: 0.07, at: 0.08 }); },
  alert: () => { tone({ type: 'square', f: 988, dur: 0.06, vol: 0.06 }); tone({ type: 'square', f: 988, dur: 0.06, vol: 0.06, at: 0.1 }); },
  win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ type: 'square', f, dur: 0.16, vol: 0.08, at: i * 0.12 })); },
  lose: () => { [392, 349, 311, 262].forEach((f, i) => tone({ type: 'triangle', f, dur: 0.28, vol: 0.09, at: i * 0.2 })); },
  pack: () => { noise({ dur: 0.4, vol: 0.2, freq: 700 }); tone({ type: 'sawtooth', f: 110, to: 440, dur: 0.4, vol: 0.06 }); },
  reveal: () => tone({ type: 'triangle', f: 700, to: 1050, dur: 0.1, vol: 0.07 }),
  rare: () => { [784, 988, 1175].forEach((f, i) => tone({ type: 'sine', f, dur: 0.2, vol: 0.08, at: i * 0.07 })); },
  epic: () => { [659, 831, 988, 1319].forEach((f, i) => tone({ type: 'square', f, dur: 0.22, vol: 0.07, at: i * 0.08 })); noise({ dur: 0.4, vol: 0.1, freq: 5000, at: 0.1 }); },
  legendary: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone({ type: 'square', f, dur: 0.3, vol: 0.08, at: i * 0.08 })); noise({ dur: 0.8, vol: 0.14, freq: 6000, at: 0.2 }); },
  coin: () => { tone({ type: 'square', f: 988, dur: 0.06, vol: 0.06 }); tone({ type: 'square', f: 1319, dur: 0.12, vol: 0.06, at: 0.06 }); },
};

export function sfx(name) {
  if (!ctx || !settings.sound) return;
  const f = SFX[name];
  if (f) try { f(); } catch { /* audio not ready */ }
}

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);
const TRACKS = {
  menu: { bpm: 96, bass: [45, 45, 52, 52, 50, 50, 52, 52], lead: [69, 0, 72, 76, 0, 74, 72, 0, 69, 0, 67, 69, 0, 72, 71, 0] },
  duel: { bpm: 128, bass: [40, 40, 47, 40, 43, 43, 45, 47], lead: [64, 67, 71, 67, 64, 0, 62, 64, 67, 71, 74, 71, 69, 0, 67, 0] },
};

export function playMusic(name) {
  if (!ctx) return;
  if (track === name) return;
  track = name;
  clearInterval(timer);
  const T = TRACKS[name];
  if (!T) return;
  step = 0;
  nextAt = ctx.currentTime + 0.1;
  const beat = 60 / T.bpm / 2;
  timer = setInterval(() => {
    if (!settings.music || !ctx) return;
    while (nextAt < ctx.currentTime + 0.25) {
      const at = nextAt - ctx.currentTime;
      const ln = T.lead[step % T.lead.length];
      if (ln) tone({ type: 'triangle', f: NOTE(ln), dur: beat * 0.9, vol: 0.5, at, out: musicGain });
      if (step % 2 === 0) tone({ type: 'sine', f: NOTE(T.bass[(step / 2) % T.bass.length]), dur: beat * 1.8, vol: 0.7, at, out: musicGain });
      step++;
      nextAt += beat;
    }
  }, 60);
}
