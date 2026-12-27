import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame} from "../src/game.js";
import {startTravel,tickHospitalLifts,liftCabinY,liftCabinOpen} from "../src/hospital.js";
import {shafts,F1,F2,elevation} from "../src/hospital-plan.js";
import {createHospitalLiftCabins,liftCabinPresentation} from "../src/hospital-lift-visual.js";
const mat=new T.MeshBasicMaterial();
const build=root=>{
 const part=(geo,x,y,z)=>{const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);root.add(mesh);};
 return {part,box:(x,y,z,w,h,d)=>part(new T.BoxGeometry(w,h,d),x,y,z),finish:()=>{}};
};
test("four actual persistent lift cabins follow host positions/door phase, including a passenger-free call and shared ride",()=>{
 const g=newGame([0,1,2],{map:"hospital",questEnabled:true,ghostSlot:2,spawnRandom:()=>.4});
 g.installed=2;const h=g.hospital,scene=new T.Scene(),model=createHospitalLiftCabins(scene,build,()=>mat);
 assert.equal(model.rows.length,4);
 model.update({...g,installed:0});
 assert(model.rows.every(r=>!r.light.visible&&r.lamps.every(l=>!l.visible)));
 model.update(g);for(const [i,row] of model.rows.entries()){assert.equal(row.obj.position.x,shafts[i].x);assert.equal(row.obj.position.y,elevation(h.cars[i]));assert(row.doors.every(d=>d.leaf.visible));}
 const x=shafts[0].x,p=g.players[0],q=g.players[1],hunter=g.ghost;
 Object.assign(p,{floor:F1,x,z:22.6});
 assert(startTravel(g,p,true));tickHospitalLifts(g,.7);model.update(g);
 assert.equal(liftCabinOpen(h,0),1);assert(model.rows[0].doors.every(d=>!d.leaf.visible));
 // Real host intent, occupants already physically in the bounded cabin.
 Object.assign(p,{floor:F1,x:x-.62,z:25.1});
 Object.assign(q,{floor:F1,x:x+.62,z:25.8});
 Object.assign(hunter,{floor:F1,x,z:25.9,active:true,wakeRemaining:0});
 assert(startTravel(g,p,"lift:"+F2));const trip=h.liftTrips[0];
 tickHospitalLifts(g,.4);model.update(g);assert(model.rows[0].doors.every(d=>d.leaf.visible));
 assert.equal(model.rows[0].obj.position.y,liftCabinY(h,0));
 assert(model.rows[0].light.visible);
 assert.equal(model.heights.x,liftCabinY(h,0));
 tickHospitalLifts(g,trip.departure+.55);model.update(g);
 assert(model.rows[0].obj.position.y>elevation(F1));assert(model.rows[0].obj.position.y<elevation(F2));
 for(const who of [p,q,hunter]){assert.equal(who.transit.y,model.rows[0].obj.position.y);assert.equal(who.transit.open,liftCabinOpen(h,0));}
 tickHospitalLifts(g,trip.duration);model.update(g);
 assert.equal(model.rows[0].obj.position.y,elevation(F2));assert(model.rows[0].doors.every(d=>!d.leaf.visible));
 assert.deepEqual([p.floor,q.floor,hunter.floor],[F2,F2,F2]);
 assert.equal(liftCabinPresentation(h,0).selected,F2);assert(model.rows[0].lamps[2].visible);
 assert.equal(model.rows[1].obj.position.y,elevation(F1));
 model.update({});assert.equal(model.root.visible,false);
});

test("hospital stair first-person eye remains continuous across a physical half-landing floor change",async()=>{
 const {cores,F1,F2}=await import("../src/hospital-plan.js");
 const {playerAim}=await import("../src/player-camera.js");
 for(const c of cores){
  const z=c.z+c.dir*5.5;
  const left=playerAim({x:c.x-.001,z,floor:F1,job:"runner"},0,.1);
  const right=playerAim({x:c.x+.001,z,floor:F2,job:"runner"},0,.1);
  assert(Math.abs(left.eye.y-right.eye.y)<1e-9,"floor crossing may not pop camera");
  assert.deepEqual(left.direction,right.direction);
 }
});
