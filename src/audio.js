// Short filtered noise for wind, footsteps and switches. No audio downloads.
let ctx,
  noise,
  volume,
  wind,
  lastStep = 0;
let enabled = true;

// Cancel scheduled ringer strikes too when skipping or restarting. The
// shared wind loop and AudioContext survive transitions.
const transients = new Set();
function track(source) {
  transients.add(source);
  source.onended = () => transients.delete(source);
}
export function silenceEffects() {
  for (const source of transients) source.stop();
  transients.clear();
}

function burst(hz, seconds, strength, loop = false) {
  if (!ctx) return;
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  source.buffer = noise;
  source.loop = loop;
  filter.type = "lowpass";
  filter.frequency.value = hz;
  gain.gain.value = strength;
  source.connect(filter).connect(gain).connect(volume);
  source.start();
  if (!loop) {
    track(source);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    source.stop(ctx.currentTime + seconds);
  }
  return gain;
}

export function unlock() {
  if (!enabled || !window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    volume = ctx.createGain();
    volume.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const channel = noise.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
    wind = burst(180, 0, 0.11, true);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
}
export function enable(on) {
  enabled = on;
  if (on) unlock();
  if (volume) volume.gain.value = on ? 1 : 0;
}
// Inharmonic metal resonances for a mechanical ringer and the corridor bell.
function strike(delay, pitch, decay) {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  for (const ratio of [1, 1.47, 2.23]) {
    const metal = ctx.createOscillator(), level = ctx.createGain();
    metal.frequency.value = pitch * ratio;
    level.gain.setValueAtTime(0.055 / ratio, start);
    level.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    metal.connect(level).connect(volume);
    track(metal);
    metal.start(start);
    metal.stop(start + decay);
  }
}

export function sound(name) {
  if (name === "drawer") { burst(380, 0.28, 0.52); burst(1680, 0.16, 0.14); }
  if (name === "closet") { burst(330, 1.65, 0.84); burst(2400, 0.77, 0.23); }
  if (name === "caught") burst(810, 0.92, 0.87);
  if (name === "switch") burst(4100, 0.072, 0.24);
  if (name === "pickup") burst(2100, 0.21, 0.33);
  if (name === "wake") burst(370, 1.38, 0.76);
  if (name === "ward") burst(1500, 1.2, 0.53);
  if (name === "power") { burst(3600, 0.12, 0.37); burst(230, 1.9, 0.81); }
  if (name === "wrong") burst(460, 0.62, 0.76);
  if (name === "paper") burst(5200, 0.34, 0.16);
  if (name === "phone") {
    for (let i = 0; i < 6; i++) strike(0.095 * i, i % 2 ? 1090 : 945, 0.36);
  }
  if (name === "bell") {
    burst(2900, 0.14, 0.36);
    strike(0.02, 760, 1.5);
  }
  if (name === "tape") {
    burst(2850, 0.11, 0.32);
    burst(1300, 1.82, 0.24);
  }
}
export function ghostStep(distance) {
  const level = Math.max(0, 1 - distance / 8);
  burst(190, 0.45, 0.8 * level);
  burst(860, 0.14, 0.16 * level);
}
export function ambience(now, walking, run, danger) {
  if (!ctx) return;
  wind.gain.setTargetAtTime(0.1 + danger * 0.62 + 0.026 * Math.sin(now / 1900), ctx.currentTime, 0.14);
  if (walking && now - lastStep > (run ? 288 : 440)) {
    burst(260, 0.19, 0.49);
    burst(1420, 0.104, 0.076);
    lastStep = now;
  }
}

export function caneSound() {
  burst(680, 0.21, 0.87);
  burst(2800, 0.07, 0.33);
  strike(0, 415, 0.17);
  burst(240, 1.6, 0.27);
}
