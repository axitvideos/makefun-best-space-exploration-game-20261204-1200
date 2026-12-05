// Astral Drift — all sound is synthesized with WebAudio: no audio files, no
// network. A tiny blip engine; the game stays silent until the pilot first
// interacts, as browsers require.

export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (!enabled) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock() { ensure(); },
    toggle() { enabled = !enabled; return enabled; },
    get on() { return enabled; },
    blip() { tone(880, 0.07, 'sine', 0.05); },
    scanTick() { tone(1240, 0.05, 'square', 0.025); },
    found() { tone(523, 0.12, 'sine', 0.07); tone(784, 0.16, 'sine', 0.07, 0.11); tone(1046, 0.22, 'sine', 0.06, 0.22); },
    mine() { tone(190, 0.08, 'triangle', 0.07, 0, 90); },
    dock() { tone(392, 0.12, 'sine', 0.06); tone(523, 0.18, 'sine', 0.06, 0.1); },
    alarm() { tone(220, 0.22, 'sawtooth', 0.05, 0, 180); tone(220, 0.22, 'sawtooth', 0.05, 0.28, 180); },
    thud() { tone(90, 0.18, 'triangle', 0.09, 0, 55); },
    win() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'sine', 0.06, i * 0.14));
    },
  };
}
