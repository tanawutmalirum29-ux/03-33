import { plans, rooms, poweredAt } from "./dorm-plan.js";
import { roomsOn, distance, sight, clear } from "./floor.js";
import { circuit, powerLevel, cctvUnlocked, CCTV_ROOM } from "./power.js";
import { onStair } from "./stairs.js";
import { emitNoise } from "./hearing.js";
import { recordListenActivity } from "./listen-perk.js";

export const DECOY=Object.freeze({uses:2,range:5,flight:.45,linger:1.2});
const lightBit=n=>1<<(n>=300?n-301:n-201+12);
const lampCircuit=r=>circuit(Math.round((-2-r.z)/7)+1,Math.floor(r.number/100),Number(!!r.wing));
export function roomLightOn(game,n){
 if(!((game?.roomLights||0)&lightBit(n)))return false;
 if(game.dorm)return poweredAt(game,rooms.get(n));
 const r=roomsOn(Math.floor(n/100)).find(r=>r.number===n);
 return !!r&&n!==CCTV_ROOM&&powerLevel(game)>=lampCircuit(r);
}
export function roomLightPool(game,p){
 const r=roomsOn(p.floor).find(r=>r.number!==CCTV_ROOM&&Math.abs(p.x-(r.wing+r.side*4.5))<2.6&&Math.abs(p.z-r.z)<3.5);
 if(!r||!roomLightOn(game,r.number))return 0;
 return 1/(1+((p.x-r.wing-r.side*4.4)*.6)**2+((p.z-r.z)*.72)**2+.6);
}
export function roomLightAction(game,p){
 if(game?.roomLights===undefined||!p||p.eliminated||p.downed||p.hidden||p.camera!=null||Math.abs(p.pitch||0)>.7)return null;
 if(game.dorm){
   for(const d of plans[p.floor].doors){
     const x=d.x+d.side*.24-p.x,z=d.z+.96-p.z,len=Math.hypot(x,z);
     if(len>1.16||(p.x-d.x)*d.side<.1||-Math.sin(p.yaw)*x-Math.cos(p.yaw)*z<.82*len)continue;
     const number=d.number;
     if(!poweredAt(game,p))return {kind:"locked",text:"วงจรปีกนี้ยังไม่มีไฟ"};
     const on=roomLightOn(game,number);
     return {kind:"roomLight",number,verb:on?"ปิดไฟ":"เปิดไฟ",text:(on?"ปิดไฟห้อง ":"เปิดไฟห้อง ")+number};
   }
   return null;
 }
 for(const r of roomsOn(p.floor)){
   if(r.number===CCTV_ROOM)continue;
   const at={x:r.wing+r.side*2.18,z:r.z+1.22,floor:p.floor},dx=at.x-p.x,dz=at.z-p.z,len=Math.hypot(dx,dz);
   if(len>1.25||(p.x-r.wing)*r.side<1.98||!sight(p,at,game))continue;
   if(len>.12&&(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)<len*.90)continue;
   if(powerLevel(game)<lampCircuit(r))return {kind:"locked",number:r.number,text:"สวิตช์ยังไม่มีไฟ"};
   const on=roomLightOn(game,r.number);
   return {kind:"roomLight",number:r.number,verb:on?"ปิดไฟ":"เปิดไฟ",text:(on?"ปิดไฟห้อง ":"เปิดไฟห้อง ")+r.number};
 }
 return null;
}
export function toggleRoomLight(game,p){
 const action=roomLightAction(game,p);if(action?.kind!=="roomLight")return false;
 game.roomLights^=lightBit(action.number);return true;
}
export const decoyUsesLeft=p=>Math.max(0,DECOY.uses-(p.decoyUses||0));
export function throwDecoy(game,p){
 if(!Array.isArray(game.decoys)||!p?.job||p.eliminated||p.downed||p.hidden||p.camera!=null||p.guardDash||!decoyUsesLeft(p)||onStair(p)||!Number.isFinite(p.yaw))return false;
 const start={x:p.x,z:p.z,floor:p.floor,...(game.dorm?{v2:true}:{})};
 let end=start;
 for(let d=.15;d<=DECOY.range+1e-9;d+=.15){
   const at={x:p.x-Math.sin(p.yaw)*d,z:p.z-Math.cos(p.yaw)*d,floor:p.floor,...(game.dorm?{v2:true}:{})};
   if(!sight(start,at,game)||!clear(at.x,at.z,at.floor,game.stage!=="search",cctvUnlocked(game),game)||onStair(at))break;
   end=at;
 }
 if(distance(start,end)<.3)return false;
 p.decoyUses=(p.decoyUses||0)+1;game.decoySerial=(game.decoySerial||0)+1;
 game.decoys.push({id:game.decoySerial,start,end,time:0,landed:false});
 recordListenActivity(game,p,"drop");
 return true;
}
export function tickDecoys(game,dt){
 if(game.decoyImpact){game.decoyImpact.remaining-=dt;if(game.decoyImpact.remaining<=0)delete game.decoyImpact;}
 if(!game.decoys?.length)return;
 for(const d of game.decoys){
  d.time+=dt;
  if(!d.landed&&d.time>=DECOY.flight){
   d.landed=true;game.decoyImpact={...d.end,id:d.id,remaining:.5};
   // Real impact, not an imaginary player position. No source ID is sent.
   emitNoise(game,d.end,"drop");
  }
 }
 game.decoys=game.decoys.filter(d=>d.time<DECOY.flight+DECOY.linger);
}
export function decoyPosition(d){
 const t=Math.min(1,d.time/DECOY.flight);
 return {x:d.start.x+(d.end.x-d.start.x)*t,z:d.start.z+(d.end.z-d.start.z)*t,floor:d.end.floor,y:.13+(1-t)*.85+Math.sin(Math.PI*t)*.6};
}
