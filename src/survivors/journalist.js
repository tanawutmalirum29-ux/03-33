// Original reporter workwear based on the supplied visual reference:
// muted green beanie/cardigan, pale shirt, tan trousers, shoulder bag,
// and an actual compact camera with lens and top shutter button.
import * as T from "three";
import {reachHand} from "./reach.js";
import {detail} from "./elder-mesh.js";
import {surfaceAt} from "./tailoring.js";
import {modelPart,pivot,loft} from "./geometry.js";
const dark=0x333737,green=0x344e4a,cloth=0x819389,leather=0x604637,brass=0xc89a57;
const sides=[-1,1];

export function journalistGear(r,mats){
 const {p,spine,pelvis}=r;
 const chest=modelPart(spine,mats),{panel,cord,bead}=detail(chest,p,p.waist);
 const front=(x,y,lift=2)=>[x,y,surfaceAt(p.torso,x,y)+lift];
 // The placket opens at the neck and closes just above the belt.
 const width=t=>14+10*Math.sin(t*Math.PI)-11*t;
 panel(12,22,(u,v)=>front((u*2-1)*width(v),171+171*v,2.2),0xe1d5ba);
 for(const s of sides){
   panel(4,20,(u,v)=>front(s*(width(v)+11*u-1),171+171*v,3+2*Math.sin(u*Math.PI)),green,{flip:s<0});
   panel(5,6,(u,v)=>front(s*(6+14*u+7*v),168+u*7+(1-u)*28*v+5*v,6),0xf0e5cb,{flip:s<0});
   cord(Array.from({length:17},(_,i)=>front(s*(width(i/16)+8),171+171*i/16,5)),.8,cloth);
   // Angled welt pockets and a narrow line of top stitching.
   const welt=(u,v)=>front(s*(24+21*u),311-11*u+6*v,3);
   panel(6,2,welt,green,{flip:s<0});
   cord([welt(0,0),welt(.5,0),welt(1,0)],.7,cloth);
 }
 for(const y of [197,216,235,254,311,332])bead(...front(2,y,3.5),1.7,1.7,1.2,0xaa906c);
 // Flat canvas webbing runs around the shoulder down to the bag.
 for(const side of sides){
   const strap=(u,v)=>{
     const y=184+178*v,x=-42+99*v+12*(u-.5);
     return [x,y,surfaceAt(p.torso,x,y,side)+side*(8+Math.sin(u*Math.PI))];
   };
   panel(6,22,strap,leather,{flip:side<0});
   for(const u of [.09,.91])cord(Array.from({length:17},(_,i)=>strap(u,i/16)),.55,0xc09667);
 }
 cord([[-42,184,-22],[-42,178,0],[-42,184,22]],5,leather);
 chest.finish();

 const belt=modelPart(pelvis,mats);
 loft(belt,p,[[364,69,48],[366,70,49],[379,70,49],[381,68,47]],p.hip,leather,{steps:22});
 belt.box(0,.018,.13,.058,.041,.009,brass);
 belt.box(0,.018,.136,.042,.026,.006,0x3e3028);
 // Bellows bag with gusset, flap, piping and brass snap.
 const bag=detail(belt,p,p.hip);
 bag.panel(24,6,(u,v)=>{
   const a=u*Math.PI*2,round=x=>Math.sign(x)*Math.abs(x)**.55;
   const f=1-.15*Math.pow(2*v-1,6);
   return [66+f*22*round(Math.sin(a)),362+73*v,-15+f*28*round(Math.cos(a)),.9+.10*Math.sin(v*3)];
 },green,{loop:true});
 belt.box(.172,-.002,.031,.106,.094,.018,0x697a66,0,.08);
 belt.box(.172,-.05,.044,.026,.066,.011,leather);
 belt.ball(.172,-.068,.052,.007,.007,.003,brass);
 bag.cord([[48,367,14],[49,392,16],[67,398,17],[86,394,16],[86,364,13]],.8,0xb6ad8c);
 bag.cord([[48,346,36],[57,355,29],[65,364,10]],4.8,leather);
 belt.finish();
 for(const l of r.limbs){
   const b=modelPart(l.upper,mats);
   loft(b,p,[[262,21,23],[265,22,24],[271,22,23],[276,22,23],[281,21,22],[282,19,21]],p.shoulder,0x70867a,{steps:16,fold:.04});
   loft(b,p,[[273,22.5,24],[275,22.5,24]],p.shoulder,green,{steps:16});
   b.finish();
 }
 const camera=r.photoCamera=pivot(r.root,"journalist-camera",0,0,0,T.Group);
 const c=modelPart(camera,mats);
 c.box(0,0,0,.15,.091,.058,dark);
 c.box(0,.034,0,.152,.019,.059,0x9a9b8d);
 c.box(0,-.041,0,.152,.009,.059,0x77756c);
 c.box(-.049,.034,.031,.032,.01,.008,0xe7dec7);
 for(const x of [-.06,.054])c.box(x,.048,-.006,.021,.01,.022,0x313738);
 c.box(.062,-.01,.012,.032,.079,.047,0x25292a);
 c.box(-.033,.053,.003,.053,.024,.046,0x454a48);
 c.ball(-.06,.057,-.006,.008,.004,.008,0xc9934c);
 c.box(0,.038,.024,.037,.018,.012,0x858b85);
 c.part(new T.CylinderGeometry(.032,.036,.065,14).rotateX(Math.PI/2),0,-.006,.054,0x23272a);
 c.part(new T.CylinderGeometry(.041,.039,.020,14).rotateX(Math.PI/2),0,-.006,.090,0x3d4141);
 c.ring(0,-.006,.103,.033,.006,0x202b32);
 c.ball(0,-.006,.104,.026,.026,.004,0x446778);
 c.ring(0,-.006,.069,.036,.0025,0xb38d50);
 c.ring(0,-.006,.108,.022,.002,0x172b2f);
 c.ball(0,-.006,.109,.016,.016,.003,0x1f363b);
 c.ball(-.009,.004,.112,.006,.004,.002,0x91bebe);
 c.box(0,0,-.032,.066,.041,.006,0x283737);
 c.finish();
 const flash=r.photoFlash=pivot(camera,"camera-flash",-.028,.046,.036,T.Group);
 const f=modelPart(flash,mats);f.ball(0,0,0,.039,.029,.018,0xffffff,0,0,0,"neon");f.finish();flash.visible=false;
}

const aim=new T.Quaternion(),pitchAxis=new T.Vector3(1,0,0);
const raised=new T.Vector3(),wrist=new T.Vector3(),fingers=new T.Vector3(),palm=new T.Vector3();

// The lens sets the framing. Place the shutter hand on the grip and
// the supporting palm underneath the lens at every viewing pitch.
export function poseCamera(r,m,follow){
 const {photoCamera:camera,p,spine}=r,shoulder=(p.waist-p.shoulder)*p.unit;
 const weight=m.photo,cycle=m.phase*2*Math.PI;
 follow(r,camera,spine,0,shoulder-.19,.157);
 camera.rotation.z+=.076*m.weight*Math.sin(cycle-.6);
 camera.rotation.x+=.065*m.weight*Math.cos(2*cycle-.37);
 if(weight<.001)return;
 aim.setFromAxisAngle(pitchAxis,-m.pitch);
 raised.set(0,shoulder,0).applyQuaternion(spine.quaternion).add(spine.position)
   .applyQuaternion(r.pelvis.quaternion).add(r.pelvis.position);
 raised.add(wrist.set(0,.048,.346).applyQuaternion(aim));
 const lift=T.MathUtils.smoothstep(weight,.22,.98);
 camera.position.lerp(raised,lift);
 camera.quaternion.slerp(aim,lift);
 for(const l of r.limbs){
   const trigger=l.side<0;
   if(trigger){
     wrist.set(-.094,-.069,-.029);fingers.set(.12,1,.38);palm.set(1,0,.18);
   }else{
     wrist.set(.081,-.087,.033);fingers.set(-1,.18,.36);palm.set(0,1,0);
   }
   wrist.applyQuaternion(camera.quaternion).add(camera.position);
   reachHand(r,l,wrist,fingers.applyQuaternion(camera.quaternion),palm.applyQuaternion(camera.quaternion),
     T.MathUtils.smoothstep(weight,0,.76),trigger?.62:.36);
 }
}
