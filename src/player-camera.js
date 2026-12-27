import {vaultLift} from "./roman-wall-geometry.js";
import { height } from "./stairs.js";
import { spectatorClear,hospitalBoom } from "./spectator.js";
import { sight } from "./floor.js";

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
// Same direction as the server's movement, guard aim and flashlight.
export function playerAim(actor,yaw,pitch) {
  yaw=Number.isFinite(yaw)?yaw:0;pitch=clamp(Number.isFinite(pitch)?pitch:0,-1.24,1.24);
  return {
    eye:{x:actor.x,y:height(actor)+vaultLift(actor)+(actor.crouch&&!actor.type?1.13:1.57),z:actor.z},
    direction:{x:-Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)},
    yaw,pitch
  };
}
export function thirdPersonCamera(game,actor,yaw,pitch) {
  const {eye,direction,yaw:angle,pitch:look}=playerAim(actor,yaw,pitch);
  const fallback={position:eye,eye,direction,aim:{x:eye.x+direction.x*6,y:eye.y+direction.y*6,z:eye.z+direction.z*6},distance:0,third:false};
  if(actor.hidden||actor.camera!=null||actor.eliminated)return fallback;
  // A shoulder boom retracts along the requested direction only. Unlike
  // spectator orbit it never rotates to a different side, so aim stays put.
  const boomPitch=clamp(look,-.60,.50),behind=3.0;
  const desired={x:Math.sin(angle)*Math.cos(boomPitch)*behind+Math.cos(angle)*.68,
    y:-Math.sin(boomPitch)*behind+.31,
    z:Math.cos(angle)*Math.cos(boomPitch)*behind-Math.sin(angle)*.68};
  const length=Math.hypot(desired.x,desired.y,desired.z);
  const reach=hospitalBoom(game,actor.floor,eye,desired,length);
  let position=reach?.position??eye,distance=reach?.distance??0;
  if(!reach)for(let d=.05;d<=length+1e-7;d+=.05){
    const t=d/length, at={x:eye.x+desired.x*t,y:eye.y+desired.y*t,z:eye.z+desired.z*t};
    if(!spectatorClear(game,at,actor.floor))break;
    position=at;distance=d;
  }
  // A very short boom intersects the back of the animated model. Keep
  // first-person temporarily until space opens without changing preference.
  if(distance<.95)return fallback;
  return {...fallback,position,distance,third:true,framing:{...fallback.aim,y:fallback.aim.y-.95}};
}

// Free orbit is a presentation preference, never a new world actor or a
// different source of combat/torch aim. Actor yaw uses the native role convention.
export const FREE_ORBIT="free";
export const CAMERA_MODES=[3,1,FREE_ORBIT];
export const nextCameraMode=mode=>CAMERA_MODES[(CAMERA_MODES.indexOf(mode)+1)%CAMERA_MODES.length];
export const orbitAvailable=actor=>!!actor&&!actor.hidden&&actor.camera==null&&!actor.eliminated&&!actor.downed&&!actor.transit&&!actor.hospitalHide&&!(actor.type&&actor.hearts===0);
export function actorAimAngles(actor){
  return {yaw:(Number.isFinite(actor?.yaw)?actor.yaw:0)-(actor?.type?Math.PI:0),pitch:clamp(Number.isFinite(actor?.pitch)?actor.pitch:0,-1.24,1.24)};
}
export function controlAim(view,actor,moving=false){
  if(view.perspective!==FREE_ORBIT||!orbitAvailable(actor))return {yaw:view.yaw,pitch:view.pitch};
  const aim=actorAimAngles(actor);
  // Move relative to the camera just as in the normal third-person mode.
  // Stationary orbit does not rotate the character or re-aim equipment.
  return {yaw:moving?view.yaw:aim.yaw,pitch:aim.pitch};
}
export function freeOrbitCamera(game,actor,yaw,pitch){
  const aim=actorAimAngles(actor),{eye,direction}=playerAim(actor,aim.yaw,aim.pitch);
  const fallback={position:eye,eye,direction,aim:{x:eye.x+direction.x*6,y:eye.y+direction.y*6,z:eye.z+direction.z*6},distance:0,third:false,free:true,...aim};
  if(!orbitAvailable(actor))return fallback;
  yaw=Number.isFinite(yaw)?yaw:aim.yaw;
  pitch=clamp(Number.isFinite(pitch)?pitch:0,-1,.55);
  const boom=2.65, vx=Math.sin(yaw)*Math.cos(pitch),vz=Math.cos(yaw)*Math.cos(pitch),vy=-Math.sin(pitch);
  const reach=hospitalBoom(game,actor.floor,eye,{x:vx*boom,y:vy*boom,z:vz*boom},boom);
  let position=reach?.position??eye,distance=reach?.distance??0;
  // Sweep the optical origin from the actual actor eye. No side-search,
  // teleport, wall penetration, ceiling peek or independent camera flight.
  if(!reach)for(let d=.05;d<=boom+1e-8;d+=.05){
    const at={x:eye.x+vx*d,y:eye.y+vy*d,z:eye.z+vz*d};
    if(!spectatorClear(game,at,actor.floor))break;
    position=at;distance=d;
  }
  if(distance<.95)return fallback;
  const framing={x:actor.x,y:height(actor)+vaultLift(actor)+((actor.crouch&&!actor.type) ? .84 : 1.15),z:actor.z};
  return {...fallback,position,distance,third:true,framing};
}

// A camera on the other side of a body's shoulder must not reveal a
// previously occluded actor. Authorized echo/reveal overlays are unchanged.
export const orbitActorOccluded=(game,viewer,target,echo=false)=>!echo&&!sight(viewer,target,game);
