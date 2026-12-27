import * as T from "three";
import { flights, levels, plans, poweredAt, run, sites } from "./dorm-plan.js";

// The housings, lit tubes and pools below share metre coordinates. Emergency
// modules use a small amber diffuser at one end of selected ceiling strips.
// Leave a full blade radius between the fan and the en-suite partition.
export const bedroomFixture=r=>({x:r.x+Math.sign(r.x)*.91,z:r.z+(r.id%2?.27:-.39)});
export const fixtures=[];
for(const floor of levels){
  const strip=(x,z,backup=false,turn=false,room=null)=>fixtures.push({floor,x,z,backup,turn,room});
  if(floor<4){
    for(const side of [-1,1]){
      // Keep the north-west camera bracket clear of the housing.
      for(const z of [-9.85,-5,0,5,9.85])strip(8*side,side<0&&z===-9.85?-9.25:z,z===5*side||z===-9.85*side);
      for(const z of [-13.95,-5,2,10.8])strip(18*side,z,z===-13.95||z===10.8,true);
      if(floor>1)for(const sign of [-1,1])strip(side*13,sign*12.8,sign===side);
    }
    for(const z of [-9.85,9.85])strip(0,z,z>0);
  }
  for(const r of plans[floor].rooms){
    if(typeof r.id==="number")continue;
    if(r.id==="ล็อบบี้"){
      const desk=sites[r.id];
      strip(desk.x+desk.dx*.65,desk.z,false,true,r.id);
    }
    strip(r.x,r.z,["ล็อบบี้","ไฟฟ้า","CCTV","ห้องน้ำ","น้ำรวม","ห้องเครื่อง"].includes(r.id),false,r.id);
  }
}
export const mainsOn=(game,q)=>poweredAt(game,q)&&!(q.floor===3&&game.dorm.done.includes("unlock"));
const amber=0xffad53;
export function buildDormLights(floor,b,detail,materials){
  const rows=fixtures.filter(q=>q.floor===floor);
  for(const {x,z,turn,backup} of rows){
    const put=(u,y,v,w,h,d,col,mat="plain")=>b.box(x+(turn?v:u),y,z+(turn?-u:v),w,h,d,mat,col,turn?Math.PI/2:0);
    put(0,3.43,0,1.79,.15,.42,0x45504c,"enamel");
    put(0,3.35,0,1.68,.045,.36,0xa9afa0);
    for(const k of [-1,1]){
      put(k*.81,3.305,0,.057,.087,.36,0x485450);
      put(0,3.302,k*.084,1.56,.058,.073,0x9aa4a0);
    }
    if(backup){
      put(-.62,3.294,0,.32,.125,.39,0x594832);
      put(-.62,3.23,0,.24,.021,.22,0xb48558);
    }
  }
  const lights=new T.InstancedMesh(new T.BoxGeometry(),materials.neon,rows.length*2);
  lights.frustumCulled=false;lights.count=0;detail.add(lights);
  const temp=new T.Object3D(),color=new T.Color();
  function lens(q,u,y,v,w,h,d,tint){
    temp.position.set(q.x+(q.turn?v:u),y,q.z+(q.turn?-u:v));
    temp.rotation.y=q.turn?Math.PI/2:0;
    temp.scale.set(w,h,d);temp.updateMatrix();
    lights.setMatrixAt(lights.count,temp.matrix);
    lights.setColorAt(lights.count++,color.setHex(tint).convertLinearToSRGB());
  }
  let previous;
  return game=>{
    const state=game.dorm.power+64*Number(game.dorm.done.includes("unlock"));
    if(state===previous)return;
    previous=state;lights.count=0;
    for(const q of rows){
      if(mainsOn(game,q)){
        for(const k of [-1,1])lens(q,q.backup?.16:0,3.298,k*.084,q.backup?1.23:1.56,.068,.083,floor===3?0xffc089:0xd8faee);
      }else if(q.backup)lens(q,-.62,3.215,0,.245,.033,.225,amber);
    }
    lights.instanceMatrix.needsUpdate=true;
    if(lights.instanceColor)lights.instanceColor.needsUpdate=true;
  };
}

// One shared, static RGBA atlas (four storeys, 8 samples/metre). R and G
// hold the mains and battery pools. B is floor contact shade, A sky spill.
// No per-frame map updates, shadow passes or loops over lights in the shader.
const scale=8,w=64*scale,h=48*scale;
export function dormLightMap(){
  const data=new Uint8Array(4*w*h*4);
  for(const floor of levels){
    const {rooms,walls,props}=plans[floor],zone=new Int16Array(w*h);
    const x0=(floor-1)%2*w,y0=Math.floor((floor-1)/2)*h;
    function paint(x,z,rx,rz,draw){
      const right=Math.min(w,Math.ceil(w/2+(x+rx)*scale)),bottom=Math.min(h,Math.ceil(h/2+(z+rz)*scale));
      for(let j=Math.max(0,Math.floor(h/2+(z-rz)*scale));j<bottom;j++)
        for(let i=Math.max(0,Math.floor(w/2+(x-rx)*scale));i<right;i++){
          const dx=(i+.5-w/2)/scale-x,dz=(j+.5-h/2)/scale-z;
          if(Math.abs(dx)<=rx&&Math.abs(dz)<=rz)draw(((j+y0)*w*2+i+x0)*4,dx,dz,j*w+i);
        }
    }
    paint(0,0,32,24,(k,x,z)=>{
      const edge=Math.min(23-Math.abs(x),16-Math.abs(z));
      const court=Math.max(Math.abs(x)-6,Math.abs(z)-8);
      const sky=floor===4?1:Math.max(0,1-Math.max(0,edge)*.39,1-Math.max(0,court)*.45);
      data[k+3]=Math.round(255*sky);
    });
    rooms.forEach((r,i)=>{
      const fan=r.bathroom&&bedroomFixture(r);
      paint(r.x,r.z,r.w/2,r.d/2,(k,dx,dz,index)=>{
        zone[index]=i+1;
        data[k+3]=0;
        if(fan){
          const fanX=dx+r.x-fan.x,fanZ=dz+r.z-fan.z;
          data[k]=Math.round(255/(1+.17*(fanX*fanX+fanZ*fanZ)));
        }
      });
    });
    function pool(x,z,rx,rz,channel,room=null,gain=1){
      const area=room===null?0:rooms.findIndex(r=>r.id===room)+1;
      paint(x,z,rx,rz,(k,dx,dz,index)=>{
        if(zone[index]!==area)return;
        const f=Math.max(0,1-(dx/rx)**2-(dz/rz)**2);
        data[k+channel]=Math.max(data[k+channel],Math.round(255*gain*f*f));
      });
    }
    for(const q of fixtures)if(q.floor===floor){
      pool(q.x,q.z,5.5,5,0,q.room);
      if(q.backup)pool(q.x-(q.turn?0:.62),q.z+(q.turn?.62:0),3.9,3.8,1,q.room);
    }
    // Independent outdoor lamps and stair landing markers.
    if(floor===1){
      pool(0,17.67,4.2,3.2,1);
      for(const p of props)if(p.kind==="lamp")pool(p.x,p.z-.94,4.7,4.6,1);
    }
    for(const s of flights){
      if(floor>1)pool(s.x,s.z-run,2.4,3.6,1,null,.66);
      if(floor<4)pool(s.x,s.z,2.4,3.6,1,null,.66);
      // Mid-flight reflectors leave a dim pool along the tread edges.
      for(const k of [-1,1])pool(s.x+k*(s.w/2-.08),s.z-run/2,1.8,4.1,1,null,.29);
    }
    for(const p of [...walls,...props]){
      if(p.walkable||["rail","banister","gate"].includes(p.kind))continue;
      const radius=p.kind==="wall"?.38:.26;
      paint(p.x,p.z,p.w/2+radius,p.d/2+radius,(k,dx,dz)=>{
        const gap=Math.hypot(Math.max(0,Math.abs(dx)-p.w/2),Math.max(0,Math.abs(dz)-p.d/2));
        data[k+2]=Math.max(data[k+2],Math.round(255*Math.max(0,1-gap/radius)));
      });
    }
  }
  const map=new T.DataTexture(data,w*2,h*2);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}
