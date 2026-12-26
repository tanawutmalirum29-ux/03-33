import { modelPart } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";
import { knit } from "./runner-paint.js";

const {abs,cos,sin,PI,exp}=Math;
const rubber=0x29211e,foam=0xe3cbae,orange=0xc75d28,leather=0xad471e,charcoal=0x392b28;
const sides=[-1,1];
const mix=(a,b,t)=>a+(b-a)*t;

// Sections run from the heel counter to the toe box. Each facing,
// stripe and lace hole follows the same sloping last as the mesh upper.
const last=[
  [-28,0,693],[-26,9,687],[-22,14,682],[-16,16.4,683],[-9,17,687],
  [0,17.4,689],[8,17.2,684],[15,17.4,681],[23,18,686],[31,19.3,692],
  [39,20.7,698],[46,21,702],[53,20.5,703],[59,18.8,704],[64,15,706],
  [67,10,709],[68,0,710]
];
function seam(z){
  return 716+3.8*sin((z+4)*.049)-4*Math.max(0,(z-50)/18)**2;
}
function shoe(t,z,rise=0){
  const i=Math.max(1,last.findIndex(row=>row[0]>=z)),a=last[i-1],b=last[i];
  const k=(z-a[0])/(b[0]-a[0]),w=mix(a[1],b[1],k),top=mix(a[2],b[2],k);
  const angle=t*PI*.5;
  if(w===0)rise=0;
  return [(w+rise)*sin(angle),seam(z)-(seam(z)-top+rise)*cos(angle)**.69,z];
}

export function trainers(p,l,mats){
  const b=modelPart(l.ankle,mats),{panel,cord}=detail(b,p,p.ankle);
  panel(14,last.length-1,(u,v,j,i)=>{
    const t=2*u-1,z=last[i][0];
    return [...shoe(t,z),.94+.058*cos(t*12)-.17*t**8,uv(knit,t,v)];
  },orange);
  // Wrap the suede toe guard from sole to sole, turning up at the tip.
  panel(14,5,(u,v,j,i)=>{
    const t=u*2-1;
    return [...shoe(t,i?last[11+i][0]:52.5-6*t*t,.81),1+.11*sin(PI*v)-.17*v**8];
  },orange);
  cord(Array.from({length:13},(_,j)=>shoe(j/6-1,52.5-6*(j/6-1)**2,1)),.47,0xe08449,4);
  panel(14,4,(u,v,j,i)=>[...shoe(2*u-1,last[i][0],1),1-.29*v],leather);
  // Padded collar around the exposed ankle, suede tongue and woven tag.
  panel(20,4,(u,v,j,i)=>{
    const a=2*PI*u,r=[.62,.78,.93,1,.96][i],f=cos(a);
    return [17*r*sin(a),685-3*f-6*f*f+[12,2,1,3,13][i],-2+r*20*f,.68+.46*sin(PI*v)];
  },charcoal,{loop:true});
  panel(6,6,(u,v)=>{
    const x=u*2-1,z=12+30*v;
    const [a,y]=shoe(x*.45,z,1.3);
    return [a,y-6*(1-v)**6+1.8*x*x,z,.78+.27*sin(PI*u)];
  },charcoal);
  panel(4,1,(u,v)=>[9*u-4.5,676.5+6*v+(2*u-1)**2,13+5*v,1],orange);
  for(const s of sides){
    for(const z of [3,14]){
      panel(3,6,(u,v)=>[...shoe(s*(.36+.64*v),z+9*u+13*v+2*sin(PI*v),.92),.98-.24*v**4],
        charcoal,{flip:s>0});
    }
    panel(6,3,(u,v,j)=>[...shoe(s*(.24+.4*u+v*(.76-.4*u)),last[j][0],1.84),1.17-.39*v],
      charcoal,{flip:s>0});
    panel(3,6,(u,v)=>[...shoe(s*(.23+.22*u),13+31*v+1.7*u,1.8),.86+.19*sin(u*PI)],orange,{flip:s<0});
    cord([14,23,31,39,46].map(z=>shoe(s*.45,z,1.8)),.43,0xed945b,4);
    const eye=(side,i)=>shoe(side*.31,17+5.9*i,2.5);
    for(let i=0;i<5;i++){
      const start=eye(s,i);
      if(i<4){
        const end=eye(-s,i+1);
        cord([start,shoe(0,start[2]+3,3.9+.69*s),end],1.16,0x382725,5);
      }
      const [x,y,z]=start;
      panel(6,1,(u,v)=>{
        const a=2*PI*u,r=.5+1.46*v;
        return [x+r*sin(a),y+r*.65*cos(a),z+r*cos(a),.59+.41*v];
      },rubber,{loop:true});
    }
  }
  cord([shoe(-.31,40.6,2.5),shoe(0,40.6,3.3),shoe(.31,40.6,2.5)],1.25,charcoal,5);
  // Continuous two-density midsole and a segmented tread below the arch.
  for(const s of sides){
    const levels=[[0,0,.72],[.07,1.2,1.06],[.29,1.7,1.08],[.36,1.5,.79],[.48,1.9,1],[.86,1.53,.9],[1,1,.69]];
    panel(last.length-1,levels.length-1,(u,v,j,i)=>{
      const [z,w]=last[j],[d,lip,light]=levels[i];
      const arch=3.6*exp(-(((z-9)/11)**2)),tip=5*Math.max(0,(z-47)/21)**2;
      return [s*(w?w+lip:0),mix(seam(z)-.65,726-arch-tip,d),z,light];
    },foam,{flip:s>0});
  }
  panel(last.length-1,1,(u,v,j)=>{
    const [z,w]=last[j];
    return [(v*2-1)*(w?w+1:0),726-3.6*exp(-(((z-9)/11)**2))-5*Math.max(0,(z-47)/21)**2,z];
  },rubber,{flip:true});
  for(const [z,w,d] of [[-15,16,13],[0,15,3],[21,17,5],[32,19,5],[43,20,5],[54,18,5],[63,12,4]]){
    panel(8,3,(u,v,j,i)=>{
      const round=x=>Math.sign(x)*abs(x)**.43;
      const r=[.97,1,.92,.02][i],a=2*PI*u,f=z+d*round(cos(a))*r;
      return [w*r*round(sin(a)),[724,726.5,729,729][i]-5*Math.max(0,(f-47)/21)**2,f];
    },rubber,{loop:true});
  }
  b.finish();
}
