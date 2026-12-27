import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step } from "../src/game.js";
import { hospitalObjectiveInput,hospitalBotInput,hospitalHunt,hospitalWaypoint } from "../src/hospital-bot.js";
import { B,F1,hospitalClear,hospitalPlans } from "../src/hospital-plan.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import { chapters,escapePlans,escapeTasks } from "../src/hospital.js";
import { addItem,wardCount,lightCharge } from "../src/inventory.js";
import { actionAt } from "../src/story.js";
const round=(extra={})=>newGame([0],{map:"hospital",questEnabled:false,ghostSlot:8,...extra});
const place=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const dt=.05;

test("hospital pilot reaches a narrow B1 waypoint without overshooting into a parked car",()=>{
  // Reproduced in the active two-person parking escape (seed 4). The
  // original full-speed input hit the car beyond the valid grid node and
  // repeated rescues at the same coordinate until the round timed out.
  const g=round(),p=g.players[0],target=escapePlans[2].exit;
  // Prime the same cached shortcut from the preceding corridor segment.
  place(p,{x:-24.135,z:6.857,floor:B});
  const cached=hospitalWaypoint(p,target,g);
  assert.deepEqual([cached.x,cached.z],[-22,15]);
  place(p,{x:-22,z:14.813412543703691,floor:B});
  assert.ok(hospitalClear(p.x,p.z,B,g));
  const node=hospitalWaypoint(p,target,g);
  assert.deepEqual([node.x,node.z],[-22,15]);
  assert.ok(hospitalClear(-22,15,B,g));
  assert.equal(hospitalClear(-22,p.z+4.7*dt,B,g),false);
  const input=hospitalObjectiveInput(g,0,p,target,dt);
  assert.ok(Math.hypot(input.forward,input.right)>0&&Math.hypot(input.forward,input.right)<1);
  step(g,{0:input},dt);
  assert.ok(Math.abs(p.z-15)<1e-6);
  for(let i=0;i<1000&&Math.hypot(p.x-target.x,p.z-target.z)>1;i++)
    step(g,{0:hospitalObjectiveInput(g,0,p,target,dt)},dt);
  assert.ok(Math.hypot(p.x-target.x,p.z-target.z)<1.1);
});

test("hospital bot clears a full belt for a real quest fuse while preserving its emergency flashlight and carried fuse",()=>{
  const g=round(),p=g.players[0];g.hospital.chapter=1;
  const target=chapters[1][0];place(p,target);
  const carried=addItem(g,"fuse",p),empty=p.items.find(i=>i.type==="light");addItem(g,"ward",p);empty.battery=0;
  const spare=p.items.find(i=>i.type==="ward");
  assert.ok(spare);assert.equal(p.items.length,4);
  // The only flashlight still provides emergency light even at zero battery.
  assert.equal(hospitalObjectiveInput(g,0,p,target,dt).drop,spare.id);
  step(g,{0:hospitalObjectiveInput(g,0,p,target,dt)},dt);
  assert.ok(p.items.some(i=>i.id===carried.id));
  assert.ok(p.items.some(i=>i.id===empty.id));
  assert.ok(!p.items.some(i=>i.id===spare.id));assert.equal(p.items.length,3);
  const input=hospitalObjectiveInput(g,0,p,target,dt);
  assert.equal(input.use,true);
  step(g,{0:input},dt);
  assert.ok(g.fuses[0].taken);assert.ok(p.items.some(i=>i.id===carried.id));
  assert.ok(p.items.some(i=>i.id===empty.id));
});

test("one initial flashlight only: replacement stock cannot be collected or bait the hospital bot",()=>{
  const g=round(),p=g.players[0],target=chapters[0][0];
  assert.equal(g.drops.filter(d=>d.item.type==="light").length,0);
  assert.equal(p.items.filter(i=>i.type==="light").length,1);
  const light=p.items.find(i=>i.type==="light");light.battery=30;
  assert.equal(addItem(g,"light",p),null);
  const forged={x:p.x,z:p.z,floor:p.floor,item:{id:9999,type:"light",battery:120}};g.drops.push(forged);
  assert.notEqual(hospitalObjectiveInput(g,0,p,target,dt).use,forged.item.id);
  step(g,{0:{yaw:p.yaw,pitch:0,forward:0,right:0,use:forged.item.id}},dt);
  assert.equal(p.items.filter(i=>i.type==="light").length,1);
  assert.ok(g.drops.includes(forged));
  assert.equal(light.battery,30);
});

test("defense aims only at a visible hunter, preserves wards against immunity and spends real battery",()=>{
  const g=round(),p=g.players[0],hunter=g.ghost;
  place(p,{x:0,z:0,floor:F1});place(hunter,{x:0,z:-3,floor:F1});
  hunter.active=true;hunter.stunRest=2;
  const goal={x:8,z:0,floor:F1};
  let input=hospitalObjectiveInput(g,0,p,goal,dt);
  assert.equal(input.ward,undefined);assert.equal(input.light,false);
  hunter.stunRest=0;
  input=hospitalObjectiveInput(g,0,p,goal,dt);
  assert.equal(input.ward,true);
  step(g,{0:input},dt);
  assert.equal(wardCount(p),0);assert.ok(hunter.stun>0);
  hunter.stun=0;hunter.stunRest=0;hunter.yaw=0;hunter.delay=0;
  const before=lightCharge(p.items[0]),x=p.x;
  input=hospitalObjectiveInput(g,0,p,goal,dt);
  assert.equal(input.light,true);assert.ok(Math.abs(input.right)>.8);
  step(g,{0:input},dt);
  assert.ok(p.x>x);assert.ok(lightCharge(p.items[0])<before);
  place(hunter,{x:0,z:-3,floor:B});
  assert.equal(hospitalObjectiveInput(g,0,p,goal,dt).light,false);
});

test("teammate-started emergency preparation becomes a survivor bot goal; hunter patrol responds only to activated exits",()=>{
  const g=round(),p=g.players[0],route=escapePlans[1];
  completeCaseFixture(g.hospital);g.hospital.routeProgress[1]=1;
  const target=escapeTasks(g.hospital)[1];assert.equal(target,route.prep[1]);
  place(p,target);
  assert.equal(hospitalBotInput(g,0,p,dt).use,true);
  g.hospital.routeProgress[1]=2;g.hospital.exitOpenings[1]={elapsed:50,open:true,owner:null,point:{...route.exit}};
  const exit=route.exit;g.ghost.active=true;g.ghost.roam=null;
  const random=Math.random;Math.random=()=>0;
  try{hospitalHunt(g,[],dt,1);}finally{Math.random=random;}
  assert.deepEqual(g.ghost.roam,{x:exit.x,z:exit.z,floor:exit.floor});
});
