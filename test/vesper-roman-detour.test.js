import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {dormClear,nextTurn} from "../src/dorm-path.js";
import {romanBreakRemaining} from "../src/roman-wall.js";
function setup(tier="expert"){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:tier,hunters:[{role:"shadow",perk:"restless"}]});
 const g=game.ghost;Object.assign(g,{x:4,z:-11.6625,floor:3,active:true,delay:0,stun:0,frozen:0,wakeRemaining:0,hearts:1,skillLock:0,recharge:100,roam:{x:8,z:9.8,floor:3,v2:true},roamClock:0,trail:null});
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:1});
 // Actual wall + body from the autonomous block13 match, before immunity elapses.
 game.romanWalls=[{ax:1.6276942300132617,az:-15.84398580135517,bx:5.226987100547713,bz:-8.146242458317298,floor:3,id:2,created:0}];
 return {game,g};
}
test("Expert Vesper avoids the genuinely blocked diagonal Roman wall grid anchor",()=>{
 const {game,g}=setup();assert.equal(g.difficulty,"expert");assert(romanBreakRemaining(game,game.romanWalls[0])>50);
 const step=nextTurn(game,g,g.roam);
 assert(dormClear(game,step.x,step.z,step.floor,.25));
 assert(step.z<g.z,"take the clear detour, not the blocked anchor");
 const start={x:g.x,z:g.z};let travelled=0;
 for(let i=0;i<160;i++){
  const before={x:g.x,z:g.z,floor:g.floor};advanceRound(game,{},.025);
  assert(!g.vault,"ordinary legal walk");assert(!g.breakWall,"still immune");
  assert(dormClear(game,g.x,g.z,g.floor), "body stays legal");
  if(g.floor===before.floor)assert(Math.hypot(g.x-before.x,g.z-before.z)<.25);
  travelled=Math.hypot(g.x-start.x,g.z-start.z);
  if(travelled>2.5)break;
 }
 assert(travelled>2.5,"walk away from the obstruction");
 assert(game.romanWalls.some(w=>w.id===2));
});
test("Hard rank retains its established navigation in the exact reproduction",()=>{
 const {game,g}=setup("hard");
 const step=nextTurn(game,g,g.roam);
 assert.equal(step.z,-11.5);
});
