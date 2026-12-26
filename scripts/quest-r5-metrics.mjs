// QA-only observation. No game mutation, no extra input, no forced outcome.
// Categories are mutually exclusive standing person-time. Intent labels
// are kept separate from actual observed host effects, never credited
// as work merely because a bot chose "watch" or "supply".
import { hunters,asHunter } from "../src/hunters.js";
import { beamHits } from "../src/game.js";
import { sight } from "../src/floor.js";
import { isCloaked } from "../src/ghost-powers.js";
import { lightCharge } from "../src/inventory.js";
import { hospitalPlans } from "../src/hospital-plan.js";

const inc=(obj,key,value=1)=>obj[key]=(obj[key]||0)+value;
const rnd=n=>Math.round(n*100)/100;
const meters=(p,g)=>Math.hypot(p.x-g.x,p.z-g.z);
const within=(p,g,r)=>p.floor===g.floor&&(p.x-g.x)**2+(p.z-g.z)**2<=r*r;
const available=p=>p&&!p.eliminated&&!p.downed;
const itemIDs=p=>p.items?.map(i=>i.id).join(",")??"";
function resource(p){
 if(!p)return null;
 let battery=0,wards=0;
 for(const i of p.items||[]){battery+=lightCharge(i);if(i.type==="ward")wards++;}
 return {slot:p.slot??null,lives:p.lives??0,hits:p.hits??0,downed:!!p.downed,eliminated:!!p.eliminated,
  floor:p.floor,x:rnd(p.x??0),z:rnd(p.z??0),wards,battery:rnd(battery),guardUses:p.guardUses??0,
  recharge:rnd(p.recharge??0),shield:rnd(p.shield??0),items:(p.items||[]).map(i=>({id:i.id,type:i.type,...(i.type==="light"?{battery:rnd(lightCharge(i))}:{})}))};
}
const rounded=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,rnd(v)]));
const locked=g=>!!(g?.stun>1e-8||g?.frozen||g?.stunned>0);
const visible=(game,p,g)=>g?.active&&!g.delay&&!isCloaked(g)&&p.floor===g.floor&&meters(p,g)<8&&sight(p,g,game);
function state(game,p){
 let threat=null,threatDistance=Infinity;
 // LOS-tested retreat evidence only; invisible hunters are not counted.
 if(available(p))for(const g of hunters(game)){const d=meters(p,g);if(d<threatDistance&&d<8&&visible(game,p,g)){threat=g;threatDistance=d;}}
 return {x:p.x,z:p.z,floor:p.floor,hits:p.hits||0,lives:p.lives||0,downed:!!p.downed,eliminated:!!p.eliminated,
   wardSeq:p.wardSeq||0,guardUses:p.guardUses||0,guardDash:!!p.guardDash,guardHit:!!p.guardHit,items:itemIDs(p),
   itemTypes:p.items?.map(i=>i.type).join(",")??"",hidden:!!p.hidden,hide:!!p.hospitalHide,transit:!!p.transit,
   light:!!p.light,battery:rnd((p.items||[]).reduce((sum,i)=>sum+lightCharge(i),0)),wards:(p.items||[]).filter(i=>i.type==="ward").length,resourceThreat:threat!=null?resource(p):null,threatX:threat?.x,threatZ:threat?.z,threatDistance};
}
function hunterSnapshot(g){return {type:g.type,active:!!g.active,delay:g.delay||0,locked:locked(g),stun:g.stun||0,frozen:!!g.frozen,beamRest:g.beamRest||0,stunRest:g.stunRest||0,catches:g.catches||0};}

export function makeQuestMetrics(game,dt){
 const time={},idleReasons={},supportIntent={},supportEffects={},hostEvents={},floorCategories={},chapterCategories={},phaseCategories={};
 const group={personSeconds:0,nearPersonSeconds:0,near4PersonSeconds:0,nearGhostPersonSeconds:0,largestAfterSpawn:0,longestGroupHoldSeconds:0,longestFourHoldSeconds:0,groupHold:0,fourHold:0};
 const combat={stunTransitions:0,beamFreezeTransitions:0,stunPersonSeconds:0,beamFrozenPersonSeconds:0,lockedHunterSeconds:0,maxContinuousLockSeconds:0,wardAttempts:0,wardHits:0,guardAttempts:0,guardHits:0,multiBeamFrames:0,multiBeamSeconds:0,groupStunTransitions:0,groupLocks:0,hunterHits:0,immuneHunterSeconds:0};
 const lockRuns=new Map(),hunterStats=new Map();
 const hitEvents=[],takeoverEvents=[],removalEvents=[],lastOwnerData=new Map();
 let standing=0,downed=0,eliminated=0,hostEventOverflow=0,observedSupportActions=0,sessionMax=0,sessionViolations=0,dependencyViolations=0;
 function before(){
  const actors={};for(const [id,p] of Object.entries(game.players))actors[id]=state(game,p);
  return {actors,hunters:hunterSnapshotList(),hostEvent:game.hospital?.event||0,used:game.hospital?.used?.length||0,
   // Stable h.log length and session IDs used to observe completion.
   taskSessions:Object.entries(game.questWork?.sessions||{}).map(([slot,s])=>[slot,s.id]),
   oldChapter:game.hospital?.chapter??null};
 }
 function hunterSnapshotList(){return hunters(game).map(hunterSnapshot);}
 function removal(slot,reason,elapsed){
  const p=game.players[slot];if(!p)return;
  const id=game.questWork?.sessions?.[slot]?.id??null,info=resource(p);
  if(id)lastOwnerData.set(id,{slot:String(slot),at:rnd(elapsed),reason,resources:info});
  removalEvents.push({slot:String(slot),reason,at:rnd(elapsed),task:id,resources:info});
 }
 function after(pre,{elapsed,goalsBySlot,supportBySlot,noTask,legalCount,routeGateOnly,routeCountdown}){
  const list=Object.entries(game.players),active=list.filter(([,p])=>available(p)),hs=hunters(game);
  const readyTasks=game.questWork?.sessions||{};
  sessionMax=Math.max(sessionMax,Object.keys(readyTasks).length);
  if(Object.keys(readyTasks).length>Object.keys(game.players).length||new Set(Object.values(readyTasks).map(s=>s.id)).size!==Object.keys(readyTasks).length)sessionViolations++;
  // Track old owner's last authoritative state at release, not hidden
  // state or a guessed route assignment.
  for(const [slot,id] of pre.taskSessions){if(readyTasks[slot]?.id!==id&&!game.questWork?.tasks?.[id]?.done){
   const p=game.players[slot];
   if(p)lastOwnerData.set(id,{slot,at:rnd(elapsed),reason:p.downed||p.eliminated?"hit":"released",resources:resource(p)});
  }}
  for(const [slot,s] of Object.entries(readyTasks)){const previous=lastOwnerData.get(s.id);
   if(previous&&previous.slot!==slot){
    takeoverEvents.push({task:s.id,at:rnd(elapsed),from:previous,to:{slot,resources:resource(game.players[slot])}});
    lastOwnerData.delete(s.id);
   }
  }
  const beamSlots=new Set(),beamCounts=new Map();
  for(let i=0;i<hs.length;i++){let count=0;for(const [slot,p] of active)if(p.light&&p.floor===hs[i].floor&&asHunter(game,hs[i],()=>beamHits(game,p))){count++;beamSlots.add(slot);}beamCounts.set(i,count);}
  const h=game.hospital,hostDelta=(h?.event||0)-pre.hostEvent,eventKind=hostDelta>0?h.last?.kind:null;
  if(eventKind){inc(hostEvents,eventKind);if(hostDelta>1){hostEventOverflow+=hostDelta-1;inc(hostEvents,"multiple-unattributed",hostDelta-1);}}
  // Attribute a global host event to an actor only when location and
  // support intent uniquely identify them. Otherwise count it globally.
  const eventSupport=["heal","supply","switch","door","push","curtain","glass","camera","hide","pickup","deliver","receive","prepare"].includes(eventKind);
  const candidates=eventSupport?active.filter(([slot,p])=>p.floor===h.last.floor&&Math.hypot(p.x-h.last.x,p.z-h.last.z)<2&&supportBySlot.get(slot)?.kind===eventKind):[];
  const eventActor=candidates.length===1?candidates[0][0]:null;
  for(const [id,p] of list){
   const old=pre.actors[id],moving=(p.motion||0)>.1||old&&old.floor===p.floor&&Math.hypot(p.x-old.x,p.z-old.z)>.1*dt;
   if(old){
    const isHit=(p.hits||0)>old.hits||(p.lives||0)<old.lives||!old.downed&&p.downed||!old.eliminated&&p.eliminated;
    if(isHit){
     const hitBy=hs.map((g,i)=>g.catches>pre.hunters[i]?.catches?g.type:null).filter(Boolean);
     hitEvents.push({slot:id,at:rnd(elapsed),from:old.resourceThreat??{lives:old.lives,hits:old.hits,floor:old.floor,items:old.itemTypes,itemIds:old.items,battery:old.battery,wards:old.wards,guardUses:old.guardUses},to:resource(p),hitBy:hitBy.length===1?hitBy[0]:"unattributed",nearby:active.filter(([,q])=>within(q,p,3)).length});
    }
    if((p.wardSeq||0)>old.wardSeq){combat.wardAttempts+=(p.wardSeq||0)-old.wardSeq;if(p.wardHit)combat.wardHits++;inc(supportEffects,"ward-used");}
    if((p.guardUses||0)>old.guardUses){combat.guardAttempts+=(p.guardUses||0)-old.guardUses;}
    if(old.guardDash&&!p.guardDash&&p.guardHit){combat.guardHits++;inc(supportEffects,"guard-hit");}
    if(!old.hidden&&p.hidden)inc(supportEffects,"entered-hide");
    if(old.hidden&&!p.hidden)inc(supportEffects,"left-hide");
    if(!old.transit&&p.transit)inc(supportEffects,"entered-transit");
    if((p.lives||0)>old.lives)inc(supportEffects,"healed-heart");
   }
   if(p.eliminated){eliminated+=dt;continue;}
   if(p.downed){downed+=dt;continue;}
   standing+=dt;
   const assigned=goalsBySlot.has(id),support=supportBySlot.get(id),intent=support?.kind;
   const actualQuest=!!p.questPose||!!readyTasks[id],pulse=p.questPose?.phase==="working";
   const activeRescue=p.rescuing!=null&&game.players[p.rescuing]?.downed?.helper===id;
   const actualBeam=beamSlots.has(id);
   const actualSupportInventory=old&&old.items!==itemIDs(p)&&!actualQuest&&!((p.wardSeq||0)>old.wardSeq)&&available(p)&&(!old.downed&&old.lives<=(p.lives||0));
   if(intent)inc(supportIntent,intent,dt);
   // Count actual item changes, not intent. Some are mission inventory
   // events, so do not call them support unless no quest session and
   // the authoritative item types/ID set changed in this step.
   if(actualSupportInventory){
    inc(supportEffects,"inventory-changed");
    if(intent)inc(supportEffects,"inventory-"+intent);
   }
   if(eventActor===id){observedSupportActions++;inc(supportEffects,"host-"+eventKind);}
   const retreat=Number.isFinite(old?.threatX)&&moving&&p.floor===old.floor&&Math.hypot(p.x-old.threatX,p.z-old.threatZ)>old.threatDistance+.015;
   let cat;
   if(pulse)cat="quest-working";
   else if(actualQuest)cat="quest-ready";
   else if(activeRescue)cat="helping";
   else if(p.hidden||p.hospitalHide)cat="hiding";
   else if(p.transit)cat="transport";
   else if(p.guardDash||actualBeam||old&&(p.wardSeq||0)>old.wardSeq)cat="defending";
   else if(retreat)cat="retreat-observed";
   else if(eventActor===id||actualSupportInventory&&intent)cat="support-host-action";
   else if(moving)cat=assigned?"travel-objective":intent?"travel-support":"travel-unassigned";
   else {
    cat="stationary";
    let why;
    if(routeGateOnly)why="gate-only";
    else if(routeCountdown)why="route-countdown";
    else if(intent==="watch"||intent==="guard"||intent==="escort")why="guard-watch";
    else if(intent)why="support-intent-no-effect";
    else if(assigned)why="assigned-stalled";
    else if(legalCount>0)why="unassigned-ready-work";
    else why="unassigned-or-dependency";
    inc(idleReasons,why,dt);
   }
   inc(time,cat,dt);inc(floorCategories[p.floor]??={},cat,dt);
   const phase=pre.oldChapter!=null&&pre.oldChapter<10?"main-case":"escape-phase";
   inc(phaseCategories[phase]??={},cat,dt);
   if(pre.oldChapter!=null&&pre.oldChapter<10)inc(chapterCategories[pre.oldChapter]??={},cat,dt);
  }
  // Group/stun stress observations sampled from actual positions, not
  // action labels. Skip first 10s spawn clustering.
  if(elapsed>10&&active.length){
   const sizes=active.map(([,p])=>active.filter(([,q])=>within(p,q,3)).length);
   group.personSeconds+=active.length*dt;
   group.nearPersonSeconds+=sizes.filter(n=>n>=2).length*dt;group.near4PersonSeconds+=sizes.filter(n=>n>=4).length*dt;
   const largest=Math.max(...sizes);group.largestAfterSpawn=Math.max(group.largestAfterSpawn,largest);
   group.groupHold=largest>=2?group.groupHold+dt:0;group.fourHold=largest>=4?group.fourHold+dt:0;
   group.longestGroupHoldSeconds=Math.max(group.longestGroupHoldSeconds,group.groupHold);group.longestFourHoldSeconds=Math.max(group.longestFourHoldSeconds,group.fourHold);
  }
  for(let i=0;i<hs.length;i++){
   const g=hs[i],old=pre.hunters[i],live=!!g.active&&!g.delay,key=i+":"+g.type;
   const s=hunterStats.get(key)??{type:g.type,activeSeconds:0,lockedSeconds:0,hardStunSeconds:0,beamFrozenSeconds:0,maxContinuousLock:0,catches:0,stunTransitions:0,beamFreezeTransitions:0};
   if(live)s.activeSeconds+=dt;
   const inLock=locked(g);
   if(live&&(g.stunRest||g.beamRest))combat.immuneHunterSeconds+=dt;
   if(g.stun>1e-8){combat.stunPersonSeconds+=dt;s.hardStunSeconds+=dt;}
   if(g.frozen){combat.beamFrozenPersonSeconds+=dt;s.beamFrozenSeconds+=dt;}
   if(inLock){combat.lockedHunterSeconds+=dt;s.lockedSeconds+=dt;}
   const currentRun=inLock?(lockRuns.get(key)||0)+dt:0;lockRuns.set(key,currentRun);
   s.maxContinuousLock=Math.max(s.maxContinuousLock,currentRun);combat.maxContinuousLockSeconds=Math.max(combat.maxContinuousLockSeconds,currentRun);
   const stuns=(g.stun>1e-8&&!(old?.stun>1e-8)),beam=!!g.frozen&&!old?.frozen;
   if(stuns){combat.stunTransitions++;s.stunTransitions++;}
   if(beam){combat.beamFreezeTransitions++;s.beamFreezeTransitions++;}
   const close=active.filter(([,p])=>within(p,g,4));
   group.nearGhostPersonSeconds+=close.length*dt;
   if((stuns||beam)&&close.length>=2)combat.groupStunTransitions++;
   if(inLock&&close.length>=2)combat.groupLocks+=dt;
   const beams=beamCounts.get(i)||0;
   if(beams>=2){combat.multiBeamFrames++;combat.multiBeamSeconds+=dt;}
   s.catches=g.catches||0;
   if(g.catches>(old?.catches||0))combat.hunterHits+=g.catches-(old?.catches||0);
   hunterStats.set(key,s);
  }
 }
 function finish(graphCheck){
  if(graphCheck)dependencyViolations=graphCheck();
  const deviceKinds=new Map();
  for(const plan of Object.values(hospitalPlans))for(const device of plan.devices||[])deviceKinds.set(device.id,device.kind);
  const actuallyUsed={};
  for(const id of game.hospital?.used||[])inc(actuallyUsed,deviceKinds.get(id)??"unknown-device");
  const litRooms=Object.values(game.hospital?.lights||{}).filter(Boolean).length;
  const sum=Object.values(time).reduce((a,b)=>a+b,0);
  return {timeCategories:rounded(time),idleReasons:rounded(idleReasons),supportIntentTime:rounded(supportIntent),observedSupportEffects:supportEffects,hostEvents,actualUsedDevices:actuallyUsed,roomsLitAtEnd:litRooms,hostEventOverflow,observedSupportActions,
   floorCategories:Object.fromEntries(Object.entries(floorCategories).map(([k,v])=>[k,rounded(v)])),chapterCategories:Object.fromEntries(Object.entries(chapterCategories).map(([k,v])=>[k,rounded(v)])),phaseCategories:Object.fromEntries(Object.entries(phaseCategories).map(([k,v])=>[k,rounded(v)])),
   group:Object.fromEntries(Object.entries(group).filter(([k])=>!["groupHold","fourHold"].includes(k)).map(([k,v])=>[k,rnd(v)])),
   combat:rounded(combat),hunterActivity:[...hunterStats.values()].map(s=>Object.fromEntries(Object.entries(s).map(([k,v])=>[k,typeof v==="number"?rnd(v):v]))),
   hitEvents,takeoverEvents,removalEvents,standingPersonSecondsObserved:rnd(standing),downedPersonSeconds:rnd(downed),eliminatedPersonSeconds:rnd(eliminated),
   categoryBalanceError:rnd(Math.abs(sum-standing)),sessionMax,sessionViolations,dependencyViolations};
 }
 return {before,after,removal,finish};
}
