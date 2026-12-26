// Start a fresh host at a port. Outbound + return are one uninterrupted
// journey. Real inputs, default open doors. End by riding down to F2.
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {hospitalWaypoint} from "../src/hospital-bot.js";
import {B,F2,ROOF,hospitalPlans,hospitalClear,pad} from "../src/hospital-plan.js";
import {hospitalTravel,startTravel} from "../src/hospital.js";
const plan=hospitalPlans[ROOF],dt=.025;
const goals=[...plan.rooms.map(q=>[q.code,q.station]),["H",pad]];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let errors=0;
for(const slot of [0,1])for(const [i,port] of plan.ports.entries()){
  const targets=i?goals:[...goals,...plan.spots.map(q=>[q.kind+q.id,q])];
  for(const [id,q] of targets){
    const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:1,spawnRandom:()=>.5});
    const p=slot?g.ghost:g.players[0],origin={x:port.x,z:port.z,floor:ROOF};
    Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
    Object.assign(slot?g.players[0]:g.ghost,hospitalPlans[B].rooms[0].spawn);
    Object.assign(p,origin);
    let steps=0,metres=0;
    const walk=target=>{
      while(dist(p,target)>.055&&steps<6000){
        const next=hospitalWaypoint(p,target,g);assert(next,"no waypoint");
        const last={x:p.x,z:p.z};
        step(g,{[slot]:{yaw:Math.atan2(p.x-next.x,p.z-next.z),pitch:0,forward:Math.min(1,dist(p,next)*8),right:0,run:true}},dt);
        assert(!g.result&&!p.transit&&p.floor===ROOF&&hospitalClear(p.x,p.z,ROOF,g));
        assert(dist(last,p)<.23);steps++;metres+=dist(last,p);
      }
      assert(dist(p,target)<.06,"stalled");
      return +metres.toFixed(2);
    };
    try{
      const out=walk(q),round=walk(origin);
      if(port.kind==="lift"){
        assert.equal(hospitalTravel(g,p)?.kind,"locked");g.installed=2;
      }
      assert.equal(hospitalTravel(g,p).port,port);
      assert(startTravel(g,p,port.kind==="lift"?"lift:"+F2:true));
      for(let j=0;j<700&&p.transit;j++)step(g,{},dt);
      assert(!p.transit&&p.floor===F2&&hospitalClear(p.x,p.z,F2,g));
      console.log(JSON.stringify({slot,from:port.core?.id??port.name,id,steps,out,round,arrived:p.floor}));
    }catch(e){
      errors++;console.error(JSON.stringify({slot,i,id,x:p.x,z:p.z,steps,message:e.message.slice(0,200)}));
    }
  }
}
assert.equal(errors,0);
