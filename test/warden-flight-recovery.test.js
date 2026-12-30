import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {stairAt} from "../src/dorm-plan.js";
import {dormClear} from "../src/dorm-path.js";
test("Hard Standard Warden leaves the actual idle B half-flight by walking",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"warden",perk:"bloodlust"}]});
 const g=game.ghost;
 Object.assign(g,{x:19.98,z:-9.4,floor:2,active:true,delay:0,stun:0,wakeRemaining:0,skillLock:0,roam:null,trail:null});
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:1});
 assert(stairAt(g));
 let gone=false;
 for(let i=0;i<240;i++){
  const before={x:g.x,z:g.z};
  advanceRound(game,{},.025);
  assert(Math.hypot(g.x-before.x,g.z-before.z)<.3);
  if(!stairAt(g)){gone=true;assert(dormClear(game,g.x,g.z,g.floor));break;}
 }
 assert(gone,"bot legitimately walked off the flight");
});
