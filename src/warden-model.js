import * as T from "three";
import { form, strip } from "./ghost-geometry.js";
import { wardenHead } from "./warden-head.js";
import { blouse, handKeys, leatherBelt, pleatedSkirt } from "./warden-dress.js";

// Floor Warden. Metres, +Z forward. The waist is above the locomotion
// pelvis so the high belt stays level as the shoulders turn to strike.
const sides=[-1,1], smooth={facets:false,wrap:true};
const skin=0xc0afa9, wine=0x5c2e39;
const waist=.408;

function fingersAndPalm(elbow,mats,{joint,painter},side,foreLen){
  const name=side<0?"L":"R",grip=side<0;
  const wrist=joint(elbow,"wrist."+name,0,-foreLen,0),h=painter(wrist,mats);
  form(h,[[-.099,.025,.013,.006],[-.087,.036,.018,.004],[-.065,.036,.020,.003],
    [-.041,.032,.021,.004],[-.018,.023,.018,.002],[.006,.020,.017],[.017,.015,.013]],skin,{
    ...smooth,segments:14,shade:(x,y,z)=>.91+.07*Math.cos(x*150+y*59)
  });
  const thumb=grip?[[side*.015,-.028,.004],[side*.033,-.050,.023],[side*.033,-.076,.042],[side*.017,-.100,.041]]:
    [[side*.015,-.026,.004],[side*.037,-.054,.014],[side*.051,-.084,.021],[side*.044,-.109,.033]];
  h.tube(thumb,.014,.006,skin,"plain",9);
  const [tx,ty,tz]=thumb[3];
  h.part(new T.SphereGeometry(1,6,4).scale(.005,.009,.004),tx,ty,tz,0x93736d,"plain",-.25,0,-side*.45);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.018;
    h.tube([[x*.42,-.017,-.014],[x*.72,-.044,-.015],[x,-.084,-.010]],.0018,.0012,0xb09791,"plain",4,4);
  }
  h.finish();
  const fingers=joint(wrist,"fingers."+name,0,-.087,.003),f=painter(fingers,mats);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.018,len=[.086,.106,.120,.107][i],curl=.045-.005*i;
    const down=.052+Math.abs(i-1.5)*.006;
    // The striking ring runs through the folded fingers. The open hand
    // has a different arc per knuckle and can cup the keys during recovery.
    const path=grip?
      [[x,.005,-.004],[x,-down*.56,.001],[x,-down,.023],[x,-down*.80,.047],
        [x*.95,-down*.38,.047],[x*.88,-down*.14,.028]]:
      [[x,.006,-.005],[x*1.15,-len*.40,.001],[x*1.27,-len*.76,curl*.43],[x*1.27,-len,curl]];
    f.tube(path,.010,.0055,skin,"plain",grip?11:8,6);
    const [kx,ky,kz]=path[1];
    f.part(new T.SphereGeometry(1,7,4).scale(.009,.011,.009),kx,ky,kz,0xb59c96);
    const [nx,ny,nz]=path.at(-1);
    f.part(new T.SphereGeometry(1,6,4).scale(.005,.010,.0035),nx,ny,nz-.003,0x896860,"plain",grip?-1.08:-.64);
  }
  f.finish();
  return {wrist,fingers};
}

function wardenArm(parent,mats,tools,side){
  const {joint,painter}=tools,name=side<0?"L":"R";
  const shoulder=joint(parent,"shoulder."+name,side*.166,.294,-.004);
  const upperLen=.368,foreLen=.385,a=painter(shoulder,mats);
  // A rounded sleeve cap closes over the shoulder even at full reach.
  // Compression folds alternate direction above the rolled cuff.
  form(a,[[-.402,.038,.038],[-.379,.047,.046],[-.346,.052,.048],
    [-.324,.057,.054],[-.311,.050,.047],[-.298,.057,.053],
    [-.276,.048,.049],[-.253,.052,.055],[-.229,.048,.051],
    [-.174,.049,.051],[-.105,.054,.059],[-.050,.057,.063],
    [.006,.055,.063],[.034,.046,.054],[.049,.031,.039],[.054,0,0]],wine,{
    ...smooth,segments:18,fold:.052,
    deform:([x,y,z],a,i)=>{
      const fold=i>1&&i<9?.012*Math.sin(2*a+i*.89):0;
      return [x,y+fold-.16*side*x,z];
    },
    shade:(x,y,z)=>.99+.054*Math.sin(Math.atan2(x,z)*7+y*31)
      -.21*Math.exp(-(((y+.311+x*.23)/.009)**2))
  });
  a.finish();

  const elbow=joint(shoulder,"elbow."+name,0,-upperLen,0),b=painter(elbow,mats);
  form(b,[[-foreLen-.006,.018,.016],[-.363,.020,.018],[-.328,.018,.017],
    [-.283,.021,.019],[-.196,.028,.024],[-.128,.036,.031],
    [-.091,.040,.035],[-.054,.039,.035],[.006,.036,.034]],skin,{
    ...smooth,segments:16,
    deform:([x,y,z],a)=>[x,y,z+.0015*Math.cos(a*5+y*5)],
    shade:(x,y,z)=>.93-.32*T.MathUtils.smoothstep(y,-.123,-.061)+.055*Math.sin(165*x+13*y)
  });
  for(const s of sides)b.tube([[s*.016,-.090,.030],[s*.009,-.192,.022],[s*.006,-.323,.015]],.002,.0006,0xaf9893,"plain",6,4);
  form(b,[[-.056,.041,.038],[-.059,.060,.056],[-.056,.063,.058],
    [-.012,.058,.057],[-.007,.059,.058],[-.002,.057,.055],
    [.021,.054,.052],[.036,.044,.042],[.046,.014,.013]],0x502630,{
    ...smooth,segments:18,
    deform:([x,y,z],a)=>[x,y+.002*Math.sin(a*3)+side*.10*x,z],
    shade:(x,y,z,j)=>[.42,.70,1.11,1,.66,1.18,.91,.83,.81][Math.floor(j/18)]
  });
  b.finish();
  return {side,shoulder,elbow,...fingersAndPalm(elbow,mats,tools,side,foreLen)};
}

// Welt, stacked heel and saddle strap follow the toe spring of the shoe.
// The contact patches remain within the heel and toe pivots of the gait.
function loafer(p,side){
  const leather=0x382a29;
  form(p,[[0,.032,.032,-.017],[.004,.037,.037,-.017],
    [.036,.039,.040,-.016],[.040,.036,.037,-.016]],0x231b1b,{...smooth,segments:14});
  const shape=([x,y,z])=>{
    const lift=.030*(1-T.MathUtils.smoothstep(z,.012,.108))+.008*T.MathUtils.smoothstep(z,.150,.195);
    return [x*(.89+.20*Math.sin(z*13))-.009*side*z,y+lift,z];
  };
  form(p,[[.004,.002,.003,.066],[.001,.050,.120,.067],[.004,.054,.124,.067],
    [.015,.054,.124,.067],[.019,.051,.121,.067]],0x241c1e,{
    ...smooth,segments:20,deform:shape,shade:(x,y,z,j)=>Math.floor(j/20)===3?1.46:.91
  });
  form(p,[[.016,.049,.118,.067],[.023,.051,.119,.067],[.035,.050,.114,.064],
    [.046,.047,.104,.057],[.052,.044,.083,.036],[.063,.043,.061,.012],
    [.066,.040,.046,-.002],[.069,.034,.040,-.003],[.055,.026,.025,-.003]],leather,{
    ...smooth,segments:20,deform:shape,
    shade:(x,y,z,j)=>[.67,.91,1.03,1.12,.96,.87,1.07,1.42,.31][Math.floor(j/20)]
  });
  const saddle=Array.from({length:11},(_,i)=>{
    const t=(i-5)*Math.PI/10,x=.055*Math.sin(t),y=.031+.045*Math.cos(t);
    return [[x*.93,y+.004,.076],[x,y-.014,.111]];
  });
  strip(p,saddle,0x291d20);
  for(const edge of [0,1])p.tube(saddle.map(row=>row[edge]),.0013,.0013,0x4b3533,"plain",10,4);
  p.tube([[-.045,.033,.109],[-.035,.042,.142],[0,.048,.157],[.035,.042,.142],[.045,.033,.109]],.0018,.0018,0x513b34,"plain",10,4);
  p.finish();
}

function wardenLeg(pelvis,mats,{joint,painter},side){
  const name=side<0?"L":"R",x=side*.081,upperLen=.555,lowerLen=.595;
  // The upper legs are completely covered. Retain the two-link solver
  // and expose only the stocking below the calf-length pleats.
  const hip=joint(pelvis,"hip."+name,x,0,0);
  const knee=joint(hip,"knee."+name,0,-upperLen,0);
  const foot=joint(knee,"ankle."+name,0,-lowerLen,0);
  loafer(painter(foot,mats),side);
  const boot=joint(foot,"boot.cuff"),b=painter(boot,mats);
  form(b,[[.060,.029,.031],[.103,.032,.034],[.127,.034,.033],
    [.153,.030,.030],[.193,.030,.028],[.242,.035,.034,-.003],
    [.304,.043,.045,-.009],[.370,.047,.047,-.012],[.430,.043,.044,-.007]],0x897270,{
    ...smooth,segments:14,shade:(x,y,z)=>.90+.075*Math.sin(x*126)-.39*T.MathUtils.smoothstep(y,.21,.34)
  });
  b.finish();
  return {hip,knee,foot,boot,upperLen,lowerLen,x};
}

export function buildWarden(root,mats,tools){
  const {joint,painter}=tools;
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.15,0);
  const belt=joint(pelvis,"belt",0,waist,0),skirt=joint(belt,"skirt");
  leatherBelt(painter(belt,mats));
  pleatedSkirt(painter(skirt,mats));
  const spine=joint(pelvis,"spine",0,waist,0);
  blouse(painter(spine,mats));

  const neck=joint(spine,"neck",0,.351,0),n=painter(neck,mats);
  form(n,[[-.020,.066,.059],[.016,.058,.052],[.065,.047,.044,.007],
    [.102,.043,.042,.013],[.142,.046,.044,.019],[.181,.058,.053,.022],
    [.216,.059,.051,.027]],skin,{...smooth,segments:24,
      deform:([x,y,z],a)=>{
        const tendon=Math.exp(-(((Math.abs(a-Math.PI)-2.65+y*3)/.14)**2));
        return [x,y,z+.004*tendon];
      },
      shade:(x,y,z)=>.81+.075*Math.cos(x*87)-.23*Math.max(0,(y-.06)*9)-.065*Math.sin(136*x+y*37)
    });
  n.finish();
  const head=joint(neck,"head",0,.246,.045);
  const wisps=wardenHead(head,mats,tools);
  const arms=sides.map(s=>wardenArm(spine,mats,tools,s));
  const legs=sides.map(s=>wardenLeg(pelvis,mats,tools,s));
  const {chain,keys}=handKeys(arms[0].fingers,mats,tools);
  return {motion,pelvis,spine,neck,head,arms,legs,skirt,hair:wisps,chain,keys};
}
