import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,stateFor } from "../src/game.js";
import { roomLightAction, roomLightOn, roomLightPool, toggleRoomLight } from "../src/map-interactions.js";
import { fearConditions } from "../src/fear.js";
import { sight, clear,distance } from "../src/floor.js";
import { sanitizeRemoteInput } from "../src/online.js";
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
test("removed throw controls are ignored by the host and stripped from remote packets on every map",()=>{
 const options=[{investigation:true},{map:"dorm",dormV2:true},{map:"hospital"}];
 for(const config of options){
  const g=newGame([0,1,2],{...config,ghostSlot:2}),p=g.players[0],h=g.ghost;
  const beforeItems=p.items.map(i=>i.id),beforeDrops=g.drops.map(d=>d.item.id);
  const forged={...idle,decoy:true,throw:true,throwTo:1,targetSlot:1,throwItem:p.items[1].id};
  const safe=sanitizeRemoteInput(forged);
  for(const key of ["decoy","throw","throwTo","targetSlot","throwItem"])assert(!Object.hasOwn(safe,key));
  for(let i=0;i<24;i++){
   step(g,{0:{...forged},1:{...idle}},.025);
   step(g,{0:{...safe},1:{...idle}},.025);
  }
  assert.deepEqual(p.items.map(i=>i.id),beforeItems);
  assert.deepEqual(g.drops.map(d=>d.item.id),beforeDrops);
  for(const key of ["decoys","decoyImpact","decoySerial","decoyUses"]){
   assert(!Object.hasOwn(g,key));assert(!Object.hasOwn(p,key));
   assert(!Object.hasOwn(stateFor(g,0),key));assert(!Object.hasOwn(stateFor(g,2),key));
  }
  assert(!h.noises.some(n=>n.kind==="drop"));
 }
});
test("real drop, ground pickup and irreversible flashlight destruction still work",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,investigation:true}),p=g.players[0],q=g.players[1],h=g.ghost;
 Object.assign(p,{x:0,z:-6,floor:3,yaw:0});Object.assign(h,{x:0,z:-12,floor:3,active:true,wakeRemaining:0});
 const ward=p.items.find(i=>i.type==="ward"),light=p.items.find(i=>i.type==="light");
 step(g,{0:sanitizeRemoteInput({...idle,drop:ward.id})},.025);
 const d=g.drops.find(d=>d.item.id===ward.id);assert(d);assert(distance(p,d)<2&&sight(p,d,g)&&clear(d.x,d.z,d.floor,false,false,g));
 assert(!p.items.some(i=>i.id===ward.id));assert(h.noises.some(n=>n.kind==="drop"));
 Object.assign(q,{x:d.x,z:d.z,floor:d.floor,yaw:0,pitch:0});
 step(g,{1:sanitizeRemoteInput({...idle,use:ward.id})},.025);
 assert(q.items.some(i=>i.id===ward.id));assert(!g.drops.some(d=>d.item.id===ward.id));
 step(g,{0:sanitizeRemoteInput({...idle,drop:light.id})},.025);
 assert(!p.items.some(i=>i.id===light.id));assert(!g.drops.some(d=>d.item.id===light.id));assert.equal(p.light,false);
});
