import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {stairAt} from "../src/dorm-plan.js";
import {dormClear} from "../src/dorm-path.js";

test("Hard Standard Vesper without a route can walk out of the actual stuck A half-flight",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"shadow",perk:"restless"}]});
 const g=game.ghost;Object.assign(g,{x:-19.94347509028148,z:-10.341063440263724,floor:2,active:true,delay:0,stun:0,wakeRemaining:0,skillLock:0,recharge:100,roam:null,trail:null});
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:1});
 assert(stairAt(g));let gone=false;
 for(let i=0;i<240;i++){
  const old={x:g.x,z:g.z};advanceRound(game,{},.025);
  assert(Math.hypot(g.x-old.x,g.z-old.z)<.3);
  assert(!g.shadowActive&&!g.shadowRush);
  if(!stairAt(g)){gone=true;assert(dormClear(game,g.x,g.z,g.floor));break;}
 }
 assert(gone,"a legal half-flight foot is reachable");
});
