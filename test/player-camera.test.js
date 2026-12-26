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
 assert(fallback>0&&third>0);
 const actor={x:0,z:-9,floor:3},cam=thirdPersonCamera(game,actor,0,0);
 assert(cam.third&&cam.position.x>actor.x&&cam.position.z>actor.z&&sight(actor,cam.position));
 for(const override of [{hidden:301},{camera:0},{eliminated:true}])assert(!thirdPersonCamera(game,{...actor,...override},0,0).third);
});

test("free camera cycles separately, preserves native survivor and hunter aim when standing",async()=>{
 const {FREE_ORBIT,nextCameraMode,controlAim,actorAimAngles}=await import("../src/player-camera.js");
 assert.equal(nextCameraMode(3),1);assert.equal(nextCameraMode(1),FREE_ORBIT);assert.equal(nextCameraMode(FREE_ORBIT),3);
 for(const actor of [{job:"runner",yaw:.2,pitch:.3},{type:"warden",yaw:.2+Math.PI,pitch:.3}]){
  const view={perspective:FREE_ORBIT,yaw:4.3,pitch:-.9};
  assert(Math.abs(actorAimAngles(actor).yaw-.2)<1e-8);
  assert(Math.abs(controlAim(view,actor).yaw-.2)<1e-8);assert.equal(controlAim(view,actor).pitch,.3);
  assert.equal(controlAim(view,actor,true).yaw,4.3);assert.equal(controlAim(view,actor,true).pitch,.3);
  assert.deepEqual(controlAim({...view,perspective:3},actor),{yaw:4.3,pitch:-.9});
 }
});
test("free orbit never exits either map, never changes physical aim, retracts on every wall/stair angle",async()=>{
 const {freeOrbitCamera,orbitActorOccluded}=await import("../src/player-camera.js");
 for(const dormV2 of [false,true]){
  const g=newGame([0,1],{dormV2,ghostSlot:1});
  const rooms=dormV2?[{x:0,z:0,floor:1,v2:true},{x:1.2,z:13.1,floor:2,v2:true},{x:-11,z:1,floor:4,v2:true}]:[{x:0,z:-9,floor:3},{x:1.45,z:-7,floor:3},{x:-6.65,z:-3.1,floor:3},...([.4,2,3.25].map(d=>({...point(stairs[0],sideOf(2),d),floor:2})))];
  let full=0,compressed=0;
  for(const room of rooms)for(let i=0;i<72;i++)for(const pitch of [-1,-.25,0,.55]){
   const a={...room,job:"runner",yaw:.1,pitch:.22},yaw=i*Math.PI/36,c=freeOrbitCamera(g,a,yaw,pitch);
   assert.deepEqual(c.direction,playerAim(a,a.yaw,a.pitch).direction);
   if(!c.third){compressed++;assert.deepEqual(c.position,c.eye);continue;}
   full++;for(let d=.05;d<=c.distance+1e-8;d+=.05){
    const t=d/c.distance,at=Object.fromEntries(["x","y","z"].map(k=>[k,c.eye[k]+(c.position[k]-c.eye[k])*t]));
    assert(spectatorClear(g,at,a.floor));
   }
   assert(Math.abs(c.position.x-c.eye.x-Math.sin(yaw)*Math.cos(pitch)*c.distance)<1e-7);
  }
  assert(full>0&&compressed>0);
  for(const restricted of [{hidden:301},{camera:0},{eliminated:true},{downed:{remaining:12}},{type:"warden",hearts:0}])assert(!freeOrbitCamera(g,{...rooms[0],...restricted},1,0).third);
  const target={...rooms[0],floor:rooms[0].floor+1};assert(orbitActorOccluded(g,rooms[0],target));assert(!orbitActorOccluded(g,rooms[0],target,true));
 }
});
