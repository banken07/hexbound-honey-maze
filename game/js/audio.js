// Tiny WebAudio synth: no assets, everything is oscillators.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slide = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  step() { tone(520 + Math.random() * 60, 0.05, 'triangle', 0.025); },
  bump() { tone(140, 0.09, 'square', 0.04, 0, -50); },
  flower() { tone(880, 0.12, 'sine', 0.07); tone(1318, 0.16, 'sine', 0.06, 0.07); },
  key() { tone(1046, 0.12, 'triangle', 0.08); tone(1568, 0.2, 'triangle', 0.08, 0.09); },
  gate() { tone(196, 0.35, 'sawtooth', 0.05, 0, 130); tone(392, 0.3, 'triangle', 0.06, 0.12); },
  nectar() { tone(660, 0.14, 'sine', 0.06, 0, 220); },
  checkpoint() { tone(784, 0.16, 'sine', 0.06); tone(1175, 0.22, 'sine', 0.05, 0.1); },
  sting() { tone(1200, 0.22, 'sawtooth', 0.07, 0, -800); },
  hint() { tone(1568, 0.18, 'sine', 0.045); tone(2093, 0.24, 'sine', 0.04, 0.1); },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.32, 'triangle', 0.08, i * 0.11));
  },
};
