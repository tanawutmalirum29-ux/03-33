import {poseHunterObstacle} from "./hunter-obstacle.js";
import {poseTitleStance} from "./title-stance.js";
import * as T from "three";
import {BASE_SPEED,HUNTER_FAST_GAIT} from "./movement-speeds.js";
import {attackRules,HIT_RECOVERY_SECONDS} from "./ghost-combat.js";
import {hospitalInspect} from "./hospital-hide-motion.js";
import {solveGroundLeg} from "./warden-gait.js";

const {clamp,smoothstep:step,lerp:mix}=T.MathUtils;
const {sin,cos,PI}=Math;
const pulse=(u,a,b,c,d)=>step(u,a,b)*(1-step(u,c,d));
const euler=new T.Euler();
const vec=()=>new T.Vector3(),quat=()=>new T.Quaternion();
const ik={inv:quat(),q:quat(),footQ:quat(),mat:new T.Matrix4(),target:vec(),direction:vec(),
  bend:vec(),knee:vec(),x:vec(),y:vec(),z:vec()};
const goal=vec(),across=vec(),normal=vec(),axis=vec(),hinge=quat(),basis=new T.Matrix4();
const X=new T.Vector3(1,0,0);

function gait(r,state,dt,brace,thrust,collapse){
  const yaw=state.modelYaw||0,speed=state.stationary||state.cursedSwapRemaining||state.stun||state.frozen||state.delay?0:
    clamp(Number(state.moving)||0,0,8);
  const ease=dt?1-Math.exp(-dt*15):1;
  const run=step(speed,BASE_SPEED,HUNTER_FAST_GAIT),length=1.39+.46*run,duty=.41-.13*run;
  r.walk=mix(r.walk||0,Math.min(1,speed/.6),ease);
  r.run=mix(r.run||0,run,ease);
  if(speed>.02){
    const target=Math.hypot(state.motionX,state.motionZ)>.01?Math.atan2(state.motionX,state.motionZ)-yaw:0;
    const diff=target-(r.heading||0);
    r.heading=(r.heading||0)+Math.atan2(sin(diff),cos(diff))*ease;
  }
  r.stride=((r.stride||0)+speed*dt/length)%1;
  const dx=sin(r.heading||0),dz=cos(r.heading||0),w=r.walk,cycle=r.stride*2*PI;
  const sway=sin(cycle)*w;
  let y=.584-.033*w+.015*w*sin(2*cycle-1.2)-.095*brace-.038*thrust-.157*collapse;
  r.pelvis.position.set(-.014*sway+.022*brace,y,.045*thrust-.04*brace);
  r.pelvis.rotation.set(0,.116*w*cos(cycle)*dz,.037*sway-.04*brace);
  for(const l of r.legs){
    const u=(r.stride+(l.side>0?.5:0))%1,contact=u<duty;
    const v=contact?u/duty:(u-duty)/(1-duty),arc=contact?0:sin(v*PI);
    const along=w*length*duty*(contact?.5-v:step(v,0,1)-.5);
    const roll=w*dz*(contact?.33*step(v,.73,1)-.135*(1-step(v,0,.2)):
      .33-.465*step(v,.3,1)+.32*arc);
    l.roll=roll;
    const rise=.066*cos(roll)+(roll>0?.113:-.047)*sin(roll);
    const target=l.target??=vec();
    target.set(l.side*Math.max(.035,.066+l.side*dx*along*.55+.022*brace),
      rise+arc*w*(.057+.079*run),along*dz+.064*arc*Math.abs(dx)+l.side*(.094*thrust+.086*brace));
    const d=ik.x.copy(l.hip.position).applyQuaternion(r.pelvis.quaternion);
    const x=target.x-d.x-r.pelvis.position.x,z=target.z-d.z-r.pelvis.position.z;
    y=Math.min(y,target.y-d.y+Math.sqrt(Math.max(0,.521**2-x*x-z*z)));
  }
  r.pelvis.position.y=y;
  for(const l of r.legs){
    ik.footQ.setFromEuler(euler.set(l.roll,l.side*.056,0,"YXZ"));
    solveGroundLeg(r,l,l.target,ik);
  }
}

// Place the good hand against the moving metal, in the torso's frame.
// The contact travels from the heel of the fork out towards its four tips.
function wipe(r,amount,progress){
  const [hand,left]=r.arms;
  goal.set(0,-.162-.092-.085*progress,.035).applyQuaternion(left.elbow.quaternion).add(left.elbow.position)
    .applyQuaternion(left.shoulder.quaternion).add(left.shoulder.position).add(left.clavicle.position)
    .sub(hand.clavicle.position).sub(hand.shoulder.position);
  const a=.186,b=.227,d=clamp(goal.length(),.15,a+b-.002),h=(a*a-b*b+d*d)/(2*d);
  goal.normalize();
  across.set(-.61,-1,-.23);across.addScaledVector(goal,-goal.dot(across)).normalize();
  normal.copy(goal).multiplyScalar(-h).addScaledVector(across,-Math.sqrt(Math.max(0,a*a-h*h))).normalize();
  axis.crossVectors(normal,goal).normalize();across.crossVectors(axis,normal);
  hand.shoulder.quaternion.slerp(hinge.setFromRotationMatrix(basis.makeBasis(axis,normal,across)),amount);
  hand.elbow.quaternion.slerp(hinge.setFromAxisAngle(X,-Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1))),amount);
  hand.wrist.rotation.set(mix(hand.wrist.rotation.x,.04,amount),mix(hand.wrist.rotation.y,.17,amount),mix(hand.wrist.rotation.z,.04,amount));
  hand.fingers.rotation.x=mix(hand.fingers.rotation.x,-1.1,amount);
}

function fabric(r,beat,lean,arc,twist){
  const {locks,hem}=r;
  for(let i=0;i<locks.pos.count;i++){
    const k=i*3,x=locks.rest[k],y=locks.rest[k+1],z=locks.rest[k+2];
    const a=step(-y,-.018,.34);
    if(!a)continue;
    const sway=a*(.014*sin(beat+z*24+a)+twist*.088);
    locks.pos.setXYZ(i,x+sway-.027*arc*a,y+a*.055*arc,z+a*(.086*lean-.075*arc+.008*cos(beat+.4)));
  }
  locks.pos.needsUpdate=true;
  const front=Math.min(r.legs[0].hip.rotation.x,r.legs[1].hip.rotation.x);
  const rear=Math.max(r.legs[0].hip.rotation.x,r.legs[1].hip.rotation.x);
  for(let i=0;i<hem.pos.count;i++){
    const k=i*3,x=hem.rest[k],y=hem.rest[k+1],z=hem.rest[k+2];
    const a=step(-y,0,.33),theta=mix(rear,front,step(z,-.1,.1))*a*.79;
    const flare=1+a*(.04*r.walk+.26*arc);
    hem.pos.setXYZ(i,x*flare+.011*a*r.walk*sin(beat-a),
      y*cos(theta)-z*sin(theta)+a*(.026*arc+.009*r.walk*sin(beat*2+8*x)),
      y*sin(theta)+z*cos(theta)*flare);
  }
  hem.pos.needsUpdate=true;hem.g.computeVertexNormals();
}

export function poseCursedDoll(r,state,dt,t){
  const fixed=!!state.stationary,remaining=state.cursedSwapRemaining||0;
  const swapping=remaining>0,progress=swapping?clamp(1-remaining,0,1):0;
  const arc=pulse(progress,0,.46,.81,1),fold=pulse(progress,0,.19,.22,.46);
  const spiral=step(progress,.12,.95),sign=fixed?-1:1;
  // A distinct acceleration, hang and slack release on every stun.
  const stun=state.frozen?1:state.stun||0;
  r.stunAge=stun>0?(r.stunAge||0)+dt:0;
  const jerk=pulse(r.stunAge,0,.072,.085,.26)*step(stun,0,.11);
  const sag=step(r.stunAge,.085,.34)*step(stun,.008,.26);
  const tremor=sag*(.047*sin(26*r.stunAge)+.025*sin(9*r.stunAge));
  const inspect=hospitalInspect(state.wardrobeSearch);
  const listen=state.listenTime>0?1:0;
  const atk=stun||fixed||swapping?null:state.attack,rules=attackRules(state);
  const recovery=atk?.phase==="recovery";
  const hit=recovery&&atk.outcome==="hit",miss=recovery&&atk.outcome==="miss";
  const elapsed=recovery?Math.max(0,(atk.duration||(hit?HIT_RECOVERY_SECONDS:rules.recovery))-atk.remaining):0;
  const release=recovery?(hit?atk.strikeElapsed??0:rules.strike)+elapsed:0;
  const prepare=atk?.phase==="windup"?clamp(1-atk.remaining/rules.windup,0,1):atk?1:0;
  const strike=atk?.phase==="strike"?rules.strike-atk.remaining:release;
  // At the opening of the active window the tines already point at the
  // victim. Resume the follow-through from the actual late-contact phase.
  const wind=pulse(prepare,0,.59,.65,1);
  const stab=step(prepare,.61,1)*(1-step(strike,.13,.39));
  // The shoulder leads the short stabbing motion. Unfold the elbow last.
  const cock=pulse(prepare,0,.59,.83,1);
  const extend=step(prepare,.84,1)*(1-step(strike,.13,.39));
  const sweep=miss?pulse(elapsed,0,.17,.24,.57):0;
  const recoil=recovery&&!miss?pulse(elapsed,.015,.19,.26,.52):0;
  const clean=hit?pulse(elapsed,.34,.73,1.99,2.58):0;
  const travel=step(elapsed,.88,1.83);
  const flick=hit?pulse(elapsed,1.94,2.13,2.17,2.54):0;
  const idle=fixed?0:sin(t*2.44);
  const look=fixed?0:clamp(state.lookYaw||0,-1.3,1.3);
  const pitch=fixed?0:clamp(state.lookPitch||0,-.72,.8);
  const placeSeq=state.cursedPlaceSeq||0;
  if(placeSeq>r.placeSeq)r.placeFX=.46;
  r.placeSeq=placeSeq;
  r.placeFX=Math.max(0,(r.placeFX||0)-dt);
  const place=atk||swapping||stun?0:pulse(r.placeFX,0,.23,.32,.46);
  const fall=state.hearts===0?step(10-state.respawnRemaining,.015,.68):0;
  const respawn=state.respawnSeq||0;
  if(respawn>r.respawnSeq)r.rise=.54;
  r.respawnSeq=respawn;r.rise=Math.max(0,(r.rise||0)-dt);
  const crumple=Math.max(fall,step(r.rise,0,.54));
  const seq=state.cursedSwapSeq||0;
  if(seq>r.swapSeq)r.swapFX=.26;
  r.swapSeq=seq;r.swapFX=Math.max(0,(r.swapFX||0)-dt);
  const land=sin(PI*r.swapFX/.26);
  gait(r,state,dt,sag+.55*land+.47*place,stab+.45*sweep,fold+crumple);
  const cycle=r.stride*2*PI,walk=r.walk;
  const turn=sign*(.42*arc+PI*2*spiral);
  r.motion.position.set(0,.225*arc+.122*crumple,0);
  r.motion.rotation.set(0,turn,-1.44*crumple);
  const lean=.022+(.066+.084*r.run)*walk+.012*idle-.28*wind+.36*stab+.53*sweep-.13*recoil
    +.13*clean+.52*inspect+.38*fold-.24*arc-.39*jerk+.64*sag+.21*land+.23*place+.62*crumple;
  r.spine.rotation.set(lean,.14*walk*cos(cycle)-.61*wind+.49*stab+.78*sweep-.18*clean+.33*sign*arc,
    .022*idle+.14*wind-.14*stab-.17*jerk+.18*sag+tremor);
  r.neck.rotation.set(-.27*pitch-.31*lean+.08*clean+.28*sag,.31*look,-.049+.15*listen);
  r.head.rotation.set(-.63*pitch-.30*lean+.31*clean-.22*jerk+.48*sag+.23*inspect+.46*fold-.36*arc,
    .69*look+.05*idle-.29*stab+.27*wind-.39*sweep-.5*sign*arc+.13*listen,
    -.084+.031*idle+.14*wind-.09*stab+.33*jerk-.36*sag+tremor+.38*sign*arc+.12*land);
  for(const l of r.arms){
    const s=l.side,left=s>0,pump=-s*(.235+.185*r.run)*walk*cos(cycle-.19);
    let arm=.073+pump+.02*idle,elbow=-.17-(.08+.17*r.run)*walk,spread=.195+.05*walk,yaw=-s*.07;
    arm=mix(arm,left?.61:-.94,wind);elbow=mix(elbow,left?-1.64:-.62,cock);
    spread+=wind*(left?.77:.17);
    arm=mix(arm,left?-1.27:-1.08,stab);elbow=mix(elbow,left?-.22:-.65,extend);
    yaw+=left?-.58*stab:-.04*stab;spread=mix(spread,left?.105:.54,stab);
    arm+=sweep*(left?-1.06:.72)+recoil*(left?.31:.52);
    elbow-=(left?.77:.38)*recoil;
    if(left){
      arm=mix(arm,-.75,clean)+.28*flick;
      elbow=mix(elbow,-1.06,clean)-.42*flick;
      yaw=mix(yaw,-.88,clean)+.68*flick-.78*sweep;
      spread=mix(spread,.11,clean);
    }else{
      arm-=.62*listen+.89*inspect+1.33*place;elbow-=1.64*listen+.4*inspect;
      spread+=.24*listen;
    }
    arm=mix(arm,-.41,fold);elbow=mix(elbow,-1.67,fold);
    arm=mix(arm,-1.24-.62*s*sign,arc);elbow=mix(elbow,-.43+.23*s*sign,arc);
    spread+=.85*arc+.58*jerk;
    arm+=.64*jerk-.19*sag+.21*land+.23*place+.62*crumple;
    elbow=mix(elbow,-.075+tremor,sag);
    l.clavicle.rotation.set(0,-s*.12*walk*cos(cycle),s*(.14*jerk-.21*sag));
    l.shoulder.rotation.set(arm,yaw,s*spread,"YXZ");
    l.elbow.rotation.set(elbow,0,0);
    if(l.wrist){
      l.wrist.rotation.set(.09+.48*sag,.85-.53*stab,.09*idle);
      l.fingers.rotation.x=-.22-.63*wind-.34*walk+.16*arc-.58*jerk;
    }
  }
  if(clean)wipe(r,clean,travel);
  const reach=Math.max(stab,wind,clean,arc,sweep,recoil,.68*place);
  r.viewPitch=mix(-1.83,-.32,reach)+.45*sag+.09*walk*cos(cycle)-.61*wind-.18*clean;
  r.viewReach=reach;
  r.viewSwap=pulse(progress,0,.22,.83,1);
  r.viewTime=progress;
  r.viewYaw=.4*stab-.18*wind+.36*sweep+.045*idle;
  r.viewLift=.01*walk*sin(cycle*2)+.074*arc-.052*sag+.012*idle+.066*clean;
  r.viewRoll=sign*.28*arc-.09*stab+.14*jerk;
  r.stains.visible=hit&&travel<1;
  r.stains.scale.y=1-.92*travel;r.stains.position.y=-.215*(1-r.stains.scale.y);
  r.drops.visible=hit&&elapsed<.32;
  if(r.drops.visible){
    const u=elapsed/.32;
    // Release at the actual outer tine in motion space, then follow a
    // short ballistic arc independently of the arm on recoil.
    if(!r.splash){
      r.splash=r.splashOrigin??=vec();
      r.splash.set(-.012,-.219,.02);
      for(let node=r.weapon;node!==r.motion;node=node.parent)
        r.splash.applyQuaternion(node.quaternion).add(node.position);
    }
    r.drops.position.copy(r.splash);
    r.drops.position.x-=.15*u;r.drops.position.y+=.32*u-.50*u*u;r.drops.position.z+=.14*u;
    r.drops.scale.setScalar(.23+u);r.drops.rotation.z=-1.8*u;
  }else r.splash=null;
  r.binding.visible=swapping;
  if(swapping){
    const k=pulse(progress,0,.19,.89,1);
    r.binding.rotation.y=sign*progress*PI*2;
    r.binding.scale.set(.62+.64*k,k,.62+.64*k);
  }
  if(state.portrait)poseTitleStance(r,state,t);
  poseHunterObstacle(r,state);
  fabric(r,fixed?0:t*2.7+cycle,r.spine.rotation.x,arc,.6*walk*sin(cycle)+.7*stab+jerk+sign*arc);
}
