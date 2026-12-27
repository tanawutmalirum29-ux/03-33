import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {registerPracticeSandbox} from "../src/practice-authority.js";
import {linkStation,linkStations,practiceAdvanceLinkSource} from "../src/task-link-stations.js";
import {taskLinkLocked} from "../src/task-link-lock.js";
import {completePrereqFixture} from "./hospital-case-fixture.js";
import {hospitalDependencyTasks,chapters} from "../src/hospital.js";
import {target} from "../src/dorm-quests.js";
import {TASK_LINK,taskLinkView,taskLinkHunterView,tickTaskLinks,handleTaskLinkInput,sanitizeTaskLinkCommand,taskLinkPracticeView,resetTaskLinkPractice,tickTaskLinkDetach,taskLinkBotHunter,taskLinkBotEngineer} from "../src/task-link.js";
import {sanitizeRemoteInput} from "../src/online.js";

const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
const input=(action,seq,extra={})=>({...idle,taskLink:{action,seq,...extra}});
function world(map,practice=true){
 const g=newGame([0,1,8,9],{map,dormV2:map==="dorm",careers:{0:"engineer",1:"engineer"},ghostSlot:8,secondGhost:{slot:9,type:"doll"},spawnRandom:()=>.5});
 let sourceId,targetId;
 if(map==="dorm"){g.dorm.done.push("roll","photo");g.dorm.power=63;sourceId="audit3";targetId="audit1";}
 else {const n=hospitalDependencyTasks(g.hospital).find(n=>n.task===chapters[4][0]);completePrereqFixture(g.hospital,n.requires);g.installed=2;sourceId=n.id;targetId="hospital:chapter:2:1";}
 if(practice){g.practice={side:"human"};registerPracticeSandbox(g);}
 const a=g.players[0],b=g.players[1],one=g.ghost,two=g.partner;
 for(const h of [one,two])Object.assign(h,{active:true,wakeRemaining:0,skillLock:0,delay:0,recharge:0,stun:0});
 const put=(p,id)=>{const q=g.dorm?target(g,id).stand??linkStation(g,id):linkStation(g,id);Object.assign(p,{x:q.x,z:q.z,floor:q.floor});};
 put(a,sourceId);put(b,targetId);put(one,sourceId);put(two,targetId);
 return {g,a,b,one,two,sourceId,targetId,put};
}
function create(f,seq=1){
 const {g,sourceId,targetId}=f;
 step(g,{0:input("create",seq,{sourceId,targetId}),1:{...idle},8:{...idle},9:{...idle}},.025);
 assert(taskLinkView(g,0)?.active);
}
function ticks(g,seconds,inputs={}){
 for(let t=0;t<seconds-1e-8;t+=.025)step(g,{0:{...idle},1:{...idle},8:{...idle},9:{...idle},...Object.fromEntries(Object.entries(inputs).map(([id,v])=>[id,{...v}]))},Math.min(.025,seconds-t));
}
test("wire accepts only bounded action intents and program-generated sequence",()=>{
 const raw=input("create",1,{sourceId:"hospital:chapter:4:0",targetId:"audit3"});
 assert.deepEqual(sanitizeRemoteInput(raw).taskLink,raw.taskLink);
 for(const c of [{...raw.taskLink,units:100},{...raw.taskLink,x:2},{...raw.taskLink,sourceId:"../etc"},{...raw.taskLink,seq:0},{...raw.taskLink,targetId:raw.taskLink.sourceId}]){
  assert.equal(sanitizeTaskLinkCommand(c),null);assert.equal(sanitizeRemoteInput({...idle,taskLink:c}).taskLink,undefined);
 }
});
for(const map of ["dorm","hospital"]){
 test(map+": real host create with source reach and one endpoint slot, private view and non-engineer rejection",()=>{
  const f=world(map),{g,a,b,one,two,sourceId,targetId,put}=f;
  a.x+=100;step(g,{0:input("create",1,{sourceId,targetId})},.025);assert(!taskLinkView(g,0).active);assert.equal(taskLinkView(g,0).seq,1);
  put(a,sourceId);create(f,2);
  assert.equal(taskLinkView(g,0).active.owner,"0");
  assert(!handleTaskLinkInput(g,a,{action:"create",seq:2,sourceId,targetId}).ok);
  assert(!handleTaskLinkInput(g,b,{action:"create",seq:1,sourceId:targetId,targetId:sourceId}).ok);
  const projectedH=stateFor(g,8).taskLinkView,projectedP=stateFor(g,9).taskLinkView;
  assert(projectedH.endpoints.some(x=>x.id===sourceId));
  assert(projectedP.endpoints.some(x=>x.id===targetId));
  assert(!JSON.stringify(projectedH).includes(targetId));assert(!JSON.stringify(projectedP).includes(sourceId));
  for(const h of [projectedH,projectedP]){assert(!("links" in h));assert(!("active" in h));assert(!("stations" in h));}
  assert(taskLinkView(g,1).links.length===1);
  assert(!taskLinkPracticeView(structuredClone(g),0));assert(!resetTaskLinkPractice(structuredClone(g),0).ok);
 });
 test(map+": independently earned 50%/100% via real board commit, no repeats, fixed cooldown",()=>{
  const f=world(map),{g,a,sourceId,targetId}=f;create(f);
  assert(practiceAdvanceLinkSource(g,sourceId,0,50));
  ticks(g,.025);
  const mid=taskLinkView(g,0).active;assert(mid.thresholds[0]);assert.equal(mid.applied,1);assert.equal(linkStation(g,targetId).earned,0);
  ticks(g,.1);assert.equal(taskLinkView(g,0).active.applied,1);
  assert(practiceAdvanceLinkSource(g,sourceId,0,100));ticks(g,.025);
  const view=taskLinkView(g,0),last=view.active??view.endedLinks.at(-1);
  assert(last.thresholds[1]);assert.equal(last.applied+last.pending,2);assert.equal(last.applied,2);assert.equal(last.pending,0);if(!view.active)assert.equal(view.cooldown,20);
  ticks(g,.05);const after=taskLinkView(g,0),next=after.active??after.endedLinks.at(-1);assert.equal(next.applied+next.pending,2);
  if(after.active){handleTaskLinkInput(g,a,{action:"cancel",seq:9});}
  assert(taskLinkView(g,0).cooldown>=TASK_LINK.cooldown-.051);assert(!taskLinkView(g,0).active);
 });
 test(map+": detach movement/stun cancels; completed detach from remote endpoint shocks engineer only and alerts both hunters static five seconds",()=>{
  const f=world(map),{g,a,one,two,sourceId,targetId,put}=f;create(f);
  assert(practiceAdvanceLinkSource(g,sourceId,0,0));assert(linkStation(g,sourceId).active);
  const at={x:a.x,z:a.z,floor:a.floor},beforeLives=a.lives;
  step(g,{0:{...idle},1:{...idle},8:{...idle},9:input("detach",1,{endpointId:targetId})},.025);
  assert(stateFor(g,9).taskLinkView.detach);
  ticks(g,.075,{9:{...idle,forward:1}});assert(!stateFor(g,9).taskLinkView.detach);assert(taskLinkView(g,0).active);
  put(two,targetId);step(g,{0:{...idle},9:input("detach",2,{endpointId:targetId})},.025);
  two.stun=.2;ticks(g,.025);assert(!stateFor(g,9).taskLinkView.detach);assert(taskLinkView(g,0).active);two.stun=0;two.stunRest=0;put(two,targetId);
  const failure=g.questFailureSeq??0;
  step(g,{0:{...idle},1:{...idle},8:{...idle},9:input("detach",3,{endpointId:targetId})},.025);
  ticks(g,.75);assert(taskLinkView(g,0).active);ticks(g,.025);
  assert(!taskLinkView(g,0).active);assert.equal(g.questFailureSeq,failure+1);assert.equal(a.lives,beforeLives);assert.equal(a.taskLinkShock,5);
  assert(taskLinkLocked(g,a));assert(!linkStation(g,sourceId).active);
  const alerts=[stateFor(g,8).taskLinkView.shockNotices,stateFor(g,9).taskLinkView.shockNotices];
  assert.deepEqual(alerts[0],alerts[1]);assert.equal(alerts[0].length,1);assert.deepEqual({x:alerts[0][0].x,z:alerts[0][0].z,floor:alerts[0][0].floor},at);assert.equal(alerts[0][0].remaining,5);
  assert.equal(taskLinkView(g,0).stations.find(q=>q.id===targetId).lockedFor,20);
  const old={x:a.x,z:a.z};ticks(g,.25,{0:{...idle,forward:1}});assert(Math.hypot(a.x-old.x,a.z-old.z)>0);assert(taskLinkLocked(g,a));
  ticks(g,4.75);assert.equal(taskLinkLocked(g,a),false);assert.equal(taskLinkView(g,0).shock,0);assert.equal(stateFor(g,8).taskLinkView?.shockNotices?.length??0,0);
 });
 test(map+": inactive source/teammate work never shocks, disconnect cleanup ends link",()=>{
  for(const teammate of [false,true]){
   const f=world(map),{g,a,b,sourceId,targetId,two,put}=f;create(f);
   if(teammate){put(b,sourceId);assert(practiceAdvanceLinkSource(g,sourceId,1,0));}
   const before=g.questFailureSeq??0;
   assert(handleTaskLinkInput(g,two,{action:"detach",seq:1,endpointId:targetId}).ok);
   assert(tickTaskLinkDetach(g,two,.8,null));
   assert.equal(g.questFailureSeq??0,before);assert(!a.taskLinkShock);assert(!b.taskLinkShock);assert(!taskLinkView(g,0).active);
  }
  const f=world(map);create(f);removePlayer(f.g,0);assert.equal(taskLinkView(f.g,1).links.length,0);
 });
}
for(const map of ["dorm","hospital"]){
 test(map+": teammate work at source earns no engineer credit; no fake non-engineer link",()=>{
  const f=world(map),{g,b,sourceId,targetId,put}=f;b.job="runner";put(b,sourceId);
  assert(!handleTaskLinkInput(g,b,{action:"create",seq:1,sourceId,targetId}).ok);
  create(f);
  assert(practiceAdvanceLinkSource(g,sourceId,1,50));ticks(g,.025);
  const l=taskLinkView(g,0).active;assert.equal(l.earned,0);assert.deepEqual(l.thresholds,[false,false]);assert.equal(linkStation(g,targetId).stage,0);
 });
 test(map+": bot hunter uses actual local endpoint and real host detach, never global target",()=>{
  const f=world(map),{g,a,b,sourceId,targetId,two}=f;create(f);
  a.x+=30;b.x+=30;two.slot=null;
  const hView=taskLinkHunterView(g,two);assert(hView.endpoints.some(x=>x.id===targetId));assert(!JSON.stringify(hView).includes(sourceId));
  ticks(g,.8);assert(!taskLinkView(g,0).active);assert.equal(g.questFailureSeq??0,0);assert.equal(taskLinkView(g,0).stations.find(q=>q.id===targetId).lockedFor,20);
 });
}

for(const map of ["dorm","hospital"])test(map+": bot engineer links real work action only, then normally solves source",()=>{
 const f=world(map),{g,a,sourceId}=f;a.bot=true;
 const s=linkStation(g,sourceId),yaw=Math.atan2(a.x-s.x,a.z-s.z);
 taskLinkBotEngineer(g,a,{...idle,yaw,use:false});assert(!taskLinkView(g,0).active);
 taskLinkBotEngineer(g,a,{...idle,yaw,use:true});assert.equal(taskLinkView(g,0).active.source.id,sourceId);
 assert(practiceAdvanceLinkSource(g,sourceId,0,50));tickTaskLinks(g,0);
 assert.equal(taskLinkView(g,0).active.applied,1);
});

for(const map of ["dorm","hospital"])test(map+": choose destination from anywhere, bind only on real source use, no credit beforehand",()=>{
 const f=world(map),{g,a,b,sourceId,targetId,put}=f;
 a.x=100;a.z=100;
 const intent={action:"select",seq:1,targetId};
 assert.deepEqual(sanitizeTaskLinkCommand(intent),intent);
 assert.equal(sanitizeTaskLinkCommand({...intent,units:2}),null);
 assert(handleTaskLinkInput(g,a,intent).ok);
 assert.equal(taskLinkView(g,0).pendingTarget,targetId);assert.equal(taskLinkView(g,0).active,null);
 assert.equal(taskLinkView(g,1).pendingTarget,null);
 assert(!JSON.stringify(taskLinkHunterView(g,g.ghost)).includes(targetId));
 assert.equal(linkStation(g,targetId).stage,0);
 put(a,sourceId);ticks(g,.025);assert.equal(taskLinkView(g,0).active,null);
 step(g,{0:{...idle,use:true},1:{...idle},8:{...idle},9:{...idle}},.025);
 const link=taskLinkView(g,0).active;assert(link);assert.equal(link.source.id,sourceId);assert.equal(link.target.id,targetId);
 assert.equal(taskLinkView(g,0).pendingTarget,null);assert.equal(link.applied,0);
 assert(practiceAdvanceLinkSource(g,sourceId,0,50));ticks(g,.025);
 assert.equal(taskLinkView(g,0).active?.applied,1);
});
