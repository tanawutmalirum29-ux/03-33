import assert from "node:assert/strict";
import test from "node:test";
import { createAudioEngine, composeScore, audioSnapshot, gameSoundCues } from "../src/audio.js";
import { BOX_MELODY, SCORE_SECONDS } from "../src/music-box.js";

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
function fixture({ prefix = false, pending = false, deferSuspend = false, ios = false, legacy = false, timers = false } = {}) {
  const doc = new Events(), win = new Events(), contexts = [];
  doc.hidden = false;
  const media=[], sessionChanges=[], scheduled=new Map();
  let time = 3000, timerId=0;
  if(ios){
    let type="auto";
    win.navigator={userAgent:"iPad",platform:"MacIntel",maxTouchPoints:5};
    if(!legacy)win.navigator.audioSession={get type(){return type;},set type(v){type=v;sessionChanges.push(v);}};
    win.btoa=globalThis.btoa;
    win.Audio=class{
      constructor(src){this.src=src;this.paused=true;this.starts=0;media.push(this);}
      play(){this.starts++;this.paused=false;return Promise.resolve();}
      pause(){this.paused=true;}
    };
  }
  if(timers){
    win.setTimeout=(fn,ms)=>{scheduled.set(++timerId,{fn,due:time+ms});return timerId;};
    win.clearTimeout=id=>scheduled.delete(id);
  }
  class FakeContext {
    constructor() {
      this.sessionType=win.navigator?.audioSession?.type;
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
      return { length, getChannelData() { return buffer; } };
    }
    createBiquadFilter() { return Object.assign(node(), { type: "", frequency: param(), Q: param() }); }
    createBufferSource() {
      const owner = this;
      const voice = Object.assign(node(), {
        loop: false, starts: 0, stopped: false, stopTime: null,
        start(...args) { this.starts++; this.startArgs=args; },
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
  return { engine, win, doc, contexts, media, sessionChanges, tick(ms = 1100) {
      time += ms;
      for(const [id,t] of [...scheduled])if(t.due<=time){scheduled.delete(id);t.fn();}
    },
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
  assert.equal(loops(f.ctx).length, 3);
  assert.equal(f.ctx.gains[0].gain.value, 1);
  f.gesture("click");
  f.gesture("keydown");
  f.engine.install(); // installing twice must not duplicate listeners
  assert.equal(f.doc.listeners.get("touchend").length, 1);
  assert.equal(loops(f.ctx).length, 3);
  assert.equal(f.ctx.sources.filter(s => s.loop).length, 3);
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
  assert.equal(loops(f.ctx).length, 3);
  f.ctx.resolveResume();
  await flush();
  assert.equal(loops(f.ctx).length, 3);
  assert.equal(f.ctx.sources.filter(s => s.loop).length, 3);
});

test("hide and pagehide cancel wind/rain/score and all pending effects; visibility restore resumes only three independent layers", async () => {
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
  assert.equal(loops(f.ctx).length, 3);
  assert.equal(effects(f.ctx).length, 0);
  f.win.emit("pagehide");
  await flush();
  assert.equal(loops(f.ctx).length, 0);
  f.win.emit("focus");
  assert.equal(loops(f.ctx).length, 0); // still page-hidden
  f.win.emit("pageshow");
  await flush();
  assert.equal(loops(f.ctx).length, 3);
  assert.equal(effects(f.ctx).length, 0);
});

test("Safari interrupted/closed sessions recover after foreground and honor mute intent", async () => {
  const f = fixture({ prefix: true });
  f.gesture();
  await flush();
  const original = f.ctx;
  original.setState("interrupted");
  await flush();
  assert.equal(original.state,"running");
  assert.equal(loops(original).length, 3);
  f.win.emit("focus");
  await flush();
  assert.equal(original.state, "running");
  assert.equal(loops(original).length, 3);
  original.setState("closed");
  f.win.emit("pageshow");
  await flush();
  assert.equal(f.contexts.length, 2);
  assert.equal(loops(original).length, 0);
  assert.equal(loops(f.ctx).length, 3);
  f.engine.enable(false);
  await flush();
  f.hidden(true); f.hidden(false); f.win.emit("pageshow"); f.gesture("touchend"); await flush();
  assert.equal(loops(f.ctx).length, 0);
  assert.equal(f.ctx.gains[0].gain.value, 0);
  assert.equal(f.contexts.length, 2);
  f.engine.enable(true);
  await flush();
  assert.equal(loops(f.ctx).length, 3);
  assert.equal(f.ctx.gains[0].gain.value, 1);
});

test("late suspend after rapid hide/show recovers the visible session", async () => {
  const f = fixture({ deferSuspend: true });
  f.gesture();
  await flush();
  f.hidden(true);
  f.hidden(false);
  assert.equal(loops(f.ctx).length, 3);
  f.ctx.resolveSuspend();
  await flush();
  assert.equal(f.ctx.state, "running");
  assert.equal(loops(f.ctx).length, 3);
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
  assert.equal(loops(f.ctx).length, 3);
  f.engine.ghostStep(100);
  assert.equal(effects(f.ctx).length, 0);
});

test("the original score has continuous tonal audio, bounded peaks and a seamless wrap",()=>{
  const a=composeScore(12000), b=composeScore(12000);
  assert.equal(a.length,480000);assert.deepEqual(a,b);
  let peak=0,square=0;
  for(const sample of a){assert(Number.isFinite(sample));peak=Math.max(peak,Math.abs(sample));square+=sample*sample;}
  const rms=Math.sqrt(square/a.length);
  assert(rms>.12&&rms<.25);assert(peak<=.71);
  assert(Math.abs(a[0]-a.at(-1))<.025);
  // The end/start boundary is an ordinary adjacent sample, not a fade to
  // silence. Chord/lead changes also prevent a constant test tone.
  let variance=0;
  for(let t=0;t<a.length;t+=12000){let e=0;
    for(let i=t;i<t+12000;i++)e+=a[i]*a[i];
    variance+=Math.abs(Math.sqrt(e/12000)-rms);
  }
  assert(variance>.35);
});

test("music box phrases resolve over the circular boundary, and low/high device rates remain click-free",()=>{
  assert.equal(BOX_MELODY.length,16);assert.equal(SCORE_SECONDS,40);
  const first=BOX_MELODY[0],last=BOX_MELODY.at(-1);
  assert.deepEqual(first,BOX_MELODY[12]); // clear returning motif, not random pings
  assert.equal(last.at(-1)[1]+1,first[0][1]); // leading note resolves across the wrap
  for(const rate of [8000,24000]){
    const a=composeScore(rate);
    assert.equal(a.length,rate*40);
    assert(Math.abs(a[0]-a.at(-1))<.025);
    // Tines and the last phrase's tail carry through the seam; the loop is
    // not rendered as a pair of fades to silence.
    let left=0,right=0;
    for(let i=0;i<rate/10;i++){left+=a[a.length-1-i]**2;right+=a[i]**2;}
    assert(left/rate>.00002 && right/rate>.00002);
  }
});

test("round entry keeps the same score permanently at the previous quietest action mix",async()=>{
  const f=fixture();f.gesture();await flush();
  f.engine.setMusic(1);
  const score=loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40);
  const bus=score.target;
  assert.equal(bus.gain.value,.72);
  f.ctx.currentTime=12;f.engine.setMusicMode("game");
  const quiet=.01625;
  assert.equal(bus.gain.value,quiet);
  assert.equal(loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40),score);
  assert.equal(score.starts,1);
  for(const danger of [1,.5,0,1]){f.engine.ambience(0,false,false,danger);assert.equal(bus.gain.value,quiet);}
  f.engine.sound("drawerOpen");
  const action=effects(f.ctx);assert(action.length>=3);
  for(const voice of action){voice.onended();assert.equal(bus.gain.value,quiet);}
  f.engine.ambience(600,true,false,0);assert.equal(bus.gain.value,quiet);
  f.engine.silenceEffects();assert.equal(bus.gain.value,quiet);
  f.engine.setMusicMode("menu");assert.equal(bus.gain.value,.72);assert.equal(score.starts,1);
});

test("speech lowers the score and its linked background noise, holds across syllables and restores exactly the baseline",async()=>{
  const f=fixture();f.gesture();await flush();f.engine.setMusic(1);
  const score=loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40);
  const bus=score.target;
  f.engine.setSpeechDucking(true);assert.equal(bus.gain.value,.72*.15);
  f.tick(200);f.engine.setSpeechDucking(false);assert.equal(bus.gain.value,.72*.15);
  f.tick(100);f.engine.setSpeechDucking(true);f.tick(300);f.engine.setSpeechDucking(false);
  assert.equal(bus.gain.value,.72*.15);
  f.tick(51);f.engine.setSpeechDucking(false);assert.equal(bus.gain.value,.72);
  f.engine.setMusicMode("game");f.engine.setSpeechDucking(true);
  const duck=.01625*.15;assert.equal(bus.gain.value,duck);
  assert.equal(f.ctx.gains[1].gain.value,duck*.3);assert.equal(f.ctx.gains[2].gain.value,.85);
  f.engine.sound("walkStep");f.engine.ambience(600,true,true,1);assert.equal(bus.gain.value,duck);
  f.tick(400);f.engine.setSpeechDucking(false);assert.equal(bus.gain.value,.01625);
  f.engine.setMusic(.01);assert.equal(bus.gain.value,.01625*.01);
  f.engine.setSpeechDucking(true);assert.equal(bus.gain.value,.01625*.01*.15);
  f.hidden(true);await flush();f.hidden(false);await flush();
  const resumed=loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40);
  assert.equal(resumed.target.gain.value,.01625*.01);
  f.engine.setMusic(0);assert.equal(loops(f.ctx).length,2);
});

test("round mix survives mute, volume changes, background recovery and resumes musical time",async()=>{
  const f=fixture();f.gesture();await flush();
  f.engine.setMusicMode("game");
  f.engine.setMusic(.8);
  const score=loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40);
  assert(Math.abs(score.target.gain.value-.01625*.8)<1e-9);
  f.ctx.currentTime=8.25;
  const elapsed=f.ctx.currentTime-score.startArgs[0];
  f.engine.setMusic(0);
  assert(score.stopped);assert.equal(loops(f.ctx).length,2);
  f.engine.setMusic(1);
  let resumed=loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40);
  assert(Math.abs(resumed.startArgs[1]-elapsed)<1e-9);assert.equal(resumed.target.gain.value,.01625);
  f.hidden(true);await flush();
  f.hidden(false);await flush();
  resumed=loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40);
  assert.equal(resumed.target.gain.value,.01625);
  f.engine.setMusicMode("menu");
  assert.equal(resumed.target.gain.value,.72);
});

test("music slider mutes score and continuous noise, leaves action sounds audible; master mute stops all layers",async()=>{
  const f=fixture();
  f.gesture();await flush();
  assert.equal(loops(f.ctx).length,3);
  f.engine.setMusic(0);
  assert.equal(loops(f.ctx).length,2);
  f.engine.sound("drawerOpen");
  assert(effects(f.ctx).length>0);
  f.hidden(true);await flush();
  assert.equal(loops(f.ctx).length,0);
  f.hidden(false);await flush();
  assert.equal(loops(f.ctx).length,2);
  f.engine.setMusic(.45);
  assert.equal(loops(f.ctx).length,3);
  f.engine.setMusic(.8);
  assert.equal(loops(f.ctx).length,3);
  const score=loops(f.ctx).find(s=>s.buffer?.length===f.ctx.sampleRate*40);
  assert(score);
  f.engine.enable(false);await flush();
  f.engine.setMusic(.9);assert.equal(loops(f.ctx).length,0);
  f.engine.enable(true);await flush();
  assert.equal(loops(f.ctx).length,3);
});

test("material, action, footsteps and menu recipes generate distinctly different sound layers",async()=>{
  const f=fixture();f.gesture();await flush();
  const names=["drawerOpen","drawerClose","cupboardOpen","cupboardClose","fileOpen","fileClose",
    "wardrobeOpen","wardrobeClose","doorOpen","locked","pickup","drop","key","case","fuse","panel",
    "valve","pump","radio","fax","bell","cameraOn","cameraOff","cameraChannel","skillRunner","skillMedic",
    "skillGuard","skillWarden","skillDoll","skillBlackout","ward","caught","closet","walkStep","runStep","ui","nearGhost"];
  const seen=new Set();
  for(const name of names){
    const from=f.ctx.sources.length; f.engine.sound(name);
    const sources=f.ctx.sources.slice(from);
    assert(sources.length>0,name);
    const info=JSON.stringify(sources.map(s=>[s.type,s.frequency?.value,s.target?.type,s.target?.frequency?.value,s.stopTime]));
    assert(!seen.has(info),"duplicate SFX recipe: "+name);
    seen.add(info);
  }
  f.engine.silenceEffects();assert.equal(effects(f.ctx).length,0);
});

test("authoritative snapshot diffs distinguish real opened/closed objects and task actions once",()=>{
  const actor={job:"runner",power:0,items:[],camera:null,hidden:0};
  const game={ghost:{stun:0,active:false,wakeRemaining:5},drops:[],stage:"search",fuses:[{taken:false},{taken:false}],installed:0,
    sent:[false,false],found:[false,false],water:[false,false],rung:0,mistakes:0,notes:[false],
    storageMoves:0,drawers:0,lowerDrawers:0,cupboards:0,files:[0]};
  let before=audioSnapshot(game,actor);
  const changed=(modify, expected, options={})=>{
    modify();const next=audioSnapshot(game,actor,options);
    assert.deepEqual(gameSoundCues(before,next),expected);
    assert.deepEqual(gameSoundCues(next,next),[]);
    before=next;
  };
  changed(()=>{game.drawers=1;game.storageMoves++;},["drawerOpen"]);
  changed(()=>{game.drawers=0;game.storageMoves++;},["drawerClose"]);
  changed(()=>{game.cupboards=2;game.storageMoves++;},["cupboardOpen"]);
  changed(()=>{game.files[0]=4;game.storageMoves++;},["fileOpen"]);
  changed(()=>{actor.hidden=201;},["wardrobeOpen"]);
  changed(()=>{actor.hidden=0;},["wardrobeClose"]);
  changed(()=>{game.fuses[0].taken=true;actor.items=[{id:1,type:"fuse"}];},["fuse"]);
  changed(()=>{game.ghost.active=true;game.ghost.wakeRemaining=0;},["wake"]);
  changed(()=>{game.installed=1;actor.items=[];},["panel"]);
  changed(()=>{game.fuses[1].taken=true;},["fuse"]);
  changed(()=>{game.installed=2;game.stage="bells";},["panel","power","doorOpen"]);
  changed(()=>{game.rung++;},["bell"]);
  changed(()=>{game.stage="case";actor.items=[{id:2,type:"key"}];},["key"]);
  changed(()=>{game.stage="radio";actor.items=[{id:3,type:"tape"}];},["case"]);
  changed(()=>{game.stage="evidence";actor.items=[];},["radio"]);
  changed(()=>{game.found[0]=true;},["pickup"]);
  changed(()=>{game.sent[0]=true;},["fax"]);
  changed(()=>{game.water[0]=true;},["valve"]);
  changed(()=>{game.stage="exit";},["pump"]);
  changed(()=>{actor.camera=0;},["cameraOn"]);
  changed(()=>{actor.camera=3;},["cameraChannel"]);
  changed(()=>{actor.camera=null;},["cameraOff"]);
  changed(()=>{actor.power=1;},["skillRunner"]);
  changed(()=>{game.ghost.stun=1;},["ward"]);
  changed(()=>{actor.items=[{id:4,type:"light"}];},["pickup"]);
  changed(()=>{game.drops.push({item:{id:4,type:"light"}});actor.items=[];},["drop"]);
  changed(()=>{actor.hits=1;},["caught"]);
  changed(()=>{},["closet"],{scare:.5});
});


test("Fishing-style iOS media playback category is set before graph creation, released on mute and restored on foreground", async()=>{
  const f=fixture({ios:true,timers:true});
  assert.equal(f.win.navigator.audioSession.type,"playback");
  assert.equal(f.contexts.length,0);
  f.gesture("touchend");await flush();
  assert.equal(f.ctx.sessionType,"playback");
  assert.equal(f.ctx.gains[0].target,f.ctx.destination);
  assert.equal(f.media.length,0);
  f.hidden(true);await flush();
  assert.equal(f.win.navigator.audioSession.type,"auto");
  f.hidden(false);await flush();
  assert.equal(f.win.navigator.audioSession.type,"playback");
  assert.equal(loops(f.ctx).length,3);
  f.ctx.currentTime+=1;f.tick(900);assert.equal(f.contexts.length,1);
  f.engine.enable(false);await flush();assert.equal(f.win.navigator.audioSession.type,"auto");
  f.engine.enable(true);await flush();assert.equal(f.win.navigator.audioSession.type,"playback");
});

test("legacy iPad without audioSession uses a foreground-only, unmuted media bridge",async()=>{
  const f=fixture({ios:true,legacy:true});
  assert.equal(f.media.length,0);
  f.gesture("touchend");await flush();
  assert.equal(f.media.length,1);
  const m=f.media[0];
  assert(m.src.startsWith("data:audio/wav;base64,"));
  assert.equal(m.muted,false);assert(m.loop);assert(!m.paused);
  f.hidden(true);await flush();assert(m.paused);
  f.hidden(false);await flush();assert(!m.paused);
  f.engine.enable(false);await flush();assert(m.paused);
  f.engine.enable(true);await flush();assert(!m.paused);assert.equal(f.media.length,1);
});

test("Fishing foreground watchdog rebuilds the falsely running but stalled context and explicit test plays two notes",async()=>{
  const f=fixture({ios:true,timers:true});
  f.gesture();await flush();const old=f.ctx;
  f.win.emit("focus");f.tick(900);await flush();
  assert.equal(old.state,"closed");assert.equal(f.contexts.length,2);
  assert.equal(loops(f.ctx).length,3);
  f.engine.enable(false);await flush();
  assert.equal(f.engine.outputState(),"muted");
  f.engine.testOutput();await flush();
  assert.equal(f.engine.outputState(),"ready");
  assert.equal(f.contexts.length,3);
  assert.equal(effects(f.ctx).length,2);
  assert.equal(loops(f.ctx).length,3);
  assert.equal(f.win.navigator.audioSession.type,"playback");
});

test("a never-resolving resume promise retries automatically instead of permanently blocking game audio",async()=>{
  const f=fixture({pending:true});
  f.gesture("touchend");await flush();assert.equal(f.ctx.resumeCalls,1);
  f.tick(2100);f.engine.ambience(2100,false,false,0);await flush();
  assert.equal(f.ctx.resumeCalls,2);assert.equal(loops(f.ctx).length,3);
});

test("voice capture retains play-and-record while game audio is muted, then returns to playback",async()=>{
  const f=fixture({ios:true,timers:true});
  f.gesture();await flush();
  f.engine.setVoiceSession(true,true);
  assert.equal(f.win.navigator.audioSession.type,"play-and-record");
  f.engine.enable(false);await flush();
  assert.equal(f.win.navigator.audioSession.type,"play-and-record");
  f.engine.enable(true);await flush();
  assert.equal(f.win.navigator.audioSession.type,"play-and-record");
  f.engine.setVoiceSession(true,false);
  assert.equal(f.win.navigator.audioSession.type,"playback");
  f.engine.enable(false);await flush();
  assert.equal(f.win.navigator.audioSession.type,"playback");
  f.engine.setVoiceSession(false,false);
  assert.equal(f.win.navigator.audioSession.type,"auto");
});

test("self-fear breath is a short local effect using the same mute/background lifecycle",async()=>{
 const f=fixture();f.gesture();await flush();
 const count=effects(f.ctx).length;f.engine.sound("fearBreath");
 const voices=effects(f.ctx).slice(count);assert.equal(voices.length,3);
 assert(voices.every(v=>v.starts===1&&!v.loop&&v.stopTime>f.ctx.currentTime));
 f.hidden(true);await flush();assert(voices.every(v=>v.stopped));
 const stopped=effects(f.ctx).length;f.engine.sound("fearBreath");assert.equal(effects(f.ctx).length,stopped);
 f.hidden(false);await flush();assert.equal(loops(f.ctx).length,3);
});

test("near-ghost warning is a short non-looping local effect and stops with mute/background",async()=>{
 const f=fixture();f.gesture();await flush();const count=effects(f.ctx).length;f.engine.sound("nearGhost");
 const voices=effects(f.ctx).slice(count);assert.equal(voices.length,2);assert(voices.every(v=>v.starts===1&&!v.loop&&v.stopTime>f.ctx.currentTime));
 f.hidden(true);await flush();assert(voices.every(v=>v.stopped));
 const stopped=effects(f.ctx).length;f.engine.sound("nearGhost");assert.equal(effects(f.ctx).length,stopped);
});

test("wind/rain mix remains at 30% score gain through slider, modes, speaking, and context restoration", async()=>{
  const f=fixture();f.gesture();await flush();
  const check=()=>{
    const [master,weather,effects,score]=f.ctx.gains;
    assert.equal(weather.gain.value,score.gain.value*.3);
    assert.equal(effects.gain.value,.85);
  };
  for(const mode of ["menu","game"]){
    f.engine.setMusicMode(mode);
    for(const level of [0, .01,.2,.65,1,0,.8]){
      f.engine.setMusic(level);check();
      f.engine.setSpeechDucking(true);check();
      f.tick(400);f.engine.setSpeechDucking(false);check();
      f.engine.ambience(1000,false,false,1);check();
      const wind=f.ctx.gains.find(g=>g.target===f.ctx.gains[1]);
      const before=wind.gain.value;
      f.engine.ambience(1000,false,false,0);assert.equal(wind.gain.value,before);
    }
  }
  f.hidden(true);await flush();f.hidden(false);await flush();check();
  f.ctx.setState("closed");f.win.emit("pageshow");await flush();check();
  f.engine.setMusic(0);check();assert.equal(f.ctx.gains[1].gain.value,0);
  f.engine.sound("drawerOpen");assert(effects(f.ctx).length>0);
});

test("dry Dorm V2 stops only rain and thunder, including existing thunder, and classic mode restores one rain loop", async()=>{
  const f=fixture();f.gesture();await flush();
  assert.equal(loops(f.ctx).length,3);
  f.engine.weather({thunderId:70});
  const thunder=effects(f.ctx);assert.equal(thunder.length,3);
  f.engine.setWeatherDry(true);
  assert.equal(loops(f.ctx).length,2);
  assert(thunder.every(s=>s.stopped));
  f.engine.weather({thunderId:71});f.engine.ambience(2000,false,false,0);
  assert.equal(effects(f.ctx).length,0);assert.equal(loops(f.ctx).length,2);
  f.hidden(true);await flush();f.hidden(false);await flush();
  assert.equal(loops(f.ctx).length,2);
  f.engine.setWeatherDry(false);f.engine.setWeatherDry(false);
  assert.equal(loops(f.ctx).length,3);
  f.engine.weather({thunderId:71});assert.equal(effects(f.ctx).length,0);
  f.engine.weather({thunderId:72});assert.equal(effects(f.ctx).length,3);
});

test("self footsteps alone are another 80% quieter (10% original); other footsteps stay at 50%",async()=>{
  const f=fixture();f.gesture();await flush();
  const levels=play=>{
    const start=f.ctx.sources.length;play();
    return f.ctx.sources.slice(start).map(s=>s.target?.target?.gain?.value??s.target?.gain?.value);
  };
  const exact=(actual,expected)=>{
    assert.equal(actual.length,expected.length);
    actual.forEach((v,i)=>assert(Math.abs(v-expected[i])<1e-9,JSON.stringify({actual,expected})));
  };
  // Direct local walk/run recipes, including delayed run heel impact.
  exact(levels(()=>f.engine.sound("walkStep")),[.54*.1,.18*.1]);
  exact(levels(()=>f.engine.sound("runStep")),[.75*.1,.27*.1,.22*.1]);
  // The cadence path uses identical local recipes, and its 440/288ms
  // thresholds remain untouched.
  exact(levels(()=>f.engine.ambience(441,true,false,0)),[.54*.1,.18*.1]);
  exact(levels(()=>f.engine.ambience(881,true,false,0)),[]);
  exact(levels(()=>f.engine.ambience(882,true,false,0)),[.54*.1,.18*.1]);
  exact(levels(()=>f.engine.ambience(1170,true,true,0)),[]);
  exact(levels(()=>f.engine.ambience(1171,true,true,0)),[.75*.1,.27*.1,.22*.1]);
  // Direction/distance attenuation is applied as before, then the local
  // heard walking/running layer is lowered, not the hearing system itself.
  exact(levels(()=>f.engine.heardSound("walk",.5,-.8)),[.62*.5*.5,.22*.5*.5]);
  exact(levels(()=>f.engine.heardSound("run",.8,.9)),[.82*.8*.5,.33*.8*.5]);
  exact(levels(()=>f.engine.ghostStep(4)),[.8*.5*.5,.16*.5*.5]);
  exact(levels(()=>f.engine.ghostStep(4,.45)),[.8*.5*.45*.5,.16*.5*.45*.5]);
  exact(levels(()=>f.engine.ghostStep(8)),[]);
  // Unrelated positional action and authored haunt effects remain intact.
  exact(levels(()=>f.engine.heardSound("storage",.5)),[.58*.5,.35*.5]);
  exact(levels(()=>f.engine.heardSound("questWork",.25)),[.32*.25,.18*.25]);
  exact(levels(()=>f.engine.heardSound("questWork",.75)),[.32*.75,.18*.75]);
  exact(levels(()=>f.engine.heardSound("questWork",0)),[]);
  exact(levels(()=>f.engine.sound("hauntStep")),[.28,.12,.17]);
});

test("hospital-specific sound cancellation clears scheduled rotor/flare voices without stopping the score or dorm effects",async()=>{
  const f=fixture();f.gesture();await flush();
  f.engine.sound("doorOpen");
  const ordinary=effects(f.ctx).slice();
  assert(ordinary.length>0);
  f.engine.hospitalSound("helicopter",{gain:.5,at:[0,1,-5]});
  f.engine.hospitalSound("flareLaunch",{gain:.5,at:[1,0,-3]});
  const hospital=effects(f.ctx).filter(v=>!ordinary.includes(v));
  assert(hospital.length>=10);
  f.engine.stopHospitalSounds();
  assert.ok(hospital.every(v=>v.stopped&&v.disconnected));
  assert.ok(ordinary.every(v=>!v.stopped));
  assert.ok(loops(f.ctx).length);
  f.engine.stopHospitalSounds();
  const n=f.ctx.sources.length;
  f.engine.hospitalSound("helicopter",{gain:NaN,at:[0,0,0]});
  f.engine.hospitalSound("flareLaunch",{gain:1,at:[0,NaN,0]});
  assert.equal(f.ctx.sources.length,n);
});

test("exit audio follows host progress, cancels immediately, resumes saved stage, and stops stale guest work",async()=>{
 const f=fixture();f.gesture();await flush();
 const player={x:0,z:-4,floor:3,job:"runner"},point={x:0,z:-4,floor:3};
 const p2={...player};
 const record={elapsed:0,owner:0,point,open:false};
 const g={installed:2,players:{0:player,1:p2},exitOpenings:{front:record}};
 const sync=(ms,options={})=>f.engine.syncExitOpeningAudio(g,player,0,ms,options);
 f.engine.sound("doorOpen");const ordinary=effects(f.ctx).slice();
 sync(0);const first=effects(f.ctx).filter(v=>!ordinary.includes(v));assert(first.length>=2);
 const n=f.ctx.sources.length;record.elapsed=.5;sync(500);assert.equal(f.ctx.sources.length,n);
 record.owner=null;sync(510);assert(first.every(v=>v.stopped&&v.disconnected));assert(ordinary.every(v=>!v.stopped));
 record.elapsed=25;record.owner=1;sync(520);const resumed=effects(f.ctx).filter(v=>!ordinary.includes(v));assert(resumed.length>=2);
 sync(1271);assert(resumed.every(v=>v.stopped&&v.disconnected)); // snapshot stalled for >750ms
 record.elapsed=25.2;sync(1300);const continued=effects(f.ctx).filter(v=>!ordinary.includes(v));assert(continued.length>=2);
 record.elapsed=50;record.open=true;record.owner=null;sync(1350);assert(continued.every(v=>v.stopped));
 const opened=effects(f.ctx).filter(v=>!ordinary.includes(v));assert(opened.length>=2);
 const count=f.ctx.sources.length;sync(1400);assert.equal(f.ctx.sources.length,count); // no repeated completion cue
 sync(1401,{enabled:false});assert(opened.every(v=>v.stopped&&v.disconnected));
 assert(ordinary.every(v=>!v.stopped));assert.ok(loops(f.ctx).length);
});

test("actual host hunter opening cue plays once and local renderer does not duplicate or immediately cut it",async()=>{
 const f=fixture();f.gesture();await flush();
 const ghost={x:0,z:-4,floor:3,type:"warden"};
 f.engine.heardSound("exit-hospital-2:2",.65,.4);const heard=effects(f.ctx).slice();assert(heard.length>=2);
 const count=f.ctx.sources.length;
 f.engine.syncExitOpeningAudio({players:{},exitOpenings:{2:{open:false}}},ghost,0,1,{ghost:true});
 assert.equal(f.ctx.sources.length,count);assert(heard.every(v=>!v.stopped));
 f.engine.stopExitOpeningSounds();assert(heard.every(v=>v.stopped&&v.disconnected));
 assert.ok(loops(f.ctx).length);
});

test("helicopter flare sounds once on crossing 37.5s; interrupted saved progress resumes rotor without refiring",async()=>{
 const f=fixture();f.gesture();await flush();
 const p={x:0,z:-4,floor:3},record={elapsed:37.4,owner:0,point:{...p},open:false};
 const game={hospital:{},installed:2,players:{0:p,1:{...p}},exitOpenings:{3:record}};
 const sync=ms=>f.engine.syncExitOpeningAudio(game,p,0,ms);
 sync(0);const before=f.ctx.sources.length;
 record.elapsed=37.5;sync(100);const flare=f.ctx.sources.length-before;assert.equal(flare,8); // two flare textures + six rotor voices
 record.owner=null;sync(110);
 const n=f.ctx.sources.length;record.owner=1;sync(200);assert.equal(f.ctx.sources.length-n,7); // radio + six rotor voices; no flare
});
