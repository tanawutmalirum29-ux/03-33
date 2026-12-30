import test from "node:test";
import assert from "node:assert/strict";
import { newGame } from "../src/game.js";
import { playerAim,thirdPersonCamera } from "../src/player-camera.js";
import { spectatorClear } from "../src/spectator.js";
import { height,point,stairs,sideOf } from "../src/stairs.js";
import { cctvDoor } from "../src/power.js";
import { sight } from "../src/floor.js";

test("first/third controls aim in exactly the same direction; aim point stays on actor ray",()=>{
 const game=newGame([0,1],{ghostSlot:1});
 for(const actor of [game.players[0],game.ghost]){
  Object.assign(actor,{x:0,z:-9,floor:3});
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const pitch of [-1.24,-.4,0,.4,1.24]){
   const a=playerAim(actor,yaw,pitch),c=thirdPersonCamera(game,actor,yaw,pitch);
   assert.deepEqual(a.direction,c.direction);assert.deepEqual(a.eye,c.eye);
   assert(Math.abs(Math.hypot(...Object.values(a.direction))-1)<1e-8);
   for(const k of ["x","y","z"])assert(Math.abs(c.aim[k]-c.eye[k]-6*c.direction[k])<1e-8);
  }
 }
});
test("third-person swept boom never leaves usable map, closed CCTV, stairs, ceilings, wall corners",()=>{
 const game=newGame([0,1]);
 const targets=[{x:0,z:-9,floor:3},{x:1.45,z:-7,floor:3},{x:-6.65,z:-3.1,floor:3},
 {x:15.55,z:4.5,floor:2},{x:15.63,z:cctvDoor.z,floor:2},{x:7.1,z:-21.5,floor:3},
 ...[2,3].flatMap(floor=>[.4,2,3.25].map(d=>({...point(stairs[0],sideOf(floor),d),floor})))];
 let fallback=0,third=0;
 for(const actor of targets)for(let yaw=0;yaw<Math.PI*2;yaw+=Math.PI/12)for(const pitch of [-1.24,-.6,0,.5,1.24]){
  const cam=thirdPersonCamera(game,actor,yaw,pitch);
  assert(Number.isFinite(cam.position.x+cam.position.y+cam.position.z));
  assert(Math.abs(cam.eye.y-height(actor)-1.57)<1e-8);
  if(!cam.third){fallback++;assert.deepEqual(cam.position,cam.eye);continue;}
  third++;assert(cam.distance>=.95);assert(spectatorClear(game,cam.position,actor.floor));
  for(let d=.05;d<=cam.distance+1e-9;d+=.05){
   const t=d/cam.distance,at=Object.fromEntries(["x","y","z"].map(k=>[k,cam.eye[k]+(cam.position[k]-cam.eye[k])*t]));
   assert(spectatorClear(game,at,actor.floor),"swept player eye boom crossed solid");
  }
 }
 assert.equal(fallback,0,"a wall must not switch to first person");assert(third>0);
 const actor={x:0,z:-9,floor:3},cam=thirdPersonCamera(game,actor,0,0);
 assert(cam.third&&cam.position.x>actor.x&&cam.position.z>actor.z&&sight(actor,cam.position));
 for(const override of [{hidden:301},{camera:0},{eliminated:true}])assert(!thirdPersonCamera(game,{...actor,...override},0,0).third);
});

test("third-person controls rotate movement vector independently of the camera and keep idle body yaw",async()=>{
 const {movementControls,independentThirdPersonCamera,actorAimAngles,FREE_ORBIT}=await import("../src/player-camera.js");
 const game=newGame([0,1],{ghostSlot:1});
 const equal=(a,b)=>assert(Math.abs(a-b)<1e-8);
 for(const actor of [game.players[0],game.ghost]){
  Object.assign(actor,{x:0,z:-9,floor:3,yaw:actor.type?Math.PI:0,pitch:.2});
  for(const mode of [3,FREE_ORBIT])for(const viewYaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const view={perspective:mode,yaw:viewYaw,pitch:-.4};
   for(const axes of [{forward:1,right:0},{forward:0,right:1},{forward:-1,right:0},{forward:.3,right:-.4},{forward:1,right:1}]){
    const m=movementControls(view,actor,axes,true);
    assert.equal(m.right,0);const n=Math.max(1,Math.hypot(axes.forward,axes.right));
    equal(-Math.sin(m.yaw)*m.forward,(-Math.sin(viewYaw)*axes.forward+Math.cos(viewYaw)*axes.right)/n);
    equal(-Math.cos(m.yaw)*m.forward,(-Math.cos(viewYaw)*axes.forward-Math.sin(viewYaw)*axes.right)/n);
   }
   const idle=movementControls(view,actor,{forward:0,right:0},false);
   assert.deepEqual({yaw:idle.yaw,pitch:idle.pitch},actorAimAngles(actor));
   assert.equal(view.yaw,viewYaw);
   const shoulder=thirdPersonCamera(game,actor,viewYaw,view.pitch),separate=independentThirdPersonCamera(game,actor,viewYaw,view.pitch);
   assert.deepEqual(separate.position,shoulder.position);assert.deepEqual(separate.framing,shoulder.framing);
   assert.deepEqual(separate.direction,playerAim(actor,actorAimAngles(actor).yaw,.2).direction);
   const special=movementControls(view,actor,{forward:0,right:1},true,true);
   assert.equal(special.yaw,viewYaw);assert.equal(special.right,1);
  }
 }
});

test("host receives camera-relative right/back movement with actual facing for both roles on both maps",async()=>{
 const {movementControls}=await import("../src/player-camera.js");
 const {step}=await import("../src/game.js");
 const {clear}=await import("../src/floor.js");
 for(const map of ["dorm","hospital"])for(const hunter of [false,true]){
  const game=newGame([0,8],{map,dormV2:true,mapScope:"full",ghostSlot:8,spawnRandom:()=>.5});
  const h=game.ghost,p=game.players[0],actor=hunter?h:p,other=hunter?p:h;
  const at=map==="dorm"?{x:0,z:-8,floor:1}:{x:-6,z:0,floor:11};
  Object.assign(actor,at,{yaw:hunter?Math.PI:0,pitch:0,shield:0,active:true,wakeRemaining:0,delay:0,skillLock:0});
  Object.assign(other,{floor:at.floor+1,active:false,wakeRemaining:100});
  assert(clear(at.x,at.z,at.floor,true,true,game)&&clear(at.x+.3,at.z,at.floor,true,true,game));
  const id=hunter?8:0,view={perspective:3,yaw:0,pitch:.4};
  const motion=movementControls(view,actor,{forward:0,right:1},true);
  step(game,{[id]:{...motion,viewMode:3,viewYaw:view.yaw,viewPitch:view.pitch}},.025);
  assert(actor.x>at.x&&Math.abs(actor.z-at.z)<1e-6,map+":"+hunter);
  assert(Math.abs(Math.sin(actor.yaw-(hunter?Math.PI:0))+1)<1e-6);
  const before={x:actor.x,z:actor.z,yaw:actor.yaw};view.yaw=Math.PI;
  const idle=movementControls(view,actor,{forward:0,right:0},false);
  step(game,{[id]:{...idle,viewMode:3,viewYaw:view.yaw,viewPitch:view.pitch}},.025);
  assert.deepEqual({x:actor.x,z:actor.z,yaw:actor.yaw},before);
 }
});
