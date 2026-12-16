// sound-box.js — every sound in the atlas is synthesized with WebAudio.
// No audio files, no network: a few oscillators, envelopes and a soft
// music-box arpeggio that follows the combo upward.

let ctx = null;
let muted = false;
let ambientNodes = null;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { at = 0, dur = 0.25, type = 'sine', gain = 0.16, slideTo = null } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// A pentatonic ladder: each combo step climbs one rung.
const LADDER = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export function playFind(combo) {
  const rung = LADDER[Math.min(combo, LADDER.length - 1)];
  tone(rung, { dur: 0.35, type: 'triangle', gain: 0.2 });
  tone(rung * 2, { at: 0.06, dur: 0.3, type: 'sine', gain: 0.1 });
  tone(rung * 1.5, { at: 0.12, dur: 0.4, type: 'sine', gain: 0.08 });
}

export function playWrong() {
  tone(164.81, { dur: 0.28, type: 'sawtooth', gain: 0.07, slideTo: 110 });
  tone(110, { at: 0.05, dur: 0.3, type: 'triangle', gain: 0.1 });
}

export function playHint() {
  tone(1567.98, { dur: 0.5, type: 'sine', gain: 0.09 });
  tone(2093.0, { at: 0.14, dur: 0.55, type: 'sine', gain: 0.07 });
  tone(2637.02, { at: 0.28, dur: 0.6, type: 'sine', gain: 0.05 });
}

export function playTick() {
  tone(1174.66, { dur: 0.08, type: 'square', gain: 0.035 });
}

export function playPlateComplete(stars) {
  const base = [523.25, 659.25, 783.99, 1046.5];
  base.forEach((f, i) => tone(f, { at: i * 0.13, dur: 0.55, type: 'triangle', gain: 0.16 }));
  if (stars >= 3) {
    [1318.51, 1567.98, 2093.0].forEach((f, i) =>
      tone(f, { at: 0.55 + i * 0.12, dur: 0.6, type: 'sine', gain: 0.1 }));
  }
}

export function playAtlasComplete() {
  const phrase = [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5, 1318.51];
  phrase.forEach((f, i) => tone(f, { at: i * 0.16, dur: 0.7, type: 'triangle', gain: 0.15 }));
  tone(261.63, { at: 1.3, dur: 1.6, type: 'sine', gain: 0.12 });
  tone(523.25, { at: 1.3, dur: 1.6, type: 'sine', gain: 0.1 });
  tone(783.99, { at: 1.3, dur: 1.6, type: 'sine', gain: 0.08 });
}

export function playClick() {
  tone(783.99, { dur: 0.09, type: 'triangle', gain: 0.08 });
}

// A barely-there parchment-room pad: two detuned triangles through a slow
// tremolo. Started on the first user gesture, stopped when muted.
export function startAmbient() {
  const ac = ensureContext();
  if (!ac || muted || ambientNodes) return;
  const gain = ac.createGain();
  gain.gain.value = 0.018;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.008;
  lfo.connect(lfoGain).connect(gain.gain);
  const oscA = ac.createOscillator();
  oscA.type = 'triangle';
  oscA.frequency.value = 196;
  const oscB = ac.createOscillator();
  oscB.type = 'triangle';
  oscB.frequency.value = 294.5;
  oscA.connect(gain);
  oscB.connect(gain);
  gain.connect(ac.destination);
  oscA.start();
  oscB.start();
  lfo.start();
  ambientNodes = { gain, oscA, oscB, lfo };
}

export function stopAmbient() {
  if (!ambientNodes) return;
  const { gain, oscA, oscB, lfo } = ambientNodes;
  try {
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
    oscA.stop(ctx.currentTime + 0.35);
    oscB.stop(ctx.currentTime + 0.35);
    lfo.stop(ctx.currentTime + 0.35);
  } catch { /* already stopped */ }
  ambientNodes = null;
}

export function setMuted(value) {
  muted = value;
  if (muted) stopAmbient();
  return muted;
}

export function isMuted() {
  return muted;
}
