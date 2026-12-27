// Original game-native sweater geometry; the ribs are shallow relief in
// the same batched meshes as the cloth, not dozens of separate draw calls.
import {modelPart,loft} from "./geometry.js";

function knitShape(pt,u,v,sign){
 const angle=Math.atan2(u,v);
 const ridge=.55*Math.cos(angle*13)+.22*Math.cos(angle*26);
 pt.x+=u*ridge;pt.z+=v*ridge;
}
const knit={steps:26,fold:.012,shape:knitShape};
export function psychologistKnit(r,mats){
 const {p,spine,pelvis}=r,k=p.unit;
 const b=modelPart(spine,mats);
 // High neck joins garment shoulders in a single continuous torso.
 const top=[[p.chin-3,19,20,-1],[p.chin+1,22,21,-1],[p.chin+9,23,22,-1],
   [p.chin+14,23,23,-1],[p.chin+18,25,25,-1],...p.torso.filter(([y])=>y>p.chin+18)];
 loft(b,p,top,p.waist,p.shirt,{...knit,cap:true});
 const collar=[[p.chin-5,19,20,-1],[p.chin-2,23,23,-1],[p.chin+6,24,24,-1],[p.chin+8,23,23,-1]];
 loft(b,p,collar,p.waist,0xb4a994,{...knit,cap:true});
 // Hem ribbing wraps all the way around the hips.
 const hem=p.torso.filter(([y])=>y>=355).map(([y,w,d,z])=>[y,w+.6,d+.7,z??0]);
 loft(b,p,hem,p.waist,0xb5a993,{...knit,cap:false});
 b.finish();
 const seat=modelPart(pelvis,mats);
 loft(seat,p,p.seat,p.hip,p.lower,{steps:20,fold:.024,cap:true});
 // Understated trousers: fly seam, button, no loose belt or bag.
 const y=(p.hip-375)*k;
 seat.tube([[0,y,.123],[0,y-.031,.123],[.009,y-.061,.116]],.002,.0015,0x583b2b);
 seat.ball(0,y+.013,.117,.004,.004,.003,0x8b7764);
 seat.finish();
}

export function psychologistSleeve({p},l,mats){
 for(const upper of [true,false]){
  const b=modelPart(upper?l.upper:l.elbow,mats),origin=upper?p.shoulder:p.elbow;
  const rows=p.arm.filter(([y])=>upper?y<=p.elbow:y>=p.elbow).map(([y,w,d])=>[y,w,d]);
  loft(b,p,rows,origin,p.shirt,{...knit,shape(pt,u,v,sign){knitShape(pt,u,v,sign);pt.x-=l.side*Math.max(0,p.shoulder-pt.y)*.30;}});
  if(!upper){
   const cuff=rows.filter(([y])=>y>=p.wrist-17).map(([y,w,d])=>[y,w+.65,d+.65]);
   loft(b,p,cuff,origin,0xb5a993,{...knit});
  }
  b.finish();
 }
}
