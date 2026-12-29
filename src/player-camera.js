import {vaultLift} from "./roman-wall-geometry.js";
import { crossStair } from "./dorm-plan.js";
import { dormClear } from "./dorm-path.js";
import { height } from "./stairs.js";
import { spectatorClear,hospitalBoom } from "./spectator.js";
import { actorSight } from "./floor.js";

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
// The shoulder lens is smaller than a walking body. Sweep it through the
// actual clearance over seats, WCs and low furniture, following world height
// across the stair midpoint instead of jumping a storey with the floor ID.
function dormBoom(game,actor,eye,delta,length,limit){
  if(!game.dorm)return null;
  const at={...eye,floor:actor.floor,v2:true};
  let position=eye,distance=0,floor=actor.floor;
  const end=Math.min(limit,length);
  for(let step=1;distance<end;step++){
    const d=Math.min(step*.05,end);
    at.x=eye.x+delta.x*d/length;at.y=eye.y+delta.y*d/length;at.z=eye.z+delta.z*d/length;
    crossStair(at,position.z);
    const y=at.y-height(at);
    if(y<.28||y>3.12||!dormClear(game,at.x,at.z,at.floor,.14,y))break;
    position={x:at.x,y:at.y,z:at.z};distance=d;floor=at.floor;
  }
  const extension=distance;
  if(distance<1.5){
    // Ease over the head on retraction. Use the floor of the last valid
    // lens sample, even when the shoulder straddles the stair midpoint.
    const t=1-distance/1.5,lift=.72*t*t*(3-2*t);
    const base=height({...position,floor,v2:true});
    const y=Math.min(3.12,position.y+lift-base);
    // A lintel can limit the lift even when there is space below it.
    let safe=y;
    while(safe>position.y-base&&!dormClear(game,position.x,position.z,floor,.14,safe))safe-=.05;
    if(safe>position.y-base){
      position={...position,y:base+safe};
      distance=Math.hypot(position.x-eye.x,position.y-eye.y,position.z-eye.z);
    }
  }
  return {position,distance,extension,floor};
}
// Lift the retracted lens above the shoulders instead of hiding the body.
// Keep the swept XZ endpoint and the same ceiling margin as spectatorClear.
function liftCloseLens(game,actor,eye,position,distance){
  if(game.dorm||distance>=1.5)return {position,distance};
  const t=1-distance/1.5;
  const horizontal=Math.hypot(position.x-eye.x,position.z-eye.z);
  const minimum=horizontal<.96?eye.y+Math.sqrt(.96**2-horizontal**2):position.y;
  const y=Math.min(height({...position,floor:actor.floor})+2.68,Math.max(minimum,position.y+.95*t*t*(3-2*t)));
  const raised={...position,y};
  if(y>position.y&&spectatorClear(game,raised,actor.floor)){
    return {position:raised,distance:Math.hypot(raised.x-eye.x,y-eye.y,raised.z-eye.z)};
  }
  return {position,distance};
}
export function thirdPersonCamera(game,actor,yaw,pitch,limit=Infinity) {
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
  const reach=dormBoom(game,actor,eye,desired,length,limit)??hospitalBoom(game,actor.floor,eye,desired,length);
  let position=reach?.position??eye,distance=reach?.distance??0;
  if(!reach)for(let d=.05;d<=length+1e-7;d+=.05){
    const t=d/length, at={x:eye.x+desired.x*t,y:eye.y+desired.y*t,z:eye.z+desired.z*t};
    if(!spectatorClear(game,at,actor.floor))break;
    position=at;distance=d;
  }
  ({position,distance}=liftCloseLens(game,actor,eye,position,distance));
  if(distance<.05)return fallback;
  // Near a wall look down enough to keep the shoulders in frame. Only
  // framing moves: aim, flashlight and the reticle keep the real eye ray.
  const t=clamp(Math.hypot(position.x-eye.x,position.z-eye.z)/1.55,0,1);
  const blend=t*t*(3-2*t);
  const framing={x:eye.x+direction.x*(.24+5.76*blend),
    y:eye.y-.36+blend*(direction.y*6-.59),z:eye.z+direction.z*(.24+5.76*blend)};
  return {...fallback,position,distance,extension:reach?.extension,floor:reach?.floor??actor.floor,third:true,framing};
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
export const independentCamera=mode=>mode===3||mode===FREE_ORBIT;
export function controlAim(view,actor,moving=false,axes={forward:1,right:0}){
  if(!independentCamera(view.perspective)||!orbitAvailable(actor))return {yaw:view.yaw,pitch:view.pitch};
  const aim=actorAimAngles(actor);
  // Camera-relative joystick/WASD determines the world travel bearing.
  // Idle body and equipment retain their actual facing, independent of
  // where the shoulder/orbit lens is looking.
  return {yaw:moving?view.yaw-Math.atan2(axes.right||0,axes.forward||0):aim.yaw,pitch:aim.pitch};
}
export function movementControls(view,actor,axes,moving=false,explicitAim=false){
  if(explicitAim||!independentCamera(view.perspective)||!orbitAvailable(actor))
    return {yaw:view.yaw,pitch:view.pitch,forward:axes.forward,right:axes.right};
  const aim=controlAim(view,actor,moving,axes);
  return {...aim,forward:moving?Math.min(1,Math.hypot(axes.forward,axes.right)):0,right:0};
}
// While an attack retains its committed body heading, transform camera-
// relative movement into the locked native heading without changing speed
// or the host's locked hit direction.
export function lockedMovementControls(view,actor,axes){
  const aim=actorAimAngles(actor);
  if(!independentCamera(view.perspective))return {...aim,...axes};
  const delta=view.yaw-aim.yaw,c=Math.cos(delta),s=Math.sin(delta);
  return {...aim,forward:c*axes.forward+s*axes.right,right:-s*axes.forward+c*axes.right};
}
// Retain the established swept shoulder/framing geometry, but illuminate and
// aim from the actual body orientation instead of the freely rotated lens.
export function independentThirdPersonCamera(game,actor,yaw,pitch,limit=Infinity){
  const lens=thirdPersonCamera(game,actor,yaw,pitch,limit);
  const aim=actorAimAngles(actor),body=playerAim(actor,aim.yaw,aim.pitch);
  return {...lens,eye:body.eye,direction:body.direction,
    aim:{x:body.eye.x+body.direction.x*6,y:body.eye.y+body.direction.y*6,z:body.eye.z+body.direction.z*6}};
}
export function freeOrbitCamera(game,actor,yaw,pitch,limit=Infinity){
  const aim=actorAimAngles(actor),{eye,direction}=playerAim(actor,aim.yaw,aim.pitch);
  const fallback={position:eye,eye,direction,aim:{x:eye.x+direction.x*6,y:eye.y+direction.y*6,z:eye.z+direction.z*6},distance:0,third:false,free:true,...aim};
  if(!orbitAvailable(actor))return fallback;
  yaw=Number.isFinite(yaw)?yaw:aim.yaw;
  pitch=clamp(Number.isFinite(pitch)?pitch:0,-1,.55);
  const boom=2.65, vx=Math.sin(yaw)*Math.cos(pitch),vz=Math.cos(yaw)*Math.cos(pitch),vy=-Math.sin(pitch);
  const delta={x:vx*boom,y:vy*boom,z:vz*boom};
  const reach=dormBoom(game,actor,eye,delta,boom,limit)??hospitalBoom(game,actor.floor,eye,delta,boom);
  let position=reach?.position??eye,distance=reach?.distance??0;
  // Sweep the optical origin from the actual actor eye. No side-search,
  // teleport, wall penetration, ceiling peek or independent camera flight.
  if(!reach)for(let d=.05;d<=boom+1e-8;d+=.05){
    const at={x:eye.x+vx*d,y:eye.y+vy*d,z:eye.z+vz*d};
    if(!spectatorClear(game,at,actor.floor))break;
    position=at;distance=d;
  }
  ({position,distance}=liftCloseLens(game,actor,eye,position,distance));
  if(distance<.05)return fallback;
  const framing={x:actor.x,y:height(actor)+vaultLift(actor)+((actor.crouch&&!actor.type) ? .84 : 1.15),z:actor.z};
  return {...fallback,position,distance,extension:reach?.extension,floor:reach?.floor??actor.floor,third:true,framing};
}

// Host projection: accept angles only. Rebuild a collision-tested lens from
// the authoritative body. No camera position is accepted from a peer.
const hunterViews=new WeakMap();
export function rememberHunterView(h,input){
  if((input?.viewMode===3||input?.viewMode===FREE_ORBIT)&&Number.isFinite(input.viewYaw)&&Number.isFinite(input.viewPitch)){
    hunterViews.set(h,{mode:input.viewMode,yaw:input.viewYaw,pitch:input.viewPitch});
  }else hunterViews.delete(h);
}
export const cameraOrigin=(lens,actor)=>lens?.third?
  {...lens.position,floor:lens.floor,v2:actor.v2,worldId:actor.worldId}:null;
export function hunterLens(game,h){
  const view=hunterViews.get(h);
  if(!view||!orbitAvailable(h))return null;
  const camera=view.mode===FREE_ORBIT?freeOrbitCamera:thirdPersonCamera;
  const lens=camera(game,h,view.yaw,view.pitch);
  return cameraOrigin(lens,h);
}
export const orbitActorOccluded=(game,viewer,target,echo=false,lens=null)=>
  !echo&&!actorSight(game,viewer,target)&&(!lens||!actorSight(game,lens,target));
