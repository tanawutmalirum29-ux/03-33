import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {dormClear} from "../src/dorm-path.js";
import {romanBreakRemaining} from "../src/roman-wall.js";
test("Hard Warden reroutes a blocked Roman grid anchor after real contact",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"warden",perk:"bloodlust"}]});
 const g=game.ghost,pos={x:-5.3374999999999995,z:-18.5},goal={x:0,z:22.22,floor:1,v2:true};
 Object.assign(g,{...pos,floor:1,active:true,delay:0,stun:0,frozen:0,wakeRemaining:0,skillLock:0,recharge:100,roam:goal,roamClock:0,trail:null});
 game.romanWalls=[{ax:5.820346489345225,az:-23.72732530154783,bx:-11.413031931512416,bz:-16.242545858834994,id:1,created:0,floor:1}];
 game.romanClock=1;
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:3});
 assert(romanBreakRemaining(game,game.romanWalls[0])>50);
 let moved=false;
 for(let i=0;i<240;i++){
 const old={x:g.x,z:g.z};advanceRound(game,{},.025);
 assert(Math.hypot(g.x-old.x,g.z-old.z)<.3);assert(!g.breakWall&&!g.vault);assert(game.romanWalls.some(w=>w.id===1));assert(dormClear(game,g.x,g.z,g.floor));
 if(Math.hypot(g.x-pos.x,g.z-pos.z)>2.5){moved=true;break;}
 }
 assert(moved,"legal collision-safe detour from actual blocked start");
});
