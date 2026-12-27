// Original saffron robe model, tailored to the same articulated human rig.
// +X is the wearer's left shoulder; right shoulder and both feet are bare.
import * as T from "three";
import { reachFromChest } from "./reach.js";
import { detail } from "./elder-mesh.js";
import { modelPart, loft } from "./geometry.js";
const PI=Math.PI, cloth=0xe3650e, pleat=0xb84d0a, sash=0xf09c1b;
const mix=(a,b,t)=>a+(b-a)*t;
function interpolate(rows,y){
 let i=1;while(i<rows.length-1&&y>rows[i][0])i++;
 const a=rows[i-1],b=rows[i],t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
 return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3]||0,b[3]||0,t)];
}
export function noviceDress(r,mats){
 const {p,spine,hem}=r,origin=p.waist,b=modelPart(spine,mats);
 const chest=detail(b,p,origin);
 loft(b,p,p.torso.filter(row=>row[0]<=origin+4),origin,p.skin,{steps:22,cap:true});
 loft(b,p,[[p.chin-11,12,13,7],[p.chin-3,18,18,4],[p.chin+5,20,21],[p.neck+6,24,25],[p.neck+23,31,28]],origin,p.skin,{steps:16});
 // Wrap from the bare right underarm over the left shoulder. The soft
 // folds run across the rib cage, tightening as they enter the sash.
 const wrap=(a,v,edge=0)=>{
   const side=Math.sin(a),front=Math.cos(a);
   const top=258-80*T.MathUtils.smoothstep(side,-.68,1)+3*Math.sin(a*2);
   const y=mix(top,origin+5,v),[w,d,z]=interpolate(p.torso,y);
   const wave=Math.sin(v*PI*9+.9*Math.sin(a*3))*(1-.42*v);
   const fold=5+2.2*wave+1.35*Math.sin(7*a+v*4)+edge;
   return [(w+fold)*side,y,z+(d+fold)*front,.92+.105*wave+.045*Math.sin(6*a+v*3)];
 };
 chest.panel(56,24,(u,v)=>wrap(u*2*PI,v),cloth,{loop:true});
 for(const v of [0,.049])chest.cord(Array.from({length:65},(_,i)=>wrap(i*PI/32,v,1).slice(0,3)),v?.85:1.9,v?0xf8a331:pleat);
 // The folded strip has a continuous bridge over the clavicle.
 const strip=(u,v,sign)=>{
   const y=mix(181+u*5,origin-10,v),[w,d,z]=interpolate(p.torso,y);
   const x=mix(.74,.2,v)+(u-.5)*mix(.5,.72,v);
   const a=Math.asin(x),ridge=Math.cos(u*PI*6+v*1.4);
   return [(w+10)*x,y,z+sign*(d+11+ridge*2.1)*Math.cos(a),.93+.09*ridge];
 };
 for(const side of [1,-1]){
   chest.panel(14,17,(u,v)=>strip(u,v,side),0xf07a15,{flip:side<0});
   for(const u of [0,1])chest.cord(Array.from({length:18},(_,i)=>strip(u,i/17,side).slice(0,3)),1.3,0xcd590c);
 }
 chest.panel(14,8,(u,v)=>{
   const [x,y,z]=strip(u,0,1);
   return [x+8*Math.sin(v*PI),y-6*Math.sin(v*PI),z*Math.cos(v*PI)];
 },0xf07a15,{flip:true});
 b.finish();

 const h=modelPart(hem,mats),skirt=detail(h,p,p.hip);
 // Pleated under-robe and overlapping flap share a profile, including
 // the stitched bottom edge, so both fold over the knees together.
 function drape(a,v,flap=false){
   const y=mix(350,flap?610:617,v)+v*v*3*Math.sin(5*a);
   const [w,d,z]=interpolate(p.seat,y);
   const ridge=Math.cos(19*a-2*v)+.6*Math.cos(8*a+v);
   const fold=(1.6+v)*ridge+(flap?5.3:0);
   return [(w+fold)*Math.sin(a),y,z+(d+fold)*Math.cos(a),.94+.077*ridge];
 }
 skirt.panel(72,13,(u,v)=>drape(2*PI*u,v),p.lower,{loop:true});
 skirt.panel(16,13,(u,v)=>drape(-.66+u*.97+.11*v,v,true),0xe57112);
 for(const v of [.961,.99]){
   skirt.cord(Array.from({length:73},(_,i)=>drape(PI*i/36,v).slice(0,3)),v>.98?1.45:.85,pleat);
 }
 skirt.cord(Array.from({length:19},(_,i)=>drape(.31+.11*i/18,i/18,true).slice(0,3)),1.4,0xf29729);

 const belt=modelPart(r.pelvis,mats),tie=detail(belt,p,p.hip);
 loft(belt,p,[[337,55,42],[340,59,45],[349,63,48],[356,64,49],[359,65,49]],p.hip,sash,{steps:28,fold:.017});
 loft(belt,p,[[352,64,49],[355,65,50]],p.hip,0xcc670e,{steps:26});
 tie.bead(12,348,52,17,9,7,0xf9ad33,0,.13);
 for(const side of [-1,1]){
   skirt.panel(8,10,(u,v)=>{
     const y=352+(side>0?73:96)*v+4*u;
     const x=11+side*(6+6*v)+(u-.5)*17;
     const [w,d,z]=interpolate(p.seat,y);
     return [x,y,z+(d+13+1.5*Math.sin(u*PI*3+v*3))*Math.sqrt(1-(x/w)**2),.96+.1*Math.cos(3*PI*u)];
   },sash);
 }
 belt.finish();h.finish();
}
export function noviceSleeve(r,l,mats){
 const p=r.p;
 for(const upper of [true,false]){
  const b=modelPart(upper?l.upper:l.elbow,mats);
  // End the skin inside the covered sleeve. Close the shoulder tips so
  // the patient's downward view cannot see into either arm.
  const shoulder=l.side>0?[[220,1,1]]:[[182,0,0],[183,3,5],[186,13,14],[192,19,20]];
  const rows=upper?[...shoulder,...p.arm.filter(([y])=>y>shoulder.at(-1)[0]&&y<=p.elbow)]:p.arm.filter(([y])=>y>=p.elbow);
  loft(b,p,rows,upper?p.shoulder:p.elbow,p.skin,{steps:18,shape(pt){pt.x-=l.side*Math.max(0,202-pt.y)*.55;}});
  // The left shoulder is covered by fabric which hangs lower and wider
  // than the upper arm. It travels with the arm and never binds the elbow.
  if(upper&&l.side>0){
   const shape=(pt,u,v)=>{
     pt.x-=Math.max(0,202-pt.y)*.58;
     pt.z+=v*2*Math.sin(u*9+pt.y*.051);
     pt.y+=Math.max(0,pt.y-216)*(.064*u+.045*Math.sin(u*8));
   };
   loft(b,p,[[175,0,0],[176,5,7],[179,15,18],[186,23,24],[201,28,28],[220,31,31],[237,32,32],[255,34,33],[269,36,34],[276,37,34],[277,34,31]],202,0xe86e0e,{steps:20,fold:.035,shape});
   loft(b,p,[[267,37,35],[271,38,36]],202,0xb9530b,{steps:20,shape});
  }
  b.finish();
 }
}
export function noviceLeg(r,l,mats){
 const p=r.p;
 for(const upper of [true,false]){
  const b=modelPart(upper?l.thigh:l.knee,mats);
  const rows=p.leg.filter(([y])=>upper?y<=p.knee:y>=p.knee);
  loft(b,p,rows,upper?p.hip:p.knee,upper?0xc15b12:p.skin,{steps:20});b.finish();
 }
 const foot=modelPart(l.ankle,mats),ankle=(p.sole-p.ankle)*p.unit,y=-ankle+.033;
 foot.ball(0,y,-.006,.038,.033,.054,p.skin);
 foot.ball(0,-.009,.004,.032,.043,.039,p.skin);
 foot.ball(0,y+.003,.037,.034,.026,.060,p.skin,0,0,.20);
 foot.ball(0,y-.009,.052,.042,.024,.065,p.skin,0,0,-.10);
 for(let i=0;i<5;i++){
  const x=l.side*(i-2)*.015,front=.116-i*.006;
  foot.ball(x,y-.017,front,.0105,.016,.022-i*.0017,p.skin);
  foot.ball(x,y-.004,front+.008,.0068,.0025,.008,0xe0b99b);
 }
 foot.finish();
}


// Bring the fingers together before the bow, lifting the palms as the
// head dips. Inward palms stay aligned while the chest turns in motion.
export function poseNovicePrayer(r,weight,progress){
 const bow=weight*Math.sin(PI*progress);
 r.neck.rotation.x+=.105*bow;
 r.head.rotation.x+=.16*bow;
 for(const l of r.limbs){
   const s=l.side;
   reachFromChest(r,l,s*.023,-.151+.047*bow,.199,[0,1,.035],[-s,0,0],weight,.034);
 }
}
