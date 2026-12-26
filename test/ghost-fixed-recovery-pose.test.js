import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {attackRules,DASH_STRIKE_CONTACT} from "../src/ghost-combat.js";
const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
const v=()=>new T.Vector3(), hitDuration=2.8;
const frame=(root,type,attack,extra={},dt=1/120)=>{poseGhost(root,{type,active:true,modelYaw:0,attack,...extra},dt,attack?.remaining??0);root.updateMatrixWorld(true);};
test("Warden skill loads continuously through dash and begins the same sweep immediately, even on an instantaneous hit",()=>{
 const root=makeGhostModel(mats,"warden"),r=root.userData.rig,rules=attackRules({type:"warden"});
 const wrist=()=>r.spine.worldToLocal(r.arms[0].wrist.getWorldPosition(v()));
 frame(root,"warden",{phase:"windup",remaining:rules.windup,fromDash:true},{dash:{phase:"windup",remaining:.35}});
 const initial=wrist();
 frame(root,"warden",{phase:"windup",remaining:0,fromDash:true},{dash:{phase:"travel",distance:7},moving:12});
 const loaded=wrist();
 assert.equal(r.wardenCombat.mode,"dash-load");assert(loaded.distanceTo(initial)>.25);
 for(const d of [6,3,1,.05]){frame(root,"warden",{phase:"windup",remaining:0,fromDash:true},{dash:{phase:"travel",distance:d},moving:12});assert(wrist().distanceTo(loaded)<.005);}
 frame(root,"warden",{phase:"strike",remaining:rules.strike,fromDash:true});
 assert(wrist().distanceTo(loaded)<.005,"start strike directly from the loaded wrist");
 let last=wrist(),furthest=0;
 for(let i=1;i<=18;i++){
   frame(root,"warden",{phase:"strike",remaining:Math.max(0,rules.strike-i/120),fromDash:true});
   const p=wrist();furthest=Math.max(furthest,p.z);assert(p.distanceTo(last)<.29);last=p;
 }
 assert(furthest>.6);
 // Exactly the shared host damage instant is the front-contact pose.
 frame(root,"warden",{phase:"strike",remaining:rules.strike-DASH_STRIKE_CONTACT,fromDash:true},{},0);
 const contact=wrist();
 assert(contact.z>.60&&Math.abs(contact.x+.20)<.12);
 const contactQ=r.arms[0].wrist.getWorldQuaternion(new T.Quaternion());
 frame(root,"warden",{phase:"recovery",outcome:"hit",duration:hitDuration,remaining:hitDuration,strikeElapsed:DASH_STRIKE_CONTACT,fromDash:true},{},0);
 assert(contact.distanceTo(wrist())<.002&&contactQ.angleTo(r.arms[0].wrist.getWorldQuaternion(new T.Quaternion()))<.02);
 const instant=makeGhostModel(mats,"warden"),rig=instant.userData.rig;
 frame(instant,"warden",{phase:"windup",remaining:0,fromDash:true},{dash:{phase:"travel",distance:2}},0);
 const start=rig.spine.worldToLocal(rig.arms[0].wrist.getWorldPosition(v()));
 frame(instant,"warden",{phase:"recovery",outcome:"hit",duration:hitDuration,remaining:hitDuration,strikeElapsed:0,fromDash:true},{},0);
 assert(start.distanceTo(rig.spine.worldToLocal(rig.arms[0].wrist.getWorldPosition(v())))<.005);
 assert(rig.keyStain.last.every(x=>x===1));
 const wall=makeGhostModel(mats,"warden");
 frame(wall,"warden",{phase:"recovery",outcome:"miss",duration:1.44,remaining:1.34,fromDash:true},{dash:{phase:"impact",remaining:.7}});
 assert.equal(wall.userData.rig.wardenCombat.mode,"dash-impact");assert(!wall.userData.rig.keyStain);
});
test("2.8-second hit recovery preserves separate clean motion and ends clean; misses never add a wipe/stain",()=>{
 for(const type of ["warden","doll","blackout"]){
  const root=makeGhostModel(mats,type),r=root.userData.rig;let contact=false,stained=false,prior=null;
  for(let i=0;i<=Math.round(hitDuration*120);i++){
   const age=i/120;
   frame(root,type,{phase:"recovery",outcome:"hit",duration:hitDuration,remaining:Math.max(0,hitDuration-age),strikeElapsed:0});
   const p=type==="doll"?r.syringe.localToWorld(new T.Vector3(0,-.232,0)):r.arms[0].wrist.getWorldPosition(v());
   if(prior)assert(prior.distanceTo(p)<.19,type+" no large pose discontinuity");
   prior=p;
   const bounds=new T.Box3().setFromObject(root,true);
   assert(bounds.min.y>-.01&&bounds.max.y<2.65);
   if(type==="doll"){
    if(r.dollCombat.clean>=.30&&r.dollCombat.clean<=.74){
      const tip=r.head.worldToLocal(p.clone());
      assert(tip.x>=-.035&&tip.x<=.035);assert(Math.abs(tip.y+.065)<.003&&Math.abs(tip.z-.126)<.003);
      assert(r.arms[0].link.position.length()<1e-8);contact=true;
    }
    stained||=r.needleStain?.last>0;
   }else if(type==="warden"){stained||=r.keyStain?.last.some(n=>n>0);contact||=!!r.recoveryIK;}
   else {stained||=(r.clawStain?.clean??2)<2;contact||=!!r.recoveryIK;}
  }
  assert(stained&&contact,type);
  if(type==="doll")assert.equal(r.needleStain.last,0);
  if(type==="warden")assert(r.keyStain.last.every(n=>n===0));
  if(type==="blackout")assert.equal(r.clawStain.clean,2);
  const miss=makeGhostModel(mats,type);
  const duration=attackRules({type}).recovery;
  for(const u of [0,.25,.5,.75,1])frame(miss,type,{phase:"recovery",outcome:"miss",duration,remaining:duration*(1-u)});
  const m=miss.userData.rig;assert(!m.needleStain&&!m.keyStain&&!m.clawStain&&!m.recoveryIK);
  if(type==="doll")assert.equal(m.dollCombat.clean,0);
 }
});
