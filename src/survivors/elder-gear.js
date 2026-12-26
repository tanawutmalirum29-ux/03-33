import { uv } from "./layout.js";
import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";

const {sin,cos,PI}=Math;
const mm={unit:.001};

// Hand measurements are in millimetres in the wrist's frame (+Z palm).
// Build the fingers around the actual 12 mm grip, then undo the rig's
// resting curl on their vertices, retaining the articulated hand bones.
export function elderHand(wrist,mats,skin,s){
  const holding=s<0;
  const b=modelPart(wrist,mats),{panel,cord}=detail(b,mm,0);
  const palm=holding?
    [[-21,21,17,0,0],[2,24,18,0,0],[20,27,17,6,-2],[34,29,18,6,-2],
      [55,32,18,5,-3],[76,31,17,5,-2],[92,25,14,5,0],[99,13,8,5,1],[101,.2,.2,5,1]]:
    [[-17,20,18,0,0],[7,23,18,0,0],[25,32,20,0,1],[50,37,22,0,2],
      [64,36,21,0,4],[75,31,17,0,6],[82,18,9,0,7],[83,.2,.2,0,7]];
  panel(16,palm.length-1,(u,v,j,i)=>{
    const [y,w,d,x,z]=palm[i],a=2*PI*u;
    return [x+w*sin(a),y,z+d*cos(a),.89+.09*sin(v*PI)+.048*sin(a*5+v)];
  },skin,{loop:true});

  b.finish();
  const fingers=pivot(wrist,"fingers",holding?-.022:0,-.062,.005);
  const f=modelPart(fingers,mats),digit=detail(f,mm,0);
  for(let i=0;i<4;i++){
    const r=i===3?7.7:8.85,x=(1.5-i)*17,y=42+i*16.5;
    if(holding){
      const reach=[12,16,14,9][i];
      digit.cord([[-9,y+7,-3,13,.82],[-20,y+4,4,11.5],[-25,y+3,18,10],[-25,y+3,31,r],
        [-20,y+3,42,r*1.05],[-10,y+2,48,r*1.02],[reach-6,y,46,r*.96],
        [reach,y-1,44,r*.76],[reach+3,y-1,42,r*.07,.79]],r,skin,8);
      digit.bead(reach-5,y-1,46.35+.91*r,6.6,4.8,1.4,0xc59273,.36);
    }else{
      const len=[76,82,76,60][i];
      digit.cord([[x*.92,-3,-2,11,.9],[x,11,0,10],[x*1.04,.4*len,3,r],
        [x,.48*len,5,r*1.04],[x,.71*len,12,r*.87],[x*.95,.87*len,19,r*.84],
        [x*.91,len-2,27,r*.65],[x*.9,len,30,.9]],r,skin,7);
      digit.bead(x*.95,.92*len,16,4.8,7.3,1.3,0xba8465,0,0,-.68);
    }
  }
  f.finish();
  const thumb=pivot(wrist,"thumb",s*.023,-.022,.009);
  const t=modelPart(thumb,mats),pad=detail(t,mm,0);
  if(holding){
    pad.cord([[6,17,4,15,.88],[15,22,12,16],[23,24,25,13],[19,27,42,11],
      [7,31,52,10.5],[-5,36,54,9.8],[-13,40,52,8],[-18,42,50,1]],11,skin,9);
    pad.bead(-8,37,62.4,7.8,5.5,1.6,0xc69275,-.18,.27);
  }else{
    pad.cord([[-6,0,1,15],[6,17,6,13],[13,31,12,11],[14,42,21,10],
      [10,54,28,9],[7,58,30,.8]],11,skin,8);
    pad.bead(18,48,25,1.8,7,5,0xc89575,.22,-.21,-.53);
  }
  t.finish();
  if(holding)for(const node of [fingers,thumb]){
    const g=node.children[0].geometry;
    g.translate(-node.position.x,-node.position.y,-node.position.z);
    if(node===fingers)g.rotateX(.78);
    else g.rotateZ(-.78*.31);
  }
  return {fingers,thumb};
}

export function whiteCane(r,mats){
  const cane=r.cane=pivot(r.gear,"cane"),b=modelPart(cane,mats);
  const {cord,panel}=detail(b,mm,0);
  const hook=[[0,181,0,12],[0,178,0,13],[0,51,0,13],[2,29,1,12.7]];
  for(let j=0;j<=16;j++){
    const a=j*PI/15,d=40*(1-cos(a));
    hook.push([4+.34*d,14-40*sin(a),3+.94*d,12.4,1+.08*sin(a)]);
  }
  const [x,y,z]=hook.at(-1);
  hook.push([x,y+4,z,11],[x,y+7,z,7],[x,y+8,z,.3]);
  cord(hook,13,0x30211d,10);
  function shaft(profile,color){
    panel(10,profile.length-1,(u,v,j,i)=>{
      const [y,r,shade]=profile[i];
      return [r*sin(2*PI*u),y,r*cos(2*PI*u),shade];
    },color,{loop:true});
  }
  shaft([[178,8.8],[1056,7.9]],0xf2f0e6);
  for(const y of [365,550,735,920]){
    shaft([[y-2,8.35,.56],[y,9.2],[y+3,9.2],[y+4,8.2,.58]],0xb7b2a7);
  }
  for(const y of [110,134,158,179]){
    shaft([[y-1,13],[y,13.55],[y+2,13.45,.64],[y+2.6,8,.58]],0x594338);
  }
  shaft([[1051,8],[1052,11],[1056,11,.84],[1086,11],[1090,14,.86],
    [1098,14],[1103,10,.84],[1104,.2,.52]],0xa2211c);
  b.finish();
}

const leather=0x432a22,metal=0xa79073,edge=0x83593d;

// Follow the roll of the shoulder, including the portion over the back.
// The two loose ends run down inside the metal rings on the satchel.
export function shoulderStrap({panel,cord},p){
  for(const s of [-1,1]){
    const path=s>0?[
      [-57,145,-7],[-57,147,14],[-55,156,35],[-52,172,50],[-46,192,58],
      [-31,217,66],[-13,246,67],[9,277,68],[28,306,70],[55,337,73],[78,354,83]
    ]:[
      [-57,145,-7],[-57,145,-26],[-53,150,-42],[-44,167,-54],[-33,192,-60],
      [-14,222,-62],[10,251,-64],[36,283,-63],[64,316,-56],[94,339,-53],[118,360,-50]
    ];
    function band(u,i){
      const [x,y,z]=path[i],v=Math.min(i/4,1),d=2*u-1;
      return [x+d*(7.6-1.4*v),y-d*v*4.5,z-s*d*2*(1-v)];
    }
    panel(3,path.length-1,(u,v,j,i)=>[...band(u,i),j===0||j===3?.69:.95,
      uv(p.atlas.bag,u*.47-.31,v*1.7-.85)],leather,{flip:s<0});
    for(const u of [0,1])cord(path.map((_,i)=>band(u,i)),.79,edge,4);
    // Adjustable brass slider and a second leather keeper.
    const buckle=(dx,dy)=>[path[6][0]+dx*.83+dy*.56,path[6][1]+dy*.83-dx*.56,path[6][2]+s*2];
    cord([[-8,-7],[8,-7],[9,-6],[9,6],[8,7],[-8,7],[-9,6],[-9,-6],[-8,-7]].map(a=>buckle(...a)),1.05,metal);
    cord([buckle(-9,0),buckle(9,0)],.9,metal);
    cord([buckle(-8,16),buckle(8,16)],1.9,0x5f4030);
  }
}

export function satchel(b,p){
  const {panel,cord}=detail(b,p,p.hip);
  // The broad gusset sits against the left hip. Work in the bag's frame
  // so the rolled flap, piping and buckles share its slight forward tilt.
  function local(x,y,z){
    const dx=x-.095*y;
    return [99+.257*dx+.966*z,402+y+.095*x,15+.257*z-.966*dx];
  }
  const hide=(x,y)=>uv(p.atlas.bag,x/73,y/58);
  const rows=[[-51,56,12],[-49,65,18],[-41,68,21],[-19,69,22],
    [13,70,23],[39,68,24],[48,64,22],[53,57,16],[54,36,8],[54,.1,.1]];
  const soft=x=>Math.sign(x)*Math.abs(x)**.42;
  panel(28,rows.length-1,(u,v,j,i)=>{
    const [y,w,d]=rows[i],a=2*PI*u;
    const x=w*soft(sin(a)),z=d*soft(cos(a));
    return [...local(x,y,z),.92+.1*sin(5*a+i)+.05*cos(3*a),hide(x,y)];
  },leather,{loop:true});
  for(const s of [-1,1]){
    const welt=[[-66,-43],[-67,17],[-65,36],[-61,44],[-55,48],[-42,50],
      [42,50],[55,48],[61,44],[65,36],[67,17],[66,-43]];
    cord(welt.map(([x,y])=>local(x,y,s*(18.6-3.5*(y>40)))),1.5,0x6c4634);
    // Reinforced end tab, ring and folded strap tail.
    const end=(y,z)=>local(s*(y<-45?68:70),y,z);
    panel(4,4,(u,v)=>[...end(-46+30*v,15*u-7.5),.79+.32*sin(PI*u)],leather,{flip:s>0});
    cord([[-43,-6],[-43,-9],[-50,-10],[-56,-8],[-57,0],[-56,8],[-50,10],[-43,9],[-43,6]]
      .map(a=>end(...a)),1.4,metal);
    panel(3,2,(u,v)=>[...end(-65+11*v,14*u-7),1+.3*sin(v*PI)],leather,{flip:s>0});
  }
  const flap=[[-38,-21],[-49,-20],[-54,-15],[-55,1],[-54,15],[-49,22],[-42,25],[-17,26],[-10,27],[-7,25]];
  function lid(u,i){
    const [y,z]=flap[i],t=2*u-1;
    return [68*t,y-8*t**10*(i/9)**6,z-4*t**6];
  }
  panel(14,flap.length-1,(u,v,j,i)=>{
    const [x,y,z]=lid(u,i);
    return [...local(x,y,z),.94+.09*cos(PI*u),hide(x,y)];
  },0x50322a);
  cord([...flap.map((_,i)=>lid(0,i)),...Array.from({length:14},(_,i)=>lid((i+1)/14,9)),
    ...flap.slice(1).map((_,i)=>lid(1,8-i))].map(a=>local(...a)),1.15,edge);
  for(const s of [-1,1]){
    const tab=(x,y,z)=>local(s*37+x,y,z);
    panel(4,7,(u,v,j,i)=>{
      const x=(u-.5)*12,y=[-31,-29,-12,-4,5,19,28,33][i];
      return [...tab(x,y+((i===7?-4:i===0?2:0)*(x/6)**2),[26,28,28,27,26,26,25,24][i]+sin(u*PI)),
        j===0||j===4?1.29:.92,hide(x+37*s,y)];
    },leather);
    cord([[-7,-7],[7,-7],[8,-5],[8,5],[6,7],[-6,7],[-8,5],[-8,-5],[-7,-7]]
      .map(([x,y])=>tab(x,y,29)),1.05,metal);
    cord([tab(0,-7,29),tab(0,1,30)],.9,metal);
    cord([tab(-8,9,27),tab(0,9,29),tab(8,9,27)],2.55,0x57362a);
  }
}
