import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { newGame,step,stateFor } from "../src/game.js";
import { activate, jobs } from "../src/abilities.js";
import { NOVICE_FIELD,castNoviceField,noviceUsesLeft,noviceSlow,applyNoviceField,tickNoviceZones,noviceBotReady } from "../src/novice-field.js";
import { tickDash, startDash } from "../src/ghost-powers.js";
import { skillPresentation } from "../src/skill-ui.js";
import { noviceFieldGeometry } from "../src/novice-field-visual.js";
import { makeHuman,poseHuman } from "../src/human-models.js";
const EPS=1e-7,near=(a,b)=>assert.ok(Math.abs(a-b)<EPS,a+" != "+b);
const input=(extra={})=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use:false,skill:false,ward:false,drop:false,...extra});
function setup(dual=false,classic=false,bot=false){
 const g=newGame(classic?[0,1]:dual?[0,1,2]:[0,1],{dormV2:!classic,ghostSlot:bot?null:1,secondGhost:dual?{slot:2,type:"doll"}:null,careers:{0:"novice"}});
 const p=g.players[0],x=classic?0:-24,z=classic?-9:-20,floor=classic?3:1;
 Object.assign(p,{x,z,floor,hidden:0,recharge:0});
 Object.assign(g.ghost,{x,z:z+3,floor,active:true,skillLock:0,delay:0,wakeRemaining:0,hearts:4,stun:0});
 if(g.partner)Object.assign(g.partner,{x,z:z+4,floor,active:true,skillLock:0,delay:0,wakeRemaining:0,hearts:4,stun:0});
 return {g,p,h:g.ghost};
}
test("novice is playable, fixed 5m field lasts 8s, uses/cooldown scale by round-start ghost count",()=>{
 for(const dual of [false,true]){
  const {g,p,h}=setup(dual);
  assert.equal(p.job,"novice");assert.equal(jobs.novice.skill,"วงศักดิ์สิทธิ์");assert.equal(noviceUsesLeft(p),dual?5:3);
  const original={x:p.x,z:p.z,floor:p.floor};
  activate(g,p);assert.equal(g.noviceZones.length,1);
  let z=g.noviceZones[0];assert.deepEqual({x:z.x,z:z.z,floor:z.floor},original);assert.equal(z.remaining,8);
  assert.equal(p.recharge,30);assert.equal(p.power,8);assert.equal(noviceUsesLeft(p),dual?4:2);
  p.x-=2;assert.equal(z.x,original.x);assert.equal(skillPresentation(p).remaining,dual?4:2);
  activate(g,p);assert.equal(g.noviceZones.length,1);
  tickNoviceZones(g,7.99);assert.equal(g.noviceZones.length,1);tickNoviceZones(g,.01);assert.equal(g.noviceZones.length,0);
  assert.equal(noviceSlow(g,h),1);
 }
});
test("each hunter loses 1.5 once per field, re-entry slows again, overlap slow doesn't multiply, death isn't victory",()=>{
 const {g,p,h}=setup(true),other=g.partner;
 activate(g,p);
 assert.equal(noviceSlow(g,h),.7);assert.equal(noviceSlow(g,other),.7);
 assert.equal(applyNoviceField(g,h),true);assert.equal(applyNoviceField(g,other),true);
 assert.equal(h.hearts,2.5);assert.equal(other.hearts,2.5);
 const at=h.z;h.z=p.z+6;assert.equal(noviceSlow(g,h),1);assert.equal(applyNoviceField(g,h),false);
 h.z=at;assert.equal(noviceSlow(g,h),.7);assert.equal(applyNoviceField(g,h),false);
 p.recharge=0;activate(g,p);assert.equal(noviceSlow(g,h),.7);
 applyNoviceField(g,h);assert.equal(h.hearts,1);
 p.recharge=0;activate(g,p);applyNoviceField(g,h);assert.equal(h.hearts,0);assert.equal(h.respawnRemaining,10);assert.equal(g.result,"");assert.equal(noviceSlow(g,h),1);
 h.active=true;h.hearts=4;h.respawnSeq++;assert.equal(applyNoviceField(g,h),false);assert.equal(h.hearts,4);
 const snap=stateFor(g,2);assert.equal(snap.noviceZones.length,3);assert.ok(snap.noviceZones.every(z=>!("hit" in z)&&!("owner" in z)));assert.equal(snap.noviceSeq,undefined);
});
test("same floor and unobstructed sight; cooldown and charge restrictions reject hidden, exhausted or downed caster",()=>{
 const {g,p,h}=setup();activate(g,p);
 h.floor=2;assert.equal(noviceSlow(g,h),1);assert.equal(applyNoviceField(g,h),false);
 h.floor=1;h.x=-22;h.z=-15.5; // across west / north exterior solid wall
 Object.assign(g.noviceZones[0],{x:-24,z:-15.5});
 assert.equal(noviceSlow(g,h),1);assert.equal(applyNoviceField(g,h),false);
 p.recharge=0;p.hidden=301;activate(g,p);assert.equal(p.noviceUses,1);
 p.hidden=0;p.downed={remaining:3};activate(g,p);assert.equal(p.noviceUses,1);
 delete p.downed;p.noviceUses=p.noviceCharges;activate(g,p);assert.equal(g.noviceZones.length,1);
});
test("actual host input slows controlled run, crouch, and dash by 30%; entry damages immediately",()=>{
 for(const classic of [false,true])for(const mode of ["walk","run","crouch"]){
  const {g,p,h}=setup(false,classic);
  // Keep the ghost moving away with no possible attack: compare matching
  // base and field simulation using the real authoritative step.
  const base=JSON.parse(JSON.stringify(g)),baseH=base.ghost;
  activate(g,p);
  const a=h.z,b=baseH.z;
  const move=input({yaw:Math.PI,forward:1,run:mode==="run",crouch:mode==="crouch"});
  step(g,{1:{...move}},.025);step(base,{1:{...move}},.025);
  const slow=Math.abs(h.z-a),normal=Math.abs(baseH.z-b);
  assert.ok(normal>0);near(slow/normal,.7);
  assert.equal(h.hearts,2.5);
 }
 const {g,p,h}=setup();const normal=JSON.parse(JSON.stringify(g));
 activate(g,p);h.yaw=normal.ghost.yaw=0;
 startDash(h);startDash(normal.ghost);
 h.dash.phase=normal.ghost.dash.phase="travel";
 const z=h.z,old=normal.ghost.z;
 tickDash(g,.025,()=>false,{scale:h=>noviceSlow(g,h),afterStep:h=>applyNoviceField(g,h)});tickDash(normal,.025);
 near((h.z-z)/(normal.ghost.z-old),.7);assert.equal(h.hearts,2.5);
});
test("novice bot sees danger and uses skill; rejects cloaked/hidden targets",()=>{
 const {g,p,h}=setup();assert.ok(noviceBotReady(g,p));
 h.type="blackout";h.power=1;assert.equal(noviceBotReady(g,p),false);
});
test("all robe rig pieces finite through idle, walk, run, blessing, crouch and downed animations; field geometry bounded",()=>{
 const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()},o=makeHuman(mats,"novice");
 const r=o.userData.rig;assert.equal(r.job,"novice");assert.ok(r.hem&&r.spine&&r.head&&r.limbs.length===2);
 for(const state of [{},{moving:2.9,motionZ:2.9},{moving:4.7,running:true,motionZ:4.7},{action:"skill",actionProgress:.5,skill:true},{crouch:true,moving:1},{downed:true}]){
  for(let i=0;i<12;i++)poseHuman(o,state,1/60,i/60);
  o.updateMatrixWorld(true);let count=0;o.traverse(part=>{if(part.isMesh){count++;assert.ok(part.geometry.attributes.position.array.every(Number.isFinite));}});
  assert.ok(count>15&&count<40);
 }
 const {g,p}=setup();activate(g,p);const geo=noviceFieldGeometry(g,g.noviceZones[0]);
 assert.ok(geo.attributes.position.array.every(Number.isFinite));
 assert.equal(geo.attributes.position.count,325);
 for(let i=0;i<geo.attributes.position.count;i++)assert.ok(Math.hypot(geo.attributes.position.getX(i)-p.x,geo.attributes.position.getZ(i)-p.z)<=5.00001);
 geo.dispose();
});

test("eight real-role novices cast concurrently; two hunters die only once and guest frames omit hit ledger",()=>{
 const slots=Array.from({length:10},(_,i)=>i);
 const g=newGame(slots,{dormV2:true,ghostSlot:8,secondGhost:{slot:9,type:"doll"},careers:Object.fromEntries(slots.slice(0,8).map(i=>[i,"novice"]))});
 for(const p of Object.values(g.players))Object.assign(p,{x:-24,z:-20,floor:1,hidden:0,recharge:0});
 for(const h of [g.ghost,g.partner])Object.assign(h,{x:-24,z:-17,floor:1,hearts:4,active:true,wakeRemaining:0,delay:0});
 const commands=Object.fromEntries(slots.map(i=>[i,input({skill:i<8})]));
 step(g,commands,.025);
 assert.equal(g.noviceZones.length,8);
 for(const p of Object.values(g.players))assert.equal(noviceUsesLeft(p),4);
 for(const h of [g.ghost,g.partner]){assert.equal(h.hearts,0);assert.equal(h.deathSeq,1);assert.equal(h.respawnRemaining,10);assert.equal(h.motion,0);}
 for(const i of slots){const snap=stateFor(g,i);assert.equal(snap.noviceZones.length,8);assert.ok(snap.noviceZones.every(z=>!("hit" in z)&&!("owner" in z)));}
 assert.equal(g.result,"");
 step(g,commands,.025);
 assert.equal(g.ghost.deathSeq,1);assert.equal(g.partner.deathSeq,1);assert.equal(g.noviceZones.length,8);
});
