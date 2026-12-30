import {hunterLevel} from "./bot-level.js";
import {HUMAN_SCALE,HUNTER_SCALE} from "./movement-speeds.js";
import { hunterSkillLocked } from "./hunter-skill-lock.js";
import { ghostListeningMultiplier } from "./survivor-perks.js";
// Shared authoritative powers. No client can request a destination.
import { footstepMultiplier, goldProtected } from "./ghost-perks.js";
import { isHospitalFloor } from "./hospital-plan.js";
import { clear, distance, sight } from "./floor.js";
import { onStair } from "./stairs.js";
import { cctvUnlocked } from "./power.js";
import { ghostCanSee } from "./hearing.js";

import {DASH} from "./ghost-powers-rules.js";
export {DASH} from "./ghost-powers-rules.js";
export const isCloaked=g=>!!g&&(g.cloaked===true||(g.type==="blackout"&&g.power>0));
export const dashing=g=>!!g?.dash;
// Fixed-distance dashes are not a short-range attack. A bot uses one only if
// a visible, moving target is likely to end near its landing point and the
// whole corridor is clear. The human-controlled skill itself is unchanged.
export function tacticalDashYaw(game,p){
 const g=game.ghost,range=distance(g,p);
 if(g.type!=="warden"||g.slot!==null||!p||g.floor!==p.floor||!Number.isFinite(range)||range<=2.1||
    !Number.isFinite(p.yaw)||!Number.isFinite(p.motion)||p.motion<1.3*HUMAN_SCALE||p.downed||p.shield||onStair(g)||!ghostCanSee(g,p,game))return null;
 const dx=p.x-g.x,dz=p.z-g.z;
 // Use actual velocity for strafing and backpedalling. Facing is a
 // fallback only for observations without a measured motion vector.
 const measured=Math.hypot(p.motionX,p.motionZ)>.01;
 const vx=measured?p.motionX:-Math.sin(p.yaw)*p.motion;
 const vz=measured?p.motionZ:-Math.cos(p.yaw)*p.motion;
 const radial=(vx*dx+vz*dz)/(Math.hypot(dx,dz)*p.motion);
 // More experienced hunters can also set up a lateral interception.
 const level=hunterLevel(game,g);
 const crossing=level.rank>=2&&radial>=-.15;
 if(radial<.6&&!crossing)return null;
 const time=DASH.windup+(crossing?Math.max(0,range-1):DASH.distance)/DASH.speed;
 const horizon=crossing?time*level.lead:time;
 const leadX=dx+vx*horizon,leadZ=dz+vz*horizon;
 const predicted=Math.hypot(leadX,leadZ);
 if(crossing?predicted<3||predicted>DASH.distance+1.5:Math.abs(predicted-DASH.distance)>1.7)return null;
 const yaw=Math.atan2(Math.abs(leadX)<1e-9?0:leadX,leadZ),floor=g.floor;
 for(let travel=.2;travel<=DASH.distance+.01;travel+=.2){
   const x=g.x+Math.sin(yaw)*travel,z=g.z+Math.cos(yaw)*travel;
   if(onStair({x,z,floor,v2:g.v2})||!clear(x,z,floor,game.stage!=="search",cctvUnlocked(game),game))return null;
 }
 return yaw;
}

export const dashProtected=g=>g?.type==="warden"&&g.dash?.phase==="travel";
export function startDash(g){
 if(g.hearts===0||hunterSkillLocked(g)||g.traceAiming||g.traceChannel||g.type!=="warden"||dashing(g)||!Number.isFinite(g.yaw))return false;
 g.dashSeq=(g.dashSeq||0)+1;
 g.dash={phase:"windup",remaining:DASH.windup,yaw:g.yaw,floor:g.floor,distance:DASH.distance};
 return true;
}
export function cancelDash(g){delete g.dash;if(g.type==="warden")g.power=0;}
export function tickDash(game,dt,contact=()=>false,motionHooks=null){
 const g=game.ghost,d=g.dash;
 if(!d)return false;
 g.yaw=d.yaw;
 if(d.phase==="impact"){
   d.remaining-=dt;
   if(d.remaining<=1e-9)cancelDash(g);
   return true;
 }
 let time=dt;
 if(d.phase==="windup"){
   const used=Math.min(time,d.remaining);d.remaining-=used;time-=used;
   if(d.remaining>1e-9)return true;
   d.phase="travel";
 }
 // A legal melee reach reached before the endpoint commits the prepared strike.
 if(contact()){cancelDash(g);return true;}
 // A dash is strictly horizontal on its starting floor; never crosses stairs.
 while(time>1e-9&&d.distance>1e-9){
   const speed=DASH.speed*(motionHooks?.scale?.(g)??1);
   const amount=Math.min(.09,d.distance,speed*time),x=g.x+Math.sin(d.yaw)*amount,z=g.z+Math.cos(d.yaw)*amount;
   if(g.floor!==d.floor||onStair(g)||onStair({x,z,floor:d.floor,v2:g.v2})||!clear(x,z,d.floor,game.stage!=="search",cctvUnlocked(game),game)){
     d.phase="impact";d.remaining=DASH.impact;g.power=DASH.impact;
     return true;
   }
   g.x=x;g.z=z;d.distance-=amount;time-=amount/speed;
   motionHooks?.afterStep?.(g);if(g.hearts===0)return true;
   if(contact()){cancelDash(g);return true;}
 }
 if(d.distance<=1e-9)cancelDash(g);
 return true;
}

// Only a short, quantized loudness clue leaves the host. No bearing,
// coordinates, floor or route of the cloaked ghost is exposed.
export function cloakSound(game,p){
 const g=game.ghost;
 if(!isCloaked(g)||!p?.job||p.eliminated||p.downed||p.camera!=null)return null;
 if(g.obscured)return g.cloakSound??null;
 if(!g.cloakStep||!g.cloakStepAge)return null;
 const dist=distance(p,g);
 const audible=dist+(sight(p,g,game)?0:2);
 if(!Number.isFinite(audible)||audible>=6*(g.crouch?.45:1)*footstepMultiplier(g)*ghostListeningMultiplier(p))return null;
 return {id:g.cloakStep,distance:Math.min(7,Math.max(2,Math.ceil(audible/2)*2))};
}
export function normalStepCue(game,p){
 const g=game.ghost;
 if(g.obscured||isCloaked(g)||!g.active||g.delay||!p?.job||p.eliminated||!g.cloakStepAge)return null;
 if(g.stepCue!==undefined)return g.stepCue;
 const d=distance(p,g)+(sight(p,g,game)?0:2);
 return Number.isFinite(d)&&d<7*(g.crouch?.45:1)*footstepMultiplier(g)*ghostListeningMultiplier(p)?{id:g.cloakStep,distance:Math.max(1,Math.ceil(d))}:null;
}
// Golden cloak reveals a light-only clue, never the hidden body or location through walls.
export function goldenHint(game,p){
 const g=game.ghost;
 if(g.obscured)return g.goldHint??null;
 if(!isCloaked(g)||!goldProtected(g)||!p?.job||p.eliminated||p.hidden||p.camera!=null||distance(p,g)>12||!sight(p,g,game))return null;
 return {x:g.x,z:g.z,floor:g.floor};
}
// Blackout leaves a faint contact shadow only for an active nearby survivor
// who could see that patch of floor. The visual cue is separate from the
// hidden actor and carries no targeting data, yaw, route, or skill timers.
export const CLOAK_SHADOW_RANGE=4.5;
export function cloakShadowHint(game,p){
 const g=game?.ghost;
 if(g?.type!=="blackout"||!g.active||g.hearts===0||g.delay||!isCloaked(g)||!p?.job||p.eliminated||p.downed||p.hidden||p.camera!=null)return null;
 const at=g.obscured?g.shadowHint:g;
 if(!at||![at.x,at.z].every(Number.isFinite)||!(isHospitalFloor(at.floor)||(game?.dorm?[1,2,3,4]:[2,3]).includes(at.floor))||
    distance(p,game.dorm?{...at,v2:true}:at)>=CLOAK_SHADOW_RANGE||!sight(p,at,game))return null;
 // The contact shadow is soft and wide; centimetre-scale precision is
 // unnecessary. Never attach approximate coordinates to the hidden actor.
 if(g.obscured)return at;
 const hint={x:Math.round(at.x*20)/20,z:Math.round(at.z*20)/20,floor:at.floor};
 return distance(p,game.dorm?{...hint,v2:true}:hint)<CLOAK_SHADOW_RANGE&&sight(p,hint,game)?hint:null;
}
// Two hunters may both be Blackouts; preserve each eligible floor mark.
export function cloakShadowHints(game,p){
 return [game?.ghost,game?.partner].filter(Boolean)
  .map(g=>cloakShadowHint({...game,ghost:g},p)).filter(Boolean)
  .map(h=>game.dorm?{...h,v2:true}:h)
  .sort((a,b)=>distance(p,a)-distance(p,b)).slice(0,2);
}
export function redactCloakedGhost(game,p){
 const g=game.ghost;
 return {slot:g.slot,type:g.type,active:g.active,catches:g.catches,hearts:g.hearts,respawnRemaining:g.respawnRemaining||0,respawnSeq:g.respawnSeq||0,deathSeq:g.deathSeq||0,cloaked:true,obscured:true,
   power:0,stun:0,delay:0,frozen:false,motion:0,attackSeq:g.attackSeq||0,cloakSound:cloakSound(game,p),goldHint:goldenHint(game,p),shadowHint:cloakShadowHint(game,p)};
}
