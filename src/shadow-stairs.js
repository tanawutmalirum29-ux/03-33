// Shadow-specific surface helpers share the authored stair geometry and
// actual collision. Visual treads use the rendered discrete top, not the
// smoother actor-camera incline (which can lie below the visible step).
import {flights,run,storey,stairAt} from "./dorm-plan.js";
import {cores,levels as hospitalLevels,elevation,ceiling,hospitalStairAt,STAIR_RUN,STAIR_DEPTH,isHospitalFloor} from "./hospital-plan.js";
import {height} from "./stairs.js";
export function shadowStairArea(game,p,landing=true){
 if(!p||![p.x,p.z,p.floor].every(Number.isFinite))return false;
 if(game.dorm){
  for(const s of flights){
   if(s.id==="C"&&!game.dorm.done.includes("fireKey"))continue;
   if(Math.abs(p.x-s.x)>=s.w/2)continue;
   const d=s.z-p.z;
   if(d>0&&d<run){const base=p.floor-(d>=run/2?1:0);if(base>=1&&base<=3)return true;}
   if(landing&&(d>=-.75&&d<=0&&p.floor<4||d>=run&&d<=run+.75&&p.floor>1))return true;
  }
 }
 if(game.hospital){
  for(const c of cores){
   const lane=p.x-c.x,d=(p.z-c.z)*c.dir,base=p.floor-(lane>=0?1:0);
   if(Math.abs(lane)>=2.8||base<10||base>=13)continue;
   if(d>0&&d<STAIR_DEPTH||landing&&d>=-.75&&d<=0)return true;
  }
 }
 return false;
}
export function shadowOnTreads(game,p){
 return game.dorm?!!stairAt(p):game.hospital?!!hospitalStairAt(p):false;
}
export function shadowSurfaceHeight(p){
 if(p.v2||p.floor===1||p.floor===4){
  const s=stairAt(p);if(s){
   const t=(s.z-p.z)/run,base=p.floor-Number(t>=.5);
   const i=Math.max(0,Math.min(21,Math.floor(t*22)));
   return (base-3)*storey+(i+1)*storey/22;
  }
 }
 if(isHospitalFloor(p.floor)){
  const c=hospitalStairAt(p);
  if(c){
   const sign=p.x<c.x?-1:1,base=p.floor-(sign>0?1:0);
   if(base>=10&&base<13){
    const h=ceiling(base),d=(p.z-c.z)*c.dir,n=Math.round(h/.34),rise=h/(2*n);
    if(d>=STAIR_RUN)return elevation(base)+h/2;
    const j=Math.max(0,Math.min(n-1,Math.floor(d/(STAIR_RUN/n))));
    return elevation(base)+(sign<0?j+1:2*n-j-1)*rise;
   }
  }
 }
 return height(p);
}
// Exact rectangles match dorm-scene.deck and hospital-scene.hospitalLevel.
// Include complete visible flights on both sides of the current floor.
export function shadowStairSurfaces(game,p,radius=8){
 const out=[],keys=[];
 const near=(x,z,w,d)=>Math.hypot(Math.max(0,Math.abs(p.x-x)-w/2),Math.max(0,Math.abs(p.z-z)-d/2))<=radius;
 if(game.dorm){
  for(const s of flights){
   if(!near(s.x,s.z-run/2,s.w,run)||s.id==="C"&&!game.dorm.done.includes("fireKey"))continue;
   const t=(s.z-p.z)/run,on=stairAt(p)===s;
   const base=on?p.floor-Number(t>=.5):p.floor;
   const floors=[base-1,base,base+1].filter(f=>f>=1&&f<=3);
   keys.push("d:"+s.id+":"+floors.join(","));
   for(const f of floors)for(let i=0;i<22;i++)
    out.push({x:s.x,z:s.z-run*(i+.5)/22,y:(f-3)*storey+(i+1)*storey/22,w:s.w,d:run/22+.008,kind:"tread",floor:f+Number(i>=11)});
  }
 }else if(game.hospital){
  for(const c of cores){
   if(!near(c.x,c.z+c.dir*3.5,5.6,7))continue;
   const on=hospitalStairAt(p)===c,base=on?p.floor-Number(p.x>=c.x):p.floor;
   const floors=[base-1,base,base+1].filter(f=>f>=10&&f<13);
   keys.push("h:"+c.id+":"+floors.join(","));
   for(const f of floors){
    const h=ceiling(f),n=Math.round(h/.34),rise=h/(2*n),length=STAIR_RUN/n,Y=elevation(f);
    for(let j=0;j<n;j++)for(const s of [-1,1])
     out.push({x:c.x+s*1.36,z:c.z+c.dir*(j+.5)*length,y:Y+(s<0?j+1:2*n-j-1)*rise,w:2.66,d:length+.008,kind:"tread",floor:s<0?f:f+1});
    out.push({x:c.x,z:c.z+c.dir*5.5,y:Y+h/2,w:5.6,d:3,kind:"landing",floor:f});
   }
  }
 }
 return {key:keys.join("|"),surfaces:out};
}
