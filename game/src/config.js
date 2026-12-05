// Astral Drift — fixed tuning and the star system the survey takes place in.
// Every number here is a design choice, not a copy: the Reach, its worlds and
// their yields were invented for this game.

export const WORLD = { width: 4200, height: 2800 };

export const SHIP = {
  radius: 15,
  thrust: 260, // world units per second^2
  maxSpeed: 340,
  drag: 0.55, // velocity retained per second when coasting
  fuelPerSecond: 1.6, // fuel burned while thrusting
  scanRange: 190,
  mineRange: 210,
  dockRange: 170,
};

export const GAME = {
  startFuel: 100,
  startHull: 100,
  startCredits: 40,
  refuelRate: 22, // fuel per second while docked
  repairRate: 10, // hull per second while docked, paid in ore
  scanSeconds: 2.6,
  mineSeconds: 0.45, // seconds per ore chunk
  probeSeconds: 6, // probe round trip
  flareEverySeconds: 55,
  flareWarnSeconds: 6,
  winBonusCredits: 150,
};

// The six survey targets. `yield` is what a full scan banks; `blurb` is the
// line the log prints when the world is first found.
export const SITES = [
  {
    id: 'halcyon', kind: 'station', name: 'Waystation Halcyon', x: 640, y: 520,
    radius: 46, color: '#8fb8d8',
    blurb: 'Waystation Halcyon: the last lit window for nine light-years. Dock here to refuel and patch the hull.',
    objective: 'Dock at Waystation Halcyon',
  },
  {
    id: 'ferrum', kind: 'planet', name: 'Ferrum-9', x: 1480, y: 430,
    radius: 74, color: '#c96a3b',
    yield: { ore: 46, data: 8 },
    blurb: 'Ferrum-9: a rust-red anvil of a world. Magnetometer off the scale — raw iron everywhere.',
    objective: 'Scan Ferrum-9, the rust world',
  },
  {
    id: 'thalassa', kind: 'planet', name: 'Thalassa', x: 2750, y: 760,
    radius: 88, color: '#3f8cff',
    yield: { data: 34, bio: 22 },
    blurb: 'Thalassa: one ocean, no land, and something moving under the ice shelf. Samples secured.',
    objective: 'Scan Thalassa, the ocean world',
  },
  {
    id: 'sylva', kind: 'planet', name: 'Sylva', x: 3450, y: 1620,
    radius: 80, color: '#58b368',
    yield: { bio: 48, data: 12 },
    blurb: 'Sylva: a greenhouse world breathing chlorophyll. Spore count triple the safe baseline — and beautiful.',
    objective: 'Scan Sylva, the green world',
  },
  {
    id: 'hollow', kind: 'station', name: 'The Hollow', x: 980, y: 1950,
    radius: 52, color: '#9a8fd0',
    yield: { data: 26, credits: 30 },
    blurb: 'The Hollow: a derelict ring station, cold for forty years. Its black box still talks. Recovered.',
    objective: 'Scan The Hollow, the derelict',
  },
  {
    id: 'ring', kind: 'field', name: 'The Shattered Ring', x: 2250, y: 2050,
    radius: 150, color: '#b9c4d6',
    yield: { ore: 20, data: 6 },
    blurb: 'The Shattered Ring: a moon that lost an argument with something big. Rich pickings between the rocks.',
    objective: 'Mine ore in the Shattered Ring',
  },
];

// The final discovery. It stays hidden until every site above is surveyed.
export const RELIC = {
  id: 'relic', name: "The First Cartographer's Vault", x: 2050, y: 2450,
  radius: 60, color: '#ffcf5c',
  blurb: "The Vault opens: a star chart etched before any of our maps — the First Cartographers were here first.",
};

export const SUN = { x: 2100, y: 1350, radius: 130, color: '#ffb347', name: 'Virelia' };
