import * as T from "three";
import { form, panel } from "./ghost-geometry.js";

// Original 03:33 haunted nurse automaton. Genuine 3D sewing buttons on a
// cracked ceramic mask, articulated doll sockets and a stained old uniform.
// Geometry is built once and batched per moving joint, as for the Warden.
const PI=Math.PI, sides=[-1,1];
// Grip spans the rear third of the barrel, not the plunger. The barrel
// crosses the fingers diagonally; fingers and opposed thumb wrap its
// circumference. The same rigid transform is used by the combat solver.
export const DOLL_GRIP_ANGLE=-PI/3;
const gripAxis=new T.Vector3(-Math.sin(DOLL_GRIP_ANGLE),Math.cos(DOLL_GRIP_ANGLE),0);
const gripAcross=new T.Vector3(gripAxis.y,-gripAxis.x,0);
const gripCenter=new T.Vector3(0,-.059,.063);
const gripAxial=.125;
function gripPoint(along,angle,radius=.046){
  return gripCenter.clone().addScaledVector(gripAxis,along).addScaledVector(gripAcross,Math.cos(angle)*radius)
    .add(new T.Vector3(0,0,Math.sin(angle)*radius)).toArray();
}

const porcelain=0xb9b6a9, chip=0x878278, crackColor=0x4b4540;
const dress=0x989b90, apron=0xb0b2a4, hem=0x797565, lining=0x585950;
const red=0x743635, seam=0x736e61, jointDark=0x48433d;
const hair=0x5a4030, hairDark=0x3b2b24, hairLight=0x816246;

// Fine decorative ceramic fractures, never floating apart from the shell.
function fracture(p,paths,color=crackColor,r=.0025){
  for(const path of paths)p.tube(path,r,r*.45,color,"plain",Math.max(5,path.length*2));
}
function button(parent,mats,joint,painter,side){
  const left=side<0;
  // Slightly mismatched blackened sewing buttons replace both eyes.
  const eye=joint(parent,left?"eye.button.L":"eye.button.R",side*.061,left?.043:.037,left?.131:.132);
  eye.rotation.set(left?-.13:.04,side*.16,left?-.32:.15);
  const b=painter(eye,mats), radius=left?.051:.045;
  b.part(new T.CylinderGeometry(radius,radius*.92,.018,24).rotateX(PI/2),0,0,.001,left?0x302a2a:0x29292b);
  b.ring(0,0,.009,radius*.90,.0038,left?0x5a514a:0x66625b);
  // Four recessed eyelets and two worn raised cross stitches; geometry is
  // readable even when the portrait is a small lobby thumbnail.
  const hole=.0125;
  for(const x of [-hole,hole])for(const y of [-hole,hole]){
    b.part(new T.CircleGeometry(.0065,12),x,y,.010,0x0d0c0c);
    b.part(new T.TorusGeometry(.0062,.0011,4,10),x,y,.011,0x494340);
  }
  const thread=left?0xc5b6a0:0xe4d8bd;
  b.tube([[-hole,-hole,.012],[-.003,-.003,.019],[.003,.003,.019],[hole,hole,.012]],.0029,.0025,thread,"plain",7);
  b.tube([[-hole,hole,.012],[-.003,.003,.021],[.003,-.003,.021],[hole,-hole,.012]],.0029,.0025,thread,"plain",7);
  if(left)b.tube([[hole,-hole,.012],[.027,-.029,.019],[.030,-.054,.020],[.021,-.075,.016]],.0021,.001,thread,"plain",8);
  // Chip and a worn shine on the rim, no fake glowing eyeballs.
  b.tube([[-radius*.75,radius*.50,.010],[-radius*.83,radius*.24,.010],[-radius*.70,radius*.34,.011]],.0015,.001,0x908073);
  b.finish();
  return eye;
}

function mask(h){
  // A carved, slightly asymmetric ceramic head with a chipped jaw and a
  // distinctive mask seam. Pale planes contrast with the black button eyes.
  form(h,[[-.142,.028,.041,.032],[-.127,.064,.066,.024],[-.089,.096,.084,.013],
    [-.045,.118,.105,.006],[.004,.139,.114,.005],[.043,.140,.113,.001],
    [.087,.133,.115,-.005],[.128,.117,.105,-.012],[.172,.077,.072,-.02],
    [.188,.029,.036,-.025],[.189,.002,.002,-.025]],porcelain,{
      segments:26,seed:321,
      deform:([x,y,z],a,i)=>{
        if(i<4&&x>0){x*=.955;y-=.005*Math.max(0,Math.sin(a));}
        if(i===5&&Math.abs(x)>.03&&Math.abs(x)<.104&&z>.05)z-=.008;
        return [x,y,z];
      },
      shade:(x,y,z)=>Math.abs(x)>.11?.88:y<-.09?.92:1
    });
  for(const s of sides){
    h.ball(s*.134,-.014,-.013,.025,.037,.021,porcelain);
    h.ball(s*.144,-.013,.003,.010,.023,.009,chip);
    h.ball(s*.061,.039,.111,.054,.052,.013,0x6a6057,"plain",0,s*.1,-s*.09);
    h.ball(s*.061,.039,.121,.048,.046,.008,0x342c2b);
    // Faint blush, the old paint chipped and discolored.
    h.ball(s*.096,-.034,.098,.026,.017,.003,s<0?0x96695e:0x8d7468);
    h.tube([[s*.018,.090,.108],[s*.062,.104,.114],[s*.103,.086,.093]],.0055,.0025,0x645548);
  }
  // Pointed nose planes, closed base inside the mask.
  form(h,[[-.026,.016,.008,.123],[-.015,.018,.017,.128],[.003,.010,.016,.122],
    [.044,.006,.005,.111]],0xb7b1a5,{segments:12,seed:12});
  for(const s of sides)h.ball(s*.011,-.022,.140,.0037,.0028,.0025,0x62584e);
  // Disturbingly fixed asymmetrical smile, black opening with cracked lip
  // edges and fine stitches. A doll, not a living wound.
  panel(h,[[-.052,-.053,.110],[-.024,-.066,.126],[.006,-.064,.132],[.034,-.052,.120],
    [.056,-.043,.105],[.038,-.082,.114],[.001,-.098,.118],[-.034,-.084,.113]],0x322629);
  h.tube([[-.052,-.053,.111],[-.024,-.066,.128],[.005,-.064,.134],[.035,-.052,.122],[.055,-.043,.106]],.004,.0022,0x66443f);
  h.tube([[-.035,-.084,.114],[.001,-.099,.120],[.039,-.083,.116]],.0036,.002,0x897164);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.020;h.box(x,-.071+(.002*(i%2)),.130-Math.abs(x)*.22,.015,.010,.005,0xaaa697);
  }
  for(const s of sides)for(let i=0;i<3;i++){
    const x=s*(.044+i*.008),y=-.06+i*.005,z=.111-i*.006;
    h.tube([[x-.004,y+.007,z],[x+.003,y-.007,z+.001]],.0017,.001,0x443938,"plain",4);
  }
  // Asymmetric fracture network: forehead to button rim, cheeks and jaw.
  fracture(h,[
    [[-.034,.154,.085],[-.052,.124,.107],[-.032,.099,.117],[-.058,.079,.124]],
    [[-.052,.124,.107],[-.084,.116,.102],[-.106,.089,.078]],
    [[.097,.118,.081],[.084,.089,.111],[.104,.064,.096],[.095,.018,.118],[.111,-.018,.083]],
    [[.100,.005,.109],[.063,-.029,.127],[.077,-.055,.102],[.055,-.084,.086],[.069,-.108,.063]],
    [[.077,-.055,.102],[.104,-.073,.058],[.102,-.079,.045]],
    [[-.105,-.019,.092],[-.084,-.047,.112],[-.104,-.070,.072]],
    [[-.036,-.098,.086],[-.021,-.123,.071],[-.036,-.135,.057]]
  ]);
  // Small, chipped porcelain patch at the jaw, undercut-looking dark facets.
  panel(h,[[.080,-.074,.092],[.107,-.057,.063],[.115,-.067,.053],[.098,-.095,.056],[.067,-.102,.073]],chip);
  fracture(h,[[[.080,-.074,.093],[.107,-.057,.064],[.115,-.067,.054],[.098,-.095,.057]]],0x433d38,.002);
}

function wig(h){
  // Short uneven brown bob: single hair shell, lowered at the back/sides
  // while the irregular fringe exposes the button eyes.
  form(h,[[-.095,.137,.123,-.045],[-.043,.155,.142,-.028],[.055,.158,.146,-.022],
    [.129,.143,.129,-.025],[.181,.108,.093,-.032],[.201,.039,.044,-.040],[.204,.004,.005,-.040]],hair,{
      segments:24,fold:.055,seed:41,
      deform:([x,y,z],a,i)=>{
        const front=Math.max(0,Math.cos(a));
        if(i===0)y+=.225*Math.pow(front,1.8);
        if(i===1)y+=.145*Math.pow(front,1.6);
        if(i===2)y+=.045*front;
        if(i<2)y+=.012*Math.sin(a*7);
        if(i===0&&front>.60)z-=.008;
        return [x,y,z];
      },
      shade:(x,y,z)=>z<0?.78:1
    });
  // Uneven lacquered hair locks flowing over ears; dark lowlights at roots.
  for(const s of sides)for(let i=0;i<3;i++){
    h.tube([[s*(.042+.025*i),.174,-.008],[s*(.089+.014*i),.118,.075],
      [s*(.134+.006*i),.043,.061],[s*(.136+.006*i),-.065-i*.007,.022]],.005,.002,i%2?hairDark:hairLight,"plain",8);
  }
  h.tube([[-.07,.155,.087],[-.108,.100,.104],[-.133,.027,.067],[-.138,-.075,.042]],.008,.002,hairDark);
  for(const s of sides)for(let i=0;i<2;i++){
    h.tube([[s*(.03+.027*i),.172,-.085],[s*(.07+.020*i),.103,-.126],
      [s*(.106+.011*i),.014,-.133],[s*(.091+.011*i),-.088,-.112]],.006,.002,i?hairDark:hairLight,"plain",8);
  }
  // A chipped, old stiff folded nurse cap and faded maroon plus symbol.
  form(h,[[.156,.101,.071,-.006],[.183,.117,.080,-.010],[.232,.095,.069,-.013],[.251,.073,.056,-.016],[.253,.004,.004,-.016]],apron,{
    segments:16,fold:.045,seed:13,deform:([x,y,z],a,i)=>[x,y+(i>1?.010*Math.sin(a*3):0),z]
  });
  form(h,[[.164,.107,.075,-.006],[.178,.118,.082,-.009]],hem,{segments:16,fold:.015});
  h.box(0,.211,.069,.060,.017,.005,red,"plain",-.10,0,.04);
  h.box(0,.211,.070,.017,.058,.005,red,"plain",-.10,0,.04);
  fracture(h,[[[.075,.234,.045],[.086,.202,.057],[.106,.184,.041]]],seam,.0016);
}

function dollArm(parent,mats,joint,painter,side,anchor){
  const sideName=side<0?"L":"R",shoulder=joint(parent,"shoulder."+sideName,...anchor),upperLen=.247,foreLen=.226;
  const a=painter(shoulder,mats);
  a.ball(0,-.010,0,.046,.047,.044,jointDark);
  // Broken-off uniform cuff with dark cloth inside, porcelain below it.
  form(a,[[-.126,.061,.053],[-.107,.063,.057],[-.040,.057,.054],[.019,.061,.054],[.054,.046,.042]],dress,{
    segments:16,fold:.05,seed:17,deform:([x,y,z],angle,i)=>[x,y+(i===0?.008*Math.sin(angle*7):0),z]
  });
  form(a,[[-.132,.057,.050],[-.111,.062,.057]],lining,{segments:16});
  form(a,[[-.235,.029,.028],[-.196,.034,.032],[-.127,.038,.035],[-.097,.036,.034]],porcelain,{segments:14,seed:16});
  fracture(a,[[[.015,-.15,.030],[.025,-.184,.027],[.013,-.216,.026]]]);
  a.finish();
  const elbow=joint(shoulder,"elbow."+sideName,0,-upperLen,0),b=painter(elbow,mats);
  b.ball(0,0,0,.043,.040,.041,jointDark);
  b.ring(0,-.014,0,.034,.004,0x71685b,"plain",PI/2);
  form(b,[[-foreLen+.015,.020,.020],[-.181,.024,.022],[-.104,.031,.028],
    [-.045,.033,.029],[-.023,.029,.025]],porcelain,{segments:16,seed:34});
  fracture(b,[
    [[-.011,-.049,.028],[.004,-.085,.030],[.018,-.123,.024],[.006,-.151,.024]],
    [[.018,-.123,.024],[.025,-.144,.017],[.023,-.164,.012]]
  ]);
  b.finish();
  const wrist=joint(elbow,"wrist."+sideName,0,-foreLen,0),h=painter(wrist,mats);
  h.ball(0,0,0,.028,.029,.027,jointDark);
  form(h,[[-.081,.032,.021,.004],[-.061,.038,.024,.003],[-.026,.028,.024],[-.013,.022,.020]],porcelain,{segments:14,seed:28});
  if(side<0){
    // Opposed thumb winds around the upper side of the barrel; it
    // contacts the cylinder independently of the four curled fingers.
    h.tube([[-.023,-.029,.008],[-.046,-.033,.029],gripPoint(-.034,3.75,.047),
      gripPoint(-.040,3.0,.046),gripPoint(-.045,2.15,.044),gripPoint(-.047,1.65,.044)],.011,.006,porcelain,"plain",12);
  }else h.tube([[side*.023,-.029,.008],[side*.042,-.057,.018],[side*.032,-.081,.031]],.012,.006,porcelain);
  h.finish();
  const fingers=joint(wrist,"fingers."+sideName,0,-.075,.003),f=painter(fingers,mats);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.019,len=[.070,.086,.090,.069][i];
    f.ball(x,0,0,.010,.010,.009,jointDark);
    if(side<0){
      // Finger roots stay at the anatomical knuckles. Each finger
      // curves around the barrel, at a separate axial position.
      const along=x*1.10;
      const local=(angle,radius)=>{const p=gripPoint(along,angle,radius);p[1]+=.075;p[2]-=.003;return p;};
      const middle=local(-.55,.046);
      f.tube([[x,-.003,0],local(-1.22,.050),middle,local(.18,.045),
        local(.87,.044),local(1.40,.043)],.0085,.005,porcelain,"plain",12);
      f.part(new T.TorusGeometry(.0065,.0017,4,10),...middle,jointDark,"plain",PI/2);
    }else{
      const bend=.020;
      f.tube([[x,-.003,0],[x*1.14,-len*.40,.007],[x*1.13,-len*.72,bend*.60],[x*1.03,-len,bend]],.009,.0047,porcelain,"plain",7);
      f.part(new T.TorusGeometry(.0065,.0017,4,10),x*1.12,-len*.46,.009,jointDark,"plain",PI/2);
    }
  }
  f.finish();return {side,shoulder,elbow,wrist,fingers};
}

function dollLeg(parent,mats,joint,painter,side,x){
  const name=side<0?"L":"R",upperLen=.387,lowerLen=.473;
  const hip=joint(parent,"hip."+name,x,0,0),a=painter(hip,mats);
  a.ball(0,-.016,0,.062,.059,.059,jointDark);
  form(a,[[-upperLen+.023,.043,.039],[-.305,.047,.041],[-.166,.059,.050],[-.058,.053,.048]],porcelain,{segments:16,seed:31});
  fracture(a,[[[.027,-.217,.035],[.012,-.262,.042],[.030,-.311,.031]]],crackColor,.002);
  a.finish();
  const knee=joint(hip,"knee."+name,0,-upperLen,0),b=painter(knee,mats);
  b.ball(0,0,0,.049,.048,.048,jointDark);
  b.ring(0,-.018,0,.042,.004,0x73675a,"plain",PI/2);
  form(b,[[-lowerLen+.025,.023,.022],[-.351,.027,.023],[-.216,.034,.028],[-.084,.043,.038],[-.027,.039,.035]],porcelain,{segments:16,seed:35});
  fracture(b,[[[-.017,-.092,.034],[.012,-.142,.034],[.002,-.190,.030],[.026,-.242,.020]],[[.002,-.190,.030],[-.016,-.215,.025]]]);
  b.finish();
  const foot=joint(knee,"ankle."+name,0,-lowerLen,0),c=painter(foot,mats);
  c.ball(0,.022,0,.029,.028,.028,jointDark);
  c.ball(0,.045,.039,.062,.045,.115,0x3a2c2c);
  c.box(0,.013,.035,.116,.026,.200,0x241c1e);
  c.tube([[-.050,.052,.030],[0,.071,.045],[.050,.052,.030]],.009,.009,0x52413a);
  c.box(.041,.071,.043,.018,.015,.007,0xb0a08a);
  c.finish();
  return {hip,knee,foot,upperLen,lowerLen,x};
}

export function buildDoll(root,mats,{joint,painter}){
  const motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,.86,0),spine=joint(pelvis,"spine",0,.13,0);
  const skirt=joint(pelvis,"skirt",0,.022,0),p=painter(skirt,mats);
  // Angular, worn bell-shaped dress, chipped hem and sewn apron.
  form(p,[[-.288,.272,.207],[-.224,.259,.195],[-.126,.223,.157],[-.015,.183,.124],[.118,.137,.098],[.162,.137,.098]],dress,{
    segments:28,fold:.095,seed:210,
    deform:([x,y,z],a,i)=>[x,y+(i===0?.008+.055*(.5+.5*Math.sin(8*a+1)):0),z],
    shade:(x,y,z)=>y<-.20?.64+.22*(.5+.5*Math.sin(x*30+z*18)):.88+.10*(.5+.5*Math.sin(x*19+z*13))
  });
  form(p,[[-.265,.251,.186],[-.221,.241,.180],[-.17,.213,.150]],lining,{segments:24,fold:.07});
  // Tailored apron panels follow the front curvature of the skirt.
  panel(p,[[-.133,.108,.073],[-.061,.116,.098],[-.106,-.228,.174],[-.203,-.205,.130]],apron);
  panel(p,[[-.061,.116,.098],[.058,.116,.100],[.101,-.241,.188],[-.106,-.228,.174]],0xb7b7a8);
  panel(p,[[.058,.116,.100],[.133,.108,.073],[.191,-.207,.135],[.101,-.241,.188]],0xa2a597);
  for(const s of sides)p.tube([[s*.111,.11,.082],[s*.147,-.07,.137],[s*.202,-.219,.124]],.004,.0022,seam);
  p.finish();

  const b=painter(spine,mats);
  form(b,[[-.066,.137,.099],[.040,.122,.094],[.161,.149,.115],[.248,.179,.114],
    [.308,.198,.105],[.358,.134,.084],[.389,.068,.065]],dress,{segments:24,fold:.035,seed:42,shade:(x,y,z)=>.86+.13*(.5+.5*Math.sin(x*23+y*16+z*10))});
  form(b,[[.011,.159,.122],[.035,.154,.118],[.064,.144,.109]],red,{segments:20,fold:.015});
  form(b,[[.335,.073,.061],[.390,.066,.060],[.408,.064,.057]],lining,{segments:18});
  for(const s of sides){
    panel(b,[[s*.009,.356,.073],[s*.065,.392,.064],[s*.132,.309,.089],[s*.052,.250,.125]],apron);
    b.tube([[s*.066,.388,.067],[s*.135,.309,.094],[s*.052,.250,.127]],.0038,.0024,seam);
  }
  b.tube([[0,.355,.078],[0,.248,.124],[0,.10,.103],[0,.01,.108]],.007,.004,hem);
  for(let i=0;i<4;i++)b.ball(0,.21-i*.054,.122-i*.005,.009,.009,.006,0x766c5f);
  // Faded chest badge. Dirty cloth rather than explicit gore.
  b.box(-.094,.24,.108,.073,.063,.012,apron,"plain",0,-.18);
  b.box(-.094,.245,.121,.039,.012,.003,red);
  b.box(-.094,.245,.122,.012,.039,.003,red);
  b.tube([[.13,.18,.10],[.114,.12,.105],[.121,.072,.091]],.004,.002,0x8d7a68);
  b.finish();

  const neck=joint(spine,"neck",0,.403,0),n=painter(neck,mats);
  n.ball(0,.020,0,.041,.043,.042,jointDark);
  form(n,[[.033,.033,.034],[.074,.031,.031],[.106,.037,.034]],porcelain,{segments:14,seed:18});
  n.ring(0,.043,0,.035,.003,0x837669,"plain",PI/2);
  n.finish();
  const head=joint(neck,"head",.009,.186,.013),h=painter(head,mats);
  mask(h);wig(h);h.finish();
  const buttons=sides.map(s=>button(head,mats,joint,painter,s));
  // Small articulated porcelain-doll tongue emerges only for the
  // post-hit lick. The original fixed stitched smile stays intact.
  const tongue=joint(head,"tongue",.002,-.084,.125),tg=painter(tongue,mats);
  tg.ball(0,0,.023,.019,.0065,.031,0xa45a58);
  tg.tube([[0,.005,.005],[0,.006,.025],[0,.005,.042]],.0012,.0008,0x713a3b,"plain",6);
  tg.finish();tongue.visible=false;tongue.scale.z=.01;
  const arms=sides.map(s=>dollArm(spine,mats,joint,painter,s,[s*.185,.262,0]));
  const legs=sides.map(s=>dollLeg(pelvis,mats,joint,painter,s,s*.092));
  // A nonfunctional stylized oversized horror-game medical prop, attached
  // to the same hand for all animations. No separate projectile mechanic.
  const mount=gripCenter.clone().addScaledVector(gripAxis,-gripAxial);
  const syringe=joint(arms[0].wrist,"syringe",...mount.toArray()),sy=painter(syringe,mats);
  syringe.rotation.z=DOLL_GRIP_ANGLE;
  sy.cone(0,.060,0,.037,.037,.255,0x617976,.95);
  sy.cone(0,.028,.004,.029,.029,.135,0x647b60,.89);
  for(const y of [-.067,.187])sy.cone(0,y,0,.044,.044,.020,0x8d8e83);
  sy.tube([[0,.187,0],[0,.257,0]],.010,.010,0x8c918d);
  sy.box(0,.260,0,.070,.017,.052,0x787d75);
  sy.tube([[0,-.070,0],[0,-.232,0]],.007,.002,0xb7c5c5);
  sy.finish();
  return {motion,pelvis,spine,neck,head,arms,legs,skirt,syringe,buttons,tongue};
}
