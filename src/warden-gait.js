// Warden-only, distance-driven locomotion. Root/physics stay authoritative.
// Analytic legs plant the sole against the local ground plane, including
// lateral and backwards travel; the coat follows its own weighted lag.
import * as T from "three";
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const mix=(a,b,k)=>a+(b-a)*k;

export const WARDEN_GAIT=Object.freeze({walk:3.65,run:5.8,stepWalk:1.64,stepRun:1.96,stanceWalk:.56,stanceRun:.50});
export function sampleWardenStep(phase,speed){
 const u=((phase%1)+1)%1,run=clamp((speed-WARDEN_GAIT.walk)/(WARDEN_GAIT.run-WARDEN_GAIT.walk),0,1);
 const low=clamp(speed/WARDEN_GAIT.walk,0,1);
 const cycleLength=lerp(.80,WARDEN_GAIT.stepWalk,low)+(WARDEN_GAIT.stepRun-WARDEN_GAIT.stepWalk)*run;
 const duty=lerp(.66,WARDEN_GAIT.stanceWalk,low)+(WARDEN_GAIT.stanceRun-WARDEN_GAIT.stanceWalk)*run;
 const stride=cycleLength*duty*.5;
 if(u<duty){
  const t=u/duty;
  // During contact, local sole velocity exactly opposes root travel.
  const roll=t<.18?-.15*(1-smooth(t/.18)):t>.80?.20*smooth((t-.80)/.20):0;
  const raise=roll>=0?.145*Math.sin(roll):.06*Math.sin(-roll);
  return {z:stride*(1-2*t),raise,roll,contact:true,cycleLength,run,duty};
 }
 const t=(u-duty)/(1-duty);
 const roll=.20*(1-smooth(t))-.15*smooth(t);
 return {z:lerp(-stride,stride,smooth(t)),raise:Math.sin(Math.PI*t)*lerp(.08,.12,run)+(roll>=0?.145*Math.sin(roll):.06*Math.sin(-roll)),roll,contact:false,cycleLength,run,duty};
}
export function initWardenGait(r){
 const g={phase:0,weight:0,speed:0,dirX:0,dirZ:1,lastSpeed:0,pendulumX:0,pendulumZ:0,velX:0,velZ:0,clothX:0,clothZ:0,hipHeight:1.144,clothDirty:false,
   inv:new T.Quaternion(),q:new T.Quaternion(),footQ:new T.Quaternion(),mat:new T.Matrix4(),target:new T.Vector3(),direction:new T.Vector3(),bend:new T.Vector3(),knee:new T.Vector3(),
   x:new T.Vector3(),y:new T.Vector3(),z:new T.Vector3(),foot:new T.Vector3(),hip:new T.Vector3(),cloth:[],legPoints:r.legs.map(()=>({hip:new T.Vector3(),knee:new T.Vector3(),ankle:new T.Vector3()}))};
 r.skirt.traverse(o=>{if(!o.isMesh)return;const attr=o.geometry.attributes.position;g.cloth.push({geometry:o.geometry,attr,base:new Float32Array(attr.array)});attr.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;});
 r.gait=g;
 return g;
}
// Solve a two-link leg in the pelvis frame. The knee always bends in the
// anatomical forward plane, without stretching either rigid link.
function solveLeg(r,l,goal,g){
 const a=l.upperLen,b=l.lowerLen;
 g.inv.copy(r.pelvis.quaternion).invert();
 g.target.copy(goal).sub(r.pelvis.position).applyQuaternion(g.inv).sub(l.hip.position);
 const distance=clamp(g.target.length(),Math.abs(a-b)+.006,a+b-.003);
 g.direction.copy(g.target).normalize();
 g.bend.set(0,0,1).addScaledVector(g.direction,-g.direction.z);
 if(g.bend.lengthSq()<1e-6)g.bend.set(1,0,0).addScaledVector(g.direction,-g.direction.x);
 g.bend.normalize();
 const along=(a*a-b*b+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,a*a-along*along));
 g.knee.copy(g.direction).multiplyScalar(along).addScaledVector(g.bend,height).normalize();
 // X points along the hinge, Y opposite the upper bone, Z toward knee.
 g.x.crossVectors(g.bend,g.direction).normalize();
 g.y.copy(g.knee).negate();
 g.z.crossVectors(g.x,g.y).normalize();
 g.mat.makeBasis(g.x,g.y,g.z);l.hip.quaternion.setFromRotationMatrix(g.mat);
 const k=Math.acos(clamp((distance*distance-a*a-b*b)/(2*a*b),-1,1));
 l.knee.rotation.set(k,0,0);
 // Keep the shoe level/toe rolling relative to the root, not the thigh.
 g.q.copy(r.pelvis.quaternion).multiply(l.hip.quaternion).multiply(l.knee.quaternion).invert();
 l.foot.quaternion.copy(g.q).multiply(g.footQ);
}
export function advanceWarden(r,state,dt,t,rootYaw){
 const g=r.gait||initWardenGait(r);
 const blocked=!!(state.stun||state.delay||state.wardrobeSearch||state.doorPush||state.listenTime||state.active===false);
 const requested=blocked?0:Math.max(0,Number(state.moving)||0);
 const speed=clamp(requested,0,8.5);
 const k=dt?1-Math.exp(-dt*12):1;
 const acceleration=dt?clamp((speed-g.lastSpeed)/dt,-25,25):0;
 g.lastSpeed=speed;g.speed=mix(g.speed,speed,k);
 g.weight=mix(g.weight,clamp(speed/.6,0,1),k);
 // Travel, not facing, drives steps. Model forward is +Z.
 const vx=Number(state.motionX),vz=Number(state.motionZ);
 if(speed>.04&&Number.isFinite(vx)&&Number.isFinite(vz)&&Math.hypot(vx,vz)>.04){
   const c=Math.cos(rootYaw),s=Math.sin(rootYaw),len=Math.hypot(vx,vz);
   const x=(c*vx-s*vz)/len,z=(s*vx+c*vz)/len;
   const oldAngle=Math.atan2(g.dirX,g.dirZ),targetAngle=Math.atan2(x,z);
   const turn=Math.atan2(Math.sin(targetAngle-oldAngle),Math.cos(targetAngle-oldAngle));
   const angle=oldAngle+turn*(g.weight<.15?1:k);g.dirX=Math.sin(angle);g.dirZ=Math.cos(angle);
 }else if(speed>.04&&!Number.isFinite(vx)){g.dirX=0;g.dirZ=1;}
 const gait=sampleWardenStep(g.phase,Math.min(g.speed,WARDEN_GAIT.run));
 // Drive phase from actual travel (with a tiny settling step when braking).
 // A full cycle moves its authored distance regardless of frame rate.
 g.phase=(g.phase+dt*(speed>0?speed:g.speed*.38)/gait.cycleLength)%1;
 const left=sampleWardenStep(g.phase,g.speed),right=sampleWardenStep(g.phase+.5,g.speed);
 const run=left.run*g.weight,cycle=g.phase*TAU,weight=g.weight;
 const sway=Math.sin(cycle)*.032*weight,twist=Math.sin(cycle)*.12*weight;
 const impact=Math.abs(Math.sin(cycle))**2;
 const bob=(.018+.025*run)*impact*weight;
 // Shift into the loaded hip before planting; lower the centre of mass
 // enough for both anklebones to remain reachable at stride extremes.
 const maxZ=Math.max(Math.abs(left.z*weight),Math.abs(right.z*weight));
 const reach=Math.max(.65,Math.sqrt(Math.max(.65,(r.legs[0].upperLen+r.legs[0].lowerLen-.022)**2-(maxZ+.045)**2)));
 const preferred=1.144-.055*weight-.045*run+bob;
 g.hipHeight=mix(g.hipHeight,Math.min(preferred,reach),k);
 r.motion.position.set(0,0,0);
 r.pelvis.position.set(sway,g.hipHeight,-.025*run*g.dirZ);
 r.pelvis.rotation.set(0,twist*g.dirZ,.028*Math.sin(cycle)*weight);
 for(let i=0;i<r.legs.length;i++){
  const l=r.legs[i],f=i===0?left:right;
  const z=f.z*weight,side=i===0?-1:1;
  const lateral=side*(.012+.015*run)*weight;
  g.foot.set(l.x+g.dirX*z+lateral,.004+f.raise*weight,g.dirZ*z);
  // The foot pitch is deliberately restrained in side/back steps; both toe
  // and heel stay above the floor when the character faces away from travel.
  const pitch=f.roll*weight*Math.max(0,g.dirZ);
  g.footQ.setFromAxisAngle(g.x.set(1,0,0),pitch);
  solveLeg(r,l,g.foot,g);
 }
 // Weighted cloth and ring settle with momentum, separate from the arms.
 g.clothX=mix(g.clothX,-g.dirX*.07*weight+sway*.8,dt?1-Math.exp(-dt*6):1);
 g.clothZ=mix(g.clothZ,-g.dirZ*(.075+.05*run)*weight,dt?1-Math.exp(-dt*5):1);
 const rise=clamp(1.144-g.hipHeight,0,.30);
 // Keep the dress continuous and tailored; use knee-level cloth
 // response only. The lower shins and shoes may emerge below its hem.
 for(let i=0;i<r.legs.length;i++){
   const l=r.legs[i],p=g.legPoints[i];
   p.hip.copy(l.hip.position);
   p.knee.set(0,-l.upperLen,0).applyQuaternion(l.hip.quaternion).add(p.hip);
   g.q.copy(l.hip.quaternion).multiply(l.knee.quaternion);
   p.ankle.set(0,-l.lowerLen,0).applyQuaternion(g.q).add(p.knee);
 }
 if(weight>.002||g.clothDirty)for(const {geometry,attr,base} of g.cloth){
   if(weight<=.002){attr.array.set(base);attr.needsUpdate=true;geometry.computeVertexNormals();continue;}
   for(let i=0;i<attr.count;i++){
     const j=i*3,x=base[j],y=base[j+1],z=base[j+2],level=y*r.skirt.scale.y;
     const lower=smooth(clamp((-y-.13)/.70,0,1)),radial=Math.hypot(x,z);
     let cx=x+g.clothX*lower*.35,cz=z+g.clothZ*lower*.38+Math.sin(cycle+.7)*.016*lower*weight;
     if(radial>.001&&y<-.12){
       const nx=x/radial,nz=z/radial;
       // Shared smooth envelope instead of moving two independent panels.
       // Radius reference uses the continuous tailored profile (same
       // offset for lining/seams, preserving cloth thickness and folds).
       const w=lerp(.137,.279,clamp((-y-.06)/.76,0,1)),d=lerp(.095,.208,clamp((-y-.06)/.76,0,1));
       const reference=.89/Math.hypot(nx/w,nz/d);
       let pressure=0;
       for(const p of g.legPoints){
         const a=level>p.knee.y?p.hip:p.knee,b=level>p.knee.y?p.knee:p.ankle;
         const f=clamp((level-a.y)/(b.y-a.y||-.001),0,1);
         const lx=lerp(a.x,b.x,f),lz=lerp(a.z,b.z,f);
         const support=nx*lx+nz*lz+.062;
         pressure=Math.max(pressure,support-reference);
       }
       // Limit spread to a graceful cloth fold, with fewer changes at waist.
       const push=Math.min(.085,pressure)*weight*smooth(clamp((-y-.10)/.35,0,1));
       cx+=nx*push;cz+=nz*push;
     }
     attr.setXYZ(i,cx,y+rise*lower*.77,cz);
   }
   attr.needsUpdate=true;geometry.computeVertexNormals();
 }
 g.clothDirty=weight>.002;
 r.skirt.rotation.set(0,.02*Math.sin(cycle-.7)*weight,.012*Math.sin(cycle-.65)*weight);
 // Damped pendulum responds to footfall and acceleration. Bounded to keep
 // the ring dangling in the sculpted fingers even on a sharp stop.
 const springX=.13*Math.sin(cycle-.65)*weight-.045*g.dirZ*clamp(acceleration/10,-1,1);
 const springZ=.10*Math.sin(cycle-.9)*weight-.04*g.dirX*clamp(acceleration/10,-1,1);
 if(dt){
   for(let remain=dt;remain>1e-8;){const d=Math.min(remain,1/60);remain-=d;
     g.velX+=(springX-g.pendulumX)*38*d-g.velX*7*d;g.velZ+=(springZ-g.pendulumZ)*38*d-g.velZ*7*d;
     g.pendulumX=clamp(g.pendulumX+g.velX*d,-.22,.22);g.pendulumZ=clamp(g.pendulumZ+g.velZ*d,-.18,.18);
   }
 }else{g.pendulumX=springX;g.pendulumZ=springZ;g.velX=g.velZ=0;}
 return {cycle,weight,run,twist,sway,footfall:impact,pendulumX:g.pendulumX,pendulumZ:g.pendulumZ};
}
