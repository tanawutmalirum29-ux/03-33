import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {advanceRound} from "../src/team-round.js";
import {botBreakObstructingPallet,nearestBreak,ROMAN_WALL} from "../src/roman-wall.js";
import {dormClear} from "../src/dorm-path.js";
function fixture(tier="expert"){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:tier,hunters:[{role:"shadow",perk:"restless"}]});
 const g=game.ghost;
 Object.assign(g,{x:-9.500000000000002,z:1.2476050961422165,floor:1,yaw:Math.PI,active:true,delay:0,stun:0,frozen:0,wakeRemaining:0,hearts:2,skillLock:0,recharge:100,roam:null,trail:{x:-13.053384949517069,z:-1.4933221169718478,floor:1,ttl:7.4,slot:"2",score:1,v2:true}});
 for(const p of Object.values(game.players))Object.assign(p,{bot:false,floor:3});
 const w={id:700101,code:"P01",floor:1,x:-10,z:0,axis:"z",width:1.88,ax:-10,az:-.94,bx:-10,bz:.94,landing:.73,pallet:true,hinge:"negative"};
 game.romanWalls=[w];game.pallets={[w.id]:{remaining:0,landed:true}};
 return {game,g,w};
}
test("Vesper follows the actual blocked P01 route and turns to break the board",()=>{
 const {game,g,w}=fixture();
 assert(dormClear(game,g.x,g.z,g.floor));assert(!g.breakWall);
 const point={x:g.x,z:g.z,floor:g.floor};let elapsed=0,started=false,breakPoint=null;
 for(let i=0;i<180;i++){
  advanceRound(game,{},.025);elapsed+=.025;
  if(g.breakWall){started=true;assert.equal(g.breakWall.id,w.id);assert(g.breakWall.duration>=ROMAN_WALL.breakTime-1e-8);breakPoint??={x:g.x,z:g.z};assert.equal(g.x,breakPoint.x);assert.equal(g.z,breakPoint.z);}
  if(!game.romanWalls.length)break;
 }
 assert(started);assert(Math.hypot(g.x-point.x,g.z-point.z)>.08,"legal approach before beginning break");assert.equal(game.romanWalls.length,0);assert(elapsed>=ROMAN_WALL.breakTime);
 assert(game.pallets[w.id].broken);
});
test("Local board break refuses directions which do not intersect the real board",()=>{
 const {game,g}=fixture();
 assert.equal(botBreakObstructingPallet(game,g,{forward:1,routeStep:{x:-8,z:2,floor:1}}),false);
 assert(!g.breakWall);
});

test("Hard Vesper leaves the reproduced P02 corner instead of waiting through the round",()=>{
 const {game,g}=fixture("hard");Object.assign(g,{x:9.496407859779046,z:4.836215379654938,floor:1,yaw:.021928581691733395,hearts:3,roam:{x:15.02,z:6,floor:1,v2:true},roamClock:0,trail:null});
 const w={id:700102,code:"P02",floor:1,x:10,z:6,axis:"z",width:1.88,ax:10,az:5.06,bx:10,bz:6.94,landing:.73,pallet:true,hinge:"positive"};
 game.romanWalls=[w];game.pallets={[w.id]:{remaining:0,landed:true}};
 let started=false,elapsed=0;const start={x:g.x,z:g.z};
 for(let i=0;i<220;i++){
   advanceRound(game,{},.025);elapsed+=.025;
   if(g.breakWall){started=true;assert.equal(g.breakWall.id,w.id);assert(g.breakWall.duration>=ROMAN_WALL.breakTime-1e-8);}
   if(!game.romanWalls.length||Math.hypot(g.x-start.x,g.z-start.z)>2.5)break;
 }
 assert(Math.hypot(g.x-start.x,g.z-start.z)>2.5||started&&!game.romanWalls.length,"legally leaves the corner or destroys the board");
 if(!game.romanWalls.length){assert(started);assert(elapsed>=ROMAN_WALL.breakTime);assert(game.pallets[w.id].broken);}
});

test("Hard Vesper does not reroll an unreachable P02 patrol after measured immobility",()=>{
 const original=Math.random;
 for(const seed of [9,10,11,26,42,58,74,90,106,122,138,154]){
  let r=seed;Math.random=()=>((r=(Math.imul(r,1664525)+1013904223)>>>0)/2**32);
  try{
   const {game,g}=fixture("hard");Object.assign(g,{x:9.496407859779046,z:4.836215379654938,floor:1,yaw:.021928581691733395,hearts:3,roam:{x:15.02,z:6,floor:1,v2:true},roamClock:0,trail:null});
   const w={id:700102,code:"P02",floor:1,x:10,z:6,axis:"z",width:1.88,ax:10,az:5.06,bx:10,bz:6.94,landing:.73,pallet:true,hinge:"positive"};
   game.romanWalls=[w];game.pallets={[w.id]:{remaining:0,landed:true}};
   const start={x:g.x,z:g.z};let started=false;
   for(let i=0;i<220;i++){
    advanceRound(game,{},.025);
    if(g.breakWall){started=true;assert.equal(g.breakWall.id,w.id);}
    assert(dormClear(game,g.x,g.z,g.floor),"never move through a board or wall");
    if(!game.romanWalls.length||Math.hypot(g.x-start.x,g.z-start.z)>2.5)break;
   }
   assert(Math.hypot(g.x-start.x,g.z-start.z)>2.5||started&&!game.romanWalls.length,"seed "+seed+" leaves blocked corner");
  }finally{Math.random=original;}
 }
});
