import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {activeLight} from "../src/inventory.js";
import {botDefensiveBeam,botPaidBeamHold} from "../src/bot-defense-budget.js";
import {clear,sight} from "../src/floor.js";
import {scoreSnapshot} from "../src/score-system.js";
const input=(yaw,light=false)=>({yaw,pitch:0,forward:0,right:0,light});
function fixture(map){
 const game=newGame([0,1],{map,dormV2:true,mapScope:"full",ghostSlot:1,ghostType:"warden",difficulty:"expert",careers:{0:"electrician"},spawnRandom:()=>.5,rescuePilot:true,questEnabled:true});
 const p=game.players[0],h=game.ghost,[x,z,floor]=map==="dorm"?[-5,-19,1]:[-6,0,11];
 Object.assign(p,{x:x+3,z,floor,yaw:Math.PI/2,shield:0});
 Object.assign(h,{x,z,floor,yaw:Math.PI/2,active:true,delay:0,wakeRemaining:0,skillLock:0});
 p.items=p.items.filter(i=>i.type==="light");
 assert(clear(p.x,p.z,floor,true,true,game)&&clear(h.x,h.z,floor,true,true,game)&&sight(p,h,game));
 return {game,p,h};
}
for(const map of ["dorm","hospital"])test(map+" bot preserves the already paid last flashlight stun for its full duration",()=>{
 const {game,p,h}=fixture(map);p.lightStunsLeft=1;
 for(let i=0;i<80;i++)step(game,{0:input(Math.PI/2,true),1:input(-Math.PI/2)},.025);
 assert(h.frozen);assert.equal(p.lightStunsLeft,0);assert.equal(scoreSnapshot(game,p).stop,1);
 p.bot=true;
 assert(botPaidBeamHold(game,p)?.light);
 for(let i=0;i<47;i++){
   step(game,{1:input(-Math.PI/2)},.025);
   assert(h.frozen,"paid beam released early at "+i);
 }
 step(game,{1:input(-Math.PI/2)},.025);
 assert(!h.frozen);assert.equal(p.lightStunsLeft,0);assert.equal(scoreSnapshot(game,p).stop,1);
});
test("visible frontal aim, sufficient battery and actual immunity determine expert beam spending",()=>{
 const {game,p,h}=fixture("dorm");
 assert(botDefensiveBeam(game,p,h));
 h.yaw=-Math.PI/2;assert(!botDefensiveBeam(game,p,h));h.yaw=Math.PI/2;
 activeLight(p).battery=10;assert(!botDefensiveBeam(game,p,h));
 p.beamCharge=1;assert(botDefensiveBeam(game,p,h));
 h.beamRest=5;assert(!botDefensiveBeam(game,p,h));
});
