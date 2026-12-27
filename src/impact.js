// Host records only confirmed final-heart contact. The victim receives a
// short local presentation; no position information is sent to others.
import { isHospitalFloor } from "./hospital-plan.js";
import { clear, sight } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { height, RISE } from "./stairs.js";
export const IMPACT_SECONDS=.88;

// Both the victim-only scare and the terminal capture film stage the same
// shot on a clear ray from the actual victim. Camera never slides sideways.
// Prefer the real attack bearing, even if the catch was point-blank.
export function scareLayout(game,cue,type=cue?.type??game?.ghost?.type){
 if(!cue||!(isHospitalFloor(cue.floor)||(game?.dorm?[1,2,3,4]:[2,3]).includes(cue.floor))||![cue.x,cue.z,cue.gx,cue.gz].every(Number.isFinite))return null;
 const base=isHospitalFloor(cue.floor)?height({...cue,transit:null}):game?.dorm?(cue.floor-3)*RISE:cue.floor===2?-RISE:0;
 const y=height(game?.dorm?{...cue,v2:true}:cue)-base;
 const range=Math.hypot(cue.gx-cue.x,cue.gz-cue.z);
 const facing=range>=.05?Math.atan2(cue.gx-cue.x,cue.gz-cue.z):
   Number.isFinite(cue.gyaw)?cue.gyaw+Math.PI:0;
 const at=(a,d)=>({x:cue.x+Math.sin(a)*d,z:cue.z+Math.cos(a)*d,floor:cue.floor});
 const safe=(angle,dist)=>{
   const p=at(angle,dist);
   return sight(cue,p,game)&&clear(p.x,p.z,p.floor,game?.stage!=="search",cctvUnlocked(game),game);
 };
 let best;
 const angles=[0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,3*Math.PI/4,-3*Math.PI/4,Math.PI].map(a=>a+facing);
 // Leave a clear approach corridor for the model. A nearby wall can
 // shorten the shot, but cannot put the camera or ghost through it.
 for(const angle of angles){
   const far=[1.55,1.35,1.15,.95,.8,.65].find(d=>safe(angle,d));
   if(far!=null&&(!best||far>best.far+.30))best={angle,far};
   if(far>=1.35){best={angle,far};break;}
 }
 // For authored V2 collision, do not stage a visible ghost in solid furniture
 // if a tight corner supplies no clear ray. The story still ends normally.
 if(!best&&game?.dorm)return null;
 if(!best)best={angle:facing,far:Math.max(.05,Math.min(1.55,range))};
 const {angle,far}=best;
 const desired=Math.min(far,Math.max(.68,far-.70));
 let near=far;
 for(let d=far-.05;d>=desired-1e-9;d-=.05){
   if(!safe(angle,d))break;
   near=d;
 }
 if(near-desired<.055&&safe(angle,desired))near=desired;
 const point=at(angle,far);
 const eyeY=y+1.51,faceY=y+({warden:1.90,doll:1.54,blackout:2.04,cursedDoll:.985}[type]??1.90);
 const lens=[cue.x,eyeY,cue.z,point.x,faceY,point.z,58];
 return {angle,point,near,far,ghostY:y,impactType:type??"warden",lens};
}

export function impactFrame(game,cue,seconds){
 if(!cue||seconds<0||seconds>=IMPACT_SECONDS||!Number.isFinite(cue.gyaw))return null;
 const layout=scareLayout(game,cue);
 if(!layout)return null;
 return {...layout,action:"localImpact",floor:cue.floor,from:layout.lens,elapsed:seconds,progress:seconds/IMPACT_SECONDS,
   lamp:.48,impactAge:cue.age||0};
}
