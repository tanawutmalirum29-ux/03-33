import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,stateFor,step} from "../src/game.js";
import {NOX_AUTO_VEIL,tickNoxAutoVeil,noxAutoObscured} from "../src/nox-auto-veil.js";
import {heartbeatProximityTarget,HEARTBEAT_RANGE} from "../src/heartbeat.js";
import {blackoutMaterials} from "../src/blackout-weave.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";

for(const map of ["dorm","hospital"])test(map+" Nox waits outside actual heartbeat radius then smoothly fades and reveals with the normal heartbeat",()=>{
 const g=newGame([0,8],{map,dormV2:true,ghostSlot:8,ghostType:"blackout",spawnRandom:()=>.5});const h=g.ghost,p=g.players[0],floor=map==="dorm"?1:11;
 Object.assign(h,{x:0,z:0,floor,active:true,wakeRemaining:0,delay:0,stun:0,skillLock:0,power:0});
 Object.assign(p,{x:HEARTBEAT_RANGE+1,z:0,floor});
 tickNoxAutoVeil(g,h,2.9);assert.equal(h.autoVeil,undefined);
 tickNoxAutoVeil(g,h,.1);assert(h.autoVeil>0&&h.autoVeil<1);
 tickNoxAutoVeil(g,h,NOX_AUTO_VEIL.fadeOut);assert.equal(h.autoVeil,1);
 p.x=HEARTBEAT_RANGE-1;tickNoxAutoVeil(g,h,.2);
 assert(h.autoVeil<1&&h.autoVeil>0);assert(heartbeatProximityTarget(g,p)>0);
 tickNoxAutoVeil(g,h,NOX_AUTO_VEIL.fadeIn);assert.equal(h.autoVeil,undefined);
 p.floor=floor+1;tickNoxAutoVeil(g,h,3);tickNoxAutoVeil(g,h,1.5);assert.equal(h.autoVeil,1);
 assert(noxAutoObscured(g,h,p));const view=stateFor(g,0);assert(view.ghost.obscured);assert.equal(view.ghost.x,undefined);
 h.hearts=0;tickNoxAutoVeil(g,h,.025);assert.equal(h.autoVeil,undefined);
});
test("uniform whole-figure fade does not use the old vertical wipe or add strong smoke",()=>{
 const mats=blackoutMaterials({exposure:{value:1},glowGain:{value:1}},new T.Texture());
 const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;
 poseGhost(root,{type:"blackout",active:true,autoVeil:1},.1,0);
 assert.equal(mats.shroud.uniforms.wholeVeil.value,1);
 assert.equal(r.veil.amount,0);assert(r.motion.visible);
 assert(mats.shroud.transparent);assert(!mats.shroud.depthWrite);
 poseGhost(root,{type:"blackout",active:true,autoVeil:.5},.1,.1);
 assert.equal(mats.shroud.uniforms.wholeVeil.value,.5);
 poseGhost(root,{type:"blackout",active:true,autoVeil:0},.1,.2);
 assert.equal(mats.shroud.uniforms.wholeVeil.value,0);
 assert(!mats.shroud.transparent);assert(mats.shroud.depthWrite);
});
test("host updates automatic veil with ordinary match clock, and manual cloak stays separate",()=>{
 const g=newGame([0,8],{dormV2:true,ghostSlot:8,ghostType:"blackout",spawnRandom:()=>.5});const h=g.ghost,p=g.players[0];
 Object.assign(h,{x:0,z:0,floor:1,active:true,wakeRemaining:0,delay:0,skillLock:0,power:0});
 Object.assign(p,{x:0,z:0,floor:2});
 for(let i=0;i<200;i++)step(g,{},.025);
 assert(h.autoVeil>.9);assert.equal(h.power,0);
 h.power=3;step(g,{},.025);assert(h.autoVeilAway===0);
});
