// Drivers for duel generators: a synchronous one for simulations and AI look-ahead,
// and an asynchronous one that waits for animations and for the human player.

export function runSync(gen, s, decide, { maxSteps = 60000, onEvent = null } = {}) {
  let r = gen.next();
  let steps = 0;
  while (!r.done) {
    if (s.winner != null) return r;
    if (++steps > maxSteps) throw new Error('duel step limit reached');
    const v = r.value;
    if (v.ev) {
      if (onEvent) onEvent(v.ev, s);
      r = gen.next();
    } else {
      r = gen.next(decide(s, v));
    }
  }
  return r;
}

// decide(s, req) and onEvent(ev, s) may return promises. stop() is polled between steps.
export async function runAsync(gen, s, { decide, onEvent, stop = () => false }) {
  let r = gen.next();
  while (!r.done) {
    if (stop()) return null;
    const v = r.value;
    if (v.ev) {
      await onEvent(v.ev, s);
      if (s.winner != null) return s.winner;
      r = gen.next();
    } else {
      if (s.winner != null) return s.winner;
      const ans = await decide(s, v);
      if (stop()) return null;
      r = gen.next(ans);
    }
  }
  return s.winner;
}
