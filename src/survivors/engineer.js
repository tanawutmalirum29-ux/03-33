// Systems engineer: original workwear, safety hat and a diagnostic wrist
// console. Geometry is batched once and follows the existing articulated
// rig; the console isn't a gameplay item and never enters inventory.
import * as T from "three";
import {modelPart,pivot} from "./geometry.js";
import {reachFromChest} from "./reach.js";

const teal=0x286862, slate=0x263c3c, seam=0x577f77, steel=0x8b9a97;
const highvis=0xd1b742, reflector=0xd1d4b9, cream=0xd5d4bd;
const sides=[-1,1];
export function engineerGear(r,mats){
 const {p,spine,pelvis,head}=r,k=p.unit;
 // Cream safety helmet with a teal centre stripe, slim rim and cheek clips.
 // A shallow separate visor allows the sculpted face to remain readable.
 const h=modelPart(head,mats);
 h.part(new T.SphereGeometry(1,24,12,0,Math.PI*2,0,Math.PI/2).scale(.119,.094,.128),0,.210,-.015,cream);
 h.part(new T.CylinderGeometry(1,1,.014,24).scale(.125,1,.135),0,.211,-.015,0xbcbda9);
 h.part(new T.SphereGeometry(1,18,9).scale(.095,.010,.075),0,.209,.092,cream);
 h.tube([[0,.299,-.027],[0,.294,.030],[0,.274,.075],[0,.242,.101],[0,.217,.111]],.010,.007,teal);
 for(const s of sides){
  h.box(s*.103,.215,.011,.026,.030,.024,slate,0,s*.10);
  h.tube([[s*.098,.203,.022],[s*.102,.155,.010],[s*.085,.120,-.023]],.004,.003,slate);
  h.box(s*.083,.229,.079,.026,.011,.011,highvis,0,s*.11);
 }
 h.box(0,.232,.113,.052,.026,.007,slate);h.box(0,.232,.118,.025,.009,.003,teal);
 h.finish();
 // Reflective suspenders form recognisable shoulder-to-waist lanes.
 // Front seams, zip, pockets and a small equipment ID badge sit on cloth.
 const b=modelPart(spine,mats),y=(p.waist-p.shoulder)*k;
 for(const s of sides){
  b.tube([[s*.100,y+.007,-.069],[s*.097,y+.025,.005],[s*.096,y-.018,.070],[s*.099,y-.090,.108],[s*.103,y-.184,.110],[s*.093,y-.298,.099]],.018,.012,highvis);
  b.tube([[s*.100,y-.032,.083],[s*.101,y-.094,.128],[s*.108,y-.185,.126],[s*.095,y-.279,.113]],.0055,.004,reflector);
  b.tube([[s*.10,y+.013,-.071],[s*.093,y-.08,-.100],[s*.088,y-.191,-.114],[s*.095,y-.298,-.103]],.014,.011,highvis);
  b.tube([[s*.028,y+.080,.071],[s*.069,y+.047,.084],[s*.020,y-.035,.102]],.008,.004,slate);
  b.box(s*.051,y-.163,.121,.067,.064,.016,0x214c49);
  b.box(s*.051,y-.131,.129,.074,.016,.015,seam);
  b.tube([[s*.020,y-.14,.135],[s*.020,y-.189,.133],[s*.081,y-.189,.130]],.0018,.0018,steel);
 }
 b.tube([[0,y+.060,.085],[0,y-.080,.123],[0,y-.185,.124],[0,y-.293,.093]],.0034,.0027,slate);
 b.box(0,y-.095,.131,.009,.021,.011,steel);
 b.box(-.055,y-.122,.144,.043,.026,.007,cream);b.box(-.055,y-.122,.149,.030,.006,.003,teal);
 b.tube([[-.087,y-.24,-.110],[0,y-.252,-.118],[.087,y-.24,-.110]],.011,.011,reflector);
 b.finish();
 // Wide graphite utility belt with padded hip cases and cable retainer.
 const belt=modelPart(pelvis,mats),by=(p.hip-p.waist+10)*k;
 belt.tube(Array.from({length:21},(_,i)=>{const a=i*Math.PI*.1;return [.152*Math.sin(a),by,.107*Math.cos(a)];}),.017,.017,slate);
 belt.box(0,by,.128,.055,.035,.016,steel);belt.box(0,by,.137,.030,.018,.008,slate);
 belt.ball(-.155,by-.065,.008,.054,.084,.054,0x223d3b);
 belt.box(-.155,by-.023,.037,.095,.018,.061,highvis);
 belt.box(.134,by-.058,.069,.061,.096,.063,slate,0,-.08);
 belt.box(.133,by-.02,.105,.059,.018,.009,reflector,0,-.08);
 belt.ring(-.104,by-.083,-.092,.029,.004,steel,0,0,Math.PI/2);
 belt.tube([[-.132,by-.056,-.095],[-.095,by-.103,-.101],[-.066,by-.056,-.091]],.007,.006,0x3b5553);
 belt.finish();
 for(const l of r.limbs){
  // Wear stripes are bone-local and stay attached when sprinting/crawling.
  const cuff=modelPart(l.elbow,mats);
  for(const at of [-.131,-.158]){
   cuff.tube(Array.from({length:17},(_,i)=>{const a=i*Math.PI/8;return [.034*Math.sin(a),at,.035*Math.cos(a)];}),.006,.006,reflector);
  }
  cuff.finish();
  const pocket=modelPart(l.thigh,mats),side=l.side;
  pocket.box(side*.080,-.184,-.008,.020,.098,.081,slate);
  pocket.box(side*.089,-.151,-.008,.013,.018,.085,seam);
  pocket.finish();
  const pad=modelPart(l.knee,mats);
  pad.ball(0,-.014,.071,.050,.063,.014,slate);
  pad.tube([[-.027,.009,.085],[0,-.012,.087],[.027,.009,.085]],.0021,.0021,seam);
  pad.finish();
 }
 // Console on the dorsum of the left wrist. Both hands remain usable
 // for pickups/tree rig/quest animations. Beacon lights during link cue.
 const wrist=r.limbs[1].wrist;
 const reader=r.engineerReader=pivot(wrist,"engineer-diagnostic-reader",0,.019,-.042,T.Group);
 const c=modelPart(reader,mats);
 c.box(0,0,.001,.064,.081,.023,0x293c3a);
 c.box(0,0,-.013,.056,.066,.007,steel);
 c.box(0,.001,-.017,.047,.054,.005,0x142d31);
 c.box(-.015,-.025,-.020,.010,.009,.003,highvis);
 c.box(.015,-.025,-.020,.010,.009,.003,0x729087);
 c.tube([[-.019,.007,-.020],[-.008,.007,-.020],[-.001,.018,-.020],[.006,-.003,-.020],[.014,.008,-.020],[.020,.008,-.020]],.0019,.0019,0x75b5af);
 c.finish();
 const light=r.engineerLinkGlow=pivot(reader,"engineer-link-led",0,.022,-.021,T.Group);
 const led=modelPart(light,mats);led.box(0,0,0,.038,.006,.003,0x71ecd0,0,0,0,"neon");led.finish();light.visible=false;
}

const {smoothstep,clamp}=T.MathUtils;
export function poseTaskLink(r,m,state){
 const w=r.job==="engineer"?clamp(m.taskLink||0,0,1):0;
 if(r.engineerLinkGlow)r.engineerLinkGlow.visible=w>.15&&!state.downed&&!state.hidden&&!state.questPose&&!state.firstAidPose;
 if(w<.001||state.downed||state.hidden||state.questPose||state.firstAidPose||state.shelter)return;
 // Lift the reader to the chest, turn the display upward and bring the
 // opposite hand over it; authored chest-space IK retains bone lengths.
 const press=smoothstep(m.progress??.5,.24,.48)*(1-smoothstep(m.progress??.5,.60,.80));
 r.head.rotation.x+=.19*w;r.head.rotation.z+=.038*w;
 reachFromChest(r,r.limbs[1],.095,-.155,.294,[-.96,.04,.28],[.08,-1,.08],w,.17);
 reachFromChest(r,r.limbs[0],-.042+.043*press,-.035-.035*press,.275,[.91,-.40,.10],[.14,-.23,1],w,.13);
}

// Any affected survivor can recoil from a synced shock cue. This is a
// presentation overlay only: gait, translation, hitboxes and rules stay
// untouched. Actual treatment/downed/quest poses always retain priority.
export function poseTaskLinkShock(r,m,state,t){
 const w=clamp(m.taskLinkShock||0,0,1);
 if(w<.001||state.downed||state.hidden||state.questPose||state.firstAidPose||state.shelter||state.boardingDuck)return;
 const shake=Math.sin(t*31.4),pulse=.5+.5*Math.sin(t*23.7);
 r.spine.rotation.x-=.10*w;r.spine.rotation.z+=.075*w*shake;r.head.rotation.x-=.10*w;
 r.head.rotation.z+=.10*w*shake;
 for(const l of r.limbs){
  const s=l.side;
  reachFromChest(r,l,s*(.23+.028*pulse),-.155+.007*shake,.25,[s*.6,.25,-.79],[-s*.32,.3,1],w*.77,.56);
  l.wrist.rotation.z+=s*w*.09*shake;
 }
}
