import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {romanReady,romanUsesLeft,romanWallPreview,placeRomanWall,nearestVault,beginVault,tickVault,nearestBreak,romanBreakRemaining,beginRomanBreak,tickRomanBreak,tickRomanWalls,ROMAN_WALL} from "../src/roman-wall.js";
import {wallProjection,romanWallBlocked,vaultLift} from "../src/roman-wall-geometry.js";
import {clear,sight} from "../src/floor.js";
import {dormClear} from "../src/dorm-path.js";
import {hospitalClear} from "../src/hospital-plan.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {attackYaw} from "../src/ghost-combat.js";
import {actionAt} from "../src/story.js";
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use:false,attack:false,skill:false};
const move=(p,x,z,floor,yaw=0)=>Object.assign(p,{x,z,floor,yaw});
function fixture(map){
 const g=newGame([0,1,2],{map,dormV2:map==="dorm",careers:{0:"roman",1:"runner"},ghostSlot:2,rescuePilot:true});
 const p=g.players[0],b=g.players[1],h=g.ghost;
 const a=map==="dorm"?{x:-14,z:-10,yaw:Math.PI/2,floor:1}:{x:-14,z:-14,yaw:0,floor:11};
 // Explicit floor: the verified wall lane is on the ground floor, not
 // an arbitrary randomized round spawn.
 move(p,a.x,a.z,a.floor,a.yaw);
 move(b,999,999,p.floor);move(h,999,999,p.floor);Object.assign(h,{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,hearts:4});
 const preview=romanWallPreview(g,p,p.yaw);assert(preview,map);
 return {g,p,b,h,preview,a};
}
function near(g,w,side=1){
 const q=wallProjection(w,w.ax,w.az);
 for(let t=.4;t<q.length-.35;t+=.1){
   const x=w.ax+q.ux*t,z=w.az+q.uz*t,ax=x+q.nx*.68*side,az=z+q.nz*.68*side,bx=x-q.nx*.68*side,bz=z-q.nz*.68*side;
   if(clear(ax,az,w.floor,true,true,g)&&clear(bx,bz,w.floor,true,true,g))return {x:ax,z:az,floor:w.floor,yaw:Math.atan2(ax-bx,az-bz),ghostYaw:Math.atan2(bx-ax,bz-az),other:{x:bx,z:bz,floor:w.floor}};
 }
 throw Error("no crossing lane");
}
function ticks(g,sec,inputs={}){
 for(let t=0;t<sec-1e-8;t+=.025)step(g,Object.fromEntries(Object.entries(inputs).map(([id,v])=>[id,{...idle,...v}])),Math.min(.025,sec-t));
}
for(const map of ["dorm","hospital"]){
 test(map+": aim preview is non-mutating, actual placement uses exact geometry and blocks ordinary movement on same floor",()=>{
  const {g,p,preview}=fixture(map);
  assert.equal(romanUsesLeft(p),3);assert(!g.romanWalls);assert.equal(p.recharge,0);
  step(g,{0:{...idle,yaw:p.yaw,skill:true}},.025);assert(!g.romanWalls);
  step(g,{0:{...idle,yaw:p.yaw,use:"roman:place"}},.025);
  assert.equal(g.romanWalls.length,1);const w=g.romanWalls[0];
  for(const k of ["ax","az","bx","bz","floor"])assert.equal(w[k],preview[k]);
  assert.equal(p.recharge,75);assert.equal(romanUsesLeft(p),2);assert(!placeRomanWall(g,p,p.yaw));
  const cx=(w.ax+w.bx)/2,cz=(w.az+w.bz)/2;
  assert(romanWallBlocked(g,cx,cz,w.floor));assert(!romanWallBlocked(g,cx,cz,w.floor+1));
  assert(!clear(cx,cz,w.floor,true,true,g));
  assert(!(map==="dorm"?dormClear(g,cx,cz,w.floor):hospitalClear(cx,cz,w.floor,g)));
  assert.equal(stateFor(g,2).romanWalls[0].id,w.id);
  const nearPoint=near(g,w);move(p,nearPoint.x,nearPoint.z,w.floor,nearPoint.yaw);
  ticks(g,.4,{0:{yaw:nearPoint.yaw,forward:1}});
  const q=wallProjection(w,p.x,p.z);assert(q.side*wallProjection(w,nearPoint.x,nearPoint.z).side>0,"normal movement did not pass wall");
 });
 test(map+": all human roles and hunters vault, human and hunter durations differ, breaking uses real clock",()=>{
  const {g,p,b,h}=fixture(map);assert(placeRomanWall(g,p,p.yaw));const w=g.romanWalls[0],a=near(g,w);
  for(const q of [p,b,h]){
   move(q,a.x,a.z,a.floor,q.job?a.yaw:a.ghostYaw);
   assert(nearestVault(g,q,q.yaw,w.id));assert(beginVault(g,q,w.id,q.yaw));
   const time=q.job?ROMAN_WALL.humanVault:ROMAN_WALL.hunterVault;
   assert.equal(q.vault.duration,time);tickVault(g,q,time/2);assert(vaultLift(q)>.7);
   tickVault(g,q,time/2);assert.equal(q.vault,undefined);assert(clear(q.x,q.z,q.floor,true,true,g));
   assert(wallProjection(w,q.x,q.z).side*wallProjection(w,a.x,a.z).side<0);
  }
  move(h,a.x,a.z,a.floor,a.ghostYaw);
  assert(!beginRomanBreak(g,h,w.id));tickRomanWalls(g,59.99);
  assert(romanBreakRemaining(stateFor(g,2),w)>0);assert(!beginRomanBreak(g,h,w.id));
  tickRomanWalls(g,.01);assert(romanBreakRemaining(stateFor(g,2),w)<1e-8);assert.equal(nearestBreak(g,h).id,w.id);
  assert(beginRomanBreak(g,h,w.id));tickRomanBreak(g,h,1,{...idle,forward:1});assert(!h.breakWall);assert.equal(g.romanWalls.length,1);
  assert(beginRomanBreak(g,h,w.id));tickRomanBreak(g,h,2.49,idle);assert.equal(g.romanWalls.length,1);tickRomanBreak(g,h,.01,idle);
  assert.equal(g.romanWalls.length,0);assert.equal(romanUsesLeft(p),2);
 });
 test(map+": a first real attack mid-vault causes an immediate rescue fall at a legal point",()=>{
  const {g,p,b,h}=fixture(map);assert(placeRomanWall(g,p,p.yaw));const w=g.romanWalls[0],a=near(g,w);
  move(p,a.x,a.z,a.floor,a.yaw);
  // The hunter starts on the opposite side, facing the vaulting human.
  move(h,a.other.x,a.other.z,a.floor,Math.atan2(p.x-a.other.x,p.z-a.other.z));
  move(b,999,999,a.floor);
  assert.equal(p.lives,2);assert(beginVault(g,p,w.id,p.yaw));
  const hYaw=attackYaw(h,p)-Math.PI;
  step(g,{0:{...idle,yaw:p.yaw},2:{...idle,yaw:hYaw,attack:true}},.025);
  ticks(g,.425,{0:{yaw:p.yaw},2:{yaw:hYaw}});
  assert(!p.vault);assert(p.downed,"ordinary attack must shock in-flight");assert.equal(p.impactCue.shock,true);assert.equal(h.catches,1);
  ticks(g,ROMAN_WALL.humanVault-.45,{0:{yaw:p.yaw},2:{yaw:hYaw}});
  assert(!p.vault);assert(p.downed);assert.equal(p.lives,1);assert.equal(h.catches,1);
  assert(Math.abs(wallProjection(w,p.x,p.z).side)>.23);
 });
 test(map+": Hope Extinguished vault hit is one immediate charged impact",async()=>{
  const {g,p,b,h}=fixture(map);
  h.perk="hopeExtinguished";
  if(g.dorm)g.dorm.done.push("report");
  else {const {completePrereqFixture}=await import("./hospital-case-fixture.js");completePrereqFixture(g.hospital,["hospital:chapter:9:0"]);}
  assert(placeRomanWall(g,p,p.yaw));const w=g.romanWalls[0],a=near(g,w);
  move(p,a.x,a.z,a.floor,a.yaw);
  move(h,a.other.x,a.other.z,a.floor,Math.atan2(p.x-a.other.x,p.z-a.other.z));
  move(b,999,999,a.floor);
  assert(beginVault(g,p,w.id,p.yaw));const hYaw=attackYaw(h,p)-Math.PI,secs=g.seconds;
  step(g,{0:{...idle,yaw:p.yaw},2:{...idle,yaw:hYaw,attack:true}},.025);
  ticks(g,.425,{0:{yaw:p.yaw},2:{yaw:hYaw}});
  assert(h.hopeExtinguished);assert(!p.vault);assert(p.downed);assert.equal(h.catches,1);
  ticks(g,ROMAN_WALL.humanVault-.45,{0:{yaw:p.yaw},2:{yaw:hYaw}});
  assert(!p.vault);assert(p.downed);assert.equal(p.lives,1);assert.equal(p.hits,0);assert.equal(p.downCount,1);assert.equal(h.catches,1);
  assert(Math.abs(secs-g.seconds-ROMAN_WALL.humanVault)<1e-6);
 });
}
test("only approved bounded intents are accepted; forged coordinates and non-Roman placement fail",()=>{
 for(const use of ["roman:place","vault:1","roman:break:1"])assert.equal(sanitizeRemoteInput({...idle,use}).use,use);
 for(const use of ["vault:-1","roman:break:0","vault:1:999","roman:place:0","vault:9999999"])assert.equal(sanitizeRemoteInput({...idle,use}).use,false);
 const {g,p,b}=fixture("dorm");assert(!placeRomanWall(g,b,0));p.romanUses=3;assert(!romanReady(g,p));assert(!placeRomanWall(g,p,p.yaw));assert(!g.romanWalls);
});

test("three placements total, exact cooldown, no charge spent on an occupied or invalid candidate",async()=>{
 const {tickPower}=await import("../src/abilities.js"),{g,p,b}=fixture("dorm");
 const preview=romanWallPreview(g,p,p.yaw),x=(preview.ax+preview.bx)/2,z=(preview.az+preview.bz)/2;
 move(b,x,z,preview.floor);
 assert(romanWallPreview(g,p,p.yaw),"preview does not reveal actor position");
 assert(!placeRomanWall(g,p,p.yaw));assert.equal(p.recharge,0);assert(!p.romanUses);
 move(b,999,999,p.floor);
 assert(placeRomanWall(g,p,p.yaw));assert.equal(p.recharge,75);
 tickPower(p,74.99);assert(!romanReady(g,p));tickPower(p,.01);assert(romanReady(g,p));
 for(let n=2;n<=3;n++){
  let found=false;
  outer:for(let x=-20;x<=20;x+=2)for(let z=-16;z<=16;z+=2)for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   move(p,x,z,p.floor,yaw);
   if(!clear(x,z,p.floor,true,true,g))continue;
   if(placeRomanWall(g,p,yaw)){found=true;break outer;}
  }
  assert(found,"legal additional span "+n);assert.equal(p.recharge,75);assert.equal(romanUsesLeft(p),3-n);tickPower(p,75);
 }
 assert.equal(g.romanWalls.length,3);tickRomanWalls(g,1000);assert.equal(g.romanWalls.length,3);assert(!romanReady(g,p));
});
test("compressed guest frames keep physical wall, clock, vault state and hide private placement result",async()=>{
 const {HospitalFrameSender,HospitalFrameReceiver}=await import("../src/frame-codec.js");
 const {g,p,h}=fixture("hospital");
 step(g,{0:{...idle,yaw:p.yaw,use:"roman:place"}},.025);const w=g.romanWalls[0];assert(w);assert(p.romanResult.ok);
 const a=near(g,w);move(p,a.x,a.z,a.floor,a.yaw);assert(beginVault(g,p,w.id,p.yaw));tickVault(g,p,.2);tickRomanWalls(g,12.5);
 move(h,a.other.x,a.other.z,a.floor,Math.atan2(p.x-a.other.x,p.z-a.other.z));h.active=true;
 for(const slot of [0,1,2]){
   const frame={type:"frame",game:stateFor(g,slot)},sender=new HospitalFrameSender(3),receiver=new HospitalFrameReceiver(3);
   const raw=JSON.stringify(frame),packet=sender.prepare(raw,0);assert(packet);sender.commit(packet,0);
   const baseline=receiver.receive(packet.packet);assert.deepEqual(baseline.message,JSON.parse(raw));assert(sender.ack(baseline.ack,3));
   const next=JSON.stringify({type:"frame",game:stateFor(g,slot)}),delta=sender.prepare(next,100);assert(delta);sender.commit(delta,100);assert.deepEqual(receiver.receive(delta.packet).message,JSON.parse(next));
   // the self-contained frame codec and baseline code should carry the
   // newly added logical fields unchanged. Existing codec roundtrip is also
   // covered by the full system suite.
   const {encodeHospitalFrame,decodeHospitalFrame}=await import("../src/frame-codec.js");
   const encoded=encodeHospitalFrame(JSON.stringify(frame));assert(encoded);
   const decoded=decodeHospitalFrame(encoded);assert.deepEqual(decoded,JSON.parse(JSON.stringify(frame)));
   assert.deepEqual(decoded.game.romanWalls,g.romanWalls);assert.equal(decoded.game.romanClock,g.romanClock);
   assert.equal(!!decoded.game.players[0]?.romanResult,slot===0);
 }
});
