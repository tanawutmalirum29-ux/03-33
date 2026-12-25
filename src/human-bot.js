// Survivor bots are ordinary host-owned actors. They generate the same
// movement, use, ward and skill inputs as a human, never edit the world.
import { boost, dark } from "./abilities.js";
import { clear, desk, distance, exit, north, panel, radio, sight, south, waypoint } from "./floor.js";
import { carrying, full, wardCount } from "./inventory.js";
import { cctvDoor, cctvUnlocked } from "./power.js";
import { depth, foot, height, lane, onStair, point, sideOf, stairs, TURN } from "./stairs.js";
import { opened, storageFor } from "./storage.js";
import { actionAt, noteDesk, records, valves, wingRooms } from "./story.js";

// The same room setting controls the ghost and survivors' decision speed.
export const BOT_PROFILES = Object.freeze({
  easy: Object.freeze({ decision:.55, reaction:.52, pace:.76, vision:7, caution:3.3 }),
  normal: Object.freeze({ decision:.25, reaction:.23, pace:.90, vision:10, caution:2.7 }),
  hard: Object.freeze({ decision:.12, reaction:.10, pace:1, vision:12, caution:2.2 }),
});
const minds = new WeakMap();
const objective = type => !["light","ward"].includes(type);
const alive = p => !!p && !p.eliminated;
const xy = (p,q) => Math.hypot(p.x-q.x,p.z-q.z);
const yawTo = (p,q) => Math.atan2(p.x-q.x,p.z-q.z);
const flat = p => ({x:p.x,z:p.z});
const roomPoint = (number, cabinet=false) => {
  const r=desk(number);
  return {x:r.wing+r.side*(cabinet?4:4.55),z:r.z-(cabinet?1.65:0),floor:Math.floor(number/100)};
};
const devicePoint = (part,floor,z=part.z) => ({x:part.x,z,floor});
function memory(game, slot) {
  let team=minds.get(game);
  if (!team) { team={searched:new Set(),brains:new Map()}; minds.set(game,team); }
  let brain=team.brains.get(slot);
  if (!brain) {
    brain={time:0,nextDecision:0,nextSense:0,task:null,avoid:new Map(),heard:null,interactAt:0,
      lastHits:-1,stuck:0,lastX:null,lastZ:null,searchEpoch:""};
    team.brains.set(slot,brain);
  }
  return {team,brain};
}
function inSearchWing(pending, room) {
  // The UI tells survivors only the floor and wing, not the fuse room.
  return pending.some(f=>Math.floor(f.room/100)===Math.floor(room.number/100)&&desk(f.room).wing===room.wing);
}
function tasks(game,slot,p,team) {
  const list=[];
  const add=(key,kind,priority,target,extras={})=>list.push({key,kind,priority,target,...extras});
  const room=(number,kind,priority,storage=false)=>{
    const type=storage?storageFor(number):"drawers";
    add(kind+":"+number,kind,priority,roomPoint(number,type==="cupboards"),{room:number,type});
  };
  // Ground item positions are already visible on the shared journal map.
  // Deliver what we hold first; then recover otherwise stranded objectives.
  if (!full(p) || p.items.some(i=>i.type==="ward")) {
    for(const d of game.drops) if(objective(d.item.type)) add("drop:"+d.item.id,"pickup",80,{x:d.x,z:d.z,floor:d.floor},{id:d.item.id});
  }
  switch (game.stage) {
    case "search": {
      if(carrying(p,"fuse")) add("panel:"+slot,"panel",110,devicePoint(panel,3,north));
      const pending=game.fuses.filter(f=>!f.taken);
      if (!pending.length) break;
      const candidates=[];
      for(const floor of [3,2])for(const wing of [0,14.2])
        candidates.push(...wingRooms(floor,wing).filter(r=>inSearchWing(pending,r)));
      let unexamined=candidates.filter(r=>!team.searched.has(r.number));
      // A previous search might have been interrupted by a teammate.
      // Revisit rooms only after finishing the public search region.
      if(!unexamined.length){
        for(const r of candidates)team.searched.delete(r.number);
        unexamined=candidates;
      }
      if (!carrying(p,"fuse")&&!full(p)) for(const r of unexamined) room(r.number,"search",45,true);
      break;
    }
    case "bells": room(game.order[game.rung],"bell",95); break;
    case "key": if(!full(p))room(game.keyRoom,"key",95,true); break;
    case "case": if(carrying(p,"key"))room(312,"case",110); break;
    case "radio": if(carrying(p,"tape"))add("radio:"+slot,"radio",110,devicePoint(radio,3,south)); break;
    case "evidence":
      if(carrying(p,"log")||carrying(p,"film")) add("fax:"+slot,"fax",110,devicePoint(radio,2,south));
      if(!full(p))for(const [i,n] of game.evidenceRooms.entries())if(!game.found[i])room(n,"collect",95,true);
      break;
    case "fax": if(carrying(p,"log")||carrying(p,"film"))add("fax:"+slot,"fax",110,devicePoint(radio,2,south)); break;
    case "water": for(const [i,n] of valves.entries())if(!game.water[i])room(n,"water",95); break;
    case "pump": add("pump","pump",95,devicePoint(panel,2,north)); break;
    case "exit": add("exit","escape",95,devicePoint(exit,2,south)); break;
  }
  // The journal explicitly lists the five note-room hints. Collect them
  // when a teammate has the higher-priority mission, never delay the exit.
  if(game.stage!=="exit"&&game.stage!=="pump"&&game.seconds>100&&game.ghost.difficulty!=="easy"){
    for(let i=0;i<game.notes.length;i++)if(!game.notes[i])room(i<3?noteDesk(game,i).number:records[i-3],"note",20,true);
  }
  return list;
}
const estimate = (p,q) => xy(p,q)+(p.floor===q.floor?0:16);
function choice(game,slot,p,team,brain) {
  const options=tasks(game,slot,p,team).filter(t=>(brain.avoid.get(t.key)||0)<=brain.time);
  const claimed=new Set(),claimedRooms=new Set();
  for(const [other,b] of team.brains)if(other!==slot&&alive(game.players[other])&&b.task&&b.task.kind!=="support"){
    claimed.add(b.task.key);if(b.task.room)claimedRooms.add(b.task.room);
  }
  // Each survivor may carry a different fuse or piece of evidence; delivery
  // tasks are private and needn't wait for the other carrier.
  const available=options.filter(t=>(!claimed.has(t.key)&&!claimedRooms.has(t.room))||t.priority===110);
  const current=available.find(t=>t.key===brain.task?.key);
  available.sort((a,b)=>b.priority-a.priority||estimate(p,a.target)-estimate(p,b.target)||a.key.localeCompare(b.key));
  if(current&&(!available.length||current.priority>=available[0].priority))return current;
  if(available.length)return available[0];
  // Nobody has an available objective? Stay near a living teammate instead
  // of activating unrelated controls, taking someone's item or crowding a door.
  const others=Object.entries(game.players).filter(([id,q])=>id!==slot&&alive(q));
  others.sort(([,a],[,b])=>Number(a.bot)-Number(b.bot)||estimate(p,a)-estimate(p,b));
  const leader=others.find(([id,q])=>!q.bot||team.brains.get(id)?.task?.kind!=="support")||others[0];
  if(leader)return {key:"support",kind:"support",target:{...flat(leader[1]),floor:leader[1].floor},leader:leader[0]};
  return null;
}
function stairCost(p,t,s) {
  // Distance to the two publicly known landings, with the opposite flight
  // included. The path between them still uses real navigation/collision.
  return xy(p,{x:s.x,z:s.landing})+xy(t,{x:s.x,z:s.landing});
}
function nav(game,p,target,brain) {
  const powered=game.stage!=="search";
  const region = at => onStair(at)||stairs.find(s=>Math.abs(lane(s,at))<1.56&&depth(s,at)>-.77&&depth(s,at)<=TURN+.7);
  const here=region(p), destinationStair=region(target);
  if(here){
    if(p.floor===target.floor){
      // A dropped quest item can be on a flight or at the landing too.
      // Match the proper flight before approaching its real position.
      if(destinationStair===here){
        if(depth(here,p)>3.85&&Math.abs(lane(here,p)-sideOf(p.floor))>.10)return point(here,sideOf(p.floor),TURN);
        return flat(target);
      }
      if(depth(here,p)>3.85&&Math.abs(lane(here,p)-sideOf(p.floor))>.10)return point(here,sideOf(p.floor),TURN);
      return foot(here,p.floor);
    }
    if(depth(here,p)<TURN-.055)return point(here,sideOf(p.floor),TURN);
    return point(here,sideOf(target.floor),TURN);
  }
  if(p.floor!==target.floor){
    let s=stairs.find(s=>s.id===brain.stair&&(powered||s.id==="main"));
    if(!s){
      s=stairs.filter(s=>powered||s.id==="main").sort((a,b)=>stairCost(p,target,a)-stairCost(p,target,b))[0];
      brain.stair=s.id;
    }
    const start=foot(s,p.floor);
    if(xy(p,start)<.075)return point(s,sideOf(p.floor),TURN);
    return waypoint(p,start)||null;
  }
  brain.stair=null;
  if(destinationStair){
    const start=foot(destinationStair,p.floor);
    if(xy(p,start)<.075)return flat(target);
    return waypoint(p,start)||null;
  }
  return waypoint(p,flat(target))||null;
}
function visibleThreat(game,p,profile) {
  const g=game.ghost;
  if(!g.active||g.delay||g.stun||distance(g,p)>Math.min(profile.vision,p.job==="blind"?5.5:Infinity)||!sight(g,p))return false;
  if (!cctvUnlocked(game)&&p.floor===2&&g.floor===2&&(p.x-cctvDoor.x)*(g.x-cctvDoor.x)<0) {
    const t=(cctvDoor.x-p.x)/(g.x-p.x);
    if(Math.abs(p.z+t*(g.z-p.z)-cctvDoor.z)<cctvDoor.d/2)return false;
  }
  // In the open, close footsteps are audible. Farther away, only react
  // to the part of the corridor currently in the survivor's view cone.
  return distance(p,g)<3.8||Math.cos(yawTo(p,g)-p.yaw)>.38;
}
function evade(game,p,g,goal) {
  const away=yawTo(g,p);
  let best=null,score=-Infinity;
  for(const angle of [0, .7,-.7,1.3,-1.3,1.8,-1.8]){
    const yaw=away+angle,at={x:p.x-Math.sin(yaw)*1.4,z:p.z-Math.cos(yaw)*1.4};
    if(!clear(at.x,at.z,p.floor,game.stage!=="search",cctvUnlocked(game)))continue;
    const mid={x:(p.x+at.x)/2,z:(p.z+at.z)/2};
    if(!clear(mid.x,mid.z,p.floor,game.stage!=="search",cctvUnlocked(game)))continue;
    const n=xy(at,g)*3-(goal?xy(at,goal)*.35:0);
    if(n>score){best=at;score=n;}
  }
  return best;
}
function forAction(game,p,task,brain,team,input) {
  if(task.kind==="support")return false;
  const storage=["search","key","collect","note"].includes(task.kind);
  input.pitch=task.kind==="pickup"?-1.12:storage?(task.type==="lowerDrawers"?-1.15:-.6):0;
  if(task.room){
    const r=desk(task.room);
    const prop=task.type==="cupboards"?{x:r.wing+r.side*3.4,z:r.z-3.1}:r;
    input.yaw=yawTo(p,prop);
  } else {
    const prop=task.kind==="panel"||task.kind==="pump"?panel:task.kind==="radio"||task.kind==="fax"?radio:task.kind==="escape"?exit:task.target;
    if(xy(p,prop)>.04)input.yaw=yawTo(p,prop);
  }
  // Resolve the exact same prompt the host will see after turning.
  // This is a look-only copy; never mutate the actual actor from AI.
  const action=actionAt(game,{...p,yaw:input.yaw,pitch:input.pitch});
  if(brain.time<brain.interactAt)return true;
  let use=false;
  if(task.kind==="pickup"){
    if(full(p)){
      const ward=p.items.find(i=>i.type==="ward");
      if(ward) input.drop=ward.id;
    }else if(action?.kind==="pickup"){
      // Pick the actual visible prompt, not a nominated item through another
      // object. An overlapping quest drop can be recovered as well.
      if(action.id===task.id||game.drops.some(d=>d.item.id===action.id&&objective(d.item.type)))use=action.id;
    }
  }else if(storage){
    if(action?.kind==="toggle"&&action.number===task.room&&action.type===task.type){
      if(!opened(game,task.type,task.room))use=true;
      else if(task.kind==="search")team.searched.add(task.room);
    }else if(task.kind==="search"&&["fuse","note","ward"].includes(action?.kind))use=true;
    else if(task.kind==="search"&&action?.kind==="locked")team.searched.add(task.room);
    else if(action?.kind===task.kind)use=true;
  }else if(action?.kind===task.kind&&(task.kind!=="bell"||action.room===task.room)&&
      (task.kind!=="water"||valves[action.i]===task.room))use=true;
  if(use||input.drop){input.use=use;brain.interactAt=brain.time+.22;return true;}
  if(task.kind==="search"&&team.searched.has(task.room)){
    brain.task=null;brain.nextDecision=0;return true;
  }
  // A newly dropped item, teammate, or changed prompt may invalidate this
  // exact interaction. Re-plan; never synthesize a hidden interaction.
  brain.avoid.set(task.key,brain.time+1.2);
  brain.task=null;brain.nextDecision=0;
  return true;
}
function steer(p,goal,input,dt,rules,pace) {
  if(!goal)return;
  const dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz);
  if(d<.015)return;
  const speed=(input.run?rules.sprint:rules.walk)*boost(p);
  const amount=Math.min(pace,d/Math.max(.00001,speed*dt));
  const sx=dx/d*amount,sz=dz/d*amount;
  input.forward=-Math.sin(input.yaw)*sx-Math.cos(input.yaw)*sz;
  input.right=Math.cos(input.yaw)*sx-Math.sin(input.yaw)*sz;
}
export function survivorInput(game,slot,p,dt,rules) {
  const input={yaw:p.yaw,pitch:0,forward:0,right:0,run:false,light:carrying(p,"light"),use:false,ward:false,skill:false,drop:false,channel:false};
  if(!p.bot||p.eliminated)return input;
  const {team,brain}=memory(game,slot);
  const profile=BOT_PROFILES[game.ghost.difficulty]||BOT_PROFILES.normal;
  brain.time+=dt;
  if(brain.lastHits!==p.hits){
    brain.lastHits=p.hits;brain.task=null;brain.nextDecision=0;brain.stair=null;brain.stuck=0;brain.heard=null;
  }
  if(p.hidden||p.camera!=null){input.use=true;return input;}
  if(brain.time>=brain.nextDecision||!brain.task){
    const next=choice(game,slot,p,team,brain);
    if(next?.key!==brain.task?.key){brain.stair=null;brain.stuck=0;}
    brain.task=next;brain.nextDecision=brain.time+profile.decision;
  }
  const task=brain.task;
  if(task?.kind==="support"){
    const leader=game.players[task.leader];
    if(!alive(leader)){brain.task=null;brain.nextDecision=0;}
    else task.target={...flat(leader),floor:leader.floor};
  }
  let goal=task?.target;
  const reached=goal&&p.floor===goal.floor&&xy(p,goal)<(task.kind==="support"?2.8+Number(slot)*.37:.10);
  let at=reached?null:goal&&nav(game,p,goal,brain);
  if(at&&xy(p,at)>.015)input.yaw=yawTo(p,at);
  input.run=!!at&&profile.pace>=.85&&(!game.ghost.active||xy(p,at)>2.5);
  const g=game.ghost;
  if(brain.time>=brain.nextSense){
    if(visibleThreat(game,p,profile))brain.heard={x:g.x,z:g.z,floor:g.floor,at:brain.time};
    else brain.heard=null;
    brain.nextSense=brain.time+profile.reaction;
  }
  const threat=brain.heard&&g.active&&!g.delay&&!g.stun&&brain.time-brain.heard.at<=profile.reaction+.05?brain.heard:null;
  if(threat){
    const d=distance(p,threat),canStop=input.light&&!dark(g,p)||g.type==="doll";
    const approach=at&&xy(at,threat)<xy(p,threat)-.15;
    input.yaw=yawTo(p,threat);
    input.pitch=Math.max(-.55,Math.min(.55,Math.atan2(height(threat)-height(p),Math.max(.1,xy(p,threat)))));
    if(wardCount(p)&&!p.shield&&d<(canStop?(approach?3.3:1.45):4.4))input.ward=true;
    if(!canStop&&!p.shield&&!input.ward&&d<profile.caution){
      at=evade(game,p,threat,goal)||at;
    }
    input.run=!!at;
    // Don't blindly reach for a control while the threat is closing.
    if(reached&&d<profile.caution&&!p.shield&&!input.ward){
      at=evade(game,p,threat,null);input.run=!!at;goal=null;
    }
    if(!p.recharge){
      if(p.job==="medic"&&d<5.5||p.job==="runner"||p.job==="blind"||p.job==="guard")input.skill=true;
    }
  }else if(!p.recharge&&at&&p.job==="runner"&&xy(p,at)>4&&game.ghost.active)input.skill=true;
  if(reached&&goal&&(!threat||p.shield||input.ward||distance(p,threat)>=profile.caution)){
    forAction(game,p,task,brain,team,input);
  }else steer(p,at,input,dt,rules,profile.pace);
  if(at&&xy(p,at)>.25){
    if(brain.lastX!==null&&Math.hypot(p.x-brain.lastX,p.z-brain.lastZ)<.006)brain.stuck+=dt;else brain.stuck=0;
    if(brain.stuck>2&&task){brain.avoid.set(task.key,brain.time+2.5);brain.task=null;brain.stair=null;brain.nextDecision=0;brain.stuck=0;}
  }else brain.stuck=0;
  brain.lastX=p.x;brain.lastZ=p.z;
  return input;
}
