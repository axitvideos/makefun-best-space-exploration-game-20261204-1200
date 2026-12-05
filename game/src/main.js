// Astral Drift — the game loop: states (title / playing / paused / won /
// lost), scanning, mining, docking, probes, solar flares, collisions, and
// the win/lose conditions that close the survey.

import { WORLD, SHIP, GAME, SUN } from './config.js';
import { createWorld, isSurveyed, surveyedCount, relicRevealed, distanceToSite } from './world.js';
import { createShip, steerShip, createProbe, updateProbe as advanceProbe } from './ship.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createHud } from './hud.js';
import { applyShot, isShotName } from './shots.js';

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const overlayCard = document.getElementById('overlayCard');

const world = createWorld();
const halcyon = world.sites.find((s) => s.id === 'halcyon');
const ship = createShip(halcyon.x + 120, halcyon.y + 60);
world.shipRef = ship;
const hud = createHud();
const audio = createAudio();
const renderer = createRenderer(canvas);
const input = createInput(canvas, (sx, sy) => renderer.toWorld(sx, sy));

let mode = 'title'; // title | playing | paused | won | lost
let lastTime = performance.now();
let hudClock = 0;
let collisionCooldown = 0;
let flareDamageTick = 0;
let scanSoundTick = 0;

// ---- overlay cards -------------------------------------------------------

function showOverlay(html) {
  overlayCard.innerHTML = html;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function titleCard() {
  return `
    <h1>ASTRAL DRIFT</h1>
    <h3>The Kestrel Survey</h3>
    <p>Year 2271. The Virelia Reach — six lights on the long-range scope, one
    derelict that should not be talking, and a rumour of a vault left by the
    First Cartographers. You are Pilot R. Voss, survey ship <b>Kestrel</b>.</p>
    <p>Scan every world, mine the Shattered Ring, and bring the relic home.
    Watch your fuel, mind the rocks, and do not get caught outside when
    Virelia flares.</p>
    <div class="keys">
      <b>W A S D / arrows</b> — thrust &nbsp;·&nbsp; <b>Click</b> — set course<br>
      <b>E</b> — scan a world &nbsp;·&nbsp; <b>Space</b> — mine an asteroid<br>
      <b>Q</b> — deploy survey probe &nbsp;·&nbsp; <b>C</b> — sell cargo (docked)<br>
      <b>B</b> — emergency refuel, 25 cr &nbsp;·&nbsp; <b>P</b> — pause
    </div>
    <button id="startBtn">BEGIN SURVEY</button>`;
}

function wonCard() {
  const st = world.state;
  const mins = Math.floor(st.time / 60);
  const secs = Math.floor(st.time % 60);
  return `
    <h1>SURVEY COMPLETE</h1>
    <h3>The relic is aboard</h3>
    <p>The Vault's star chart is older than every map humanity owns — and it
    matches. Six sites logged, the First Cartographers found, and the
    <b>Kestrel</b> still flying.</p>
    <p>Time <b>${mins}:${String(secs).padStart(2, '0')}</b> &nbsp;·&nbsp;
    Ore <b>${st.ore}</b> &nbsp;·&nbsp; Bio <b>${st.bio}</b> &nbsp;·&nbsp;
    Data <b>${st.data}</b> &nbsp;·&nbsp; Credits <b>${st.credits}</b></p>
    <button id="againBtn">SURVEY AGAIN</button>`;
}

function lostCard(reason) {
  return `
    <h1>SIGNAL LOST</h1>
    <h3>${reason}</h3>
    <p>The Kestrel's beacon fades over the Virelia Reach. The survey is
    unfinished — but the Reach will still be there tomorrow, and so will
    the charts you already filed.</p>
    <button id="againBtn">FLY AGAIN</button>`;
}

function bindOverlayButtons() {
  const start = document.getElementById('startBtn');
  if (start) start.addEventListener('click', () => { audio.unlock(); startGame(); });
  const again = document.getElementById('againBtn');
  if (again) again.addEventListener('click', () => window.location.reload());
}

function startGame() {
  mode = 'playing';
  hideOverlay();
  hud.addLog(world, 'Kestrel away. Good hunting, Pilot Voss.', '');
  audio.blip();
}

function endGame(won, reason) {
  const st = world.state;
  if (won) {
    st.won = true;
    st.credits += GAME.winBonusCredits;
    mode = 'won';
    hud.addLog(world, 'SURVEY COMPLETE. Every site logged, the relic recovered. Kestrel, come home.', 'good');
    hud.render(world); // the panel stops re-rendering once play ends
    showOverlay(wonCard());
    audio.win();
  } else {
    st.lost = true;
    st.endReason = reason;
    mode = 'lost';
    hud.addLog(world, `Signal lost — ${reason}.`, 'bad');
    hud.render(world); // the panel stops re-rendering once play ends
    showOverlay(lostCard(reason));
    audio.alarm();
  }
  bindOverlayButtons();
}

// ---- survey actions ------------------------------------------------------

function bankYield(site, silent = false) {
  const st = world.state;
  const y = site.yield || {};
  st.ore += y.ore || 0;
  st.bio += y.bio || 0;
  st.data += y.data || 0;
  st.credits += y.credits || 0;
  if (!silent) {
    const parts = [];
    if (y.ore) parts.push(`+${y.ore} ore`);
    if (y.bio) parts.push(`+${y.bio} bio`);
    if (y.data) parts.push(`+${y.data} data`);
    if (y.credits) parts.push(`+${y.credits} cr`);
    addEvent(site.x, site.y - site.radius - 20, parts.join('  '), '#7be495');
  }
}

function addEvent(x, y, text, color) {
  world.state.events.push({ x, y, text, color, age: 0 });
}

function nearestSiteInRange(range) {
  let best = null;
  let bestD = Infinity;
  for (const site of world.sites) {
    if (site.id === 'ring') continue; // the Ring is mined, not scanned
    if (isSurveyed(world, site)) continue;
    const d = distanceToSite(ship.x, ship.y, site);
    if (d < range && d < bestD) { best = site; bestD = d; }
  }
  if (relicRevealed(world) && !world.state.relicFound) {
    const d = Math.hypot(ship.x - world.relic.x, ship.y - world.relic.y) - world.relic.radius;
    if (d < range && d < bestD) { best = world.relic; bestD = d; }
  }
  return best;
}

function nearestRockInRange() {
  let best = null;
  let bestD = Infinity;
  for (const a of world.asteroids) {
    if (a.ore <= 0) continue;
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < SHIP.mineRange && d < bestD) { best = a; bestD = d; }
  }
  return best;
}

function updateScanning(dt) {
  const st = world.state;
  if (st.freezeStaged) return; // a staged screenshot pose holds still
  const target = nearestSiteInRange(SHIP.scanRange);
  if (input.scanHeld && target && !st.docked) {
    if (st.scanTarget !== target) {
      st.scanTarget = target;
      st.scanProgress = 0;
    }
    st.scanProgress += dt / GAME.scanSeconds;
    scanSoundTick += dt;
    if (scanSoundTick > 0.28) { scanSoundTick = 0; audio.scanTick(); }
    if (st.scanProgress >= 1) {
      const done = st.scanTarget;
      st.scanTarget = null;
      st.scanProgress = 0;
      if (done.id === 'relic') {
        st.relicFound = true;
        hud.addLog(world, done.blurb, 'good');
        audio.found();
        addEvent(done.x, done.y - done.radius - 20, 'RELIC RECOVERED', '#ffcf5c');
        endGame(true);
      } else {
        st.scanned.add(done.id);
        bankYield(done);
        hud.addLog(world, done.blurb, 'good');
        audio.found();
        if (relicRevealed(world)) {
          hud.addLog(world, 'All sites surveyed — a new signal resolved at the heart of the Reach. The Vault.', 'good');
        }
      }
    }
  } else {
    st.scanTarget = null;
    st.scanProgress = 0;
  }
}

function updateMining(dt) {
  const st = world.state;
  if (st.freezeStaged) return; // a staged screenshot pose holds still
  const rock = nearestRockInRange();
  if (input.mineHeld && rock && !st.docked) {
    if (st.mining !== rock) { st.mining = rock; st.mineProgress = 0; }
    st.mineProgress += dt / GAME.mineSeconds;
    if (st.mineProgress >= 1) {
      st.mineProgress = 0;
      rock.ore -= 1;
      st.ore += 1;
      st.minedOre += 1;
      addEvent(rock.x, rock.y - rock.radius - 8, '+1 ORE', '#7be495');
      audio.mine();
      if (st.minedOre === 1) {
        hud.addLog(world, 'First ore cut in the Shattered Ring. The Ring is surveyed.', 'good');
      }
    }
  } else {
    st.mining = null;
    st.mineProgress = 0;
  }
}

function updateDocking(dt) {
  const st = world.state;
  const d = distanceToSite(ship.x, ship.y, halcyon);
  const wasDocked = st.docked;
  st.docked = d < SHIP.dockRange && Math.hypot(ship.vx, ship.vy) < 120;
  if (st.docked && !wasDocked) {
    ship.autopilot = false;
    ship.waypoint = null;
    hud.addLog(world, 'Docked at Waystation Halcyon. Refuelling…', '');
    audio.dock();
  }
  if (st.docked) {
    if (st.fuel < GAME.startFuel) st.fuel = Math.min(GAME.startFuel, st.fuel + GAME.refuelRate * dt);
    if (st.hull < GAME.startHull && st.ore >= 1) {
      // Hull patches are paid in ore: 1 ore per 5 hull.
      const need = Math.min(GAME.repairRate * dt, GAME.startHull - st.hull);
      const cost = need / 5;
      if (st.ore >= cost) {
        st.ore -= cost;
        st.hull += need;
      }
    }
  }
}

function updateProbe(dt) {
  const st = world.state;
  if (!st.probe) return;
  if (advanceProbe(st.probe, dt)) {
    const site = world.sites.find((s) => s.id === st.probe.siteId);
    st.data += 8;
    hud.addLog(world, `Probe back from ${site ? site.name : 'deep field'}: +8 data, no casualties.`, 'good');
    audio.found();
    st.probe = null;
  }
}

function launchProbe() {
  const st = world.state;
  if (st.probe) { hud.toast('Probe already out — wait for it to return'); return; }
  const target = nearestSiteInRange(SHIP.scanRange + 260);
  if (!target || target.id === 'relic') { hud.toast('No survey target in probe range'); return; }
  st.probe = createProbe(target.id, GAME.probeSeconds);
  hud.addLog(world, `Probe away to ${target.name}. Round trip about ${GAME.probeSeconds} seconds.`, '');
  audio.blip();
}

function sellCargo() {
  const st = world.state;
  if (!st.docked) { hud.toast('Sell cargo at Waystation Halcyon — dock first'); return; }
  const value = Math.floor(st.ore) * 2 + st.bio * 3;
  if (value <= 0) { hud.toast('Hold is empty — nothing to sell'); return; }
  st.credits += value;
  hud.addLog(world, `Sold ${Math.floor(st.ore)} ore and ${st.bio} bio-samples at Halcyon: +${value} credits.`, 'good');
  st.ore = 0;
  st.bio = 0;
  audio.found();
}

function emergencyRefuel() {
  const st = world.state;
  if (st.fuel > 20) { hud.toast('Tanks are fine — emergency refuel is for empty tanks'); return; }
  if (st.credits < 25) { hud.toast('Emergency refuel costs 25 credits — not enough'); return; }
  st.credits -= 25;
  st.fuel = Math.min(GAME.startFuel, st.fuel + 45);
  hud.addLog(world, 'Emergency refuel drone dispatched: −25 credits, +45 fuel. Do not make a habit of it.', 'warn');
  audio.dock();
}

function updateFlare(dt) {
  const st = world.state;
  const f = st.flare;
  if (f.active) {
    if (st.time >= f.until) {
      f.active = false;
      f.nextAt = st.time + GAME.flareEverySeconds;
      hud.addLog(world, 'Flare passed. Virelia settles back to a simmer.', '');
    } else if (!st.docked) {
      flareDamageTick += dt;
      if (flareDamageTick > 1) {
        flareDamageTick = 0;
        st.hull = Math.max(0, st.hull - 2);
        if (st.hull <= 0) endGame(false, 'Hull burned away in the solar flare');
      }
    }
    return;
  }
  if (!f.warned && st.time >= f.nextAt - GAME.flareWarnSeconds) {
    f.warned = true;
    hud.addLog(world, 'WARNING: Virelia flare inbound in 6 seconds. Dock, or ride it out.', 'warn');
    audio.alarm();
  }
  if (st.time >= f.nextAt) {
    f.active = true;
    f.warned = false;
    f.until = st.time + 8;
    hud.addLog(world, 'SOLAR FLARE. Hull taking damage in open space.', 'bad');
  }
}

function updateCollisions(dt) {
  const st = world.state;
  collisionCooldown = Math.max(0, collisionCooldown - dt);
  // Planets and stations are solid.
  for (const site of world.sites) {
    if (site.id === 'ring') continue;
    const dx = ship.x - site.x;
    const dy = ship.y - site.y;
    const d = Math.hypot(dx, dy);
    const min = site.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      ship.x = site.x + (dx / d) * min;
      ship.y = site.y + (dy / d) * min;
      const vn = (ship.vx * dx + ship.vy * dy) / d;
      if (vn < 0) {
        ship.vx -= 1.6 * vn * (dx / d);
        ship.vy -= 1.6 * vn * (dy / d);
      }
    }
  }
  // The sun burns.
  const ds = Math.hypot(ship.x - SUN.x, ship.y - SUN.y);
  if (ds < SUN.radius + SHIP.radius + 10) {
    st.hull = Math.max(0, st.hull - 30 * dt);
    if (collisionCooldown <= 0) {
      collisionCooldown = 1;
      hud.addLog(world, 'Too close to Virelia — the hull is cooking.', 'bad');
      audio.alarm();
    }
  }
  // Asteroids hurt and bounce.
  for (const a of world.asteroids) {
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const d = Math.hypot(dx, dy);
    const min = a.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      ship.x = a.x + (dx / d) * min;
      ship.y = a.y + (dy / d) * min;
      const vn = (ship.vx * dx + ship.vy * dy) / d;
      if (vn < 0) {
        ship.vx -= 1.8 * vn * (dx / d);
        ship.vy -= 1.8 * vn * (dy / d);
      }
      if (collisionCooldown <= 0) {
        collisionCooldown = 0.9;
        st.hull = Math.max(0, st.hull - 8);
        hud.addLog(world, 'Rock strike! Hull −8. The Ring does not forgive drift.', 'bad');
        audio.thud();
      }
    }
  }
  if (st.hull <= 0 && mode === 'playing') endGame(false, 'Hull destroyed');
}

function updateAsteroids(dt) {
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    // Keep rocks inside the field: drift back toward its centre.
    const ring = world.sites.find((s) => s.id === 'ring');
    const dx = a.x - ring.x;
    const dy = a.y - ring.y;
    const d = Math.hypot(dx, dy);
    if (d > 230) {
      a.vx -= (dx / d) * 6 * dt;
      a.vy -= (dy / d) * 6 * dt;
    }
  }
}

function updateHints() {
  const st = world.state;
  if (st.docked) {
    hud.toast(st.fuel >= 99 ? 'Docked — tanks full, hull patched' : 'Docked — refuelling…', 900);
    return;
  }
  const target = nearestSiteInRange(SHIP.scanRange);
  if (target && !st.scanTarget) {
    hud.toast(`Hold E to scan ${target.name}`, 900);
    return;
  }
  const rock = nearestRockInRange();
  if (rock) {
    hud.toast('Hold SPACE to mine this rock', 900);
    return;
  }
  if (st.fuel < 25 && !st.docked) {
    hud.toast('LOW FUEL — dock at Halcyon or press B (25 cr)', 1200);
  }
}

// ---- main loop -----------------------------------------------------------

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  // Edge-triggered keys.
  for (const code of input.pressed) {
    if (code === 'KeyP' && (mode === 'playing' || mode === 'paused')) {
      mode = mode === 'playing' ? 'paused' : 'playing';
      if (mode === 'paused') {
        showOverlay('<h1>PAUSED</h1><h3>The Reach waits</h3><p style="text-align:center">Press P or click below to resume.</p><button id="startBtn">RESUME</button>');
        bindOverlayButtons();
      } else hideOverlay();
    }
    if (code === 'KeyM') {
      const on = audio.toggle();
      hud.toast(on ? 'Sound on' : 'Sound off');
    }
    if (code === 'KeyR' && mode !== 'title') window.location.reload();
    if (mode === 'playing') {
      if (code === 'KeyQ') launchProbe();
      if (code === 'KeyC') sellCargo();
      if (code === 'KeyB') emergencyRefuel();
    }
  }
  input.pressed.clear();

  if (input.clicked && mode === 'playing') {
    const p = input.clicked;
    ship.waypoint = { x: p.x, y: p.y };
    ship.autopilot = true;
    audio.blip();
  }
  input.clicked = null;

  if (mode === 'playing') {
    const st = world.state;
    st.time += dt;
    const thrusting = steerShip(ship, input, dt, st.fuel);
    if (thrusting) st.fuel = Math.max(0, st.fuel - SHIP.fuelPerSecond * dt);
    updateAsteroids(dt);
    updateCollisions(dt);
    updateScanning(dt);
    updateMining(dt);
    updateDocking(dt);
    updateProbe(dt);
    updateFlare(dt);
    updateHints();
    for (const ev of st.events) ev.age += dt;
    st.events = st.events.filter((ev) => ev.age < 1.6);
    if (st.fuel <= 0 && !st.docked && Math.hypot(ship.vx, ship.vy) < 25 && st.credits < 25) {
      endGame(false, 'Adrift with empty tanks and no credits for rescue');
    }
    hudClock += dt;
    if (hudClock > 0.15) { hudClock = 0; hud.render(world); }
  }

  renderer.render(world, ship, world.state.time);
  requestAnimationFrame(frame);
}

// ---- boot ----------------------------------------------------------------

function boot() {
  renderer.resize();
  window.addEventListener('resize', () => renderer.resize());

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  hud.render(world);
  hud.renderLog(world);

  if (shot && isShotName(shot)) {
    const result = applyShot({ world, ship, hud }, shot);
    hud.render(world);
    if (result === 'playing') {
      mode = 'playing';
      hideOverlay();
    } else if (result === 'won') {
      mode = 'won';
      showOverlay(wonCard());
      bindOverlayButtons();
    } else {
      mode = 'title';
      showOverlay(titleCard());
      bindOverlayButtons();
    }
  } else {
    hud.addLog(world, 'Kestrel on station at Waystation Halcyon. The Reach is yours, Pilot.', '');
    showOverlay(titleCard());
    bindOverlayButtons();
  }

  requestAnimationFrame(frame);
}

// A read handle for play-testing and debugging from the browser console.
// It exposes the live game objects; it changes nothing about how the game
// plays.
window.__astral = { world, ship, get mode() { return mode; } };

boot();
