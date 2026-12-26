// Host-only, presentation-only haunt director. Nothing here changes actor
// position, items, quest answers, damage, real acoustics or navigation.
// WeakMap storage keeps all private events out of ordinary world snapshots.
import { clear, desk, distance, sight, south } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { pendingClue } from "./investigation.js";
import { opened } from "./storage.js";

const directors=new WeakMap();
function director(game){
 let state=directors.get(game);
 if(!state){state={time:0,poweredAt:null,awakeAt:null,sequence:0,active:new Map(),next:new Map(),seenBeds:new Map(),mirrorDwell:new Map(),seenMirrors:new Set(),mayArmed:new Map(),seenMay:new Set(),seenCrossing:new Set()};directors.set(game,state);}
 return state;
}
export const HAUNT_RULES=Object.freeze({grace:8,cooldown:45,duration:3.4,minRange:2.2,maxRange:5.5});
export const BED_HAUNT_RULES=Object.freeze({grace:4,duration:4.1,range:4.5});
// One wall-mounted mirror, inside room 304 on its solid interior wall.
export const MIRROR_SITE=Object.freeze({room:304,x:6.965,y:1.64,z:-11.2,floor:3,width:.78,height:1.18});
export const MIRROR_RULES=Object.freeze({dwell:1.15,duration:4.3,minRange:.75,maxRange:3.2});
export const MAY_RULES=Object.freeze({armed:65,duration:3.6,minRange:1.65,triggerRange:2.8,maxRange:5.7});
export const CROSSING_RULES=Object.freeze({duration:4.45,minMotion:.26,range:7.8});
export const MIMIC_CENTER=Object.freeze({x:14.2,z:-9,floor:3});
const eligible=(game,slot,p)=>!!p?.job&&!p.bot&&!p.eliminated&&!p.downed&&!p.hidden&&p.camera==null&&p.shield<=0&&
  !game.result&&String(game.ghost?.slot)!==String(slot)&&
  !(game.ghost?.windup>0&&String(game.ghost.victim)===String(slot));
function threatNear(game,p){
 const g=game.ghost;
 return !!(g?.active&&!g.delay&&!g.stun&&distance(g,p)<4.5&&sight(g,p,game));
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
// Only an actual acquired page can arm May. No clue, drawer toggle,
// dropped item or client-provided actor coordinates can arm a false page.
export function notifyNoteHaunt(game,slot,action){
 if(action?.kind!=="note"||!game?.notes?.[action.i])return false;
 const p=game.players[slot],room=desk(action.number),id=Number(slot);
 if(!room||!eligible(game,slot,p)||p.floor!==Math.floor(room.number/100))return false;
 const state=director(game);
 if(state.seenMay.has(id))return false;
 state.mayArmed.set(id,{room:room.number,until:state.time+MAY_RULES.armed});
 return true;
}
function inNoteRoom(p,r){
 return p?.floor===Math.floor(r.number/100)&&Math.abs(p.x-(r.wing+r.side*4.5))<2.6&&Math.abs(p.z-r.z)<3.5;
}
function maySite(room){
 return {room:room.number,x:room.wing+room.side*1.25,z:room.z,floor:Math.floor(room.number/100)};
}
function aloneAtMay(game,slot,p,room){
 return !Object.entries(game.players).some(([id,q])=>Number(id)!==Number(slot)&&!q.eliminated&&
  (q.hidden===room.number||inNoteRoom(q,room)||distance(p,q)<4.5&&sight(p,q)));
}
function eligibleMay(game,slot,p,event){
 const room=desk(event.room);
 return !!room&&eligible(game,slot,p)&&p.floor===event.floor&&distance(p,event)>.85&&distance(p,event)<=MAY_RULES.maxRange+1.4&&
   aloneAtMay(game,slot,p,room)&&!threatNear(game,p);
}
function tickMay(game,state,slot,p){
 const armed=state.mayArmed.get(slot);
 if(!armed)return false;
 if(state.time>=armed.until||state.seenMay.has(slot)){state.mayArmed.delete(slot);return false;}
 const room=desk(armed.room),site=maySite(room),d=distance(p,site);
 if(!game.ghost.active||game.ghost.delay||state.awakeAt==null||state.time-state.awakeAt<BED_HAUNT_RULES.grace||
   !inNoteRoom(p,room)||!eligibleMay(game,slot,p,site)||d<MAY_RULES.minRange||d>MAY_RULES.triggerRange||!sight(p,site))return false;
 const aim=(p.x-site.x)*Math.sin(p.yaw)+(p.z-site.z)*Math.cos(p.yaw);
 if(aim<d*.65||Math.abs(p.pitch??0)>.65)return false;
 // Move along the real corridor in the direction of an already-published
 // clue on this wing/floor. Otherwise the figure just crosses the doorway;
 // never inspect a hidden quest answer or create a new marker.
 const clue=pendingClue(game),next=clue&&desk(clue.room);
 const toward=next&&next.wing===room.wing&&Math.floor(next.number/100)===site.floor?
   Math.sign(next.z-room.z):0;
 const direction=toward||((state.sequence+1)%2?1:-1);
 const fromZ=site.z-direction*1.42,toZ=site.z+direction*1.42;
 for(let i=0;i<=8;i++){
   const z=fromZ+(toZ-fromZ)*i/8;
   if(!clear(site.x,z,site.floor,cctvUnlocked(game),cctvUnlocked(game)))return false;
   if(Object.values(game.players).some(q=>!q.hidden&&!q.eliminated&&q.floor===site.floor&&Math.hypot(q.x-site.x,q.z-z)<.7))return false;
 }
 state.active.set(slot,{...site,id:++state.sequence,kind:"may",viewer:slot,fromZ,toZ,age:0,duration:MAY_RULES.duration});
 state.next.set(slot,state.time+HAUNT_RULES.cooldown);state.seenMay.add(slot);state.mayArmed.delete(slot);
 return true;
}
// Only two authored ceiling lamps in the south passage dim, one after
// another. This is a private visual cue; installed fuses and the physical
// light / ghost detection rules never get changed.
function eligibleCrossing(game,slot,p,event){
 return eligible(game,slot,p)&&p.floor===event.floor&&Math.abs(p.z-south)<1.65&&p.x>1.8&&p.x<12.8&&
   distance(p,event)<=CROSSING_RULES.range&&sight(p,event)&&!threatNear(game,p)&&
   !Object.entries(game.players).some(([id,q])=>Number(id)!==slot&&!q.eliminated&&!q.hidden&&distance(p,q)<5&&sight(p,q));
}
function crossingCandidate(game,slot,p,id){
 if(Math.abs(p.z-south)>.98||p.x<2.5||p.x>12||(p.motion??0)<CROSSING_RULES.minMotion)return null;
 const aim=-Math.sin(p.yaw);
 if(Math.abs(aim)<.78)return null;
 const direction=Math.sign(aim),lamps=direction>0?[3.55,7.1,10.65]:[10.65,7.1,3.55];
 for(let i=0;i<lamps.length-1;i++){
   const x=lamps[i],ahead=(x-p.x)*direction;
   if(ahead<1.65||ahead>4.8)continue;
   const event={id,kind:"crossing",viewer:slot,x,z:south,secondX:lamps[i+1],floor:p.floor,
     age:0,duration:CROSSING_RULES.duration,moving:true,followed:false,stopAt:null};
   if(eligibleCrossing(game,slot,p,event)&&clear(x,south,p.floor)&&clear(event.secondX,south,p.floor))return event;
 }
 return null;
}
function tickCrossingMotion(event,p){
 const moving=(p?.motion??0)>=CROSSING_RULES.minMotion;
 if(event.age>=.88&&event.age<3.55&&moving)event.followed=true;
 if(event.followed&&!moving&&event.stopAt==null)event.stopAt=event.age;
 event.moving=moving;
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
   const still=event.kind==="underbed"?eligibleBed(game,slot,p,event):event.kind==="mirror"?powered&&eligibleMirror(game,slot,p):event.kind==="may"?eligibleMay(game,slot,p,event):event.kind==="crossing"?powered&&eligibleCrossing(game,slot,p,event):
     powered&&eligible(game,slot,p)&&p.floor===event.floor&&!threatNear(game,p)&&distance(p,MIMIC_CENTER)<=HAUNT_RULES.maxRange+1.5;
   if(event.age>=event.duration||!still)state.active.delete(slot);
   else if(event.kind==="crossing")tickCrossingMotion(event,p);
 }
 // A read page can haunt either floor even before full power; all three
 // other events still obey their existing power/awake conditions.
 if(state.mayArmed.size)for(const [key,p] of Object.entries(game.players)){
   const slot=Number(key);
   if(state.active.has(slot)||state.time<(state.next.get(slot)||0)||!eligible(game,slot,p)||threatNear(game,p))continue;
   tickMay(game,state,slot,p);
 }
 if(!powered||state.time-state.poweredAt<HAUNT_RULES.grace){state.mirrorDwell.clear();return;}
 for(const [key,p] of Object.entries(game.players)){
   const slot=Number(key);
   if(state.active.has(slot)||state.time<(state.next.get(slot)||0)||!eligible(game,slot,p)||threatNear(game,p)){
     state.mirrorDwell.delete(slot);continue;
   }
   if(tickMirror(game,state,slot,p,dt))continue;
   if(!state.seenCrossing.has(slot)){
     const cross=crossingCandidate(game,slot,p,state.sequence+1);
     if(cross){
       state.sequence++;state.active.set(slot,cross);state.next.set(slot,state.time+HAUNT_RULES.cooldown);
       state.seenCrossing.add(slot);continue;
     }
   }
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
 if(!event||event.viewer!==Number(slot)||!["mimic","underbed","mirror","may","crossing"].includes(event.kind)||event.age>=event.duration||
    game.players[slot].floor!==event.floor)return null;
 if(event.kind==="underbed"&&!eligibleBed(game,slot,game.players[slot],event))return null;
 if(event.kind==="mirror"&&(!cctvUnlocked(game)||!eligibleMirror(game,slot,game.players[slot])))return null;
 if(event.kind==="may"&&!eligibleMay(game,slot,game.players[slot],event))return null;
 if(event.kind==="crossing"&&(!cctvUnlocked(game)||!eligibleCrossing(game,Number(slot),game.players[slot],event)))return null;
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
export function mayAt(event){
 if(event?.kind!=="may"||event.age<.65||event.age>=event.duration-.45)return null;
 const progress=(event.age-.65)/(event.duration-1.1);
 return {x:event.x,z:event.fromZ+(event.toZ-event.fromZ)*progress,floor:event.floor,
   yaw:event.toZ>event.fromZ?0:Math.PI,phase:progress*4*Math.PI};
}
export function mayVisible(game,slot){
 const event=hauntFor(game,slot),p=game?.players?.[slot],at=mayAt(event);
 return at&&distance(p,at)<=MAY_RULES.maxRange&&sight(p,at)?{event,at}:null;
}
// A slow dim-and-return at each lamp, never a full black frame or
// rapid flash. Normal player flashlight and actual fuse state are unchanged.
export function crossingAt(event){
 if(event?.kind!=="crossing"||event.age>=event.duration)return null;
 const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v);};
 const dip=start=>.86*smooth((event.age-start)/.5)*smooth((start+1.36-event.age)/.5);
 return {floor:event.floor,z:event.z,lamps:[{x:event.x,dim:dip(.55)},{x:event.secondX,dim:dip(2.12)}]};
}
export function crossingVisible(game,slot){
 return crossingAt(hauntFor(game,slot));
}
export function hauntCue(event){
 if(event?.kind==="crossing"){
   if(event.age<.54)return {id:event.id+":knock",label:"เสียงเคาะจากทางเชื่อม",sound:"hauntCrossKnock"};
   if(event.stopAt!=null&&event.age>=event.stopAt&&event.age<event.stopAt+.65)
     return {id:event.id+":stop",label:"เสียงฝีเท้าหยุดพร้อมคุณ",silent:true};
   if(event.moving&&event.stopAt==null&&event.age>=.88&&event.age<3.55){
     const beat=(event.age-.88)/.68,i=Math.floor(beat);
     if(beat-i<.44)return {id:event.id+":follow:"+i,label:"เสียงฝีเท้าตามหลัง",sound:"hauntStep"};
   }
   return null;
 }
 if(event?.kind==="may"){
   if(event.age<.58)return {id:event.id+":knock",label:"เสียงเคาะเบา ๆ ตรงประตู",sound:"hauntMayKnock"};
   if(event.age>=.9&&event.age<1.45)return {id:event.id+":steps",label:"เสียงฝีเท้าเล็ก ๆ ผ่านหน้าห้อง",sound:"hauntStep"};
   return null;
 }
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
