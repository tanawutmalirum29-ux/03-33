import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {hospitalNavigateInput,hospitalWaypoint} from "../src/hospital-bot.js";
import {hospitalClear,walkHospital} from "../src/hospital-plan.js";

test("Full F2 legal trolley-side position connects to a route by ordinary sub-metre walking",()=>{
 const game=createBotArena({map:"hospital",mapScope:"full",survivorCount:8,hunterCount:2});
 const p=game.players["3"],start={x:26.867720100901735,z:2.076499513506728,floor:12};
 Object.assign(p,start,{job:"runner",yaw:1.5656510296073292});
 const goal={x:16.5,z:6.12,floor:12};
 assert(hospitalClear(p.x,p.z,p.floor,game));
 const first=hospitalWaypoint(p,goal,game);
 assert(first&&Math.hypot(first.x-p.x,first.z-p.z)<=1.2);
 const dt=.025;
 for(let i=0;i<300&&Math.hypot(p.x-goal.x,p.z-goal.z)>1;i++){
  const input=hospitalNavigateInput(game,p,goal,dt),{yaw,forward,right}=input;
  const dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*right)*3.8*dt,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*right)*3.8*dt;
  const before={x:p.x,z:p.z};walkHospital(game,p,dx,dz);
  assert(Math.hypot(p.x-before.x,p.z-before.z)<=3.8*dt+1e-7);
  assert(hospitalClear(p.x,p.z,p.floor,game));assert.equal(p.floor,12);
 }
 assert(Math.hypot(p.x-goal.x,p.z-goal.z)<1,"cannot stay stuck at trolley indefinitely");
});
