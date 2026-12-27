// Dorm wayfinding. These are surface finishes on the actual openings in
// dorm-scope. No additional collision, mission markers or per-frame work.
import {portalHead} from "./dorm-plan.js";
const steel=0x364345,cream=0xd9d3ab,half=Math.PI/2;
const wingPaint=wing=>wing==="A"?0x359b90:0xcf893e;

export function passageDetails(plan,{box},plate){
 for(const {x,z,width,wing,floor} of plan.portals){
  const color=wingPaint(wing),side=Math.sign(x);
  box(x,(3.53+portalHead)/2,z,.16,3.53-portalHead,width,"wall",floor===3?0x84706a:0xb6b9a8);
  for(const k of [-1,1]){
   const edge=z+k*(width/2+.054);
   box(x,portalHead/2,edge,.204,portalHead,.108,"plain",steel);
   box(x,1.58,edge,.214,.92,.083,"plain",color);
   for(const y of [.27,.44,1.99])box(x,y,edge,.219,.06,.086,"plain",cream);
   const fromOuter=side===k;
   const text=floor===1?(fromOuter?(wing==="A"?"ห้องช่าง":"ครัว"):"ทางอ้อม "+wing):
    fromOuter?"ฝั่งลานกลาง":"ทางเชื่อม "+wing;
   box(x+k*.094,2.68,z,.046,.444,1.48,"plain",steel);
   plate(text,x+k*.12,2.68,z,1.36,k*half,true);
  }
  box(x,portalHead,z,.225,.065,width+.22,"plain",color);
  box(x,2.36,z,.19,.078,.58,"plain",steel);
  box(x,2.36,z,.206,.038,.48,"neon",0x659987);
  box(x,.007,z,.33,.014,width,"plain",steel);
  for(const k of [-1,1])box(x+k*.114,.016,z,.036,.007,width-.12,"plain",cream);
 }
 for(const {x,z,w,d,wing,floor} of plan.shortcuts){
  const color=wingPaint(wing);
  for(const k of [-1,1]){
   // Painted edges with a pair of chevrons pointing out of the passage.
   box(x,.004,z+k*(d/2-.21),w-.06,.008,.071,"plain",color);
   for(const dir of [-1,1]){
    const end=x+dir*(w/2-.53);
    box(end,.007,z+k*.1,.30,.009,.058,"plain",cream,k*dir*.72);
   }
   if(floor===1)continue;
   const face=z+k*(d/2-.089);
   box(x,1.28,face,w,.19,.024,"plain",color);
   box(x,1.14,face,w,.028,.022,"plain",cream);
   box(x,3.16,face-k*.063,w,.087,.097,"plain",steel);
   for(const u of [-1.9,0,1.9])box(x+u,3.16,face-k*.054,.083,.16,.15,"plain",0x99846b);
  }
  if(floor>1){
   box(x,3.445,z,1.58,.145,.39,"plain",steel);
   box(x,3.36,z,1.41,.039,.25,"neon",0xb28e55);
   for(const u of [-.61,-.33,0,.33,.61])box(x+u,3.33,z,.023,.028,.32,"plain",steel);
  }
 }
}

// Cap only the last usable storey. The open courtyard still sees the sky.
export function dormCeiling({box}){
 for(const k of [-1,1]){
  box(k*14.5,3.65,0,17,.28,32,"plaster",0x9ea29a);
  box(0,3.65,k*12,12,.28,8,"plaster",0x9ea29a);
 }
}

// Distinguish a permanent closure from a working, latchable bedroom door.
export function shutter(w,{box},plate){
 const {x,z,d,w:width}=w;
 box(x,1.76,z,width,3.52,d,"plain",steel);
 const alongZ=width<d,span=alongZ?d:width,thickness=alongZ?width:d;
 const put=(u,y,v,a,h,b,color)=>alongZ?box(x+v,y,z+u,b,h,a,"plain",color):box(x+u,y,z+v,a,h,b,"plain",color);
 const sign=w.closedFlight?"ปิดบันได "+w.closedFlight:"ปิดซ่อม";
 for(const k of [-1,1]){
  const v=k*(thickness/2+.014);
  for(const y of [.2,.54,.88,1.22,1.56,1.90,2.24,2.58,2.92,3.26])
    put(0,y,v,span,.039,.028,0x596466);
  for(const y of [.93,1.09])put(0,y,v+k*.015,span,.077,.035,0xbb813e);
  if(span>4)continue;
  put(0,1.69,v+k*.021,1.07,.40,.052,0xb77e3a);
  const front=v+k*.051;
  plate(sign,alongZ?x+front:x,1.69,alongZ?z:z+front,.96,alongZ?k*half:k>0?0:Math.PI);
 }
}
