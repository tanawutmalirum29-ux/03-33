import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makeGhostModel, poseGhost } from "../src/ghost-models.js";

test("Blackout is a mobile-budget articulated charred model with living ember veins and smoke",()=>{
  const mats={plain:new T.MeshBasicMaterial(),neon:new T.ShaderMaterial({uniforms:{glowGain:{value:1}}})};
  const root=makeGhostModel(mats,"blackout"),r=root.userData.rig;
  const arms=r.arms;
  assert.equal(arms.length,2);
  assert.equal(r.legs.length,0);
  assert.equal(r.smoke.length,5);
  assert.equal(r.sparks.length,3);
  for(const a of arms){
    assert.equal(a.elbow.parent,a.shoulder);
    assert.equal(a.wrist.parent,a.elbow);
    assert.equal(a.fingers.parent,a.wrist);
  }
  assert.notEqual(arms[0].elbow.position.y,arms[1].elbow.position.y);
  assert.equal(r.head.parent,r.neck);
  assert.equal(r.neck.parent,r.spine);
  assert(root.userData.ownedMaterials?.length===2);
  assert.notEqual(r.glowGain,mats.neon.uniforms.glowGain);
  const pulse=root.userData.ownedMaterials[0];
  let meshes=0,verts=0,tris=0,emissive=0;
  const geometry=[];
  root.traverse(o=>{
    if(!o.isMesh)return;
    meshes++;
    const g=o.geometry;
    verts+=g.attributes.position.count;tris+=g.index.count/3;
    assert.equal(g.attributes.tint.count,g.attributes.position.count);
    assert(g.attributes.normal.array.every(Number.isFinite));
    assert(g.attributes.position.array.every(Number.isFinite));
    assert(g.attributes.tint.array.every(Number.isFinite));
    if(o.material===pulse)emissive++;
    else if(o.userData.hopeEye){assert.equal(o.material,root.userData.ownedMaterials[1]);assert(o.material.depthTest);}
    else assert.equal(o.material,mats.plain);
    geometry.push(g);
  });
  assert(meshes<=30&&verts<28000&&tris<30000,{meshes,verts,tris});
  assert(emissive>=8,"ember fissures on face, chest, limbs and particles");
  const poses=[];
  const geometryIds=()=>{const ids=[];root.traverse(o=>{if(o.isMesh)ids.push(o.geometry);});return ids;};
  const assertBounds=()=>{
    root.updateMatrixWorld(true);
    const b=new T.Box3().setFromObject(root,true);
    assert(b.min.y>.10&&b.max.y<2.6,`airborne bounds: ${b.min.y} ${b.max.y}`);
    assert(Math.abs(b.min.x)<1.05&&b.max.x<1.05,"arms stay near gameplay collision");
    assert.equal(root.position.length(),0,"only visual joints move");
    return b;
  };
  const first=assertBounds();
  const baselineGlow=r.glowGain.value;
  for(let i=0;i<80;i++){
    poseGhost(root,{active:true,moving:1.5,windup:i>40?.55:0,power:i>40?2:0},.035,i*.035);
    assertBounds();
    poses.push([r.head.rotation.z,r.smoke[2].rotation.y,r.arms[0].wrist.rotation.x,r.glowGain.value].map(x=>x.toFixed(3)).join(","));
  }
  assert(new Set(poses).size>35,"smoke, head, hands and pulse respond continuously");
  assert(r.glowGain.value>baselineGlow,"blackout power intensifies embers");
  assert.equal(mats.neon.uniforms.glowGain.value,1,"no change to other shared models");
  const snap=()=>{const a=[];root.traverse(o=>a.push(...o.position.toArray(),...o.rotation.toArray().slice(0,3),...o.scale.toArray()));return a;};
  const before=snap(),glow=r.glowGain.value;
  poseGhost(root,{active:true,frozen:true,moving:3,windup:.65,power:1},.12,10);
  assert.deepEqual(snap(),before);
  assert.equal(r.glowGain.value,glow);
  assert.deepEqual(geometryIds(),geometry,"no allocation or rebuild per frame");
  assert(first.max.y>2);
});
