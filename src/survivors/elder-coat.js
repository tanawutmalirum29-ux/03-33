import { modelPart, loft } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";
import { shoulderStrap } from "./elder-gear.js";

const {PI,sin,cos,asin,abs,sqrt}=Math;
const sides=[-1,1];
const mix=(a,b,t)=>a+(b-a)*t;
const trim=0x87684c;

// Sample both the open fronts and their trimmings on the same cross
// sections. The lower part uses the moving hem's local coordinates.
function section(rows,y){
  let i=1;
  while(i<rows.length-1&&y>rows[i][0])i++;
  const a=rows[i-1],b=rows[i],v=Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])));
  return a.map((n,j)=>mix(n,b[j]||0,v));
}

function shell(mesh,p,lower){
  const {panel,cord}=mesh;
  const rows=lower?p.seat:p.torso;
  const lining=lower?p.atlas.seat:p.atlas.shirt;
  const back=lower?p.atlas.rear:p.atlas.back;
  const split=y=>21+.065*(y-374);
  function depth(x,y){
    const [,w,d,z=0]=section(rows,y);
    return z+d*sqrt(Math.max(0,1-(x/w)**2));
  }
  const map=(x,y)=>uv(lining,lower?x:abs(x)-35,y);
  for(const s of sides){
    function front(u,i){
      const [y,w,d,z=0,opening]=rows[i],a=asin((lower?split(y):opening)/w);
      const t=mix(a,PI/2,u),x=s*w*sin(t),fold=sin(5*t+.006*y)*sin(12*t-.009*y);
      const f=1+fold*(lower?.034:.022)*sin(PI*u);
      return [x*f,y+(lower&&y>580?fold*2:0),z+d*cos(t)*f+3*(1-u)**10];
    }
    panel(11,rows.length-1,(u,v,j,i)=>{
      const [x,y,z]=front(u,i);
      return [x,y,z,.93+.065*sin(u*17+v*2)+.08*(j===0),map(x,y)];
    },p.shirt,{flip:s<0});
    const edge=rows.map((_,i)=>front(0,i));
    panel(2,rows.length-1,(u,v,j,i)=>{
      const [x,y,z]=edge[i];
      return [x+u*2*s,y,z-6*u,.91-.43*u];
    },p.shirt,{flip:s<0});
    cord(edge,1.05,trim,4);
    for(const y of lower?[432]:[249,310,371]){
      const x0=lower?split(y):section(rows,y)[4];
      const pt=(dx,dy,z)=>[s*(x0+dx),y+dy,depth(x0+dx,y+dy)+z];
      // Braided toggle loops with leather anchor tabs.
      cord([[24,-1],[15,0],[6,5],[3,5],[2,2],[4,0],[10,-2],[23,-2]].map(([x,h])=>pt(x,h,6)),1.15,0xae8658);
      panel(4,2,(u,v)=>{
        const [x,h,z]=pt(19+9*u,-6+9*v,4.5+2*sin(PI*v));
        return [x,h,z,.75+.32*sin(u*PI)];
      },0x472e20,{flip:s<0});
    }
    if(lower){
      const pocket=(u,v)=>{
        const x=s*(53+40*u+v*3),y=369+18*v+4*u-3*v*(2*u-1)**6;
        return [x,y,depth(x,y)+4+v*3];
      };
      panel(8,3,(u,v)=>{
        const [x,y,z]=pocket(u,v);
        return [x,y,z,1.05,map(x,y)];
      },p.shirt,{flip:s<0});
      cord(Array.from({length:9},(_,j)=>pocket(j/8,1)),.85,trim,4);
    }
  }
  panel(18,rows.length-1,(u,v,j,i)=>{
    const [y,w,d,z=0]=rows[i],a=PI*u,fold=sin(11*a+.007*y)*sin(a);
    const x=w*cos(a)*(1+.015*fold),h=y+(lower&&i===rows.length-1?2*fold:0);
    return [x,h,z-d*sin(a)*(1+.03*fold),.94+.08*fold,uv(back,-x,h)];
  },p.shirt);
  if(lower){
    // A turned-under hem hides the thin lower edge, including at the slit.
    panel(40,2,(u,v)=>{
      const a=mix(.32,2*PI-.32,u);
      return [(116-4*v)*sin(a),606-5*v, (74-4*v)*cos(a),.82-.47*v];
    },p.shirt);
  }
  return depth;
}

function collar({panel,cord},p,depth){
  // Inside neckband rises at the nape and turns down over the shoulders.
  // Each pair describes the inner roll and outer point at the same station.
  const roll=[
    [[0,119,-41],[0,144,-59]],[[23,120,-35],[31,145,-54]],
    [[35,124,-19],[49,147,-39]],[[39,130,2],[61,152,-19]],
    [[39,138,18],[69,162,9]],[[37,149,32],[74,174,30]],
    [[36,161,42],[76,181,40]],[[35,167,47],[73,182,42]]
  ];
  for(const s of sides){
    const point=(u,i)=>{
      const [a,b]=roll[i],bulge=sin(u*PI);
      return [s*(mix(a[0],b[0],u)+5*bulge),mix(a[1],b[1],u)-6*bulge,
        mix(a[2],b[2],u)+3*bulge*(i-3)];
    };
    panel(6,roll.length-1,(u,v,j,i)=>{
      const [x,y,z]=point(u,i);
      return [x,y,z,.82+.28*sin(PI*u*.83),uv(p.atlas.shirt,u*60,145+90*v)];
    },p.shirt,{flip:s>0});
    cord([...roll.map((_,i)=>point(1,i)),...Array.from({length:6},(_,j)=>point(1-(j+1)/6,7))],1.1,trim);
    const lapel=[[35,160,46],[33,174,55],[32,187,53],[29,199,61],[24,218,43],[19,250,20]];
    function notch(u,i){
      const [x,y,w]=lapel[i],a=mix(x,w,u);
      return [s*a,y,depth(a,y)+4+u*6+sin(u*PI)*3];
    }
    panel(5,5,(u,v,j,i)=>{
      const [x,y,z]=notch(u,i);
      return [x,y,z,1.09,uv(p.atlas.shirt,abs(x),y)];
    },p.shirt,{flip:s<0});
    cord(lapel.map((_,i)=>notch(1,i)),1.1,trim,5);
  }
}

function pullover({panel},p){
  // The sweater has its own recessed surface behind the open lapels.
  const knit=0x493447;
  const rows=[[142,29,25],[153,43,28],[169,60,37],[188,60,45],[221,55,50],
    [249,51,53],[303,48,56],[341,47,56],[355,47,59],[368,47,56],
    [374,46,57],[377,46,54],[380,46,56],[400,46,57],[401,43,53],[401,30,40]];
  panel(14,rows.length-1,(u,v,j,i)=>{
    const [y,w,d]=rows[i],x=(2*u-1)*w;
    return [x,y,d*sqrt(1-.53*(x/w)**2),.98-.5*(2*u-1)**2,uv(p.atlas.shirt,-93+36*(2*u-1),Math.min(y,388))];
  },knit);
  const neck=[[112,27,26],[130,24,24],[142,23,24],[149,24,24],[159,26,26],[169,34,30]];
  panel(24,neck.length-1,(u,v,j,i)=>{
    const [y,w,d]=neck[i],a=2*PI*u;
    return [w*sin(a),y,4+d*cos(a),.64+.25*sin(v*PI)+.09*sin(7*a)];
  },p.skin,{loop:true});
  panel(24,4,(u,v,j,i)=>{
    const r=[24,29,33,36,37][i],a=2*PI*u;
    return [r*sin(a),141+v*15+14*cos(a),3+r*cos(a),.77+.3*sin(v*PI),
      uv(p.atlas.shirt,-126+66*u,381+7*v)];
  },knit);
}

export function overcoat(r,mats){
  const {spine,hem,pelvis,p}=r;
  const b=modelPart(spine,mats),mesh=detail(b,p,p.waist);
  const depth=shell(mesh,p,false);
  pullover(mesh,p);
  collar(mesh,p,depth);
  shoulderStrap(mesh,p);
  b.finish();
  const skirt=modelPart(hem,mats);
  shell(detail(skirt,p,p.hip),p,true);
  skirt.finish();
  const pants=modelPart(pelvis,mats);
  loft(pants,p,[[387,79,51],[400,82,54],[426,85,59],[449,85,59],[464,68,49],[472,16,30]],p.hip,p.lower,{
    steps:11,cap:true,map:(pt,u,v,sign)=>uv(sign>0?p.atlas.leg:p.atlas.calf,u,pt.y+42)
  });
  pants.finish();
}
