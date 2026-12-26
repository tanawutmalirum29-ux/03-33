import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";
import { insignia } from "./guard-paint.js";

const {PI,sin,cos}=Math;
const leather=0x262325,steel=0x82786c,rubber=0x19191c;

export function guardBelt({p,harness},mats){
  const b=modelPart(harness,mats),mesh=detail(b,p,p.hip),k=p.unit;
  const {panel,bead,cord}=mesh;
  const box=(x,y,z,w,h,d,c,a=0)=>b.box(x*k,(p.hip-y)*k,z*k,w*k,h*k,d*k,c,a);
  // The centre hangs a little below the sides. Return both edges into
  // the trousers so the band still reads as leather when viewed from above.
  const loops=[[-13,84,51],[-13,92,59],[-11,94,61],[10,94,61],[12,93,60],[12,86,52]];
  panel(36,loops.length-1,(u,v,j,i)=>{
    const [y,w,d]=loops[i],a=2*u*PI;
    return [w*sin(a),385+y+6*cos(a),d*cos(a),[.45,.91,1,.94,.73,.57][i],uv(p.atlas.belt,sin(a),y/14)];
  },leather,{loop:true});
  for(const s of [-1,1]){
    for(const a of [.55,2.33,2.86]){
      const x=s*95*sin(a),z=62*cos(a);
      box(x,385+6*cos(a),z,9,29,4,leather,s*Math.atan2(61*sin(a),94*cos(a)));
    }
    box(14*s,391,63,4,25,6,steel);
    box(14*s,391,66,2.3,22,1,0x373338);
  }
  box(0,391,63,24,19,6,0x433d39);
  box(0,391,66,17,15,1,0x282326);
  bead(0,391,67,3.1,3.1,1,steel);
  box(29,391,59,18,18,4,0x302d2c,.22);
  for(const x of [25,32])bead(x,391,62-(x-25)*.24,1.3,1.3,.75,steel);
  // Belt equipment has a local outward-facing plane at its attachment.
  function mount(x,y,z,a){
    return (dx,dy,dz)=>[x+cos(a)*dx+sin(a)*dz,y+dy,z+cos(a)*dz-sin(a)*dx];
  }
  radio(mesh,mount(-93,367,27,-.53));
  for(const at of [mount(80,363,38,.8),mount(62,355,-52,2.65)])pouch(mesh,at);
  flashlight(mesh,mount(98,359,12,1.22));
  const key=mount(-51,394,55,-.36);
  box(-51,395,55,5,17,4,leather,-.36);
  for(const y of [11,22]){
    cord(Array.from({length:13},(_,i)=>key(5*sin(i*PI/6),y+6*cos(i*PI/6),y===11?1:3)),.94,steel,4);
  }
  bead(...key(0,29,4),6.7,5.7,1.6,0xc6ae82,-.36);
  bead(...key(0,28,5.5),3.6,1.3,.4,leather,-.36);
  box(-52,438,59,4,24,2,0xac9165,-.36);
  for(const y of [439,443,448])box(-54,y,58,4,2,2,0xc6ae82,-.36);
  b.finish();
}

// Rounded rectangular shell with a bevel around the top and bottom.
function caseBody({panel},at,w,h,d,color){
  const rim=[[-.8,1],[.8,1],[1,.76],[1,-.76],[.8,-1],[-.8,-1],[-1,-.76],[-1,.76]];
  const rows=[[0,.01,.66],[0,.84,.88],[2,1,1],[h-4,1,.95],[h,.87,.68],[h,.01,.57]];
  panel(rim.length,rows.length-1,(u,v,j,i)=>{
    const [y,r,tone]=rows[i],[x,z]=rim[j];
    return [...at(w*r*x,y,d*r*z),tone];
  },color,{loop:true});
}

function radio(mesh,at){
  const {cord,panel}=mesh;
  caseBody(mesh,at,14,73,11,rubber);
  // Twin knurled knobs, antenna with strain relief and side PTT button.
  for(const x of [-8,0,8]){
    const rows=x===8?[[-39,.2],[-38,1.35],[-12,1.6],[-9,2.6],[-5,2.6],[-4,3.6],[2,3.6]]:
      [[-6,.1],[-6,2.7],[-5,3.25],[-1,3.25],[1,3.7]];
    panel(9,rows.length-1,(u,v,j,i)=>{
      const [y,r]=rows[i];
      return [...at(x+r*sin(2*PI*u),y,r*cos(2*PI*u)),i%2?1.3:.86];
    },rubber,{loop:true});
  }
  caseBody(mesh,(x,y,z)=>at(x-14,y+12,z),2.1,20,4.6,0x343337);
  panel(3,5,(u,v)=>[...at(21*u-10.5,4+64*v,11.45),1,uv(insignia.radio,u,v)],0x302e2f);
  for(let i=0;i<7;i++){
    const y=41+i*3.7;
    cord([at(-9,y,11.3),at(9,y,11.3)],1.1,0x39363a,4);
  }
  for(const x of [-11,11])cord([at(x,4,10.7),at(x,68,10.7)],1.3,0x29282c,4);
}

function pouch(mesh,at){
  const {panel,cord,bead}=mesh;
  caseBody(mesh,at,15,60,11,0x292529);
  for(const side of [-1,1]){
    cord([at(side*12,2,9),at(side*13,46,10),at(side*11,57,10),at(0,58,10)],.92,0x42393a,4);
  }
  panel(8,6,(u,v)=>{
    const t=2*u-1;
    return [...at(12*t*(1-.32*v**5),-1+v*(35-4*t*t),12+v-12*(1-v)**20),.89+.18*sin(v*PI)-.18*t*t];
  },0x332e30);
  cord([at(-12,24,13),at(-9,31,13),at(0,35,13),at(9,31,13),at(12,24,13)],.86,0x161517,4);
  bead(...at(0,28,14),2.7,2.7,2.7,steel);
}

function flashlight({panel},at){
  const profile=[[0,.1,.8],[0,8,1.3],[3,8.4,.91],[12,8,1],[14,6.5,1.22],[19,6,.86],
    [20,7.6,1.5],[40,7.6,1.1],[41,6.2,.87],[52,6.2,1],[54,7.3,1.64],[62,7,1],[64,.1,.86]];
  panel(12,profile.length-1,(u,v,j,i)=>{
    const [y,r,tone]=profile[i];
    return [...at(sin(PI*2*u)*r,y,cos(PI*2*u)*r),tone];
  },0x262427,{loop:true});
}

// Broad palms with a rolled little-finger edge. The thumb root overlaps
// the thenar pad, and each digit follows the existing grip pivot.
export function guardHand(wrist,mats,p,s){
  const b=modelPart(wrist,mats),palm=detail(b,p,0);
  const rows=[[-7,11,12],[0,13,13],[7,14,12],[16,17,11],[24,18,10],[32,17,8],[37,14,6],[38,1,1]];
  palm.panel(16,rows.length-1,(u,v,j,i)=>{
    const [y,w,d]=rows[i],a=PI*2*u;
    return [w*sin(a),y+2*s*v*sin(a),d*cos(a)+v*3,.99+.04*cos(3*a)-.12*v**6];
  },p.skin,{loop:true});
  palm.bead(s*9,18,8,9,15,6,p.skin,0,s*.16);
  b.finish();
  const fingers=pivot(wrist,"fingers",0,-32*p.unit,3*p.unit);
  const f=modelPart(fingers,mats),digits=detail(f,p,0);
  for(let i=0;i<4;i++){
    const x=s*(1.5-i)*8.2,h=[36,39,36,29][i],r=[4.4,4.55,4.26,3.9][i],bend=1+i*.17;
    digits.cord([[x*.9,-4,0,5.6],[x,4,0,r*1.11],[x*1.06,h*.37,bend,r],
      [x*1.07,h*.47,bend*1.75,r*1.07,.91],[x*1.03,h*.68,bend*4,r*.94],
      [x,h*.86,bend*7,r*.92],[x*.97,h-1,bend*10,r*.68],[x*.95,h,bend*11,.52]],
      r,p.skin,7);
    digits.panel(4,2,(u,v)=>{
      const t=2*u-1;
      return [x+t*2.6,h*.79+6*v,bend*(6+2.8*v)-r+.91*t*t,.95+.04*v];
    },0xc78765,{flip:true});
  }
  f.finish();
  const thumb=pivot(wrist,"thumb",s*12*p.unit,-11*p.unit,4*p.unit);
  const t=modelPart(thumb,mats),pad=detail(t,p,0);
  pad.cord([[-s*2,0,0,8],[s*2,7,3,8],[s*6,14,7,6.5],[s*8,22,11,5.8],
    [s*8.6,29,14,5.5],[s*8.3,35,17,4.6],[s*7.4,38,19,3.9],[s*6.5,39,20,.6]],6,p.skin,8);
  pad.bead(s*11.4,34,15,1.44,4.5,3,0xc3886a,s*.44,-s*.11,-.49);
  t.finish();
  return {fingers,thumb};
}
