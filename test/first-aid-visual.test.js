import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeHuman,poseHuman} from "../src/human-models.js";
const materials={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
test("medic case, rotating lid, dressing and antiseptic have distinct treatment phases; release is immediate",()=>{
 const model=makeHuman(materials,"medic"),gear=model.userData.rig.firstAidGear;
 for(const role of ["self","medic"]){
  poseHuman(model,{firstAidPose:{role,progress:1}},0,0);
  assert.equal(gear.root.parent,model);assert(gear.root.visible);assert(gear.lid.rotation.x>0);assert(!gear.supplies.visible);
  poseHuman(model,{firstAidPose:{role,progress:15}},0,1);
  assert(gear.bottle.visible&&!gear.gauze.visible);assert(gear.supplies.visible);
  poseHuman(model,{firstAidPose:{role,progress:45}},0,2);
  assert(gear.gauze.visible&&!gear.bottle.visible);
  model.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(gear.root,true);
  assert(b.min.y>=-.02&&b.max.y<.5);
  poseHuman(model,{moving:2},.025,3);assert(!gear.root.parent&&!gear.supplies.parent);
 }
 const receiver=makeHuman(materials,"runner");
 poseHuman(receiver,{firstAidPose:{role:"patient",progress:30}},0,2);
 assert(receiver.userData.rig.pelvis.position.y<receiver.userData.rig.hipY-.3);
});
