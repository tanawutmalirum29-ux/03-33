import {loft,modelPart,patch} from "./geometry.js";

// Cut the front and back trim against the same sections as the jacket.
// All widths and offsets are in pattern units, converted once by patch().
export function jacket(r,mats){
 const {p,spine}=r,b=modelPart(spine,mats),k=p.unit;
 function depth(x,y,side){
  const rows=p.torso;
  let i=1;
  while(i<rows.length-1&&rows[i][0]<y)i++;
  const a=rows[i-1],c=rows[i],t=(y-a[0])/(c[0]-a[0]);
  const w=a[1]+(c[1]-a[1])*t,d=a[2]+(c[2]-a[2])*t;
  return (a[3]||0)*(1-t)+(c[3]||0)*t+side*d*Math.sqrt(Math.max(0,1-(x/w)**2));
 }
 function at(x,y,lift=2,side=1){
  return [x*k,(p.waist-y)*k,(depth(x,y,side)+side*lift)*k];
 }
 // Each row is [height, left edge, right edge]. Reverse winding at the back.
 function panel(rows,color,lift=1.5,side=1,cols=4){
  patch(b,p,p.waist,(u,v)=>{
   const f=v*(rows.length-1),i=Math.min(Math.floor(f),rows.length-2);
   const [y,x0,x1]=rows[i].map((q,j)=>q+(rows[i+1][j]-q)*(f-i));
   const x=x0+(x1-x0)*(side===1?u:1-u);
   return [x,y,depth(x,y,side)+side*lift];
  },color,cols,rows.length-1,side*1.6);
 }
 function pair(rows,color,lift,side,cols){
  panel(rows,color,lift,side,cols);
  panel(rows.map(([y,a,c])=>[y,-c,-a]),color,lift,side,cols);
 }
 function band(y,end,color,lift=1.5,width=54){
  for(const s of [-1,1])panel([[y,-width,width],[end,-width,width]],color,lift,s,14);
 }
 return {b,at,panel,pair,band};
}

export function cuffs(r,mats,color,trim){
 const {p}=r;
 for(const l of r.limbs){
  const b=modelPart(l.elbow,mats);
  loft(b,p,[[364,13.4,14.4],[367,14,15],[382,12.5,13.5],[385,11.6,13]],p.elbow,color,{steps:10,cap:true});
  loft(b,p,[[367,14.3,15.3],[370,14.2,15.2]],p.elbow,trim,{steps:10});
  b.finish();
 }
}
