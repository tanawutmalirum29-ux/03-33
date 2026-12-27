import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
for(const type of ["warden","doll","cursedDoll","blackout","shadow"])test(type+": detach uses a free arm and leaves physical root unchanged, interruption cancels pose",()=>{
 const model=makeGhostModel(mats,type),r=model.userData.rig;
 const arm=type==="cursedDoll"?r.arms.find(a=>!a.weapon):r.arms[1];
 const held=r.arms.find(a=>a!==arm),p=model.position.clone();
 const state={type,active:true,hearts:4,moving:0,yaw:0};
 poseGhost(model,state,0,0);
 const before=arm.shoulder.rotation.x,other=held.shoulder.rotation.x;
 for(let i=0;i<14;i++)poseGhost(model,{...state,taskLinkDetach:.60,taskLinkDetachYaw:.2},.025,.7);
 assert(model.position.equals(p));assert(Number.isFinite(arm.shoulder.rotation.x));assert(Math.abs(arm.shoulder.rotation.x-before)>.30);
 assert(Math.abs(held.shoulder.rotation.x-other)<.9,"held prop arm remains in ordinary pose");
 poseGhost(model,{...state,stun:2},.025,1);
 assert.equal(r.linkDetachPose,0);
});
test("first-person detach view reuses and hides the real free-arm copy; changing role drops old render objects",async()=>{
 const {createTaskLinkDetachView}=await import("../src/task-link-detach-pose.js");
 const camera=new T.PerspectiveCamera(),view=createTaskLinkDetachView(camera);
 const warden=makeGhostModel(mats,"warden"),doll=makeGhostModel(mats,"doll"),root=camera.getObjectByName("taskLinkDetachArms");
 view.show(warden.userData.rig);const frame=root.children[0];assert(root.visible);
 view.show(warden.userData.rig);assert.equal(root.children[0],frame);assert.equal(root.children.length,1);
 view.hide();assert(!root.visible);
 view.show(doll.userData.rig);assert(root.visible);assert.notEqual(root.children[0],frame);assert.equal(root.children.length,1);
});
