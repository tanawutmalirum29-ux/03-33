import test from "node:test";
import assert from "node:assert/strict";
import {barriersNear,hospitalPlan} from "../src/hospital-plan.js";
import {hospitalProfiles} from "../src/map-scope.js";
// The old narrow phase, independent of the new broad-phase index.
function clearRay(a,b,boxes,r) {
 const dx=b.x-a.x||1e-8,dz=b.z-a.z||1e-8;
 for(const box of boxes) {
  if(box.cos!=null){
   const local=p=>({x:(p.x-box.x)*box.cos+(p.z-box.z)*box.sin,z:(p.z-box.z)*box.cos-(p.x-box.x)*box.sin});
   if(!clearRay(local(a),local(b),[{x:0,z:0,w:box.w,d:box.d}],r))return false;
   continue;
  }
  const x1=(box.x-box.w/2-r-a.x)/dx,x2=(box.x+box.w/2+r-a.x)/dx;
  const z1=(box.z-box.d/2-r-a.z)/dz,z2=(box.z+box.d/2+r-a.z)/dz;
  if(Math.max(0,Math.min(x1,x2),Math.min(z1,z2))<=Math.min(1,Math.max(x1,x2),Math.max(z1,z2)))return false;
 }
 return true;
}
test("hospital cross-bucket ray broad phase agrees with complete floor geometry across all scopes",()=>{
 let seed=105,random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32),filtered=0,total=0;
 for(const h of Object.values(hospitalProfiles))for(const floor of h.floors){
  const plan=hospitalPlan(h,floor);
  for(let k=0;k<800;k++){
   const a={x:random()*150-75,z:random()*110-45,floor};
   if(k%4===0)a.x=Math.round(a.x/8)*8;if(k%5===0)a.z=Math.round(a.z/8)*8;
   const b={x:a.x+(random()-.5)*65,z:a.z+(random()-.5)*65,floor};
   if(k%7===0)b.x=a.x;if(k%9===0)b.z=a.z;
   if(k%11===0)b.x=Math.round(b.x/8)*8;if(k%13===0)b.z=Math.round(b.z/8)*8;
   for(const [opaque,r] of [[false,.23],[true,0]]){
    const all=plan[opaque?"opaque":"solid"],subset=barriersNear(a.x,a.z,floor,b,opaque,h);
    assert.equal(clearRay(a,b,subset,r),clearRay(a,b,all,r),JSON.stringify({profile:h.profileId,floor,a,b,opaque}));
    filtered+=subset.length;total+=all.length;
   }
  }
 }
 assert(filtered<total*.6,"broad phase should discard distant geometry");
});
