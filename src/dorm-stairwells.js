import * as T from "three";
import { fireGates, flights, run, storey } from "./dorm-plan.js";

const iron=0x435251, dark=0x263332, silver=0x9aa69c, yellow=0xdca454;
const pitch=Math.atan2(storey,run),length=Math.hypot(run,storey);
const steps=22, rise=storey/steps, going=run/steps;

// Centre each tread on the player's continuous ramp. The two half-treads
// meet the landings exactly and the feet stay within half a riser of it.
const treads=Array.from({length:steps+1},(_,i)=>({
  start:Math.max(0,(i-.5)*going),end:Math.min(run,(i+.5)*going),height:i*rise
}));

function flight(s,box,accent){
  const {x,z,w}=s,metal=s.id==="C";
  const slope=(dx,y,width,h,tint)=>box(x+dx,y+storey/2,z-run/2,width,h,length,"plain",tint,0,0,pitch);
  // Continuous sloping soffit. The edge channels carry the steps and
  // balusters, including the first and final spans between landing posts.
  slope(0,-.19,w-.13,.17,metal?dark:0x827f73);
  for(const [i,{start,end,height}] of treads.entries()){
    const depth=end-start;
    box(x,height-rise/2,z-(start+end)/2,w-.14,rise,depth,"tread",metal?0x667273:0xa6a598);
    if(i===0)continue;
    box(x,height-.018,z-start-.029,w-.15,.04,.074,"plain",dark);
    box(x,height-.01,z-start-.009,w-.17,.028,.037,"plain",i===1||i===steps?yellow:metal?0xc5914a:0xbbab7e);
  }
  for(const k of [-1,1]){
    const edge=k*(w/2-.035);
    slope(edge,-.071,.105,.352,metal?accent:iron);
    slope(edge,.093,.109,.026,metal?iron:silver);
    slope(edge,.545,.033,.04,iron);
    slope(edge,1.027,.066,.064,accent);
    slope(edge,1.075,.078,.042,metal?yellow:0xc3a57c);
    for(let i=2;i<steps;i+=2){
      const px=x+edge,pz=z-going*i,y=i*rise;
      box(px,y+.555,pz,.044,.988,.047,"plain",iron);
      if(i%6===0){
        box(px,y+.173,pz,.083,.145,.104,"plain",accent);
        box(px,y+.18,pz,.087,.048,.108,"neon",0xcd7633);
      }
    }
  }
}

function landing(s,floor,up,box,plate,accent,top){
  const {x,w}=s,z=s.z-(up?0:run),dir=up?1:-1;
  const dead=up?floor===top:floor===1;
  for(const k of [-1,1]){
    const px=x+k*w/2;
    box(px,.55,z,.133,1.1,.147,"plain",iron);
    box(px,.062,z,.178,.124,.184,"plain",dark);
    box(px,1.095,z,.155,.062,.177,"plain",silver);
    if(dead)continue;
    box(px,.85,z,.149,.22,.163,"plain",dark);
    box(px,.859,z,.153,.071,.17,"neon",0xe29b48);
    // Posts sit inside the existing 12 cm banister strip, clear of both
    // the landing and the return path around the side of the shaft.
    box(px,2.22,z,.089,2.26,.095,"plain",accent);
    box(px,1.31,z,.109,.27,.112,"plain",iron);
  }
  if(dead){
    // The end barrier is a rail in the physical plan, never a locked gate.
    for(const y of [.14,.45,.76,1.065])box(x,y,z,w,.062,.068,"plain",y>1?silver:iron);
    for(const k of [-1,0,1])box(x+k*w*.25,.54,z,.04,1.06,.04,"plain",iron);
    box(x,.602,z+dir*.045,w*.64,.36,.052,"plain",accent);
    for(const k of [-1,1])box(x+k*w*.286,.602,z+dir*.076,.052,.289,.017,"plain",yellow);
    plate("ชั้น "+floor,x,.602,z+dir*.075,.84,up?0:Math.PI,true);
    return;
  }
  // The sign is mounted above the third-person lens, below the ceiling.
  // Each faces its approach and gives the destination, not the current floor.
  box(x,3.342,z,w+.157,.183,.16,"plain",accent);
  box(x,3.331,z+dir*.061,1.045,.344,.093,"plain",dark);
  plate(s.id+(up?"  ขึ้น ":"  ลง ")+(floor+dir),x,3.331,z+dir*.111,.913,up?0:Math.PI,true);
  for(const k of [-1,1])box(x+k*.49,3.331,z+dir*.111,.027,.302,.012,"plain",yellow);
  box(x,.004,z+dir*.138,w-.15,.008,.228,"plain",iron);
  for(const v of [.062,.21])box(x,.01,z+dir*v,w-.173,.008,.024,"plain",yellow);
}

export function dormStairwells(floor,{box},plate,top=4){
  for(const s of flights){
    const accent=s.id==="C"?0x964738:s.id==="A"?0x366660:0x425e71;
    if(top<4&&s.id==="C")continue;
    if(floor<top)flight(s,box,accent);
    // Level guards run along the slab edges. They meet the end posts
    // without the old extra pair of posts protruding into each landing.
    for(const k of [-1,1]){
      const x=s.x+k*s.w/2;
      for(const y of [.13,.56,1.06])box(x,y,s.z-run/2,.073,.062,run,"plain",y>1?silver:iron);
      for(let i=1;i<7;i++)box(x,.54,s.z-i*run/7,.048,1.08,.048,"plain",iron);
    }
    for(const up of [true,false])landing(s,floor,up,box,plate,accent,top);
  }
}

// Both leaves, the latch and its sign disappear together on the existing
// fireKey event. The permanent jambs and landing rails remain in the shell.
export function fireEscapeLocks(floor,parent,build,print){
  const root=new T.Group(),b=build(root);
  parent.add(root);
  for(const g of fireGates[floor]){
    const {x,z,w,d,up}=g,dir=up?1:-1;
    const put=(u,y,v,width,h,depth,tint)=>b.box(x+u,y,z+v*dir,width,h,depth,"plain",tint);
    for(const k of [-1,1]){
      put(k*w/4,1.14,0,w/2,2.28,d,0x703930);
      put(k*w/4,1.39,.065,w/2-.15,1.49,.025,0x8d4a3a);
      for(const y of [.25,1.15,2.07])put(k*(w/2-.092),y,.074,.079,.153,.07,iron);
      for(let j=0;j<5;j++)put(k*w/4,.212+j*.065,.083,w/2-.205,.038,.046,dark);
    }
    put(0,1.14,.071,.053,2.28,.023,dark);
    put(0,1.07,.121,w-.24,.094,.073,iron);
    put(0,1.07,.162,.32,.172,.044,dark);
    put(0,1.052,.189,.167,.147,.032,yellow);
    put(0,1.052,.209,.034,.072,.014,dark);
    put(0,1.68,.097,.834,.33,.039,iron);
    print(b,"บันได C",x,1.68,z+dir*.121,.77,up?0:Math.PI);
  }
  b.finish();
  return root;
}
