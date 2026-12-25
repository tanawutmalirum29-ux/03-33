import assert from "node:assert/strict";
import test from "node:test";
import { createAudioEngine } from "../src/audio.js";

class Events {
  listeners = new Map();
  addEventListener(name, handler) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(handler);
  }
  emit(name, detail = {}) {
    for (const handle of this.listeners.get(name) || []) handle({ isTrusted: true, ...detail });
  }
}
const param = (value = 0) => ({
  value, setValueAtTime(v) { this.value = v; },
  setTargetAtTime(v) { this.value = v; },
  exponentialRampToValueAtTime(v) { assert(v > 0); },
  cancelScheduledValues() {},
});
const node = () => ({ connect(target) { this.target = target; return target; }, disconnect() { this.disconnected = true; } });
const flush = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
function fixture({ prefix = false, pending = false, deferSuspend = false } = {}) {
  const doc = new Events(), win = new Events(), contexts = [];
  doc.hidden = false;
  let time = 3000;
  class FakeContext {
    constructor() {
      this.state = "suspended";
      this.currentTime = 1;
      this.sampleRate = 8000;
      this.destination = {};
      this.sources = [];
      this.gains = [];
      this.resumeCalls = 0;
      this.suspendCalls = 0;
      contexts.push(this);
    }
    setState(next) { this.state = next; this.onstatechange?.(); }
    resume() {
      this.resumeCalls++;
      if (pending && this.resumeCalls === 1) return new Promise(resolve => { this.resolveResume = resolve; });
      this.setState("running"); return Promise.resolve();
    }
    suspend() {
      this.suspendCalls++;
      if (deferSuspend) return new Promise(resolve => {
        this.resolveSuspend = () => { this.setState("suspended"); resolve(); };
      });
      this.setState("suspended"); return Promise.resolve();
    }
    close() { this.setState("closed"); return Promise.resolve(); }
    createGain() {
      const gain = Object.assign(node(), { gain: param(1) });
      this.gains.push(gain); return gain;
    }
    createBuffer(_ch, length) {
      const buffer = new Float32Array(length);
      return { getChannelData() { return buffer; } };
    }
    createBiquadFilter() { return Object.assign(node(), { type: "", frequency: param(), Q: param() }); }
    createBufferSource() {
      const owner = this;
      const voice = Object.assign(node(), {
        loop: false, starts: 0, stopped: false, stopTime: null,
        start() { this.starts++; },
        stop(at = owner.currentTime) {
          this.stopTime = at;
          if (at <= owner.currentTime) this.stopped = true;
        },
      });
      this.sources.push(voice);
      return voice;
    }
    createOscillator() { return Object.assign(this.createBufferSource(), { frequency: param() }); }
  }
  win[prefix ? "webkitAudioContext" : "AudioContext"] = FakeContext;
  const engine = createAudioEngine({ win, doc, now: () => time });
  engine.install();
  return { engine, win, doc, contexts, tick(ms = 1100) { time += ms; },
    get ctx() { return contexts.at(-1); },
    gesture(name = "pointerdown") { doc.emit(name); },
    hidden(on) { doc.hidden = on; doc.emit("visibilitychange"); },
  };
}
const loops = ctx => ctx.sources.filter(s => s.loop && s.starts && !s.stopped);
const effects = ctx => ctx.sources.filter(s => !s.loop && s.starts && !s.stopped);

test("audio remains blocked until a trusted gesture; prefixed Safari constructor is supported", async () => {
  const f = fixture({ prefix: true });
  f.engine.ambience(0, false, false, 0);
  f.engine.sound("phone");
  f.doc.emit("pointerdown", { isTrusted: false });
  f.win.emit("focus");
  assert.equal(f.contexts.length, 0);
  f.gesture("touchend");
  await flush();
  assert.equal(f.contexts.length, 1);
  assert.equal(f.ctx.state, "running");
  assert.equal(loops(f.ctx).length, 2);
  assert.equal(f.ctx.gains[0].gain.value, 1);
  f.gesture("click");
  f.gesture("keydown");
  f.engine.install(); // installing twice must not duplicate listeners
  assert.equal(f.doc.listeners.get("touchend").length, 1);
  assert.equal(loops(f.ctx).length, 2);
  assert.equal(f.ctx.sources.filter(s => s.loop).length, 2);
});

test("trusted touchend can recover even when the earlier pointerdown resume promise is pending", async () => {
  const f = fixture({ pending: true });
  f.gesture("pointerdown");
  assert.equal(f.ctx.state, "suspended");
  assert.equal(loops(f.ctx).length, 0);
  for(let i = 0; i < 50; i++) f.engine.ambience(i*20, false, false, 0);
  assert.equal(f.ctx.resumeCalls, 1);
  f.gesture("touchend");
  await flush();
  assert.equal(f.ctx.resumeCalls, 2);
  assert.equal(loops(f.ctx).length, 2);
  f.ctx.resolveResume();
  await flush();
  assert.equal(loops(f.ctx).length, 2);
  assert.equal(f.ctx.sources.filter(s => s.loop).length, 2);
});

test("hide and pagehide cancel wind/rain and all pending effects; visibility restore resumes only one pair", async () => {
  const f = fixture();
  f.gesture();
  await flush();
  f.engine.sound("phone");
  assert.equal(effects(f.ctx).length, 18);
  f.hidden(true);
  await flush();
  assert.equal(loops(f.ctx).length, 0);
  assert.equal(effects(f.ctx).length, 0);
  assert.equal(f.ctx.gains[0].gain.value, 0);
  const n = f.ctx.sources.length;
  f.engine.sound("phone");
  f.engine.ambience(10000, true, true, 1);
  assert.equal(f.ctx.sources.length, n);
  f.hidden(false);
  await flush();
  assert.equal(loops(f.ctx).length, 2);
  assert.equal(effects(f.ctx).length, 0);
  f.win.emit("pagehide");
  await flush();
  assert.equal(loops(f.ctx).length, 0);
  f.win.emit("focus");
  assert.equal(loops(f.ctx).length, 0); // still page-hidden
  f.win.emit("pageshow");
  await flush();
  assert.equal(loops(f.ctx).length, 2);
  assert.equal(effects(f.ctx).length, 0);
});

test("Safari interrupted/closed sessions recover after foreground and honor mute intent", async () => {
  const f = fixture({ prefix: true });
  f.gesture();
  await flush();
  const original = f.ctx;
  original.setState("interrupted");
  assert.equal(loops(original).length, 0);
  f.win.emit("focus");
  await flush();
  assert.equal(original.state, "running");
  assert.equal(loops(original).length, 2);
  original.setState("closed");
  f.win.emit("pageshow");
  await flush();
  assert.equal(f.contexts.length, 2);
  assert.equal(loops(original).length, 0);
  assert.equal(loops(f.ctx).length, 2);
  f.engine.enable(false);
  await flush();
  f.hidden(true); f.hidden(false); f.win.emit("pageshow"); f.gesture("touchend"); await flush();
  assert.equal(loops(f.ctx).length, 0);
  assert.equal(f.ctx.gains[0].gain.value, 0);
  assert.equal(f.contexts.length, 2);
  f.engine.enable(true);
  await flush();
  assert.equal(loops(f.ctx).length, 2);
  assert.equal(f.ctx.gains[0].gain.value, 1);
});

test("late suspend after rapid hide/show recovers the visible session", async () => {
  const f = fixture({ deferSuspend: true });
  f.gesture();
  await flush();
  f.hidden(true);
  f.hidden(false);
  assert.equal(loops(f.ctx).length, 2);
  f.ctx.resolveSuspend();
  await flush();
  assert.equal(f.ctx.state, "running");
  assert.equal(loops(f.ctx).length, 2);
  assert.equal(f.ctx.gains[0].gain.value, 1);
});

test("thunder is scheduled once per visual storm event and no muted thunder or effects are replayed", async () => {
  const f = fixture();
  f.gesture();
  await flush();
  f.engine.weather({ thunderId: -1 });
  f.engine.weather({ thunderId: 10 });
  f.engine.weather({ thunderId: 10 });
  assert.equal(effects(f.ctx).length, 3);
  f.engine.weather({ thunderId: -1 });
  f.engine.weather({ thunderId: 10 });
  assert.equal(effects(f.ctx).length, 3);
  f.engine.enable(false);
  await flush();
  f.engine.weather({ thunderId: 11 });
  f.engine.sound("power");
  assert.equal(effects(f.ctx).length, 0);
  f.engine.enable(true);
  await flush();
  f.engine.weather({ thunderId: 11 });
  assert.equal(effects(f.ctx).length, 0);
  f.engine.weather({ thunderId: 12 });
  assert.equal(effects(f.ctx).length, 3);
  f.engine.silenceEffects();
  assert.equal(effects(f.ctx).length, 0);
  assert.equal(loops(f.ctx).length, 2);
  f.engine.ghostStep(100);
  assert.equal(effects(f.ctx).length, 0);
});
