import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {cursedDollAction,cursedDollsFor,cursedDollStatus,tickCursedDolls,botCursedDoll,advanceCursedSwap} from "../src/cursed-doll.js";
function fixture(level="expert"){
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,hunters:[{role:"cursedDoll"}],huntersLevel:level,survivorsLevel:"hard"});
 const g=game.ghost;
 Object.assign(g,{x:-8.1625,z:-1,floor:3,yaw:Math.PI/2,active:true,wakeRemaining:0,delay:0,stun:0,power:0});
 for(const p of Object.values(game.players))Object.assign(p,{x:0,z:12.8,floor:1,shield:0});
 tickCursedDolls(game,20.1);assert.ok(cursedDollAction(game,g,{index:0,seq:1}));
 const d=cursedDollsFor(game,g)[0];
 Object.assign(game.players[0],{x:d.x+1,z:d.z,floor:d.floor,shield:0});
 Object.assign(g,{x:14.5699,z:-12.40196,floor:3});
 g.trail={x:14.57,z:-10.75,floor:3,kind:"storage",ttl:4};
 g.noises=[{kind:"walk",ttl:1}];g.search=null;
 assert.ok(cursedDollStatus(game,g)[0].signal>=.78);
 return {game,g,d};
}
test("expert Lilith uses a strong owned-doll glow after a stalled weak cue, with normal swap time",()=>{
 const {game,g,d}=fixture();
 assert.equal(botCursedDoll(game,g,false),false);
 tickCursedDolls(game,1.5);
 assert.ok(botCursedDoll(game,g,false));assert.equal(g.cursedSwapRemaining,1);
 assert.notEqual(g.x,d.x);
 advanceCursedSwap(game,g,.5);assert.notEqual(g.x,d.x);
 advanceCursedSwap(game,g,.5);assert.equal(g.x,d.x);assert.equal(g.z,d.z);
 const status=cursedDollStatus(game,g);
 assert.equal(status[0].remaining,10);assert.equal(status[0].ready,false);
 assert.equal(status[1].locked,true);assert.equal(status[1].ready,false);
});
test("direct sight, important noise, weak signal, motion and lower tier retain the existing priority",()=>{
 for(const kind of ["direct","quest","weak","moving","hard"]){
  const {game,g,d}=fixture(kind==="hard"?"hard":"expert");
  assert.equal(botCursedDoll(game,g,false),false);
  tickCursedDolls(game,1.5);
  if(kind==="quest")g.noises.push({kind:"questFail",ttl:1});
  if(kind==="weak")game.players[0].x=d.x+4;
  if(kind==="moving")g.x-=1;
  assert.equal(botCursedDoll(game,g,kind==="direct"),false,kind);
  assert.equal(g.cursedSwapRemaining,undefined,kind);
 }
});
