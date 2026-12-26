import { modelPart, pivot } from "./geometry.js";
import { detail } from "./elder-mesh.js";
import { uv } from "./layout.js";

const {sin,cos,abs,PI}=Math;
const canvas=0xb9a996,leather=0x694634,metal=0x685a4d,welt=0x897762;
const gauze=0xe2cdb7;
const sides=[-1,1];

export function medicKit({p,harness},mats){
  const b=modelPart(harness,mats),mesh=detail(b,p,p.hip);
  belt(mesh,p);
  for(const side of sides){
    // Rotate the entire case, including its gussets and contents, onto
    // the hip. Offsets are in the face plane of each case.
    const angle=side*.63,tilt=side*.14;
    function local(x,y,z){
      const dx=x*cos(tilt)+y*sin(tilt);
      return [side*49+cos(angle)*dx+sin(angle)*z,
        (side>0?335:346)+y*cos(tilt)-x*sin(tilt),43+cos(angle)*z-sin(angle)*dx];
    }
    cases(mesh,p,local,side);
    if(side>0){
      dressings(mesh,local);
      clip(mesh,local);
    }
  }
  b.finish();
}

function belt({panel,cord},p){
  // The belt rises over the first aid case. Fit both edges separately
  // to the skirt flare so the lower edge clears the apron in front.
  function strap(a,v,lift=0){
    const y=314-14*sin(a)*(.61+.39*cos(a))+16*(v-.5);
    const w=64+.33*(y-314)+lift,d=47+.21*(y-314)+lift;
    return [w*sin(a),y,(d+2*cos(a))*cos(a)];
  }
  panel(48,4,(u,v,j,i)=>{
    const a=2*PI*u,f=[0,.06,.5,.94,1][i];
    return [...strap(a,f),[.58,1,1,.94,.62][i],uv(p.atlas.belt,sin(a),2*f-1)];
  },canvas,{loop:true});
  for(const v of [0,1])panel(48,1,(u,t)=>{
    const [x,y,z]=strap(2*PI*u,v,-t*7);
    return [x,y,z,.74-.38*t];
  },welt,{loop:true,flip:!v});
  for(const a of [-.45,-.14,.2,.47,1.87,4.4]){
    const loop=[[-.038,0],[-.038,-.12],[.038,-.12],[.038,.08],[.038,.96],
      [.038,1.09],[-.038,1.09],[-.038,.94],[-.038,0]];
    cord(loop.map(([x,v])=>strap(a+x,v,2.1)),1.04,metal,5);
  }
  panel(4,3,(u,v)=>[...strap(-.39+u*.23,v,2.8),.94+.15*sin(u*PI)],0x978673);
  cord([[0,0],[.24,0],[.24,1],[0,1],[0,0]].map(([a,v])=>strap(a-.39,v,3)),.79,metal);
  for(const a of [-.06,.076,.34])panel(8,1,(u,v)=>{
    const t=u*2*PI,r=v?0:1;
    return strap(a+.021*r*sin(t),.5+.091*r*cos(t),.67);
  },0x594c42,{loop:true});
}

function cases({panel,cord},p,local,side){
  const main=side>0,w=main?28:25,h=main?32:29;
  const profile=[[-1,.01],[-1,.78],[-.96,.94],[-.84,1],[-.53,1.02],
    [.2,1],[.79,1.03],[.94,.97],[1,.82],[1,.01]];
  const soft=x=>Math.sign(x)*abs(x)**.34;
  const cloth=(x,y)=>uv(p.atlas.bag,x/w,y/h);
  panel(24,profile.length-1,(u,v,j,i)=>{
    const a=u*PI*2,[f,r]=profile[i],x=w*soft(sin(a))*r,y=h*f,z=14*soft(cos(a))*r;
    return [...local(x,y,z),.94+.044*sin(i*7+5*a)-.12*v,cloth(x,y)];
  },canvas,{loop:true});
  for(const z of [-10,11]){
    const rim=[[-w,h-5],[-w,0],[-w,-h+5],[-w+4,-h+1],[0,-h],[w-4,-h+1],
      [w,-h+5],[w,0],[w,h-5],[w-4,h-1],[0,h],[-w+4,h-1],[-w,h-5]];
    cord(rim.map(([x,y])=>local(x*.99,y,z)),1.05,welt,4);
  }
  // Reinforced webbing goes over the belt and down the reverse side.
  for(const x of [-13,13]){
    const loop=[[-4,-8],[-4,-10],[-3,-12],[4,-12],[5,-10],[5,-3]];
    cord(loop.map(([dx,dy])=>local(x+dx,-h+dy+6,-6)),1.28,metal,5);
    panel(2,3,(u,v,j,i)=>[...local(x+8*u-4,-h+[-4,-5,0,10][i],[-3,-9,-16,-17][i]),
      1-.25*v],welt,{flip:true});
  }
  // The smaller twin pockets have individual keeper straps. Only the
  // dressing case has the broad cross-marked front pocket.
  for(const offset of main?[9]:[-12,12]){
    const r=main?15:10.8;
    const place=(x,y,z)=>local(x+offset,y,z);
    const pocket=[[-h+5,13],[-h+10,17],[-3,19],[5,19],[h-9,19],[h-5,17],[h-4,13]];
    panel(8,6,(u,v,j,i)=>{
      const t=u*2-1,[y,z]=pocket[i],x=t*r;
      return [...place(x,y,z-4*t**8),.87+.09*sin(u*PI)-.1*cos(12*v),cloth(t*w,y)];
    },canvas);
    const flap=[[-h+6,-2],[-h-1,4],[-h-2,12],[-h,18],[-h+4,21],[-h+11,22],[-8,22],[-5,21],[-4,19]];
    function lid(t,i){
      const [y,z]=flap[i];
      return place(t*(r+1-3*(i/8)**9),y+1.5*t**4*(1-i/4),z-2.3*t**4);
    }
    panel(8,8,(u,v,j,i)=>[...lid(u*2-1,i),.96+.072*sin(PI*u)-.18*v**8,
      cloth((u*2-1)*w,(v*2-1)*h)],0xcebcaa);
    const edge=[...flap.map((_,i)=>lid(-1,i)),...[-.83,-.5,0,.5,.83,1].map(t=>lid(t,8)),
      ...flap.slice(1).map((_,i)=>lid(1,7-i))];
    cord(edge,.82,welt,4);
    if(main){
      // Raised appliqué, lifted just above the convex face of the flap.
      for(const [width,height] of [[6.8,2.15],[2.15,6.8]])panel(4,2,(u,v)=>{
        const x=width*(u*2-1),y=-18+height*(2*v-1);
        return [...place(x,y,22.62-.002*(y+16)**2-.006*x*x),1-.13*v];
      },0xa42a2b);
    }
    panel(3,6,(u,v,j,i)=>{
      const t=2*u-1,y=[-6,0,3,7,13,18,21][i];
      return [...place(3.65*t,y-1.5*t*t*v**6,20.2+sin(u*PI)-2*v**6),.91+.16*sin(u*PI)];
    },leather);
    cord([[-4,-3],[4,-3],[5,-2],[5,4],[4,5],[-4,5],[-5,4],[-5,-2],[-4,-3]]
      .map(([x,y])=>place(x,y,22)),.86,metal,5);
    cord([place(0,-3,22),place(0,1,23)],.64,0xb19b79,4);
    cord([place(-4,11,20),place(0,11,21),place(4,11,20)],1.48,0x4e3529,5);
  }
}

function dressings({panel,cord},local){
  // Vertical gauze roll and a second roll seen end-on. The spiral follows
  // the cut face of each roll, recessed inside its frayed outer turn.
  for(const vertical of [true,false]){
    const roll=(x,y,z)=>vertical?local(-16+x,4+y,20+z):local(-34+x,-2-z,7+y);
    const h=vertical?24:8,r=vertical?8.6:9.5;
    const profile=[[-1,.04],[-1,.91],[-.96,1],[-.57,.94],[.36,.97],[.96,1],[1,.9],[1,.04]];
    panel(16,7,(u,v,j,i)=>{
      const [f,w]=profile[i],a=2*PI*u;
      return [...roll(w*r*sin(a),h*f+.51*sin(7*a+i),w*r*cos(a)),.89+.06*cos(a*6)+.08*sin(i)];
    },gauze,{loop:true});
    for(const sign of vertical?sides:[1]){
      cord(Array.from({length:44},(_,i)=>{
        const a=.52*i,d=.8+i*.174;
        return roll(d*sin(a),(h+.34)*sign,d*cos(a));
      }),.59,0x9d8169,4);
    }
    if(!vertical){
      panel(12,2,(u,v)=>{
        const a=u*PI*2;
        return [...roll(10.2*sin(a),v*5-4,10.2*cos(a)),.9+.1*sin(PI*v)];
      },welt,{loop:true});
    }
    if(vertical)for(const [y,w,c] of [[3,10,0xb89685],[0,6,0xb7a48f]]){
      panel(14,3,(u,v,j,i)=>{
        const a=u*PI*2,d=9.2+(y?0:.65);
        return [...roll(d*sin(a),y+(v-.5)*w*2+sin(a)*2.8,d*cos(a)),[.68,1,1,.74][i]];
      },c,{loop:true});
    }
  }
}

function clip({cord,panel},local){
  // A folded tab, swivel and spring gate keep the hook attached below
  // the dressing case even when the harness swings on the pelvis.
  const start=local(6,30,3);
  const at=(x,y,z=0)=>[start[0]+x+y*.046,start[1]+y,start[2]+z+y*.13];
  panel(3,3,(u,v)=>[...at((u-.5)*7,v*11),.86+.13*sin(PI*u)],leather);
  for(const y of [11,18])cord(Array.from({length:13},(_,i)=>{
    const a=PI*i/6;
    return at(3.4*sin(a),y+3.6*cos(a),1);
  }),1.13,metal,5);
  cord([[0,20],[-2,23],[-3,31],[-5,44],[-4,48],[0,50],[4,49],[5,46],
    [4,42],[3,35],[2,25],[1,21],[0,20]].map(pt=>at(...pt)),1.34,0x433b38,6);
  cord([at(2,25,1),at(3.7,41,1)],.94,0xa69883,5);
}

// The palm overlaps the wrist and the roots of the four fingers.
// Use the existing curl pivots for a relaxed hand with rounded fingertips.
export function medicHand(wrist,mats,p,s){
  const palm=modelPart(wrist,mats),mesh=detail(palm,p,0);
  const rows=[[-5,7.5,7],[1,8.6,7.7],[6,10,7.6],[13,12.1,7.8],
    [19,13,7.6],[24,13,6.4],[28,11.8,5],[30,8,3],[30.5,.2,.2]];
  mesh.panel(14,rows.length-1,(u,v,j,i)=>{
    const [y,w,d]=rows[i],a=2*PI*u,t=sin(a);
    return [w*t,y+s*t*v,d*cos(a)+v*1.7,.94+.063*sin(3*a+v)-.1*v**6];
  },p.skin,{loop:true});
  palm.finish();
  const fingers=pivot(wrist,"fingers",0,-24*p.unit,1.6*p.unit);
  const f=modelPart(fingers,mats),digit=detail(f,p,0);
  const nails=0xe5b198;
  for(let i=0;i<4;i++){
    const x=s*(1.5-i)*6.2,h=[27.5,30,28,22][i],r=[3.26,3.39,3.17,2.85][i],bend=1+i*.19;
    digit.cord([[x*.85,-3,0,3.95],[x,3,.1,r*1.1],[x*1.04,h*.38,bend,r],
      [x*1.05,h*.49,bend*1.55,r*1.035],[x*1.04,h*.7,bend*3,r*.89],
      [x,h*.87,bend*4.9,r*.87],[x*.98,h-1,bend*6.7,r*.69],[x*.97,h,bend*7.5,.42,.84]],r,p.skin,8);
    digit.bead(x,h*.89+.8,bend*5.1-r*.73,1.85,2.9,.6,nails,0,0,-bend*.4);
  }
  f.finish();
  const thumb=pivot(wrist,"thumb",s*8*p.unit,-8*p.unit,2*p.unit);
  const t=modelPart(thumb,mats),pad=detail(t,p,0);
  pad.cord([[-s*2,0,0,5.9],[s*1,6,2.4,5.8],[s*3.5,12,5,4.4],[s*5,17,7,3.9],
    [s*5.6,22,9,3.5],[s*5.2,26,11,3.4],[s*4.7,28,12,2.8],[s*4,29,13,.5]],4,p.skin,9);
  pad.bead(s*7.8,25,10,.85,3.4,2.31,nails,s*.34,-s*.14,-.45);
  t.finish();
  return {fingers,thumb};
}
