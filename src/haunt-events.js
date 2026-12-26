// Host-only, presentation-only haunt director. Nothing here changes actor
// position, items, quest answers, damage, real acoustics or navigation.
// WeakMap storage keeps all private events out of ordinary world snapshots.
import { clear, desk, distance, sight } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { opened } from "./storage.js";

const directors=new WeakMap();
function director(game){
 let state=directors.get(game);
 if(!state){state={time:0,poweredAt:null,awakeAt:null,sequence:0,active:new Map(),next:new Map(),seenBeds:new Map(),mirrorDwell:new Map(),seenMirrors:new Set()};directors.set(game,state);}
 return state;
}
export const HAUNT_RULES=Object.freeze({grace:8,cooldown:45,duration:3.4,minRange:2.2,maxRange:5.5});
export const BED_HAUNT_RULES=Object.freeze({grace:4,duration:4.1,range:4.5});
// One wall-mounted mirror, inside room 304 on its solid interior wall.
export const MIRROR_SITE=Object.freeze({room:304,x:6.965,y:1.64,z:-11.2,floor:3,width:.78,height:1.18});
export const MIRROR_RULES=Object.freeze({dwell:1.15,duration:4.3,minRange:.75,maxRange:3.2});
export const MIMIC_CENTER=Object.freeze({x:14.2,z:-9,floor:3});
const eligible=(game,slot,p)=>!!p?.job&&!p.bot&&!p.eliminated&&!p.hidden&&p.camera==null&&p.shield<=0&&
  !game.result&&String(game.ghost?.slot)!==String(slot)&&
  !(game.ghost?.windup>0&&String(game.ghost.victim)===String(slot));
function threatNear(game,p){
 const g=game.ghost;
 return !!(g?.active&&!g.delay&&!g.stun&&distance(g,p)<4.5&&sight(g,p));
}
function candidate(game,slot,p,id){
 if(p.floor!==MIMIC_CENTER.floor||Math.abs(p.x-MIMIC_CENTER.x)>1.45||!sight(p,MIMIC_CENTER))return null;
 const d=distance(p,MIMIC_CENTER);
 if(d<HAUNT_RULES.minRange||d>HAUNT_RULES.maxRange)return null;
 const aim=(p.x-MIMIC_CENTER.x)*Math.sin(p.yaw)+(p.z-MIMIC_CENTER.z)*Math.cos(p.yaw);
 if(aim<d*.58)return null;
 // Move across the one designated corridor, never through a wall or a room
 // shutter. Source is a real teammate out of sight; solo gets a night nurse.
 const others=Object.entries(game.players).filter(([key,q])=>String(key)!==String(slot)&&!q.eliminated);
 const source=others.find(([,q])=>q.job&&!q.hidden&&q.camera==null&&!sight(p,q));
 if(others.length&&!source)return null;
 const direction=id%2?1:-1;
 const start={x:MIMIC_CENTER.x-direction*1.15,z:MIMIC_CENTER.z,floor:3};
 const end={x:MIMIC_CENTER.x+direction*1.15,z:MIMIC_CENTER.z,floor:3};
 for(let i=0;i<=8;i++){
   const x=start.x+(end.x-start.x)*i/8;
   if(!clear(x,start.z,start.floor,true,true))return null;
   // Do not place a duplicate on top of a real person's body.
   if(Object.values(game.players).some(q=>!q.eliminated&&!q.hidden&&q.floor===3&&Math.hypot(q.x-x,q.z-start.z)<.85))return null;
 }
 return {id,kind:"mimic",viewer:Number(slot),job:source?.[1].job??"medic",colorSlot:source?Number(source[0]):1,
   floor:3,fromX:start.x,toX:end.x,z:start.z,age:0,duration:HAUNT_RULES.duration};
}
// Only upper-floor bedrooms with physical beds; rooms 307–311 are
// storage, and the lower-floor cots/cabinets need their own authored sites.
export function underbedSite(number){
 if(![301,302,303,304,305,306,312].includes(number))return null;
 const room=desk(number);
 // hall.js: upper bed center 5.56m, front z+1.32, mattress top .67m.
 return {room:number,x:room.wing+room.side*4.92,z:room.z+1.24,floor:3};
}
function inBedroom(p,number){
 const r=desk(number);
 return !!p&&!!r&&p.floor===3&&Math.abs(p.x-(r.wing+r.side*4.5))<2.6&&Math.abs(p.z-r.z)<3.5;
}
function aloneInRoom(game,p,slot,number){
 return !Object.entries(game.players).some(([i,q])=>Number(i)!==Number(slot)&&!q.eliminated&&
  (q.hidden===number||inBedroom(q,number)||distance(p,q)<BED_HAUNT_RULES.range&&sight(p,q)));
}
function eligibleBed(game,slot,p,event){
 return eligible(game,slot,p)&&inBedroom(p,event.room)&&aloneInRoom(game,p,slot,event.room)&&
   distance(p,event)<=BED_HAUNT_RULES.range&&sight(p,event)&&!threatNear(game,p);
}
function eligibleMirror(game,slot,p){
 const site=MIRROR_SITE,d=distance(p??{},site);
 return eligible(game,slot,p)&&inBedroom(p,site.room)&&aloneInRoom(game,p,slot,site.room)&&
   d>=MIRROR_RULES.minRange&&d<=MIRROR_RULES.maxRange&&p.x<site.x&&sight(p,site)&&!threatNear(game,p);
}
function lookingAtMirror(p){
 const dx=MIRROR_SITE.x-p.x,dz=MIRROR_SITE.z-p.z,d=Math.hypot(dx,dz);
 return (-(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)))>=d*.94&&Math.abs(p.pitch??0)<.3&&
   (p.motion??0)<.18;
}
function tickMirror(game,state,slot,p,dt){
 if(state.seenMirrors.has(slot)||!eligibleMirror(game,slot,p)||!lookingAtMirror(p)){
   state.mirrorDwell.delete(slot);return false;
 }
 const held=(state.mirrorDwell.get(slot)||0)+Math.min(dt,.1);
 state.mirrorDwell.set(slot,held);
 if(held<MIRROR_RULES.dwell)return false;
 state.mirrorDwell.delete(slot);state.seenMirrors.add(slot);
 state.active.set(slot,{...MIRROR_SITE,id:++state.sequence,kind:"mirror",viewer:slot,age:0,duration:MIRROR_RULES.duration});
 state.next.set(slot,state.time+HAUNT_RULES.cooldown);
 return true;
}
// Called only from the host after a successful drawer interaction. An
// already-open drawer being closed, a cupboard or a rejected action cannot
// start an event. The event is not an interactable or a noise source.
export function notifyDrawerHaunt(game,slot,action){
 const p=game?.players?.[slot];
 if(!game||action?.kind!=="toggle"||!["drawers","lowerDrawers"].includes(action.type)||!opened(game,action.type,action.number))return false;
 const site=underbedSite(action.number);
 if(!site||!eligibleBed(game,slot,p,site)||!game.ghost.active||game.ghost.delay)return false;
 const state=director(game),id=Number(slot);
 if(state.awakeAt==null||state.time-state.awakeAt<BED_HAUNT_RULES.grace||state.active.has(id)||state.time<(state.next.get(id)||0))return false;
 let seen=state.seenBeds.get(id);
 if(!seen){seen=new Set();state.seenBeds.set(id,seen);}
 if(seen.has(site.room))return false;
 const event={...site,id:++state.sequence,kind:"underbed",viewer:id,age:0,duration:BED_HAUNT_RULES.duration};
 state.active.set(id,event);state.next.set(id,state.time+HAUNT_RULES.cooldown);seen.add(site.room);
 return true;
}
export function tickHaunts(game,dt){
 if(!game||game.result||!Number.isFinite(dt)||dt<=0)return;
 const state=director(game);
 state.time+=dt;
 const powered=cctvUnlocked(game);
 if(powered)state.poweredAt??=state.time;else state.poweredAt=null;
 if(game.ghost.active&&!game.ghost.delay)state.awakeAt??=state.time;
 for(const [slot,event] of state.active){
   const p=game.players[slot];
   event.age+=dt;
   const still=event.kind==="underbed"?eligibleBed(game,slot,p,event):event.kind==="mirror"?powered&&eligibleMirror(game,slot,p):
     powered&&eligible(game,slot,p)&&p.floor===event.floor&&!threatNear(game,p)&&distance(p,MIMIC_CENTER)<=HAUNT_RULES.maxRange+1.5;
   if(event.age>=event.duration||!still)state.active.delete(slot);
 }
 if(!powered||state.time-state.poweredAt<HAUNT_RULES.grace){state.mirrorDwell.clear();return;}
 for(const [key,p] of Object.entries(game.players)){
   const slot=Number(key);
   if(state.active.has(slot)||state.time<(state.next.get(slot)||0)||!eligible(game,slot,p)||threatNear(game,p)){
     state.mirrorDwell.delete(slot);continue;
   }
   if(tickMirror(game,state,slot,p,dt))continue;
   const event=candidate(game,slot,p,state.sequence+1);
   if(!event)continue;
   state.sequence++;
   state.active.set(slot,event);
   state.next.set(slot,state.time+HAUNT_RULES.cooldown);
 }
}
// Projection works on both an authoritative host world and a received frame.
// Return a fresh copy of only the local viewer's event, never the director.
export function hauntFor(game,slot){
 if(!game||!eligible(game,slot,game.players?.[slot]))return null;
 const state=directors.get(game);
 const event=state?state.active.get(Number(slot)):game.haunt;
 if(!event||event.viewer!==Number(slot)||!["mimic","underbed","mirror"].includes(event.kind)||event.age>=event.duration||
    game.players[slot].floor!==event.floor)return null;
 if(event.kind==="underbed"&&!eligibleBed(game,slot,game.players[slot],event))return null;
 if(event.kind==="mirror"&&(!cctvUnlocked(game)||!eligibleMirror(game,slot,game.players[slot])))return null;
 return {...event};
}
export function mimicAt(event){
 if(!event||event.kind!=="mimic"||event.age<.45||event.age>=event.duration-.32)return null;
 const duration=event.duration-.77;
 const progress=Math.max(0,Math.min(1,(event.age-.45)/duration));
 return {x:event.fromX+(event.toX-event.fromX)*progress,z:event.z,floor:event.floor,
    yaw:event.toX>event.fromX?-Math.PI/2:Math.PI/2,job:event.job,light:false,motion:Math.abs(event.toX-event.fromX)/duration};
}
export function mimicVisible(game,slot){
 const event=hauntFor(game,slot),p=game?.players?.[slot],at=mimicAt(event);
 return at&&distance(p,at)<=HAUNT_RULES.maxRange&&sight(p,at)?{event,at}:null;
}
// Two footsteps are deliberately off the visual walking rhythm. These are
// local sound effects only; do not pass them to emitNoise or voice recording.
export function mimicCue(event){
 if(!event||event.kind!=="mimic"||event.age<0)return null;
 if(event.age<.48)return {id:event.id+":1",label:"เสียงฝีเท้าสองจังหวะจากทางเดิน"};
 if(event.age>=2.05&&event.age<2.65)return {id:event.id+":2",label:"เสียงฝีเท้าหยุดผิดจังหวะ"};
 return null;
}

export function underbedAt(event){
 if(!event||event.kind!=="underbed"||event.age<.65||event.age>=event.duration-.18)return null;
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
 const rise=smooth((event.age-.65)/.9),fall=smooth((event.duration-.18-event.age)/.75);
 return {x:event.x,y:-.61*(1-rise*fall)||0,z:event.z,floor:event.floor,reach:rise*fall};
}
export function underbedVisible(game,slot){
 const event=hauntFor(game,slot),at=underbedAt(event);
 return at?{event,at}:null;
}
export function mirrorVisible(game,slot){
 const event=hauntFor(game,slot);
 if(event?.kind!=="mirror")return null;
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
 const presence=smooth((event.age-.38)/.65)*smooth((event.duration-event.age)/.6);
 return presence>0?{event,presence}:null;
}
export function hauntCue(event){
 if(event?.kind==="mirror"){
   if(event.age<.55)return {id:event.id+":glass",label:"เสียงกระจกสั่นเบา ๆ",sound:"hauntGlass"};
   if(event.age>=1.6&&event.age<2.1)return {id:event.id+":breath",label:"เสียงหายใจจากหลังกระจก",sound:"hauntBreath"};
   return null;
 }
 if(event?.kind!=="underbed")return mimicCue(event);
 if(event.age<.6)return {id:event.id+":scrape",label:"เสียงครูดเบา ๆ ใต้เตียง",sound:"hauntScrape"};
 if(event.age>=1.55&&event.age<2.2)return {id:event.id+":tap",label:"เสียงเคาะขอบเตียง",sound:"hauntTap"};
 return null;
}
