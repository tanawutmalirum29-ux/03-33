import * as T from "three";
import {panel,bead,wire,glaze,iron} from "./cursed-doll-surface.js";
const {sin,cos,sqrt,PI,exp,abs}=Math;
const hole=0x1b120f;
const width=y=>.149*sqrt(Math.max(.00001,1-((y-.009)/.162)**2))*(1+.29*Math.min(y*4,0));
const depth=y=>.142*sqrt(Math.max(.00001,1-((y-.009)/.162)**2));
const center=y=>-.008-.006*Math.tanh(y*16);
function relief(x,y){
  const q=abs(x)-.058,h=y-(x<0?.013:.004);
  const d=sqrt(q*q+h*h);
  return -.035*exp(-((d/.037)**4))+.004*exp(-(((d-.045)/.009)**2))
    +.024*exp(-((x/.018)**2+((y+.011)/.031)**2))
    +.006*exp(-((x/.055)**2+((y+.082)/.025)**2));
}
function front(x,y){
  const v=sqrt(Math.max(0,1-(x/width(y))**2));
  return center(y)+depth(y)*v+v*relief(x,y);
}
function socket(b,s){
  const x=s*.058,y=s<0?.013:.004,a=s*.385,cz=front(x,y)+.006;
  const at=(u,v,d)=>[x+cos(a)*u+sin(a)*d,y+v,cz+cos(a)*d-sin(a)*u];
  const oval=(u,v,d,w,h,l,c,steps=12)=>b.part(
    new T.SphereGeometry(1,steps,8).scale(w,h,l),...at(u,v,d),c,"plain",0,a);
  const ring=(r,w,d,c)=>b.part(new T.TorusGeometry(r,w,5,24),...at(0,0,d),c,"plain",0,a);
  oval(0,0,.002,.041,.041,.012,0x371f14,20);
  ring(.037,.004,.007,0x69482e);
  if(s<0){
    oval(0,0,.008,.034,.034,.011,0x84633e,18);
    ring(.032,.003,.014,0xb5894e);
    ring(.026,.0018,.017,iron);
    for(const u of [-1,1])for(const v of [-1,1])
      oval(.007*u,.007*v,.019,.0053,.0053,.0018,hole,8);
    for(const sign of [-1,1])wire(b,[at(-.007,sign*.007,.020),at(0,0,.022+.001*sign),at(.007,-sign*.007,.020)],.002,0x301b12,4);
  }else{
    // Tangent arcs over the chipped, black glass surface.
    oval(0,0,.008,.036,.036,.015,0x211d1b,20);
    for(const path of [
      [[-.024,.022],[-.012,.011],[-.003,.007],[.002,-.003],[.014,-.006],[.024,-.022]],
      [[-.003,.007],[.006,.012],[.009,.026],[.016,.030]],
      [[.002,-.003],[-.009,-.015],[-.008,-.023],[-.014,-.030]],
      [[.014,-.006],[.023,.005],[.032,.006]]
    ])wire(b,path.map(([u,v])=>at(u,v,.0083+.015*sqrt(1-(u*u+v*v)/.036**2))),.00065,0x967d68,7);
    oval(-.014,.011,.021,.003,.0018,.001,0xddc7a9,6);
  }
  bead(b,x*1.39,y+.068,front(x*1.39,y+.068),.017,.008,.007,0x7b5738,12,7,-s*.10);
  // Side-mounted washer, pivot pin and screwdriver slot.
  for(const [r,d,c] of [[.025,.145,iron],[.020,.149,0xad7c4d],[.011,.152,0x64452b]]){
    b.part(new T.CylinderGeometry(r,r,.007,14),s*d,-.014,-.015,c,"plain",0,0,PI/2);
  }
  b.box(s*.156,-.014,-.015,.001,.016,.003,hole,"plain",.19);
}
export function dollHead(b){
  // Extra angular samples on the face keep the deep eye sockets round.
  panel(b,68,36,(u,v)=>{
    const y=.009+.162*sin((v-.5)*PI),t=(u-.5)*2*PI,a=t-.47*sin(t);
    const x=width(y)*sin(a),f=cos(a),z=center(y)+depth(y)*f;
    const orbit=Math.hypot(abs(x)-.058,y-(x<0?.013:.004));
    return [x,y,z+Math.max(0,f)*relief(x,y),
      .99-.26*Math.max(0,f)*exp(-((orbit/.05)**4))-.14*(1-T.MathUtils.smoothstep(v,0,.21))];
  },glaze,"face");
  for(const side of [-1,1])socket(b,side);
  bead(b,.001,-.036,.147,.019,.014,.015,0xdab58b,16,10);
  // Narrow split lip follows the convex muzzle.
  for(const [dy,r,c] of [[-.004,.0049,0xa05e42],[.003,.0026,0xc6855f],[0,.0023,0x35180f]]){
    const path=Array.from({length:13},(_,i)=>{
      const u=(i-6)/6,x=.044*u,y=-.088+.006*u*u+.003*u+dy*(1-u*u);
      return [x,y,front(x,y)+(dy?.001:.004)];
    });
    wire(b,path,r,c,14,r*.53);
  }
  // Follow the surface at short intervals, including where cracks cross
  // the side of the skull. Coordinates below are in millimetres.
  const paths=[
    [[-119,74],[-106,76],[-93,72],[-66,76],[-57,92],[-32,104],[-25,116],[-14,112],[4,100],[18,95],[23,73],[33,59]],
    [[-25,116],[-21,129],[-6,144],[5,146],[16,161]],
    [[-60,85],[-63,69],[-55,55],[-59,49]],
    [[113,81],[104,66],[109,55],[97,41],[82,37],[77,31]],
    [[78,-29],[76,-40],[65,-48],[65,-62],[55,-68],[50,-78],[36,-85]],
    [[65,-48],[84,-56],[95,-49],[113,-60]],
    [[-130,-33],[-112,-38],[-99,-52],[-88,-51],[-73,-62],[-66,-59],[-57,-48]],
    [[-73,-62],[-78,-76],[-68,-91],[-69,-103],[-53,-108],[-46,-117]],
    [[-31,-135],[-24,-121],[-27,-110],[-20,-105],[-18,-92]]
  ];
  for(const [i,path] of paths.entries()){
    const points=[];
    for(let j=1;j<path.length;j++)for(let k=j===1?0:1;k<=3;k++){
      const x=T.MathUtils.lerp(path[j-1][0],path[j][0],k/3)/1000;
      const y=T.MathUtils.lerp(path[j-1][1],path[j][1],k/3)/1000;
      if(abs(x)<width(y))points.push([x,y,front(x,y)+.00065]);
    }
    wire(b,points,i===0||i===3||i===4?.0024:.00145,0x4a2a18,points.length,.00065);
  }
  b.ring(0,-.144,0,.049,.006,0x66412a,"plain",PI/2);
  b.finish();
}

export function dollHair(b){
  // Separate wisps part at the crown and fall over the doll's right ear.
  // Vary the hairline, taper, curl and length with a repeatable seed.
  let seed=107;
  const rand=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296;
  for(let i=0;i<65;i++){
    const phase=rand()*6.28,start=-.34+.83*rand(),z=(i/64-.5)*.187;
    const radius=.154+rand()*.022,len=.192+.175*rand(),bend=.064*rand();
    const strand=u=>{
      const a=start+(PI*.54-start)*Math.min(1,u/.58);
      const offset=T.MathUtils.smoothstep(u,.58,1);
      const root=T.MathUtils.smoothstep(u,0,.20);
      const y=.008+(.143+.027*root)*cos(a)-offset*(len-.01);
      const spread=sqrt(1-((z-.01)/.151)**2);
      return new T.Vector3(-(radius-.022*(1-root))*spread*sin(a)-offset*bend
          +u*(.009*sin(u*11+phase)+.005*sin(u*23+phase))-.023*offset,
        .009+(y-.009)*(y>0?spread:1)+.004*rand(),z-.014+.026*sin(u*6+phase)*u+.025*offset);
    };
    const pts=Array.from({length:12},(_,j)=>strand(j/11));
    const path=new T.CatmullRomCurve3(pts);
    const color=[0x4f3325,0x311d15,0x855538,0x40281f,0x6a4633][i%5];
    const size=i%6===0?.0036:.00054+rand()*.00125;
    panel(b,3,16,(u,v)=>{
      const p=path.getPoint(v),d=path.getTangent(v);
      const n=new T.Vector3(-d.y,d.x,0).normalize(),q=new T.Vector3().crossVectors(d,n);
      const a=2*PI*u,r=size*(.16+.84*sin(PI*(.14+v*.86)));
      p.addScaledVector(n,r*cos(a)).addScaledVector(q,r*sin(a)*1.5);
      return [p.x,p.y,p.z];
    },color,"hair");
  }
  b.finish();
}
