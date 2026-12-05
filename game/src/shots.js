// Astral Drift — deterministic screenshot setups. A `?shot=` query picks one
// of four staged moments of the same game, so the screenshots are real
// renders of the game's own code, taken in a desktop browser, at a moment
// the pilot could actually reach by playing.

import { SHIP, GAME } from './config.js';
import { surveyedCount } from './world.js';

// The four shots, in the order shots.json lists them.
export const SHOT_NAMES = ['start', 'orbit', 'survey', 'relic'];

function bankYield(world, site) {
  if (!site.yield) return;
  const st = world.state;
  st.ore += site.yield.ore || 0;
  st.bio += site.yield.bio || 0;
  st.data += site.yield.data || 0;
  st.credits += site.yield.credits || 0;
}

function surveySite(ctx, site, logLine) {
  const { world, hud } = ctx;
  world.state.scanned.add(site.id);
  bankYield(world, site);
  if (logLine) hud.addLog(world, logLine, 'good');
}

// A staged moment must not be disturbed by the live flare clock or by the
// scan/mine logic, which would otherwise clear a pose no key is holding.
function calmSkies(world) {
  const st = world.state;
  st.flare.nextAt = st.time + 45;
  st.flare.warned = false;
  st.flare.active = false;
  st.freezeStaged = true;
}

export function applyShot(ctx, name) {
  const { world, ship, hud } = ctx;
  const st = world.state;
  const byId = (id) => world.sites.find((s) => s.id === id);

  if (name === 'start') {
    // Fresh survey, title screen showing. Ship parked at the waystation.
    st.time = 0;
    ship.x = byId('halcyon').x + 120;
    ship.y = byId('halcyon').y + 60;
    hud.addLog(world, 'Survey launched. Waystation Halcyon on scope — dock to top up before the long burn out.', '');
    hud.addLog(world, 'Flight plan: scan Ferrum-9, Thalassa and Sylva, then the derelict and the Ring.', '');
    return 'title';
  }

  if (name === 'orbit') {
    // Mid-survey: two worlds scanned, Kestrel holding off Thalassa mid-scan.
    st.time = 7 * 60 + 41;
    st.fuel = 62;
    st.hull = 88;
    calmSkies(world);
    surveySite(ctx, byId('ferrum'), 'Ferrum-9 surveyed: 46 ore in the hold, magnetometer still humming.');
    surveySite(ctx, byId('halcyon'), 'Docked at Halcyon. Tanks full, hull patched, coffee terrible.');
    const thalassa = byId('thalassa');
    ship.x = thalassa.x - 150;
    ship.y = thalassa.y - 90;
    ship.angle = Math.atan2(thalassa.y - ship.y, thalassa.x - ship.x);
    st.scanTarget = thalassa;
    st.scanProgress = 0.62;
    hud.addLog(world, 'Thalassa scan 62% — something is moving under the ice shelf.', 'warn');
    hud.addLog(world, 'Asteroid near-miss in the drift lane. Hull 88%. Keep an eye on the rocks.', 'warn');
    return 'playing';
  }

  if (name === 'survey') {
    // Late survey: every site done, the Vault revealed, mining the Ring.
    st.time = 21 * 60 + 5;
    st.fuel = 44;
    st.hull = 71;
    calmSkies(world);
    for (const site of world.sites) {
      if (site.id === 'ring') continue;
      surveySite(ctx, site, site.id === 'halcyon'
        ? 'Docked at Waystation Halcyon. Tanks full, hull patched.'
        : `${site.name} surveyed.`);
    }
    st.minedOre = 3;
    st.ore += 14;
    st.data += 6;
    hud.addLog(world, 'All five sites surveyed. A new signal just resolved — a vault, dead centre of the Reach.', 'good');
    hud.addLog(world, 'Mining the Ring: 3 chunks of ore cut. The rocks here do not sit still.', '');
    const ring = byId('ring');
    ship.x = ring.x + 60;
    ship.y = ring.y - 40;
    ship.angle = 0.6;
    const rock = world.asteroids[3];
    st.mining = rock;
    st.mineProgress = 0.5;
    return 'playing';
  }

  if (name === 'relic') {
    // The end: the Vault recovered, survey complete, victory card showing.
    st.time = 34 * 60 + 12;
    st.fuel = 31;
    st.hull = 79;
    calmSkies(world);
    for (const site of world.sites) {
      if (site.id === 'ring') continue;
      surveySite(ctx, site, site.id === 'halcyon'
        ? 'Docked at Waystation Halcyon. Tanks full, hull patched.'
        : `${site.name} surveyed.`);
    }
    st.minedOre = 4;
    st.ore += 18;
    st.data += 6;
    st.credits += GAME.winBonusCredits;
    st.relicFound = true;
    st.won = true;
    ship.x = world.relic.x + 110;
    ship.y = world.relic.y + 40;
    hud.addLog(world, "The Vault opens: a star chart etched before any of our maps — the First Cartographers were here first.", 'good');
    hud.addLog(world, 'SURVEY COMPLETE. Every site logged, the relic recovered. Kestrel, come home.', 'good');
    return 'won';
  }

  return 'title';
}

// Sanity: a shot name is one of the four, anything else falls back to title.
export function isShotName(name) {
  return SHOT_NAMES.includes(name);
}
