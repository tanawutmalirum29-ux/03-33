import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {hospitalNavigateInput,hospitalWaypoint} from "../src/hospital-bot.js";
import {hospitalPlan,hospitalClear} from "../src/hospital-plan.js";
test("B1 bot walks the real 3cm alignment step around a parked car before climbing stairs",()=>{
 const g=newGame([0,8],{map:"hospital",mapScope:"standard",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5}),p=g.players[0];
 const dt=.025,goal={x:21.5,z:17.42,floor:11};
 // Exact stuck pose reproduced in seed 31015 after 50 s of ordinary AI
 // navigation. The fixture does not relocate the actor once play starts.
 Object.assign(p,{x:22.99587540481489,z:15.032332739965016,floor:10});
 const stairs=hospitalPlan(g.hospital,10).ports.find(q=>q.kind==="stairs"&&q.x>0&&q.z>0);
 const next=hospitalWaypoint(p,stairs,g);
 assert.equal(next.x,23);assert.equal(next.z,15);
 assert(Math.hypot(p.x-next.x,p.z-next.z)<.035);
 assert(hospitalClear(p.x,p.z,p.floor,g));
 const input=hospitalNavigateInput(g,p,goal,dt);
 assert(Math.hypot(input.forward,input.right)>0,"must complete the small grid alignment step");
 let climbed=false;
 for(let i=0;i<2200;i++){
  step(g,{0:hospitalNavigateInput(g,p,goal,dt),8:{yaw:0,pitch:0,forward:0,right:0,light:false}},dt);
  if(p.floor===11){climbed=true;break;}
 }
 assert(climbed,"actual collision and stair movement reaches the other floor");
});
