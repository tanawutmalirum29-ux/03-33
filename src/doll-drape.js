import {drapeVaultPanel} from "./vault-drape.js";
// Secondary motion in local metres. The hair and dress have different
// response times, but share the actual step, braking and turning impulses.
import * as T from "three";
import { skirtRadius } from "./doll-dress.js";

const { clamp, smoothstep, lerp }=T.MathUtils;
const spring=()=>({x:0,z:0,vx:0,vz:0});
function advance(s,x,z,dt,k,damping,limit){
  // Substep the spring even on a long render frame. Never integrate mesh
  // coordinates themselves; all offsets below start from the sewn shape.
  for(let left=dt;left>1e-8;){
    const h=Math.min(left,1/100);left-=h;
    s.vx+=((x-s.x)*k-s.vx*damping)*h;
    s.vz+=((z-s.z)*k-s.vz*damping)*h;
    s.x=clamp(s.x+s.vx*h,-limit,limit);
    s.z=clamp(s.z+s.vz*h,-limit,limit);
  }
  return Math.abs(s.x)+Math.abs(s.z)+.05*(Math.abs(s.vx)+Math.abs(s.vz))>.00015;
}

function skirtPanel(mesh){
  const {geometry}=mesh,attr=geometry.attributes.position,base=attr.array.slice(),folds=[];
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),r=Math.hypot(x,z);
    if(y>=-.02||r<.001)continue;
    const [w,d]=skirtRadius(y),angle=3*Math.atan2(x,z)+4*y;
    folds.push({i,x,y,z,nx:x/r,nz:z/r,radius:.93*r/Math.hypot(x/w,z/d),
      lower:smoothstep(-y,.02,.27),edge:smoothstep(-y,.115,.24),release:smoothstep(-y,-.031,.089),
      sin:Math.sin(angle),cos:Math.cos(angle)});
  }
  mesh.frustumCulled=false;
  attr.setUsage(T.DynamicDrawUsage);
  const normal=geometry.attributes.normal;
  normal.setUsage(T.DynamicDrawUsage);
  return {geometry,attr,base,folds,normal,normals:normal.array.slice()};
}

export function initDollDrape(r){
  const {start,end}=r.bobRange;
  const {position,normal}=r.head.children.find(o=>o.isMesh).geometry.attributes;
  const tips=new Float32Array(end-start);
  for(let i=start;i<end;i++)tips[i-start]=smoothstep(-position.getY(i),-.064,.136);
  position.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
  const bob={start,tips,position,normal,base:position.array.slice(3*start,3*end),
    normals:normal.array.slice(3*start,3*end),rotation:new T.Euler(),q:new T.Quaternion(),v:new T.Vector3()};
  return {bob,cloth:r.skirt.children.filter(o=>o.isMesh).map(skirtPanel),
    hem:spring(),hair:spring(),vx:0,vz:0};
}

function swingHair(bob,hair,moving){
  const {start,tips,position,normal,base,normals,q,rotation,v}=bob;
  if(!moving){
    if(!bob.dirty)return;
    position.array.set(base,start*3);normal.array.set(normals,start*3);
  }else{
    // Bend around the roots underneath the cap. The short bangs barely
    // move. Long locks carry both their curvature and their highlights.
    const pivot=.064;
    q.setFromEuler(rotation.set(-5*hair.z,-1.7*hair.x,5*hair.x));
    for(let i=0;i<tips.length;i++){
      const w=tips[i],j=3*i;
      if(!w)continue;
      const x=base[j],y=base[j+1],z=base[j+2];
      v.set(x,y-pivot,z).applyQuaternion(q);
      position.setXYZ(start+i,lerp(x,v.x,w),lerp(y,v.y+pivot,w),lerp(z,v.z,w));
      v.fromArray(normals,j).applyQuaternion(q);
      v.set(lerp(normals[j],v.x,w),lerp(normals[j+1],v.y,w),lerp(normals[j+2],v.z,w)).normalize();
      normal.setXYZ(start+i,v.x,v.y,v.z);
    }
  }
  bob.dirty=moving;
  // The other surfaces in the same draw call never need uploading.
  position.clearUpdateRanges();normal.clearUpdateRanges();
  position.addUpdateRange(start*3,base.length);
  normal.addUpdateRange(start*3,normals.length);
  position.needsUpdate=normal.needsUpdate=true;
}

function swingDress(r,g,moving,phase){
  if(!moving&&!g.clothDirty)return;
  const {cycle,hem,weight,run,stun}=g;
  const sin=Math.sin(cycle-.6),cos=Math.cos(cycle-.6);
  for(const leg of g.legs){
    leg.dx=leg.knee.x-leg.hip.x;leg.dz=leg.knee.z-leg.hip.z;
    leg.depth=Math.max(.01,leg.hip.y-leg.knee.y);
    leg.bend=1-leg.depth/leg.length;
    const x=leg.hip.x+.56*leg.dx,z=leg.hip.z+.56*leg.dz;
    const radius=Math.hypot(x,z)||1;
    leg.nx=x/radius;leg.nz=z/radius;
  }
  for(const {geometry,attr,base,folds,normal,normals} of g.cloth){
    if(!moving){
      attr.array.set(base);normal.array.set(normals);
      attr.needsUpdate=normal.needsUpdate=true;
      continue;
    }
    if(phase)attr.array.set(base);
    for(const f of folds){
      // A travelling wave runs around the turned hem. The belt stays
      // fixed and seams, buttons and lining use the same displacement.
      const wave=sin*f.cos+cos*f.sin;
      const flare=f.edge*((.009*weight+.006*run)*wave+.012*run+.013*stun.drop);
      const dx=hem.x*f.lower+f.nx*flare,dz=hem.z*f.lower+f.nz*flare;
      // The pattern ends above the knee. Shorten the vertical drape
      // locally as the advancing thigh draws the front panel up.
      let lift=0,slack=.086;
      for(const leg of g.legs){
        const reach=f.nx*leg.dx+f.nz*leg.dz;
        const alignment=f.nx*leg.nx+f.nz*leg.nz;
        lift=Math.max(lift,.55*reach*leg.bend*smoothstep(alignment,.48,1));
        // Keep the adjacent panel down over the supporting thigh.
        slack=Math.min(slack,.004+.19*leg.bend+.36*(1-alignment));
      }
      const y=f.y+f.lower*Math.min(lift,slack)+f.edge*(weight*(.006*wave+.007*f.nx*cos-.006)-.009*stun.drop);
      const radius=f.radius+f.nx*dx+f.nz*dz;
      // At a steep angle the cross-section of the porcelain is an
      // ellipse. Project the expanded radius and cap it at the kneecap.
      let push=0;
      for(const {hip,dx,dz,depth} of g.legs){
        const start=f.nx*hip.x+f.nz*hip.z,reach=f.nx*dx+f.nz*dz;
        const slope=reach/depth;
        const outer=(hip.y-y-r.skirt.position.y)*slope+.066*Math.sqrt(1+slope*slope);
        push=Math.max(push,start+Math.min(Math.max(0,reach)+.066,outer)-radius);
      }
      push*=f.release;
      attr.setXYZ(f.i,f.x+dx+f.nx*push,y,f.z+dz+f.nz*push);
    }
    if(phase)drapeVaultPanel(base,attr,r.legs,phase,r.skirt.position.y);
    attr.needsUpdate=true;geometry.computeVertexNormals();
  }
  g.clothDirty=moving;
}

export function drapeDoll(r,g,dt,yaw,obstacle=false,phase=0){
  const {hem,hair,stun,weight,run,cycle,dirX,dirZ}=g;
  const vx=g.speed*dirX,vz=g.speed*dirZ;
  const pitch=r.spine.rotation.x+r.neck.rotation.x+r.head.rotation.x;
  const roll=r.spine.rotation.z+r.neck.rotation.z+r.head.rotation.z;
  if(dt&&g.yaw!==undefined){
    const a=yaw-g.yaw,turn=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.6,.6);
    hem.vx-=.09*(vx-g.vx)+.36*turn;
    hem.vz-=.09*(vz-g.vz);
    hair.vx-=.052*(vx-g.vx)+.46*turn+.72*(roll-g.roll);
    hair.vz+=.72*(pitch-g.pitch)-.052*(vz-g.vz);
  }
  g.pitch=pitch;g.roll=roll;g.yaw=yaw;g.vx=vx;g.vz=vz;
  const stride=Math.sin(cycle)*weight,trail=.024*weight+.019*run;
  const skirtMoving=advance(hem,.026*stride-dirX*trail-.034*stun.drop,
    -dirZ*trail+.015*stun.kick-.024*stun.drop,dt,146,12,.077);
  const hairMoving=advance(hair,.017*stride-dirX*trail*.52+.021*stun.hang,
    .011*g.load*weight-dirZ*trail*.55-.019*stun.kick+.024*stun.hang,dt,310,17,.043);
  swingHair(g.bob,hair,hairMoving);
  swingDress(r,g,obstacle||skirtMoving||weight>.002||stun.drop>0||stun.kick>0||g.crouch>0,phase);
}
