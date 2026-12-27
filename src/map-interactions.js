import {therapySilent} from "./psychologist-rules.js";
import {dormPlan} from "./dorm-scope.js";
import { rooms, poweredAt } from "./dorm-plan.js";
import { roomsOn, sight } from "./floor.js";
import { circuit, powerLevel, CCTV_ROOM } from "./power.js";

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
   for(const d of dormPlan(game.dorm,p.floor)?.doors??[]){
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
 const bit=lightBit(action.number);game.roomLights^=bit;
 // Preserve only event provenance for the direct local switch effect.
 // The flag is refreshed on every toggle, so unrelated actors still sound.
 if(therapySilent(p,"device"))game.therapyMutedLightBits=(game.therapyMutedLightBits||0)|bit;
 else if(game.therapyMutedLightBits!==undefined)game.therapyMutedLightBits&=~bit;
 return true;
}
