import { modelPart } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";

const {abs,sin,cos,PI}=Math;
const sides=[-1,1];
const navy=0x1e202d,leather=0x242022,lace=0x161415,welt=0x594b40;
const round=(x,power)=>Math.sign(x)*abs(x)**power;

export function guardLeg(p,l,mats){
  // The thigh and shin share the same 24-point cross section at the
  // knee. Stack alternating folds on the kneecap and above the boot.
  const thigh=[[400,1,1],[409,32,34],[420,40,45],[438,44,50],[454,46,53],
    [480,45,51],[511,43,48],[534,42,45],[546,41,44],[551,40,42],[560,38,41],[565,38,41]];
  const shin=[[565,38,41],[572,39,41],[580,36,38],[590,37,40,-1],[608,36,40,-3],
    [619,35,38,-2],[625,37,38,-1],[630,35,37],[636,38,39],[642,36,37],[647,31,32],[652,27,29]];
  for(const upper of [true,false]){
    const b=modelPart(upper?l.thigh:l.knee,mats),rows=upper?thigh:shin;
    const mesh=detail(b,p,upper?p.hip:p.knee);
    for(const s of sides)mesh.panel(12,rows.length-1,(u,v,j,i)=>{
      const [y,w,d,z=0]=rows[i],a=(u-.5)*PI,x=s*sin(a),t=s*cos(a);
      const fold=y<534?1.1:y===565?0:3.3;
      const f=fold*cos(5*a+.28*y)*sin(3*a-.05*y);
      const h=y+fold*1.15*sin(3*x+y*.2)*t;
      return [(w+f)*x,h,z+(d+f)*t,1+.035*f,uv(s>0?p.atlas.leg:p.atlas.calf,x,Math.max(p.hip,y))];
    },navy);
    if(upper)cargo(mesh,l.side);
    else shaft(mesh,p);
    b.finish();
  }
  const b=modelPart(l.ankle,mats);
  boot(detail(b,p,p.ankle),p,l.side);
  b.finish();
}

function cargo({panel,cord},s){
  // Return the four edges into the thigh. Raised pleats run lengthwise
  // under the independent, buttoned flap.
  const field=(t,y,lift)=>[s*(48-(y-470)*.04-7*t*t+lift),y,-s*29*t+4];
  panel(10,6,(u,v)=>{
    const t=2*u-1,y=469+70*v-5*v**8*t*t;
    const pleat=abs(t)<.32?1.6:0;
    return [...field(t,y,pleat-5*(t**10+v**12)),1.02-.22*abs(t)**9+.05*pleat];
  },navy);
  panel(8,3,(u,v)=>{
    const t=2*u-1;
    return [...field(t,468+(22-3*t*t)*v,3-4*(1-v)**9-3*t**8),1.16-.21*v**6];
  },navy);
  for(const t of [-.34,.34])cord([field(t,488,1),field(t,536,1)],.72,0x11131e,4);
  cord([-1,-.5,0,.5,1].map(t=>field(t,490-3*t*t,3-3*t**8)),.92,0x141522,4);
  cord([-1,-.5,0,.5,1].map(t=>field(t,538-4*t*t,-1)),.78,0x383540,4);
}

function shaft({panel,cord},p){
  const rows=[[648,28,30,.7],[645,31,33,1],[650,32,34,1.22],[656,31,33,.84],
    [659,30,32,1.12],[674,28,31,1],[687,26,30,.94],[697,25,29,1],
    [702,26,30,1.13],[710,24,28,.8],[719,23,25,.86],[725,20,22,.69]];
  panel(24,rows.length-1,(u,v,j,i)=>{
    const [y,w,d,tone]=rows[i],a=2*PI*u,t=cos(a);
    return [w*sin(a),y,d*t,tone,uv(p.atlas.leg,sin(a),Math.min(y,719))];
  },leather,{loop:true});
  // Heel counter, tongue and two curved leather facings.
  panel(4,4,(u,v)=>{
    const x=(2*u-1)*14;
    return [x,648+64*v+2*(x/14)**2,35-5*v-.018*x*x,.96+.14*sin(PI*u)];
  },0x1c191a);
  for(const s of sides){
    panel(5,6,(u,v)=>{
      const a=.36+u*.89;
      return [s*(33-7*v)*sin(a),650+62*v+6*u, (36-5*v)*cos(a),1-.21*u**5];
    },leather,{flip:s<0});
    cord([[s*12,652,34],[s*11,681,32],[s*10,709,29]],.88,0x453b35,4);
    cord([[s*5,655,-33],[s*5,672,-31],[s*5,700,-29],[s*6,712,-26]],.87,0x3b3330,4);
  }
  const eye=(s,t)=>[s*(14-3*t),657+52*t,33.5-4.8*t];
  for(let i=0;i<=6;i++)for(const s of sides){
    const [x,y,z]=eye(s,i/6);
    panel(7,2,(u,v,j,k)=>{
      const r=[.12,1.5,2.5][k],a=2*PI*u;
      return [x+r*sin(a),y-r*cos(a),z+1.3-.38*s*r*sin(a),[.24,.67,1][k]];
    },0x827260,{loop:true});
    if(i<6){
      const q=eye(-s,(i+1)/6);
      cord([[x,y,z+1],[0,y+4.4,z+3.8+s*.8],[q[0],q[1],q[2]+1]],1.22,lace,5);
    }
  }
  cord([[-14,656,34],[0,658,38],[14,656,34]],1.4,lace,5);
  cord([[0,658,38],[-14,651,38],[-21,656,35],[-14,661,38],[0,658,38],
    [9,668,38],[14,679,35,.62]],1.12,lace,5);
}

function boot({panel,cord},p,s){
  // Back of heel to the rounded square toe. The shank sinks inside the
  // gaiter above the ankle axis so the two solids overlap through toe-off.
  const rows=[
    [693,17,-18,20,.65],[699,23,-26,26,.73],[708,25,-29,31,.92],[714,26,-30,39,1],
    [721,26,-31,52,1.06],[725,26,-31,64,1],[730,27,-32,72,1.1],[737,28,-32,75,1],
    [744,28,-32,76,.75],[744,30,-34,78,1.2],[747,30,-34,78,1],[749,29,-33,77,.73],
    [753,29,-33,77,.88],[754,28,-32,76,.8],[754,.1,0,.1,.6]
  ];
  function point(t,i){
    const [y,w,heel,toe]=rows[i],v=round(cos(t),.69);
    const z=heel+(toe-heel)*(.5+.5*v);
    const x=w*round(sin(t),.73)*(1-.105*Math.exp(-(((z-7)/19)**2)));
    const lift=i>7?Math.max(0,v)**6*3:0;
    return [x+s*Math.max(0,z-28)*.067,y-lift,z];
  }
  panel(28,rows.length-1,(u,v,j,i)=>{
    const a=u*2*PI;
    return [...point(a,i),rows[i][4],uv(p.atlas.shoe,sin(a),v)];
  },leather,{loop:true});
  cord(Array.from({length:29},(_,i)=>point(PI*i/14,9)),.91,welt,4);
  for(const side of sides){
    cord([[side*25,710,1],[side*25,722,11],[side*27,731,28],[side*24+s*2,743,52]],1.05,0x473c36,4);
    cord([[side*13,706,29],[side*14,714,36],[side*16,723,50]],1.4,0x382e28,5);
    for(const [y,z] of [[711,35],[716,41]]){
      cord([[side*12,y,z-3],[0,y+1,z+3],[-side*13,y+6,z+5]],1.35,lace,5);
    }
  }
  cord([[-25+s,742,53],[-23+s,731,52],[-16+s,725,51],[0,721,50],[16+s,725,51],
    [23+s,731,52],[25+s,742,53]],1.13,0x42332b,5);
  // Split heel and tread blocks leave a small arch under the instep.
  for(const [z,w,d] of [[-16,24,14],[24,26,5],[37,27,5],[50,25,5],[62,20,5]]){
    panel(8,3,(u,v,j,i)=>{
      const a=2*PI*u,r=[.98,1,.93,.01][i];
      return [w*round(sin(a),.29)*r,751+[0,4,6,6][i],z+d*round(cos(a),.29)*r,.87-.2*v];
    },lace,{loop:true});
  }
}
