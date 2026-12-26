import { linen, stitch, brass, patch, profile, sides } from "./doll-geometry.js";

const { PI, sin, cos, abs, exp }=Math;
export const waist=.262, skirtOrigin=.030;
const belt=waist-skirtOrigin;

function stud(p,y,z){
  // Concave horn button and light thread across its two holes.
  const lip=[[.011,-.003],[.012,.002],[.010,.004],[.007,.002],[0,.002]];
  patch(p,9,4,0x644a39,null,(u,v,j)=>{
    const [w,d]=lip[j];
    return [-sin(u*2*PI)*w,y+cos(u*2*PI)*w,z+d,j===2?1.57:j===0?.65:1];
  },true);
  p.box(0,y,z+.0028,.008,.002,.0014,0xd4b895);
}

function buckle(p){
  for(const s of sides){
    p.box(.016*s,belt,.094,.004,.032,.005,brass);
    p.box(0,belt+.014*s,.094,.031,.004,.005,brass);
    p.box(.046*s,belt,.083,.009,.039,.007,0x5b473b,"plain",0,s*.32);
  }
  p.box(-.004,belt,.096,.022,.002,.003,0xe4c78e);
}

// Normalized profile from the turned hem to the belt. The drape solver
// uses the same radii as the pattern, including its hip ease.
const hem=-.254;
export function skirtRadius(y){
  const t=(y-hem)/(belt-hem);
  return [.216-.064*t-.056*t**4,.166-.048*t-.045*t**4];
}
function cloth(a,y,offset=0){
  const [w,d]=skirtRadius(y),t=(y-hem)/(belt-hem);
  const b=a+.012*sin(4*a+y*4)+.015*sin(a*7-y*2);
  const fold=sin(15*b+3*y)*.005+sin(23*b-y*3)*.003;
  const crease=(.008*exp(-(((abs(a)-.29)/.037)**2))+.003*exp(-(((abs(a)-.80)/.065)**2)));
  const r=(fold-crease)*(.94-.42*t)+offset;
  return [sin(a)*(w+r),y+.003*cos(a*5)*(1-t),cos(a)*(d+r),
    .96+fold*13-23*crease-.15*exp(-(((t-.95)/.06)**2))];
}
function pocket(p,side){
  // The patch and its rolled lip share the panel's curvature, so the
  // skirt deformer can carry all three layers with the advancing thigh.
  const point=(u,v,lip=0)=>{
    const t=u*2-1,a=side*.825+t*(.315+.022*v);
    const y=-.016+.132*v+.023*t**6*(1-v)**6;
    const [x,h,z,l]=cloth(a,y,.003+.011*(1-t*t)*v+lip);
    return [x,h,z,l*.98,.22+.22*u,.28+.27*v];
  };
  patch(p,9,5,linen,"linen",(u,v)=>point(u,v));
  patch(p,9,2,0xcbbab0,"linen",(u,v)=>point(u,.76+.24*v,.003));
  for(const v of [0,.76,1]){
    const path=Array.from({length:10},(_,j)=>point(j/9,v,v?.004:.001).slice(0,3));
    p.tube(path,.0014,.0012,stitch,"plain",9,3);
  }
  for(const u of [0,1]){
    const path=Array.from({length:6},(_,j)=>point(u,j/5,.001).slice(0,3));
    p.tube(path,.0011,.0011,stitch,"plain",6,3);
  }
}

export function skirtDress(p){
  const rows=[hem+.021,hem,hem+.004,hem+.016,hem+.019,-.167,-.080,0,.078,.130,.181,.206,belt];
  patch(p,68,rows.length-1,linen,"linen",(u,v,j)=>{
    const y=rows[j],a=(u-.5)*PI*2;
    const [x,h,z,l]=cloth(a,y,j===0?-.012:0);
    const shade=[.36,.57,.80,.90,.72][j]??1;
    return [x,h,z,l*shade,u,.03+.94*(y-hem)/(belt-hem)];
  },true);
  patch(p,4,10,0xc9bcb6,"linen",(u,v)=>{
    const t=(2*u-1),y=hem+.004+v*(belt-hem-.004);
    const [x,h,z]=cloth(t*.096,y,.003);
    return [x,h,z,abs(t)===1?.68:1,.44+u*.05,v];
  });
  for(const side of sides)pocket(p,side);
  for(const y of [.151,.036,-.079])stud(p,y,cloth(0,y)[2]+.005);
  profile(p,[[belt-.022,.096,.074,0,.6],[belt-.020,.114,.088,0,.78],
    [belt-.015,.115,.089,0,1.21],[belt-.012,.115,.089,0,.76],
    [belt+.012,.115,.089],[belt+.017,.115,.089,0,1.20],[belt+.020,.096,.071]],
    24,0x735c4b,"linen");
  // Rounded inner facing and overlapping shirttail close the waist
  // joint even at the deepest bend of the arm pickup.
  profile(p,[[belt,.101,.078],[belt+.036,.085,.062],[belt+.066,0,0]],12,0xae9d92,"linen");
  buckle(p);p.finish();
}

function collar(p){
  // Inner facing runs down into the V. Both lapels wrap onto the back
  // and meet in a raised collar behind the neck.
  const inner=[[0,.145,.112],[.014,.169,.108],[.030,.198,.097],[.040,.226,.077],
    [.048,.257,.053],[.051,.270,.016],[.046,.268,-.023],[.027,.263,-.044],[0,.263,-.052]];
  const outer=[[0,.145,.112],[.039,.161,.112],[.073,.172,.094],[.089,.184,.081],
    [.091,.211,.056],[.092,.231,.012],[.091,.224,-.042],[.065,.206,-.075],[0,.199,-.093]];
  for(const s of sides){
    function lapel(u,v,j){
      const t=s>0?u:1-u;
      const [x,y,z]=inner[j], [a,b,c]=outer[j];
      return [s*(x+(a-x)*t),y+(b-y)*t+.008*sin(PI*t),
        z+(c-z)*t+.008*sin(PI*t)*cos(v*PI),t===1?.81:1.05,.21+.18*t,.08+.68*v];
    }
    patch(p,4,8,0xe1d6ce,"linen",lapel);
    patch(p,2,8,0xa59185,"linen",(u,v,j)=>{
      const [x,y,z,l,s,t]=lapel(1-u,v,j);
      return [x,y-.002,z,l,s,t];
    });
    // Inner collar stand is visible from across the neckline.
    patch(p,1,5,0x9b8677,"linen",(u,v,j)=>{
      const [x,y,z]=inner[j+3];
      const t=s>0?1-u:u;
      return [s*x*(1-.24*t),y-.042*t,z-.012*t,.78,.1+v*.2,t*.12];
    });
    const edge=outer.map(([x,y,z])=>[x*s,y,z]);
    p.tube(edge,.0022,.0016,stitch,"plain",14,4);
    p.tube(inner.map(([x,y,z])=>[x*s,y,z]),.0018,.0013,0x9b8471,"plain",12,3);
  }
}

export function bodice(p){
  profile(p,[[-.077,0,0],[-.053,.068,.048],[-.026,.085,.061]],12,linen,"linen");
  const rows=[[-.028,.084,.061],[.017,.094,.072],[.050,.107,.080],
    [.095,.119,.090,.006],[.132,.134,.096,.007],[.159,.143,.094,.006],
    [.187,.151,.087,.002],[.208,.147,.080],[.223,.128,.070],
    [.237,.088,.057],[.242,.048,.043]];
  function point(a,i){
    const [y,w,d,z=0]=rows[i];
    const r=(.0028*sin(13*a+y*30)+.002*sin(18*a-y*10))*exp(-(((y-.036)/.071)**2));
    const dart=.006*sin(a*3)**2*exp(-(((y-.13)/.045)**2))*Math.max(0,cos(a));
    const v=.95-.11*cos(9*a)*cos(y*8)-.22*exp(-(((y-.019)/.019)**2));
    return [sin(a)*(w+r),y,z+cos(a)*(d+r+dart),v];
  }
  profile(p,rows,36,linen,"linen",([x,y,z,l,u,v],a,i)=>[...point(a,i),u,v]);
  patch(p,2,5,0xd9ccc5,"linen",(u,v,j)=>{
    const [x,y,z]=point((u-.5)*.234,j+1);
    return [x,y,z+.002,u===.5?1:.74,.51+u*.04,v*.32];
  });
  for(const j of [2,3,4]){const [,y,z]=point(0,j);stud(p,y,z+.004);}
  for(const a of [-.65,.65,PI]){
    const path=rows.slice(1,9).map((_,j)=>{
      const [x,y,z]=point(a,j+1);return [x*1.006,y,z+.0008*cos(a)];
    });
    p.tube(path,.0013,.00085,0x917c70,"plain",9,3);
  }
  patch(p,4,5,0x50413c,"linen",(u,v,j)=>{
    const [x,y,z]=point((u-.5)*v*1.9,j+5);
    return [x,y,z+.006,.85+.1*sin(12*u),.33+.22*u,.1+.21*v];
  });
  collar(p);p.finish();
}

export function sleeve(p,side){
  profile(p,[[-.105,.039,.037,0,.42],[-.107,.053,.050,0,.74],[-.102,.055,.052,0,1.02],
    [-.090,.055,.052],[-.087,.054,.051,0,.68],[-.083,.055,.053,0,.97],
    [-.045,.051,.057],[.006,.050,.058],[.036,.036,.043],[.047,.012,.023],[.046,0,0]],
    18,linen,"linen",([x,y,z,l,u,v],a)=>{
      const w=sin(6*a+3*v);
      return [x*(1+.045*w),y+.002*sin(4*a)-side*x*.14,z,l+.061*w,u*.66,.13+.44*v];
    });
}
