import { modelPart, loft } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";
import { insignia } from "./guard-paint.js";

const {sin,cos,PI,sqrt,abs}=Math;
const sides=[-1,1];
const mix=(a,b,t)=>a+(b-a)*t;
const edge=0x343d4c,olive=0x47532f,brass=0xc09a5e;

export function guardUniform({spine,pelvis,p},mats){
  const b=modelPart(spine,mats),mesh=detail(b,p,p.waist);
  const rows=[
    [154,32,33,-3],[164,42,35,-3],[174,60,39,-2],[181,85,42,-1],[191,101,46,0],
    [203,104,49,1],[221,100,53,2],[239,96,56,3],[263,94,56,4],[285,91,54,4],
    [304,87,53,4],[318,86,54,6],[328,86,54,6],[338,88,56,6],[348,89,55,6],
    [356,91,56,5],[366,88,54,4],[374,84,51,3],[383,84,51,2]
  ];
  // Fit badges, pleats and pockets to the same yoke and barrel chest.
  function depth(x,y){
    const i=rows.findIndex(r=>r[0]>=y),a=rows[i-1],b=rows[i];
    const at=j=>mix(a[j],b[j],(y-a[0])/(b[0]-a[0]));
    return at(3)+at(2)*sqrt(Math.max(0,1-(x/at(1))**2));
  }
  loft(b,p,rows,p.waist,p.shirt,{
    steps:22,cap:true,map:(pt,u,v,s)=>uv(s>0?p.atlas.shirt:p.atlas.back,s*pt.x,pt.y),
    shape(pt,u,v){
      const y=pt.y;
      if(y<203&&v>0){
        // Open the throat above the undershirt, leaving the back collar high.
        pt.y+=Math.max(0,191-y)*v**3*.96;
        pt.z-=v**3*Math.max(0,193-y)*.38;
      }
      if(y>300){
        const gather=sin((y-304)*PI/79)*sin(y*.3+u*6)*2.35;
        pt.z+=v*gather;pt.x+=u*gather;
        pt.y+=sin(6*u+v*3)*sin(y*.31)*2;
      }
    }
  });
  loft(b,p,[[132,28,30,-4],[152,30,32,-3],[171,32,34,-1],[184,33,39,0],
    [191,35,42,1],[196,35,41,1]],p.waist,p.skin,{steps:14,cap:true});
  collar(mesh,p,depth);
  shirtFront(mesh,p,depth);
  b.finish();
  const hips=modelPart(pelvis,mats);
  loft(hips,p,p.seat,p.hip,p.lower,{steps:16,cap:true,
    map:(pt,u,v,s)=>uv(s>0?p.atlas.seat:p.atlas.rear,s*pt.x,pt.y)
  });
  hips.finish();
}

function collar({panel,cord,bead},p,depth){
  // Back stand, turned points and a narrow dark inset between the lapels.
  panel(22,4,(u,v)=>{
    const a=.68+u*(PI*2-1.36);
    return [(35+6*v-7*v**10)*sin(a),159+10*cos(a)+22*v,-2+(35+7*v-10*v**10)*cos(a),.91+.11*cos(PI*v)];
  },p.shirt);
  panel(8,3,(u,v)=>{
    const x=(2*u-1)*(24-23.5*v),y=192+22*v-4*(2*u-1)**2;
    return [x,y,depth(x,y)+2.6+2.2*(1-v),.9+.1*sin(PI*v)];
  },0x1c202a);
  for(const s of sides){
    const flap=(u,v)=>{
      const x=s*mix(23+11*u,25+26*u,v),y=mix(168-12*u,184+21*u,v);
      const z=mix(32-24*u,depth(x,y)+6,v)+7.5*sin(v*PI);
      return [x,y,z];
    };
    panel(7,6,(u,v)=>[...flap(u,v),.87+.18*sin(PI*v)+.06*u],p.shirt,{flip:s<0});
    cord([flap(1,0),flap(1,.4),flap(1,.7),flap(1,1),flap(.5,1),flap(0,1)],1.13,edge);
    cord([flap(0,0),flap(0,.5),flap(0,1),[s*11,198,depth(11,198)+2.8],[0,214,depth(0,214)+2]],1.24,0x84909d);
    const [x,y,z]=flap(.77,.86);
    bead(x,y,z+1,3.5,4.5,1.6,0xb5aea2,s*.4,s*.47);
    // Shoulder cord hooks beneath the black-edged epaulette.
    cord([[s*86,187,-19],[s*91,201,-32],[s*88,233,-30],[s*81,266,-17],
      [s*83,271,14],[s*88,250,29],[s*93,212,33],[s*89,190,18]],3.8,olive,7);
    const board=(u,v)=>[s*(53+51*u),168+20*u+3*v*v+4*u**8,17*v];
    panel(8,4,(u,v)=>[...board(u,v*2-1),.76+.23*sin(PI*v)],olive,{flip:s<0});
    for(const t of [-1,1])cord([board(0,t),board(1,t)],2.3,0x29301e,6);
    for(const end of [0,1]){
      panel(4,1,(u,v)=>{
        const [x,y,z]=board(end,u*2-1);
        return [x,y+6*v,z,1-v*.33];
      },olive,{flip:s*(end?1:-1)>0});
    }
    for(const u of [.83,.9])cord([board(u,-1),board(u,0),board(u,1)],1.65,brass,5);
    bead(s*60,170,0,4.6,2.7,4.6,brass);
  }
}

function shirtFront({panel,bead,cord},p,depth){
  panel(4,12,(u,v)=>{
    const x=15*u-7.5,y=212+157*v;
    return [x,y,depth(x,y)+2.8,1-.18*(2*u-1)**4,uv(p.atlas.shirt,x,y)];
  },p.shirt);
  for(const y of [220,260,303,349])bead(0,y,depth(0,y)+4,3.9,3.9,1.95,0x563520);
  for(const s of sides){
    // Bellows pocket with a raised centre pleat and separate scalloped flap.
    for(const flap of [false,true]){
      panel(10,5,(u,v)=>{
        const t=u*2-1,x=s*(53+t*(28-(flap?1:6)*v**9));
        const y=242+v*(flap?19+5*(1-abs(t)):62-5*t**6);
        const z=depth(x,y)+2.3+(flap?5+2*v:2.3*(1-t**6)+1.5*(abs(t)<.26));
        return [x,y,z,1-.14*t**6-.09*v**8,uv(p.atlas.shirt,x,y)];
      },p.shirt,{flip:s<0});
    }
    bead(s*53,258,depth(53,258)+9,3.8,3.8,2,0x623e27,s*.37);
    const label=s<0?insignia.name:insignia.security;
    panel(8,2,(u,v)=>{
      const x=s*55+(u-.5)*52,y=(s<0?226:214)+(s<0?10:22)*v+s*(u-.5)*4;
      return [x,y,depth(x,y)+2.3,1,uv(label,u,v)];
    },0x202532);
  }
  // Laminated pass with a metal bulldog clip. Stand clear of the flap.
  const pass=(u,v)=>[21+29*u-1.4*v,248+45*v+1.3*u,69-6*u+2*v];
  panel(2,2,(u,v)=>[...pass(u,v),1,uv(insignia.id,u,v)],0xd8cfc0);
  cord([pass(0,0),pass(1,0),pass(1,1),pass(0,1),pass(0,0)],.93,0x8e8479,4);
  panel(3,3,(u,v,j,i)=>[32+6*u,237+14*v,[55,62,69,69.5][i],[.57,1,.62,1][i]],0xbab4a8);
  cord([[31,246,67],[39,246,67]],1.2,0x5d5855,5);
}

export function guardSleeve(p,l,mats){
  const s=l.side;
  // The two rolls share an elbow ring. The lower return closes onto
  // the forearm, and the wrist continues into the palm.
  const top=[[185,3,4,-6],[190,16,17,-5],[198,23,24,-2],[211,27,29,0],[228,28,31,1],
    [246,29,32,2],[267,30,32,2],[280,32,33,1],[288,29,31,1],[291,33,35,1],
    [295,34,36,1],[306,34,36,1]];
  const bottom=[[306,34,36,1],[314,34,36,1],[320,33,35,1],[323,31,34,1],
    [325,25,27,1],[327,24,26,1],[342,24,26,1],[356,22,24,1],[377,18,20,0],
    [395,14,16,0],[404,13,13,0],[410,12,11,0],[414,9,8,0]];
  for(const upper of [true,false]){
    const b=modelPart(upper?l.upper:l.elbow,mats),origin=upper?p.shoulder:p.elbow;
    const {panel}=detail(b,p,origin),rows=upper?top:bottom;
    for(const side of sides)panel(12,rows.length-1,(u,v,j,i)=>{
      const [y,w,d,x]=rows[i],a=(u-.5)*PI+(side<0?PI:0);
      const f=y<290?.024*sin(5*a+y*.12):.01*cos(3*a);
      const light=1+f-(y===288?.18:y===325?.33:y===323?.2:0);
      return [s*x+w*sin(a)*(1+f),y,d*cos(a)*(1+f),light,uv(side>0?p.atlas.arm:p.atlas.sleeve,sin(a),Math.min(y,407))];
    },upper?p.shirt:p.skin);
    if(upper){
      // Wrap the district shield / tricolour around the outer deltoid.
      panel(8,6,(u,v)=>{
        const t=u*2-1,a=t*.65*(1-.62*v**4),y=216+42*v+3*abs(t)-7*v**4*abs(t);
        return [s*(1+(29+2*v)*cos(a)),y,-s*34*sin(a),1,uv(s>0?insignia.shield:insignia.flag,u,v)];
      },0x1c293b);
    }
    b.finish();
  }
}
