// One journey per fresh host. Place one human-controlled actor at the
// reception spawn, park the opponent downstairs, then move by inputs only.
// This is a navigation test with the default open doors, not a timed round.
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {B,F1,hospitalPlans,hospitalClear} from "../src/hospital-plan.js";
import {hospitalTravel,startTravel,escapePlans,hospitalAction} from "../src/hospital.js";
const plan=hospitalPlans[F1],dt=.025;
const targets=[
  ...plan.rooms.map(q=>[q.code,"station",q.station]),
  ...plan.spots.filter(q=>q.kind==="hide").map(q=>[q.id,"hide",q]),
  ...plan.ports.map((q,i)=>[i,q.kind,q]),
  ...escapePlans.slice(0,2).map((q,i)=>[i,"gate",q.exit])
];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let errors=0;
for(const slot of [0,1])for(const [id,kind,q] of targets){
  const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
  const p=slot?g.ghost:g.players[0],target={x:q.x,z:q.z,floor:F1};
  Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
  Object.assign(slot?g.players[0]:g.ghost,hospitalPlans[B].rooms[0].spawn);
  Object.assign(p,plan.rooms[8].spawn);
  let steps=0,metres=0,status="reached";
  try{
    while(dist(p,target)>.055&&steps<3500){
      const next=hospitalWaypoint(p,target,g);
      assert(next,"no waypoint");
      const last={x:p.x,z:p.z},yaw=Math.atan2(p.x-next.x,p.z-next.z);
      const move={yaw,pitch:0,forward:Math.min(1,dist(p,next)*8),right:0,run:false,light:false};
      step(g,{[slot]:move},dt);
      assert(!g.result&&p.floor===F1&&hospitalClear(p.x,p.z,F1,g));
      steps++;metres+=dist(last,p);
    }
    assert(dist(p,target)<.06,"stalled");
    if(kind==="gate"){
      if(!slot)assert.equal(hospitalAction(g,p)?.kind,"locked");
      step(g,{[slot]:{yaw:0,pitch:0,forward:0,right:0,use:true}},dt);
      assert(!g.result&&!g.hospital.routes?.length&&Object.keys(g.hospital.routeReadyAt).length===0);
      status="locked";
    }else if(kind==="vent"&&slot){
      assert.equal(startTravel(g,p,true),false);status="denied";
    }else if(q.end||kind==="lift"){
      if(kind==="lift"||kind==="ramp"){
        assert.equal(hospitalTravel(g,p)?.kind,"locked");g.installed=2;
      }
      assert.equal(hospitalTravel(g,p).port,q);
      assert(startTravel(g,p,kind==="lift"?"lift:"+B:true));
      for(let i=0;i<600&&p.transit;i++)step(g,{},dt);
      assert(!p.transit&&p.floor===(q.end?.floor??B)&&hospitalClear(p.x,p.z,p.floor,g));
      status="arrived";
    }
    console.log(JSON.stringify({slot,kind,id,x:q.x,z:q.z,steps,metres:+metres.toFixed(2),status}));
  }catch(e){
    errors++;
    console.error(JSON.stringify({slot,kind,id,target,x:p.x,z:p.z,steps,message:e.message.slice(0,220)}));
  }
}
assert.equal(errors,0);
