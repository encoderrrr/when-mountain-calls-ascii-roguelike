// random.js — one seeded stream for the whole pass. The same seed
// always builds the same mountain, the same quest and the same clue,
// so a run can be shared, retried and argued about.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  // xorshift32: tiny, fast, and good enough for scattering pines.
  const next = () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    shuffle(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

// A separate stream for turn-by-turn luck, seeded from the run seed so
// replays of the same keys meet the same wolves.
export function turnRng(seed) {
  return makeRng((seed ^ 0x9e3779b9) >>> 0);
}
