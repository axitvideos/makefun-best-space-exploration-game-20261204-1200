// Astral Drift — the world: one star system, its sites, its drifting rocks,
// and the survey state that tracks what the pilot has found so far.

import { WORLD, SITES, RELIC, SUN, GAME } from './config.js';
import { mulberry32, scatter } from './random.js';

export function createWorld() {
  const rng = mulberry32(20261204);

  // Three parallax star layers, far to near, plus soft nebula blobs.
  const stars = [0.25, 0.5, 0.9].map((parallax, layer) => ({
    parallax,
    points: scatter(rng, 170 - layer * 45, WORLD.width, WORLD.height, 26).map((p) => ({
      ...p,
      size: 0.7 + rng() * (1.1 + layer * 0.7),
      twinkle: rng() * Math.PI * 2,
    })),
  }));
  const nebulae = scatter(rng, 9, WORLD.width, WORLD.height, 620).map((p) => ({
    ...p,
    radius: 260 + rng() * 320,
    hue: [214, 268, 318, 190][Math.floor(rng() * 4)],
    alpha: 0.05 + rng() * 0.05,
  }));

  // The Shattered Ring: rocks on slow circular drift around the field centre.
  const ringSite = SITES.find((s) => s.id === 'ring');
  const asteroids = [];
  for (let i = 0; i < 26; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 40 + rng() * 190;
    asteroids.push({
      x: ringSite.x + Math.cos(angle) * dist,
      y: ringSite.y + Math.sin(angle) * dist * 0.8,
      radius: 7 + rng() * 15,
      angle: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.5,
      vx: (rng() - 0.5) * 9,
      vy: (rng() - 0.5) * 9,
      ore: 3 + Math.floor(rng() * 4),
      seed: rng() * 10,
    });
  }

  const state = {
    time: 0,
    fuel: GAME.startFuel,
    hull: GAME.startHull,
    ore: 0,
    bio: 0,
    data: 0,
    credits: GAME.startCredits,
    scanned: new Set(),
    minedOre: 0,
    relicFound: false,
    docked: false,
    scanTarget: null,
    scanProgress: 0,
    mining: null,
    mineProgress: 0,
    probe: null, // { siteId, t, total }
    flare: { nextAt: GAME.flareEverySeconds, warned: false, active: false, until: 0 },
    freezeStaged: false, // screenshot shots: hold a staged scan/mine still
    events: [], // transient floating texts in world space
    log: [],
    objectivesDone: 0,
    won: false,
    lost: false,
    endReason: '',
  };

  return {
    stars,
    nebulae,
    asteroids,
    sun: SUN,
    sites: SITES.map((s) => ({ ...s, yield: s.yield ? { ...s.yield } : undefined })),
    relic: { ...RELIC },
    state,
  };
}

// A site counts as surveyed when its id is in `scanned`; the Ring counts when
// the pilot has mined at least one chunk there.
export function isSurveyed(world, site) {
  if (site.id === 'ring') return world.state.minedOre > 0;
  return world.state.scanned.has(site.id);
}

export function surveyedCount(world) {
  return world.sites.filter((s) => isSurveyed(world, s)).length;
}

export function relicRevealed(world) {
  return surveyedCount(world) >= world.sites.length;
}

// Distance from a point to the nearest edge of a site's body.
export function distanceToSite(x, y, site) {
  return Math.hypot(x - site.x, y - site.y) - site.radius;
}
