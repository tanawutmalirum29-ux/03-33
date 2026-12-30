import {movementSkillEnded,rewardMovementHit} from "./hunter-minor-tactics.js";
// Death Rift is owned by the host. Clients send only the ordinary skill
// and attack taps plus camera yaw/pitch. Endpoints, motion, timers and
// contact all originate in the authoritative simulation.
import {clear,distance,sight} from "./floor.js";
import {onStair} from "./stairs.js";
import {cctvUnlocked} from "./power.js";
import {hospitalLiftDoorBlocks} from "./hospital-plan.js";
import {doorBlocks,DOOR_RULES} from "./room-door.js";
import {photoDimension,samePhotoDimension,dimensionPoint} from "./world-dimension.js";
import {hunterSkillLocked} from "./hunter-skill-lock.js";
import {listening} from "./listen-perk.js";
import {hunters} from "./hunters.js";
import {beginScoreSkill} from "./score-system.js";
import {beginAttack,cancelAttack,tickAttack,swinging,hitRecovery} from "./ghost-combat.js";

import {VELCROSS} from "./velcross-rift-rules.js";
export {VELCROSS} from "./velcross-rift-rules.js";
const EPS=1e-8,finite=Number.isFinite;
const point=(game,g,x=g.x,z=g.z)=>dimensionPoint(g,{x,z,floor:g.floor,...(game.dorm?{v2:true}:{})});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const same=(a,b)=>!!a&&!!b&&a.floor===b.floor&&samePhotoDimension(a,b);
function legal(game,p){
 return !!p&&[p.x,p.z,p.floor].every(finite)&&(game.dorm||game.hospital||([2,3].includes(p.floor)&&p.x>=-7&&p.x<=21.2&&p.z>=-25&&p.z<=6.4))&&!onStair(p)&&clear(p.x,p.z,p.floor,game.stage!=="search",cctvUnlocked(game),game);
}
function segmentStep(game,a,b){
 return same(a,b)&&legal(game,b)&&!doorBlocks(game,a,b,DOOR_RULES.body)&&
   !(game.hospital&&hospitalLiftDoorBlocks(game,a,b));
}
export function riftSegmentLegal(game,a,b){
 if(!same(a,b)||!legal(game,a)||!legal(game,b))return false;
 const d=gap(a,b);
 if(!finite(d)||d>VELCROSS.pairRange+VELCROSS.near+EPS)return false;
 const n=Math.max(1,Math.ceil(d/VELCROSS.step));let prev=a;
 for(let i=1;i<=n;i++){
  const next={...a,x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};
  if(!segmentStep(game,prev,next))return false;
  prev=next;
 }
 return true;
}
export const velcrossDashing=g=>g?.type==="velcross"&&!!g.velcrossDash;
export const velcrossRecovering=g=>g?.type==="velcross"&&(g.velcrossRecovery||0)>EPS;
export function riftCanPress(game,g){
 return !!game&&!game.result&&g?.type==="velcross"&&g.active&&g.hearts!==0&&!hunterSkillLocked(g)&&
   !g.recharge&&!g.delay&&!g.stun&&!g.frozen&&!g.transit&&!g.vault&&!g.breakWall&&!g.attack&&!g.dash&&
   !g.traceAiming&&!g.traceChannel&&!g.taskLinkDetach&&!g.wardrobeSearch&&!g.doorPush&&!listening(g)&&
   !velcrossDashing(g)&&!velcrossRecovering(g)&&!photoDimension(g);
}
// Camera yaw is converted by the existing host input handler. Positive
// pitch looks up, negative intersects a ground point from the 1.57m eye.
// A level aim places at the range limit; an invalid/blocked path is rejected,
// never silently snapped to an unseen alternate coordinate.
export function riftPreview(game,g,yaw=g?.yaw,pitch=g?.pitch){
 if(!riftCanPress(game,g)||!finite(yaw)||!finite(pitch)||!legal(game,point(game,g)))return null;
 const reach=pitch<-.01?Math.min(VELCROSS.range,Math.max(.8,1.57/-Math.tan(Math.max(-1.24,pitch)))):VELCROSS.range;
 const b=point(game,g,g.x+Math.sin(yaw)*reach,g.z+Math.cos(yaw)*reach);
 return riftSegmentLegal(game,point(game,g),b)?b:null;
}
function notify(g,kind){g.velcrossNotice={kind,seq:(g.velcrossNotice?.seq||0)+1};}
function closeRift(g){delete g.velcrossRift;g.recharge=Math.max(g.recharge||0,VELCROSS.cooldown);}
export function clearVelcross(g,{interrupted=true}={}){
 if(g?.type!=="velcross")return false;
 const active=!!g.velcrossRift||!!g.velcrossDash;
 if(velcrossDashing(g)&&interrupted){finish(g,"interrupted");return true;}
 if(active)closeRift(g);
 delete g.velcrossDash;delete g.velcrossDashing;
 if(active)notify(g,"interrupted");
 return active;
}
export function pressVelcross(game,g){
 if(!riftCanPress(game,g))return false;
 const r=g.velcrossRift;
 if(!r?.b){
  const aimed=riftPreview(game,g);
  if(!aimed){notify(g,"blocked");return false;}
  if(!r){
   g.velcrossRift={a:aimed,remaining:VELCROSS.lifetime};notify(g,"a");return true;
  }
  if(!same(r.a,aimed)||gap(r.a,aimed)<1||gap(r.a,aimed)>VELCROSS.pairRange+EPS||!riftSegmentLegal(game,r.a,aimed)){
   notify(g,"blocked");return false;
  }
  r.b=aimed;r.remaining=VELCROSS.lifetime;notify(g,"b");return true;
 }
 const from=point(game,g);
 // A only, never B -> A. Move through the near-A approach physically,
 // then follow the committed A -> B segment; no teleport or detour.
 if(!same(from,r.a)||gap(from,r.a)>VELCROSS.near+EPS){notify(g,"near-a");return false;}
 if(!riftSegmentLegal(game,from,r.a)||!riftSegmentLegal(game,r.a,r.b)){notify(g,"blocked");return false;}
 g.velcrossDash={floor:g.floor,worldId:photoDimension(g),a:{...r.a},b:{...r.b},leg:0,attackUsed:false,remaining:r.remaining};
 g.velcrossDashing=true;g.velcrossSeq=(g.velcrossSeq||0)+1;beginScoreSkill(game,g);
 notify(g,"dash");return true;
}
export function tickVelcrossTimers(g,dt){
 if(g?.type!=="velcross"||!finite(dt)||dt<0)return;
 if(g.velcrossRecovery>0){g.velcrossRecovery=Math.max(0,g.velcrossRecovery-dt);if(g.velcrossRecovery<=EPS)delete g.velcrossRecovery;}
 if(!g.velcrossRift||velcrossDashing(g))return;
 g.velcrossRift.remaining=Math.max(0,g.velcrossRift.remaining-dt);
 if(g.velcrossRift.remaining<=EPS){closeRift(g);notify(g,"expired");}
}
function finish(g,kind,hit=false){
 delete g.velcrossDash;delete g.velcrossDashing;closeRift(g);
 if(["miss","hit","collision","expired"].includes(kind)){movementSkillEnded(g);if(hit)rewardMovementHit(g);}
 if(!hit){
  if(swinging(g))cancelAttack(g);
  // A committed dash miss has its own exact 1.5s lock; an ordinary
  // interrupted/missed swing must not add a second penalty.
  if(g.attack?.phase==="recovery"&&!hitRecovery(g))g.attack=null;
  g.velcrossRecovery=VELCROSS.miss;
 }
 notify(g,kind);
}
export function interruptVelcrossDash(g){
 if(!velcrossDashing(g))return false;
 finish(g,"interrupted");return true;
}
// The path contains only authored placement coordinates. Ordinary melee
// locks the explicit attack bearing; no target is sampled for movement or
// aim. Each small simulation slice validates geometry before committing.
export function tickVelcrossDash(game,g,dt,{attack=false,yaw,pitch,scale=()=>1,onStep,onHit}={}){
 const d=g.velcrossDash;if(!velcrossDashing(g))return false;
 if(g.hearts===0||g.stun||g.delay||g.frozen||g.transit||g.floor!==d.floor||photoDimension(g)!==d.worldId){finish(g,"interrupted");return true;}
 if(finite(pitch))g.pitch=pitch;
 if(!g.attack&&finite(yaw))g.yaw=yaw;
 if(attack&&!d.attackUsed&&!g.attack&&finite(g.yaw)){
  if(beginAttack(g)){d.attackUsed=true;g.attack.rift=true;}
 }
 let time=Math.min(dt,d.remaining);
 // Every substep advances at most 8 cm at full speed. A slowed field
 // never speeds the actor up; contact and stun callbacks are still host.
 while(time>EPS&&g.velcrossDash===d){
  if(g.hearts===0||g.stun||g.delay||g.frozen){finish(g,"interrupted");return true;}
  const dest=d.leg===0?d.a:d.b,here=point(game,g),dist=gap(here,dest);
  if(dist<=EPS){
   if(d.leg===0){d.leg=1;continue;}
   finish(g,"miss");return true;
  }
  const speed=VELCROSS.speed*Math.max(.01,Math.min(1,Number(scale(g))||0));
  const elapsed=Math.min(time,dist/speed,VELCROSS.step/speed);
  const n=elapsed*speed,next={...here,x:here.x+(dest.x-here.x)*n/dist,z:here.z+(dest.z-here.z)*n/dist};
  if(!segmentStep(game,here,next)){finish(g,"collision");return true;}
  g.x=next.x;g.z=next.z;time-=elapsed;d.remaining-=elapsed;
  if(g.velcrossRift)g.velcrossRift.remaining=Math.max(0,d.remaining);
  if(onStep?.(g,here)===false||g.velcrossDash!==d||g.hearts===0){if(g.velcrossDash===d)finish(g,"interrupted");return true;}
  const before=g.attack,victim=tickAttack(game,elapsed);
  if(victim){onHit?.(victim);if(g.velcrossDash===d)finish(g,hitRecovery(g)?"hit":"miss",hitRecovery(g));return true;}
  if(before&&g.attack?.phase==="recovery"&&g.attack.outcome!=="hit"){finish(g,"miss");return true;}
  if(d.remaining<=EPS){finish(g,"expired");return true;}
  if(n+EPS>=dist){
   if(d.leg===0)d.leg=1;
   else{finish(g,"miss");return true;}
  }
 }
 if(d.remaining<=EPS)finish(g,"expired");
 return true;
}
// Recipient-local visual anchors. Only owners know both of their own
// positions; any other actor sees only a physical, same-world, same-floor
// visible anchor within 12m, with no player coordinates or future path.
export function velcrossMarkers(game,viewer){
 if(!game||game.result||!viewer||viewer.hidden||viewer.eliminated||viewer.escaped||viewer.hearts===0)return [];
 const list=[];
 for(const g of hunters(game)){
  if(g?.type!=="velcross"||!g.velcrossRift||!samePhotoDimension(g,viewer))continue;
  for(const key of ["a","b"]){
   const p=g.velcrossRift[key];if(!p||!same(p,viewer))continue;
   if(g!==viewer&&(distance(viewer,p)>(viewer.job==="blind"?3.5:12)||!sight(viewer,p,game)))continue;
   list.push({id:(g.secondary?"1":"0")+key,key,x:p.x,z:p.z,floor:p.floor,...(p.v2?{v2:true}:{}),...(p.worldId?{worldId:p.worldId}:{}),remaining:g.velcrossRift.remaining,own:g===viewer});
  }
 }
 return list;
}
