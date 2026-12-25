// Host-only, presentation-only haunt director. Nothing here changes actor
// position, items, quest answers, damage, real acoustics or navigation.
// WeakMap storage keeps all private events out of ordinary world snapshots.
import { clear, distance, sight } from "./floor.js";
import { cctvUnlocked } from "./power.js";

const directors=new WeakMap();
export const HAUNT_RULES=Object.freeze({grace:8,cooldown:45,duration:3.4,minRange:2.2,maxRange:5.5});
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
export function tickHaunts(game,dt){
 if(!game||game.result||!Number.isFinite(dt)||dt<=0)return;
 let state=directors.get(game);
 if(!state){state={time:0,poweredAt:null,sequence:0,active:new Map(),next:new Map()};directors.set(game,state);}
 state.time+=dt;
 if(!cctvUnlocked(game)){state.active.clear();state.poweredAt=null;return;}
 state.poweredAt??=state.time;
 for(const [slot,event] of state.active){
   const p=game.players[slot];
   event.age+=dt;
   if(event.age>=event.duration||!eligible(game,slot,p)||p.floor!==event.floor||threatNear(game,p)||
      distance(p,MIMIC_CENTER)>HAUNT_RULES.maxRange+1.5)state.active.delete(slot);
 }
 if(state.time-state.poweredAt<HAUNT_RULES.grace)return;
 for(const [key,p] of Object.entries(game.players)){
   const slot=Number(key);
   if(state.active.has(slot)||state.time<(state.next.get(slot)||0)||!eligible(game,slot,p)||threatNear(game,p))continue;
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
 if(!event||event.viewer!==Number(slot)||event.kind!=="mimic"||event.age>=event.duration||
    game.players[slot].floor!==event.floor)return null;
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
 if(!event||event.age<0)return null;
 if(event.age<.48)return {id:event.id+":1",label:"เสียงฝีเท้าสองจังหวะจากทางเดิน"};
 if(event.age>=2.05&&event.age<2.65)return {id:event.id+":2",label:"เสียงฝีเท้าหยุดผิดจังหวะ"};
 return null;
}
