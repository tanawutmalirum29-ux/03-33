// Physical evidence only: owner/path clocks stay in host-only WeakMap.
// Snapshots contain anonymous, individually visible ground marks.
import {hasMinor} from "./minor-perks.js";
import { magicianInvisible } from "./magician.js";
import { distance,sight } from "./floor.js";
import { height } from "./stairs.js";
import { HUNTER_VISUAL_RANGE } from "./hunter-vision-range.js";
// Spread the same bounded 16 droplets over the longer physical path.
// At .67m spacing, 15 intervals cover 10.05m: no extra wire or render slots.
export const BLOOD_TRAIL=Object.freeze({path:10,spacing:.67,ttl:12,standingInterval:1.2,limit:16,minSize:.07,maxSize:.18});
export const bloodTrailTTL=viewer=>BLOOD_TRAIL.ttl*(hasMinor(viewer,"bloodhound")?1.2:1);
const states=new WeakMap();
const EPS=1e-7;
const quantize=(n,resolution)=>Math.round(n*resolution)/resolution;
const position=p=>({x:p.x,z:p.z,floor:p.floor,...(p.v2?{v2:true}:{})});
const finite=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&Number.isFinite(p?.floor);
const wounded=p=>!!p&&!p.eliminated&&!p.escaped&&!p.hidden&&finite(p)&&(p.lives===1||p.injuryTime>0||!!p.downed);
const track=()=>({path:0,carry:0,still:0,last:null,marks:[]});
function append(state,t,at,path,size){
  const mark={id:++state.serial,x:quantize(at.x,100),z:quantize(at.z,100),floor:at.floor,path,born:state.now,size};
  t.marks.push(mark);
  if(t.marks.length>BLOOD_TRAIL.limit)t.marks.shift();
  return mark;
}
function trim(state,t){
  t.marks=t.marks.filter(m=>state.now-m.born<BLOOD_TRAIL.ttl*1.2-EPS&&t.path-m.path<BLOOD_TRAIL.path-EPS);
}
export function tickBloodTrails(game,dt){
 if(!game||!Number.isFinite(dt)||dt<=0)return;
 let state=states.get(game);
 const actors=Object.values(game.players||{});
 if(!state){if(!actors.some(wounded))return;state={now:0,serial:0,tracks:new Map()};states.set(game,state);}
 state.now+=dt;
 const present=new Set(actors);
 for(const [p,t] of state.tracks){
   trim(state,t);
   if(!present.has(p)&&!t.marks.length)state.tracks.delete(p);
 }
 for(const p of actors){
   let t=state.tracks.get(p);
   if(!wounded(p)){
     if(t){delete t.live;t.last=null;t.still=t.carry=0;if(!t.marks.length)state.tracks.delete(p);}
     continue;
   }
   if(!t){t=track();state.tracks.set(p,t);}
   const at=position(p),last=t.last;
   const travel=last?Math.hypot(at.x-last.x,at.z-last.z,height(at)-height(last)):0;
   // Never interpolate across floors, hide/respawn discontinuities or a
   // large position jump. A real current endpoint can still stain.
   const gap=last&&(last.floor!==at.floor||travel>Math.max(.75,Math.min(1.25,12*dt+.12)));
   if(!last||gap){
     if(gap)t.path+=Math.min(travel,BLOOD_TRAIL.path);
     t.carry=t.still=0;
     append(state,t,at,t.path,.09);
   }else if(travel>EPS){
     t.still=0;
     let along=BLOOD_TRAIL.spacing-t.carry;
     while(along<=travel+EPS){
       const f=Math.min(1,along/travel);
       append(state,t,{x:last.x+(at.x-last.x)*f,z:last.z+(at.z-last.z)*f,floor:at.floor},t.path+along,.09);
       along+=BLOOD_TRAIL.spacing;
     }
     t.carry=Math.max(0,(t.carry+travel)%BLOOD_TRAIL.spacing);
     if(t.carry>BLOOD_TRAIL.spacing-EPS)t.carry=0;
     t.path+=travel;
   }else{
     t.still+=dt;
     if(t.still+EPS>=BLOOD_TRAIL.standingInterval){
       t.still%=BLOOD_TRAIL.standingInterval;
       const pool=t.marks.at(-1);
       // Refresh one subtle pool on the same patch, no unbounded deck of
       // overlapping decals. Tiny drift is allowed without a second pool.
       if(pool&&pool.floor===at.floor&&Math.hypot(pool.x-at.x,pool.z-at.z)<.12){
         pool.born=state.now;pool.path=t.path;pool.size=Math.min(BLOOD_TRAIL.maxSize,pool.size+.015);
       }else append(state,t,at,t.path,.1);
     }
   }
   t.last=at;
   // A wounded invisible magician leaves the ordinary trail AND a blood
   // spot under the real current body. It is anonymous, line-of-sight
   // filtered and never copied to the phantom.
   if(magicianInvisible(p)){
     t.live={id:t.live?.id??++state.serial,x:quantize(at.x,100),z:quantize(at.z,100),floor:at.floor,size:.11,alpha:.85};
   }else delete t.live;
   trim(state,t);
 }
}
function visible(game,viewer,m){
 const at=game.dorm?{...m,v2:true}:m;
 return finite(viewer)&&!viewer.obscured&&!viewer.eliminated&&!viewer.hidden&&viewer.camera==null&&viewer.floor===m.floor&&
   distance(viewer,at)<=HUNTER_VISUAL_RANGE&&sight(viewer,at,game);
}
export function bloodMarksFor(game,viewer){
 if(!game||!finite(viewer)||viewer.eliminated||viewer.hidden||viewer.obscured||viewer.camera!=null)return [];
 const state=states.get(game);
 if(!state){
   // Recipient snapshots are already host-filtered. Reapply local line of
   // sight for minimap/camera changes; no hidden owner can be recovered.
   return (Array.isArray(game.bloodMarks)?game.bloodMarks:[]).filter(m=>visible(game,viewer,m));
 }
 const result=[];
 for(const [p,t] of state.tracks){
  const live=t.live&&magicianInvisible(p)&&wounded(p)&&t.live;
  if(live&&visible(game,viewer,live))result.push({...live});
  for(const m of live?t.marks.slice(-(BLOOD_TRAIL.limit-1)):t.marks){
   if(!visible(game,viewer,m))continue;
   const time=Math.max(0,1-(state.now-m.born)/bloodTrailTTL(viewer));
   const range=Math.max(0,1-(t.path-m.path)/BLOOD_TRAIL.path);
   const alpha=quantize(time*range,100);
   if(alpha>0)result.push({id:m.id,x:m.x,z:m.z,floor:m.floor,alpha,size:quantize(m.size,100)});
  }
 }
 return result;
}
