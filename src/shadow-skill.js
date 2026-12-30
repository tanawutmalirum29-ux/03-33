import {movementSkillEnded} from "./hunter-minor-tactics.js";
import {hunterLevel} from "./bot-level.js";
import {BASE_SPEED,HUNTER_SCALE} from "./movement-speeds.js";
import {beginScoreSkill} from "./score-system.js";
// All position, dash success, cooldown, and attack handoff are decided by
// the round host. Input is just a tap/direction, never a client destination.
import {inShadowZone,shadowStep,inspectShadowDash,findShadowEntry,shadowBoundaryNormal,shadowRushStep,settleShadowLanding,SHADOW_DASH_DISTANCE,SHADOW_ENTRY_DISTANCE,SHADOW_STEP} from "./shadow-zone.js";
import {skillCooldown} from "./ghost-perks.js";
import {hunterSkillLocked} from "./hunter-skill-lock.js";
import {distance,sight} from "./floor.js";
import {attackRules,attackYaw,meleeBarrierBlocked} from "./ghost-combat.js";
import {pursuitLead,pursuitNote,shadowStrike} from "./bot-pursuit.js";
export {shadowBotTarget} from "./bot-pursuit.js";
import {ghostCanSee} from "./hearing.js";
const travel=.30/HUNTER_SCALE;
export const SHADOW=Object.freeze({distance:SHADOW_DASH_DISTANCE,entryDistance:SHADOW_ENTRY_DISTANCE,travel,gap:.10,cooldown:20,reform:.25,speed:SHADOW_DASH_DISTANCE/travel,walkEscape:.60,walkEscapeSeconds:.35});
export const shadowActive=g=>g?.type==="shadow"&&g.shadowActive===true;
export const shadowReforming=g=>g?.type==="shadow"&&g.shadowReform>1e-9;
const canUse=g=>g?.type==="shadow"&&g.active&&g.hearts!==0&&!g.delay&&!g.stun&&!g.frozen&&!g.transit&&!g.traceChannel&&!g.traceAiming&&!g.listenTime&&!g.attack&&!hunterSkillLocked(g);
export function endShadow(g,reason="cancel",attack=false){
 if(!shadowActive(g))return false;
 g.shadowActive=false;delete g.shadowRush;delete g.shadowDashQueued;delete g.shadowBotWalk;delete g.shadowWalkOut;delete g.shadowWalkOutTime;delete g.shadowWalkDir;g.shadowGap=0;g.shadowReform=SHADOW.reform;
 g.shadowPendingAttack=attack;g.shadowReason=reason;g.shadowSeq=(g.shadowSeq||0)+1;
 g.recharge=skillCooldown(g,SHADOW.cooldown);
 return true;
}
export function useShadow(game,g){
 if(shadowActive(g))return endShadow(g);
 if(!canUse(g)||g.recharge||shadowReforming(g))return false;
 g.shadowActive=true;delete g.shadowDashQueued;g.shadowWalkOut=0;g.shadowWalkOutTime=0;delete g.shadowWalkDir;g.shadowSeq=(g.shadowSeq||0)+1;g.shadowGap=0;g.shadowReason="";
 // If already on a legal strip, turn into shadow in place. Otherwise
 // entry alone magnetises to the closest reachable wall within 1.5 m.
 if(!inShadowZone(game,g)){
  const entry=findShadowEntry(game,g);
  if(!entry){endShadow(g,"no-near-wall");return false;}
  g.yaw=entry.yaw;
  g.shadowRush={entry:true,yaw:entry.yaw,remaining:SHADOW.travel,distance:0,spent:0,maxDistance:entry.distance,start:entry.start,path:[entry.start]};
  g.shadowDashSeq=(g.shadowDashSeq||0)+1;
 }
 beginScoreSkill(game,g);
 return true;
}
export function clearShadow(g){
 if(!g)return;
 if(shadowActive(g))endShadow(g,"interrupted");
 delete g.shadowRush;delete g.shadowDashQueued;delete g.shadowPendingAttack;g.shadowGap=0;g.shadowReform=0;g.shadowActive=false;
}
export function beginShadowRush(game,g){
 if(!shadowActive(g)||!canUse(g)||g.shadowRush||g.shadowGap>1e-9||!Number.isFinite(g.yaw))return false;
 if(!inShadowZone(game,g)){endShadow(g,"outside-zone");return false;}
 delete g.shadowDashQueued;const start={x:g.x,z:g.z,floor:g.floor,...(game.dorm?{v2:true}:{})};
 g.shadowWalkOut=0;g.shadowWalkOutTime=0;delete g.shadowWalkDir;g.shadowRush={yaw:g.yaw,remaining:SHADOW.travel,distance:0,spent:0,start,path:[start]};
 g.shadowDashSeq=(g.shadowDashSeq||0)+1;
 return true;
}
const point=g=>({x:g.x,z:g.z,floor:g.floor,...(g.v2?{v2:true}:{})});
function finishRush(game,g,reason,block=null){
 const d=g.shadowRush;if(!d)return;
 // Collision cuts a rush short. If its swept, collision-checked endpoint
 // (or existing short settling tail) lies in shadow, retain that form.
 // The automatic wall-entry skill still requires its intended clear route.
 const landing=!d.entry&&(!reason||reason==="collision")?settleShadowLanding(game,d.path):null;
 if(landing?.trimmed){Object.assign(g,landing.end);d.path=landing.path;d.distance-=landing.trimmed;}
 const ok=d.entry?!reason&&inShadowZone(game,g):!!landing,why=ok?"ok":reason||"outside-zone";
 // Keep only the most recent diagnostic path; stateFor removes it from
 // every normal multiplayer frame, even from the owner.
 g.shadowLastDash={start:d.start,end:point(g),path:d.path,blocked:block,success:ok,reason:why,distance:d.distance,entry:!!d.entry,slid:!!d.slid,trimmed:landing?.trimmed||0};
 delete g.shadowRush;
 if(ok)g.shadowGap=SHADOW.gap;else endShadow(g,why);
}
function stepAlong(game,g,dx,dz,onStep,sameFloor=false){
 const x=g.x+dx,z=g.z+dz,next=shadowStep(game,g,x,z);
 if(!next||sameFloor&&next.floor!==g.floor)return {blocked:{x,z,floor:g.floor}};
 Object.assign(g,next);onStep?.(g);return {ok:true};
}
export function tickShadowRush(game,g,dt,{scale=1,onStep}={}){
 const d=g.shadowRush;if(!d)return false;
 const maxDistance=d.entry?d.maxDistance:SHADOW.distance;
 const elapsed=Math.min(dt,d.remaining),speed=(d.entry?maxDistance/SHADOW.travel:SHADOW.speed)*Math.max(0,Math.min(1,scale));
 const finishing=d.remaining-elapsed<=1e-8;
 // Accumulate into fixed substeps so preview and host use the same collision
 // samples, independent of rendering frame duration or guest frame rate.
 d.available=(d.available||0)+Math.min(maxDistance-(d.spent||0)-(d.available||0),elapsed*speed);
 while((d.available>=SHADOW_STEP-1e-8||finishing&&d.available>1e-8)&&shadowActive(g)&&g.shadowRush===d){
  const n=Math.min(SHADOW_STEP,d.available),result=shadowRushStep(game,g,d.yaw,n,d.entry);
  if(!result.next){finishRush(game,g,"collision",result.blocked);return true;}
  d.distance+=Math.hypot(result.next.x-g.x,result.next.z-g.z);d.spent=(d.spent||0)+n;d.available-=n;d.slid||=result.slid;
  Object.assign(g,result.next);onStep?.(g);d.path.push(point(g));
  if(g.hearts===0)return true;
 }
 if(!shadowActive(g)||g.shadowRush!==d)return true;
 d.remaining=Math.max(0,d.remaining-elapsed);
 if(d.remaining<=1e-8){finishRush(game,g,null);if(g.shadowGap>0)g.shadowGap=Math.max(0,g.shadowGap-(dt-elapsed));}
 return true;
}
// Walking is assisted, not the dash. Soft-lock to the current legal
// strip, slide along the edge, and only leave when the player deliberately
// keeps pushing outward. Every accepted position uses native collision.
export function shadowWalk(game,g,input,seconds,pace,onStep){
 if(!inShadowZone(game,g)){endShadow(g,"outside-zone");return;}
 if(!input||!Number.isFinite(input.yaw)||!Number.isFinite(input.forward)||!Number.isFinite(input.right)){g.shadowWalkOut=0;g.shadowWalkOutTime=0;return;}
 const dx=Math.cos(input.yaw)*input.right-Math.sin(input.yaw)*input.forward,dz=-Math.cos(input.yaw)*input.forward-Math.sin(input.yaw)*input.right;
 const norm=Math.hypot(dx,dz);if(norm<1e-8){g.shadowWalkOut=0;g.shadowWalkOutTime=0;delete g.shadowWalkDir;return;}
 const ux=dx/norm,uz=dz/norm,prior=g.shadowWalkDir,lateralOnly=Math.abs(input.right)>.1&&Math.abs(input.forward)<.05;
 if(prior&&prior.x*ux+prior.z*uz<.8){g.shadowWalkOut=0;g.shadowWalkOutTime=0;}
 g.shadowWalkDir={x:ux,z:uz};
 let remaining=pace*seconds*Math.min(1,norm);
 const tryStep=(x,z)=>shadowStep(game,g,g.x+x,g.z+z);
 const commit=q=>{Object.assign(g,q);onStep?.(g);};
 while(remaining>1e-8&&shadowActive(g)){
  const n=Math.min(.04,remaining);remaining-=n;
  const desired=tryStep(ux*n,uz*n);
  if(desired&&inShadowZone(game,desired)){commit(desired);g.shadowWalkOut=0;g.shadowWalkOutTime=0;continue;}
  const normal=shadowBoundaryNormal(game,g),outward=normal?ux*normal.x+uz*normal.z:0;
  // Diagonal walking slides along the strip. A clear, nearly perpendicular
  // outward push is resisted rather than auto-steering a player sideways.
  let guided=null,best=0;
  if(!desired||outward<.8){
   const options=[[ux*n,0],[0,uz*n]];
   if(normal){
    const tx=-normal.z,tz=normal.x,dot=ux*tx+uz*tz;
    if(Math.abs(dot)>.1){options.push([tx*dot*n,tz*dot*n]);options.push([tx*dot*n-normal.x*n*.18,tz*dot*n-normal.z*n*.18]);}
   }
   for(const angle of (lateralOnly?[.35,.7]:[.35,.7,1.05,1.4]))for(const side of [-1,1]){
    const a=angle*side,c=Math.cos(a),s=Math.sin(a);
    options.push([(ux*c-uz*s)*n*c,(ux*s+uz*c)*n*c]);
   }
   for(const [x,z] of options){
    const progress=x*ux+z*uz;
    if(progress<=best+1e-6||Math.hypot(x,z)>n+1e-7||lateralOnly&&progress<n*.45)continue;
    const q=tryStep(x,z);
    if(q&&inShadowZone(game,q)){guided=q;best=progress;}
   }
  }
  if(guided){commit(guided);g.shadowWalkOut=0;g.shadowWalkOutTime=0;continue;}
  // Collision is never an escape. Only a walkable outside step that has
  // been resisted for .60m AND .35s of continuous outward input can exit.
  if(desired){
   g.shadowWalkOut=(g.shadowWalkOut||0)+n;g.shadowWalkOutTime=(g.shadowWalkOutTime||0)+n/Math.max(1e-8,pace*Math.min(1,norm));
   if(g.shadowWalkOut>=SHADOW.walkEscape-1e-8&&g.shadowWalkOutTime>=SHADOW.walkEscapeSeconds-1e-8){commit(desired);endShadow(g,"walked-out");return;}
  }else {g.shadowWalkOut=0;g.shadowWalkOutTime=0;}
 }
}
export function tickShadowReform(g,dt){
 if(!shadowReforming(g))return false;
 g.shadowReform=Math.max(0,g.shadowReform-dt);
 if(g.shadowReform<=1e-8){g.shadowReform=0;if(!["stun","interrupted","no-near-wall"].includes(g.shadowReason))movementSkillEnded(g);const attack=g.shadowPendingAttack;delete g.shadowPendingAttack;return attack?"attack":"done";}
 return "waiting";
}
export function shadowGapTick(g,dt){if(!g.shadowRush&&g.shadowGap>0)g.shadowGap=Math.max(0,g.shadowGap-dt);}
// Save the power for a chase where entering the strip actually gains ground.
// Off-strip entry costs a full rush plus its landing gap before the next dash.
const nextProbe=new WeakMap();
export function shadowBotEnter(game,g,target,pace=BASE_SPEED){
 if(g.recharge||!canUse(g)||!target?.job||!ghostCanSee(g,target,game))return false;
 const d=distance(g,target),r=attackRules(g);
 if(d<=r.reach||meleeBarrierBlocked(game,g,target))return false;
 const onStrip=inShadowZone(game,g);
 const now=game.team?.time??0;
 if(!onStrip&&(g.difficulty==="easy"||now<(nextProbe.get(g)??0)))return false;
 const time=SHADOW.travel+SHADOW.gap,lead=pursuitLead(game,g,target,time);
 const closing=distance(g,lead)-pace*time;
 if(closing<=r.reach)return false; // incoming target or already a short walk
 if(onStrip)return true;
 nextProbe.set(g,now+.2);
 if(distance(g,lead)<d+.3)return false;
 const entry=findShadowEntry(game,g);
 if(!entry||!sight(entry.end,lead,game))return false;
 const future=pursuitLead(game,g,target,time*2+SHADOW.travel);
 const dash=inspectShadowDash(game,entry.end,attackYaw(entry.end,future));
 if(!dash.success||dash.distance<SHADOW.distance*.75)return false;
 // Compare a two-rush pursuit against walking for the same time.
 const tail=inspectShadowDash(game,dash.end,attackYaw(dash.end,future));
 if(!tail.success||distance(tail.end,future)>=distance(g,future)-pace*(2*time+SHADOW.travel))return false;
 pursuitNote(game,g,"เกาะผนังเพื่อเร่งตามแนววิ่ง");
 return true;
}

const angles=[0,.38,-.38,.8,-.8,1.57,-1.57,2.35,-2.35,Math.PI];
export function shadowBotIntent(game,g,target,pace=BASE_SPEED){
 if(!target||!Number.isFinite(target.x)||target.job&&!ghostCanSee(g,target,game))return {cancel:true};
 // Expert waits for the current legal rush to land. Cancelling early
 // for a strike leaves unused travel just as evasive runners turn.
 if(hunterLevel(game,g).rank===3&&g.shadowRush)return {};
 const strike=shadowStrike(game,g,target,SHADOW.reform,pace);
 if(strike){
  pursuitNote(game,g,"คืนร่างเพื่อฟาดดักทาง");
  return strike;
 }
 if(g.shadowRush||g.shadowGap>1e-8)return {};
 if(g.shadowBotWalk?.remaining>0)return {walk:true,yaw:g.shadowBotWalk.yaw};
 const bearing=attackYaw(g,target),range=distance(g,target);
 // Score each landing against where the visible runner could be by then.
 // Retain the direct bearing and wall tangent as alternatives at corners.
 let frontier=[{end:g,first:null,score:0}],best=null;
 const seen=new Set([Math.round(g.x*4)+":"+Math.round(g.z*4)+":"+g.floor]);
 const depthLimit=Math.min(3,hunterLevel(game,g).rank+1);
 for(let depth=0;depth<depthLimit;depth++){
  const next=[],lead=pursuitLead(game,g,target,SHADOW.travel+depth*(SHADOW.travel+SHADOW.gap)+SHADOW.reform);
  for(const node of frontier){
   const heading=attackYaw(node.end,lead);
   const normal=shadowBoundaryNormal(game,node.end);
   const options=angles.map(a=>heading+a);
   if(normal){
    const tangent=Math.atan2(normal.z,-normal.x);
    options.push(tangent,tangent+Math.PI);
   }
   options.push(attackYaw(node.end,target));
   const tried=new Set();
   for(const yaw of options){
    const dir=Math.round(Math.sin(yaw)*100)+":"+Math.round(Math.cos(yaw)*100);
    if(tried.has(dir))continue;
    tried.add(dir);
    const p=inspectShadowDash(game,node.end,yaw);
    if(!p.success)continue;
    const key=Math.round(p.end.x*4)+":"+Math.round(p.end.z*4)+":"+p.end.floor;
    if(seen.has(key))continue;seen.add(key);
    const gain=distance(g,lead)-distance(p.end,lead);
    const blocked=!sight(p.end,lead,game)||meleeBarrierBlocked(game,p.end,lead);
    const score=gain-depth*.35-(blocked?1:0);
    const candidate={end:p.end,first:node.first??yaw,score};
    next.push(candidate);
    if(!best||score>best.score)best=candidate;
   }
  }
  frontier=next.sort((a,b)=>b.score-a.score).slice(0,2);
  if(!frontier.length||best?.score>.75)break;
 }
 if(best&&best.score>.05){
  const yaw=best.first;
  pursuitNote(game,g,!target.job?"ตามตำแหน่งที่เห็นล่าสุด":
   range<=attackRules(g).reach?"รอให้ใกล้อีกก่อนคืนร่าง":
   Math.cos(yaw-bearing)<.98?"พุ่งตัดแนววิ่งตามขอบผนัง":"พุ่งตามเงาเพื่อปิดระยะ");
  return {dash:true,yaw};
 }
 // If the long leap is impossible, follow a short legal strip segment.
 let walking=null,walkScore=0;
 for(const angle of angles){
  const yaw=bearing+angle;let p=g,valid=true;
  for(let k=0;k<6;k++){const next=shadowStep(game,p,p.x+Math.sin(yaw)*.04,p.z+Math.cos(yaw)*.04);if(!next||!inShadowZone(game,next)){valid=false;break;}p=next;}
  const progress=range-distance(p,target);
  if(valid&&progress>walkScore+.001){walking={walk:true,yaw};walkScore=progress;}
 }
 if(walking){g.shadowBotWalk={yaw:walking.yaw,remaining:.075};return walking;}
 pursuitNote(game,g,"ออกจากเงาเมื่อไปต่อทางผนังไม่ได้");
 return {cancel:true};
}
