// node scripts/check-hospital-rf-compat.mjs ../checkout-of-pr-head
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import * as next from "../src/hospital-plan.js";
import * as host from "../src/hospital.js";
const fromBase=f=>import(pathToFileURL(resolve(process.argv[2],"src",f+".js")));
const before=await fromBase("hospital-plan"),priorHost=await fromBase("hospital");
const {ROOF,hospitalPlans}=next,old=before.hospitalPlans[ROOF],roof=hospitalPlans[ROOF];
for(const floor of [next.B,next.F1,next.F2])assert.deepEqual(hospitalPlans[floor],before.hospitalPlans[floor]);
for(const k of ["outlines","cores","elevators","pad"])assert.deepEqual(next[k],before[k]);
for(const k of ["ports","devices"])assert.deepEqual(roof[k],old[k]);
assert.deepEqual(roof.walls.filter(w=>w.cover||w.edge),old.walls.filter(w=>w.cover||w.edge));
assert.equal(roof.rooms.length,old.rooms.length);
for(const r of roof.rooms)for(const k of ["x","z","w","d","dir","name","code","id","doors","entry","station","spawn","warp","hides"])
  assert.deepEqual(r[k],old.rooms[r.id][k],r.code+" "+k);
const moved=[];
assert.equal(roof.spots.length,old.spots.length);
for(const [i,q] of roof.spots.entries()){
  const p=old.spots[i];
  if(q.x!==p.x){
    assert.match(p.door,/^RF-00[124567]-door-1$/);
    assert(Math.abs(q.x-p.x-2.16)<1e-6);
    moved.push({id:q.id,door:q.door,x0:p.x,x1:q.x,z:q.z});
  }
  assert.deepEqual(q,{...p,x:q.x});
}
assert.equal(moved.length,6);
const checks=["hospitalScenario","MINIMUM_ESCAPE_SECONDS","escapePlans","questEscapePlans","chapters"];
for(const k of checks){assert(k in host);assert.deepEqual(host[k],priorHost[k],k);}
console.log(JSON.stringify({equal:[10,11,12],anchors:roof.rooms.length,ports:roof.ports.length,spots:roof.spots.length,moved,checks}));
