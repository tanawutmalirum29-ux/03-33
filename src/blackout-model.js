// Blackout — a burned, emaciated residence spirit, still wearing the
// shadows of a scorched face. Original geometry; no texture downloads,
// extra lights or particle allocations. All animated surfaces are local
// to the same game rig and use the existing plain / neon materials.
import * as T from "three";
import { form } from "./ghost-geometry.js";

const PI=Math.PI, sides=[-1,1];
const soot=0x242126, char=0x302a2b, crust=0x413839, deep=0x100f13;
const coal=0x22171a, ember=0xe34e20, warm=0xf47832;
const rng=seed=>()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const gauss=(x,y,cx,cy,wx,wy)=>Math.exp(-(((x-cx)/wx)**2)-((y-cy)/wy)**2);
const charShade=(x,y,z)=>.89+.14*Math.sin(31*x+37*y+23*z)+.11*Math.sin(81*x-31*z)*Math.cos(69*y)+.09*Math.sin(139*z+88*y);
const cracked=(b,path,r=.0036)=>{
  const rear=path.reduce((z,p)=>z+p[2],0)<0;
  const outward=rear?-1:1;
  b.tube(path.map(([x,y,z])=>[x,y,z-outward*r*.76]),r*1.45,r*.38,coal,"plain",7);
  b.tube(path.map(([x,y,z])=>[x,y,z+outward*r*.50]),r*.76,r*.23,ember,"neon",8);
};

// In contrast to tubes laid over a spherical head, this single sculpted
// skull has recessed eye sockets, sunk temples, pronounced orbit ridges,
// an asymmetrical broken jaw, and a long shadowed face.
const skull=[
  [-.174,.012,.023,.015],[-.161,.033,.041,.019],[-.140,.049,.056,.022],
  [-.112,.062,.073,.018],[-.083,.071,.080,.014],[-.050,.081,.093,.004],
  [-.024,.093,.104,-.003],[.005,.100,.104,-.006],[.034,.097,.105,-.009],
  [.064,.102,.112,-.010],[.096,.099,.111,-.017],[.124,.089,.100,-.025],
  [.151,.071,.088,-.034],[.177,.045,.055,-.038],[.190,.006,.012,-.046]
];
const relief=(x,y)=>{
  const ax=Math.abs(x), eyeY=.026+x*.04;
  return -.036*gauss(ax,y,.041,eyeY,.026,.028)
    +.017*gauss(ax,y,.064,-.025,.021,.02)
    -.023*gauss(ax,y,.053,-.077,.028,.026)
    -.014*gauss(ax,y,.089,.068,.024,.034)
    +.013*gauss(x,y,0,-.008,.012,.047)
    -.014*gauss(x,y,0,-.048,.017,.018)
    -.018*gauss(x,y,.004,-.101,.044,.015);
};
function surface(rings,x,y,extra=()=>0){
  let i=1;
  while(i<rings.length-1&&y>rings[i][0])i++;
  const a=rings[i-1],b=rings[i],f=T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
  const mix=(j)=>T.MathUtils.lerp(a[j]||0,b[j]||0,f);
  const w=mix(1),front=Math.sqrt(Math.max(0,1-(x/w)**2));
  return mix(3)+mix(2)*front+extra(x,y)*front**.4;
}
const faceZ=(x,y)=>surface(skull,x,y,relief);
function face(h){
  form(h,skull,0x49403f,{
    segments:36,seed:312,
    deform:([x,y,z],a,i)=>{
      const facing=Math.max(0,Math.cos(a));
      // An underlying damaged bony structure; only the back/sides receive
      // irregular displacement, so orbital geometry tracks the same relief.
      const damage=(1-facing)*.005*Math.sin(7*a+i*.71);
      return [x+damage,y+damage*.45,z+relief(x,y)*facing**.4];
    },
    shade:(x,y,z)=>{
      const ax=Math.abs(x);
      return charShade(x,y,z)*(z<.01?.76:1-.60*gauss(ax,y,.041,.026+x*.04,.031,.035)
        -.29*gauss(ax,y,.056,-.073,.031,.035)-.36*gauss(x,y,0,-.101,.049,.021));
    }
  });
  for(const s of sides){
    const ex=s*.041,ey=.026+ex*.04;
    // Heavy angular orbital rim and actual concave-looking dark eye. A
    // faint tiny red-hot coal deep inside is readable only up close.
    h.ball(ex,ey,faceZ(ex,ey)+.004,.023,.018,.007,deep,"plain",0,s*.12,s*.12);
    h.ball(ex+s*.002,ey+.003,faceZ(ex,ey)+.011,.0056,.004,.0032,0x5e180e,"neon");
    h.ball(ex+s*.002,ey+.003,faceZ(ex,ey)+.013,.0018,.0015,.0012,0xa43d1e,"neon");
    const contours=(points,offset=.002)=>points.map(([x,y])=>[s*x,y,faceZ(s*x,y)+offset]);
    h.tube(contours([[.018,.049],[.039,.060],[.062,.052],[.077,.026]]),.009,.003,0x393133,"plain",9);
    h.tube(contours([[.020,.012],[.041,.003],[.061,.012],[.077,.022]]),.003,.002,0x282325,"plain",8);
    h.tube(contours([[.068,-.009],[.084,-.017],[.063,-.041],[.057,-.061]]),.005,.002,crust,"plain",8);
    h.tube(contours([[.078,-.070],[.059,-.112],[.034,-.141]]),.005,.0018,char,"plain",8);
    // Burned ear remnants, skin pulled back rather than symmetrical horns.
    h.tube([[s*.088,.018,-.011],[s*.105,.032,-.017],[s*.106,-.019,-.019],[s*.092,-.039,-.007]],.010,.0035,char,"plain",9);
  }
  const seam=[[-.049,-.099],[-.031,-.092],[-.016,-.103],[-.004,-.097],
    [.011,-.110],[.029,-.096],[.045,-.103]];
  h.tube(seam.map(([x,y])=>[x,y,faceZ(x,y)+.005]),.009,.004,deep,"plain",10);
  // Uneven charcoal-colored remnants in the mouth, not a luminous grin.
  for(let i=0;i<6;i++){
    const x=-.027+i*.0109,y=-.099+(i%2)*.004;
    h.box(x,y,faceZ(x,y)+.010,.006,.006+(i%3)*.0015,.004,0x5f5047,"plain",-.12,0,(i-2.5)*.065);
  }
  // Two small, jagged breaks in the bone, one red-hot crack above the
  // temple and two barely warm branching cracks behind the head.
  cracked(h,[[-.068,.099,faceZ(-.068,.099)+.003],[-.047,.078,faceZ(-.047,.078)+.004],
    [-.063,.059,faceZ(-.063,.059)+.004],[-.077,.042,faceZ(-.077,.042)+.005]],.0032);
  cracked(h,[[.086,.063,.050],[.083,.035,.066],[.072,.023,.059],[.088,-.012,.037]],.0025);
  h.tube([[-.024,-.145,.055],[-.010,-.160,.048],[.014,-.155,.056]],.003,.0017,crust,"plain",7);
  // Splintered insulation and wisps rooted to the rear skull rather than
  // large symmetrical devil horns. Asymmetry gives an unfamiliar silhouette.
  const cables=[
    [[-.054,.139,-.093],[-.081,.191,-.112],[-.047,.228,-.127],[-.096,.260,-.139]],
    [[-.027,.158,-.129],[-.039,.197,-.160],[-.009,.231,-.162],[-.027,.292,-.192]],
    [[.067,.102,-.087],[.093,.147,-.102],[.115,.158,-.151],[.128,.206,-.175]],
    [[.028,.155,-.101],[.042,.213,-.121],[.094,.223,-.137],[.077,.267,-.151]]
  ];
  for(const [i,path] of cables.entries()){
    h.tube(path,.017-i*.002,.0018,i%2?char:soot,"plain",10);
    if(i===0||i===3)h.ball(...path.at(-1),.0035,.0045,.0035,0x8d2d16,"neon");
  }
}

function arm(parent,mats,{joint,painter},side){
  const suffix=side<0?"L":"R", upperLen=side<0?.414:.387,foreLen=side<0?.431:.418;
  const shoulder=joint(parent,"shoulder."+suffix,side*.219,.429,-.036+side*.014);
  const u=painter(shoulder,mats);
  form(u,[[-upperLen,.026,.027,.002],[-upperLen*.80,.034,.038,-.006],
    [-upperLen*.56,.046,.047,-.019],[-upperLen*.2,.059,.055,-.008],[-.02,.081,.069],[.046,.051,.053]],char,
    {segments:18,fold:.15,seed:51+side,shade:charShade});
  u.tube([[side*.057,-.04,-.018],[side*.084,-.085,-.032],[side*.059,-.153,-.033]],.021,.004,crust,"plain",8);
  u.tube([[side*.014,-.03,.057],[side*.009,-.17,.046],[side*.022,-upperLen+.041,.028]],.012,.004,crust,"plain",10);
  cracked(u,[[side*.030,-.072,.055],[side*.043,-.137,.037],[side*.025,-.199,.046],[side*.032,-.294,.029]],.0041);
  u.finish();
  const elbow=joint(shoulder,"elbow."+suffix,0,-upperLen,0),e=painter(elbow,mats);
  e.ball(0,0,0,.036,.043,.034,char);
  form(e,[[-foreLen,.019,.019],[-foreLen*.83,.028,.026,-.007],[-foreLen*.61,.031,.029,-.012],
    [-foreLen*.25,.046,.039,.002],[-.017,.036,.036],[.024,.026,.028]],soot,{segments:16,fold:.11,seed:60+side,shade:charShade});
  for(const x of [-.017,.017])e.tube([[x,-.04,.022],[x*1.47,-.18,.030],[x*.72,-foreLen,.015]],.008,.003,0x4a3d3b,"plain",10);
  cracked(e,[[side*.018,-.035,.029],[-side*.013,-.119,.036],[side*.018,-.192,.025],[side*.003,-.338,.022]],.0028);
  e.finish();
  const wrist=joint(elbow,"wrist."+suffix,0,-foreLen,0),h=painter(wrist,mats);
  form(h,[[-.096,.041,.021,.007],[-.078,.049,.025,.009],[-.042,.040,.026,.006],[-.01,.022,.022],[.016,.019,.018]],char,
    {segments:16,fold:.075,seed:81+side,shade:charShade});
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.024;
    h.tube([[x*.39,-.004,-.017],[x*.73,-.035,-.021],[x,-.087,-.017]],.0058,.0035,crust,"plain",7);
  }
  // Thumb hooked inward, at a separate socket from the four fingers.
  h.tube([[side*.026,-.024,.005],[side*.058,-.055,.021],[side*.057,-.103,.046],[side*.035,-.130,.066]],.017,.0045,char,"plain",10);
  h.tube([[side*.037,-.12,.060],[side*.023,-.148,.082]],.006,.0016,deep,"plain",6);
  h.finish();
  const fingers=joint(wrist,"fingers."+suffix,0,-.085,.006),f=painter(fingers,mats);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.024,len=[.18,.224,.241,.196][i]*(side<0?1:.96);
    const spread=x*(1.22+i*.04);
    // Three sharply flexed phalanges, visible knuckles, distinct charred
    // nails. Fingers taper into hooks and do not resemble blunt tubes.
    const pts=[[x,0,0],[x*1.16,-len*.35,.009],[spread,-len*.64,.040],[spread*.91,-len*.88,.075],[spread*.75,-len*.96,.104]];
    f.tube(pts,.013,.0038,char,"plain",10);
    f.ball(...pts[1],.011,.012,.010,crust);
    f.ball(...pts[2],.008,.009,.007,0x443835);
    f.tube([pts[3],[spread*.83,-len*.96,.098],[spread*.61,-len*.99,.123]],.0065,.0012,deep,"plain",7);
    if(i===1||i===2)cracked(f,[[x,-.02,-.007],[x*1.17,-len*.26,.002],[spread,-len*.44,.026]],.0019);
  }
  f.finish();
  return {side,shoulder,elbow,wrist,fingers};
}

// Tapered interwoven 3D smoke sheets with deformed cross sections. Each
// has a solid, ragged cinder core and multiple wispy silhouettes; each
// segment is part of an articulated group for individual motion.
function smokeLoft(p,points,width,a,color,tail=false){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
  const steps=tail?10:15,radial=6;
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
  const x=Math.sin(a),z=Math.cos(a)*.78,width=.081+random()*.043;
  const path=[
    [x*.028,.135,z*.026],
    [x*.068,-.08,z*.061],
    [x*.13+.032*Math.sin(a*2),-.33,z*.12],
    [x*(reach*.72)+.047*Math.cos(a*3),-.58,z*reach*.68],
    [x*reach+.063*Math.sin(a*3),-.89+random()*.17,z*(reach+.035)+.035*Math.cos(a*2)]
  ];
  smokeLoft(p,path,width,a,random()<.35?0x393237:soot);
  const c=path[2],d=path[3];
  smokeLoft(p,[c,[d[0]-.035*Math.cos(a),d[1]-.024,d[2]+.055*Math.sin(a)],
    [path[4][0]-.069*Math.cos(a),path[4][1]+.02,path[4][2]+.075*Math.sin(a)]],width*.55,a+.8,0x242126,true);
}

export function buildBlackout(root,mats,helpers){
  const {joint,painter}=helpers, random=rng(312);
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.11,0);
  const spine=joint(pelvis,"spine",0,.045,0),b=painter(spine,mats);
  const ribs=[[-.10,.073,.060,-.009],[.01,.110,.082,-.034],[.11,.129,.091,-.053],
    [.20,.143,.103,-.074],[.30,.197,.116,-.087],[.39,.241,.134,-.070],
    [.46,.248,.141,-.046],[.51,.192,.127,-.012],[.57,.094,.088,.026],[.606,.057,.057,.044]];
  form(b,ribs,char,{
    segments:28,fold:.118,seed:30,
    deform:([x,y,z],a,i)=>[x+.009*Math.sin(i*1.7)*(1-Math.max(0,Math.cos(a))),y+.009*Math.sin(a*3+i),z],
    shade:charShade
  });
  // Curved exposed rib cage, folded shoulders and fused dorsal spine.
  for(const s of sides)for(let i=0;i<5;i++){
    const y=.451-i*.066,w=.185-i*.022;
    b.tube([[s*.023,y-.052,.056],[s*(w*.42),y-.023,.062],[s*(w*.83),y+.012,.046],
      [s*w,y+.018,-.017],[s*w*.94,y+.013,-.082]],.017-i*.0016,.0042,crust,"plain",9);
    b.tube([[s*(w*.24),y-.05,.068],[s*(w*.56),y-.025,.064],[s*(w*.73),y+.001,.040]],.006,.0025,0x201a1c,"plain",6);
  }
  for(let i=0;i<6;i++){
    const y=.47-i*.078,z=-.166+(i-2)*.004;
    b.ball(0,y,z,.034-i*.002,.033,.024,0x423738);
    b.tube([[0,y,z],[.009,y+.01,z-.028],[.003,y+.032,z-.041]],.010,.002,crust,"plain",6);
  }
  for(const s of sides){
    b.tube([[s*.042,.543,.073],[s*.107,.51,.095],[s*.191,.475,.079],[s*.225,.413,.017]],.020,.007,crust,"plain",10);
    b.tube([[s*.175,.466,-.075],[s*.239,.492,-.091],[s*.282,.475,-.126]],.029,.0028,char,"plain",10);
    b.tube([[s*.101,.363,-.163],[s*.189,.303,-.136],[s*.123,.192,-.120]],.017,.0035,0x44383b,"plain",10);
  }
  b.finish();
  // Deep glowing seams rather than a large glowing target on the chest.
  // The backing cracks stay dark; the same luminance pulse affects all
  // ember veins on the rig, retaining the motion/blackout cue.
  const fissures=joint(spine,"fissures"),f=painter(fissures,mats);
  cracked(f,[[.015,.502,.093],[-.011,.438,.101],[.013,.371,.081],[-.015,.309,.047],
    [.005,.256,.043],[-.021,.204,.044],[.005,.136,.059],[-.013,.073,.056]],.007);
  cracked(f,[[.012,.373,.080],[.053,.352,.064],[.073,.292,.060],[.119,.272,.027]],.0043);
  cracked(f,[[-.010,.433,.100],[-.067,.421,.085],[-.112,.456,.090],[-.164,.433,.069]],.004);
  cracked(f,[[.005,.256,.043],[-.042,.239,.049],[-.056,.195,.047],[-.090,.173,.018]],.0033);
  cracked(f,[[.051,.349,.061],[.074,.390,.075],[.121,.405,.054]],.0025);
  cracked(f,[[-.023,.245,-.180],[-.051,.302,-.192],[-.032,.365,-.201],[.006,.409,-.174]],.0031);
  f.finish();
  const neck=joint(spine,"neck",0,.573,.052),n=painter(neck,mats);
  form(n,[[-.022,.057,.054,-.019],[.019,.059,.057,-.008],[.076,.040,.041,.015],
    [.136,.034,.037,.025],[.183,.047,.045,.029]],char,{segments:20,fold:.092,seed:87,shade:charShade});
  n.tube([[.028,-.011,.034],[.032,.061,.049],[.016,.131,.062],[.024,.179,.063]],.009,.004,crust,"plain",10);
  cracked(n,[[-.022,.010,.043],[-.011,.055,.054],[-.022,.107,.056]],.002);
  n.finish();
  const head=joint(neck,"head",0,.178,.032),h=painter(head,mats);face(h);h.finish();

  const arms=sides.map(s=>arm(spine,mats,helpers,s));
  // A tapering core hides the join between the ribcage and moving smoke
  // layers. No solid floor contact; the shadow appears to drift above it.
  const core=painter(pelvis,mats);
  form(core,[[-.67,.031,.022,-.035],[-.53,.081,.052,-.051],[-.31,.100,.071,-.027],
    [-.14,.115,.081,-.020],[.046,.112,.084,-.027],[.16,.089,.073,-.035],[.23,.061,.052,-.030]],soot,
    {segments:22,fold:.30,seed:444,deform:([x,y,z],a,i)=>[x+.018*Math.sin(a*3+i),y+.023*Math.sin(a*5+i*2),z],
      shade:charShade});
  core.finish();
  const smoke=Array.from({length:5},(_,j)=>{
    const pivot=joint(pelvis,"smoke."+j,0,-.045,0),p=painter(pivot,mats);
    for(let i=0;i<3;i++){
      const a=(j*3+i)*PI*2/15+.11*(random()-.5);
      smokeStrand(p,random,a,.25+random()*.16);
    }
    p.finish();return pivot;
  });
  // Small low-luminance drifting embers with asymmetric orbits. Everything
  // is in three pre-batched groups (no per-frame geometry or allocations).
  const sparks=Array.from({length:3},(_,j)=>{
    const g=joint(motion,"sparks."+j,0,.82,0),p=painter(g,mats);
    for(let i=0;i<6;i++){
      const a=random()*2*PI,r=.19+.23*random(),size=.0028+random()*.0035,y=random()*1.06-.44;
      const fragment=new T.OctahedronGeometry(size,0).scale(1,2+random()*1.4,1);
      fragment.setIndex(Array.from({length:fragment.attributes.position.count},(_,k)=>k));
      p.part(fragment,Math.sin(a)*r,y,
        Math.cos(a)*r*.78,i%4===0?warm:ember,"neon",.22,0,(random()-.5)*.9);
    }
    p.finish();return g;
  });
  return {motion,pelvis,spine,neck,head,arms,legs:[],smoke,sparks,fissures};
}
