import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makeHuman, poseHuman } from "../src/human-models.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const jobs=["runner","medic","blind","guard","engineer","magician","roman"];

test("all survivor sculpts are distinct mobile-budget articulated humans",()=>{
  const signatures=new Set();
  for(const job of jobs){
    const root=makeHuman(mats,job),r=root.userData.rig;
    assert.equal(root.children.at(-1),r.lamp);
    assert.equal(r.hair.parent,r.head);
    assert.equal(r.gear.parent,root);
    assert.equal(r.harness.parent,r.gear);
    assert.equal(!!r.cane,job==="blind");
    let meshes=0,vertices=0,tris=0;
    const geometries=[];
    root.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry;
      meshes++;vertices+=g.attributes.position.count;tris+=g.index.count/3;
      assert.equal(g.attributes.tint.count,g.attributes.position.count);
      for(const attr of ["position","normal","tint"])assert(g.attributes[attr].array.every(Number.isFinite),job+" "+attr);
      geometries.push(g);
      assert(Object.values(mats).includes(o.material));
    });
    assert(meshes<=24&&vertices<20000&&tris<30000,job+": mobile geometry budget");
    let headMesh=r.head.children.find(o=>o.isMesh);
    assert(headMesh.geometry.attributes.position.count>900,"real dimensional sculpted face");
    const tint=headMesh.geometry.attributes.tint.array;
    assert(new Set(Array.from(tint.slice(0,1000),v=>v.toFixed(3))).size>25,job+" blended skin shading");
    signatures.add([vertices,tris,headMesh.geometry.attributes.position.count].join(","));
    // Palms face inward when relaxed; thumbs face forwards. Shoulder
    // caps overlap the torso at their attachment throughout movement.
    const bounds=()=>{
      root.updateMatrixWorld(true);
      const b=new T.Box3().setFromObject(root,true);
      assert(b.min.y>-.13&&b.max.y<2.15,job+" pose stays within human dimensions");
      assert.equal(root.position.length(),0);
      const spineMesh=r.spine.children.find(o=>o.isMesh);
      const torso=new T.Box3().setFromObject(spineMesh,true);
      for(const l of r.limbs){
        assert.equal(l.upper.parent,l.shoulder);
        assert.equal(l.elbow.parent,l.upper);
        assert.equal(l.fingers.parent,l.wrist);
        assert.equal(l.thumb.parent,l.wrist);
        assert(Math.sign(l.thumb.position.x)===l.side,"thumb anchored on anatomical outer edge");
        const upper=l.upper.children.find(o=>o.isMesh);
        upper.geometry.computeBoundingBox();
        assert(upper.geometry.boundingBox.max.y>.04,"closed rounded deltoid cap");
        assert(new T.Box3().setFromObject(upper,true).intersectsBox(torso),"attachment overlaps torso");
      }
    };
    poseHuman(root,{moving:0},0,0);bounds();
    const inverse=r.spine.getWorldQuaternion(new T.Quaternion()).invert();
    for(const l of r.limbs){
      const q=inverse.clone().multiply(l.wrist.getWorldQuaternion(new T.Quaternion()));
      const palm=new T.Vector3(0,0,1).applyQuaternion(q);
      const thumb=new T.Vector3(l.side,0,0).applyQuaternion(q);
      assert(palm.x*-l.side>.60,job+" palm facing inward");
      assert(thumb.z>.43,job+" thumb facing front");
    }
    for(const state of [{moving:1.8},{moving:4.4,running:true},{moving:0,action:"panel",actionProgress:.5},{moving:0,action:"pickup",actionProgress:.6}]){
      for(let i=0;i<12;i++)poseHuman(root,state,.035,i*.035);
      bounds();
    }
    const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});
    assert.deepEqual(after,geometries,"no model geometries rebuilt in animation");
  }
  assert.equal(signatures.size,jobs.length);
});

test("blind survivor's cane grip stays inside the anatomical hand and the tip stays grounded",()=>{
  const root=makeHuman(mats,"blind"),r=root.userData.rig,l=r.limbs[0];
  for(const state of [{moving:0},{moving:2.1},{moving:0,action:"skill",actionProgress:.5}]){
    for(let i=0;i<20;i++){
      poseHuman(root,state,.016,i*.016);root.updateMatrixWorld(true);
      const grip=r.cane.getWorldPosition(new T.Vector3());
      const local=l.wrist.worldToLocal(grip.clone());
      assert(local.distanceTo(new T.Vector3(-.004,-.060,.027))<1e-6,"fixed grip in hand");
      const tip=r.cane.localToWorld(new T.Vector3(0,-1.087,0));
      assert(Math.abs(tip.distanceTo(grip)-1.087)<1e-6,"unchanged stick length");
      assert(tip.y>.008&&tip.y<.034,"white cane continuously touches ground");
      assert(l.fingers.rotation.x<-.70,"curl is maintained throughout cane sweep");
      assert(l.wrist.rotation.y>.90,"right hand's palm turned inward");
    }
  }
});

test("runner raises the can once, keeps the rim on the lips, then resumes arm swing",()=>{
  const root=makeHuman(mats,"runner"),r=root.userData.rig,{p}=r;
  const arm=r.limbs[0],can=root.getObjectByName("energy-drink");
  assert.equal(can.parent,arm.wrist);
  assert(Math.abs(arm.elbow.rotation.x)<.45,"relaxed elbow at rest");
  const grip=can.position.clone(),curl=arm.fingers.quaternion.clone();
  root.position.set(7,3.8,-5);
  root.rotation.y=.83;
  const actorPosition=joint=>root.worldToLocal(joint.getWorldPosition(new T.Vector3()));
  const lipDistance=()=>{
    const mouth=r.head.localToWorld(new T.Vector3(0,p.chin-p.lip,31.45).multiplyScalar(p.unit));
    const opening=can.localToWorld(new T.Vector3(9.52,28.5,3.05).multiplyScalar(p.unit));
    return opening.distanceTo(mouth);
  };
  for(const moving of [0,2.9,5.64]){
    for(let i=0;i<=45;i++){
      const u=i/45;
      poseHuman(root,{moving,running:moving>3,skill:true,action:"skill",actionProgress:u,
        pitch:.32,yaw:.04*i},1/60,i/60);
      root.updateMatrixWorld(true);
      assert(can.position.equals(grip)&&arm.fingers.quaternion.equals(curl));
      if(u>=.4&&u<=.62){
        assert(lipDistance()<.003,"no gap when tipping the can");
        const elbow=actorPosition(arm.elbow),forearm=actorPosition(arm.wrist).sub(elbow);
        assert(elbow.y<actorPosition(arm.upper).y-.035,"upper arm slopes down from shoulder");
        assert(forearm.y>.17&&Math.abs(forearm.z)<.07,"wrist stays over elbow in profile");
        const hand=new T.Vector3(0,-1,0).applyQuaternion(arm.wrist.quaternion);
        assert(-hand.y>.62,"wrist does not fold back on itself");
      }
    }
    poseHuman(root,{moving,running:moving>3,skill:true},0,1);
    assert(lipDistance()>.25,"the remaining speed boost does not repeat the drink");
  }
});

test("the runner's inner elbow folds without the two sides crossing",()=>{
  const root=makeHuman(mats,"runner"),r=root.userData.rig,{elbow}=r.limbs[0];
  const folds=r.seams.filter(s=>s.joint===elbow);
  assert.equal(folds.length,2);
  for(const u of [.3,.4,.5,.6,.7]){
    poseHuman(root,{action:"skill",actionProgress:u,skill:true},0,0);
    // The plane halfway between the two bones separates upper arm and forearm.
    for(const {position,weights,y,inverse} of folds){
      const side=inverse?-1:1,angle=side*elbow.rotation.x/2;
      for(const [i] of weights){
        const distance=(position.getY(i)-y)*Math.cos(angle)+position.getZ(i)*Math.sin(angle);
        assert(side*distance>=-1e-6,"skin crosses the inside of the elbow");
      }
    }
  }
});
