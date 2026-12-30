// Velcross, the Rift Warden: a unique articulated split-armour rig.
// The fracture motif is geometry/tint, not a copy of another hunter.
import * as T from "three";
import {form,panel,strip} from "./ghost-geometry.js";
const ink=0x2a3039,plate=0x4f5360,edge=0x8c839d,cloth=0x29233a,steel=0x6d7482,rune=0x7167c2,eye=0xb6c0ef;
const smooth={facets:false,wrap:true},sides=[-1,1];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const ease=(x,a,b)=>{const z=clamp((x-a)/(b-a),0,1);return z*z*(3-2*z);};
const shade=(x,y,z)=>.89+.10*Math.cos(41*y+32*x)+.045*Math.sin(84*z+2*y);
function limb(parent,mats,tools,side){
 const {joint,painter}=tools,clavicle=joint(parent,"clavicle."+side,side*.15,.355,0),shoulder=joint(clavicle,"shoulder."+side,side*.087,0,0),a=painter(shoulder,mats);
 form(a,[[-.34,.055,.057],[-.30,.068,.066],[-.21,.076,.074],[-.13,.078,.078],[-.03,.085,.087],[.066,.081,.066],[.092,0,0]],cloth,{...smooth,segments:24,fold:.035,shade});
 a.box(side*.022,-.015,0,.17,.155,.18,ink,undefined,.10,0,side*.18);
 for(let j=0;j<3;j++){
   const y=.04-j*.067;
   panel(a,[[side*.008,y+.057,.084],[side*.105,y+.035,.050],[side*.089,y-.036,.056],[side*.005,y-.05,.086]],plate);
   a.tube([[side*.005,y+.058,.085],[side*.093,y+.04,.062]],.0037,.0037,edge,"plain",3,4);
 }
 a.finish();
 const elbow=joint(shoulder,"elbow."+side,0,-.31,0),b=painter(elbow,mats);
 form(b,[[-.304,.044,.044],[-.288,.058,.056],[-.210,.064,.070],[-.153,.067,.073],[-.065,.071,.066],[.014,.068,.064]],ink,{...smooth,segments:20,shade});
 for(let j=0;j<3;j++){
   const y=-.07-j*.075;
   b.box(side*.023,y,.058,.084,.066,.023,plate,undefined,-.08,side*.25,side*.16);
 }
 b.tube([[side*.06,-.052,.065],[side*.038,-.132,.083],[side*.06,-.196,.061],[side*.023,-.28,.052]],.004,.003,rune);
 b.finish();
 const wrist=joint(elbow,"wrist."+side,0,-.30,0),c=painter(wrist,mats);
 form(c,[[-.095,.044,.029],[-.076,.053,.027],[-.008,.041,.026],[.012,.031,.025],[.018,0,0]],ink,{...smooth,segments:18,shade});
 c.tube([[side*.028,-.028,0],[side*.054,-.05,.018],[side*.047,-.079,.035]],.013,.007,plate);
 c.box(0,-.029,.022,.073,.073,.014,plate);
 c.finish();
 const fingers=joint(wrist,"fingers."+side,0,-.078,.006),d=painter(fingers,mats);
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.023,len=[.070,.099,.105,.078][i];
  d.tube([[x,0,0],[x*1.04,-len*.4,.004],[x,-len*.76,.018],[x,-len,.030]],.012,.006,plate,"plain",7,6);
  d.box(x,-len*.34,.008,.014,.027,.013,ink);
 }
 d.finish();
 return {side,clavicle,shoulder,elbow,wrist,fingers};
}
function leg(parent,mats,tools,side){
 const {joint,painter}=tools,hip=joint(parent,"hip."+side,side*.12,0,0),upperLen=.51,lowerLen=.57,h=painter(hip,mats);
 form(h,[[-.52,.062,.065],[-.41,.073,.072],[-.27,.082,.076],[-.12,.097,.090],[.012,.110,.096],[.06,.081,.082]],cloth,{...smooth,segments:20,fold:.045,shade});h.finish();
 const knee=joint(hip,"knee."+side,0,-upperLen,0),k=painter(knee,mats);
 form(k,[[-.57,.048,.052],[-.43,.056,.059],[-.30,.068,.064],[-.11,.079,.078],[.018,.075,.074]],ink,{...smooth,segments:20,shade});
 panel(k,[[-.064,-.02,.079],[.064,-.02,.079],[.043,-.16,.083],[0,-.20,.086],[-.043,-.16,.083]],plate);
 k.tube([[-.035,-.21,.056],[-.022,-.34,.067],[-.017,-.52,.052]],.004,.003,edge);
 k.finish();
 const foot=joint(knee,"ankle."+side,0,-lowerLen,0),f=painter(foot,mats);
 form(f,[[.001,0,0,.062],[.004,.066,.139,.061],[.025,.071,.14,.061],[.032,.068,.139,.061]],0x1b1c24,{...smooth,segments:25});
 form(f,[[.031,.067,.136,.061],[.06,.066,.129,.054],[.080,.061,.098,.039],[.118,.055,.059,-.002],[.149,.046,.049]],ink,{...smooth,segments:24,shade});
 f.box(0,.054,.12,.11,.026,.079,plate,undefined,-.08);f.finish();
 return {side,hip,knee,foot,x:side*.12,upperLen,lowerLen,sole:0};
}
function cloakFlap(parent,mats,tools,side){
 const {joint,painter}=tools,g=joint(parent,"rift-tatters."+side,side*.10,.17,-.08),p=painter(g,mats);
 const rows=Array.from({length:15},(_,i)=>{
  const t=i/14,y=-.76*t+.035*t*t*Math.cos(i*.91),w=.09+.065*t,z=-.020-.060*t;
  return [[-w,y+.03*Math.sin(t*11+side),z-.055*t],[w,y-.026*Math.sin(t*19),z+.03*t]];
 });
 // Two independent faces preserve detail and correct normal direction.
 strip(p,rows,cloth);strip(p,rows.map(r=>[r[1],r[0]]),0x353049);
 p.tube(rows.map(r=>r[0]),.006,.0025,ink,"plain",14,5);
 p.tube(rows.map(r=>r[1]),.006,.0025,rune,"plain",14,5);
 p.finish();return g;
}
export function buildVelcross(root,mats,tools){
 const {joint,painter}=tools,motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.08,0);
 const a=painter(pelvis,mats);
 form(a,[[-.07,.118,.094],[.025,.148,.113],[.13,.137,.109],[.16,.129,.10]],ink,{...smooth,segments:24,shade});
 a.box(0,.125,.094,.28,.05,.045,plate);a.ring(0,.125,.124,.024,.006,rune);a.finish();
 const spine=joint(pelvis,"spine",0,.15,0),b=painter(spine,mats);
 form(b,[[-.048,.141,.108],[.05,.154,.119],[.15,.169,.115],[.28,.219,.141],[.36,.24,.122],[.42,.17,.091],[.46,.076,.067]],ink,{...smooth,segments:30,shade});
 // Fractured breastplate and violet light fissure are physical mesh strips.
 for(const side of sides){
  panel(b,[[side*.020,.40,.115],[side*.182,.357,.094],[side*.20,.26,.10],[side*.122,.17,.122],[side*.035,.15,.133]],plate);
  panel(b,[[side*.029,.142,.135],[side*.138,.16,.116],[side*.148,.075,.102],[side*.025,.025,.13]],steel);
  b.tube([[side*.166,.355,.103],[side*.184,.28,.111],[side*.109,.179,.135],[side*.047,.16,.143]],.0048,.0038,edge);
  b.tube([[side*.032,.388,.125],[side*.08,.303,.141],[side*.046,.24,.155],[side*.095,.177,.134]],.0031,.0025,rune);
 }
 b.tube([[0,.406,.122],[-.012,.32,.159],[.010,.25,.158],[-.008,.172,.154],[.008,.10,.135],[0,.002,.128]],.006,.003,rune);
 b.box(0,.302,.148,.064,.07,.024,ink,undefined,0,0,Math.PI/4);
 b.box(0,.302,.16,.033,.034,.010,rune,undefined,0,0,Math.PI/4);
 b.tube([[-.12,.358,-.10],[0,.39,-.133],[.12,.358,-.10]],.011,.008,cloth);
 b.finish();
 const cape=sides.map(s=>cloakFlap(pelvis,mats,tools,s));
 const neck=joint(spine,"neck",0,.437,-.01),n=painter(neck,mats);
 form(n,[[0,.07,.07],[.034,.057,.053],[.102,.045,.043],[.14,.052,.047]],ink,{...smooth,segments:18,shade});n.finish();
 const head=joint(neck,"head",0,.125,.008),p=painter(head,mats);
 form(p,[[-.083,0,0,.02],[-.07,.046,.056,.02],[-.033,.079,.08,.012],[.018,.101,.092],
  [.060,.108,.096,-.004],[.105,.103,.091,-.006],[.15,.08,.08,-.013],[.18,.042,.048,-.02],[.192,0,0,-.02]],ink,
  {...smooth,segments:28,shade});
 // Split ceramic mask. Jagged central seam deliberately not symmetrical,
 // with one fractured exposed brow and deep eye recesses.
 for(const side of sides){
  panel(p,[[side*.012,.153,.073],[side*.069,.125,.074],[side*.092,.059,.060],[side*.077,.005,.070],[side*.038,-.059,.077],[side*.009,-.038,.099],
    [side*.020,.025,.100],[side*.009,.076,.103]],side<0?0xa6abb2:0x797e8d);
  p.ball(side*.049,.052,.092,.028,.016,.009,0x181824);
  p.ball(side*.048,.052,.102,.012,.006,.004,eye);
  p.tube([[side*.018,.078,.108],[side*.052,.079,.104],[side*.082,.069,.077]],.006,.004,ink);
 }
 p.tube([[.002,.153,.080],[-.011,.112,.092],[.009,.064,.113],[-.011,.022,.107],[.004,-.039,.108]],.0046,.0031,rune);
 p.tube([[.058,.102,.091],[.049,.124,.088],[.071,.143,.070]],.0032,.002,ink);
 // Backward tapered crown points echo the fractures, never obstructing aim.
 for(const side of sides)p.tube([[side*.092,.083,-.035],[side*.095,.165,-.058],[side*.089,.228,-.073]],.021,.002,ink,"plain",6,8);
 p.finish();
 const arms=sides.map(s=>limb(spine,mats,tools,s)),legs=sides.map(s=>leg(pelvis,mats,tools,s));
 const blade=joint(arms[0].wrist,"rift-blade",-.043,-.08,.035),q=painter(blade,mats);
 q.box(0,-.09,.003,.075,.17,.022,plate);
 for(const side of sides)panel(q,[[side*.033,-.025,.021],[side*.070,-.12,.017],[side*.037,-.27,.008],[0,-.33,.012],[0,-.10,.025]],side<0?steel:edge);
 q.tube([[0,-.016,.027],[-.010,-.117,.03],[.007,-.195,.025],[0,-.30,.017]],.004,.002,rune);
 q.finish();
 const stain=joint(blade,"blade-stain",0,-.12,.03),st=painter(stain,mats);
 st.ball(-.023,-.055,-.008,.017,.064,.004,0x632824);st.ball(.013,-.13,-.006,.012,.035,.003,0x6f302a);st.finish();stain.visible=false;
 return {motion,pelvis,spine,neck,head,arms,legs,cape,blade,stain,phase:0,speed:0};
}
export function poseVelcross(r,s={},dt=0,t=0){
 if(s.frozen&&!s.stun)return;
 dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
 const dash=!!s.velcrossDashing||!!s.velcrossDash,locked=s.active===false||s.stun||s.delay||s.attack?.phase==="recovery",run=locked?0:dash?1.8:clamp((s.moving||s.motion||0)/3.4,0,1.3);
 const blend=dt?1-Math.exp(-dt*10):1;r.speed+=(run-r.speed)*blend;r.phase+=dt*(.7+6.0*r.speed);
 const sway=Math.sin(r.phase),walking=r.speed,bodyLean=dash?.57:.13+walking*.09;
 r.motion.rotation.set(0,0,0);r.motion.position.set(0,0,0);r.pelvis.position.set(0,1.08,0);r.pelvis.rotation.set(0,.05*sway*walking,.028*sway*walking);
 r.spine.rotation.set(bodyLean,-.11*sway*walking,.035*Math.sin(t*1.8));r.neck.rotation.set(-bodyLean*.4,0,0);
 r.head.rotation.set(clamp(s.lookPitch??-(s.pitch||0),-.35,.35)-bodyLean*.24,clamp(s.lookYaw||0,-1.2,1.2),.02*Math.sin(t));
 for(let i=0;i<2;i++){
  const a=r.arms[i],l=r.legs[i],angle=Math.sin(r.phase+i*Math.PI),side=a.side;
  a.clavicle.rotation.set(0,0,0);
  a.shoulder.rotation.set(dash?.49+.12*angle:.09+.35*angle*walking,side*.045,side*.17);
  a.elbow.rotation.set(dash?-.65:-.28-.15*angle*walking,0,0);a.wrist.rotation.set(.04,-side*.36,0);a.fingers.rotation.x=i===0?.58:.09;
  const hip=angle*(dash?.52:.30)*Math.min(walking,1.4),knee=Math.max(0,-angle)*.46*Math.min(walking,1.5);
  l.hip.rotation.set(hip,0,0);l.knee.rotation.set(knee,0,0);l.foot.rotation.set(-hip-knee,0,0);
  r.cape[i].rotation.set(-.07-(dash?.67:.13*walking),.06*angle*walking,side*.08*walking);
 }
 let floor=Infinity;for(const l of r.legs)floor=Math.min(floor,r.pelvis.position.y+l.x*Math.sin(r.pelvis.rotation.z)-l.upperLen*Math.cos(l.hip.rotation.x)-l.lowerLen*Math.cos(l.hip.rotation.x+l.knee.rotation.x));
 r.motion.position.y=clamp(-floor,-.09,.035);r.stain.visible=false;
 const a=r.arms[0],b=r.arms[1],attack=s.attack;
 if(attack&&!s.stun){
  if(attack.phase==="windup"){
   const q=ease(1-(attack.remaining||0)/.40,0,1);r.spine.rotation.y=.75*q;a.shoulder.rotation.set(.62*q,-.6*q,-.28-.65*q);a.elbow.rotation.x=-.54-.65*q;
  }else if(attack.phase==="strike"){
   const q=ease(1-(attack.remaining||0)/.15,0,.74);r.spine.rotation.y=.58-1.20*q;r.spine.rotation.x=.22+.31*q;a.shoulder.rotation.set(-.60-.80*q,.35+.42*q,-.39+.24*q);a.elbow.rotation.x=-.63+.45*q;
  }else if(attack.phase==="recovery"){
   const hit=attack.outcome==="hit",p=clamp(1-(attack.remaining||0)/(attack.duration||1.44),0,1);
   const w=ease(p,0,.16)*(1-ease(p,.82,1));r.spine.rotation.set(.18+.23*w,-.12*w,0);
   if(hit){a.shoulder.rotation.set(-.43,.30,-.12);a.elbow.rotation.x=-1.12;b.shoulder.rotation.set(-.75,-.83,.14);b.elbow.rotation.x=-.86-.16*Math.sin(12*p);r.head.rotation.x=.32;r.stain.visible=p<.78;r.stain.scale.setScalar(Math.max(.01,1-ease(p,.2,.78)));}
   else{a.shoulder.rotation.x=-1.1*(1-p);r.spine.rotation.x=.17+.30*(1-p);}
  }
 }
 if(s.velcrossRecovery){r.spine.rotation.x=.37;r.head.rotation.x=.15;}
 if(s.portrait){
  // Resting blade at the front hip, body still turned from the observer.
  // Only the quiet shoulder/neck counterturn aligns the eyes with camera.
  r.spine.rotation.set(.012,-.46,0,"YXZ");r.neck.rotation.set(.006,-.60,0,"YXZ");
  r.head.rotation.set(.018+.023*Math.sin(t*1.56),-1.10+.025*Math.cos(t*1.3),.018*Math.sin(t*1.09),"YXZ");
  a.shoulder.rotation.set(.18,.30,-.16);a.elbow.rotation.x=-1.72;a.wrist.rotation.set(.28,-.64,.12);
  b.shoulder.rotation.set(.25,.09,.20);b.elbow.rotation.x=-.18;
 }
 if(s.stun||s.hearts===0){
  r.spine.rotation.set(.42,-.12,.10);r.head.rotation.set(.35,.11,.08);a.elbow.rotation.x=-1.45;b.elbow.rotation.x=-1.32;
  if(s.hearts===0){r.motion.rotation.x=-Math.PI/2+.05;r.motion.position.y=.09;}
 }
}
