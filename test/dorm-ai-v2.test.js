import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step } from "../src/game.js";
import { dormSurvivor,selectDormGhostTarget,solveDormView,setDormSimulationRoute,observeDormBotAllocation } from "../src/dorm-ai.js";
import { boardFor,puzzleView,advanceBoard,press } from "../src/dorm-puzzles.js";
import { tasks, available } from "../src/dorm-quests.js";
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
test("all Dorm task boards complete via displayed views and normal host board presses",()=>{
  const g=newGame([0,1,2,3],{dormV2:true});g.dorm.power=0;g.dorm.spares=2;
  for(const id of Object.keys(tasks)){
    const b=boardFor(g,id),p={work:null};
    let done=false,attempts=0;
    while(!done&&attempts<8000){
      attempts++;advanceBoard(b,.05);
      p.work=puzzleView(g,b,145);
      const packet=solveDormView(g,p,.05);
      if(packet)done=press(g,b,packet.button);
    }
    assert.ok(done,id+" did not solve");
  }
});


test("benchmark route preference leaves all host route permissions and serialized state unchanged",()=>{
  const g=game([0,1]);
  g.dorm.done.push("report");
  const before=JSON.stringify(g);
  const keys=["frontKey","rearKey","fireKey"];
  assert.ok(keys.every(id=>available(g,id)));
  setDormSimulationRoute(g,"front");
  assert.equal(JSON.stringify(g),before);
  assert.ok(keys.every(id=>available(g,id)));
  setDormSimulationRoute(g,"rear");
  assert.equal(JSON.stringify(g),before);
  assert.throws(()=>setDormSimulationRoute(g,"unknown"));
  setDormSimulationRoute(g,null);
  assert.equal(JSON.stringify(g),before);
});

test("safe feasible rescue preempts an interruptible task without completing it",()=>{
  const g=newGame([0,1],{dormV2:true,rescuePilot:true}),p=pose(g.players[0],0,-8,1),q=pose(g.players[1],1,-8,1);
  q.downed={remaining:12,progress:0,helper:null};
  p.work={id:"safe",session:22,step:5};
  const input=dormSurvivor(g,p,.08);
  assert.deepEqual(input.work,{session:22,step:5,button:-1});
  assert.equal(p.work.id,"safe");assert.equal(g.dorm.done.length,0);
  delete p.work;
  const next=dormSurvivor(g,p,.08);
  assert.equal(next.use,true);
});
test("visible needed ward is selected via normal pickup input with no inventory mutation",()=>{
  const g=game([0]),p=pose(g.players[0],0,-8,1);
  p.items=p.items.filter(item=>item.type!=="ward");
  const ward={id:999,type:"ward"};
  g.drops.push({x:1,z:-8,floor:1,v2:true,item:ward});
  const before=JSON.stringify(p.items);
  const input=dormSurvivor(g,p,.08);
  assert.equal(input.use,ward.id);
  assert.equal(JSON.stringify(p.items),before);
});

test("allocation snapshot is read-only and reflects the actual reserved work",()=>{
  const g=game([0]),p=g.players[0];
  const before=JSON.stringify(g);
  assert.equal(observeDormBotAllocation(g,p).objective,false);
  assert.equal(JSON.stringify(g),before);
  dormSurvivor(g,p,.08);
  const snapshot=observeDormBotAllocation(g,p);
  assert.equal(snapshot.kind,"work");
  assert.equal(snapshot.objective,true);
  const actual=observeDormBotAllocation(g,p).key;
  snapshot.key="tamper";
  assert.equal(observeDormBotAllocation(g,p).key,actual);
  assert.equal(JSON.stringify(g),before);
});

test("expert Dorm keeps work when an ally is about to finish self rescue, but helps an early recovery",async()=>{
 const {beginDown,toggleSelfRevive}=await import("../src/rescue.js");
 const g=newGame([0,1],{dormV2:true,rescuePilot:true,selfRevive:true,difficulty:"expert"}),p=pose(g.players[0],0,-8,1),q=pose(g.players[1],1,-8,1);
 g.ghost.active=false;q.lives=1;assert(beginDown(g,q,{x:q.x,z:q.z,floor:q.floor}));assert(toggleSelfRevive(g,q));
 q.downed.progress=4.95;p.work={id:"safe",session:22,step:5};
 const input=dormSurvivor(g,p,.08);assert.notEqual(input.work?.button,-1);
 g.team.time+=1;q.downed.progress=1;
 const next=dormSurvivor(g,p,.08);assert.equal(next.work?.button,-1);
});
