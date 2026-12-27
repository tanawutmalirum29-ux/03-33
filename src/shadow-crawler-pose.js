import * as T from "three";
import {BASE_SPEED,GHOST_SPRINT} from "./hunt-tuning.js";
import {SHADOW} from "./shadow-skill.js";
import {hospitalInspect} from "./hospital-hide-motion.js";
import {solveGroundLeg} from "./warden-gait.js";
import {initShadowCombat,shadowCombatPose,shadowLunge} from "./shadow-combat-pose.js";

const {clamp,lerp,smoothstep}=T.MathUtils;
const {sin,cos,PI}=Math;

// Keep the original vertices and weights local to this instance. Only
// the visible fabric is updated. No geometry or materials are swapped.
function cloth(group,mantle=false){
 const mesh=group.children[0],geometry=mesh.geometry,attr=geometry.attributes.position;
 mesh.frustumCulled=false;
 attr.setUsage(T.DynamicDrawUsage);
 const base=attr.array.slice(),weight=new Float32Array(attr.count);
 const tuck=mantle?null:new Float32Array(attr.count);
 for(let j=0;j<attr.count;j++){
  const y=attr.getY(j);
  weight[j]=mantle?smoothstep(y,.046,.84):smoothstep(y,-.29,.015);
  // Keep the coat inside the relaxed hands, then flare below the fingertips.
  if(tuck)tuck[j]=smoothstep(-y,.08,.36)*(1-smoothstep(-y,.39,.64));
 }
 return {attr,base,weight,tuck,geometry};
}

export function initShadowPose(r){
 r.blend=r.transition=r.stunAge=r.rush=r.sway=r.crouch=0;
 r.revive=1;r.respawnSeq=null;
 const tint=r.head.children.find(o=>o.isMesh).geometry.attributes.tint;
 r.face={tint,base:tint.array.slice(),shade:0};
 r.gait={dirX:0,dirZ:1,weight:0,run:0,
  inv:new T.Quaternion(),q:new T.Quaternion(),footQ:new T.Quaternion(),mat:new T.Matrix4(),
  target:new T.Vector3(),direction:new T.Vector3(),bend:new T.Vector3(),knee:new T.Vector3(),
  x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3(),foot:new T.Vector3()};
 r.cloth=r.panels.map(panel=>cloth(panel));
 r.mantle=cloth(r.cloak,true);
 r.shadowSocket=new T.Vector3();
 r.headAim=new T.Quaternion();
 r.head.rotation.order="YXZ";
 initShadowCombat(r);
}

function changeForm(r,state,dt){
 const active=state.shadowActive&&state.hearts!==0;
 if(active){
  // Entry can include a short automatic wall dash. Finish folding in by
  // the time it lands, even if the first visible packet arrives late.
  const entry=state.shadowRush?.entry;
  const duration=entry?SHADOW.travel:.21;
  const travel=entry?1-(state.shadowRush.remaining??duration)/duration:0;
  r.transition=dt?clamp(Math.max(r.transition+dt/duration,travel),0,1):1;
 }else if(state.shadowReform>0&&state.shadowReason!=="no-near-wall"){
  const remaining=clamp(state.shadowReform/SHADOW.reform,0,1);
  r.transition=dt&&r.transition>0?Math.min(r.transition,remaining):remaining;
 }else{
  r.transition=dt&&!state.attack?Math.max(0,r.transition-dt/.14):0;
 }
 r.blend=smoothstep(r.transition,0,1);
 r.motion.visible=r.blend<1;r.shadow.visible=r.blend>0;
 const target=active&&state.shadowRush?1:0;
 r.rush=lerp(r.rush,target,dt?1-Math.exp(-dt*(target?35:19)):1);
 const {tint,base,shade}=r.face;
 if(shade!==r.blend){
  r.face.shade=r.blend;
  for(let j=0;j<tint.count;j++){
   const i=j*3;
   tint.setXYZ(j,base[i]*(1-.77*r.blend),base[i+1]*(1-.73*r.blend),base[i+2]*(1-.66*r.blend));
  }
  tint.needsUpdate=true;
 }
}

// The gait uses distance travelled, including side steps and reverse.
// During stance the sole moves against travel. Shorter contact and more
// heel lift in a sprint give way to a brief airborne phase.
function gait(r,state,dt,yaw){
 const g=r.gait,paused=state.delay||state.stun||state.active===false||state.wardrobeSearch||state.doorPush||state.listenTime;
 const speed=paused?0:clamp(Number(state.moving)||0,0,GHOST_SPRINT*1.3);
 const k=dt?1-Math.exp(-dt*13):1;
 r.speed=lerp(r.speed,speed,k);
 g.weight=lerp(g.weight,smoothstep(speed,0,.85),k);
 g.run=smoothstep(r.speed,BASE_SPEED,GHOST_SPRINT);
 r.crouch=lerp(r.crouch,Number(!!state.crouch),k);
 const vx=state.motionX||0,vz=state.motionZ||0;
 if(speed>.04){
  const target=Math.hypot(vx,vz)>.04?Math.atan2(vx,vz)-yaw:0;
  const current=Math.atan2(g.dirX,g.dirZ),diff=target-current;
  const angle=current+Math.atan2(sin(diff),cos(diff))*(g.weight<.1?1:k);
  g.dirX=sin(angle);g.dirZ=cos(angle);
 }
 const pace=clamp(r.speed/BASE_SPEED,0,1);
 const cycle=.84+.71*pace+.86*g.run;
 r.phase=(r.phase+dt*(speed||r.speed*.32)/cycle)%1;
 g.duty=lerp(.51,.35,g.run);
 g.stride=cycle*g.duty*.5*g.weight;
 const step=2*PI*r.phase;
 g.swing=cos(step)*g.weight;
 const transfer=sin(step)*g.weight;
 const sway=lerp(.011,.022,g.run)*transfer;
 // Rise over the planted boot to straighten the supporting leg.
 const drop=lerp(.025+.038*pace,.172,g.run);
 const bob=lerp(.013+.022*pace,.081,g.run)*sin(step)**2;
 const sag=smoothstep(state.stun||0,0,.34)*smoothstep(r.stunAge,0,.32);
 const lunge=shadowLunge(state)*(1-g.weight);
 const height=.976-.107*lunge-(drop-bob)*g.weight-.142*sag-.19*r.crouch-.19*(1-r.revive);
 r.pelvis.position.set(sway+.036*lunge,height,.125*lunge-.026*g.run*g.dirZ-.058*sag);
 r.pelvis.rotation.set(0,lerp(.052,.077,g.run)*g.swing*g.dirZ,lerp(.012,.027,g.run)*transfer);
 // Step close to the centre line. Open the stance only as far as the
 // sideways travel needs to keep the boots clear of each other.
 const sideStep=Math.abs(g.dirX)*g.weight;
 const stance=lerp(.096,lerp(.073,.116,g.run),g.weight);
 const halfWidth=stance+lerp(.065,.096,g.run)*sideStep+.02*lunge;
 const backset=.032*pace*(1-g.run)*g.weight*Math.abs(g.dirZ);
 for(let i=0;i<2;i++){
  const l=r.legs[i],u=(r.phase+i*.5)%1;
  const lift=clamp((u-g.duty)/(1-g.duty),0,1);
  const reach=u<g.duty?1-2*u/g.duty:2*smoothstep(lift,0,1)-1;
  const roll=(u<g.duty?.24*smoothstep(u/g.duty,.79,1)-.11*(1-smoothstep(u/g.duty,0,.2)):
    .24-.35*smoothstep(lift,0,1)+.53*g.run*sin(PI*lift))*g.weight*g.dirZ;
  const rise=lerp(.044,.21,g.run)*sin(lift*PI)*g.weight;
  const travel=reach*g.stride;
  const heel=roll<0?-.07:.196;
  const x=l.side*halfWidth+g.dirX*travel*lerp(.15,.29,g.run);
  const liftBoot=i===1?.069*sin(PI*lunge):0;
  g.foot.set(x,.083+rise+heel*sin(roll)+liftBoot,g.dirZ*travel-backset+(i===1?.37:-.071)*lunge);
  g.footQ.setFromAxisAngle(g.x.set(1,0,0),roll);
  solveGroundLeg(r,l,g.foot,g);
 }
}

function body(r,state,dt,time){
 const {run,swing,weight,dirX,dirZ}=r.gait;
 const b=r.blend,fold=sin(b*PI),breath=sin(time*2.1);
 const fall=state.hearts===0?smoothstep(10-(state.respawnRemaining??9.2),0,.51):0;
 const inspect=hospitalInspect(state.wardrobeSearch);
 const push=state.doorPush ? .5+.5*sin(time*10) : 0;
 const walk=weight*(1-run);
 r.motion.rotation.set(1.46*fall,0,.09*fall);
 r.motion.position.y=.19*fall;
 // Keep the chest tall and chin level through the counter-rotation.
 r.spine.rotation.set(.036+.014*breath-.029*walk+lerp(.011,.304,run)*weight*dirZ+.41*r.crouch+.55*(1-r.revive)+.71*inspect+.24*push,
  -lerp(.092,.148,run)*swing*dirZ,.021*sin(time*1.23)-lerp(.05,.13,run)*dirX*weight);
 r.head.rotation.set(clamp(state.lookPitch??state.pitch??0,-.42,.46)*.7+.16*inspect+.16*r.crouch-.047*walk,
  clamp(state.lookYaw||0,-.91,.91)+.046*sin(time*1.53),-.036+.022*breath-(state.listenTime?.23:0));
 // Relax the elbows beside the lapels and let the wrists trail the step.
 const spread=lerp(.087+.008*breath,.353+.019*breath,run)+lerp(.028,.15,run)*Math.abs(dirX)*weight;
 const wristLag=.036*sin(2*PI*r.phase)*walk;
 for(const a of r.arms){
  const s=a.side,arm=-s*swing*dirZ;
  a.shoulder.rotation.set(.078+lerp(.165,.86,run)*arm+.27*run-.47*inspect-.87*push,
   .053*s+lerp(.036,.13,run)*dirX*swing,s*spread);
  a.elbow.rotation.set(-.177-lerp(.045,1.01,run)*weight+lerp(.045,.12,run)*arm-.36*inspect-.41*push,0,0);
  a.wrist.rotation.set(.084+.065*arm+s*wristLag,-s*(1.1+.21*walk),s*.042);
  a.fingers.rotation.x=-.083-.067*sin(time*1.8+s)-.21*run;
 }
 shadowCombatPose(r,state);
 // Fold the limbs behind the collar as the mantle rises from the floor.
 r.pelvis.position.y=lerp(r.pelvis.position.y,.324,b);
 r.spine.rotation.x+=.37*b+.28*fold;
 r.spine.scale.set(1-.3*b,1-.21*b,1-.18*b);
 for(const leg of r.legs)leg.hip.scale.setScalar(1-.72*b);
 for(const a of r.arms){
  a.shoulder.rotation.x=lerp(a.shoulder.rotation.x,.77,b);
  a.shoulder.rotation.z=lerp(a.shoulder.rotation.z,a.side*.04,b);
  a.shoulder.scale.setScalar(1-.44*b);
 }
 if(r.motion.visible)drape(r,dt,time);
}

function drape(r,dt,time){
 const {run,swing,dirX}=r.gait;
 const b=r.blend,fold=sin(b*PI);
 // Skin the top of each panel to the waist. Below the hips the skirt
 // follows the leg backswing with a delayed twist and independent flutter.
 r.sway=lerp(r.sway,r.spine.rotation.y,dt?1-Math.exp(-dt*7):1);
 const point=r.gait.target,anchor=r.gait.direction;
 for(let i=0;i<2;i++){
  const {attr,base,weight,geometry,tuck}=r.cloth[i],tail=r.panels[i],s=r.arms[i].side;
  const fan=.037+.21*r.gait.weight+.31*run+.13*s*swing+.19*fold+.034*sin(time*3+s);
  const yaw=.45*r.sway+.07*sin(time*2.5+s);
  const flutter=sin(time*4+s);
  const shrink=1-.73*smoothstep(b,.42,.99);
  const inset=.23*(1-run)*(1-b);
  for(let j=0;j<attr.count;j++){
   const k=j*3,x=base[k],y=base[k+1],z=base[k+2];
   const hem=Math.max(0,-y),trail=hem*hem;
   const fit=1-inset*tuck[j];
   point.set((x*fit+z*yaw+trail*(s*(.05+.13*run)-.35*dirX*r.gait.weight+.045*flutter))*shrink,
    y*(1-.61*b)+trail*(fan*fan*.67+.032*flutter),
    (z-x*yaw-trail*fan*1.15)*shrink);
   if(weight[j]>0){
    anchor.set(x,y+tail.position.y-r.spine.position.y,z).multiply(r.spine.scale)
     .applyQuaternion(r.spine.quaternion).add(r.spine.position).sub(tail.position);
    point.lerp(anchor,weight[j]);
   }
   attr.setXYZ(j,point.x,point.y,point.z);
  }
  attr.needsUpdate=true;geometry.computeVertexNormals();
 }
}

function apparition(r,time){
 const {dirX,dirZ,weight}=r.gait;
 if(!r.shadow.visible)return;
 const b=r.blend,d=r.rush,flow=time*2.8+r.phase*PI*2;
 const wave=sin(flow),surge=.04*weight*dirZ+.104*d;
 const drift=.025*wave+.086*dirX*weight;
 r.shadow.scale.set(.65+.35*b-.11*d,.035+.965*b,.64+.36*b+.21*d);
 r.cloak.scale.y=1+.014*sin(time*2.34)-.14*d;
 r.cloak.rotation.y=.078*wave;
 // Shear the shoulders, keeping the entire footprint on the ground.
 const {attr,base,weight:rise,geometry}=r.mantle;
 for(let j=0;j<attr.count;j++){
  const k=j*3,w=rise[j];
  attr.setXYZ(j,base[k]+drift*w,base[k+1],base[k+2]+surge*w);
 }
 attr.needsUpdate=true;geometry.computeVertexNormals();
 r.shadowSocket.set(drift,.867,.218+surge).multiply(r.cloak.scale).applyQuaternion(r.cloak.quaternion).multiply(r.shadow.scale);
 for(let i=0;i<r.tails.length;i++){
  const tail=r.tails[i],u=flow-.67*i;
  tail.rotation.y=.12*sin(u*.71)+.31*dirX*weight;
  tail.scale.z=1+.105*cos(u)+.33*weight+.63*d;
 }
}

export function poseShadowCrawler(root,state,dt,time){
 const r=root.userData.rig;
 if(state.frozen)return;
 dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
 if(state.respawnSeq!=null&&r.respawnSeq!==state.respawnSeq){
  if(r.respawnSeq!==null)r.revive=0;
  r.respawnSeq=state.respawnSeq;
 }
 r.revive=Math.min(1,r.revive+dt*2.1);
 r.stunAge=state.stun?r.stunAge+dt:0;
 changeForm(r,state,dt);
 gait(r,state,dt,state.modelYaw??state.yaw??0);
 body(r,state,dt,time);
 apparition(r,time);

 // Work entirely in model space. Keep the face rigid as the shoulders
 // shorten, then transfer it to the moving socket on the folded mantle.
 const {head,spine,pelvis,motion,blend:b}=r;
 head.position.set(0,.661,.032).multiply(spine.scale).applyQuaternion(spine.quaternion).add(spine.position)
  .applyQuaternion(pelvis.quaternion).add(pelvis.position).applyQuaternion(motion.quaternion).add(motion.position);
 head.position.lerp(r.shadowSocket,smoothstep(b,.78,1));
 r.headAim.copy(head.quaternion);
 head.rotation.x-=.62*spine.rotation.x;
 head.rotation.y-=.76*spine.rotation.y;
 head.quaternion.premultiply(spine.quaternion).premultiply(pelvis.quaternion).premultiply(motion.quaternion);
 r.headAim.premultiply(r.gait.q.setFromAxisAngle(r.gait.x.set(1,0,0),.21+.104*r.rush));
 head.quaternion.slerp(r.headAim,b);
 r.hair.rotation.set(.016*sin(time*3)+.05*r.gait.run,.023*sin(time*2.1),.02*r.gait.swing);
}
