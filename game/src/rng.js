// Seeded RNG (mulberry32). The whole simulation uses ONLY this generator:
// no Math.random() and no Date.now() anywhere in the sim, so the same seed
// plus the same inputs always produce the same fight, byte for byte.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Integer in [0, n) from a seeded rng.
export function rngInt(rng, n) {
  return Math.floor(rng() * n);
}

// Pick one element of an array with a seeded rng.
export function rngPick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
