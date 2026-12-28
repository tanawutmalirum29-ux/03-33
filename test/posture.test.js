import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step } from "../src/game.js";
import { HUMAN_SNEAK, GHOST_SNEAK } from "../src/movement-speeds.js";
import { noiseLevel } from "../src/hearing.js";
import { beginDown, RESCUE_RULES } from "../src/rescue.js";
const idle={forward:0,right:0,yaw:0,pitch:0,light:false,run:false};
test("human and ghost crouch override sprint and reduce step noise without changing HP",()=>{
 const g=newGame([0,1],{ghostSlot:1,investigation:true}),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:0,z:-2});Object.assign(h,{x:0,z:-9,floor:3,active:true});
 const a=noiseLevel(g,p,"walk");p.crouch=true;assert(noiseLevel(g,p,"walk")<=a);
 for(let i=0;i<40;i++)step(g,{0:{...idle,forward:1,run:true,crouch:true},1:{...idle,yaw:Math.PI,forward:1,run:true,crouch:true}},.025);
 assert(Math.abs(p.z-(-2-HUMAN_SNEAK))<1e-6);assert(!p.running&&p.crouch);assert(Math.abs(h.z-(-9+GHOST_SNEAK))<1e-6);assert(h.crouch);assert.equal(p.lives,2);
});
test("downed crawl is slow, consumes the existing rescue deadline, rejects items and remains on the same floor",()=>{
 const g=newGame([0,1,2],{ghostSlot:2,rescuePilot:true}),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:0,z:-7,floor:3});h.active=false;beginDown(g,p,{x:p.x,z:p.z,floor:3});
 const items=p.items.map(i=>i.id);
 for(let i=0;i<40;i++)step(g,{0:{...idle,forward:1,run:true,light:true,ward:true,skill:true,use:true}},.025);
 assert(Math.abs(p.z-(-7-RESCUE_RULES.crawl))<1e-6);assert.equal(p.floor,3);assert(p.downed.remaining<49.001);assert(!p.light);assert.deepEqual(items,p.items.map(i=>i.id));assert(!p.power&&!p.running);
});
