// Host records only confirmed final-heart contact. The victim receives
// a short local presentation; no position information is sent to others.
import { isHospitalFloor } from "./hospital-plan.js";
import { sight } from "./floor.js";
import { height, RISE } from "./stairs.js";
export const IMPACT_SECONDS=.88;
export function impactFrame(game,cue,seconds){
 if(!cue||seconds<0||seconds>=IMPACT_SECONDS||(!isHospitalFloor(cue.floor)&&![2,3].includes(cue.floor)))return null;
 if(![cue.x,cue.z,cue.gx,cue.gz,cue.gyaw].every(Number.isFinite))return null;
 const base=cue.floor===2?-RISE:0,y=height(cue)-base;
 let angle=Math.atan2(cue.gx-cue.x,cue.gz-cue.z);
 const range=Math.hypot(cue.gx-cue.x,cue.gz-cue.z);
 if(range<.05)angle=cue.gyaw+Math.PI;
 // Put the actual model on the already verified capture ray. At point
 // blank, prefer an unobstructed close side; never move the viewer.
 let dist=Math.min(1.35,Math.max(.72,range));
 const at=(a,d)=>({x:cue.x+Math.sin(a)*d,z:cue.z+Math.cos(a)*d,floor:cue.floor});
 let point=at(angle,dist);
 if(!sight(cue,point,game)){
   const candidate=[angle,angle+Math.PI/2,angle-Math.PI/2,angle+Math.PI].find(a=>sight(cue,at(a,.72),game));
   if(candidate!=null){angle=candidate;dist=.72;point=at(angle,dist);}
   else {point={x:cue.gx,z:cue.gz,floor:cue.floor};dist=range;}
 }
 const eyeY=y+1.51,focusY=y+(cue.type==="blackout"?1.72:cue.type==="doll"?1.60:1.73);
 const lens=[cue.x,eyeY,cue.z,point.x,focusY,point.z,62];
 return {action:"localImpact",floor:cue.floor,lens,from:lens,elapsed:seconds,progress:seconds/IMPACT_SECONDS,
   lamp:.48,angle,point,ghostY:y,impactType:cue.type,impactAge:cue.age||0};
}
