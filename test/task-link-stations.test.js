import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {hospitalDependencyTasks,chapters,hospitalAction,hospitalInteract} from "../src/hospital.js";
import {questView,questBotRequest,cancelQuestWork} from "../src/quest-work.js";
import {completePrereqFixture} from "./hospital-case-fixture.js";
import {linkStation,linkStations,applyLinkUnits,shockLinkStation,validLinkSource,practiceAdvanceLinkSource,practiceResetLinkStation} from "../src/task-link-stations.js";
import {taskLinkLocked} from "../src/task-link-lock.js";
import {solveDormView} from "../src/dorm-ai.js";
import {dormUse,tickWork} from "../src/dorm-play.js";
import {registerPracticeSandbox} from "../src/practice-authority.js";
import {target} from "../src/dorm-quests.js";
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const neutral=use=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use});
function hospital(){
 const g=newGame([0,1],{map:"hospital",questEnabled:true,ghostSlot:8});
 const n=hospitalDependencyTasks(g.hospital).find(n=>n.task===chapters[4][0]);
 completePrereqFixture(g.hospital,n.requires);g.installed=2;
 return {g,id:n.id,a:g.players[0],b:g.players[1]};
}
function dorm(){
 const g=newGame([0,1],{map:"dorm",dormV2:true,ghostSlot:8});
 g.dorm.done.push("roll","photo");g.dorm.power=63;
 return {g,id:"roofRelay",a:g.players[0],b:g.players[1]};
}
function solveHospital(g,p,slot,id){
 let i=0;
 while(questView(g,p)&&i++<2000)step(g,{[slot]:neutral(questBotRequest(g,p))},.05);
 assert.equal(linkStation(g,id).done,true);
}
test("hospital actual input preserves active nonce and credits future checkpoint only once; final completion and attribution normal",()=>{
 const {g,id,a}=hospital(),s=linkStation(g,id);
 assert(s.unlocked&&s.supported);put(a,s);
 assert(validLinkSource(g,a,id));
 step(g,{0:neutral(true)},.05);
 const v=questView(g,a);assert(v&&v.id===id);
 assert(!validLinkSource(g,a,id));
 assert.equal(applyLinkUnits(g,id,1),1);
 assert.equal(questView(g,a).nonce,v.nonce);assert.equal(questView(g,a).stage,0);
 const assisted=linkStation(g,id);assert.equal(assisted.stage,1);assert.equal(assisted.earned,0);
 solveHospital(g,a,0,id);
 const final=linkStation(g,id);assert.equal(final.earnedBy["0"],final.steps-1);
 assert.equal(g.hospital.log.filter(([c,i])=>c===4&&i===0).length,1);
 assert.equal(applyLinkUnits(g,id,1),0);
});
test("hospital shock closes once, prevents all new quest sessions for 5 elapsed seconds, keeps committed stages",()=>{
 const {g,id,a}=hospital();put(a,linkStation(g,id));step(g,{0:neutral(true)},.05);
 assert(questView(g,a));assert.equal(applyLinkUnits(g,id,1),1);
 const prior=g.questFailureSeq??0;
 assert.equal(shockLinkStation(g,id,0),true);assert.equal(shockLinkStation(g,id,0),false);
 assert.equal(g.questFailureSeq,prior+1);assert.equal(g.questFailures[0].ttl,5);assert.equal(g.questFailures[0].x,a.x);assert.equal(questView(g,a),null);
 assert(taskLinkLocked(g,a));assert.equal(linkStation(g,id).stage,1);
 step(g,{0:neutral(true)},.05);assert.equal(questView(g,a),null);
 g.team.time+=5;
 step(g,{0:neutral(true)},.05);assert(questView(g,a));
});
test("dorm active final future grant does not replace current revision; actual remaining step still required",()=>{
 const {g,id,a}=dorm(),s=linkStation(g,id);assert(s.unlocked&&s.supported);
 // Use actual authored standing location.
 put(a,target(g,id).stand??s);assert(validLinkSource(g,a,id));
 dormUse(g,a,{kind:"dormWork",idTask:id});assert(a.work);
 // Future final pins can be credited, but currently active vent is untouched.
 const session=a.work.session,revision=a.work.step;
 assert.equal(applyLinkUnits(g,id,1),1);assert.equal(a.work.phaseIndex,0);
 assert.equal(a.work.session,session);assert.equal(a.work.step,revision);
 assert.equal(linkStation(g,id).stage,1);assert.equal(linkStation(g,id).earned,0);
 assert.equal(applyLinkUnits(g,id,1),0);
 for(let i=0;i<2000&&a.work;i++){
   const packet=solveDormView(g,a,.05);tickWork(g,a,{work:packet},.05,0);
 }
 assert(!a.work);assert(linkStation(g,id).done);assert.equal(linkStation(g,id).earnedBy["0"],1);
 assert.equal(g.questCompletionNotices.length,1);

});
test("dorm shock blocks all source entries, preserves board, and reports one normal failure",()=>{
 const {g,id,a}=dorm();put(a,target(g,id).stand??linkStation(g,id));dormUse(g,a,{kind:"dormWork",idTask:id});
 assert(a.work);assert(shockLinkStation(g,id,0));assert(!shockLinkStation(g,id,0));
 assert.equal(g.questFailureSeq,1);assert.equal(g.questFailures[0].ttl,5);assert.equal(g.questFailures[0].x,a.x);assert.equal(g.mistakes,1);assert(!a.work);
 dormUse(g,a,{kind:"dormWork",idTask:id});assert(!a.work);
 g.team.time+=5;dormUse(g,a,{kind:"dormWork",idTask:id});assert(a.work);
});
test("unsupported, locked and exit stations are never credited; actual source data is private",()=>{
 for(const {g} of [hospital(),dorm()]){
   const list=linkStations(g);assert(list.some(x=>!x.supported)&&list.some(x=>!x.unlocked));
   for(const s of list.filter(x=>!x.supported||!x.unlocked))assert.equal(applyLinkUnits(g,s.id,1),0);
   assert(!JSON.stringify(list).includes("nonce"));
 }
});
test("training controls are capability gated and use shared completion callback without changing the game clock",()=>{
 for(const {g,id,a} of [hospital(),dorm()]){
   put(a,g.dorm?target(g,id).stand??linkStation(g,id):linkStation(g,id));
   assert(!practiceAdvanceLinkSource(g,id,0,50));assert(!practiceResetLinkStation(g,id));
   g.practice=true;assert(registerPracticeSandbox(g));
   const t=g.elapsedPlay;
   assert(practiceAdvanceLinkSource(g,id,0,50));assert(linkStation(g,id).earnedBy["0"]>=Math.ceil(linkStation(g,id).steps/2));
   assert(practiceResetLinkStation(g,id));assert.equal(linkStation(g,id).stage,0);
   assert(practiceAdvanceLinkSource(g,id,0,100));assert(linkStation(g,id).done);
   assert(!practiceResetLinkStation(g,id));assert.equal(g.elapsedPlay,t);
 }
});

test("hospital two remaining wire checkpoints are completed via real graph hook without actor at target",()=>{
 const {g,id,a}=hospital(),s=linkStation(g,id);put(a,s);step(g,{0:neutral(true)},.05);
 for(let i=0;i<2000&&linkStation(g,id).stage<s.steps-2;i++)step(g,{0:neutral(questBotRequest(g,a))},.05);
 assert.equal(linkStation(g,id).stage,s.steps-2);
 cancelQuestWork(g,a);put(a,{x:100,z:100,floor:s.floor});
 assert.equal(applyLinkUnits(g,id,2),2);
 const final=linkStation(g,id);
 assert(final.done);assert.equal(final.earnedBy["0"],s.steps-2);
 assert.equal(g.hospital.log.filter(([c,i])=>c===4&&i===0).length,1);
 assert.equal(g.questCompletionNotices.filter(q=>q.x===s.x&&q.z===s.z&&q.floor===s.floor).length,1);
 assert.equal(applyLinkUnits(g,id,2),0);
});
test("dorm four-phase audit: two independently solved + two remote grants, single real completion event",()=>{
 const g=newGame([0,1,2],{map:"dorm",dormV2:true,ghostSlot:8});
 g.dorm.done.push("roll","photo");g.dorm.power=63;
 const id="audit3",a=g.players[0],station=linkStation(g,id);assert(station.supported&&station.unlocked);assert.equal(station.steps,4);
 put(a,target(g,id).stand??station);dormUse(g,a,{kind:"dormWork",idTask:id});
 for(let i=0;i<2400&&linkStation(g,id).stage<2;i++){
   const packet=solveDormView(g,a,.05);tickWork(g,a,{work:packet},.05,0);
 }
 assert.equal(linkStation(g,id).stage,2);assert.equal(linkStation(g,id).earnedBy["0"],2);
 // Real cancel and depart; final two technical units use exact standard completion.
 dormUse(g,a,{kind:"cancel"});put(a,{x:100,z:100,floor:station.floor});
 assert.equal(applyLinkUnits(g,id,2),2);assert(linkStation(g,id).done);
 assert.equal(linkStation(g,id).earnedBy["0"],2);assert.equal(g.dorm.done.filter(x=>x===id).length,1);
 assert.equal(g.questCompletionNotices.filter(q=>q.x===station.x&&q.z===station.z&&q.floor===station.floor).length,1);
 assert.equal(applyLinkUnits(g,id,2),0);
});

test("current final checkpoint is not interrupted; pending credit can complete once owner cancels",()=>{
 const {g,id,a}=hospital(),s=linkStation(g,id);put(a,s);step(g,{0:neutral(true)},.05);
 for(let i=0;i<2000&&linkStation(g,id).stage<s.steps-1;i++)step(g,{0:neutral(questBotRequest(g,a))},.05);
 const final=questView(g,a);
 assert.equal(final.stage,s.steps-1);assert.equal(applyLinkUnits(g,id,1),0);assert.equal(questView(g,a).nonce,final.nonce);
 cancelQuestWork(g,a);
 assert.equal(applyLinkUnits(g,id,1),1);assert(linkStation(g,id).done);
});

test("normal evidence boards can receive help but final story confirmation and real items remain manual",()=>{
 const g=newGame([0,1,2,3,4,5,6,7,8],{map:"dorm",dormV2:true,ghostSlot:8});g.dorm.power=63;
 for(const id of ["roll","footage"]){
  const st=linkStation(g,id);assert(st.unlocked&&st.supported,id);
  assert(applyLinkUnits(g,id,1)>0,id);
  for(let i=0;i<10;i++)applyLinkUnits(g,id,1);
  assert(!linkStation(g,id).done,id);assert.equal(linkStation(g,id).stage,st.steps-1,id);
 }
 assert.equal(applyLinkUnits(g,"tools",1),0);
 const h=newGame([0,1,2],{map:"hospital",questEnabled:true,ghostSlot:2});
 const st=linkStations(h).find(q=>q.unlocked&&q.supported&&["documents","cctv","bell","safe","computer"].includes(q.type));assert(st);
 assert.equal(applyLinkUnits(h,st.id,1),1);for(let i=0;i<20;i++)applyLinkUnits(h,st.id,1);
 assert(!linkStation(h,st.id).done);assert.equal(linkStation(h,st.id).stage,linkStation(h,st.id).steps-1);
});
