import {vaultArc} from "./roman-wall-geometry.js";
// Blackout has no human feet. Its locomotion is an airborne, weighted
// glide: hood and claws lead, the lower smoke and embers follow the actual
// world-space path and settle after a turn. All animation is render-only.
import * as T from "three";
import {BASE_SPEED,HUNTER_FAST_GAIT} from "./movement-speeds.js";
import { driftAsh } from "./blackout-ash.js";
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),unit=x=>clamp(x,0,1),mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
export const BLACKOUT_GLIDE=Object.freeze({walk:BASE_SPEED,run:HUNTER_FAST_GAIT});
function fabric(mesh){
 const geometry=mesh.geometry,attr=geometry.attributes.position;
 attr.setUsage(T.DynamicDrawUsage);
 geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
 mesh.frustumCulled=false;
 return {geometry,attr,base:attr.array.slice(),weight:new Float32Array(attr.count)};
}
function initBlackout(r){
 const cloak=fabric(r.cloak.children[0]),{attr,weight}=cloak;
 cloak.wave=new Float32Array(attr.count*2);
 cloak.fall=new Float32Array(attr.count);
 for(const arm of r.arms){
   const cuff=arm.cuff=fabric(arm.shoulder.getObjectByName(arm.shoulder.name+":shroud"));
   for(let i=0;i<cuff.attr.count;i++){
     cuff.weight[i]=.115*T.MathUtils.smoothstep(-cuff.attr.getY(i),.163,.48);
   }
 }
 for(let i=0;i<attr.count;i++){
   const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
   weight[i]=T.MathUtils.smoothstep(-y,.03,1.30);
   const angle=Math.atan2(x,z)*5+y*6;
   cloak.fall[i]=T.MathUtils.smoothstep(-y,0,.64);
   cloak.wave[i*2]=Math.cos(angle);cloak.wave[i*2+1]=Math.sin(angle);
 }
 const g={clock:0,time:0,stunAge:0,speed:0,weight:0,bodyVX:0,bodyVZ:0,wakeVX:0,wakeVZ:0,
   cloak,inv:new T.Quaternion(),point:new T.Vector3(),
   localX:0,localZ:0,tailX:0,tailZ:0,hover:.105,cloth:[]};
 for(const [index,pivot] of r.smoke.entries())pivot.traverse(o=>{
   if(!o.isMesh)return;
   const attr=o.geometry.attributes.position;
   g.cloth.push({index,geometry:o.geometry,attr,base:new Float32Array(attr.array)});
   attr.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;
 });
 r.blackoutGlide=g;return g;
}
export function advanceBlackout(r,state,dt,t,rootYaw){
 const g=r.blackoutGlide||initBlackout(r),blocked=state.stun||state.delay||state.wardrobeSearch||state.doorPush||state.listenTime||state.active===false;
 const speed=blocked?0:clamp(typeof state.moving==="number"?state.moving:(state.moving?1.35:0),0,8.5);
 const c=Math.cos(rootYaw),s=Math.sin(rootYaw),vx=Number(state.motionX),vz=Number(state.motionZ);
 const len=Math.hypot(vx,vz);
 // Snapshot velocities are world-space; use their direction, not view yaw.
 const wx=speed>.01&&Number.isFinite(len)&&len>.01?vx/len*speed:s*speed;
 const wz=speed>.01&&Number.isFinite(len)&&len>.01?vz/len*speed:c*speed;
 const body=dt?1-Math.exp(-dt*9):1,wake=dt?1-Math.exp(-dt*3.2):1;
 g.speed=mix(g.speed,speed,body);g.weight=mix(g.weight,unit(speed/1.0),body);
 g.bodyVX=mix(g.bodyVX,wx,body);g.bodyVZ=mix(g.bodyVZ,wz,body);
 g.wakeVX=mix(g.wakeVX,wx,wake);g.wakeVZ=mix(g.wakeVZ,wz,wake);
 const run=unit((g.speed-BLACKOUT_GLIDE.walk)/(BLACKOUT_GLIDE.run-BLACKOUT_GLIDE.walk))*g.weight;
 const bodyScale=Math.max(BLACKOUT_GLIDE.run,Math.hypot(g.bodyVX,g.bodyVZ));
 g.localX=(c*g.bodyVX-s*g.bodyVZ)/bodyScale;g.localZ=(s*g.bodyVX+c*g.bodyVZ)/bodyScale;
 const wakeScale=Math.max(BLACKOUT_GLIDE.run,Math.hypot(g.wakeVX,g.wakeVZ));
 // Lower wisps curve opposite the delayed velocity. A turn brings the
 // new heading into the body's pose sooner than it reaches the old smoke.
 g.tailX=-(c*g.wakeVX-s*g.wakeVZ)/wakeScale*(.34+.12*run);
 g.tailZ=-(s*g.wakeVX+c*g.wakeVZ)/wakeScale*(.34+.12*run);
 g.stunAge=state.stun?g.stunAge+dt:0;
 g.time+=dt;
 g.clock+=dt*(.43+.138*g.speed);
 const a=g.clock*Math.PI*2,pulse=Math.sin(a*.61);
 const lift=.10+.026*pulse+.031*g.weight+.022*run+.025*Number(!!state.power)-.020*Number(!!state.stun);
 g.hover=mix(g.hover,clamp(lift,.075,.205),dt?1-Math.exp(-dt*6):1);
 r.motion.position.set(.011*Math.sin(a*.5)+.025*g.localX,g.hover,.018*g.localZ);
 r.pelvis.rotation.set(.018*pulse+.025*g.localZ,.035*Math.sin(a*.33)*g.weight,-.035*g.localX);
 for(const {index,geometry,attr,base} of g.cloth){
   const phase=a*.64+index*1.23;
   for(let i=0;i<attr.count;i++){
     const j=i*3,x=base[j],y=base[j+1],z=base[j+2];
     // Every smoke root remains fused to the pelvis. Only the lower wisps
     // are displaced, with a progressively stronger trail and ripple.
     const lower=smooth(unit((-y-.015)/.88));
     const wave=Math.sin(phase+lower*4.4),curl=Math.cos(phase*.81+lower*6.2);
     const lag=lower*(.86+.14*Math.sin(index*2.4+lower));
     const dx=g.tailX*lag+.034*wave*lower, dz=g.tailZ*lag+.030*curl*lower;
     const spread=1+lower*(.06*Math.sin(phase)+.07*run+.06*r.attack);
     attr.setXYZ(i,x*spread+dx,y+lower*(.024*wave+.085*run),z*spread+dz);
   }
   attr.needsUpdate=true;geometry.computeVertexNormals();
 }
 for(let j=0;j<r.smoke.length;j++){
   const pivot=r.smoke[j],phase=a*.40+j*1.26;
   // Small independent rotations; no detached chunks or rigid pendulum
   // that would sweep the lower geometry through the floor.
   pivot.rotation.set(.018*Math.sin(phase),.09*Math.sin(phase*.61),.018*Math.cos(phase));
   pivot.scale.set(1,1,1);
 }
 for(let j=0;j<r.sparks.length;j++){
   const spark=r.sparks[j],phase=a*(.40+j*.10)+j*2.1;
   spark.rotation.y=phase;
   spark.position.set(g.tailX*(.61+j*.08),.72+.045*Math.sin(phase),g.tailZ*(.61+j*.08));
   spark.scale.setScalar(.85+.10*Math.cos(phase*2.2)+.06*Number(!!state.power));
 }
 if(r.ash)driftAsh(r.ash,g,run,1-.82*Math.max(0,Math.min(1,state.autoVeil||0)));
 return {clock:a,pulse,weight:g.weight,run,localX:g.localX,localZ:g.localZ,tailX:g.tailX,tailZ:g.tailZ,
   leanX:(.15+.16*run)*g.localZ,leanZ:-.19*g.localX};
}

export function drapeBlackout(r,g,state){
 const tuck=vaultArc(state);
 const {cloak,inv,point}=r.blackoutGlide;
 const {geometry,attr,base,weight,wave}=cloak;
 // Let unsupported sleeve tips fall under gravity when the arm lifts.
 // The cap and the section above the elbow remain in shoulder space.
 for(const {clavicle,shoulder,cuff} of r.arms){
   inv.copy(r.pelvis.quaternion).multiply(r.spine.quaternion)
     .multiply(clavicle.quaternion).multiply(shoulder.quaternion).invert();
   point.set(0,-1,0).applyQuaternion(inv);
   point.y+=1;
   for(let i=0;i<cuff.attr.count;i++){
     const k=i*3,w=cuff.weight[i];
     if(w)cuff.attr.setXYZ(i,cuff.base[k]+point.x*w,cuff.base[k+1]+point.y*w,cuff.base[k+2]+point.z*w);
   }
   cuff.attr.needsUpdate=true;
   cuff.geometry.computeVertexNormals();
 }
 // Follow the shoulder socket at the top, gravity at the bottom. The
 // wind-driven bend uses bind positions so repeated turns cannot stretch it.
 inv.copy(r.spine.quaternion).invert();
 const dy=r.spine.position.y-r.spineBind.y,dz=r.spine.position.z-r.spineBind.z;
 const a=Math.cos(g.clock*.55),b=Math.sin(g.clock*.55),rise=.26*Math.hypot(g.tailX,g.tailZ);
 for(let i=0;i<attr.count;i++){
   const j=i*3,x=base[j],y=base[j+1],z=base[j+2];
   const fall=cloak.fall[i];
   if(!fall)continue;
   const w=weight[i],sway=wave[i*2]*a+wave[i*2+1]*b;
   const lift=w*(.016*sway+rise+.77*tuck);
   point.set(x+w*(g.tailX+.034*sway),y+lift-dy,z+w*(g.tailZ+.026*sway-.32*tuck)-dz).applyQuaternion(inv);
   attr.setXYZ(i,mix(x,point.x,fall),mix(y,point.y,fall),mix(z,point.z,fall));
 }
 attr.needsUpdate=true;
 geometry.computeVertexNormals();
}
