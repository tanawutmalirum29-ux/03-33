import {dormPlan} from "./dorm-scope.js";
import {samePhotoDimension} from "./world-dimension.js";
import {romanVaultAction,beginVault} from "./roman-wall.js";
import { plans } from "./dorm-plan.js";
import { hospitalPlan } from "./hospital-plan.js";
import { hospitalTravel,startTravel,hospitalUtility,utility,leaveHospitalHide } from "./hospital.js";
import { roomLightAction, toggleRoomLight } from "./map-interactions.js";
// Interaction target selection never depends on whether a wardrobe is occupied.
import { roomDoorAction, roomDoorSpec, nearDoor, forceRoomDoor, useRoomDoor, doorClosed } from "./room-door.js";
import { lockers, hideable } from "./storage.js";
import { sight, distance } from "./floor.js";
import { dashing, isCloaked } from "./ghost-powers.js";
import { recoveringAttack, swinging } from "./ghost-combat.js";
import { listening } from "./listen-perk.js";
export const WARDROBE_SEARCH=Object.freeze({reach:1.6,duration:1.25,open:1.4,cooldown:4});
const available=g=>g?.active&&!g.delay&&!g.stun&&!g.frozen&&!dashing(g)&&!swinging(g)&&!recoveringAttack(g)&&!listening(g)&&!isCloaked(g);
const facing=(g,p,cos=.65)=>{
 const dx=p.x-g.x,dz=p.z-g.z,len=Math.hypot(dx,dz);
 return len<.1||Number.isFinite(g.yaw)&&(dx*Math.sin(g.yaw)+dz*Math.cos(g.yaw))>=len*cos;
};
export function wardrobeTarget(game,g,number=null){
 if(game.dorm)return dormPlan(game.dorm,g.floor)?.hides.find(p=>(number==null||p.number===number)&&distance(g,p)<=WARDROBE_SEARCH.reach&&facing(g,p)&&
   sight(g,{...p,x:g.x+(p.x-g.x)*.35,z:g.z+(p.z-g.z)*.35},game))||null;
 if(game.hospital)return hospitalPlan(game.hospital,g.floor).spots.find(q=>q.kind==="hide"&&(number==null||number===q.id)&&distance(g,q)<1.65&&facing(g,q)&&sight(g,q,game));
 return lockers.filter(p=>hideable(p.number)&&Math.floor(p.number/100)===g.floor&&(number==null||p.number===number))
 .map(p=>({number:p.number,x:p.x,z:p.z+.34,floor:g.floor}))
 .filter(p=>distance(g,p)<=WARDROBE_SEARCH.reach&&Math.abs(g.pitch||0)<=.85&&facing(g,p)&&sight(g,p,game))
 .sort((a,b)=>distance(g,a)-distance(g,b))[0]||null;
}
export function ghostInteraction(game,g){
 if(!available(g)||g.breakWall||g.vault)return null;
 const vault=romanVaultAction(game,g);if(vault)return vault;
 if(game.hospital){
  if(g.wardrobeSearch)return {kind:"busy",text:"กำลังค้นที่ซ่อน"};
  const travel=hospitalTravel(game,g);if(travel)return travel;
  const utility=hospitalUtility(game,g,true);
  if(utility?.kind==="door"&&game.hospital.closed[utility.point.door])return utility;
  const target=wardrobeTarget(game,g);
  if(target&&!g.wardrobeCooldown)return {kind:"ghostWardrobe",text:"ค้น"+target.name,number:target.id};
  return utility;
 }

 if(g.wardrobeSearch)return {kind:"busy",text:g.wardrobeSearch.number>=1000?"กำลังค้นใต้เตียง":"กำลังค้นตู้"};
 if(g.doorPush)return {kind:"busy",text:"กำลังพังประตู"};
 const view={...g,yaw:g.yaw-Math.PI};const light=roomLightAction(game,view);if(light)return light;
 const door=roomDoorAction(game,view);
 if(door?.kind==="roomDoor")return door;
 if(door?.kind==="locked"&&doorClosed(game,door.number))return {kind:"doorForce",number:door.number,text:"พังประตู "+door.number};
 if(door)return door;
 const target=wardrobeTarget(game,g);
 if(!target)return null;
 if(g.wardrobeCooldown>0)return {kind:"locked",text:"รอค้นอีก "+Math.ceil(g.wardrobeCooldown)+" วิ"};
 return {kind:"ghostWardrobe",number:target.number,text:target.number>=1000?"ค้นใต้เตียง":"ค้นตู้ "+target.number};
}
export function beginGhostInteraction(game,g,request=true){
 const action=ghostInteraction(game,g);
 if(action?.kind==="vault")return request===true&&beginVault(game,g,action.id);
 if(action?.port)return startTravel(game,g,request);
 if(game.hospital&&request!==true)return false;
 if(game.hospital&&["door","switch"].includes(action?.kind))return utility(game,g,action.point);
 if(action?.kind==="roomLight")return toggleRoomLight(game,{...g,yaw:g.yaw-Math.PI});
 if(action?.kind==="roomDoor")return useRoomDoor(game,{...g,yaw:g.yaw-Math.PI});
 if(action?.kind==="doorForce"){
  const d=roomDoorSpec(action.number,game);
  if(!nearDoor(g,.85,d))return false;
  g.doorPush=d.number;return true;
 }
 if(action?.kind==="ghostWardrobe"){
  g.wardrobeSearch={number:action.number,remaining:WARDROBE_SEARCH.duration,...(game.hospital?{duration:WARDROBE_SEARCH.duration}: {})};
  g.motion=0;return true;
 }
 return false;
}
export function cancelGhostInteraction(g){delete g.doorPush;delete g.wardrobeSearch;}
export function ageGhostInteraction(game,dt){
 const g=game.ghost;
 if(g.wardrobeCooldown>0)g.wardrobeCooldown=Math.max(0,g.wardrobeCooldown-dt);
 if(!g.secondary&&game.wardrobeOpened){game.wardrobeOpened.remaining-=dt;if(game.wardrobeOpened.remaining<=0)delete game.wardrobeOpened;}
}
// Returns true while the ghost commits to a search/force attempt; moving
// away, turning off the target or being stunned cancels without any reveal.
export function tickGhostInteraction(game,g,dt,input){
 if(!g.wardrobeSearch&&!g.doorPush)return false;
 if(!available(g)||input&&Math.hypot(input.forward||0,input.right||0)>.15){cancelGhostInteraction(g);return false;}
 if(g.doorPush){
  const d=roomDoorSpec(g.doorPush,game);
  if(!d||!doorClosed(game,d.number)||!nearDoor(g,.85,d)||!facing(g,d)){delete g.doorPush;return false;}
  if(forceRoomDoor(game,g,dt,d))delete g.doorPush;
  return true;
 }
 const s=g.wardrobeSearch;
 if(!wardrobeTarget(game,g,s.number)){delete g.wardrobeSearch;return false;}
 s.remaining-=dt;
 if(s.remaining>1e-9)return true;
 delete g.wardrobeSearch;g.wardrobeCooldown=WARDROBE_SEARCH.cooldown;
 // Open the actual door whether empty or occupied. No automatic capture;
 // someone found may run, use a ward, or receive help under ordinary rules.
 game.wardrobeOpened={number:s.number,remaining:WARDROBE_SEARCH.open};
 for(const p of Object.values(game.players))if(samePhotoDimension(g,p)&&!p.eliminated&&(p.hidden===s.number||game.hospital&&p.hospitalHide?.id===s.number&&p.hospitalHide.phase==="enter")){
  if(game.hospital&&p.hospitalHide&&!leaveHospitalHide(game,p))continue;
  p.hidden=0;p.hideTime=0;p.ejections=(p.ejections||0)+1;
 }
 return true;
}
