import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {botBreakObstructingRomanWall,nearestBreak,tickRomanBreak,ROMAN_WALL} from "../src/roman-wall.js";
function fixture(){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,hunters:[{role:"blackout"}],huntersLevel:"expert",survivorsLevel:"hard"});
 const g=game.ghost;
 Object.assign(g,{x:-1.8375,z:8.5,floor:3,active:true,wakeRemaining:0,delay:0,stun:0,power:0,yaw:-Math.PI/2});
 game.romanClock=61;
 game.romanWalls=[{id:1,ax:-5.800946775098415,az:8.275900283826296,bx:9.877691591339635,bz:10.52889808056566,floor:3,created:0}];
 return {game,g,walk:{forward:1,yaw:Math.PI/2,routeStep:{x:-2,z:8.5,floor:3}}};
}
test("blocked Nox turns to the actual wall and takes the full normal destruction time",()=>{
 const {game,g,walk}=fixture();
 assert.equal(nearestBreak(game,g),null);
 const start={x:g.x,z:g.z};
 assert.ok(botBreakObstructingRomanWall(game,g,walk));
 assert.equal(g.breakWall.duration,ROMAN_WALL.breakTime);
 for(let i=0;i<99;i++)tickRomanBreak(game,g,.025);
 assert.equal(game.romanWalls.length,1);
 tickRomanBreak(game,g,.025);
 assert.equal(game.romanWalls.length,0);
 assert.deepEqual({x:g.x,z:g.z},start);
});
test("does not break immune walls, other floors or walls away from the actual route",()=>{
 for(const reason of ["immune","floor","away","human","cloaked"]){
  const {game,g,walk}=fixture();
  if(reason==="immune")game.romanClock=59;
  if(reason==="floor")walk.routeStep.floor=2;
  if(reason==="away")walk.routeStep={x:g.x,z:g.z-1,floor:g.floor};
  if(reason==="human")g.slot=0;
  if(reason==="cloaked")g.power=1;
  assert.equal(botBreakObstructingRomanWall(game,g,walk),false,reason);
  assert.equal(game.romanWalls.length,1,reason);
  assert.equal(g.breakWall,undefined,reason);
 }
});
