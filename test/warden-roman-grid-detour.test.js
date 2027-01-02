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

test("Expert Warden uses the normal 2.5 second break at the reproduced blocked Roman leg",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"expert",hunters:[{role:"warden",perk:"bloodlust"}]});
 const g=game.ghost,pos={x:-8.543861691966805,z:-11.475},goal={x:15.02,z:0,floor:1,v2:true};
 Object.assign(g,{...pos,floor:1,active:true,delay:0,stun:0,frozen:0,wakeRemaining:0,skillLock:0,recharge:100,roam:goal,roamClock:0,trail:null,yaw:Math.PI/2});
 game.romanWalls=[{ax:-6.147926319334584,az:-12.560238407326336,bx:-11.932588469141614,bz:-10.799953805622355,floor:1,id:3,created:181.50000000002413}];
 game.romanClock=300;game.team.time=300;
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:3});
 assert.equal(romanBreakRemaining(game,game.romanWalls[0]),0);
 let began=null,ended=null;
 for(let i=0;i<200;i++){
  const old={x:g.x,z:g.z};advanceRound(game,{},.025);
  assert(Math.hypot(g.x-old.x,g.z-old.z)<.3);assert(!g.vault);
  assert(dormClear(game,g.x,g.z,g.floor));
  if(began==null&&g.breakWall?.id===3){began=game.team.time;assert.equal(g.breakWall.duration,2.5);}
  if(!game.romanWalls.some(w=>w.id===3)){ended=game.team.time;break;}
 }
 assert(began!=null&&ended!=null,"actual host uses the normal break action");
 assert(Math.abs(ended-began-2.5)<.051);
});
