import {drapeVaultPanel} from "../vault-drape.js";
import * as T from "three";
const {smoothstep,clamp}=T.MathUtils;
const q=new T.Quaternion(),axis=new T.Quaternion(),point=new T.Vector3(),normal=new T.Vector3();

// Skin only the narrow seam regions on the CPU. The rest of each piece
// travels rigidly with its bone; there is no separate material or draw call.
function bind(node){
  const mesh=node.children.find(o=>o.isMesh);
  const g=mesh.geometry,{position,normal}=g.attributes;
  position.setUsage(T.DynamicDrawUsage);
  normal.setUsage(T.DynamicDrawUsage);
  g.computeBoundingSphere();
  g.boundingSphere.radius+=.20;
  return {g,position,normal,base:position.array.slice(),normals:normal.array.slice()};
}
// Bare elbows need a short turn around the bony tip and a longer fold
// on the inside. A uniform falloff makes the inner surfaces cross over
// the angle bisector as soon as the forearm is raised to the mouth.
function elbowFold(distance,z){
  const tip=(1-smoothstep(distance,0,.024))*(1-smoothstep(z,0,.02));
  // Allow up to 130 degrees of flexion. Only the front of the arm
  // needs the extra rotation to stay on its own side of the crease.
  const inner=1-Math.atan2(distance,z)/(65*T.MathUtils.DEG2RAD);
  return Math.max(tip,inner*(1-smoothstep(distance,.078,.092)));
}
function seam(r,node,joint,y,width,inverse,amount,falloff){
  const data=bind(node),weights=[];
  for(let i=0;i<data.position.count;i++){
    const distance=Math.abs(data.position.getY(i)-y);
    if(distance>=width)continue;
    const w=falloff?falloff(distance,data.position.getZ(i)):1-smoothstep(distance,0,width);
    if(w>0)weights.push([i,amount*w]);
  }
  r.seams.push({...data,joint,y,inverse,weights});
}
export function bindClothing(r){
  r.seams=[];
  function hinge(upper,lower,len,width,fold){
    seam(r,upper,lower,-len,width,false,.5,fold);
    seam(r,lower,lower,0,width,true,.5,fold);
  }
  for(const l of r.limbs){
    hinge(l.thigh,l.knee,r.p.thigh,.105);
    if(r.job==="runner"){
      hinge(l.upper,l.elbow,r.p.upperArm,.092,elbowFold);
      hinge(l.elbow,l.wrist,r.p.foreArm,.038);
      // Anchor the short sleeve at the socket as the drink is raised.
      seam(r,l.upper,l.upper,0,.15,true,.23);
    }else{
      hinge(l.upper,l.elbow,r.p.upperArm,.078);
      seam(r,l.upper,l.upper,.053,.134,true,.78);
    }
  }
  seam(r,r.spine,r.spine,-.032,.175,true,1);
  if(r.hem){
    const cloth=r.cloth=bind(r.hem);
    cloth.g.boundingSphere.radius+=.4;
    cloth.weights=[];
    const length=r.hemLength??(r.p.seat.at(-1)[0]-r.p.hip)*r.p.unit;
    for(let i=0;i<cloth.position.count;i++){
      const x=cloth.position.getX(i),y=cloth.position.getY(i),z=cloth.position.getZ(i);
      const side=smoothstep(x,-.097,.097);
      const front=smoothstep(z,-.085,.085);
      const drop=clamp(-y/length,0,1);
      cloth.weights.push({side,front,drop,flex:smoothstep(-y,-.025,.13),wave:Math.atan2(x,z)*5});
    }
  }
}

const dir=new T.Vector3(),down=new T.Vector3(0,-1,0);
function drape(r,move){
  const {cloth:c,limbs}=r, {run,weight,phase}=move;
  // Flex independently over the advancing knee and trailing calf. The
  // centre of the apron bridges the two legs. Hems lag the changing gait.
  const a=limbs[0],b=limbs[1];
  a.pitch=a.thigh.rotation.x;b.pitch=b.thigh.rotation.x;
  const forward=Math.min(a.pitch,b.pitch),back=Math.max(a.pitch,b.pitch);
  const kneel=move.assist?.kneel||move.treatment?.weight||0;
  for(let i=0;i<c.weights.length;i++){
    const {side,front,drop,flex,wave}=c.weights[i];
    if(!flex)continue;
    const x=c.base[i*3],y=c.base[i*3+1],z=c.base[i*3+2];
    const pitch=a.pitch+(b.pitch-a.pitch)*side;
    const edge=back+(forward-back)*front;
    const bridge=.36+.57*(1-Math.abs(2*side-1));
    // A raised knee carries the full front panel when kneeling. Keep
    // the far corner down, bridging the fabric across the lap.
    const angle=clamp((pitch+(edge-pitch)*(bridge+(1-bridge)*kneel))*flex,-1.68,.94);
    // Keep the side seams over the corresponding leg during sidesteps.
    const leg=side>.5?b:a;
    dir.copy(down).applyQuaternion(leg.thigh.quaternion);
    const out=Math.max(0,dir.x*Math.sign(x));
    const flutter=drop*drop*weight*(.008+run*.019);
    const swing=flutter*Math.sin(phase*Math.PI*2-1.12*drop+wave*.33);
    const sn=Math.sin(angle),cs=Math.cos(angle);
    const flare=flutter*(.8+.3*Math.sin(wave-phase*12.566));
    const depth=z+(front*2-1)*flare;
    const drapedY=y*cs-depth*sn+Math.abs(swing)*.56;
    const tuck=kneel*front*drop**5*(r.job==="novice"?1:.37);
    const floor=.009-r.pelvis.position.y;
    c.position.setXYZ(i,x*(1+drop*out*1.26)+swing*.44,
      kneel?Math.max(floor,drapedY-.135*tuck):drapedY,y*sn+depth*cs+swing-flutter-.062*tuck);
  }
  if(move.vaultPhase)drapeVaultPanel(c.base,c.position,limbs,move.vaultPhase);
  c.position.needsUpdate=true;
  c.g.computeVertexNormals();
}
export function skinClothing(r,m){
  for(const s of r.seams){
    axis.copy(s.joint.quaternion);
    if(s.inverse)axis.invert();
    for(const [i,w] of s.weights){
      q.identity().slerp(axis,w);
      point.fromArray(s.base,i*3);point.y-=s.y;
      point.applyQuaternion(q);point.y+=s.y;
      normal.fromArray(s.normals,i*3).applyQuaternion(q);
      s.position.setXYZ(i,point.x,point.y,point.z);
      s.normal.setXYZ(i,normal.x,normal.y,normal.z);
    }
    s.position.needsUpdate=s.normal.needsUpdate=true;
  }
  if(r.cloth)drape(r,m);
}
