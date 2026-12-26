import test from "node:test";
import assert from "node:assert/strict";
import { clear, sight, shutterBlocks } from "../src/floor.js";
import { newGame, step, canWard, beamHits } from "../src/game.js";
import { activate, dark, guardCanStun } from "../src/abilities.js";
import { ghostCanSee, noiseLevel } from "../src/hearing.js";
import { voiceGain } from "../src/voice.js";
import { voiceActivityFor } from "../src/voice-activity.js";
import { canTransfer } from "../src/team-play.js";
import { nearbyDrop, wardCount } from "../src/inventory.js";
const a={x:15.7,z:-9,floor:2,yaw:-Math.PI/2,pitch:0},b={x:16.5,z:-9,floor:2,yaw:Math.PI/2,pitch:0};
const idle={forward:0,right:0,run:false,light:false,yaw:0,pitch:0};
function fixture(type="warden",careers={}){
 const g=newGame([0,1,2],{ghostSlot:2,ghostType:type,careers});
 Object.assign(g.players[0],a);Object.assign(g.players[1],b);
 Object.assign(g.ghost,b,{active:true,delay:0,stun:0});
 return g;
}
test("the same closed shutter blocks legal positions on either side, but not other floors or an unlocked shutter",()=>{
 const g=fixture(),p=g.players[0],ghost=g.ghost;
 assert(clear(p.x,p.z,2,false,false));assert(clear(ghost.x,ghost.z,2,false,false));
 assert(sight(p,ghost));assert(shutterBlocks(p,ghost,g));assert(!sight(p,ghost,g));assert(!sight(ghost,p,g));
 assert(!shutterBlocks({...p,floor:3},{...ghost,floor:3},g));
 assert(!sight(p,{...ghost,floor:3},g));
 g.installed=1;assert(!sight(p,ghost,g));
 g.installed=2;assert(sight(p,ghost,g));
});
test("host cannot capture across closed shutter; unlocked doorway allows normal capture",()=>{
 for(const open of [false,true]){
  const g=fixture();delete g.players[1];g.installed=open?2:0;
  for(let i=0;i<40;i++)step(g,{0:{...idle},2:{...idle,yaw:Math.PI/2,attack:i===0}},.025);
  assert.equal(g.players[0].hits,open?1:0);assert.equal(g.ghost.catches,open?1:0);
  if(!open){assert.equal(g.ghost.victim,null);assert.equal(g.ghost.windup,0);}
 }
});
test("beam, talisman, guard, Blackout and medic obey the same shutter",()=>{
 const g=fixture("blackout",{0:"guard",1:"medic"}),p=g.players[0],ghost=g.ghost;
 p.light=true;ghost.power=3;
 assert(!dark(ghost,p,g));assert(!beamHits(g,p,{ignoreDark:true}));assert(!canWard(p,ghost,g));assert(!guardCanStun(g,p));
 activate(g,g.players[1]);assert.equal(p.shield,0);assert(g.players[1].shield>0);
 const wards=wardCount(p);step(g,{0:{...idle,ward:true},2:{...idle}},.025);
 assert.equal(wardCount(p),wards);
 g.installed=2;assert(dark(ghost,p,g));p.light=true;p.yaw=a.yaw;
 assert(beamHits(g,p,{ignoreDark:true}));assert(canWard(p,ghost,g));assert(guardCanStun(g,p));
 g.players[1].recharge=0;activate(g,g.players[1]);assert(p.shield>0);
});
test("closed shutter prevents pickup, transfers, name-style speaker visibility, and ghost sight but preserves quieter sound",()=>{
 const g=fixture(),p=g.players[0],other=g.players[1],ghost=g.ghost;
 g.drops=[{...b,item:{id:99,type:"ward"}}];
 assert(!nearbyDrop(g,p));assert(!canTransfer(g,0,1));
 assert(!ghostCanSee(ghost,p,g));
 assert.deepEqual(voiceActivityFor(g,0,[{slot:1,level:.15}],[0,1,2]),[]);
 const muffled=voiceGain(g,1,0),heard=noiseLevel(g,p,"walk");assert(muffled>0);assert(heard>0);
 g.installed=2;assert.equal(nearbyDrop(g,p).item.id,99);assert(canTransfer(g,0,1));assert(ghostCanSee(ghost,p,g));
 assert.equal(voiceActivityFor(g,0,[{slot:1,level:.15}],[0,1,2]).length,1);
 assert(voiceGain(g,1,0)>muffled);assert(noiseLevel(g,p,"walk")>heard);
});
