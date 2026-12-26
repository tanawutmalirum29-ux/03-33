import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, stateFor } from "../src/game.js";
import { ghostInteraction, WARDROBE_SEARCH } from "../src/ghost-interact.js";
import { locker } from "../src/storage.js";
import { roomDoorSpec, useRoomDoor, doorClosed } from "../src/room-door.js";
import { attackReady } from "../src/ghost-combat.js";
const dt=.025,idle={forward:0,right:0,run:false,light:false,yaw:0,pitch:0};
const tick=(g,n,input={})=>{for(let i=0;i<n;i++)step(g,{1:{...idle,...input,use:i===0&&input.use}},dt);};
function setup(){return newGame([0,1],{ghostSlot:1,investigation:true});}
test("ghost explicitly opens/closes an ordinary door and can commit to two seconds of force without reaching through",()=>{
 const g=setup(),p=g.players[0],h=g.ghost,d=roomDoorSpec(302);
 Object.assign(p,{x:0,z:-18,floor:2});Object.assign(h,{active:true,x:d.x-d.side*.6,z:d.z,floor:d.floor,yaw:-d.side*Math.PI/2+Math.PI});
 const yaw=-d.side*Math.PI/2;
 tick(g,1,{yaw,use:true});assert(doorClosed(g,302));tick(g,1,{yaw,use:true});assert(!doorClosed(g,302));
 Object.assign(p,{x:d.x+d.side*.6,z:d.z,floor:d.floor,yaw:d.side*Math.PI/2,pitch:0});assert(useRoomDoor(g,p));
 tick(g,1,{yaw,use:true});assert(h.doorPush===302);assert(!attackReady(h));
 tick(g,40,{yaw});assert(doorClosed(g,302));tick(g,40,{yaw});assert(!doorClosed(g,302));assert(!h.doorPush);assert.equal(p.hits,0);
});
test("wardrobe search has identical prompt when empty or occupied; timed actual search ejects without taking a heart",()=>{
 const g=setup(),p=g.players[0],h=g.ghost,c=locker(301);
 Object.assign(h,{active:true,x:c.x,z:c.z+.94,floor:3,yaw:Math.PI,pitch:0});
 Object.assign(p,{x:c.x,z:c.z+.94,floor:3,hidden:0});
 const empty=ghostInteraction(g,h);assert.equal(empty.kind,"ghostWardrobe");
 p.hidden=301;p.quiet=99;assert.deepEqual(ghostInteraction(g,h),empty);
 tick(g,1,{yaw:0,use:true});assert(h.wardrobeSearch);assert(!attackReady(h));
 tick(g,Math.round(WARDROBE_SEARCH.duration/dt)-2,{yaw:0});assert.equal(p.hidden,301);
 tick(g,1,{yaw:0});assert.equal(p.hidden,0);assert.equal(p.hits,0);assert.equal(p.lives,2);assert.equal(g.wardrobeOpened.number,301);
 assert(!("wardrobeSearch" in stateFor(g,0).ghost));
 assert(ghostInteraction(g,h)?.kind==="locked");
});
test("turn or movement cancels wardrobe inspection, no hidden identity leaks, empty search still opens",()=>{
 const g=setup(),p=g.players[0],h=g.ghost,c=locker(301);
 Object.assign(h,{active:true,x:c.x,z:c.z+.94,floor:3,yaw:Math.PI,pitch:0});
 Object.assign(p,{x:c.x,z:c.z+.94,floor:3,hidden:301,quiet:99});
 tick(g,1,{yaw:0,use:true});tick(g,10,{yaw:Math.PI});
 assert(!h.wardrobeSearch);assert.equal(p.hidden,301);assert.deepEqual(stateFor(g,1).players[0],{hidden:true});
 p.hidden=0;p.x=14.2;p.z=-9;
 tick(g,Math.round(WARDROBE_SEARCH.duration/dt),{yaw:0,use:true});assert.equal(g.wardrobeOpened.number,301);assert.equal(p.hits,0);
});
