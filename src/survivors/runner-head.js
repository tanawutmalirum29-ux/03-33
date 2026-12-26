import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";

const {sin,cos,PI,exp,sqrt,abs}=Math;
const bell=(x,y=0)=>exp(-x*x-y*y);
const sides=[-1,1];
const tieY=94,tieZ=-42;
export const lensY=95,lensZ=42;

export function runnerHead(head,mats,p){
  const b=modelPart(head,mats),mesh=detail(b,p,p.chin);
  portrait(mesh,p);
  sweptHair(mesh,p);
  headlamp(mesh,p);
  b.finish();
  const tail=pivot(head,"hair",0,(p.chin-tieY)*p.unit,tieZ*p.unit);
  const h=modelPart(tail,mats);
  ponytail(detail(h,p,0),p);
  h.finish();
  return tail;
}

function portrait({panel,cord,bead},p){
  // Height, half breadth, front and back radii, centre. Bring the jaw
  // forward under the ears, then roll the chin back under the lower lip.
  const rows=[
    [85,20,26,24,-4],[95,27,34,32,-4],[103,28.6,35.5,35,-4],[109,29,35.8,36,-4],
    [113,28.8,35.5,36,-4],[116,28.6,35,36,-4],[118,28.6,34.9,36,-4],
    [119.5,28.7,34.8,36,-4],[121,28.9,34.8,36,-4],[122.5,29,35,36,-4],
    [124,29.2,35.3,35,-4],[127,29.4,35.6,34,-4],[130,29,35.5,33,-4],
    [133,28.3,35.2,32,-4],[135,27.6,34.9,31,-4],[136.5,27,34.5,30,-4],
    [138,26.4,34,29,-3.8],[139.5,25.9,33,28,-3.2],[141,25.3,32,27,-2.4],
    [144,24.3,30,26,-.6],[146,23.6,28.5,25,.9],[147.5,23,27,24,2.3],
    [149,22.1,25.6,23,3.6],[150.6,21,24,22,5],[152.3,19.4,22,20,6.8],
    [154,17.8,19.5,18,9],[156,15.2,17,16,11.5],[158,13,14,13,14.5],
    [160,10.4,11,11,17.2],[162,7.6,8,8,19.1],[163,4.7,5,5,20.4],[163.5,.2,.2,.2,20]
  ];
  function surface(x,[y,w,d,,z]){
    const a=abs(x),t=sqrt(Math.max(0,1-(a/w)**2));
    const eye=y-p.eye+.09*(a-12),nose=y-p.nose,mouth=y-p.lip;
    const brow=1.55*bell((a-13)/10,(eye+7)/4)-2.48*bell((a-12)/9,eye/5.3)
      +1.57*bell((a-12)/5.9,eye/2.85)-.44*bell((a-12)/6,(eye+3.4)/1.1);
    const cheek=1.75*bell((a-17)/10,(y-129)/7)-.78*bell((a-19)/6,(y-141)/8);
    const bridge=4.1*bell(a/4.3,(nose+10)/10)+7.1*bell(a/4.6,(nose+2.4)/4.5)
      +3.67*bell((a-4.85)/2.32,(nose+.4)/2.35)-1.24*bell((a-3.25)/1.4,(nose-1.4)/1.27);
    const lips=1.57*bell(a/10,(mouth+3)/6)-.52*bell(a/1.6,(mouth+4.8)/2.5)
      +bell(a/8)*(1.69*bell((mouth+1.6)/1.51)-.52*bell(mouth/.73)+1.87*bell((mouth-1.7)/1.72)
        -.8*bell((mouth-5)/1.75)+1.61*bell((mouth-9)/3.5));
    return z+d*t**.79+t*(brow+bridge+cheek+lips);
  }
  const cuts=[0,1.4,2.8,4.2,5.6,7,8.6,10.3,12,13.8,15.6,17.5,19.5,21.7,24,26,27.6,28.6,29];
  const mid=cuts.length-1;
  panel(2*mid,rows.length-1,(u,v,j,i)=>{
    const [y,w]=rows[i],x=Math.sign(j-mid)*cuts[abs(j-mid)]*w/29;
    const light=1-.13*(x/w)**6-.19*bell((y-103)/7)-.14*bell(x/7,(y-140)/1.7)-.19*bell((y-163)/3);
    return [x,y,surface(x,rows[i]),light,uv(p.atlas.face,x,y)];
  },p.skin);
  panel(10,rows.length-1,(u,v,j,i)=>{
    const [y,w,,back,z]=rows[i];
    return [w*cos(u*PI),y,z-(back-6*bell((y-137)/14))*sin(u*PI),.85-.16*v**3];
  },p.skin);
  function skin(x,y){
    const i=rows.findIndex(r=>r[0]>=y),a=rows[i-1],b=rows[i],t=(y-a[0])/(b[0]-a[0]);
    return (1-t)*surface(x,a)+t*surface(x,b);
  }
  for(const s of sides){
    const rim=[[0,-9],[4,-10],[6,-8],[7,-5],[6,1],[4,7],[2,10],[-1,10],[-3,7],[-4,0],[-3,-6]];
    panel(rim.length,7,(u,v,j,i)=>{
      const [x,y]=rim[j],r=[.01,.38,.59,.75,.88,1,.89,.01][i];
      return [s*(28+x*r),128+y*r,-x*r+[1,2,5,4,6,5,0,-5][i],[.45,.56,.94,.71,1.04,.87,.75,.67][i]];
    },p.skin,{loop:true,flip:s<0});
    bead(s*28.6,129,5,1.68,2.8,1.8,p.skin);
    // A tapered, lifted outer lash sits just above the painted iris.
    cord(Array.from({length:10},(_,i)=>{
      const u=i/9,x=s*(6+13.5*u),y=p.eye+.76-1.94*u-2.08*sin(PI*u);
      return [x,y,skin(x,y)+.26,.08+.39*sin(PI*u)**.6];
    }),.3,0x211116,4);
  }
}

// Comb the boundary of the hairline back over an ellipsoid to the tie.
// Each column runs the full length of a lock, including the nape.
function sweptHair({panel,cord},p){
  panel(48,12,(u,v,j,i)=>{
    const a=(2*u-1)*PI,t=abs(a),nape=1/(1+exp((1.81-t)*15));
    const edge=98+19*(1-bell(t/1.04))+30*nape+2.7*bell((t-1.23)/.16);
    const h=(edge-108)/42,r=sqrt(1-h*h),x=r*sin(a),z=r*cos(a);
    const angle=Math.acos(-.38*h-.925*z);
    const f=sin(angle*(1-v))/sin(angle),g=sin(angle*v)/sin(angle);
    const y=h*f-.38*g,fold=.47*sin(15*a+v)+.33*cos(22*a-3*v);
    const thick=1+.019*fold-(i===0?.115:0);
    return [(33.4+4*nape*(1-v))*x*f*thick,108+y*(y<0?36:43)*thick,-5+(40+3*nape*(1-v))*(z*f-.925*g)*thick,
      .83+.24*fold+.17*sin(PI*v)-.19*nape,uv(p.atlas.hair,u*2-1,v)];
  },p.hair,{flip:true});
  for(const s of sides){
    for(let i=0;i<3;i++){
      const f=i*1.1;
      cord([[s*18,99,26,1.8],[s*(22+f),107,23-f,1.44],[s*(26+f),115,19-f,1.17],
        [s*(28.4+f),121,15-1.5*f,1],[s*(29.4+f),126,12.6-f,.69],
        [s*(29.4+f*.85),132,11.6-f,.46],[s*(29.3+f*.5),136,12.4-f,.32],
        [s*(28.4+f*.5),145+s*2-i,16+f,.07]],1,i===1?0x38201a:0x201211,5);
    }
    cord([[s*18,130,-26,2],[s*17,146,-23,1.6],[s*18,156,-22,.93],[s*21,166,-18,.36],[s*23,169,-14,.08]],1,p.hair,4);
  }
}

function ponytail({panel,cord},p){
  // Rings turn from the horizontal tie into a falling S curve. The
  // last few sections split into individually tapered, staggered tips.
  const sections=[
    [0,0,3,8,8,0],[0,-1,-4,10,10,.07],[0,-2,-10,14,13,.25],
    [0,0,-16,16,15,.66],[0,2.5,-18.8,16.5,15.5,.87],[0,6,-21,17,16,1.07],[-.2,10,-23,17,16,1.28],[-.6,15,-24,17,16,1.42],
    [-1,25,-25,17,16,1.59],[-1,37,-24,16,15,1.72],[0,49,-22,15,14,1.69],
    [1.4,60,-22,14,12,1.48],[3,70,-24,12,10,1.34],[4,80,-27,9,8,1.36],
    [3,90,-28,6,5,1.61],[1,97,-27,3,3,1.86],[-2,103,-23,.15,.2,2]
  ];
  const lock=(u,i,out=0)=>{
    const v=i/(sections.length-1),a=u*2*PI;
    const [x,y,z,w,d,angle]=sections[i],phase=a+.19*sin(6*v)+.64*v*v;
    const f=cos(8*a)+.56*sin(13*a+2*v),r=1+.081*f+.22*v**4*f;
    const t=(d*r+out)*cos(phase);
    return [x+(w*r+out)*sin(phase),y+t*cos(angle)+v**4*(6*cos(5*a)+4*sin(8*a)),
      z+t*sin(angle),.86+.16*f+.17*sin(16*v+cos(a))-.17*v,uv(p.atlas.hair,2*u-1,v)];
  };
  panel(36,sections.length-1,(u,v,j,i)=>lock(u,i),p.hair);
  for(let j=0;j<9;j++){
    const path=sections.slice(2).map((_,k)=>{
      const t=k/(sections.length-3),[x,y,z]=lock(j/9,2+k,1.4*sin(PI*t)+3*t*t);
      return [x+t**3*6*sin(j),y+t**4*(j-5)*1.9,z-t**3*5,.09+1.03*(1-t)];
    });
    cord(path,1,j%3?0x241311:0x39201a,4);
  }
  panel(20,5,(u,v,j,i)=>{
    const a=2*PI*u,r=[8,11,11.6,11.4,12,10][i];
    return [r*sin(a),-1+r*cos(a),2-v*9,.89+.21*sin(3*v*PI)];
  },0x211e22,{loop:true});
}

// A woven strap, folded edges and two sliding keepers. The sealed lamp
// and reflector stay on the head even when the luminous insert is off.
function headlamp({panel,cord,bead},p){
  function strap(a,t,offset){
    const y=106-10.8*cos(a)+t*6.55;
    const r=sqrt(1-((y-108)/38)**2);
    return [(33.6*r+offset)*sin(a),y,-5+(40.3*r+offset)*cos(a)];
  }
  panel(48,6,(u,v,j,i)=>{
    const t=[-1,-1,-.86,0,.86,1,1][i],d=[-2,1.5,1.92,2.1,1.92,1.5,-2][i];
    return [...strap((u-.5)*2*PI,t,d),[.4,.76,1,1,1,.76,.4][i],uv(p.atlas.cap,u*2-1,.5+t*.5)];
  },0x292730);
  for(const s of sides){
    const at=(x,y,z=0)=>strap(s*(1.34+x*.026),y/6.55,2.5+z);
    panel(3,2,(u,v)=>[...at(u*7-3.5,v*14-7,.41)],0x19191e,{flip:s<0});
    const rim=[[-3.8,-6.5],[-3,-7.6],[3,-7.6],[3.8,-6.5],[3.8,6.5],[3,7.6],[-3,7.6],[-3.8,6.5],[-3.8,-6.5]];
    cord(rim.map(([x,y])=>at(x,y,.8)),.65,0x86796e,5);
    cord([at(0,-7.5,1),at(0,0,1),at(0,7.5,1)],.76,0x49403a,5);
  }
  function bezel(rows,color){
    panel(16,rows.length-1,(u,v,j,i)=>{
      const a=2*PI*u,[w,h,z,tone]=rows[i];
      const edge=t=>Math.sign(t)*abs(t)**.45;
      return [w*edge(sin(a)),lensY-h*edge(cos(a)),z,tone];
    },color,{loop:true,flip:true});
  }
  bezel([[11,6,30,.6],[13,7.4,33,1],[12.8,7.2,37,1.16],[11.4,6.3,39,.85],[.1,.1,39,.7]],0x1b181b);
  bezel([[10.8,5.1,38,.7],[11.3,5.5,40,1.1],[10.6,5.1,41,1.45],[9.5,4.1,41,.7],[9.4,4,40,.7]],0x514942);
  bezel([[9.6,4.2,40,.69],[8.9,3.6,40.4,1.22],[.1,.1,40.4,.87]],0xb0a999);
  for(const x of [-5.6,0,5.6]){
    bead(x,lensY,40.5,2.75,2.95,1.12,0xe3dcc6);
    bead(x,lensY,41.45,1.25,1.36,.42,0xffefc5);
  }
}
