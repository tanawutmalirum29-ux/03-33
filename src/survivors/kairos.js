import * as T from "three";
import {modelPart,pivot} from "./geometry.js";
import {jacket,cuffs} from "./jackets.js";

// The timepiece is physically attached to the chest, not a floating
// particle or extra collider. Shared rig joints continue to drive hands,
// knees, vaults and paired rescues. All small pieces are batched with the coat.
export function kairosGear(r,mats){
  const midnight=0x152a38,teal=0x395863,brass=0xb7965d,cream=0xc3bba6,leather=0x40382e;
  const {b,at,panel,pair}=jacket(r,mats);
  // High collar, layered waistcoat, tapered lapel and double seam.
  panel([[179,-15,15],[186,-20,20],[207,-24,24],[240,-21,21],[280,-17,17],[316,-14,14],[337,-3,3]],0x29313b,3,1,8);
  // Narrow crossed shirt neck instead of a flat cream strip.
  pair([[184,1,11],[191,1,13],[201,2,7],[208,1,2]],cream,5,1,5);
  panel([[209,-18,18],[239,-20,20],[279,-17,17],[315,-14,14],[339,-4,4]],midnight,4,1,6);
  pair([[179,20,27],[186,19,35],[205,23,42],[218,18,38],[241,13,28],[266,5,17],[291,1,5]],teal,5,1,8);
  for(const side of [-1,1]){
    const trace=[[24,182],[23,205],[18,218],[13,241],[5,267],[1,291]];
    b.tube(trace.map(([x,y])=>at(side*x,y,6)),.0022,.0014,midnight);
    b.tube([[19,307],[32,309],[49,315]].map(([x,y])=>at(side*x,y,4)),.0045,.0037,midnight);
    for(const y of [253,274,295,314])
      b.ball(...at(side*11,y,5),.0061,.0061,.0047,brass);
    // Subtle parallel seams at the spine and split vent at the lower hem.
    b.tube([[34,196],[38,231],[31,269],[25,317],[33,365],[38,394]].map(([x,y])=>at(side*x,y,2,-1)),.002,.0016,midnight);
  }
  panel([[355,-4,4],[374,-5,5],[399,-7,7]],0x172c3b,3,-1,4);
  const [cx,cy,cz]=at(-23,267,7);
  const clock=pivot(r.spine,"temporal-pocket-watch",cx,cy,cz,T.Group);
  const dial=modelPart(clock,mats);
  // Mount, fluted rim, face with blue glass, hands and miniature indices.
  dial.ball(0,0,.002,.032,.034,.009,leather);
  dial.part(new T.CylinderGeometry(.030,.030,.012,24).rotateX(Math.PI/2),0,0,.008,brass);
  dial.ball(0,0,.014,.027,.027,.005,0x203b4b);
  dial.ring(0,0,.018,.0245,.0016,0xc3ad79);
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6,rad=i%3===0?.020:.021;
    dial.box(Math.sin(angle)*rad,Math.cos(angle)*rad,.019,.0026,i%3===0?.005:.003,.0014,cream,0,-angle);
  }
  dial.tube([[0,0,.020],[-.008,.010,.021],[-.011,.016,.021]],.0016,.0009,0x82d6e0,"neon");
  dial.tube([[0,0,.020],[.010,-.005,.021]],.002,.0011,brass);
  dial.ball(0,0,.021,.003,.003,.002,brass);
  dial.ring(0,.035,.010,.007,.002,brass);
  dial.finish();
  const chain=[[-24,251],[-35,263],[-40,282],[-38,294],[-28,296],[-17,292]];
  b.tube(chain.map(([x,y])=>at(x,y,7)),.0022,.0018,brass);
  for(let i=0;i<chain.length;i++){
    const pos=at(...chain[i],8);
    b.ring(...pos,.0036,.0008,brass,0,i%2?Math.PI*.4:0);
  }
  // Researcher’s field notebook in a breast pocket, low-profile.
  panel([[226,36,48],[252,34,49],[259,34,48]],leather,4,1,5);
  const book=modelPart(r.spine,mats);
  book.box(...at(40,226,7),.033,.028,.008,0x687275,.12,-.09);
  book.box(...at(40,222,9),.029,.004,.009,cream,.12,-.09);
  book.finish();
  b.finish();cuffs(r,mats,midnight,brass);
}
