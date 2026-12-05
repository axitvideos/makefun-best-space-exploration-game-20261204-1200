// Astral Drift — the Kestrel: Newtonian thrust, drag, a click-to-fly
// autopilot, and the little survey probe that does the close work.

import { SHIP, WORLD } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    thrusting: false,
    waypoint: null, // { x, y } set by mouse click
    autopilot: false,
  };
}

export function steerShip(ship, input, dt, fuel) {
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;

  // Mouse autopilot: steer toward the waypoint, cut thrust on arrival.
  if (ship.autopilot && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) {
      ship.autopilot = false;
      ship.waypoint = null;
    } else {
      ax = dx / dist;
      ay = dy / dist;
      // Ease off as we close in so the ship settles instead of orbiting.
      const speedCap = Math.min(SHIP.maxSpeed, 60 + dist * 0.9);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > speedCap) {
        ax = 0;
        ay = 0;
      }
    }
  }

  const mag = Math.hypot(ax, ay);
  ship.thrusting = false;
  if (mag > 0.01 && fuel > 0) {
    ax /= mag;
    ay /= mag;
    ship.vx += ax * SHIP.thrust * dt;
    ship.vy += ay * SHIP.thrust * dt;
    ship.thrusting = true;
    const moving = Math.hypot(ship.vx, ship.vy);
    if (moving > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
  }

  // Drag and speed cap.
  const retain = Math.pow(SHIP.drag, dt);
  ship.vx *= retain;
  ship.vy *= retain;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft world edge: bounce back instead of leaving the map.
  const m = 30;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.6; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.6; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.6; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.6; }

  return ship.thrusting;
}

// A probe launched at a site: it flies out, samples, and comes home with data.
export function createProbe(siteId, total) {
  return { siteId, t: 0, total };
}

export function updateProbe(probe, dt) {
  probe.t += dt;
  return probe.t >= probe.total;
}
