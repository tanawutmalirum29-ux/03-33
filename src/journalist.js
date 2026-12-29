// Host-owned camera focus. Input describes only the held button + ordinary
// aim; no remote target, elapsed time, stun, or reveal is accepted.
import { distance,sight } from "./floor.js";
import {survivorLevel} from "./bot-level.js";
import {attackRules} from "./ghost-combat.js";
import { height } from "./stairs.js";
import { hunters } from "./hunters.js";
import { isCloaked } from "./ghost-powers.js";
import { hunterDead } from "./ghost-health.js";
import { recordTeamPhotoReveal } from "./team-hit-reveal.js";

import { JOURNALIST,photoUsesLeft } from "./journalist-rules.js";
export { JOURNALIST,photoUsesLeft } from "./journalist-rules.js";
const locked=new WeakMap(),interrupted=new WeakSet();
export const photoReady=p=>p?.job==="journalist"&&!p.eliminated&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null&&!p.adrenalinePending&&!p.recharge&&photoUsesLeft(p)>0&&!p.exitPose&&!p.work&&!p.questPose&&!p.repair&&p.rescuing==null;
const activeTarget=g=>!!g?.active&&!hunterDead(g)&&!g.transit&&!isCloaked(g)&&!g.traceChannel;
export function cancelPhotoAim(p,blockUntilRelease=false){
 if(!p||p.job!=="journalist")return;
 delete p.photoAiming;delete p.photoProgress;locked.delete(p);
 if(blockUntilRelease)interrupted.add(p);
}
function angles(p,g){
 const dx=g.x-p.x,dz=g.z-p.z;
 const dy=height(g)+(g.type==="doll"?1.28:1.46)-height(p)-(p.crouch?1.13:1.57);
 return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz)),dx,dz,dy};
}
const canSee=(game,p,g)=>activeTarget(g)&&distance(p,g)<=JOURNALIST.range+1e-9&&sight(p,g,game);
function candidate(game,p,g){
 if(!canSee(game,p,g))return null;
 const {dx,dz,dy}=angles(p,g),yaw=p.yaw,pitch=p.pitch;
 if(![yaw,pitch].every(Number.isFinite))return null;
 const len=Math.hypot(dx,dz,dy);
 const aim=len<.05?1:(-Math.sin(yaw)*Math.cos(pitch)*dx+Math.sin(pitch)*dy-Math.cos(yaw)*Math.cos(pitch)*dz)/len;
 return aim>=Math.cos(JOURNALIST.aimDegrees*Math.PI/180)-1e-9?{g,aim,d:len}:null;
}
export const photoFrontFacing=(p,g)=>{
 const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);
 return Number.isFinite(g.yaw)&&(d<.05||(dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw))/d>=Math.cos(JOURNALIST.frontDegrees*Math.PI/180)-1e-9);
};
export function tickPhotoAim(game,p,input,dt,{stun,onPhoto}={}){
 if(p?.job!=="journalist")return false;
 if(input?.photoHold!==true){interrupted.delete(p);cancelPhotoAim(p);return false;}
 if(!photoReady(p)||game.result||interrupted.has(p)||p.exitPose||p.work||p.questPose||p.repair||p.rescuing!=null||input.use||input.ward||input.drop||!Number.isFinite(dt)||dt<=0){
  cancelPhotoAim(p);return false;
 }
 p.photoAiming=true;
 const picked=hunters(game).map(g=>candidate(game,p,g)).filter(Boolean).sort((a,b)=>b.aim-a.aim||a.d-b.d)[0]?.g;
 if(!picked){locked.delete(p);p.photoProgress=0;return false;}
 if(locked.get(p)!==picked){locked.set(p,picked);p.photoProgress=0;}
 const remaining=JOURNALIST.focus-(p.photoProgress||0);
 p.photoProgress=Math.min(JOURNALIST.focus,(p.photoProgress||0)+Math.min(remaining,dt,Math.max(0,game.seconds??dt)));
 if(p.photoProgress+1e-8<JOURNALIST.focus)return false;
 p.photoUses=(p.photoUses||0)+1;
 p.recharge=JOURNALIST.cooldown;
 p.photoSeq=(p.photoSeq||0)+1;
 recordTeamPhotoReveal(game,p,picked,JOURNALIST.reveal);
 if(photoFrontFacing(p,picked))stun?.(picked,JOURNALIST.stun);
 onPhoto?.(picked);cancelPhotoAim(p,true);
 return true;
}
// Bots use the same continuous host focus and legitimate vision, never
// hidden ghost positions. Retreat remains higher priority at melee range.
export function journalistBotAim(game,p,input){
 if(!photoReady(p)||!input||input.use||input.ward||input.drop||p.exitPose||p.work||p.questPose||p.rescuing!=null)return input;
 const visible=hunters(game).filter(g=>canSee(game,p,g)).sort((a,b)=>distance(p,a)-distance(p,b));
 const g=visible[0];
 if(!g||distance(p,g)<3.2)return input;
 const {yaw,pitch}=angles(p,g);
 if(survivorLevel(game).rank>=1){
  // Keep moving while aiming. Abandon focus if the approaching hunter can
  // reach us before the remaining exposure, or a lateral dodge is needed.
  const closing=((p.x-g.x)*(g.motionX||0)+(p.z-g.z)*(g.motionZ||0))/distance(p,g);
  const time=JOURNALIST.focus-(locked.get(p)===g?p.photoProgress||0:0);
  if(g.dash||g.shadowRush||g.shadowActive||g.attack?.phase==="windup")return input;
  const turn=yaw-(input.yaw??p.yaw),c=Math.cos(turn),s=Math.sin(turn);
  const f=input.forward??0,r=input.right??0,forward=c*f-s*r,right=s*f+c*r;
  const retreat=Math.max(0,-forward)*(p.motion||0);
  if(distance(p,g)-attackRules(g).reach<(closing-retreat)*time)return input;
  return {...input,yaw,pitch,photoHold:true,forward,right,skill:false};
 }
 return {...input,yaw,pitch,photoHold:true,forward:0,right:0,skill:false};
}
