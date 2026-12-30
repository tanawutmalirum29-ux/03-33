// Malphas is a separate sculpt: horned porcelain skull, high ritual
// collar, asymmetrical crimson hanging robes and oversized shadow hands.
// All limbs use the common articulated -Y bones for obstacle IK.
import {form,panel,strip} from "./ghost-geometry.js";
import {MALPHAS} from "./malphas-rules.js";
const coal=0x25212a,ash=0x45353e,blood=0x6d222e,fur=0x38252e,ivory=0xbab3a0,brass=0x8d6840,gold=0xe5a750;
const smooth={facets:false,wrap:true},sides=[-1,1];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const shade=(x,y,z)=>.88+.09*Math.sin(x*35+y*51)+.035*Math.cos(z*73+y*12);
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
function arm(parent,mats,tools,side){
 const {joint,painter}=tools,clavicle=joint(parent,"clavicle."+side,side*.14,.33,0),shoulder=joint(clavicle,"shoulder."+side,side*.092,0,0),a=painter(shoulder,mats);
 form(a,[[-.32,.058,.058],[-.22,.075,.07],[-.13,.088,.078],[-.04,.104,.09],[.048,.118,.084],[.08,.04,.045]],fur,{...smooth,segments:23,fold:.065,shade});
 // High ragged mantle with three folded triangular layers, not armour.
 for(let i=0;i<3;i++){const y=.055-i*.07;panel(a,[[side*.03,y+.045,.075],[side*.12,y+.006,.069],[side*.095,y-.095,-.015],[side*.02,y-.055,.087]],i%2?ash:blood);}
 a.finish();
 const elbow=joint(shoulder,"elbow."+side,0,-.30,0),b=painter(elbow,mats);
 form(b,[[-.29,.047,.048],[-.20,.065,.065],[-.10,.071,.065],[.022,.069,.069]],coal,{...smooth,segments:20,shade});
 for(let i=0;i<3;i++){const y=-.085-i*.055;b.ring(0,y,0,.061,.005,brass);}
 b.finish();
 const wrist=joint(elbow,"wrist."+side,0,-.285,0),c=painter(wrist,mats);
 form(c,[[-.09,.050,.028],[-.057,.055,.030],[.012,.034,.029],[.024,0,0]],ash,{...smooth,segments:18,shade});
 c.tube([[side*.031,-.026,.018],[side*.064,-.061,.031],[side*.045,-.097,.044]],.014,.006,ivory);
 c.finish();
 const fingers=joint(wrist,"fingers."+side,0,-.075,.003),d=painter(fingers,mats);
 for(let i=0;i<4;i++){
   const x=(i-1.5)*.025,len=[.081,.112,.108,.085][i];
   d.tube([[x,0,0],[x*1.25,-len*.41,.012],[x*1.10,-len*.80,.027],[x*.94,-len,.047]],.014,.004,ash,"plain",8,6);
   d.tube([[x*.94,-len*.79,.025],[x*.94,-len,.047],[x*.94,-len-.019,.052]],.007,.001,ivory,"plain",5,4);
 }
 d.finish();return {side,clavicle,shoulder,elbow,wrist,fingers};
}
function leg(parent,mats,tools,side){
 const {joint,painter}=tools,hip=joint(parent,"hip."+side,side*.12,0,0),upperLen=.49,lowerLen=.54,h=painter(hip,mats);
 form(h,[[-.50,.057,.064],[-.39,.071,.073],[-.23,.085,.081],[-.09,.100,.09],[.055,.082,.078]],coal,{...smooth,segments:22,fold:.042,shade});h.finish();
 const knee=joint(hip,"knee."+side,0,-upperLen,0),k=painter(knee,mats);
 form(k,[[-.54,.049,.057],[-.40,.055,.059],[-.21,.068,.070],[-.02,.078,.074],[.022,.067,.061]],ash,{...smooth,segments:22,shade});
 // Segmented boot cuffs and a front leather seam.
 k.ring(0,-.13,0,.072,.007,brass);k.ring(0,-.15,0,.069,.004,blood);
 k.tube([[0,-.16,.073],[.014,-.28,.065],[-.012,-.49,.057]],.004,.003,coal);k.finish();
 const foot=joint(knee,"ankle."+side,0,-lowerLen,0),f=painter(foot,mats);
 form(f,[[.001,0,0,.066],[.006,.069,.143,.06],[.025,.073,.14,.06],[.045,.068,.14,.06],[.085,.062,.086,.027],[.135,.048,.050]],coal,{...smooth,segments:27,shade});
 f.box(0,.052,.13,.109,.024,.065,brass);f.finish();return {side,hip,knee,foot,upperLen,lowerLen,x:side*.12,sole:0};
}
function robe(parent,mats,tools,side){
 const {joint,painter}=tools,g=joint(parent,"ritual-robe."+side,side*.10,.14,-.06),p=painter(g,mats);
 const rows=Array.from({length:16},(_,i)=>{const t=i/15,y=-(side===1?.69:.82)*t,w=.10+.08*t,z=-.04-.08*t;return [[-w,y+.018*Math.sin(t*19),z-.03*t],[w,y-.04*Math.sin(t*11),z+.05*t]];});
 strip(p,rows,blood);strip(p,rows.map(r=>[r[1],r[0]]),fur);
 p.tube(rows.map(r=>r[0]),.004,.003,brass,"plain",15,4);p.tube(rows.map(r=>r[1]),.005,.003,coal,"plain",15,5);
 p.finish();return g;
}
export function buildMalphas(root,mats,tools){
 const {joint,painter}=tools,motion=joint(root,"motion"),pelvis=joint(motion,"pelvis",0,1.03,0),a=painter(pelvis,mats);
 form(a,[[-.08,.119,.096],[.04,.147,.109],[.14,.132,.104]],fur,{...smooth,segments:24,shade});
 a.box(0,.07,.097,.27,.07,.038,coal);a.ring(0,.075,.126,.023,.006,brass);a.finish();
 const spine=joint(pelvis,"spine",0,.14,0),b=painter(spine,mats);
 form(b,[[-.04,.136,.10],[.04,.151,.12],[.14,.146,.11],[.25,.171,.122],[.33,.224,.119],[.41,.134,.084],[.46,.08,.066]],coal,{...smooth,segments:28,fold:.05,shade});
 for(const side of sides){
   panel(b,[[side*.015,.405,.113],[side*.188,.35,.097],[side*.13,.23,.116],[side*.045,.08,.137]],blood);
   b.tube([[side*.018,.41,.119],[side*.097,.29,.14],[side*.054,.18,.13],[side*.02,.06,.126]],.005,.004,brass);
   panel(b,[[side*.085,.38,.095],[side*.15,.45,-.033],[side*.086,.51,-.062],[side*.043,.43,.045]],fur);
 }
 // A ring of soul seals and a recessed pendant.
 b.ring(0,.20,.143,.055,.009,brass);b.ball(0,.20,.145,.034,.009,.034,0x582a24);
 for(let i=0;i<5;i++){const x=.05*Math.cos(i*2*Math.PI/5),y=.20+.05*Math.sin(i*2*Math.PI/5);b.ball(x,y,.156,.007,.007,.004,gold);}
 b.finish();
 const neck=joint(spine,"neck",0,.425,-.012),n=painter(neck,mats);
 form(n,[[0,.068,.065],[.072,.057,.054],[.13,.055,.048]],ash,{...smooth,segments:18});n.finish();
 const head=joint(neck,"head",0,.112,.012),p=painter(head,mats);
 form(p,[[-.073,0,0,.030],[-.056,.054,.055,.024],[-.015,.078,.077,.020],[.037,.103,.086],[.100,.108,.087,-.005],[.155,.084,.075,-.014],[.18,.028,.032,-.025],[.195,0,0,-.025]],coal,{...smooth,segments:30,shade});
 // Elongated ivory mask with cheekbones and gold forehead seal.
 for(const side of sides){
   panel(p,[[side*.012,.162,.074],[side*.083,.117,.065],[side*.106,.061,.057],[side*.068,-.005,.081],[side*.037,-.061,.076],[side*.009,-.035,.105],[side*.012,.075,.112]],ivory);
   p.ball(side*.049,.058,.098,.031,.021,.011,coal);
   p.ball(side*.048,.058,.111,.010,.006,.004,gold);
   p.tube([[side*.019,.092,.112],[side*.051,.099,.107],[side*.08,.079,.086]],.007,.005,ash);
   // Deeply swept horn, wide root into irregular taper.
   p.tube([[side*.080,.126,-.025],[side*.128,.176,-.045],[side*.158,.232,-.074],[side*.155,.275,-.106],[side*.137,.289,-.13]],.035,.003,brass,"plain",12,8);
   for(let i=0;i<3;i++){const y=.17+i*.035,x=side*(.116+i*.013);p.ball(x,y,-.05-i*.017,.017,.008,.018,ash);}
 }
 p.tube([[0,.149,.081],[0,.110,.112],[0,.079,.117]],.007,.004,brass);
 p.tube([[-.02,-.025,.104],[0,-.011,.120],[.02,-.025,.104]],.006,.004,coal);
 p.finish();
 const arms=sides.map(s=>arm(spine,mats,tools,s)),legs=sides.map(s=>leg(pelvis,mats,tools,s)),robes=sides.map(s=>robe(pelvis,mats,tools,s));
 return {motion,pelvis,spine,neck,head,arms,legs,robes,speed:0,phase:0};
}
export function poseMalphas(r,s={},dt=0,t=0){
 if(s.frozen&&!s.stun)return;
 dt=clamp(dt||0,0,.12);
 const moving=s.active===false||s.stun||s.delay?0:clamp((s.moving||s.motion||0)/4,0,1.25);
 r.speed+=(moving-r.speed)*(dt?1-Math.exp(-dt*10):1);r.phase+=dt*(.75+5.3*r.speed);
 const sway=Math.sin(r.phase),charge=s.malphasCharge?ease(s.malphasCharge.elapsed/MALPHAS.chargeMax):0;
 r.motion.position.set(0,0,0);r.motion.rotation.set(0,0,0);r.pelvis.position.set(0,1.03,0);r.pelvis.rotation.set(0,.035*sway*r.speed,.022*sway*r.speed);
 r.spine.rotation.set(.09+.08*r.speed-.26*charge,.045*Math.sin(t*1.2),.025*sway);
 r.neck.rotation.set(-.05+.06*charge,0,0);r.head.rotation.set(clamp(s.lookPitch??-(s.pitch||0),-.35,.35),clamp(s.lookYaw||0,-1.2,1.2),0);
 for(let i=0;i<2;i++){
   const a=r.arms[i],l=r.legs[i],x=Math.sin(r.phase+i*Math.PI);
   a.clavicle.rotation.set(0,0,0);a.shoulder.rotation.set(.13+.35*x*r.speed,a.side*.12,a.side*.22);
   a.elbow.rotation.set(-.35-.14*x*r.speed,0,0);a.wrist.rotation.set(.06,-a.side*.26,0);a.fingers.rotation.x=.22;
   const hip=x*.29*r.speed,knee=Math.max(0,-x)*.40*r.speed;
   l.hip.rotation.set(hip,0,0);l.knee.rotation.set(knee,0,0);l.foot.rotation.set(-hip-knee,0,0);
   r.robes[i].rotation.set(-.06-.15*r.speed,a.side*.05*x,r.speed*.035*a.side);
 }
 let floor=Infinity;for(const l of r.legs)floor=Math.min(floor,r.pelvis.position.y+l.x*Math.sin(r.pelvis.rotation.z)-l.upperLen*Math.cos(l.hip.rotation.x)-l.lowerLen*Math.cos(l.hip.rotation.x+l.knee.rotation.x));
 r.motion.position.y=clamp(-floor,-.075,.028);
 const [a,b]=r.arms,atk=s.attack;
 if(s.malphasCharge){
   const p=.45+.55*charge;r.spine.rotation.set(-.18*p,-.55*p,.10*p);
   a.shoulder.rotation.set(-.80-1.04*p,-.35*p,-.38-.26*p);a.elbow.rotation.x=-1.3-.30*p;
   b.shoulder.rotation.set(-.32-.36*p,.26,.38);b.elbow.rotation.x=-.8;b.fingers.rotation.x=-.45;
   a.fingers.rotation.x=-.45;r.head.rotation.x=.06+.24*p;
 }else if(atk&&!s.stun){
   if(atk.phase==="windup"){const p=ease(1-atk.remaining/.4);r.spine.rotation.y=-.57*p;a.shoulder.rotation.set(-.6*p,-.49*p,-.23-.4*p);a.elbow.rotation.x=-.5-1.2*p;}
   else if(atk.phase==="strike"){const p=ease(1-atk.remaining/(atk.charged?MALPHAS.chargeStrike:.15));r.spine.rotation.set(.20+.39*p,-.40+1.0*p,-.05);a.shoulder.rotation.set(-1.35-.45*p,.41+.51*p,-.59+.25*p);a.elbow.rotation.x=-1.4+1.25*p;a.fingers.rotation.x=-.48;}
   else if(atk.phase==="recovery"){const p=ease(1-atk.remaining/(atk.duration||1.44));r.spine.rotation.set(.46*(1-p),.28*(1-p),-.06);a.shoulder.rotation.set(-.8*(1-p),.25,-.24);a.elbow.rotation.x=atk.outcome==="hit"?-1.15:-.4;if(atk.outcome==="hit"){b.shoulder.rotation.set(-.75,-.6,.25);b.elbow.rotation.x=-1.1;}}
 }
 if(s.portrait){r.spine.rotation.set(.015,-.44,0,"YXZ");r.neck.rotation.set(.01,-.64,0,"YXZ");r.head.rotation.set(.04,-1.07+.02*Math.sin(t),.01,"YXZ");a.shoulder.rotation.set(-.27,-.13,-.35);a.elbow.rotation.x=-1.45;b.shoulder.rotation.set(.06,.15,.35);b.elbow.rotation.x=-.35;}
 if(s.stun||s.hearts===0){r.spine.rotation.set(.43,-.2,.12);r.head.rotation.x=.4;a.elbow.rotation.x=-1.2;b.elbow.rotation.x=-1.3;if(s.hearts===0){r.motion.rotation.x=-Math.PI/2+.05;r.motion.position.y=.09;}}
}
