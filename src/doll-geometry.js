import * as T from "three";
import { dollUV } from "./doll-atlas.js";

export const china=0xe0cdc0, linen=0xd3c7c2, stitch=0x786054, brass=0xb38a5a;
export const sides=[-1,1];

// Unmapped primitives (e.g. thread) sample the white corner of the atlas.
export function plainDetail(geometry){
  if(geometry.hasAttribute("tint"))return;
  const uv=geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,.984,.006);
}

// Each surface returns [x,y,z,occlusion,u,v]. All surfaces on a joint
// still share one material, including the ceramic, fabric and metal.
export function patch(p,cols,rows,color,tile,point,closed=false){
  const geo=new T.BufferGeometry(),pos=[],uv=[],tint=[],indices=[];
  const base=new T.Color(color).convertLinearToSRGB();
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows;
    const [x,y,z,l=1,s=u,t=v]=point(u,v,j,i);
    pos.push(x,y,z);
    uv.push(...(tile?dollUV(tile,s,t):[.984,.006]));
    tint.push(base.r*l,base.g*l,base.b*l);
    const k=j*(cols+1)+i;
    if(i&&j)indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
  }
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setAttribute("tint",new T.Float32BufferAttribute(tint,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Only the UV splits at the back of the head and the dress.
  if(closed){
    const normal=geo.attributes.normal,vec=new T.Vector3(),end=new T.Vector3();
    for(let j=0;j<=rows;j++){
      const i=j*(cols+1);
      vec.fromBufferAttribute(normal,i).add(end.fromBufferAttribute(normal,i+cols)).normalize();
      normal.setXYZ(i,vec.x,vec.y,vec.z);normal.setXYZ(i+cols,vec.x,vec.y,vec.z);
    }
  }
  p.part(geo,0,0,0,color);
}

// Profiles run up from the hem or socket. Depth and baked shade may
// vary independently of width. Put the texture seam behind the figure.
export function profile(p,rings,cols,color,tile=null,deform=null){
  const start=rings[0][0],span=rings.at(-1)[0]-start;
  patch(p,cols,rings.length-1,color,tile,(u,v,j,i)=>{
    const [y,w,d=w,center=0,light=1]=rings[j],a=(u-.5)*Math.PI*2;
    const pt=[Math.sin(a)*w,y,center+Math.cos(a)*d,light,u,span?(y-start)/span:v];
    return deform?deform(pt,a,j,i):pt;
  },true);
}

export function bead(p,x,y,z,w,h,d,color,segments=10,rows=5){
  p.part(new T.SphereGeometry(1,segments,rows).scale(w,h,d),x,y,z,color);
}
