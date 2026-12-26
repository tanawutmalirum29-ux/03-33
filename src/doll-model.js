import * as T from "three";
import { bead, brass, china, patch, plainDetail, profile, sides } from "./doll-geometry.js";
import { bodice, skirtDress, skirtOrigin, sleeve, waist } from "./doll-dress.js";
import { dollHead } from "./doll-head.js";

const { PI, cos, sin }=Math;
const jointDark=0x433129,hinge=0xaa8d76;
// Offset the wear between left and right ceramic shells.
const glaze=(side,u)=>side<0?.75*u:.26+.72*u;
// The combat solver uses this same rigid transform. Four fingers cradle
// the rear of the barrel with the thumb around its opposite side.
export const DOLL_GRIP_ANGLE=-PI/3;
const gripAxis=new T.Vector3(-sin(DOLL_GRIP_ANGLE),cos(DOLL_GRIP_ANGLE),0);
const gripAcross=new T.Vector3(gripAxis.y,-gripAxis.x,0);
const gripCenter=new T.Vector3(0,-.059,.063);
const gripAxial=.125;
function gripPoint(along,angle,radius=.046){
  return gripCenter.clone().addScaledVector(gripAxis,along).addScaledVector(gripAcross,cos(angle)*radius)
    .add(new T.Vector3(0,0,sin(angle)*radius)).toArray();
}

// Closure is built from the same thumb and phalanx topology as the
// relaxed hand. Only those two buffer ranges change while picking up the
// arm. The alternate surfaces are never added to the actor or rendered.
function closure(mesh,paint,draw){
  const target=new T.Group(),p=paint(target);
  draw(p,true);p.finish();
  const pose=target.children[0].geometry;
  const ranges=["position","normal"].map(name=>{
    const attr=mesh.geometry.attributes[name],closed=pose.attributes[name].array;
    const start=attr.array.length-closed.length;
    attr.setUsage(T.DynamicDrawUsage);
    return {attr,start,base:attr.array.slice(start),closed};
  });
  pose.dispose();
  return ranges;
}

function thumb(p,closed){
  const path=closed?[[.021,-.031,.003],[.040,-.034,.026],[.045,-.036,.052],[.046,-.042,.070]]
    :[[.021,-.031,.003],[.042,-.052,.011],[.051,-.078,.025],[.045,-.097,.039]];
  p.tube(path,.013,.006,china,"plain",8,6);
  bead(p,...path.at(-1),.006,.006,.006,china,7,4);
}

function freeFingers(f,closed){
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.019,len=[.071,.086,.094,.082][i],curl=.041-.006*i;
    bead(f,x,0,0,.009,.009,.008,hinge,8,4);
    // Wrap the three segments around the tapered upper arm. The thumb
    // opposes the tips on the far side of the ceramic.
    const radius=.0435-.043*x;
    const arc=t=>[x,-.007-radius*sin(t),.048-radius*cos(t)];
    const endAngle=len*23;
    const knuckle=closed?arc(.56):[x*1.15,-len*.44,.004];
    const middle=closed?arc(1.21):[x*1.22,-len*.76,curl*.46];
    const tip=closed?arc(endAngle):[x*1.18,-len,curl];
    f.tube([[x,0,0],knuckle,middle,tip],.009,.0058,china,"plain",8,6);
    for(const [k,a] of [[knuckle,closed?-.56:-.25],[middle,closed?-1.21:-.64]]){
      f.part(new T.TorusGeometry(.007,.001,3,7),...k,jointDark,"plain",a);
    }
    bead(f,...tip,.0058,.006,.0058,china,7,4);
  }
}

function hand(wrist,side,name,{joint,paint}){
  const h=paint(wrist);
  bead(h,0,0,0,.020,.022,.021,hinge);
  profile(h,[[-.081,.032,.015,.004,.73],[-.065,.039,.021,.003],
    [-.044,.034,.022],[-.023,.024,.019],[-.012,.021,.020,0,.88],[-.010,.016,.016,0,.45]],
    14,china,"china");
  if(side<0){
    h.tube([[-.023,-.029,.008],[-.046,-.033,.029],gripPoint(-.034,3.75,.047),
      gripPoint(-.040,3.0,.046),gripPoint(-.045,2.15,.044),gripPoint(-.047,1.65,.044)],.012,.007,china,"plain",12);
    bead(h,...gripPoint(-.047,1.65,.044),.007,.007,.007,china,7,4);
  }else thumb(h,false);
  h.finish();
  const fingers=joint(wrist,"fingers."+name,0,-.075,.003),f=paint(fingers);
  if(side>0)freeFingers(f,false);
  else for(let i=0;i<4;i++){
    const x=(i-1.5)*.019;
    bead(f,x,0,0,.009,.009,.008,hinge,8,4);
    const local=(angle,radius)=>{
      const p=gripPoint(x*1.10,angle,radius);p[1]+=.075;p[2]-=.003;return p;
    };
    const middle=local(-.55,.046);
    f.tube([[x,-.003,0],local(-1.22,.050),middle,local(.18,.045),
      local(.87,.044),local(1.40,.043)],.0096,.0062,china,"plain",12);
    f.part(new T.TorusGeometry(.0065,.0017,4,8),...middle,jointDark,"plain",PI/2);
    bead(f,...local(1.40,.043),.006,.006,.006,china,7,4);
  }
  f.finish();
  const grip=side>0?[...closure(wrist.children[0],paint,thumb),
    ...closure(fingers.children[0],paint,freeFingers)]:null;
  return {fingers,grip};
}

function arm(parent,side,tools){
  const {joint,paint}=tools,name=side<0?"L":"R";
  const shoulder=joint(parent,"shoulder."+name,side*.148,.181,0),cloth=paint(shoulder);
  sleeve(cloth,side);
  // The needle arm unseats just below the cuff. The empty sleeve and its
  // recessed brass socket stay on the body. The plug travels with the arm.
  const cuff=side<0?.105:0;
  const socket=side<0?joint(shoulder,"socket.L",0,-cuff,0):null;
  const link=socket?joint(socket,"upperArm.L"):shoulder;
  const a=socket?paint(link):cloth;
  if(socket){
    profile(cloth,[[-.096,.040,.039,0,.64],[-.110,.041],[-.113,.035,.035,0,1.35],
      [-.112,.025,.025,0,.56],[-.085,.022,.022,0,.18],[-.082,0,0,0,.09]].reverse(),10,brass);
    cloth.finish();
    profile(a,[[-.023,.036,.035,0,.58],[-.020,.038],[-.013,.038,.038,0,1.4],
      [-.011,.034],[-.008,.016,.016,0,.7],[.014,.015]],10,brass);
    bead(a,0,.020,0,.023,.022,.023,hinge,10,5);
  }
  profile(a,[[-.283,.019,.018,0,.38],[-.275,.029,.028,0,.52],[-.272,.030,.029],
    [-.224,.031,.032],[-.13,.036,.035],[socket?-.121:-.107,.037,.036,0,.82],
    [socket?-.120:-.072,.034,.034,0,.44]],
    14,china,"china",([x,y,z,l,u,v])=>[x,y+cuff,z,l,glaze(side,u),v]);
  a.finish();
  const elbow=joint(link,"elbow."+name,0,cuff-.293,0),b=paint(elbow);
  bead(b,0,0,0,.028,.028,.028,hinge,14,7);
  bead(b,side*.026,0,0,.003,.011,.011,jointDark,8,4);
  profile(b,[[-.264,.014,.014,0,.47],[-.262,.019,.019,0,.54],
    [-.256,.019,.019],[-.208,.021,.021],[-.093,.031,.030],[-.049,.032,.031],
    [-.022,.028,.027],[-.019,.027,.026,0,.48],[-.012,.019,.018,0,.27]],
    14,china,"china",([x,y,z,l,u,v])=>[x,y,z,l,glaze(-side,u),v]);
  b.finish();
  const wrist=joint(elbow,"wrist."+name,0,-.275,0);
  return {side,shoulder,socket,link,elbow,wrist,...hand(wrist,side,name,tools)};
}

function shoe(p,side){
  const leather=0x372827;
  // Stacked heel, curved welt and a rounded toe. The two contact patches
  // sit between the toe and heel roll limits of sampleDollStep.
  profile(p,[[-.010,.032,.029,-.020, .8],[-.006,.035,.034,-.020],
    [.020,.036,.035,-.019],[.025,.034,.033,-.019]],14,0x281e1c);
  const spring=z=>.023*(1-T.MathUtils.smoothstep(z,.015,.100))+.008*T.MathUtils.smoothstep(z,.135,.16);
  profile(p,[[-.010,0,0,.093],[-.010,.049,.108,.052],[-.005,.052,.111,.052],
    [.006,.052,.111,.052,1.65],[.009,.050,.110,.052,.88]],18,0x322422,null,
    ([x,y,z,l])=>[x*(.89+z*1.55),y+spring(z),z,l]);
  profile(p,[[.007,.051,.110,.052, .72],[.021,.051,.109,.052],[.038,.050,.104,.049],
    [.050,.046,.089,.036,1.17],[.056,.042,.068,.016],[.061,.042,.056,.001],
    [.076,.042,.046,-.009],[.082,.039,.041,-.009,.72],[.074,.034,.034,-.009,.43]],
    20,leather,"china",([x,y,z,l,u,v],a,i)=>{
      const opening=i>3?T.MathUtils.smoothstep(z,-.011,.060):0;
      return [x*(.90+1.31*z),y+spring(z)*(i<3?1:0)-opening*(i-3)*.005,z,l,u,.22+.63*v];
    });
  profile(p,[[.048,.037,.062,.022, .83],[.064,.036,.058,.016],
    [.092,.030,.040,.004],[.125,.028,.029],[.142,.023,.025,0,.76]],14,china,"china");
  // A separate leather strap arches over the porcelain instep.
  function strap(u,v){
    const a=(u-.5)*PI;
    return [.043*sin(a),.036+.047*cos(a)+v*.014,.063-v*.026,1-.34*Math.abs(2*v-1)];
  }
  patch(p,12,2,0x473330,"china",strap);
  patch(p,12,1,0x241917,null,(u,v)=>{
    const [x,y,z]=strap(1-u,v);
    return [x*.947,y-.002,z];
  });
  for(const s of sides){
    p.box(side*.045,.058+s*.011,.050,.004,.0035,.025,brass);
    p.box(side*.045,.058,.050+s*.011,.004,.024,.0035,brass);
  }
  p.box(side*.047,.058,.052,.003,.003,.018,0xe0c092);
  p.finish();
}

function leg(parent,side,{joint,paint}){
  const name=side<0?"L":"R",x=side*.073,upperLen=.38,ankleHeight=.105,lowerLen=.54-ankleHeight;
  const hip=joint(parent,"hip."+name,x,0,0),a=paint(hip);
  profile(a,[[-upperLen+.014,.026,.024,0,.36],[-.360,.044,.043,0,.48],
    [-.354,.046,.044],[-.280,.049,.048],[-.209,.054,.050],[-.13,.059,.054,0,.85],
    [-.030,.057,.055,0,.41]],16,china,"china",
    ([x,y,z,l,u,v],angle,i)=>[x,y+(i<3?.012*cos(angle):0),z,l,glaze(side,u),v]);
  a.finish();
  const knee=joint(hip,"knee."+name,0,-upperLen,0),b=paint(knee);
  bead(b,0,0,0,.038,.039,.038,hinge,14,7);
  bead(b,.035*side,0,0,.005,.016,.016,jointDark,8,4);
  profile(b,[[-.439,.025,.026,0,.84],[-.38,.030,.029],[-.34,.031,.031],
    [-.247,.037,.038,-.004],[-.142,.046,.048,-.007],[-.085,.046,.047,-.004],
    [-.029,.043,.042],[-.024,.041,.040,0,.54],[-.013,.025,.026,0,.24]],16,china,"china",
    ([x,y,z,l,u,v],a,i)=>[x,y+(i>5?-.006*cos(a):0),z,l,glaze(-side,u),v]);
  profile(b,[[-.365,.029,.029,0,.6],[-.362,.034,.034,0,1.35],
    [-.343,.034,.034],[-.341,.030,.030,0,1.6]],14,0x402d25);
  b.finish();
  const foot=joint(knee,"ankle."+name,0,-lowerLen,0);
  shoe(paint(foot),side);
  foot.children[0].geometry.translate(0,-ankleHeight,0);
  return {hip,knee,foot,upperLen,lowerLen,ankleHeight,x};
}

function syringe(wrist,{joint,paint}){
  const mount=gripCenter.clone().addScaledVector(gripAxis,-gripAxial);
  const prop=joint(wrist,"syringe",...mount.toArray()),p=paint(prop);
  prop.rotation.z=DOLL_GRIP_ANGLE;
  // Hand and needle stain all use the same 37 mm shell and tip position.
  profile(p,[[-.064,.037],[.181,.037]],24,0xf7efe7,"glass");
  const metal=([x,y,z,l],a)=>[x,y,z,l*(.84+.17*cos(4*a)+.13*sin(7*a))];
  profile(p,[[-.115,.005],[-.107,.011],[-.094,.011],[-.091,.019],
    [-.079,.021],[-.073,.042,.042,0,.54],[-.068,.043],[-.056,.043],
    [-.053,.041,.041,0,1.42],[-.052,.036]],18,brass,null,metal);
  profile(p,[[.169,.036],[.170,.042],[.175,.043,.043,0,1.46],[.190,.043],
    [.194,.027,.027,0,.65],[.202,.026],[.207,.011],[.230,.011],
    [.232,.031,.031,0,1.35],[.245,.032],[.248,.010],[.254,.008]],18,brass,null,metal);
  for(const s of sides){
    p.tube([[.039*s,.183,0],[.057*s,.183,0]],.0045,.0045,brass,"plain",1,7);
    bead(p,.058*s,.183,0,.009,.010,.010,brass,8,4);
    p.tube([[s*.037,-.057,0],[s*.037,.174,0]],.002,.002,0x96734d,"plain",1,6);
  }
  p.part(new T.TorusGeometry(.035,.005,6,24),0,.289,0,0xb78a59);
  profile(p,[[-.232,0],[-.221,.002],[-.113,.003],[-.107,.006]],9,0xc4bdaf);
  p.finish();return prop;
}

export function buildDoll(root,mats,{joint,painter}){
  const material={plain:mats.doll??mats.plain};
  const paint=group=>painter(group,material,plainDetail),tools={joint,paint};
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,.924,0);
  const spine=joint(pelvis,"spine",0,waist,0),skirt=joint(pelvis,"skirt",0,skirtOrigin,0);
  skirtDress(paint(skirt));bodice(paint(spine));
  const neck=joint(spine,"neck",0,.255,0),n=paint(neck);
  profile(n,[[-.044,.052,.045,0,.46],[.004,.046,.041],[.051,.034,.034,.007],
    [.099,.039,.040,.012,.78],[.137,.047,.048,.014,.45]],18,china,"china");
  n.finish();
  const head=joint(neck,"head",0,.175,.015);
  const {buttons,bobRange}=dollHead(head,tools);
  const arms=sides.map(side=>arm(spine,side,tools));
  const legs=sides.map(side=>leg(pelvis,side,tools));
  return {motion,pelvis,spine,neck,head,arms,legs,skirt,syringe:syringe(arms[0].wrist,tools),buttons,bobRange};
}
