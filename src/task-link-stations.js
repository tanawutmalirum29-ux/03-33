import {dormTask} from "./dorm-quests.js";
// Engineer's target catalogue, based on live authoritative authored stations.
// No private answers, boards, or nonces cross this API.
import {hospitalQuestSpecs,hospitalQuestOverview,hospitalAction,grantHospitalLinkCheckpoint} from "./hospital.js";
import {interact} from "./story.js";
import {questLinkRecord,shockQuestLink,questView,practiceQuestCheckpoint,resetPracticeQuestWork} from "./quest-work.js";
import {activeTask,available,done,names,target,tasks,routes,siteName} from "./dorm-quests.js";
import {dormLinkRecord,grantDormLinkCheckpoint,shockDormLink,workOwner,practiceAdvanceDormLink,practiceResetDormLink,practiceBeginDormLink} from "./dorm-play.js";
import {dormPlannedSteps} from "./dorm-puzzles.js";
import {distance,sight} from "./floor.js";
import {practiceSandbox} from "./practice-authority.js";
import {taskLinkLocked} from "./task-link-lock.js";
const hospitalReason=s=>s.route!=null||s.type==="exit"?"ทางหนีต้องลงมือเอง":
 ["pickup","fuse"].includes(s.type)?"ต้องเก็บและใช้ไอเทมจริง":
 !["wires","generator","radio","valve","move","mechanism","bell","cctv","documents","safe","computer","flare"].includes(s.type)?"ไม่มีขั้นย่อยที่ส่งต่อได้":"";
const dormReason=id=>routes.includes(id)||["fireKey","rearKey","frontKey"].includes(id)?"ทางหนีต้องลงมือเอง":
 tasks[id].supply||id==="breaker"?"ต้องเก็บและใช้ไอเทมจริง":
 !["vent","pins","timing","balance","tune","match","pairs","register","frames","echo","keypad","splice"].includes(tasks[id].type)?"ไม่มีขั้นย่อยที่ส่งต่อได้":"";
const shape=(s,metadata,reason)=>{
 const steps=metadata?.steps??s.steps??0,stage=s.done?steps:metadata?.stage??s.stage??0;
 return {...s,title:s.name,steps,maxUnits:steps,stage,started:metadata?.started??stage>0,earned:metadata?.earned??0,earnedBy:metadata?.earnedBy??{},progress:steps?stage/steps:0,
  active:s.owner!=null,sourceSupported:!s.exit&&!s.repeatable&&steps>1,supported:!reason&&steps>1,reason:reason||(!s.unlocked&&!s.done?s.lockReason||"ทำเงื่อนไขก่อน":"")};
};
export function linkStations(game){
 if(game?.hospital){
  const spec=hospitalQuestSpecs(game),overview=new Map(hospitalQuestOverview(game).map(s=>[s.id,s]));
  return spec.map(s=>{
   const q=overview.get(s.id);
   return shape({id:s.id,name:s.title,type:s.type,x:s.x,z:s.z,floor:s.floor,room:s.name,reach:s.reach,
    exit:s.route!=null||s.type==="exit",repeatable:s.id.startsWith("hospital:panel:"),steps:q?.steps??0,owner:q?.owner??null,done:s.status==="done",unlocked:s.status==="open",lockReason:s.lockReason},
    questLinkRecord(game,s.id),hospitalReason(s));
  });
 }
 if(!game?.dorm)return [];
 return names.filter(id=>activeTask(game,id)).map(id=>{
  const t=dormTask(game,id),at=target(game,id),actor=workOwner(game,id);
  const owner=actor?Object.keys(game.players).find(slot=>game.players[slot]===actor):null;
  const completed=done(game,id),unlocked=available(game,id)&&!completed;
  return shape({id,name:t.title,type:t.type,x:at.x,z:at.z,floor:at.floor,room:siteName(game,id),reach:id==="unlock"?1.52:1.85,
   v2:true,exit:routes.includes(id),repeatable:id==="breaker",steps:dormPlannedSteps(id),done:completed,unlocked,owner:owner??null},dormLinkRecord(game,id),dormReason(id));
 });
}
export function linkStation(game,id){return linkStations(game).find(s=>s.id===id)??null;}
export function validLinkSource(game,p,id){
 const s=linkStation(game,id);
 return !!(s?.sourceSupported&&s.unlocked&&!s.started&&!s.done&&s.owner==null&&p?.job&&!p.eliminated&&!p.downed&&!p.transit&&!p.hidden&&!p.hospitalHide&&p.camera==null&&!taskLinkLocked(game,p)&&p.floor===s.floor&&distance(p,s)<=s.reach&&sight(p,s,game));
}
export function applyLinkUnits(game,id,units=1,owner){
 if(!Number.isInteger(units)||units<=0||game.result)return 0;
 const s=linkStation(game,id);
 if(!s?.supported||!s.unlocked||s.done)return 0;
 let applied=0;
 for(let i=0;i<Math.min(units,2);i++){
  const ok=game.hospital?grantHospitalLinkCheckpoint(game,id,owner):grantDormLinkCheckpoint(game,id,owner);
  if(!ok)break;applied++;
 }
 return applied;
}
export function shockLinkStation(game,id,slot){
 const s=linkStation(game,id);
 if(!s?.active||String(s.owner)!==String(slot)||game.result)return false;
 return game.hospital?shockQuestLink(game,id,slot):shockDormLink(game,id,slot);
}


// Local practice only: progress through the same authoritative commits,
// including the ordinary final completion callback, without advancing the
// shared game clock or simulating unrelated actors.
export function practiceAdvanceLinkSource(game,stationId,slot,threshold){
 if(!practiceSandbox(game)||game.result||![0,.5,1,50,100].includes(threshold))return false;
 const p=game.players?.[slot],s=linkStation(game,stationId);
 if(!p||!s?.sourceSupported||!s.unlocked||s.done||p.floor!==s.floor||distance(p,s)>s.reach||!sight(p,s,game)||taskLinkLocked(game,p))return false;
 // Practice must not shortcut actual inventory acquisition or installation.
 if(["fuse","pickup"].includes(s.type)||game.dorm&&tasks[stationId]?.supply)return false;
 if(threshold===0){
  if(game.hospital){const a=hospitalAction(game,p);if(!a||a.taskId!==stationId)return false;if(!questView(game,p))interact(game,p,true);return questView(game,p)?.id===stationId;}
  return practiceBeginDormLink(game,p,stationId);
 }
 const goal=Math.ceil(s.steps*(threshold>1?threshold/100:threshold));
 for(let n=0;n<s.steps;n++){
  const current=linkStation(game,stationId);
  if(current.done||(current.earnedBy[String(slot)]||0)>=goal)return true;
  if(game.hospital){
   let a=hospitalAction(game,p);
   if(!a||a.taskId!==stationId)return false;
   if(!questView(game,p)){interact(game,p,true);a=hospitalAction(game,p);}
   if(questView(game,p)?.id!==stationId)return false;
   interact(game,p,practiceQuestCheckpoint);
  }else if(!practiceAdvanceDormLink(game,p,stationId,slot))return false;
 }
 const after=linkStation(game,stationId);
 return !!after&&(after.done||(after.earnedBy[String(slot)]||0)>=goal);
}
export function practiceResetLinkStation(game,id){
 const s=linkStation(game,id);
 if(!practiceSandbox(game)||!s?.sourceSupported||s.done)return false;
 return game.hospital?resetPracticeQuestWork(game,id):practiceResetDormLink(game,id);
}
