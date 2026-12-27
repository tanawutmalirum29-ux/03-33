import {scoreSkillEpisode} from "./score-system.js";
import {samePhotoDimension} from "./world-dimension.js";
import {ROMAN_WALL as R,romanWallBlocked,wallProjection,vaultProgress} from "./roman-wall-geometry.js";
import {clear,sight} from "./floor.js";
import {onStair} from "./stairs.js";
import {hunters} from "./hunters.js";
import {cctvUnlocked} from "./power.js";
import {practiceSandbox} from "./practice-authority.js";
import {hospitalLiftDoorBlocks} from "./hospital-plan.js";
export {ROMAN_WALL} from "./roman-wall-geometry.js";
const EPS=1e-8,wallOwners=new WeakMap();
export const romanUsesLeft=p=>Math.max(0,R.uses-(p?.romanUses||0));
export const romanReady=(game,p)=>!!(game&&(game.dorm||game.hospital)&&!game.result&&p?.job==="roman"&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&!p.vault&&!p.guardDash&&!p.guardDaze&&!p.firstAidPose&&!p.questPose&&!p.work&&!p.repair&&!p.exitPose&&p.camera==null&&!p.adrenalinePending&&!(p.recharge>EPS)&&romanUsesLeft(p)>0);
const realClear=(game,x,z,floor)=>clear(x,z,floor,game.stage!=="search",cctvUnlocked(game),game);
const mapPoint=(game,x,z,floor)=>({x,z,floor,...(game.dorm?{v2:true}:{})});
const flat=(game,x,z,floor)=>!onStair(mapPoint(game,x,z,floor));
const atTime=(game,w)=>Math.max(0,R.immunity-((game.romanClock||0)-w.created));
export const romanBreakRemaining=(game,w)=>atTime(game,w);
function clearPath(game,a,b,ignore=null){
 const world=ignore==null?game:{...game,romanWalls:(game.romanWalls||[]).filter(w=>w.id!==ignore)};
 const distance=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(distance/.055));
 for(let i=0;i<=n;i++){
  const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
  if(!flat(game,x,z,a.floor)||!realClear(world,x,z,a.floor))return false;
 }
 return !(game.hospital&&hospitalLiftDoorBlocks(game,a,b));
}
function lane(game,w,t){
 const q=wallProjection(w,w.ax,w.az);if(!q)return null;
 const x=w.ax+q.ux*t,z=w.az+q.uz*t;
 const a=mapPoint(game,x+q.nx*R.landing,z+q.nz*R.landing,w.floor),b=mapPoint(game,x-q.nx*R.landing,z-q.nz*R.landing,w.floor);
 return clearPath(game,a,b,w.id)?{a,b}:null;
}
// Cast laterally at the aimed point; scan to the first real obstacle on
// either side, never through a closed door, furniture, stairs or another wall.
export function romanWallPreview(game,p,yaw=p?.yaw){
 if(!romanReady(game,p)||!Number.isFinite(yaw)||!flat(game,p.x,p.z,p.floor))return null;
 const cx=p.x-Math.sin(yaw)*R.offset,cz=p.z-Math.cos(yaw)*R.offset,ux=Math.cos(yaw),uz=-Math.sin(yaw),floor=p.floor;
 const center=mapPoint(game,cx,cz,floor);
 if(!clearPath(game,p,center)||!realClear(game,cx,cz,floor))return null;
 const scan=sign=>{
  let previous=0;
  for(let d=.09;d<=R.maxSide;d+=.09){
   const x=cx+sign*ux*d,z=cz+sign*uz*d;
   if(!flat(game,x,z,floor)||!realClear(game,x,z,floor)){
    let lo=previous,hi=d;for(let k=0;k<6;k++){const mid=(lo+hi)/2,px=cx+sign*ux*mid,pz=cz+sign*uz*mid;if(flat(game,px,pz,floor)&&realClear(game,px,pz,floor))lo=mid;else hi=mid;}
    return lo;
   }
   previous=d;
  }
  return null; // unbounded/too wide open ground is not a corridor
 };
 const left=scan(-1),right=scan(1);
 if(left==null||right==null||left+right<R.minSpan||Math.min(left,right)<.16)return null;
 // The body-expanded map boundary is .23 m from the physical edge, so
 // extend the face .17 m to leave no person-sized gap at the endpoints.
 const w={ax:cx-ux*(left+.17),az:cz-uz*(left+.17),bx:cx+ux*(right+.17),bz:cz+uz*(right+.17),floor};
 const span=left+right+.34;
 let valid=false;for(let t=.4;t<span-.3;t+=.3)if(lane(game,w,t)){valid=true;break;}
 if(!valid)return null;
 return w;
}
export function placeRomanWall(game,p,yaw=p?.yaw){
 const w=romanWallPreview(game,p,yaw);if(!w)return false;
 // Preview never reveals invisible actors. Only the host refuses an
 // occupied placement (including an existing vault's committed route).
 for(const q of [...Object.values(game.players||{}),...hunters(game)]){
  if(!samePhotoDimension(p,q)||q.eliminated||q.escaped||q.hearts===0||q.floor!==w.floor||q.hidden||q.hospitalHide)continue;
  if(wallProjection(w,q.x,q.z).distance<R.body+R.thickness/2+.06)return false;
  if(q.vault)for(let i=0;i<=10;i++){
   const v=q.vault,x=v.fromX+(v.toX-v.fromX)*i/10,z=v.fromZ+(v.toZ-v.fromZ)*i/10;
   if(wallProjection(w,x,z).distance<R.body+R.thickness/2+.06)return false;
  }
 }
 // A new wall cannot seal the only usable vault lane of any older wall.
 const world={...game,romanWalls:[...(game.romanWalls||[]),{...w,id:-1}]};
 for(const old of game.romanWalls||[]){
  if(old.floor!==w.floor)continue;
  const q=wallProjection(old,old.ax,old.az);let open=false;
  for(let t=.4;t<q.length-.3;t+=.3)if(lane(world,old,t)){open=true;break;}
  if(!open)return false;
 }
 game.romanWallSeq=(game.romanWallSeq||0)+1;
 const record={...w,id:game.romanWallSeq,created:game.romanClock||0};
 (game.romanWalls??=[]).push(record);wallOwners.set(record,p);
 p.romanUses=(p.romanUses||0)+1;p.recharge=R.cooldown;
 return true;
}
const actorFree=p=>!!p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&!p.vault&&!p.breakWall&&!p.adrenalinePending&&p.camera==null&&!p.firstAidPose&&!p.questPose&&!p.work&&!p.exitPose&&!p.guardDash&&!p.guardDaze&&(p.job||p.active&&!p.cloaked&&!(p.type==="blackout"&&p.power>0)&&p.hearts!==0&&!p.stun&&!p.delay&&!p.frozen&&!p.attack&&!p.dash&&!p.traceChannel&&!p.traceAiming&&!p.cursedSwapRemaining&&!p.shadowActive&&!p.shadowReform&&!p.listenTime&&!p.wardrobeSearch&&!p.doorPush);
function approach(game,p,w,yaw){
 if(p.floor!==w.floor)return null;
 const q=wallProjection(w,p.x,p.z);
 if(!q||q.distance>R.reach||q.distance<R.thickness/2-EPS)return null;
 const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz),sign=p.job?-1:1;
 if(d>.08&&Number.isFinite(yaw)&&(dx*Math.sin(yaw)*sign+dz*Math.cos(yaw)*sign)/d<.35)return null;
 if(!sight(p,mapPoint(game,q.x,q.z,w.floor),game))return null;
 return q;
}
function vaultRoute(game,p,w,q){
 const side=q.side<0?-1:1;
 for(const shift of [0,.18,-.18,.36,-.36,.56,-.56,.8,-.8]){
  const t=Math.max(.35,Math.min(q.length-.35,q.along+shift)),pair=lane(game,w,t);
  if(!pair)continue;
  const from=side>0?pair.a:pair.b,to=side>0?pair.b:pair.a;
  if(clearPath(game,p,from,w.id)&&clearPath(game,p,to,w.id)&&Math.hypot(p.x-from.x,p.z-from.z)<=1.35)return {from,to};
 }
 return null;
}
export function nearestVault(game,p,yaw=p?.yaw,wallId=null){
 if(!actorFree(p)||game.result)return null;
 const options=[];
 for(const w of game.romanWalls||[]){
  if(wallId!=null&&w.id!==wallId)continue;
  const q=approach(game,p,w,yaw);if(!q)continue;
  const route=vaultRoute(game,p,w,q);if(route)options.push({wall:w,route,d:q.distance});
 }
 return options.sort((a,b)=>a.d-b.d||a.wall.id-b.wall.id)[0]||null;
}
export const romanVaultAction=(game,p,yaw=p?.yaw)=>{const v=nearestVault(game,p,yaw);return v?{kind:"vault",id:v.wall.id,verb:"ข้าม",text:"ข้ามกำแพง"}:null;};
// Shared traversal can later be used by a fixed map obstacle with the
// same endpoint validation. It is not an instantaneous teleport.
export function beginVault(game,p,wallId,yaw=p?.yaw){
 const v=nearestVault(game,p,yaw,wallId);if(!v)return false;
 const {to}=v.route,duration=p.job?R.humanVault:R.hunterVault;
 const facing=p.job?Math.atan2(p.x-to.x,p.z-to.z):Math.atan2(to.x-p.x,to.z-p.z);
 p.vault={wallId:v.wall.id,fromX:p.x,fromZ:p.z,toX:to.x,toZ:to.z,floor:p.floor,duration,remaining:duration,yaw:facing};
 Object.assign(p,{yaw:facing,motion:0,motionX:0,motionZ:0,running:false,crouch:false});return true;
}
export function tickVault(game,p,dt){
 const v=p.vault;if(!v)return false;
 if(p.eliminated||p.downed||p.escaped||p.hearts===0||game.result){delete p.vault;return true;}
 const next=Math.max(0,v.remaining-dt),t=1-next/v.duration;
 const x=v.fromX+(v.toX-v.fromX)*t,z=v.fromZ+(v.toZ-v.fromZ)*t;
 const world={...game,romanWalls:(game.romanWalls||[]).filter(w=>w.id!==v.wallId)};
 if(!flat(game,x,z,v.floor)||!realClear(world,x,z,v.floor)){ // moving furniture/door unexpectedly closes
  // Return to the legal side, never leave an actor stuck inside the wall.
  const options=[[v.fromX,v.fromZ],[v.toX,v.toZ]].filter(([x,z])=>realClear(game,x,z,v.floor));
  if(options.length){const dest=options.sort((a,b)=>Math.hypot(p.x-a[0],p.z-a[1])-Math.hypot(p.x-b[0],p.z-b[1]))[0];Object.assign(p,{x:dest[0],z:dest[1],floor:v.floor});delete p.vault;}
  return true;
 }
 Object.assign(p,{x,z,floor:v.floor,yaw:v.yaw,motion:0,motionX:0,motionZ:0,running:false,crouch:false});
 v.remaining=next;if(next<=EPS){if(!p.job){const wall=(game.romanWalls||[]).find(w=>w.id===v.wallId),owner=wall&&wallOwners.get(wall);if(owner)scoreSkillEpisode(game,owner,"wall:"+v.wallId+":"+Number(!!p.secondary));}delete p.vault;}return true;
}
export function botVault(game,p,input){
 if(!game.romanWalls?.length||!input||Math.hypot(input.forward||0,input.right||0)<.15)return false;
 const yaw=input.yaw,dx=Math.cos(yaw)*(input.right||0)-Math.sin(yaw)*(input.forward||0),dz=-Math.cos(yaw)*(input.forward||0)-Math.sin(yaw)*(input.right||0);
 if(!Number.isFinite(dx)||!Number.isFinite(dz))return false;
 const angle=p.job?Math.atan2(-dx,-dz):Math.atan2(dx,dz);
 const v=nearestVault(game,p,angle);if(!v||v.d>.65)return false;
 return beginVault(game,p,v.wall.id,angle);
}
export function nearestBreak(game,g,yaw=g?.yaw){
 if(!actorFree(g)||g.job||game.result)return null;
 return (game.romanWalls||[]).map(w=>({w,q:approach(game,g,w,yaw)})).filter(({q})=>q).sort((a,b)=>a.q.distance-b.q.distance||a.w.id-b.w.id)[0]?.w??null;
}
export function beginRomanBreak(game,g,id){
 const w=nearestBreak(game,g);if(!w||w.id!==id||atTime(game,w)>EPS)return false;
 if(hunters(game).some(h=>h!==g&&h.breakWall?.id===id))return false;
 g.breakWall={id,remaining:R.breakTime,duration:R.breakTime,yaw:g.yaw};g.motion=0;return true;
}
export function tickRomanBreak(game,g,dt,input){
 const b=g.breakWall;if(!b)return false;
 const w=(game.romanWalls||[]).find(w=>w.id===b.id);
 if(!w||game.result||g.hearts===0||!g.active||g.delay||g.stun||g.frozen||g.transit||g.vault||g.attack||g.dash||g.traceChannel||g.shadowActive||
    !approach(game,g,w,b.yaw)||input&&(Math.hypot(input.forward||0,input.right||0)>.15||input.attack||input.skill||input.perk||input.use)){
  delete g.breakWall;return true;
 }
 g.yaw=b.yaw;g.motion=g.motionX=g.motionZ=0;
 b.remaining=Math.max(0,b.remaining-dt);
 if(b.remaining<=EPS){game.romanWalls=game.romanWalls.filter(v=>v.id!==b.id);delete g.breakWall;}
 return true;
}

export function tickRomanWalls(game,dt){if(game.romanWalls?.length)game.romanClock=(game.romanClock||0)+dt;}
const botAttempt=new WeakMap();
export function botRomanWall(game,p){
 if(!p.bot||!romanReady(game,p))return false;
 const now=game.team?.time||0;if(now<(botAttempt.get(p)||0))return false;
 const g=hunters(game).filter(g=>g.active&&!g.delay&&!g.stun&&!g.frozen&&g.floor===p.floor&&Math.hypot(g.x-p.x,g.z-p.z)>2.5&&Math.hypot(g.x-p.x,g.z-p.z)<5.5&&sight(p,g,game)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 if(!g)return false;
 botAttempt.set(p,now+1);
 const yaw=Math.atan2(p.x-g.x,p.z-g.z);
 return placeRomanWall(game,p,yaw);
}

// Explicit rehearsal reset only; ordinary walls survive even if Roman
// leaves or falls. Removing the actor's test walls keeps reset bounded.
export function resetRomanPracticeWalls(game,p){
 if(!practiceSandbox(game)||p?.job!=="roman")return false;
 if(game.romanWalls)game.romanWalls=game.romanWalls.filter(w=>wallOwners.get(w)!==p);
 p.romanUses=0;return true;
}
