// Rebuild the dimensional audit from the candidate loaded by the host.
// One component must reach the entire sampling grid, even behind lockers.
import assert from "node:assert/strict";
import {ROOF,hospitalPlans,outlines,hospitalClear,pad} from "../src/hospital-plan.js";
import {roofLanes} from "../src/hospital-roof.js";
const plan=hospitalPlans[ROOF],rim=outlines[ROOF];
const area=rim.reduce((s,[x,z],i)=>{const [a,b]=rim[(i+1)%rim.length];return s+(x*b-z*a)/2;},0);
const cells=new Set();
for(let x=-480;x<=480;x++)for(let z=-370;z<=390;z++)
  if(hospitalClear(x/10,z/10,ROOF))cells.add(x*2048+z);
const all=cells.size,queue=[pad.x*10*2048+pad.z*10];assert(cells.delete(queue[0]));
for(const k of queue)for(const d of [1,-1,2048,-2048])if(cells.delete(k+d))queue.push(k+d);
assert.equal(cells.size,0);
const {rooms,doors,props,spots,ports}=plan;
console.log(JSON.stringify({area,roomArea:rooms.reduce((s,r)=>s+r.w*r.d,0),grid:.1,all,reached:queue.length,
  pad,rooms,props,ports,doors,spots,lanes:roofLanes,cover:plan.walls.filter(q=>q.cover)},(_,v)=>typeof v==="number"?+v.toFixed(5):v,2));
