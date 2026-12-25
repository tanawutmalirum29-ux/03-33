// Short filtered noise for wind, footsteps and switches. No audio downloads.
let ctx,
  noise,
  volume,
  wind,
  lastStep = 0;
let enabled = true;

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
export function sound(name) {
  if (name === "caught") burst(810, 0.92, 0.87);
  if (name === "switch") burst(4100, 0.072, 0.24);
  if (name === "pickup") burst(2100, 0.21, 0.33);
  if (name === "wake") burst(370, 1.38, 0.76);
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
