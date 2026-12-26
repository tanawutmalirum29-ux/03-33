// Three independent network-style input streams in one host. Queue in the
// service gallery, run out both sides of RF-002 and meet at the west mast.
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {ROOF,hospitalClear,hospitalPlans} from "../src/hospital-plan.js";
import {hospitalDoorAction,toggleHospitalDoor} from "../src/hospital.js";
const g=newGame([0,1,2],{map:"hospital",questEnabled:true,ghostSlot:2,spawnRandom:()=>.5});
const actors=[g.players[0],g.players[1],g.ghost],dt=.025;
const door=hospitalPlans[ROOF].doors.find(d=>d.id==="RF-002-door-1");
const path=[
 [[39.23,-18],[39.23,-13.8],[37,-12.7],[37,-6.4],[31,-6.4],[27,-10.1],[27,-13.9]],
 [[38.86,-19.3],[38.86,-13.31],[37.42,-12],[37.4,-6.86],[32,-6.86],[30.78,-10.15],[30.78,-14.35],[28,-14.35]],
 [[39.33,-20.6],[39.33,-13.97],[37,-11.76],[37,-6.1],[31,-6.1],[27.47,-10.32],[27.47,-13.5]]
];
const lengths=[0,0,0],indices=[1,1,1];
for(const [i,p] of actors.entries()){
  const [x,z]=path[i][0];
  Object.assign(p,{x,z,floor:ROOF});
  assert(hospitalClear(x,z,ROOF,g));
}
Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0});
let locked=0,total=0,nearest=Infinity;
for(let tick=0;tick<900;tick++){
  const inputs={},last=[];
  for(const [i,p] of actors.entries()){
    if(path[i][indices[i]]){
      const [x,z]=path[i][indices[i]];
      if(Math.hypot(p.x-x,p.z-z)<.05)indices[i]++;
    }
    const [x,z]=path[i][indices[i]]??[p.x,p.z],range=Math.hypot(p.x-x,p.z-z);
    inputs[i]={yaw:Math.atan2(p.x-x,p.z-z),pitch:0,right:0,run:false,forward:Math.min(i===2?.56:.91,range*8)};
    last.push([p.x,p.z]);
  }
  step(g,inputs,dt);total++;
  for(const [i,p] of actors.entries()){
    assert(!g.result&&!p.transit&&p.floor===ROOF&&hospitalClear(p.x,p.z,ROOF,g));
    const d=Math.hypot(p.x-last[i][0],p.z-last[i][1]);
    assert(d<.175);lengths[i]+=d;
    for(const q of actors.slice(i+1))nearest=Math.min(nearest,Math.hypot(p.x-q.x,p.z-q.z));
  }
  if(Math.abs(actors[0].z-door.z)<.2&&Math.hypot(actors[1].x-door.x,actors[1].z-door.z)<1.33){
    assert.equal(hospitalDoorAction(g,actors[1],door.id).kind,"locked");
    assert(!toggleHospitalDoor(g,actors[1],door.id));locked++;
  }
  if(indices.every((n,i)=>n===path[i].length))break;
}
console.log(JSON.stringify({path,indices,total,locked,lengths,nearest,ends:actors.map(p=>[p.x,p.z])}));
assert(locked>0&&indices.every((n,i)=>n===path[i].length));
