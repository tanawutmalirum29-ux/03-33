// Machine-readable companions for the floor plans. Run from the candidate
// checkout after check-hospital-f2-actions.mjs. All positions in world metres.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {F2,hospitalPlans} from "../src/hospital-plan.js";
import {hospitalDependencyTasks,hospitalEscapePlans} from "../src/hospital.js";
import {newGame} from "../src/game.js";
import {routes} from "../src/hospital-inpatients.js";
const [root,log]=process.argv.slice(2);
const previous=(await import(pathToFileURL(resolve(root,"src/hospital-plan.js")))).hospitalPlans[F2];
const plan=hospitalPlans[F2],actions=readFileSync(log,"utf8").trim().split("\n").map(s=>JSON.parse(s));
const jobs=[];
for(const row of actions.filter(q=>q.n===8)){
  const random=Math.random;
  let seed=row.seed,h;
  try{
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    h=newGame(Array.from({length:8},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5}).hospital;
  }finally{Math.random=random;}
  const q=row.id.includes(":route:")?hospitalEscapePlans(h)[1].prep[+row.id.at(-1)]:
    hospitalDependencyTasks(h).find(t=>t.id===row.id).task;
  assert.equal(plan.rooms[q.id].code,row.room);
  assert.equal(q.questType,row.type);
  const {x,z,title}=q;
  jobs.push({room:row.room,id:row.id,type:row.type,title,x,z});
}
const vents=p=>p.ports.filter(q=>q.kind==="vent").map(q=>({
  from:p.rooms.find(r=>Math.abs(r.x-q.x)<r.w/2&&Math.abs(r.z-q.z)<r.d/2).code,
  to:p.rooms.find(r=>r.name===q.name).code,...q
}));
const rooms=plan.rooms.map(r=>({
  ...r,beforeWidth:previous.rooms[r.id].w,
  equipment:plan.props.filter(p=>p.roomName===r.name).map(({model,variant,x,z,w,d})=>({model,variant,x,z,w,d})),
  jobs:jobs.filter(q=>q.room===r.code)
}));
assert.equal(jobs.length,27);
const inventory={rooms,routes,doors:plan.doors,vents:vents(plan),priorVents:vents(previous),
  devices:plan.ports.filter(q=>q.kind!=="vent").map(({kind,core,x,z,to})=>({kind,core:core?.id,x,z,to})),
  wallCount:plan.walls.length,spots:plan.spots.length,existingSpots:previous.spots.length};
console.log(JSON.stringify(inventory,(_,v)=>typeof v==="number"?+v.toFixed(5):v,2));
