import {samePhotoDimension,dimensionMapFor} from "./world-dimension.js";
import { hearingMultiplier } from "./ghost-perks.js";
import { doorBlocks } from "./room-door.js";
import { distance, sight, shutterBlocks } from "./floor.js";

// Voice is a presentation layer only. The host uses its authoritative
// positions, never a guest's claimed position; no new position is sent to
// clients (in particular, hidden humans stay redacted from a ghost).
export const VOICE_RANGE = 10;
export function voiceActor(game, slot) {
  return game.ghost.slot === slot ? game.ghost : game.partner?.slot===slot?game.partner:game.players[slot];
}
export function voiceGain(game, from, to) {
  if (from === to) return 0;
  if (!game) return .85; // lobby
  const a=voiceActor(game,from), b=voiceActor(game,to);
  if(!a || !b || !samePhotoDimension(a,b) || a.hearts===0 || b.hearts===0 || a.eliminated || b.eliminated || !Number.isFinite(a.x) || !Number.isFinite(b.x))return 0;
  const range=VOICE_RANGE*(b.type?hearingMultiplier(b):1);
  const d=distance(a,b);
  if(!Number.isFinite(d)||d>=range)return 0;
  const fade=Math.max(0,Math.min(1,(range-d)/(range-2)));
  let gain=.85*fade*fade;
  // Hospital and V2 dorm geometry include dynamic leaves and curtains. The classic dorm
  // keeps its separate shutter/door attenuation below.
  const map=dimensionMapFor(game,a);
  if(!sight(a,b,game.hospital||game.dorm||a.worldId?map:undefined))gain*=.35;
  // A closed CCTV shutter is another real acoustic barrier.
  if(shutterBlocks(a,b,map)||doorBlocks(map,a,b))gain*=.35;
  if(a.hidden || b.hidden)gain*=.25;
  return gain;
}
// Share a single acoustic test for the two directions on a survivor
// pair. Never reuse across ticks, floors, hunter perks or role changes.
export function voiceRoutes(game){
  const gains=new Map();
  return (from,to)=>{
    if(!game||from===to)return voiceGain(game,from,to);
    const a=voiceActor(game,from),b=voiceActor(game,to);
    if(!a||!b||a.type||b.type||a.floor!==b.floor)return voiceGain(game,from,to);
    const key=from<to?from+":"+to:to+":"+from;
    if(!gains.has(key))gains.set(key,voiceGain(game,from,to));
    return gains.get(key);
  };
}
const safe = fn => { try{return fn();}catch{return undefined;} };
const ignore = p => Promise.resolve(p).catch(()=>{});
const stop = stream => { for(const t of stream?.getTracks() || [])safe(()=>t.stop()); };
const disconnect = node => safe(()=>node?.disconnect());
const validTrack=track=>track&&!track.muted&&track.readyState!=="ended"&&track.enabled!==false;
function signalRms(analyser,samples){
  if(!analyser||!samples)return 0;
  try{analyser.getFloatTimeDomainData(samples);let sum=0;for(const x of samples)sum+=x*x;return Math.sqrt(sum/samples.length);}
  catch{return 0;}
}
// A guest receives the host's already proximity-attenuated mix. Analyse
// that real stream and its own microphone locally, never reroute it or
// transmit additional metadata. A zero-gain sink guarantees analyser pull
// without sidetone or duplicate audio; the existing HTMLAudio keeps playing.
class SpeechMonitor {
  constructor(ctx,Stream){
    this.ctx=ctx;this.Stream=Stream;this.sources=new Map();
    this.sink=ctx.createGain();this.sink.gain.value=0;this.sink.connect(ctx.destination);
  }
  add(key,track){
    this.remove(key);
    let input,analyser;
    try{
      const stream=new this.Stream([track]);input=this.ctx.createMediaStreamSource(stream);
      analyser=this.ctx.createAnalyser();analyser.fftSize=512;input.connect(analyser);analyser.connect(this.sink);
      this.sources.set(key,{track,stream,input,analyser,samples:new Float32Array(analyser.fftSize),level:0});
    }catch{disconnect(input);disconnect(analyser);}
  }
  remove(key){const s=this.sources.get(key);if(!s)return;disconnect(s.input);disconnect(s.analyser);this.sources.delete(key);}
  speaking(now,audible){
    if(this.ctx.state!=="running")return false;
    if(now-(this.polled??-Infinity)>=40){
      this.polled=now;
      for(const s of this.sources.values())s.level=validTrack(s.track)?signalRms(s.analyser,s.samples):0;
    }
    return [...this.sources].some(([key,s])=>audible(key)&&validTrack(s.track)&&s.level>(key==="local"?.022:.006));
  }
  close(){for(const key of this.sources.keys())this.remove(key);disconnect(this.sink);}
}

// Per-recipient mix, not a single room-wide stream. Up to nine guests send
// Opus audio to the host over their already-existing WebRTC connections;
// each gets only the distance-attenuated mix of the other players back.
// No server audio traffic, files, recordings, or additional ICE connections.
export class VoiceMixer {
  constructor(ctx, Stream=globalThis.MediaStream) {
    this.ctx=ctx;this.Stream=Stream;
    this.sources=new Map();this.targets=new Map();this.edges=new Map();
    this.monitorSink=ctx.createGain();this.monitorSink.gain.value=0;this.monitorSink.connect(ctx.destination);
    this.addTarget(0,ctx.destination);
  }
  addTarget(slot,node) {
    this.removeTarget(slot);this.targets.set(slot,node);
    for(const from of this.sources.keys())this.link(from,slot);
  }
  addSource(slot,track) {
    this.removeSource(slot);
    const stream=new this.Stream([track]);
    const input=this.ctx.createMediaStreamSource(stream);
    let analyser=null,samples=null;
    try{analyser=this.ctx.createAnalyser();analyser.fftSize=512;input.connect(analyser);analyser.connect(this.monitorSink);samples=new Float32Array(analyser.fftSize);}catch{}
    this.sources.set(slot,{input,stream,track,analyser,samples,above:0,lastSpeech:-Infinity,lastActive:-Infinity,level:0,musicLevel:0});
    for(const to of this.targets.keys())this.link(slot,to);
  }
  link(from,to) {
    if(from===to)return;
    const input=this.sources.get(from)?.input, target=this.targets.get(to);
    if(!input||!target)return;
    const gain=this.ctx.createGain();gain.gain.value=0;
    gain.connect(target);
    this.edges.set(from+":"+to,{from,to,input,gain,last:0});
  }
  unlink(key,edge) {
    safe(()=>edge.input.disconnect(edge.gain));disconnect(edge.gain);this.edges.delete(key);
  }
  removeSource(slot) {
    for(const [key,e] of this.edges)if(e.from===slot)this.unlink(key,e);
    disconnect(this.sources.get(slot)?.analyser);disconnect(this.sources.get(slot)?.input);this.sources.delete(slot);
  }
  removeTarget(slot) {
    for(const [key,e] of this.edges)if(e.to===slot)this.unlink(key,e);
    this.targets.delete(slot);
  }
  update(game, audible=true, offloaded, route=voiceRoutes(game)) {
    for(const [key,edge] of this.edges){
      const gain=audible&&!offloaded?.has(key)&&validTrack(this.sources.get(edge.from)?.track)?route(edge.from,edge.to):0;
      if(edge.last===gain)continue;
      // Do not process inaudible or SFU-covered paths. The analyser on
      // the source remains live so this cannot hide speech from the AI.
      if(gain===0)safe(()=>edge.input.disconnect(edge.gain));
      else if(!edge.last)edge.input.connect(edge.gain);
      edge.last=gain;
      const param=edge.gain.gain, at=this.ctx.currentTime;
      param.cancelScheduledValues(at);
      // Hard zero at the edge of range/when away. Smooth ordinary changes.
      if(gain===0){param.setValueAtTime(0,at);}
      else param.setTargetAtTime(gain,at,.035);
    }
  }
  // Sample local RMS only. No samples leave this method or are retained
  // beyond the small analyser buffer; opening a muted/silent mic is not a cue.
  speech(now){
    const speaking=[];
    if(this.ctx.state!=="running")return speaking;
    for(const [slot,s] of this.sources){
      if(!s.analyser||!validTrack(s.track)){s.above=0;s.lastActive=-Infinity;s.level=s.musicLevel=0;continue;}
      const rms=signalRms(s.analyser,s.samples);s.musicLevel=rms;
      s.above=rms>.022?s.above+1:0;
      if(s.above>=2){s.lastActive=now;s.level=rms;}
      if(s.above>=2&&now-s.lastSpeech>=550){s.lastSpeech=now;speaking.push({slot,level:rms});}
    }
    return speaking;
  }
  activity(now){
    if(this.ctx.state!=="running")return [];
    return [...this.sources].filter(([,s])=>!s.track.muted&&s.track.readyState!=="ended"&&s.track.enabled!==false&&now-s.lastActive<=280)
      .map(([slot,s])=>({slot,level:s.level}));
  }
  musicSpeaking(){
    if(this.ctx.state!=="running")return false;
    return [...this.sources].some(([slot,s])=>validTrack(s.track)&&
      (slot===0?s.musicLevel>.022:s.musicLevel*(this.edges.get(slot+":0")?.last||0)>.006));
  }
  close(){
    disconnect(this.monitorSink);
    for(const slot of [...this.sources.keys()])this.removeSource(slot);
    for(const slot of [...this.targets.keys()])this.removeTarget(slot);
  }
}

export class VoiceChat {
  constructor(host,{win=globalThis.window,doc=globalThis.document,session=()=>{},changed=()=>{},now=()=>globalThis.performance.now()}={}) {
    this.host=host;this.win=win;this.doc=doc;this.session=session;this.changed=changed;this.now=now;
    this.peers=new Map();this.state="off";this.serial=0;this.lastMix=-Infinity;this.lastResume=-Infinity;
    this.hidden=!!doc?.hidden;this.closed=false;this.game=null;this.capture=null;
    this.session(true,false);
    if(host){
      try{
        const Context=win.AudioContext||win.webkitAudioContext;
        this.ctx=new Context();
        this.mixer=new VoiceMixer(this.ctx,win.MediaStream);
      }catch{this.state="unsupported";}
    }
    this.gesture=e=>{if(e.isTrusted&&!e.repeat)this.resume(true);};
    this.visibility=()=>{this.hidden=!!doc.hidden;this.hidden?this.background():this.foreground();};
    this.hide=()=>{this.hidden=true;this.background();};
    this.show=()=>{this.hidden=!!doc.hidden;this.foreground();};
    this.focus=()=>{if(!doc.hidden){this.hidden=false;this.foreground();}};
    for(const name of ["pointerdown","touchend","click","keydown"])doc?.addEventListener(name,this.gesture,{capture:true,passive:true});
    doc?.addEventListener("visibilitychange",this.visibility);
    win?.addEventListener("pagehide",this.hide);win?.addEventListener("pageshow",this.show);win?.addEventListener("focus",this.focus);
    this.resume(true);
  }
  monitorTrack(key,track){
    if(this.host)return;
    try{
      if(!this.monitor){
        const Context=this.win.AudioContext||this.win.webkitAudioContext;
        this.ctx=new Context();this.monitor=new SpeechMonitor(this.ctx,this.win.MediaStream);
      }
      this.monitor.add(key,track);this.resume(true);
    }catch{}
  }
  musicSpeaking(){
    if(this.hidden||this.closed)return false;
    return this.host?!!this.mixer?.musicSpeaking():!!this.monitor?.speaking(this.now(),key=>{
      if(key==="local")return !!this.capture;
      const audio=this.peers.get(Number(key.slice(7)))?.audio;
      return !!audio&&!audio.paused&&!audio.muted&&audio.volume!==0;
    });
  }
  status(){return this.state;}
  notify(state){this.state=state;this.changed(state);}
  resume(force=false){
    if(this.closed||this.hidden)return;
    if(!force&&this.now()-this.lastResume<1500)return;
    this.lastResume=this.now();
    if(this.ctx?.state!=="running")ignore(safe(()=>this.ctx?.resume()));
    for(const p of this.peers.values())if(p.audio?.paused)ignore(safe(()=>p.audio.play()));
  }
  foreground(){
    if(this.closed||this.hidden)return;
    this.session(true,!!this.capture || this.state==="requesting");
    this.resume(true);this.mix(true);
  }
  available(){
    if(this.host && !this.mixer)return false;
    return this.host || [...this.peers.values()].some(p=>p.sender);
  }
  // Host sets up the bidirectional audio m-line before the initial offer.
  // Even a muted guest can receive audio, and toggling the mic never needs
  // the signaling socket that the game closes at the start of a round.
  offer(pc,slot){
    const p={pc,slot};this.peers.set(slot,p);
    if(!this.host||!this.mixer||!pc.addTransceiver)return;
    try{
      p.dest=this.ctx.createMediaStreamDestination();
      try{p.dest.channelCount=1;}catch{}
      this.mixer.addTarget(slot,p.dest);
      const track=p.dest.stream.getAudioTracks()[0];
      const transceiver=pc.addTransceiver(track,{direction:"sendrecv",streams:[p.dest.stream]});
      p.sender=transceiver.sender;
    }catch{
      this.mixer.removeTarget(slot);stop(p.dest?.stream);disconnect(p.dest);p.dest=null;
    }
  }
  // A guest adopts the host's offered audio transceiver before answering.
  answer(pc,slot){
    if(this.host)return;
    let p=this.peers.get(slot);
    if(!p){p={pc,slot};this.peers.set(slot,p);}
    const t=pc.getTransceivers?.().find(t=>t.receiver?.track?.kind==="audio");
    if(!t)return;
    try{t.direction="sendrecv";p.sender=t.sender;}catch{return;}
    if(this.capture)ignore(safe(()=>p.sender.replaceTrack(this.capture.getAudioTracks()[0])));
  }
  remote(slot,track){
    if(this.closed||track.kind!=="audio")return;
    const p=this.peers.get(slot);
    if(!p)return;
    try{
      if(this.host){
        if(p.dest)this.mixer?.addSource(slot,track);
        this.mix(true);
      }else{
        if(!p.audio){
          p.audio=new this.win.Audio();p.audio.autoplay=true;p.audio.playsInline=true;
          p.audio.setAttribute?.("playsinline","");
        }
        p.audio.srcObject=new this.win.MediaStream([track]);
        this.monitorTrack("remote:"+slot,track);
        if(!this.hidden)ignore(safe(()=>p.audio.play()));
        track.addEventListener?.("unmute",()=>{if(!this.closed&&!this.hidden&&this.peers.get(slot)===p)this.resume(true);});
      }
    }catch{}
  }
  // Track acquisition occurs ONLY on an explicitly pressed microphone button.
  // A late permission result after mute/leave/background is discarded.
  async toggle(){
    if(this.closed)return;
    if(this.state==="on"||this.state==="requesting"){this.mute();return;}
    if(!this.available()||!this.win?.navigator?.mediaDevices?.getUserMedia){this.notify("unsupported");return;}
    if(this.hidden)return;
    this.resume(true);const token=++this.serial;
    this.notify("requesting");this.session(true,true);
    let stream;
    try{
      stream=await this.win.navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1},video:false});
      if(this.closed||this.hidden||token!==this.serial){stop(stream);return;}
      const track=stream.getAudioTracks()[0];
      if(!track)throw Error("No audio track");
      this.capture=stream;
      if(this.host)this.mixer.addSource(0,track);
      else {
        const p=[...this.peers.values()].find(p=>p.sender);
        if(!p)throw Error("No audio sender");
        await p.sender.replaceTrack(track);
        if(!this.closed&&!this.hidden&&token===this.serial)this.monitorTrack("local",track);
      }
      if(this.closed||this.hidden||token!==this.serial){stop(stream);return;}
      track.addEventListener?.("ended",()=>{if(this.capture===stream){this.mute();this.notify("lost");}});
      this.notify("on");this.mix(true);
    }catch{
      stop(stream);
      if(token===this.serial&&!this.closed){this.mute();this.notify("denied");}
    }
  }
  mute(){
    this.serial++;
    this.monitor?.remove("local");
    stop(this.capture);this.capture=null;
    if(this.host)this.mixer?.removeSource(0);
    else for(const p of this.peers.values())if(p.sender)ignore(safe(()=>p.sender.replaceTrack(null)));
    this.session(!this.closed,false);this.notify("off");
  }
  background(){
    // No microphone permission stays active while the player switches apps.
    this.mute();
    this.mixer?.update(this.game,false);
    ignore(safe(()=>this.ctx?.suspend()));
    for(const p of this.peers.values())safe(()=>p.audio?.pause());
  }
  mix(force=false){
    if(this.closed||!this.mixer)return;
    const now=this.now();
    if(!force&&now-this.lastMix<50)return;
    const route=voiceRoutes(this.game);
    const offloaded=this.router?.update(this.hidden?null:this.game,now,route);
    this.lastMix=now;this.mixer.update(this.game,!this.hidden,this.router?offloaded:null,route);
    if(!this.hidden)this.resume();
  }
  update(game){this.game=game;if(this.host)this.mix();else this.resume();}
  speech(){
    const time=this.now();
    if(this.closed||this.hidden||!this.host||!this.mixer||time-(this.lastSpeechPoll??-Infinity)<65)return [];
    this.lastSpeechPoll=time;return this.mixer.speech(time);
  }
  activeSpeakers(){
    return this.closed||this.hidden||!this.host||!this.mixer?[]:this.mixer.activity(this.now());
  }
  remove(slot){
    const p=this.peers.get(slot);if(!p)return;
    this.peers.delete(slot);
    this.monitor?.remove("remote:"+slot);
    this.mixer?.removeSource(slot);this.mixer?.removeTarget(slot);
    stop(p.dest?.stream);disconnect(p.dest);
    if(p.audio){safe(()=>p.audio.pause());p.audio.srcObject=null;}
    if(!this.host)this.mute();
  }
  close(){
    if(this.closed)return;
    this.closed=true;this.mute();
    for(const slot of [...this.peers.keys()])this.remove(slot);
    this.mixer?.close();this.monitor?.close();ignore(safe(()=>this.ctx?.close()));
    for(const name of ["pointerdown","touchend","click","keydown"])this.doc?.removeEventListener(name,this.gesture,true);
    this.doc?.removeEventListener("visibilitychange",this.visibility);
    this.win?.removeEventListener("pagehide",this.hide);this.win?.removeEventListener("pageshow",this.show);this.win?.removeEventListener("focus",this.focus);
    this.session(false,false);
  }
}
