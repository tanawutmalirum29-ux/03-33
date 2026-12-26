import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {hospitalQuestSpecs,hospitalDependencyTasks,hospitalCaseComplete,hospitalWarp} from "../src/hospital.js";
import {levels,hospitalClear,hospitalPlans,elevation} from "../src/hospital-plan.js";
import {traceTargets,traceAimTarget,traceWarnings,TRACE} from "../src/trace-perk.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {height} from "../src/stairs.js";
const dt=.025,idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
function round(){
 const g=newGame([0,1,8,9],{map:"hospital",ghostSlot:8,ghostType:"warden",ghostPerk:"trace",secondGhost:{slot:9,type:"blackout",perk:"trace"},spawnRandom:()=>.37});
 for(const h of [g.ghost,g.partner])Object.assign(h,{active:true,wakeRemaining:0,skillLock:0});
 return g;
}
function tick(g,h,input={}){const packet=sanitizeRemoteInput({...idle,...input});assert(packet);step(g,{[h.slot]:packet},dt);}
function aim(h,row){const x=row.x-h.x,z=row.z-h.z,y=row.y-height(h)-TRACE.eyeY;return {yaw:Math.atan2(-x,-z),pitch:Math.atan2(y,Math.hypot(x,z))};}
function start(g,h,token=1){tick(g,h,{trace:{action:"start",token,life:h.respawnSeq||0}});assert(h.traceAiming);}
function release(g,h,row,token=1){const a=aim(h,row);assert.equal(traceAimTarget(g,h,a.yaw,a.pitch)?.id,row.id);tick(g,h,{...a,trace:{action:"release",token,life:h.respawnSeq||0,id:row.id}});return h.traceChannel;}
// Fixture complete prerequisites in genuine topological order, without
// claiming a match win or bypassing the real trace/landing interactions.
function prepare(g,node){
 const nodes=new Map(hospitalDependencyTasks(g.hospital).map(n=>[n.id,n])),done=new Set();
 function visit(id){if(done.has(id))return;const n=nodes.get(id);for(const r of n.requires)visit(r);g.hospital.log.push([n.chapter,n.index]);done.add(id);}
 for(const id of node.requires)visit(id);
 if(done.has("hospital:chapter:2:0"))g.installed=2;
 for(let i=0;i<2;i++)if(done.has("hospital:chapter:1:"+i))g.fuses[i].taken=true;
}
test("hospital Trace supports real legal stations on each of four floors, private markers and actual public warning/landing",()=>{
 for(const floor of levels){
  const g=round(),h=g.ghost;
  const n=hospitalDependencyTasks(g.hospital).find(n=>n.task.floor===floor&&n.task.kind!=="panel");assert(n);
  prepare(g,n);
  assert(!hospitalCaseComplete(g.hospital));
  const spec=hospitalQuestSpecs(g).find(q=>q.id===n.id);assert.equal(spec.status,"open",n.id);
  start(g,h);
  const rows=traceTargets(g,h);assert(rows.every(q=>!q.id.startsWith("hospital:route:")));
  const row=rows.find(q=>q.id===spec.id);assert(row,JSON.stringify({floor,spec,rows}));
  assert.equal(row.y,elevation(floor)+TRACE.markerY);
  const owner=stateFor(g,h.slot),guest=stateFor(g,0),partner=stateFor(g,9);
  assert.deepEqual(owner.ghost.traceStations,rows);assert.equal(guest.ghost.traceStations,undefined);assert.equal(partner.partner.traceStations,undefined);
  const ch=release(g,h,row);assert(ch,JSON.stringify({floor,row}));
  assert.equal(ch.floor,floor);assert.equal(ch.remaining,1.5);assert(hospitalClear(ch.x,ch.z,floor,g));
  for(const id of [0,1,8,9])assert.deepEqual(stateFor(g,id).traceWarnings,traceWarnings(g));
  for(let i=0;i<59;i++)tick(g,h,{forward:1,attack:true,skill:true});assert(h.traceChannel);
  tick(g,h);assert(!h.traceChannel);assert.equal(h.traceArrivalSeq,1);assert.equal(h.floor,floor);assert.equal(h.x,ch.x);assert.equal(h.z,ch.z);assert(hospitalClear(h.x,h.z,floor,g));assert(!traceWarnings(g).length);
 }
});
test("hospital retains existing Blackout room warp after spawn lock but cannot bypass trace hold/channel, sanitize remote queue",()=>{
 const g=round(),h=g.partner,r=hospitalPlans[13].rooms[0],cmd="warp:"+r.code;
 h.skillLock=30;assert(!hospitalWarp(g,h,cmd));h.skillLock=0;
 start(g,h);assert(!hospitalWarp(g,h,cmd));
 const row=traceTargets(g,h)[0];assert(release(g,h,row));assert(!hospitalWarp(g,h,cmd));
 const raw={...idle,trace:[{action:"start",token:2,life:0},{action:"release",token:2,life:0,id:"hospital:chapter:0:0"}]};
 assert.deepEqual(sanitizeRemoteInput(raw).trace,raw.trace);
 assert(!sanitizeRemoteInput({...idle,trace:{action:"release",token:2,life:0,id:"x",x:3}}).trace);
 assert(!sanitizeRemoteInput({...idle,trace:[...raw.trace,raw.trace[0]]}).trace);
});
