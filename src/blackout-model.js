// Blackout. Metres, +Z forward, floor-level root. The same model is
// used in the hall, spectator views, cinematics and the lobby portrait.
import * as T from "three";
import { form } from "./ghost-geometry.js";
import { blackoutHead } from "./blackout-hood.js";
import { shroud, cowl, sleeve } from "./blackout-cloth.js";
import { ashCloud } from "./blackout-ash.js";

const PI=Math.PI, sides=[-1,1];
const char=0x4b3b37, crust=0x735d50, deep=0x231b1b;
const coal=0x22171a, ember=0xe34e20, warm=0xf47832;
const rng=seed=>()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const charShade=(x,y,z)=>.83+.17*Math.sin(31*x+37*y+23*z)
  +.18*Math.sin(81*x-31*z)*Math.cos(69*y)+.14*Math.sin(139*z+88*y)+.11*Math.sin(x*245-y*158);
const cracked=(b,path,r=.0036)=>{
  const rear=path.reduce((z,p)=>z+p[2],0)<0;
  const outward=rear?-1:1;
  b.tube(path.map(([x,y,z])=>[x,y,z-outward*r*.76]),r*1.45,r*.38,coal,"plain",6,5);
  b.tube(path.map(([x,y,z])=>[x,y,z+outward*r*.50]),r*.76,r*.23,ember,"neon",6,5);
};

function arm(parent,mats,{joint,painter},side){
  const suffix=side<0?"L":"R", upperLen=side<0?.382:.366,foreLen=side<0?.394:.383;
  const clavicle=joint(parent,"clavicle."+suffix,side*.085,.343,0);
  const shoulder=joint(clavicle,"shoulder."+suffix,side*.131,-.009,-.010+side*.007);
  const u=painter(shoulder,mats);
  sleeve(u,side);
  form(u,[[-upperLen-.03,.022,.024],[-upperLen,.041,.042],[-.28,.045,.053],
    [-.137,.054,.058],[-.086,.067,.062],[0,.069,.064],[.049,.040,.039],[.056,0,0]],0x392d2e,
    {facets:false,wrap:true,segments:16,fold:.08,shade:charShade});
  u.finish();
  const elbow=joint(shoulder,"elbow."+suffix,0,-upperLen,0),e=painter(elbow,mats);
  e.part(new T.SphereGeometry(1,9,6).scale(.036,.043,.034),0,0,0,char);
  form(e,[[-foreLen-.012,.018,.017],[-foreLen,.023,.021],[-foreLen+.019,.026,.025],
    [-foreLen+.029,.023,.020],[-.328,.022,.020,-.002],[-.287,.027,.026,-.004],
    [-.214,.031,.030,-.011],[-.172,.037,.033,-.011],[-.121,.046,.041,-.007],
    [-.083,.047,.042,-.004],[-.027,.039,.038],[.024,.026,.028]],char,{
    wrap:true,facets:false,segments:19,fold:.11,
    deform:([x,y,z],a)=>[x+.004*Math.cos(a*3+y*8),y,z+.003*Math.sin(a*4+y*13)],
    shade:(x,y,z)=>charShade(x,y,z)*(.54+.59*T.MathUtils.smoothstep(-y,.024,.14))
  });
  for(const d of sides){
    e.tube([[d*.033,-.056,.016],[d*.020,-.133,.030],[d*.006,-.247,.021],[d*.011,-foreLen,.017]],.005,.0013,0x786055,"plain",9,5);
    e.tube([[d*.029,-.076,-.031],[d*.024,-.161,-.036],[d*.012,-.253,-.027],[d*.009,-foreLen,-.017]],.005,.0018,0x5e4c45,"plain",8,5);
  }
  cracked(e,[[side*.018,-.065,.035],[side*.011,-.093,.038],[-side*.013,-.119,.036],[side*.012,-.159,.031]],.0021);
  e.finish();
  const wrist=joint(elbow,"wrist."+suffix,0,-foreLen,0),h=painter(wrist,mats);
  form(h,[[-.096,.041,.021,.007],[-.078,.049,.025,.009],[-.042,.040,.026,.006],[-.01,.022,.022],[.016,.019,.018]],char,
    {wrap:true,facets:false,segments:16,fold:.075,seed:81+side,shade:charShade});
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.024;
    h.tube([[x*.39,-.004,-.017],[x*.73,-.035,-.021],[x,-.087,-.015]],.004,.0025,0x735849,"plain",7,5);
    h.tube([[x*.28,-.012,.016],[x*.71,-.061,.023],[x,-.086,.021]],.004,.0022,0x634d43,"plain",6,5);
  }
  h.finish();
  const thumb=joint(wrist,"thumb."+suffix,side*.026,-.024,.005),digit=painter(thumb,mats);
  digit.tube([[0,0,0],[side*.032,-.031,.016],[side*.039,-.079,.041],[side*.019,-.111,.068]],.017,.007,char,"plain",10);
  digit.tube([[side*.019,-.11,.068],[side*.005,-.125,.081],[-side*.009,-.131,.088]],.007,.0006,deep,"plain",6);
  digit.finish();
  const fingers=joint(wrist,"fingers."+suffix,0,-.085,.006),f=painter(fingers,mats);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.024,len=[.18,.224,.241,.196][i]*(side<0?1:.96);
    const spread=x*(1.66+i*.05);
    // Three sharply flexed phalanges, visible knuckles, distinct charred
    // nails. Fingers taper into hooks and do not resemble blunt tubes.
    const pts=[[x,0,0],[x*1.34,-len*.35,.009],[spread,-len*.64,.040],[spread*.96,-len*.84,.072],[spread*.87,-len*.89,.09]];
    f.tube(pts,.014,.006,char,"plain",10);
    f.part(new T.SphereGeometry(1,7,4).scale(.011,.012,.010),...pts[1],crust);
    f.part(new T.SphereGeometry(1,7,4).scale(.008,.009,.007),...pts[2],0x66514a);
    f.tube([pts[3],[spread*.86,-len*.94,.108],[spread*.64,-len*.95,.148]],.0085,.0005,deep,"plain",7);
    if(i===1)cracked(f,[[x,-.02,-.007],[x*1.27,-len*.26,-.005],[spread,-len*.44,.008]],.0014);
  }
  f.finish();
  return {side,clavicle,shoulder,elbow,wrist,thumb,fingers};
}

// Tapered interwoven 3D smoke sheets with deformed cross sections. Each
// has a solid, ragged cinder core and multiple wispy silhouettes; each
// segment is part of an articulated group for individual motion.
function smokeLoft(p,points,width,a,color,tail=false){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  const steps=tail?6:10,radial=5;
  const g=new T.TubeGeometry(path,steps,1,radial,false),pa=g.attributes.position;
  const c=new T.Vector3(),tint=[],base=new T.Color(color).convertLinearToSRGB();
  for(let i=0;i<=steps;i++){
    const t=i/steps;path.getPointAt(t,c);
    // No abrupt cylinders cut off at the waist. The smoke grows out of
    // narrow curling roots, expands into its middle and then atomizes
    // into fine, irregularly flattened wisps near the floor.
    const taper=(tail?.15:.21)*(1-t)+(.96*Math.sin(PI*t)**1.12)+.012;
    for(let j=0;j<=radial;j++){
      const k=i*(radial+1)+j,angle=PI*2*j/radial;
      const ripple=1+.135*Math.sin(angle*3+t*12+a)+.085*Math.cos(angle*2-t*18);
      const r=width*taper*ripple;
      pa.setXYZ(k,c.x+(pa.getX(k)-c.x)*r,c.y+(pa.getY(k)-c.y)*r,c.z+(pa.getZ(k)-c.z)*r*(.64+.15*Math.sin(a+t*8)));
      const shade=.82+.13*Math.sin(angle*2+a+t*10)+.13*Math.sin(t*8+a);
      tint.push(base.r*shade,base.g*shade,base.b*shade);
    }
  }
  g.computeVertexNormals();
  g.setAttribute("tint",new T.Float32BufferAttribute(tint,3));
  p.part(g,0,0,0,color);
}
function smokeStrand(p,random,a,reach){
  const x=Math.sin(a),z=Math.cos(a)*.78,width=.020+random()*.014;
  const path=[
    [x*.12,.135,z*.15],
    [x*.14,-.08,z*.12],
    [x*.13+.032*Math.sin(a*2),-.33,z*.12],
    [x*(reach*.72)+.047*Math.cos(a*3),-.58,z*reach*.68],
    [x*reach+.063*Math.sin(a*3),-.78+random()*.21,z*(reach+.035)+.035*Math.cos(a*2)]
  ];
  smokeLoft(p,path,width,a,random()<.35?0x231f28:0x17151a);
  const c=path[2],d=path[3];
  smokeLoft(p,[c,[d[0]-.035*Math.cos(a),d[1]-.024,d[2]+.055*Math.sin(a)],
    [path[4][0]-.069*Math.cos(a),path[4][1]+.02,path[4][2]+.075*Math.sin(a)]],width*.55,a+.8,0x242126,true);
}

export function buildBlackout(root,mats,helpers){
  const {joint,painter}=helpers,random=rng(312);
  const fabric={...mats,shroud:mats.shroud??mats.plain};
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.05,0);
  const spine=joint(pelvis,"spine",0,.341,0),cloak=joint(spine,"cloak");
  // At rest the glide adds 10 cm to the height of the whole figure.
  shroud(painter(cloak,fabric),pelvis.position.y+spine.position.y+.10);
  cowl(painter(spine,fabric));
  const neck=joint(spine,"neck",0,.356,0),head=joint(neck,"head",0,.258,.046);
  const fissures=blackoutHead(head,fabric,helpers);
  const arms=sides.map(s=>arm(spine,fabric,helpers,s));

  // Solid, curling silhouettes inside the hollow coat, with translucent
  // drifting smoke behind them. All use the existing velocity wake.
  const smoke=Array.from({length:5},(_,j)=>{
    const pivot=joint(pelvis,"smoke."+j,0,-.045,0),p=painter(pivot,mats);
    for(let i=0;i<2;i++){
      const a=(j*2+i)*PI*2/10+.11*(random()-.5);
      smokeStrand(p,random,a,.053+random()*.103);
    }
    p.finish();return pivot;
  });
  const ash=mats.ash?ashCloud(motion,mats.ash):null;
  const sparks=Array.from({length:3},(_,j)=>{
    const g=joint(motion,"sparks."+j),p=painter(g,mats);
    for(let i=0;i<15;i++){
      const a=random()*2*PI,r=.053+.30*random(),size=.0018+random()*.0024,y=random()**2*1.22-.59;
      const fragment=new T.OctahedronGeometry(size,0).scale(1,1.3+random()*1.3,1);
      fragment.setIndex(Array.from({length:fragment.attributes.position.count},(_,k)=>k));
      p.part(fragment,Math.sin(a)*r,y,
        Math.cos(a)*r*.78,i%4===0?warm:ember,"neon",.22,0,(random()-.5)*.9);
    }
    p.finish();return g;
  });
  const veil={amount:0,origin:new T.Vector3(),uniform:mats.shroud?.uniforms?.veil,whole:mats.shroud?.uniforms?.wholeVeil,materials:[mats.plain,mats.neon,mats.shroud].filter(Boolean)};
  return {motion,pelvis,spine,veil,spineBind:spine.position.clone(),neck,head,arms,legs:[],cloak,smoke,sparks,ash,fissures};
}
