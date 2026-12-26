import * as T from "three";
const PI=Math.PI;

// Hand-sculpted cross sections with optional local deformation. Duplicate
// vertices per face to build real angular cloth/cheek planes, and give each
// face restrained baked color variation. Sequential indices allow batching
// with existing indexed meshes and all shared Three.js materials.
export function form(p,rings,color,{
  segments=24,fold=0,seed=1,facets=true,wrap=false,deform=null,shade=null,mat="plain"
}={}){
  const points=[],uv=[],indices=[];
  // Wrapped rings share vertices across the front so the lighting and
  // normals stay continuous across the nose, lip, and dress pleats.
  const stride=wrap?segments:segments+1;
  for(let i=0;i<rings.length;i++){
    const [y,w,d,z=0]=rings[i];
    for(let j=0;j<stride;j++){
      const a=j*2*PI/segments,lower=1-i/(rings.length-1);
      const r=1+fold*(.8*Math.cos(7*a+.22*i)+.45*Math.sin(11*a-.18*i))*(.25+.75*lower);
      let v=[Math.sin(a)*w*r,y,z+Math.cos(a)*d*r];
      if(deform)v=deform(v,a,i,j,lower);
      points.push(...v);uv.push(j/segments,i/(rings.length-1));
      if(i&&(j||wrap)){
        const k=i*stride+j,prev=j?k-1:k+stride-1;
        indices.push(prev-stride,k-stride,k,prev-stride,k,prev);
      }
    }
  }
  let geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
  geo.computeVertexNormals();
  if(facets){const raw=geo.toNonIndexed();geo.dispose();geo=raw;geo.computeVertexNormals();geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));}
  const base=new T.Color(color).convertLinearToSRGB(), pos=geo.attributes.position;
  const tint=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
    const j=facets?Math.floor(i/3):i;
    const random=Math.sin((j+seed)*78.233)*43758.5453;
    const s=shade?shade(pos.getX(i),pos.getY(i),pos.getZ(i),j):1;
    const factor=s*(facets?.94+.12*(random-Math.floor(random)):.985+.03*(random-Math.floor(random)));
    tint[i*3]=Math.min(1,base.r*factor);
    tint[i*3+1]=Math.min(1,base.g*factor);
    tint[i*3+2]=Math.min(1,base.b*factor);
  }
  geo.setAttribute("tint",new T.BufferAttribute(tint,3));
  p.part(geo,0,0,0,color,mat);
}

export function panel(p,points,color){
  // Flat tailored collar, draped placket or sculpted nose plane. Winding
  // faces the front of the model (+Z) for both left and right panels.
  const pos=[],uv=[];
  for(let i=1;i<points.length-1;i++){
    let a=points[0],b=points[i],c=points[i+1];
    if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0)[b,c]=[c,b];
    pos.push(...a,...b,...c);uv.push(0,0,1,0,.5,1);
  }
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(Array.from({length:pos.length/3},(_,i)=>i));
  geo.computeVertexNormals();p.part(geo,0,0,0,color);
}

// A short strip follows the underlying surface between pairs of hem points.
// Winding goes left to right across each row, then from bottom to top.
export function strip(p,rows,color){
  const geo=new T.BufferGeometry(),index=[],uv=[];
  for(let i=0;i<rows.length;i++){
    uv.push(0,i/(rows.length-1),1,i/(rows.length-1));
    const j=i*2;
    if(i)index.push(j-2,j-1,j+1,j-2,j+1,j);
  }
  geo.setAttribute("position",new T.Float32BufferAttribute(rows.flat(2),3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  p.part(geo,0,0,0,color);
}
