import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";

const {abs,cos,sin,exp,sqrt,PI}=Math;
const sides=[-1,1];
const gauss=(a,b=0)=>exp(-a*a-b*b);
const mix=(a,b,v)=>a+(b-a)*v;

export function elderHead(head,mats,p){
  const b=modelPart(head,mats),mesh=detail(b,p,p.chin);
  portrait(mesh,p);
  silverHair(mesh,p);
  baseballCap(mesh,p);
  shades(mesh);
  b.finish();
  return pivot(head,"hair",0,.194,-.096);
}

function portrait({panel,cord,bead},p){
  // Jaw recedes towards the neck below the ears. Closely spaced stations
  // define the alae, lip line and mentolabial fold on the front only.
  const rows=[
    [33,26,30,-4],[45,34,41,-4],[57,37,44,-4],[62,37,44,-4],
    [67,37,44,-4],[70,37,44,-4],[73,37,44,-4],[76,37,44,-4],
    [80,37,44,-4],[84,37.5,44,-4],[87,38,44,-4],[90,38,44,-3.5],
    [93,37.5,44,-3.5],[96,37,44,-3.5],[98,36.7,44,-3.5],[100,36,43.5,-3],
    [101.5,35.5,43,-2.5],[103,35,42,-1.6],[106,34,41,0],[109,33.5,40,1.4],
    [111.5,33,39,2.5],[113,32.7,38,3],[114.5,32.3,37,4],[116,32,36,5],
    [118,31.2,34,6],[120,30.3,32,7.4],[122,29.5,30,9.6],[125,28,27,13.3],
    [129,25,23,17.5],[133,21,18,21],[136,16,12,24],[138,9,6,25],[138.4,.1,.1,25]
  ];
  function relief(x,y){
    const a=abs(x),smile=9+.56*(y-99)-.01*(y-99)**2;
    return 3.1*gauss((a-14)/11,(y-72)/4) - 3.5*gauss((a-16)/10,(y-81)/5)
      +2.4*gauss((a-17)/8,(y-86)/2.4) + 4*gauss((a-23)/9,(y-91)/6.7)
      -2.3*gauss((a-26)/6,(y-105)/10) + 2.8*gauss((a-22)/6,(y-115)/10)
      -2.1*gauss((a-smile)/1.7,(y-111)/11) + 1.6*gauss((a-smile-3)/2.3,(y-111)/10)
      +7.6*gauss(a/4.5,(y-87)/13) + 10.5*gauss(a/6.3,(y-97)/5.4)
      +6*gauss((a-7)/3.3,(y-98.6)/3.5) - 2.1*gauss((a-5)/2,(y-101)/1.2)
      +1.9*gauss(a/13,(y-108)/6) - .78*gauss(a/1.6,(y-107)/3)
      +gauss(a/12)* (2.1*gauss((y-112.5)/1.4)-1.3*gauss((y-114.5)/.85)
        +2.6*gauss((y-116.2)/1.8)-1.5*gauss((y-120)/1.65)+2.3*gauss((y-128)/5));
  }
  function front(x,[y,w,d,z]){
    const v=sqrt(Math.max(0,1-(x/w)**2));
    return z+d*v**.8+relief(x,y)*v;
  }
  function skin(x,y){
    const i=rows.findIndex(r=>r[0]>=y),a=rows[i-1],b=rows[i];
    return mix(front(x,a),front(x,b),(y-a[0])/(b[0]-a[0]));
  }
  const samples=[0,1.8,3.5,5.1,6.9,8.6,10.6,13,15,17,19,21.5,24,27,30,33,35.5,37.3,38];
  panel(36,rows.length-1,(u,v,j,i)=>{
    const [y,w]=rows[i],x=Math.sign(j-18)*w*samples[abs(j-18)]/38;
    const light=1-.18*(x/w)**4-.19*gauss((y-61)/10)-.1*gauss((y-90)/4)
      -.16*gauss((y-102)/1.6,x/10)-.14*gauss((abs(x)-17)/2.1,(y-112)/8)
      -.25*gauss((y-138)/5)+.035*cos(x*1.23+y*.83);
    return [x,y,front(x,rows[i]),light,uv(p.atlas.face,x,y)];
  },p.skin);
  const back=rows.filter((_,i)=>i%3===0||i===rows.length-1);
  panel(12,back.length-1,(u,v,j,i)=>{
    const [y,w,d,z]=back[i],a=u*PI;
    return [w*cos(a),y,z-d*sin(a),.8+.05*sin(a)];
  },p.skin);
  for(const s of sides){
    // Ear rim, concha and antihelix, viewed from both the front and side.
    const rim=[[0,-10],[6,-11],[9,-8],[10,-3],[9,2],[7,8],[5,13],[2,16],[-2,15],[-4,10],[-3,3],[-3,-4]];
    panel(rim.length,8,(u,v,j,i)=>{
      const [a,h]=rim[j],r=[.01,.35,.56,.72,.86,1,.87,.5,.01][i],x=a*r;
      return [s*(37+x),88+h*r,2+x*-.68+[2,4,7,6,8,5,0,-3,-4][i],
        [.44,.62,.98,.75,1.16,.93,.68,.72,.67][i]];
    },p.skin,{loop:true,flip:s<0});
    bead(s*36,90,5,2.2,3,2.65,p.skin);
    const nostril=skin(5,100.7);
    bead(s*5,100.7,nostril+.16,2.6,.96,1.32,0x351812,s*.36,s*.24,.33);
    // Greying brow with a low inner corner and a raised arch.
    panel(10,3,(u,v)=>{
      const x=s*(4+23*u),y=71.7-2.8*sin(PI*u)+v*(1+3*sin(PI*u)**.6);
      return [x,y,skin(x,y)+.3+1.3*sin(v*PI),.51+.19*v,uv(p.atlas.hair,u*s,v*.32)];
    },p.hair,{flip:s<0});
    const whisker=(u,v)=>{
      const x=s*(.05+14.1*u+v*(.12+3.1*u)),y=102.7+5.8*u*u+v*(9+.6*u+.51*u*u);
      return [x,y,skin(x,y)+.26+(.27+3.16*sin(v*2.85))*(1-u**4)];
    };
    panel(14,6,(u,v,j)=>{
      const [x,y,z]=whisker(u,v);
      return [x,y+v**4*.43*sin(j*4),z,.65+.38*sin(v*PI)-.17*u,uv(p.atlas.hair,s*u,.23+v*.53)];
    },p.hair,{flip:s<0});
    for(let i=0;i<12;i++){
      const t=(i+.33)/12;
      const path=[.07,.42,.74,.99].map(v=>{
        const [x,y,z]=whisker(t,v);
        return [x+s*v*v*.83,y+(i%3)*v*.4,z+.14,.24*(1-v*.87)];
      });
      cord(path,.25,i%3===0?0x655853:0xb2aaa1,3);
    }
  }
}

function silverHair({panel},p){
  // The crown is bare under the cap. Start the nape high enough to fill
  // the adjustment opening, then comb the temples back around each ear.
  for(const s of sides){
    function lock(u,v){
      const a=.82+(PI-.82)*u+.19*v*(1-u);
      const top=54-2*u,edge=74+48/(1+exp(18*(.39-u)))+4*u;
      const y=mix(top,edge,v);
      const taper=Math.max(0,(y-88)/39);
      const r=1-.31*taper**1.65+.013*sin(u*103-v*2)*v+.011*cos(58*u+v);
      const crown=1-.09*(1-v)**3;
      return [s*40.2*sin(a)*r*crown,y,-4+47.5*cos(a)*r*crown];
    }
    panel(26,9,(u,v)=>{
      const [x,y,z]=lock(u,v);
      return [x,y,z,.54+.41*sin(PI*v*.95)-.08*cos(58*u),uv(p.atlas.hair,2*u-1,v)];
    },p.hair,{flip:s<0});
    // Feathered sideburns. Root widths taper before the glasses' arms;
    // tips bend into the cheek rather than ending in a horizontal shelf.
    for(let i=0;i<6;i++){
      panel(4,5,(u,v)=>{
        const t=(i+u*1.56)/7,a=.79+.55*t+.18*v+.07*sin(PI*v);
        const y=57+6*t+v*(18+17*gauss((t-.62)/.25)+sin(i*9)*2);
        const r=37.9+2.5*sin(PI*v)+sin(PI*u)-v**6*2.8;
        return [s*r*sin(a),y,-3+1.21*r*cos(a),.77+.27*sin(PI*u)-.2*(1-v)**6,
          uv(p.atlas.hair,(i+u)*.23-.8,v)];
      },p.hair,{flip:s<0});
    }
  }
}

function baseballCap({panel,cord,bead},p){
  // Six shaped panels, an arched rear opening and a rolled lower welt.
  // Last column blends in the sloping band as the dome turns vertical.
  const crown=[[19,2,2,0],[20,13,15,0],[22.7,24,27,.07],[27,31,35,.18],
    [33,36.6,42,.32],[40,40,46,.53],[47,42,48.5,.77],[54,42.7,49.5,.92],
    [59,43,50,1],[62,43,50,1],[63,42.5,49.6,1],[63,38,44,1]];
  const fabric=0x624e3f;
  function cap(a,i){
    const [h,w,d,t]=crown[i],front=cos(a),arch=Math.max(0,1-((PI-abs(a))/.48)**2);
    const cut=arch**.55*Math.max(0,(h-40)/23)*15;
    const r=1+.009*sin(5*a+i*.49)*sin(t*PI)+.007*sin(a*12+.5)*t;
    return [w*sin(a)*r,h-10.5*front*t-cut,-3.6+d*front*r];
  }
  panel(48,crown.length-1,(u,v,j,i)=>{
    const a=(u*2-1)*PI;
    return [...cap(a,i),i===11?.44:i===9?.79:.96+.05*cos(a*6),
      uv(p.atlas.cap,a*.365,i*.069)];
  },fabric);
  for(let i=-3;i<3;i++){
    const a=i*PI/3;
    const seam=crown.slice(0,10).map((_,k)=>{
      const [x,y,z]=cap(a,k);
      return [x*1.006,y-.13,z*1.006];
    });
    cord(i===0?seam.slice(0,4):seam,.43,0x826a52,4);
    const [x,y,z]=cap(a+PI/6,4);
    bead(x*.994,y+.23,z*.994,1,.78,1,0x3b2a20);
  }
  bead(0,19,-3.6,3,1.45,3,0x4b382c);
  cord(Array.from({length:49},(_,j)=>cap((j/24-1)*PI,10)),.76,0x49372a);
  panel(12,3,(u,v)=>{
    const a=(u-.5)*1.09;
    return [43*sin(a),67.4+v*6-1.5*a*a,-3.6-50.6*cos(a),v===1?.64:.95];
  },0x594536);
  for(const a of [.33,.44])cord([[43*sin(a),67,-3.6-51*cos(a)],[43*sin(a),73,-3.6-51*cos(a)]],.73,0x95806a);
  // Visor has a hollow underside and a continuously curved leading edge.
  function bill(t,v){
    const x=t*(36.5+1.65*sin(PI*v)*(1-t**6));
    const base=44.8-20*t*t-5*t**6;
    const tip=81-16*t*t-19*t**6-18*t**16;
    return [x,50.9+6.3*t*t+v*(4.4+9.4*t*t-6*t**16)+1.25*sin(PI*v),mix(base,tip,v)];
  }
  panel(32,11,(u,v,j,i)=>{
    const f=i<=5?i/5:(11-i)/5,[x,y,z]=bill(2*u-1,f);
    return [x,y+(i>5?1.76:0),z,i>5?.53:i===5?.87:1,uv(p.atlas.cap,2.2*u-1.1,.872+f*.214)];
  },fabric);
  for(const s of sides)panel(5,1,(u,v)=>{
    const [x,y,z]=bill(s,u);
    return [x,y+1.76*v,z];
  },0x523a2a,{flip:s>0});
  for(const f of [1,.87]){
    const path=Array.from({length:33},(_,j)=>{
      const [x,y,z]=bill(j/16-1,f);
      return [x,y+(f===1?.84:-.13),z];
    });
    cord(path,f===1?.97:.23,f===1?0x755944:0x9a8063,5);
  }
}

function shades({panel,cord,bead}){
  const frame=0x281e1a;
  for(const s of sides){
    // Square acetate frames with swept outer corners and a convex smoked lens.
    const outline=[[4,79],[6,76],[11,74],[18,73],[26,73],[32,74],[34,76],[33.5,81],
      [32.4,87],[30,90.6],[26,92],[19,92.6],[14,92],[10,90.5],[6.9,87],[5,83]];
    const lens=(j,r)=>{
      const [a,b]=outline[j],x=mix(19,a,r),y=mix(82,b,r);
      return [s*x,y,49-.0098*x*x+2.1*(1-r*r)+.089*(y-82)];
    };
    panel(16,3,(u,v,j)=>{
      const pt=lens(j,1-v*.999);
      const sheen=gauss((pt[1]-76)/2.4,(abs(pt[0])-13)/6);
      return [...pt,.82+.25*v+sheen*2.15];
    },0x140f0f,{loop:true,flip:s<0});
    panel(16,5,(u,v,j,i)=>{
      const [x,y,z]=lens(j,[.99,1.06,1.08,1.05,.945,.934][i]);
      return [x,y,z+[-1.7,-1.5,.48,1.2,1.2,-.55][i],[.58,.78,.99,1.18,.9,.6][i]];
    },frame,{loop:true,flip:s<0});
    const arm=[[31,76,39],[35,76,36],[38,77,29],[40,77,15],[41,77,4],[40,79,-4],[39,85,-10]];
    panel(4,arm.length-1,(u,v,j,i)=>{
      const [x,y,z]=arm[i];
      return [s*(x+(j<2?1:-1)),y+(j===0||j===3?-1:1)*(i<3?2:1.34),z,j<2?1.22:.73];
    },frame,{loop:true,flip:s<0});
    bead(33.5*s,76.4,39.7,.83,.42,.5,0xccba9d,s*.53);
    bead(38.85*s,76.7,30,1,.52,1.25,0xb8ab98,s*.18);
  }
  cord([[-7,77,48],[-4,78,48.8],[0,77.5,48],[4,78,48.8],[7,77,48]],1.85,frame,8);
}
