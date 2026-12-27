import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,stateFor} from "../src/game.js";
import {osmanState,cameraControl,cameraPortal,resetOsmanCooldown,beginOsmanCapture,advanceOsmanWorld,crossOsmanPortal,osmanPublicStatus,osmanSurvivorGoal} from "../src/osman-world.js";
import {createOsmanVisual} from "../src/osman-visual.js";
import {roundSpawnClear} from "../src/round-spawn.js";
const pose=(c,along)=>{const p=cameraPortal(c);return {...p,x:p.x+Math.sin(c.yaw)*along,z:p.z+Math.cos(c.yaw)*along};};
function crossing(game,actor,c){
 const before={...actor,...pose(c,-.25)};Object.assign(actor,pose(c,.25));return crossOsmanPortal(game,actor,before);
}
for(const map of ["dorm","hospital"]){
 test(map+" all camera portals open the same photo world with legal entry and exit across different floors",()=>{
  const g=newGame([0,1,2],{map,dormV2:map==="dorm",ghostSlot:0,ghostType:"osman",secondGhost:{slot:2,type:"warden"},spawnRandom:()=>.5});
  const h=g.ghost,cams=g.photoCameras,first=cams[0],p=g.players[1];
  Object.assign(h,cameraControl(first),{active:true,wakeRemaining:0,skillLock:0});resetOsmanCooldown(g,h);
  assert(beginOsmanCapture(g,h,first.id));advanceOsmanWorld(g,1.5);
  const w=osmanState(g).world;assert(w);assert.equal(w.cameraId,first.id);
  assert.deepEqual(stateFor(g,1).osman.portal.cameraIds,cams.map(c=>c.id));
  const snapshot=w.snapshot,echo=w.echoes.get("1"),originalPose={...echo.pose},expiry=w.expires;
  for(let i=0;i<cams.length;i++){
   const c=cams[i],exit=cams[(i+1)%cams.length];
   assert(crossing(g,p,c),c.id);assert.equal(p.worldId,w.id);assert(roundSpawnClear(g,p));
   assert.equal(p.floor,c.floor);assert.equal(osmanState(g).world,w);
   // Per-actor portal cooldown cannot be bypassed by another camera.
   assert(!crossing(g,p,exit));advanceOsmanWorld(g,1.1);
   assert(crossing(g,p,exit),exit.id);assert.equal(p.worldId,0);assert.equal(p.floor,exit.floor);assert(roundSpawnClear(g,p));
   assert.equal(w.snapshot,snapshot);assert.deepEqual(echo.pose,originalPose);assert.equal(w.expires,expiry);advanceOsmanWorld(g,1.1);
  }
  assert(!crossing(g,g.partner,cams[1]));assert.equal(g.partner.worldId,0);
  assert(crossing(g,h,cams.at(-1)));assert.equal(h.worldId,w.id);advanceOsmanWorld(g,1.1);
  assert(crossing(g,h,cams[1]));assert.equal(h.worldId,0);
  advanceOsmanWorld(g,w.expires-osmanState(g).clock);
  assert.equal(osmanPublicStatus(g,p).portal,null);assert(!crossing(g,p,first));
  assert.equal(osmanState(g).world,null);
 });
 test(map+" actual host movement crosses a non-origin camera and renderer activates all projections",()=>{
  const g=newGame([0,1],{map,dormV2:map==="dorm",ghostSlot:0,ghostType:"osman",spawnRandom:()=>.5}),h=g.ghost,p=g.players[1];
  const first=g.photoCameras[0],other=g.photoCameras.at(-1);
  Object.assign(h,cameraControl(first),{active:true,wakeRemaining:0,skillLock:0});resetOsmanCooldown(g,h);
  assert(beginOsmanCapture(g,h,first.id));advanceOsmanWorld(g,1.5);
  const w=osmanState(g).world;
  Object.assign(p,pose(other,-.2),{yaw:other.yaw-Math.PI});
  // Real host input rather than direct crossing helper.
  for(let i=0;i<12&&p.worldId===0;i++)step(g,{1:{yaw:other.yaw+Math.PI,forward:1,right:0}},.025);
  assert.equal(p.worldId,w.id);
  const scene=new T.Scene(),plain=new T.MeshBasicMaterial(),visual=createOsmanVisual(scene,{plain},()=>{},[0xffffff]);
  const view=stateFor(g,0);
  visual.update(view,view.ghost,0,.025);
  const cams=scene.children.filter(o=>o.name==="osman-camera");
  assert.equal(cams.length,g.photoCameras.length);
  assert(cams.every(c=>c.getObjectByName("osman-projection").visible));
  advanceOsmanWorld(g,w.expires-osmanState(g).clock);
  visual.update(stateFor(g,0),h,1,.025);
  assert(cams.every(c=>!c.getObjectByName("osman-projection").visible));
  visual.clear();plain.dispose();
 });
}
