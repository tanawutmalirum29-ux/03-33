// A jointed porcelain automaton, not a human walk with a faster clock.
// Each foot is advanced by actual travelled metres and held on the ground
// through stance. Upper-body timing is deliberately asymmetric; no change
// to the host's collision, movement, skill, attack or stun rules.
import * as T from "three";
import {BASE_SPEED,HUNTER_FAST_GAIT} from "./movement-speeds.js";
import { initDollDrape } from "./doll-drape.js";
import { solveGroundLeg } from "./warden-gait.js";

const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t),unit=t=>clamp(t,0,1);
export const DOLL_GAIT=Object.freeze({walk:BASE_SPEED,run:HUNTER_FAST_GAIT,cycleWalk:1.65,cycleRun:2.46});
export function sampleDollStep(phase,speed,side=0){
 const u=((phase%1)+1)%1,run=unit((speed-DOLL_GAIT.walk)/(DOLL_GAIT.run-DOLL_GAIT.walk));
 const low=unit(speed/DOLL_GAIT.walk);
 const cycleLength=mix(.76,DOLL_GAIT.cycleWalk,low)+(DOLL_GAIT.cycleRun-DOLL_GAIT.cycleWalk)*run;
 // Left (needle arm) side takes weight slightly longer, right lifts sharply.
 // Double support at a walk gives way to a short airborne interval.
 const duty=mix(side===0?.66:.62,side===0?.53:.50,low)-run*(side===0?.21:.195);
 const extent=cycleLength*duty*.5;
 if(u<duty){
   const f=u/duty;
   // Linear travel throughout stance; heel settles, toe leaves last.
   const roll=f<.20?-.19*(1-ease(f/.20)):f>.79?.23*ease((f-.79)/.21):0;
   return {z:extent*(1-2*f),raise:roll>=0?.151*Math.sin(roll):.063*Math.sin(-roll),roll,contact:true,cycleLength,run,duty};
 }
 const f=(u-duty)/(1-duty);
 // Lift before advancing. The free heel hangs on its hinge at a walk,
 // whereas the sprint folds it back and releases it in one longer arc.
 const release=mix(.21,.135,run);
 const travel=ease(unit((f-release)/(1-release-.045)));
 const lift=ease(unit(f/mix(.27,.32,run)))*ease(unit((1-f)/mix(.31,.66,run)));
 const roll=mix(.23,-.19,ease(unit((f-.29)/(.60-.10*run))))
   +(.16+.21*run)*Math.sin(unit(f/(1-.14*run))*Math.PI)**2;
 const height=mix(side===0?.105:.137,side===0?.166:.180,run);
 const raise=lift*height+(roll>=0?.151*Math.sin(roll):.063*Math.sin(-roll));
 return {z:mix(-extent,extent,travel),raise,roll,contact:false,cycleLength,run,duty};
}

// Only the onset is timed locally. Each release reads the authoritative
// countdown, including the shortened guard stun and extensions by a ward.
function stagger(s,remaining,dt){
 s.age=remaining>0?s.age+dt:0;
 const t=s.age,step=T.MathUtils.smoothstep;
 s.kick=step(t,0,.09)*(1-step(t,.11,.28))*step(remaining,0,.16);
 s.drop=step(t,.10,.36)*step(remaining,.085,.41);
 s.hang=step(t,.16,.43)*step(remaining,0,.255);
 // One shoe catches behind the body. Lift it again to reset before
 // control returns, keeping the other foot under the bearing hip.
 s.brace=step(t,.058,.265)*step(remaining,.095,.32);
 s.lift=.044*4*s.brace*(1-s.brace);
 const rebound=Math.max(0,t-.29);
 s.rock=s.hang*(.084*Math.sin(13*rebound)*Math.exp(-3.6*rebound)+.026*Math.sin(t*5));
 s.catch=step(t,.38,.55)*step(remaining,0,.075)*(1-step(remaining,.075,.19));
}

function initDoll(r){
 const g={
   phase:0,speed:0,weight:0,dirX:0,dirZ:1,hipHeight:.924,contacts:[true,true],
   plants:r.legs.map(()=>({locked:false,x:0,z:0,swingX:0,swingZ:0,lastX:0,lastZ:0,valid:false,replant:0})),
   stepCount:0,jolt:0,joltVelocity:0,idleClock:0,idleBeat:0,
   ...initDollDrape(r),stun:{age:0},
   legs:r.legs.map(l=>({hip:l.hip.position,knee:new T.Vector3(),length:l.upperLen})),
   inv:new T.Quaternion(),q:new T.Quaternion(),footQ:new T.Quaternion(),mat:new T.Matrix4(),
   target:new T.Vector3(),direction:new T.Vector3(),bend:new T.Vector3(),knee:new T.Vector3(),x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3(),foot:new T.Vector3()};
 r.dollGait=g;return g;
}

export function advanceDoll(r,state,dt,rootYaw,action){
 const g=r.dollGait||initDoll(r);
 const {stun}=g;
 stagger(stun,state.stun||0,dt);
 const blocked=state.attack?.phase==="recovery"||state.stun||state.delay||state.wardrobeSearch||state.doorPush||state.listenTime||state.active===false;
 const speed=blocked?0:clamp(typeof state.moving==="number"?state.moving:(state.moving?1.35:0),0,8.5);
 const k=dt?1-Math.exp(-dt*(state.stun?20:14)):1;
 g.speed=mix(g.speed,speed,k);g.weight=mix(g.weight,unit(speed/.75),k);
 const weight=g.weight, vx=Number(state.motionX),vz=Number(state.motionZ);
 if(speed>.04&&Number.isFinite(vx)&&Number.isFinite(vz)&&Math.hypot(vx,vz)>.04){
   const c=Math.cos(rootYaw),s=Math.sin(rootYaw),len=Math.hypot(vx,vz);
   const a=Math.atan2(g.dirX,g.dirZ),b=Math.atan2((c*vx-s*vz)/len,(s*vx+c*vz)/len);
   const angle=a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(weight<.15?1:k);
   g.dirX=Math.sin(angle);g.dirZ=Math.cos(angle);
 }else if(speed>.04&&!Number.isFinite(vx)){g.dirX=0;g.dirZ=1;}
 const base=sampleDollStep(g.phase,g.speed);
 g.phase=(g.phase+dt*(speed>0?speed:g.speed*.25)/base.cycleLength)%1;
 const left=sampleDollStep(g.phase,g.speed,0),right=sampleDollStep(g.phase+.5,g.speed,1);
 const cycle=g.phase*TAU,run=left.run*weight;
 // One load per planted heel, delayed from contact by the pin joint.
 const beat=(g.phase*2)%1;
 const load=ease(unit(beat/.19))*(1-ease(unit((beat-.19)/.43)));
 const support=Math.sin(cycle-.14);
 g.cycle=cycle;g.run=run;g.load=load;
 // World-oriented stance anchors are advected by the measured host
 // displacement, not by the character's facing. A planted shoe can stay
 // put when the player rotates or reverses. On swing the previous anchor
 // is released through a smooth offset, avoiding a foot discontinuity.
 const cYaw=Math.cos(rootYaw),sYaw=Math.sin(rootYaw);
 const worldVx=speed>.04?(Number.isFinite(vx)&&Number.isFinite(vz)?vx:(cYaw*g.dirX+sYaw*g.dirZ)*speed):0;
 const worldVz=speed>.04?(Number.isFinite(vx)&&Number.isFinite(vz)?vz:(-sYaw*g.dirX+cYaw*g.dirZ)*speed):0;
 // Narrow puppet hips shift toward the supporting side, not a broad sway.
 // Small motion at the torso; enough flex to keep both rigid leg links legal.
 const sway=-.022*support*weight,twist=.096*Math.cos(cycle+.16)*weight;
 g.twist=twist;
 const reach=r.legs[0].upperLen+r.legs[0].lowerLen;
 const maxZ=Math.max(Math.abs(left.z*weight),Math.abs(right.z*weight));
 const limit=r.legs[0].ankleHeight+.010+Math.sqrt(Math.max(.32,(reach-.022*weight)**2-(maxZ+.05*weight)**2));
 const desired=.924-.044*weight-.034*run-(.020*weight+.015*run)*load;
 g.hipHeight=mix(g.hipHeight,Math.min(desired,limit),k);
 r.motion.position.set(0,0,0);
 r.pelvis.position.set(sway+.039*stun.drop+.26*stun.rock,
   g.hipHeight-.035*stun.kick-.142*stun.drop,
   -.022*run*g.dirZ-.041*stun.kick-.093*stun.drop);
 r.pelvis.rotation.set(0,twist*g.dirZ+.122*stun.drop,
   -.034*support*weight-.065*stun.drop+.32*stun.rock);
 // The rear leg folds under the doll as the empty hand reaches down.
 // Keep the supporting shoe on the floor and solve both hinges as usual.
 const crouch=action?.crouch||0,stepBack=action?.stepBack||0;
 g.crouch=crouch;
 r.pelvis.position.y-=.499*crouch;
 r.pelvis.position.z+=.055*crouch;
 for(let i=0;i<r.legs.length;i++){
   const l=r.legs[i],f=i===0?left:right,z=f.z*weight;
   if(f.contact&&!g.contacts[i]&&weight>.65){
     g.stepCount++;
     // Intermittent short spring recoil of the wooden neck, rather than
     // falling into a new random pose at every render frame.
     if(g.stepCount%3===1)g.joltVelocity+=i===0?1.8:-1.4;
   }
   g.contacts[i]=f.contact;
   const lateral=(i===0?-1:1)*(.013+.010*run)*weight;
   // Shift sideways with physical travel, retaining the rig's left/right identity.
   // Backpedalling uses a low shuffle rather than lifting the knee
   // toward the waist; lateral travel also clears the floor less high.
   const liftFactor=f.contact?Math.max(0,g.dirZ):(.58+.42*Math.max(0,g.dirZ));
   let fx=l.x+lateral+g.dirX*z,fz=g.dirZ*z;
   if(i===1){
     fx+=.046*stun.brace+.071*stepBack;
     fz-=.145*stun.brace+.382*stepBack;
   }
   const lock=g.plants[i],nomX=cYaw*fx+sYaw*fz,nomZ=-sYaw*fx+cYaw*fz;
   const priorX=lock.lastX-worldVx*dt,priorZ=lock.lastZ-worldVz*dt;
   let landed=false,replantLift=i===1?stun.lift+.21*stepBack*(1-stepBack):0;
   lock.replant=Math.max(0,lock.replant-dt);
   if(weight>.90&&speed>.15&&dt>0){
     if(f.contact){
       if(!lock.locked){
         // On a new landing, the swing foot goes to the reachable target;
         // it is locked after the velocity-limited transition below.
         landed=true;
       }else{
         lock.x-=worldVx*dt;lock.z-=worldVz*dt;
         const ax=cYaw*lock.x-sYaw*lock.z,az=sYaw*lock.x+cYaw*lock.z;
         const h=Math.hypot(ax-l.x,az);
         const maxReach=Math.sqrt(Math.max(.025,(l.upperLen+l.lowerLen-.009)**2-(g.hipHeight-l.ankleHeight-.010)**2));
         if(h>maxReach+.035){
           const q=(maxReach+.035)/h;fx=l.x+(ax-l.x)*q;fz=az*q;
           lock.replant=.105;lock.locked=false;
         }else{fx=ax;fz=az;}
       }
     }else{
       const u=((g.phase+i*.5)%1+1)%1,swing=unit((u-f.duty)/(1-f.duty));
       if(lock.locked){
         lock.x-=worldVx*dt;lock.z-=worldVz*dt;
         lock.swingX=clamp(lock.x-nomX,-.22,.22);
         lock.swingZ=clamp(lock.z-nomZ,-.22,.22);
         lock.locked=false;
       }
       const fade=1-ease(swing);
       const xx=lock.swingX*fade,zz=lock.swingZ*fade;
       fx+=cYaw*xx-sYaw*zz;fz+=sYaw*xx+cYaw*zz;
     }
   }else{
     lock.locked=false;lock.swingX=0;lock.swingZ=0;lock.replant=0;
   }
   let wx=cYaw*fx+sYaw*fz,wz=-sYaw*fx+cYaw*fz;
   // An instantaneous camera rotation may change the authored target by
   // half a metre. A free foot has a bounded world swing speed, even then.
   // Normal locked feet never pass through this limiter.
   if(lock.valid&&dt>0&&(!lock.locked||landed)){
     const jumpX=wx-priorX,jumpZ=wz-priorZ,jump=Math.hypot(jumpX,jumpZ);
     const maxV=5+2.15*Math.max(speed,g.speed),limit=maxV*dt;
     if(jump>limit){const q=limit/jump;wx=priorX+jumpX*q;wz=priorZ+jumpZ*q;}
     fx=cYaw*wx-sYaw*wz;fz=sYaw*wx+cYaw*wz;
   }
   if(landed&&lock.replant<=0){lock.locked=true;lock.x=wx;lock.z=wz;}
   // A short visible lifted reposition if a violent turn exhausts reach.
   // The foot is not falsely declared planted during this recovery.
   if(lock.replant>0){
     lock.locked=false;replantLift=.052*Math.sin(Math.PI*unit(1-lock.replant/.105));
   }
   lock.lastX=wx;lock.lastZ=wz;lock.valid=true;
   // Roll the sole about the toe or heel and solve to the ankle above it.
   // The ceramic shin now terminates inside the moving shoe even in a sprint.
   const toe=i===1?.82*stepBack:0;
   const roll=f.roll*weight*Math.max(0,g.dirZ)+toe;
   replantLift+=.151*Math.sin(toe);
   g.foot.set(fx,.010+f.raise*weight*liftFactor+replantLift+l.ankleHeight*Math.cos(roll),fz+l.ankleHeight*Math.sin(roll));
   g.footQ.setFromAxisAngle(g.x.set(1,0,0),roll);
   solveGroundLeg(r,l,g.foot,g);
   g.legs[i].knee.set(0,-l.upperLen,0).applyQuaternion(l.hip.quaternion).add(l.hip.position);
 }
 // On a long stop the doll can remain eerily still, then its neck
 // briefly catches at a worn joint. Never jitter during stun or freeze.
 if(speed<.04&&!blocked&&!action&&weight<.08){
   g.idleClock+=dt;
   const beat=Math.floor((g.idleClock+.8)/2.65);
   if(beat!==g.idleBeat){g.idleBeat=beat;g.joltVelocity+=beat%2?1.0:-.85;}
 }else{g.idleClock=0;g.idleBeat=0;}
 for(let remaining=dt;remaining>1e-8;){const d=Math.min(remaining,1/60);remaining-=d;
   g.joltVelocity+=(-g.jolt*96-g.joltVelocity*13)*d;g.jolt=clamp(g.jolt+g.joltVelocity*d,-.15,.15);
 }
 poseHinges(r,g,state);
 return g;
}

// Round the ends of the swing into short holds, without discontinuous
// pose changes. Shoulder, elbow, loose wrist and head catch in sequence.
const swing=angle=>T.MathUtils.smoothstep(Math.cos(angle),-.86,.86)*2-1;
function poseHinges(r,g,state){
 const {cycle,weight,run,load,stun,dirZ,dirX}=g;
 const {kick,drop,hang,rock}=stun;
 const drive=weight*swing(cycle+.19),elbow=weight*swing(cycle-.39);
 const wrist=weight*swing(cycle-.98),jolt=g.jolt;
 const lean=.043*weight+.237*run;
 const track=1-Math.max(kick,hang);
 const portrait=!!state.portrait;
 const yaw=clamp(state.lookYaw||0,portrait?-1.25:-.78,portrait?1.25:.78)*track;
 const pitch=clamp(state.lookPitch??-(state.pitch||0),-.35,.32)*track;
 const snap=.047*load*weight;
 r.spine.rotation.set(.045+lean*dirZ+snap-.12*r.attack-.37*kick+.49*drop,
   -g.twist*.84+drive*(.072+.094*run)*dirZ-.20*kick-.26*drop+(portrait?-.18:0),
   -.035-.49*lean*dirX+.048*elbow+.19*jolt+.13*kick+.171*drop+rock);
 r.neck.rotation.set(.015+pitch*.33-.26*lean*dirZ-.16*kick+.13*hang,
   yaw*.33-.058*drive+.19*kick,-.051-.042*elbow-.19*kick-.19*hang);
 r.head.rotation.set(.021+pitch*.67+.08*r.attack+.26*jolt-.43*lean*dirZ-.52*snap
   -.23*kick+.255*hang-.14*stun.catch,
   yaw*.67+jolt*(state.active===false?.35:1)-.095*wrist+.24*hang,
   -.13+.775*jolt+.081*wrist+.42*kick-.32*hang+1.6*rock+.19*stun.catch);

 // The carrying wrist and four fingers keep the same diagonal grip.
 const held=r.arms[0],free=r.arms[1],brace=weight-run;
 held.shoulder.rotation.set(-.13+.068*drive*dirZ-.143*brace-.31*run+.20*kick-.36*drop,
   -.05-.12*run,-.261-.10*run-.38*kick-.11*hang-.08*rock);
 held.elbow.rotation.set(-.32-.097*elbow-.237*brace-.34*run-.55*kick+.19*hang,0,0);
 held.wrist.rotation.set(.385+.069*wrist+.13*hang,-.25,.61+.062*elbow+.21*hang);
 held.fingers.rotation.x=-.03;
 // The unloaded arm winds up higher at speed. At impact its shoulder
 // flies open, then the forearm drops and the fingers curl last.
 free.shoulder.rotation.set(.085+.24*run-(.41+.32*run)*drive*dirZ
   -.97*kick-.48*drop+.12*rock,.05+.18*drive+.31*kick,
   .261+.082*drive+.14*run+.73*kick+.10*hang);
 free.elbow.rotation.set(-.18-.18*weight-.52*run-.275*elbow-.61*kick+.11*hang,0,0);
 free.wrist.rotation.set(.8*jolt+.31*wrist+.22*run-.45*kick+.54*hang,
   -1.06+.23*elbow+.28*hang,.06-.21*wrist+.15*kick-.24*hang);
 free.fingers.rotation.x=clamp(.10+.5*jolt+.085*(weight-wrist)+.16*run+.36*hang,0,.68);
}
