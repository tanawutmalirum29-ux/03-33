// Single batched, nonphysical ghost hand. The bed is unchanged; the hand
// rises from the floor, barely hooks the mattress lip and withdraws.
import * as T from "three";

export function makeUnderbedHand(build){
 const root=new T.Group();
 root.name="underbed-hand";
 const b=build(root),skin=0x94a098,shade=0x65736b,nail=0x59625a;
 // The front face of the bed is at local z=.08. Fingers bend toward +Z
 // over the lip. Keep the wrist below the mattress, not through the bed.
 b.wire([[0,.045,-.018],[-.025,.19,-.043],[-.010,.34,-.025],[0,.43,-.015]],.033,shade);
 b.ball(-.018,.19,-.028,.048,.155,.038,skin);
 b.ball(-.006,.355,-.021,.036,.087,.033,shade);
 b.ball(0,.475,-.006,.086,.10,.037,skin);
 const fingers=[[-.061,.58,.652],[-.022,.625,.696],[.021,.62,.682],[.061,.575,.642]];
 for(const [x,knuckle,tip] of fingers){
   b.wire([[x,.505,-.013],[x,knuckle,-.025],[x,tip,.012],[x,tip-.025,.065]],.017,skin);
   b.ball(x,knuckle,-.023,.020,.021,.020,shade);
   b.ball(x,tip-.024,.059,.014,.021,.009,nail);
   b.wire([[x-.013,knuckle-.010,-.038],[x,knuckle-.014,-.041],[x+.013,knuckle-.010,-.038]],.003,shade);
 }
 b.wire([[-.06,.49,-.01],[-.103,.475,-.054],[-.123,.53,-.02],[-.105,.565,.015]],.022,skin);
 b.wire([[.024,.393,-.04],[.012,.46,-.044],[.034,.51,-.041]],.005,shade);
 b.finish();
 return root;
}
export function poseUnderbedHand(root,at){
 root.position.set(at.x,at.y,at.z);
 // Tiny asymmetric sway only while raised; no flashing or jumpscare shake.
 root.rotation.z=(1-at.reach)*-.075;
 root.scale.setScalar(1);
}

// A tarnished mirror, not a real-time reflection. Two original, hand-painted
// canvas textures share one light-aware plane; the ghost never leaves the glass.
export function paintMirror(c,w,h,haunted=false){
 const g=c.createLinearGradient(0,0,w,h);
 g.addColorStop(0,"#58666a");g.addColorStop(.35,"#323e40");g.addColorStop(.7,"#4a5553");g.addColorStop(1,"#252e30");
 c.fillStyle=g;c.fillRect(0,0,w,h);
 const glow=c.createRadialGradient(w*.45,h*.35,8,w*.45,h*.35,h*.67);
 glow.addColorStop(0,"rgba(202,216,210,.24)");glow.addColorStop(1,"rgba(5,11,12,.66)");
 c.fillStyle=glow;c.fillRect(0,0,w,h);
 // Faded room reflection and angled bloom on the old silvering.
 c.fillStyle="rgba(18,27,28,.30)";c.fillRect(w*.08,h*.10,w*.19,h*.86);
 c.fillStyle="rgba(139,154,143,.12)";c.fillRect(w*.29,h*.08,w*.04,h*.87);
 c.fillStyle="rgba(8,16,16,.23)";c.fillRect(w*.72,h*.20,w*.22,h*.71);
 if(haunted){
   c.save();c.scale(w/256,h/384);
   const path=(fill,parts)=>{c.fillStyle=fill;c.beginPath();parts(c);c.closePath();c.fill();};
   // A motionless figure with unnaturally straight head; the face is a
   // restrained pale shape, not a bright billboard or a second actor.
   path("#172125",p=>{p.moveTo(21,384);p.quadraticCurveTo(20,258,93,239);p.lineTo(95,196);p.quadraticCurveTo(48,161,64,89);p.quadraticCurveTo(72,34,127,32);p.quadraticCurveTo(190,30,193,104);p.quadraticCurveTo(204,170,162,202);p.lineTo(164,236);p.quadraticCurveTo(235,256,239,384);});
   const cloth=c.createLinearGradient(20,260,230,380);cloth.addColorStop(0,"#263330");cloth.addColorStop(.42,"#59635b");cloth.addColorStop(1,"#263331");
   path(cloth,p=>{p.moveTo(43,384);p.quadraticCurveTo(43,280,94,255);p.lineTo(128,290);p.lineTo(165,253);p.quadraticCurveTo(213,281,218,384);});
   const face=c.createLinearGradient(79,90,181,207);face.addColorStop(0,"#c2c3ae");face.addColorStop(.35,"#9b9b8a");face.addColorStop(.73,"#6c7b72");face.addColorStop(1,"#3a4a46");
   path(face,p=>{p.moveTo(81,98);p.quadraticCurveTo(92,60,128,66);p.quadraticCurveTo(166,55,181,99);p.lineTo(172,151);p.quadraticCurveTo(164,190,128,205);p.quadraticCurveTo(93,191,84,151);});
   for(const x of [105,151]){
     path("#242e2b",p=>{p.moveTo(x-17,114);p.quadraticCurveTo(x,105,x+17,115);p.quadraticCurveTo(x+11,137,x,140);p.quadraticCurveTo(x-12,136,x-17,114);});
     const shadow=c.createRadialGradient(x,129,2,x,135,23);
     shadow.addColorStop(0,"rgba(11,24,22,.56)");shadow.addColorStop(1,"rgba(18,28,24,0)");
     c.fillStyle=shadow;c.fillRect(x-24,112,48,48);
     c.fillStyle="#78877c";c.beginPath();c.ellipse(x,121,2.6,4,0,0,Math.PI*2);c.fill();
     c.fillStyle="#172422";c.beginPath();c.arc(x,122,2,0,Math.PI*2);c.fill();
     c.fillStyle="rgba(200,211,196,.36)";c.fillRect(x-.5,119,1.1,1.4);
   }
   path("#6a786c",p=>{p.moveTo(129,118);p.lineTo(120,155);p.lineTo(136,155);p.lineTo(133,150);});
   path("#253330",p=>{p.moveTo(105,175);p.quadraticCurveTo(128,162,151,176);p.quadraticCurveTo(128,188,105,175);});
   path("#1a2727",p=>{p.moveTo(62,96);p.quadraticCurveTo(70,29,129,36);p.quadraticCurveTo(185,33,198,110);p.lineTo(181,150);p.quadraticCurveTo(181,82,151,71);p.quadraticCurveTo(120,91,79,95);p.lineTo(81,150);});
   // Soft shadow around temples, chin, and upper neck; loose strands obscure
   // part of the face, so the shape reads as a blurred reflection, not a sticker.
   for(const [x,y,r] of [[81,149,37],[175,145,28],[127,193,26],[127,224,40]]){
     const sh=c.createRadialGradient(x,y,1,x,y,r);
     sh.addColorStop(0,"rgba(18,30,28,.38)");sh.addColorStop(1,"rgba(18,30,28,0)");
     c.fillStyle=sh;c.fillRect(x-r,y-r,r*2,r*2);
   }
   for(let i=0;i<13;i++){
     c.strokeStyle=i%3?"rgba(100,112,107,.14)":"rgba(13,24,22,.42)";c.lineWidth=1.3;
     c.beginPath();c.moveTo(78+i*7,54+Math.abs(i-6)*2);
     c.bezierCurveTo(52+i*12,79,57+i*11,127,68+i*10,166+(i%4)*11);c.stroke();
   }
   c.fillStyle="rgba(73,83,80,.18)";c.fillRect(0,0,256,384);
   c.restore();
 }
 // Identical cracks, grime and small highlights obscure both images. No RNG
 // shared with architecture or gameplay; stable across clients and rounds.
 let seed=304;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<165;i++){
   const x=rnd()*w,y=rnd()*h,r=1+rnd()*3;
   c.fillStyle=i%4?"rgba(18,24,24,.12)":"rgba(193,202,190,.12)";c.fillRect(x,y,r,2+rnd()*h*.07);
 }
 c.strokeStyle="rgba(205,215,205,.25)";c.lineWidth=1;
 for(const points of [[[.98,.10],[.79,.23],[.85,.38],[.59,.49]],[[.79,.23],[.62,.21],[.51,.30]],[[.85,.38],[.96,.52]],[[.04,.91],[.18,.78],[.12,.62]]]){
   c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x*w,y*h):c.moveTo(x*w,y*h));c.stroke();
 }
}

// Small narrative apparition in its own hierarchy. No player rig, collision,
// light or nameplate is attached. Geometry is light-aware, not neon.
export function makeMay(build){
 const root=new T.Group();root.name="may-apparition";
 const body=new T.Group();root.add(body);
 const b=build(body),dress=0x667b83,trim=0xa6aca2,skin=0x969a89,hair=0x22292a;
 b.part(new T.CylinderGeometry(.105,.2,.38,18,3).scale(1,1,.73),0,.61,0,"plain",dress);
 b.part(new T.CylinderGeometry(.15,.108,.27,18).scale(1,1,.74),0,.915,0,"plain",dress);
 b.ball(0,1.03,0,.145,.061,.101,"plain",dress);
 b.box(0,.79,.088,.23,.048,.014,"plain",0x304c53);
 for(const side of [-1,1]){
   b.box(side*.053,.989,.103,.105,.043,.015,"plain",trim,side*.28,side*.45);
   b.wire([[side*.05,.75,.094],[side*.09,.60,.124],[side*.13,.44,.123]],.006,0x465b64);
 }
 b.ball(0,1.095,0,.044,.055,.045,"plain",skin);
 b.ball(0,1.19,.01,.108,.126,.106,"plain",skin);
 b.ball(0,1.265,-.025,.125,.097,.124,"plain",hair);
 b.ball(0,1.175,-.061,.122,.123,.082,"plain",hair);
 for(const side of [-1,1]){
   b.ball(side*.102,1.167,-.019,.036,.12,.069,"plain",hair);
   b.ball(side*.039,1.20,.109,.014,.011,.004,"plain",0x343c3a);
 }
 b.ball(-.041,1.253,.083,.072,.031,.044,"plain",hair,0,0,.25);
 b.ball(0,1.17,.11,.011,.019,.011,"plain",skin);
 b.box(0,1.14,.105,.031,.006,.006,"plain",0x4b5650);
 b.finish();
 const arms=[],legs=[];
 for(const side of [-1,1]){
   const arm=new T.Group();arm.position.set(side*.146,1.01,0);body.add(arm);arms.push(arm);
   const a=build(arm);
   a.ball(0,-.045,0,.056,.076,.056,"plain",dress);
   a.wire([[0,-.09,0],[side*.021,-.16,.005],[side*.009,-.265,.04]],.025,skin);
   a.ball(side*.009,-.28,.043,.027,.039,.027,"plain",skin);a.finish();
   const leg=new T.Group();leg.position.set(side*.081,.49,0);body.add(leg);legs.push(leg);
   const l=build(leg);
   l.wire([[0,0,0],[0,-.22,.01],[0,-.424,.005]],.032,skin);
   l.ball(0,-.43,.035,.044,.050,.072,"plain",0x293232);
   l.box(0,-.477,.036,.088,.024,.14,"plain",0x252c2b);l.finish();
 }
 root.userData={body,arms,legs,blindSize:[.85,1.52,.67]};
 return root;
}
export function poseMay(root,at,y){
 const wave=Math.sin(at.phase);
 root.position.set(at.x,y+.012+.025*Math.abs(wave),at.z);root.rotation.y=at.yaw;
 root.userData.body.rotation.x=.10;
 root.userData.arms.forEach((arm,i)=>{arm.rotation.x=(i?1:-1)*wave*.72-.12;arm.rotation.z=(i?1:-1)*.12;});
 root.userData.legs.forEach((leg,i)=>{leg.rotation.x=(i?-1:1)*wave*.68;});
}
