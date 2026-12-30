import {ravenGear} from "./survivors/raven-gear.js";
import {workJacket} from "./survivors/workwear.js";
import {engineerGear} from "./survivors/engineer.js";
import {kairosGear} from "./survivors/kairos.js";
import {magicianGear} from "./survivors/magician.js";
import {buildFirstAidGear} from "./survivors/first-aid-gear.js";
import {psychologistKnit,psychologistSleeve} from "./survivors/psychologist.js";
import {journalistGear} from "./survivors/journalist.js";
import { electricianGear,electricianGloves,electricianBoots,batchElectrician } from "./survivors/electrician.js";
import { noviceDress, noviceLeg, noviceSleeve } from "./survivors/novice.js";
import { runnerHand } from "./survivors/runner-gear.js";
import { guardHand } from "./survivors/guard-gear.js";
import { layout } from "./survivors/layout.js";
import * as T from "three";
import { sculptFace, sculptHand } from "./human-sculpts.js";
import { modelPart, pivot } from "./survivors/geometry.js";
import { patterns } from "./survivors/patterns.js";
import { medicHand } from "./survivors/medic-gear.js";
import { elderHand } from "./survivors/elder-gear.js";
import { survivorHead } from "./survivors/head.js";
import { dress, leg, sleeve, equipment, workLight } from "./survivors/wardrobe.js";
import { bindClothing } from "./survivors/cloth.js";
import { poseHuman } from "./survivors/motion.js";

export { poseHuman };
export { firstPersonQuestArms } from "./hospital-quest-rig.js";

export function makeHuman(materials,job="runner",color,options={}){
  if(!Object.hasOwn(patterns,job))job="runner";
  const p={...patterns[job],job};
  if(job==="medic"&&options.archiveMother)Object.assign(p,{archiveMother:true,shirt:0x73928f,hair:0x201b20});
  if(job==="guard"&&options.archiveOwner)Object.assign(p,{archiveOwner:true,shirt:0x9b8261,hair:0x352b24,lower:0x37312c});
  const archive=p.archiveMother||p.archiveOwner;
  const fabric=!archive&&job!=="novice"&&job!=="electrician"&&job!=="journalist"&&job!=="psychologist"&&job!=="magician"&&job!=="engineer"&&job!=="roman"&&job!=="kairos"&&job!=="raven"&&materials[job];
  const mats=fabric?{plain:fabric,neon:materials.neon,textured:true}:materials;
  p.atlas=layout(p);
  const root=new T.Group();
  root.name=job;
  const k=p.unit=p.stature/(p.sole-p.top);
  p.waist=p.seat[0][0]+7;
  p.thigh=(p.knee-p.hip)*k;
  p.shin=(p.ankle-p.knee)*k;
  p.upperArm=(p.elbow-p.shoulder)*k;
  p.foreArm=(p.wrist-p.elbow)*k;
  p.hips=p.hipX*k;
  const hipY=(p.sole-p.hip)*k;
  const pelvis=pivot(root,"hips",0,hipY,0);
  const spine=pivot(pelvis,"spine",0,(p.hip-p.waist)*k,0);
  const neck=pivot(spine,"neck",0,(p.waist-p.neck)*k,0);
  const head=pivot(neck,"head",0,(p.neck-p.chin)*k,.012);
  const hem=job==="medic"||job==="blind"||job==="novice"?pivot(pelvis,"coat-hem"):null;
  const limbs=[];
  const r={root,job,p,hipY,pelvis,spine,neck,head,hem,limbs,questMats:materials};
  root.userData.rig=r;
  if(job==="novice")noviceDress(r,mats);else if(job==="psychologist")psychologistKnit(r,mats);else dress(r,mats);
  if(archive||job==="novice"||job==="electrician"||job==="journalist"||job==="psychologist"||job==="magician"||job==="engineer"||job==="roman"||job==="kairos"||job==="raven"){
    r.hair=sculptFace(head,mats,p,job,color,{modelPart,pivot});
  }else r.hair=survivorHead(head,mats,p);
  for(const side of [-1,1]){
    // Model faces +Z. Its anatomical right is on the viewer's left.
    const suffix=side===-1?".R":".L";
    const thigh=pivot(pelvis,"hip"+suffix,side*p.hips);
    const knee=pivot(thigh,"knee"+suffix,0,-p.thigh);
    const ankle=pivot(knee,"ankle"+suffix,0,-p.shin);
    const shoulder=pivot(spine,"clavicle"+suffix,side*.052,(p.waist-p.shoulder)*k);
    const upper=pivot(shoulder,"upper-arm"+suffix,side*(p.armX*k-.052));
    const elbow=pivot(upper,"elbow"+suffix,0,-p.upperArm);
    const wrist=pivot(elbow,"wrist"+suffix,0,-p.foreArm);
    const l={side,thigh,knee,ankle,shoulder,upper,elbow,wrist};
    if(job==="novice"){noviceLeg(r,l,mats);noviceSleeve(r,l,mats);}else{leg(r,l,mats);if(job==="psychologist")psychologistSleeve(r,l,mats);else sleeve(r,l,mats);}
    const scale=job==="novice"?.94:job==="guard"?1.22:job==="psychologist"||job==="engineer"?.96:1.12;
    const hand=job==="runner"?runnerHand(wrist,mats,p,side):
      job==="blind"?elderHand(wrist,mats,p.skin,side):
      job==="medic"&&!archive?medicHand(wrist,mats,p,side):
      job==="guard"&&!archive?guardHand(wrist,mats,p,side):
      sculptHand(wrist,mats,p.skin,side,scale,job,{modelPart,pivot});
    Object.assign(l,hand);
    if(job==="electrician"){electricianGloves(r,l,mats);electricianBoots(r,l,mats);}
    limbs.push(l);
  }
  r.gear=pivot(root,"gear",0,0,0,T.Group);
  r.harness=pivot(r.gear,"harness",0,0,0,T.Group);
  equipment(r,mats);
  if(job==="medic"&&!archive)buildFirstAidGear(r,materials);
  if(job==="electrician")electricianGear(r,mats);
  if(job==="journalist")journalistGear(r,mats);
  if(job==="magician")magicianGear(r,mats);
  if(job==="engineer")engineerGear(r,mats);
  if(job==="roman")workJacket(r,mats);
  if(job==="raven")ravenGear(r,mats);
  if(job==="kairos")kairosGear(r,mats);
  // Keep lamp last for camera, vision and cinematic visibility toggles.
  workLight(r,mats);
  if(job==="electrician"||job==="journalist"||job==="psychologist"||job==="magician"||job==="engineer"||job==="roman"||job==="kairos"||job==="raven")batchElectrician(root);
  bindClothing(r);
  poseHuman(root,{},0,0);
  return root;
}
