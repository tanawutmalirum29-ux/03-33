import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {tickTeamSanity,fearCueFor} from "../src/fear-awareness.js";
import {heartbeatBpm,heartbeatTarget,tickHeartbeat} from "../src/heartbeat.js";
import {fearSoundRange,noiseLevel,heardDirections,emitNoise} from "../src/hearing.js";
import {distance,sight,clear} from "../src/floor.js";
import {asHunter} from "../src/hunters.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";

const world=map=>newGame([0,1,8,9],{map,dormV2:map==="dorm",ghostSlot:8,secondGhost:{slot:9,type:"doll",perk:"fear"},spawnRandom:()=>.5});
function findPoint(g,p,min,max,visible){
 for(let r=min;r<=max+1e-8;r+=.25)for(let n=0;n<48;n++){
  const a=n*Math.PI/24,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
  const point={x,z,floor:p.floor,...(g.dorm?{v2:true}:{})};
  if(clear(x,z,p.floor,true,true,g)&&sight(p,point,g)===visible)return point;
 }
 return null;
}
const active=(h,pos)=>Object.assign(h,pos,{active:true,delay:0,stun:0,wakeRemaining:0,hearts:4});
const tick=(g,n=.025,seconds=3)=>{for(let t=0;t<seconds-1e-9;t+=n)tickHeartbeat(g,n);};
test("requested continuous curve: 100, 75, 50, 25, 0 sanity and exact base/perk ranges",()=>{
 for(const [sanity,bpm,range] of [[100,70,0],[75,98,3],[50,125,6],[25,153,9],[0,180,12]]){
  const fear=1-sanity/100;
  assert.equal(Math.round(heartbeatBpm(fear)),bpm);
  assert.equal(fearSoundRange("heartbeat",fear),range);
  assert.equal(fearSoundRange("heartbeat",fear,"fear"),range*1.5);
  assert.equal(fearSoundRange("heartbeat",fear,"hearing"),range);
 }
 assert.equal(fearSoundRange("fear",1),9);assert.equal(fearSoundRange("fear",1,"fear"),13.5);
 for(let i=1;i<=100;i++)assert(heartbeatBpm(i/100)>heartbeatBpm((i-1)/100));
});
for(const map of ["dorm","hospital"]){
 test(map+": host meter drives real heartbeat, both hunters and walls, hidden/crouch, death/escape and snapshot redaction",()=>{
  const g=world(map),p=g.players[0],h=g.ghost,k=g.partner;
  // Actual map collision and visibility, no fabricated cross-floor ray.
  if(map==="hospital")Object.assign(p,{x:0,z:38,floor:11});
  const open=findPoint(g,p,.5,2,true),blocked=map==="hospital"?{x:0,z:42,floor:11}:findPoint(g,p,1,4,false);
  assert(open&&blocked,map+" occlusion fixture");
  active(h,open);active(k,open);
  g.teamSanity[0]=100;p.crouch=true;
  assert(heartbeatTarget(g,p)>0);assert.equal(noiseLevel(g,p,"heartbeat"),0);
  tick(g);assert(p.heartbeat>0);assert(!h.noises.some(c=>c.kind==="heartbeat"));
  // Proximity remains when full sanity; only fear determines emitted range/gain.
  for(const [sanity,amp] of [[75,.25],[50,.5],[25,.75],[0,1]]){
   g.teamSanity[0]=sanity;
   const base=noiseLevel(g,p,"heartbeat"),boost=asHunter(g,k,()=>noiseLevel(g,p,"heartbeat"));
   assert(base>0&&boost>base&&base<=amp);
  }
  const before=noiseLevel(g,p,"heartbeat");active(h,blocked);if(map==="hospital")g.hospital.closed.front=true;
  assert(!sight(h,p,g));assert(noiseLevel(g,p,"heartbeat")<before);if(map==="hospital")g.hospital.closed.front=false;
  active(h,{...open,floor:p.floor===3?2:p.floor-1});assert.equal(noiseLevel(g,p,"heartbeat"),0);
  active(h,open);p.hidden=301;
  assert(noiseLevel(g,p,"heartbeat")>0&&noiseLevel(g,p,"heartbeat")<before);
  tick(g,.025,2);
  for(const hunter of [h,k]){
   assert(hunter.noises.some(c=>c.kind==="heartbeat"));
   const frame=stateFor(g,hunter.slot);
   assert.equal(frame.teamSanity,undefined);assert.equal(frame.fearCue,undefined);
   assert.deepEqual(frame.players[0],{hidden:true});
   const cue=frame.ghost.noises.find(c=>c.kind==="heartbeat");assert(cue);
   for(const key of ["x","z","floor","slot","name"])assert(!Object.hasOwn(cue,key));
   assert(cue.bpm>=70&&cue.bpm<=180);assert(Number.isFinite(cue.bearing));
  }
  // Wire codec retains actual authorized team values but not private data in ghost frame.
  const tx=new HospitalFrameSender(1),rx=new HospitalFrameReceiver(1);
  const out=tx.prepare(JSON.stringify({type:"frame",game:stateFor(g,1)}),100);
  assert(out);tx.commit(out,100);const decoded=rx.receive(out.packet);
  assert.equal(decoded.message.game.teamSanity[0],0);
  p.escaped=true;p.eliminated=true;tickHeartbeat(g,.025);
  assert.equal(p.heartbeat,undefined);for(const hunter of [h,k])assert(!hunter.noises.some(c=>c.slot==="0"&&c.kind==="heartbeat"));
  removePlayer(g,0);assert.equal(g.teamSanity[0],undefined);
 });
 test(map+": actual host fear persists inside hiding, recovers naturally, no repeated reset",()=>{
  const g=world(map),p=g.players[0],h=g.ghost,k=g.partner;
  g.players[1].floor=map==="dorm"?4:13;
  h.active=k.active=false;p.light=false;p.hidden=301;
  for(let i=0;i<100;i++)tickTeamSanity(g,.2);
  assert.equal(g.teamSanity[0],98);
  const old=g.teamSanity[0];p.hidden=0;p.camera=0;tickTeamSanity(g,.2);assert.equal(g.teamSanity[0],old);
  p.camera=null;p.hidden=301;tickTeamSanity(g,.2);assert(g.teamSanity[0]<=old);
  const hidden=g.teamSanity[0];p.hidden=0;p.light=true;
  for(let i=0;i<20;i++)tickTeamSanity(g,.2);
  assert(g.teamSanity[0]===hidden,"no recovery merely from switching torch on");
  Object.assign(g.players[1],{floor:p.floor,x:p.x,z:p.z});
  for(let i=0;i<45;i++)tickTeamSanity(g,.2);
  assert(g.teamSanity[0]>hidden);
  assert.equal(stateFor(g,1).teamSanity[0],g.teamSanity[0]);
  assert.equal(stateFor(g,8).fearCue,undefined);
 });
 test(map+": fear-only heartbeat settles to actual table intensities without proximity",()=>{
  const g=world(map),p=g.players[0];g.ghost.active=g.partner.active=false;
  for(const [sanity,amp] of [[75,.25],[50,.5],[25,.75],[0,1]]){
   g.teamSanity[0]=sanity;assert.equal(heartbeatTarget(g,p),amp);
   tick(g,.025,4);assert.equal(p.heartbeat,amp);assert(p.heartbeatPhase>=0&&p.heartbeatPhase<1);
  }
  g.teamSanity[0]=100;tick(g,.025,4);assert.equal(p.heartbeat,undefined);
 });
}
