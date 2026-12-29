import test from "node:test";
import assert from "node:assert/strict";
import {createAudioEngine} from "../src/audio.js";
import {heartbeatTarget,tickHeartbeat,heartbeatBpm,heartbeatGlow,heartbeatCrossing,HEARTBEAT_SECOND_PHASE,HEARTBEAT_RANGE} from "../src/heartbeat.js";
import {newGame} from "../src/game.js";
import {sight,clear} from "../src/floor.js";
const near=(g,p,d=1)=>Object.assign(g.ghost,{active:true,wakeRemaining:0,x:p.x+d,z:p.z,floor:p.floor,delay:0});
test("heartbeat same-floor nearest active hunter only, distance and actual wall dampening, no direction",()=>{
 for(const dormV2 of [false,true]){
  const g=newGame([0,1],{dormV2,...(dormV2?{secondGhost:{slot:null,type:"doll"}}:{})}),p=g.players[0];
  // Search valid spawn-adjacent positions in both actual map collision systems.
  const nearPoint=d=>{for(const [x,z] of [[d,0],[-d,0],[0,d],[0,-d]]){Object.assign(g.ghost,{active:true,delay:0,x:p.x+x,z:p.z+z,floor:p.floor});if(sight(p,g.ghost,g))return true;}return false;};
  assert(nearPoint(.6));const close=heartbeatTarget(g,p);assert(close>.9);g.ghost.delay=2;g.ghost.stun=3;assert.equal(heartbeatTarget(g,p),close);g.ghost.delay=0;delete g.ghost.stun;
  if(nearPoint(5))assert(heartbeatTarget(g,p)<close);
  g.ghost.floor=p.floor===3?2:3;assert.equal(heartbeatTarget(g,p),0);
  near(g,p);g.ghost.active=false;assert.equal(heartbeatTarget(g,p),0);
  if(g.partner){Object.assign(g.partner,{active:true,x:p.x,z:p.z,floor:p.floor,delay:0});assert(heartbeatTarget(g,p)>.9);}
  else near(g,p);
  for(let i=0;i<40;i++)tickHeartbeat(g,.025);
  assert(p.heartbeat>.15);assert(p.heartbeatPhase>=0&&p.heartbeatPhase<1);
  p.eliminated=true;tickHeartbeat(g,.025);assert.equal(p.heartbeat,undefined);assert.equal(p.heartbeatPhase,undefined);
 }
});
test("wall obstruction causes at least 65% threat dampening, phase is compact, no cues when far",()=>{
 const g=newGame([0],{dormV2:true,spawnRandom:()=>.5}),p=g.players[0];let hit=false;
 for(let dx=-10;dx<=10&&!hit;dx+=1)for(let dz=-10;dz<=10&&!hit;dz+=1){
  if(Math.hypot(dx,dz)<1||Math.hypot(dx,dz)>7)continue;
  Object.assign(g.ghost,{active:true,x:p.x+dx,z:p.z+dz,floor:p.floor,delay:0});
  if(clear(g.ghost.x,g.ghost.z,g.ghost.floor,true,true,g)&&!sight(p,g.ghost,g)){assert(heartbeatTarget(g,p)<=.35);hit=true;}
 }
 assert(hit,"actual obstructed location found");
 near(g,p,.2);for(let i=0;i<40;i++)tickHeartbeat(g,.025);
 assert(Number.isInteger(p.heartbeat*64));assert(Number.isInteger(p.heartbeatPhase*64));
 g.ghost.x=p.x+100;for(let i=0;i<80;i++)tickHeartbeat(g,.025);
 assert.equal(p.heartbeat,undefined);assert.equal(p.heartbeatPhase,undefined);
});
test("double pulse phase and BPM increase monotonically",()=>{
 assert.equal(heartbeatBpm(0),70);assert.equal(heartbeatBpm(1),180);assert(heartbeatBpm(.8)>heartbeatBpm(.3));
 assert.equal(heartbeatCrossing(.98,.02),0);assert.equal(heartbeatCrossing(.2,.25),HEARTBEAT_SECOND_PHASE);
 assert.equal(heartbeatCrossing(.3,.3),null);assert.equal(heartbeatCrossing(.5,.42),null);
 assert(heartbeatGlow(1,.032)>.9);assert(heartbeatGlow(1,HEARTBEAT_SECOND_PHASE+.032)>.6);
 assert.equal(heartbeatGlow(1,.6),.18);assert.equal(heartbeatGlow(0,.032),0);
});
class Events{listeners=new Map();addEventListener(k,f){this.listeners.set(k,f);}emit(k){this.listeners.get(k)?.({isTrusted:true});}}
const param=(value=0)=>({value,ramps:[],setValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.ramps.push(v);},cancelScheduledValues(){}});
const node=()=>({connect(n){this.target=n;return n;},disconnect(){this.disconnected=true;}});
function audioFixture(){
 let time=1000,ctx;const win=new Events(),doc=new Events();doc.hidden=false;
 win.AudioContext=class{
  constructor(){ctx=this;this.state="suspended";this.sampleRate=8000;this.currentTime=1;this.sources=[];this.gains=[];}
  resume(){this.state="running";return Promise.resolve();}
  suspend(){this.state="suspended";return Promise.resolve();}
  createGain(){const n=Object.assign(node(),{gain:param(1)});this.gains.push(n);return n;}
  createBuffer(_,n){const a=new Float32Array(n);return {getChannelData:()=>a};}
  createBiquadFilter(){return Object.assign(node(),{frequency:param(),Q:param()});}
  createBufferSource(){const n=Object.assign(node(),{start(at){this.at=at;},stop(){this.stopped=true;}});this.sources.push(n);return n;}
  createOscillator(){return Object.assign(this.createBufferSource(),{frequency:param()});}
 };
 const engine=createAudioEngine({win,doc,now:()=>time});engine.install();engine.unlock();
 return {engine,doc,get ctx(){return ctx;},tick(ms){time+=ms;ctx.currentTime+=ms/1000;}};
}
test("original WebAudio heartbeat follows host phase, faster/stronger near, stops on mute/menu and no stale replay",async()=>{
 const f=audioFixture();await Promise.resolve();
 const run=(intensity,seconds)=>{
  const start=f.ctx.sources.length;
  let phase=0;
  for(let i=0;i<seconds*60;i++){
   f.tick(1000/60);phase=(phase+heartbeatBpm(intensity)/60/60)%1;
   const result=f.engine.setHeartbeat(intensity,phase);assert(result);
  }
  const sources=f.ctx.sources.slice(start).filter(s=>s.frequency);
  return {count:sources.length,levels:sources.map(s=>s.target.gain.ramps[0]),sources};
 };
 const low=run(.2,4);f.engine.setHeartbeat(0,0);const high=run(.95,4);
 assert(high.count>low.count);assert(high.levels[0]>low.levels[0]);assert(high.levels.every(v=>v<=.083));
 f.engine.setHeartbeat(0,0);assert(high.sources.every(s=>s.stopped||s.disconnected));
 const n=f.ctx.sources.length;f.engine.enable(false);
 run(.95,2);assert.equal(f.ctx.sources.length,n);
});

test("economy snapshots at 175ms retain both lub/dub beats via local phase clock",async()=>{
 const f=audioFixture();await Promise.resolve();const start=f.ctx.sources.length;
 const intensity=.99,bpm=heartbeatBpm(intensity);let hostPhase=0,lastSnapshot=0,rawPhase=0,elapsed=0;
 for(let i=0;i<480;i++){
  const dt=1000/60;f.tick(dt);elapsed+=dt;hostPhase=(hostPhase+dt*bpm/60000)%1;
  if(elapsed-lastSnapshot>=175){rawPhase=Math.floor(hostPhase*64)/64;lastSnapshot=elapsed;}
  f.engine.setHeartbeat(intensity,rawPhase);
 }
 const pulses=f.ctx.sources.slice(start).filter(s=>s.frequency);
 // ~40 pulses over eight seconds at 180 BPM. Both separate pitch
 // signatures recur even though the wire interval exceeds lub/dub gap.
 assert(pulses.length>=39&&pulses.length<=53,pulses.length);
 const lub=pulses.filter(s=>s.frequency.value===98).length,dub=pulses.filter(s=>s.frequency.value===74).length;
 assert(lub>=18&&dub>=18,{lub,dub});
});

test("heartbeat nominal detection extends one meter to 15m, with same hard floor/range cutoff",()=>{
 const g=newGame([0],{dormV2:true}),p=g.players[0];
 assert.equal(HEARTBEAT_RANGE,15);
 near(g,p,14.5);assert(heartbeatTarget(g,p)>0);
 near(g,p,15);assert.equal(heartbeatTarget(g,p),0);
 near(g,p,14.5);g.ghost.floor=p.floor+1;assert.equal(heartbeatTarget(g,p),0);
});

test("hunter receives the same lub-dub synth, stereo direction and distance gain; no local heartbeat stack",async()=>{
 const f=audioFixture();await Promise.resolve();
 f.ctx.createStereoPanner=()=>Object.assign(node(),{pan:param()});
 const idx=f.ctx.sources.length;
 f.engine.heardSound("heartbeat",.25,-.8,125);
 const pulses=f.ctx.sources.slice(idx).filter(s=>s.frequency);
 assert.equal(pulses.length,2);assert.equal(pulses[0].frequency.value,98);assert.equal(pulses[1].frequency.value,74);
 assert(pulses.every(s=>s.target.target.pan.value===-.8));assert.equal(pulses[0].target.gain.ramps[0],.082*.25);
 assert(Math.abs(pulses[1].at-pulses[0].at-HEARTBEAT_SECOND_PHASE*60/125)<1e-8);
 const end=f.ctx.sources.length;f.engine.heardSound("heartbeat",0,1,125);assert.equal(f.ctx.sources.length,end);
 f.engine.stopHeardHeartbeats();assert(pulses.every(s=>s.stopped||s.disconnected));
});

test("Blackout approaching while cloaked cannot create proximity heartbeat, ordinary fear and visible other hunter still work",()=>{
 for(const map of ['dorm','hospital']){
  const g=newGame([0,8,9],{map,dormV2:map==='dorm',ghostSlot:8,ghostType:'blackout',secondGhost:{slot:9,type:'warden'}});
  const p=g.players[0];Object.assign(g.ghost,{x:p.x,z:p.z+.25,floor:p.floor,active:true,power:6,delay:0});
  Object.assign(g.partner,{x:p.x,z:p.z+2,floor:p.floor,active:false,delay:0});
  assert.equal(heartbeatTarget(g,p),0);
  for(let i=0;i<80;i++)tickHeartbeat(g,.025);
  assert.equal(p.heartbeat,undefined);
  g.teamSanity[0]=50;assert.equal(heartbeatTarget(g,p),.5);
  for(let i=0;i<160;i++)tickHeartbeat(g,.025);assert.equal(p.heartbeat,.5);
  g.teamSanity[0]=100;g.partner.active=true;assert(heartbeatTarget(g,p)>0);
  g.partner.active=false;g.ghost.power=0;assert(heartbeatTarget(g,p)>0);
 }
});

test("nearby hunter own heartbeat has an audible gain floor even near edge, hearing remains unchanged",async()=>{
 const f=audioFixture();await Promise.resolve();
 const idx=f.ctx.sources.length;let phase=0;
 for(let i=0;i<150;i++){f.tick(1000/60);phase=(phase+heartbeatBpm(.05)/3600)%1;f.engine.setHeartbeat(.05,phase,.03);}
 const pulses=f.ctx.sources.slice(idx).filter(s=>s.frequency);
 assert(pulses.length>=3);
 assert(pulses.some(s=>s.target.gain.ramps[0]>=.095));
 assert(pulses.every(s=>s.target.gain.ramps[0]<=.21));
});
