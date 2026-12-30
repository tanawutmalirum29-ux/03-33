import {buildMalphas,poseMalphas} from "./malphas-model.js";
import {buildVelcross,poseVelcross} from "./velcross-model.js";
import {vaultPhase} from "./roman-wall-geometry.js";
import {poseHunterObstacle} from "./hunter-obstacle.js";
import {poseTitleStance} from "./title-stance.js";
import {buildOsman,poseOsman} from "./osman-model.js";
import {poseTaskLinkDetach} from "./task-link-detach-pose.js";
import {buildShadowCrawler,poseShadowCrawler} from "./shadow-crawler-model.js";
import { buildCursedDoll,poseCursedDoll } from "./cursed-doll-model.js";
import { hospitalInspect } from "./hospital-hide-motion.js";
import { dollAction, dollCombatPose } from "./doll-combat-pose.js";
import { wardenCombatPose, wardenKeySwing, wardenWipeContact, wardenKeyStain } from "./warden-combat-pose.js";
import { poseVeil } from "./blackout-veil.js";
import { blackoutCombatPose } from "./blackout-combat-pose.js";
import { advanceBlackout, drapeBlackout } from "./blackout-gait.js";
import { advanceDoll } from "./doll-gait.js";
import { drapeDoll } from "./doll-drape.js";
import { drapeWarden } from "./warden-cloth.js";
import { advanceWarden } from "./warden-gait.js";
import { attackRules } from "./ghost-combat.js";
import * as T from "three";
import { buildWarden } from "./warden-model.js";
import { buildDoll } from "./doll-model.js";
import { buildBlackout } from "./blackout-model.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// 03:33 ghost rigs are rooted at floor level, facing +Z just like the scene.
// Batch rigid surfaces by articulated link + material, never by whole character.
// No per-frame vertices, materials, geometries, particles or timers are created.
const PI = Math.PI;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

function joint(parent, name, x=0, y=0, z=0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

function painter(group, mats, prepare) {
  const batches = new Map();
  function part(geo,x,y,z,color,mat="plain",rx=0,ry=0,rz=0) {
    geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x,y,z);
    prepare?.(geo);
    if(!geo.attributes.tint) {
      const c = new T.Color(color).convertLinearToSRGB();
      const tint = new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<tint.length;i+=3) c.toArray(tint,i);
      geo.setAttribute("tint", new T.BufferAttribute(tint,3));
    }
    if(!batches.has(mat)) batches.set(mat,[]);
    batches.get(mat).push(geo);
  }
  const ball = (x,y,z,a,b,c,color,mat,rx,ry,rz) =>
    part(new T.SphereGeometry(1,14,10).scale(a,b,c),x,y,z,color,mat,rx,ry,rz);
  const box = (x,y,z,w,h,d,color,mat,rx,ry,rz) =>
    part(new T.BoxGeometry(w,h,d),x,y,z,color,mat,rx,ry,rz);
  const cone = (x,y,z,top,bottom,h,color,depth=1,mat,rx,ry,rz) =>
    part(new T.CylinderGeometry(top,bottom,h,18,2).scale(1,1,depth),x,y,z,color,mat,rx,ry,rz);
  const ring = (x,y,z,r,w,color,mat,rx,ry,rz) =>
    part(new T.TorusGeometry(r,w,6,18),x,y,z,color,mat,rx,ry,rz);
  function tube(points,r0,r1,color,mat="plain",steps=9,radial=7) {
    const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const geo = new T.TubeGeometry(path,steps,1,radial,false);
    const pos=geo.attributes.position, c=new T.Vector3();
    for(let i=0;i<=steps;i++) {
      path.getPointAt(i/steps,c);
      const radius=r0+(r1-r0)*i/steps;
      for(let j=0;j<=radial;j++){
        const k=i*(radial+1)+j;
        pos.setXYZ(k,c.x+(pos.getX(k)-c.x)*radius,c.y+(pos.getY(k)-c.y)*radius,c.z+(pos.getZ(k)-c.z)*radius);
      }
    }
    geo.computeVertexNormals();
    part(geo,0,0,0,color,mat);
  }
  // Closed curved profile with elliptical cross sections: fewer visible seams
  // than stacked primitives, asymmetrical folds are built into the cloth.
  // rings = [y, halfWidth, halfDepth, centerZ] from bottom to top.
  function loft(rings,color,fold=.025,tear=0,seed=5,radial=32) {
    const random=rng(seed);
    const jag=Array.from({length:radial},()=>random()*tear);
    const vertices=[], uv=[], index=[];
    for(let i=0;i<rings.length;i++){
      const [y,w,d,z=0]=rings[i];
      for(let j=0;j<=radial;j++){
        const a=j*2*PI/radial, ripple=1+fold*(Math.sin(9*a+.4*i)+.4*Math.cos(5*a-.8*i));
        vertices.push(Math.sin(a)*w*ripple,y+(i===0?jag[j%radial]:0),z+Math.cos(a)*d*ripple);
        uv.push(j/radial,i/(rings.length-1));
        if(i && j){const k=i*(radial+1)+j; index.push(k-radial-2,k-radial-1,k,k-radial-2,k,k-1);}
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geo.setIndex(index); geo.computeVertexNormals();
    part(geo,0,0,0,color);
  }
  function finish() {
    for(const [mat,geos] of batches){
      const mesh = new T.Mesh(mergeGeometries(geos),mats[mat]);
      mesh.name=group.name+":"+mat;
      group.add(mesh);
      geos.forEach(g=>g.dispose());
    }
    batches.clear();
  }
  function vertexCount(mat="plain"){
    let count=0;
    for(const g of batches.get(mat)||[])count+=g.attributes.position.count;
    return count;
  }
  return {part,ball,box,cone,ring,tube,loft,vertexCount,finish};
}

function warden(root,mats) {
  return buildWarden(root,mats,{joint,painter});
}

function doll(root,mats) {
  return buildDoll(root,mats,{joint,painter});
}

function blackout(root,mats){
  return buildBlackout(root,mats,{joint,painter});
}

// Small opaque, unlit pupils follow the articulated head, not a screen-space
// overlay. They retain real scene depth and cannot brighten a silhouette.
function bindHopeEyes(root,rig,type){
  const material=new T.MeshBasicMaterial({color:0xff190b,depthTest:true,depthWrite:true,toneMapped:false});
  const positions={
    warden:[[-.041,.005,.109,.016,.009],[.041,.005,.109,.016,.009]],
    doll:[[-.043,.009,.112,.012,.011],[.043,.007,.112,.012,.011]],
    cursedDoll:[[-.067,.013,.134,.016,.013],[.068,.004,.134,.016,.013]],
    blackout:[[-.039,.005,.122,.019,.007],[.039,.008,.122,.019,.007]],
    shadow:[[-.034,.002,.089,.007,.005],[.034,.002,.089,.007,.005]],
    osman:[[-.046,.058,.101,.010,.006],[.046,.058,.095,.010,.006]],
    malphas:[[-.048,.058,.115,.010,.006],[.048,.058,.115,.010,.006]],
    velcross:[[-.048,.052,.108,.012,.006],[.048,.052,.108,.012,.006]]
  };
  const eyes=new T.Group();eyes.name="hope-extinguished-eyes";eyes.visible=false;
  const pupils=positions[type].map(([x,y,z,w,h])=>{
    const geo=new T.SphereGeometry(1,8,5).scale(w,h,.003).rotateY(Math.sign(x)*.18).translate(x,y,z);
    geo.setAttribute("tint",new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3));
    return geo;
  });
  const eye=new T.Mesh(mergeGeometries(pupils),material);
  eye.userData.hopeEye=true;eyes.add(eye);pupils.forEach(geo=>geo.dispose());
  rig.head.add(eyes);rig.hopeEyes=eyes;
  root.userData.ownedMaterials=[...(root.userData.ownedMaterials||[]),material];
}
const builders={warden,doll,blackout,malphas:(root,mats)=>buildMalphas(root,mats,{joint,painter}),velcross:(root,mats)=>buildVelcross(root,mats,{joint,painter}),osman:(root,mats)=>buildOsman(root,mats,{joint,painter}),cursedDoll:(root,mats)=>buildCursedDoll(root,mats,{joint,painter}),shadow:(root,mats)=>buildShadowCrawler(root,mats,{joint,painter})};
export function makeGhostModel(mats,type="warden"){
  const actual=Object.hasOwn(builders,type)?type:"warden";
  const root=new T.Group();root.name=actual;
  const rig=builders[actual](root,mats);
  // Runtime references are intentionally private to the object (not serialized in snapshots).
  root.userData.rig=rig;
  // Share the same program/textures and every world uniform; only the single
  // per-instance fissure intensity differs from the regular neon material.
  if(rig.fissures&&mats.neon.isShaderMaterial&&mats.neon.uniforms.glowGain){
    const pulse=mats.neon.clone();
    pulse.uniforms={...mats.neon.uniforms,glowGain:{value:1}};
    root.traverse(o=>{if(o.isMesh&&o.material===mats.neon)o.material=pulse;});
    rig.glowGain=pulse.uniforms.glowGain;
    root.userData.ownedMaterials=[pulse];
  }
  rig.type=actual;
  rig.phase=0;rig.speed=0;rig.attack=0;rig.slump=0;
  // Key-ring gravity correction uses reusable scratch values, not a fresh
  // matrix/quaternion allocation every render frame.
  if(actual==="warden"){rig.neck.rotation.order="YXZ";rig.head.rotation.order="YXZ";}
  if(rig.chain)rig.keyPose={parent:new T.Quaternion(),root:new T.Quaternion(),swing:new T.Quaternion(),euler:new T.Euler()};
  poseGhost(root,{active:true},0,0);
  return root;
}

// State-driven local pose only: the host still owns physical position, yaw,
// visibility, stun, gaze, powers and attacks. Frozen pose holds in place.
// t is render time in seconds and dt is the bounded delta in seconds.
export function poseGhost(group,state={},dt=0,t=0){
  const r=group?.userData?.rig;
  if(!r)return;
  const showHopeEyes=state.hopeExtinguished===true&&state.hopeEyesVisible===true;
  if(showHopeEyes&&!r.hopeEyes)bindHopeEyes(group,r,r.type);
  if(r.hopeEyes)r.hopeEyes.visible=showHopeEyes;
  if(r.type==="malphas"){poseMalphas(r,state,dt,t);poseTaskLinkDetach(r,state,dt);poseHunterObstacle(r,state);return;}
  if(r.type==="velcross"){poseVelcross(r,state,dt,t);poseTaskLinkDetach(r,state,dt);poseHunterObstacle(r,state);return;}
  if(r.type==="osman"){poseOsman(r,state,dt,t);poseTaskLinkDetach(r,state,dt);poseHunterObstacle(r,state);return;}
  if(r.type==="shadow"){poseShadowCrawler(group,state,dt,t);poseTaskLinkDetach(r,state,dt);return;}
  if(state.frozen&&r.type!=="cursedDoll")return;
  dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
  const movement=typeof state.moving==="number"? Math.max(0,state.moving) : state.moving ? 1.35 : 0;
  const targetSpeed=state.stun||state.delay||state.active===false?0:clamp(movement/1.9,0,1.6);
  const blend=dt?1-Math.exp(-9*dt):1;
  r.speed+=(targetSpeed-r.speed)*blend;
  const rules=attackRules(state);
  const attack=state.active!==false&&!state.stun?(state.attack?.phase==="strike"?1:
    state.attack?.phase==="windup"?clamp((state.windup||0)/rules.windup,0,1)*.65:
    clamp((state.windup||0)/.65,0,1)):0;
  r.attack+=(attack-r.attack)*blend;
  r.slump+=((state.stun?1:0)-r.slump)*blend;
  const isDoll=r.type==="doll", isSmoke=r.type==="blackout";
  r.phase+=dt*(isDoll?2.8:isSmoke?1.3:1.0)*(0.35+2.1*r.speed);
  const yaw=state.modelYaw??((group.parent?.rotation.y||0)+group.rotation.y);
  if(r.type==="cursedDoll"){poseCursedDoll(r,state,dt,t);poseTaskLinkDetach(r,state,dt);return;}
  if(isDoll){
    const action=dollAction(r,state,yaw);
    const gait=advanceDoll(r,state,dt,yaw,action);
    if(action)dollCombatPose(r,action);
    poseTaskLinkDetach(r,state,dt);
    poseHunterObstacle(r,state);
    if(state.vault||state.breakWall)for(const [i,l] of r.legs.entries()){
      gait.legs[i].knee.copy(l.knee.position).applyQuaternion(l.hip.quaternion).add(l.hip.position);
    }
    drapeDoll(r,gait,dt,yaw+r.motion.rotation.y,!!(state.vault||state.breakWall),vaultPhase(state));
    return;
  }
  const gait=r.type==="warden"?advanceWarden(r,state,dt,t,yaw):null;
  const glide=isSmoke?advanceBlackout(r,state,dt,t,yaw):null;
  const cycle=gait?gait.cycle:glide?glide.clock:r.phase;
  const stride=Math.sin(cycle), pulse=Math.sin(r.phase*.73), active=state.active!==false?1:.35;
  const s=r.speed, reach=r.attack;
  const dashLean=state.dash?.phase==="windup"?.24:state.dash?.phase==="travel"?.42:state.dash?.phase==="impact"?-.23:0;
  const portrait=!!state.portrait;
  const targetYaw=clamp(state.lookYaw||0,-.78,.78);
  const targetPitch=clamp(state.lookPitch??-(state.pitch||0),-.35,.32);

  if(!gait&&!glide)r.motion.position.y=isSmoke ? .09+.047*pulse+.045*Number(!!state.power) :
    .012+Math.abs(stride)*s*.012;
  if(!gait&&!glide)r.pelvis.rotation.set(0,stride*s*.08,stride*s*.025);
  r.spine.rotation.set((isSmoke?.095+.027*pulse:.095-reach*.12)+dashLean,
    gait?-gait.twist*.82:-stride*s*.10,gait?gait.sway*.7:Math.sin(r.phase*.7)*.017);
  if(gait)r.spine.rotation.x+=.12*gait.run+.045*gait.footfall*gait.weight;
  if(glide){r.spine.rotation.x+=glide.leanX;r.spine.rotation.z+=glide.leanZ;r.spine.rotation.y+=.07*glide.localX;}
  r.neck.rotation.set(targetPitch*.33+(r.type==="warden"?-.064:0), targetYaw*.33, 0);
  r.head.rotation.set(targetPitch*.67+(isSmoke?0:reach*.08)-(glide?.leanX??0)*.42,
    targetYaw*.67+(isSmoke?.15*Math.sin(r.phase*.41):.075*Math.sin(r.phase*.62))*active,
    isSmoke?-.032+.052*Math.sin(r.phase*.63):.027*Math.sin(r.phase*.78));
  if(r.skirt&&!gait)r.skirt.rotation.set(-.025*stride*s, .045*stride*s, .025*stride*s);
  if(r.hair)r.hair.rotation.set(gait?.08*gait.weight*Math.sin(cycle-.5):.10*stride*s,-.055*Math.sin(r.phase*.9),.04*pulse);
  if(r.chain&&!r.keyPose)r.chain.rotation.set(.10*stride*s+.08*pulse, .12*stride*s,.065*stride);
  if(r.keys)r.keys.rotation.set(.06*stride*s+.05*reach,.06*pulse,.09*stride*s);
  if(r.fissures){
    // Pulse only this actor’s eyes, fissures and airborne embers.
    if(r.glowGain)r.glowGain.value=.48+.30*(.5+.5*Math.sin(r.phase*2.9))+.12*Math.sin(r.phase*6.1)**2+.42*Number(!!state.power)+.25*reach;
    r.fissures.visible=true;
  }

  for(let i=0;i<r.arms.length;i++){
    const a=r.arms[i], side=a.side;
    const phase=cycle+i*PI, wave=Math.sin(phase);
    if(isSmoke){
      // Float with the arms trailing, then reach into the direction
      // of pursuit. At speed the clavicles lead the heavier forearms.
      const drift=Math.sin(phase*.63+(i===0?.28:1.05)),{weight,run,localX,localZ}=glide;
      const drive=Math.max(0,localZ)*run,lead=i===0?1:.54;
      a.clavicle.rotation.set(0,-side*(.08*weight+.24*lead*drive),side*(.04*wave+.11*run));
      a.shoulder.rotation.set((i===0?-.038:.04)+.112*drift*(.43+weight)+.16*localZ-.25*run-.91*lead*drive,
        .065*side+.14*localX,side*(.375+.052*drift+.048*Math.abs(localX)+.053*weight));
      a.elbow.rotation.set(-.26-.12*drift-(i===0?.47:.32)*run,side*.04,side*.17);
      a.wrist.rotation.set(.10+.13*drift+.15*run,-side*.94+.085*localX,-side*(.47+.10*run));
      a.fingers.rotation.x=-.055+.072*Math.sin(phase*.75)+.23*run;
    }else{
      const holding=i===0,walk=gait?.weight??s,run=gait?.run??0;
      // Asymmetrical weight and slightly stooped shoulders: the key arm
      // hangs almost straight; the free hand trails behind the torso.
      a.shoulder.rotation.set((holding?-.05:.075)+(holding?.16:.29)*wave*walk*(1+.20*run)-(holding?.11:.30)*run,side*.06,side*(holding?.205:.19));
      a.elbow.rotation.set((holding?-.045:-.08)-(holding?.055:.14)*wave*walk-(holding?.10:.50)*run,0,0);
      // Local +Z is the palm and the thumb is on the outer X edge.
      // Rotate the palms toward the thighs, thumb pointing forward.
      a.wrist.rotation.set((holding?-.025:.10)+(holding?.04:.10)*pulse,-side*(holding?1.10:.83),side*.025);
      a.fingers.rotation.x=holding?.02:clamp(.16+.17*Math.sin(phase*.61),.04,.68);
    }
  }
  if(portrait)poseTitleStance(r,state,t);
  let wardenAction=null;
  if(r.type==="warden"){
    wardenAction=wardenCombatPose(r,state,dt);
    poseHunterObstacle(r,state);
    drapeWarden(r,gait,state);
  }
  if(glide){
    blackoutCombatPose(r,state);
    poseVeil(group,r,state,dt);
    poseHunterObstacle(r,state);
    drapeBlackout(r,glide,state);
  }
  if(r.keyPose){
    const k=r.keyPose;
    wardenKeySwing(group,r,wardenAction||state.breakWall||state.vault,dt,gait?gait.pendulumX+.012*pulse:.07*stride*s+.015*pulse,
      1.48+.08*stride*(gait?.weight??s),gait?gait.pendulumZ+.012*pulse:.07*stride*s+.02*pulse);
  }
  if(r.type==="warden"){wardenWipeContact(r,wardenAction);wardenKeyStain(r,wardenAction);}
  if(!gait)for(let i=0;i<r.legs.length;i++){
    const l=r.legs[i], wave=Math.sin(cycle+i*PI), strideAmp=.10;
    // Knees flex only in the backward direction and hands preserve rigid lengths.
    const hipX=wave*s*strideAmp;
    const kneeX=Math.max(0,-wave*s*.16);
    l.hip.rotation.set(hipX,0,0);
    l.knee.rotation.x=kneeX;
    l.foot.rotation.x=clamp(-hipX-kneeX,-.35,.25);
  }
  if(r.legs.length&&!gait){
    // Keep at least one sole at the floor as the knees bend. This corrects
    // the visual rig only; the authoritative physics position is unchanged.
    let floor=Infinity;
    for(const l of r.legs){
      const hip=l.hip.rotation.x,knee=l.knee.rotation.x;
      const y=r.pelvis.position.y + l.x*Math.sin(r.pelvis.rotation.z) -
        l.upperLen*Math.cos(hip) - l.lowerLen*Math.cos(hip+knee);
      floor=Math.min(floor,y);
    }
    r.motion.position.y=clamp(-floor,-.075,.035);
  }
  const inspect=hospitalInspect(state.wardrobeSearch);
  if(inspect){
    // Hood/head/torso lower toward the bed or cabinet without moving the
    // authoritative hunter root. Keep the held prop attached to its wrist.
    r.motion.position.y-=.07*inspect;
    r.spine.rotation.x+=.78*inspect;
    r.neck.rotation.x+=.17*inspect;
    r.head.rotation.x+=.24*inspect;
    for(const [i,arm] of r.arms.entries()){
      arm.shoulder.rotation.x-= (i===0?.40:.76)*inspect;
      arm.elbow.rotation.x-= .50*inspect;
    }
  }
  if(r.smoke&&!glide) for(let j=0;j<r.smoke.length;j++){
    const g=r.smoke[j], a=r.phase+j*1.26;
    // Trailing smoke undulates and opens during an attack, but the lowest
    // tips remain above the floor and the authoritative root never moves.
    g.rotation.set(.055*Math.sin(a)-.10*s,.23*Math.sin(a*.61),.07*Math.cos(a));
    g.scale.set(1+.12*Math.sin(a)+.09*reach,.97+.054*Math.cos(a),1+.09*Math.cos(a)+.10*reach);
  }
  if(r.sparks&&!glide) for(let j=0;j<r.sparks.length;j++){
    const g=r.sparks[j], a=r.phase*(.62+j*.18)+j*2.1;
    g.rotation.y=a;
    g.position.y=.83+.11*Math.sin(a);
    g.scale.setScalar(.84+.14*Math.cos(a*2.2)+.08*Number(!!state.power));
  }
  poseTaskLinkDetach(r,state,dt);
}
