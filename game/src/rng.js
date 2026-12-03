// Seeded random numbers for Ember Coast Grand Prix.
// Every random choice in the game (AI jitter, scenery, particles) comes
// from one of these, so a fixed seed replays the same race exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an integer in [min, max] from a seeded generator.
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// Pick one element of an array from a seeded generator.
export function randomPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
