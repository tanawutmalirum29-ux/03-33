// A jointed porcelain automaton, not a human walk with a faster clock.
// Each foot is advanced by actual travelled metres and held on the ground
// through stance. Upper-body timing is deliberately asymmetric; no change
// to the host's collision, movement, skill, attack or stun rules.
import * as T from "three";
import { skirtRadius } from "./doll-dress.js";
import { solveGroundLeg } from "./warden-gait.js";

const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t),unit=t=>clamp(t,0,1);
export const DOLL_GAIT=Object.freeze({walk:3.65,run:5.8,cycleWalk:1.28,cycleRun:1.64});
export function sampleDollStep(phase,speed,side=0){
 const u=((phase%1)+1)%1,run=unit((speed-DOLL_GAIT.walk)/(DOLL_GAIT.run-DOLL_GAIT.walk));
 const low=unit(speed/DOLL_GAIT.walk);
 const cycleLength=mix(.76,DOLL_GAIT.cycleWalk,low)+(DOLL_GAIT.cycleRun-DOLL_GAIT.cycleWalk)*run;
 // Left (needle arm) side takes weight slightly longer, right lifts sharply.
 const duty=mix(side===0?.66:.62,side===0?.60:.55,low)-run*(side===0?.075:.045);
 const extent=cycleLength*duty*.5;
 if(u<duty){
   const f=u/duty;
   // Linear travel throughout stance; heel settles, toe leaves last.
   const roll=f<.20?-.19*(1-ease(f/.20)):f>.79?.23*ease((f-.79)/.21):0;
   return {z:extent*(1-2*f),raise:roll>=0?.151*Math.sin(roll):.063*Math.sin(-roll),roll,contact:true,cycleLength,run,duty};
 }
 const f=(u-duty)/(1-duty),travel=ease(f);
 // A brisk hinge lift, a short controlled swing, then a precise heel set.
 const lift=f<.28?ease(f/.28):f<.58?1-.14*ease((f-.28)/.30):.86*(1-ease((f-.58)/.42));
 const roll=mix(.23,-.19,ease(f));
 return {z:mix(-extent,extent,travel),raise:lift*mix(side===0?.105:.145,side===0?.155:.185,run)+(roll>=0?.151*Math.sin(roll):.063*Math.sin(-roll)),roll,contact:false,cycleLength,run,duty};
}

function initDoll(r){
 const g={phase:0,speed:0,weight:0,dirX:0,dirZ:1,hipHeight:.924,contacts:[true,true],plants:[{locked:false,x:0,z:0,swingX:0,swingZ:0,lastX:0,lastZ:0,valid:false,replant:0},{locked:false,x:0,z:0,swingX:0,swingZ:0,lastX:0,lastZ:0,valid:false,replant:0}],stepCount:0,jolt:0,joltVelocity:0,idleClock:0,idleBeat:0,
   clothX:0,clothZ:0,clothDirty:false,cloth:[],legs:r.legs.map(()=>({hip:new T.Vector3(),knee:new T.Vector3()})),
   inv:new T.Quaternion(),q:new T.Quaternion(),footQ:new T.Quaternion(),mat:new T.Matrix4(),
   target:new T.Vector3(),direction:new T.Vector3(),bend:new T.Vector3(),knee:new T.Vector3(),x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3(),foot:new T.Vector3()};
 r.skirt.traverse(o=>{
   if(!o.isMesh)return;
   const attr=o.geometry.attributes.position,radii=new Float32Array(attr.count);
   for(let i=0;i<attr.count;i++){
     const [w,d]=skirtRadius(attr.getY(i)),x=attr.getX(i),z=attr.getZ(i);
     radii[i]=.93*Math.hypot(x,z)/(Math.hypot(x/w,z/d)||1);
   }
   g.cloth.push({geometry:o.geometry,attr,base:new Float32Array(attr.array),radii});
   attr.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;
 });
 r.dollGait=g;return g;
}

export function advanceDoll(r,state,dt,t,rootYaw){
 const g=r.dollGait||initDoll(r);
 const blocked=state.stun||state.delay||state.wardrobeSearch||state.doorPush||state.listenTime||state.active===false;
 const speed=blocked?0:clamp(typeof state.moving==="number"?state.moving:(state.moving?1.35:0),0,8.5);
 const k=dt?1-Math.exp(-dt*14):1;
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
 const cycle=g.phase*TAU,run=left.run*weight,fall=Math.sin(cycle*2)**2;
 // World-oriented stance anchors are advected by the measured host
 // displacement, not by the character's facing. A planted shoe can stay
 // put when the player rotates or reverses. On swing the previous anchor
 // is released through a smooth offset, avoiding a foot discontinuity.
 const cYaw=Math.cos(rootYaw),sYaw=Math.sin(rootYaw);
 const worldVx=speed>.04?(Number.isFinite(vx)&&Number.isFinite(vz)?vx:(cYaw*g.dirX+sYaw*g.dirZ)*speed):0;
 const worldVz=speed>.04?(Number.isFinite(vx)&&Number.isFinite(vz)?vz:(-sYaw*g.dirX+cYaw*g.dirZ)*speed):0;
 // Narrow puppet hips shift toward the supporting side, not a broad sway.
 // Small motion at the torso; enough flex to keep both rigid leg links legal.
 const sway=.021*Math.sin(cycle-.15)*weight,twist=.087*Math.sin(cycle+.32)*weight;
 const reach=r.legs[0].upperLen+r.legs[0].lowerLen;
 const maxZ=Math.max(Math.abs(left.z*weight),Math.abs(right.z*weight));
 const limit=r.legs[0].ankleHeight+.010+Math.sqrt(Math.max(.32,(reach-.022*weight)**2-(maxZ+.05*weight)**2));
 const desired=.924-.059*weight-.036*run+(.013+.012*run)*fall*weight;
 g.hipHeight=mix(g.hipHeight,Math.min(desired,limit),k);
 r.motion.position.set(0,0,0);
 r.pelvis.position.set(sway,g.hipHeight,-.015*run*g.dirZ);
 r.pelvis.rotation.set(0,twist*g.dirZ,.024*Math.sin(cycle)*weight);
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
   const lock=g.plants[i],nomX=cYaw*fx+sYaw*fz,nomZ=-sYaw*fx+cYaw*fz;
   const priorX=lock.lastX-worldVx*dt,priorZ=lock.lastZ-worldVz*dt;
   let landed=false,replantLift=0;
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
   const roll=f.roll*weight*Math.max(0,g.dirZ);
   g.foot.set(fx,.010+f.raise*weight*liftFactor+replantLift+l.ankleHeight*Math.cos(roll),fz+l.ankleHeight*Math.sin(roll));
   g.footQ.setFromAxisAngle(g.x.set(1,0,0),roll);
   solveGroundLeg(r,l,g.foot,g);
   const p=g.legs[i];p.hip.copy(l.hip.position);
   p.knee.set(0,-l.upperLen,0).applyQuaternion(l.hip.quaternion).add(p.hip);
 }
 // On a long stop the doll can remain eerily still, then its neck
 // briefly catches at a worn joint. Never jitter during stun or freeze.
 if(speed<.04&&!blocked&&weight<.08){
   g.idleClock+=dt;
   const beat=Math.floor((g.idleClock+.8)/2.65);
   if(beat!==g.idleBeat){g.idleBeat=beat;g.joltVelocity+=beat%2?1.0:-.85;}
 }else{g.idleClock=0;g.idleBeat=0;}
 for(let remaining=dt;remaining>1e-8;){const d=Math.min(remaining,1/60);remaining-=d;
   g.joltVelocity+=(-g.jolt*96-g.joltVelocity*13)*d;g.jolt=clamp(g.jolt+g.joltVelocity*d,-.15,.15);
 }
 // The tailored nurse skirt is short: only the portion above the garment
 // hem encloses the hip/thigh. Lightly ease the corresponding cloth folds
 // so porcelain cannot pass through the pockets; preserve a continuous skirt.
 g.clothX=mix(g.clothX,-g.dirX*.022*weight,dt?1-Math.exp(-dt*9):1);
 g.clothZ=mix(g.clothZ,-g.dirZ*.030*weight,dt?1-Math.exp(-dt*8):1);
 if(weight>.002||g.clothDirty)for(const {geometry,attr,base,radii} of g.cloth){
   if(weight<=.002){attr.array.set(base);attr.needsUpdate=true;geometry.computeVertexNormals();continue;}
   for(let i=0;i<attr.count;i++){
     const j=i*3,x=base[j],y=base[j+1],z=base[j+2],rad=Math.hypot(x,z);
     const lower=ease(unit((-y-.02)/.27));let cx=x+g.clothX*lower,cz=z+g.clothZ*lower;
     if(rad>.001&&lower>0){
       const nx=x/rad,nz=z/rad;
       // Match the tailored ring profile, including the inward creases.
       // Use the same offset for the outer dress, lining and sewn pockets.
       const ref=radii[i]+nx*g.clothX*lower+nz*g.clothZ*lower;
       const release=ease(unit((-y+.031)/.12));
       let needed=0;
       for(const p of g.legs){
         const f=unit((y+r.skirt.position.y-p.hip.y)/(p.knee.y-p.hip.y||-.001));
         needed=Math.max(needed,nx*mix(p.hip.x,p.knee.x,f)+nz*mix(p.hip.z,p.knee.z,f)+.075-ref);
       }
       const push=clamp(needed,0,.234)*release*weight;
       cx+=nx*push;cz+=nz*push;
     }
     attr.setXYZ(i,cx,y+Math.sin(cycle+.6)*.012*lower*weight,cz);
   }
   attr.needsUpdate=true;geometry.computeVertexNormals();
 }
 g.clothDirty=weight>.002;
 r.skirt.rotation.set(0,.018*Math.sin(cycle-.4)*weight,.012*Math.sin(cycle)*weight);
 return {cycle,weight,run,sway,twist,footfall:fall,jolt:g.jolt,armWave:Math.sin(cycle-.35),tilt:Math.sin(cycle-.8)*.020*weight};
}
