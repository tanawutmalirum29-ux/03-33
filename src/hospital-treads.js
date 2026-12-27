// Discrete surfaces for rendering, footprints and ability previews. Movement
// and the camera continue to use hospitalStairHeight's continuous incline.
import {levels,ROOF,elevation,ceiling,STAIR_RUN,hospitalStairAt} from "./hospital-plan.js";

export const flightWidth=2.66,flightOffset=1.39;
const flights=new Map();
for(const floor of levels){
  if(floor===ROOF)continue;
  const height=ceiling(floor),count=Math.round(height/.34);
  const rise=height/(2*count),run=STAIR_RUN/count;
  // Centre each tread on the walking plane. The two half risers at the
  // ends keep the feet within half a step at both slab transitions.
  const top=(side,i)=>(side<0?0:height)-side*(i+.5)*rise;
  flights.set(floor,{height,count,rise,run,top});
}
export const hospitalFlight=floor=>flights.get(floor);
export function hospitalTreadHeight(p){
  const core=hospitalStairAt(p);
  if(!core)return elevation(p.floor);
  const side=p.x<core.x?-1:1,floor=p.floor-Number(side>0);
  const flight=hospitalFlight(floor);
  if(!flight)return elevation(p.floor);
  const d=(p.z-core.z)*core.dir;
  return elevation(floor)+(d>=STAIR_RUN?flight.height/2:flight.top(side,Math.floor(d/flight.run)));
}
