import { uv } from "./layout.js";
import * as T from "three";
import { modelPart, loft, patch, pivot } from "./geometry.js";

const clamp=T.MathUtils.clamp;
const sides=[-1,1];

// Use the actual cross section at the stitch height for the rolled lapels,
// piping, raised flaps, plackets and the satchel strap.
function tailoring(b,p,origin){
  const k=p.unit,rows=p.torso;
  function depth(x,y){
    let i=1;
    while(i<rows.length-1&&rows[i][0]<y)i++;
    const a=rows[i-1],c=rows[i],t=clamp((y-a[0])/(c[0]-a[0]),0,1);
    const dim=j=>T.MathUtils.lerp(a[j]||0,c[j]||0,t);
    return dim(3)+dim(2)*Math.sqrt(Math.max(0,1-(x/dim(1))**2));
  }
  function seam(path,tone,width,raise){
    b.tube(path.map(([x,y])=>[x*k,(origin-y)*k,(depth(x,y)+raise)*k]),width,width*.83,tone);
  }
  function flap(x,y,w,h,raise,skew=0,taper=1){
    patch(b,p,origin,(u,v)=>{
      const point=y<190?Math.pow(v,2.8):0;
      const px=x+w*.5+(u-.5)*w*(1+(taper-1)*v-.38*point)+skew*v+Math.sign(x+w*.5)*w*.19*point;
      const py=y+h*v+(y<190?h*(u-.5)*Math.sign(px)*v*.34:0);
      return [px,py,depth(px,py)+1+raise*(.3+v*.7)];
    },p.shirt,8,5,raise+1);
  }
  if(p.job==="blind"){
    for(const s of sides){
      flap(s<0?-76:32,146,44,32,7,s*5);
      flap(s<0?-52:24,176,28,78,5,-s*11,.12);
      seam([[s*32,151],[s*22,198],[s*17,258],[s*21,367]],0x39251e,.003,2);
      for(const y of [250,310,369])seam([[s*46,y-2],[s*37,y],[s*32,y+3],[s*31,y+7],[s*38,y+3]],0x8f6e4d,.0026,3);
    }
    // The stitched strap follows the diagonal of the torso, including depth.
    patch(b,p,origin,(u,v)=>{
      const x=-59+13*u+122*v,y=169+201*v;
      return [x,y,depth(x,y)+5];
    },0x432820,3,18,4);
  }else if(p.job==="runner"){
    seam([[-28,181],[-19,192],[0,198],[19,192],[28,181]],0x372b29,.005,1);
    for(const s of sides)seam([[s*30,188],[s*43,198],[s*49,211],[s*54,229]],0xe1c39a,.002,1);
    for(const x of [-31,31])for(const y of [263,305])b.ball(x*k,(origin-y)*k,(depth(x,y)+5)*k,.0033,.0033,.0033,0x8c8078);
  }else if(p.job==="guard"){
    for(const s of sides){
      flap(s<0?-49:17,174,32,32,5,0,.93);
      flap(s<0?-80:27,242,53,21,4,0,.87);
      seam([[s*25,262],[s*28,291],[s*40,304],[s*66,303],[s*73,290],[s*76,264]],0x364052,.002,1.4);
    }
    for(const y of [220,260,303,349])b.ball(0,(origin-y)*k,(depth(0,y)+2)*k,.008,.008,.004,0x553523);
  }else{
    for(const s of sides){
      flap(s<0?-34:9,164,25,26,4,0,.89);
      seam([[s*45,213],[s*47,233],[s*47,251],[s*45,280]],0x8fa6ae,.004,2);
    }
    flap(12,221,33,32,3);
    seam([[-45,211],[-25,208],[0,207],[25,208],[45,211]],0x91aab5,.005,2);
  }
}

export function dress(r,mats){
  const {p,job,spine,pelvis,hem}=r, k=p.unit;
  const b=modelPart(spine,mats), origin=p.waist;
  loft(b,p,p.torso,origin,p.shirt,{steps:26,fold:.019,cap:true,map:(pt,u,v,sign)=>uv(sign>0?p.atlas.shirt:p.atlas.back,sign*pt.x,pt.y),shape(pt,u,v,sign){
    // Cloth bunches immediately above the waistband.
    if(pt.y>origin-40)pt.z+=v*2*Math.sin(pt.y*.35+u*4);
    if(job==="runner"||job==="medic"){
      pt.z+=Math.max(0,v)*2.6*Math.exp(-(((pt.y-242)/22)**2+((Math.abs(pt.x)-23)/14)**2));
    }
    if(job==="blind"&&sign===1&&pt.y<156){
      pt.y+=Math.max(0,1-Math.abs(u)*1.5)*(156-pt.y);
    }
  }});
  // Neck joins the base of the skull behind the jaw.
  const neckR=job==="guard"?28:job==="blind"?26:19;
  loft(b,p,[[p.chin-25,neckR,neckR,-3],[p.chin-10,neckR,neckR,-2],
    [p.chin+4,neckR*.95,neckR],[p.neck+6,neckR*1.12,neckR*1.12],
    [p.neck+23,neckR*1.45,neckR*1.24]],origin,p.skin,{
    steps:14
  });
  if(job==="guard"&&!p.archiveOwner){
    for(const s of sides){
      b.box(s*.188,(origin-185)*k,.003,.127,.013,.053,0x39432a,0,-s*.34);
      b.box(s*.219,(origin-192)*k,.004,.012,.015,.054,0xb9a16b,0,-s*.34);
      b.ball(s*.14,(origin-175)*k,0,.011,.005,.011,0xcba458);
    }
    // The pass stands proud of the uniform pocket.
    patch(b,p,origin,(u,v)=>[20+29*u,247+45*v,57-9*u+3*v],0xd9c6b3);
  }
  if(job==="runner"){
    patch(b,p,origin,(u,v)=>[-34+68*u,260+49*v,41-6*v-7*(2*u-1)**2],0xe4cbbb);
  }
  if(p.archiveMother||p.archiveOwner){
    const y=(origin-p.shoulder)*k;
    for(const s of sides)b.tube([[s*.06,y+.064,.044],[s*.092,y+.022,.073],[s*.05,y-.014,.096],[0,y+.013,.09]],.005,.003,0x483f36);
    for(let i=0;i<4;i++)b.ball(0,y-.04-i*.061,.11,.005,.005,.005,0x9c8867);
  }
  if(!p.archiveMother&&!p.archiveOwner)tailoring(b,p,origin);
  b.finish();
  const skirt=modelPart(hem||pelvis,mats);
  loft(skirt,p,p.seat,p.hip,job==="blind"?p.shirt:p.lower,{
    steps:job==="blind"?27:hem?24:18,open:job==="blind",cap:!hem,
    map(pt,u,v,sign){
      return uv(sign>0?p.atlas.seat:p.atlas.rear,sign*pt.x,pt.y);
    },fold:hem?.018:.012,shape(pt,u,v,sign){
      if(job==="blind"&&sign===1){
        // Two separate fronts below the last fastener; an inner trouser
        // seat fills the opening. Both edges move with the nearest thigh.
        const split=24+.067*(pt.y-409), side=u<0?-1:1;
        pt.x+=side*Math.max(0,1-Math.abs(u)*1.16)*split;
      }
      if(job==="medic")pt.y+=4*v*v*clamp((pt.y-464)/42,0,1);
    }
  });
  if(job==="medic"&&!p.archiveMother){
    // Separate apron layer, bound to the same hem weights.
    patch(skirt,p,p.hip,(u,v)=>{
      const y=374+v*95,x=(2*u-1)*(64+v*13);
      return [x,y,51*Math.sqrt(1-(x/(75+v*12))**2)+2];
    },0xe4dfd6,20,7,2,p.atlas.seat);
  }
  skirt.finish();
  if(job==="blind"){
    const seat=modelPart(pelvis,mats);
    loft(seat,p,[[392,79,54],[405,81,57],[426,85,59],[448,85,58],[469,57,46],[477,14,33]],p.hip,p.lower,{
      steps:14,cap:true
    });
    seat.finish();
  }
}

// Each side of a hinge uses exactly the same ring at the seam. The
// deformation pass rotates both rings into the joint's bisecting plane.
export function leg(r,l,mats){
  const {p,job}=r, {side:s}=l;
  for(const upper of [true,false]){
    const b=modelPart(upper?l.thigh:l.knee,mats);
    const rows=p.leg.filter(([y])=>upper?y<=p.knee:y>=p.knee);
    if(upper){
      const [y,w,d]=rows[0];
      rows.unshift([y-20,1,1],[y-16,w*.63,d*.65],[y-8,w*.87,d*.90]);
    }
    loft(b,p,rows,upper?p.hip:p.knee,job==="medic"?p.skin:p.lower,{
      steps:18,fold:job==="medic"?.006:.031,
      map:(pt,u,v,sign)=>uv(sign>0?p.atlas.leg:p.atlas.calf,u,Math.max(p.hip,pt.y))
    });
    if(upper&&(job==="runner"||job==="guard")){
      const runner=job==="runner",x=(runner?33:44)*p.unit;
      const y=(p.hip-(runner?477:503))*p.unit;
      const height=runner?63:68;
      const pocket=[[0,.85],[2,1],[12,1.07],[15,.94],[height-6,.91],[height,.72]]
        .map(([t,scale])=>[p.hip-y/p.unit-height*.5+t,5*scale,24*scale]);
      loft(b,p,pocket,p.hip,p.lower,{steps:8,shape(pt){pt.x+=s*(x/p.unit-1);},
        map:(pt,u,v)=>uv(p.atlas.leg,v,pt.y)});
      b.tube([[s*(x+.008),y+.039,-.055],[s*(x+.012),y+.032,0],[s*(x+.008),y+.039,.055]],.0021,.0019,0x4b4651);
    }
    b.finish();
  }
  footwear(r,l,mats);
}

function footwear({job,p},l,mats){
  const b=modelPart(l.ankle,mats),s=l.side;
  const boot=job==="guard",runner=job==="runner",medic=job==="medic";
  const w=boot?30:medic?21:runner?23:32;
  const a=p.ankle,y=p.sole,k=p.unit,tip=.18/k,heel=.077/k;
  const dz=(tip-heel)*.5, depth=(tip+heel)*.5;
  const rows=[[a-13,w*.49,heel*.58,-2],[a-10,w*.75,heel*.82,-3],[a-6,w*.84,heel,-2],
    [a+3,w*.91,depth*.77,dz*.61],[y-17,w*.97,depth*.92,dz*.87],
    [y-12,w,depth,dz],[y-7,w,depth,dz],[y-2,w,depth,dz],[y,w*.93,depth*.96,dz],[y,.01,.01,dz]];
  loft(b,p,rows,a,p.shoe,{steps:18,cap:true,
    map:(pt,u,v,sign,i)=>uv(p.atlas.shoe,u,i/(rows.length-1)),
    shape(pt,u,v,sign,i){
      if(i===0)pt.y-=boot?5:0;
      if(i>=6)pt.y-=Math.max(0,v)**4*2;
    }});
  const sole=runner?0xe0c7a8:medic?0xdbd4c9:boot?0x191718:0x33251f;
  for(const side of sides){
    const x=side*w*k,h=(a-y+6)*k;
    b.tube([[x*.36,h,-.066],[x*.92,h,-.008],[x,h,.05],[x*.83,h,.119],[x*.3,h+.003,.17]],.003,.003,sole);
    if(runner){
      for(const z of [.021,.05])b.tube([[x*.98,h+.007,z+.025],[x*.94,h+.028,z],[x*.79,h+.044,z-.011]],.008,.006,0x352722);
    }
  }
  if(!medic)for(let i=0;i<4;i++){
    const z=.052+i*.013,h=.012-i*.009;
    b.tube([[-.024,h-.006,z],[0,h,z+.003],[.024,h-.005,z+.009]],.0025,.0024,boot?0x151418:0x3d291f);
  }
  b.finish();
}

export function sleeve({job,p},l,mats){
  const s=l.side;
  for(const upper of [true,false]){
    const b=modelPart(upper?l.upper:l.elbow,mats);
    const rows=p.arm.filter(([y])=>upper?y<=p.elbow:y>=p.elbow)
      .map(([y,w,d])=>[y,w,d]);
    loft(b,p,rows,upper?p.shoulder:p.elbow,upper||job==="blind"?p.shirt:p.skin,{
      steps:18,fold:.019,
      map:(pt,u,v,sign)=>uv(sign>0?p.atlas.arm:p.atlas.sleeve,u,pt.y),
      shape(pt){pt.x-=s*Math.max(0,p.shoulder-pt.y)*.35;}
    });
    b.finish();
  }
}

// Shaped leather gussets with a mapped face and clasp. These pieces hang
// from a common belt pivot, independent of forward spine flexion.
function pouch(b,p,x,y,z,w,h,d,angle,color){
  const offset=(dx,dy,dz)=>[x+Math.cos(angle)*dx+Math.sin(angle)*dz,y+dy,z+Math.cos(angle)*dz-Math.sin(angle)*dx];
  const rows=[[-.50,.02],[-.50,.74],[-.47,.94],[-.40,1],[-.22,1.02],[-.1,1.06],
    [-.07,1.01],[.35,1],[.45,.95],[.49,.79],[.5,.01]].map(([t,r])=>[y+h*t,w*.5*r,d*.5*r]);
  loft(b,p,rows,p.hip,color,{steps:12,shape(pt,u,v,sign,i){
    const round=t=>Math.sign(t)*Math.abs(t)**.48;
    const dx=round(u)*rows[i][1], dz=round(v)*rows[i][2],dy=pt.y-y;
    [pt.x,pt.y,pt.z]=offset(dx,dy,dz);
  },map:(pt,u,v,sign,i)=>uv(p.atlas.bag,Math.sign(u)*Math.abs(u)**.48,2*(rows[i][0]-y)/h)});
  const path=[[-.49,.32],[-.48,-.38],[-.4,-.45],[.4,-.45],[.48,-.38],[.49,.32],[.42,.43],[-.42,.43],[-.49,.32]];
  b.tube(path.map(([u,v])=>{
    const [a,c,e]=offset(u*w,v*h,d*.39);
    return [a*p.unit,(p.hip-c)*p.unit,e*p.unit];
  }),.0026,.0024,color);
}
export function equipment(r,mats){
  const {job,p,harness,gear}=r, k=p.unit;
  const b=modelPart(harness,mats);
  if((job==="runner"||job==="guard"||job==="medic")&&!p.archiveOwner&&!p.archiveMother){
    const runner=job==="runner",guard=job==="guard";
    const y=runner?354:guard?388:315,w=runner?65:guard?91:62,d=runner?43:guard?57:44;
    loft(b,p,[[y-13,w-4,d-4],[y-12,w,d],[y+11,w+1,d+1],[y+13,w-3,d-3]],p.hip,0x302923,{
      steps:19,shape(pt,u,v,sign){
        const slope=(guard?3:8)*u;
        pt.y-=slope;
      },map:(pt,u,v,sign,i)=>uv(p.atlas.belt,u,i/1.5-1)
    });
    b.box(0,(p.hip-y)*k,(d+1)*k,.062,.036,.009,guard?0x4b4035:runner?0x332c26:0x967d65);
    b.box(0,(p.hip-y)*k,(d+3)*k,.047,.023,.006,guard?0x231f1c:runner?0x221e1b:0xb59c81);
  }
  if(job==="runner"){
    pouch(b,p,-46,371,34,46,46,24,-.61,0x4a3b32);
    b.tube([[-.18,.134,.084],[-.212,-.011,.102]],.014,.019,0x1b1919);
    b.ball(-.212,-.011,.102,.017,.006,.017,0xc3bfb6,0,0,-.22);
    b.part(new T.TorusGeometry(.014,.0026,5,12).scale(1,2,1),.111,.012,.104,0xb0a08e);
  }else if(job==="medic"&&!p.archiveMother){
    for(const s of sides){
      pouch(b,p,s*51,s>0?336:346,37,50,56,29,s*.73,0xb59e85);
      b.tube([[s*.12,.051,.12],[s*.13,-.027,.12]],.017,.018,0xd7c8af);
    }
    b.part(new T.TorusGeometry(.011,.0024,5,13).scale(1,2.4,1),.153,-.103,.09,0x473c39);
  }else if(job==="blind"){
    pouch(b,p,93,396,31,81,102,41,1.02,0x432b21);
    b.tube([[.112,.198,.112],[.13,.144,.124],[.167,.108,.111]],.014,.016,0x53362a);
    b.box(.229,.053,.095,.014,.031,.018,0xb59362,1.1);
    const cane=r.cane=pivot(gear,"cane"),c=modelPart(cane,mats);
    c.tube([[.035,-.064,0],[.044,.011,0],[.021,.037,0],[0,.026,0],[0,-.184,0]],.014,.013,0x2e211e);
    c.tube([[0,-.18,0],[0,-1.06,0]],.009,.008,0xece6dd);
    c.tube([[0,-1.05,0],[0,-1.087,0]],.011,.013,0xa52a24);
    c.ball(0,-1.087,0,.013,.013,.013,0xb82021);
    c.finish();
  }else if(job==="guard"&&!p.archiveOwner){
    pouch(b,p,-94,402,24,26,71,23,-.48,0x191819);
    pouch(b,p,80,389,30,28,60,23,.68,0x211e20);
    b.tube([[-.247,.121,.079],[-.247,.211,.079]],.005,.003,0x16151b);
    b.tube([[.242,.15,.062],[.249,-.006,.062]],.016,.019,0x1e1c1f);
    b.ring(-.129,.017,.124,.013,.003,0xc9b693);
    b.box(-.129,-.017,.124,.007,.05,.004,0xb39872);
    b.box(-.136,-.036,.124,.011,.011,.004,0xb39872);
  }
  b.finish();
}

export function workLight(r,mats){
  const lamp=r.lamp=pivot(r.root,"lamp",0,0,0,T.Group);
  const b=modelPart(lamp,mats);
  if(r.job==="runner")b.box(0,0,0,.043,.018,.005,0xfffbd9,0,0,0,"neon");
  else{
    b.box(0,0,-.008,.04,.034,.03,0x292625);
    b.ring(0,0,.007,.013,.003,0xaaa39d);
    b.ball(0,0,.009,.012,.012,.004,0xffefbb,0,0,0,"neon");
  }
  b.finish();
}
