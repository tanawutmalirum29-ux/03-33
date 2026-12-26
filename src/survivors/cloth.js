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
function seam(r,node,joint,y,width,inverse,amount){
  const data=bind(node),weights=[];
  for(let i=0;i<data.position.count;i++){
    const distance=Math.abs(data.position.getY(i)-y);
    if(distance<width)weights.push([i,amount*(1-smoothstep(distance,0,width))]);
  }
  r.seams.push({...data,joint,y,inverse,weights});
}
export function bindClothing(r){
  r.seams=[];
  for(const l of r.limbs){
    for(const [upper,lower,len,width] of [[l.thigh,l.knee,r.p.thigh,.105],[l.upper,l.elbow,r.p.upperArm,.078]]){
      seam(r,upper,lower,-len,width,false,.5);
      seam(r,lower,lower,0,width,true,.5);
    }
    // The short raglan sleeve turns about the shoulder socket. Anchoring
    // its cap above the pivot drags it backwards when lifting the drink.
    if(r.job==="runner")seam(r,l.upper,l.upper,0,.15,true,.23);
    else seam(r,l.upper,l.upper,.053,.134,true,.78);
  }
  seam(r,r.spine,r.spine,-.032,.175,true,1);
  if(r.hem){
    const cloth=r.cloth=bind(r.hem);
    cloth.g.boundingSphere.radius+=.4;
    cloth.weights=[];
    const length=(r.p.seat.at(-1)[0]-r.p.hip)*r.p.unit;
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
  for(let i=0;i<c.weights.length;i++){
    const {side,front,drop,flex,wave}=c.weights[i];
    if(!flex)continue;
    const x=c.base[i*3],y=c.base[i*3+1],z=c.base[i*3+2];
    const pitch=a.pitch+(b.pitch-a.pitch)*side;
    const edge=back+(forward-back)*front;
    const bridge=.36+.57*(1-Math.abs(2*side-1));
    const angle=clamp((pitch+(edge-pitch)*bridge)*flex,-1.68,.94);
    // Keep the side seams over the corresponding leg during sidesteps.
    const leg=side>.5?b:a;
    dir.copy(down).applyQuaternion(leg.thigh.quaternion);
    const out=Math.max(0,dir.x*Math.sign(x));
    const flutter=drop*drop*weight*(.008+run*.019);
    const swing=flutter*Math.sin(phase*Math.PI*2-1.12*drop+wave*.33);
    const sn=Math.sin(angle),cs=Math.cos(angle);
    const flare=flutter*(.8+.3*Math.sin(wave-phase*12.566));
    const depth=z+(front*2-1)*flare;
    c.position.setXYZ(i,x*(1+drop*out*1.26)+swing*.44,
      y*cs-depth*sn+Math.abs(swing)*.56,y*sn+depth*cs+swing-flutter);
  }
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
