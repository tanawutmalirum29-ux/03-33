// First physical room-door pilot. Only 303 uses this gate; existing quest
// shutters and all other bedrooms retain their authored rules.
export const ROOM_DOOR = Object.freeze({number:303,floor:3,x:-1.9,z:-9,w:.12,d:1.56});
export const DOOR_RULES = Object.freeze({reach:1.55,latch:8,force:1.4,approach:.55,body:.23});
export const roomDoorState=()=>({closed:false,latch:0,warning:0,quiet:0,seq:0,event:""});
const d=ROOM_DOOR;
export const insideDoor = p => p.x<d.x;
export const nearDoor = (p,reach=DOOR_RULES.reach) => !!p&&p.floor===d.floor&&
  Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.hypot(p.x-d.x,p.z-d.z)<=reach;
export const doorClosed = game => !!game?.roomDoor?.closed;
function boxContains(x,z,r=0){
  return Math.abs(x-d.x)<d.w/2+r&&Math.abs(z-d.z)<d.d/2+r;
}
export const doorObstructs=(game,x,z,floor,r=DOOR_RULES.body)=>doorClosed(game)&&floor===d.floor&&boxContains(x,z,r);
// Same rectangular slab for sight, acoustics and navigation. Expand only
// for moving bodies. Check the actual thickness rather than its centerline.
export function doorBlocks(game,a,b,r=0) {
  if(!doorClosed(game)||a.floor!==d.floor||b.floor!==d.floor)return false;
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
export function doorApproach(p){
 return {x:d.x+(insideDoor(p)?-1:1)*DOOR_RULES.approach,z:d.z,floor:d.floor};
}
const occupied = game => [game.ghost,...Object.values(game.players)].some(p=>
  !!p&&!p.eliminated&&!p.hidden&&p.floor===d.floor&&boxContains(p.x,p.z,DOOR_RULES.body+.08));
function changed(s,event){
  s.seq++;s.event=event;
}
export function roomDoorAction(game,p){
 const s=game?.roomDoor;
 if(!s||p.eliminated||p.downed||p.hidden||p.camera!=null||!nearDoor(p)||Math.abs(p.pitch||0)>.72)return null;
 const dx=d.x-p.x,dz=d.z-p.z,len=Math.hypot(dx,dz);
 const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
 const t=Math.abs(fx)>1e-6?dx/fx:Infinity;
 // When pressed against one edge, looking straight at the actual panel
 // must work even though the center of its face is outside the aim cone.
 const panelAim=t>=0&&t<=DOOR_RULES.reach&&Math.abs(p.z+fz*t-d.z)<=d.d/2+.08;
 if(!panelAim&&len>.1&&fx*dx+fz*dz<len*.70)return null;
 if(!s.closed&&occupied(game))return {kind:"locked",text:"มีคนขวางประตู 303"};
 if(s.closed&&s.latch>0&&!insideDoor(p))return {kind:"locked",text:"ห้อง 303 ลงกลอน · "+Math.ceil(s.latch)+" วิ"};
 return {kind:"roomDoor",text:s.closed?"เปิดประตู 303"+(s.latch>0?" · กลอน "+Math.ceil(s.latch)+" วิ":""):insideDoor(p)?"ปิดและลงกลอน 303 · 8 วิ":"ปิดประตู 303",
  verb:s.closed?"เปิด":"ปิด"};
}
export function useRoomDoor(game,p){
 const action=roomDoorAction(game,p);
 if(action?.kind!=="roomDoor")return false;
 const s=game.roomDoor;
 if(s.closed){s.closed=false;s.latch=s.warning=s.quiet=0;changed(s,"open");}
 else {s.closed=true;s.latch=insideDoor(p)?DOOR_RULES.latch:0;s.warning=s.quiet=0;changed(s,"close");}
 return true;
}
// Called once per host tick before the ghost tries its next movement.
// Latch expiry never opens the leaf by itself; a survivor can open it from
// inside throughout. A fresh round starts open and has no old warning.
export function tickRoomDoor(game,dt){
 const s=game.roomDoor;if(!s)return;
 s.latch=Math.max(0,s.latch-dt);
 // The frame splitter can produce a tiny residue step. Require a genuine
 // break in pushing, not one rounding-sized missed contact, before clearing.
 if(!s.closed){s.warning=s.quiet=0;}
 else if(s.pushed)s.quiet=0;
 else if(s.warning>0&&(s.quiet=(s.quiet||0)+dt)>=.16)s.warning=s.quiet=0;
 s.pushed=false;
}
export function forceRoomDoor(game,g,dt){
 const s=game.roomDoor;
 if(!s?.closed||!nearDoor(g,.85)||Math.abs(g.z-d.z)>d.d/2||g.delay||g.stun||g.frozen)return false;
 s.pushed=true;s.quiet=0;
 if(!s.warning)changed(s,"warning");
 s.warning+=dt;
 if(s.warning>=DOOR_RULES.force){
  s.closed=false;s.latch=s.warning=s.quiet=0;changed(s,"force");return true;
 }
 return false;
}
export function doorWarningNear(game,p){
 return doorClosed(game)&&game.roomDoor.warning>0&&nearDoor(p,5);
}
