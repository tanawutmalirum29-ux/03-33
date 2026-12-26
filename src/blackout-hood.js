import * as T from "three";
import { form } from "./ghost-geometry.js";
import { clothPanel } from "./blackout-cloth.js";

const {sin,cos,abs,PI}=Math;
const {smoothstep,lerp}=T.MathUtils;

// Sections from the projecting brow, over the crown, to the hanging
// nape. Each row gives crown Y, crown Z, width, side Z and base Y.
const hood=[
  [.123,.212,.144,.115,-.201],
  [.133,.210,.151,.105,-.211],
  [.140,.204,.156,.098,-.211],
  [.153,.178,.164,.078,-.223],
  [.176,.128,.163,.039,-.224],
  [.193,.076,.164,.001,-.221],
  [.203,.022,.159,-.039,-.213],
  [.199,-.029,.163,-.078,-.206],
  [.183,-.088,.155,-.110,-.218],
  [.151,-.143,.14,-.136,-.221],
  [.106,-.179,.122,-.157,-.231],
  [.044,-.190,.095,-.169,-.242],
  [-.018,-.189,.069,-.181,-.250],
  [-.090,-.196,.046,-.191,-.258],
  [-.173,-.211,.024,-.205,-.266],
  [-.241,-.222,.002,-.219,-.271]
];

function hoodSurface(p){
  clothPanel(p,48,hood.length-1,0x423c3e,(u,v,i,j)=>{
    const [peak,brow,width,side,bottom]=hood[j];
    const a=2*u-1,t=abs(a),arch=t**lerp(1.50,2.14,smoothstep(v,0,.32));
    const gathering=smoothstep(t,0,.85);
    const fold=.010*sin(a*12+v*3)+.005*cos(a*21-v*7)+.003*sin(a*38+v*11);
    const pleat=fold*(.4+gathering)*(1+.42*sin(v*11+a*3));
    const sag=lerp(peak,bottom,arch);
    const x=width*1.05*(a+.14*sin(PI*a))+.012*sin(v*5)*(1-t)+a*pleat;
    const y=sag+pleat*(1-arch)+.012*sin(a*9+v*4)*t+.005*sin(a*31+v*17)*t-.013*sin(v*18+t*3)*t;
    const z=lerp(brow,side,t**1.5)+.011*sin(a*7+v*6)*t-pleat*v;
    const shade=(.86+fold*17-.15*t)*(j===0?.55:j===1?.93:1);
    return [x,y,z,a*.39,v*.66,shade,Math.min(v*.29,(1-t)*.37),.92*(1-smoothstep(v,.10,.32))];
  });
}

// Nested, slightly canted ember lenses. The halo, charred socket and
// hot core conform to the same convex surface behind the hood lip.
function eye(p,side){
  const pos=[],uv=[],tint=[],index=[],steps=16;
  const rings=[
    [.0018,.0023,.007,0xfffada],[.004,.0037,.0065,0xffd760],
    [.011,.0058,.0056,0xff6909],[.017,.0057,.004,0xff3102],
    [.020,.0064,.003,0xa61902],[.024,.010,.0024,0x500c03],
    [.032,.019,.0014,0x240702],[.039,.032,.0001,0x030202]
  ];
  for(const [i,[w,h,d,c]] of rings.entries()){
    const color=new T.Color(c).convertLinearToSRGB();
    for(let j=0;j<steps;j++){
      const angle=j*2*PI/steps,x=w*cos(angle),y=h*sin(angle)*(1-(i<5?.39:.08)*abs(cos(angle)));
      const k=i*steps+j,next=i*steps+(j+1)%steps;
      pos.push(side*(.039+x),.006+y+.35*x+.0015*side,.113+d-.18*x-3*x*x-3*y*y);
      uv.push(x,y);
      tint.push(color.r*1.65,color.g*1.78,color.b*1.36);
      if(!i&&j>0&&j<steps-1)index.push(0,j,j+1);
      if(i)index.push(k-steps,k,next,next,next-steps,k-steps);
    }
  }
  if(side<0)index.reverse();
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("tint",new T.Float32BufferAttribute(tint,3));
  g.setIndex(index);g.computeVertexNormals();
  p.part(g,0,0,0,0,"neon");
}

export function blackoutHead(head,mats,{painter,joint}){
  const fissures=joint(head,"embers"),lenses=painter(fissures,mats);
  const p=painter(head,mats);
  hoodSurface(p);
  // The black lining tapers into creased cloth below the eyes. Its
  // bottom overlaps the cowl, even as the head tracks a target.
  form(p,[[-.321,.045,.079,.076],[-.257,.090,.111,.046],[-.201,.107,.120,.022],
    [-.158,.115,.116,.008],[-.101,.104,.112,.001],[-.052,.101,.107,-.003],
    [.006,.107,.112,.002],[.062,.109,.104,.004],[.113,.086,.080,.001],
    [.143,.053,.049,.007],[.153,.001,.001,.006]],0x151117,{
    wrap:true,facets:false,segments:36,
    deform:([x,y,z],a)=>{
      const fold=.014*sin(11*a+y*12)*smoothstep(-y,.035,.18);
      return [x+sin(a)*fold,y,z+cos(a)*fold];
    },
    shade:(x,y,z)=>(.19+.75*smoothstep(-y,.03,.23))*(.77+.38*sin(x*183-y*9))
  });
  for(const side of [-1,1]){
    eye(lenses,side);
    // A folded return on the inside of the hood frames the empty face.
    clothPanel(p,12,17,0x272329,(u,v)=>{
      const pleat=sin(u*15+v*4),t=smoothstep(v,.51,1);
      const x=.052+.078*smoothstep(v,0,.45)-.119*t-u*(.025-.019*t)+.007*pleat;
      const y=.132-.432*v-.025*u*(1-t);
      const z=.025+.084*u+.016*pleat+.061*sin(v*PI)+.07*t;
      return [side*x,y,z,.137*u,.49*v,(.59+.40*pleat)*smoothstep(v,.11,.58)];
    });
  }
  p.finish();lenses.finish();
  return fissures;
}
