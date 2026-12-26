import { hospitalInspect } from "./hospital-hide-motion.js";
import { dollCombatPose } from "./doll-combat-pose.js";
import { wardenCombatPose, wardenKeySwing, wardenWipeContact, wardenKeyStain } from "./warden-combat-pose.js";
import { recoveryPose, wipeContact } from "./ghost-recovery-pose.js";
import { advanceBlackout } from "./blackout-gait.js";
import { advanceDoll } from "./doll-gait.js";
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
const PI = Math.PI, sides = [-1, 1];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

function joint(parent, name, x=0, y=0, z=0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

function painter(group, mats) {
  const batches = new Map();
  function part(geo,x,y,z,color,mat="plain",rx=0,ry=0,rz=0) {
    geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x,y,z);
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
  function tube(points,r0,r1,color,mat="plain",steps=9) {
    const path = new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const radial = 7;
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
  return {part,ball,box,cone,ring,tube,loft,finish};
}

function cracks(b, paths, color=0x2a2020){
  for(const path of paths) b.tube(path,.0025,.0012,color);
}
function sleeve(b,length,upper,lower,color) {
  b.loft([[-length,lower,lower*.91],[-length*.74,lower*1.08,lower],
    [-length*.35,upper*.91,upper*.9],[-.02,upper,upper*.98],[.055,upper*.72,upper*.72]],color,.035,0,12,20);
}

// Arms have separate shoulder, elbow, wrist, plus flexing finger links.
// The narrow tapered joints overlap only at their intended sockets.
function leg(parent,mats,side,x,upperLen,lowerLen,colors,kind){
  const hip=joint(parent,side<0?"hip.L":"hip.R",x,0,0);
  const a=painter(hip,mats), [cloth,skin,shoe]=colors;
  const r=kind==="doll"?.057:.045;
  // The Warden skirt is opaque and floor-length. Keep both segment
  // joints for IK without rendering body surfaces hidden by the dress.
  if(kind!=="warden")sleeve(a,upperLen-.02,r,r*.67,cloth);
  a.finish();
  const knee=joint(hip,side<0?"knee.L":"knee.R",0,-upperLen,0);
  const b=painter(knee,mats);
  if(kind!=="warden"){
    b.ball(0,0,0,r*.76,r*.76,r*.75,kind==="doll"?0x473b36:cloth);
    sleeve(b,lowerLen-.01,r*.70,r*.48,skin);
  }
  if(kind==="doll") cracks(b,[[[0,-.075,.038],[.021,-.125,.031],[.014,-.19,.029]]]);
  b.finish();
  const foot=joint(knee,side<0?"ankle.L":"ankle.R",0,-lowerLen,0);
  const c=painter(foot,mats);
  c.ball(0,.048,.039,.059,.048,.108,shoe);
  c.box(0,.012,.035,.105,.024,.188,0x221c1b);
  if(kind==="doll") {
    c.tube([[-.049,.071,.035],[0,.085,.048],[.049,.071,.035]],.009,.009,0x50352f);
    c.ball(.043,.073,.045,.011,.012,.008,0x998778);
  }
  c.finish();
  let boot=null;
  if(kind==="warden"){
    // A short, flexible dark gaiter is attached to the shoe. Its hidden top
    // is tucked under the dress by locomotion; no detached shin can emerge.
    boot=joint(foot,"boot.cuff");
    const shaft=painter(boot,mats);
    shaft.loft([[.025,.035,.032],[.06,.032,.029],[.105,.029,.027],[.15,.027,.026],[.20,.026,.025]],shoe,.015,0,17,14);
    shaft.finish();
  }
  return {hip,knee,foot,boot,upperLen,lowerLen,x};
}

function warden(root,mats) {
  return buildWarden(root,mats,{joint,painter,leg});
}

function doll(root,mats) {
  return buildDoll(root,mats,{joint,painter});
}

function blackout(root,mats){
  return buildBlackout(root,mats,{joint,painter});
}

const builders={warden,doll,blackout};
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
  if(state.frozen)return;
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
  const gait=r.type==="warden"?advanceWarden(r,state,dt,t,yaw):isDoll?advanceDoll(r,state,dt,t,yaw):null;
  const glide=isSmoke?advanceBlackout(r,state,dt,t,yaw):null;
  const cycle=gait?gait.cycle:glide?glide.clock:r.phase;
  const stride=Math.sin(cycle), pulse=Math.sin(r.phase*.73), active=state.active!==false?1:.35;
  const s=r.speed, reach=r.attack, stun=r.slump;
  const dashLean=state.dash?.phase==="windup"?.24:state.dash?.phase==="travel"?.42:state.dash?.phase==="impact"?-.23:0;
  const portrait=state.portrait&&r.type==="warden";
  const targetYaw=clamp(state.lookYaw||0,portrait?-1.37:-.78,portrait?1.37:.78);
  const targetPitch=clamp(state.lookPitch??-(state.pitch||0),-.35,portrait?.48:.32);
  const jerk=isDoll?(gait?.jolt??0)*5:0;
  const twitch=isDoll?(gait?.jolt??0)*4:0;

  if(!gait&&!glide)r.motion.position.y=isSmoke ? .09+.047*pulse+.045*Number(!!state.power) :
    (isDoll?.006:.012)+Math.abs(stride)*s*.012;
  if(!gait&&!glide)r.pelvis.rotation.set(0,stride*s*(isDoll?.058:.08),stride*s*.025);
  r.spine.rotation.set((isSmoke?.30+.03*pulse:isDoll?.085:portrait?.13:.095)+stun*.27-reach*.12+dashLean,
    gait?-gait.twist*.82+(portrait?-.23:0):-stride*s*.10+(portrait?-.23:0),isDoll?-.035+jerk*.038+(gait?.sway??0)*.4:(portrait?.035:0)+(gait?gait.sway*.7:Math.sin(r.phase*.7)*.017));
  if(gait)r.spine.rotation.x+=(isDoll?.17:.12)*gait.run+.045*gait.footfall*gait.weight;
  if(glide){r.spine.rotation.x+=glide.leanX;r.spine.rotation.z+=glide.leanZ;r.spine.rotation.y+=.07*glide.localX;}
  r.neck.rotation.set(targetPitch*.33+(isDoll?.055:r.type==="warden"?.045:0), targetYaw*.33, isDoll?-.105:0);
  r.head.rotation.set(targetPitch*.67+stun*.12+reach*.08+(isDoll?.08+.065*twitch:0)-(glide?.leanX??0)*.42,
    targetYaw*.67+(isDoll?.20*jerk:isSmoke?.15*Math.sin(r.phase*.41):.075*Math.sin(r.phase*.62))*active,
    isDoll?-.30+.155*jerk+(gait?.tilt??0):isSmoke?-.11+.075*Math.sin(r.phase*.63)-.10*stun:(portrait?-.025:0)+.027*Math.sin(r.phase*.78)-.10*stun);
  if(r.skirt&&!gait)r.skirt.rotation.set(-.025*stride*s, .045*stride*s, .025*stride*s);
  if(r.hair)r.hair.rotation.set(gait?.08*gait.weight*Math.sin(cycle-.5):.10*stride*s,-.055*Math.sin(r.phase*.9),.04*pulse);
  if(r.chain&&!r.keyPose)r.chain.rotation.set(.10*stride*s+.08*pulse, .12*stride*s,.065*stride);
  if(r.keys)r.keys.rotation.set(.06*stride*s+.05*reach,.06*pulse,.09*stride*s);
  if(r.fissures){
    // Crack positions remain on the sculpted skin, and the eye/limb
    // emissive material pulses together with the embers.
    if(r.glowGain)r.glowGain.value=.48+.30*(.5+.5*Math.sin(r.phase*2.9))+.12*Math.sin(r.phase*6.1)**2+.42*Number(!!state.power)+.25*reach;
    r.fissures.visible=true;
  }

  for(let i=0;i<r.arms.length;i++){
    const a=r.arms[i], side=a.side;
    const phase=cycle+i*PI, wave=Math.sin(phase);
    if(isSmoke){
      // Uneven pendulous arms and circling hooked claws. In pursuit the
      // torso pitches toward the victim, while the hands swing forward.
      const drift=Math.sin(phase*.63+(i===0?.28:1.05)),drive=glide?.weight??0,run=glide?.run??0;
      // Hands trail when gliding slowly, extend into a stalking lean at
      // speed, and retain the existing independent attack reach.
      const direction=glide?.localZ??0,lateral=glide?.localX??0;
      const pursuit=Math.max(0,direction)*run;
      a.shoulder.rotation.set((i===0?.11:.20)+.095*drift*(.4+drive)-.16*direction-(i===0?.25:.10)*run-(i===0?.29:.04)*pursuit-.91*reach,
        .065*side+.09*lateral,side*(.19+.055*drift+.045*Math.abs(lateral)+.11*reach));
      a.elbow.rotation.set(-.11-(i===0?.27:.13)*run-.32*reach-.08*drift,side*.04,0);
      a.wrist.rotation.set(.06+.12*drift+.14*run+.29*reach,-side*.74+.085*lateral,side*.065);
      a.fingers.rotation.x=clamp(.06+.12*Math.sin(phase*.75)+.22*run+.44*reach,-.08,.72);
    }else if(isDoll){
      // Horribly abrupt, segmented puppet gait; the nurse raises its syringe.
      const needle=i===0;
      const walk=gait?.weight??s,run=gait?.run??0;
      // Needle arm stays braced; the empty arm counter-swings from its shoulder,
      // with a slight hinge rebound on footfall. Keep attack offsets unchanged.
      const swing=Math.sin(phase-.35);
      a.shoulder.rotation.set((needle?-.20:.14)+(needle?.075:.33)*swing*walk-(needle?.09:.14)*run,.05*side,side*(.21+.055*jerk));
      a.elbow.rotation.set(needle?-.46-.06*swing*walk:-.27-.20*swing*walk-.18*run,0,0);
      a.wrist.rotation.set(needle?.15-.035*swing*walk:jerk*.16,side*.06,needle?.42:side*.09);
      a.fingers.rotation.x=needle?-.03:clamp(.10+.10*jerk,0,.68);
    }else{
      const holding=i===0,walk=gait?.weight??s,run=gait?.run??0;
      // Asymmetrical weight and slightly stooped shoulders: the key arm
      // hangs almost straight; the free hand trails behind the torso.
      a.shoulder.rotation.set((holding?-.05:.17)+(holding?.16:.29)*wave*walk*(1+.20*run)+stun*.13-(holding?.11:.30)*run+(portrait&&!holding?.07:0),side*.06,side*(holding?.155:.15));
      a.elbow.rotation.set((holding?-.045:-.08)-(holding?.055:.14)*wave*walk-(holding?.10:.50)*run,0,0);
      // Local +Z is the palm and the thumb is on the outer X edge.
      // Rotate the palms toward the thighs, thumb pointing forward.
      a.wrist.rotation.set((holding?-.025:.10)+(holding?.04:.10)*pulse,-side*(holding?1.10:.83),side*.025);
      a.fingers.rotation.x=holding?.02:clamp(.16+.17*Math.sin(phase*.61),.04,.68);
    }
  }
  const wardenAction=r.type==="warden"?wardenCombatPose(r,state,dt):null;
  if(isDoll)dollCombatPose(r,state);
  const followThrough=r.type==="blackout"?recoveryPose(r,state):null;
  if(r.keyPose){
    const k=r.keyPose;
    wardenKeySwing(group,r,wardenAction,dt,gait?gait.pendulumX+.012*pulse:.07*stride*s+.015*pulse,
      1.48+.08*stride*(gait?.weight??s),gait?gait.pendulumZ+.012*pulse:.07*stride*s+.02*pulse);
  }
  if(r.type==="warden"){wardenWipeContact(r,wardenAction);wardenKeyStain(r,wardenAction);}else wipeContact(r,followThrough);
  if(!gait)for(let i=0;i<r.legs.length;i++){
    const l=r.legs[i], wave=Math.sin(cycle+i*PI), strideAmp=isDoll?.33:.10;
    // Knees flex only in the backward direction and hands preserve rigid lengths.
    const hipX=wave*s*strideAmp;
    const kneeX=Math.max(0,-wave*s*(isDoll?.48:.16));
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
}
