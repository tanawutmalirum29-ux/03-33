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
test("20 assistant rounds find but never take the first fuse when real survivors do nothing",()=>{
  for(const d of ["normal","hard"])for(let seed=1;seed<=10;seed++){
    const g=make(seed,d);
    for(let n=0;n<40*55;n++)step(g,{0:{...idle}},.025);
    assert(g.team.waiting&&Object.values(g.team.waiting).some(w=>w.kind==="fuse"),d+" "+seed);
    assert(!g.fuses.some(f=>f.taken),d+" "+seed);assert(!g.ghost.active);
    const w=Object.values(g.team.waiting).find(w=>w.kind==="fuse");
    const res=applyTeamMessage(g,0,{type:"order",bot:w.bot,kind:"approve"});
    assert(res.ok);for(let n=0;n<40*4&&!g.ghost.active;n++)step(g,{0:{...idle}},.025);
    assert(g.ghost.active,"the actual approved input picked up first fuse");
  }
});
test("manual order follow/stay uses real movement, disconnection releases ownership and assistant becomes autonomous",()=>{
  const g=make(17,"normal"),p=g.players[0],slot=Object.keys(g.players).map(Number).find(i=>i!==0),b=g.players[slot];
  assert(assistantMode(g));
  const follow=applyTeamMessage(g,0,{type:"order",bot:slot,kind:"follow"});assert(follow.ok);
  Object.assign(p,{x:0,z:-8,floor:3});
  for(let n=0;n<40*5;n++)step(g,{0:{...idle}},.025);
  assert(Math.hypot(p.x-b.x,p.z-b.z)<5.5);
  const stay=applyTeamMessage(g,0,{type:"order",bot:slot,kind:"stay"});assert(stay.ok);
  const pos={x:b.x,z:b.z};for(let n=0;n<80;n++)step(g,{0:{...idle}},.025);
  assert(Math.hypot(b.x-pos.x,b.z-pos.z)<.6);
  removePlayer(g,0);assert(!assistantMode(g));assert(!g.team.orders[slot]);
});
test("team messages never reach the remote ghost or removed survivor; offers visible only to participants",()=>{
  const g=newGame([0,1,2,3],{ghostSlot:3,botSlots:[]});
  Object.assign(g.players[1],{x:g.players[0].x,z:g.players[0].z,floor:3});
  const id=g.players[0].items[0].id;
  assert(applyTeamMessage(g,0,{type:"offer",to:1,itemId:id}).ok);
  assert.equal(Object.keys(stateFor(g,0).team.offers).length,1);
  assert.equal(Object.keys(stateFor(g,2).team.offers).length,0);
  assert.equal(stateFor(g,3).team,null);
  removePlayer(g,1);assert.equal(Object.keys(g.team.offers).length,0);
});
