import {chaseShell} from "./chase-plan.js";
import {plans,levels,flights,cameras,drawers,run} from "./dorm-plan.js";
import {ARENA,dormScope,dormProfiles,shortDorm} from "./map-scope.js";

export const dormLevelsFor=d=>d?.profileId?dormScope(d).floors:levels;
const inside=(r,p)=>r.floor===p.floor&&Math.abs(r.x-p.x)<r.w/2&&Math.abs(r.z-p.z)<r.d/2;

// Cut a doorway in a north/south wall without touching the shared Full plan.
// Split pieces retain their thickness and material. The jambs live outside
// the clear width, and the lens uses the same lintel as other public doors.
function openWall(walls,x,z,width){
 const start=z-width/2,end=z+width/2;
 return walls.flatMap(w=>{
  const lo=w.z-w.d/2,hi=w.z+w.d/2;
  if(w.x!==x||w.kind!=="wall"||hi<=start||lo>=end)return [w];
  const parts=[];
  if(start-lo>.001)parts.push({...w,z:(lo+start)/2,d:start-lo});
  if(hi-end>.001)parts.push({...w,z:(end+hi)/2,d:hi-end});
  return parts;
 });
}

function makePlan(profile,floor){
 const arena=profile.profileId===ARENA;
 const source=plans[floor],sealed=source.rooms.filter(r=>profile.closed.includes(r.id));
 const valid=q=>!sealed.some(r=>inside(r,q))&&!profile.closed.includes(q.number);
 const locks=source.doors.filter(d=>profile.closed.includes(d.number)).map(d=>({...d,kind:"wall",lockedRoom:d.number}));
 const shortcuts=[],portals=[],closed=[];
 // Omit fixtures inside shuttered rooms and the unused external stair.
 // Keep all shared party walls and both exterior faces of the bedroom wing.
 let walls=source.walls.filter(w=>!(w.x>23&&["rail","banister"].includes(w.kind))&&
    !(["bathroom","bath-door"].includes(w.kind)&&sealed.some(r=>inside(r,w))));
 function doorway(x,z,width,wing){
  walls=openWall(walls,x,z,width);
  portals.push({x,z,width,wing,floor,axis:"z"});
 }
 if(floor===1){
  // The workshop and kitchen retain their original doors. The new side
  // doors lead to the outer corridors below the two stair landings.
  for(const [side,z,name] of [[-1,-4.35,"ห้องช่าง"],[1,1.67,"ครัว"]]){
   const wing=side<0?"A":"B",x=side*17,d=1.68;
   doorway(x,z,d,wing);
   shortcuts.push({x,z,w:2.4,d,wing,floor,name});
  }
 }
 for(const room of sealed){
  // Reclaim a strip along the north wall of a closed room. A new solid
  // partition separates the through passage from the disused interior.
  if(!arena&&![203,209,304].includes(room.id)){closed.push(room);continue;}
  const {x,w}=room,wing=x<0?"A":"B",d=1.88,z=room.z-room.d/2+d/2;
  for(const side of [-1,1])doorway(x+side*w/2,z,d,wing);
  walls.push({x,z:z+d/2,w,d:.16,floor,kind:"wall"});
  closed.push({...room,z:room.z+d/2,d:room.d-d});
  shortcuts.push({x,z,w,d,floor,wing,name:"ทางเชื่อมปีก "+wing});
 }
 // The broken partition is a second entrance to 304 from 305.
 if(floor===3&&profile.closed.includes(304))locks.push({x:-13.95,z:4,w:1.32,d:.16,floor,kind:"wall",lockedRoom:304});
 const external=flights.find(s=>s.id==="C");
 // Boarding closes the actual exterior aperture on the upper landings.
 // The ground-floor stair footprint is occupied by a locked metal enclosure.
 if(floor>1)locks.push({x:23,z:13.75,w:.16,d:2.5,floor,kind:"wall",closedFlight:"C"});
 else locks.push({x:external.x,z:external.z-run/2,w:external.w+.12,d:run+.18,floor,kind:"wall",closedFlight:"C"});
 // A and B descend from the upper landing. Only the upward entrance closes.
 if(floor===profile.floors.at(-1))for(const s of flights.filter(q=>q.id!=="C"))
  locks.push({x:s.x,z:s.z-.05,w:s.w,d:.12,floor,kind:"wall",closedFlight:s.id});
 return {...source,closed,locks,shortcuts,portals,rooms:source.rooms.filter(r=>!profile.closed.includes(r.id)),
  doors:source.doors.filter(valid),drawers:source.drawers.filter(valid),hides:source.hides.filter(valid),
  props:source.props.filter(valid),walls:[...walls,...locks]};
}
const variants=new Map();
for(const p of [dormProfiles.compact,dormProfiles.standard,dormProfiles[ARENA]]){
 const floors=Object.fromEntries(p.floors.map(f=>[f,makePlan(p,f)]));
 variants.set(p,{floors,cameras:cameras.filter(c=>p.floors.includes(c.floor)),drawers:drawers.filter(q=>floors[q.floor]?.drawers.includes(q))});
}
for(const f of levels)plans[f].shell=chaseShell(plans[f].walls,null,f);
for(const [scope,{floors}] of variants)for(const f of scope.floors)
 floors[f].shell=chaseShell(floors[f].walls,scope,f);
export const dormPlan=(d,f)=>shortDorm(d)?variants.get(dormScope(d)).floors[f]??null:plans[f];
export const dormDrawersFor=d=>shortDorm(d)?variants.get(dormScope(d)).drawers:drawers;
export const dormFeedsFor=d=>shortDorm(d)?variants.get(dormScope(d)).cameras:cameras;
export const dormPassageAt=(d,p)=>p.floor>1&&dormPlan(d,p.floor)?.shortcuts?.find(q=>inside(q,p));
export function dormAllowed(d,p){
 if(!p)return false;
 if(!shortDorm(d))return true;
 const plan=dormPlan(d,p.floor);
 return !!plan&&!plan.closed.some(r=>inside(r,p))&&!(p.x>=23&&p.floor>1);
}
