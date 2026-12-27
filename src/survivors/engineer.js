// Systems engineer: original workwear, safety hat and a diagnostic wrist
// console. Geometry is batched once and follows the existing articulated
// rig; the console isn't a gameplay item and never enters inventory.
import * as T from "three";
import {modelPart,pivot} from "./geometry.js";
import {reachFromChest} from "./reach.js";

import {workJacket} from "./workwear.js";
const steel=0x8b9a97,highvis=0xd1b742;
export function engineerGear(r,mats){
 workJacket(r,mats);
 // Console on the dorsum of the left wrist. Both hands remain usable
 // for pickups/tree rig/quest animations. Beacon lights during link cue.
 const wrist=r.limbs[1].wrist;
 const reader=r.engineerReader=pivot(wrist,"engineer-diagnostic-reader",0,.019,-.042,T.Group);
 const c=modelPart(reader,mats);
 c.box(0,0,.001,.064,.081,.023,0x293c3a);
 c.box(0,0,-.013,.056,.066,.007,steel);
 c.box(0,.001,-.017,.047,.054,.005,0x142d31);
 c.box(-.015,-.025,-.020,.010,.009,.003,highvis);
 c.box(.015,-.025,-.020,.010,.009,.003,0x729087);
 c.tube([[-.019,.007,-.020],[-.008,.007,-.020],[-.001,.018,-.020],[.006,-.003,-.020],[.014,.008,-.020],[.020,.008,-.020]],.0019,.0019,0x75b5af);
 c.finish();
 const light=r.engineerLinkGlow=pivot(reader,"engineer-link-led",0,.022,-.021,T.Group);
 const led=modelPart(light,mats);led.box(0,0,0,.038,.006,.003,0x71ecd0,0,0,0,"neon");led.finish();light.visible=false;
}

const {smoothstep,clamp}=T.MathUtils;
export function poseTaskLink(r,m,state){
 const w=r.job==="engineer"?clamp(m.taskLink||0,0,1):0;
 if(r.engineerLinkGlow)r.engineerLinkGlow.visible=w>.15&&!state.downed&&!state.hidden&&!state.questPose&&!state.firstAidPose;
 if(w<.001||state.downed||state.hidden||state.questPose||state.firstAidPose||state.shelter)return;
 // Lift the reader to the chest, turn the display upward and bring the
 // opposite hand over it; authored chest-space IK retains bone lengths.
 const press=smoothstep(m.progress??.5,.24,.48)*(1-smoothstep(m.progress??.5,.60,.80));
 r.head.rotation.x+=.19*w;r.head.rotation.z+=.038*w;
 reachFromChest(r,r.limbs[1],.095,-.155,.294,[-.96,.04,.28],[.08,-1,.08],w,.17);
 reachFromChest(r,r.limbs[0],-.042+.043*press,-.035-.035*press,.275,[.91,-.40,.10],[.14,-.23,1],w,.13);
}

// Any affected survivor can recoil from a synced shock cue. This is a
// presentation overlay only: gait, translation, hitboxes and rules stay
// untouched. Actual treatment/downed/quest poses always retain priority.
export function poseTaskLinkShock(r,m,state,t){
 const w=clamp(m.taskLinkShock||0,0,1);
 if(w<.001||state.downed||state.hidden||state.questPose||state.firstAidPose||state.shelter||state.boardingDuck)return;
 const shake=Math.sin(t*31.4),pulse=.5+.5*Math.sin(t*23.7);
 r.spine.rotation.x-=.10*w;r.spine.rotation.z+=.075*w*shake;r.head.rotation.x-=.10*w;
 r.head.rotation.z+=.10*w*shake;
 for(const l of r.limbs){
  const s=l.side;
  reachFromChest(r,l,s*(.23+.028*pulse),-.155+.007*shake,.25,[s*.6,.25,-.79],[-s*.32,.3,1],w*.77,.56);
  l.wrist.rotation.z+=s*w*.09*shake;
 }
}
