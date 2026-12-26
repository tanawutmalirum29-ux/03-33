import { detail } from "./elder-mesh.js";
import { modelPart, loft } from "./geometry.js";
import { uv } from "./layout.js";
import { bib } from "./runner-paint.js";
import { trainers } from "./runner-shoes.js";

const {sin,cos,abs,PI,sqrt,exp}=Math;
const sides=[-1,1];
const trim=0x352d2b;
const bell=x=>exp(-x*x);

export function runnerUniform({spine,pelvis,p},mats){
  const b=modelPart(spine,mats),mesh=detail(b,p,p.waist);
  // Spread the neck into the clavicles. All three rings (skin, neck
  // binding and jersey) meet on the same scooped opening.
  const throat=(a,t=0)=>{
    const f=cos(a);
    return [(24+7*t)*sin(a),175+19*Math.max(0,f)**2+6*t+3*Math.min(0,f),
      -1+(25+5*t)*f];
  };
  const neck=[[137,15,13,-5],[153,18,17,-2],[164,17.6,17,0],[171,18.4,18,0]];
  mesh.panel(32,6,(u,v,j,i)=>{
    const a=2*PI*u;
    if(i>=4){
      const [x,y,z]=throat(a);
      const t=(i-3)/3;
      return [x*t+(1-t)*18.4*sin(a),171+(y-171)*t,z*t+(1-t)*18*cos(a),
        1-.13*t+.07*sin(3*a)*sin(t*PI)];
    }
    const [y,w,d,z]=neck[i];
    return [w*sin(a),y,z+d*cos(a),.73+.07*i];
  },p.skin,{loop:true});
  mesh.panel(32,4,(u,v,j,i)=>{
    const [x,y,z]=throat(2*PI*u,v);
    return [x,y-1.2*sin(PI*v),z+cos(2*PI*u)*sin(PI*v),[.72,1.16,.97,1.04,.65][i]];
  },trim,{loop:true});

  // Body panels unwrap by angle to keep the black side inserts visible
  // through the waist. Shift folds diagonally under the pinned bib.
  const rows=p.torso;
  for(const side of sides)mesh.panel(20,rows.length-1,(u,v,j,i)=>{
    const a=(u-.5)*PI,x=side*sin(a),f=side*cos(a),[y,w,d,z=0]=rows[i];
    const sample=uv(side>0?p.atlas.shirt:p.atlas.back,(u-.5)*132,y);
    if(i===0)return [...throat(a+(side<0?PI:0),1),.86,sample];
    const chest=Math.max(0,f)**2,roll=bell((y-326)/17);
    const crease=roll*(2.5*sin(i*2.2+3*x)+.97*cos(8*x+i));
    const slack=.78*sin(7*a+v*3)*f*sin(v*8)+crease;
    const lift=chest*Math.max(0,205-y)*.91+roll*(5*x+2*sin(x*6+i))-(y>352?3*x:0);
    const front=2.35*chest*bell((y-241)/18)*bell((abs(x)-.42)/.27);
    return [x*(w+slack),y+lift,z+f*(d+slack)+front,
      1+.046*slack-.16*bell((y-345)/6)-.11*(1-abs(f))**2,sample];
  },p.shirt);
  raceNumber(mesh,p);
  b.finish();
  const hips=modelPart(pelvis,mats);
  loft(hips,p,p.seat,p.hip,p.lower,{steps:18,cap:true,
    map:(pt,u,v,s)=>uv(s>0?p.atlas.seat:p.atlas.rear,s*pt.x,pt.y),
    shape(pt,u,v){pt.z-=v*4*bell(u/.18)*bell((pt.y-411)/15);}
  });
  hips.finish();
}

function raceNumber({panel,cord,bead},p){
  function pin(u,v){
    const x=2*u-1;
    return [34*x,260+49*v+.64*sin(x*4+2*v),42-7*sin(v*2.3)-7*x*x+1.1*v*sin(x*5)];
  }
  panel(12,6,(u,v)=>[...pin(u,v),.99+.034*cos(u*15+v),uv(bib,u,v)],0xead9bf);
  const edge=Array.from({length:9},(_,i)=>i/8);
  for(const t of [0,1]){
    cord(edge.map(u=>pin(u,t)),.53,0x52382c,4);
    cord(edge.map(v=>pin(t,v)),.54,0x503326,4);
  }
  for(const u of [.042,.958])for(const v of [.065,.935]){
    const [x,y,z]=pin(u,v);
    bead(x,y,z+.5,1.17,1.24,.8,0xbba995);
  }
}

export function runnerSleeve(p,l,mats){
  for(const upper of [true,false]){
    const b=modelPart(upper?l.upper:l.elbow,mats);
    const {panel}=detail(b,p,upper?p.shoulder:p.elbow);
    const rows=p.arm.filter(([y])=>upper?y<=p.elbow:y>=p.elbow);
    // Keep the skin continuous over the sides and match the palm's rim.
    panel(p.armSegments,rows.length-1,(u,v,j,i)=>{
      const [y,w,d,z=0]=rows[i],a=2*PI*u,x=sin(a),f=cos(a);
      const drape=y<=262?(.94*sin(a*5+y*.057)+.54*cos(a*7))*f:0;
      const cap=-l.side*Math.max(0,p.shoulder-y)*.38;
      // The triceps flattens into the small point behind the elbow.
      const tip=bell((y-p.elbow)/4);
      const ridge=1.25*tip*Math.max(0,-f)**5;
      const shade=1+.061*drape-.23*bell((y-264)/4)-tip*(.045+.14*Math.max(0,f));
      return [x*(w+drape)+cap,y-(y<=262?1.3*l.side*x:0),z+f*(d+drape)-ridge,shade,uv(p.atlas.arm,x,y)];
    },upper?trim:p.skin,{loop:true});
    b.finish();
  }
}

export function runnerLeg(p,l,mats){
  for(const upper of [true,false]){
    const b=modelPart(upper?l.thigh:l.knee,mats),mesh=detail(b,p,upper?p.hip:p.knee);
    const rows=p.leg.filter(([y])=>upper?y<=p.knee:y>=p.knee);
    if(upper)rows.unshift([360,1,1],[364,20,23],[371,27,30]);
    for(const s of sides)mesh.panel(11,rows.length-1,(u,v,j,i)=>{
      const [y,w,d,z=0]=rows[i],a=PI*(u-.5),x=sin(a)*s,f=cos(a)*s;
      const fold=y===p.knee||y>=646?0:.68+2*bell((y-550)/20)+2.38*bell((y-631)/14);
      const wrinkle=fold*sin(4*x+y*.32)*cos(3*f-y*.06);
      return [x*(w+wrinkle),y+fold*f*sin(3*x+.18*y),z+f*(d+wrinkle),
        .99+.059*wrinkle,uv(s>0?p.atlas.leg:p.atlas.calf,l.side*x,Math.max(p.hip,y))];
    },p.lower);
    if(upper)cargo(mesh,l.side,p);
    b.finish();
  }
  trainers(p,l,mats);
}

// Bellows, inverted box pleat, turned bottom and overhanging flap.
function cargo({panel,cord},s,p){
  function field(t,y,h){
    const z=t*24;
    return [s*((35-(y-450)*.039)*sqrt(1-(z/36)**2)+h),y,-s*z];
  }
  panel(12,7,(u,v)=>{
    const t=2*u-1,y=446+66*v-3*t**6*v**6;
    const pleat=abs(t)<.32?2:0;
    return [...field(t,y,5+pleat-8*(t**12+v**14)),1.06-.29*t**10+.04*pleat,
      uv(p.atlas.leg,t*.6,y)];
  },p.lower);
  panel(10,4,(u,v)=>{
    const t=u*2-1,y=445+19*v-2*t*t;
    return [...field(t,y,7+v*2-6*((1-v)**12+t**10)),1.21-.28*v**5];
  },p.lower);
  for(const t of [-.33,.33])cord([field(t,464,6),field(t,495,6),field(t,510,4)],.61,0x12131b,4);
  const edge=[-.94,-.7,-.35,0,.35,.7,.94];
  cord(edge.map(t=>field(t,463-2*t*t,9-6*t**10)),.58,0x554e50,4);
  cord(edge.map(t=>field(t,466-2*t*t,6.6-5*t**10)),.91,0x11101a,4);
}
