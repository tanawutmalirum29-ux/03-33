// Audio is generated locally from noise and mechanical resonances. No music,
// audio files, network requests, or worker timers are required.
export function createAudioEngine({
  win = globalThis.window, doc = globalThis.document, now = () => globalThis.performance?.now() ?? Date.now(),
} = {}) {
  let ctx, noise, volume, wind, rain, enabled = true, activated = false;
  let pageHidden = false, installed = false, lastStep = 0, lastThunder = -1;
  let resumePending = null, suspendPending = null, lastResume = -Infinity;
  const transients = new Set();
  const visible = () => !pageHidden && !doc?.hidden;
  const permitted = () => enabled && visible();
  const ready = () => !!ctx && ctx.state === "running" && permitted();
  // WebKit can reject either the operation or its returned promise. No audio
  // state must be able to throw into the render loop or consume a control tap.
  const safe = fn => { try { return fn(); } catch { return undefined; } };

  function disconnect(voice) {
    if (!voice) return;
    for (const node of voice.nodes) safe(() => node.disconnect());
  }

  function stopVoice(voice) {
    if (!voice || voice.stopped) return;
    voice.stopped = true;
    voice.source.onended = null;
    safe(() => voice.source.stop());
    disconnect(voice);
  }

  function track(voice) {
    transients.add(voice);
    voice.source.onended = () => {
      transients.delete(voice);
      voice.stopped = true;
      disconnect(voice);
    };
  }

  // Called by playback transitions. Cancel future ringer strikes as well as
  // effects already sounding; independent ambience remains uninterrupted.
  function silenceEffects() {
    for (const voice of transients) stopVoice(voice);
    transients.clear();
  }

  function stopLoops() {
    stopVoice(wind); stopVoice(rain);
    wind = rain = null;
  }

  function master(value) {
    if (!volume) return;
    safe(() => {
      volume.gain.cancelScheduledValues(ctx.currentTime);
      volume.gain.setValueAtTime(value, ctx.currentTime);
    });
  }

  function burst(hz, seconds, strength, { loop = false, type = "lowpass", q = 0.707, offset = 0 } = {}) {
    if (!ready() || !(strength > 0)) return;
    let voice;
    try {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      voice = { source, gain, nodes: [source, filter, gain], stopped: false };
      source.buffer = noise;
      source.loop = loop;
      filter.type = type;
      filter.frequency.value = Math.min(hz, ctx.sampleRate * 0.48);
      filter.Q.value = q;
      const start = ctx.currentTime;
      gain.gain.setValueAtTime(Math.max(0.0001, strength), start);
      source.connect(filter).connect(gain).connect(volume);
      if (!loop) track(voice);
      source.start(start, offset);
      if (!loop) {
        gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
        source.stop(start + seconds);
      }
      return voice;
    } catch {
      if (voice) transients.delete(voice);
      stopVoice(voice);
    }
  }

  function syncGraph() {
    if (!ready()) {
      master(0);
      stopLoops();
      silenceEffects();
      return;
    }
    resumePending = null;
    // A JS frame, a resume promise, and a statechange may all complete in
    // the same turn. These checks guarantee exactly one pair of loops.
    if (!wind) wind = burst(180, 0, 0.11, { loop: true });
    if (!rain) rain = burst(2250, 0, 0.21, { loop: true, type: "bandpass", q: 0.56, offset: 0.79 });
    master(1);
  }

  function discard(close = false) {
    const old = ctx;
    master(0);
    stopLoops();
    silenceEffects();
    if (volume) safe(() => volume.disconnect());
    if (old) {
      old.onstatechange = null;
      if (close && old.state !== "closed") {
        const closing = safe(() => old.close());
        if (closing) Promise.resolve(closing).catch(() => {});
      }
    }
    ctx = noise = volume = null;
    resumePending = suspendPending = null;
    lastResume = -Infinity;
  }

  function createContext() {
    // Safari releases and embedded web views may expose the prefixed
    // constructor exclusively. If the first constructor fails, try the other.
    const constructors = [...new Set([win?.AudioContext, win?.webkitAudioContext].filter(ctor => typeof ctor === "function"))];
    for (const Audio of constructors) {
      try {
        ctx = new Audio();
        volume = ctx.createGain();
        volume.gain.value = 0;
        volume.connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.max(1, Math.round(ctx.sampleRate * 4)), ctx.sampleRate);
        const channel = noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
        const current = ctx;
        ctx.onstatechange = () => {
          if (ctx !== current) return;
          if (current.state === "closed") discard();
          else syncGraph();
        };
        return true;
      } catch {
        discard(true);
      }
    }
    return false;
  }

  function requestResume(trusted = false, force = false) {
    if (!activated || !permitted()) return;
    if (ctx?.state === "closed") discard();
    // After a previously trusted activation we may recreate a context that
    // WebKit closed during interruption, even if no pageshow event arrives.
    // Throttle failed constructors as well as resume promises.
    const time = now();
    if (!ctx) {
      if (!trusted && !force && time - lastResume < 1000) return;
      lastResume = time;
      if (!createContext()) { lastResume = time; return; }
    }
    if (ctx.state === "running") {
      syncGraph();
      return;
    }
    const current = ctx;
    // The resume() from pointerdown/touchstart can wait forever for Safari's
    // subsequent touchend activation. Always let a later trusted gesture
    // retry in its own synchronous user activation, even if an old promise
    // is pending. Automatic retry is throttled and never stacks promises.
    if (!trusted && !force && (resumePending || time - lastResume < 1000)) return;
    if (!trusted && force && resumePending) return;
    lastResume = time;
    const token = {};
    resumePending = token;
    let result;
    try { result = current.resume(); } catch {
      if (resumePending === token) resumePending = null;
      return;
    }
    syncGraph();
    Promise.resolve(result).then(() => {
      if (ctx !== current) return;
      if (resumePending === token) resumePending = null;
      if (permitted()) syncGraph();
      else suspend();
    }, () => {
      if (ctx !== current) return;
      if (resumePending === token) resumePending = null;
      syncGraph();
    });
  }

  function suspend() {
    // Disconnect prior loops and effects before suspending hardware: nothing
    // scheduled can become audible unexpectedly after a tab/app is restored.
    master(0);
    stopLoops();
    silenceEffects();
    resumePending = null;
    lastStep = 0;
    if (!ctx || ctx.state === "closed" || ctx.state === "suspended" || suspendPending) return;
    const current = ctx;
    if (typeof current.suspend !== "function") return;
    const token = {};
    suspendPending = token;
    let result;
    try { result = current.suspend(); } catch {
      if (suspendPending === token) suspendPending = null;
      return;
    }
    Promise.resolve(result).catch(() => {}).then(() => {
      if (ctx !== current || suspendPending !== token) return;
      suspendPending = null;
      // A rapid hide/show can resolve suspend() after pageshow. Recover from
      // the final actual state, not the earlier request order.
      if (permitted()) requestResume(false, true);
      else syncGraph();
    });
  }

  function unlock() {
    if (!enabled || !visible()) return;
    activated = true;
    requestResume(true, true);
  }

  function foreground() {
    if (!visible() || !enabled) return suspend();
    lastResume = -Infinity;
    requestResume(false, true);
  }

  function install() {
    if (installed || !win || !doc) return;
    installed = true;
    // Capture every useful gesture before game controls, menus, fullscreen
    // overlays, or touch handling consume the event. Synthetic events do
    // not unlock audio. The original handlers need no special logic.
    for (const name of ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"]) {
      doc.addEventListener(name, e => { if (e.isTrusted && !e.repeat) unlock(); },
        { capture: true, passive: true });
    }
    doc.addEventListener("visibilitychange", foreground);
    win.addEventListener("pagehide", () => { pageHidden = true; suspend(); });
    win.addEventListener("pageshow", () => { pageHidden = false; foreground(); });
    win.addEventListener("focus", foreground);
  }

  function enable(on) {
    enabled = !!on;
    if (enabled) unlock();
    else suspend();
  }

  // Inharmonic metal resonances for the mechanical ringer and corridor bell.
  function strike(delay, pitch, decay) {
    if (!ready()) return;
    const start = ctx.currentTime + delay;
    for (const ratio of [1, 1.47, 2.23]) {
      let voice;
      try {
        const metal = ctx.createOscillator(), level = ctx.createGain();
        voice = { source: metal, nodes: [metal, level], stopped: false };
        metal.frequency.value = pitch * ratio;
        level.gain.setValueAtTime(0.055 / ratio, start);
        level.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        metal.connect(level).connect(volume);
        track(voice);
        metal.start(start);
        metal.stop(start + decay);
      } catch {
        if (voice) transients.delete(voice);
        stopVoice(voice);
      }
    }
  }

  function sound(name) {
    if (!ready()) return;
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
    if (name === "phone") for (let i = 0; i < 6; i++) strike(0.095 * i, i % 2 ? 1090 : 945, 0.36);
    if (name === "bell") { burst(2900, 0.14, 0.36); strike(0.02, 760, 1.5); }
    if (name === "tape") { burst(2850, 0.11, 0.32); burst(1300, 1.82, 0.24); }
  }

  function ghostStep(distance) {
    const level = Math.max(0, 1 - distance / 8);
    burst(190, 0.45, 0.8 * level);
    burst(860, 0.14, 0.16 * level);
  }

  function ambience(time, walking, run, danger) {
    if (!permitted()) return;
    if (ctx?.state !== "running") {
      requestResume(false, false);
      return;
    }
    if (!wind || !rain) syncGraph();
    safe(() => wind?.gain.gain.setTargetAtTime(0.10 + danger * 0.62 + 0.026 * Math.sin(time / 1900), ctx.currentTime, 0.14));
    safe(() => rain?.gain.gain.setTargetAtTime(0.21 + 0.030 * Math.sin(time / 2400) + 0.014 * Math.sin(time / 620), ctx.currentTime, 0.54));
    if (walking && time - lastStep > (run ? 288 : 440)) {
      burst(260, 0.19, 0.49); burst(1420, 0.104, 0.076);
      lastStep = time;
    }
  }

  // weatherAt() owns the flash and delayed thunder identity. Do not repeat
  // a thunder strike while the 1-second window remains active, nor queue it
  // if the player is muted, suspended, or away from this page.
  function weather({ thunderId = -1 } = {}) {
    if (thunderId < 0 || thunderId === lastThunder) return;
    lastThunder = thunderId;
    if (!ready()) return;
    burst(105, 3.8, 0.78, { q: 1.4 });
    burst(260, 2.9, 0.42);
    burst(1100, 0.72, 0.20);
  }

  function caneSound() {
    burst(680, 0.21, 0.87); burst(2800, 0.07, 0.33);
    strike(0, 415, 0.17); burst(240, 1.6, 0.27);
  }

  return { unlock, enable, install, ambience, weather, sound, ghostStep, caneSound, silenceEffects };
}

const engine = createAudioEngine();
export const { unlock, enable, ambience, weather, sound, ghostStep, caneSound, silenceEffects } = engine;
export const setupAudioLifecycle = engine.install;
