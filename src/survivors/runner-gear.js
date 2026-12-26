import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";
import { label } from "./runner-paint.js";

const {PI,sin,cos,abs}=Math;
const webbing=0x342c27,metal=0x91867b,black=0x1d191a;
const round=(x,power=.43)=>Math.sign(x)*abs(x)**power;

export function runnerBelt({p,harness},mats){
  const b=modelPart(harness,mats),mesh=detail(b,p,p.hip);
  const {panel,cord}=mesh;
  const belt=(a,t,lift=0)=>{
    const y=350+9*cos(a)-5.6*sin(a)+8*t;
    return [(65.4+.36*(y-350)+lift)*sin(a),y,(44.5+.25*(y-350)+lift)*cos(a)];
  };
  panel(36,5,(u,v,j,i)=>{
    const t=[-1,-1,-.75,.75,1,1][i],d=[-5,1,1.4,1.4,1,-5][i];
    return [...belt(2*PI*u,t,d),[.5,.88,1,1,.85,.52][i],uv(p.atlas.belt,2*u-1,t)];
  },webbing);
  for(const a of [-2.5,-1.26,-.41,.28,.66,1.48,2.83]){
    panel(3,4,(u,v,j,i)=>[...belt(a+.124*(u-.5),[-1.12,-1,0,1,1.12][i],[-1,2,2.6,2,-1][i]),
      [.5,.89,1.32,.9,.5][i]],webbing);
  }
  b.box(0,21*p.unit,50*p.unit,.063,.041,.012,black,0,.08);
  b.box(.006,21*p.unit,52*p.unit,.035,.031,.009,0x393431,0,.08);
  for(const x of [-13,12])cord([belt(x/70,-1,3),belt(x/70,0,4),belt(x/70,1,3)],1.32,0x524941);
  // The folded keeper passes through the spring gate at the left hip.
  const [x,y,z]=belt(.66,.75,3);
  const hook=(dx,dy,dz=0)=>[x+dx,y+dy,z+dy*.32+dz];
  panel(4,3,(u,v)=>[...hook(8*u-4,v*11,-u*3)],webbing);
  cord([[-4,8],[-3,6],[3,6],[5,9],[5,25],[3,29],[0,30],[-4,29],[-6,26],[-6,22],
    [-4,13],[-4,8]].map(pt=>hook(...pt)),1.27,metal,6);
  cord([hook(-4,10,1),hook(-6,23,1)],1.58,0x564d46);
  pouch(mesh,p);
  b.finish();
}

function pouch({panel,cord},p){
  // Local frame follows the sloping belt. Two zip tracks, the gusset,
  // the torch and its retaining strap all move with this same frame.
  const at=(x,y,z)=>[-46+.868*x-.496*z-.13*y,371+y+.13*x,40+.496*x+.868*z];
  const body=[[.01,-24],[.79,-24],[.95,-22],[1,-19],[1,18],[.94,22],[.8,24],[.01,24]];
  panel(20,body.length-1,(u,v,j,i)=>{
    const [r,y]=body[i],a=2*PI*u,t=round(sin(a)),f=round(cos(a));
    return [...at(24*r*t,y,13*r*f),.9+.11*f-.18*abs(t)**8,uv(p.atlas.bag,t,y/24)];
  },0x524337,{loop:true});
  const rim=[[-21,15],[-21,-15],[-19,-20],[-15,-21],[15,-21],[19,-20],[21,-15],[21,15],
    [19,20],[15,21],[-15,21],[-19,20],[-21,15]];
  cord(rim.map(([x,y])=>at(x,y,11)),1.06,0x2b2321,5);
  for(const z of [1,6]){
    const track=[[-24,11],[-24,-17],[-22,-22],[-17,-24],[0,-24],[17,-24],[22,-22],[24,-17],[24,11]];
    cord(track.map(([x,y])=>at(x,y,z)),1.1,black,5);
    cord(track.map(([x,y])=>at(x,y-.6,z+.6)),.46,metal,4);
  }
  panel(8,5,(u,v)=>{
    const t=2*u-1,y=-10+30*v-3*v**8*t**4;
    return [...at(19*t,y,16-4*t**6-4*v**7),.96+.13*sin(PI*u),uv(p.atlas.bag,t,y/24)];
  },0x514239);
  cord([-18,-12,0,12,18].map(x=>at(x,-7,16-4*(x/19)**6)),.84,black,5);
  for(const [x,y,z] of [[24,-12,6],[16,-7,16]]){
    cord([[0,0],[2,1],[2,9],[0,11],[-1,10],[-1,2],[0,0]].map(([a,b])=>at(x+a,y+b,z+1)),.82,0x887365,5);
  }
  const torch=(x,y,z)=>at(x-29-.09*y,y-6,z+2);
  const barrel=[[-29,.2,.7],[-29,5.6,1.5],[-28,6,1],[-25,6,1.22],[-24,5,.7],
    [-8,5,1.24],[8,5,1],[11,6.6,1.65],[15,6.6,.87],[16,7.4,1.5],[26,7.6,1],[28,7,1.93],[28,5.7,.7]];
  panel(12,barrel.length-1,(u,v,j,i)=>{
    const [y,r,light]=barrel[i],a=u*2*PI;
    return [...torch(r*sin(a),y,r*cos(a)),light];
  },black,{loop:true});
  panel(12,2,(u,v,j,i)=>{
    const a=u*2*PI,r=[5.7,4,.01][i];
    return [...torch(r*sin(a),28-v*1.5,r*cos(a)),[.72,1,1.23][i]];
  },0xcabfb1,{loop:true});
  panel(12,3,(u,v)=>[...torch(8*sin(2*PI*u)+2,14*v-5,6.5*cos(2*PI*u)),1-.17*cos(6*PI*v)],
    webbing,{loop:true});
}

// Local +Y is the top of the can. The opening is on the near side of
// the rim, directly above the pull tab, and is the drink pose's target.
export const rim=[9.52,28.5,3.05];

// The knuckles slope from index to little finger. Cant the cylinder
// across the palm so the wrist need not fold to tip the drink.
const gripAngle=.31;
function energyDrink(wrist,mats,p){
  const k=p.unit,can=pivot(wrist,"energy-drink",0,-25*k,17*k);
  can.rotation.z=PI/2+gripAngle;
  // Grip the lower half. This puts the wrist under the base when drinking.
  can.translateY(10*k);
  const b=modelPart(can,mats),{panel,cord}=detail(b,p,0);
  const silver=0xcac4b8;
  function metalRings(rows){
    panel(20,rows.length-1,(u,v,j,i)=>{
      const [y,r,light]=rows[i],a=2*PI*u;
      return [r*sin(a),y,r*cos(a),light*(.92+.15*sin(4*a))];
    },silver,{loop:true});
  }
  metalRings([[-27.7,.01,.87],[-27.7,9.2,.83],[-28.5,9.6,1.22],[-28.5,10.1,.86],
    [-27.3,10.1,1.14],[-27,9.62,.57],[-27,.01,.91]]);
  const body=[[-27.6,9.9,.75],[-25.3,11.2,1.16],[-24,11.4,1],[24,11.4,1],[25.4,11.1,.89],[27.3,9.5,.7]];
  for(const side of [-1,1])panel(12,body.length-1,(u,v,j,i)=>{
    const a=(u-.5)*PI+.9,[y,r,tone]=body[i];
    return [side*r*sin(a),y,side*r*cos(a),tone*(1+.18*cos(a*5)),uv(label,u,.5+y/55.5)];
  },0xc52f1b);
  metalRings([[27,9.4,.87],[28.5,9.7,1.18],[28.5,8.9,1.1],[27.4,8.8,.67],[27.4,.01,1]]);
  panel(12,1,(u,v)=>{
    const x=5.6+v*2.88*sin(u*2*PI),z=v*4.1*cos(u*2*PI);
    return [.952*x-.305*z,-27.89,.305*x+.952*z];
  },black,{loop:true});
  cord(Array.from({length:11},(_,j)=>{
    const x=-2.04+3.5*sin(j*PI/5),z=2.13*cos(j*PI/5);
    return [.952*x-.305*z,-28.12+x*.23,.305*x+.952*z];
  }),.73,metal,5);
  b.finish();
  return can;
}

export function runnerHand(wrist,mats,p,s){
  const k=p.unit,holding=s<0;
  const palm=modelPart(wrist,mats),{panel}=detail(palm,p,0);
  const [,width,depth]=p.arm.at(-1);
  const rows=[[0,width,depth,0],[3,8.4,8,0],[7,9.45,7.45,.3],[11,11,6.8,.8],[15,12.4,6.1,1.6],
    [22,13.6,5.64,1],[26,13,5.4,1.3],[29,11,4,2],[31,.1,.1,2]];
  panel(p.armSegments,rows.length-1,(u,v,j,i)=>{
    const a=2*PI*u,[y,w,d,z]=rows[i];
    const tilt=holding?gripAngle*Math.min(1,Math.max(0,(y-4)/18)):0;
    const x=w*sin(a),dy=y-25+s*v*sin(a);
    return [x*cos(tilt)+dy*sin(tilt),25+dy*cos(tilt)-x*sin(tilt),
      z+d*round(cos(a),Math.max(.43,1-y*.038)),1+v*(.055*sin(a*3)-.08)-.08*v**7];
  },p.skin,{loop:true});
  palm.finish();
  const fingers=pivot(wrist,"fingers",0,-24*k,2*k),thumb=pivot(wrist,"thumb",s*8*k,-8*k,2*k);
  const f=modelPart(fingers,mats),t=modelPart(thumb,mats);
  const digit=detail(f,p,0),pad=detail(t,p,0);
  const nails=0xde9c81;
  for(let i=0;i<4;i++){
    const x=s*(1.5-i)*6.29,h=[28,30,28,23][i],r=[3.32,3.38,3.18,2.86][i];
    if(holding){
      // Wrap the phalanges around the barrel, leaving the label above
      // the index knuckle free and the pads touching the metal.
      const end=2.02+(h-23)*.136;
      const arc=(u,lift=0)=>{
        const a=u*end;
        return [x*(1+.053*u),1+(14.24+lift)*sin(a),15-(14.24+lift)*cos(a)];
      };
      const curve=Array.from({length:8},(_,j)=>[...arc(j/8),r*[1.16,1.14,1,1.03,.93,.97,.89,.86][j]]);
      curve.push([...arc(.94),r*.77],[...arc(.98),r*.53],[...arc(1),.13]);
      digit.cord(curve,r,p.skin,8);
      digit.bead(...arc(.88,r*.81),1.8,2.45,.51,nails,0,0,-.88*end);
    }else{
      const z=1+i*.32;
      digit.cord([[x*.89,-2,0,3.78],[x,3,0,r],[x,h*.43,z,r*1.06],[x,h*.68,z*3,r*.91],
        [x,h*.83,z*4.25,r*.88],[x,h*.96,z*5.87,r*.73],[x,h,z*6.5,.4]],r,p.skin,7);
      digit.bead(x,h*.86,z*4.6-r*.78,1.83,2.57,.53,nails,0,0,-.44);
    }
  }
  if(holding){
    fingers.rotation.z=thumb.rotation.z=gripAngle;
    const rotate=node=>{
      node.position.y+=25*k;
      node.position.applyQuaternion(node.quaternion);
      node.position.y-=25*k;
    };
    rotate(fingers);rotate(thumb);
    pad.cord([[6,1,-2,.1],[4,1,-1,4.5],[1,2,1,6.4],[-1,4,5,6],[-3,4,10,4.7],[-3,5,16,4.16],[-2,8,22,3.85],
      [0,12,26,3.63],[2,16,28,3.5],[3,19,29,2.8],[3.4,20,29,.3]],4,p.skin,8);
    pad.bead(2.6,16.5,31.1,2.25,3,.65,nails,0,.32,-.35);
  }else{
    pad.cord([[-5,0,-2,.1],[-1,1,0,5.35],[2,6,3,5.29],[4,13,5,4.35],[5,18,8,3.63],
      [6,24,10,3.4],[5,27,11,2.67],[4,28,11,.4]],4,p.skin,8);
    pad.bead(8.5,23,10,.68,3.04,2,nails,.27,-.14,-.34);
  }
  f.finish();t.finish();
  return {fingers,thumb,can:holding?energyDrink(wrist,mats,p):null};
}
