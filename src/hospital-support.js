import {hasMedkitCache} from "./medkit-cache.js";
// Host-only finite support planning. Never writes inventory, doors, lights,
// quest state or player coordinates; normal actionAt/use/drop inputs execute.
import { hospitalPlan, hospitalClear } from "./hospital-plan.js";
import { hospitalQuestSpecs,hospitalCaseComplete,hospitalEscapePlans } from "./hospital.js";
import { exitIsOpen } from "./exit-opening.js";
import { actionAt } from "./story.js";
import { distance, sight } from "./floor.js";
import { CAPACITY, lightCharge, wardCount } from "./inventory.js";
import { standing } from "./rescue.js";
import {survivorLevel} from "./bot-level.js";

const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const cost=(a,b)=>range(a,b)+Math.abs(a.floor-b.floor)*24;
const charge=p=>p.items.reduce((n,i)=>n+lightCharge(i),0);
const ready=p=>standing(p)&&p.bot&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null;
function taskRoom(game,q){
  const rooms=hospitalPlan(game.hospital,q.floor)?.rooms;
  return rooms?.find(r=>r.id===q.stationId||r.name===q.name)||rooms?.find(r=>Math.abs(q.x-r.x)<r.w/2&&Math.abs(q.z-r.z)<r.d/2);
}
const yawTo=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
const utilityKinds=new Set(["heal","supply","switch","door"]);
const caches=new WeakMap();
export const hospitalSupportSnapshot=game=>new Map(caches.get(game)?.goals??[]);
export const isHospitalSupport=q=>!!q?.support;
const key=q=>q?.supportKey;

function correctAction(a,q){
  if(q.kind==="pickup"||q.kind==="receive")return a?.kind==="pickup"&&a.id===q.item.id;
  if(q.kind==="door")return a?.kind==="door"&&a.point?.door===q.device&&a.verb==="เปิด";
  return utilityKinds.has(q.kind)&&a?.kind===q.kind&&a.point?.id===q.device;
}
export function hospitalSupportUse(game,p,q,input){
  if(!q.support||p.floor!==q.floor)return null;
  if(q.kind==="deliver"&&range(p,q)<.8){
    const recipient=game.players[q.recipient];
    if(!ready(recipient)||recipient.floor!==p.floor||range(p,recipient)>2||!sight(p,recipient,game)||recipient.items.length>=CAPACITY)return null;
    const item=p.items.find(i=>i.id===q.item.id);
    if(!item||!surplus(p,item)||!needs(recipient,item.type))return null;
    // Facing the real receiver places the same finite object nearby. No
    // direct player-to-player move; receiver must pick up actual drop.
    return {...input,yaw:yawTo(p,recipient),drop:item.id,light:false};
  }
  if(range(p,q)>1.1||!utilityKinds.has(q.kind)&&!q.item)return null;
  const yaw=q.yaw??(q.item?yawTo(p,q):p.yaw);
  const pitch=q.item?-1:0;
  const action=actionAt(game,{...p,yaw,pitch});
  if(!correctAction(action,q))return null;
  if(q.kind==="switch"&&game.hospital.lights[q.roomCode])return null;
  return {...input,yaw,pitch,light:false,use:q.item?q.item.id:true};
}
const needs=(p,type)=>type==="ward"&&wardCount(p)===0;
function surplus(p,item){
  return item.type==="ward"&&wardCount(p)>1;
}
// Select a real clear stand point whose normal interaction resolves to the
// intended utility. This avoids accidentally closing a door or restarting work
// if a switch was masked by another nearby affordance.
function approach(game,p,q){
  const candidates=[];
  for(const radius of [0,.45,.8,1.05])for(let i=0;i<(radius?8:1);i++){
    const angle=i*Math.PI/4;
    const at={x:q.x+Math.cos(angle)*radius,z:q.z+Math.sin(angle)*radius,floor:q.floor};
    if(!hospitalClear(at.x,at.z,at.floor,game)||(q.kind!=="door"&&!sight(at,q,game)))continue;
    for(const look of [yawTo(at,q),yawTo(at,q)+Math.PI]){
      const action=actionAt(game,{...p,...at,yaw:look,pitch:0});
      if(correctAction(action,q)){candidates.push({...q,...at,yaw:look});break;}
    }
  }
  return candidates.sort((a,b)=>cost(p,a)-cost(p,b))[0];
}
function nearbyDropCandidate(game,p,d){
  return d.floor===p.floor&&distance(p,d)<12&&sight(p,d,game)&&
    ["light","ward"].includes(d.item.type)&&needs(p,d.item.type)&&(d.item.type!=="light"||lightCharge(d.item)>0);
}
function utilityCandidate(game,p,q,priority){
  const goal={...q,support:true,supportKey:q.kind+":"+(q.door??q.id),device:q.door??q.id,priority};
  return approach(game,p,goal);
}
function watchPoints(game,task){
  const r=taskRoom(game,task);
  const from=r?.entry??r?.spawn??task,points=[];
  if(!r){
    for(let i=0;i<12;i++){const angle=i*Math.PI/6;const q={x:from.x+Math.cos(angle)*6,z:from.z+Math.sin(angle)*6,floor:from.floor};
      if(hospitalClear(q.x,q.z,q.floor,game)&&sight(q,from,game))points.push(q);}
    return points;
  }
  // Fixed access points on opposite sides of the same corridor, between
  // three and eight metres from the station or room entrance. Not following
  // a moving teammate; never walking inside an occupied work station.
  for(const n of [3,-3,5,-5,7,-7]){
    const q={x:from.x+n,z:from.z-r.dir*1.6,floor:r.floor};
    if(range(q,task)>2.4&&hospitalClear(q.x,q.z,q.floor,game)&&sight(q,from,game))points.push(q);
  }
  return points;
}
// An otherwise idle Expert teammate can travel to the next public
// preparation room while the first worker completes the current tool search.
// This is a stand/watch destination only; a locked station cannot be used.
export function fullExitStaging(game,primary,entries,goals,previous){
  const h=game.hospital;
  if(survivorLevel(game).rank!==3||(h.profileId??"full")!=="full"||!game.partner||Object.keys(game.players).length!==8||
      !hospitalCaseComplete(h))return;
  const plans=hospitalEscapePlans(h);
  if(plans.some((_,i)=>exitIsOpen(h,i)))return;
  const candidates=[];
  for(const [worker,t] of primary){
    if(t.kind!=="unlock"||t.phase!==0||(h.routeProgress?.[t.route]??0)!==0)continue;
    const next=plans[t.route]?.prep[1],owner=game.players[worker];
    if(!next||!standing(owner)||owner.worldId>0)continue;
    const options=watchPoints(game,next);
    if(!options.length)continue;
    for(const [slot,p] of entries){
      if(goals.has(slot)||p.lives!==2||p.worldId>0||p.floor!==next.floor)continue;
      // A fragile one-heart teammate should not be sent on extra travel.
      // Only stage when a healthy spare teammate can save substantial travel;
      // no marching across several floors to an unopened path.
      const id="stageExit:"+t.route;
      const keep=previous?.get(slot);
      const point=(keep?.supportKey===id?options.find(q=>range(q,keep)<.1):null)??options.slice().sort((a,b)=>cost(p,a)-cost(p,b))[0];
      const eta=cost(p,point);
      if(eta>55||cost(p,next)+8>=cost(t,next))continue;
      candidates.push({slot,q:{...point,kind:"stageExit",support:true,supportKey:id},cost:eta+(keep?.supportKey===id?-5:0)});
    }
  }
  const taken=new Set();
  candidates.sort((a,b)=>a.cost-b.cost||Number(a.slot)-Number(b.slot)||String(key(a.q)).localeCompare(String(key(b.q))));
  for(const {slot,q} of candidates){
    if(goals.has(slot)||taken.has(key(q)))continue;
    goals.set(slot,q);taken.add(key(q));
  }
}
export function hospitalSupportAssignments(game,primary){
  if(!game.hospital?.questMode)return new Map();
  const old=caches.get(game),now=game.elapsedPlay;
  const entries=Object.entries(game.players).filter(([slot,p])=>ready(p)&&!primary.has(slot)&&p.rescuing==null&&!(survivorLevel(game).rank===3&&p.firstAidPose));
  const signature=entries.map(([s,p])=>s+":"+p.lives+":"+p.items.map(i=>i.id).join(",")).join("|")+";"+[...primary].map(([s,q])=>s+":"+q.floor+":"+q.x+":"+q.z).join("|")+";"+game.hospital.chapter+";"+game.hospital.log.length+";"+game.hospital.used.length+";"+game.drops.length+";"+(game.hospital.event||0);
  if(old?.signature===signature&&now-old.time<.5)return old.goals;
  const goals=new Map(),taken=new Set(),h=game.hospital;
  const visited=old?.chapter===h.chapter?old.visited:new Map();
  for(const [slot,p] of entries){const q=old?.goals.get(slot);if(q?.kind==="prepare"&&p.floor===q.floor&&range(p,q)<1){if(!visited.has(slot))visited.set(slot,new Set());visited.get(slot).add(key(q));}}
  // Visible authored map supplies are finite, and unused heal/supply points
  // never get reserved twice. Don't manufacture a supply by counting a walk.
  const candidates=[];
  const add=(slot,q,score)=>{if(q)candidates.push({slot,q,cost:score});};
  const workerRooms=[...primary].map(([s,q])=>[s,taskRoom(game,q),q]).filter(([,r])=>r);
  const specs=hospitalQuestSpecs(game).filter(q=>!(survivorLevel(game).rank===3&&(game.partner||h.profileId==="standard")&&q.optional)),done=new Set(h.log.map(([c,i])=>"hospital:chapter:"+c+":"+i));
  const openIds=new Set(specs.filter(q=>q.status==="open").map(q=>q.id));
  if(game.installed>=2)done.add("hospital:chapter:2:0");
  for(const [slot,p] of entries){
    const plan=hospitalPlan(game.hospital,p.floor);if(!plan)continue;
    const previous=old?.goals.get(slot);
    const bias=q=>key(previous)===key(q)?-3:0;
    for(const d of game.drops)if(p.items.length<CAPACITY-1&&nearbyDropCandidate(game,p,d)){
      const q={...d,kind:"pickup",support:true,supportKey:"pickup:"+d.item.id};add(slot,q,cost(p,q)+bias(q));
    }
    for(const point of plan.spots){
      if(h.used.includes(point.id)||distance(p,point)>22)continue;
      const heal=hasMedkitCache(game,"hospital:"+point.id)&&p.job==="medic"&&p.items.length<CAPACITY&&!p.items.some(i=>i.type==="medkit");
      const supply=point.kind==="supply"&&point.id%2!==0&&p.items.length<CAPACITY-1&&needs(p,point.id%2?"ward":"light");
      if(!heal&&!supply)continue;
      const q=utilityCandidate(game,p,point,heal?-80:-35);
      if(q)add(slot,q,q.priority+cost(p,q)+bias(q));
    }
    // Assist a real assigned worker by preparing that room's door and
    // lighting. No arbitrary room sweep, no switches toggling back and forth.
    for(const [,r] of workerRooms){
      if(r.floor!==p.floor||cost(p,r)>23)continue;
      for(const d of plan.doors.filter(d=>d.roomCode===r.code&&h.closed[d.id])){
        const q=utilityCandidate(game,p,{...d,kind:"door",door:d.id},-25);
        if(q)add(slot,q,q.priority+cost(p,q)+bias(q));
      }
      if(game.installed>=2&&!h.lights[r.code]){
        const sw=plan.spots.find(q=>q.kind==="switch"&&q.roomCode===r.code);
        if(sw){const q=utilityCandidate(game,p,sw,-15);if(q)add(slot,q,q.priority+cost(p,q)+bias(q));}
      }
    }
    // Briefly prepare an upcoming *public* journal station without trying
    // its locked interaction. This is useful travel, not completed work.
    const assigned=[...primary.values()];
    for(const t of specs.filter(q=>q.status==="locked"&&q.chapter!=null&&q.type!=="bell"&&q.type!=="fuse"&&q.type!=="pickup"&&
        (Array.isArray(q.requires)?q.requires.filter(id=>!done.has(id)).length===1&&q.requires.filter(id=>!done.has(id)).every(id=>openIds.has(id)):q.chapter>=h.chapter&&q.chapter<=h.chapter+1))){
      if(assigned.some(q=>q.floor===t.floor&&range(q,t)<2)||game.installed<2&&t.floor>p.floor)continue;
      const r=taskRoom(game,t),at=r?.entry??t;
      if(!hospitalClear(at.x,at.z,at.floor,game))continue;
      const q={...at,kind:"prepare",support:true,supportKey:"prepare:"+t.id};
      // Only preposition if there's actual remaining travel. A bot that
      // arrives can instead help a different unlocked teammate's work.
      if(!visited.get(slot)?.has(key(q))&&cost(p,q)>2&&cost(p,q)<55)add(slot,q,8+cost(p,q)+bias(q));
    }
    // Give away only a real spare to a visibly nearby bot in need. The
    // receiver may pick up through ordinary use. Never donate the last item
    // or bypass capacity, and never target a human's belt automatically.
    for(const [other,recipient] of entries){
      if(slot===other||recipient.floor!==p.floor||distance(p,recipient)>8||!sight(p,recipient,game)||recipient.items.length>=CAPACITY-1)continue;
      const item=p.items.find(i=>surplus(p,i)&&needs(recipient,i.type));
      if(!item)continue;
      const q={x:recipient.x-Math.sin(recipient.yaw)*.7,z:recipient.z-Math.cos(recipient.yaw)*.7,floor:p.floor,kind:"deliver",support:true,
        supportKey:"deliver:"+other,item,recipient:other};
      if(hospitalClear(q.x,q.z,q.floor,game))add(slot,q,-48+cost(p,q)+bias(q));
    }
    // A watch is assigned to a fixed work access, not a person. It remains
    // a distinct category from actual task/utility progress.
    for(const [worker,t] of primary){
      const r=taskRoom(game,t);
      if(worker===slot||cost(p,r??t)>65)continue;
      const points=watchPoints(game,t);
      if(!points.length)continue;
      const supportKey="watch:"+(r?.code??("route:"+t.route+":"+t.floor+":"+t.x+":"+t.z));
      const prev=previous?.supportKey===supportKey?previous:null;
      let at=prev?points.find(q=>range(q,prev)<.1):points.sort((a,b)=>range(p,a)-range(p,b))[0];
      const arrived=at&&p.floor===at.floor&&range(p,at)<.5;
      const pause=prev?.pause??(arrived?now+3:null);
      if(arrived&&pause!=null&&now>=pause)at=points.filter(q=>range(q,at)>3).sort((a,b)=>range(p,a)-range(p,b))[0]??at;
      if(at)add(slot,{...at,kind:"watch",support:true,supportKey,pause:arrived&&p.floor===at.floor&&range(p,at)<.5?pause:null},70+cost(p,at)+bias({supportKey}));
    }
  }
  candidates.sort((a,b)=>a.cost-b.cost||Number(a.slot)-Number(b.slot)||String(key(a.q)).localeCompare(String(key(b.q))));
  for(const {slot,q} of candidates){
    if(goals.has(slot)||taken.has(key(q)))continue;
    // Never make two bots converge on competing support actions or dedicate
    // a donation recipient to another support movement at the same time.
    if(q.kind==="deliver"&&(goals.has(q.recipient)||taken.has("recipient:"+q.recipient)))continue;
    if(taken.has("recipient:"+slot))continue;
    goals.set(slot,q);taken.add(key(q));
    if(q.kind==="deliver"){taken.add("recipient:"+q.recipient);const p=game.players[q.recipient];goals.set(q.recipient,{x:p.x,z:p.z,floor:p.floor,kind:"receive",support:true,supportKey:"receive:"+slot});}
  }
  fullExitStaging(game,primary,entries,goals,old?.goals);
  caches.set(game,{signature,time:now,goals,chapter:h.chapter,visited});return goals;
}
