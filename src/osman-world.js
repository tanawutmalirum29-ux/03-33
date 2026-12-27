// Host-only photo-world clock, frozen shutter poses and lifecycle. Never
// serialize the WeakMap; clients receive only their projected entities.
import {height} from './stairs.js';
import {clear,sight,distance} from './floor.js';
import {cctvUnlocked} from './power.js';
import {photoDimension,samePhotoDimension,setDimensionMap,withMapDimension,mapDimension} from './world-dimension.js';
export {photoDimension,samePhotoDimension} from './world-dimension.js';
export const OSMAN=Object.freeze({speed:.95,capture:1.5,lifetime:60,collapse:5,cooldown:90,echoHearts:2,echoDamage:1,protect:3,recover:1.5,portalLock:1.1,controlReach:1.45,echoReach:1.45,portalOffset:1.2,portalHalfWidth:.72});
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
const worldFields=['map','stage','roomDoor','roomDoors','roomLights','dorm','hospital','romanWalls','drops','exitOpenings','installed','power','investigation','storage','storages','drawers','lowerDrawers','cupboards','storageMoves','files','markedFiles','fileWardTaken','sent','fuses','noteRooms','keyRoom','wardRoom','notes','evidenceRooms','found','water','order','rung','mistakes','wardTaken','photoCameras','questEnabled'];
function sceneSnapshot(game){return Object.fromEntries(worldFields.filter(k=>Object.hasOwn(game,k)).map(k=>[k,clone(game[k])]));}
export function initOsmanWorld(game,cameras=[]){
  const owner=[game.ghost,game.partner].find(p=>p?.type==='osman');
  if(!owner)return null;
  const state={owner,cameras:cameras.map(c=>({...c})),clock:0,seq:0,cooldownUntil:0,world:null,channel:null};
  states.set(game,state);game.photoCameras=state.cameras;for(const p of actors(game)){p.worldId=0;if(!p.type){p.photoPoseTime=0;p.photoPosePhase=0;}}return state;
}
export const osmanState=game=>states.get(game)||null;
const cameraAxes=c=>({fx:Math.sin(c.yaw||0),fz:Math.cos(c.yaw||0)});
export function cameraControl(c){const {fx,fz}=cameraAxes(c);return {...c,x:c.x-fx*.95,z:c.z-fz*.95};}
export function cameraPortal(c){const {fx,fz}=cameraAxes(c);return {...c,x:c.x+fx*OSMAN.portalOffset,z:c.z+fz*OSMAN.portalOffset};}
export function osmanCaptureReady(game,hunter,cameraId){
  const s=states.get(game),c=s?.cameras.find(c=>c.id===cameraId);
  return !!(s&&s.owner===hunter&&c&&standing(hunter)&&hunter.active&&!hunter.skillLock&&!hunter.delay&&!hunter.stun&&!hunter.frozen&&!hunter.attack&&!hunter.vault&&!hunter.breakWall&&!hunter.traceAiming&&!hunter.traceChannel&&!hunter.wardrobeSearch&&!hunter.doorPush&&!photoDimension(hunter)&&!s.world&&!s.channel&&s.clock+1e-9>=s.cooldownUntil&&distance2(hunter,cameraControl(c))<=OSMAN.controlReach&&sight(hunter,cameraControl(c),game));
}
export function beginOsmanCapture(game,hunter,cameraId){
  if(!osmanCaptureReady(game,hunter,cameraId))return false;
  const s=states.get(game);s.channel={cameraId,remaining:OSMAN.capture,duration:OSMAN.capture,start:point(hunter)};
  hunter.osmanPhoto={remaining:OSMAN.capture,duration:OSMAN.capture};return true;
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
    echoes.set(slot,{id:`@osman:${id}:${slot}`,slot,pose:pose(target),hearts:OSMAN.echoHearts,removed:false,damageCharged:false,deathAt:null});
  }
  const snapshot=sceneSnapshot(game);s.world={id,cameraId:c.id,opened:s.clock,expires:s.clock+OSMAN.lifetime,snapshot,echoes,lastCenter:cameraPortal(c),protect:new Map(),portalLocks:new WeakMap()};setDimensionMap(game,id,snapshot);
  cancelOsmanCapture(game);s.owner.osmanCaptureSeq=(s.owner.osmanCaptureSeq||0)+1;return true;
}
// A single authoritative clock; callers split at these boundaries before
// simulation. Snapshot is captured when photographing finishes, not entry.
// Reuse the same authored geometry and host actor records but scope all
// mutable map tables to the photo snapshot during a photo actor's tick.
// No game clock, roster, real inventory, health, or team object is swapped.
export function withOsmanMap(game,actorOrId,fn){
  const id=typeof actorOrId==='number'?actorOrId:photoDimension(actorOrId),w=states.get(game)?.world;
  if(!id||!w||id!==w.id||mapDimension(game)===id)return fn();
  const old=new Map();const s=states.get(game);s.realDuringScope=Object.fromEntries(worldFields.filter(k=>Object.hasOwn(game,k)).map(k=>[k,game[k]]));
  for(const k of worldFields){old.set(k,[Object.hasOwn(game,k),game[k]]);if(Object.hasOwn(w.snapshot,k))game[k]=w.snapshot[k];else delete game[k];}
  try{return withMapDimension(game,id,fn);}
  finally{for(const k of worldFields){if(Object.hasOwn(game,k))w.snapshot[k]=game[k];else delete w.snapshot[k];const [has,value]=old.get(k);if(has)game[k]=value;else delete game[k];}delete s.realDuringScope;}
}
export function osmanBoundary(game){
  const s=states.get(game);if(!s)return Infinity;
  return Math.min(...[s.channel?.remaining,s.world&&s.world.expires-s.clock].filter(t=>Number.isFinite(t)&&t>1e-9));
}
const canStand=(game,p)=>clear(p.x,p.z,p.floor,game.stage!=='search',cctvUnlocked(game),game);
export function nearestPhotoReturn(game,p,valid=canStand){
  const origin=point(p);if(valid(game,origin))return origin;
  // Ordered by radial distance, bounded grid then authored/legal fallback.
  // The search is on the same floor only; it never silently returns to a camera.
  for(let r=.1;r<=15.0001;r+=.1){const n=Math.max(12,Math.ceil(2*Math.PI*r/.12));for(let i=0;i<n;i++){
    const angle=2*Math.PI*i/n,at={...origin,x:origin.x+r*Math.cos(angle),z:origin.z+r*Math.sin(angle)};
    if(valid(game,at))return at;
  }}return null;
}
export function closeOsmanWorld(game,{valid=canStand,onExit=()=>{}}={}){
  const s=states.get(game),w=s?.world;if(!w)return false;
  const assignments=[];
  for(const p of actors(game))if(photoDimension(p)===w.id){
    const at=nearestPhotoReturn(game,p,valid);if(!at)throw Error('No safe same-floor photo return');assignments.push([p,at]);
  }
  for(const [p,at] of assignments){Object.assign(p,at,{worldId:0});delete p.transit;onExit(p);}
  setDimensionMap(game,w.id,null);s.world=null;s.cooldownUntil=s.clock+OSMAN.cooldown;
  s.owner.osmanRecoverUntil=s.clock+OSMAN.recover;s.owner.osmanExitRecovery=OSMAN.recover;s.owner.recharge=OSMAN.cooldown;return true;
}
export function osmanRecovering(game,p){const s=states.get(game);return !!(s&&s.owner===p&&p.osmanRecoverUntil>s.clock+1e-9);}
export function advanceOsmanWorld(game,dt,hooks={}){
  const s=states.get(game);if(!s||!finite(dt)||dt<=0)return;
  if(game.result){cancelOsmanCapture(game);if(s.world)closeOsmanWorld(game,hooks);return;}
  s.clock+=dt;
  for(const p of Object.values(game.players||{})){p.photoPoseTime=s.clock;p.photoPosePhase=((p.photoPosePhase||0)+dt*(p.motion||0)/(p.crouch?1.04:p.running?2.35:1.65))%1;}
  if(s.world&&photoDimension(s.owner)===s.world.id)s.world.lastCenter=point(s.owner);
  if(s.owner.osmanExitRecovery)s.owner.osmanExitRecovery=Math.max(0,s.owner.osmanRecoverUntil-s.clock);
  s.owner.recharge=Math.max(0,s.cooldownUntil-s.clock);
  if(s.channel){const g=s.owner,c=s.cameras.find(c=>c.id===s.channel.cameraId);
    if(!standing(g)||!g.active||g.stun||g.frozen||g.delay||g.attack||g.transit||distance2(g,s.channel.start)>.12||!c||distance2(g,cameraControl(c))>OSMAN.controlReach)cancelOsmanCapture(game);
    else {s.channel.remaining=Math.max(0,s.channel.remaining-dt);g.osmanPhoto.remaining=s.channel.remaining;if(s.channel.remaining<=1e-9)openWorld(game,s);}
  }
  if(s.world&&s.clock+1e-9>=s.world.expires)closeOsmanWorld(game,hooks);
}
function portalLocal(c,p){const {fx,fz}=cameraAxes(c),q=cameraPortal(c),dx=p.x-q.x,dz=p.z-q.z;return {x:dx*fz-dz*fx,z:dx*fx+dz*fz};}
// Called only after ordinary collision-checked movement. No client warp
// request accepted. Entering the finite beam from either longitudinal side
// crosses its plane; a stationary/teleported body cannot trigger a portal.
export function crossOsmanPortal(game,p,before,{valid=canStand,onCross=()=>{}}={}){
  const s=states.get(game),w=s?.world;if(!w||!standing(p)||p.attack||p.osmanPhoto||p.guardDash||p.vault||before.floor!==p.floor||!samePhotoDimension(before,p)||p.type&&p!==s.owner)return false;
  const c=s.cameras.find(c=>c.id===w.cameraId);if(!c||p.floor!==c.floor||w.portalLocks.get(p)>s.clock)return false;
  const length=Math.hypot(p.x-before.x,p.z-before.z);if(length<1e-6||length>1.2)return false;
  const a=portalLocal(c,before),b=portalLocal(c,p);if(a.z===b.z||a.z*b.z>0||Math.abs(a.z-b.z)<1e-7||a.z===0)return false;
  const t=a.z/(a.z-b.z);if(t<0||t>1||Math.abs(a.x+(b.x-a.x)*t)>OSMAN.portalHalfWidth)return false;
  const exiting=photoDimension(p)===w.id;if(!exiting&&photoDimension(p)!==0)return false;
  const dest=exiting?s.realDuringScope||game:w.snapshot,at=nearestPhotoReturn(dest,p,valid);if(!at)return false;
  Object.assign(p,at,{worldId:exiting?0:w.id});w.portalLocks.set(p,s.clock+OSMAN.portalLock);onCross(p,exiting);return true;
}
export function echoEntries(game,viewer){
  const s=states.get(game),w=s?.world;if(!w||photoDimension(viewer)!==w.id)return [];
  return [...w.echoes.values()].filter(e=>!e.removed||e.deathAt!=null&&s.clock-e.deathAt<.9).map(e=>{
    return [e.id,{...e.pose,id:e.id,worldId:w.id,echo:true,echoOwner:e.slot,echoHearts:e.hearts,shutterTime:w.opened,echoDissolve:e.removed?Math.min(1,(s.clock-e.deathAt)/.9):0}];
  }).filter(Boolean);
}
export function hitOsmanEcho(game,hunter,id,{damage=()=>{},notify=()=>{},legal=(a,b)=>sight(a,b,states.get(game).world.snapshot)}={}){
  const s=states.get(game),w=s?.world;if(!w||hunter!==s.owner||photoDimension(hunter)!==w.id)return false;
  const e=[...w.echoes.values()].find(e=>e.id===id);if(!e||e.removed)return false;
  const entry=echoEntries(game,hunter).find(([key])=>key===id)?.[1];if(!entry||entry.hidden||!legal(hunter,entry))return false;
  const yaw=hunter.attack?.yaw??hunter.yaw,dx=entry.x-hunter.x,dz=entry.z-hunter.z,len=Math.hypot(dx,dz);
  if(!finite(yaw)||distance(hunter,entry)>2.2||len>=.05&&(dx*Math.sin(yaw)+dz*Math.cos(yaw))/len<Math.cos(130*Math.PI/360)-1e-9)return false;
  e.hearts--;w.protect.delete(e.slot);const p=game.players[e.slot];
  if(e.hearts===1&&p&&!p.eliminated)notify(p,'echo-hit');
  if(e.hearts<=0){e.removed=true;e.deathAt=s.clock;
    if(!e.damageCharged){e.damageCharged=true;if(p&&!p.eliminated&&!p.escaped&&!p.downed&&p.lives>1){damage(p,OSMAN.echoDamage);notify(p,'echo-damage');}}
  }return true;
}
export function protectOsmanEcho(game,slot,dt,held,{legal=(a,b)=>sight(a,b,states.get(game).world.snapshot)}={}){
  const s=states.get(game),w=s?.world,p=game.players[slot],key=String(slot);if(!w)return false;
  const e=w.echoes.get(key),entry=e&&echoEntries(game,p).find(([id])=>id===e.id)?.[1];
  if(!held||!standing(p)||!entry||e.removed||distance2(p,entry)>OSMAN.echoReach||!legal(p,entry)||!finite(dt)||dt<=0){w.protect.delete(key);return false;}
  const last=w.protect.get(key),hits=p.hits||0;
  const time=last&&last.hits===hits?last.time+dt:dt;
  if(time+1e-9<OSMAN.protect){w.protect.set(key,{time,hits});return false;}
  w.protect.delete(key);e.removed=true;e.deathAt=s.clock;return true;
}
export function osmanPublicStatus(game,viewer){
  const s=states.get(game);if(!s)return null;
  const w=s.world,inside=!!w&&photoDimension(viewer)===w.id,isOwner=viewer===s.owner;
  const readyCamera=isOwner?s.cameras.find(c=>osmanCaptureReady(game,viewer,c.id))?.id??null:null;
  const slot=Object.keys(game.players||{}).find(id=>game.players[id]===viewer),ownEcho=inside&&slot!=null?w.echoes.get(slot):null;
  const protectedTime=inside&&slot!=null?w.protect.get(slot)?.time??0:0;
  const target=ownEcho&&!ownEcho.removed?{...ownEcho.pose,worldId:w.id}:null;
  const protectReady=!!(target&&standing(viewer)&&distance2(viewer,target)<=OSMAN.echoReach&&sight(viewer,target,w.snapshot));
  return {cameras:s.cameras.map(c=>({...c})),portal:w?{worldId:w.id,cameraId:w.cameraId,flash:Math.max(0,1-(s.clock-w.opened)/.22)}:null,inside,
    ...(inside||isOwner?{remaining:w?Math.max(0,w.expires-s.clock):0,collapsing:!!w&&w.expires-s.clock<=OSMAN.collapse}:{}),
    ...(isOwner?{readyCamera,cooldown:Math.max(0,s.cooldownUntil-s.clock),capture:s.channel?.remaining??0,echoCount:w?[...w.echoes.values()].filter(e=>!e.removed).length:0}:{}),
    ...(inside?{protectReady,protectProgress:protectedTime/OSMAN.protect,echoes:echoEntries(game,viewer).map(([,p])=>p),...(w.expires-s.clock<=OSMAN.collapse?{collapseCenter:{x:w.lastCenter.x,z:w.lastCenter.z}}:{})}:{})};
}
