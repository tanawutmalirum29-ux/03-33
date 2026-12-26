import { white, uv as paintUV } from "./layout.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const PI = Math.PI;
const geometryCache = new Map();
// Geometry is shared only in its unpainted template form. Each merged
// articulated segment owns its geometry, but all use the game's shared shaders.
function template(key, make) {
  if (!geometryCache.has(key)) geometryCache.set(key, make());
  return geometryCache.get(key).clone();
}
export function pivot(parent,name,x=0,y=0,z=0,Joint=T.Bone) {
  const result=new Joint();result.name=name;result.position.set(x,y,z);parent.add(result);return result;
}
export function modelPart(group,mats) {
  const batches = new Map();
  function part(g,x,y,z,color,ry=0,rz=0,rx=0,material="plain") {
    if (!g.userData.mapped && material==="plain") {
      const uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,...white);
    }
    g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z);
    if(!g.attributes.tint){
      const paint=new T.Color(color).convertLinearToSRGB(), data=new Float32Array(g.attributes.position.count*3);
      for (let i=0;i<data.length;i+=3)paint.toArray(data,i);
      g.setAttribute("tint",new T.BufferAttribute(data,3));
    }
    const mat=mats[material];
    if (!mat) throw new Error("missing character material "+material);
    if (!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);
  }
  const box=(x,y,z,w,h,d,c,ry,rz,rx,m)=>part(template("cube",()=>new T.BoxGeometry(1,1,1)).scale(w,h,d),x,y,z,c,ry,rz,rx,m);
  const ball=(x,y,z,a,b,c,t,ry,rz,rx,m)=>part(template("sphere",()=>new T.SphereGeometry(1,10,7)).scale(a,b,c),x,y,z,t,ry,rz,rx,m);
  const ring=(x,y,z,r,w,c,ry,rz,rx,m)=>part(new T.TorusGeometry(r,w,5,16),x,y,z,c,ry,rz,rx,m);
  function tube(points,a,b,c,m="plain",mapUV) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const n=Math.max(5,points.length*2),round=5, geo=new T.TubeGeometry(curve,n,1,round,false), p=geo.attributes.position;
    // TubeGeometry uses getPointAt(), so custom radii remain centred on the original curve.
    for(let i=0;i<=n;i++){const center=curve.getPointAt(i/n), radius=a+(b-a)*i/n;
      for(let j=0;j<=round;j++){const k=i*(round+1)+j;p.setXYZ(k,center.x+(p.getX(k)-center.x)*radius,center.y+(p.getY(k)-center.y)*radius,center.z+(p.getZ(k)-center.z)*radius);}
    }
    if(mapUV){
      for(let i=0;i<p.count;i++)geo.attributes.uv.setXY(i,...mapUV(p.getX(i),p.getY(i)));
      geo.userData.mapped=true;
    }
    geo.computeVertexNormals();part(geo,0,0,0,mapUV&&mats.textured?0xffffff:c,0,0,0,m);
  }
  function finish() {
    for(const [m, gs] of batches) {
      const g=mergeGeometries(gs);
      if (!g) throw new Error("incompatible character geometry");
      group.add(new T.Mesh(g,m));
      gs.forEach(g=>g.dispose());
    }
    batches.clear();
  }
  return {part,box,ball,ring,tube,finish, textured:!!mats.textured};
}

// Each cross-section wraps fully around the bone. The front and back
// share rim positions and have independent UV islands.
export function loft(b,p,rows,origin,color,{steps=14,fold=0,shape,map,open=false,cap=false}={}){
  const positions=[],uv=[],tint=[],indices=[];
  const base=new T.Color(color).convertLinearToSRGB();
  const n=steps;
  for(const sign of [1,-1]){
    const start=positions.length/3;
    for(let i=0;i<rows.length;i++){
      const [y,w,d,z=0]=rows[i];
      for(let j=0;j<=n;j++){
        const angle=(j/n-.5)*PI+(sign<0?PI:0);
        const u=Math.sin(angle),v=Math.cos(angle);
        const grain=Math.sin(7*angle+.047*y)*Math.sin(3*angle-.11*y);
        const f=1+grain*fold;
        const pt={x:w*u*f,y,z:z+d*v*f};
        shape?.(pt,u,v,sign,i);
        positions.push(pt.x*p.unit,(origin-pt.y)*p.unit,pt.z*p.unit);
        const coord=map?.(pt,u,v,sign,i);
        uv.push(...(coord||white));
        const shade=.96+.034*grain+.054*Math.abs(v);
        if(b.textured&&coord)tint.push(shade,shade,shade);
        else tint.push(base.r*shade,base.g*shade,base.b*shade);
        if(i&&j&&!(open&&sign===1&&j===(n+1)/2)){
          const k=positions.length/3-1;
          indices.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
        }
      }
    }
    if(cap){
      for(const i of [0,rows.length-1]){
        const first=start+i*(n+1),k=positions.length/3;
        positions.push(0,(origin-rows[i][0])*p.unit,(rows[i][3]||0)*p.unit);
        uv.push(uv[first*2],uv[first*2+1]);
        tint.push(...tint.slice(first*3,first*3+3));
        for(let j=0;j<n;j++)indices.push(k,first+j+(i?1:0),first+j+(i?0:1));
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("tint",new T.Float32BufferAttribute(tint,3));
  g.setIndex(indices);g.computeVertexNormals();g.userData.mapped=true;
  b.part(g,0,0,0,color);
}
// Map a separate inset, pouch or badge onto a curved front panel.
export function patch(b,p,origin,point,color,nx=8,ny=5,thickness=2,panel=p.atlas.shirt){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++){
    const u=j/nx,v=i/ny,[px,py,pz]=point(u,v);
    pos.push(px*p.unit,(origin-py)*p.unit,pz*p.unit);
    uv.push(...(panel?paintUV(panel,px,py):white));
    if(i&&j){
      const k=pos.length/3-1;
      idx.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1);
    }
  }
  // Return the edge into the garment and close the reverse face.
  const count=pos.length/3,front=idx.length;
  for(let i=0;i<count;i++){
    pos.push(pos[3*i],pos[3*i+1],pos[3*i+2]-p.unit*thickness);
    uv.push(uv[i*2],uv[i*2+1]);
  }
  for(let i=0;i<front;i+=3)idx.push(count+idx[i],count+idx[i+2],count+idx[i+1]);
  const wall=(a,b)=>idx.push(a,b,a+count,b,b+count,a+count);
  for(let i=0;i<nx;i++){wall(i,i+1);wall(count-1-i,count-2-i);}
  for(let i=0;i<ny;i++){
    const j=i*(nx+1);wall(j+nx+1,j);wall(j+nx,j+nx*2+1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();g.userData.mapped=true;
  b.part(g,0,0,0,b.textured&&panel?0xffffff:color);
}
