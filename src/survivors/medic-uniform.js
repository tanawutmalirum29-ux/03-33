import { modelPart, loft } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";

const {sin,cos,abs,PI,sqrt}=Math;
const sides=[-1,1];
const mix=(a,b,v)=>a+(b-a)*v;
const blue=0x94adb6,linen=0xe6dfd6,stitch=0xb8aea4;
const bell=t=>Math.exp(-t*t);

export function medicDress({spine,hem,p},mats){
  const b=modelPart(spine,mats),mesh=detail(b,p,p.waist);
  const skirt=modelPart(hem,mats),lower=detail(skirt,p,p.hip);
  loft(b,p,[[129,16,16,-4],[146,17.5,18,-3],[158,18.4,18.8,-2],
    [167,20,20],[180,26,23]],p.waist,p.skin,{steps:12});

  // Reshape the shoulder slope where the yoke rolls into the sleeves.
  const torso=[[157,18,19,-2],[164,25,24],[171,38,27],[177,54,29],
    [182,61,30],[187,63,31],...p.torso.slice(5,-2),[303,53,35]];
  const front=shell(mesh,p,torso,false);
  collar(mesh,p,front);
  bib(mesh,p,front);
  waistband(mesh);
  const drape=shell(lower,p,p.seat,true);
  apron(lower,p,drape);
  b.finish();
  skirt.finish();
}

// The apron, edging and straps sample the same cloth surface, including
// the diagonal creases just above the ties and the flutes of the skirt.
function shell({panel},p,rows,skirt){
  function surface(x,y,s=1){
    let i=1;
    while(i<rows.length-1&&y>rows[i][0])i++;
    const a=rows[i-1],b=rows[i],f=Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])));
    const dim=j=>mix(a[j]||0,b[j]||0,f);
    const t=x/dim(1),v=sqrt(Math.max(0,1-t*t));
    const fold=sin(13*t+.016*y)*sin(10*t-.008*y);
    let depth=dim(2);
    if(skirt)depth+=fold*2.2+1.4*sin(22*t+.004*y);
    else{
      if(s>0)depth+=3.9*bell((y-241)/24)*bell((abs(x)-23)/15);
      depth+=bell((y-269)/20)*(1.6*sin(.34*y+t*5)+1.45*fold);
    }
    return dim(3)+s*v*depth;
  }
  for(const s of sides){
    const atlas=skirt?(s>0?p.atlas.seat:p.atlas.rear):(s>0?p.atlas.shirt:p.atlas.back);
    panel(skirt?20:18,rows.length-1,(u,v,j,i)=>{
      const [h,w]=rows[i],t=sin(PI*(u-.5)),x=w*t;
      const y=h+(skirt?4*(1-t*t)*Math.max(0,(h-464)/42):0);
      const shade=.97-.05*t*t+.032*sin(18*t+h*.025)-.12*bell((h-303)/13)
        -(skirt?.12*bell((h-473)/7):.08*bell((h-204)/10));
      return [x,y,surface(x,h,s),shade,uv(atlas,x,h)];
    },linen,{flip:s<0});
  }
  return surface;
}

function collar({panel,cord,bead},p,front){
  // Wrap a standing collar around the nape, then fold its ends out over
  // the blue V-neck. The corners turn down into separate pointed leaves.
  panel(20,3,(u,v)=>{
    const a=.82+u*(2*PI-1.64),r=20.1+4.8*v;
    return [r*sin(a),156+12*v+4*cos(a),r*cos(a)-2,.94+.07*cos(PI*v)];
  },blue);
  for(const s of sides){
    const lapel=(t,i)=>{
      const [x,y,X,Y]=[[14,161,20,155],[12,168,26,165],[10,174,31,174],
        [9,178,33,182],[12,178,30,190]][i];
      const a=mix(x,X,t),h=mix(y,Y,t);
      return [s*a,h,front(a,h)+2.3+sin(t*PI)*2+(4-i)*.46];
    };
    panel(6,4,(u,v,j,i)=>[...lapel(u,i),.92+.1*sin(PI*u)],blue,{flip:s<0});
    cord([0,1,2,3,4].map(i=>lapel(1,i)).concat([.7,.4,.1,0].map(t=>lapel(t,4))),.62,0x728c96,4);
    const strap=[[34,211,1],[35,193,1],[36,183,1],[38,178,1],[39,174.8,1],
      [39,173,0],[39,175,-1],[38,182,-1],[36,187,-1],[33,195,-1],[25,210,-1],
      [15,230,-1],[7,244,-1],[3,249,-1],[-4,261,-1],[-8,268,-1],[-13,278,-1],[-18,285,-1]];
    function braces(u,i){
      const [a,y,side]=strap[i],d=u-.5,x=s*(a+11*d);
      const h=y+d*(side===-1?5:3.2);
      const rise=2.1+(s>0?2.6*bell((y-253)/19):0);
      return [x,h,side?front(x,h,side)+side*rise:0];
    }
    panel(4,strap.length-1,(u,v,j,i)=>[...braces(u,i),.94+.09*sin(PI*u)],linen,{flip:s>0});
    for(const u of [0,1])cord(strap.map((_,i)=>braces(u,i)),.51,stitch,4);
  }
  for(const y of [192,201])bead(1,y,front(1,y)+.7,1.85,1.85,.9,0xe3d8c7);
}

function bib({panel,cord,bead},p,front){
  const rows=[[206,46],[212,47],[225,48],[239,48],[249,47],[262,46],[273,45],[284,45]];
  function bibPoint(t,i){
    const [h,w]=rows[i],x=t*w,y=h+4*t*t*(1-i/7);
    return [x,y,front(x,y)+2.6];
  }
  panel(16,7,(u,v,j,i)=>{
    const [x,y,z]=bibPoint(2*u-1,i);
    return [x,y,z,.96+.03*cos(x*.4+y*.1),uv(p.atlas.shirt,x,y)];
  },linen);
  panel(16,1,(u,v,j,i)=>{
    const [x,y,z]=bibPoint(2*u-1,i);
    return [x,y,z+.72,1-v*.1];
  },blue);
  for(const s of sides){
    panel(2,7,(u,v,j,i)=>{
      const [x,y,z]=bibPoint(s,i),dx=s*(5*u-4);
      return [x+dx,y,front(x+dx,y)+3.5,1-.17*u];
    },blue,{flip:s<0});
    const [x,y,z]=bibPoint(.87*s,0);
    bead(x,y+3,z+1.7,1.7,1.7,.85,0xdad6ca,s*.55);
  }
  // Raised patch pocket with clipped corners and a stitched return.
  function pocket(u,v){
    const t=u*2-1,x=28+t*(14-3*v**9),y=222+30*v;
    return [x,y,front(x,y)+4.6+sin(u*PI)*1.3-v];
  }
  panel(6,6,(u,v)=>{
    const [x,y,z]=pocket(u,v);
    return [x,y,z,1-.08*v**8,uv(p.atlas.shirt,x,y)];
  },linen);
  const edge=[[0,0],[0,.4],[0,.84],[0,1],[.5,1],[1,1],[1,.84],[1,.4],[1,0]];
  cord(edge.map(pt=>pocket(...pt)),.49,stitch,4);
  cord([0,.25,.5,.75,1].map(u=>pocket(u,.12)),.44,stitch,4);
}

function waistband({panel,bead}){
  const band=[[280,49,36],[281,52,39.5],[283,52,40],[294,53,40],[296,53,40],[297,51,36]];
  panel(32,5,(u,v,j,i)=>{
    const [y,w,d]=band[i],a=2*PI*u;
    return [w*sin(a),y+.8*sin(4*a),d*cos(a),[.66,.99,1,.97,.83,.69][i]];
  },linen,{loop:true});
  for(const s of sides){
    bead(s*18,289,-37.8,4.6,4.6,2,0xa9998a);
    bead(s*18,289,-38.6,3.6,3.6,2,0xede5d9);
  }
}

function apron({panel},p,drape){
  const rows=[[296,49],[309,54],[321,58],[338,62],[356,65],[374,68],
    [396,70],[419,73],[444,76],[458,78],[471,80]];
  function point(t,i){
    const [h,w]=rows[i],x=t*w,y=h-6*t*t*(i/10)**3;
    return [x,y,drape(x,y)+3.6+1.2*sin(11*t+y*.025)];
  }
  panel(20,10,(u,v,j,i)=>{
    const [x,y,z]=point(2*u-1,i);
    return [x,y,z,.99-.03*sin(.17*x-.03*y),uv(p.atlas.seat,x,y)];
  },linen);
  // Blue binding follows all three free edges through the drape animation.
  panel(20,2,(u,v,j,i)=>{
    const [x,y,z]=point(2*u-1,i?10:9);
    return [x,y,z+(i===2?-2:.74),[.94,1,.61][i]];
  },blue);
  for(const s of sides)panel(2,10,(u,v,j,i)=>{
    const [x,y,z]=point(s*(u===0?.95:1),i);
    return [x,y,z+(j===2?-4:1),[.96,1,.69][j]];
  },blue,{flip:s<0});
}

export function medicSleeve(p,l,mats){
  const s=l.side;
  for(const upper of [true,false]){
    const b=modelPart(upper?l.upper:l.elbow,mats);
    const {panel,cord,bead}=detail(b,p,upper?p.shoulder:p.elbow);
    const rows=upper?[[181,2,3],[185,9,10],[191,14,16],[201,16.8,19],
      [215,17,20],[230,17.4,20],[246,18,20],[253,19,21],[260,17,19],
      [265,19,21],[270,18,19],[271,21,22],[273,21,22],[281,21,22]]:
      [[281,21,22],[292,21,22],[294,21,22],[295,20,21],[295,14.8,16],
        [302,14.8,16],[315,14,15],[330,12.5,13],[352,10,11],[373,8.2,8.5]];
    function sleeve(a,i){
      const [y,w,d]=rows[i],t=sin(a);
      const roll=y>=270&&y<=295&&(upper||i<4);
      const f=upper&&y<270?1+(.021+.044*bell((y-255)/13))*sin(6*a+.17*y)*sin(.24*y+2*a):1;
      const h=y+(roll?1.35*t*s:0);
      return [t*w*f-s*Math.max(0,202-y)*.21,h,d*cos(a)*f];
    }
    panel(18,rows.length-1,(u,v,j,i)=>{
      const a=u*2*PI,[x,y,z]=sleeve(a,i);
      const skin=!upper&&i>=4;
      const light=upper?(i===10?.63:.96+.046*sin(a*5+i)):[.97,1,.87,.62,.69,.92,1,1,1,.99][i];
      return [x,y,z,light,uv(p.atlas.arm,sin(a),skin?Math.min(369,Math.max(299,y)):Math.min(y,286))];
    },blue,{loop:true});
    if(upper){
      const seam=[0,.33,.66,1].map(t=>[s*20.9,272+9*t,4-4*t]);
      cord(seam,.65,0x627e88,4);
      bead(s*21,277,6,1,2.25,2.25,0xe5dccc);
    }
    b.finish();
  }
}

export function loafers(p,l,mats){
  const b=modelPart(l.ankle,mats),{panel,cord}=detail(b,p,p.ankle);
  const s=l.side;
  // Cross sections from the back seam to the rounded toe. The opening
  // sits low beneath the ankle bones, with a separate skin surface inside.
  const profile=[[-23,5,676,675],[-21,12,677,676],[-16,14,680,679],
    [-8,16,684,683],[3,16,687,686],[12,16,689,686],[19,17,690,675],
    [26,18,691,674],[34,19.5,692,678],[44,20,693,685],[53,19.5,694,687],
    [61,17,695,688],[66,12,696,691],[69,6,696,694],[70,.1,696,696]];
  function upper(t,i){
    const [z,w,y,h]=profile[i],lip=i<6;
    const arch=lip?1.4*t*t:(y-h)*(1-sqrt(Math.max(0,1-t*t)));
    return [w*t-s*1.8*bell((z-53)/19),h+arch,z];
  }
  panel(12,profile.length-1,(u,v,j,i)=>{
    const t=2*u-1,[x,y,z]=upper(t,i);
    const shade=i<6?(i>1&&abs(t)<.84?.47:.91):.99-.08*t*t;
    return [x,y,z,shade];
  },p.shoe);
  loft(b,p,[[668,8,10],[678,10.8,13.8,.1],[684,11.7,17,3],[691,13.5,24,7]],p.ankle,p.skin,{steps:9});
  const perimeter=[...profile.map((_,i)=>[1,i]),...profile.map((_,i)=>[-1,profile.length-1-i])];
  function edge(j,i){
    const [t,k]=perimeter[j],[x,h,z]=upper(t,k);
    const lift=2*bell((z-70)/10);
    const y=[h,h+1.8,701-lift,704-lift,705-lift,707-lift,714-lift-5*bell((z-10)/17),714-lift-5*bell((z-10)/17)][i];
    const w=[1,1.04,1.03,1,.99,1.043,1.023,.01][i];
    return [x*w,y,z,[.98,1,.94,.7,.84,.96,.84,.61][i]];
  }
  for(const sole of [false,true])panel(perimeter.length,sole?3:4,(u,v,j,i)=>{
    const [x,y,z,shade]=edge(j,sole?i+4:i);
    return [x,y,z,shade];
  },sole?0xcfc5b7:p.shoe,{loop:true,flip:true});
  cord([upper(-1,0),[0,675,-23.4],upper(1,0)],1.07,0xf2ece5,5);
  const rim=perimeter.map((_,j)=>edge(j,4));
  cord([...rim,rim[0]],.78,0xaea294,4);
  // A short block heel leaves daylight beneath the instep.
  panel(14,3,(u,v,j,i)=>{
    const a=u*PI*2,r=[1,1,.96,.01][i];
    const square=x=>Math.sign(x)*abs(x)**.57;
    return [r*15.5*square(sin(a)),[705,712,714,714][i],-11+r*12*square(cos(a)),1-v*.26];
  },0xc9bfb1,{loop:true});
  for(const t of sides){
    cord([0,1,2,3,4,5,6,7].map(i=>upper(t,i)),1.07,0xf2ece5,5);
    cord([[t*12,678,-21],[t*12.4,689,-21],[t*12,704,-21]],.64,stitch,4);
  }
  // Broad leather saddle and its stitched edge over the vamp.
  panel(12,3,(u,v,j,i)=>{
    const [x,y,z]=upper(2*u-1,6+i);
    return [x*1.035,y-1.05,z,[.85,1,.99,.8][i]];
  },0xe7e0d8);
  cord(Array.from({length:13},(_,j)=>{
    const [x,y,z]=upper(j/6-1,9);
    return [x*1.035,y-1.22,z];
  }),.65,stitch,4);
  b.finish();
}
