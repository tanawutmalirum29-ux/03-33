import {MALPHAS as R} from "./malphas-rules.js";
import {clear,sight,actorDistance,actorSight} from "./floor.js";
import {onStair} from "./stairs.js";
import {hospitalStairAt,hospitalLiftDoorBlocks} from "./hospital-plan.js";
import {doorBlocks,DOOR_RULES} from "./room-door.js";
import {cctvUnlocked} from "./power.js";
import {photoDimension,samePhotoDimension,dimensionPoint} from "./world-dimension.js";
import {hunterSkillLocked} from "./hunter-skill-lock.js";
import {beginChargedAttack,meleeBarrierBlocked} from "./ghost-combat.js";
import {beginScoreSkill} from "./score-system.js";
export {R as MALPHAS};
const EPS=1e-8,finite=Number.isFinite,worlds=new WeakMap(),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(g,x=g.x,z=g.z)=>dimensionPoint(g,{x,z,floor:g.floor,...(g.v2?{v2:true}:{})});
const free=g=>g?.type==="malphas"&&g.active&&g.hearts!==0&&!g.delay&&!g.stun&&!g.frozen&&!g.transit&&!g.vault&&!g.breakWall&&!g.attack&&!g.malphasCharge&&!g.dash&&!g.traceAiming&&!g.traceChannel&&!g.listenTime&&!g.wardrobeSearch&&!g.doorPush&&!g.taskLinkDetach&&!hunterSkillLocked(g);
export const malphasChargeReady=g=>free(g)&&!(g.malphasChargeCooldown>EPS);
export const malphasBindReady=g=>free(g)&&!(g.recharge>EPS);
export function startMalphasCharge(game,g){
 if(game.result||!malphasChargeReady(g))return false;
 g.malphasChargeSeq=(g.malphasChargeSeq||0)+1;
 g.malphasCharge={elapsed:0,floor:g.floor,worldId:photoDimension(g)};
 g.crouch=false;beginScoreSkill(game,g);return true;
}
export function cancelMalphasCharge(g){
 if(!g?.malphasCharge)return false;
 delete g.malphasCharge;g.malphasChargeCooldown=R.chargeCooldown;return true;
}
export function tickMalphasCooldown(g,dt){if(g?.malphasChargeCooldown>0)g.malphasChargeCooldown=Math.max(0,g.malphasChargeCooldown-dt);}
export function releaseMalphasCharge(g){
 const q=g?.malphasCharge;if(!q)return false;
 const legal=g.active&&g.hearts!==0&&!g.stun&&!g.frozen&&!g.delay&&!g.transit&&g.floor===q.floor&&photoDimension(g)===q.worldId&&q.elapsed>=R.chargeMin-EPS&&q.elapsed<=R.chargeMax+EPS;
 cancelMalphasCharge(g);
 return !!(legal&&beginChargedAttack(g));
}
export function advanceMalphasCharge(g,dt){
 const q=g?.malphasCharge;if(!q)return false;
 if(g.hearts===0||g.stun||g.frozen||g.delay||g.transit||g.floor!==q.floor||photoDimension(g)!==q.worldId){cancelMalphasCharge(g);return false;}
 q.elapsed=Math.min(R.chargeMax,q.elapsed+dt);
 return true;
}
const markState=game=>{let s=worlds.get(game);if(!s){s={seq:0,marks:[]};worlds.set(game,s);}return s;};
function flat(q){return !onStair(q)&&!hospitalStairAt(q);}
function legal(game,q){
 return q&&[q.x,q.z,q.floor].every(finite)&&flat(q)&&(game.dorm||game.hospital||([2,3].includes(q.floor)&&q.x>=-7&&q.x<=21.2&&q.z>=-25&&q.z<=6.4))&&clear(q.x,q.z,q.floor,game.stage!=="search",cctvUnlocked(game),game);
}
function legalSegment(game,a,b){
 if(a.floor!==b.floor||!samePhotoDimension(a,b)||!legal(game,a)||!legal(game,b)||!sight(a,b,game))return false;
 const n=Math.max(1,Math.ceil(gap(a,b)/.08));let prev=a;
 for(let i=1;i<=n;i++){const q={...a,x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};
   if(!legal(game,q)||doorBlocks(game,prev,q,DOOR_RULES.body)||game.hospital&&hospitalLiftDoorBlocks(game,prev,q))return false;
   prev=q;
 }
 return true;
}
export function malphasBindPreview(game,g,yaw=g?.yaw,pitch=g?.pitch){
 if(!game||game.result||!malphasBindReady(g)||![yaw,pitch].every(finite))return null;
 const reach=pitch<-.01?Math.min(R.bindRange,Math.max(.55,1.57/-Math.tan(Math.max(-1.24,pitch)))):R.bindRange;
 const a=point(g),b=point(g,g.x+Math.sin(yaw)*reach,g.z+Math.cos(yaw)*reach);
 return legalSegment(game,a,b)?b:null;
}
export function placeMalphasBind(game,g,yaw=g.yaw,pitch=g.pitch){
 const p=malphasBindPreview(game,g,yaw,pitch);
 if(!p)return false;
 const s=markState(game),owned=s.marks.filter(m=>m.owner===g&&m.remaining>EPS);
 if(owned.length>=R.bindLimit)return false;
 s.marks.push({...p,id:++s.seq,owner:g,remaining:R.bindLife,seen:new WeakSet()});
 g.recharge=R.bindCooldown;g.malphasBindSeq=(g.malphasBindSeq||0)+1;beginScoreSkill(game,g);return true;
}
const alive=p=>p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit;
export function tickMalphasMarks(game,dt){
 if(!game)return;
 for(const p of Object.values(game.players||{})){
   if(p.malphasSlow>0){p.malphasSlow=Math.max(0,p.malphasSlow-dt);if(p.malphasSlow<=EPS)delete p.malphasSlow;}
 }
 const s=worlds.get(game);if(!s)return;
 if(game.result){s.marks=[];return;}
 s.marks=s.marks.filter(m=>(m.remaining-=dt)>EPS&&m.owner.hearts!==0);
}
export function applyMalphasMarks(game,p){
 if(!alive(p))return false;
 const s=worlds.get(game);if(!s)return false;
 let hit=false;
 for(const m of s.marks){
   if(m.remaining<=EPS||m.seen.has(p)||p.floor!==m.floor||!samePhotoDimension(m,p)||gap(m,p)>R.bindRadius||!sight(m,p,game)||meleeBarrierBlocked(game,m,p)||doorBlocks(game,m,p,0)||game.hospital&&hospitalLiftDoorBlocks(game,m,p))continue;
   m.seen.add(p);p.malphasSlow=Math.max(p.malphasSlow||0,R.bindDuration);hit=true;
 }
 return hit;
}
export function malphasMarksFor(game,viewer){
 if(!game||game.result||!viewer||viewer.hearts===0||viewer.eliminated||viewer.hidden)return [];
 if(Array.isArray(game.malphasMarks))return game.malphasMarks;
 return (worlds.get(game)?.marks||[]).filter(m=>m.remaining>EPS&&m.floor===viewer.floor&&samePhotoDimension(m,viewer)&&(m.owner===viewer||actorDistance(game,viewer,m)<=(viewer.job==="blind"?3.5:12)&&actorSight(game,viewer,m))).map(m=>({x:m.x,z:m.z,floor:m.floor,id:m.id,remaining:m.remaining,...(m.v2?{v2:true}:{}),...(m.worldId?{worldId:m.worldId}:{})}));
}
