import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,stateFor} from "../src/game.js";
import {heartbeatBpm,heartbeatTarget,heartbeatProximityTarget,tickHeartbeat} from "../src/heartbeat.js";
import {distance,clear,sight} from "../src/floor.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
import {updateHeartGlow,createOwnHeartAura} from "../src/body-cues.js";
const frames=(g,n=120)=>{for(let i=0;i<n;i++)tickHeartbeat(g,.025);};
const packet=()=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false});
function world(map){
 const g=newGame([0,1,8,9],{map,dormV2:map==="dorm",ghostSlot:8,secondGhost:{slot:9,type:"doll",perk:"fear"},ghostType:"blackout",ghostPerk:"silent"});
 const p=g.players[0],q=g.players[1],h=g.ghost,k=g.partner;
 // Search a legal same-floor visible position at 5-9m in the actual map.
 if(map==="hospital")Object.assign(p,{x:0,z:38,floor:11});
 let point;
 for(let r=5;r<=9&&!point;r+=.25)for(let n=0;n<48;n++){
  const a=n*Math.PI/24,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;
  const v={x,z,floor:p.floor,...(g.dorm?{v2:true}:{})};
  if(clear(x,z,p.floor,true,true,g)&&sight(p,v,g)){point=v;break;}
 }
 assert(point,map+" actual visible proximity fixture");
 Object.assign(q,{x:p.x,z:p.z,floor:p.floor});
 for(const ghost of [h,k])Object.assign(ghost,{...point,active:false,wakeRemaining:999,hearts:4,power:0,delay:0});
 return {g,p,q,h,k,point};
}
function roundtrip(g,slot){
 const raw={type:"frame",game:stateFor(g,slot)},tx=new HospitalFrameSender(7),rx=new HospitalFrameReceiver(7);
 const prepared=tx.prepare(JSON.stringify(raw),100);assert(prepared);tx.commit(prepared,100);return rx.receive(prepared.packet).message.game;
}
for(const map of ["dorm","hospital"]){
 test(map+": low sanity remains audible but never adds red; real nearby hunter does at full sanity",()=>{
  const {g,p,q,h}=world(map);
  g.teamSanity[0]=0;frames(g);
  assert.equal(p.heartbeat,1);assert.equal(heartbeatBpm(p.heartbeat),180);assert.equal(p.heartbeatProximity,undefined);
  assert.equal(heartbeatTarget(g,p),1);assert.equal(heartbeatProximityTarget(g,p),0);
  assert.equal(stateFor(g,0).players[0].heartbeatProximity,undefined);
  h.active=true;h.wakeRemaining=0;h.delay=100;
  g.teamSanity[0]=100;
  step(g,{0:packet(),1:packet()},.025); // actual host step entry
  const proximity=p.heartbeatProximity;
  assert(proximity>0&&proximity<1);assert(Number.isInteger(proximity*64));
  assert.equal(stateFor(g,0).players[0].heartbeatProximity,proximity);
  assert.equal(stateFor(g,1).players[0].heartbeatProximity,proximity);
  assert.equal(roundtrip(g,0).players[0].heartbeatProximity,proximity);
  assert.equal(roundtrip(g,1).players[0].heartbeatProximity,proximity);
  // Sanity may change audio, but cannot brighten the actual glow.
  g.teamSanity[0]=0;frames(g);
  assert.equal(p.heartbeat,1);assert.equal(p.heartbeatProximity,proximity);
  q.floor=p.floor+1;assert.equal(stateFor(g,1).players[0].heartbeatProximity,undefined);
  assert.equal(roundtrip(g,1).players[0].heartbeatProximity,undefined);
 });
 test(map+": cloak, other floor, out of range and death clear red in one host tick while audio may remain high",()=>{
  const {g,p,h,k,point}=world(map);g.teamSanity[0]=20;
  Object.assign(h,{active:true,wakeRemaining:0});frames(g);assert(p.heartbeatProximity>0);
  h.power=6;tickHeartbeat(g,.025);assert.equal(p.heartbeatProximity,undefined);assert(p.heartbeat>0);
  Object.assign(k,{active:true,wakeRemaining:0});tickHeartbeat(g,.025);assert(p.heartbeatProximity>0);
  k.floor=p.floor+1;tickHeartbeat(g,.025);assert.equal(p.heartbeatProximity,undefined);
  h.power=0;tickHeartbeat(g,.025);assert(p.heartbeatProximity>0);
  h.x=p.x+HEART_RANGE;h.z=p.z;tickHeartbeat(g,.025);assert.equal(p.heartbeatProximity,undefined);
  Object.assign(h,point);tickHeartbeat(g,.025);assert(p.heartbeatProximity>0);
  h.hearts=0;tickHeartbeat(g,.025);assert.equal(p.heartbeatProximity,undefined);
  h.hearts=4;tickHeartbeat(g,.025);assert(p.heartbeatProximity>0);
  p.eliminated=true;tickHeartbeat(g,.025);assert.equal(p.heartbeatProximity,undefined);assert.equal(p.heartbeat,undefined);
 });
}
const HEART_RANGE=15;
test("actual red chest shader and own aura ignore sanity-only audio presentation, reuse its phase without amplitude",()=>{
 const scene=new T.Scene(),obj=new T.Group(),spine=new T.Group();
 obj.add(spine);scene.add(obj);obj.userData.rig={spine};obj.userData.heartGlow=new T.Vector4(.06,.32,.14,0);
 const aura=createOwnHeartAura(scene);
 const audio={heartbeat:1,heartbeatPhase:.032};
 const loud={intensity:1,phase:.032};
 updateHeartGlow(obj,audio,.025,true,loud);aura.update(obj,audio,true,loud);
 assert.equal(obj.userData.heartGlow.w,0);assert.equal(aura.sprite.visible,false);
 const near={...audio,heartbeatProximity:.25};
 updateHeartGlow(obj,near,.025,true,loud);aura.update(obj,near,true,loud);
 assert(Math.abs(obj.userData.heartGlow.w-.25)<1e-8);assert(aura.sprite.visible);const alpha=aura.sprite.material.opacity;
 updateHeartGlow(obj,near,.025,true,{intensity:.5,phase:.032});aura.update(obj,near,true,{intensity:.5,phase:.032});
 assert(Math.abs(obj.userData.heartGlow.w-.25)<1e-8);assert.equal(aura.sprite.material.opacity,alpha);
 // No stale audio interpolation can resurrect the visual after cloak.
 updateHeartGlow(obj,audio,.025,true,loud);aura.update(obj,audio,true,loud);
 assert.equal(obj.userData.heartGlow.w,0);assert.equal(aura.sprite.visible,false);
});
