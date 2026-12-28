import * as T from "three";
import { modelPart,pivot } from "./survivors/geometry.js";
import { sampleQuestMotion,followQuestPose } from "./quest-motion.js";
const PI=Math.PI,SIDES=[-1,1],clamp=T.MathUtils.clamp;
function workProp(r,type,limb){
  let obj=(r.questProps??=new Map()).get(type);
  if(obj){if(obj.parent!==limb.wrist)limb.wrist.add(obj);return obj;}
  obj=pivot(limb.wrist,"quest-prop."+type,0,-.047,.034);
  const b=modelPart(obj,r.questMats),metal=0xa5aea9,dark=0x252c2c,orange=0xc47436;
  const cyl=(x,y,z,a,bb,h,c,rz=0,m="plain")=>b.part(new T.CylinderGeometry(a,bb,h,10),x,y,z,c,0,rz,0,m);
  if(type==="fuse"){
    cyl(0,0,.012,.021,.021,.13,0xd7cdae,PI/2);
    for(const s of SIDES){cyl(s*.067,0,.012,.022,.022,.030,metal,PI/2);cyl(s*.086,0,.012,.016,.016,.012,0xb59450,PI/2);}
    b.box(0,.019,.012,.060,.005,.024,0x7e311f);
  }else if(type==="wire"){
    for(const s of SIDES){
      const c=s<0?0xc54a3c:0x355681;
      b.tube([[s*.065,.025,.01],[s*.065,-.034,.037],[s*.015,-.075,.060],[s*.022,-.04,.024]],.009,.009,c);
      cyl(s*.065,.043,.01,.011,.009,.054,metal);
      b.box(s*.064,.064,.010,.026,.024,.03,dark);
    }
  }else if(type==="clipboard"){
    obj.position.set(0,-.09,.036);
    b.box(0,-.025,0,.175,.245,.016,0x735841);
    b.box(0,-.026,.012,.159,.221,.008,0xdbd7bd);
    b.box(0,.068,.019,.076,.027,.018,metal);
    // Text-like paper lines, not puzzle content or hidden hints.
    for(let i=0;i<7;i++)b.box(-.018,-.008-i*.022,.018,.104-(i%3)*.015,.004,.0018,0x655c49);
    b.box(.050,-.081,.021,.042,.034,.008,0x89483c);
  }else if(type==="radio"){
    b.box(0,-.016,.014,.076,.128,.043,dark);
    b.box(0,.020,.038,.047,.027,.008,0x6d9385);
    for(let i=0;i<5;i++)b.box(0,-.038+i*.008,.040,.048,.003,.004,metal);
    cyl(.024,.062,.012,.012,.012,.024,0x828e85);
    cyl(-.021,.119,.012,.005,.008,.145,dark);
    b.box(.041,-.016,.009,.008,.031,.024,orange);
  }else if(type==="tool"){
    cyl(0,0,.015,.019,.019,.105,0x654039,PI/2);
    for(let i=0;i<5;i++)cyl(-.04+i*.02,0,.015,.020,.020,.006,dark,PI/2);
    cyl(.099,0,.015,.005,.005,.13,metal,PI/2);
    b.box(.164,0,.015,.018,.003,.012,metal);
  }else if(type==="crowbar"){
    // Worn red painted shaft with a dark hooked heel, held at one end.
    cyl(.145,0,.012,.015,.015,.48,0x9d392b,PI/2);
    b.box(.397,.027,.012,.038,.075,.038,metal,0,0,-.2);
    b.box(.421,.052,.012,.07,.026,.034,metal,0,0,-.24);
    b.box(-.098,0,.012,.07,.027,.031,dark);
  }else if(type==="bolt-cutter"){
    for(const s of SIDES){
      b.box(.08,0,s*.07,.36,.031,.042,0xe07034,0,0,s*.13);
      b.box(-.09,0,s*.096,.14,.042,.053,dark);
      b.box(.29,0,s*.024,.17,.034,.039,metal,0,0,-s*.18);
    }
    cyl(.223,0,0,.045,.045,.044,dark,PI/2);
  }else if(type==="keycard"){
    b.box(.025,0,.014,.087,.055,.007,0xd5d6ca);
    b.box(.038,.013,.019,.059,.012,.003,0x486566);
    b.box(.004,-.012,.019,.019,.014,.003,0xb59450);
  }else if(type==="flare"){
    cyl(0,0,.013,.022,.022,.184,0x9f362c,PI/2);
    for(const s of SIDES)cyl(s*.095,0,.013,.024,.024,.018,metal,PI/2);
    cyl(.107,0,.013,.018,.018,.012,0xfcc06e,PI/2,"neon");
    b.box(.01,.021,.013,.07,.004,.022,0xd4b49d);
  }else{
    b.box(0,-.012,.009,.095,.10,.035,0x776044);
    b.box(0,.030,.015,.077,.02,.041,metal);
    b.box(0,-.021,.029,.055,.027,.007,0xc6bfa3);
  }
  b.finish();
  if(type==="flare")obj.userData.flareTip=obj.children.find(mesh=>mesh.material===r.questMats.neon);
  r.questProps.set(type,obj);return obj;
}
const _toolAim=new T.Vector3(),_toolX=new T.Vector3(1,0,0);
const _armTarget=new T.Vector3(),_armDir=new T.Vector3(),_armOut=new T.Vector3(),_armUpper=new T.Vector3(),_armFore=new T.Vector3(),_ax=new T.Vector3(),_ay=new T.Vector3(),_az=new T.Vector3(),_armMatrix=new T.Matrix4(),_armQuat=new T.Quaternion(),_oldQuat=new T.Quaternion();
// Solve each arm at its two original bone lengths. The upper link is
// twisted into the elbow bend plane; the forearm bends ONLY at local X,
// never backwards or dislocated. Wrist motion is independent.
function workArm(root,l,p,target,amount,side,grip){
  if(amount<=0)return;
  l.shoulder.rotation.set(0,0,0);
  root.updateWorldMatrix(true,false);
  l.shoulder.worldToLocal(root.localToWorld(_armTarget.set(target.x,target.y,target.z))).sub(l.upper.position);
  const a=p.upperArm,b=p.foreArm,dist=clamp(_armTarget.length(),Math.abs(a-b)+.042,a+b-.012);
  _armDir.copy(_armTarget).normalize();
  if(_armDir.lengthSq()<.1)_armDir.set(0,-1,0);
  const along=(a*a-b*b+dist*dist)/(2*dist);
  // Elbow folds down and slightly outward, not across the rib cage.
  _armOut.set(side*.42,-.9,-.25).addScaledVector(_armDir,-_armDir.dot(_armOut)).normalize();
  if(_armOut.lengthSq()<.1)_armOut.set(side,0,0).addScaledVector(_armDir,-_armDir.x*side).normalize();
  _armUpper.copy(_armDir).multiplyScalar(along).addScaledVector(_armOut,Math.sqrt(Math.max(0,a*a-along*along)));
  _armFore.copy(_armDir).multiplyScalar(dist).sub(_armUpper).normalize();
  _ay.copy(_armUpper).normalize().negate();
  _az.copy(_armFore).addScaledVector(_ay,-_armFore.dot(_ay)).normalize();
  _ax.crossVectors(_ay,_az).normalize();
  _armMatrix.makeBasis(_ax,_ay,_az);
  _armQuat.setFromRotationMatrix(_armMatrix);
  l.upper.quaternion.slerp(_armQuat,amount);
  const bend=Math.acos(clamp(_armUpper.normalize().dot(_armFore),-1,1));
  _oldQuat.setFromAxisAngle(_ax.set(1,0,0),-clamp(bend,.04,2.15));l.elbow.quaternion.slerp(_oldQuat,amount);
  l.wrist.rotation.set(T.MathUtils.lerp(l.wrist.rotation.x,.04,amount),T.MathUtils.lerp(l.wrist.rotation.y,-side*(.72+target.roll*.38),amount),T.MathUtils.lerp(l.wrist.rotation.z,clamp(target.roll,-.43,.43),amount));
  l.fingers.rotation.x=-T.MathUtils.lerp(-l.fingers.rotation.x,clamp(grip,.07,.84),amount);
  l.thumb.rotation.z=-side*clamp(grip*.28,.025,.24);
}
// Expose only the player's actual arms/held prop in first person during
// work. Never render another duplicate avatar or hide the rig parents.
export function firstPersonQuestArms(group,on){
  const r=group?.userData.rig;if(!r||r.firstPersonWork===on)return;
  r.firstPersonWork=on;
  if(on){
    r.hiddenForWork=[];
    group.traverse(node=>{
      if(!node.isMesh)return;
      for(let a=node;a&&a!==group;a=a.parent){
        if(a===r.firstAidGear?.root||a===r.timepiece?.clock||a===r.timepiece?.chain.group)return;
        if(r.limbs.some(l=>l.shoulder===a))return;
      }
      r.hiddenForWork.push([node,node.visible]);node.visible=false;
    });
  }else{
    for(const [node,visible] of r.hiddenForWork||[])node.visible=visible;
    r.hiddenForWork=[];
  }
}

export function prepareHospitalPose(r,state,m,dt){
  const q=state.downed||state.hurt||state.shelter?null:state.questPose;
  m.followedPose=followQuestPose(m.followedPose,q,dt);
  const task=sampleQuestMotion(m.followedPose);
  m.hospitalTask=task;
  if(task){
    m.reach=m.low=m.rescue=m.read=0;
    m.sneak=Math.max(m.sneak,task.crouch*task.amount*2.8);
    m.skill=0;
  }
  if(state.boardingDuck)m.sneak=Math.max(m.sneak,state.boardingDuck);
  if(state.shelter)m.sneak=Math.max(m.sneak,state.shelter.bend||0);
}
export function hospitalPose(r,state,m){
  const {root,limbs,p,job,pelvis,spine,neck,head,cane}=r,task=m.hospitalTask;
  for(const prop of r.questProps?.values()||[])prop.visible=false;
  for(const l of limbs)if(l.can)l.can.visible=!task&&!state.shelter&&!state.boardingDuck&&!m.treatment&&!m.assist;
  if(cane)cane.visible=!task?.two&&!state.shelter&&!(state.boardingDuck>.1);
  if(task){
    spine.rotation.x+=task.bend*task.amount;
    spine.rotation.y+=task.turn*task.amount;
    head.rotation.x+=task.amount*.22;
    for(const [i,target] of [[0,task.L],[1,task.R]]){
      if(job==="blind"&&i===0&&!task.two)continue;
      workArm(root,limbs[i],p,target,task.amount,limbs[i].side,target.grip);
    }
    if(task.prop&&task.amount>.075&&state.questPropsVisible!==false){
      const limb=limbs[task.hand<0?0:1],obj=workProp(r,task.prop,limb);obj.visible=true;
      const aimed=task.prop==="flare"?task.flareAim:task.toolAim;
      if(aimed){
        root.updateWorldMatrix(true,true);
        limb.wrist.worldToLocal(root.localToWorld(_toolAim.set(aimed.x,aimed.y,aimed.z))).sub(obj.position).normalize();
        obj.quaternion.setFromUnitVectors(_toolX,_toolAim);
      }else obj.quaternion.identity();
      if(task.prop==="flare"&&obj.userData.flareTip)obj.userData.flareTip.visible=task.flareLit!==false;
    }
  }
  const boardingDuck=clamp(Number(state.boardingDuck)||0,0,1),boardingSeat=clamp(Number(state.boardingSeat)||0,0,1);
  if(boardingDuck>.05){spine.rotation.x+=.18*boardingDuck;neck.rotation.x+=.08*boardingDuck;}
  if(boardingDuck>.05&&boardingSeat<.8&&!task)workArm(root,limbs[1],p,{x:.17,y:1.08,z:.30,grip:.72,roll:-.15},boardingDuck*(1-boardingSeat),limbs[1].side,.72);
  const shelter=state.shelter;
  if(shelter){
    const bend=shelter.bend||0,prone=shelter.crawl||0,wave=shelter.crawlCycle||0,mix=T.MathUtils.lerp;
    pelvis.position.y=mix(pelvis.position.y,.19,prone);
    pelvis.rotation.x=1.48*prone;
    spine.rotation.x=mix(.20*bend,-.12,prone);spine.rotation.y=.045*wave*prone;
    neck.rotation.x=-.27*prone;head.rotation.x=-.22*prone;
    for(let i=0;i<limbs.length;i++){
      const l=limbs[i],w=i===0?wave:-wave;
      if(prone>.001){
        l.thigh.rotation.set(mix(l.thigh.rotation.x,.08+.22*w,prone),0,.04*l.side*prone);
        l.knee.rotation.x=mix(l.knee.rotation.x,.16+.20*Math.max(0,w),prone);
        l.ankle.rotation.x=mix(l.ankle.rotation.x,-.12,prone);
      }
      l.upper.rotation.x=mix(-.45*bend-(i===1?.80*(shelter.reach||0):0),-1.45+.25*w,prone);
      l.upper.rotation.z=l.side*(.125+.14*prone);l.elbow.rotation.x=mix(-.48-.42*bend,-1.18+.22*w,prone);
      l.wrist.rotation.x=mix(.12,.20,prone);l.wrist.rotation.y=-l.side*(.91-.40*prone);
    }
  }
}
