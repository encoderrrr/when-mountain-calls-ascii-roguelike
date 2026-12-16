// audio.js — small synthesized sounds, no files: a boot on scree, a
// bell for the quest, a low note when the mountain wins.

let ctx = null;
let muted = false;

export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type = 'sine', gain = 0.06, when = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start); osc.stop(start + dur);
  } catch { /* sound is a garnish, never a gate */ }
}

export const sfx = {
  step: () => tone(180, 0.05, 'triangle', 0.02),
  bump: () => tone(90, 0.08, 'square', 0.03),
  hit: () => { tone(320, 0.09, 'sawtooth', 0.05); tone(160, 0.12, 'sawtooth', 0.04, 0.05); },
  hurt: () => tone(140, 0.18, 'sawtooth', 0.07),
  pickup: () => { tone(660, 0.09, 'sine', 0.05); tone(990, 0.12, 'sine', 0.05, 0.08); },
  bell: () => { tone(880, 0.5, 'sine', 0.08); tone(1318, 0.6, 'sine', 0.05, 0.12); },
  death: () => { tone(220, 0.6, 'triangle', 0.08); tone(110, 0.9, 'triangle', 0.08, 0.35); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'sine', 0.06, i * 0.13)),
};
