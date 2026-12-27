import {actorInMap} from "./world-dimension.js";
import {therapySilent} from "./psychologist-rules.js";
import { doors } from "./dorm-plan.js";
import { sealed, slab } from "./dorm-path.js";
// The room numbers and doorway dimensions follow the authored floor plan.
// CCTV 210 remains a separate quest shutter; never unlock it via this path.
import { roomsOn, clear } from "./floor.js";
import { cctvUnlocked } from "./power.js";
export const ROOM_DOOR = Object.freeze({number:303,floor:3,x:-1.9,z:-9,w:.12,d:1.56,side:-1});
export const DOOR_RULES = Object.freeze({reach:1.55,latch:8,force:2,approach:.55,body:.23});
export const roomDoorState=()=>({closed:false,latch:0,warning:0,quiet:0,seq:0,event:""});
let layout;
export function roomDoors(){
 return layout??=Object.freeze([3,2].flatMap(floor=>roomsOn(floor).filter(r=>r.number!==210).map(r=>r.number===303?ROOM_DOOR:Object.freeze({number:r.number,floor,x:r.wing+r.side*1.9,z:r.z,w:.12,d:1.56,side:r.side}))));
}
export const openDoorSlab=d=>d.v2?slab(d):({x:d.x+d.side*.82,z:d.z-.61,w:1.48,d:.12,floor:d.floor});
export const roomDoorSpec=(n,game)=>(game?.dorm?doors:roomDoors()).find(d=>d.number===n);
export const doorState=(game,n=303)=>n===303?game?.roomDoor:game?.roomDoors?.[n];
const supported=game=>game?.dorm?doors:game?.roomDoors?roomDoors():[ROOM_DOOR];
const stored=game=>[...(game?.roomDoor?[[game.dorm?roomDoorSpec(303,game):ROOM_DOOR,game.roomDoor]]:[]),...Object.entries(game?.roomDoors||{}).map(([n,s])=>[roomDoorSpec(Number(n),game),s]).filter(([d])=>d)];
export const insideDoor = (p,d=ROOM_DOOR) => (p.x-d.x)*d.side>0;
export const nearDoor = (p,reach=DOOR_RULES.reach,d=ROOM_DOOR) => !!p&&p.floor===d.floor&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-d.x,p.z-d.z)<=reach;
export const doorClosed = (game,n=303) => !!doorState(game,n)?.closed;
function boxContains(d,x,z,r=0){
 return Math.abs(x-d.x)<d.w/2+r&&Math.abs(z-d.z)<d.d/2+r;
}
export const doorObstructs=(game,x,z,floor,r=DOOR_RULES.body)=>stored(game).some(([d,s])=>s.closed&&floor===d.floor&&boxContains(d,x,z,r));
function intersects(d,a,b,r){
 if(a.floor!==d.floor||b.floor!==d.floor)return false;
 let lo=0,hi=1;
 for(const [p,q,center,half] of [[a.x,b.x,d.x,d.w/2+r],[a.z,b.z,d.z,d.d/2+r]]){
  const delta=q-p;
  if(Math.abs(delta)<1e-9){if(Math.abs(p-center)>half)return false;continue;}
  const t0=(center-half-p)/delta,t1=(center+half-p)/delta;
  lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
  if(lo>hi)return false;
 }
 return true;
}
export function blockingDoor(game,a,b,r=0){
 return stored(game).filter(([d,s])=>s.closed&&intersects(d,a,b,r)).map(([d])=>d).sort((x,y)=>Math.hypot(a.x-x.x,a.z-x.z)-Math.hypot(a.x-y.x,a.z-y.z))[0]||null;
}
export const doorBlocks=(game,a,b,r=0)=>!!blockingDoor(game,a,b,r);
export function doorApproach(p,d=ROOM_DOOR){
 return {x:d.x+(insideDoor(p,d)?d.side:-d.side)*DOOR_RULES.approach,z:d.z,floor:d.floor};
}
const occupiedActors=(game,d,r=DOOR_RULES.body+.08)=>[game.ghost,game.partner,...Object.values(game.players)].filter(p=>!!p&&actorInMap(game,p)&&p.hearts!==0&&!p.eliminated&&!p.hidden&&p.floor===d.floor&&boxContains(d,p.x,p.z,r));
const occupied=(game,d)=>occupiedActors(game,d).length>0;
// Forced opening must not be prevented indefinitely by standing behind
// the panel. Move only actors in the newly solid open slab, a few cm
// sideways to its nearest free edge, along a clear same-floor path.
// Compute all moves before applying any; otherwise wait safely.
function clearOpenSwing(game,d){
 const slab=openDoorSlab(d),moves=[];
 const radius=DOOR_RULES.body,margin=radius+.04;
 for(const p of occupiedActors(game,slab,radius)){
  const targets=[slab.z-slab.d/2-margin,slab.z+slab.d/2+margin].sort((a,b)=>Math.abs(a-p.z)-Math.abs(b-p.z));
  const safe=targets.find(z=>{
   const steps=Math.max(1,Math.ceil(Math.abs(z-p.z)/.045));
   for(let i=1;i<=steps;i++)if(!clear(p.x,p.z+(z-p.z)*i/steps,p.floor,game.stage!=="search",cctvUnlocked(game),game))return false;
   return true;
  });
  if(safe===undefined)return false;
  moves.push([p,safe]);
 }
 for(const [p,z] of moves)p.z=z;
 return true;
}
function changed(s,event,quiet=false){s.seq++;s.event=event;if(quiet)s.therapyMuted=true;else delete s.therapyMuted;}
function aimDoor(p,d){
 if(!nearDoor(p,DOOR_RULES.reach,d)||Math.abs(p.pitch||0)>.72||!Number.isFinite(p.yaw))return false;
 const dx=d.x-p.x,dz=d.z-p.z,len=Math.hypot(dx,dz),fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
 const t=Math.abs(fx)>1e-6?dx/fx:Infinity;
 return t>=0&&t<=DOOR_RULES.reach&&Math.abs(p.z+fz*t-d.z)<=d.d/2+.08||len<=.1||fx*dx+fz*dz>=len*.70;
}
export function roomDoorAction(game,p){
 if(!game?.roomDoor||!p||p.hearts===0||p.eliminated||p.downed||p.hidden||p.camera!=null)return null;
 const d=supported(game).filter(d=>(!game.dorm||!sealed(game,d))&&aimDoor(p,d)).sort((a,b)=>Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];
 if(!d)return null;
 const s=doorState(game,d.number)||roomDoorState(),n=d.number;
 if(!s.closed&&occupied(game,d))return {kind:"locked",text:"มีคนขวางประตู "+n,number:n};
 if(!s.closed&&game.roomDoors&&supported(game).every(other=>other.number===n||doorClosed(game,other.number)))return {kind:"locked",text:"ต้องเหลือห้องเปิดอย่างน้อยหนึ่งห้อง",number:n};
 if(s.closed&&s.latch>0&&!insideDoor(p,d))return {kind:"locked",text:"ห้อง "+n+" ลงกลอน · "+Math.ceil(s.latch)+" วิ",number:n};
 if(s.closed&&occupiedActors(game,openDoorSlab(d),DOOR_RULES.body).length)return {kind:"locked",text:"มีคนขวางทางเปิดประตู "+n,number:n};
 return {kind:"roomDoor",number:n,text:s.closed?"เปิดประตู "+n+(s.latch>0?" · กลอน "+Math.ceil(s.latch)+" วิ":""):insideDoor(p,d)&&!p.type?"ปิดและลงกลอน "+n+" · 8 วิ":"ปิดประตู "+n,verb:s.closed?"เปิด":"ปิด"};
}
export function useRoomDoor(game,p){
 const action=roomDoorAction(game,p);
 if(action?.kind!=="roomDoor")return false;
 const d=roomDoorSpec(action.number,game),s=doorState(game,d.number)||(game.roomDoors[d.number]=roomDoorState());
 if(s.closed){s.closed=false;s.latch=s.warning=s.quiet=0;changed(s,"open",therapySilent(p,"door"));}
 else{s.closed=true;s.latch=insideDoor(p,d)&&!p.type?DOOR_RULES.latch:0;s.warning=s.quiet=0;changed(s,"close",therapySilent(p,"door"));}
 return true;
}
export function tickRoomDoor(game,dt){
 for(const [,s] of stored(game)){
  s.latch=Math.max(0,s.latch-dt);
  if(!s.closed){s.warning=s.quiet=0;}
  else if(s.pushed)s.quiet=0;
  else if(s.warning>0&&(s.quiet=(s.quiet||0)+dt)>=.16)s.warning=s.quiet=0;
  s.pushed=false;
 }
}
export function forceRoomDoor(game,g,dt,d=ROOM_DOOR){
 const s=doorState(game,d.number);
 if(!s?.closed||!nearDoor(g,.85,d)||Math.abs(g.z-d.z)>d.d/2||g.delay||g.stun||g.frozen)return false;
 s.pushed=true;s.quiet=0;
 if(!s.warning)changed(s,"warning");
 s.warning+=dt;
 if(s.warning+1e-9>=DOOR_RULES.force){
  if(!clearOpenSwing(game,d)){s.warning=DOOR_RULES.force;return false;}
  s.closed=false;s.latch=s.warning=s.quiet=0;changed(s,"force");return true;
 }
 return false;
}
export function warningDoorNear(game,p){
 return stored(game).find(([d,s])=>s.closed&&s.warning>0&&nearDoor(p,5,d))?.[0]||null;
}
export const doorWarningNear=(game,p)=>!!warningDoorNear(game,p);
export function audibleDoors(game,p){return supported(game).filter(d=>nearDoor(p,9,d)).map(d=>({number:d.number,seq:doorState(game,d.number)?.seq||0,event:doorState(game,d.number)?.event||"",...(doorState(game,d.number)?.therapyMuted?{therapyMuted:true}:{})}));}
