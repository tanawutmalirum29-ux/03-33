// A single colour atlas shared by all hunters, portraits and decoys.
// The upper half unwraps the skull from the nape around to the nape.
import * as T from "three";
export const tiles={
  face:[4,4,1016,504],china:[4,516,344,504],linen:[356,516,384,504],
  leather:[748,516,272,232],hair:[748,756,272,200],white:[880,994,1,1]
};
export function dollEnamel(){
  const c=document.createElement("canvas");c.width=c.height=1024;
  const ctx=c.getContext("2d",{willReadFrequently:true});
  ctx.fillStyle="#fff";ctx.fillRect(0,0,1024,1024);
  let seed=8199;
  const rand=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const line=(path,tone,size)=>{
    ctx.beginPath();
    for(const [x,y] of path)ctx.lineTo(x,y);
    ctx.lineWidth=size;ctx.strokeStyle=tone;ctx.stroke();
  };
  const bloom=(x,y,r,a)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,"rgba(94,47,19,"+a+")");g.addColorStop(1,"rgba(115,66,29,0)");
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  };
  // Share displaced corner points between cells. Break individual edges
  // with tapered offshoots, leaving islands of intact glaze.
  function crazing(w,h,scale){
    let last;
    for(let y=-scale;y<h+scale*2;y+=scale){
      const row=[];
      for(let x=-scale;x<w+scale*2;x+=scale){
        const a=[x+rand()*scale*.77,y+rand()*scale*.81],i=row.length;
        for(const b of [row[i-1],last?.[i]]){
          if(!b||rand()<.22)continue;
          const mid=[(a[0]+b[0])/2+scale*(rand()-.5)*.47,(a[1]+b[1])/2+scale*(rand()-.5)*.47];
          const path=[a,[(2*a[0]+mid[0])/3+rand()*2,(2*a[1]+mid[1])/3],mid,b];
          line(path,"#fffdfa99",1.65);
          line(path,rand()<.13?"#653b21bd":"#74411e7a",.35+.72*rand());
          if(rand()<.18)line([mid,[mid[0]+5,mid[1]+8],[mid[0]+12,mid[1]+9]],"#6d492765",.75);
        }
        row.push(a);
      }
      last=row;
    }
  }
  for(const tile of ["face","china","linen","leather","hair"]){
    const [x,y,w,h]=tiles[tile];
    ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.rect(-3,-3,w+6,h+6);ctx.clip();
    ctx.fillStyle=tile==="hair"?"#aa8870":"#fffaf2";ctx.fillRect(-3,-3,w+6,h+6);
    if(tile==="hair"){
      for(let i=0;i<1150;i++){
        const a=rand()*w;line([[a,-4],[a+Math.sin(a)*3,58],[a+1,148],[a-1,h+3]],rand()<.45?"#fff6cb80":"#371e16a0",rand()*2+.25);
      }
    }else{
      if(tile==="linen"){
        for(let i=0;i<h;i+=3)line([[0,i],[w,i]],"#66382171",1+rand());
        for(let i=0;i<w;i+=3){
          line([[i,0],[i,h]],"#512c1d86",1);
          ctx.fillStyle="#fff9e1a8";
          for(let j=i%2*3;j<h;j+=6)ctx.fillRect(i,j,1.8,2.5);
        }
      }else if(tile!=="leather")crazing(w,h,tile==="face"?24:39);
      for(let i=0;i<w*.45;i++){
        const a=rand()*w,b=rand()*h;
        bloom(a,b,4+rand()**3*47,.05+rand()*.19);
        for(let j=0;j<14;j++){
          ctx.fillStyle=tile==="leather"?"#f4d6a9aa":"#57311580";
          ctx.globalAlpha=rand();ctx.fillRect(a+(rand()-.5)*24,b+(rand()-.5)*24,.6+rand()*2,1+rand()**4*3);
        }
        ctx.globalAlpha=1;
      }
      if(tile==="face"){
        for(const [a,b,r,m] of [[442,256,74,.88],[579,263,78,.9],[570,303,68,.48],
          [513,378,63,.42],[255,250,160,.68],[510,18,168,.34],[508,488,158,.5]])bloom(a,b,r,m);
      }
    }
    ctx.restore();
  }
  const pixels=ctx.getImageData(0,0,1024,1024);
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=(rand()+rand()-1)*54;
    for(let j=0;j<3;j++)pixels.data[i+j]+=grain;
  }
  ctx.putImageData(pixels,0,0);ctx.fillStyle="#fff";ctx.fillRect(835,968,128,56);
  return new T.CanvasTexture(c);
}

// Indexed parametric surfaces. Keep texture seams at the back and average
// their two normals, so there is no visible line between UV islands.
export function panel(b,m,n,at,color,tile="white",closed=true){
  const p=[],uv=[],index=[],tint=[],rgb=new T.Color(color).convertLinearToSRGB();
  const [x,y,w,h]=tiles[tile];
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const u=j/m,v=i/n,[px,py,pz,f=1]=at(u,v,i,j);
    p.push(px,py,pz);uv.push((x+w*u)/1024,1-(y+h*(1-v))/1024);
    tint.push(rgb.r*f,rgb.g*f,rgb.b*f);
    if(i&&j){const k=i*(m+1)+j;index.push(k-m-2,k-m-1,k,k-m-2,k,k-1);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("tint",new T.Float32BufferAttribute(tint,3));
  g.setIndex(index);g.computeVertexNormals();
  if(closed){
    const normal=g.attributes.normal,a=new T.Vector3(),d=new T.Vector3();
    for(let i=0;i<=n;i++){
      const k=i*(m+1);
      a.fromBufferAttribute(normal,k).add(d.fromBufferAttribute(normal,k+m)).normalize();
      normal.setXYZ(k,a.x,a.y,a.z);normal.setXYZ(k+m,a.x,a.y,a.z);
    }
  }
  g.userData.enamel=true;
  b.part(g,0,0,0,color);
}
export function profile(b,rows,color,tile="china",steps=16,shape){
  panel(b,steps,rows.length-1,(u,v,i,j)=>{
    const a=(u-.5)*Math.PI*2,[y,w,d,z=0,f=1]=rows[i];
    const point=[w*Math.sin(a),y,z+d*Math.cos(a),f];
    shape?.(point,a,v,i,j);
    return point;
  },color,tile);
}
export function bead(b,x,y,z,w,h,d,color,steps=9,rings=6,rz=0){
  const g=new T.SphereGeometry(1,steps,rings).scale(w,h,d);
  if([glaze,jointTone,0xdab58b,0xcfae88,0x7b5738].includes(color)){
    const uv=g.attributes.uv,scale=Math.min(.9,Math.max(w,d)*24);
    for(let i=0;i<uv.count;i++)uv.setXY(i,(42+uv.getX(i)*300*scale)/1024,(42+uv.getY(i)*441*scale)/1024);
    g.userData.enamel=true;
  }
  b.part(g,x,y,z,color,"plain",0,0,rz);
}
export function wire(b,path,r,color,segments=path.length-1,end=r*.76){
  b.tube(path,r,end,color,"plain",segments,4);
}
export const glaze=0xe2c49e,jointTone=0xab865e,thread=0xe1b987,iron=0x38251a,linen=0x93684c;
