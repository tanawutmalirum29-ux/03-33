import * as T from "three";

// One batch of soft, depth-tested billboards. Camera-facing expansion
// happens only in the ash shader, never in a blind player's silhouette.
export function ashCloud(motion,material){
  const pivot=new T.Group(),g=new T.BufferGeometry();
  pivot.name="sparks.smoke";
  motion.add(pivot);
  const count=36;
  const position=new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
  const tint=new T.BufferAttribute(new Float32Array(count*12),3).setUsage(T.DynamicDrawUsage);
  const uv=[],index=[],particles=[];
  let seed=715;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<count;i++){
    const k=4*i;
    uv.push(0,0,1,0,1,1,0,1);
    index.push(k,k+1,k+2,k,k+2,k+3);
    particles.push({phase:rand(),angle:rand()*Math.PI*2,rate:.18+.21*rand(),
      radius:rand(),size:rand(),top:i%2===0});
  }
  g.setAttribute("position",position);g.setAttribute("tint",tint);
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(index);
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;
  pivot.add(mesh);
  return {pivot,particles,position,tint};
}

export function driftAsh({particles,position,tint},{time,tailX,tailZ},run){
  for(let i=0;i<particles.length;i++){
    const p=particles[i],k=i*4,t=(p.phase+time*p.rate)%1;
    const a=p.angle+t*.83,f=Math.sin(Math.PI*t);
    const radius=(p.top?.28:.14)+p.radius*.19+t*.25;
    const x=radius*Math.sin(a)+tailX*(.5+t);
    const z=radius*.63*Math.cos(a)+tailZ*(.5+t)-(p.top?.42:.24);
    const y=(p.top?1.28:.10)+t*(p.top?.79:1.18);
    const w=(.17+.14*p.size+.12*t)*(1+run*.16);
    for(let j=k;j<k+4;j++){
      position.setXYZ(j,x,y,z);
      tint.setXYZ(j,w,a+t*.41,f*(.39+p.size*.48));
    }
  }
  position.needsUpdate=tint.needsUpdate=true;
}
