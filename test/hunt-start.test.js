import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, stateFor, RULES, removePlayer } from "../src/game.js";
import { createFilmVotes, filmId } from "../src/cinema-vote.js";
import { director, sequence } from "../src/cinema.js";
import { clear, distance, roomsOn, walkingDistance } from "../src/floor.js";
import { hunterSpawnPoint } from "../src/respawn.js";
import { roomDoorState, doorClosed } from "../src/room-door.js";
import { CCTV_ROOM } from "../src/power.js";
import { emitNoise } from "../src/hearing.js";
import { voiceGain } from "../src/voice.js";
import { attackReady } from "../src/ghost-combat.js";
import { perkReady } from "../src/ghost-perks.js";
import { createPracticeGame } from "../src/practice.js";
const pos=g=>[g.x,g.z,g.floor];
const idle={yaw:0,pitch:0,forward:0,right:0,light:false,run:false};
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const roomAt=g=>roomsOn(g.floor).find(r=>Math.abs(g.x-(r.wing+r.side*4.5))<2.6&&Math.abs(g.z-r.z)<3.5);

test("seeded hunter rooms cover both floors and wings, are reachable and clear of humans and locked CCTV",()=>{
 const rooms=new Set(),floors=new Set(),wings=new Set();
 for(let s=1;s<=120;s++){
   const game=newGame([0,1,2,3,4],{ghostSlot:s%5,spawnRandom:seeded(s*4453),investigation:true});
   const g=game.ghost,r=roomAt(g);assert(r,JSON.stringify(pos(g)));
   assert.notEqual(r.number,CCTV_ROOM);assert(!doorClosed(game,r.number));
   assert(clear(g.x,g.z,g.floor,false,false,game));
   assert(Number.isFinite(walkingDistance({x:r.wing,z:r.z},g)));
   assert(Object.values(game.players).every(p=>distance(p,g)>=8));
   rooms.add(r.number);floors.add(g.floor);wings.add(r.wing);
   assert.deepEqual(pos(g),pos(newGame([0,1,2,3,4],{ghostSlot:s%5,spawnRandom:seeded(s*4453),investigation:true}).ghost));
 }
 assert.equal(floors.size,2);assert.equal(wings.size,2);assert(rooms.size>=20);
 const game=newGame([0],{investigation:true});
 const keep=203;
 for(const r of [...roomsOn(2),...roomsOn(3)])if(r.number!==keep&&r.number!==CCTV_ROOM){
   const closed={...roomDoorState(),closed:true};if(r.number===303)game.roomDoor=closed;else game.roomDoors[r.number]=closed;
 }
 assert.equal(roomAt(hunterSpawnPoint(game,seeded(1))).number,keep);
});

test("cinematic playback and incomplete shared skip votes never consume the five-second hunt timer",()=>{
 const game=newGame([0,1],{ghostSlot:1,spawnRandom:seeded(17)});
 const id=filmId(1,""),vote=createFilmVotes(id,[0,1]),cinema=director(sequence(game),()=>{});
 const start=pos(game.ghost);
 for(let i=0;i<30;i++)cinema(.2);
 vote.cast(0,id);assert(!vote.unanimous());
 assert.equal(game.ghost.wakeRemaining,5);assert(!game.ghost.active);assert.equal(game.seconds,RULES.seconds);
 vote.cast(1,id);assert(vote.unanimous());
 for(let i=0;i<199;i++)step(game,{},.025);
 assert(!game.ghost.active);assert(Math.abs(game.ghost.wakeRemaining-.025)<1e-8);
 assert.deepEqual(pos(game.ghost),start);
 step(game,{},.025);assert(game.ghost.active);assert.equal(game.ghost.wakeRemaining,0);
 assert.deepEqual(pos(game.ghost),start);assert(Math.abs(game.seconds-(RULES.seconds-5))<1e-8);
});

test("every hunter role and type waits exactly five seconds despite hostile inputs, without locking look or proximity voice",()=>{
 for(const slot of [0,1,null])for(const type of ["warden","doll","blackout"]){
   const game=newGame(slot===null?[0]:[0,1],{ghostSlot:slot,ghostType:type,ghostPerk:"golden",spawnRandom:seeded(18)});
   const g=game.ghost,p=Object.values(game.players)[0];
   // Deliberately stage same-floor contact so the wait, not distance,
   // is what protects the human. The first test covers random geometry.
   Object.assign(g,{x:0,z:-4,floor:3});Object.assign(p,{x:0,z:-3,floor:3});
   const start=pos(g);
   assert(!attackReady(g));assert(!perkReady(g));
   for(let i=0;i<200;i++){
      const packet={...idle,yaw:.8,pitch:.2,forward:1,right:1,run:true,crouch:true,attack:true,skill:true,perk:true,use:true,ward:true,drop:1,channel:1};
      if(slot!==null)assert(voiceGain(game,slot,slot===0?1:0)>0);
      assert(!emitNoise(game,p,"run",{slot:slot===0?1:0}));
      step(game,slot===null?{}:{[slot]:packet},.025);
      if(slot!==null){assert.equal(g.yaw,.8+Math.PI);assert.equal(g.pitch,.2);for(const k of ["attack","skill","perk","use","ward","drop","channel"])assert.equal(packet[k],false);}
      assert.deepEqual(pos(g),start);
      assert(!g.attack&&!g.power&&!g.goldTime&&!g.perkRecharge&&!g.doorPush&&!g.wardrobeSearch);
      assert.equal(g.catches,0);assert.equal(p.hits,0);assert(!g.trail&&!g.search&&g.noises.length===0);
      if(i<199)assert(!g.active);
      if(slot!==null)assert.equal(stateFor(game,slot).ghost.wakeRemaining,g.wakeRemaining);
   }
   assert(g.active);assert(attackReady(g));assert(!perkReady(g));assert.equal(g.skillLock,30);
   if(slot!==null){step(game,{[slot]:{...idle,yaw:Math.PI,forward:1}},.025);assert.notDeepEqual(pos(g),start);}
   else {step(game,{},.025);assert(g.attack||distance(g,p)<1||g.motion>0);}
 }
});

test("held action from just before release is consumed; oversized tick only permits movement after the boundary",()=>{
 const game=newGame([0,1],{ghostSlot:1,ghostPerk:"listen",spawnRandom:seeded(2)});
 Object.assign(game.ghost,{x:0,z:-10,floor:3});const g=game.ghost;
 step(game,{},4.95);
 step(game,{1:{...idle,yaw:Math.PI,forward:1,attack:true,skill:true,perk:true,use:true}},.1);
 assert(g.active);assert(!g.attack&&!g.power&&!g.listenTime);
 assert(g.z>-10 && g.z<-9.7);
});
test("ghost disconnect keeps the initial wait for the replacement bot; training bypasses it deliberately",()=>{
 const game=newGame([0,1],{ghostSlot:1});
 step(game,{},2);const before=pos(game.ghost);removePlayer(game,1);
 step(game,{},2.99);assert(!game.ghost.active);assert.deepEqual(pos(game.ghost),before);
 step(game,{},.01);assert(game.ghost.active);assert.deepEqual(pos(game.ghost),before);
 const p=createPracticeGame({side:"ghost"});assert(p.ghost.active);assert.equal(p.ghost.wakeRemaining,0);
});
