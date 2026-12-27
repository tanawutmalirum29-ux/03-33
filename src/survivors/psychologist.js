// Original game-native sweater geometry; the ribs are shallow relief in
// the same batched meshes as the cloth, not dozens of separate draw calls.
import {reachFromChest} from "./reach.js";
import {detail} from "./elder-mesh.js";
import {surfaceAt} from "./tailoring.js";
import {modelPart,loft} from "./geometry.js";

function knitShape(pt,u,v,sign){
 const angle=Math.atan2(u,v);
 const ridge=.55*Math.cos(angle*13)+.22*Math.cos(angle*26);
 pt.x+=u*ridge;pt.z+=v*ridge;
}
const knit={steps:26,fold:.012,shape:knitShape};
const rib={steps:38,shape(pt,u,v){
  const ridge=.52*Math.cos(Math.atan2(u,v)*38);
  pt.x+=u*ridge;pt.z+=v*ridge;
}};
export function psychologistKnit(r,mats){
 const {p,spine,pelvis}=r,k=p.unit;
 const b=modelPart(spine,mats);
 // High neck joins garment shoulders in a single continuous torso.
 const top=[[p.chin-3,19,20,-1],[p.chin+1,22,21,-1],[p.chin+9,23,22,-1],
   [p.chin+14,23,23,-1],[p.chin+18,25,25,-1],...p.torso.filter(([y])=>y>p.chin+18)];
 loft(b,p,top,p.waist,p.shirt,{...knit,cap:true});
 const collar=[[p.chin-5,19,20,-1],[p.chin-2,23,23,-1],[p.chin+6,24,24,-1],[p.chin+8,23,23,-1]];
 loft(b,p,collar,p.waist,0xb4a994,{...rib,cap:true});
 // Hem ribbing wraps all the way around the hips.
 const hem=p.torso.filter(([y])=>y>=350).map(([y,w,d,z])=>[y,w+1.8,d+1.9,z??0]);
 loft(b,p,hem,p.waist,0xb5a993,rib);
 // Paired cable columns twist under each other. Return both ends into
 // the ribbed borders, including the back seen by the player.
 const {cord}=detail(b,p,p.waist);
 for(const face of [-1,1])for(const s of [-1,1]){
   for(const strand of [-1,1]){
     const path=Array.from({length:43},(_,i)=>{
       const y=185+i*4,a=i*Math.PI/4;
       const x=s*(23+strand*3.1*Math.sin(a));
       return [x,y,surfaceAt(top,x,y,face)+face*(1.38+strand*1.34*Math.cos(a)),1.78,.97+.06*strand*Math.cos(a)];
     });
     cord(path,1.75,0xd3c7af,5);
   }
   const seam=Array.from({length:22},(_,i)=>{
     const y=184+i*8,x=s*32;
     return [x,y,surfaceAt(top,x,y,face)+face*1.1];
   });
   cord(seam,1.1,0xb5a58d);
 }
 // Fine chain and a green enamel drop set in a small brass bezel.
 for(const s of [-1,1]){
   cord(Array.from({length:14},(_,i)=>{
     const x=s*(1-i/13)*24,y=176+68*i/13;
     return [x,y,surfaceAt(top,x,y)+3.6];
   }),.84,0x977044);
 }
 b.ring(0,(p.waist-244)*k,.135,.006,.0018,0xab804c);
 b.ball(0,(p.waist-254)*k,.133,.017,.023,.007,0xcb9954);
 b.ball(0,(p.waist-254)*k,.139,.012,.018,.005,0x356059);
 b.finish();
 const seat=modelPart(pelvis,mats);
 loft(seat,p,p.seat,p.hip,p.lower,{steps:20,fold:.024,cap:true});
 // Understated trousers: fly seam, button, no loose belt or bag.
 loft(seat,p,[[364,68,47],[367,69,48],[381,69,48],[383,67,47]],p.hip,0x69412d,{steps:18});
 const y=(p.hip-382)*k;
 seat.tube([[0,y,.121],[0,y-.031,.117],[.009,y-.061,.108]],.002,.0015,0x583b2b);
 seat.ball(0,y+.017,.125,.007,.007,.004,0xcfa266);
 seat.finish();
}

export function psychologistSleeve({p},l,mats){
 for(const upper of [true,false]){
  const b=modelPart(upper?l.upper:l.elbow,mats),origin=upper?p.shoulder:p.elbow;
  const rows=p.arm.filter(([y])=>upper?y<=p.elbow:y>=p.elbow).map(([y,w,d])=>[y,w,d]);
  loft(b,p,rows,origin,p.shirt,{...knit,shape(pt,u,v,sign){knitShape(pt,u,v,sign);pt.x-=l.side*Math.max(0,p.shoulder-pt.y)*.30;}});
  if(!upper){
   const cuff=[[361,12,13],[364,13,14],[381,12,13],[385,11,12]];
   loft(b,p,cuff,origin,0xb5a993,{...rib,steps:22});
  }
  b.finish();
 }
}

// Rest the right hand near the heart. Open the left palm with a slow
// exhale, then release it as the reassurance effect fades.
export function poseReassurance(r,m,t){
 const weight=Math.max(m.therapy,m.action==="skill"?m.reach:0);
 if(weight<.001)return;
 const wave=.5+.5*Math.sin(t*2.9);
 r.head.rotation.x+=.066*weight*(wave*2-1);
 r.head.rotation.z+=.043*weight;
 reachFromChest(r,r.limbs[0],-.096,-.177+.015*wave,.172,[.78,.62,-.09],[.06,-.12,-1],weight,.13);
 reachFromChest(r,r.limbs[1],.168+.022*wave,-.152+.045*wave,.317+.073*wave,
   [-.35,.16,1],[-.16,1,.07],weight,.083);
}
