import {nearMissVaultTime} from "./near-miss.js";
import {minorVaultTime,minorBreakTime} from "./minor-perks.js";
import {windowSealed,sealCompletedWindow,tickWindowSeals} from "./window-seal.js";
import {isCloaked,dashProtected} from "./ghost-powers.js";
import {goldProtected} from "./ghost-perks.js";
import {scoreSkillEpisode} from "./score-system.js";
import {survivorLevel} from "./bot-level.js";
import {chaseAt,DROP_SECONDS} from "./chase-plan.js";
import {releasePallet,tickPallets,landPallet,overlapsLane} from "./pallet.js";
import {samePhotoDimension} from "./world-dimension.js";
import {ROMAN_WALL as R,PALLET,palletContact,wallProjection,romanWallBlocked} from "./roman-wall-geometry.js";
import {clear,sight} from "./floor.js";
import {HUMAN_WALK,BASE_SPEED} from "./movement-speeds.js";
import {attackRules} from "./ghost-combat.js";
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
const atTime=(game,w)=>w.pallet?0:Math.max(0,R.immunity-((game.romanClock||0)-w.created));
export const romanBreakRemaining=(game,w)=>atTime(game,w);
function traversalWorld(game,id){
 return {...game,vaultSill:id,romanWalls:(game.romanWalls||[]).filter(w=>w.id!==id)};
}
function clearPath(game,a,b,ignore=null){
 const world=ignore==null?game:traversalWorld(game,ignore);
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
 const offset=w.landing??R.landing;
 const a=mapPoint(game,x+q.nx*offset,z+q.nz*offset,w.floor),b=mapPoint(game,x-q.nx*offset,z-q.nz*offset,w.floor);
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
 if(overlapsLane(game,w))return null;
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
const actorFree=p=>!!p&&p.rescuing==null&&!p.repair&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&!p.vault&&!p.breakWall&&!p.adrenalinePending&&p.camera==null&&!p.firstAidPose&&!p.questPose&&!p.work&&!p.exitPose&&!p.guardDash&&!p.guardDaze&&(p.job||p.active&&!p.cloaked&&!(p.type==="blackout"&&p.power>0)&&p.hearts!==0&&!p.stun&&!p.delay&&!p.frozen&&!p.attack&&!p.dash&&!p.traceChannel&&!p.traceAiming&&!p.cursedSwapRemaining&&!p.shadowActive&&!p.shadowReform&&!p.listenTime&&!p.wardrobeSearch&&!p.doorPush);
function approach(game,p,w,yaw){
 if(p.floor!==w.floor||w.window&&(Math.abs(p.x-w.x)>2||Math.abs(p.z-w.z)>2))return null;
 const q=wallProjection(w,p.x,p.z);
 if(!q||q.distance>R.reach||q.distance<R.thickness/2-EPS)return null;
 const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz),sign=p.job?-1:1;
 if(d>.08&&Number.isFinite(yaw)&&(dx*Math.sin(yaw)*sign+dz*Math.cos(yaw)*sign)/d<.35)return null;
 if(!sight(p,mapPoint(game,q.x,q.z,w.floor),game))return null;
 return q;
}
function vaultRoute(game,p,w,q){
 const side=q.side<0?-1:1;
 for(const shift of w.window?[0]:[0,.18,-.18,.36,-.36,.56,-.56,.8,-.8]){
  const t=w.window?q.length/2:Math.max(.35,Math.min(q.length-.35,q.along+shift)),pair=lane(game,w,t);
  if(!pair)continue;
  const from=side>0?pair.a:pair.b,to=side>0?pair.b:pair.a;
  if(clearPath(game,p,from,w.id)&&clearPath(game,p,to,w.id)&&Math.hypot(p.x-from.x,p.z-from.z)<=1.35)return {from,to};
 }
 return null;
}
export function nearestVault(game,p,yaw=p?.yaw,wallId=null){
 if(!actorFree(p)||game.result)return null;
 const options=[];
 for(const w of [...chaseAt(game,p.floor).windows,...(game.romanWalls||[])]){
  if(wallId!=null&&w.id!==wallId||w.window&&windowSealed(game,w.id))continue;
  if(w.pallet&&!p.job)continue;
  const q=approach(game,p,w,yaw);if(!q)continue;
  const route=vaultRoute(game,p,w,q);if(route)options.push({wall:w,route,d:q.distance});
 }
 return options.sort((a,b)=>a.d-b.d||a.wall.id-b.wall.id)[0]||null;
}
function readyPallet(game,p,yaw){
 if(!p?.job||!actorFree(p)||game.result)return null;
 return chaseAt(game,p.floor).pallets.find(w=>{
  if(game.pallets?.[w.id])return false;
  const q=approach(game,p,w,yaw);
  return q&&q.t>=0&&q.t<=q.length&&Math.abs(q.side)>.35;
 });
}
// Called only with a currently visible pursuer. Drop across their path
// once clear of the hinge, never on the same side or into a teammate.
export function botPalletInput(game,p,g){
 if(!p.bot||p.floor!==g.floor||!samePhotoDimension(p,g)||p.shield||p.repair)return null;
 const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);
 const level=survivorLevel(game);
 if(d>5.4)return null;
 const yaw=Math.atan2(dx,dz),w=readyPallet(game,p,yaw);
 if(!w)return null;
 const a=wallProjection(w,p.x,p.z),b=wallProjection(w,g.x,g.z);
 if(a.side*b.side>=0)return null;
 const crossing=a.t+(b.t-a.t)*a.side/(a.side-b.side);
 if(crossing<0||crossing>a.length)return null;
 // Match the drop to visible motion. Less experienced survivors may
 // use the pallet early to block a route if they have room to escape.
 const time=level.rank>=2?DROP_SECONDS:level.lead*DROP_SECONDS;
 const contact=palletContact(w,g.x+(g.motionX||0)*time,g.z+(g.motionZ||0)*time);
 if(level.rank>=2&&(g.stunRest>0||goldProtected(g)||dashProtected(g)))return null;
 if(!contact&&(level.rank>=2||d<3.2))return null;
 if(level.rank>=2)chaseChoices.set(p,{id:w.id,dropping:true,until:game.team.time+1});
 return {yaw,pitch:0,forward:0,right:0,use:"pallet:"+w.id};
}
// Select a real escape lane rather than merely react when a random route
// crosses a sill. The same actor input, collision and vault timing apply.
const chaseChoices=new WeakMap();
// Keep the operator clear of its own folding deck until the real host
// finishes the animation; re-crossing the same pending board cancels it.
export function botPalletExitInput(game,p,dt=.025){
 const old=chaseChoices.get(p);
 if(!old?.dropping)return null;
 const state=game.pallets?.[old.id],w=chaseAt(game,p.floor).pallets.find(w=>w.id===old.id);
 if(!w||!state?.remaining||!actorFree(p)){chaseChoices.delete(p);return null;}
 const q=wallProjection(w,p.x,p.z);
 const dir=q.side<0?-1:1;
 const at=mapPoint(game,q.x+q.nx*dir*(w.landing+.8),q.z+q.nz*dir*(w.landing+.8),w.floor);
 const d=Math.hypot(at.x-p.x,at.z-p.z),yaw=Math.atan2(p.x-at.x,p.z-at.z);
 return d>.05&&Math.abs(q.side)<w.landing+.8&&clearPath(game,p,at)?
   {yaw,pitch:0,forward:Math.min(1,d/Math.max(.001,dt*HUMAN_WALK)),right:0}:
   {yaw:p.yaw,pitch:0,forward:0,right:0};
}
export function botChaseObstacleInput(game,p,g,dt=.025,recoveryOnly=false){
 const level=survivorLevel(game);
 const protectedTime=recoveryOnly?Math.max(p.shield||0,g?.stun||0):0;
 // Only use the added opportunity when the visible hunter is stunned or
 // the survivor's own shield truly covers the lane. Never assume a beam
 // will keep holding after we move, and never bypass a vault hit.
 if(!p.bot||level.rank<1||!actorFree(p)||!g?.active||g.delay||g.dash||g.shadowActive||g.shadowRush||
    isCloaked(g)||p.floor!==g.floor||!samePhotoDimension(p,g)||!sight(p,g,game))return null;
 if(recoveryOnly){if(level.rank<2||protectedTime<.6||g.frozen&&!g.stun&&!p.shield)return null;}
 else if(p.shield||g.stun||g.frozen||g.attack&&g.attack.phase!=="recovery")return null;
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const recovery=g.attack?.phase==="recovery"?g.attack.remaining:0;
 // Lower levels notice obvious nearby openings; advanced bots plan ahead.
 // A close pursuer is safe only when its visible attack recovery buys time.
 if(gap(p,g)>(recoveryOnly?6.2:level.rank===3?7.5:level.rank===2?6:4.8)||gap(p,g)<(recoveryOnly?1.6:level.rank===3&&recovery>.7?2.4:3.4))return null;
 if(level.rank===1&&recovery<.9)return null;
 const old=chaseChoices.get(p);
 const now=game.team.time;
 const points=chaseAt(game,p.floor);
 let best=null;
 for(const w of [...points.windows.filter(w=>!windowSealed(game,w.id)),...(recoveryOnly?[]:points.pallets.filter(w=>!game.pallets?.[w.id]))]){
  const q=wallProjection(w,p.x,p.z),h=wallProjection(w,g.x,g.z);
  if(q.distance>(recoveryOnly?(level.rank===3?3.1:2.4):level.rank===3?2.4:level.rank===2?1.65:.75)||!sight(p,mapPoint(game,w.x,w.z,w.floor),game))continue;
  // Pallet baiting is an advanced route choice, lower bots can still
  // drop a nearby board through their ordinary visible pursuit logic.
  if(w.pallet&&level.rank<3)continue;
  const pair=lane(game,w,q.length/2);
  if(!pair)continue;
  const same=q.side*h.side>0;
  const from=q.side>0?pair.a:pair.b,to=q.side>0?pair.b:pair.a;
  const approachDist=gap(p,from);
  // A previously selected stowed board can now separate us from pursuit.
  if(w.pallet&&!same&&old?.id===w.id&&old.until>=now){
   const yaw=Math.atan2(p.x-g.x,p.z-g.z);
   const cross=q.t+(h.t-q.t)*q.side/(q.side-h.side);
   if(cross>=0&&cross<=q.length&&readyPallet(game,p,yaw)?.id===w.id&&gap(p,g)>3.4){
    // A visibly approaching hunter can reach the board after the real
    // 450 ms animation. Wait briefly for that contact instead of wasting
    // the stun; retreat or block immediately when waiting would be unsafe.
    const closing=-(h.side)*(g.motionX*h.nx+g.motionZ*h.nz)>0;
    const imminentlyHits=palletContact(w,g.x+(g.motionX||0)*DROP_SECONDS,g.z+(g.motionZ||0)*DROP_SECONDS);
    const safeWait=gap(p,g)>attackRules(g).reach+1.5&&closing&&!imminentlyHits&&
      Math.abs(h.side)<4.2&&!goldProtected(g)&&!g.stunRest&&!dashProtected(g);
    if(safeWait&&now<(old.waitUntil??now+.35)){
     chaseChoices.set(p,{...old,waitUntil:old.waitUntil??now+.35,until:now+.5});
     return {yaw,pitch:0,forward:0,right:0};
    }
    chaseChoices.set(p,{id:w.id,dropping:true,until:now+1});
    return {yaw,pitch:0,forward:0,right:0,use:"pallet:"+w.id};
   }
   if(gap(p,from)>.06&&clearPath(game,p,from)){
    const yaw=Math.atan2(p.x-from.x,p.z-from.z);
    return {yaw,pitch:0,forward:Math.min(1,gap(p,from)/(dt*HUMAN_WALK)),right:0,routeGoal:from};
   }
  }
  if(!same||approachDist>(recoveryOnly?2.8:2.4)||!clearPath(game,p,from))continue;
  // Worst-case straight-line arrival gives the hunter the benefit of
  // perfect pursuit. No vault if the actual lead cannot cover the crossing.
  const crossTime=w.pallet?gap(from,to)/HUMAN_WALK:nearMissVaultTime(game,p,w,minorVaultTime(p,w,R.humanVault));
  const r=attackRules(g),recovery=g.attack?.phase==="recovery"?g.attack.remaining:0;
  const arrival=recovery+Math.max(0,gap(g,from)-r.reach)/(BASE_SPEED*1.3)+r.windup;
  const needed=approachDist/HUMAN_WALK+crossTime;
  if(recoveryOnly&&protectedTime<needed+.2)continue;
  const margin=Math.max(arrival,protectedTime)-needed;
  if(margin<(level.rank===3?.18:level.rank===2?.55:.85)||gap(g,to)<gap(p,g)-.25)continue;
  if(w.pallet){
   const b=wallProjection(w,to.x,to.z);
   const cross=b.t+(h.t-b.t)*b.side/(b.side-h.side);
   if(cross<.08||cross>q.length-.08||!clearPath(game,from,to))continue;
  }
  // Only public, currently visible second-hunter positions can veto a lane.
  if(hunters(game).some(h2=>h2!==g&&h2.active&&!h2.delay&&!h2.stun&&!h2.frozen&&!isCloaked(h2)&&samePhotoDimension(p,h2)&&h2.floor===p.floor&&gap(p,h2)<7.5&&sight(p,h2,game)&&gap(to,h2)<3.5))continue;
  const value=margin-approachDist*.12+(old?.id===w.id&&old.until>=now ? .08 : 0);
  if(!best||value>best.value)best={w,from,to,approachDist,value};
 }
 if(!best)return null;
 const {w,from,to,approachDist}=best;
 chaseChoices.set(p,{id:w.id,until:now+1.6});
 const toward=w.pallet?to:approachDist>.22?from:to;
 const yaw=Math.atan2(p.x-toward.x,p.z-toward.z);
 if(!w.pallet&&nearestVault(game,p,yaw,w.id)&&approachDist<=.35)
  return {yaw,pitch:0,forward:0,right:0,use:"vault:"+w.id};
 // Stowed boards are traversable. Move via the centre line if needed.
 const goal=w.pallet&&approachDist>.22&&!clearPath(game,p,to)?from:toward;
 const distance=gap(p,goal);
 if(distance<.03)return null;
 return {yaw:Math.atan2(p.x-goal.x,p.z-goal.z),pitch:0,forward:Math.min(1,distance/Math.max(.001,dt*HUMAN_WALK)),right:0,routeGoal:to};
}
export function dropPallet(game,p,id,yaw=p?.yaw){
 const w=readyPallet(game,p,yaw);
 return !!w&&w.id===id&&releasePallet(game,w,p,clearPath);
}
export function romanVaultAction(game,p,yaw=p?.yaw){
 const v=nearestVault(game,p,yaw);
 if(v){
  const w=v.wall;
  return {kind:"vault",id:w.id,verb:w.window?"ปีน":"ข้าม",
    text:w.window?"ปีนช่อง "+w.code:w.pallet?"ปีนข้ามไม้ "+w.code:"ข้ามกำแพง"};
 }
 const w=readyPallet(game,p,yaw);
 if(w)return {kind:"pallet",id:w.id,verb:"พับไม้",text:"พับไม้ "+w.code};
 if(actorFree(p)){
  const sealed=chaseAt(game,p.floor).windows.find(w=>windowSealed(game,w.id)&&approach(game,p,w,yaw));
  if(sealed)return {kind:"locked",id:sealed.id,verb:"ปิดช่อง",text:"ช่อง "+sealed.code+" ถูกผนึกอีก "+Math.ceil(game.windowSeals[sealed.id].remaining)+" วิ"};
 }
 return null;
}
export function beginVault(game,p,wallId,yaw=p?.yaw){
 const v=nearestVault(game,p,yaw,wallId);if(!v)return false;
 const {to}=v.route,duration=nearMissVaultTime(game,p,v.wall,minorVaultTime(p,v.wall,p.job?R.humanVault:R.hunterVault),true);
 const q=wallProjection(v.wall,p.x,p.z),start=Math.abs(q.side);
 const crest=start/(start+(v.wall.landing??R.landing));
 const facing=p.job?Math.atan2(p.x-to.x,p.z-to.z):Math.atan2(to.x-p.x,to.z-p.z);
 // The renderer needs the actual rail height and orientation, including
 // diagonal approaches. Keep them with the route even if the wall vanishes.
 const side=q.side<0?1:-1;
 const edge=Math.atan2(q.nx*side,q.nz*side)-facing-(p.job?Math.PI:0);
 p.vault={wallId:v.wall.id,crest,sill:v.wall.sill??R.height,edge,fromX:p.x,fromZ:p.z,toX:to.x,toZ:to.z,floor:p.floor,duration,remaining:duration,yaw:facing};
 Object.assign(p,{yaw:facing,motion:0,motionX:0,motionZ:0,running:false,crouch:false});return true;
}
// A shock cancels movement at contact. Pick the nearest already validated
// endpoint if the actor is over a solid sill; never leave a downed body in it.
export function abortVaultForImpact(game,p){
 const v=p.vault;if(!v)return false;
 if(!realClear(game,p.x,p.z,p.floor)){
  const options=[[v.fromX,v.fromZ],[v.toX,v.toZ]].filter(([x,z])=>realClear(game,x,z,v.floor));
  if(!options.length)return false;
  const [x,z]=options.sort((a,b)=>Math.hypot(p.x-a[0],p.z-a[1])-Math.hypot(p.x-b[0],p.z-b[1]))[0];
  Object.assign(p,{x,z,floor:v.floor});
 }
 delete p.vault;return true;
}
export function tickVault(game,p,dt){
 const v=p.vault;if(!v)return false;
 if(p.eliminated||p.downed||p.escaped||p.hearts===0||game.result){delete p.vault;return true;}
 const next=Math.max(0,v.remaining-dt),t=1-next/v.duration;
 const x=v.fromX+(v.toX-v.fromX)*t,z=v.fromZ+(v.toZ-v.fromZ)*t;
 const world=traversalWorld(game,v.wallId);
 if(!flat(game,x,z,v.floor)||!realClear(world,x,z,v.floor)){ // moving furniture/door unexpectedly closes
  // Return to the legal side, never leave an actor stuck inside the wall.
  const options=[[v.fromX,v.fromZ],[v.toX,v.toZ]].filter(([x,z])=>realClear(game,x,z,v.floor));
  if(options.length){const dest=options.sort((a,b)=>Math.hypot(p.x-a[0],p.z-a[1])-Math.hypot(p.x-b[0],p.z-b[1]))[0];Object.assign(p,{x:dest[0],z:dest[1],floor:v.floor});delete p.vault;}
  return true;
 }
 Object.assign(p,{x,z,floor:v.floor,yaw:v.yaw,motion:0,motionX:0,motionZ:0,running:false,crouch:false});
 v.remaining=next;if(next<=EPS){if(!p.job){const wall=(game.romanWalls||[]).find(w=>w.id===v.wallId),owner=wall&&wallOwners.get(wall);if(owner)scoreSkillEpisode(game,owner,"wall:"+v.wallId+":"+Number(!!p.secondary));sealCompletedWindow(game,p,v.wallId);}delete p.vault;}return true;
}
export function botVault(game,p,input){
 if(!input||Math.hypot(input.forward||0,input.right||0)<.15)return false;
 const yaw=input.yaw,dx=Math.cos(yaw)*(input.right||0)-Math.sin(yaw)*(input.forward||0),dz=-Math.cos(yaw)*(input.forward||0)-Math.sin(yaw)*(input.right||0);
 if(!Number.isFinite(dx)||!Number.isFinite(dz))return false;
 const angle=p.job?Math.atan2(-dx,-dz):Math.atan2(dx,dz);
 if(!p.job&&game.romanWalls?.length){
  const w=nearestBreak(game,p,angle);
  if(w?.pallet&&wallProjection(w,p.x,p.z).distance<PALLET.depth/2+R.body+.12){
   p.yaw=angle;
   return beginRomanBreak(game,p,w.id);
  }
 }
 const v=nearestVault(game,p,angle);
 if(!v||v.d>(v.wall.pallet?PALLET.depth/2+R.body+.12:.65))return false;
 // A routed exhibition bot may pass close to a sill while lining up
 // with a grid point. Vault only if the landing advances its real goal.
 if(input.routeGoal){
   const goal=input.routeGoal,to=v.route.to,step=input.routeStep;
   const here=wallProjection(v.wall,p.x,p.z),next=step&&step.floor===p.floor?wallProjection(v.wall,step.x,step.z):null;
   // A grid turn on the current side of a dropped pallet is not intent
   // to cross it. Prevent repeated auto-vaulting back and forth near a grid
   // point. Explicit chase/vault actions and human input remain unchanged.
   if(next&&Math.abs(next.side)>.08&&here.side*next.side>0)return false;
   if(v.wall.window&&goal.floor!==p.floor)return false;
   // When there is no actual waypoint proving a crossing, the landing
   // must advance the same-floor destination, not send the bot backwards.
   if(goal.floor===p.floor&&(!next||Math.abs(next.side)<=.08||here.side*next.side>=0)&&
      Math.hypot(to.x-goal.x,to.z-goal.z)+.4>=Math.hypot(p.x-goal.x,p.z-goal.z))return false;
 }
 // Passing a jamb on a diagonal is not a request to cross it.
 if(v.wall.window&&Math.abs(v.wall.axis==="x"?dz:dx)<.76*Math.hypot(dx,dz))return false;
 return beginVault(game,p,v.wall.id,angle);
}
export function nearestBreak(game,g,yaw=g?.yaw){
 if(!actorFree(g)||g.job||game.result)return null;
 return (game.romanWalls||[]).map(w=>({w,q:approach(game,g,w,yaw)})).filter(({q})=>q).sort((a,b)=>a.q.distance-b.q.distance||a.w.id-b.w.id)[0]?.w??null;
}
// Break only a real, settled pallet which crosses the path toward
// a survivor already seen by the caller. No extra reach or hidden data.
export function botBreakVisiblePallet(game,g,visible){
 if(!actorFree(g)||g.job||game.result)return false;
 const options=[];
 for(const w of game.romanWalls||[]){
  if(!w.pallet||w.floor!==g.floor||romanBreakRemaining(game,w)>EPS)continue;
  const q=wallProjection(w,g.x,g.z);if(!q||q.distance>R.reach)continue;
  const crossed=visible.some(p=>{
   if(!p||p.floor!==w.floor||!samePhotoDimension(g,p)||p.eliminated||p.escaped||p.hidden||p.downed||p.vault?.wallId===w.id)return false;
   const b=wallProjection(w,p.x,p.z);
   if(!b||q.side*b.side>=0||Math.abs(q.side-b.side)<EPS)return false;
   const t=q.t+(b.t-q.t)*q.side/(q.side-b.side);
   return t>=-EPS&&t<=q.length+EPS;
  });
  if(crossed)options.push({w,q,yaw:Math.atan2(q.x-g.x,q.z-g.z)});
 }
 options.sort((a,b)=>a.q.distance-b.q.distance||a.w.id-b.w.id);
 for(const {w,yaw} of options){
  if(nearestBreak(game,g,yaw)?.id!==w.id)continue;
  const old=g.yaw;g.yaw=yaw;
  if(beginRomanBreak(game,g,w.id))return {breaking:true};
  g.yaw=old;
 }
 // A pallet corner can make its nearest endpoint not a legal
 // interaction even while the survivor across it is visible. Walk
 // to an ordinary legal position along the same face, then use the
 // same real break interaction on a subsequent tick.
 for(const {w,q} of options){
   const sign=Math.sign(q.side),candidates=[];
   for(const t of [.35,q.length/2,q.length-.35])for(const offset of [.78,.9,1.05]){
     const at=mapPoint(game,w.ax+q.ux*t+q.nx*sign*offset,w.az+q.uz*t+q.nz*sign*offset,w.floor);
     if(Math.hypot(g.x-at.x,g.z-at.z)<.08||!clearPath(game,g,at))continue;
     const b=wallProjection(w,at.x,at.z),bearing=Math.atan2(b.x-at.x,b.z-at.z);
     if(!approach(game,{...g,...at},w,bearing))continue;
     candidates.push(at);
   }
   candidates.sort((a,b)=>Math.hypot(g.x-a.x,g.z-a.z)-Math.hypot(g.x-b.x,g.z-b.z));
   if(candidates.length)return {approach:candidates[0]};
 }
 return false;
}
// If the next actual navigation leg is obstructed by a nearby Roman wall,
// turn to its visible face and use the unchanged break action. The route
// probe is local, not knowledge of a hidden opponent or collision bypass.
export function botBreakObstructingRomanWall(game,g,walk){return !!botBreakObstructingWall(game,g,walk,false);}
export function botBreakObstructingPallet(game,g,walk){return botBreakObstructingWall(game,g,walk,true);}
function botBreakObstructingWall(game,g,walk,pallet){
 if(!actorFree(g)||g.job||g.slot!==null||game.result||!walk?.routeStep||walk.routeStep.floor!==g.floor||!(walk.forward>0))return false;
 const step=walk.routeStep,d=Math.hypot(step.x-g.x,step.z-g.z);
 if(d<.025)return false;
 const distance=Math.min(d,.65),n=Math.ceil(distance/.055);
 const candidates=[],blockedPallets=[];
 for(const w of game.romanWalls||[]){
   if(!!w.pallet!==pallet||w.floor!==g.floor||romanBreakRemaining(game,w)>EPS)continue;
   const q=wallProjection(w,g.x,g.z);if(!q||q.distance>R.reach)continue;
   let blocked=false;
   for(let i=1;i<=n;i++){
     const f=distance*i/(n*d),x=g.x+(step.x-g.x)*f,z=g.z+(step.z-g.z)*f;
     if(romanWallBlocked({romanWalls:[w]},x,z,g.floor,R.body)){blocked=true;break;}
   }
   if(!blocked)continue;
   const yaw=Math.atan2(q.x-g.x,q.z-g.z);
   if(nearestBreak(game,g,yaw)?.id===w.id)candidates.push({w,q,yaw});
   else if(pallet)blockedPallets.push({w,q});
 }
 candidates.sort((a,b)=>a.q.distance-b.q.distance);
 for(const {w,yaw} of candidates){
  const old=g.yaw;g.yaw=yaw;
  if(beginRomanBreak(game,g,w.id))return {breaking:true};
  g.yaw=old;
 }
 // At a jamb the closest endpoint can be hidden by the actual shell.
 // Walk only toward a nearby reachable face where the legal break
 // interaction would be visible/reachable, without peeking at actors.
 for(const {w,q} of blockedPallets){
   const sign=Math.sign(q.side),faces=[];
   for(const t of [.35,q.length/2,q.length-.35])for(const offset of [.78,.9,1.05]){
     const at=mapPoint(game,w.ax+q.ux*t+q.nx*sign*offset,w.az+q.uz*t+q.nz*sign*offset,w.floor);
     if(Math.hypot(g.x-at.x,g.z-at.z)<.08||!clearPath(game,g,at))continue;
     const b=wallProjection(w,at.x,at.z),bearing=Math.atan2(b.x-at.x,b.z-at.z);
     if(!approach(game,{...g,...at},w,bearing))continue;
     faces.push(at);
   }
   faces.sort((a,b)=>Math.hypot(g.x-a.x,g.z-a.z)-Math.hypot(g.x-b.x,g.z-b.z));
   if(faces.length)return {approach:faces[0],id:w.id};
 }
 return false;
}
export function beginRomanBreak(game,g,id){
 const w=nearestBreak(game,g);if(!w||w.id!==id||atTime(game,w)>EPS)return false;
 if(hunters(game).some(h=>h!==g&&samePhotoDimension(g,h)&&h.breakWall?.id===id))return false;
 const q=wallProjection(w,g.x,g.z);
 const duration=minorBreakTime(g,R.breakTime);
 g.breakWall={id,remaining:duration,duration,yaw:g.yaw,
  bearing:Math.atan2(q.x-g.x,q.z-g.z),reach:q.distance};
 g.motion=0;return true;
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
 if(b.remaining<=EPS){game.romanWalls=game.romanWalls.filter(v=>v.id!==b.id);if(w.pallet)game.pallets[w.id]={broken:true};delete g.breakWall;}
 return true;
}

export function settlePallets(game,due){
 if(due)for(const id of due)landPallet(game,id,clearPath);
}
export function tickRomanWalls(game,dt,defer=false){
 tickWindowSeals(game,dt);
 const due=tickPallets(game,dt);
 if(!defer)settlePallets(game,due);
 if(game.romanWalls?.length)game.romanClock=(game.romanClock||0)+dt;
 return due;
}
const botAttempt=new WeakMap();
export function botRomanWall(game,p){
 if(!p.bot||!romanReady(game,p))return false;
 const now=game.team?.time||0;if(now<(botAttempt.get(p)||0))return false;
 const g=hunters(game).filter(g=>g.active&&!g.delay&&!g.stun&&!g.frozen&&!isCloaked(g)&&g.floor===p.floor&&Math.hypot(g.x-p.x,g.z-p.z)>2.5&&Math.hypot(g.x-p.x,g.z-p.z)<5.5&&sight(p,g,game)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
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
