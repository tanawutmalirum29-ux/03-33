import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {cameras,plans,stairAt} from "../src/dorm-plan.js";
import {cctvHousingParts} from "../src/dorm-cctv-models.js";
test("all twelve feeds retain optical identities and don't intersect their own housing",()=>{
 assert.equal(cameras.length,12);
 for(const [i,q] of cameras.entries()){
   assert.equal(q.floor,Math.floor(i/3)+1);
   assert.equal(q.name,["ปีก A","ปีก B","ทางเหนือ"][i%3]);
   const eye=new T.Vector3(q.x,q.y,q.z);
   const inverse=new T.Quaternion().setFromEuler(new T.Euler(q.pitch,q.yaw,0,"YXZ")).invert();
   const parts=cctvHousingParts(q);
   for(const p of parts.slice(0,15)){
     const rotation=new T.Quaternion().setFromEuler(new T.Euler(p.rx,p.ry,p.rz,"YZX"));
     for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
       const v=new T.Vector3(x*p.w/2,y*p.h/2,z*p.d/2).applyQuaternion(rotation).add(new T.Vector3(p.x,p.y,p.z)).sub(eye).applyQuaternion(inverse);
       assert.ok(v.z>.01, "CAM"+(i+1)+" housing in front of optical eye");
     }
   }
   assert.equal(stairAt(q),undefined);
   const raycaster=new T.Raycaster(eye,new T.Vector3(0,0,-1).applyQuaternion(inverse.clone().invert()),.045,40);
   for(const p of parts){
     const mesh=new T.Mesh(new T.BoxGeometry(p.w,p.h,p.d));
     mesh.position.set(p.x,p.y,p.z);mesh.rotation.set(p.rx,p.ry,p.rz,"YZX");mesh.updateMatrixWorld();
     assert.equal(raycaster.intersectObject(mesh).length,0,"CAM"+(i+1)+" optical axis blocked by mount");
     mesh.geometry.dispose();
   }
 }
});
test("nine ceiling mounts touch the underside and three roof posts land inside collision rails",()=>{
 for(const q of cameras){
   const parts=cctvHousingParts(q);
   if(q.floor<4){
     assert.ok(parts.some(p=>Math.abs(p.y+p.h/2-3.505)<1e-7&&p.w===.25));
   }else{
     const {x,z}=q.mount;
     assert.ok(plans[4].walls.some(w=>w.kind==="rail"&&Math.abs(x-w.x)<=w.w/2&&Math.abs(z-w.z)<=w.d/2));
     assert.ok(parts.some(p=>p.w===.13&&p.d===.13&&p.y-p.h/2===0));
   }
 }
});
