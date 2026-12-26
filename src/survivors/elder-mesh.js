import * as T from "three";
import { white } from "./layout.js";

// Use the same downward measurements as the coat patterns for the smaller
// curved pieces. Keep their vertices in the owning bone's existing batch.
export function detail(b,p,origin){
  const k=p.unit;
  function panel(cols,rows,point,color,{loop=false,flip=false}={}){
    const pos=[],uv=[],tint=[],idx=[],base=new T.Color(color).convertLinearToSRGB();
    const stride=loop?cols:cols+1;
    for(let i=0;i<=rows;i++)for(let j=0;j<stride;j++){
      const [x,y,z,light=1,tex]=point(j/cols,i/rows,j,i);
      pos.push(x*k,(origin-y)*k,z*k);
      uv.push(...(tex||white));
      if(b.textured&&tex)tint.push(light,light,light);
      else tint.push(base.r*light,base.g*light,base.b*light);
      if(i&& (loop||j)){
        const r=i*stride+j,l=j?r-1:r+cols-1;
        if(flip)idx.push(l-stride,r,l,l-stride,r-stride,r);
        else idx.push(l-stride,l,r,l-stride,r,r-stride);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    g.setAttribute("tint",new T.Float32BufferAttribute(tint,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.userData.mapped=true;
    b.part(g,0,0,0,color);
  }
  // One circular section per control point. Transport the rim direction
  // along bends so a narrow piping or a finger can taper without twisting.
  function cord(path,r,color,n=5){
    const pts=path.map(([x,y,z])=>new T.Vector3(x,y,z));
    let side;
    const frames=pts.map((pt,i)=>{
      const axis=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize();
      side??=Math.abs(axis.z)<.9?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
      const up=side.clone().cross(axis).normalize();
      side=axis.clone().cross(up);
      return [side,up];
    });
    panel(n,pts.length-1,(u,v,j,i)=>{
      const a=u*Math.PI*2,rad=path[i][3]??r,[x,y]=frames[i];
      const pt=pts[i].clone().addScaledVector(x,rad*Math.cos(a)).addScaledVector(y,rad*Math.sin(a));
      return [...pt.toArray(),path[i][4]??1];
    },color,{loop:true,flip:true});
  }
  function bead(x,y,z,w,h,d,color,ry=0,rz=0,rx=0){
    b.part(new T.SphereGeometry(1,8,5).scale(w*k,h*k,d*k),x*k,(origin-y)*k,z*k,color,ry,rz,rx);
  }
  return {panel,cord,bead};
}
