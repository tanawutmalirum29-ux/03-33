import test from "node:test";
import assert from "node:assert/strict";
import { VoiceChat, VoiceMixer, VOICE_RANGE, voiceGain } from "../src/voice.js";
import { newGame, stateFor } from "../src/game.js";

const p=(x,z,floor=3)=>({x,z,floor,hidden:0});
test("voice has full nearby volume, smooth distance falloff, hard outer boundary and no self audio",()=>{
  const game={ghost:{slot:null},players:{0:p(0,0),1:p(0,-1),2:p(0,-6),3:p(0,-VOICE_RANGE)},installed:2};
  assert.equal(voiceGain(game,0,0),0);
  assert.equal(voiceGain(game,0,1),.85);
  assert(voiceGain(game,0,2)>0 && voiceGain(game,0,2)<.85);
  assert.equal(voiceGain(game,0,3),0);
  assert.equal(voiceGain(null,0,1),.85);
});
test("voice includes actual human and ghost players, blocks cross-floor sound and muffles walls/wardrobes",()=>{
  const game={ghost:{...p(0,-1),slot:2},players:{0:p(0,0),1:p(0,0,2),3:p(3,-7),4:p(0,-7)},installed:2};
  assert.equal(voiceGain(game,0,2),.85);
  assert.equal(voiceGain(game,2,0),.85);
  assert.equal(voiceGain(game,0,1),0);
  assert(voiceGain(game,3,4)<voiceGain({ ...game,players:{3:p(0,-7),4:p(0,-4)}},3,4));
  game.players[0].hidden=301;
  assert.equal(voiceGain(game,2,0),.85*.25);
  assert.equal(voiceGain(game,9,0),0);
  const real=newGame([0,1],{ghostSlot:1});real.players[0].hidden=301;
  assert.deepEqual(stateFor(real,1).players[0],{hidden:true});
});
const track=()=>({kind:"audio",stopped:false,stop(){this.stopped=true;},addEventListener(){}});
class Stream {
  constructor(tracks=[track()]){this.tracks=tracks;}
  getTracks(){return this.tracks;}
  getAudioTracks(){return this.tracks;}
}
const node=()=>({links:new Set(),connect(n){this.links.add(n);return n;},disconnect(n){n?this.links.delete(n):this.links.clear();}});
class Context {
  state="suspended";currentTime=1;destination=node();
  createGain(){return Object.assign(node(),{gain:{value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v}}});}
  createMediaStreamDestination(){return Object.assign(node(),{stream:new Stream()});}
  createMediaStreamSource(stream){return Object.assign(node(),{stream});}
  resume(){this.state="running";return Promise.resolve();}
  suspend(){this.state="suspended";return Promise.resolve();}
  close(){this.state="closed";return Promise.resolve();}
}
class Events {
  listeners=new Map();
  addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f)}
  removeEventListener(k,f){this.listeners.get(k)?.delete(f)}
  emit(k){for(const f of this.listeners.get(k)||[])f({isTrusted:true});}
}
const pc=()=>{
  const sender={track:null,calls:[],async replaceTrack(t){this.track=t;this.calls.push(t)}};
  const transceiver={sender,receiver:{track:track()},direction:"recvonly"};
  return {sender,transceiver,addTransceiver(t,options){sender.track=t;transceiver.direction=options.direction;return transceiver;},getTransceivers(){return [transceiver]}};
};
function fixture(host,{deferred=false}={}){
  const win=new Events(),doc=new Events(),statuses=[],sessions=[];
  let calls=0,resolve,stream,now=1;
  doc.hidden=false;win.AudioContext=Context;win.MediaStream=Stream;
  win.Audio=class {paused=true;play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
  win.navigator={mediaDevices:{getUserMedia(options){calls++;assert.equal(options.video,false);stream=new Stream();
    return deferred?new Promise(r=>resolve=()=>r(stream)):Promise.resolve(stream);
  }}};
  const vc=new VoiceChat(host,{win,doc,changed:s=>statuses.push(s),session:(...s)=>sessions.push(s),now:()=>now});
  return {vc,win,doc,statuses,sessions,get calls(){return calls},get stream(){return stream},resolve:()=>resolve(),tick(ms=100){now+=ms}};
}
test("host builds a distinct mix for every listener and disconnects the matrix on peer departure",()=>{
  const ctx=new Context(), mixer=new VoiceMixer(ctx,Stream);
  const target1=ctx.createMediaStreamDestination(),target2=ctx.createMediaStreamDestination();
  mixer.addTarget(1,target1);mixer.addTarget(2,target2);
  for(const i of [0,1,2])mixer.addSource(i,track());
  assert.equal(mixer.edges.size,6);
  assert(!mixer.edges.has("1:1"));assert(!mixer.edges.has("0:0"));
  const game={ghost:{slot:2,...p(0,-12)},players:{0:p(0,0),1:p(0,-1)},installed:2};
  mixer.update(game);
  assert.equal(mixer.edges.get("1:0").gain.gain.value,.85);
  assert.equal(mixer.edges.get("1:2").gain.gain.value,0);
  mixer.update(game,false);
  assert([...mixer.edges.values()].every(e=>e.gain.gain.value===0));
  mixer.removeSource(1);mixer.removeTarget(1);
  assert.equal(mixer.edges.size,2);
  mixer.close();assert.equal(mixer.edges.size,0);assert.equal(mixer.sources.size,0);
});
test("lobby is microphone-off by default; host enables microphone only on toggle, mute stops capture, close stops transmit mix",async()=>{
  const f=fixture(true),a=pc(),b=pc();
  f.vc.offer(a,1);f.vc.offer(b,2);
  f.vc.remote(1,track());f.vc.remote(2,track());
  assert.equal(f.calls,0);assert.equal(f.vc.status(),"off");
  assert.equal(a.transceiver.direction,"sendrecv");
  assert(a.sender.track);assert(b.sender.track);
  await f.vc.toggle();assert.equal(f.calls,1);assert.equal(f.vc.status(),"on");
  assert(f.vc.mixer.sources.has(0));
  f.vc.update(null);assert.equal(f.vc.mixer.edges.get("0:1").gain.gain.value,.85);
  await f.vc.toggle();assert(f.stream.tracks.every(t=>t.stopped));
  assert(!f.vc.mixer.sources.has(0));assert.equal(f.vc.status(),"off");
  f.vc.remove(1);assert(a.sender.track.stopped);assert(!b.sender.track.stopped);
  f.vc.close();assert(b.sender.track.stopped);assert.equal(f.vc.ctx.state,"closed");
  assert.deepEqual(f.sessions.at(-1),[false,false]);
});
test("guest pre-negotiates audio, starts receiving without microphone, then replaces outbound track without renegotiation",async()=>{
  const f=fixture(false),a=pc();f.vc.offer(a,0);f.vc.answer(a,0);f.vc.remote(0,track());
  assert.equal(a.transceiver.direction,"sendrecv");assert.equal(f.calls,0);
  assert.equal(f.vc.peers.get(0).audio.paused,false);
  await f.vc.toggle();assert.equal(a.sender.track,f.stream.tracks[0]);assert.equal(f.vc.status(),"on");
  f.doc.hidden=true;f.doc.emit("visibilitychange");
  assert.equal(a.sender.track,null);assert(f.stream.tracks[0].stopped);
  assert(f.vc.peers.get(0).audio.paused);assert.equal(f.vc.status(),"off");
  f.doc.hidden=false;f.doc.emit("visibilitychange");
  assert.equal(f.vc.peers.get(0).audio.paused,false);
  assert.equal(f.calls,1);assert.equal(a.sender.track,null);
  f.vc.close();assert.equal(f.doc.listeners.get("touchend").size,0);
});
test("permission request resolving after leave or mute cannot activate the microphone",async()=>{
  const f=fixture(false,{deferred:true}),a=pc();f.vc.offer(a,0);f.vc.answer(a,0);
  const pending=f.vc.toggle();assert.equal(f.vc.status(),"requesting");
  f.vc.close();f.resolve();await pending;
  assert(f.stream.tracks[0].stopped);assert.equal(a.sender.track,null);
});

test("speech detection uses actual signal level, ignores silence/mute, and rate limits cues",()=>{
  const ctx=new Context();let amplitude=0;
  ctx.createAnalyser=()=>Object.assign(node(),{fftSize:512,getFloatTimeDomainData(a){a.fill(amplitude);}});
  ctx.state="running";
  const mix=new VoiceMixer(ctx,Stream),t=track();t.enabled=true;
  mix.addSource(1,t);
  assert.deepEqual(mix.speech(0),[]);
  amplitude=.09;
  assert.deepEqual(mix.speech(65),[]);
  assert.equal(mix.speech(130)[0].slot,1);
  assert.deepEqual(mix.speech(200),[]);
  t.muted=true;assert.deepEqual(mix.speech(800),[]);
  t.muted=false;amplitude=0;assert.deepEqual(mix.speech(900),[]);
  mix.close();
});

test("voice activity follows actual audio above threshold, clears on silence/mute/removal and uses no data from bots",()=>{
 const ctx=new Context();let amplitude=0;
 ctx.createAnalyser=()=>Object.assign(node(),{fftSize:512,getFloatTimeDomainData(a){a.fill(amplitude);}});
 ctx.state="running";
 const mix=new VoiceMixer(ctx,Stream),t=track();t.enabled=true;mix.addSource(1,t);
 mix.speech(0);assert.deepEqual(mix.activity(0),[]);
 amplitude=.11;mix.speech(65);mix.speech(130);assert.equal(mix.activity(130)[0].slot,1);
 amplitude=0;mix.speech(195);assert.equal(mix.activity(200).length,1);assert.deepEqual(mix.activity(411),[]);
 amplitude=.11;mix.speech(450);mix.speech(515);t.muted=true;assert.deepEqual(mix.activity(516),[]);
 t.muted=false;mix.removeSource(1);assert.deepEqual(mix.activity(517),[]);
});

test("host music follows local speech or actually audible remote speech, never silent or distant microphone",async()=>{
  const f=fixture(true),a=pc();f.vc.offer(a,1);
  let rms=0;f.vc.ctx.createAnalyser=()=>Object.assign(node(),{fftSize:512,getFloatTimeDomainData(a){a.fill(rms);}});
  const other=track();f.vc.remote(1,other);f.vc.update(null);
  f.vc.speech();assert.equal(f.vc.musicSpeaking(),false);
  rms=.1;f.tick(65);f.vc.speech();assert.equal(f.vc.musicSpeaking(),true);
  const game={ghost:{slot:null},players:{0:p(0,0),1:p(0,-12)},installed:2};
  f.tick(65);f.vc.update(game);f.vc.speech();assert.equal(f.vc.musicSpeaking(),false);
  await f.vc.toggle();f.tick(65);f.vc.speech();assert.equal(f.vc.musicSpeaking(),true);
  f.vc.mute();assert.equal(f.vc.musicSpeaking(),false);
  f.vc.close();assert.equal(f.vc.musicSpeaking(),false);
});

test("guest measures its own microphone and the received opaque mix without audio duplication or permission changes",async()=>{
  const f=fixture(false),a=pc();f.vc.offer(a,0);f.vc.answer(a,0);
  const other=track(),levels=new Map([[other,0]]);
  // The mock analyses each stream independently, as real MediaStreamSource.
  let input;
  class GuestContext extends Context {
    createMediaStreamSource(stream){input=stream.getAudioTracks()[0];return node();}
    createAnalyser(){const t=input;return Object.assign(node(),{fftSize:512,getFloatTimeDomainData(a){a.fill(levels.get(t)||0);}});}
  }
  f.win.AudioContext=GuestContext;
  f.vc.remote(0,other);assert.equal(f.calls,0);
  assert.equal(f.vc.musicSpeaking(),false);
  levels.set(other,.02);f.tick(45);assert.equal(f.vc.musicSpeaking(),true);
  assert.equal(f.vc.monitor.sink.gain.value,0);
  assert.equal(f.vc.peers.get(0).audio.paused,false);
  f.vc.peers.get(0).audio.pause();assert.equal(f.vc.musicSpeaking(),false);
  f.vc.resume(true);assert.equal(f.vc.musicSpeaking(),true);
  levels.set(other,0);f.tick(45);assert.equal(f.vc.musicSpeaking(),false);
  await f.vc.toggle();assert.equal(f.calls,1);
  levels.set(f.stream.getAudioTracks()[0],.1);f.tick(45);assert.equal(f.vc.musicSpeaking(),true);
  f.vc.mute();assert.equal(f.vc.musicSpeaking(),false);
  f.doc.hidden=true;f.doc.emit("visibilitychange");assert.equal(f.vc.musicSpeaking(),false);
  f.doc.hidden=false;f.doc.emit("visibilitychange");levels.set(other,.02);f.tick(45);
  assert.equal(f.vc.musicSpeaking(),true);
  f.vc.remove(0);assert.equal(f.vc.musicSpeaking(),false);
  f.vc.close();assert.equal(f.vc.monitor.sources.size,0);
});
