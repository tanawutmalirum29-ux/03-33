import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {jobs,activate} from "../src/abilities.js";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {exitOpeningState,exitIsOpen,exitWorkRate} from "../src/exit-opening.js";
import {createRoom,chooseAbilities,syncMembers} from "../src/room.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {hospitalEscapePlans} from "../src/hospital.js";
import {target} from "../src/dorm-quests.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {makeHuman,poseHuman} from "../src/human-models.js";
import {exitWorkView} from "../src/exit-ui.js";
import {skillPresentation} from "../src/skill-ui.js";

const idle=extra=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,...extra});
const near=(a,b)=>assert(Math.abs(a-b)<1e-6, a+" != "+b);
function setup(map,id){
 const g=newGame([0,1,2],{map,dormV2:map==="dorm",questEnabled:true,ghostSlot:2,careers:{0:"electrician",1:"runner"}});
 Object.assign(g.ghost,{active:true,delay:999,wakeRemaining:0,skillLock:0});
 let at;
 if(g.dorm){
  g.dorm.done.push("report","frontKey","rearKey","fireKey");g.dorm.power=1;
  at=target(g,id).stand;
 }else{
  completeCaseFixture(g.hospital);g.installed=2;
  const plan=hospitalEscapePlans(g.hospital)[id];g.hospital.routeProgress[id]=plan.prep.length;at=plan.exit;
 }
 const stand=slot=>Object.assign(g.players[slot],{x:at.x,z:at.z,floor:at.floor});
 stand(0);stand(1);
 const frame=(extra={},dt=.05)=>step(g,{0:idle(extra[0]),1:idle(extra[1])},dt);
 const run=(seconds,extras={})=>{for(let t=0;t<seconds-1e-8;t+=.10)frame(extras,Math.min(.1,seconds-t));};
 return {g,stand,frame,run};
}

test("electrician selected in lobby is authoritative and passive, with no extra active skill or perk-speed multiplier",()=>{
 const room=createRoom();syncMembers(room,[1]);chooseAbilities(room,0,"electrician");
 assert.equal(room.careers[0],"electrician");
 const g=newGame(room.slots,{...room,ghostSlot:1}),p=g.players[0];
 assert.equal(p.job,"electrician");assert.equal(jobs.electrician.name,"ช่างไฟ");
 assert.equal(skillPresentation(p).state,"passive");assert(skillPresentation(p).disabled);
 activate(g,p);assert.equal(p.power,0);assert.equal(p.recharge,0);
 assert.equal(exitWorkRate(p),1.25);assert.equal(exitWorkRate({job:"runner"}),1);
 const forged=sanitizeRemoteInput(idle({job:"electrician",rate:4,elapsed:50}));
 assert.equal(forged.job,undefined);assert.equal(forged.rate,undefined);assert.equal(forged.elapsed,undefined);
});

test("all seven final exits finish after exactly 40 actual seconds of electrician work, never 39.95",()=>{
 for(const [map,ids] of [["dorm",["front","rear","fire"]],["hospital",[0,1,2,3]]]){
  for(const id of ids){
   const {g,frame,run}=setup(map,id);frame({0:{use:true},1:{use:true}});
   assert.equal(exitOpeningState(g,id).owner,0,map+":"+id);
   run(39.95);assert(!exitIsOpen(g,id),map+":"+id);near(exitOpeningState(g,id).elapsed,49.9375);
   frame({},.05);assert(exitIsOpen(g,id),map+":"+id);near(exitOpeningState(g,id).elapsed,50);
   assert(!g.players[0].escaped);assert.equal(g.result,"");
  }
 }
});

test("interrupt and resume preserve the electrician's accumulated work, mixed teammate handoff advances only at the current worker's rate",()=>{
 const id="rear",{g,frame,run,stand}=setup("dorm",id);
 frame({0:{use:true}});run(12);near(exitOpeningState(g,id).elapsed,15);
 frame({0:{use:"exit:cancel"}});run(3);near(exitOpeningState(g,id).elapsed,15);
 frame({0:{use:true},1:{use:true}});run(8);near(exitOpeningState(g,id).elapsed,25);
 const state=stateFor(g,0),v=exitWorkView(state,state.players[0]);assert.equal(v.remaining,20);assert.equal(v.rate,1.25);
 frame({0:{use:"exit:cancel"}});stand(1);frame({1:{use:true}});
 run(10);near(exitOpeningState(g,id).elapsed,35);frame({1:{use:"exit:cancel"}});
 stand(0);frame({0:{use:true}});run(11.95);assert(!exitIsOpen(g,id));frame({},.05);assert(exitIsOpen(g,id));
});

test("solo electrician finishes at 40 accumulated work seconds even after multiple pauses; idle time never advances",()=>{
 const {g,frame,run,stand}=setup("dorm","front");
 removePlayer(g,1);stand(0);frame({0:{use:true}});run(10);
 frame({0:{use:"exit:cancel"}});run(6);near(exitOpeningState(g,"front").elapsed,12.5);
 frame({0:{use:true}});run(14);frame({0:{use:"exit:cancel"}});run(9);near(exitOpeningState(g,"front").elapsed,30);
 frame({0:{use:true}});run(15.95);assert(!exitIsOpen(g,"front"));
 frame({},.05);assert(exitIsOpen(g,"front"));
});

test("normal workers retain 50 seconds and electrician disconnect saves rather than discounts the remaining work",()=>{
 const {g,frame,run,stand}=setup("hospital",0);
 frame({0:{use:true}});run(8);near(exitOpeningState(g,0).elapsed,10);
 removePlayer(g,0);assert.equal(exitOpeningState(g,0).owner,null);stand(1);frame({1:{use:true}});
 run(39.95);assert(!exitIsOpen(g,0));frame({},.05);assert(exitIsOpen(g,0));
});

test("electrician model has distinct reference workwear, finite articulated geometry and mobile budget",()=>{
 const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
 const model=makeHuman(mats,"electrician"),rig=model.userData.rig;
 assert.equal(model.name,"electrician");assert.equal(rig.job,"electrician");assert.equal(rig.limbs.length,2);
 let vertices=0,meshCount=0,triangles=0;const geometries=[];
 model.traverse(o=>{if(!o.isMesh)return;const g=o.geometry;meshCount++;vertices+=g.attributes.position.count;triangles+=g.index.count/3;geometries.push(g);for(const a of ["position","normal","tint"])assert(g.attributes[a].array.every(Number.isFinite));});
 assert(meshCount<=24&&vertices<20000&&triangles<30000,JSON.stringify({meshCount,vertices,triangles}));
 for(const state of [{moving:0},{moving:2},{moving:5,running:true},{moving:0,action:"panel",actionProgress:.5},{moving:0,action:"door",actionProgress:.5}]){
  for(let i=0;i<8;i++)poseHuman(model,state,.03,i*.03);
  model.updateMatrixWorld(true);const b=new T.Box3().setFromObject(model,true);
  assert(b.min.y>-.13&&b.max.y<2.15);assert(b.max.x-b.min.x<1.1);
 }
 const after=[];model.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,geometries);
});
