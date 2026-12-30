import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {ravenView} from "../src/raven.js";
import {scoreSnapshot} from "../src/score-system.js";
import {clear,sight} from "../src/floor.js";
const idle={yaw:0,pitch:0,forward:0,right:0,light:false};
const dodge={...idle,forward:-1,skill:true};
// Actual Lobby message path over the existing local ordered RTC surrogate.
// The specified simulated delivery delay is applied before guest send;
// this verifies authority at receipt, not real world WAN latency or ICE.
export async function runRavenNetwork({game,host,guests,inputs,until,signalCounts}){
 await until(()=>[host,...guests.map(c=>c.lobby)].every(l=>l.socket.readyState===3));
 const before=signalCounts(),guest=game.ghost.slot,wire=guests.find(c=>c.slot===guest),observer=guests.find(c=>c.slot!==guest);
 assert(wire&&observer);
 const outcomes=[];let now=performance.now();
 for(const map of ["dorm","hospital"])for(const [ravenSlot,delay] of [[0,0],[guest,50],[guest,225]]){
   const hunterSlot=ravenSlot===0?guest:0;
   const spare=observer.slot;
   const world=newGame([ravenSlot,hunterSlot,spare],{map,dormV2:map==="dorm",mapScope:"full",ghostSlot:hunterSlot,careers:{[ravenSlot]:"raven"},rescuePilot:true,spawnRandom:()=>.5});
   const p=world.players[ravenSlot],h=world.ghost;
   const at=map==="dorm"?{x:8,z:-6.75,floor:2}:{x:-39,z:-15,floor:12};
   Object.assign(p,at,{lives:2,shield:0});world.players[spare].floor=at.floor+1;
   Object.assign(h,{...at,z:at.z-.5,active:true,wakeRemaining:0,delay:0,stun:0,skillLock:0,yaw:0,hearts:4});
   assert(clear(p.x,p.z,p.floor,true,true,world));assert(sight(h,p,world));
   for(const key of Object.keys(inputs))delete inputs[key];
   async function send(slot,control,field){
     // A guest cannot forge the local role or coordinates.
     if(slot===0){inputs[slot]={...control};return;}
     wire.lobby.send({type:"input",input:{...control,x:99999,z:99999,lives:99,clientTime:250}});
     await until(()=>inputs[slot]?.[field]===true);
     assert.equal(inputs[slot].x,undefined);
   }
   await send(hunterSlot,{...idle,yaw:Math.PI,attack:true},"attack");
   for(let t=0;t<750;t+=25){
     if(t===250+delay)await send(ravenSlot,dodge,"skill");
     step(world,inputs,.025);now+=25;
   }
   const late=delay===225;
   assert.equal(p.lives,late?1:2,map+" "+ravenSlot+" "+delay);
   assert.equal(h.catches,late?1:0);assert.equal(scoreSnapshot(world,p).skill,late?undefined:1);
   // No frame is locally replayed; send host's recipient-specific snapshot
   // through Lobby codec and compare each delivered final result exactly.
   for(const c of [wire,observer]){
     const count=c.frames.length,expected=JSON.parse(JSON.stringify(stateFor(world,c.slot)));
     now+=100;assert(host.send({type:"frame",game:expected},c.slot,now));
     await until(()=>c.frames.length>count);
     const got=c.frames.at(-1).game;
     assert.equal(got.ghost.catches,h.catches);
     if(c.slot===ravenSlot){assert.equal(got.raven.own.charges,ravenView(world,p).own.charges);assert.equal(got.players[ravenSlot].lives,p.lives);}
     else assert(!got.raven?.own);
   }
   outcomes.push({map,raven:ravenSlot===0?"host":"guest",hunter:hunterSlot===0?"host":"guest",modeledDelayMs:delay,lives:p.lives,perfect:scoreSnapshot(world,p).skill||0});
 }
 assert.deepEqual(signalCounts(),before);
 console.log("RAVEN_NETWORK_PASS",JSON.stringify({connections:guests.length+1,transport:"real local Lobby + Durable Object; ordered in-memory RTC surrogate, explicit delivery delay (not WAN)",outcomes}));
}
