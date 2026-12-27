// Original reporter workwear based on the supplied visual reference:
// muted green beanie/cardigan, pale shirt, tan trousers, shoulder bag,
// and an actual compact camera with lens and top shutter button.
import * as T from "three";
import {modelPart,pivot} from "./geometry.js";
const dark=0x333737,green=0x576b65,cloth=0x87958c,tan=0x8b795d;

export function journalistGear(r,mats){
 const {p,spine,pelvis}=r,k=p.unit;
 const chest=modelPart(spine,mats),y=(p.waist-244)*k;
 chest.box(0,y+.014,.115,.108,.243,.013,0xc0b9a9);
 for(const s of [-1,1]){
  chest.tube([[s*.029,y+.157,.073],[s*.091,y+.088,.097],[s*.056,y-.094,.121]],.012,.010,green);
  chest.tube([[s*.046,y+.147,.083],[s*.08,y+.08,.108],[s*.059,y-.099,.119]],.0025,.0025,cloth);
  for(let i=0;i<4;i++)chest.tube([[s*.078,y-.02-i*.031,.12],[s*.105,y-.025-i*.031,.11]],.0017,.0017,cloth);
 }
 // The diagonal shoulder strap follows the torso, not the world.
 chest.tube([[-.126,y+.14,.061],[-.082,y+.05,.135],[.022,y-.044,.148],[.126,y-.18,.087]],.013,.014,0x454743);
 chest.tube([[-.126,y+.14,-.07],[-.046,y+.05,-.122],[.036,y-.055,-.121],[.126,y-.18,-.065]],.012,.014,0x414640);
 chest.finish();
 const belt=modelPart(pelvis,mats),by=(p.hip-p.waist+6)*k;
 belt.tube(Array.from({length:19},(_,i)=>{const a=i*Math.PI/9;return [.122*Math.sin(a),by,.096*Math.cos(a)];}),.014,.014,0x5a4639);
 belt.box(0,by,.109,.045,.034,.012,0x8d9190);
 belt.box(0,by,.117,.024,.018,.006,0x313635);
 belt.ball(.148,by-.084,-.017,.075,.111,.062,0x42514f,0,0,.02);
 belt.box(.159,by-.025,.029,.113,.046,.016,green,0,0,.08);
 belt.tube([[.103,by-.035,.031],[.16,by-.047,.052],[.21,by-.038,.024]],.0035,.0035,cloth);
 belt.finish();
 for(const l of r.limbs){
   const b=modelPart(l.upper,mats);
   b.tube(Array.from({length:17},(_,i)=>{const a=i*Math.PI/8;return [.039*Math.sin(a),-p.upperArm+.017,.038*Math.cos(a)];}),.006,.006,cloth);
   b.finish();
 }
 const camera=r.photoCamera=pivot(r.root,"journalist-camera",0,0,0,T.Group);
 const c=modelPart(camera,mats);
 c.box(0,0,0,.15,.091,.058,dark);
 c.box(.062,-.01,.012,.032,.079,.047,0x25292a);
 c.box(-.033,.053,.003,.053,.024,.046,0x454a48);
 c.box(.053,.046,-.007,.022,.008,.022,0x90938e);
 c.box(0,.038,.024,.037,.018,.012,0x858b85);
 c.part(new T.CylinderGeometry(.032,.036,.065,14).rotateX(Math.PI/2),0,-.006,.054,0x23272a);
 c.part(new T.CylinderGeometry(.041,.039,.020,14).rotateX(Math.PI/2),0,-.006,.090,0x3d4141);
 c.ring(0,-.006,.103,.033,.006,0x202b32);
 c.ball(0,-.006,.104,.026,.026,.004,0x446778);
 c.box(0,0,-.032,.066,.041,.006,0x283737);
 c.finish();
 const flash=r.photoFlash=pivot(camera,"camera-flash",-.028,.046,.036,T.Group);
 const f=modelPart(flash,mats);f.ball(0,0,0,.039,.029,.018,0xffffff,0,0,0,"neon");f.finish();flash.visible=false;
}
