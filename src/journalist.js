// Host-owned camera focus. Input describes only the held button + ordinary
// aim; no remote target, elapsed time, stun, or reveal is accepted.
import { clear,distance,sight } from "./floor.js";
import {survivorLevel} from "./bot-level.js";
import {attackRules} from "./ghost-combat.js";
import {HUMAN_WALK,BASE_SPEED} from "./movement-speeds.js";
import {boost} from "./abilities.js";
import {cctvUnlocked} from "./power.js";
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
// A short visible retreat lane for the camera operator. The aim and
// movement are separate: use legal walking inputs while holding the lens.
// Predict only against the visible hunter's current position/velocity.
export function preserveExposureLane(game,p){
  // A wounded camera operator may hold a safe lane when not dealing
  // with a second hunter. A compact pair instead needs both actors to
  // remain mobile: a stationary exposure repeatedly abandoned its escape.
  return !!(game.dorm&&!game.partner&&p.lives===1&&!(game.dorm.profileId==="compact"&&game.dorm.humanCount===2));
}
function exposureRetreat(game,p,g,yaw,time,forward,right){
 const speed=HUMAN_WALK*boost(p);
 const range=distance(p,g),reach=attackRules(g).reach;
 const dx=(p.x-g.x)/range,dz=(p.z-g.z)/range;
 const closing=g.stun||g.frozen?0:Math.max(-BASE_SPEED*boost(g),Math.min(BASE_SPEED*boost(g),((g.motionX||0)*dx+(g.motionZ||0)*dz)));
 const pace=Math.max(0,closing);
 const lookahead=Math.min(.65,time);
 // When the visible hunter is moving away or sideways, fast retreat
 // needlessly breaks the line of sight before the continuous exposure
 // completes. Keep the lens in a safe lane, not blindly flee from a
 // target which is currently not closing. A second visible threat
 // still takes priority, and the real host validates focus every tick.
 // The new predictive lane is validated in the Dorm. Keep the previous
 // hospital policy until full-team trials establish an improvement there.
 const holdLane=!!game.dorm&&range>=6&&closing<1.4&&hunters(game).every(h=>h===g||!canSee(game,p,h)||distance(p,h)>6);
 const choices=[{f:forward,r:right},...(preserveExposureLane(game,p)||holdLane?[{f:0,r:0},{f:-.5,r:0}]:[]),
   ...(holdLane?[{f:0,r:1},{f:0,r:-1},{f:-.25,r:.95},{f:-.25,r:-.95}]:[]),
   ...(holdLane&&range>=6&&closing<-.8?[{f:.45,r:0},{f:.75,r:0},{f:1,r:0},{f:.7,r:.7},{f:.7,r:-.7}]:[]),{f:-1,r:0},{f:-.85,r:.53},{f:-.85,r:-.53},{f:-.35,r:.94},{f:-.35,r:-.94}];
 let best=null;
 for(const {f,r} of choices){
   const n=Math.max(1,Math.hypot(f,r)),vx=(-Math.sin(yaw)*f+Math.cos(yaw)*r)*speed/n,
     vz=(-Math.cos(yaw)*f-Math.sin(yaw)*r)*speed/n;
   let usable=true,futureSight=0,visibleSteps=0,lastSeen={...g};
   for(let t=.1;t<lookahead+.1;t+=.1){
     const q={...p,x:p.x+vx*Math.min(t,lookahead),z:p.z+vz*Math.min(t,lookahead)};
     if(!clear(q.x,q.z,q.floor,game.stage!=="search",cctvUnlocked(game),game)||!sight(q,g,game)){usable=false;break;}
     if(holdLane){
       const h={...g,x:g.x+(g.motionX||0)*Math.min(t,lookahead),z:g.z+(g.motionZ||0)*Math.min(t,lookahead)};
       if(clear(h.x,h.z,h.floor,game.stage!=="search",cctvUnlocked(game),game)&&sight(g,h,game))lastSeen=h;
       futureSight+=sight(q,lastSeen,game)&&distance(q,lastSeen)<JOURNALIST.range?1:0;visibleSteps++;
     }
   }
   if(!usable)continue;
   const retreat=vx*dx+vz*dz;
   const safe=range-reach-.25-Math.max(0,pace-retreat)*time;
   if(safe<0)continue;
   // Keep the original trajectory if its safety margin is comparable.
   // When the visible opponent is not closing, avoid backing out of
   // a useful exposure lane. More distance is not always better.
   const predicted=range+(retreat-(holdLane?closing:pace))*lookahead;
   const score=holdLane?(visibleSteps?futureSight/visibleSteps*5:0)+Math.min(safe,3)-Math.max(0,predicted-7.2)*1.3-Math.max(0,5.5-predicted)*1.5-.10*Math.hypot(f,r)+(f===forward&&r===right?.06:0):
    preserveExposureLane(game,p)&&range>=6&&pace<1.2?Math.min(safe,2.5)-Math.max(0,predicted-7.2)*.8-.05*Math.hypot(f,r)+(f===forward&&r===right?.08:0):safe+(f===forward&&r===right?.3:0);
   if(!best||score>best.score)best={forward:f,right:r,score};
 }
 return best;
}
// Bots use the same continuous host focus and legitimate vision, never
// hidden ghost positions. Retreat remains higher priority at melee range.
export function journalistBotAim(game,p,input){
 if(!photoReady(p)||!input||input.use||input.ward||input.drop||p.exitPose||p.work||p.questPose||p.rescuing!=null)return input;
 const visible=hunters(game).filter(g=>canSee(game,p,g)).sort((a,b)=>distance(p,a)-distance(p,b));
 const g=visible.find(h=>locked.get(p)===h)??visible[0];
 if(!g)return input;
 const range=distance(p,g);
 // A nearly completed exposure can be finished at a shorter separation
 // when the visible closing rate and actual remaining focus are safe.
 // Never start at melee range; the retreat optimizer below still rejects
 // a projected contact, blocked lane or a real committed attack.
 const finishing=survivorLevel(game).rank===3&&locked.get(p)===g&&(p.photoProgress||0)>=1.5;
 if(range<(finishing?attackRules(g).reach+.28:3.2))return input;
 const {yaw,pitch}=angles(p,g);
 if(survivorLevel(game).rank>=1){
  // Keep moving while aiming. Abandon focus if the approaching hunter can
  // reach us before the remaining exposure, or a lateral dodge is needed.
  const closing=((p.x-g.x)*(g.motionX||0)+(p.z-g.z)*(g.motionZ||0))/distance(p,g);
  const time=JOURNALIST.focus-(locked.get(p)===g?p.photoProgress||0:0);
  // The camera is a team support role: a distant visible swing is not
  // necessarily aimed at this photographer. Interrupt only if reachable;
  // an actual rush/shadow still merits stopping the exposure.
  if(g.dash||g.shadowRush||g.shadowActive||g.attack?.phase==="windup"&&(survivorLevel(game).rank<3||distance(p,g)<attackRules(g).reach+BASE_SPEED*(g.attack.remaining+attackRules(g).strike)+.6))return input;
  const turn=yaw-(input.yaw??p.yaw),c=Math.cos(turn),s=Math.sin(turn);
  const f=input.forward??0,r=input.right??0,forward=c*f-s*r,right=s*f+c*r;
  if(survivorLevel(game).rank===3){
   // stepSurvivor resets motion before selecting this input. Evaluate the
   // commanded legal direction instead of using the reset speed (zero).
   // A visible hunter turned away and attacking someone else is an
   // opportunity to finish the team reveal rather than retreat out of sight.
   // Do not infer an unseen victim: orientation, movement and recovery suffice.
   const range=distance(p,g),facing=((p.x-g.x)*Math.sin(g.yaw)+(p.z-g.z)*Math.cos(g.yaw))/range;
   const stable=range>=5.5&&range<=11&&facing<.15&&closing<.3&&!!g.attack&&
      hunters(game).every(h=>h===g||!canSee(game,p,h)||distance(p,h)>6);
   if(stable)return {...input,yaw,pitch,photoHold:true,forward:0,right:0,skill:false};
   const move=exposureRetreat(game,p,g,yaw,time,forward,right);
   if(!move)return input;
   return {...input,yaw,pitch,photoHold:true,forward:move.forward,right:move.right,skill:false};
  }
  const retreat=Math.max(0,-forward)*(p.motion||0);
  if(distance(p,g)-attackRules(g).reach<(closing-retreat)*time)return input;
  return {...input,yaw,pitch,photoHold:true,forward,right,skill:false};
 }
 return {...input,yaw,pitch,photoHold:true,forward:0,right:0,skill:false};
}
