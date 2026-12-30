import {clear,sight,actorDistance,actorSight} from "./floor.js";
import {onStair} from "./stairs.js";
import {hospitalStairAt,hospitalLiftDoorBlocks} from "./hospital-plan.js";
import {cctvUnlocked} from "./power.js";
import {photoDimension,samePhotoDimension} from "./world-dimension.js";
import {HUNTER_VISUAL_RANGE} from "./hunter-vision-range.js";
import {RAVEN} from "./raven-rules.js";
export {RAVEN} from "./raven-rules.js";
const records=new WeakMap(),EPS=1e-8;
const now=g=>g.team?.time||0;
const point=p=>({x:p.x,z:p.z,floor:p.floor,yaw:p.yaw,worldId:photoDimension(p),...(p.v2?{v2:true}:{})});
const get=(g,p)=>records.get(g)?.get(p);
function ensure(g,p){let map=records.get(g);if(!map){map=new Map;records.set(g,map);}let r=map.get(p);if(!r){r={charges:RAVEN.charges,recover:0,ready:0};map.set(p,r);}return r;}
function recharge(g,r){while(r.charges<RAVEN.charges&&r.recover<=now(g)+EPS){r.charges++;r.recover=r.charges<RAVEN.charges?r.recover+RAVEN.recovery:0;}}
const free=p=>p?.job==="raven"&&!p.eliminated&&!p.escaped&&!p.downed&&!p.adrenalinePending&&!p.hidden&&!p.hospitalHide&&!p.transit&&!p.vault&&!p.stun&&!p.guardDash&&!p.guardDaze&&!p.ravenStagger&&!p.firstAidPose&&p.rescuing==null&&!p.questPose&&!p.work&&!p.repair&&!p.exitPose&&p.camera==null;
const flat=p=>!onStair(p)&&!hospitalStairAt(p);
const legal=(g,p,q)=>flat(q)&&clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g)&&sight(p,q,g)&&!(g.hospital&&hospitalLiftDoorBlocks(g,p,q));
export function ravenCanPress(g,p){if(!g||g.result||!free(p)||!flat(p))return false;const r=get(g,p),s=g.raven?.own;if(r){recharge(g,r);return r.charges>0&&r.ready<=now(g)+EPS&&!r.dodge;}return !s||s.charges>0&&s.gap<=EPS&&!s.active;}
export function pressRaven(g,p,input){if(!Object.values(g.players||{}).includes(p)||!ravenCanPress(g,p))return false;
 const {yaw,forward=0,right=0}=input||{};if(![yaw,forward,right].every(Number.isFinite))return false;
 const len=Math.hypot(forward,right);
 // No aim assistance; neutral stick dodges backwards relative to the camera.
 const f=len>.05?forward/len:-1,s=len>.05?right/len:0;
 const dx=Math.cos(yaw)*s-Math.sin(yaw)*f,dz=-Math.cos(yaw)*f-Math.sin(yaw)*s;
 const q={...point(p),x:p.x+dx*.04,z:p.z+dz*.04};
 if(!legal(g,p,q))return false;
 const r=ensure(g,p);recharge(g,r);if(r.charges===RAVEN.charges)r.recover=now(g)+RAVEN.recovery;
 r.charges--;r.ready=now(g)+RAVEN.gap;
 r.dodge={start:point(p),dx,dz,time:0,success:false,at:now(g),last:now(g)};
 return true;
}
export function tickRavenMovement(g,p,dt){const r=get(g,p),d=r?.dodge;if(!d)return false;
 if(!free(p)||!samePhotoDimension(p,d.start)||p.floor!==d.start.floor){delete r.dodge;return false;}
 const x0=p.x,z0=p.z;
 const slice=Math.min(dt,RAVEN.duration-d.time);let remaining=slice*RAVEN.distance/RAVEN.duration;
 while(remaining>EPS){const step=Math.min(.04,remaining),q={...point(p),x:p.x+d.dx*step,z:p.z+d.dz*step};
   if(!legal(g,p,q))break;
   p.x=q.x;p.z=q.z;remaining-=step;
 }
 p.motionX=(p.x-x0)/dt;p.motionZ=(p.z-z0)/dt;p.motion=Math.hypot(p.motionX,p.motionZ);p.running=true;p.crouch=false;
 d.time+=slice;d.last=now(g);
 // Leave the record alive through the contact phase in this same slice.
 return true;
}
export function ravenPerfectCandidate(g,p){const d=get(g,p)?.dodge;return d&&!d.success&&free(p)&&samePhotoDimension(p,d.start)&&p.floor===d.start.floor&&d.time<=RAVEN.perfect+EPS?d.start:null;}
export function perfectRaven(g,p){const r=get(g,p),d=r?.dodge;if(!ravenPerfectCandidate(g,p))return false;
 d.success=true;r.recover=Math.max(now(g),r.recover-RAVEN.reward);recharge(g,r);r.effect={...d.start,expires:now(g)+RAVEN.afterimage};return true;
}
export function finishRavenSlice(g,p){const r=get(g,p),d=r?.dodge;if(!r)return;recharge(g,r);
 if(d&&(!free(p)||d.time>=RAVEN.duration-EPS)){delete r.dodge;if(!d.success&&free(p))p.ravenStagger=RAVEN.stagger;}
 if(r.effect&&r.effect.expires<=now(g))delete r.effect;
}
export function ravenBoundary(g){let t=Infinity;for(const r of records.get(g)?.values()||[]){if(r.dodge){const d=r.dodge;t=Math.min(t,RAVEN.duration-d.time,...(d.time<RAVEN.perfect-EPS?[RAVEN.perfect-d.time]:[]));}}return t>EPS?t:Infinity;}
export function ravenView(g,viewer,{authoritative=false}={}){if(!g||g.result||!viewer)return null;if(!authoritative&&g.raven)return g.raven;
 const r=get(g,viewer);if(r)recharge(g,r);
 const own=viewer.job==="raven"?{charges:r?.charges??RAVEN.charges,gap:Math.max(0,(r?.ready||0)-now(g)),recovery:r?.charges<RAVEN.charges?Math.max(0,r.recover-now(g)):0,active:!!r?.dodge}:null;
 const effects=[];for(const [p,r] of records.get(g)||[]){const q=r.effect;if(!q||q.expires<=now(g)||viewer.floor!==q.floor||!samePhotoDimension(viewer,q))continue;if(p===viewer||actorDistance(g,viewer,q)<=HUNTER_VISUAL_RANGE&&actorSight(g,viewer,q))effects.push({...q,remaining:q.expires-now(g)});}
 return own||effects.length?{own,effects}:null;
}

export function cancelRaven(g,p){const r=get(g,p);if(r)delete r.dodge;delete p.ravenStagger;}

export function reduceRavenRecovery(g,p,fraction){
 const r=get(g,p);if(!r)return false;recharge(g,r);
 const remaining=r.recover-now(g);if(r.charges>=RAVEN.charges||remaining<=EPS)return false;
 r.recover=now(g)+remaining*(1-fraction);return true;
}

// Non-mutating physical lane probe for a bot choosing its own command.
// It shares the exact step size and floor/collider predicates of the skill.
export function ravenDodgeLane(g,p,dx,dz){
 if(![dx,dz].every(Number.isFinite)||Math.hypot(dx,dz)<EPS)return 0;
 const n=Math.hypot(dx,dz);dx/=n;dz/=n;
 let q=point(p),traveled=0;
 while(traveled<RAVEN.distance-EPS){
   const step=Math.min(.04,RAVEN.distance-traveled),next={...q,x:q.x+dx*step,z:q.z+dz*step};
   if(!legal(g,q,next))break;
   q=next;traveled+=step;
 }
 return traveled;
}

// Read-only, host-local QA probe. Do not use in bot decisions or recipient
// frames; observing a match must not advance recharges or affect play.
export function ravenAuditView(game,p){
 const r=get(game,p),d=r?.dodge;
 return {activeAt:d?.at??null,success:!!d?.success,effectUntil:r?.effect?.expires??null,stagger:Math.max(0,p?.ravenStagger||0)};
}
