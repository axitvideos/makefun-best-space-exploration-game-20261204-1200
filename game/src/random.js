// Astral Drift — a tiny seeded random source so the starfield, the nebulae and
// the asteroid belt look the same on every load. Deterministic rendering keeps
// the game fair to screenshot and to replay.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick `count` points inside the world, keeping `minGap` between them.
export function scatter(rng, count, width, height, minGap) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 60) {
    guard++;
    const p = { x: rng() * width, y: rng() * height };
    if (points.every((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 > minGap * minGap)) {
      points.push(p);
    }
  }
  return points;
}
