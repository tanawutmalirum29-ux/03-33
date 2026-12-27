// Osman: original, articulated deceased portrait photographer. Local +Z is
// forward; floor is Y=0. Every rigid surface is batched by joint/material by
// the same painter used for the other hunters. No animation-time mesh churn.
import * as T from "three";
import {form,panel,strip} from "./ghost-geometry.js";

const PI=Math.PI,sides=[-1,1];
const coat=0x51453a,coatShade=0x38322e,leather=0x342820,brass=0x8e7447,
  skin=0xabb0a0,skinShadow=0x747e70,shirt=0xbcb199,ink=0x252520,hair=0x4b4940;
const smooth={facets:false,wrap:true};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(x,a,b)=>{let v=clamp((x-a)/(b-a),0,1);return v*v*(3-2*v);};
const dyed=(x,y,z)=>.89+.09*Math.cos(25*y+15*z)+.06*Math.sin(62*x+39*y);

function hand(parent,mats,tools,side){
  const {joint,painter}=tools;
  const wrist=joint(parent,"wrist."+side,0,-.315,0),h=painter(wrist,mats);
  // Worn dark glove, exposed knuckle stitching and separated thumb.
  form(h,[[-.105,.041,.025,.006],[-.084,.057,.032],[-.031,.049,.029],[.015,.037,.033],[.016,0,0]],leather,{
    ...smooth,segments:16,shade:dyed
  });
  h.tube([[side*.028,-.024,.001],[side*.052,-.043,.031],[side*.047,-.076,.045]],.019,.010,leather);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.023;
    h.tube([[x,-.013,-.027],[x*1.17,-.048,-.030],[x*1.23,-.079,-.024]],.0024,.0013,0x736052,"plain",4,5);
  }
  h.finish();
  const fingers=joint(wrist,"fingers."+side,0,-.087,.006),f=painter(fingers,mats);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.024,len=[.077,.106,.114,.092][i];
    f.tube([[x,0,.001],[x*1.12,-len*.42,.006],[x*1.14,-len*.82,.020],[x*1.09,-len,.034]],.0119,.0065,leather,"plain",9,7);
    f.ball(x*1.12,-len*.43,.006,.014,.017,.013,0x4c3930);
  }
  f.finish();
  return {wrist,fingers};
}
function arm(spine,mats,tools,side){
  const {joint,painter}=tools,clavicle=joint(spine,"clavicle."+side,side*.135,.342,0);
  const shoulder=joint(clavicle,"shoulder."+side,side*.088,0,0),s=painter(shoulder,mats);
  form(s,[[-.357,.060,.059],[-.331,.077,.064],[-.275,.075,.065],[-.21,.083,.074],
    [-.13,.080,.077],[-.047,.091,.085],[.018,.091,.079],[.068,.058,.055],[.084,0,0]],coat,{
    ...smooth,segments:26,fold:.04,shade:dyed
  });
  s.tube([[side*.06,-.31,.049],[side*.073,-.19,.043],[side*.084,-.11,.036],[side*.074,.016,.038]],.0029,.0028,0x7b6957);
  s.finish();
  const elbow=joint(shoulder,"elbow."+side,0,-.329,0),e=painter(elbow,mats);
  form(e,[[-.324,.045,.048],[-.307,.064,.063],[-.286,.068,.065],[-.247,.061,.062],
    [-.18,.073,.065],[-.08,.073,.074],[-.013,.078,.075],[.024,.060,.056]],coat,{
    ...smooth,segments:24,fold:.065,shade:dyed
  });
  form(e,[[-.327,.046,.049],[-.319,.064,.061],[-.296,.062,.060],[-.28,.062,.058]],coatShade,{...smooth,segments:18,shade:dyed});
  for(let j=0;j<2;j++)e.ball(side*.045,-.263+j*.026,.038,.009,.009,.006,brass);
  e.finish();
  return {side,clavicle,shoulder,elbow,...hand(elbow,mats,tools,side)};
}
function leg(pelvis,mats,tools,side){
  const {joint,painter}=tools,hip=joint(pelvis,"hip."+side,side*.115,0,0);
  const upperLen=.525,lowerLen=.575,thigh=painter(hip,mats);
  form(thigh,[[-.55,.064,.065],[-.4,.073,.074],[-.25,.093,.082],[-.11,.092,.091],[.008,.102,.091],[.056,.079,.075]],0x4a4540,{
    ...smooth,segments:21,fold:.038,shade:dyed
  });
  thigh.tube([[side*.060,-.49,.021],[side*.079,-.26,.036],[side*.096,-.01,.022]],.002,.002,0x777069);
  thigh.finish();
  const knee=joint(hip,"knee."+side,0,-upperLen,0),k=painter(knee,mats);
  form(k,[[-.557,.046,.046],[-.39,.052,.054],[-.24,.064,.063],[-.10,.073,.072],[.008,.074,.065]],0x4a4540,{
    ...smooth,segments:20,fold:.055,shade:dyed
  });
  form(k,[[-.576,.052,.067],[-.53,.059,.062],[-.47,.067,.060],[-.39,.071,.068],[-.31,.070,.073],[-.299,.066,.070]],leather,{
    ...smooth,segments:18,shade:dyed
  });
  for(let j=0;j<5;j++){
    const y=-.33-j*.038;
    k.tube([[-.019,y,.071],[.019,y-.022,.071]],.003,.002,0x75644a,"plain",3,5);
    k.tube([[.019,y,.071],[-.019,y-.022,.071]],.003,.002,0x75644a,"plain",3,5);
  }
  k.finish();
  const foot=joint(knee,"ankle."+side,0,-lowerLen,0),b=painter(foot,mats);
  form(b,[[.001,0,0,.055],[.003,.073,.137,.053],[.018,.075,.14,.055],[.027,.072,.136,.054]],0x25201e,{...smooth,segments:24});
  form(b,[[.027,.070,.135,.055],[.054,.070,.130,.053],[.072,.068,.113,.040],[.10,.060,.085,.026],[.145,.050,.057,.005],[.151,.049,.054,.005]],leather,{
    ...smooth,segments:24,shade:dyed
  });
  b.tube([[-.062,.058,.115],[-.043,.081,.149],[0,.091,.159],[.044,.079,.149],[.064,.053,.117]],.0023,.0023,0x7c6a57);
  b.finish();
  return {hip,knee,foot,side,upperLen,lowerLen,x:side*.115};
}
// Open, uneven long split-tail coat; each flap has dense cloth cross
// sections instead of a rigid flat rectangle or a re-used skirt.
function tail(parent,mats,tools,side){
  const {joint,painter}=tools,g=joint(parent,"coat-tail."+side,side*.015,.025,.001),p=painter(g,mats);
  const seg=27,rings=12,points=[],uv=[],idx=[];
  for(let i=0;i<=rings;i++){
    const u=i/rings,y=-.85*u;
    for(let j=0;j<=seg;j++){
      const v=j/seg,a=side*(.20+v*(PI-.25));
      const radial=1+u*.08+u*.075*Math.sin(a*13+u*4)+u*.034*Math.cos(a*23-u*8);
      const x=Math.sin(a)*(.183+.070*u)*radial,z=Math.cos(a)*(.115+.065*u)*radial-.035*u;
      const rag=u**7*(.032*Math.sin(v*28+side)+.027*Math.cos(v*41-side)+.07*Math.sin(v*3.1)**2);
      points.push(x,y+rag,z);uv.push(v,u);
      if(i&&j){
        const k=i*(seg+1)+j;
        idx.push(k-seg-2,k-seg-1,k,k-seg-2,k,k-1);
        idx.push(k,k-seg-1,k-seg-2,k-1,k,k-seg-2);
      }
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  // Double-side index normals cancel if shared. Use front/back physical
  // surfaces by reversing duplicate geometry before merge, not shared verts.
  geo.setIndex(idx.filter((_,i)=>Math.floor(i/6)%2===0));
  geo.computeVertexNormals();
  p.part(geo,0,0,0,coat);
  const back=geo.clone();back.deleteAttribute("tint");
  // The shell has inner material visible where the tails separate.
  const il=Array.from(back.index.array),rv=[];
  for(let i=0;i<il.length;i+=3)rv.push(il[i],il[i+2],il[i+1]);
  back.setIndex(rv);back.scale(.984,1,.984);back.computeVertexNormals();
  p.part(back,0,0,0,coatShade);
  const rows=Array.from({length:12},(_,i)=>{
    const u=i/11,y=-.85*u,z=.112+.049*u,x=side*(.035+.011*u);
    return [[x-side*.012,y,z],[x+side*.012,y+.002,z+.002]];
  });
  strip(p,rows,coatShade);
  p.tube(rows.map(r=>r[1]),.003,.002,0x726153,"plain",12,5);
  p.finish();return g;
}

function sculptHead(neck,mats,tools){
  const {joint,painter}=tools,head=joint(neck,"head",0,.143,.015),f=painter(head,mats);
  // Very lean weathered face; high cheekbone, narrow angular jaw, deep
  // temples, distinct flattened cranium, prominent asymmetric nose.
  form(f,[[-.088,0,0,.020],[-.078,.037,.054,.023],[-.056,.067,.065,.013],[-.024,.086,.074,.008],
    [.006,.099,.082,.002],[.033,.104,.091,-.001],[.065,.102,.094,-.004],[.103,.094,.089,-.005],
    [.135,.084,.076,-.009],[.155,.063,.060,-.010],[.169,.026,.027,-.010],[.174,0,0,-.010]],skin,{
    ...smooth,segments:28,shade:(x,y,z)=>.91+.095*Math.sin(x*51+y*31)-.20*Math.exp(-(((y-.051)/.020)**2))*Math.max(0,z)*8,
    deform:([x,y,z])=>[x,y,z-.013*Math.exp(-(((y-.045)/.024)**2))*Math.exp(-(((Math.abs(x)-.045)/.025)**2))*(z>0?1:0)]
  });
  for(const side of sides){
    // Sunk eye cavities, sharp cheek, brows and normally visible pale eye.
    f.ball(side*.046,.057,.071,.031,.023,.015,0x45473f);
    f.ball(side*.046,.058,.083,.014,.009,.008,side<0?0xc9cfc2:0xa8b4ae);
    if(side<0)f.ball(side*.046,.058,.091,.0046,.0045,.0026,0x756e5d);
    f.tube([[side*.016,.051,.083],[side*.044,.046,.084],[side*.072,.049,.073]],.0042,.0038,0x676b5c);
    f.tube([[side*.016,.074,.082],[side*.041,.080,.085],[side*.077,.076,.068]],.005,.0035,hair);
    f.tube([[side*.083,.037,.065],[side*.067,.026,.081],[side*.044,-.002,.085]],.007,.005,skinShadow);
    f.ball(side*.101,.032,.011,.022,.039,.018,skin,undefined,.008,0,side*.14);
    f.ball(side*.113,.029,.018,.007,.024,.008,skinShadow);
    f.tube([[side*.105,.092,-.025],[side*.082,.066,-.070],[side*.071,.017,-.077]],.015,.007,hair);
  }
  f.ball(.002,.022,.096,.019,.044,.021,skin,undefined,-.15,0,-.06);
  f.ball(.006,.009,.111,.024,.012,.016,0xb6a787);
  for(const side of sides)f.ball(.006+side*.009,-.001,.113,.0044,.0034,.003,0x61523d);
  f.tube([[-.033,-.030,.073],[-.016,-.037,.086],[.006,-.036,.091],[.022,-.032,.081],[.035,-.034,.071]],.0048,.0035,0x503e33,"plain",8,5);
  f.tube([[-.033,-.026,.077],[-.027,-.017,.085],[-.012,-.020,.092],[.001,-.023,.092]],.0055,.003,hair);
  f.tube([[.002,-.024,.091],[.018,-.018,.088],[.030,-.029,.075]],.0055,.003,hair);
  for(let i=0;i<13;i++){
    const x=(i-6)*.0052,y=-.061+.006*Math.cos(i*.65);
    f.tube([[x,y,.077],[x*.94,y-.008,.072],[x*.72,y-.019,.063]],.0015,.0008,0x625a4e,"plain",3,4);
  }
  // Tarnished single focusing loupe and strap: immediately recognizable
  // photographer, not the Warden/Blackout face or equipment.
  f.ring(-.046,.060,.090,.030,.0042,brass);
  f.ring(-.046,.060,.095,.025,.0025,0x645132);
  f.tube([[-.017,.060,.091],[-.003,.062,.090],[.007,.064,.089]],.003,.003,brass);
  f.tube([[-.075,.061,.085],[-.101,.067,.020],[-.101,.060,-.033]],.0042,.0024,leather);
  // Cracks/chemical discoloration on one temple, never an emissive eye flood.
  for(const p of [[[.077,.100,.061],[.067,.088,.080],[.080,.080,.062]],[[.078,.035,.073],[.089,.021,.044],[.081,.005,.062]],[[-.070,-.010,.069],[-.060,-.040,.069],[-.073,-.052,.049]]])f.tube(p,.0026,.0012,0x716858,"plain",5,4);
  f.finish();
  const hat=joint(head,"photographer-hat",0,.118,-.016),h=painter(hat,mats);
  form(h,[[-.015,0,0],[-.012,.151,.129],[.005,.161,.138],[.015,.141,.124],[.022,.110,.099]],coatShade,{
    ...smooth,segments:40,shade:dyed,deform:([x,y,z])=>[x,y+.009*Math.sin(x*10)+.009*Math.cos(z*18),z]
  });
  form(h,[[.012,.102,.091],[.035,.103,.091],[.124,.095,.085],[.154,.088,.077],[.160,.041,.040],[.164,0,0]],leather,{
    ...smooth,segments:30,fold:.039,shade:dyed
  });
  form(h,[[.034,.105,.094],[.062,.104,.093]],0x735b47,{...smooth,segments:30});
  h.box(.092,.047,.046,.022,.029,.017,brass,undefined,0,.6,0);
  h.finish();
  return {head,hat};
}

export function buildOsman(root,mats,tools){
  const {joint,painter}=tools,motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.1,0);
  const hips=painter(pelvis,mats);
  form(hips,[[-.065,.117,.095],[.02,.152,.103],[.135,.147,.110],[.159,.141,.108]],coatShade,{...smooth,segments:24,shade:dyed});hips.finish();
  const waist=joint(pelvis,"waist",0,.125,0);
  const coattails=sides.map(s=>tail(waist,mats,tools,s));
  const spine=joint(waist,"spine",0,.059,0),b=painter(spine,mats);
  form(b,[[-.070,.147,.111],[-.030,.151,.118],[.07,.159,.124],[.16,.171,.125],[.28,.208,.131,-.003],
    [.355,.246,.113,-.006],[.397,.207,.102,-.008],[.433,.093,.076,-.003],[.448,.065,.060]],coat,{
    ...smooth,segments:30,fold:.038,shade:dyed
  });
  // Sculpted waistcoat between two asymmetrical, folded coat lapels.
  strip(b,[[[-.060,.022,.128],[.061,.022,.128]],
    [[-.078,.12,.129],[.078,.12,.129]], [[-.080,.205,.134],[.080,.205,.134]],
    [[-.082,.280,.139],[.082,.280,.139]], [[-.085,.350,.117],[.085,.350,.117]], [[-.055,.398,.106],[.055,.398,.106]]],0x615a48);
  strip(b,[[[-.048,.259,.146],[.048,.259,.146]],
    [[-.063,.321,.133],[.063,.321,.133]], [[-.071,.371,.115],[.071,.371,.115]], [[-.045,.411,.105],[.045,.411,.105]]],shirt);
  panel(b,[[-.059,.381,.128],[-.026,.408,.116],[-.004,.371,.137],[-.028,.335,.145]],0x9c967e);
  panel(b,[[.059,.381,.128],[.026,.408,.116],[.004,.371,.137],[.028,.335,.145]],0x9c967e);
  panel(b,[[-.021,.365,.120],[.019,.371,.120],[.031,.330,.140],[.010,.214,.145],[-.012,.214,.146],[-.024,.329,.141]],0x41352e);
  for(const side of sides){
    panel(b,[[side*.056,.408,.096],[side*.166,.364,.117],[side*.110,.316,.156],[side*.151,.282,.145],[side*.031,.144,.142],[side*.054,.285,.151]],coatShade);
    b.tube([[side*.060,.413,.096],[side*.130,.354,.133],[side*.102,.311,.157],[side*.145,.282,.146],[side*.036,.142,.145]],.003,.0025,0x846d55);
    for(let i=0;i<4;i++){
      const y=.024+i*.058;
      b.ball(side*(.101+.004*i),y,.104,.012,.012,.006,brass);
      b.ring(side*(.101+.004*i),y,.109,.008,.0016,0x493b27);
    }
    panel(b,[[side*.080,.092,.118],[side*.139,.103,.077],[side*.142,.067,.083],[side*.085,.052,.120]],coatShade);
    b.tube([[side*.085,.09,.120],[side*.137,.102,.083]],.0034,.003,0x7e6b57,"plain",3,4);
  }
  // Rear centre seam, broad shoulder gusset, distinct leather shoulder strap.
  b.tube([[0,-.05,-.114],[0,.10,-.126],[0,.25,-.135],[0,.395,-.108]],.003,.003,0x887766);
  strip(b,[[[-.15,.390,.077],[-.112,.409,.092]],[[-.123,.310,.141],[-.087,.331,.153]],
    [[-.071,.224,.142],[-.032,.240,.146]],[[.035,.123,.130],[.069,.143,.129]],[[.115,.021,.094],[.142,.038,.089]]],leather);
  b.box(-.029,.228,.150,.051,.036,.017,brass,undefined,0,.18,-.66);
  b.box(-.029,.228,.161,.028,.018,.004,leather,undefined,0,.18,-.66);
  b.finish();
  const bag=joint(pelvis,"plate-satchel",.19,.025,-.047),bp=painter(bag,mats);
  bp.box(.054,0,0,.163,.227,.112,leather);
  bp.box(.054,.074,.063,.171,.086,.033,0x65533d);
  bp.box(.054,.018,.083,.034,.057,.014,brass);
  for(const x of [-.013,.12])bp.tube([[x,.082,.078],[x,-.105,.057]],.003,.0025,0x8c7050,"plain",4,4);
  bp.finish();
  const neck=joint(spine,"neck",0,.425,-.003),np=painter(neck,mats);
  form(np,[[-.012,.060,.060],[.020,.053,.050],[.085,.047,.044,.010],[.13,.053,.051,.007],[.154,.061,.055,.004]],skin,{
    ...smooth,segments:21,shade:dyed
  });
  np.finish();
  const {head,hat}=sculptHead(neck,mats,tools),arms=sides.map(s=>arm(spine,mats,tools,s)),legs=sides.map(s=>leg(pelvis,mats,tools,s));
  // The brass dark-slide holder belongs to the character, not a reused
  // hunter weapon: fingers stay rigidly attached during all combat poses.
  const slide=joint(arms[0].wrist,"plate-holder",-.030,-.09,.046),sp=painter(slide,mats);
  sp.box(0,-.12,.005,.12,.283,.018,leather);
  for(const x of [-.063,.063])sp.box(x,-.12,.005,.014,.291,.028,brass);
  for(const y of [.024,-.266])sp.box(0,y,.005,.128,.013,.026,brass);
  sp.box(0,-.117,.017,.103,.228,.012,ink);
  sp.box(0,.035,.003,.062,.037,.036,brass);
  sp.finish();
  const stain=joint(slide,"plate-stain",0,-.095,.026),blood=painter(stain,mats);
  blood.ball(0,0,0,.033,.041,.0025,0x66312b);
  blood.ball(-.027,-.041,.0001,.012,.026,.0025,0x7c3029);
  blood.ball(.020,.033,0,.011,.018,.0023,0x71372c);
  blood.tube([[.012,-.033,0],[.016,-.077,0],[.010,-.118,0]],.004,.0016,0x68332a,"plain",6,5);
  blood.finish();stain.visible=false;
  const stowedSlide=joint(bag,"stowed-plate",.034,.109,.008),stowed=painter(stowedSlide,mats);
  stowed.box(0,.042,.003,.111,.134,.024,leather);
  for(const x of [-.057,.057])stowed.box(x,.042,.004,.011,.143,.030,brass);
  stowed.box(0,.114,.005,.12,.012,.031,brass);stowed.finish();stowedSlide.visible=false;
  // Scratch values for the two-link contact solver, allocated once.
  const wipeIK={origin:new T.Vector3(),target:new T.Vector3(),tip:new T.Vector3(),dir:new T.Vector3(),
    axis:new T.Vector3(),bend:new T.Vector3(),elbow:new T.Vector3(),upper:new T.Vector3(),lower:new T.Vector3(),
    plateQ:new T.Quaternion(),parentQ:new T.Quaternion(),desiredQ:new T.Quaternion(),handQ:new T.Quaternion(),
    down:new T.Vector3(0,-1,0)};
  const rig={motion,pelvis,spine,neck,head,hat,arms,legs,bag,slide,stowedSlide,stain,coattails,phase:0,speed:0,actionAmount:0,wipeIK};
  return rig;
}

function photoProgress(state){
  const c=state.osmanPhoto??state.photoChannel??state.photoCapture??state.osmanCapture??state.photoCasting??(state.animation?.kind==="osmanPhoto"?state.animation:null);
  if(!c)return -1;
  if(typeof c==="number")return clamp(c,0,1);
  if(typeof c==="object"){
    if(Number.isFinite(c.progress))return clamp(c.progress,0,1);
    if(Number.isFinite(c.remaining))return clamp(1-c.remaining/(Number(c.duration)||1.5),0,1);
  }
  return 0;
}
// Solve the free two-link arm against the actual photographic plate after
// the holding arm has posed. The palm follows the stain from right to left;
// the bend pole keeps the elbow naturally lowered/out on the free side.
function posePlateWipe(r,p,amount){
  if(amount<.001)return;
  const a=r.arms[1],o=r.wipeIK;
  r.slide.getWorldQuaternion(o.plateQ);
  const traverse=ease(p,.28,.72),stroke=.046*(1-2*traverse);
  o.tip.set(stroke,-.075-.066*traverse,.034);r.slide.localToWorld(o.tip);
  // Local finger axis is -Y. Aim along the plate's horizontal surface
  // toward the holding hand, never through the dark-slide mesh.
  o.dir.set(-1,0,0).applyQuaternion(o.plateQ);
  o.target.copy(o.tip).addScaledVector(o.dir,-.182);
  o.dir.set(0,0,1).applyQuaternion(o.plateQ);o.target.addScaledVector(o.dir,-.031);
  a.shoulder.getWorldPosition(o.origin);
  o.axis.copy(o.target).sub(o.origin);
  const distance=Math.min(.638,Math.max(.08,o.axis.length()));
  o.axis.normalize();o.target.copy(o.origin).addScaledVector(o.axis,distance);
  o.bend.set(.62,-1,0);o.bend.addScaledVector(o.axis,-o.bend.dot(o.axis)).normalize();
  const upperLen=.329,lowerLen=.315;
  const along=(upperLen*upperLen-lowerLen*lowerLen+distance*distance)/(2*distance);
  const height=Math.sqrt(Math.max(0,upperLen*upperLen-along*along));
  o.elbow.copy(o.origin).addScaledVector(o.axis,along).addScaledVector(o.bend,height);
  o.upper.copy(o.elbow).sub(o.origin).normalize();
  o.lower.copy(o.target).sub(o.elbow).normalize();
  a.shoulder.parent.getWorldQuaternion(o.parentQ);
  o.desiredQ.setFromUnitVectors(o.down,o.upper);o.desiredQ.premultiply(o.parentQ.invert());
  a.shoulder.quaternion.slerp(o.desiredQ,amount);
  a.elbow.parent.getWorldQuaternion(o.parentQ);
  o.desiredQ.setFromUnitVectors(o.down,o.lower);o.desiredQ.premultiply(o.parentQ.invert());
  a.elbow.quaternion.slerp(o.desiredQ,amount);
  a.wrist.parent.getWorldQuaternion(o.parentQ);
  // Rotate about the plate's local Z so palm normal remains in front.
  o.handQ.setFromAxisAngle(o.down.set(0,0,1),-PI/2);
  o.handQ.premultiply(o.plateQ);o.handQ.premultiply(o.parentQ.invert());
  o.down.set(0,-1,0);
  a.wrist.quaternion.slerp(o.handQ,amount);a.fingers.rotation.x*=1-amount;
}
// Host remains authoritative. Only local bones are transformed; no position,
// damage, time, or movement side effects, and no frame allocations for meshes.
export function poseOsman(r,state={},dt=0,t=0){
  if(state.frozen&&!state.stun)return;
  dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
  const k=dt?1-Math.exp(-dt*11):1,active=state.active!==false&&!state.delay;
  const photo=photoProgress(state),taking=photo>=0&&active&&!state.stun&&!state.attack&&state.hearts!==0;
  const blocked=!active||!!state.stun||state.hearts===0||taking||state.attack?.phase==="recovery";
  const speed=blocked?0:clamp((typeof state.moving==="number"?state.moving:state.motion??(state.moving?1.3:0))/2.15,0,1.7);
  r.speed+=(speed-r.speed)*k;r.phase+=dt*(.9+5.4*r.speed);
  const walking=r.speed,run=clamp((walking-.65)*1.35,0,1);
  const stride=Math.sin(r.phase),breath=Math.sin(t*1.8),stunned=!!state.stun,dead=state.hearts===0;
  const crouch=state.crouch?.13:0;
  r.motion.position.set(0,0,0);r.motion.rotation.set(0,0,0);
  r.pelvis.rotation.set(0,.055*stride*walking,.036*stride*walking);
  r.spine.rotation.set(.13+.15*run+crouch+.008*breath,-.10*stride*walking,.02*Math.sin(r.phase*.5));
  const y=clamp(state.lookYaw||0,-.86,.86),p=clamp(state.lookPitch??-(state.pitch||0),-.42,.48);
  r.neck.rotation.set(p*.30,y*.32,0);r.head.rotation.set(p*.70-.05,y*.68,.035*Math.sin(t*.8));
  r.bag.rotation.set(.10*stride*walking,.04*stride,.06*stride*walking);
  for(let i=0;i<2;i++){
    const a=r.arms[i],s=a.side,l=r.legs[i],wave=Math.sin(r.phase+i*PI);
    a.clavicle.rotation.set(0,0,0);
    a.shoulder.rotation.set(-.07+(.19+run*.22)*wave*walking,s*.04,s*(i===0?.11:.15));
    a.elbow.rotation.set(-.12-.18*run+.13*wave*walking,0,0);
    a.wrist.rotation.set(.05,-s*.32,s*.03);
    a.fingers.rotation.x=i===0?.61:.08+.16*run;
    const hip=wave*(.23+run*.25)*walking,knee=Math.max(0,-wave)*(.31+.21*run)*walking;
    l.hip.rotation.set(hip,0,0);l.knee.rotation.set(knee,0,0);l.foot.rotation.set(clamp(-hip-knee,-.6,.3),0,0);
    const tail=r.coattails[i];tail.rotation.set(-.045-.17*run+.065*wave*walking,.055*wave*walking,s*(.018+.055*run+.035*wave*walking));
  }
  let floor=Infinity;
  for(const l of r.legs){
    const a=l.hip.rotation.x,b=l.knee.rotation.x;
    floor=Math.min(floor,r.pelvis.position.y+l.x*Math.sin(r.pelvis.rotation.z)-l.upperLen*Math.cos(a)-l.lowerLen*Math.cos(a+b));
  }
  r.motion.position.y=clamp(-floor-crouch*.32,-.11,.035);
  // Committed timing supplied by host; reach with left slide, recover,
  // carefully wipe plate edge on the coat cuff, or lurch on a miss.
  const attack=state.attack;
  r.stain.visible=false;
  r.slide.visible=!taking;r.stowedSlide.visible=taking;
  if(attack&&!stunned){
    const arm=r.arms[0],free=r.arms[1];
    if(attack.phase==="windup"){
      const q=ease(clamp((state.windup??(.4-(attack.remaining||0)))/.4,0,1),0,1);
      r.spine.rotation.y=.62*q;r.spine.rotation.x=.10-.16*q;
      arm.shoulder.rotation.set(.40*q,-.58*q,-.20-.60*q);
      arm.elbow.rotation.x=-.45-.72*q;arm.wrist.rotation.set(.20,-.3,.29*q);
      free.shoulder.rotation.set(-.25,-.2,.18);free.elbow.rotation.x=-.38;
    }else if(attack.phase==="strike"){
      const p=clamp(1-(attack.remaining??.15)/.15,0,1);
      const q=ease(p,0,.7);
      r.spine.rotation.y=.50-1.10*q;r.spine.rotation.x=.09+.25*q;
      arm.shoulder.rotation.set(-.69-.70*q,.35+.45*q,-.35+.18*q);
      arm.elbow.rotation.x=-.62+.49*q;arm.wrist.rotation.set(-.22,.15,.28-.47*q);
      free.shoulder.rotation.set(.30*q,.20,.25);free.elbow.rotation.x=-.34;
      r.coattails[0].rotation.y-=.18*q;
    }else if(attack.phase==="recovery"){
      const duration=Number(attack.duration)||(attack.outcome==="hit"?2.8:1.44),p=clamp(1-(attack.remaining??duration)/duration,0,1);
      const weight=ease(p,0,.16)*(1-ease(p,.82,1));
      if(attack.outcome==="hit"){
        r.spine.rotation.x=.14+.18*weight;r.head.rotation.x=.06+.27*weight;r.head.rotation.y=-.16*weight;
        arm.shoulder.rotation.set(-.30-.17*weight,.40,-.12);arm.elbow.rotation.x=-1.22-.11*weight;arm.wrist.rotation.set(.12,-.50,.34);
        const wipe=Math.sin(p*PI*4)*weight;
        free.shoulder.rotation.set(-.65-.21*weight,-.89+.10*wipe,.10);
        r.stain.visible=p<.8;
        r.stain.scale.setScalar(Math.max(.01,1-.94*ease(p,.24,.78)));
        free.elbow.rotation.x=-.95-.24*Math.sin(p*PI*4)*weight;
        free.wrist.rotation.set(.14,-.15,.33*Math.sin(p*PI*4)*weight);free.fingers.rotation.x=.61*weight;
        const contact=ease(p,.16,.29)*(1-ease(p,.72,.88));
        posePlateWipe(r,p,contact);
      }else{
        r.spine.rotation.x=.13+.42*(1-ease(p,0,.55));r.spine.rotation.y=-.50*(1-p);
        arm.shoulder.rotation.set(-1.10*(1-p),.48*(1-p),-.31);arm.elbow.rotation.x=-.29;
        free.shoulder.rotation.x=.36*(1-p);
      }
    }
  }else if(taking){
    const use=ease(photo,0,.20)*(1-ease(photo,.90,1)),press=ease(photo,.63,.77)*(1-ease(photo,.82,.96));
    r.spine.rotation.set(.12+.36*use,-.05,0);r.head.rotation.set(.12+.41*use,.04,0);
    for(const a of r.arms){
      a.shoulder.rotation.set(-.11-1.02*use, -a.side*.18*use,a.side*(.13+.05*use));
      a.elbow.rotation.x=-.18-.86*use;
      a.wrist.rotation.set(-.12-.22*press,-a.side*.52,.03);
      a.fingers.rotation.x=.32+.40*use+.23*press;
    }
    // Plate holder is tucked against the body while working the shutter.
    r.arms[0].wrist.rotation.y=.5+.28*use;
  }
  if(stunned||dead){
    const pulse=stunned?Math.sin(t*13)*.035:0;
    r.spine.rotation.set(.38+pulse,-.13,.10);r.head.rotation.set(.35,.17,-.10);
    r.motion.position.y=-.08;r.arms[0].shoulder.rotation.set(-.24,.08,-.60);r.arms[1].shoulder.rotation.set(-.43,-.12,.55);
    r.arms[0].elbow.rotation.x=-1.3;r.arms[1].elbow.rotation.x=-1.46;
    if(dead){r.motion.rotation.x=-PI/2+.03;r.motion.position.y=.12;}
  }
}
