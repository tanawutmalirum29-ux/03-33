import * as T from "three";
import { bedroomDoorFit, bedroomHead as head } from "./dorm-plan.js";

const half=Math.PI/2;
const iron=0x45504d,bronze=0x986b43,brass=0xcda567,shadow=0x292625;
const foot=.012;

// The casing is fixed to the wall. Only the stop on the corridor face
// laps the opening, so the room side is clear throughout the swing.
export function bedroomFrame(d,{box},art){
  const {x,z,side,floor}=d;
  const {pin,arm}=bedroomDoorFit(d);
  const frame=floor===3?0x765040:0x966d4d;
  const put=(u,y,v,w,h,l,mat,tint)=>box(x+side*u,y,z+v,w,h,l,mat,tint);
  put(0,(3.53+head)/2,0,.16,3.53-head,d.d,"wall",floor===3?0x89736c:0xecebdc);
  for(const k of [-1,1]){
    const edge=k*d.d/2;
    put(0,head/2,edge+k*.042,.216,head,.084,"wood",frame);
    put(-.111,head/2,edge+k*.053,.017,head,.036,"wood",frame);
    put(-.083,head/2,edge-k*.01,.046,head,.04,"plain",shadow);
    put(-.084,head/2,edge-k*.006,.048,head,.024,"wood",frame);
    put(0,.11,edge+k*.042,.244,.22,.095,"plain",iron);
  }
  put(0,head+.054,0,.229,.108,d.d+.185,"wood",frame);
  put(-.119,head+.083,0,.024,.035,d.d+.207,"wood",frame);
  put(-.083,head-.012,0,.046,.032,d.d-.025,"plain",shadow);
  put(0,foot/2,0,.218,foot,d.d,"plain",iron);
  put(-.087,foot,0,.031,.004,d.d,"plain",bronze);
  for(const y of [.27,1.17,2.08]){
    put(.109,y,-d.d/2-.038,.016,.14,.07,"plain",bronze);
    put(.089,y,-arm-.021,.056,.122,.048,"plain",iron);
    art.part(new T.CylinderGeometry(.019,.019,.17,8),x+side*pin,y,z-arm,"plain",brass);
  }
  put(0,1.04,d.d/2-.002,.091,.167,.005,"plain",bronze);
  put(0,1.057,d.d/2-.005,.041,.052,.004,"plain",shadow);
}

// Geometry is built in a closed, leaf-centred coordinate system. Pivot
// and contact dimensions are shared with the collision model in dorm-path.
export function bedroomDoor(d,parent,build){
  const {pin,arm,span}=bedroomDoorFit(d);
  const hinge=new T.Group(),leaf=new T.Group();
  hinge.position.set(d.x+d.side*pin,0,d.z-arm);
  leaf.position.set(-d.side*pin,0,arm);
  parent.add(hinge);hinge.add(leaf);
  const {box,part,finish}=build(leaf);
  const burnt=d.floor===3,red=d.number===312;
  const tone=red?0x933e2a:burnt?0x724f40:0x906e51;
  const lining=red?0x6c3327:burnt?0x513e37:0x674e3c;
  const halfDepth=d.w/2,latch=span/2-.125;
  const disc=(x,y,z,r,h,col)=>part(new T.CylinderGeometry(r,r,h,12),x,y,z,"plain",col,0,half);
  box(0,(head+foot)/2,0,d.w,head-foot,span,"wood",tone);
  // Raised timber panels, with a dark rebate visible from either side.
  for(const [y,h] of [[.56,.61],[1.62,.99]]){
    box(0,y,0,d.w+.006,h,span-.35,"plain",lining);
    box(0,y,0,d.w+.022,h-.056,span-.406,"wood",tone);
    box(0,y,0,d.w+.029,h-.106,span-.456,"wood",burnt?0x846050:0x9b7959);
  }
  box(0,.118,0,d.w+.008,.15,span-.076,"plain",iron);
  box(0,.178,0,d.w+.013,.009,span-.108,"plain",bronze);
  disc(0,1.57,0,.037,d.w+.05,bronze);
  disc(0,1.57,0,.018,d.w+.056,shadow);
  box(0,1.034,latch,d.w+.023,.255,.09,"plain",shadow);
  box(0,1.034,latch,d.w+.028,.235,.078,"plain",bronze);
  disc(0,1.075,latch,.04,d.w+.083,brass);
  disc(0,.967,latch,.026,d.w+.041,brass);
  box(0,.966,latch,d.w+.045,.028,.007,"plain",shadow);
  for(const k of [-1,1]){
    box(k*(halfDepth+.052),1.075,latch,.09,.041,.043,"plain",bronze);
    box(k*(halfDepth+.097),1.075,latch-.071,.033,.038,.178,"plain",brass);
    box(k*(halfDepth+.088),1.075,latch-.157,.044,.038,.028,"plain",bronze);
  }
  box(0,1.057,span/2+.001,.065,.148,.004,"plain",bronze);
  box(0,1.057,span/2+.004,.03,.041,.006,"plain",brass);
  finish();
  return {d,hinge,progress:null,last:null};
}

// No interpolation on first sight, camera cuts, or a paused/reduced-motion
// view. Only a public open/closed state drives this short visual transition.
export function poseBedroomDoor(row,closed,time,instant){
  const goal=closed?0:1;
  const dt=time-row.last;
  if(instant||row.last===null||dt<0||dt>.25)row.progress=goal;
  else row.progress+=Math.sign(goal-row.progress)*Math.min(Math.abs(goal-row.progress),dt/.18);
  row.last=time;
  const t=row.progress;
  row.hinge.rotation.y=row.d.side*half*t*t*(3-2*t);
}
