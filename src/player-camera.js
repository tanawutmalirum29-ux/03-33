import { height } from "./stairs.js";
import { spectatorClear,hospitalBoom } from "./spectator.js";

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
// Same direction as the server's movement, guard aim and flashlight.
export function playerAim(actor,yaw,pitch) {
  yaw=Number.isFinite(yaw)?yaw:0;pitch=clamp(Number.isFinite(pitch)?pitch:0,-1.24,1.24);
  return {
    eye:{x:actor.x,y:height(actor)+(actor.crouch&&!actor.type?1.13:1.57),z:actor.z},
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
