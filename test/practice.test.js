import test from "node:test";
import assert from "node:assert/strict";
import { practiceOptions, practicePerks, createPracticeGame } from "../src/practice.js";
import { newGame, step } from "../src/game.js";
import { clear } from "../src/floor.js";

test("training validates role, professions, ghost, difficulty, bot count and eligible perk",()=>{
 assert.deepEqual(practiceOptions({side:"other",job:"bad",ghostType:"bad",difficulty:"no",count:99,perk:"golden"}),{side:"human",job:"runner",ghostType:"warden",difficulty:"normal",count:3,perk:null,humanPerk:"composure"});
 assert.equal(practiceOptions({side:"ghost",count:0,perk:"doom"}).count,1);
 assert(!practicePerks({side:"ghost",count:1}).includes("doom"));
 assert(!practicePerks({side:"ghost",ghostType:"doll",count:4}).includes("restless"));
 assert.equal(practiceOptions({side:"ghost",ghostType:"doll",perk:"restless"}).perk,"lightborn");
 assert.equal(practiceOptions({side:"ghost",ghostType:"blackout",perk:"restless"}).perk,"restless");
});
test("all ghost types train with the real ghost as host, correct bots, and valid spawn",()=>{
 for(const type of ["warden","doll","blackout"]){
  const g=createPracticeGame({side:"ghost",ghostType:type,count:4,perk:"golden",difficulty:"hard"});
  assert.equal(g.ghost.slot,0);assert(g.ghost.active);assert.equal(g.ghost.delay,0);
  assert.equal(g.ghost.type,type);assert.equal(g.ghost.perk,"golden");assert.equal(g.ghost.difficulty,"hard");
  assert.equal(Object.keys(g.players).length,4);assert(Object.values(g.players).every(p=>p.bot&&p.lives===2));
  assert(clear(g.ghost.x,g.ghost.z,g.ghost.floor,false,false,g));assert(g.rescuePilot);
 }
});
test("human practice uses normal career, independent AI and same two lives; normal story remains untouched",()=>{
 const g=createPracticeGame({side:"human",job:"medic",ghostType:"blackout",count:2});
 assert.equal(g.ghost.slot,null);assert(g.ghost.active);assert.equal(g.players[0].job,"medic");assert(!g.players[0].bot);
 assert(g.players[1].bot&&g.players[2].bot);assert.equal(g.players[0].lives,2);
 assert.equal(new Set(Object.values(g.players).map(p=>p.job)).size,3);
 assert(g.rescuePilot);assert(!g.practice.perk);
 const normal=newGame([0]);
 assert(!normal.ghost.active);assert(!normal.practice);
});
test("restarting practice creates a fresh world rather than mutating existing game",()=>{
 const o={side:"ghost",ghostType:"warden",count:2,perk:"golden"};
 const g=createPracticeGame(o);step(g,{0:{yaw:Math.PI,forward:1,right:0,pitch:0,run:false}},.025);
 g.ghost.catches=9;g.players[1].lives=0;
 const h=createPracticeGame(g.practice);assert.equal(h.ghost.catches,0);assert.equal(h.players[1].lives,2);
 assert.equal(h.ghost.perk,"golden");
});
test("each eligible ghost perk can be selected in practice and uses authoritative rules",()=>{
 for(const ghostType of ["warden","doll","blackout"]){
  const options={side:"ghost",ghostType,count:4};
  for(const perk of practicePerks(options)){
   const g=createPracticeGame({...options,perk});
   assert.equal(g.ghost.perk,perk);
   assert(g.ghost.active);
   assert.equal(g.ghost.attack,null);
   assert.equal(g.ghost.recharge,0);
   assert.equal(g.ghost.perkRecharge||0,0);
  }
 }
});
