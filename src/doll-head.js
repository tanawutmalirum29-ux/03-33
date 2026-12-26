import * as T from "three";
import { faceUV } from "./doll-atlas.js";
import { bead, china, linen, patch, profile, sides, stitch } from "./doll-geometry.js";

const { PI, sin, cos, abs, sqrt, max, exp }=Math;
const lerp=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep;
const face=[
  [-.114,.001,.003,.058],[-.111,.024,.026,.053],[-.102,.045,.049,.043],
  [-.091,.058,.065,.034],[-.080,.069,.078,.026],[-.071,.077,.084,.023],
  [-.064,.081,.088,.021],[-.057,.085,.092,.017],[-.048,.089,.096,.014],
  [-.041,.092,.098,.012],[-.036,.094,.100,.010],[-.031,.095,.102,.009],
  [-.024,.097,.104,.007],[-.016,.099,.106,.005],[-.006,.101,.107,.003],
  [.009,.102,.108,.002],[.021,.102,.109,.001],[.035,.102,.110,0],
  [.056,.101,.110,-.001],[.080,.096,.103,-.005],[.103,.082,.088,-.009],
  [.126,.055,.063,-.012],[.141,.003,.006,-.012]
];
const bump=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2));
const smile=x=>-.064+.011*(x/.066)**2+.0013*sin(x*90);

// All overlaid features sample the same relief as the mask. In particular
// the stitches turn round the cheeks instead of bridging a flat plane.
function depth(x,y){
  let i=1;
  while(i<face.length-1&&face[i][0]<y)i++;
  const a=face[i-1],b=face[i],t=(y-a[0])/(b[0]-a[0]);
  const w=lerp(a[1],b[1],t),d=lerp(a[2],b[2],t);
  const front=sqrt(max(0,1-(x/w)**2)),u=abs(x);
  const relief=-.009*bump(u-.043,y-.008,.027,.023)
    +.006*bump(u-.051,y+.026,.030,.020)
    +.004*bump(u-.045,y-.037,.036,.015)
    +.011*bump(x,y+.009,.013,.042)
    +.022*bump(x,y+.030,.012,.012)
    +.013*bump(u-.012,y+.036,.008,.008)
    -.005*bump(u-.009,y+.041,.004,.005)
    +.005*bump(x,y+.065,.034,.013)
    -.002*bump(x,y-smile(x),.050,.003)
    +.005*bump(x,y+.094,.025,.010);
  return lerp(a[3],b[3],t)+front*(d+relief);
}

function mask(p){
  profile(p,face,48,china,"face",([,y],a,i)=>{
    a-=.59*sin(a);
    const [,w,d,z]=face[i],x=w*sin(a),u=abs(x);
    const shade=.99-.43*bump(u-.043,y-.008,.033,.032)
      -.27*bump(u-.009,y+.041,.009,.005)-.18*bump(x,y+.078,.041,.005)
      -.31*smooth(u,.065,.102)-.34*smooth(y,.045,.093)-.18*smooth(-y,.086,.114);
    return [x,y,cos(a)>0?depth(x,y):z+d*cos(a),shade,...faceUV(x,y)];
  });
  for(const s of sides){
    const x=s*.010,y=-.040;
    bead(p,x,y,depth(x,y)+.0004,.0034,.0026,.002,0x49342a,8,4);
  }
  const seam=[];
  for(let j=-10;j<=10;j++){
    const x=j*.0069,y=smile(x);
    seam.push([x,y,depth(x,y)+.0008]);
  }
  p.tube(seam,.0019,.0014,0x291716,"plain",24,5);
  for(let i=-6;i<=6;i++){
    const x=.0098*i+.0012*sin(i*8),y=smile(x),r=.009+.004*cos(5*i+.2);
    const dx=.004*sin(3.7*i+.5)-.001;
    const at=(t,k=0)=>{
      const a=x+dx*t,b=y+r*t;
      return [a,b,depth(a,b)+k];
    };
    p.tube([at(-1,-.001),at(-.64,.0018),at(0,.0037),at(.61,.002),at(1,-.001)],
      .0014,.00085,0x361f19,"plain",6,4);
  }
}

function button(parent,side,{joint,paint}){
  const left=side<0,x=.043*side,y=left?.009:.007;
  const eye=joint(parent,left?"eye.button.L":"eye.button.R",x,y,.1015);
  eye.rotation.set(-.035,.40*side,left?-.16:.11);
  const p=paint(eye),r=left?.026:.0245;
  // Dish, bevel, polished lip and dark recessed centre in one lathed piece.
  const rim=[[.70,-.010,.5],[.98,-.004,.65],[1,.003,.82],[.94,.006,1.42],
    [.83,.0064,1.22],[.74,.003,.52],[.62,.0025,.86],[0,.002,.66]];
  patch(p,24,rim.length-1,0x282425,null,(u,v,j)=>{
    const [w,z,l]=rim[j],a=2*PI*u;
    return [-sin(a)*r*w,cos(a)*r*w,z,l*(.92+.16*cos(a-.6))];
  },true);
  const d=.008;
  for(const a of sides)for(const b of sides){
    p.part(new T.CircleGeometry(.0035,9),a*d,b*d,.0028,0x080506);
  }
  for(const s of sides){
    const z=s<0?.0063:.0087;
    p.tube([[-d,-s*d,.002],[-d*.8,-s*d*.78,.005],[0,0,z],[d*.83,s*d*.79,.005],[d,s*d,.002]],
      .0015,.00125,0xc29c7b,"plain",7,5);
    p.tube([[-d,-s*d,.003],[0,.0004,z+.0011],[d,s*d,.003]],.00055,.0003,0xe3c5a7,"plain",5,3);
  }
  p.finish();
  return eye;
}

function bob(p){
  // The lower edge turns back towards the neck. The opening follows the
  // cheekbones, then narrows towards the off-centre part at the crown.
  const rows=[
    [-.114,.073,.070],[-.137,.125,.118],[-.117,.145,.137],[-.076,.158,.147],
    [-.024,.150,.145],[.033,.137,.138],[.079,.128,.130],[.116,.110,.112],
    [.144,.075,.079],[.153,.024,.034],[.154,.001,.002]
  ];
  // Solid inner bob behind the face. The hairline curves up sharply at
  // the temples and turns under at the nape, closing the gaps between locks.
  const inner=[[-.099,.029,.031],[-.123,.083,.084],[-.127,.119,.111],
    [-.090,.144,.127],[-.025,.139,.135],[.046,.126,.132],
    [.094,.115,.130],[.136,.083,.084],[.149,.001,.001]];
  profile(p,inner,40,0x332521,"hair",([x,y,z],a,j)=>{
    const arch=smooth(cos(a),.57,.88);
    const rise=max(0,.078-y)*arch;
    const r=1+.026*sin(16*a+j*.42);
    return [x*r,y+rise+.005*sin(21*a)*(1-arch),z*r-.009,
      .76+.17*cos(17*a),.5+a/(2*PI),j/8];
  });
  function curtain(u,j,extra=0){
    const [y,w,d]=rows[j],f=1-smooth(y,.038,.139);
    const angle=.27+.48*f+.040*sin(u*19+j*.53);
    const a=angle+u*(2*PI-2*angle)+.044*sin(j*1.2+u*24)*f;
    const wave=sin(u*98+.8*j)+.52*sin(u*165-j*.4);
    const r=wave*.004+extra;
    const end=(.009*cos(u*66)+.008*sin(109*u))*max(0,1-j/4);
    return [(w+r)*sin(a)+.016*(1-f),y+end,(d+r)*cos(a)-.012,
      (j===0?.47:.91)+.16*wave,u,.02+.95*(y+.137)/.291];
  }
  patch(p,54,rows.length-1,0x48352e,"hair",(u,v,j)=>curtain(u,j));
  // Stagger real locks over the shell so their tips break the silhouette.
  for(let i=0;i<23;i++){
    const center=(i+.36+.10*cos(i*17))/23;
    patch(p,3,7,0x493830,"hair",(u,v,j)=>{
      const width=(j?.027:.002)*(1+.26*sin(i*11));
      const s=center+(u-.5)*width*2+.009*cos(i+v*7);
      const [x,y,z]=curtain(s,Math.max(1,j),.005+.009*sin(u*PI)+.004*sin(9*v+i));
      return [x,y-(j?0:.010+.009*cos(i*39)),z,.62+.54*sin(PI*u),.08+.034*i+u*.092,v];
    });
  }
  // Sweep fringe out from the part. Shorter fine wisps leave both eyes clear.
  for(const side of sides)for(let i=0;i<7;i++){
    const t=i/6;
    const lock=(u,v)=>{
      const root=.005*side+.025,spread=(side<0?.142:.102);
      const tip=.007+spread*t*.83;
      const width=(.002+.034*sin(v*PI*.81))*(u-.5);
      const x=root*v+side*(tip*(1-v)+.005*sin(v*PI)*(1-t))+width;
      const y=lerp(.055+.019*cos(t*8+side)-.059*t**5,.146,v)+.006*sin(v*PI)*side;
      const z=.012+sqrt(max(0,1-(x/.151)**2-(y/.17)**2))*.129+.005*sin(u*PI)+.0019*i;
      return [x,y,z,.55+sin(PI*u)*.51,.08+.12*i+u*.10,v];
    };
    patch(p,3,7,0x47332d,"hair",lock);
    if(i%2===0){
      const path=Array.from({length:7},(_,j)=>{
        const [x,y,z]=lock(.55,j/6);
        return [x+.004*cos(j+i),y-.007*(1-j/6),z+.002];
      });
      p.tube(path,.00028,.001,0x251915,"plain",8,3);
    }
  }
  // Flyaways bridge the layered fringe without hiding the brow cracks.
  for(let i=0;i<9;i++){
    const t=i/8;
    p.tube([[.028,.128,.104],[.021-.036*t,.102,.123],
      [.012-.066*t,.077,.125-.009*t],[.018-.094*t,.055+.008*sin(i*3),.119-.013*t],
      [.020-.101*t,.046+.013*cos(i*2),.113-.013*t]],.001,.00016,
      [0x281c18,0x49362d,0x352521][i%3],"plain",8,3);
  }
  // Loose, curling ends beside the ears break up the cut of the wig.
  for(const s of sides)for(let i=0;i<5;i++){
    const off=i*.008;
    patch(p,3,7,0x49322a,"hair",(u,v)=>{
      const wave=sin(7*v+1.1*i);
      const x=.087+off+.018*sin(PI*v)+.008*wave;
      const width=.018*sin(.08+v*2.92);
      return [s*x+width*(u-.5),-.132+v*.238+.009*sin(i*4+s),
        .072-off+.009*wave+.010*sin(PI*v),.67+.41*sin(u*PI),.1+i*.15+u*.059,v];
    });
  }
  for(const s of sides)for(let i=0;i<6;i++){
    const t=i/5;
    p.tube([[.085*s,.109,.048],[s*(.103+t*.029),.049,.096-t*.085],
      [s*(.119+t*.047),-.037,.083-t*.079],[s*(.126+t*.048),-.096,.070-t*.078],
      [s*(.104+t*.046),-.135+.013*sin(i*8),.050-t*.075]],
      .0017,.00025,[0x211815,0x584039,0x2d1d17][i%3],"plain",9,3);
  }
}

function cap(p){
  // Folded rear pouch, with a separate flared, double-sided starched band.
  profile(p,[[.099,.111,.100,-.030,.73],[.140,.124,.102,-.031],
    [.172,.115,.087,-.025,.93],[.179,.083,.051,-.02],[.181,.001,.001,-.02]],18,linen,"linen",
    ([x,y,z,l,u,v],a,i)=>[x,y+.006*cos(a*3)*(1-i/4),z,l,u,.2+.5*v]);
  const edge=(u,v,back=0)=>{
    const a=(u-.5)*2.61,k=sin(a);
    return [(.130+.033*v)*k,.079+.051*cos(a)+v*(.070+.012*k*k),
      (.133+.008*v)*cos(a)-.008-back,1,.035+.93*u,.10+.32*v];
  };
  patch(p,26,3,linen,"linen",(u,v)=>edge(u,v));
  patch(p,26,2,0xbfaea2,"linen",(u,v)=>edge(1-u,v,.006));
  patch(p,26,1,0xe3d4c9,null,(u,v)=>edge(u,1,v*.006));
  for(const side of sides){
    const u=side<0?0:1;
    patch(p,1,2,linen,null,(f,v)=>edge(u,v,.006*(side<0?1-f:f)));
  }
  patch(p,26,1,0x853738,"linen",(u,v)=>{
    const pt=edge(u,.625+.137*v,-.0014);pt[0]*=1.008;return pt;
  });
  for(const t of [.055,.945]){
    const path=Array.from({length:25},(_,j)=>edge(j/24,t,-.0014).slice(0,3));
    p.tube(path,.00078,.00078,stitch,"plain",26,3);
  }
}

export function dollHead(head,tools){
  const p=tools.paint(head);
  mask(p);
  // The bob stays in the head batch. Only this interval may move relative
  // to the skull, leaving the cap, porcelain and stitches rigid.
  const start=p.vertexCount();
  bob(p);
  const end=p.vertexCount();
  cap(p);p.finish();
  const buttons=sides.map(s=>button(head,s,tools));
  const tongue=tools.joint(head,"tongue",0,smile(0),depth(0,smile(0))+.002);
  const tg=tools.paint(tongue);
  bead(tg,0,0,.023,.018,.0065,.031,0xa45a58,14,8);
  tg.tube([[0,.005,.005],[0,.006,.025],[0,.005,.042]],.0012,.0008,0x713a3b,"plain",6,4);
  tg.finish();tongue.visible=false;tongue.scale.z=.01;
  return {buttons,tongue,bobRange:{start,end}};
}
