// Astral Drift — everything drawn: parallax starfield, nebulae, the sun,
// the worlds, the rocks, the Kestrel, and the edge arrows that point the
// pilot at what is still worth reaching.

import { WORLD, SHIP } from './config.js';
import { isSurveyed, relicRevealed, distanceToSite } from './world.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0, zoom: 1 };
  let viewW = 0;
  let viewH = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(320, rect.width);
    viewH = Math.max(240, rect.height);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function toWorld(sx, sy) {
    return {
      x: camera.x + sx / camera.zoom,
      y: camera.y + sy / camera.zoom,
    };
  }

  function updateCamera(ship) {
    // Fit the whole height of the Reach when the window is wide, otherwise
    // follow the ship; zoom never goes below what shows the action clearly.
    const fitZoom = Math.min(viewW / 1500, viewH / 1050);
    camera.zoom = Math.max(0.42, Math.min(0.9, fitZoom));
    const vw = viewW / camera.zoom;
    const vh = viewH / camera.zoom;
    camera.x = clamp(ship.x - vw / 2, 0, Math.max(0, WORLD.width - vw));
    camera.y = clamp(ship.y - vh / 2, 0, Math.max(0, WORLD.height - vh));
    if (vw >= WORLD.width) camera.x = (WORLD.width - vw) / 2;
    if (vh >= WORLD.height) camera.y = (WORLD.height - vh) / 2;
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function drawStarfield(time) {
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, viewW, viewH);
    return { vw: viewW / camera.zoom, vh: viewH / camera.zoom };
  }

  function drawNebulae(world) {
    for (const n of world.nebulae) {
      const sx = (n.x - camera.x * 0.6) * camera.zoom;
      const sy = (n.y - camera.y * 0.6) * camera.zoom;
      const r = n.radius * camera.zoom;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `hsla(${n.hue}, 70%, 55%, ${n.alpha})`);
      g.addColorStop(1, 'hsla(220, 70%, 50%, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStars(world, time) {
    for (const layer of world.stars) {
      for (const s of layer.points) {
        const sx = (s.x - camera.x * layer.parallax) * camera.zoom;
        const sy = (s.y - camera.y * layer.parallax) * camera.zoom;
        if (sx < -4 || sx > viewW + 4 || sy < -4 || sy > viewH + 4) continue;
        const a = 0.45 + 0.4 * Math.sin(time * 0.9 + s.twinkle);
        ctx.fillStyle = `rgba(214, 230, 255, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function worldToScreen(x, y) {
    return { x: (x - camera.x) * camera.zoom, y: (y - camera.y) * camera.zoom };
  }

  function drawSun(world, time) {
    const s = world.sun;
    const p = worldToScreen(s.x, s.y);
    const r = s.radius * camera.zoom;
    const pulse = 1 + 0.02 * Math.sin(time * 1.4);
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 2.4);
    g.addColorStop(0, 'rgba(255, 196, 90, 0.55)');
    g.addColorStop(0.45, 'rgba(255, 150, 60, 0.16)');
    g.addColorStop(1, 'rgba(255, 140, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.62 * pulse, 0, Math.PI * 2);
    ctx.fill();
    label(p.x, p.y + r + 16, s.name, '#ffcf8a');
  }

  function drawPlanet(site, time, scanned) {
    const p = worldToScreen(site.x, site.y);
    const r = site.radius * camera.zoom;
    // Atmosphere halo.
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.35);
    g.addColorStop(0, hexA(site.color, 0.35));
    g.addColorStop(1, hexA(site.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.35, 0, Math.PI * 2);
    ctx.fill();
    // Body with a terminator: lit side faces the sun.
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(4, 8, 16, 0.42)';
    ctx.beginPath();
    ctx.arc(p.x + r * 0.22, p.y + r * 0.14, r * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(p.x - r * 0.1, p.y - r * 0.08, r * 0.82, 0, Math.PI * 2);
    ctx.fill();
    // Surface character per world.
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    if (site.id === 'ferrum') {
      ctx.beginPath(); ctx.arc(p.x, p.y - r * 0.25, r * 0.5, 0.3, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y + r * 0.3, r * 0.35, 2.6, 5.4); ctx.stroke();
    } else if (site.id === 'thalassa') {
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.62, 0.4, 2.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y + r * 0.2, r * 0.4, 3.4, 5.6); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(p.x - r * 0.45, p.y - r * 0.5, r * 0.16, 0, Math.PI * 2); ctx.fill();
    } else if (site.id === 'sylva') {
      ctx.fillStyle = 'rgba(20, 70, 30, 0.5)';
      ctx.beginPath(); ctx.arc(p.x + r * 0.3, p.y - r * 0.2, r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x - r * 0.35, p.y + r * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fill();
    }
    if (site.id === 'thalassa') {
      // Ice ring.
      ctx.strokeStyle = 'rgba(190, 220, 255, 0.5)';
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.45, r * 0.36, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    drawSiteMarker(site, p, r, scanned);
  }

  function drawStation(site, time, scanned) {
    const p = worldToScreen(site.x, site.y);
    const r = site.radius * camera.zoom;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.sin(time * 0.25) * 0.08);
    ctx.strokeStyle = site.color;
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke();
    ctx.fillStyle = '#dfe9f7';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
    // Blinking docking lights.
    const blink = Math.sin(time * 3) > 0 ? '#7be495' : '#2a4a35';
    ctx.fillStyle = blink;
    ctx.beginPath(); ctx.arc(r * 0.72, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-r * 0.72, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawSiteMarker(site, p, r, scanned);
  }

  function drawSiteMarker(site, p, r, scanned) {
    label(p.x, p.y + r + 16, site.name, scanned ? '#7be495' : '#d7e3f4');
    if (!scanned) {
      ctx.strokeStyle = 'rgba(255, 207, 92, 0.85)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(123, 228, 149, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawField(site, scanned) {
    const p = worldToScreen(site.x, site.y);
    const r = site.radius * camera.zoom;
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = scanned ? 'rgba(123, 228, 149, 0.7)' : 'rgba(185, 196, 214, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    label(p.x, p.y + r + 16, site.name, scanned ? '#7be495' : '#d7e3f4');
  }

  function drawRelic(world, time) {
    const relic = world.relic;
    const p = worldToScreen(relic.x, relic.y);
    const r = relic.radius * camera.zoom;
    const glow = 0.5 + 0.3 * Math.sin(time * 2.2);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
    g.addColorStop(0, `rgba(255, 207, 92, ${glow * 0.5})`);
    g.addColorStop(1, 'rgba(255, 207, 92, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(time * 0.4);
    ctx.strokeStyle = '#ffcf5c';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8);
    ctx.restore();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.16, 0, Math.PI * 2); ctx.fill();
    label(p.x, p.y + r + 16, relic.name, '#ffcf5c');
  }

  function drawAsteroids(world, time) {
    for (const a of world.asteroids) {
      const p = worldToScreen(a.x, a.y);
      if (p.x < -40 || p.x > viewW + 40 || p.y < -40 || p.y > viewH + 40) continue;
      const r = a.radius * camera.zoom;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(a.angle);
      ctx.fillStyle = '#8d97a8';
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        const rr = r * (0.78 + 0.22 * Math.sin(a.seed + i * 2.1));
        const px = Math.cos(ang) * rr;
        const py = Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 220, 140, 0.75)';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.2, Math.max(1.5, r * 0.12), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (a.ore <= 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath(); ctx.moveTo(p.x - r, p.y - r); ctx.lineTo(p.x + r, p.y + r); ctx.stroke();
      }
    }
  }

  function drawShip(ship, time) {
    const p = worldToScreen(ship.x, ship.y);
    const s = SHIP.radius * camera.zoom;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 0.7 + Math.random() * 0.5;
      ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, s * 0.42);
      ctx.lineTo(-s * (1.5 + flick * 0.5), 0);
      ctx.lineTo(-s * 0.7, -s * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8f1ff';
    ctx.beginPath();
    ctx.moveTo(s * 1.25, 0);
    ctx.lineTo(-s * 0.85, s * 0.78);
    ctx.lineTo(-s * 0.45, 0);
    ctx.lineTo(-s * 0.85, -s * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f8cff';
    ctx.beginPath(); ctx.arc(s * 0.25, 0, s * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Waypoint marker.
    if (ship.waypoint) {
      const w = worldToScreen(ship.waypoint.x, ship.waypoint.y);
      ctx.strokeStyle = 'rgba(111, 211, 255, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(w.x, w.y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w.x - 14, w.y); ctx.lineTo(w.x - 5, w.y);
      ctx.moveTo(w.x + 5, w.y); ctx.lineTo(w.x + 14, w.y);
      ctx.moveTo(w.x, w.y - 14); ctx.lineTo(w.x, w.y - 5);
      ctx.moveTo(w.x, w.y + 5); ctx.lineTo(w.x, w.y + 14);
      ctx.stroke();
    }
  }

  function drawScanRing(ship, world) {
    const st = world.state;
    if (!st.scanTarget) return;
    const p = worldToScreen(ship.x, ship.y);
    const r = 34;
    ctx.strokeStyle = 'rgba(111, 211, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#6fd3ff';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + st.scanProgress * Math.PI * 2);
    ctx.stroke();
    label(p.x, p.y - r - 12, `SCANNING ${Math.round(st.scanProgress * 100)}%`, '#6fd3ff');
  }

  function drawProbe(world) {
    const probe = world.state.probe;
    if (!probe) return;
    const site = world.sites.find((s) => s.id === probe.siteId);
    if (!site) return;
    // Probe shuttles between ship and site; out for the first half, back after.
    const out = probe.t / probe.total < 0.5;
    const f = out ? (probe.t / probe.total) * 2 : 2 - (probe.t / probe.total) * 2;
    const ship = world.shipRef;
    const x = ship.x + (site.x - ship.x) * f;
    const y = ship.y + (site.y - ship.y) * f;
    const p = worldToScreen(x, y);
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 207, 92, 0.5)';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(worldToScreen(ship.x, ship.y).x, worldToScreen(ship.x, ship.y).y); ctx.stroke();
  }

  function drawEdgeArrows(world, ship) {
    const targets = world.sites.filter((s) => !isSurveyed(world, s));
    if (relicRevealed(world) && !world.state.relicFound) targets.push(world.relic);
    for (const t of targets) {
      const p = worldToScreen(t.x, t.y);
      const margin = 46;
      if (p.x > -20 && p.x < viewW + 20 && p.y > -20 && p.y < viewH + 20) continue;
      const cx = clamp(p.x, margin, viewW - margin);
      const cy = clamp(p.y, margin, viewH - margin);
      const ang = Math.atan2(p.y - cy, p.x - cx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255, 207, 92, 0.9)';
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(-8, 8); ctx.lineTo(-8, -8);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(215, 227, 244, 0.85)';
      ctx.font = '11px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      const dist = Math.round(Math.hypot(t.x - ship.x, t.y - ship.y));
      ctx.fillText(`${t.name} · ${dist}`, cx, cy + 24);
    }
  }

  function drawEvents(world) {
    const st = world.state;
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    for (const ev of st.events) {
      const p = worldToScreen(ev.x, ev.y - ev.age * 26);
      ctx.globalAlpha = Math.max(0, 1 - ev.age / 1.6);
      ctx.fillStyle = ev.color || '#7be495';
      ctx.fillText(ev.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawFlare(world) {
    const st = world.state;
    if (st.flare.active) {
      ctx.fillStyle = 'rgba(255, 120, 40, 0.10)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ SOLAR FLARE — HULL TAKING DAMAGE ⚠', viewW / 2, 34);
    } else if (st.flare.warned) {
      ctx.fillStyle = '#ffcf5c';
      ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ SOLAR FLARE INBOUND — DOCK OR RIDE IT OUT ⚠', viewW / 2, 34);
    }
  }

  function drawWorldBorder() {
    ctx.strokeStyle = 'rgba(111, 211, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      -camera.x * camera.zoom, -camera.y * camera.zoom,
      WORLD.width * camera.zoom, WORLD.height * camera.zoom,
    );
  }

  function label(x, y, text, color) {
    ctx.fillStyle = color;
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 4;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
  }

  function hexA(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return {
    resize,
    toWorld,
    updateCamera,
    render(world, ship, time) {
      updateCamera(ship);
      drawStarfield(time);
      drawNebulae(world);
      drawStars(world, time);
      drawWorldBorder();
      drawSun(world, time);
      for (const site of world.sites) {
        const scanned = isSurveyed(world, site);
        if (site.kind === 'planet') drawPlanet(site, time, scanned);
        else if (site.kind === 'station') drawStation(site, time, scanned);
        else drawField(site, scanned); // the Shattered Ring: a marked field, not a body
      }
      if (relicRevealed(world) && !world.state.relicFound) drawRelic(world, time);
      drawAsteroids(world, time);
      drawProbe(world);
      drawShip(ship, time);
      drawScanRing(ship, world);
      drawEdgeArrows(world, ship);
      drawEvents(world);
      drawFlare(world);
    },
  };
}
