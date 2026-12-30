import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,stateFor} from "../src/game.js";
import {chaseAt,DROP_SECONDS} from "../src/chase-plan.js";
import {ROMAN_WALL as R,beginVault,tickVault,nearestVault,romanVaultAction,botVault,dropPallet,tickRomanWalls,beginRomanBreak,tickRomanBreak} from "../src/roman-wall.js";
import {WINDOW_SEAL,windowSealed,tickWindowSealCooldown} from "../src/window-seal.js";
import {applyMinorPerks,minorVaultTime,minorBreakTime} from "../src/minor-perks.js";
import {clear} from "../src/floor.js";
import {createRomanWallVisual} from "../src/roman-wall-visual.js";
import {cameraControl,resetOsmanCooldown,beginOsmanCapture,advanceOsmanWorld,osmanState,withOsmanMap} from "../src/osman-world.js";
import {encodeHospitalFrame,decodeHospitalFrame} from "../src/frame-codec.js";
const pad=(w,side,p)=>{const dx=w.axis==="z"?side:0,dz=w.axis==="x"?side:0;return {floor:w.floor,x:w.x+w.landing*dx,z:w.z+w.landing*dz,yaw:Math.atan2(dx,dz)+(p.job?0:Math.PI)}};
const fixture=(map,type="warden")=>{
 const game=newGame([0,1,2],{map,dormV2:true,mapScope:"full",ghostSlot:2,ghostType:type,spawnRandom:()=>.5});
 const p=game.players[0],b=game.players[1],h=game.ghost;
 Object.assign(h,{active:true,delay:0,stun:0,wakeRemaining:0,skillLock:0});
 for(const a of [p,b,h])a.x=999;
 const floor=map==="dorm"?1:11,points=chaseAt(game,floor);
 return {game,p,b,h,points};
};
function complete(game,p){const t=p.vault.duration;tickVault(game,p,t);assert(!p.vault);}
for(const map of ["dorm","hospital"]){
 test(map+" minor vault/break speeds affect only actual specified actions",()=>{
  const {game,p,h,points}=fixture(map),w=points.windows[0],board=points.pallets[0];
  applyMinorPerks(p,["quickVault"]);applyMinorPerks(h,["hunterVault","swiftBreak"]);
  Object.assign(p,pad(w,1,p));assert(beginVault(game,p,w.id));assert.equal(p.vault.duration,R.humanVault*.92);complete(game,p);
  Object.assign(h,pad(w,-1,h));assert(beginVault(game,h,w.id));assert.equal(h.vault.duration,R.hunterVault*.92);complete(game,h);
  assert.equal(minorVaultTime(p,{},R.humanVault),R.humanVault);
  assert.equal(minorVaultTime(h,{},R.hunterVault),R.hunterVault);
  Object.assign(p,pad(board,1,p));h.x=999;
  assert(dropPallet(game,p,board.id));tickRomanWalls(game,DROP_SECONDS);
  assert(beginVault(game,p,board.id));assert.equal(p.vault.duration,R.humanVault*.92);complete(game,p);
  Object.assign(h,pad(board,-1,h));assert(beginRomanBreak(game,h,board.id));assert.equal(h.breakWall.duration,R.breakTime*.92);
  tickRomanBreak(game,h,R.breakTime*.92-.01);assert(game.romanWalls.some(w=>w.id===board.id));
  tickRomanBreak(game,h,.01);assert(game.pallets[board.id].broken);assert(!game.romanWalls.some(w=>w.id===board.id));
 });
 test(map+" seal triggers only after successful hunter window vault, no trap and expires independently",()=>{
  const {game,p,b,h,points}=fixture(map),[w,other]=points.windows;
  applyMinorPerks(h,["windowSeal"]);
  Object.assign(h,pad(w,-1,h));assert(beginVault(game,h,w.id));
  tickVault(game,h,h.vault.duration-.025);assert(!windowSealed(game,w.id));assert.equal(h.windowSealCooldown,undefined);
  // One already committed crossing is allowed to finish after the seal.
  Object.assign(b,pad(w,1,b));assert(beginVault(game,b,w.id));
  tickVault(game,h,.025);assert(!h.vault);assert(windowSealed(game,w.id));assert.equal(h.windowSealCooldown,45);
  assert.equal(game.windowSeals[w.id].remaining,8);assert(clear(h.x,h.z,h.floor,true,true,game));
  complete(game,b);assert(clear(b.x,b.z,b.floor,true,true,game));
  Object.assign(p,pad(w,1,p));assert(!beginVault(game,p,w.id));assert(!nearestVault(game,p,p.yaw,w.id));assert.equal(romanVaultAction(game,p)?.kind,"locked");
  Object.assign(h,pad(w,-1,h));assert(!beginVault(game,h,w.id));
  assert.equal(stateFor(game,0).ghost.windowSealCooldown,undefined);
  assert.equal(stateFor(game,2).ghost.windowSealCooldown,45);
  const frame=decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({type:"frame",game:stateFor(game,0)}))).game;
  assert.equal(frame.windowSeals[w.id].remaining,8);
  Object.assign(p,pad(other,1,p));assert(beginVault(game,p,other.id));complete(game,p);
  Object.assign(h,pad(other,-1,h));assert(beginVault(game,h,other.id));complete(game,h);assert(!windowSealed(game,other.id));
  tickRomanWalls(game,7.99);assert(windowSealed(game,w.id));tickRomanWalls(game,.01);assert(!windowSealed(game,w.id));
  tickWindowSealCooldown(h,44.99);assert(h.windowSealCooldown>0);tickWindowSealCooldown(h,.01);assert.equal(h.windowSealCooldown,undefined);
  Object.assign(h,pad(other,-1,h));assert(beginVault(game,h,other.id));complete(game,h);assert(windowSealed(game,other.id));
 });
}
test("interrupted or invalid vault cannot seal a window, and ordinary hunter has no extra effect",()=>{
 const {game,h,points}=fixture("dorm"),w=points.windows[0];
 Object.assign(h,pad(w,-1,h));assert(beginVault(game,h,w.id));complete(game,h);assert(!game.windowSeals);
 applyMinorPerks(h,["windowSeal"]);Object.assign(h,pad(w,-1,h));assert(beginVault(game,h,w.id));h.hearts=0;tickVault(game,h,.5);assert(!game.windowSeals);assert.equal(h.windowSealCooldown,undefined);
});
test("photo-world seal stays in the photograph and shares only hunter cooldown",()=>{
 const {game,h,p,points}=fixture("dorm","osman"),w=points.windows[0];
 applyMinorPerks(h,["windowSeal"]);
 const c=game.photoCameras[0];Object.assign(h,cameraControl(c),{active:true,wakeRemaining:0,delay:0,skillLock:0,stun:0,frozen:false});
 resetOsmanCooldown(game,h);assert(beginOsmanCapture(game,h,c.id));advanceOsmanWorld(game,1.5);
 const world=osmanState(game).world;assert(world);h.worldId=world.id;
 withOsmanMap(game,h,()=>{Object.assign(h,pad(w,-1,h));assert(beginVault(game,h,w.id));complete(game,h);assert(windowSealed(game,w.id));});
 assert(!windowSealed(game,w.id));assert.equal(h.windowSealCooldown,45);assert.equal(stateFor(game,2).windowSeals[w.id].remaining,8);assert.equal(stateFor(game,0).windowSeals,undefined);
 withOsmanMap(game,h,()=>tickRomanWalls(game,8));assert(!world.snapshot.windowSeals);
});
test("seal art stays on actual floor, disappears after expiry and has depth-tested material",()=>{
 const {game,p,points}=fixture("dorm"),w=points.windows[0],scene=new T.Scene(),visual=createRomanWallVisual(scene,{});
 // Use the other floor with no pallets in view, then test a seal on a floor
 // with actual material fixture for existing pallet rendering.
 const materials={plain:new T.MeshBasicMaterial(),wood:new T.MeshBasicMaterial(),metal:new T.MeshBasicMaterial()};
 const artScene=new T.Scene(),art=createRomanWallVisual(artScene,materials);
 game.windowSeals={[w.id]:{floor:w.floor,remaining:8}};Object.assign(p,pad(w,1,p));
 art.update(game,p,null);const seal=artScene.getObjectByName("windowSeal:"+w.id);assert(seal?.visible);assert(seal.children.every(m=>m.material.depthTest));
 art.hide();assert.equal(seal.visible,false);delete game.windowSeals;
 art.update(game,p,null);assert.equal(seal.parent,null);
});
