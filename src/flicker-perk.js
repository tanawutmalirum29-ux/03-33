import {movementSkillEnded} from "./hunter-minor-tactics.js";
import {clear,distance,sight} from "./floor.js";
import {onStair} from "./stairs.js";
import {chaseAt} from "./chase-plan.js";
import {wallProjection,ROMAN_WALL} from "./roman-wall-geometry.js";
import {windowSealed} from "./window-seal.js";
import {hospitalLiftDoorBlocks} from "./hospital-plan.js";
import {cctvUnlocked} from "./power.js";
import {samePhotoDimension} from "./world-dimension.js";
import {hunterLevel} from "./bot-level.js";
import {hunterSkillLocked} from "./hunter-skill-lock.js";
import {attackRules,meleeBarrierBlocked,beginAttack} from "./ghost-combat.js";
import {ghostCanSee} from "./hearing.js";

export const FLICKER=Object.freeze({distance:4,cooldown:120,minTravel:.35});
const EPS=1e-8;
export const flickerReady=g=>!!g&&g.perk==="flicker"&&g.active&&g.hearts!==0&&!hunterSkillLocked(g)&&!g.perkRecharge&&!g.delay&&!g.stun&&!g.frozen&&!g.transit&&!g.vault&&!g.breakWall&&!g.dash&&!g.shadowActive&&!g.shadowReform&&!g.cursedSwapRemaining&&!g.osmanPhoto&&!g.osmanExitRecovery&&!g.traceChannel&&!g.traceAiming&&!g.listenTime&&!g.wardrobeSearch&&!g.doorPush&&!g.taskLinkDetach&&(!g.attack||["windup","strike"].includes(g.attack.phase));
const point=(game,g,d,yaw)=>({...g,x:g.x+Math.sin(yaw)*d,z:g.z+Math.cos(yaw)*d,...(game.dorm?{v2:true}:{})});
const clearAt=(game,p)=>!onStair(p)&&clear(p.x,p.z,p.floor,game.stage!=="search",cctvUnlocked(game),game);
function crossing(w,a,b){
 const from=wallProjection(w,a.x,a.z),to=wallProjection(w,b.x,b.z);
 if(!from||!to||from.side*to.side>=-EPS)return false;
 const t=from.t+(to.t-from.t)*from.side/(from.side-to.side);
 return t>=ROMAN_WALL.body+.025&&t<=from.length-ROMAN_WALL.body-.025;
}
// Scan a finite straight ray. Only an authored sill or a real fallen
// pallet that the ray crosses may be ignored, one at a time. The landing
// must be clear in the original world; no solid wall, door, stair, map
// scope boundary, lift shaft or Roman wall is ever removed.
export function flickerLanding(game,g,yaw=g?.attack?.yaw??g?.yaw){
 if(!game||game.result||!g||!Number.isFinite(yaw)||!clearAt(game,g))return null;
 const endpoint=point(game,g,FLICKER.distance,yaw);
 const candidates=[null,...chaseAt(game,g.floor).windows.filter(w=>!windowSealed(game,w.id)&&crossing(w,g,endpoint)),...(game.romanWalls||[]).filter(w=>w.pallet&&w.floor===g.floor&&crossing(w,g,endpoint))];
 let best=null;
 for(const w of candidates){
  const world=w?{...game,vaultSill:w.id,romanWalls:(game.romanWalls||[]).filter(q=>q.id!==w.id)}:game;
  let landing=null;
  for(let i=1;i<=80;i++){
   const d=FLICKER.distance*i/80,q=point(game,g,d,yaw);
   if(!clearAt(world,q)||game.hospital&&hospitalLiftDoorBlocks(game,g,q))break;
   if(clearAt(game,q)&&(!w||crossing(w,g,q)))landing={x:q.x,z:q.z,floor:g.floor,distance:d,crossed:w?.id??null};
  }
  if(landing&&landing.distance>=FLICKER.minTravel&&(!best||landing.distance>best.distance))best=landing;
 }
 return best;
}
export function activateFlicker(game,g,yaw=g?.attack?.yaw??g?.yaw){
 if(!flickerReady(g))return false;
 const to=flickerLanding(game,g,yaw);if(!to)return false;
 Object.assign(g,{x:to.x,z:to.z,yaw:g.attack?.yaw??yaw,perkRecharge:FLICKER.cooldown,flickerSeq:(g.flickerSeq||0)+1,motion:0,motionX:0,motionZ:0,routeTo:null,destination:null,roam:null});
 movementSkillEnded(g,"perkRecharge");
 // Keep the actual swing instance, its remaining time and locked bearing.
 // Damage is evaluated later through the ordinary host attack resolver.
 return true;
}
// AI only considers a visible current opponent and the same actual landing.
// No preknowledge of future input or hidden positions; no extra reach.
export function tryBotFlicker(game,g,team){
 if(g.slot!==null||!flickerReady(g))return false;
 const rank=hunterLevel(game,g).rank;
 if(rank===0&&g.attack)return false;
 const reach=attackRules(g).reach;
 for(const [,p] of team){
  if(!p||p.shield||p.floor!==g.floor||!samePhotoDimension(p,g)||!ghostCanSee(g,p,game))continue;
  const d=distance(g,p);
  if(d<=reach+.3||rank===0&&d<3.8)continue;
  const yaw=g.attack?.yaw??Math.atan2(p.x-g.x,p.z-g.z);
  const to=flickerLanding(game,g,yaw);if(!to||rank<2&&to.crossed!=null)continue;
  const landing={...g,x:to.x,z:to.z,floor:to.floor};
  const gap=distance(landing,p),forward=(p.x-landing.x)*Math.sin(yaw)+(p.z-landing.z)*Math.cos(yaw);
  if(gap>reach-.25||forward<gap*Math.cos(attackRules(g).angle*Math.PI/360)||!sight(landing,p,game)||meleeBarrierBlocked(game,landing,p))continue;
  if(!g.attack){g.yaw=yaw;if(!beginAttack(g))continue;}
  return activateFlicker(game,g,yaw);
 }
 return false;
}
