import {vaultArc,vaultPhase} from "../roman-wall-geometry.js";
import {prepareRescue,poseRescue} from "./rescue-motion.js";
import {poseKairos,prepareKairos,watchAction} from "./kairos-motion.js";
import {poseVault} from "../vault-pose.js";
import {poseTaskLink,poseTaskLinkShock} from "./engineer.js";
import {prepareTreatment,treatmentBody,treatmentArms} from "./first-aid-motion.js";
import {poseFirstAidGear} from "./first-aid-gear.js";
import { prepareHospitalPose, hospitalPose } from "../hospital-quest-rig.js";
import { poseCamera } from "./journalist.js";
import { poseReassurance } from "./psychologist.js";
import { poseNovicePrayer } from "./novice.js";
import { drinkWeight, drink } from "./runner-drink.js";
import { lensY, lensZ } from "./runner-head.js";
import * as T from "three";
import { gait } from "./gait.js";
import { skinClothing } from "./cloth.js";

const {clamp,lerp,smoothstep}=T.MathUtils;
const {sin,cos,PI}=Math;
const downAxis=new T.Vector3(0,-1,0),shaft=new T.Vector3();
const floorActions=new Set(["pickup","collect","fuse","key","drop","case"]);
const readActions=new Set(["note","clue"]);
const dormActions=new Set(["dormCable","dormTurn","dormArrange","dormScan"]);
const twoHanded=new Set(["pallet","panel","pump","water","camera","fax","radio","repair","rescue","dormCable","dormTurn","dormArrange"]);

function blend(r,state,dt){
  const m=r.motion??={weight:0,run:0,phase:0,heading:0,look:0};
  const ease=dt?1-Math.exp(-dt*13):1;
  const fade=(key,value)=>{m[key]=lerp(m[key]||0,value,ease);};
  let turn=0;
  if(Number.isFinite(state.yaw)){
    if(Number.isFinite(m.yaw)&&dt){
      const d=state.yaw-m.yaw;
      turn=clamp(Math.atan2(sin(d),cos(d))*.056/dt,-.3,.3);
    }
    m.yaw=state.yaw;
  }
  fade("look",turn);
  fade("pitch",clamp(Number(state.pitch)||0,-.64,.57));
  fade("fear",clamp(Number(state.fear)||0,0,1));
  fade("hurt",clamp(Number(state.hurt)||0,0,1));
  const self=state.downed&&Number.isFinite(state.selfRescue)?clamp(state.selfRescue,0,1):null;
  fade("selfRescue",self==null?0:1);
  fade("down",state.downed?1-(self==null?0:.32*smoothstep(self,.55,1)):0);
  fade("sneak",state.crouch&&!state.downed?1:0);
  prepareTreatment(m,state,dt);
  prepareRescue(m,state,dt);
  const aid=!!state.firstAidPose;
  const key=aid?"firstAid":state.rescuing?"rescue":state.repairing?"repair":state.camera?"camera":
    r.timepiece&&watchAction(state.action)?"":state.action;
  const u=Number.isFinite(state.actionProgress)?clamp(state.actionProgress,0,1):.5;
  const amount=aid?0:state.rescuing||state.repairing||state.camera?1:
    dormActions.has(key)?smoothstep(u,0,.23)*(1-smoothstep(u,.76,1)):
    smoothstep(u,0,.36)*(1-smoothstep(u,.62,1));
  if(key){m.action=key;m.progress=u;}
  fade("reach",key?amount:0);
  fade("rescue",key==="rescue"?amount:0);
  fade("low",floorActions.has(key)?amount:0);
  fade("work",dormActions.has(key)?amount:0);
  fade("read",readActions.has(key)?amount:0);
  fade("fall",key==="caught"?amount*(1-m.weight):0);
  fade("photo",state.photoAiming&&!state.downed&&!state.hidden&&!state.questPose&&!aid?1:0);
  fade("therapy",r.job==="psychologist"&&(state.therapy||state.skill)&&!aid&&!state.downed&&!state.hidden&&!state.questPose?1:0);
  const linkSafe=!aid&&!state.downed&&!state.hidden&&!state.questPose&&!state.shelter&&!state.boardingDuck;
  fade("taskLink",r.job==="engineer"&&key==="taskLink"&&linkSafe?amount:0);
  fade("taskLinkShock",linkSafe&&state.taskLinkShock>0?Math.min(1,state.taskLinkShock/.28):0);
  fade("guardDaze",state.guardDaze>0&&!state.downed?Math.min(1,state.guardDaze/.2):0);
  fade("skill",state.skill?1:key==="skill"?amount:0);
  return m;
}

function arms(r,m,t){
  const {job,limbs}=r;
  const {action:a,reach,weight,sneak,run,down,skill,fall,hurt,fear}=m;
  const cycle=m.phase*2*PI,progress=m.progress??0;
  for(const [i,l] of limbs.entries()){
    const s=l.side,cane=job==="blind"&&s<0;
    const pump=-s*cos(cycle-.17)*m.pump*cos(m.heading);
    const active=s>0||twoHanded.has(a);
    // Let the elbow close on the forward swing. The wrist and shoulder
    // follow slightly later, with a smaller arc when sneaking.
    const trail=-s*sin(cycle-.18)*m.pump*cos(m.heading);
    const settle=m.rest*sin(t*2.45+r.p.hips*18-.36*s);
    let arm=.077+pump+.245*run-.12*sneak+.027*settle;
    let elbow=-.16-.20*weight-.91*run-.45*sneak+.32*pump+.085*trail-.028*settle;
    let spread=job==="blind"?.21:job==="guard"?.215:job==="medic"?.199:.19;
    let inward=.025+run*.21,twist=0;
    spread+=.15*sneak+.09*fear;
    if(active&&a&&a!=="firstAid"&&a!=="skill"&&a!=="caught"&&a!=="injured"&&a!=="guardDaze"&&a!=="taskLink"){
      let target=-1.12,bend=-.39;
      if(floorActions.has(a)){target=-.39+.19*progress;bend=-.17-.59*progress;}
      if(readActions.has(a)){target=-.64;bend=-1.38;inward+=.46*reach;}
      if(a==="toggle"||a==="roomDoor"||a==="leave"||a==="hide")target=-1.28+.65*progress;
      if(a==="camera"||a==="stopCamera"){target=-.79;bend=-.93;}
      if(a==="bell"||a==="roomLight")target=-1.16+.23*sin(progress*PI);
      if(a==="water"){target=-1.04+s*.21*sin(progress*PI*2);twist=s*.57*sin(progress*PI*2);}
      if(a==="pump"){target=-.95+.31*cos(progress*PI*4);bend=-.86;}
      if(a==="ward"){target=-1.48;bend=-.2-.76*(1-progress);}
      if(a==="rescue"){const lift=.5+.5*sin(t*4.8);target=-.70-.24*lift+.06*s;bend=-.91+.30*lift;inward+=.15*reach;twist=s*.12;}
      if(a==="repair"||a==="panel")bend=-.56+s*.23*sin(t*9);
      if(a==="fax"||a==="radio")bend=s>0?-1.18:-.42;
      // Dorm V2 host cues: cables/turning/arranging use both arms,
      // scanning uses the right-side reaching pose. These offsets remain
      // visual only and never block movement or the work input.
      if(dormActions.has(a)){
        const stroke=smoothstep(progress,.17,.49)*(1-smoothstep(progress,.65,.95));
        const sweep=sin((progress-.5)*PI);
        if(a==="dormTurn"){
          // Left hand braces the assembly while the right grips and turns.
          target=s<0?-.88:-.87-.14*stroke;
          bend=s<0?-.59:-.78+.20*stroke;
          twist=s<0?-.06:.57*sweep;
        }else if(a==="dormCable"){
          target=s<0?-.91:-.78-.32*stroke;
          bend=s<0?-.59:-.91+.43*stroke;
          inward+=.17*stroke*reach;
        }else if(a==="dormArrange"){
          target=-.68-.16*stroke;
          bend=-.96+.28*stroke;
          inward+=s*sweep*.32*reach;
          twist=-.17*sweep;
        }else{
          target=-.83-.30*stroke;
          bend=-.79+.29*stroke;
          twist=.17*stroke;
        }
      }
      arm=lerp(arm,target,reach);
      elbow=lerp(elbow,bend,reach);
      spread=lerp(spread,dormActions.has(a)?(a==="dormArrange"?.24:.19):.055,reach);
      inward+=.21*reach;
    }
    if(job==="runner"){
      // Limit backswing relative to the torso's forward lean.
      arm-=run*(.24+.16*skill);
      elbow-=.15*skill*run;
      if(l.can){
        elbow-=.225*(1-run);
        spread+=.055+.04*run;
        inward=-.013;
      }
    }
    if(job==="guard"){
      arm=lerp(arm,s>0?-.74:.29,skill);elbow=lerp(elbow,-1.41,skill);
      const daze=m.guardDaze||0;arm=lerp(arm,-.32,daze);elbow=lerp(elbow,-.78,daze);spread+=.25*daze;
    }
    arm-=.42*hurt+.14*fear+.7*fall;
    elbow-=.36*fear+.32*hurt;
    arm=lerp(arm,-1.23+s*.27*cos(cycle)*weight,down);
    elbow=lerp(elbow,-.32,down);
    if(m.selfRescue){arm=lerp(arm,s>0?-.93:-1.35,m.selfRescue);elbow=lerp(elbow,s>0?-.94:-.26,m.selfRescue);inward+=.18*m.selfRescue;}
    if(cane){
      arm=lerp(-.33+.068*pump-.12*skill,-1.15,down);
      elbow=-.51-.16*skill;
      spread=.14;inward=.055;
    }
    l.shoulder.rotation.y=s*(.17*pump-.046*weight-.07*reach);
    l.shoulder.position.y=(r.p.waist-r.p.shoulder)*r.p.unit+.009*fear+.004*sin(t*2.5)+.009*Math.abs(pump)+.006*trail;
    if(l.can){
      l.shoulder.position.y+=m.drink*.032;
      l.shoulder.position.z=m.drink*.006;
    }
    l.upper.rotation.set(clamp(arm,-1.68,1.29),-s*inward,s*spread,"YXZ");
    l.elbow.rotation.x=clamp(elbow,-2.05,-.06);
    if(l.can){
      l.wrist.rotation.set(.025,1.45,-.41+.21*run,"YXZ");
      if(m.drink)drink(r,l,m.drink);
      continue;
    }
    l.wrist.rotation.set(clamp(-elbow*.12+.108*trail+down*.45,-.2,.74),-s*(cane?1.08:1.13-.31*reach)+twist*reach,s*(.09*reach+.072*trail));
    const grip=cane?.78:clamp(.16+.38*run+.23*fear+.44*reach+.035*settle-.05*trail,.06,.83);
    l.fingers.rotation.x=-grip;
    l.thumb.rotation.z=-s*grip*.31;
  }
}

// Work entirely in actor coordinates: room origin, stairs and camera
// transforms must not change the length of the cane or the lamp offset.
function follow(r,object,parent,x,y,z){
  object.position.set(x,y,z);
  object.quaternion.identity();
  for(let node=parent;node!==r.root;node=node.parent){
    object.position.applyQuaternion(node.quaternion).add(node.position);
    object.quaternion.premultiply(node.quaternion);
  }
}
function gear(r,m,t){
  const {job,p,harness,cane,lamp}=r,cycle=m.phase*2*PI;
  follow(r,harness,r.pelvis,0,0,0);
  harness.rotation.x+=.045*m.weight*sin(cycle-.8);
  harness.rotation.z+=.026*m.weight*sin(cycle-1.1);
  if(job==="runner")follow(r,lamp,r.head,0,(p.chin-lensY)*p.unit,lensZ*p.unit);
  else follow(r,lamp,r.spine,job==="guard"?-.115:job==="novice"?.072:.107,(p.waist-p.shoulder)*p.unit-.11,job==="blind"?.114:.104);
  if(cane){
    follow(r,cane,r.limbs[0].wrist,-.004,-.060,.027);
    const y=clamp(cane.position.y-.018,0,1.087);
    const radius=Math.sqrt(Math.max(0,1.087**2-y*y));
    const sweep=lerp(.07+.31*m.weight*sin(cycle-.4)+m.skill*.14*sin(t*6),1.18,m.assist?.weight||m.treatment?.weight||0);
    shaft.set(-radius*sin(sweep),-y,radius*cos(sweep)).normalize();
    // Ren braces on the free hand and sweeps the rigid cane behind
    // the outside hip rather than dragging its tip across the opening.
    if(m.vaultTuck)shaft.set(shaft.x-.26*m.vaultTuck,shaft.y+.76*m.vaultTuck,
      shaft.z-1.82*m.vaultTuck).normalize();
    if(m.vaultTuck&&shaft.y < -y/1.087){
      const scale=radius/(1.087*Math.hypot(shaft.x,shaft.z)||1);
      shaft.set(shaft.x*scale,-y/1.087,shaft.z*scale);
    }
    cane.quaternion.setFromUnitVectors(downAxis,shaft);
  }
}

export function poseHuman(group,state={},dt=1/60,t=0){
  const r=group.userData.rig;
  if(!r)return;
  dt=clamp(Number(dt)||0,0,.1);
  if(Number.isFinite(state.photoPoseTime)){t=state.photoPoseTime;dt=0;}
  const m=blend(r,state,dt);
  prepareHospitalPose(r,state,m,dt);
  if(r.timepiece)prepareKairos(m,state);
  gait(r,m,state,dt,t);
  const {job,spine,neck,head,hair}=r;
  const {run,sneak,down,weight,look,hurt,fall,fear,read,low,rescue,skill,pitch,work}=m;
  const cycle=m.phase*2*PI;
  const breath=sin(t*(2.45+1.7*fear)+r.p.hips*18);
  const base=(job==="blind"?.113:job==="guard"?.036:.015);
  const bend=base+.044*weight*(1-sneak)+.172*run+.32*sneak+.33*low+.16*work+.58*rescue+.33*hurt+.22*fall
    +skill*(job==="guard"?.4:job==="runner"?.056*run:0)+.009*breath;
  spine.rotation.set(lerp(clamp(bend,-.12,.85),job==="medic"?1.64:job==="runner"?1.38:1.33,down),
    -.21*weight*cos(cycle-.1)*cos(m.heading)+look*.46+.1*low,
    -.04*weight*sin(cycle)+m.shift*1.5-.083*hurt+.025*m.fear*sin(t*7));
  const counter=-spine.rotation.x*.68-pitch*.91+.27*read+.26*work+.19*low+.17*rescue+.21*fall;
  neck.rotation.set(counter*.46,look*.52,-.014*weight*sin(cycle-.35));
  head.rotation.set(counter*.54+.013*breath-.021*weight*sin(2*cycle-.6),look-spine.rotation.y*.39+.037*sin(t*1.29)*(1-weight),
    (job==="blind"?.04:0)+.035*fear);
  if(job==="runner"){
    m.drink=drinkWeight(state);
    const tilt=-.475-.27*smoothstep(state.actionProgress??.5,.35,.61)-spine.rotation.x;
    neck.rotation.x=lerp(neck.rotation.x,tilt*.46,m.drink);
    head.rotation.x=lerp(head.rotation.x,tilt*.54,m.drink);
    neck.rotation.y*=1-.78*m.drink;
    head.rotation.y*=1-.78*m.drink;
    // Pivot near the ears, keeping the jaw clear of the fixed collar.
    const lift=clamp(-neck.rotation.x-head.rotation.x,0,1.06);
    head.position.z=.012+.063*sin(lift)+.032*m.drink;
    head.position.y=(r.p.neck-r.p.chin)*r.p.unit+.011*(1-cos(lift))-.023*m.drink;
  }
  if(job==="guard"){const daze=m.guardDaze||0;spine.rotation.x-=.15*daze;head.rotation.z+=.17*daze*sin(t*32);neck.rotation.x-=.12*daze;}
  hair.rotation.set(.12+.39*run+.19*sneak+.22*weight*sin(2*cycle-.87),0,.19*weight*sin(cycle-.9)-look*.81);
  if(job==="runner")hair.rotation.x+=.65*m.drink-.11*run;
  arms(r,m,t);
  if(r.timepiece)poseKairos(r,m,state,t);
  if(job==="novice"&&m.action==="skill"&&!state.downed)poseNovicePrayer(r,m.reach,m.progress);
  if(job==="psychologist"&&!state.downed)poseReassurance(r,m,t);
  if(r.photoCamera&&!state.vault&&!m.assist)poseCamera(r,m,follow);
  poseTaskLink(r,m,state);
  poseTaskLinkShock(r,m,state,t);
  hospitalPose(r,state,m);
  if(m.treatment){
    treatmentBody(r,m);
    treatmentArms(r,m);
  }
  if(m.assist)poseRescue(r,m.assist);
  if(job==="raven"&&state.action==="ravenDodge"&&!state.downed&&!state.vault){
    const w=Math.sin(Math.PI*clamp(state.actionProgress??.5,0,1));
    spine.rotation.x+=.28*w;spine.rotation.z+=.16*w;
    for(const l of r.limbs){l.upper.rotation.x-=.4*w;l.elbow.rotation.x-=.54*w;l.thigh.rotation.x-=.18*w;l.knee.rotation.x+=.25*w;}
  }
  poseVault(r,state);
  if(r.photoCamera&&(state.vault||m.assist))follow(r,r.photoCamera,spine,0,(r.p.waist-r.p.shoulder)*r.p.unit-.19,.157);
  m.vaultTuck=vaultArc(state);m.vaultPhase=vaultPhase(state);
  skinClothing(r,m);
  gear(r,m,t);
  poseFirstAidGear(r,state);
  if(r.photoFlash)r.photoFlash.visible=!!state.photoFlash&&!state.downed&&!m.treatment;
}
