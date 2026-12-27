import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { newGame, step, stateFor } from "../src/game.js";
import { animate, visualHuman } from "../src/actor-motion.js";
import { actionAt, interact } from "../src/story.js";
import { makeHuman, poseHuman } from "../src/human-models.js";
import { makeGhostModel, poseGhost } from "../src/ghost-models.js";

const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const jobs=["runner","medic","blind","guard"], ghosts=["warden","doll","blackout"];
const inspect=(root,limit)=>{
  let meshes=0,vertices=0;root.traverse(o=>{
    assert(o.matrix.elements.every(Number.isFinite));
    assert(o.position.toArray().every(Number.isFinite));
    assert(o.rotation.toArray().slice(0,3).every(Number.isFinite));
    if(!o.isMesh)return;
    meshes++;vertices+=o.geometry.attributes.position.count;
    assert.equal(o.geometry.attributes.tint.count,o.geometry.attributes.position.count);
    if(o.userData.hopeEye){
      assert.equal(o.parent,root.userData.rig.hopeEyes);
      assert(root.userData.ownedMaterials.includes(o.material));
      assert(o.material.isMeshBasicMaterial&&o.material.depthTest&&o.material.depthWrite);
      assert(o.geometry.index.count/3<=128,"two pupils have a bounded geometry budget");
    }else assert(Object.values(mats).includes(o.material));
  });
  assert(meshes>10&&meshes<=limit,"mesh count "+meshes);
  assert(vertices<100000,"vertex budget "+vertices);
  const bounds=new T.Box3().setFromObject(root);
  assert(bounds.min.toArray().every(Number.isFinite)&&bounds.max.toArray().every(Number.isFinite));
  return bounds;
};
test("every playable human has independent articulations, finite poses, light and gear",()=>{
  for(const job of jobs) {
    const root=makeHuman(mats,job);
    assert(root.getObjectByName("gear"));assert(root.getObjectByName("lamp"));
    const original=root.position.clone();let signatures=new Set();
    for(const action of ["","walk","run","look","toggle","pickup","note","fuse","key","panel","bell","case","radio","fax","water","pump","escape","skill","ward","drop","caught"]) {
      const s={moving:action==="walk"?2.9:action==="run"?4.7:0,running:action==="run",skill:action==="skill",action,actionProgress:.5,pitch:action==="look"?.5:0,fear:action==="caught"?1:.1,hurt:action==="caught"?.75:0};
      for(let i=0;i<12;i++)poseHuman(root,s,1/60,i/60);
      root.updateMatrixWorld(true);
      const bounds=inspect(root,70);
      assert(bounds.min.y>-.13 && bounds.max.y<2.15,job+" height "+bounds.min.y+"–"+bounds.max.y);
      const angles=[];root.traverse(o=>{if(o.isGroup)angles.push(...o.rotation.toArray().slice(0,3).map(x=>x.toFixed(3)));});signatures.add(angles.join(","));
    }
    assert(signatures.size>=8,job+" lacks meaningful state changes");
    assert(root.position.equals(original),"animation moves gameplay root");
  }
});
test("each ghost has unique animated rig, preserves root and finite bounds during pursuit and freeze",()=>{
  for(const type of ghosts){
    const root=makeGhostModel(mats,type);const signatures=[];
    poseGhost(root,{active:true,hopeExtinguished:true,hopeEyesVisible:true,frozen:true},0,0);
    for(const state of [{moving:0},{moving:1.5},{moving:3,power:2},{moving:0,windup:.65},{frozen:true},{stun:2}]){
      for(let i=0;i<16;i++)poseGhost(root,{...state,active:true,type,lookYaw:.4,lookPitch:.1},1/60,i/60);
      root.updateMatrixWorld(true);
      const bounds=inspect(root,45);assert(bounds.min.y>-.15&&bounds.max.y<2.6);
      signatures.push(root.children.map(c=>c.rotation.toArray().slice(0,3).join(",")).join("/") + bounds.max.y.toFixed(3));
    }
    assert.equal(root.position.length(),0);assert(new Set(signatures).size>1);
  }
});
test("motion and interaction cues are shared without changing quest or collision logic",()=>{
  const g=newGame([0,1]),p=g.players[0];
  const move={yaw:0,pitch:0,forward:1,right:0,light:true};
  step(g,{0:move},.025);assert(p.motion>0);assert.equal(visualHuman(p).moving,p.motion);
  step(g,{},.025);assert.equal(p.motion,0);
  g.fuses[0].room=301;g.keyRoom=309;g.noteRooms=[302,304,306];g.wardRoom=307;g.evidenceRooms=[202,211];
  Object.assign(p,{floor:3,x:-4.6,z:-2,pitch:0,yaw:0});
  assert.equal(actionAt(g,p).kind,"toggle");interact(g,p);
  assert.equal(p.animation.kind,"toggle");
  interact(g,p);assert.equal(p.animation.kind,"fuse");
  assert(g.fuses[0].taken);assert.equal(g.installed,0);
  assert.equal(stateFor(g,1).players[0].animation.kind,"fuse");
  animate(p,"caught");assert(visualHuman(p).hurt>0);
  for(let i=0;i<80;i++)step(g,{},.025);
  assert.equal(p.animation,null);assert.equal(visualHuman(p).hurt,0);
});

test("catch collapses and recovers at the floor; a frozen ghost keeps its whole pose",()=>{
  for(const job of jobs){
    const root=makeHuman(mats,job);
    poseHuman(root,{moving:0},.1,0);
    const idle=new T.Box3().setFromObject(root,true).max.y;
    for(let i=0;i<16;i++)poseHuman(root,{action:"caught",actionProgress:.52,hurt:.65},.05,i*.05);
    const crouched=new T.Box3().setFromObject(root,true);
    assert(crouched.max.y<idle-.20,job);
    assert(crouched.min.y>=-.025,job+" clips below floor");
    for(let i=0;i<25;i++)poseHuman(root,{moving:0},.05,i*.05);
    assert(new T.Box3().setFromObject(root,true).max.y>idle-.04,job);
  }
  for(const type of ghosts){
    const root=makeGhostModel(mats,type);
    poseGhost(root,{moving:2,windup:.4,active:true},.1,0);
    const snapshot=()=>{const a=[];root.traverse(o=>a.push(...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()));return a;};
    const before=snapshot();
    poseGhost(root,{moving:4,windup:.65,frozen:true,active:true},.1,1);
    assert.deepEqual(snapshot(),before,type);
  }
});

test("new Warden is a complete articulated faceted model, with gravity-aligned keys in her grasp",()=>{
  const root=makeGhostModel(mats,"warden"),rig=root.userData.rig;
  poseGhost(root,{active:true,hopeExtinguished:true,hopeEyesVisible:true,frozen:true},0,0);
  assert.equal(rig.chain.parent,rig.arms[0].fingers);
  assert.equal(rig.keys.parent,rig.chain);
  assert.equal(rig.hair.parent,rig.head);
  assert(rig.pelvis.position.y>1.10 && rig.head.position.y>.24 && rig.head.position.z>.04,"tall silhouette and elongated forward neck");
  assert(rig.arms.every(a=>a.elbow.parent===a.shoulder && a.wrist.parent===a.elbow));
  let meshes=0,vertices=0,triangles=0,varied=false;
  root.traverse(o=>{
    if(!o.isMesh)return;meshes++;vertices+=o.geometry.attributes.position.count;
    triangles+=o.geometry.index.count/3;
    const tint=o.geometry.attributes.tint.array;
    if(tint.some((v,i)=>Math.abs(v-tint[i%3])>.025))varied=true;
  });
  assert.equal(meshes,21,"20 base rig meshes plus one merged Hope Extinguished eye mesh");
  assert(rig.legs.every(l=>l.knee.parent===l.hip&&l.foot.parent===l.knee));
  assert(vertices<30000+108 && triangles<25448+128,"mobile geometry budget");
  assert(varied,"sculpted face/cloth planes need baked surface variations");
  for(const state of [{moving:0,portrait:true,lookYaw:.75,lookPitch:.22},{moving:2.9},{moving:0,windup:.65},{stun:2}]){
    root.rotation.y=-.95;
    for(let i=0;i<15;i++)poseGhost(root,{active:true,...state},1/60,i/60);
    root.updateMatrixWorld(true);
    const q=rig.chain.getWorldQuaternion(new T.Quaternion());
    const downward=new T.Vector3(0,-1,0).applyQuaternion(q);
    assert(downward.dot(new T.Vector3(0,-1,0))>.95,"keys remain hanging");
    const bounds=new T.Box3().setFromObject(root,true);
    assert(bounds.min.y>=-.12&&bounds.max.y<2.5);
  }
  for(const state of [{active:true,moving:0},{active:true,moving:0,portrait:true,lookYaw:-1.26,lookPitch:.37}]){
    poseGhost(root,state,0,0);
    root.updateMatrixWorld(true);
    const spineWorld=rig.spine.getWorldQuaternion(new T.Quaternion()).invert();
    for(const arm of rig.arms){
      const relative=spineWorld.clone().multiply(arm.wrist.getWorldQuaternion(new T.Quaternion()));
      const palm=new T.Vector3(0,0,1).applyQuaternion(relative);
      const thumb=new T.Vector3(arm.side,0,0).applyQuaternion(relative);
      assert(palm.x*-arm.side>.55,"palm faces the body, not outward");
      assert(thumb.z>.55,"thumb points toward front");
    }
    const top=rig.chain.getWorldPosition(new T.Vector3());
    const grip=rig.arms[0].fingers.localToWorld(new T.Vector3(0,-.046,.030));
    assert(top.distanceTo(grip)<1e-6,"ring top remains in finger curl");
  }
  poseGhost(root,{active:true,moving:0},.12,0);
  root.updateMatrixWorld(true);
  assert(root.position.equals(new T.Vector3()));
});

test("haunted nurse has two dark sewn 3D buttons, an original ceramic rig and exact explicit animation hold",()=>{
  const root=makeGhostModel(mats,"doll"),rig=root.userData.rig;
  poseGhost(root,{active:true,hopeExtinguished:true,hopeEyesVisible:true,frozen:true},0,0);
  assert.equal(rig.buttons.length,2);
  for(const side of ["L","R"]){
    const eye=root.getObjectByName("eye.button."+side);
    assert(eye && eye.parent===rig.head);
    const mesh=eye.children.find(o=>o.isMesh);
    assert(mesh && mesh.material===mats.plain);
    const tint=mesh.geometry.attributes.tint.array;
    assert(tint.some(v=>v<.1) && tint.some(v=>v>.65),"black button holes and pale stitches");
    assert(mesh.geometry.index.count>150,"actual dimensional button geometry");
  }
  assert.equal(rig.syringe.parent,rig.arms[0].wrist);
  assert(rig.legs.every(l=>l.knee.parent===l.hip));
  let meshes=0,tri=0,vertices=0;
  root.traverse(o=>{if(o.isMesh){meshes++;tri+=o.geometry.index.count/3;vertices+=o.geometry.attributes.position.count;}});
  assert.equal(meshes,23,"22 articulated doll meshes plus one merged Hope Extinguished eye mesh");
  assert.equal(rig.arms[0].link.parent,rig.arms[0].socket);assert.equal(rig.arms[0].socket.parent,rig.arms[0].shoulder);
  assert(tri<25000+128&&vertices<30000+108,"maintain mobile geometry budget");
  const rolls=new Set();
  for(let i=0;i<100;i++){
    poseGhost(root,{active:true,moving:i<50?0:3,windup:i>75?.55:0},.05,i*.05);
    rolls.add(rig.head.rotation.z.toFixed(2));
  }
  assert(rolls.size>=5,"visible intermittent puppet head motion");
  const snapshot=()=>{const a=[];root.traverse(o=>a.push(...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()));return a;};
  const frozen=snapshot();poseGhost(root,{active:true,frozen:true,moving:4,windup:.65},.1,20);
  assert.deepEqual(snapshot(),frozen);
  root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(root,true);
  assert(bounds.min.y>-.15&&bounds.max.y<2.25);
});
