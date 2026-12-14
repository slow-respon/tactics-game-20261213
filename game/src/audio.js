// Tiny WebAudio synth: footsteps, steel, bowstrings, fire, healing chimes and
// a low war-drum under the battle. No audio files, everything is generated.

let ctx = null;
let muted = false;
let drumTimer = null;

export function setMuted(value) {
  muted = value;
  if (muted) stopDrums();
}

export function isMuted() {
  return muted;
}

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, filterFreq = 1200, delay = 0) {
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  step() { noise(0.05, 0.03, 500); },
  sword() { noise(0.14, 0.14, 2600); tone(1180, 0.12, 'square', 0.03, 420); },
  bow() { tone(340, 0.16, 'sawtooth', 0.04, 90); noise(0.1, 0.05, 1800, 0.03); },
  fire() { noise(0.4, 0.13, 700); tone(160, 0.35, 'sawtooth', 0.05, 60); },
  heal() { tone(523, 0.22, 'sine', 0.08); tone(784, 0.3, 'sine', 0.07, null, 0.1); tone(1046, 0.36, 'sine', 0.05, null, 0.2); },
  hit() { tone(140, 0.14, 'square', 0.11, 70); noise(0.1, 0.09, 900); },
  miss() { noise(0.16, 0.06, 3200); },
  crit() { tone(880, 0.1, 'square', 0.08, 1760); noise(0.2, 0.14, 2400); },
  death() { tone(220, 0.5, 'triangle', 0.1, 55); },
  stun() { tone(196, 0.25, 'square', 0.07, 98); },
  turn() { tone(392, 0.14, 'triangle', 0.07); tone(587, 0.2, 'triangle', 0.06, null, 0.11); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.18)); },
};

export function startDrums() {
  const ac = ensure();
  if (!ac || drumTimer) return;
  let beat = 0;
  drumTimer = setInterval(() => {
    if (muted) return;
    beat++;
    tone(beat % 4 === 0 ? 74 : 58, 0.22, 'sine', 0.055, 40);
    if (beat % 8 === 6) noise(0.08, 0.015, 4000);
  }, 620);
}

export function stopDrums() {
  if (drumTimer) clearInterval(drumTimer);
  drumTimer = null;
}
