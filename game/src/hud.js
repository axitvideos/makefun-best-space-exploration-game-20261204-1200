// Astral Drift — the side panel: resource bars, the objective checklist, and
// the mission log where everything the survey finds is written down.

import { isSurveyed, surveyedCount, relicRevealed } from './world.js';

export function createHud() {
  const $ = (id) => document.getElementById(id);
  const els = {
    clock: $('clock'),
    fuelBar: $('fuelBar').firstElementChild,
    fuelVal: $('fuelVal'),
    hullBar: $('hullBar').firstElementChild,
    hullVal: $('hullVal'),
    ore: $('resOre'),
    bio: $('resBio'),
    data: $('resData'),
    credits: $('resCredits'),
    objectives: $('objectives'),
    log: $('log'),
    toast: $('toast'),
    status: $('status'),
  };
  let toastTimer = 0;

  function fmtTime(t) {
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60);
    return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function addLog(world, text, kind = '') {
    const entry = { time: world.state.time, text, kind };
    world.state.log.unshift(entry);
    if (world.state.log.length > 60) world.state.log.length = 60;
    renderLog(world);
    els.status.textContent = text;
  }

  function renderLog(world) {
    els.log.innerHTML = world.state.log.map((e) => {
      const cls = e.kind ? ` class="entry ${e.kind}"` : ' class="entry"';
      return `<div${cls}><time>${fmtTime(e.time)}</time>${escapeHtml(e.text)}</div>`;
    }).join('');
  }

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function toast(text, ms = 2600) {
    els.toast.textContent = text;
    els.toast.style.display = 'block';
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { els.toast.style.display = 'none'; }, ms);
  }

  function render(world) {
    const st = world.state;
    els.clock.textContent = fmtTime(st.time);
    els.fuelBar.style.width = `${Math.max(0, Math.min(100, st.fuel))}%`;
    els.fuelVal.textContent = String(Math.floor(st.fuel));
    els.hullBar.style.width = `${Math.max(0, Math.min(100, st.hull))}%`;
    els.hullVal.textContent = String(Math.floor(st.hull));
    els.ore.textContent = String(st.ore);
    els.bio.textContent = String(st.bio);
    els.data.textContent = String(st.data);
    els.credits.textContent = String(st.credits);

    const items = world.sites.map((site) => {
      const done = isSurveyed(world, site);
      return `<li class="${done ? 'done' : ''}">${escapeHtml(site.objective)}</li>`;
    });
    const relicDone = st.relicFound;
    const relicShown = relicRevealed(world) || relicDone;
    items.push(
      relicShown
        ? `<li class="${relicDone ? 'done' : ''}">Recover the First Cartographer's Vault</li>`
        : `<li>??? — survey every site to reveal the final lead</li>`,
    );
    els.objectives.innerHTML = items.join('');
  }

  return { addLog, renderLog, toast, render };
}
