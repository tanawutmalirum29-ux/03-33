import {vaultArc} from "./roman-wall-geometry.js";
// Local, render-only cloth. Store the neutral mesh and falloff once per
// instance. The collar, buttons, belt and ends of each sleeve stay pinned.
import * as T from "three";
const {clamp,smoothstep}=T.MathUtils;

function fabric(mesh){
  const geometry=mesh.geometry,attr=geometry.attributes.position;
  attr.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  return {geometry,attr,base:new Float32Array(attr.array)};
}

function gathers(joint,sleeve){
  const part=fabric(joint.children.find(o=>o.isMesh));
  const {attr}=part;
  const folds=[];
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
    const weight=sleeve?
      smoothstep(y,-.375,-.324)*(1-smoothstep(y,-.24,-.055)):
      smoothstep(y,.026,.09)*(1-smoothstep(y,.13,.26))*smoothstep(Math.abs(x),.014,.065);
    const anchor=sleeve?0:1-smoothstep(y,.014,.19);
    if(!weight&&!anchor)continue;
    const phase=sleeve?y*65+x*29:y*53-Math.abs(x)*23;
    folds.push({i,x,y,z,weight,anchor,sin:Math.sin(phase),cos:Math.cos(phase)});
  }
  return {...part,folds,point:new T.Vector3(),inverse:new T.Quaternion()};
}

export function wardenCloth(r){
  const cloth=[];
  r.skirt.traverse(o=>{
    if(!o.isMesh)return;
    const part=fabric(o),{attr}=part;
    const hem=[];
    for(let i=0;i<attr.count;i++){
      const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),radius=Math.hypot(x,z);
      const lower=smoothstep(-y,.33,1.21);
      if(!lower)continue;
      const nx=x/radius,nz=z/radius,phase=Math.atan2(x,z)*4+y*5;
      hem.push({i,x,y,z,nx,nz,lower,edge:smoothstep(-y,.72,1.21),
        ref:1/Math.hypot(nx/.302,nz/.236),sin:Math.sin(phase),cos:Math.cos(phase)});
    }
    cloth.push({...part,hem});
  });
  return {cloth,blouse:gathers(r.spine,false),sleeves:r.arms.map(a=>gathers(a.shoulder,true)),
    clothDirty:false,clothX:0,clothZ:0,vx:0,vz:0};
}

function update(part,reset){
  if(reset)part.attr.array.set(part.base);
  part.attr.needsUpdate=true;
  part.geometry.computeVertexNormals();
}

function wrinkle(part,bend,travel,spine,pin){
  if(spine)part.inverse.copy(spine.quaternion).invert();
  for(const f of part.folds){
    const amount=f.weight*(f.sin*bend+f.cos*travel);
    const x=f.x*(1+amount*.062),y=f.y+amount*.006,z=f.z*(1+amount*.074);
    if(!f.anchor){
      part.attr.setXYZ(f.i,x,y,z);
      continue;
    }
    // Counter-rotate the tucked edge into the belt frame as the chest
    // folds forward. Let the shoulders follow the animated spine fully.
    const p=part.point.set(x,y,z).applyQuaternion(part.inverse),w=f.anchor*pin;
    part.attr.setXYZ(f.i,x+(p.x-x)*w,y+(p.y-y)*w,z+(p.z-z)*w);
  }
  update(part,false);
}

export function advanceHem(g,dt,cycle,run,speedChange){
  const {weight,stun}=g;
  const wave=Math.sin(cycle);
  // The lower skirt trails travel, swings past the legs on a sudden stop,
  // then settles. Integrate in small steps even at a low render rate.
  const resistance=(.041+.026*run)*weight;
  const targetX=-g.dirX*resistance+.014*wave*weight+.035*stun.recoil;
  const targetZ=-g.dirZ*resistance+.048*stun.recoil-.025*stun.sag;
  g.vx-=g.dirX*speedChange*.085;
  g.vz-=g.dirZ*speedChange*.085;
  for(let remain=dt;remain>1e-8;){
    const h=Math.min(remain,1/90);
    g.vx+=((targetX-g.clothX)*124-g.vx*12)*h;
    g.vz+=((targetZ-g.clothZ)*124-g.vz*12)*h;
    g.clothX=clamp(g.clothX+g.vx*h,-.095,.095);
    g.clothZ=clamp(g.clothZ+g.vz*h,-.095,.095);
    remain-=h;
  }
}

export function drapeWarden(r,{cycle,run,rise},state){
  // Gather the pleats from the hem upwards as Morgan swings her legs
  // over the sill. Preserve the pinned waist and follow the actual shoes.
  const tuck=vaultArc(state);
  if(state?.vault||state?.breakWall)rise=clamp(1.127-r.pelvis.position.y,0,.35);
  const g=r.gait;
  const {weight,stun}=g;
  const wave=Math.sin(cycle),swing=Math.cos(cycle);
  // Fade the counter-rotation with the action, so the shirt doesn't pop
  // back to its authored idle shape as the last swing of the hem settles.
  const pin=smoothstep(Math.max(weight,stun.recoil+stun.sag,r.attack,Math.abs(r.spine.rotation.x)-.13),0,.20);
  const moving=pin>.0002||stun.age>0||Math.hypot(g.clothX,g.clothZ,g.vx*.06,g.vz*.06)>.0002;
  if(!moving){
    if(g.clothDirty){
      for(const part of g.cloth)update(part,true);
      for(const sleeve of g.sleeves)update(sleeve,true);
      update(g.blouse,true);
      g.clothDirty=false;
    }
    return;
  }
  g.clothDirty=true;
  const step=weight*(.56+.44*run),shock=stun.recoil-.65*stun.sag;
  wrinkle(g.blouse,.54*step*wave+shock,.37*step*swing+stun.rock,r.spine,pin);
  for(let i=0;i<2;i++){
    const sign=i===0?-1:1;
    wrinkle(g.sleeves[i],sign*step*wave+shock,sign*step*swing+stun.guard);
  }
  const a=g.legPoints[0].ankle,b=g.legPoints[1].ankle;
  if(state?.vault||state?.breakWall)for(const [i,l] of r.legs.entries()){
    const p=g.legPoints[i];
    p.knee.copy(l.knee.position).applyQuaternion(l.hip.quaternion).add(l.hip.position);
    p.ankle.copy(l.foot.position).applyQuaternion(l.knee.quaternion).add(l.knee.position)
      .applyQuaternion(l.hip.quaternion).add(l.hip.position);
  }
  for(const part of g.cloth){
    for(const v of part.hem){
      // Project both planted soles onto each fold direction. The same
      // periodic wave passes around the hem without a jump at cycle wrap.
      const support=Math.max(v.nx*a.x+v.nz*a.z,v.nx*b.x+v.nz*b.z)+.055;
      const ripple=(v.sin*swing-v.cos*wave)*step;
      const push=(clamp(support-v.ref,0,.115)*Math.max(weight,tuck)+.014*ripple+.055*tuck)*v.edge;
      const lift=(.012*ripple+.022*stun.recoil*v.nz)*v.edge;
      part.attr.setXYZ(v.i,v.x+g.clothX*v.lower+v.nx*push,v.y+rise*v.lower*.84+lift+tuck*.19*v.lower,
        v.z+g.clothZ*v.lower+v.nz*push);
    }
    update(part,false);
  }
}
