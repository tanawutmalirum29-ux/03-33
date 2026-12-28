import {poseTitleStance} from "./title-stance.js";
import {MathUtils} from "three";
import {BASE_SPEED,HUNTER_FAST_GAIT} from "./movement-speeds.js";
import {OSMAN} from "./osman-world.js";
import {OSMAN_CAMERA_MODEL} from "./osman-camera-model.js";
import {GHOST_ATTACKS,HIT_RECOVERY_SECONDS} from "./ghost-combat.js";
import {solveGroundLeg} from "./warden-gait.js";
import {hospitalInspect} from "./hospital-hide-motion.js";
const {PI,sin,cos}=Math,{smoothstep:ease,clamp,lerp}=MathUtils;
const pulse=(t,a,b,c,d)=>ease(t,a,b)*(1-ease(t,c,d));
const rules=GHOST_ATTACKS.osman;

function photoProgress(state){
  const c=state.osmanPhoto??state.photoChannel??state.photoCapture??state.osmanCapture??state.photoCasting??(state.animation?.kind==="osmanPhoto"?state.animation:null);
  if(!c||c.approaching)return -1;
  if(typeof c==="number")return clamp(c,0,1);
  if(typeof c==="object"){
    if(Number.isFinite(c.progress))return clamp(c.progress,0,1);
    if(Number.isFinite(c.remaining))return clamp(1-c.remaining/(Number(c.duration)||1.5),0,1);
  }
  return 0;
}
// Solve the free two-link arm against the actual photographic plate after
// the holding arm has posed. The palm follows the stain from right to left;
// the bend pole keeps the elbow naturally lowered/out on the free side.
function posePlateWipe(r,p,amount){
  if(amount<.001)return;
  const a=r.arms[1],o=r.wipeIK;
  r.slide.getWorldQuaternion(o.plateQ);
  const traverse=ease(p,.28,.72),stroke=.046*(1-2*traverse);
  o.tip.set(stroke,-.075-.066*traverse,.034);r.slide.localToWorld(o.tip);
  // Local finger axis is -Y. Aim along the plate's horizontal surface
  // toward the holding hand, never through the dark-slide mesh.
  o.dir.set(-1,0,0).applyQuaternion(o.plateQ);
  o.target.copy(o.tip).addScaledVector(o.dir,-.182);
  o.dir.set(0,0,1).applyQuaternion(o.plateQ);o.target.addScaledVector(o.dir,-.031);
  a.shoulder.getWorldPosition(o.origin);
  o.axis.copy(o.target).sub(o.origin);
  const distance=Math.min(.638,Math.max(.08,o.axis.length()));
  o.axis.normalize();o.target.copy(o.origin).addScaledVector(o.axis,distance);
  o.bend.set(.62,-1,0).applyQuaternion(r.motion.getWorldQuaternion(o.parentQ));o.bend.addScaledVector(o.axis,-o.bend.dot(o.axis)).normalize();
  const upperLen=-a.elbow.position.y,lowerLen=-a.wrist.position.y;
  const along=(upperLen*upperLen-lowerLen*lowerLen+distance*distance)/(2*distance);
  const height=Math.sqrt(Math.max(0,upperLen*upperLen-along*along));
  o.elbow.copy(o.origin).addScaledVector(o.axis,along).addScaledVector(o.bend,height);
  o.upper.copy(o.elbow).sub(o.origin).normalize();
  o.lower.copy(o.target).sub(o.elbow).normalize();
  a.shoulder.parent.getWorldQuaternion(o.parentQ);
  o.desiredQ.setFromUnitVectors(o.down,o.upper);o.desiredQ.premultiply(o.parentQ.invert());
  a.shoulder.quaternion.slerp(o.desiredQ,amount);
  a.elbow.parent.getWorldQuaternion(o.parentQ);
  o.desiredQ.setFromUnitVectors(o.down,o.lower);o.desiredQ.premultiply(o.parentQ.invert());
  a.elbow.quaternion.slerp(o.desiredQ,amount);
  a.wrist.parent.getWorldQuaternion(o.parentQ);
  // Rotate about the plate's local Z so palm normal remains in front.
  o.handQ.setFromAxisAngle(o.down.set(0,0,1),-PI/2);
  o.handQ.premultiply(o.plateQ);o.handQ.premultiply(o.parentQ.invert());
  o.down.set(0,-1,0);
  a.wrist.quaternion.slerp(o.handQ,amount);a.fingers.rotation.x*=1-amount;
}
// The attack can resolve on any frame of the strike. Continue from that
// exact point into either the resisted impact or an unopposed swing.
function swing(attack){
  if(!attack||attack.outcome==="interrupted")return null;
  const preparing=attack.phase==="windup",recovering=attack.phase==="recovery";
  const hit=attack.outcome==="hit";
  const duration=attack.duration||(hit?HIT_RECOVERY_SECONDS:rules.recovery);
  const p=recovering?clamp(1-(attack.remaining??duration)/duration,0,1):0;
  const wind=preparing?1-(attack.remaining??rules.windup)/rules.windup:1;
  const elapsed=recovering?(attack.strikeElapsed??rules.strike)+p*duration*(hit?.55:1):rules.strike-(attack.remaining??rules.strike);
  const slice=preparing?0:clamp(elapsed/rules.strike,0,1);
  const draw=ease(wind,0,.62),cut=.48*ease(wind,.82,1)+.52*ease(slice,0,.88);
  const miss=attack.outcome==="miss"?pulse(p,0,.1,.18,.57):0;
  const weight=draw*(1-ease(p,hit?.075:.14,hit?.22:.67));
  const wipe=hit?pulse(p,.08,.22,.77,.97):0;
  return {weight,cut,miss,wipe,p,hit};
}

function locomotion(r,state,dt,t,blocked,action,shutter,sag,recoil){
  const g=r.gait,k=dt?1-Math.exp(-dt*13):1;
  const speed=blocked?0:clamp(Number(state.moving??state.motion)||0,0,HUNTER_FAST_GAIT*1.4);
  r.speed=lerp(r.speed,speed,k);
  g.weight=lerp(g.weight,ease(speed,0,.73),k);
  g.crouch=lerp(g.crouch,state.crouch&&!blocked?1:0,k);
  if(speed>.02){
    const vx=state.motionX||0,vz=state.motionZ||0;
    const target=Math.hypot(vx,vz)>.02?Math.atan2(vx,vz)-(state.modelYaw??state.yaw??0):0;
    const diff=target-g.heading;
    g.heading+=Math.atan2(sin(diff),cos(diff))*(g.weight<.16?1:k);
  }
  const w=g.weight,dx=sin(g.heading),dz=cos(g.heading);
  const pace=clamp(r.speed/BASE_SPEED,0,1);
  const run=ease(r.speed,BASE_SPEED,HUNTER_FAST_GAIT);
  const cycle=(.88+1.28*pace+.68*run)*(1-.28*Math.abs(dx)-.28*g.crouch);
  r.phase=(r.phase+dt*(speed||r.speed*.24)/cycle)%1;
  const angle=2*PI*r.phase,load=sin(angle-.14)*w,lead=cos(angle)*w;
  const duty=.575-.135*pace-.115*run+.06*g.crouch;
  const lunge=action?(.14*action.cut-.042)*action.weight+.067*action.miss:0;
  const inspect=hospitalInspect(state.wardrobeSearch),push=state.doorPush?.5+.5*sin(t*9):0;
  const breath=sin(1.84*t),brace=action?.weight||0;
  const drop=(.093+.039*run)*w-(.038+.027*run)*load*load;
  const rest=state.portrait?0:(1-w)*(1-shutter)*(1-sag)*(1-recoil)*(action?0:1);
  r.pelvis.position.set(-.027*load-.032*sag+.018*brace+rest*(.022+.007*breath),
    1.01-drop-.19*g.crouch-.074*shutter-.133*sag-.057*recoil-.055*brace-.051*inspect,
    -.034*run*w+.079*shutter+lunge-.079*recoil-.04*sag);
  r.pelvis.rotation.set(0,.083*lead*dz+.12*lunge+.084*rest,.036*load-.056*sag-.031*rest);
  r.spine.rotation.set(.091+.009*breath+.17*run*w+.30*g.crouch+.48*inspect+.16*push,
    -.164*cos(angle-.2)*dz*w-.04-.19*rest,.013*breath-.053*load-.056*dx*w+.048*rest);
  const y=clamp(state.lookYaw||0,-1.04,1.04),pitch=clamp(state.lookPitch??-(state.pitch||0),-.48,.52);
  r.neck.rotation.set(pitch*.29-.066*run*w,y*.32+.043*lead*dz,0);
  r.head.rotation.set(pitch*.71-.057+.16*inspect,y*.68+.019*sin(t*.92),.026*sin(t*.8)+.016*load-.058*rest);
  r.bag.rotation.set(.06+.16*w*sin(angle-.57),.053*lead,.047+.075*load);
  for(let i=0;i<2;i++){
    const a=r.arms[i],s=a.side,l=r.legs[i];
    const swing=-s*cos(angle-.23)*w*dz,lag=s*sin(angle-.6)*w;
    a.clavicle.rotation.set(0,-s*.047*lead*dz,s*.031*lag);
    a.shoulder.rotation.set(.026+(.25+.21*run)*swing+.09*run*w-.61*inspect-.87*push,
      s*.03+.06*dx*lead,s*(.125+.045*run*w+.025*lag));
    a.elbow.rotation.set(-.204-(i?.12:.26)*rest-(.08+.42*run)*w+.083*swing-.093*lag-.45*inspect-.38*push,0,0);
    a.wrist.rotation.set(.06+.096*lag,-s*(i?.89:.36),s*(.061+.052*swing));
    a.fingers.rotation.x=i?.21+.08*lag+.12*run*w:.57;
    r.coattails[i].rotation.set(.04+(.14+.19*run)*w+.115*s*cos(angle-.61)*w+.16*brace,
      .087*lead-.079*dx*w,s*(.034+.068*run*w+.045*lag));
    // A stance travels backwards at the measured host speed. The heel
    // lifts first, then the toe rolls down before the next footfall.
    const u=(r.phase+i*.5)%1,stance=u<duty;
    const v=stance?u/duty:(u-duty)/(1-duty),arc=stance?0:sin(PI*v);
    const travel=w*cycle*duty*(stance?.5-v:ease(v,0,1)-.5);
    const pitch=w*dz*(stance?.27*ease(v,.76,1)-.125*(1-ease(v,0,.21)):
      .27-.395*ease(v,.19,1)+.31*run*arc);
    const lift=arc*(.084+.143*run-.036*g.crouch)*w*(1+.24*cos(PI*v));
    const rise=(pitch>0?.19:-.082)*sin(pitch)+lift;
    const step=state.portrait ? .093 : (1-w)*(.025+.074*rest+shutter*.15+.076*sag+.112*brace);
    g.foot.set(s*Math.max(.076,.115+.047*Math.abs(dx)*w+s*dx*travel),
      .002+l.sole*cos(pitch)+rise+.055*arc*Math.abs(dx),dz*travel+.12*arc*Math.abs(dx)-s*step);
    g.footQ.setFromAxisAngle(g.x.set(1,0,0),pitch);
    solveGroundLeg(r,l,g.foot,g);
  }
}

function combat(r,action){
  const {weight,cut,wipe,miss,p,hit}=action;
  const [arm,free]=r.arms;
  if(weight>0){
    r.spine.rotation.y=lerp(r.spine.rotation.y,-.59+1.26*cut,weight);
    r.spine.rotation.x=lerp(r.spine.rotation.x,-.048+.36*cut,weight);
    r.head.rotation.y+=weight*(.26-.61*cut);
    arm.shoulder.rotation.set(lerp(arm.shoulder.rotation.x,.71-2.52*cut,weight),
      lerp(arm.shoulder.rotation.y,-.39+.72*cut,weight),lerp(arm.shoulder.rotation.z,-.91+.72*cut,weight));
    arm.elbow.rotation.x=lerp(arm.elbow.rotation.x,-1.28+1.16*cut,weight);
    arm.wrist.rotation.set(lerp(arm.wrist.rotation.x,.23-.46*cut,weight),
      lerp(arm.wrist.rotation.y,-.27+.47*cut,weight),lerp(arm.wrist.rotation.z,.36-.55*cut,weight));
    free.shoulder.rotation.x+=weight*(-.42+1.0*cut);
    free.shoulder.rotation.z+=.29*weight;
    free.elbow.rotation.x-=.18*weight;
    r.coattails[0].rotation.y-=.21*cut*weight;
  }
  // An empty swing pulls the shoulders past the planted front boot.
  if(miss){
    r.spine.rotation.x+=.32*miss;r.spine.rotation.y+=.46*miss;
    r.head.rotation.y-=.49*miss;
    arm.shoulder.rotation.x+=.82*miss;arm.elbow.rotation.x-=.29*miss;
    free.shoulder.rotation.z+=.41*miss;free.wrist.rotation.z+=.23*miss;
  }
  if(!hit)return;
  r.stain.visible=p<.8;
  r.stain.scale.setScalar(Math.max(.01,1-.94*ease(p,.24,.78)));
  r.spine.rotation.x=lerp(r.spine.rotation.x,.32,wipe);
  r.spine.rotation.y*=1-wipe;
  r.head.rotation.x=lerp(r.head.rotation.x,.33,wipe);
  r.head.rotation.y=lerp(r.head.rotation.y,-.16,wipe);
  arm.shoulder.rotation.x=lerp(arm.shoulder.rotation.x,-.47,wipe);
  arm.shoulder.rotation.y=lerp(arm.shoulder.rotation.y,.4,wipe);
  arm.shoulder.rotation.z=lerp(arm.shoulder.rotation.z,-.12,wipe);
  arm.elbow.rotation.x=lerp(arm.elbow.rotation.x,-1.33,wipe);
  arm.wrist.rotation.set(lerp(arm.wrist.rotation.x,.12,wipe),lerp(arm.wrist.rotation.y,-.50,wipe),lerp(arm.wrist.rotation.z,.34,wipe));
  free.shoulder.rotation.x-=.58*wipe;free.elbow.rotation.x-=.71*wipe;
  posePlateWipe(r,p,pulse(p,.16,.29,.72,.88));
}

// Solve the two sleeves in the optical plane. Both hands stay on the
// actual rear controls (.22 m from centre) as the photographer leans in.
function photograph(r,progress,use){
  const lean=.65,press=ease(progress,.82,.995);
  const reach=r.arms[0].clavicle.position.y;
  const shoulderY=r.pelvis.position.y+r.waist.position.y+r.spine.position.y+reach*cos(lean);
  const shoulderZ=r.pelvis.position.z+reach*sin(lean);
  r.spine.rotation.set(lerp(r.spine.rotation.x,lean,use),r.spine.rotation.y*(1-use),r.spine.rotation.z*(1-use));
  r.neck.rotation.set(lerp(r.neck.rotation.x,-.36,use),.032*use,0);
  r.head.rotation.set(lerp(r.head.rotation.x,.45,use),.062*use,-.071*use);
  for(const a of r.arms){
    const release=a.side<0,hand=release?-1.22:-1.44;
    const target=release?OSMAN_CAMERA_MODEL.release:OSMAN_CAMERA_MODEL.grip;
    const y=target.y+(release?.023*(1-press):0)-shoulderY+.201*cos(hand)+.04*sin(hand);
    const z=OSMAN.controlOffset+target.z-shoulderZ+.201*sin(hand)-.04*cos(hand);
    const upper=-a.elbow.position.y,lower=-a.wrist.position.y;
    const bend=Math.acos(clamp((y*y+z*z-upper**2-lower**2)/(2*upper*lower),-1,1));
    const shoulder=-Math.atan2(z,-y)+Math.atan2(lower*sin(bend),upper+lower*cos(bend));
    a.clavicle.rotation.set(0,0,0);
    a.shoulder.rotation.set(lerp(a.shoulder.rotation.x,shoulder-lean,use),0,a.shoulder.rotation.z*(1-use));
    a.elbow.rotation.x=lerp(a.elbow.rotation.x,-bend,use);
    a.wrist.rotation.set(lerp(a.wrist.rotation.x,hand-shoulder+bend,use),a.wrist.rotation.y*(1-use),0);
    a.fingers.rotation.x*=1-use;
  }
}

function returnCard(r,remaining){
  const u=1-remaining/OSMAN.recover,lift=pulse(u,0,.19,.65,.99),turn=ease(u,.24,.57);
  const [arm,free]=r.arms;
  r.spine.rotation.y+=lift*(.39-.82*turn);
  r.head.rotation.x+=.22*lift;r.head.rotation.y-=.26*lift;
  arm.shoulder.rotation.set(lerp(arm.shoulder.rotation.x,-.72,lift),.55*lift,-.13-.04*lift);
  arm.elbow.rotation.x=lerp(arm.elbow.rotation.x,-1.46,lift);
  arm.wrist.rotation.x-=lift*(.58+.37*sin(turn*PI));
  arm.wrist.rotation.z+=.44*lift;
  // Spin the card about its grip, without twisting the forearm 360°.
  r.slide.rotation.y=PI*(turn+ease(u,.66,.93));
  free.shoulder.rotation.x-=.65*lift;free.shoulder.rotation.y-=.61*lift;
  free.elbow.rotation.x-=.83*lift;free.fingers.rotation.x+=.36*lift;
}

// Never write root position, hit timing or map state from a visual pose.
export function poseOsman(r,state={},dt=0,t=0){
  if(state.frozen&&!state.stun)return;
  dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
  const g=r.gait,stunned=!!state.stun,dead=state.hearts===0;
  const active=state.active!==false&&!state.delay&&!dead&&!stunned;
  const attack=state.attack,action=stunned||dead?null:swing(attack);
  const photo=active&&!attack?photoProgress(state):-1;
  g.stunAge=stunned?(dt?g.stunAge+dt:.38):0;
  const hold=ease(state.stun||0,0,.32);
  const recoil=pulse(g.stunAge,0,.09,.1,.31)*hold;
  const sag=dead?1:ease(g.stunAge,.08,.33)*hold;
  // Release the grip after the exposure, not before the shutter fires.
  if(photo>=0)g.release=ease(photo,0,.32);
  else if(!dt||!active||attack||state.osmanPhoto?.approaching)g.release=0;
  else g.release=Math.max(0,g.release-dt/.32);
  const use=ease(g.release,0,1);
  const blocked=!active||photo>=0||attack?.phase==="recovery"||state.wardrobeSearch||state.doorPush||state.listenTime;
  r.motion.position.set(0,0,0);r.motion.rotation.set(0,0,0);
  r.stain.visible=false;r.slide.rotation.set(0,0,0);
  r.slide.visible=use<.15;r.stowedSlide.visible=!r.slide.visible;
  locomotion(r,state,dt,t,blocked,action,use,sag,recoil);
  if(state.portrait)poseTitleStance(r,state,t);
  else if(stunned||dead){
    const guard=Math.max(recoil,sag),tremor=sin(g.stunAge*16)*sag*.033;
    r.spine.rotation.set(.09-.43*recoil+.48*sag+tremor,-.23*guard,.13*sag);
    r.head.rotation.set(-.34*recoil+.35*sag,.25*guard,-.18*sag);
    for(const a of r.arms){
      a.shoulder.rotation.x-=guard*(a.side<0?.17:.41);
      a.shoulder.rotation.z+=a.side*(.76*recoil+.33*sag);
      a.elbow.rotation.x-=(a.side<0?1.16:1.61)*guard;
      a.wrist.rotation.z+=a.side*.41*sag;
    }
    if(dead){r.motion.rotation.x=-PI/2+.03;r.motion.position.y=.12;}
  }else if(action)combat(r,action);
  else if(use)photograph(r,photo>=0?photo:1,use);
  else if(state.osmanReturnCard&&state.osmanExitRecovery>0)returnCard(r,state.osmanExitRecovery);
}
