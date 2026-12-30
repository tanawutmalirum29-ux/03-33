import { runnerBelt } from "./runner-gear.js";
import { runnerUniform, runnerSleeve, runnerLeg } from "./runner-uniform.js";
import { guardLeg } from "./guard-boots.js";
import { guardBelt } from "./guard-gear.js";
import { guardUniform, guardSleeve } from "./guard-uniform.js";
import { medicKit } from "./medic-gear.js";
import { medicDress, medicSleeve, loafers } from "./medic-uniform.js";
import { overcoat } from "./elder-coat.js";
import { satchel, whiteCane } from "./elder-gear.js";
import { uv } from "./layout.js";
import * as T from "three";
import { modelPart, loft, pivot } from "./geometry.js";

const clamp=T.MathUtils.clamp;
const sides=[-1,1];

export function dress(r,mats){
  const {p,job,spine,pelvis,hem}=r, k=p.unit;
  if(job==="runner")return runnerUniform(r,mats);
  if(job==="medic"&&!p.archiveMother)return medicDress(r,mats);
  if(job==="guard"&&!p.archiveOwner)return guardUniform(r,mats);
  if(job==="blind")return overcoat(r,mats);
  const b=modelPart(spine,mats), origin=p.waist;
  loft(b,p,p.torso,origin,p.shirt,{steps:26,fold:p.fittedJacket ? .004 : .019,cap:true,map:(pt,u,v,sign)=>uv(sign>0?p.atlas.shirt:p.atlas.back,sign*pt.x,pt.y),shape(pt,u,v,sign){
    // Cloth bunches immediately above the waistband.
    if(!p.fittedJacket&&job!=="journalist"&&pt.y>origin-40)pt.z+=v*2*Math.sin(pt.y*.35+u*4);
    if(job==="medic"){
      pt.z+=Math.max(0,v)*2.6*Math.exp(-(((pt.y-242)/22)**2+((Math.abs(pt.x)-23)/14)**2));
    }
  }});
  // Neck joins the base of the skull behind the jaw.
  const neckR=job==="guard"?28:19;
  loft(b,p,[[p.chin-19,neckR*.64,neckR*.7,6],[p.chin-7,neckR*.91,neckR*.91,2],
    [p.chin+4,neckR*.95,neckR],[p.neck+6,neckR*1.12,neckR*1.12],
    [p.neck+23,neckR*1.45,neckR*1.24]],origin,p.skin,{
    steps:14
  });
  if(p.archiveMother||p.archiveOwner){
    const y=(origin-p.shoulder)*k;
    for(const s of sides)b.tube([[s*.06,y+.064,.044],[s*.092,y+.022,.073],[s*.05,y-.014,.096],[0,y+.013,.09]],.005,.003,0x483f36);
    for(let i=0;i<4;i++)b.ball(0,y-.04-i*.061,.11,.005,.005,.005,0x9c8867);
  }
  b.finish();
  const skirt=modelPart(hem||pelvis,mats);
  loft(skirt,p,p.seat,p.hip,p.lower,{
    steps:hem?24:18,cap:!hem,
    map(pt,u,v,sign){
      return uv(sign>0?p.atlas.seat:p.atlas.rear,sign*pt.x,pt.y);
    },fold:hem?.018:.012,shape(pt,u,v,sign){
      if(job==="medic")pt.y+=4*v*v*clamp((pt.y-464)/42,0,1);
    }
  });
  skirt.finish();
}

// Each side of a hinge uses exactly the same ring at the seam. The
// deformation pass rotates both rings into the joint's bisecting plane.
export function leg(r,l,mats){
  const {p,job}=r, {side:s}=l;
  const tailored=job==="journalist"||job==="psychologist";
  if(job==="runner")return runnerLeg(p,l,mats);
  if(job==="guard"&&!p.archiveOwner)return guardLeg(p,l,mats);
  for(const upper of [true,false]){
    const b=modelPart(upper?l.thigh:l.knee,mats);
    const rows=p.leg.filter(([y])=>upper?y<=p.knee:y>=p.knee);
    if(upper){
      const [y,w,d]=rows[0];
      rows.unshift([y-20,1,1],[y-16,w*.63,d*.65],[y-8,w*.87,d*.90]);
    }
    loft(b,p,rows,upper?p.hip:p.knee,job==="medic"?p.skin:p.lower,{
      steps:tailored?14:job==="blind"||job==="medic"&&!p.archiveMother?12:18,fold:job==="medic"?.006:.031,
      shape(pt,u,v){
        if(tailored&&pt.y>552){
          pt.y+=Math.sin(pt.y*.073+3*u)*Math.min(2.5,(pt.y-552)*.12);
          pt.z+=Math.pow(Math.abs(v),16)*v*1.4;
        }
      },
      map:(pt,u,v,sign)=>uv(sign>0?p.atlas.leg:p.atlas.calf,u,Math.max(p.hip,pt.y))
    });
    if(!upper&&tailored){
      const trim=job==="journalist"?0x867357:0x69412d;
      loft(b,p,[[677,22,24],[679,22,24],[690,22,24],[692,21,23]],p.knee,trim,{steps:14,fold:.018});
    }
    if(upper&&job==="guard"){
      const x=44*p.unit;
      const y=(p.hip-503)*p.unit;
      const height=68;
      const pocket=[[0,.85],[2,1],[12,1.07],[15,.94],[height-6,.91],[height,.72]]
        .map(([t,scale])=>[p.hip-y/p.unit-height*.5+t,5*scale,24*scale]);
      loft(b,p,pocket,p.hip,p.lower,{steps:8,shape(pt){pt.x+=s*(x/p.unit-1);},
        map:(pt,u,v)=>uv(p.atlas.leg,v,pt.y)});
      b.tube([[s*(x+.008),y+.039,-.055],[s*(x+.012),y+.032,0],[s*(x+.008),y+.039,.055]],.0021,.0019,0x4b4651);
    }
    b.finish();
  }
  if(job==="medic"&&!p.archiveMother)loafers(p,l,mats);
  else footwear(r,l,mats);
}

function footwear({job,p},l,mats){
  const b=modelPart(l.ankle,mats),s=l.side;
  if(job==="journalist"||job==="psychologist"){
    const casual=job==="journalist",w=casual?23:21,a=p.ankle,y=p.sole;
    const vamp=[[a-15,15,17,-2],[a-11,19,22,-3],[a+2,w,28,1],
      [y-23,w,34,6],[y-17,w,43,13],[y-12,w,47,15],[y-7,w,48,15]];
    const sole=[[y-9,w,48,15],[y-7,w+1,49,15],[y-2,w+1,49,15],[y,w,48,15]];
    const shape=pt=>{pt.x+=s*(.048*pt.z-1);pt.y-=Math.max(0,pt.z-47)**2*.009;};
    loft(b,p,vamp,a,p.shoe,{steps:14,shape,cap:true});
    loft(b,p,sole,a,casual?0xb5a282:0x211b1b,{steps:14,shape,cap:true});
    for(let i=0;i<(casual?3:1);i++){
      const z=.07+i*.012,h=-.010-i*.006;
      b.tube([[-.034,h-.014,z],[0,h,z+.004],[.034,h-.014,z]],casual?.003:.008,casual?.003:.008,casual?0xcab695:0x503c2e);
    }
    b.finish();
    return;
  }
  const boot=job==="guard"||job==="engineer"||job==="roman"||job==="kairos"||job==="raven",medic=job==="medic";
  const w=p.fittedJacket?(boot?25:22):boot?30:medic?21:32;
  const a=p.ankle,y=p.sole,k=p.unit,tip=.18/k,heel=.077/k;
  const dz=(tip-heel)*.5, depth=(tip+heel)*.5;
  const rows=[[a-13,w*.49,heel*.58,-2],[a-10,w*.75,heel*.82,-3],[a-6,w*.84,heel,-2],
    [a+3,w*.91,depth*.77,dz*.61],[y-17,w*.97,depth*.92,dz*.87],
    [y-12,w,depth,dz],[y-7,w,depth,dz],[y-2,w,depth,dz],[y,w*.93,depth*.96,dz],[y,.01,.01,dz]];
  loft(b,p,rows,a,p.shoe,{steps:job==="blind"?12:18,cap:true,
    map:(pt,u,v,sign,i)=>uv(p.atlas.shoe,u,i/(rows.length-1)),
    shape(pt,u,v,sign,i){
      if(i===0)pt.y-=boot?5:0;
      if(i>=6)pt.y-=Math.max(0,v)**4*2;
    }});
  const sole=medic?0xdbd4c9:boot?0x191718:0x33251f;
  if(p.fittedJacket){
    loft(b,p,[[y-9,w+.6,depth+.5,dz],[y-7,w+1,depth+1,dz],[y-2,w+1,depth+1,dz],[y,w,depth,dz]],a,0x19181b,
      {steps:14,cap:true,shape(pt,u,v){pt.y-=Math.max(0,v)**4*2;}});
  }
  for(const side of sides){
    const x=side*w*k,h=(a-y+6)*k;
    b.tube([[x*.36,h,-.066],[x*.92,h,-.008],[x,h,.05],[x*.83,h,.119],[x*.3,h+.003,.17]],.003,.003,sole);
  }
  if(!medic)for(let i=0;i<4;i++){
    const z=.052+i*.013,h=.012-i*.009;
    b.tube([[-.024,h-.006,z],[0,h,z+.003],[.024,h-.005,z+.009]],.0025,.0024,boot?0x151418:0x3d291f);
  }
  b.finish();
}

export function sleeve({job,p},l,mats){
  if(job==="runner")return runnerSleeve(p,l,mats);
  if(job==="guard"&&!p.archiveOwner)return guardSleeve(p,l,mats);
  if(job==="medic"&&!p.archiveMother)return medicSleeve(p,l,mats);
  const s=l.side;
  for(const upper of [true,false]){
    const b=modelPart(upper?l.upper:l.elbow,mats);
    const rows=p.arm.filter(([y])=>upper?y<=p.elbow:y>=p.elbow)
      .map(([y,w,d])=>[y,w,d]);
    loft(b,p,rows,upper?p.shoulder:p.elbow,upper||job==="blind"||job==="magician"||job==="engineer"||job==="roman"||job==="kairos"||job==="raven"?p.shirt:p.skin,{
      steps:job==="blind"?12:18,fold:.019,
      map:(pt,u,v,sign)=>uv(sign>0?p.atlas.arm:p.atlas.sleeve,u,pt.y),
      shape(pt){pt.x-=s*Math.max(0,p.shoulder-pt.y)*.35;}
    });
    b.finish();
  }
}

export function equipment(r,mats){
  const {job,p,harness}=r;
  if(job==="runner")return runnerBelt(r,mats);
  if(job==="guard"&&!p.archiveOwner)return guardBelt(r,mats);
  if(job==="medic"&&!p.archiveMother)return medicKit(r,mats);
  const b=modelPart(harness,mats);
  if(job==="blind"){
    satchel(b,p);
    whiteCane(r,mats);
  }
  b.finish();
}

export function workLight(r,mats){
  const lamp=r.lamp=pivot(r.root,"lamp",0,0,0,T.Group);
  const b=modelPart(lamp,mats);
  if(r.job==="runner"){
    for(const x of [-5.6,0,5.6]){
      b.part(new T.CircleGeometry(.0067,10),x*r.p.unit,0,0,0xfffbd9,0,0,0,"neon");
    }
  }
  else{
    const front=r.job==="guard"&&!r.p.archiveOwner?.051:0;
    b.box(0,0,front-.008,.04,.034,.03,0x292625);
    b.ring(0,0,front+.007,.013,.003,0xaaa39d);
    b.ball(0,0,front+.009,.012,.012,.004,0xffefbb,0,0,0,"neon");
  }
  b.finish();
}
