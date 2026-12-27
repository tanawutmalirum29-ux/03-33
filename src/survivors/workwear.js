import * as T from "three";
import {modelPart,loft} from "./geometry.js";
import {cuffs,jacket} from "./jackets.js";

// A continuous shell and a turned rim. Only the front of the brim projects
// past the brow, so the back stays clear of the collar when looking up.
function hardHat(r,mats,foreman){
 const h=modelPart(r.head,mats),w=foreman ? .122 : .113,d=foreman ? .135 : .125;
 const shell=foreman?0xf2b536:0xdedac3,ridge=foreman?0xffca50:0x226762;
 const edge=foreman?0x975628:0x465d59;
 const rings=[[.304,.03],[.301,.36],[.288,.65],[.266,.85],[.234,.98],[.209,1],[.199,1]];
 const hat=(rows,color,peak=0)=>loft(h,{unit:1},rows.map(([y,s])=>[-y,w*s,d*s,-.015]),0,color,
  {steps:16,cap:true,shape(pt,u,v){const brim=Math.max(0,v)**5*peak;pt.z+=brim;pt.y+=brim*.18;}});
 hat(rings,shell);
 hat([[.208,1.02],[.196,1.03],[.192,1]],edge);
 hat([[.205,1.02],[.201,1.09],[.195,1.085]],shell,foreman ? .049 : .04);
 for(const s of [-1,1]){
  h.tube([[s*.031,.242,-.015-d*.89],[s*.032,.283,-.015-d*.61],[s*.031,.299,-.015],
   [s*.032,.287,-.015+d*.58],[s*.032,.246,-.015+d*.89]],.005,.004,ridge);
  h.box(s*w,.206,-.007,.014,.031,.052,edge);
  for(let i=-1;i<=1;i++)h.box(s*w*.973,.238,i*.019-.015,.006,.009,.013,edge);
  if(!foreman)h.tube([[s*.101,.198,.031],[s*.098,.154,.023],[s*.086,.121,.007]],.004,.003,edge);
 }
 h.box(0,.226,d-.015,.057,.029,.009,edge);
 h.box(0,.226,d-.009,.038,.009,.004,foreman?0xffda89:0x8dcaba);
 h.finish();
}

export function workJacket(r,mats){
 const {p}=r,foreman=r.job==="roman",ink=foreman?0x50372b:0x173e42;
 const tape=foreman?0xf1ce71:0xf0c349,silver=0xd0d4be;
 const {b,at,panel,pair,band}=jacket(r,mats);
 hardHat(r,mats,foreman);
 cuffs(r,mats,ink,foreman?tape:silver);
 const levels=[183,195,207,223,245,269,297,319,338,350];
 for(const side of [-1,1]){
  const widths=[37,50,55,54];
  panel(levels.slice(0,4).map((y,i)=>[y,-widths[i],widths[i]]),ink,1.3,side,14);
  const strap=(width,color,h)=>pair(levels.map((y,i)=>{
   const x=(foreman?38:35)-Math.abs(i-3)*.6;
   return [y,x-width,x+width];
  }),color,h,side,3);
  if(!foreman){
   strap(6,tape,3);
   strap(2.4,silver,4.2);
  }else if(side===1){
   strap(7,ink,3);
   strap(4.8,0x754331,4);
   pair([[226,29,46],[239,29,46]],0xa89876,5);
   pair([[229,31,44],[236,31,44]],ink,6);
  }else{
   // Crossed load straps are visible in the shoulder camera.
   for(const s of [-1,1]){
    panel(levels.map((y,i)=>{
     const x=s*[34,36,37,33,19,2,-16,-27,-34,-35][i];
     return [y,x-7,x+7];
    }),ink,3+s*.6,-1);
   }
   panel([[258,-10,10],[281,-10,10]],0x865036,5,-1);
  }
 }
 band(312,325,tape,3.5);band(315,321,silver,4.7);
 panel([[177,-19,19],[195,-14,14],[221,-1,1]],0x242c30,3);
 pair([[175,16,23],[184,9,31],[202,4,22],[221,1,2]],r.p.shirt,5);
 panel(levels.slice(3).map(y=>[y,-1.5,1.5]),ink,2);
 b.box(...at(0,232,4),.009,.022,.009,0xacaa94);
 for(const s of [-1,1]){
  const x=s*16;
  panel([[246,x-10,x+10],[269,x-10,x+10],[280,x-8,x+8]],foreman?0x78402d:0x1c5353,2.5);
  panel([[242,x-11,x+11],[251,x-11,x+11],[254,x-2,x+2]],ink,4);
  b.ball(...at(x,249,5),.004,.004,.003,0xbca378);
 }
 if(foreman){
  // A carpenter's pencil in the left pocket and a double rear waist stripe.
  b.box(...at(19,237,4),.009,.053,.007,0xe6ab56,0,-.1);
  for(const l of r.limbs){
   const sleeve=modelPart(l.upper,mats);
   const stripe=(y,end,rad,c)=>loft(sleeve,p,[[y,rad,rad+1],[end,rad-.5,rad+.5]],p.shoulder,c,{steps:13});
   stripe(237,254,25.5,ink);
   stripe(240,250,26,tape);
   stripe(243,247,26.3,silver);
   sleeve.finish();
  }
 }else{
  panel([[258,-24,-8],[269,-24,-8]],0xc8d1c6,4);
  panel([[260,-22,-12],[263,-22,-12]],ink,5);
  // Rear service patch with three terminals.
  panel([[231,-18,18],[254,-18,18]],ink,2,-1);
  for(let i=-1;i<=1;i++)b.box(...at(i*8,242,3,-1),.009,.012+.01*(i+1),.006,0x86b9af);
 }
 b.finish();
 const belt=modelPart(r.pelvis,mats);
 loft(belt,p,[[348,67,46],[350,68,47],[364,68,47],[366,66,46]],p.hip,ink,{steps:16,cap:true});
 const y=(p.hip-357)*p.unit;
 belt.box(0,y,47*p.unit,.060,.039,.014,0x9c9885);
 belt.box(0,y,47*p.unit+.008,.037,.021,.006,ink);
 for(const s of [-1,1]){
  const x=s*54*p.unit,z=27*p.unit,wide=foreman ? .082 : .067;
  belt.box(x,y-.044,z,wide,foreman ? .123 : .092,.058,ink,s*.58);
  belt.box(x+s*.017,y-.018,z+.025,wide+.004,.032,.018,foreman?0x895237:0x34605b,s*.58);
  belt.ball(x+s*.022,y-.02,z+.034,.005,.005,.005,0xb9aa84);
 }
 belt.finish();
 for(const l of r.limbs){
  const knee=modelPart(l.knee,mats);
  const pad=foreman?0x393936:0x253436;
  knee.ball(0,-.026,.069,.055,.072,.020,pad);
  for(const y of [-.044,-.022,0])knee.box(0,y,.087,.057,.006,.005,foreman?0x655947:0x465956);
  knee.finish();
 }
}
