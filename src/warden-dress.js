import * as T from "three";
import { form, panel, strip } from "./ghost-geometry.js";

const { sin, cos, PI, abs, max }=Math;
const sides=[-1,1], smooth={facets:false,wrap:true};
const wine=0x5c2e39, stitch=0x79414a, shadow=0x381b23;
const brass=0xb49365, edge=0xdabe8e, patina=0x725236;

// Each pleat folds back on itself at the inner edge. All five points
// continue through the turned-under hem and up to the gathers at the belt.
export function pleatedSkirt(p){
  const pleats=26,fold=[-.014,-.004,.010,.012,.008],tone=[.53,.78,1.07,1.01,.90];
  const rings=[
    [-1.167,.288,.221],[-1.206,.294,.228],[-1.209,.302,.236],
    [-1.197,.302,.236],[-1.000,.288,.223],[-.720,.263,.202],
    [-.466,.233,.176],[-.245,.209,.155],[-.123,.182,.135],
    [-.044,.141,.102],[.002,.126,.093]
  ];
  const segments=pleats*fold.length;
  form(p,rings,wine,{...smooth,segments,
    deform:([,y],a,i,j)=>{
      const [,w,d]=rings[i],lane=j%fold.length;
      const depth=T.MathUtils.smoothstep(-y,0,.26)*.56+.44;
      const bend=.018*sin(a*4+y*2.8)+.011*sin(7*a-y*3.2);
      const angle=a+bend-.025*y+[0,-.019,-.041,-.054,-.047][lane];
      const r=fold[lane]*depth+.005*sin(5*a+y)*depth;
      const hem=i<4?.004*sin(a*5)+.002*sin(a*3):0;
      return [sin(angle)*(w+r),y+hem,cos(angle)*(d+r)-.006*max(0,-y)];
    },
    shade:(x,y,z,j)=>{
      const row=Math.floor(j/segments);
      return tone[j%fold.length]*(row<2?.42:row===2?.66:row===9?.81:.97)
        *(1+.048*sin(Math.atan2(x,z)*7+y*1.6));
    }
  });
  p.finish();
}

// Turned collars and stepped teeth share the same profile on the small
// belt keys and the long, individually stained keys carried in the fist.
function antiqueKey(p,x,y,z,angle,length,size,tilt=0){
  const bow=.016*size;
  p.part(new T.TorusGeometry(bow,.0032*size,5,14),x,y,z,brass);
  const dx=sin(angle),dy=-cos(angle);
  const at=(d,w=0)=>[x+dx*d*cos(tilt)-dy*w,y+dy*d*cos(tilt)+dx*w,z+sin(tilt)*d];
  const shaft=(start,end,r,color)=>{
    p.part(new T.CylinderGeometry(r,r,end-start,7),...at((start+end)/2),color,"plain",-tilt,0,angle);
  };
  shaft(bow,length,.0046*size,brass);
  shaft(bow*.96,bow*1.62,.0068*size,patina);
  shaft(bow*1.55,bow*1.83,.0073*size,edge);
  shaft(length-.036*size,length-.031*size,.0059*size,edge);
  for(const [d,w,h] of [[.015,.010,.020],[.023,.018,.007],[.008,.022,.009]]){
    p.box(...at(length-d*size,w*.5*size),w*size,h*size,.007*size,brass,"plain",-tilt,0,angle);
  }
}
export function handKeys(grip,mats,{joint,painter}){
  const chain=joint(grip,"chain",0,-.046,.030),c=painter(chain,mats);
  c.part(new T.TorusGeometry(.050,.0043,7,28),0,-.050,0,brass);
  c.finish();
  const keys=joint(chain,"keyring",0,-.099,0),k=painter(keys,mats);
  for(const [i,length] of [.122,.157,.135,.112].entries()){
    const x=(i-1.5)*.019;
    antiqueKey(k,x,.049-Math.sqrt(.05**2-x*x),(i%2)*.012-.006,(i-1.5)*.15,length,1);
  }
  k.finish();
  return {chain,keys};
}

export function leatherBelt(p){
  form(p,[[-.029,.130,.097],[-.028,.143,.110],[-.023,.145,.111],
    [.023,.143,.108],[.027,.141,.107],[.028,.125,.095]],0x302426,{
    ...smooth,segments:32,shade:(x,y)=>abs(y)>.024?.60:1.15
  });
  // Brass frame with tongue and leather keepers wrapped around the strap.
  for(const s of sides){
    p.box(s*.026,0,.118,.005,.052,.006,brass);
    p.box(0,s*.024,.118,.052,.005,.006,edge);
    p.box(s*.058,0,.102,.012,.056,.012,0x21191b,"plain",0,s*.38);
  }
  p.box(-.014,0,.121,.034,.004,.004,patina);
  for(let i=-2;i<=2;i++){
    const x=i*.019;
    p.part(new T.CircleGeometry(.0026,7),x,0,.111-.002*i*i,0x120f10);
  }
  p.box(.098,-.006,.082,.018,.067,.012,0x211719,"plain",.18,.54);
  p.part(new T.TorusGeometry(.010,.003,4,12),.099,-.027,.095,edge,"plain",0,PI/2);
  p.part(new T.TorusGeometry(.035,.0034,5,24),.099,-.062,.111,brass,"plain",-.38,.26);
  for(const s of [-1,0,1]){
    antiqueKey(p,.099+.013*s,-.094+.002*abs(s),.130-.004*s,s*.20,.130-.015*abs(s)+s*.009,.78,.235);
  }
  p.finish();
}

// The placket and princess seams follow the same cross sections as the
// blouse so they sit flush at the breast and disappear under the belt.
export function blouse(p){
  const rings=[
    [-.035,.124,.089], [.012,.127,.092],[.056,.136,.099],
    [.112,.144,.106,.004],[.165,.158,.118,.012],[.213,.164,.124,.013],
    [.239,.166,.117,.009],[.270,.173,.105,.002],[.305,.177,.096,-.006],
    [.334,.153,.080,-.009],[.361,.099,.067,-.006],[.365,.065,.052]
  ];
  const point=(a,i)=>{
    const [y,w,d,z=0]=rings[i];
    const gathers=(.004*sin(13*a+y*8)+.002*sin(19*a-y*9))*(1-T.MathUtils.smoothstep(y,0,.22));
    const dart=.009*Math.exp(-(((y-.195)/.066)**2))*max(0,cos(a))*sin(a*3)**2;
    return [sin(a)*(w+gathers),y,z+cos(a)*(d+gathers+dart)];
  };
  form(p,rings,wine,{...smooth,segments:36,deform:(_,a,i)=>point(a,i),
    shade:(x,y,z)=>.99+.055*cos(128*x+y*7)-.12*max(0,1-abs(y-.12)*24)-.20*max(0,1-abs(y-.025)*35)
  });
  const front=rings.slice(1).map((r,i)=>point(0,i+1));
  strip(p,front.map(([,y,z])=>[[-.011,y,z+.002],[.011,y,z+.002]]),0x512632);
  for(const s of sides){
    p.tube(front.map(([,y,z])=>[s*.011,y,z+.002]),.0015,.001,shadow,"plain",12,4);
    for(const a of [s*.70,PI+s*.58]){
      const dart=rings.slice(1,10).map((r,i)=>{
        const [x,y,z]=point(a,i+1);
        return [x*1.009,y,z+.0018*cos(a)];
      });
      p.tube(dart,.0016,.0011,shadow,"plain",12,4);
    }
  }
  p.tube([[-.166,.293,-.041],[-.096,.291,-.092],[0,.290,-.106],
    [.096,.291,-.092],[.166,.293,-.041]],.002,.002,shadow,"plain",14,4);
  p.tube([[0,.022,-.096],[0,.143,-.105],[0,.190,-.111],[0,.29,-.106]],.0017,.0013,shadow,"plain",10,4);
  // Six dark horn buttons with an inset thread.
  for(const i of [2,3,4,5,7,9]){
    const [,y,z]=point(0,i);
    p.part(new T.SphereGeometry(1,9,4).scale(.008,.008,.004),0,y,z+.005,0x2b1a1d);
    p.box(0,y,z+.009,.002,.005,.001,0xad8a78);
  }
  form(p,[[.332,.075,.069],[.363,.078,.070],[.404,.066,.062],[.407,.052,.048]],0x4c2430,{
    ...smooth,segments:26,deform:([x,y,z],a)=>[x,y-.032*max(0,cos(a))**4,z]
  });
  for(const s of sides){
    const lapel=[[s*.004,.351,.076],[s*.056,.402,.035],[s*.093,.346,.060],[s*.053,.287,.103]];
    panel(p,lapel,0x602e3a);
    // A folded return joins the tips to the collar when viewed in profile.
    const back=lapel.map(([x,y,z])=>[x*.91,y-.004,z-.011]);
    const loop=[...lapel,lapel[0]].map((v,i)=>[v,back[i%4]]);
    strip(p,s<0?loop:loop.reverse(),shadow);
    p.tube([lapel[1],lapel[2]],.0022,.002,stitch,"plain",2,4);
    p.tube([lapel[2],lapel[3]],.0024,.0024,shadow,"plain",2,4);
    p.tube([lapel[3],lapel[0]],.0022,.002,shadow,"plain",2,4);
  }
  p.finish();
}
