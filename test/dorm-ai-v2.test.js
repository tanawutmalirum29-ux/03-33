import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step } from "../src/game.js";
import { dormSurvivor,selectDormGhostTarget,solveDormView } from "../src/dorm-ai.js";
import { boardFor,puzzleView,advanceBoard,press } from "../src/dorm-puzzles.js";
import { sites } from "../src/dorm-plan.js";
import { dormClear } from "../src/dorm-path.js";
import { sight } from "../src/floor.js";

const game=(slots=[0,1])=>newGame(slots,{dormV2:true,spawnRandom:()=>.37,botSlots:slots});
const pose=(p,x,z,floor=1)=>Object.assign(p,{x,z,floor,v2:true});
test("Dorm hunter prioritizes the closer visible actor and ignores hidden and different-floor actors",()=>{
  const g=game([0,1,2]),h=pose(g.ghost,0,-8,1),a=pose(g.players[0],2,-8,1),b=pose(g.players[1],1,-8,1),c=pose(g.players[2],.1,-8,2);
  assert.ok(sight(h,a,g)&&sight(h,b,g));
  let team=Object.entries(g.players);
  assert.equal(selectDormGhostTarget(g,team)?.[0],"1");
  b.hidden=201;
  assert.equal(selectDormGhostTarget(g,team)?.[0],"0");
  a.escaped=true;
  assert.equal(selectDormGhostTarget(g,team),undefined);
  c.floor=1;c.hidden=0;
  assert.equal(selectDormGhostTarget(g,team)?.[0],"2");
});
test("unarmed survivor outputs real movement away from a visible ghost, not fake work completion",()=>{
  const g=game([0]),p=pose(g.players[0],0,-8,1),h=pose(g.ghost,2,-8,1);
  Object.assign(h,{active:true,delay:0,wakeRemaining:0});
  p.items=[];p.recharge=9;
  assert.ok(sight(p,h,g));
  const at=dormSurvivor(g,p,.05);
  assert.ok(at.forward||at.right);
  assert.equal(at.ward,undefined);
  assert.equal(at.work,undefined);
  const nx=p.x-Math.sin(at.yaw)*at.forward*.2;
  assert.ok(nx<p.x||Math.abs(Math.cos(at.yaw)*at.forward)>.25);
  assert.equal(g.dorm.done.length,0);
});
test("distinct free survivor bots do not set off toward the same task",()=>{
  const g=game([0,1]),a=g.players[0],b=g.players[1];
  Object.assign(a,sites["ห้องช่าง"].stand);Object.assign(b,sites["ห้องช่าง"].stand);
  const one=dormSurvivor(g,a,.05),two=dormSurvivor(g,b,.05);
  assert.equal(one.use,true);
  assert.ok(two.use!==true||Math.abs(one.yaw-two.yaw)>.05);
});
test("all 12 physical puzzle types complete via displayed views and normal host board presses",()=>{
  const g=game([0]);g.dorm.power=0;g.dorm.spares=2;
  for(const id of ["tools","breaker","roll","footage","photo","bell1","safe","unlock","tape","report","front","fire"]){
    const b=boardFor(g,id),p={work:null};
    let done=false,attempts=0;
    while(!done&&attempts<2400){
      attempts++;advanceBoard(b,.05);
      p.work=puzzleView(g,b,145);
      const packet=solveDormView(g,p,.05);
      if(packet)done=press(g,b,packet.button);
    }
    assert.ok(done,id+" did not solve");
  }
});
