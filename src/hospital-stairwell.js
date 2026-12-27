import * as T from "three";
import {B,levels as allLevels,cores,levelCode,elevation,ceiling,STAIR_RUN,STAIR_DEPTH} from "./hospital-plan.js";
import {hospitalFlight,flightOffset,flightWidth} from "./hospital-treads.js";

const sides=[-1,1],iron=0x253738,steel=0x829592,concrete=0xc2c2af,grip=0xbda877;
const colors=[0xd29948,0x479b8d,0x5986a3,0xb56843];
const back=STAIR_DEPTH-.09;

// One shared tower for all four cores. Build the flights independently of
// the active room floor so the underside and the next landing never pop out.
export function createHospitalStairs(scene,build,levels=allLevels){
  const root=new T.Group(),tower=new T.Group(),b=build(tower);
  buildHospitalTower(b,levels);b.finish();
  for(const {x,z,dir,id} of cores){
    const copy=tower.clone();copy.name="hospital-stairs-"+id;
    copy.position.set(x,0,z);copy.scale.z=dir;root.add(copy);
  }
  scene.add(root);
  return root;
}

export function buildHospitalTower({box,part},levels=allLevels){
  const topFloor=levels.at(-1);
  const depth=STAIR_DEPTH,run=STAIR_RUN;
  const base=elevation(B),top=elevation(topFloor)+ceiling(topFloor);
  const trim=(x,y,z,w,h,d,color,pitch=0)=>box(x,y,z,w,h,d,"plain",color,0,0,pitch);
  // Full structural spine, aligned to the host's sight and collision wall.
  for(const s of sides)box(s*2.8,(top+base)/2,depth/2,.17,top-base,depth,"wall");
  box(0,(top+base)/2,depth,5.74,top-base,.18,"wall");
  box(0,(top+base)/2,run/2,.13,top-base,run,"wall");
  box(0,top,depth/2,5.85,.16,depth+.32,"hospitalConcrete");
  for(const floor of levels){
    const y=elevation(floor),h=ceiling(floor),tint=colors[floor-B];
    // Keep the head clear for the tallest playable hunter. The plaques
    // are on the face of this beam and cannot overlap a separate header.
    box(0,y+(h+2.44)/2,0,5.74,h-2.44,.18,"hospitalConcrete",steel);
    trim(0,y+2.7,-.097,5.7,.52,.055,iron);
    trim(0,y+2.465,-.128,5.68,.037,.023,tint);
    for(const u of [-2.78,0,2.78]){
      trim(u,y+1.22,0,.148,2.44,.206,iron);
      trim(u,y+1.36,-.111,.093,2.12,.025,tint);
      for(const v of [.24,.36,.48])trim(u,y+v,-.117,.119,.048,.028,grip);
    }
    if(floor===B||floor===topFloor){
      const u=floor===B?1.39:-1.39;
      box(u,y+1.22,.1,2.66,2.44,.19,"wall");
      trim(u,y+.13,-.005,2.66,.26,.045,iron);
      trim(u,y+.94,-.012,2.66,.104,.052,tint);
      // Recessed ventilation louvres on the blind return.
      trim(u,y+1.69,-.021,1.12,.65,.06,iron);
      for(let i=0;i<7;i++)trim(u,y+1.444+i*.08,-.053,1.02,.038,.056,steel,-.34);
    }
    for(const s of sides){
      if(!levels.includes(floor-s))continue;
      trim(s*flightOffset,y-.13,-.043,flightWidth,.26,.094,iron);
      trim(s*flightOffset,y+.006,-.099,2.56,.012,.153,steel);
      for(const edge of [-1,1])trim(s*flightOffset+edge*1.03,y+.014,-.103,.365,.006,.126,grip);
    }
    if(floor===topFloor)continue;
    const {rise,run:step,count,top:tread}=hospitalFlight(floor);
    const mid=y+h/2;
    box(0,mid-.124,(depth+run)/2,5.6,.248,depth-run,"hospitalConcrete",concrete);
    trim(0,mid+.006,run+.106,5.28,.012,.074,grip);
    trim(0,mid+.13,back-.032,5.45,.26,.066,iron);
    trim(0,mid+.89,back-.03,5.46,.106,.069,tint);
    // Weatherproof bulkhead on the back wall of each half landing.
    trim(0,mid+2.04,back-.045,1.29,.235,.113,iron);
    trim(0,mid+2.04,back-.105,1.19,.18,.044,steel);
    box(0,mid+2.04,back-.134,1.08,.126,.033,"neon",0xabc7b8);
    for(const s of sides)trim(s*.455,mid+2.04,back-.153,.024,.179,.03,iron);
    for(const s of sides){
      const x=s*flightOffset,start=s<0?y:y+h,delta=mid-start;
      const pitch=-Math.atan2(delta,run),span=Math.hypot(run,delta);
      // Shear the soffit so both ends are vertical and meet the landing
      // exactly. Each riser reaches the slab below it, including the return.
      const slab=new T.BoxGeometry(flightWidth,.16,run);
      slab.applyMatrix4(new T.Matrix4().set(1,0,0,0, 0,1,delta/run,0, 0,0,1,0, 0,0,0,1));
      part(slab,x,(start+mid)/2-rise/2-.08,run/2,"hospitalConcrete",concrete);
      for(let i=0;i<count;i++){
        const at=(i+.5)*step,level=y+tread(s,i);
        box(x,level-rise/2,at,flightWidth,rise,step,"hospitalConcrete",i%3?concrete:0xb0b6aa);
        // The leading edge is reversed on the descending flight.
        trim(x,level+.003,at+s*(step/2-.041),2.52,.006,.065,i%4?grip:0xdab778);
      }
      // Straight rails parallel to the walking plane with wall brackets,
      // closed ends and a continuous outer rail around the turn.
      for(const [u,wall] of [[s*.172,s*.065],[s*2.606,s*2.715]]){
        const center=(start+mid)/2;
        trim(wall+Math.sign(u-wall)*.012,center+.19,run/2,.031,.145,span,tint,pitch);
        trim(u,center+.94,run/2,.064,.064,span+.034,0xc3cbbf,pitch);
        for(const at of [.08,1.39,2.66,run-.08]){
          const y=start+.94+delta*at/run;
          trim((u+wall)/2,y-.08,at,.139,.045,.043,iron);
          trim(u,y-.044,at,.043,.105,.043,steel);
        }
        for(const d of [0,run]){
          const height=d?mid:start;
          trim((u+wall)/2,height+.94,d,.129,.07,.07,steel);
        }
      }
      trim(s*2.606,mid+.94,(run+back)/2,.064,.064,back-run,0xc3cbbf);
      trim(s*2.659,mid+.94,back-.06,.141,.063,.062,steel);
      trim(s*2.68,mid+.13,(run+back)/2,.08,.26,back-run,iron);
    }
  }
}

export function hospitalStairSigns(floor,plate,levels=allLevels){
  const topFloor=levels.at(-1);
  for(const {x,z,dir,id} of cores){
    const angle=dir>0?Math.PI:0;
    plate(id,x,2.715,z-dir*.134,.39,.372,angle,"#3c4844","#e6d7ad");
    for(const s of sides){
      const to=floor-s;
      if(levels.includes(to))plate((s<0?"▲ ขึ้น  ":"▼ ลง  ")+levelCode(to),x+s*flightOffset,2.71,z-dir*.134,
        1.48,.327,angle,s<0?"#234b43":"#354653","#ebead8");
    }
    if(floor!==topFloor)plate(id+"   ·   "+levelCode(floor)+"  /  "+levelCode(floor+1),
      x,ceiling(floor)/2+1.42,z+dir*(back-.012),1.42,.364,angle,"#304b48","#d8d6c1");
  }
}
