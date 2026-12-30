import {scoreEvent} from "./score-system.js";
// Host-owned task linking. All station answers, link topology, sequence
// acknowledgements and timers live off the network state in a private round.
import {taskLinkLocked,clearTaskLinkActorLock} from "./task-link-lock.js";
import {actionAt} from "./story.js";
import {questLinkRecord} from "./quest-work.js";
import {dormLinkRecord} from "./dorm-play.js";
import {linkStations,linkStation,validLinkSource,applyLinkUnits,shockLinkStation} from "./task-link-stations.js";
import {practiceSandbox,practiceHumanPaused,practiceHunterPaused} from "./practice-authority.js";
import {distance,sight} from "./floor.js";
import {hunterVisible,ghostCanSee} from "./hearing.js";
import {hunters} from "./hunters.js";
import {dashing,isCloaked} from "./ghost-powers.js";
import {listening} from "./listen-perk.js";
import {swinging,recoveringAttack} from "./ghost-combat.js";
import {animate} from "./actor-motion.js";

export const TASK_LINK=Object.freeze({cooldown:20,block:20,detachTime:.8,detachReach:1.5,shock:5,thresholds:[.5,1]});
const states=new WeakMap(),EPS=1e-8,keepEvents=3;
const round=g=>states.get(g);
export function initTaskLinks(g){if(g&&!states.has(g))states.set(g,{time:0,links:new Map(),plans:new Map(),blocks:new Map(),detaches:new Map(),seq:new WeakMap(),cooldowns:new WeakMap(),shocks:[],ended:[],history:[],eventSeq:0,stations:null,stationRefresh:0,linkStamp:""});}
const actorSlot=(g,p)=>Object.keys(g.players||{}).find(k=>g.players[k]===p);
const isHunter=(g,p)=>!!p&&hunters(g).includes(p);
const living=p=>!!p&&!p.eliminated&&!p.escaped&&!p.downed;
const cooldown=(s,p)=>Math.max(0,(s.cooldowns.get(p)||0)-s.time);
const blocked=(s,id)=>Math.max(0,(s.blocks.get(id)||0)-s.time);
const linked=(s,id)=>[...s.links.values()].find(l=>l.sourceId===id||l.targetId===id);
const remaining=(s,until)=>Math.max(0,Math.ceil((until-s.time-EPS)*100)/100);
const ok=extra=>({ok:true,...extra}),bad=reason=>({ok:false,reason});
const stationId=v=>typeof v==="string"&&v.length>0&&v.length<=100&&/^[A-Za-z0-9:_-]+$/.test(v);
export function sanitizeTaskLinkCommand(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Number.isSafeInteger(raw.seq)||raw.seq<1)return null;
 const {action,seq,sourceId,targetId,endpointId}=raw;
 if(action==="create"&&Object.keys(raw).every(k=>["action","seq","sourceId","targetId"].includes(k))&&stationId(sourceId)&&stationId(targetId)&&sourceId!==targetId)return {action,seq,sourceId,targetId};
 if(action==="select"&&Object.keys(raw).every(k=>["action","seq","targetId"].includes(k))&&stationId(targetId))return {action,seq,targetId};
 if(action==="detach"&&Object.keys(raw).every(k=>["action","seq","endpointId"].includes(k))&&stationId(endpointId))return {action,seq,endpointId};
 if((action==="cancel"||action==="cancelDetach")&&Object.keys(raw).every(k=>["action","seq"].includes(k)))return {action,seq};
 return null;
}
function engineerReady(g,s,p){return p?.job==="engineer"&&living(p)&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null&&!p.adrenalinePending&&!taskLinkLocked(g,p)&&!s.links.has(actorSlot(g,p))&&cooldown(s,p)<=EPS;}
function canLink(g,s,p,st){
 return p?.job==="engineer"&&living(p)&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null&&!p.adrenalinePending&&
    !taskLinkLocked(g,p)&&!s.links.has(actorSlot(g,p))&&cooldown(s,p)<=EPS&&!blocked(s,st.id)&&!linked(s,st.id)&&
    st.sourceSupported!==false&&(st.sourceSupported||st.supported)&&st.unlocked&&!st.done&&!st.started&&st.owner==null&&p.floor===st.floor&&distance(p,st)<=st.reach+EPS&&sight(p,st,g);
}
function canTarget(s,st){
 return !!st?.supported&&st.unlocked&&!st.done&&!blocked(s,st.id)&&!linked(s,st.id);
}
const hunterFree=h=>!!h?.active&&!h.vault&&!h.breakWall&&!h.practiceAbsent&&h.hearts!==0&&!h.delay&&!h.stun&&!h.frozen&&!h.transit&&!h.doorPush&&!h.wardrobeSearch&&!h.traceChannel&&!h.traceAiming&&!h.cursedSwapRemaining&&!h.shadowActive&&!h.shadowReform&&!dashing(h)&&!swinging(h)&&!recoveringAttack(h)&&!listening(h)&&!isCloaked(h);
function endpointVisible(g,h,p){
 return !!h?.active&&h.hearts!==0&&!h.practiceAbsent&&!h.transit&&h.floor===p.floor&&hunterVisible(h,p,g);
}
function endpointNear(g,h,p){
 return endpointVisible(g,h,p)&&distance(h,p)<=TASK_LINK.detachReach+EPS&&sight(h,p,g);
}
function point(st){return {id:st.id,name:st.name,x:st.x,z:st.z,floor:st.floor,...(st.v2?{v2:true}:{})};}
const units=(st,owner)=>Math.max(0,st?.earnedBy?.[String(owner)]||0);
function stationPair(g,l,stations=null){
 const a=stations?.get(l.sourceId)??linkStation(g,l.sourceId),b=stations?.get(l.targetId)??linkStation(g,l.targetId);
 return [a,b];
}
function stationProjection(st,slot){return {...point(st),type:st.type,room:st.room,sourceSupported:!!(st.sourceSupported??st.supported),supported:!!st.supported,unlocked:!!st.unlocked,started:!!st.started,done:!!st.done,reason:st.reason||"",owner:st.owner??null,active:!!st.active,progress:st.progress||0,maxUnits:st.maxUnits||0,earned:st.earned||0,ownEarned:units(st,slot),completedUnits:st.stage||0};}
function linkProjection(g,l,slot,stations=null){
 const [a,b]=stationPair(g,l,stations),source=a?stationProjection(a,slot):l.source,target=b?stationProjection(b,slot):l.target;
 const earned=Math.max(l.earned,a?units(a,l.owner)-l.base:0),ratio=Math.min(1,earned/Math.max(1,l.sourceMax));
 return {id:l.id,owner:l.owner,source:{...source,earned,progress:ratio},target:{...target,transferred:l.applied},
  progress:ratio,earned,maxUnits:l.sourceMax,applied:l.applied,transferred:l.applied,pending:l.pending,thresholds:[...l.thresholds],
  eventSeq:l.eventSeq};
}
function history(g,s,kind,l,extra={}){
 if(!practiceSandbox(g))return;
 s.history.push({kind,eventSeq:s.eventSeq,time:Math.round(s.time*100)/100,owner:l.owner,sourceId:l.sourceId,targetId:l.targetId,...extra});
 if(s.history.length>32)s.history.splice(0,s.history.length-32);
}
function end(g,s,l,reason,stations=null){
 if(s.links.get(l.owner)!==l)return;
 const final=linkProjection(g,l,l.owner,stations);
 s.links.delete(l.owner);
 for(const [h,d] of s.detaches)if(d.link===l){s.detaches.delete(h);delete h.taskLinkDetach;delete h.taskLinkDetachYaw;}
 const p=g.players?.[l.owner];
 if(p){s.cooldowns.set(p,s.time+TASK_LINK.cooldown);p.recharge=TASK_LINK.cooldown;}
 s.ended.push({...final,sourceId:l.sourceId,targetId:l.targetId,reason,endReason:reason,eventSeq:++s.eventSeq,until:s.time+keepEvents});
 if(s.ended.length>16)s.ended.splice(0,s.ended.length-16);history(g,s,"end",l,{reason,applied:l.applied,pending:l.pending});
}
function detach(g,s,h,d){
 const l=d.link;settle(g,s);if(s.links.get(l.owner)!==l)return false;
 ++s.eventSeq;history(g,s,"detach",l,{endpointId:d.endpointId});
 const [source]=stationPair(g,l);
 if(source?.active&&String(source.owner)===String(l.owner)){
  const worker=g.players[source.owner];
  if(living(worker)&&worker.job==="engineer"){
   const at={x:worker.x,z:worker.z,floor:worker.floor};
   if(shockLinkStation(g,l.sourceId,source.owner)){
    worker.taskLinkShock=TASK_LINK.shock;scoreEvent(g,h,"interrupt");
    const eventSeq=++s.eventSeq;
    s.shocks.push({...at,id:eventSeq,eventSeq,failureSeq:g.questFailureSeq??null,worker:String(source.owner),until:s.time+TASK_LINK.shock});
    if(s.shocks.length>16)s.shocks.splice(0,s.shocks.length-16);history(g,s,"shock",l,{worker:String(source.owner),...at});
   }
  }
 }
 s.blocks.set(d.endpointId,s.time+TASK_LINK.block);s.stations=null;
 end(g,s,l,"detached");
 return true;
}
export function handleTaskLinkInput(g,p,raw,{bot=false}={}){
 const s=round(g),c=sanitizeTaskLinkCommand(raw),slot=actorSlot(g,p),hunter=isHunter(g,p);
 if(!s||!c||(!hunter&&slot==null)||g.result)return bad("invalid");
 if(!bot){if(c.seq<=(s.seq.get(p)||0))return bad("duplicate");s.seq.set(p,c.seq);}
 if(hunter){
  if(c.action==="cancelDetach"){cancelTaskLinkDetach(g,p);return ok();}
  if(c.action!=="detach"||!hunterFree(p))return bad("hunter-not-ready");
  const l=linked(s,c.endpointId),station=l&&linkStation(g,c.endpointId);
  if(!station||!endpointNear(g,p,station)||s.detaches.has(p)||[...s.detaches.values()].some(d=>d.endpointId===c.endpointId))return bad("endpoint-not-ready");
  s.detaches.set(p,{link:l,endpointId:c.endpointId,x:p.x,z:p.z,floor:p.floor,point:point(station),remaining:TASK_LINK.detachTime});p.taskLinkDetach=.0001;p.taskLinkDetachYaw=Math.atan2(station.x-p.x,station.z-p.z);
  return ok();
 }
 if(p.job!=="engineer")return bad("not-engineer");
 if(c.action==="cancel"){if(s.plans.delete(slot))return ok();const l=s.links.get(slot);if(!l)return bad("no-link");end(g,s,l,"cancelled");return ok();}
 if(c.action==="select"){
  if(!engineerReady(g,s,p))return bad("not-ready");
  const stations=linkStations(g),target=stations.find(st=>st.id===c.targetId);
  if(!canTarget(s,target))return bad("not-ready");
  const source=stations.filter(st=>st.id!==target.id&&canLink(g,s,p,st)&&validLinkSource(g,p,st.id))
   .sort((a,b)=>distance(p,a)-distance(p,b)||a.id.localeCompare(b.id))[0];
  if(source)return createLink(g,s,p,slot,source,target);
  s.plans.set(slot,target.id);return ok({pending:true});
 }
 if(c.action!=="create")return bad("wrong-role");
 const a=linkStation(g,c.sourceId),b=linkStation(g,c.targetId);
 if(!a||!canLink(g,s,p,a)||!validLinkSource(g,p,a.id)||!canTarget(s,b)||!(a.maxUnits>0))return bad("not-ready");
 return createLink(g,s,p,slot,a,b);
}
function createLink(g,s,p,slot,a,b){
 s.plans.delete(slot);
 const l={owner:slot,sourceId:a.id,targetId:b.id,source:point(a),target:point(b),sourceMax:a.maxUnits,base:units(a,slot),earned:0,
  thresholds:[false,false],pending:0,applied:0,id:++s.eventSeq,eventSeq:s.eventSeq};
 s.links.set(slot,l);s.stations=null;history(g,s,"create",l);animate(p,"taskLink");return ok();
}
// Invoked inside the ordinary hunter tick after beam/stun checks; practice
// may call the same routine directly on a real local rehearsal actor.
export function tickTaskLinkDetach(g,h,dt,input=null){
 const s=round(g),d=s?.detaches.get(h);if(!d)return false;
 const endpoint=d.point,moved=Math.hypot(h.x-d.x,h.z-d.z)>.04||h.floor!==d.floor;
 if(g.result||!hunterFree(h)||moved||!endpoint||!endpointNear(g,h,endpoint)||s.links.get(d.link.owner)!==d.link||
    input&&(Math.hypot(input.forward||0,input.right||0)>.12||input.skill||input.attack||input.perk||input.use||input.shadowHold||input.dollAction||input.trace?.length)){
  cancelTaskLinkDetach(g,h);return false;
 }
 h.motion=h.motionX=h.motionZ=0;h.running=false;
 d.remaining=Math.max(0,d.remaining-Math.max(0,Number.isFinite(dt)?dt:0));
 h.taskLinkDetach=1-d.remaining/TASK_LINK.detachTime;
 if(d.remaining<=EPS){cancelTaskLinkDetach(g,h);detach(g,s,h,d);}
 return true;
}
export function cancelTaskLinkDetach(g,h){round(g)?.detaches.delete(h);if(h){delete h.taskLinkDetach;delete h.taskLinkDetachYaw;}}
export function removeTaskLinkActor(g,p){
 const s=round(g);if(!s||!p)return;
 cancelTaskLinkDetach(g,p);
 const slot=actorSlot(g,p),l=s.links.get(slot);s.plans.delete(slot);if(l)end(g,s,l,"owner-left");
 if(p.taskLinkShock)delete p.taskLinkShock;
}
export function clearTaskLinks(g){
 const s=round(g);if(!s)return;
 s.links.clear();s.plans.clear();for(const h of s.detaches.keys()){delete h.taskLinkDetach;delete h.taskLinkDetachYaw;}s.detaches.clear();s.blocks.clear();s.shocks.length=0;s.ended.length=0;s.cooldowns=new WeakMap();s.stations=null;
 for(const p of Object.values(g.players||{}))delete p.taskLinkShock;
}
function age(g,s,dt){
 s.time+=Number.isFinite(dt)?Math.max(0,dt):0;
 for(const [id,until] of s.blocks)if(until<=s.time+EPS)s.blocks.delete(id);
 s.shocks=s.shocks.filter(q=>q.until>s.time+EPS);s.ended=s.ended.filter(q=>q.until>s.time+EPS);
 for(const [id,p] of Object.entries(g.players)){
  const hit=s.shocks.filter(q=>q.worker===id).at(-1);
  if(hit)p.taskLinkShock=remaining(s,hit.until);else if(p.taskLinkShock)delete p.taskLinkShock;
 }
}
// Cheap checkpoint signatures trigger immediate processing on an earned
// unit/owner/cancel/death, without rebuilding the entire hospital catalogue
// at 40 simulation ticks per second. Unrelated unlocks refresh at 5 Hz.
function linkStamp(g,s){
 const record=g.hospital?questLinkRecord:dormLinkRecord;
 return [...s.links.values()].map(l=>{
  const source=record(g,l.sourceId),target=record(g,l.targetId);
  const owner=String(l.owner);
  const worker=id=>g.hospital?Object.keys(g.questWork?.sessions||{}).find(k=>g.questWork.sessions[k].id===id):Object.keys(g.players).find(k=>g.players[k].work?.id===id);
  return [owner,living(g.players[owner]),source?.stage,source?.done,source?.earnedBy?.[owner],target?.stage,target?.done,worker(l.sourceId),worker(l.targetId)].join(":");
 }).join("|");
}
function settle(g,s,force=true){
 if(!s.links.size&&!Object.values(g.players||{}).some(p=>p.job==="engineer")){s.stations=null;return;}
 const stamp=linkStamp(g,s);
 if(!force&&s.stations&&stamp===s.linkStamp&&s.time<s.stationRefresh-EPS)return;
 s.stationRefresh=s.time+.2;s.linkStamp=stamp;
 const stations=new Map(linkStations(g).map(q=>[q.id,q]));s.stations=stations;
 for(const [slot,id] of s.plans)if(!living(g.players[slot])||g.players[slot].job!=="engineer"||!canTarget(s,stations.get(id)))s.plans.delete(slot);
 for(const l of [...s.links.values()]){
  const owner=g.players[l.owner],[source,target]=stationPair(g,l,stations);
  if(!living(owner)||owner.job!=="engineer"){end(g,s,l,"owner-lost",stations);continue;}
  if(!source||!target){end(g,s,l,"station-lost",stations);continue;}
  if(target.done){end(g,s,l,"target-complete",stations);continue;}
  // Only units actually solved by this engineer after linking count. A
  // teammate, a partial/failed input, or assisted checkpoints contributes 0.
  const earned=Math.max(l.earned,units(source,l.owner)-l.base);
  l.earned=earned;
  for(let i=0;i<TASK_LINK.thresholds.length;i++)if(!l.thresholds[i]&&earned+EPS>=TASK_LINK.thresholds[i]*l.sourceMax){
   l.thresholds[i]=true;l.pending++;l.eventSeq=++s.eventSeq;history(g,s,"threshold",l,{threshold:100*TASK_LINK.thresholds[i]});
  }
  // Each threshold grants at most one whole checkpoint. The station
  // adapter defers unsafe grants without altering nonce/active gesture.
  if(l.pending>0){
   const applied=Math.min(l.pending,Math.max(0,applyLinkUnits(g,l.targetId,l.pending,owner)));
   if(applied){scoreEvent(g,owner,"skill",applied);l.pending-=applied;l.applied+=applied;l.eventSeq=++s.eventSeq;history(g,s,"transfer",l,{units:applied,applied:l.applied});stations.set(l.targetId,linkStation(g,l.targetId));}
  }
  // Source may be completed by multiple teammates; a pending approved
  // grant survives until safe, never awarding missed thresholds.
  if(source.done&&l.pending===0)end(g,s,l,"completed",stations);
 }
}
export function tickTaskLinks(g,dt=0,{phase="both"}={}){
 const s=round(g);if(!s)return;
 if(g.result){clearTaskLinks(g);return;}
 if(phase!=="finish")age(g,s,dt);
 for(const [h,d] of s.detaches)if(!isHunter(g,h)||!hunterFree(h)||h.floor!==d.floor||Math.hypot(h.x-d.x,h.z-d.z)>.04)cancelTaskLinkDetach(g,h);
 if(phase!=="start"){settle(g,s,phase==="both");for(const p of Object.values(g.players||{}))if(s.cooldowns.has(p))p.recharge=cooldown(s,p);}
}
// Choosing a target away from a machine arms a plan, not a real cable.
 // Bind only when the host sees the ordinary use action at a valid source,
 // before starting its first checkpoint. No credit for walking or selecting.
export function taskLinkHumanEngineer(g,p,input){
 const s=round(g),slot=actorSlot(g,p),targetId=s?.plans.get(slot);
 if(!targetId||p.bot||input?.use!==true||p.work||p.questPose||!engineerReady(g,s,p))return;
 const action=actionAt(g,{...p,yaw:input.yaw,pitch:input.pitch}),id=action?.idTask??action?.taskId;
 if(!id||id===targetId)return;
 const stations=linkStations(g),a=stations.find(st=>st.id===id),b=stations.find(st=>st.id===targetId);
 if(a&&canLink(g,s,p,a)&&validLinkSource(g,p,a.id)&&canTarget(s,b))createLink(g,s,p,slot,a,b);
}
export function taskLinkBotEngineer(g,p,input){
 const s=round(g);
 if(!s||p.job!=="engineer"||!p.bot||practiceHumanPaused(g,p)||!input?.use||input.use!==true||!living(p)||p.work||p.questPose||Math.hypot(input.forward||0,input.right||0)>.1||s.links.has(actorSlot(g,p))||cooldown(s,p)>EPS)return;
 const stations=linkStations(g),action=actionAt(g,{...p,yaw:input.yaw,pitch:input.pitch}),id=action?.idTask??action?.taskId,near=stations.find(q=>q.id===id&&canLink(g,s,p,q));
 if(!near)return;
 const targets=stations.filter(q=>q.id!==near.id&&canTarget(s,q)).sort((a,b)=>Number(b.owner!=null)-Number(a.owner!=null)||b.maxUnits-a.maxUnits);
 const target=targets[0];if(target)handleTaskLinkInput(g,p,{action:"create",sourceId:near.id,targetId:target.id,seq:1},{bot:true});
}
export function taskLinkBotHunter(g,h){
 const s=round(g);if(!s?.links.size||h.slot!=null||practiceHunterPaused(g,h)||s.detaches.has(h)||!hunterFree(h))return null;
 if(Object.values(g.players).some(p=>living(p)&&ghostCanSee(h,p,g)))return null;
 const stations=[...s.links.values()].flatMap(l=>[l.source,l.target]);
 const targets=stations.filter(q=>endpointVisible(g,h,q)&&distance(h,q)<=4).sort((a,b)=>distance(h,a)-distance(h,b));
 for(const endpoint of targets)if(endpointNear(g,h,endpoint)&&handleTaskLinkInput(g,h,{action:"detach",endpointId:endpoint.id,seq:1},{bot:true}).ok)return null;
 return targets.find(q=>!endpointNear(g,h,q))??null;
}
function stationViews(g,s,p,slot,stations){
 return stations.map(st=>({...stationProjection(st,slot),sourceReady:canLink(g,s,p,st),lockedFor:Math.ceil(blocked(s,st.id)),linked:!!linked(s,st.id)}));
}
const shockProjection=(s,q)=>({id:q.id,x:q.x,z:q.z,floor:q.floor,remaining:remaining(s,q.until),eventSeq:q.eventSeq,failureSeq:q.failureSeq});
export function taskLinkHunterView(g,hunter){
 const s=round(g);if(!s||!isHunter(g,hunter)||g.result)return null;
 if(!s.links.size&&!s.shocks.length&&!s.seq.has(hunter))return null;
 const endpoints=[],d=s.detaches.get(hunter);
 for(const l of s.links.values())for(const q of [l.source,l.target]){
  if(!endpointVisible(g,hunter,q))continue;
  // Endpoint id authenticates a local interaction only. Never expose
  // partner station, owner, link IDs, transferred units or other coords.
  const detaching=d?.endpointId===q.id;
  endpoints.push({id:q.id,x:q.x,z:q.z,floor:q.floor,canDetach:hunterFree(hunter)&&endpointNear(g,hunter,q),detaching,progress:detaching?1-d.remaining/TASK_LINK.detachTime:0});
 }
 const shockNotices=s.shocks.map(q=>shockProjection(s,q));
 return {role:"hunter",seq:s.seq.get(hunter)||0,endpoints,detach:d?{endpointId:d.endpointId,progress:1-d.remaining/TASK_LINK.detachTime,remaining:d.remaining}:null,
  shockNotices,shockNotice:shockNotices.at(-1)??null};
}
export function taskLinkView(g,slot,{presentationOnly=false}={}){
 const s=round(g);
 if(!s)return g?.taskLinkView??null; // recipient-filtered guest view only
 if(g.result||slot==null)return null;
 const hunter=hunters(g).find(h=>h.slot===slot),p=g.players?.[slot];
 if(hunter)return taskLinkHunterView(g,hunter); if(!p)return null;
 const engineer=p.job==="engineer";
 if(!engineer&&!s.links.size&&!s.ended.length&&!s.shocks.length)return null;
 const map=s.stations??new Map((s.links.size||engineer&&!presentationOnly?linkStations(g):[]).map(q=>[q.id,q]));const stations=engineer&&!presentationOnly?[...map.values()]:[];
 const links=[...s.links.values()].map(l=>linkProjection(g,l,String(slot),map));
 const endedLinks=s.ended.map(({until,...e})=>{
  const source={...e.source},target={...e.target};
  if(String(e.owner)!==String(slot)){delete source.ownEarned;delete target.ownEarned;}
  return {...e,source,target,remaining:remaining(s,until)};
 });
 const shock=Number(p.taskLinkShock)||0;
 return {role:"human",seq:s.seq.get(p)||0,cooldown:cooldown(s,p),shock,links,active:links.find(l=>String(l.owner)===String(slot))??null,endedLinks,events:endedLinks,
  ...(engineer&&!presentationOnly?{stations:stationViews(g,s,p,String(slot),stations),pendingTarget:s.plans.get(String(slot))??null}:{}),
  shocks:s.shocks.filter(q=>q.floor===p.floor&&sight(p,q,g)).map(q=>shockProjection(s,q))};
}
// Debug APIs are capability-gated; remote game inputs cannot invoke them.
export function taskLinkPracticeView(g,slot=0){
 const s=round(g);if(!s||!practiceSandbox(g))return null;
 const stations=linkStations(g),map=new Map(stations.map(q=>[q.id,q])),p=g.players?.[slot],links=[...s.links.values()].map(l=>linkProjection(g,l,String(slot),map));
 return {stations:stationViews(g,s,p,String(slot),stations),links,active:links.find(l=>String(l.owner)===String(slot))??null,
  blocks:[...s.blocks].map(([id,until])=>({id,station:id,remaining:remaining(s,until)})),
  events:s.history.map(q=>({...q})),history:s.history.map(q=>({...q})),endedLinks:s.ended.map(({until,...q})=>({...q,remaining:remaining(s,until)})),shockNotices:s.shocks.map(q=>shockProjection(s,q)),cooldown:p?cooldown(s,p):0,seq:p?s.seq.get(p)||0:0};
}
export function resetTaskLinkPractice(g,slot=0,{what="all",station}={}){
 const s=round(g);if(!s||!practiceSandbox(g)||!["cooldown","blocks","links","all"].includes(what))return bad("practice-only");
 if(what==="links"||what==="all")for(const [owner,id] of s.plans)if((slot==null||String(owner)===String(slot))&&(!station||id===station))s.plans.delete(owner);
 if(what==="links"||what==="all")for(const l of [...s.links.values()])if((slot==null||String(l.owner)===String(slot))&&(!station||l.sourceId===station||l.targetId===station))end(g,s,l,"practice-reset");
 if(what==="blocks"||what==="all"){if(station)s.blocks.delete(station);else s.blocks.clear();}
 if(what==="cooldown"||what==="all")for(const [id,p] of Object.entries(g.players))if(slot==null||String(id)===String(slot)){s.cooldowns.delete(p);if(p.job==="engineer")p.recharge=0;if(what==="all"){delete p.taskLinkShock;clearTaskLinkActorLock(g,p);}}
 if(what==="all"){for(const h of s.detaches.keys()){delete h.taskLinkDetach;delete h.taskLinkDetachYaw;}s.detaches.clear();s.shocks.length=0;s.ended.length=0;s.history.length=0;}
 return ok();
}

export function reduceTaskLinkCooldown(g,p,fraction){
 const s=round(g);if(!s)return false;const t=cooldown(s,p);if(t<=EPS)return false;
 p.recharge=t*(1-fraction);s.cooldowns.set(p,s.time+p.recharge);return true;
}
