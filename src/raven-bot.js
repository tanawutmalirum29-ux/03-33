import {MALPHAS} from "./malphas-rules.js";
import {RAVEN,ravenCanPress,ravenDodgeLane} from "./raven.js";
import {hunters} from "./hunters.js";
import {survivorLevel} from "./bot-level.js";
import {attackRules,meleeBarrierBlocked,DASH_STRIKE_CONTACT} from "./ghost-combat.js";
import {isCloaked} from "./ghost-powers.js";
import {distance,sight} from "./floor.js";
import {samePhotoDimension} from "./world-dimension.js";

// This is a role-only controller. It has no privileged target selection or
// prediction of future inputs. Humans always use their existing stick/button.
// Easy tends to dodge too early; Expert can read the later windup pose.
// Delay is consecutive visible observation time, not a private timer.
export const RAVEN_BOT_TIMING=Object.freeze([
 Object.freeze({observe:.10,lead:.24}),
 Object.freeze({observe:.075,lead:.17}),
 Object.freeze({observe:.05,lead:.12}),
 Object.freeze({observe:.025,lead:.075})
]);
const observations=new WeakMap(), EPS=1e-8;
const clock=g=>g.team?.time||0;
function visible(game,p,h){
 return !!h&&h.active&&h.hearts!==0&&!h.practiceAbsent&&!h.obscured&&!h.hidden&&!h.delay&&!h.stun&&!h.frozen&&!h.transit&&!h.shadowActive&&!h.shadowReform&&!isCloaked(h)&&samePhotoDimension(p,h)&&p.floor===h.floor&&distance(p,h)<5.4&&sight(p,h,game);
}
function contactTime(h,rank){
 const a=h.attack,r=attackRules(h);
 // The visible held pose is a guess, not a known future release.
 if(h.type==="malphas"&&h.malphasCharge)return rank===3?Infinity:Math.max(0,[.33,.60,.86][rank]-h.malphasCharge.elapsed);
 if(a?.charged&&a.phase==="strike")return Math.max(0,MALPHAS.chargeContact-(MALPHAS.chargeStrike-a.remaining));
 // A moving dash's windup timer reaches zero before the actual contact;
 // use only a visible loaded strike, never predict the hidden destination.
 if(a?.fromDash){return a.phase==="strike"?Math.max(0,DASH_STRIKE_CONTACT-(r.strike-a.remaining)):Infinity;}
 return a?.phase==="windup"&&Number.isFinite(a.remaining)?a.remaining:Infinity;
}
function inArc(game,p,h){
 const a=h.attack,r=attackRules(h),dx=p.x-h.x,dz=p.z-h.z,d=Math.hypot(dx,dz);
 const aim=a?.yaw??(h.malphasCharge?h.yaw:NaN);
 if(d>r.reach+EPS||!Number.isFinite(aim)||meleeBarrierBlocked(game,h,p))return false;
 return d<.05||(dx*Math.sin(aim)+dz*Math.cos(aim))/d>=Math.cos(r.angle*Math.PI/360)-EPS;
}
function evadeLane(game,p,h,visibleHunters,input){
 const away=Math.atan2(p.x-h.x,p.z-h.z),cam=Number.isFinite(input.yaw)?input.yaw:p.yaw;
 if(!Number.isFinite(cam))return null;
 const f=input.forward||0,r=input.right||0;
 const wantedX=-Math.sin(cam)*f+Math.cos(cam)*r,wantedZ=-Math.cos(cam)*f-Math.sin(cam)*r;
 let best=null;
 for(const offset of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4,Math.PI]){
   const a=away+offset,dx=Math.sin(a),dz=Math.cos(a),lane=ravenDodgeLane(game,p,dx,dz);
   // No charge spent on a tiny motion against a wall. Prefer the complete
   // authored 1.6 m route rather than pretending a wall is passable.
   if(lane<RAVEN.distance-.01)continue;
   const q={...p,x:p.x+dx*lane,z:p.z+dz*lane};
   const separation=distance(q,h)-distance(p,h);
   if(separation<.15)continue;
   const other=visibleHunters.filter(g=>g!==h);
   if(other.some(g=>distance(q,g)<.65))continue;
   const second=other.length?Math.min(...other.map(g=>distance(q,g)-distance(p,g))):0;
   const value=separation+.25*second+.16*(wantedX*dx+wantedZ*dz);
   if(!best||value>best.value)best={dx,dz,value};
 }
 if(!best)return null;
 return {...input,yaw:cam,forward:-Math.sin(cam)*best.dx-Math.cos(cam)*best.dz,right:Math.cos(cam)*best.dx-Math.sin(cam)*best.dz,crouch:false,skill:true};
}
export function ravenBotInput(game,p,input,dt){
 if(p?.job!=="raven"||!p.bot)return input;
 if(!input||p.shield||!ravenCanPress(game,p)||input.use||input.ward||input.drop||input.work||input.photoProtect){observations.delete(p);return input;}
 const visibleHunters=hunters(game).filter(h=>visible(game,p,h));
 const seen=observations.get(p)||new Map();observations.set(p,seen);
 const now=clock(game),rank=survivorLevel(game).rank,timing=RAVEN_BOT_TIMING[rank];
 for(const h of seen.keys())if(!visibleHunters.includes(h))seen.delete(h);
 const candidates=[];
 for(const h of visibleHunters){
   const remaining=contactTime(h,rank);
   if(!Number.isFinite(remaining)){seen.delete(h);continue;}
   let o=seen.get(h);
   const attack=h.attack||h.malphasCharge;
   if(o?.attack!==attack||now-o.last>Math.max(.10,dt*1.5)){
     o={attack,since:now,last:now,used:false};seen.set(h,o);
   }else o.last=now;
   if(!o.used&&now-o.since+EPS>=timing.observe&&remaining<=timing.lead+EPS&&inArc(game,p,h))candidates.push({h,o,remaining});
 }
 candidates.sort((a,b)=>a.remaining-b.remaining||distance(p,a.h)-distance(p,b.h));
 for(const {h,o} of candidates){const result=evadeLane(game,p,h,visibleHunters,input);if(result){o.used=true;return result;}}
 return input;
}
