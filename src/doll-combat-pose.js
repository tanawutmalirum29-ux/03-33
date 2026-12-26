// All times come from the replicated attack. The real left arm, curled
// fingers and syringe stay together, even when the cuff is empty.
import * as T from "three";
import { GHOST_ATTACKS } from "./ghost-combat.js";
const {windup,strike,recovery}=GHOST_ATTACKS.doll;
const {smoothstep:step,lerp:mix}=T.MathUtils;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const v=()=>new T.Vector3(),q=()=>new T.Quaternion(),down=new T.Vector3(0,-1,0);
const groundTime=.545;
function scratch(r){return r.dollCombat??={
  phase:"idle",frame:q(),belt:v(),socket:v(),sleeve:q(),plug:v(),upper:q(),lower:q(),hand:q(),
  x:v(),y:v(),z:v(),matrix:new T.Matrix4(),rot:new T.Euler(),goal:q(),inverse:q(),
  origin:v(),axis:v(),pole:v(),elbow:v(),grip:v(),target:v(),palm:q(),dir:v(),cleanTip:v(),tipLocal:v(),cleanDir:v()
};}

// Sample before the legs so the kneel, reach and socket share a clock.
// The strike can transfer to recovery at any point inside its hit window.
export function dollAction(r,state,yaw){
  const d=scratch(r),a=state.attack,held=r.arms[0];
  held.link.position.set(0,0,0);held.link.quaternion.identity();
  r.motion.rotation.y=0;
  d.phase="idle";
  const recovering=a?.phase==="recovery";
  if(!a||state.active===false||state.stun||recovering&&!["hit","blocked","miss"].includes(a.outcome)){
    d.bearing=undefined;closeHand(r.arms[1],0);needleStain(r,0);return null;
  }
  if(!recovering||d.bearing===undefined)d.bearing=yaw;
  const duration=a.duration||recovery;
  const contact=a.outcome==="miss"?strike:clamp(a.strikeElapsed||0,0,strike);
  const t=d.time=recovering?contact+clamp(duration-a.remaining,0,duration)
    :a.phase==="strike"?clamp(strike-(a.remaining??strike),0,strike):-clamp(a.remaining??windup,0,windup);
  // The hit-only tail is reserved for cleaning the actual needle. A miss
  // still rebuilds the arm but never stains or plays this gesture.
  const hitClean=recovering&&a.outcome==="hit"&&!state.scare;
  const repairDuration=hitClean?duration*.74:duration;
  const span=repairDuration+contact,rest=span-groundTime;
  d.clean=hitClean?clamp((duration-a.remaining-repairDuration)/(duration-repairDuration)):0;
  const u=d.repair=recovering?clamp((t-groundTime)/rest):0;
  d.load=step(t,-windup,-.19);
  d.jab=step(t,-.113,0);
  d.pop=step(t,-.015,.095);
  d.fall=step(t,.095,groundTime);
  d.crouch=step(t,.23+.04*rest,groundTime+.265*rest)*(1-step(u,.355,.645));
  d.stepBack=step(d.crouch,.12,.86);
  d.reach=step(t,.15,groundTime+.112*rest)*(1-step(u,.81,.964));
  d.grasp=step(u,.23,.317)*(1-step(u,.785,.852));
  d.lift=step(u,.335,.665);
  d.click=step(u,.724,.771);
  d.weight=d.load*(1-step(u,.821,1));
  d.phase=t<-.113?"wind":t<0?"jab":t<.095?"release":t<groundTime?"fall":
    u<.31?"reach":u<.335?"grasp":u<.665?"lift":u<.771?"align":"lock";
  // The local close-up holds the syringe in her real grip. The ordinary
  // gameplay miss/hit arm-drop and repair animation stays exactly as before.
  if(state.scare){
    d.time=Math.min(t,0);d.repair=0;d.pop=d.fall=d.crouch=d.stepBack=d.reach=d.grasp=d.lift=0;
    d.click=1;d.weight=d.load;d.phase=t<0?"jab":"scare";
  }
  if(d.clean>0)d.phase="needle-clean";
  // During a miss the player can turn the camera. Keep the dropped
  // piece on its tile, then unwind the visible body as she stands up.
  const turn=d.bearing-yaw;
  r.motion.rotation.y=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-step(u,.36,.96));
  needleStain(r,a.outcome==="hit"?1-step(d.clean,.32,.75):0);
  return d;
}

function poseJoint(joint,x,y,z,w,d){
  joint.quaternion.slerp(d.goal.setFromEuler(d.rot.set(x,y,z)),w);
}

function torso(r,d){
  const {time:t,repair:u,jab,pop,fall,crouch,lift,weight:w}=d;
  const recoil=pop*(1-fall),wind=1-jab;
  const watch=step(t,.18,.55)*(1-lift);
  const click=Math.sin(Math.PI*step(u,.734,.84));
  // Head locks a beat before the wrist fires. After the pin breaks,
  // follow the falling arm with the eyes before dropping onto one knee.
  poseJoint(r.spine,.066+.132*wind-.14*recoil+.17*watch+1.19*crouch-.09*click,
    -.28*wind+.19*jab-.38*fall-.48*crouch+.34*lift,
    -.025-.1*wind+.14*recoil-.08*watch+.09*click,w,d);
  poseJoint(r.neck,.04+.13*watch-.43*crouch,.1*wind-.14*recoil,-.045-.15*click,w,d);
  poseJoint(r.head,.11-.19*step(t,-.174,-.134)+.49*watch-.75*crouch+.15*lift+.17*click,
    .23*wind-.18*pop+.41*crouch-.37*lift,
    -.21+.22*jab+.21*recoil-.36*watch-.14*lift+.21*click,w,d);
  const held=r.arms[0],free=r.arms[1];
  // Ratchet the upper arm back, pause, then kick the elbow straight.
  poseJoint(held.shoulder,.35-.91*jab+.32*fall-.82*crouch-1.07*lift+.105*click,
    .20*jab-.23*fall,-.44+.51*jab-.61*fall-.36*crouch+.34*lift,w,d);
  poseJoint(free.shoulder,-.48+.9*jab-.57*fall,.12-.38*wind,.64+.24*pop-.52*fall,w,d);
  poseJoint(free.elbow,-.63+.46*jab-.23*fall,0,0,w,d);
  poseJoint(free.wrist,.51-.75*jab,-.67,.27*wind,w,d);
  free.fingers.rotation.x=mix(free.fingers.rotation.x,.36*wind-.12*jab,w);
  d.frame.copy(r.pelvis.quaternion).multiply(r.spine.quaternion);
  d.belt.copy(r.spine.position).applyQuaternion(r.pelvis.quaternion).add(r.pelvis.position);
  d.sleeve.copy(d.frame).multiply(held.shoulder.quaternion);
  d.socket.copy(held.socket.position).applyQuaternion(held.shoulder.quaternion)
    .add(held.shoulder.position).applyQuaternion(d.frame).add(d.belt);
}

// Convert desired needle direction to wrist orientation, respecting the
// diagonal mounting across the palm. Local -Y is the needle axis.
function pointNeedle(r,d,x,y,z){
  d.y.set(-x,-y,-z).normalize();
  d.x.set(-d.y.z,0,d.y.x).normalize();
  d.z.crossVectors(d.x,d.y);
  d.hand.setFromRotationMatrix(d.matrix.makeBasis(d.x,d.y,d.z))
    .multiply(d.inverse.copy(r.syringe.quaternion).invert());
}

function looseArm(r,d){
  const {time:t,repair:u,pop,fall,lift,click}=d;
  const held=r.arms[0];
  // Travel along the strike, tumble, then make a small damped bounce.
  // Use actual seconds for gravity even in a shortened miss recovery.
  const gravity=clamp((t-.095)/(groundTime-.095));
  const bounce=clamp((t-groundTime)/.136);
  const hop=.030*4*bounce*(1-bounce);
  d.plug.copy(d.socket).lerp(d.target.set(-.106,1.19,.486),pop);
  d.plug.x+=.264*fall;d.plug.y-=1.15*gravity*gravity-hop;d.plug.z-=.018*fall;
  // Lift clear of the skirt before drawing the plug towards the cuff.
  const arc=Math.sin(lift*Math.PI);
  const tilt=d.grasp*(1-lift);
  d.plug.y+=.023*tilt;
  const gap=(1-click)*(.138-.04*step(u,.66,.72));
  d.target.set(0,-gap,0).applyQuaternion(d.sleeve).add(d.socket);
  const align=step(u,.625,.708);
  d.plug.lerp(d.dir.set(-.157,1.29,.264),lift);
  d.plug.z+=.107*arc;
  d.plug.x+=.065*arc;
  d.plug.lerp(d.target,align);
  d.upper.copy(d.sleeve).slerp(d.goal.setFromUnitVectors(down,d.dir.set(.09,-.16,1).normalize()),pop);
  d.upper.slerp(d.goal.setFromUnitVectors(down,d.dir.set(-.977+.76*lift,-.012-.24*lift-.12*tilt,.21+.75*lift).normalize()),fall);
  d.upper.slerp(d.sleeve,align);
  // Keep every transform relative to the real cuff. Neither the actor
  // root nor the scene graph is reparented, including on late snapshots.
  d.inverse.copy(d.sleeve).invert();
  if(click<1){
    held.link.position.subVectors(d.plug,d.socket).applyQuaternion(d.inverse);
    held.link.quaternion.multiplyQuaternions(d.inverse,d.upper);
  }
  const flip=step(t,-.184,-.143);
  const fold=step(u,.41,.67);
  d.lower.copy(d.upper).multiply(d.goal.setFromEuler(d.rot.set(-1.04-.14*flip+.55*d.jab,0,0)));
  d.lower.slerp(d.goal.setFromUnitVectors(down,d.dir.set(.04,.025,1).normalize()),pop);
  d.lower.slerp(d.goal.setFromUnitVectors(down,d.dir.set(-.86,-.045,.51).normalize()),fall);
  d.lower.slerp(d.goal.setFromUnitVectors(down,d.dir.set(-.45,-.85,.29).normalize()),fold);
  held.elbow.quaternion.slerp(d.inverse.copy(d.upper).invert().multiply(d.lower),d.weight);
  pointNeedle(r,d,.07-.04*d.jab,-.74+.24*flip+.88*d.jab,.81+.12*d.jab);
  d.hand.premultiply(d.frame);
  d.goal.copy(d.hand);
  pointNeedle(r,d,-.947,-.112,.31);
  d.hand.slerp(d.goal,1-fall);
  d.goal.copy(d.hand);
  pointNeedle(r,d,-.76,-.49,.42);
  d.hand.slerp(d.goal,1-fold);
  held.wrist.quaternion.slerp(d.inverse.copy(d.lower).invert().multiply(d.hand),d.weight);
  held.fingers.rotation.x=-.03;
}

// Reach for the brass end with two fixed-length links. The target is
// derived from the moving arm itself, so the grasp follows it up to lock.
function graspArm(r,d){
  const a=r.arms[1],w=d.reach;
  closeHand(a,d.grasp);
  if(!w)return;
  const upper=-a.elbow.position.y,lower=-a.wrist.position.y;
  d.origin.copy(a.shoulder.position).applyQuaternion(d.frame).add(d.belt);
  d.x.copy(down).applyQuaternion(d.upper);
  d.grip.copy(d.plug).addScaledVector(d.x,.067);
  d.y.set(d.lift,.82-.64*d.lift,-.57+.84*d.lift);
  d.z.crossVectors(d.x,d.y).normalize();d.y.crossVectors(d.z,d.x);
  d.palm.setFromRotationMatrix(d.matrix.makeBasis(d.x,d.y,d.z));
  d.target.copy(d.grip).addScaledVector(d.y,.082).addScaledVector(d.z,-.051);
  // Hover while the fingers open. Hook under the plug only after
  // the wrist has cleared the tile.
  d.target.y+=.14*(1-step(d.repair,.18,.311));
  d.target.addScaledVector(d.z,-.065*step(d.repair,.781,.846));
  d.axis.subVectors(d.target,d.origin);
  const distance=clamp(d.axis.length(),Math.abs(upper-lower)+.002,upper+lower-.002);
  d.axis.normalize();
  const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
  const height=Math.sqrt(Math.max(0,upper*upper-along*along));
  d.pole.set(1,-.72,.41).addScaledVector(d.axis,-d.pole.dot(d.axis)).normalize();
  d.elbow.copy(d.axis).multiplyScalar(along).addScaledVector(d.pole,height);
  d.lower.setFromUnitVectors(down,d.dir.copy(d.axis).multiplyScalar(distance).sub(d.elbow).normalize());
  d.upper.setFromUnitVectors(down,d.elbow.normalize());
  a.shoulder.quaternion.slerp(d.inverse.copy(d.frame).invert().multiply(d.upper),w);
  a.elbow.quaternion.slerp(d.inverse.copy(d.upper).invert().multiply(d.lower),w);
  a.wrist.quaternion.slerp(d.inverse.copy(d.lower).invert().multiply(d.palm),w);
  a.fingers.rotation.x=mix(a.fingers.rotation.x,0,w);
}

function closeHand(arm,amount){
  if((arm.closure||0)===amount)return;
  for(const {attr,start,base,closed} of arm.grip){
    for(let i=0;i<base.length;i++)attr.array[start+i]=mix(base[i],closed[i],amount);
    attr.needsUpdate=true;
  }
  arm.closure=amount;
}

// After the arm clicks back into the cuff, the doll draws the needle
// across the stitched lips. Solve the tip against the moving mask instead
// of translating the syringe or opening a second disconnected grip.
function cleanNeedle(r,d){
  const u=d.clean,w=step(u,0,.27)*(1-step(u,.78,1));
  if(!w)return;
  const held=r.arms[0],stroke=step(u,.30,.74);
  r.neck.rotation.x+=.10*w;r.head.rotation.x+=.17*w;
  r.head.rotation.y-=.16*w;
  r.spine.updateWorldMatrix(true,true);
  d.cleanTip.set(mix(-.034,.032,stroke),-.065,.126);
  r.head.localToWorld(d.cleanTip);r.spine.worldToLocal(d.cleanTip);
  // Needle points upward/inward; the barrel and clenched fingers remain
  // outside the face. The opposite hand stays away from the point.
  d.cleanDir.set(.13,.83,-.54).normalize();
  pointNeedle(r,d,d.cleanDir.x,d.cleanDir.y,d.cleanDir.z);
  d.tipLocal.set(0,-.232,0).applyQuaternion(r.syringe.quaternion).add(r.syringe.position).applyQuaternion(d.hand);
  d.target.copy(d.cleanTip).sub(d.tipLocal);
  d.origin.copy(held.shoulder.position);d.axis.subVectors(d.target,d.origin);
  const upper=-held.socket.position.y-held.elbow.position.y,lower=-held.wrist.position.y;
  const distance=clamp(d.axis.length(),Math.abs(upper-lower)+.005,upper+lower-.005);
  d.axis.normalize();d.target.copy(d.origin).addScaledVector(d.axis,distance);
  const along=(upper*upper-lower*lower+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,upper*upper-along*along));
  d.pole.set(-.86,-.34,.39).addScaledVector(d.axis,-d.pole.dot(d.axis)).normalize();
  d.elbow.copy(d.origin).addScaledVector(d.axis,along).addScaledVector(d.pole,bend);
  d.upper.setFromUnitVectors(down,d.dir.subVectors(d.elbow,d.origin).normalize());
  d.lower.setFromUnitVectors(down,d.dir.subVectors(d.target,d.elbow).normalize().applyQuaternion(d.inverse.copy(d.upper).invert()));
  d.goal.copy(d.upper).multiply(d.lower).invert().multiply(d.hand);
  held.shoulder.quaternion.slerp(d.upper,w);held.elbow.quaternion.slerp(d.lower,w);held.wrist.quaternion.slerp(d.goal,w);
}
export function dollCombatPose(r,d){
  torso(r,d);
  looseArm(r,d);
  graspArm(r,d);
  cleanNeedle(r,d);
}
function needleStain(r,amount){
 if(!r.needleStain&&!(amount>0))return;
 const s=r.needleStain??=(()=>{
  const g=r.syringe.children.find(o=>o.isMesh).geometry,tint=g.attributes.tint,pos=g.attributes.position,base=new Float32Array(tint.array),indices=[];
  for(let i=0;i<pos.count;i++)if(pos.getY(i)<-.085)indices.push({i:i*3,weight:clamp((-pos.getY(i)-.085)/.12)*.86});
  return {tint,base,indices,last:0,color:new T.Color(0x782232).convertLinearToSRGB()};
 })();
 amount=clamp(amount);if(Math.abs(amount-s.last)<.005&&amount!==0||s.last===amount)return;
 s.last=amount;for(const {i,weight} of s.indices){const f=amount*weight;
 s.tint.array[i]=mix(s.base[i],s.color.r,f);s.tint.array[i+1]=mix(s.base[i+1],s.color.g,f);s.tint.array[i+2]=mix(s.base[i+2],s.color.b,f);}
 s.tint.needsUpdate=true;
}
