// Host-only photo-world clock, frozen shutter poses and lifecycle. Never
// serialize the WeakMap; clients receive only their projected entities.
import {hunterLevel,survivorLevel} from "./bot-level.js";
import {isCloaked} from "./ghost-powers.js";
import {HUMAN_WALK} from "./movement-speeds.js";
import {photoStride} from "./survivors/stride.js";
import {publicInjuryStatus} from "./rescue.js";
import {questMarkers} from "./quest-completion.js";
import {height} from './stairs.js';
import {clear,sight,distance} from './floor.js';
import {cctvUnlocked} from './power.js';
import {photoDimension,samePhotoDimension,setDimensionMap,withMapDimension,mapDimension} from './world-dimension.js';
export {photoDimension,samePhotoDimension} from './world-dimension.js';
export const OSMAN=Object.freeze({openingDelay:10,capture:1.5,lifetime:60,collapse:5,cooldown:90,echoHearts:2,echoDamage:1,protect:3,recover:1.5,portalLock:1.1,controlOffset:.95,controlReach:1.45,echoReach:1.45,portalOffset:1.2,portalHalfWidth:.72});
const states=new WeakMap();
const clone=v=>v===undefined?undefined:structuredClone(v);
const finite=Number.isFinite;
const actors=g=>[g.ghost,g.partner,...Object.values(g.players||{})].filter(Boolean);
const standing=p=>!!p&&!p.eliminated&&!p.escaped&&!p.downed&&p.hearts!==0&&!p.transit&&!p.hidden;
const distance2=(a,b)=>a.floor===b.floor?Math.hypot(a.x-b.x,a.z-b.z):Infinity;
const point=p=>({x:p.x,z:p.z,floor:p.floor,...(p.v2?{v2:true}:{})});
const pose=p=>({x:p.x,z:p.z,floor:p.floor,y:height(p),yaw:p.yaw||0,pitch:p.pitch||0,
  job:p.job, v2:!!p.v2, motion:p.motion||0,motionX:p.motionX||0,motionZ:p.motionZ||0,
  running:!!p.running,crouch:!!p.crouch,hidden:!!p.hidden,downed:!!p.downed,light:!!p.light,power:p.power||0,
  animation:clone(p.animation),questPose:clone(p.questPose),firstAidPose:clone(p.firstAidPose),
  transit:!!p.transit,repair:!!p.repair,work:!!p.work,rescuing:p.rescuing!=null,holding:p.items?.map(i=>String(i.type))||[],lives:p.lives,
  camera:p.camera==null?null:p.camera,photoPosePhase:p.photoPosePhase,photoPoseTime:p.photoPoseTime,photoAiming:!!p.photoAiming,guardDaze:p.guardDaze||0,taskLinkShock:p.taskLinkShock||0,vault:clone(p.vault),hospitalHide:clone(p.hospitalHide)});
const worldFields=['map','stage','roomDoor','roomDoors','roomLights','dorm','hospital','romanWalls','pallets','windowSeals','romanClock','romanWallSeq','wardrobeOpened','drops','exitOpenings','installed','power','investigation','storage','storages','drawers','lowerDrawers','cupboards','storageMoves','files','markedFiles','fileWardTaken','sent','fuses','noteRooms','keyRoom','wardRoom','notes','evidenceRooms','found','water','order','rung','mistakes','wardTaken','photoCameras','questEnabled'];
function sceneSnapshot(game){return Object.fromEntries(worldFields.filter(k=>Object.hasOwn(game,k)).map(k=>[k,clone(game[k])]));}
export function initOsmanWorld(game,cameras=[],{openingDelay=0}={}){
  const owner=[game.ghost,game.partner].find(p=>p?.type==='osman');
  if(!owner)return null;
  const state={owner,cameras:cameras.map(c=>({...c})),clock:0,seq:0,initialReadyAt:openingDelay,cooldownUntil:openingDelay,world:null,channel:null};
  states.set(game,state);owner.recharge=openingDelay;game.photoCameras=state.cameras;for(const p of actors(game)){p.worldId=0;if(!p.type){p.photoPoseTime=0;p.photoPosePhase=0;}}return state;
}
export const osmanState=game=>states.get(game)||null;
export function removeOsmanWorld(game){
 const s=states.get(game);if(!s)return;
 cancelOsmanCapture(game);if(s.world)closeOsmanWorld(game);
 states.delete(game);delete game.photoCameras;
 for(const p of actors(game))delete p.worldId;
}
export function resetOsmanCooldown(game,owner){
 const s=states.get(game);if(!s||s.owner!==owner)return;
 cancelOsmanCapture(game);if(s.world)closeOsmanWorld(game);
 s.initialReadyAt=0;s.cooldownUntil=s.clock;owner.recharge=0;owner.osmanExitRecovery=0;delete owner.osmanReturnCard;owner.osmanRecoverUntil=s.clock;
}

const cameraAxes=c=>({fx:Math.sin(c.yaw||0),fz:Math.cos(c.yaw||0)});
export function cameraControl(c){const {fx,fz}=cameraAxes(c);return {...c,x:c.x-fx*OSMAN.controlOffset,z:c.z-fz*OSMAN.controlOffset};}
export function cameraPortal(c){const {fx,fz}=cameraAxes(c);return {...c,x:c.x+fx*OSMAN.portalOffset,z:c.z+fz*OSMAN.portalOffset};}
// Press anywhere around the camera. A valid request and an actual shutter
// are separate states. Only the host keeps the waypoints or chooses a path.
const captureUnlocked=(s,hunter)=>!hunter.skillLock||s.initialReadyAt>0&&!hunter.respawnSeq&&s.clock+1e-9>=s.initialReadyAt;
export function osmanCaptureReady(game,hunter,cameraId){
  const s=states.get(game),c=s?.cameras.find(c=>c.id===cameraId);
  return !!(s&&s.owner===hunter&&c&&standing(hunter)&&hunter.active&&
    captureUnlocked(s,hunter)&&
    !hunter.delay&&!hunter.stun&&!hunter.frozen&&!hunter.attack&&!hunter.vault&&!hunter.breakWall&&
    !hunter.traceAiming&&!hunter.traceChannel&&!hunter.wardrobeSearch&&!hunter.doorPush&&!hunter.listenTime&&
    !photoDimension(hunter)&&!s.world&&!s.channel&&s.clock+1e-9>=s.cooldownUntil&&
    distance2(hunter,c)<=OSMAN.controlReach&&sight(hunter,c,game));
}
const atPad=(h,c)=>distance2(h,cameraControl(c))<.018;
function cameraPath(game,h,c){
  const pad=cameraControl(c);
  function pass(a,b){
    const steps=Math.max(1,Math.ceil(distance2(a,b)/.045));
    for(let i=1;i<=steps;i++){
      if(!canStand(game,{floor:c.floor,x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps}))return false;
    }
    return true;
  }
  if(pass(h,pad))return [pad];
  // The tripod and actor radii together occupy .65 m. Test both arcs
  // against the map, including the narrow wall side of a corridor.
  const start=Math.atan2(h.x-c.x,h.z-c.z),delta=c.yaw+Math.PI-start;
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  for(const angle of [turn,turn-Math.sign(turn)*2*Math.PI]){
    for(const radius of [.78,.71,.95,1.15]){
      const path=[],n=Math.max(1,Math.ceil(Math.abs(angle)/(Math.PI/8)));
      let last=h;
      for(let i=0;i<=n;i++){
        const a=start+angle*i/n;
        const next={floor:c.floor,x:c.x+radius*Math.sin(a),z:c.z+radius*Math.cos(a)};
        if(!pass(last,next))break;
        last=next;path.push(next);
        if(pass(last,pad))return [...path,pad];
      }
    }
  }
  return null;
}
function startShutter(s,c){
  const g=s.owner;
  g.yaw=c.yaw;g.pitch=-.16;
  s.channel.route=null;
  s.channel.remaining=OSMAN.capture;
  g.osmanPhoto={remaining:OSMAN.capture,duration:OSMAN.capture};
}
export function beginOsmanCapture(game,hunter,cameraId,held=false){
  if(!osmanCaptureReady(game,hunter,cameraId))return false;
  const s=states.get(game),c=s.cameras.find(c=>c.id===cameraId);
  const route=cameraPath(game,hunter,c);
  if(!route)return false;
  hunter.crouch=false;
  s.channel={cameraId,route,held};
  if(atPad(hunter,c))startShutter(s,c);
  else hunter.osmanPhoto={approaching:true};
  return true;
}
export function walkToOsmanCamera(game,dt,moving,walk){
  const s=states.get(game);if(!s?.channel)return;
  const {channel:ch,owner:g}=s;
  // A held joystick on activation is fine. A new movement cancels.
  if(!moving)ch.held=false;
  if(moving&&!ch.held)return cancelOsmanCapture(game);
  if(!ch.route)return;
  const c=s.cameras.find(c=>c.id===ch.cameraId);
  if(!c||g.floor!==c.floor)return cancelOsmanCapture(game);
  while(ch.route.length&&distance2(g,ch.route[0])<.018)ch.route.shift();
  const next=ch.route[0];
  const yaw=next?Math.atan2(next.x-g.x,next.z-g.z):c.yaw;
  const diff=Math.atan2(Math.sin(yaw-g.yaw),Math.cos(yaw-g.yaw));
  g.yaw+=Math.sign(diff)*Math.min(Math.abs(diff),dt*8);
  g.pitch=-.16;
  if(!next||Math.abs(diff)>1.35)return;
  const before=distance2(g,next);
  walk(yaw,before);
  // A moving door or newly placed wall may invalidate the route.
  if(distance2(g,next)>=before-1e-8)cancelOsmanCapture(game);
}
export function cancelOsmanCapture(game){const s=states.get(game);if(!s?.channel)return false;s.channel=null;delete s.owner.osmanPhoto;return true;}
function openWorld(game,s){
  const channel=s.channel;if(!channel||s.world)return false;
  const c=s.cameras.find(c=>c.id===channel.cameraId);if(!c)return false;
  // The user chose a true still photograph: capture each live survivor
  // exactly at the completed shutter, not ten seconds in the past or future.
  const id=++s.seq,echoes=new Map();
  for(const [slot,target] of Object.entries(game.players||{})){
    if(target.eliminated||target.escaped||photoDimension(target)!==0||![target.x,target.z].every(finite))continue;
    // A shutter records the real heart count and the downed pose.
    // A survivor already down at capture has no newly inflicted photo
    // penalty; their photographed bleed clock is frozen for the lifetime.
    const hearts=Math.max(0,Math.min(OSMAN.echoHearts,target.lives??OSMAN.echoHearts));
    const downed=!!target.downed;
    const downRemaining=Number.isFinite(target.downed?.remaining)?Math.max(0,target.downed.remaining):null;
    echoes.set(slot,{id:`@osman:${id}:${slot}`,slot,pose:pose(target),hearts,downed,downRemaining,
      damageCharged:downed,downAt:downed?s.clock:null});
  }
  const snapshot=sceneSnapshot(game);s.world={id,cameraId:c.id,opened:s.clock,expires:s.clock+OSMAN.lifetime,snapshot,echoes,lastCenter:cameraPortal(c),protect:new Map(),portalLocks:new WeakMap()};setDimensionMap(game,id,snapshot);
  cancelOsmanCapture(game);s.owner.osmanCaptureSeq=(s.owner.osmanCaptureSeq||0)+1;return true;
}
// A single authoritative clock; callers split at these boundaries before
// simulation. Snapshot is captured when photographing finishes, not entry.
// Reuse the same authored geometry and host actor records but scope all
// mutable map tables to the photo snapshot during a photo actor's tick.
// No game clock, roster, real inventory, health, or team object is swapped.
function mapRefs(game){return Object.fromEntries(worldFields.filter(k=>Object.hasOwn(game,k)).map(k=>[k,game[k]]));}
function setMapRefs(game,refs){for(const k of worldFields){if(Object.hasOwn(refs,k))game[k]=refs[k];else delete game[k];}}
export function withOsmanMap(game,actorOrId,fn){
  const id=typeof actorOrId==='number'?actorOrId:photoDimension(actorOrId),s=states.get(game),w=s?.world;
  if(!id||!w||id!==w.id||mapDimension(game)===id)return fn();
  s.realDuringScope=mapRefs(game);
  setMapRefs(game,w.snapshot);
  try{return withMapDimension(game,id,fn);}
  finally{Object.assign(w.snapshot,mapRefs(game));for(const k of worldFields)if(!Object.hasOwn(game,k))delete w.snapshot[k];setMapRefs(game,s.realDuringScope);delete s.realDuringScope;}
}
// A real player's persistent inventory is not a duplicate photo-map object.
// While a photo actor is being stepped, temporarily restore the real map
// for irreversible real-world effects such as death/disconnect item drops.
export function withRealOsmanMap(game,fn){
  const s=states.get(game);if(!s?.realDuringScope)return fn();
  const photo=mapRefs(game);setMapRefs(game,s.realDuringScope);
  try{return withMapDimension(game,0,fn);}
  finally{s.realDuringScope=mapRefs(game);setMapRefs(game,photo);}
}
export function osmanBoundary(game){
  const s=states.get(game);if(!s)return Infinity;
  return Math.min(...[s.channel?.remaining,s.world&&s.world.expires-s.clock,s.cooldownUntil-s.clock].filter(t=>Number.isFinite(t)&&t>1e-9));
}
const canStand=(game,p)=>clear(p.x,p.z,p.floor,game.stage!=='search',cctvUnlocked(game),game);
export function nearestPhotoReturn(game,p,valid=canStand){
  const origin=point(p);if(valid(game,origin))return origin;
  // Ordered by radial distance, bounded grid then authored/legal fallback.
  // The search is on the same floor only; it never silently returns to a camera.
  for(let r=.1;r<=15.0001;r+=.1){const n=Math.max(12,Math.ceil(2*Math.PI*r/.12));for(let i=0;i<n;i++){
    const angle=2*Math.PI*i/n,at={...origin,x:origin.x+r*Math.cos(angle),z:origin.z+r*Math.sin(angle)};
    if(valid(game,at))return at;
  }}
  // Extreme obstruction fallback: each playable floor has authored,
  // clearance-checked camera pads. Use a same-floor legal pad only after
  // exhausting the surrounding room; never move a healthy actor there.
  const anchors=(game?.photoCameras||[]).filter(c=>c.floor===origin.floor)
    .flatMap(c=>[cameraControl(c),cameraPortal(c)]).sort((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)-Math.hypot(b.x-origin.x,b.z-origin.z));
  for(const q of anchors)if(valid(game,q))return point(q);
  return null;
}
export function returnOsmanActor(game,p,{valid=canStand,onExit=()=>{}}={}){
  const w=states.get(game)?.world;if(!w||photoDimension(p)!==w.id)return false;
  return withRealOsmanMap(game,()=>{
    const from=p.hospitalHide?.exit||p.transit?.origin||p;
    const at=nearestPhotoReturn(game,{...p,...from},valid);if(!at)return false;
    Object.assign(p,at,{worldId:0,hidden:0,hideTime:0});delete p.hospitalHide;delete p.transit;onExit(p);return true;
  });
}
export function osmanReturnSkill(game,hunter,hooks={}){
  const s=states.get(game),w=s?.world;
  if(!w||s.owner!==hunter||photoDimension(hunter)!==w.id||!hunter.active||hunter.attack||hunter.stun||hunter.frozen||hunter.delay||hunter.transit||hunter.vault||hunter.breakWall)return false;
  if(!returnOsmanActor(game,hunter,hooks))return false;
  w.portalLocks.set(hunter,s.clock+OSMAN.portalLock);
  hunter.osmanReturnCard=true;hunter.osmanRecoverUntil=s.clock+OSMAN.recover;hunter.osmanExitRecovery=OSMAN.recover;
  return true;
}
export function closeOsmanWorld(game,{valid=canStand,onExit=()=>{},damage=()=>{},notify=()=>{}}={}){
  const s=states.get(game),w=s?.world;if(!w)return false;
  const assignments=[];
  for(const p of actors(game))if(photoDimension(p)===w.id){
    const at=nearestPhotoReturn(game,{...p,...(p.hospitalHide?.exit||p.transit?.origin||{})},valid);if(!at)throw Error('No safe same-floor photo return');assignments.push([p,at]);
  }
  for(const [p,at] of assignments){Object.assign(p,at,{worldId:0,hidden:0,hideTime:0});delete p.hospitalHide;delete p.transit;onExit(p);}
  // Resolve deferred consequences once, only after every actor is back in
  // the real world. Revived images carry no penalty.
  if(!game.result)for(const e of w.echoes.values()){
    if(!e.downed||e.damageCharged)continue;e.damageCharged=true;
    const p=game.players[e.slot];
    if(p&&!p.eliminated&&!p.escaped&&!p.downed&&p.lives>1){damage(p,OSMAN.echoDamage);notify(p,'echo-damage');}
  }
  setDimensionMap(game,w.id,null);s.world=null;s.cooldownUntil=s.clock+OSMAN.cooldown;
  delete s.owner.osmanReturnCard;
  s.owner.osmanRecoverUntil=s.clock+OSMAN.recover;s.owner.osmanExitRecovery=OSMAN.recover;s.owner.recharge=OSMAN.cooldown;return true;
}
export function osmanRecovering(game,p){const s=states.get(game);return !!(s&&s.owner===p&&p.osmanRecoverUntil>s.clock+1e-9);}
export function advanceOsmanWorld(game,dt,hooks={}){
  const s=states.get(game);if(!s||!finite(dt)||dt<=0)return;
  if(game.result){cancelOsmanCapture(game);if(s.world)closeOsmanWorld(game,hooks);return;}
  s.clock+=dt;
  for(const p of Object.values(game.players||{})){p.photoPoseTime=s.clock;p.photoPosePhase=((p.photoPosePhase||0)+dt*(p.motion||0)/photoStride(p))%1;}
  if(s.world&&photoDimension(s.owner)===s.world.id)s.world.lastCenter=point(s.owner);
  if(s.owner.osmanExitRecovery){
    s.owner.osmanExitRecovery=Math.max(0,s.owner.osmanRecoverUntil-s.clock);
    if(!s.owner.osmanExitRecovery)delete s.owner.osmanReturnCard;
  }
  s.owner.recharge=Math.max(0,s.cooldownUntil-s.clock);if(s.owner.recharge<1e-9)s.owner.recharge=0;
  if(s.channel){
    const g=s.owner,c=s.cameras.find(c=>c.id===s.channel.cameraId);
    if(!standing(g)||!g.active||g.stun||g.frozen||g.delay||g.attack||g.vault||g.breakWall||
       !c||g.floor!==c.floor||photoDimension(g)||!sight(g,c,game))cancelOsmanCapture(game);
    else if(s.channel.route){
      if(atPad(g,c)&&Math.cos(g.yaw-c.yaw)>.999)startShutter(s,c);
    }else if(!atPad(g,c)||!canStand(game,g)||Math.cos(g.yaw-c.yaw)<.999)cancelOsmanCapture(game);
    else {
      s.channel.remaining=Math.max(0,s.channel.remaining-dt);
      g.osmanPhoto.remaining=s.channel.remaining;
      if(s.channel.remaining<=1e-9)openWorld(game,s);
    }
  }
  if(s.world&&s.clock+1e-9>=s.world.expires)closeOsmanWorld(game,hooks);
}
function portalLocal(c,p){const {fx,fz}=cameraAxes(c),q=cameraPortal(c),dx=p.x-q.x,dz=p.z-q.z;return {x:dx*fz-dz*fx,z:dx*fx+dz*fz};}
// Called only after ordinary collision-checked movement. No client warp
// request accepted. Entering the finite beam from either longitudinal side
// crosses its plane; a stationary/teleported body cannot trigger a portal.
export function crossOsmanPortal(game,p,before,{valid=canStand,onCross=()=>{}}={}){
  const s=states.get(game),w=s?.world;if(!w||!standing(p)||p.attack||p.osmanPhoto||p.guardDash||p.vault||before.floor!==p.floor||!samePhotoDimension(before,p)||p.type&&p!==s.owner)return false;
  if(w.portalLocks.get(p)>s.clock)return false;
  const length=Math.hypot(p.x-before.x,p.z-before.z);if(length<1e-6||length>1.2)return false;
  // Every camera projects the same snapshot. Require a finite plane hit
  // on this legal movement segment; never infer a crossing from a
  // destination, another floor, or the camera that took the photograph.
  const crossed=s.cameras.some(c=>{
    if(c.floor!==p.floor)return false;
    const a=portalLocal(c,before),b=portalLocal(c,p);
    if(a.z===b.z||a.z*b.z>0||Math.abs(a.z-b.z)<1e-7||a.z===0)return false;
    const t=a.z/(a.z-b.z);
    return t>=0&&t<=1&&Math.abs(a.x+(b.x-a.x)*t)<=OSMAN.portalHalfWidth;
  });
  if(!crossed)return false;
  const exiting=photoDimension(p)===w.id;if(!exiting&&photoDimension(p)!==0)return false;
  const dest=exiting?s.realDuringScope||game:w.snapshot,at=nearestPhotoReturn(dest,p,valid);if(!at)return false;
  Object.assign(p,at,{worldId:exiting?0:w.id});if(exiting&&p.job){const key=Object.keys(game.players).find(id=>game.players[id]===p);w.survivorPortal?.delete(key);}w.portalLocks.set(p,s.clock+OSMAN.portalLock);onCross(p,exiting);return true;
}
export function echoEntries(game,viewer){
  const s=states.get(game),w=s?.world;if(!w||photoDimension(viewer)!==w.id)return [];
  return [...w.echoes.values()].map(e=>{
    return [e.id,{...e.pose,id:e.id,worldId:w.id,echo:true,echoOwner:e.slot,echoHearts:e.hearts,lives:e.hearts,echoDowned:e.downed,downed:e.downed,...(e.downed&&e.downRemaining!=null?{downRemaining:e.downRemaining}:{}),shutterTime:w.opened}];
  }).filter(Boolean);
}
export function hitOsmanEcho(game,hunter,id,{notify=()=>{},legal=(a,b)=>sight(a,b,states.get(game).world.snapshot)}={}){
  const s=states.get(game),w=s?.world;if(!w||hunter!==s.owner||photoDimension(hunter)!==w.id)return false;
  const e=[...w.echoes.values()].find(e=>e.id===id);if(!e||e.downed)return false;
  const entry=echoEntries(game,hunter).find(([key])=>key===id)?.[1];if(!entry||entry.hidden||!legal(hunter,entry))return false;
  const yaw=hunter.attack?.yaw??hunter.yaw,dx=entry.x-hunter.x,dz=entry.z-hunter.z,len=Math.hypot(dx,dz);
  if(!finite(yaw)||distance(hunter,entry)>2.2||len>=.05&&(dx*Math.sin(yaw)+dz*Math.cos(yaw))/len<Math.cos(130*Math.PI/360)-1e-9)return false;
  e.hearts=Math.max(0,e.hearts-OSMAN.echoDamage);w.protect.delete(e.slot);const p=game.players[e.slot];
  if(e.hearts>0&&p&&!p.eliminated)notify(p,'echo-hit');
  if(e.hearts<=0){e.downed=true;e.damageCharged=false;e.downRemaining=null;e.downAt=s.clock;if(p&&!p.eliminated)notify(p,"echo-down");}return true;
}
export function protectOsmanEcho(game,slot,dt,held,{legal=(a,b)=>sight(a,b,states.get(game).world.snapshot)}={}){
  const s=states.get(game),w=s?.world,p=game.players[slot],key=String(slot);if(!w)return false;
  const e=w.echoes.get(key),entry=e&&echoEntries(game,p).find(([id])=>id===e.id)?.[1];
  if(!held||!standing(p)||!entry||!e.downed||distance2(p,entry)>OSMAN.echoReach||!legal(p,entry)||!finite(dt)||dt<=0){w.protect.delete(key);return false;}
  const last=w.protect.get(key),hits=p.hits||0;
  const time=last&&last.hits===hits?last.time+dt:dt;
  if(time+1e-9<OSMAN.protect){w.protect.set(key,{time,hits});return false;}
  w.protect.delete(key);e.downed=false;e.hearts=1;e.downRemaining=null;e.downAt=null;e.damageCharged=true;p.osmanNotice={kind:"echo-revived",seq:(p.osmanNotice?.seq||0)+1};return true;
}
// A bot can plan from known cameras and the photograph it actually took;
// never use live coordinates of people standing in the other dimension.
function nearestPortal(cameras,p){
 const rank=c=>Math.abs(c.floor-p.floor)*140+Math.hypot(c.x-p.x,c.z-p.z);
 return [...cameras].sort((a,b)=>rank(a)-rank(b))[0];
}
export function osmanPhotoHasUsefulTarget(game,world){
 return Object.entries(game.players??{}).some(([slot,p])=>{
   if(p.eliminated||p.escaped||p.downed||!(p.lives>1))return false;
   if(!world)return true;
   const echo=world.echoes.get(String(slot));
   return !!echo&&!echo.downed;
 });
}
export function osmanNearObservedTrail(game,hunter){
 const trail=hunter.trail;
 if(!trail||trail.kind!=null||!Object.hasOwn(game.players??{},String(trail.slot))||
    trail.floor!==hunter.floor||!samePhotoDimension(hunter,trail))return false;
 const d=Math.hypot(hunter.x-trail.x,hunter.z-trail.z);
 return Number.isFinite(d)&&d>.35&&d<=12&&trail.ttl>d/4.5+.3;
}
export function osmanBotGoal(game,hunter,visible=[]){
  const s=states.get(game);if(!s||s.owner!==hunter||!hunter.active||s.channel)return null;
  if(visible.some(p=>p.echo!==true&&distance(hunter,p)<3))return null;
  const rank=p=>Math.hypot(hunter.x-p.x,hunter.z-p.z)+Math.abs(hunter.floor-p.floor)*30;
  const w=s.world;
  // The public HUD shows real life and photo status. Under the current
  // deferred-damage rule a real last heart cannot be removed by an echo.
  // Avoid a photo-only hunt with no useful pending target, but retain
  // ordinary pursuit of an actually visible living actor in either world.
  const checkValue=hunterLevel(game,hunter).rank===3&&game.hospital?.profileId==="standard"&&
    !game.partner&&Object.keys(game.players).length===4;
  if(checkValue&&!osmanPhotoHasUsefulTarget(game,w)){
    if(w&&photoDimension(hunter)===w.id&&!visible.some(p=>p.echo!==true)&&
      !(hunter.trail?.ttl>0&&Object.hasOwn(game.players,String(hunter.trail.slot))&&samePhotoDimension(hunter,hunter.trail))){
      const c=nearestPortal(s.cameras,hunter);
      return c?{point:cameraPortal(c),portal:true}:null;
    }
    return null;
  }
  if(!w){
    if(visible.length)return null;
    const opening=s.initialReadyAt>0&&s.seq===0&&!hunter.respawnSeq&&s.clock+1e-9<s.initialReadyAt;
    // Expert Standard Hospital: preserve a nearby same-floor last
    // personally seen target before walking to a remote camera.
    // A weak sound alone is not sufficient; never postpone the first
    // 10-second shutter approach or reset the actual capture cooldown.
    if(checkValue&&s.seq>0&&osmanNearObservedTrail(game,hunter))return null;
    // The photo cooldown may reach zero during the separate respawn
    // skill lock. The bot must patrol normally rather than park at a
    // camera which the host refuses to operate. Preserve the special
    // ten-second first-shutter approach and the host's existing gate.
    // Expert reacts immediately; Hard keeps the earlier approach policy
    // until its observed Dorm performance regression is resolved.
    const rankLevel=hunterLevel(game,hunter).rank;
    // Normal Standard hospital block21 parked at its camera for the
    // remaining 22 s of the actual respawn lock after photo cooldown.
    // Respect that lock and keep ordinary patrol until capture is legal.
    const normalHospital=rankLevel===1&&game.hospital?.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4;
    if(!opening&&(s.cooldownUntil>s.clock+1e-9||(rankLevel===3||normalHospital)&&!captureUnlocked(s,hunter)))return null;
    const c=[...s.cameras].sort((a,b)=>rank(cameraControl(a))-rank(cameraControl(b)))[0];
    return c?(opening?{point:cameraControl(c),waitAtCamera:true}:{point:cameraControl(c),capture:c.id}):null;
  }
  const rankLevel=hunterLevel(game,hunter).rank;
  let c=nearestPortal(s.cameras,hunter);
  // A Hard Dorm Osman may spend the entire useful photograph walking in
  // place toward one public portal. Observe own movement between actual
  // host decisions (not hidden echo positions), then patrol briefly and
  // try a different authored camera if the portal approach stopped.
  if(rankLevel===2&&game.dorm?.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4&&!photoDimension(hunter)&&!visible.length){
    if(w.botPortalPauseUntil>s.clock)return null;
    const avoid=w.botPortalAvoid;
    if(avoid?.until>s.clock)c=nearestPortal(s.cameras.filter(q=>q.id!==avoid.id),hunter)||c;
    const old=w.botPortalProgress,now=s.clock;
    if(!old||old.id!==c.id||old.floor!==hunter.floor||now-old.checked>.35||distance2(old,hunter)>.35)
      w.botPortalProgress={...point(hunter),id:c.id,at:now,checked:now};
    else {
      old.checked=now;
      if(now-old.at>6){
        w.botPortalAvoid={id:c.id,until:now+8};
        w.botPortalPauseUntil=now+2;
        delete w.botPortalProgress;
        return null;
      }
    }
  }else delete w.botPortalProgress;
  const q=cameraPortal(c),{fx,fz}=cameraAxes(c);
  // Real-world quest pings are now explicitly visible to Osman in both
  // worlds. An expert only spends Flip Back on a nearby fresh event after
  // verifying that no observed echo or other visible pursuit is available.
  // The return point stays the actor's current legal position; never warp
  // to a station or infer the identity or live location of its worker.
  if(rankLevel===3){
    if(photoDimension(hunter)===w.id&&!visible.length&&!hunter.trail?.ttl){
      const cues=questMarkers(game).filter(mark=>mark.floor===hunter.floor&&
        mark.ttl>OSMAN.recover+rank(mark)/4.5+1&&rank(mark)<12)
        .sort((a,b)=>(rank(a)+(8-a.ttl)*2+(a.failed?0:3))-(rank(b)+(8-b.ttl)*2+(b.failed?0:3)));
      const mark=cues[0];
      if(mark){
        w.botQuestReturn={...point(mark),until:s.clock+mark.ttl};
        w.botQuestPauseUntil=s.clock+12;
        return {point:q,portal:true,questMarker:true};
      }
    }else if(!photoDimension(hunter)&&w.botQuestPauseUntil>s.clock){
      const mark=w.botQuestReturn;
      if(visible.length||!mark||s.clock>=mark.until||rank(mark)<1){delete w.botQuestReturn;return null;}
      // The authored interaction point may be inside furniture. Choose
      // an ordinary nearby clear tile using real map collision, not an actor.
      const at=mark.at??=nearestPhotoReturn(game,mark,canStand);
      if(!at||rank(at)>12||!canStand(game,at)){delete w.botQuestReturn;return null;}
      return {point:at,questMarker:true};
    }
  }
  // Abort a fruitless Standard photo after uninterrupted personally
  // observed search. Expert Hospital retains its 14-second rule.
  // Hard 4v1 uses the slower 19-second response in either map after
  // paired trials; Expert Dorm, normal, easy and other rosters unchanged.
  const hardDormContact=rankLevel===2&&game.dorm?.profileId==="standard"&&Object.keys(game.players).length===4;
  if(((rankLevel===3||rankLevel===2&&Object.keys(game.players).length===4)&&game.hospital?.profileId==="standard"||hardDormContact)&&!game.partner){
    if(photoDimension(hunter)===w.id){
      w.botLastContact??=s.clock;
      if(visible.length||hunter.trail?.ttl>0)w.botLastContact=s.clock;
      if(s.clock-w.botLastContact>=(rankLevel===3?14:19)){
        w.botStopSearch=true;
        return {point:q,portal:true};
      }
    }else if(w.botStopSearch)return null;
  }
  if(hunterLevel(game,hunter).rank===3&&!photoDimension(hunter)){
    // A visible injured, rescuing or escaping real survivor is a tangible
    // opening; do not abandon it just because the photograph is active.
    // A late portal trip may also be too short for any useful photo hit.
    const priority=visible.some(p=>p.echo!==true&&distance(hunter,p)<=5.4&&sight(hunter,p,game)&&
      (p.lives===1||p.rescuing!=null||p.exitPose||p.animation?.kind==="escape"));
    const travel=rank(q)/4.5;
    if(priority||w.expires-s.clock-OSMAN.collapse<travel+4)return null;
  }
  if(photoDimension(hunter)===w.id){
    // The roster exposes remaining photo hearts, not hidden positions.
    // Follow only observed echoes; if there are still live echoes but none
    // are visible, let the ordinary hunter patrol/last-sighting policy
    // search the snapshot. A shutter pose's motion vector is not a live
    // target velocity. Do not abandon an active photo merely because a
    // corridor hides its next echo.
    const targets=visible.filter(p=>p.echo===true&&p.echoHearts>0&&!p.echoDowned&&!p.hidden&&
      samePhotoDimension(p,hunter)&&distance(hunter,p)<=5.4&&sight(hunter,p,game)).sort((a,b)=>rank(a)-rank(b));
    if(targets.length)return null; // normal hunter navigation records the current sighting
    if(visible.length)return null;
    const remaining=[...w.echoes.values()].some(e=>!e.downed);
    if(remaining&&w.expires-s.clock>OSMAN.collapse+2)return null;
  }
  // Approach a clear point on the opposite side of the finite portal. A
  // path toward the exact plane can stop a fraction of a metre too soon.
  if(!photoDimension(hunter)&&![...w.echoes.values()].some(e=>!e.downed))return null;
  const relative=portalLocal(c,hunter);
  const at=(side,along)=>({point:{...q,x:q.x+fz*side+fx*along,z:q.z-fx*side+fz*along},portal:true});
  if(hunter.floor!==q.floor)return at(0,.55);
  // Navigate around the tripod rather than directly through its legs.
  if(relative.z<-.65){
    w.botBypass??=new Map();
    const side=w.botBypass.get(c.id)??([1,-1].find(sign=>Array.from({length:15},(_,i)=>-1.75+.25*i).every(l=>canStand(game,{...c,x:c.x+fx*l+fz*sign*1.15,z:c.z+fz*l-fx*sign*1.15})))||1);
    w.botBypass.set(c.id,side);
    if(Math.abs(relative.x-side*1.15)>.08)return at(side*1.15,Math.min(-.85,relative.z));
    return at(side*1.15,-.35);
  }
  if(Math.abs(relative.x)>.50)return at(0,relative.z>0?.35:-.35);
  return at(0,relative.z>0?-.35:.55);
}
export function osmanSurvivorGoal(game,slot,p){
 const state=states.get(game),w=state?.world;if(!w||!standing(p))return null;
 const e=w.echoes.get(String(slot)),inside=photoDimension(p)===w.id;
 if(!inside&&!e?.downed)return null;
 const advanced=survivorLevel(game).rank>=2;
 const expert=survivorLevel(game).rank===3;
 // Only own recorded status and the public round timer are used. The old
 // final-heart protection means a one-heart real survivor cannot lose a
 // further heart when the photograph closes. A pre-existing shutter
 // knockdown also cannot carry a new damage penalty.
 const pending=!!e?.downed&&(!advanced||(!e.damageCharged&&p.lives>1));
 // Don't replace the normal evasion/ward/flashlight decision with a
 // photograph waypoint while a currently visible hunter is in pursuit.
 const danger=advanced&&[game.ghost,game.partner].some(h=>h?.active&&!h.delay&&!h.stun&&!h.frozen&&!isCloaked(h)&&
   samePhotoDimension(p,h)&&p.floor===h.floor&&distance(p,h)<(expert?5.4:3.6)&&sight(p,h,game));
 if(danger)return inside?{evade:true}:null;
 if(!inside&&(!pending||expert&&(p.exitPose||p.rescuing!=null)))return null;
 const travel=(a,b)=>(Math.hypot(a.x-b.x,a.z-b.z)+3.6*Math.abs(a.floor-b.floor))/HUMAN_WALK;
 const timeLeft=w.expires-state.clock;
 const target=e?{...e.pose,worldId:w.id}:null;
 let c=nearestPortal(state.cameras,p);
 // Compare only public camera positions and the survivor's own shutter
 // pose, not other actors. Hold a chosen entry while walking to it.
 if(expert&&!inside&&target){
   w.survivorPortal??=new Map();
   const key=String(slot),saved=state.cameras.find(q=>q.id===w.survivorPortal.get(key));
   c=saved??[...state.cameras].sort((a,b)=>travel(p,cameraPortal(a))+travel(cameraPortal(a),target)-travel(p,cameraPortal(b))-travel(cameraPortal(b),target))[0];
   if(c)w.survivorPortal.set(key,c.id);
 }
 if(!inside&&advanced&&target&&(!c||timeLeft<travel(p,cameraPortal(c))+travel(cameraPortal(c),target)+OSMAN.protect))return null;
 const protectLeft=Math.max(0,OSMAN.protect-(inside?w.protect.get(String(slot))?.time||0:0));
 if(inside&&pending&&(!advanced||timeLeft>=Math.max(0,travel(p,target)-OSMAN.echoReach/HUMAN_WALK)+protectLeft)){
   return distance2(p,target)<=OSMAN.echoReach&&sight(p,target,w.snapshot)?{protect:true}:{point:target};
 }
 if(!c)return null;
 const q=cameraPortal(c),{fx,fz}=cameraAxes(c),relative=portalLocal(c,p);
 const at=(side,along)=>({point:{...q,x:q.x+fz*side+fx*along,z:q.z-fx*side+fz*along},portal:true});
 if(p.floor!==q.floor)return at(0,.55);
 if(relative.z<-.65){
   const bypass=[1,-1].find(side=>Array.from({length:15},(_,i)=>-1.75+.25*i).every(l=>canStand(game,{...c,x:c.x+fx*l+fz*side*1.15,z:c.z+fz*l-fx*side*1.15})))||1;
   if(Math.abs(relative.x-bypass*1.15)>.08)return at(bypass*1.15,Math.min(-.85,relative.z));
   return at(bypass*1.15,-.35);
 }
 if(Math.abs(relative.x)>.50)return at(0,relative.z>0?.35:-.35);
 return at(0,relative.z>0?-.35:.55);
}
export function osmanPublicStatus(game,viewer){
  const s=states.get(game);if(!s)return null;
  const w=s.world,inside=!!w&&photoDimension(viewer)===w.id,isOwner=viewer===s.owner;
  const readyCamera=isOwner?s.cameras.find(c=>osmanCaptureReady(game,viewer,c.id))?.id??null:null;
  const slot=Object.keys(game.players||{}).find(id=>game.players[id]===viewer),ownEcho=inside&&slot!=null?w.echoes.get(slot):null;
  const protectedTime=inside&&slot!=null?w.protect.get(slot)?.time??0:0;
  const target=ownEcho&&ownEcho.downed?{...ownEcho.pose,worldId:w.id}:null;
  const protectReady=!!(target&&standing(viewer)&&distance2(viewer,target)<=OSMAN.echoReach&&sight(viewer,target,w.snapshot));
  // A compact roster is intentionally public during the photograph. It
  // contains life/status only, never pose, position, inventory or hidden
  // world ID; all geometry remains in the recipient-scoped echo list.
  const roster=w?Object.fromEntries(Object.entries(game.players).map(([id,p])=>{
    const e=w.echoes.get(id);
    return [id,{name:p.name,bot:!!p.bot,lives:p.eliminated?0:p.lives??2,eliminated:!!p.eliminated,escaped:!!p.escaped,...publicInjuryStatus(p),
      photo:e?{hearts:e.hearts,downed:!!e.downed,...(e.downed&&e.downRemaining!=null?{downRemaining:e.downRemaining}:{})}:null}];
  })):null;
  return {cameras:s.cameras.map(c=>({...c})),...(roster?{roster}:{}),portal:w?{worldId:w.id,cameraId:w.cameraId,cameraIds:s.cameras.map(c=>c.id),flash:Math.max(0,1-(s.clock-w.opened)/.22)}:null,inside,
    ...(inside||isOwner?{remaining:w?Math.max(0,w.expires-s.clock):0,collapsing:!!w&&w.expires-s.clock<=OSMAN.collapse}:{}),
    ...(isOwner?{readyCamera,opening:s.initialReadyAt>0&&s.clock+1e-9<s.initialReadyAt,cooldown:Math.max(0,s.cooldownUntil-s.clock-1e-9),approaching:!!s.channel?.route,capture:s.channel?.remaining??0,echoCount:w?[...w.echoes.values()].filter(e=>!e.downed).length:0,pendingEchoes:w?[...w.echoes.values()].filter(e=>e.downed&&!e.damageCharged).length:0,returnReady:inside&&viewer.active&&!viewer.attack&&!viewer.delay&&!viewer.stun&&!viewer.frozen&&!viewer.transit&&!viewer.vault&&!viewer.breakWall}:{}),
    ...(inside?{protectReady,protectProgress:protectedTime/OSMAN.protect,echoes:echoEntries(game,viewer).map(([,p])=>p),...(w.expires-s.clock<=OSMAN.collapse?{collapseCenter:{x:w.lastCenter.x,z:w.lastCenter.z}}:{})}:{})};
}

export function reduceOsmanCooldown(game,g,fraction){const s=states.get(game);if(!s||s.owner!==g||s.world||s.channel||s.clock<s.initialReadyAt||s.cooldownUntil<=s.clock+1e-9)return false;s.cooldownUntil=s.clock+(s.cooldownUntil-s.clock)*(1-fraction);g.recharge=s.cooldownUntil-s.clock;return true;}
