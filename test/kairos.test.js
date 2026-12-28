import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {KAIROS,pressKairos,kairosView,tickKairos,kairosBotReady} from "../src/kairos.js";
import {writeKairosFear,readKairosFear} from "../src/fear-awareness.js";
import {beginDown,finishDown} from "../src/rescue.js";
import {addItem} from "../src/inventory.js";
import {beginAttack,attackYaw} from "../src/ghost-combat.js";
import {encodeHospitalFrame,decodeHospitalFrame} from "../src/frame-codec.js";
import {splitSurvivor,restoreSurvivor} from "../src/shared-frame.js";
import {skillPresentation} from "../src/skill-ui.js";
import {clear,sight} from "../src/floor.js";
import {smoothRoundActor} from "../src/hunter-life-presentation.js";
import {scoreSnapshot} from "../src/score-system.js";
import {jobs} from "../src/abilities.js";
const idle={yaw:0,pitch:0,forward:0,right:0,light:false};
const fixture=(options={})=>{
 const game=newGame([0,1,2],{ghostSlot:2,careers:{0:"kairos"},rescuePilot:true,spawnRandom:()=>.5,...options});
 const p=game.players[0],q=game.players[1],h=game.ghost;
 Object.assign(h,{active:false,wakeRemaining:1000});
 if(!game.dorm&&!game.hospital){Object.assign(p,{x:0,z:-8,floor:3,yaw:0});Object.assign(q,{x:14.2,z:-8,floor:3});}
 return {game,p,q,h};
};
function advance(g,dt){g.team.time+=dt;tickKairos(g);}
function strike(g,p,h){
 Object.assign(h,{active:true,delay:0,stun:0,wakeRemaining:0,attack:null,x:p.x,z:p.z-.5,floor:p.floor,yaw:0,hearts:4});
 h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;step(g,{},.025);
}
test("Kairos is selectable and host second tap restores snapshot only, never item, score, time or immunity",()=>{
 const {game:g,p,h}=fixture();
 assert.equal(jobs.kairos.cooldown,120);assert.equal(p.job,"kairos");
 p.recharge=20;assert(!pressKairos(g,p));p.recharge=0;
 const before={x:p.x,z:p.z,floor:p.floor};writeKairosFear(g,p,.2);
 step(g,{0:{...idle,skill:true}},.025);
 assert.equal(kairosView(g,p).own.remaining,10);
 const item=addItem(g,"ward",p);assert(item);p.items=p.items.filter(i=>i.id!==item.id);
 strike(g,p,h);assert.equal(p.lives,1);assert(p.injuryTime>0);assert.equal(h.catches,1);
 const hits=p.hits,hitSeq=p.hitSeq,seconds=g.seconds,score=scoreSnapshot(g,h);
 writeKairosFear(g,p,.7);p.z-=1;advance(g,.5);
 step(g,{0:{...idle,skill:true}},.025);
 assert.deepEqual({x:p.x,z:p.z,floor:p.floor},before);
 assert.equal(p.lives,2);assert.equal(p.hits,hits);assert.equal(p.hitSeq,hitSeq);
 assert.equal(p.shield,0);assert(!p.injuryTime);assert.equal(h.catches,1);assert.deepEqual(scoreSnapshot(g,h),score);
 assert.equal(readKairosFear(g,p),.2);assert.equal(g.seconds,seconds-.025);
 assert(!p.items.some(i=>i.id===item.id));assert.equal(kairosView(g,p).own.cooldown,KAIROS.cooldown);
 assert(!pressKairos(g,p));assert.equal(p.rewindSeq,1);
});
test("anchor expires at ten seconds, two presses cannot be replayed, cooldown begins at expiry",()=>{
 const {game:g,p}=fixture();assert.equal(pressKairos(g,p),"armed");advance(g,9.99);assert(kairosView(g,p).own.remaining>0);advance(g,.01);
 assert.equal(kairosView(g,p).own.remaining,0);assert.equal(kairosView(g,p).own.cooldown,120);assert(!pressKairos(g,p));
 advance(g,120);assert.equal(pressKairos(g,p),"armed");
});
test("down, final-heart strike, and dimension change invalidate the anchor permanently until cooldown",()=>{
 for(const kind of ["down","hit","world","adrenaline"]){
  const {game:g,p,h}=fixture();p.lives=1;
  assert(pressKairos(g,p));
  if(kind==="down"){assert(beginDown(g,p,{x:p.x,z:p.z}));finishDown(g,p);}
  if(kind==="hit")strike(g,p,h);
  if(kind==="world")p.worldId=1;
  if(kind==="adrenaline")p.adrenalinePending=true;
  tickKairos(g);assert.equal(kairosView(g,p).own.remaining,0,kind);assert(!pressKairos(g,p),kind);
 }
});
test("actual successful hit at two hearts with Hope Extinguished defeats an armed Kairos",()=>{
 const {game:g,p,h}=fixture();assert(pressKairos(g,p));
 h.perk="hopeExtinguished";h.hopeExtinguished=true;
 strike(g,p,h);assert(p.downed);assert.equal(p.lives,1);assert.equal(kairosView(g,p).own.remaining,0);
});
test("safe exact cross-floor rewind works in dorm and hospital without restoring the world",()=>{
 for(const map of ["dorm","hospital"]){
  const {game:g,p}=fixture({map,dormV2:map==="dorm",mapScope:"full"});
  const loc={x:p.x,z:p.z,floor:p.floor};
  assert(clear(p.x,p.z,p.floor,true,true,g),map);
  assert(pressKairos(g,p),map);
  const target=map==="dorm"?[1,2,3,4]:[10,11,12,13];
  const other=target.find(f=>f!==p.floor&&clear(p.x,p.z,f,true,true,g));
  assert(other!=null,map);p.floor=other;
  assert.equal(pressKairos(g,p),"rewound");assert.deepEqual({x:p.x,z:p.z,floor:p.floor},loc);
 }
});
test("marker projection is personal, hidden coordinates are never sent to hunter or other floor, wire and shared view work",()=>{
 const {game:g,p,q,h}=fixture({dormV2:true});Object.assign(p,{x:0,z:13.9,floor:1,v2:true});Object.assign(q,{floor:2});assert(pressKairos(g,p));
 Object.assign(h,{x:p.x,z:p.z-1,floor:p.floor,active:true});
 assert(sight(h,p,g));const seen=stateFor(g,2).kairos;
 assert.equal(seen.markers.length,1);assert(!seen.own);assert(!("lives" in seen.markers[0]));
 h.floor=p.floor-1;assert(!stateFor(g,2).kairos);
 const wire=decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({type:"frame",game:stateFor(g,0)}))).game;
 assert.equal(wire.kairos.own.remaining,10);
 const split=splitSurvivor(structuredClone(stateFor(g,0)),{});
 assert(!split.common.kairos);assert.equal(restoreSurvivor(split.common,split).kairos.own.remaining,10);
 assert(!stateFor(g,1).kairos?.own);
 removePlayer(g,0);assert(!stateFor(g,2).kairos);
});
test("skill button makes both presses usable and shows urgent last 3 seconds; arrival does not interpolate through a wall",()=>{
 const p={job:"kairos",kairosRemaining:2.1,kairosCooldown:0};
 const info=skillPresentation(p);assert.equal(info.state,"active");assert.equal(info.urgent,true);assert(!info.disabled);
 assert.equal(info.seconds,3);assert(skillPresentation({...p,kairosRemaining:0,kairosCooldown:100}).disabled);
 const a={x:0,z:0,floor:3,rewindSeq:0},b={...a,x:1,rewindSeq:1};assert.equal(smoothRoundActor(a,b,.5).x,1);
});
test("blocked anchor picks a nearby clear point, or fails without healing and consumes cooldown",()=>{
 for(const allBlocked of [false,true]){
  const {game:g,p}=fixture();const at={x:p.x,z:p.z,floor:p.floor};
  assert(pressKairos(g,p));p.z-=2;p.lives=1;
  g.romanWalls=[{id:1,ax:at.x-1.6,az:at.z,bx:at.x+1.6,bz:at.z,floor:at.floor,created:0}];
  if(allBlocked)g.photoCameras=[{x:at.x,z:at.z,floor:at.floor},...Array.from({length:8},(_,i)=>({x:at.x+.75*Math.cos(i*Math.PI/4),z:at.z+.75*Math.sin(i*Math.PI/4),floor:at.floor}))];
  const result=pressKairos(g,p);
  if(allBlocked){assert.equal(result,"blocked");assert.equal(p.lives,1);assert.equal(p.z,at.z-2);}
  else{assert.equal(result,"rewound");assert.equal(p.lives,2);assert(Math.hypot(p.x-at.x,p.z-at.z)<=.9+1e-9);assert(clear(p.x,p.z,p.floor,true,true,g));}
  assert.equal(kairosView(g,p).own.cooldown,120);
 }
});
test("Mastery only shortens Kairos cooldown, not anchor duration and no resource rewind",()=>{
 const {game:g,p}=fixture({humanPerks:{0:"mastery"}});p.lives=1;assert(pressKairos(g,p));
 p.lives=2;p.shield=2;p.downCount=0;advance(g,9);
 assert.equal(pressKairos(g,p),"rewound");assert.equal(p.lives,1);assert.equal(p.shield,0);
 assert.equal(kairosView(g,p).own.cooldown,102);
});
