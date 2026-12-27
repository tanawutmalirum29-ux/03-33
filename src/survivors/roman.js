// Roman the site foreman: clay-red jacket, yellow hard hat, grey trousers
// and worn utility pouches. Shared human articulation; no gameplay item.
import * as T from "three";
import {modelPart} from "./geometry.js";
export function romanGear(r,mats){
 const {p,head,spine,pelvis}=r,y=(p.waist-p.shoulder)*p.unit;
 const h=modelPart(head,mats),b=modelPart(spine,mats),belt=modelPart(pelvis,mats);
 h.part(new T.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2).scale(.125,.098,.132),0,.211,-.015,0xe6b141);
 h.part(new T.CylinderGeometry(1,1,.018,24).scale(.137,1,.145),0,.211,-.013,0xb98028);
 h.part(new T.SphereGeometry(1,16,8).scale(.112,.009,.088),0,.208,.096,0xe4b643);
 h.tube([[0,.303,-.030],[0,.286,.054],[0,.224,.119]],.012,.007,0xa66b26);h.finish();
 for(const s of [-1,1]){
  b.tube([[s*.106,y+.01,-.075],[s*.109,y+.005,.045],[s*.108,y-.08,.111],[s*.111,y-.24,.128],[s*.099,y-.31,.104]],.018,.010,0xd8d4b4);
  b.tube([[s*.116,y-.045,-.095],[s*.107,y-.12,-.116],[s*.097,y-.29,-.107]],.016,.010,0xd8d4b4);
  b.box(s*.07,y-.20,.144,.080,.072,.021,0x4a3a31);
  b.box(s*.07,y-.165,.159,.082,.018,.018,0x996344);
 }
 b.tube([[-.13,y-.255,.11],[0,y-.255,.145],[.13,y-.255,.11]],.012,.009,0xd5ceb1);
 b.box(0,y-.10,.141,.018,.12,.009,0x49382f);b.finish();
 const by=(p.hip-p.waist+10)*p.unit;
 belt.tube(Array.from({length:25},(_,i)=>{const a=i*Math.PI/12;return [.16*Math.sin(a),by,.11*Math.cos(a)];}),.02,.017,0x5a4030);
 belt.box(0,by,.129,.057,.034,.014,0x98968d);
 belt.box(-.158,by-.07,.04,.085,.14,.09,0x503c2a);
 belt.box(.157,by-.04,.055,.075,.10,.075,0x795839);
 belt.finish();
 for(const l of r.limbs){const knee=modelPart(l.knee,mats);knee.ball(0,-.012,.075,.057,.069,.017,0x484a49);knee.finish();}
}
