import {plans,levels,flights,cameras,drawers} from "./dorm-plan.js";
import {dormScope,dormProfiles,shortDorm} from "./map-scope.js";

export const dormLevelsFor=d=>d?.profileId?dormScope(d).floors:levels;
const inside=(r,p)=>r.floor===p.floor&&Math.abs(r.x-p.x)<r.w/2&&Math.abs(r.z-p.z)<r.d/2;
function makePlan(profile,floor){
 const source=plans[floor],closed=source.rooms.filter(r=>profile.closed.includes(r.id));
 const valid=q=>!closed.some(r=>inside(r,q))&&!profile.closed.includes(q.number);
 const locks=source.doors.filter(d=>profile.closed.includes(d.number)).map(d=>({...d,kind:"wall",lockedRoom:d.number}));
 // The broken partition is a second entrance to 304 from 305.
 if(floor===3&&profile.closed.includes(304))locks.push({x:-13.95,z:4,w:1.32,d:.16,floor,kind:"wall",lockedRoom:304});
 // A and B descend from the upper landing. Only the upward entrance closes.
 if(floor===profile.floors.at(-1))for(const s of flights.filter(q=>q.id!=="C"))
  locks.push({x:s.x,z:s.z-.05,w:s.w,d:.12,floor,kind:"wall",closedFlight:s.id});
 return {...source,closed,locks,rooms:source.rooms.filter(r=>!profile.closed.includes(r.id)),
  doors:source.doors.filter(valid),drawers:source.drawers.filter(valid),hides:source.hides.filter(valid),
  props:source.props.filter(valid),walls:[...source.walls,...locks]};
}
const variants=new Map();
for(const p of [dormProfiles.compact,dormProfiles.standard]){
 const floors=Object.fromEntries(p.floors.map(f=>[f,makePlan(p,f)]));
 variants.set(p,{floors,cameras:cameras.filter(c=>p.floors.includes(c.floor)),drawers:drawers.filter(q=>floors[q.floor]?.drawers.includes(q))});
}
export const dormPlan=(d,f)=>shortDorm(d)?variants.get(dormScope(d)).floors[f]??null:plans[f];
export const dormDrawersFor=d=>shortDorm(d)?variants.get(dormScope(d)).drawers:drawers;
export const dormFeedsFor=d=>shortDorm(d)?variants.get(dormScope(d)).cameras:cameras;
export function dormAllowed(d,p){
 if(!p)return false;
 if(!shortDorm(d))return true;
 const plan=dormPlan(d,p.floor);
 return !!plan&&!plan.closed.some(r=>inside(r,p))&&!(p.x>=23&&p.floor>1);
}
