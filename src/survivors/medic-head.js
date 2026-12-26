import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";

const {abs,cos,sin,sqrt,exp,PI}=Math;
const sides=[-1,1];
const bell=(u,v=0)=>exp(-u*u-v*v);
const mix=(a,b,v)=>a+(b-a)*v;

export function medicHead(head,mats,p){
  const b=modelPart(head,mats),mesh=detail(b,p,p.chin);
  portrait(mesh,p);
  hair(mesh,p);
  cap(mesh,p);
  b.finish();
  // The chignon is pinned to the skull, independent of the ponytail pivot.
  return pivot(head,"hair",0,.194,-.096);
}

function portrait({panel,bead},p){
  // Horizontal sections through the brow, eyelids, nose, lips and jaw.
  // Contract the back of the jaw towards the chin below the earlobes.
  const rows=[
    [72,14,19,-4],[78,22,28,-4],[84,26,33,-4],[91,28,35,-4],
    [98,29,36,-4],[103,29,36,-4],[106,28.8,35.8,-4],[109,28.6,35.4,-4],
    [111,28.7,35,-4],[112.5,28.8,35,-4],[114,29,35,-4],[115.5,29.2,35,-4],
    [117,29.4,35,-4],[119,29.6,35.4,-4],[122,29.5,35.6,-4],[125,29,35.4,-4],
    [127,28.5,35.1,-4],[129,28,34.6,-3.6],[130.5,27.5,34,-3.3],[132,27,33,-2.8],
    [133.5,26.5,32,-2],[136,25.6,30,0],[138,24.7,28.6,1.6],[139.5,24,27,3.1],
    [141,23,25.5,4.6],[142.5,22,24,6],[144,20.9,22,7.8],[146,19.2,19,10],
    [148.5,16.6,16,13],[151,14,13,16],[153.5,10.3,10,18],[155.4,6,7,19],[156.2,.1,.1,20]
  ];
  function relief(x,y){
    const a=abs(x),lid=y-114+.084*(a-12),lip=y-141+.009*a*a;
    return 1.18*bell((a-12)/10,(y-106)/4)-2.7*bell((a-12)/9,lid/5.6)
      +1.46*bell((a-12)/6,lid/2.9)-.27*bell((a-12)/6,(lid+3.4)/1.2)
      +1.28*bell((a-17)/9,(y-123)/6.7)-.88*bell((a-21)/6,(y-134)/8)
      +4.7*bell(a/4.15,(y-121)/11)+6.35*bell(a/4.5,(y-129)/3.85)
      +3.1*bell((a-4.6)/2.1,(y-130.6)/2.35)-1.08*bell((a-3.5)/1.35,(y-132)/1.1)
      +1.65*bell(a/11,(y-138)/5)-.39*bell(a/1.48,(y-136)/2.7)
      +bell(a/8.3)*(1.37*bell((lip+1.45)/1.34)-.53*bell(lip/.69)
        +1.61*bell((lip-1.55)/1.72)-.46*bell((lip-5)/1.74)+1.36*bell((lip-9)/3.6));
  }
  // Denser samples across the bridge and nostrils than at the temples.
  const samples=[0,1.45,2.9,4.3,5.9,7.4,9,10.7,12.5,14.3,16,17.8,19.6,21.6,23.6,25.4,27,28,28.7,29];
  const mid=samples.length-1;
  panel(2*mid,rows.length-1,(u,v,j,i)=>{
    const [y,w,d,z]=rows[i],x=Math.sign(j-mid)*samples[abs(j-mid)]*w/29;
    const t=sqrt(Math.max(0,1-(x/w)**2)),depth=z+d*t**.77+t*relief(x,y);
    const light=1-.14*(x/w)**6-.22*bell((y-80)/12)-.15*bell((y-133)/1.7,x/7)
      -.07*bell((abs(x)-12)/9,(y-110)/4)-.17*bell((y-157)/4)+.009*sin(x*3+y);
    return [x,y,depth,light,uv(p.atlas.face,x,y)];
  },p.skin);
  panel(10,rows.length-1,(u,v,j,i)=>{
    const [y,w,d,z]=rows[i];
    return [w*cos(u*PI),y,z-d*sin(u*PI),.78+.08*cos(PI*v)];
  },p.skin);
  for(const s of sides){
    const outline=[[0,-8],[4,-9],[6,-7],[7,-3],[6,2],[4,7],[2,10],[-1,10],[-3,7],[-4,1],[-3,-5]];
    panel(outline.length,7,(u,v,j,i)=>{
      const [x,y]=outline[j],r=[.01,.4,.61,.74,.9,1,.89,.01][i];
      return [s*(28+x*r),120+y*r,-.8*x*r+[2,4,6,5,7,5,1,-4][i],
        [.52,.69,1,.79,1.07,.88,.78,.66][i]];
    },p.skin,{loop:true,flip:s<0});
    bead(28.5*s,121,5,1.9,2.6,1.6,p.skin);
  }
}

function hair({panel,cord},p){
  const comb=(u,v)=>uv(p.atlas.hair,u*2-1,v);
  // A continuous hairline beneath the parted locks, with a notch over
  // each ear. Close the nape against the neck behind the bun.
  panel(40,9,(u,v,j,i)=>{
    const a=(2*u-1)*PI,t=abs(a);
    const edge=83+27*(1-exp(-((t/1.08)**2)))+32/(1+exp(17*(1.76-t)));
    const y=mix(68,edge,v),d=Math.max(0,(y-111)/33);
    const r=sqrt(Math.max(.005,1-(Math.max(0,104-y)/36)**2))*(1-.31*d*d)-.11*v**38;
    return [32.5*r*sin(a),y,-5+39*r*cos(a),.68+.18*sin(PI*v)-.16*d,comb(u,v)];
  },p.hair,{loop:true});
  for(const s of sides){
    // The two edges of a sweep run from the part over the temples and
    // turn behind the ears. Hair UVs follow the sweep, not world height.
    const sweep=[
      [.17,84,30, .07,71,17],[5,85,30.3, 9,71,15],[10,88,30.8, 17,73,13],
      [15,93,29.8, 24,77,10],[19,99,28, 29,82,5],[23,105,24, 32,88,-1],
      [26,110,19, 33,94,-8],[28,115,13, 33,99,-15],[30,115,7, 31,103,-23],
      [32,110,1, 27,106,-31],[32,110,-6, 21,109,-38],[30,117,-12, 15,111,-42],
      [26,127,-17, 9,116,-43],[20,132,-23, 4,120,-42],[12,133,-31, .1,124,-39]
    ];
    panel(12,sweep.length-1,(u,v,j,i)=>{
      const [x,y,z,X,Y,Z]=sweep[i],a=v*3.52;
      const lift=sin(PI*u)**.65*(3.6+.51*sin(24*u+5*v)+.33*cos(38*u))-.48;
      const shade=.68+.35*sin(PI*u)**.5+.12*sin(22*u+v*4)+.14*sin(v*19)-.2*v;
      return [s*(mix(x,X,u)+lift*sin(a)),mix(y,Y,u)-lift*(1-v)+s*.48*sin(v*7),
        mix(z,Z,u)+lift*cos(a),shade,comb(u,v)];
    },p.hair,{flip:s<0});
    // Fine wisps follow the cheek and lift away from the jaw at the tip.
    for(let k=0;k<3;k++){
      const d=k*.9;
      cord([[s*20,99,27,1.28],[s*(24+d),107,23-d,1.07],[s*(28+d),115,18-d,.84],
        [s*(28.3+d),124,16-d,.57],[s*(28.6+d),134,17+d,.34],
        [s*(26+3*d),143+s*2-k,20+d,.07]],1,k===0?0x2c1d19:0x432c21,4);
    }
  }
  // Radiating, twisted folds roll back into a small central hollow.
  const coil=[[.46,-34],[.79,-38],[.97,-44],[1,-50],[.93,-55],[.74,-59],
    [.52,-61],[.35,-60],[.22,-58],[.11,-55],[.01,-54]];
  panel(40,coil.length-1,(u,v,j,i)=>{
    const [r,z]=coil[i],a=2*PI*u+1.55*v,fold=cos(24*PI*u)+.46*sin(14*PI*u);
    return [20.5*r*sin(a)*(1+.047*fold),124+20*r*cos(a)*(1+.06*fold),
      z-fold*sin(PI*v),.84+.18*fold-.36*v**4,comb(u,v)];
  },p.hair,{loop:true});
}

// The front band is an arch of folded cloth, with a narrow turned-under
// edge. Each row gives the top and bottom of the band around one temple.
const band=[
  [0,55,14, 0,74,34],[5,55.2,14, 5,74.4,33.9],[10,55.7,13.7, 10,75.5,33.4],
  [15,56.6,13.2, 15,77.4,32.6],[20,57.7,12.4, 20,80.1,31.1],[25,59,11, 25,84,29],
  [29,60.6,9.5, 29,88.5,26.7],[32,63,7, 32.5,94,23.5],[35,66.5,3, 35,99,19],
  [38,70.6,-1.5, 36.8,103.4,14],[41,75,-7, 38,107,8],[44,80,-13, 38.8,110,1],
  [47,85,-20, 39,112,-6],[49,90,-27, 39,113,-11],[50.5,94,-33, 38.8,112,-16]
];
function cap({panel,cord,bead},p){
  const white=0xeee9e4,last=band.length-1;
  function fold(s,j,v,inset=0){
    const [x,y,z,X,Y,Z]=band[j],t=j/last,bow=sin(PI*v)*1.3-inset;
    return [s*(mix(x,X,v)+bow*sin(t*1.58)),mix(y,Y,v)+inset*(1-v)*.46,
      mix(z,Z,v)+bow*cos(t*1.58)+8*(1-v)*Math.max(0,1-t*t*2.2)];
  }
  for(const s of sides){
    panel(last,8,(u,v,j,i)=>{
      const t=i<7?i/6:1;
      return [...fold(s,j,t,i===7?.9:i===8?4:0),i===8?.53:i===7?.81:.95+.043*cos(j*.8),
        uv(p.atlas.cap,s*u,t)];
    },white,{flip:s<0});
    for(const v of [0,1])cord(band.map((_,j)=>fold(s,j,v)),.51,0xe4dbd4,4);
    // Back wings fold diagonally down to the fastening above the bun.
    function wing(u,v){
      return [s*(32+5*v)*sin(u*PI/2),mix(84-25*u**1.2,91+21*u*u,v),
        -49+23*u**3+9*u**9+v*(2-2*u)];
    }
    const span=12;
    panel(span,5,(u,v,j,i)=>{
      const [x,y,z]=wing(u,Math.min(1,v*1.25));
      return [x,y,z+(i===5?9:0),i===5?.46:.9+.08*cos(u*8)];
    },white,{flip:s>0});
    cord(Array.from({length:span+1},(_,j)=>wing(j/span,0)),.52,0xf7f1eb,4);

    // Join the band, inverted side pleat and back wing along shared
    // boundaries. The roof wraps over the part and under the folded wings.
    const corner=7;
    const pleat=v=>[fold(s,last,v),[s*mix(40,38,v),mix(84,112,v),mix(-29,-17.8,v)],
      [s*mix(36,37,v),mix(71,111,v),mix(-25,-19,v)],wing(1,v)];
    panel(3,6,(u,v,j)=>[...pleat(v)[j],[.91,.54,.8,.95][j]],white,{flip:s<0});
    const rim=band.slice(corner,last).map((_,j)=>fold(s,j+corner,0)).concat(pleat(0));
    const apex=wing(1,0);
    panel(rim.length-1,1,(u,v,j)=>[...(v?apex:rim[j]),.94-.22*sin(PI*u)],white,{flip:s>0});
    const crown=(x)=>[s*x,55.5+3.5*(x/32)**4,-17];
    panel(corner,4,(u,v,j)=>{
      const front=fold(s,j,0),rear=crown(abs(front[0]));
      return front.map((a,k)=>mix(a,rear[k],v));
    },white,{flip:s>0});
    panel(span,5,(u,v)=>{
      const edge=wing(u,0),top=crown(abs(edge[0]));
      return [edge[0],mix(top[1],edge[1],v*v),mix(top[2],edge[2],sin(v*PI/2)),1-.27*v];
    },white,{flip:s>0});
  }
  bead(0,86,-49.5,3.7,3.7,1.4,0xb8aca1);
  bead(0,86,-50.3,3.1,3.1,1.4,0xeee6dc);
}
