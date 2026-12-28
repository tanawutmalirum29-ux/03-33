import {poseHunterObstacle} from "./hunter-obstacle.js";
import {poseTitleStance} from "./title-stance.js";
import * as T from "three";
import {BASE_SPEED,HUNTER_FAST_GAIT} from "./movement-speeds.js";
import {SHADOW} from "./shadow-skill.js";
import {height,onStair} from "./stairs.js";
import {crossStair} from "./dorm-plan.js";
import {shadowSurfaceHeight} from "./shadow-stairs.js";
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
 const inset=mantle?null:new Float32Array(attr.count);
 for(let j=0;j<attr.count;j++){
  const y=attr.getY(j);
  weight[j]=mantle?smoothstep(y,.046,.84):smoothstep(y,-.29,.015);
  // Make room for the hanging hands without narrowing the hem.
  if(inset)inset[j]=.23*smoothstep(-y,.08,.36)*(1-smoothstep(-y,.39,.64));
 }
 return {attr,base,weight,inset,geometry};
}

export function initShadowPose(r){
 r.blend=r.transition=r.stunAge=r.rush=r.sway=r.crouch=0;
 r.revive=1;r.respawnSeq=r.reformFrom=null;
 const tint=r.head.children.find(o=>o.isMesh).geometry.attributes.tint;
 r.face={tint,base:tint.array.slice(),shade:0};
 r.gait={dirX:0,dirZ:1,weight:0,
  inv:new T.Quaternion(),q:new T.Quaternion(),footQ:new T.Quaternion(),mat:new T.Matrix4(),
  target:new T.Vector3(),direction:new T.Vector3(),bend:new T.Vector3(),knee:new T.Vector3(),
  x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3(),foot:new T.Vector3()};
 r.cloth=r.panels.map(panel=>cloth(panel));
 r.shroud=[r.cloak,...r.tails].map(group=>cloth(group,true));
 r.flow=r.incline=0;
 r.treads={point:{},offsets:new Float32Array(9)};
 r.shadowSocket=new T.Vector3();
 r.shadowLook=new T.Euler(0,0,0,"YXZ");
 r.headAim=new T.Quaternion();
 r.head.rotation.order="YXZ";
 initShadowCombat(r);
}

function changeForm(r,state,dt){
 const active=state.shadowActive&&state.hearts!==0;
 if(active){
  r.reformFrom=null;
  // Entry can include a short automatic wall dash. Finish folding in by
  // the time it lands, even if the first visible packet arrives late.
  const entry=state.shadowRush?.entry;
  const duration=entry?SHADOW.travel:.21;
  const travel=entry?1-(state.shadowRush.remaining??duration)/duration:0;
  r.transition=dt?clamp(Math.max(r.transition+dt/duration,travel),0,1):1;
 }else if(state.shadowReform>0&&state.shadowReason!=="no-near-wall"){
  // An interrupted entry unwinds immediately from its partial pose.
  const remaining=clamp(state.shadowReform/SHADOW.reform,0,1);
  r.reformFrom??=dt&&r.transition>0?r.transition:1;
  r.transition=r.reformFrom*remaining;
 }else{
  r.reformFrom=null;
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

// The slow stalking step has double support. At speed the longer swing
// clears the ground, with the shoulders and wrists trailing the hips.
function gait(r,state,dt,yaw){
 const g=r.gait,paused=state.delay||state.stun||state.active===false||state.wardrobeSearch||state.doorPush||state.listenTime;
 const speed=paused?0:clamp(Number(state.moving)||0,0,HUNTER_FAST_GAIT*1.3);
 const k=dt?1-Math.exp(-dt*13):1;
 r.speed=lerp(r.speed,speed,k);
 g.weight=lerp(g.weight,smoothstep(speed,0,.85),k);
 r.crouch=lerp(r.crouch,Number(!!state.crouch),k);
 const vx=state.motionX||0,vz=state.motionZ||0;
 if(speed>.04){
  const target=Math.hypot(vx,vz)>.04?Math.atan2(vx,vz)-yaw:0;
  const current=Math.atan2(g.dirX,g.dirZ),diff=target-current;
  const angle=current+Math.atan2(sin(diff),cos(diff))*(g.weight<.1?1:k);
  g.dirX=sin(angle);g.dirZ=cos(angle);
 }
 const pace=clamp(r.speed/BASE_SPEED,0,1);
 const run=g.run=smoothstep(r.speed,BASE_SPEED,HUNTER_FAST_GAIT);
 const cycle=(.82+1.13*pace+.69*run)*(1-.24*r.crouch-.22*Math.abs(g.dirX));
 r.phase=(r.phase+dt*(speed||r.speed*.22)/cycle)%1;
 const duty=.59-.14*pace-.11*run+.046*r.crouch,stride=cycle*duty*.5*g.weight;
 const step=2*PI*r.phase,transfer=sin(step-.18);
 g.swing=cos(step-.12)*g.weight;
 g.load=transfer*g.weight;
 const sway=-.026*g.load;
 const drop=.038+.043*pace+.02*run,bob=(.026+.023*run)*transfer**2;
 const sag=smoothstep(state.stun||0,0,.34)*smoothstep(r.stunAge,0,.32);
 const lunge=shadowLunge(state)*(1-g.weight);
 const height=.976-.107*lunge-(drop-bob)*g.weight-.142*sag-.19*r.crouch-.19*(1-r.revive);
 r.pelvis.position.set(sway+.036*lunge,height,.125*lunge-.058*sag);
 r.pelvis.rotation.set(0,.082*g.swing*g.dirZ,.033*g.load);
 // Keep both feet close to the centre line, allowing room to sidestep.
 const halfWidth=lerp(.096,.073,g.weight)+.065*Math.abs(g.dirX)*g.weight+.02*lunge;
 const backset=.015*pace*g.weight*Math.abs(g.dirZ);
 for(let i=0;i<2;i++){
  const l=r.legs[i],u=(r.phase+i*.5)%1;
  const lift=clamp((u-duty)/(1-duty),0,1);
  const reach=u<duty?1-2*u/duty:2*smoothstep(lift,0,1)-1;
  const roll=(u<duty?.24*smoothstep(u/duty,.79,1)-.11*(1-smoothstep(u/duty,0,.2)):
    .24-.35*smoothstep(lift,0,1))*g.weight*g.dirZ;
  const arc=sin(lift*PI);
  const rise=(.074+.093*run-.035*r.crouch)*arc*(1+.23*cos(PI*lift))*g.weight;
  const travel=reach*stride;
  const heel=roll<0?-.07:.196;
  const x=l.side*Math.max(.071,halfWidth+l.side*g.dirX*travel);
  const pass=.118*arc*Math.abs(g.dirX)*g.weight;
  const liftBoot=i===1?.069*sin(PI*lunge):0;
  g.foot.set(x,.083+rise+heel*sin(roll)+liftBoot,g.dirZ*travel+pass-backset+(i===1?.37:-.071)*lunge);
  g.footQ.setFromAxisAngle(g.x.set(1,0,0),roll);
  solveGroundLeg(r,l,g.foot,g);
 }
}

function body(r,state,dt,time){
 const {swing,weight,dirX,dirZ,load,run}=r.gait;
 const b=r.blend,breath=sin(time*2.1),portrait=!!state.portrait;
 const fall=state.hearts===0?smoothstep(10-(state.respawnRemaining??9.2),0,.51):0;
 const inspect=hospitalInspect(state.wardrobeSearch);
 const push=state.doorPush ? .5+.5*sin(time*10) : 0;
 r.motion.rotation.set(1.46*fall,0,.09*fall);
 r.motion.position.y=.19*fall;
 r.spine.rotation.set(.036+.014*breath+(.045+.102*run)*dirZ*weight+.011*load*load+.41*r.crouch+.55*(1-r.revive)+.71*inspect+.24*push,
  -.162*swing*dirZ,-.052*load+.021*sin(time*1.23)-.05*dirX*weight);
 r.head.rotation.set(clamp(state.lookPitch??state.pitch??0,-.42,.46)*.7+.16*inspect+.16*r.crouch-(.021+.06*run)*weight*(1-b),
  clamp(state.lookYaw||0,-.91,.91)+.046*sin(time*1.53),-.036+.022*breath-(state.listenTime?.23:0));
 // Let the hands hang beside the coat. The opposite foot drives a small
 // pendulum swing, with the wrist trailing the shoulder slightly.
 const spread=.087+.008*breath+.024*Math.abs(dirX)*weight;
 const wristLag=.079*sin(2*PI*r.phase-.49)*weight;
 for(const a of r.arms){
  const s=a.side,arm=-s*cos(2*PI*r.phase-.31)*weight*dirZ;
  const trail=s*load*dirZ;
  a.shoulder.rotation.set(.081+(.279+.19*run)*arm+.077*run*weight-.47*inspect-.87*push,
   .053*s+.036*dirX*swing,s*(spread+.024*trail+.048*run*weight));
  a.elbow.rotation.set(-.17-(.072+.34*run)*weight+.108*arm-.061*trail-.36*inspect-.41*push,0,0);
  a.wrist.rotation.set(.066+.056*arm+s*wristLag,-s*(.94+.15*weight-.12*arm),s*(.042+.043*trail));
  a.fingers.rotation.x=-.083-.067*sin(time*1.8+s)-.088*trail;
 }
 shadowCombatPose(r,state);
 // Close the elbows and hem before the dive. On reform the feet settle
 // before the coat opens, without changing the standing rig or root.
 const tuck=smoothstep(b,0,.42),sink=smoothstep(b,0,.84);
 const width=1-.59*tuck-.38*smoothstep(b,.52,.91);
 r.motion.scale.set(width,1,width);
 r.pelvis.position.y=lerp(r.pelvis.position.y,.255,sink);
 r.spine.rotation.x=lerp(r.spine.rotation.x,.19,sink)+.19*sin(sink*PI);
 r.spine.scale.set(1-.35*tuck,1-.2*sink,1-.38*tuck);
 for(const leg of r.legs)leg.hip.scale.setScalar(1-.75*sink);
 for(const a of r.arms){
  a.shoulder.rotation.x=lerp(a.shoulder.rotation.x,.13,tuck);
  a.shoulder.rotation.z=lerp(a.shoulder.rotation.z,-a.side*.1,tuck);
  a.elbow.rotation.x=lerp(a.elbow.rotation.x,-.18,tuck);
  a.shoulder.scale.setScalar(1-.45*sink);
 }
 if(portrait)poseTitleStance(r,state,time);
 poseHunterObstacle(r,state);
 if(r.motion.visible)drape(r,dt,time,tuck);
}

function drape(r,dt,time,tuck){
 const {swing,dirX}=r.gait;
 const b=r.blend;
 // Skin the top of each panel to the waist. Below the hips the skirt
 // follows the leg backswing with a delayed twist and independent flutter.
 r.sway=lerp(r.sway,r.spine.rotation.y,dt?1-Math.exp(-dt*7):1);
 const point=r.gait.target,anchor=r.gait.direction;
 for(let i=0;i<2;i++){
  const {attr,base,weight,inset,geometry}=r.cloth[i],tail=r.panels[i],s=r.arms[i].side;
  const fan=(.037+.21*r.gait.weight+.13*s*swing+.034*sin(time*3+s))*(1-tuck);
  const yaw=.45*r.sway+.07*sin(time*2.5+s);
  const flutter=sin(time*4+s);
  const shrink=1-.73*tuck;
  for(let j=0;j<attr.count;j++){
   const k=j*3,x=base[k],y=base[k+1],z=base[k+2];
   const hem=Math.max(0,-y),trail=hem*hem;
   const fit=1-inset[j]*(1-b);
   point.set((x*fit+z*yaw+trail*(s*.05-.35*dirX*r.gait.weight+.045*flutter))*shrink,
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

// All authored flights run along world Z. Sample only the strip under
// the cloth, relative to the smooth height already applied by the scene.
// A sample can be across the dorm's floor seam while the actor is not.
const span=.20; // Keep 3 cm inside the existing .23 m clearance at every yaw.
function sampleTreads(r,state){
 if(!Number.isFinite(state.x)||!Number.isFinite(state.z)||!Number.isFinite(state.floor))return false;
 const {point,offsets}=r.treads;
 point.x=state.x;point.v2=state.v2||state.floor===1||state.floor===4;point.floor=state.floor;
 point.z=state.z-span;
 if(!onStair(point)){
  point.z=state.z+span;
  if(!onStair(point))return false;
 }
 const origin=height(state),last=offsets.length-1;
 for(let i=0;i<=last;i++){
  point.z=state.z+span*(2*i/last-1);
  point.floor=state.floor;
  if(point.v2)crossStair(point,state.z);
  offsets[i]=clamp(shadowSurfaceHeight(point)-origin,-.32,.32);
 }
 return true;
}

function apparition(r,state,dt,yaw){
 if(!r.shadow.visible){r.incline=0;return;}
 const {dirX,dirZ,weight}=r.gait;
 const b=r.blend,d=r.rush,scale=r.shadow.scale;
 // One travelling curve from collar to tips, independent of the foot cycle.
 // The rush narrows the crest and sends the bend down into the hem.
 r.flow=(r.flow+dt*(2.2+2.6*weight+5*d))%(2*PI);
 const flow=r.flow,spread=smoothstep(b,0,.56);
 scale.set((1-.16*d)*spread,(.03+.97*smoothstep(b,0,.76))*(1+.009*sin(flow)-.054*d),(.9+.08*d)*spread);
 const leadX=.007*sin(flow)+.015*dirX*weight,leadZ=.009*dirZ*weight+.019*d;
 const bendX=(.009+.008*weight)*sin(flow-1.56)-.01*dirX*weight;
 const bendZ=.007*cos(flow-1.56)-.012*d;
 const stair=sampleTreads(r,state),{offsets}=r.treads,last=offsets.length-1;
 const sy=sin(yaw),cy=cos(yaw);
 const slope=stair?cy*(offsets[last]-offsets[0])/(2*span):0;
 r.incline=lerp(r.incline,slope,dt?1-Math.exp(-dt*12):1);
 for(let i=0;i<r.shroud.length;i++){
  const {attr,base,weight:rise,geometry}=r.shroud[i];
  const trailX=(i?.012:.006)*sin(flow-2.86-.41*i)-.014*dirX*weight;
  const trailZ=(i?.007:.004)*cos(flow-2.86-.41*i)-.009*d;
  for(let j=0;j<attr.count;j++){
   const k=j*3,w=rise[j],arc=4*w*(1-w),tip=(1-w)**3;
   let x=base[k]+leadX*w+bendX*arc+trailX*tip;
   let z=base[k+2]+leadZ*w+bendZ*arc+trailZ*tip;
   // A circular limit also covers diagonal doorways and sliding turns.
   const radiusSq=x*x+z*z;
   if(radiusSq>span*span){
    const fit=span/Math.sqrt(radiusSq);
    x*=fit;z*=fit;
   }
   let y=base[k+1];
   // Only the lower cloth drapes over individual treads. The shoulders
   // and head keep gliding through the landing without a footstep bob.
   if(stair&&y*scale.y<.54){
    const depth=cy*z*scale.z-sy*x*scale.x;
    const u=clamp((depth/span+1)*.5,0,1)*last,lo=Math.min(last-1,Math.floor(u));
    const lift=lerp(offsets[lo],offsets[lo+1],u-lo);
    y+=lift*(1-smoothstep(y*scale.y,.04,.54))/scale.y;
   }
   attr.setXYZ(j,x,y,z);
  }
  attr.needsUpdate=true;geometry.computeVertexNormals();
 }
 r.shadowSocket.set(leadX,.878,.041+leadZ).multiply(scale);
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
 const yaw=state.modelYaw??state.yaw??0;
 gait(r,state,dt,yaw);
 body(r,state,dt,time);
 apparition(r,state,dt,yaw);

 // Pass the shared face from the dipping collar to the rising mantle.
 // Limit the profile and gaze together so the hair stays inside turns.
 const {head,spine,pelvis,motion,blend:b}=r;
 head.position.set(0,.661,.032).multiply(spine.scale).applyQuaternion(spine.quaternion).add(spine.position)
  .applyQuaternion(pelvis.quaternion).add(pelvis.position).multiply(motion.scale).applyQuaternion(motion.quaternion).add(motion.position);
 head.position.lerp(r.shadowSocket,smoothstep(b,.48,.84));
 const flatten=smoothstep(b,0,.62);
 head.scale.set(1-.2*flatten,1,1-.47*flatten);
 r.shadowLook.set(clamp(.14+.08*r.rush+.36*head.rotation.x-.17*r.incline,-.11,.33),
  .4*clamp(head.rotation.y,-.94,.94),.035*sin(r.flow));
 r.headAim.setFromEuler(r.shadowLook);
 if(!state.portrait){
  head.rotation.x-=.62*spine.rotation.x;
  head.rotation.y-=.76*spine.rotation.y;
 }
 head.quaternion.premultiply(spine.quaternion).premultiply(pelvis.quaternion).premultiply(motion.quaternion);
 head.quaternion.slerp(r.headAim,b);
 r.hair.rotation.set(lerp(.016*sin(time*3),.025*sin(r.flow-.6)+.08*r.rush,b),
  .023*sin(time*2.1),lerp(.02*r.gait.swing,.025*cos(r.flow),b));
}
