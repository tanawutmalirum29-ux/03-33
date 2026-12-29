import * as T from "three";

// One batch of soft, depth-tested billboards. Camera-facing expansion
// happens only in the ash shader, never in a blind player's silhouette.
export function ashCloud(motion,material){
  const pivot=new T.Group(),g=new T.BufferGeometry();
  pivot.name="sparks.smoke";
  motion.add(pivot);
  const count=30; // fewer overlapping translucent layers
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
      radius:rand(),size:rand(),top:i%3===0});
  }
  g.setAttribute("position",position);g.setAttribute("tint",tint);
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(index);
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;
  pivot.add(mesh);
  return {pivot,particles,position,tint};
}

export function driftAsh({particles,position,tint},{time,tailX,tailZ},run,veilAlpha=1){
  for(let i=0;i<particles.length;i++){
    const p=particles[i],k=i*4,t=(p.phase+time*p.rate)%1;
    const a=p.angle+t*.83,f=Math.sin(Math.PI*t);
    const radius=(p.top?.22:.11)+p.radius*.14+t*.17;
    const x=radius*Math.sin(a)+tailX*(.36+.7*t);
    const z=radius*.63*Math.cos(a)+tailZ*(.36+.7*t)-(p.top?.32:.19);
    const y=(p.top?1.09:.10)+t*(p.top?.60:.92);
    const w=(.15+.12*p.size+.10*t)*(1+run*.10);
    for(let j=k;j<k+4;j++){
      position.setXYZ(j,x,y,z);
      tint.setXYZ(j,w,a+t*.41,f*(.28+p.size*.36)*veilAlpha);
    }
  }
  position.needsUpdate=tint.needsUpdate=true;
}
