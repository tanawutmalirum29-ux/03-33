import * as T from "three";
import {dormPlan,dormLevelsFor} from "./dorm-scope.js";
import { flights, run } from "./dorm-plan.js";
import { bedroomFixture, fixtures, mainsOn, mainRadius, lightFalloff } from "./dorm-fixtures.js";
export { bedroomFixture, fixtures, mainsOn };

const amber=0xffad53;
// Two occasional voltage drops with a partial recovery. There are no
// brighter-than-normal flashes. The amber reserve always retains a glow.
const tracks=[
  {period:13.7,first:1.8,second:8.9},
  {period:16.1,first:4.7,second:12.2},
  {period:14.9,first:6.5,second:11.1},
  {period:18.4,first:3.2,second:13.6}
];
function voltage(t,track){
  const phase=t%track.period;
  const a=phase-track.first,b=phase-track.second;
  if(a>=0&&a<1.55){
    if(a<.19)return .84-.76*a/.19;
    if(a<.68)return .08;
    if(a<.91)return .08+.46*(a-.68)/.23;
    if(a<1.1)return .54-.37*(a-.91)/.19;
    return .17+.67*(a-1.1)/.45;
  }
  if(b>=0&&b<.91)return .84-.66*Math.min(1,b/.21,(.91-b)/.48);
  return .84;
}
export function dormVoltages(game,reduced=false,out=new Float32Array(4)){
  const t=game.team?.time??game.dorm.elapsed??0;
  for(let i=0;i<tracks.length;i++){
    const gain=reduced ? .59 : voltage(t,tracks[i]);
    out[i]=i===3 ? .5+.5*gain : gain;
  }
  return out;
}

export function buildDormLights(floor,b,detail,materials){
  const rows=fixtures.filter(q=>q.floor===floor);
  for(const {x,z,turn,backup,broken} of rows){
    const put=(u,y,v,w,h,d,col,mat="plain")=>b.box(x+(turn?v:u),y,z+(turn?-u:v),w,h,d,mat,col,turn?Math.PI/2:0);
    put(0,3.43,0,1.79,.15,.42,0x45504c,"enamel");
    put(0,3.35,0,1.68,.045,.36,0xa9afa0);
    for(const k of [-1,1]){
      put(k*.81,3.305,0,.057,.087,.36,0x485450);
      put(0,3.302,k*.084,1.56,.058,.073,broken?0x646762:0x9aa4a0);
      if(broken)for(const end of [-1,1])
        put(end*.713,3.302,k*.084,.125,.061,.078,0x373935);
    }
    if(backup){
      put(-.62,3.294,0,.32,.125,.39,0x594832);
      put(-.62,3.23,0,.24,.021,.22,0xb48558);
    }
  }
  const lights=new T.InstancedMesh(new T.BoxGeometry(),materials.neon,rows.length*2);
  lights.frustumCulled=false;lights.count=0;detail.add(lights);
  const temp=new T.Object3D(),color=new T.Color();
  const variable=[];
  function lens(q,u,y,v,w,h,d,tint,track){
    temp.position.set(q.x+(q.turn?v:u),y,q.z+(q.turn?-u:v));
    temp.rotation.y=q.turn?Math.PI/2:0;
    temp.scale.set(w,h,d);temp.updateMatrix();
    lights.setMatrixAt(lights.count,temp.matrix);
    color.setHex(tint).convertLinearToSRGB();
    if(track>=0)variable.push({index:lights.count,track,base:color.clone(),gain:1});
    lights.setColorAt(lights.count++,color);
  }
  let previous;
  return (game,volts=dormVoltages(game))=>{
    const state=game.dorm.power+64*Number(game.dorm.done.includes("unlock"));
    let dirty=state!==previous;
    if(dirty){
      previous=state;lights.count=0;variable.length=0;
      for(const q of rows){
        if(mainsOn(game,q)){
          for(const k of [-1,1])lens(q,q.backup?.16:0,3.298,k*.084,q.backup?1.23:1.56,.068,.083,floor===3?0xffc089:0xd8faee,q.track);
        }else if(q.backup)lens(q,-.62,3.215,0,.245,.033,.225,amber,q.track>=0?3:-1);
      }
      lights.instanceMatrix.needsUpdate=true;
    }
    for(const v of variable){
      if(v.gain===volts[v.track])continue;
      v.gain=volts[v.track];dirty=true;
      lights.setColorAt(v.index,color.copy(v.base).multiplyScalar(v.gain));
    }
    if(dirty&&lights.instanceColor)lights.instanceColor.needsUpdate=true;
  };
}

// The base atlas stores steady mains, battery pools, contact shade and sky.
// The smaller atlas stores three independent circuits of failing tubes and
// their dimmable backup modules. Both use the same room boundaries.
// No per-frame map updates, shadow passes or loops over lights in the shader.
export function dormLightMap({variable=false,dorm}={}){
  const levels=dormLevelsFor(dorm);
  const scale=variable?4:8,w=64*scale,h=48*scale;
  const data=new Uint8Array(4*w*h*4);
  for(const floor of levels){
    const {rooms,walls,props,shortcuts}=dormPlan(dorm,floor),zone=new Int16Array(w*h);
    const x0=(floor-1)%2*w,y0=Math.floor((floor-1)/2)*h;
    function paint(x,z,rx,rz,draw){
      const right=Math.min(w,Math.ceil(w/2+(x+rx)*scale)),bottom=Math.min(h,Math.ceil(h/2+(z+rz)*scale));
      for(let j=Math.max(0,Math.floor(h/2+(z-rz)*scale));j<bottom;j++)
        for(let i=Math.max(0,Math.floor(w/2+(x-rx)*scale));i<right;i++){
          const dx=(i+.5-w/2)/scale-x,dz=(j+.5-h/2)/scale-z;
          if(Math.abs(dx)<=rx&&Math.abs(dz)<=rz)draw(((j+y0)*w*2+i+x0)*4,dx,dz,j*w+i);
        }
    }
    if(!variable)paint(0,0,32,24,(k,x,z)=>{
      const edge=Math.min(23-Math.abs(x),16-Math.abs(z));
      const court=Math.max(Math.abs(x)-6,Math.abs(z)-8);
      const sky=floor===4?1:Math.max(0,1-Math.max(0,edge)*.39,1-Math.max(0,court)*.45);
      data[k+3]=Math.round(255*sky);
    });
    rooms.forEach((r,i)=>{
      const fan=r.bathroom&&bedroomFixture(r);
      paint(r.x,r.z,r.w/2,r.d/2,(k,dx,dz,index)=>{
        zone[index]=i+1;
        if(variable)return;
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
        data[k+channel]=Math.max(data[k+channel],Math.round(255*gain*lightFalloff(dx,dz,rx,rz)));
      });
    }
    for(const q of fixtures)if(q.floor===floor&&(q.track>=0)===variable){
      if(!q.broken)pool(q.x,q.z,mainRadius.x,mainRadius.z,variable?q.track:0,q.room);
      if(q.backup)pool(q.x-(q.turn?0:.62),q.z+(q.turn?.62:0),3.9,3.8,variable?3:1,q.room);
    }
    if(variable)continue;
    if(shortcuts&&floor>1)for(const q of shortcuts)pool(q.x,q.z,q.w*.73,.96,1,null,.72);
    // Independent outdoor lamps and stair landing markers.
    if(floor===1){
      pool(0,17.67,4.2,3.2,1);
      for(const p of props)if(p.kind==="lamp")pool(p.x,p.z-.94,4.7,4.6,1);
    }
    for(const s of flights){
      if(shortcuts&&s.id==="C")continue;
      if(floor>1)pool(s.x,s.z-run,2.4,3.6,1,null,.66);
      if(floor<levels.at(-1))pool(s.x,s.z,2.4,3.6,1,null,.66);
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
