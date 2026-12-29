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
