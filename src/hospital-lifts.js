// Shared physical geometry and door phase for the lift bank. No client or
// renderer can move an actor by changing these derived values.
export const LIFT_DOOR_Z=24;
export const LIFT_DOOR_SECONDS=.7;
export const LIFT_CABIN_DEPTH=2.62;
export const LIFT_BODY_HALF_WIDTH=1.30;
const clamp=t=>Math.max(0,Math.min(1,t));
const elapsed=(h,t)=>(h.liftClock||0)-t.started;

export function liftStaticBarriers(shafts){
 return shafts.flatMap(q=>[
  {x:q.x-1.34,z:25.28,w:.08,d:LIFT_CABIN_DEPTH,kind:"liftWall"},
  {x:q.x+1.34,z:25.28,w:.08,d:LIFT_CABIN_DEPTH,kind:"liftWall"},
  {x:q.x,z:26.53,w:2.70,d:.12,kind:"liftWall"},
  {x:q.x-1.56,z:LIFT_DOOR_Z,w:.43,d:.18,kind:"liftFrame"},
  {x:q.x+1.56,z:LIFT_DOOR_Z,w:.43,d:.18,kind:"liftFrame"},
 ]);
}
export function insideLiftBounds(p,q){
 return !!p&&!!q&&Math.abs(p.x-q.x)<LIFT_BODY_HALF_WIDTH&&p.z>=24.34&&p.z<=26.34;
}
export function inLiftDoorway(p,q){
 return !!p&&!!q&&Math.abs(p.x-q.x)<1.46&&Math.abs(p.z-LIFT_DOOR_Z)<.34;
}
// A car is physically at a floor only before departure or after arrival.
export function liftAlignedFloor(h,id){
 const t=h?.liftTrips?.[id];if(!t)return h?.cars?.[id];
 if(t.mode==="open")return t.origin;
 const age=elapsed(h,t);
 if(age<t.departure)return t.origin;
 if(age>=t.arrive)return t.destination;
 return null;
}
export function liftDoorFraction(h,id,floor){
 const t=h?.liftTrips?.[id];
 if(!t)return h?.cars?.[id]===floor&&h?.liftOpen?.[id]?1:0;
 const age=elapsed(h,t);
 if(t.mode==="open")return floor===t.origin?clamp(age/t.duration):0;
 if(floor===t.origin&&age<t.departure)return t.fromOpen?1-clamp(age/t.departure):0;
 if(floor===t.destination&&age>=t.arrive)return clamp((age-t.arrive)/(t.duration-t.arrive));
 return 0;
}
export function liftCabinOpenFraction(h,id){
 const floor=liftAlignedFloor(h,id);
 return floor==null?0:liftDoorFraction(h,id,floor);
}
export function liftCarY(h,id,elevation){
 const t=h?.liftTrips?.[id];if(!t)return elevation(h?.cars?.[id]);
 if(t.mode==="open")return elevation(t.origin);
 const a=elevation(t.origin),b=elevation(t.destination);
 return a+(b-a)*clamp((elapsed(h,t)-t.departure)/(t.arrive-t.departure));
}
// The empty shaft is a true blocked volume rather than a fall/teleport
// opportunity. At a floor with the actual car, its walls and closed doors
// are collision/occlusion surfaces; entry is possible only fully open.
export function liftCollisionBarriers(h,floor,shafts){
 if(!h)return [];
 const result=[];
 for(const q of shafts){
  if(liftAlignedFloor(h,q.id)!==floor){
   result.push({x:q.x,z:25.28,w:2.70,d:LIFT_CABIN_DEPTH,kind:"liftEmpty",lift:q.id});
  }else if(liftDoorFraction(h,q.id,floor)<.999999){
   result.push({x:q.x,z:LIFT_DOOR_Z,w:2.72,d:.18,kind:"liftDoor",lift:q.id});
  }
 }
 return result;
}
// Reject a swept crossing of a shut/absent car door even with a long
// simulation step. Ordinary actor-radius constraints handle the frame.
export function liftDoorBlocksSegment(h,floor,shafts,a,b){
 if(!h||!a||!b||a.floor!==floor||b.floor!==floor)return false;
 const dz=b.z-a.z;if(!Number.isFinite(dz)||Math.abs(dz)<1e-9)return false;
 const t=(LIFT_DOOR_Z-a.z)/dz;if(t<=0||t>=1)return false;
 const x=a.x+(b.x-a.x)*t;
 return shafts.some(q=>Math.abs(x-q.x)<1.60&&
  (liftAlignedFloor(h,q.id)!==floor||liftDoorFraction(h,q.id,floor)<.999999));
}
