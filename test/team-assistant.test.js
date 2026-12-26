import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,removePlayer,stateFor } from "../src/game.js";
import { createRoom,addBot,syncMembers } from "../src/room.js";
import { applyTeamMessage } from "../src/team-play.js";
import { assistantMode } from "../src/human-bot.js";
const idle={yaw:0,pitch:0,light:false,forward:0,right:0,run:false};
const make=(seed,difficulty)=>{
  const old=Math.random;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  try{
    const r=createRoom(difficulty);for(let i=0;i<3;i++)addBot(r);syncMembers(r,[]);
    return newGame(r.slots,{...r,investigation:true});
  }finally{Math.random=old}
};
test("20 formerly gated rounds now pick up the first fuse automatically, at normal and hard",()=>{
  for(const d of ["normal","hard"])for(let seed=1;seed<=10;seed++){
    const g=make(seed,d);
    assert.equal(g.botMode,"free");
    for(let n=0;n<40*75&&(!g.ghost.active||!g.fuses.some(f=>f.taken));n++)step(g,{0:{...idle}},.025);
    assert(g.ghost.active,d+" "+seed);assert(g.fuses.some(f=>f.taken));
    assert.deepEqual(g.team.waiting,{});assert.deepEqual(g.team.orders,{});
  }
});
test("old follow/stay packets cannot divert bots and removing a human preserves autonomy",()=>{
  const g=make(17,"normal"),slot=Object.keys(g.players).map(Number).find(i=>i!==0);
  assert(!assistantMode(g));
  for(const kind of ["follow","stay"])assert(!applyTeamMessage(g,0,{type:"order",bot:slot,kind}).ok);
  g.team.orders[slot]={kind:"stay",owner:0};g.team.waiting[slot]={kind:"fuse"};g.botMode="assistant";
  for(let n=0;n<40*5;n++)step(g,{0:{...idle}},.025);
  assert.equal(g.botMode,"free");assert.equal(g.team.orders[slot],undefined);assert.equal(g.team.waiting[slot],undefined);
  removePlayer(g,0);assert(!assistantMode(g));assert.equal(g.botMode,"free");
});
test("team messages never reach the remote ghost or removed survivor; offers visible only to participants",()=>{
  const g=newGame([0,1,2,3],{ghostSlot:3,botSlots:[]});
  Object.assign(g.players[1],{x:g.players[0].x,z:g.players[0].z,floor:3});
  const id=g.players[0].items.find(i=>i.type==="ward").id;
  assert(applyTeamMessage(g,0,{type:"offer",to:1,itemId:id}).ok);
  assert.equal(Object.keys(stateFor(g,0).team.offers).length,1);
  assert.equal(Object.keys(stateFor(g,2).team.offers).length,0);
  assert.equal(stateFor(g,3).team,null);
  removePlayer(g,1);assert.equal(Object.keys(g.team.offers).length,0);
});
