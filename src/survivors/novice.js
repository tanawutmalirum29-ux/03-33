// Original saffron robe model, tailored to the same articulated human rig.
// +X is the wearer's left shoulder; right shoulder and both feet are bare.
import * as T from "three";
import { modelPart, loft } from "./geometry.js";
const PI=Math.PI, cloth=0xe3650e, pleat=0xb84d0a, sash=0xf09c1b;
const mix=(a,b,t)=>a+(b-a)*t;
function interpolate(rows,y){
 let i=1;while(i<rows.length-1&&y>rows[i][0])i++;
 const a=rows[i-1],b=rows[i],t=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
 return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3]||0,b[3]||0,t)];
}
function fabric(part,rows,bands,samples,point,color,back=false){
 const positions=[],uv=[],tints=[],index=[],base=new T.Color(color).convertLinearToSRGB();
 for(let j=0;j<=bands;j++)for(let i=0;i<=samples;i++){
  const u=i/samples,v=j/bands,{xyz,shade=1}=point(u,v,rows);
  positions.push(...xyz);uv.push(u,v);
  tints.push(base.r*shade,base.g*shade,base.b*shade);
  if(i&&j){const k=j*(samples+1)+i;index.push(k-samples-2,k-samples-1,k,k-samples-2,k,k-1);}
 }
 // Negative winding variant can be used on single-sided plain materials.
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 geometry.setAttribute("tint",new T.Float32BufferAttribute(tints.map(x=>Math.min(1,x)),3));
 geometry.setIndex(back?index.map((v,i)=>i%3===1?index[i+1]:i%3===2?index[i-1]:v):index);
 geometry.computeVertexNormals();part.part(geometry,0,0,0,color);
}
export function noviceDress(r,mats){
 const {p,spine,hem}=r,k=p.unit,origin=p.waist,b=modelPart(spine,mats);
 // A real skin torso sits beneath the wrap, with neck continuous to the
 // sculpted bald head. Diagonal wrap starts at left clavicle and folds
 // beneath the bare right shoulder.
 loft(b,p,p.torso.filter(r=>r[0]<=origin+4),origin,p.skin,{steps:26,cap:true});
 loft(b,p,[[p.chin-14,20,21,-2],[p.chin+3,20,21],[p.neck+6,24,25],[p.neck+23,31,28]],origin,p.skin,{steps:20});
 const drape=(u,v)=>{
   const a=(u*2-1)*PI,side=Math.sin(a),front=Math.cos(a);
   const top=202+54*(1-side)*.5+5*Math.sin(a*2);
   const y=mix(top,origin+17,v),[w,d,z]=interpolate(p.torso,y);
   const fold=2.6*Math.sin(a*9+v*10)+1.9*Math.sin(a*4-v*8);
   return {xyz:[(w+5.5+fold)*k*side,(origin-y)*k,(z+(d+5.5+fold)*front)*k],shade:.91+.12*Math.sin(a*9+v*10)+.05*Math.cos(a*4-v*8)};
 };
 fabric(b,p.torso,25,64,drape,cloth,true);
 // Top hem follows the exact diagonal wrap without gaps.
 b.tube(Array.from({length:49},(_,i)=>drape(i/48,0).xyz),.0032,.0032,pleat);
 // Separate over-shoulder folded silk strip, following front and back
 // torso surfaces and meeting the sash. It is deliberately broad.
 for(const side of [1,-1]){
  fabric(b,p.torso,22,12,(u,v)=>{
    const y=mix(195,origin+8,v),[w,d,z]=interpolate(p.torso,y);
    const center=mix(.65,.17,v),width=mix(.27,.36,v),a=Math.asin(T.MathUtils.clamp(center+(u-.5)*width*2,-.95,.95));
    const fold=1.8*Math.sin(u*PI*5+v*4);
    return {xyz:[(w+3)*Math.sin(a)*k,(origin-y)*k,(z+side*(d+5+fold)*Math.cos(a))*k],shade:.95+.1*Math.sin(u*PI*5+v*4)};
  },0xf07816,side===1);
 }
 b.finish();
 const h=modelPart(hem,mats);
 // Calf-length wrap, asymmetric layered hem and finely shaded pleats.
 loft(h,p,p.seat,p.hip,p.lower,{steps:36,fold:.028,cap:false,shape(pt,u,v,side){
   const fan=Math.sin(u*18+pt.y*.018)*2.4+Math.sin(u*7-pt.y*.014)*1.5;
   pt.x+=Math.sign(pt.x)*fan;pt.z+=v*fan;
   if(pt.y>592)pt.y+=2*Math.sin(u*6+side);
 }});
 // Overlapping front panel: broad draping fold with gently irregular hem.
 fabric(h,p.seat,22,17,(u,v)=>{
   const y=mix(p.seat[0][0]+8,608,v),[w,d,z]=interpolate(p.seat,y);
   const a=mix(-.67,.28,u),fold=2+2.1*Math.sin(u*PI*6-v*3);
   return {xyz:[Math.sin(a)*(w+3+fold)*k,(p.hip-y)*k,(z+Math.cos(a)*(d+3+fold))*k],shade:.91+.12*Math.sin(u*PI*6-v*3)};
 },0xdd6511,true);
 h.finish();
 // Separate waist sash, woven flat knot and folded hanging end. The
 // pelvis follows gait, so the tie is stable rather than glued to legs.
 const belt=modelPart(r.pelvis,mats),y=(p.hip-origin)*k;
 loft(belt,p,[[origin-4,57,42],[origin+7,60,44],[origin+13,62,45]],p.hip,sash,{steps:28,fold:.022});
 belt.ball(.014,y-.01,.117,.040,.022,.018,0xf2a230);
 fabric(belt,p.seat,12,12,(u,v)=>{
   const sheet=mix(origin+9,origin+95,v),[,d,z]=interpolate(p.seat,sheet);
   return {xyz:[.014+(u-.5)*mix(.10,.13,v),(p.hip-sheet)*k,(z+d+11)*k+.009*Math.sin(v*9)+.004*Math.sin(u*PI*4)],shade:.92+.13*Math.sin(u*PI*4)};
 },sash,true);
 belt.finish();
}
export function noviceSleeve(r,l,mats){
 const p=r.p;
 for(const upper of [true,false]){
  const b=modelPart(upper?l.upper:l.elbow,mats);
  const rows=p.arm.filter(([y])=>upper?y<=p.elbow:y>=p.elbow);
  loft(b,p,rows,upper?p.shoulder:p.elbow,p.skin,{steps:20});
  // The left shoulder is covered by fabric which hangs lower and wider
  // than the upper arm. It travels with the arm and never binds the elbow.
  if(upper&&l.side>0){
   loft(b,p,[[p.shoulder-15,5,7],[p.shoulder-4,21,24],[p.shoulder+7,29,29],[p.shoulder+27,33,32],[p.shoulder+51,36,34],[p.elbow-12,40,34]],p.shoulder,cloth,{steps:27,fold:.035,shape(pt,u,v){pt.x+=5+3*Math.sin(u*9+pt.y*.06);pt.z+=v*2;}});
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
 foot.ball(0,y-.009,.052,.042,.024,.065,p.skin,0,0,-.10);
 for(let i=0;i<5;i++){
  const x=l.side*(i-2)*.015,front=.116-i*.006;
  foot.ball(x,y-.017,front,.0105,.016,.022-i*.0017,p.skin);
  foot.ball(x,y-.004,front+.008,.0068,.0025,.008,0xe0b99b);
 }
 foot.finish();
}


// Two-bone anatomical prayer pose. The wrists meet in front of the chest;
// elbow poles point down and outward, palms face inward, fingers point up.
export function poseNovicePrayer(r,weight){
 if(weight<=.001)return;
 const {p}=r;
 for(const l of r.limbs){
   const s=l.side,inv=l.shoulder.quaternion.clone().invert();
   const target=new T.Vector3(s*.023,(p.waist-p.shoulder)*p.unit-.122,.190)
     .sub(l.shoulder.position).applyQuaternion(inv).sub(l.upper.position);
   const length=T.MathUtils.clamp(target.length(),Math.abs(p.upperArm-p.foreArm)+.001,p.upperArm+p.foreArm-.001);
   const d=target.normalize(),pole=new T.Vector3(s,-.78,.12).applyQuaternion(inv);
   pole.addScaledVector(d,-pole.dot(d)).normalize();
   const along=(p.upperArm**2-p.foreArm**2+length**2)/(2*length);
   const elbow=d.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,p.upperArm**2-along**2)));
   const first=elbow.clone().normalize(),second=d.clone().multiplyScalar(length).sub(elbow).normalize();
   const x=new T.Vector3().crossVectors(first,second).normalize().negate(),y=first.clone().negate(),z=new T.Vector3().crossVectors(x,y).normalize();
   const upper=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
   const angle=-Math.acos(T.MathUtils.clamp(first.dot(second),-1,1));
   const hinge=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.max(-2.05,angle));
   const palmZ=new T.Vector3(-s,0,0),palmY=new T.Vector3(0,-1,0),palmX=new T.Vector3().crossVectors(palmY,palmZ);
   const palm=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(palmX,palmY,palmZ));
   const wrist=l.shoulder.quaternion.clone().multiply(upper).multiply(hinge).invert().multiply(palm);
   l.upper.quaternion.slerp(upper,weight);l.elbow.quaternion.slerp(hinge,weight);l.wrist.quaternion.slerp(wrist,weight);
   l.fingers.rotation.x*=1-weight*.92;l.thumb.rotation.z*=1-weight*.7;
 }
}
