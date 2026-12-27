import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {hospitalQuestSpecs,hospitalDependencyTasks,hospitalCaseComplete,hospitalWarp} from "../src/hospital.js";
import {levels,hospitalClear,hospitalPlans,elevation} from "../src/hospital-plan.js";
import {traceTargets,traceAimTarget,traceWarnings,TRACE} from "../src/trace-perk.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {height} from "../src/stairs.js";
import {walkStair} from "./hospital-stairs-walk-fixture.js";
import {traceLanding,traceStationLanding,tickTrace,botTrace} from "../src/trace-perk.js";
import {mergeTraceCommands,traceBlockReason} from "../src/trace-state.js";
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
  const rows=traceTargets(g,h);assert(rows.every(q=>q.id.startsWith("hospital:station:")));
  const row=rows.find(q=>q.floor===spec.floor&&q.x===spec.x&&q.z===spec.z);assert(row,JSON.stringify({floor,spec,rows}));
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
 const row=traceTargets(g,h).find(r=>traceStationLanding(g,r.id)&&(()=>{const a=aim(h,r);return traceAimTarget(g,h,a.yaw,a.pitch)?.id===r.id})());assert(release(g,h,row));assert(!hospitalWarp(g,h,cmd));
 const raw={...idle,trace:[{action:"start",token:2,life:0},{action:"release",token:2,life:0,id:"hospital:chapter:0:0"}]};
 assert.deepEqual(sanitizeRemoteInput(raw).trace,raw.trace);
 assert(!sanitizeRemoteInput({...idle,trace:{action:"release",token:2,life:0,id:"x",x:3}}).trace);
 assert(!sanitizeRemoteInput({...idle,trace:Array(9).fill(raw.trace[0])}).trace);
});

test("all five eligible hunters hold aim, run, strafe, climb and descend native U stairs on hospital",()=>{
 for(const type of ["warden","doll","blackout","cursedDoll","shadow"]){
  const g=round(),h=g.ghost;h.type=type;
  const port=hospitalPlans[11].ports.find(p=>p.kind==="stairs"&&p.to===12);Object.assign(h,{x:port.x,z:port.z,floor:11});
  start(g,h);walkStair(g,h,h.slot,port);assert(h.traceAiming&&h.floor===12,type);
  const back=hospitalPlans[12].ports.find(p=>p.kind==="stairs"&&p.to===11&&p.core.id===port.core.id);Object.assign(h,{x:back.x,z:back.z,floor:12});walkStair(g,h,h.slot,back);assert(h.traceAiming&&h.floor===11,type);
  assert.equal(h.perkRecharge||0,0);
 }
});
test("hospital completed objective and occupied stand still land on original floor, native clear fallback",()=>{
 const g=round(),h=g.ghost,n=hospitalDependencyTasks(g.hospital).find(n=>n.task.floor===11&&n.task.kind!=="panel");prepare(g,n);start(g,h);const q=traceTargets(g,h).find(q=>q.floor===n.task.floor&&q.x===n.task.x&&q.z===n.task.z);assert(q);const ch=release(g,h,q);assert(ch);
 g.hospital.log.push([n.chapter,n.index]);Object.assign(g.players[0],{x:ch.x,z:ch.z,floor:ch.floor});const expected=traceLanding(g,h,ch);assert(expected);for(let i=0;i<60;i++)tick(g,h);assert(h.traceArrivalSeq===1&&h.floor===ch.floor);assert(hospitalClear(h.x,h.z,h.floor,g));assert(Math.hypot(h.x-ch.x,h.z-ch.z)>=.85-1e-8&&Math.hypot(h.x-ch.x,h.z-ch.z)<=2);assert.equal(h.perkRecharge,150);
});
test("coalesced delayed release preserves camera angles with no coordinate injection and deduplicates token",()=>{
 const g=round(),h=g.ghost,q=traceTargets(g,{...h,traceAiming:true}).find(q=>traceStationLanding(g,q.id)&&Math.abs(aim(h,q).pitch)<1.24&&(()=>{const a=aim(h,q);return traceAimTarget(g,{...h,traceAiming:true},a.yaw,a.pitch)?.id===q.id})());assert(q);const a=aim(h,q),start={action:"start",token:1,life:0},release={action:"release",token:1,life:0,...a};
 const pending=mergeTraceCommands([start],[start,release],[release]);assert.equal(pending.length,2);
 tick(g,h,{yaw:a.yaw+Math.PI,pitch:a.pitch,trace:pending});assert(h.traceChannel);assert.equal(h.traceChannel.id,q.id);
 assert(!sanitizeRemoteInput({...idle,trace:{...release,floor:11}}).trace);assert(!sanitizeRemoteInput({...idle,trace:{...release,pitch:99}}).trace);
});
test("bot Trace uses a real heard station, no limit, warning and arrival cooldown; no unsafe position",()=>{
 const g=round(),h=g.ghost;h.slot=null;const row=traceTargets(g,{...h,traceAiming:true}).find(q=>traceStationLanding(g,q.id)&&(q.floor!==h.floor||Math.hypot(q.x-h.x,q.z-h.z)>=8));assert(row);h.trail={x:row.x,z:row.z,floor:row.floor,ttl:8};assert(botTrace(g,h,false));assert.equal(h.perkRecharge||0,0);assert(h.traceChannel);tickTrace(g,h,1.5);assert(h.traceArrivalSeq===1);assert.equal(h.perkRecharge,150);
 for(const [field,value,why] of [["stun",1,"stunned"],["frozen",true,"frozen"],["delay",1,"recovering"]]){const q={...h,perkRecharge:0,[field]:value};assert.equal(traceBlockReason(q),why);}
});

test("hospital marker catalogue reveals neither completed objectives nor secret randomized alternatives or roster",()=>{
 const g=round(),h=g.ghost;start(g,h);const before=traceTargets(g,h);const q=before.find(q=>q.title==="โถงประชาสัมพันธ์");assert(q);g.hospital.log.push([0,0]);g.hospital.fuseRooms=[14,11];g.hospital.routeSearchRooms=[-1,-1,-1,-1];g.installed=2;assert.deepEqual(traceTargets(g,h),before);assert(before.every(q=>!('status' in q)&&!('optional' in q)&&!('chapter' in q)));assert(release(g,h,q));for(let i=0;i<60;i++)tick(g,h);assert.equal(h.traceArrivalSeq,1);
 const other=newGame([0,8],{map:"hospital",ghostSlot:8,ghostPerk:"trace"});assert.deepEqual(traceTargets(other,{...other.ghost,traceAiming:true}),before);
});
