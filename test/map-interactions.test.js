import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,stateFor } from "../src/game.js";
import { roomLightAction, roomLightOn, roomLightPool, toggleRoomLight, decoyUsesLeft, throwDecoy, DECOY } from "../src/map-interactions.js";
import { fearConditions } from "../src/fear.js";
import { sight, clear } from "../src/floor.js";
import { actionAt, interact } from "../src/story.js";
const idle={forward:0,right:0,yaw:0,pitch:0,light:false,run:false};
test("independent powered room switches are actual aimed interactions for both teams and never override quest lock",()=>{
 const g=newGame([0,1],{ghostSlot:1,investigation:true}),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:4.2,z:-.78,floor:3,yaw:Math.PI/2,pitch:0});
 // Room 302 switch is 2.18, -.78; actor aims from its inside approach.
 p.x=3.1;assert.equal(roomLightAction(g,p)?.kind,"locked");assert(!toggleRoomLight(g,p));assert(!roomLightOn(g,302));
 g.installed=2;assert.equal(actionAt(g,p)?.kind,"roomLight");assert.equal(interact(g,p)?.kind,"roomLight");assert(roomLightOn(g,302));assert(!roomLightOn(g,301));
 assert(roomLightPool(g,p)>0);assert(fearConditions(g,0).lit);assert(toggleRoomLight(g,p));assert(!roomLightOn(g,302));
 Object.assign(h,{active:true,x:3.1,z:-.78,floor:3,yaw:-Math.PI/2,pitch:0});
 step(g,{1:{...idle,yaw:Math.PI/2,use:true}},.025);
 assert(roomLightOn(g,302));
 p.floor=2;p.x=17.3;p.z=-7.78;p.yaw=Math.PI/2;assert(!roomLightAction(g,p)); // CCTV room 210
});
test("throw uses real aim and bounded collision path, spends only decoy charges and emits a delayed directional impact",()=>{
 const g=newGame([0,1],{ghostSlot:1,investigation:true}),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:0,z:-6,floor:3,yaw:0});Object.assign(h,{x:0,z:-12,floor:3,active:true});
 const items=p.items.map(i=>i.id);
 assert(throwDecoy(g,p));assert.equal(decoyUsesLeft(p),1);assert.deepEqual(p.items.map(i=>i.id),items);
 const d=g.decoys[0];assert(sight(d.start,d.end,g));assert(clear(d.end.x,d.end.z,d.end.floor,false,false,g));
 assert.equal(h.noises.length,0);assert.equal(stateFor(g,1).decoys.length,0);
 for(let i=0;i<18;i++)step(g,{},.025);
 assert(h.noises.some(n=>n.kind==="drop"));assert(!("decoyImpact" in stateFor(g,1)));assert(stateFor(g,1).ghost.noises.every(n=>!("x" in n)));
 assert(throwDecoy(g,p));assert(!throwDecoy(g,p));assert.equal(decoyUsesLeft(p),0);
});
