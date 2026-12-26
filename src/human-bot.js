import { ghostListeningMultiplier, helpSeconds } from "./survivor-perks.js";
import { questEnabled,questBotRequest } from "./quest-work.js";
import { ECHO } from "./echo.js";
import { isCloaked, dashProtected, cloakShadowHint, cloakSound, normalStepCue } from "./ghost-powers.js";
import { attackRules, swinging } from "./ghost-combat.js";
import { archiveRequired, archiveWatching } from "./archive.js";
// Survivor bots are ordinary host-owned actors. They generate the same
// movement, use, ward and skill inputs as a human, never edit the world.
import { canRescue, repeatedRescue, RESCUE_RULES, standing } from "./rescue.js";
import { DOOR_RULES, blockingDoor, doorApproach, roomDoorAction } from "./room-door.js";
import { pendingClue, nextValve } from "./investigation.js";
import { footstepMultiplier, goldProtected } from "./ghost-perks.js";
import { boost, guardCanStun } from "./abilities.js";
import { clear, desk, distance, exit, north, panel, radio, sight, south, waypoint, roomsOn, walkingDistance } from "./floor.js";
import { carrying, full, lightCharge, usableLight, wardCount } from "./inventory.js";
import { cctvUnlocked } from "./power.js";
import { depth, foot, height, lane, onStair, point, sideOf, stairs, TURN } from "./stairs.js";
import { opened, storageFor, hideable, locker } from "./storage.js";
import { actionAt, noteDesk, records, valves, wingRooms } from "./story.js";

// The same room setting controls the ghost and survivors' decision speed.
export const BOT_PROFILES = Object.freeze({
  easy: Object.freeze({ decision:.55, reaction:.52, pace:.76, vision:7, caution:3.3 }),
  normal: Object.freeze({ decision:.25, reaction:.23, pace:.90, vision:10, caution:2.7 }),
  hard: Object.freeze({ decision:.12, reaction:.10, pace:1, vision:12, caution:2.2 }),
});
const minds = new WeakMap();
const objective = type => !["light","ward"].includes(type);
const alive = p => standing(p);
const xy = (p,q) => Math.hypot(p.x-q.x,p.z-q.z);
const yawTo = (p,q) => Math.atan2(p.x-q.x,p.z-q.z);
const flat = p => ({x:p.x,z:p.z});
const charge=p=>p.items.filter(i=>i.type==="light").reduce((sum,i)=>sum+lightCharge(i),0);
function spareToDrop(p){
  return p.items.find(i=>i.type==="light"&&!lightCharge(i))||
    (wardCount(p)>1?p.items.find(i=>i.type==="ward"):null)||
    (p.items.filter(i=>i.type==="light").length>1?p.items.filter(i=>i.type==="light").sort((a,b)=>lightCharge(a)-lightCharge(b))[0]:null)||
    p.items.find(i=>i.type==="ward");
}
const workSlot=p=>!full(p)||!!spareToDrop(p);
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
      lastHits:-1,stuck:0,lastX:null,lastZ:null,searchEpoch:"",detour:null};
    team.brains.set(slot,brain);
  }
  return {team,brain};
}
function inSearchWing(pending, room) {
  // The UI tells survivors only the floor and wing, not the fuse room.
  return pending.some(f=>Math.floor(f.room/100)===Math.floor(room.number/100)&&desk(f.room).wing===room.wing);
}
function tasks(game,slot,p,team,rules) {
  const list=[];
  const add=(key,kind,priority,target,extras={})=>list.push({key,kind,priority,target,...extras});
  if(game.rescuePilot)for(const [id,q] of Object.entries(game.players)){
    if(!q.downed||q.eliminated||q===p||q.downed.remaining+1e-9<helpSeconds(p,RESCUE_RULES.help))continue;
    // Respect an actual ongoing rescue (including a human helper).
    const assisting=game.players[q.downed.helper];
    if(assisting&&assisting!==p&&assisting.rescuing===id&&canRescue(game,assisting,q))continue;
    if(repeatedRescue(q)){
      // Don't send bots back across the building repeatedly for someone
      // who hasn't left their previous rescue site. A nearby free bot
      // can still help; active quest carriers keep progressing.
      if(!canRescue(game,p,q))continue;
      add("rescue:"+id,"rescue",35,{x:q.x,z:q.z,floor:q.floor},{rescueSlot:id});
    }else{
      // Even at full sprint the bot can't reach the person with enough
      // time left. This is only a conservative lower bound.
      if((Math.max(0,xy(p,q)-RESCUE_RULES.reach)/(rules.sprint*boost({...p,power:1})))+helpSeconds(p,RESCUE_RULES.help)>q.downed.remaining)continue;
      add("rescue:"+id,"rescue",130,{x:q.x,z:q.z,floor:q.floor},{rescueSlot:id});
    }
  }
  const room=(number,kind,priority,storage=false)=>{
    const type=storage?storageFor(number):"drawers";
    add(kind+":"+number,kind,priority,roomPoint(number,type==="cupboards"),{room:number,type});
  };
  // Ground item positions are already visible on the shared journal map.
  // Deliver what we hold first; then recover otherwise stranded objectives.
  if (!full(p) || p.items.some(i=>i.type==="ward"||i.type==="light"&&lightCharge(i)===0) || questEnabled(game)&&workSlot(p)) {
    for(const d of game.drops) {
      const low=charge(p)<65, nearby=d.floor===p.floor&&xy(p,d)<7;
      const backup=d.item.type==="light"&&lightCharge(d.item)>0&&(!usableLight(p)||questEnabled(game)&&low&&nearby)&&
        (!questEnabled(game)||!full(p)||p.items.some(i=>i.type==="light"&&!lightCharge(i))||wardCount(p)>1);
      const reserve=!!game.investigation&&d.item.type==="ward"&&!wardCount(p)&&d.floor===p.floor&&xy(p,d)<(questEnabled(game)?8:6)&&
        (!questEnabled(game)||p.items.length<3);
      const priority=questEnabled(game)?backup?(!usableLight(p)?106:104):reserve?96:109:backup?86:reserve?78:80;
      if(objective(d.item.type)||backup||reserve)add("drop:"+d.item.id,"pickup",priority,{x:d.x,z:d.z,floor:d.floor},{id:d.item.id});
    }
  }
  const addNotes=()=>{
    // Optional collectables should not outrank the story under chase
    // pressure. In the active round idle teammates support the primary.
    if(questEnabled(game)&&game.ghost.active&&game.seconds<180)return;
    if(game.stage!=="exit"&&game.stage!=="pump"&&game.seconds>100&&game.ghost.difficulty!=="easy")
      for(let i=0;i<game.notes.length;i++)if(!game.notes[i])room(i<3?noteDesk(game,i).number:records[i-3],"note",20,true);
  };
  if(archiveRequired(game)){
    // A watcher can finish the recording without another person crowding
    // the terminal. If they leave or get caught, another bot can take over.
    if(!Object.values(game.players).some(q=>q!==p&&archiveWatching(q)&&!q.downed&&!q.eliminated))
      room(210,"camera",105);
    addNotes();return list;
  }
  const clue=pendingClue(game);
  if(clue){
    room(clue.room,"clue",100,true);
    addNotes();return list;
  }
  switch (game.stage) {
    case "search": {
      const pending=game.fuses.filter(f=>!f.taken);
      const oneCarry=questEnabled(game)&&Object.values(game.players).filter(alive).length===1&&
        p.items.filter(i=>i.type==="fuse").length===1&&pending.length&&workSlot(p);
      if(carrying(p,"fuse"))add("panel:"+slot,"panel",oneCarry?43:110,devicePoint(panel,3,north));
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
      if ((!carrying(p,"fuse")||oneCarry)&&(!full(p)||questEnabled(game)&&workSlot(p)))for(const r of unexamined)
        room(r.number,"search",questEnabled(game)&&Math.floor(r.number/100)===p.floor?58:45,true);
      break;
    }
    case "bells": room(game.order[game.rung],"bell",95); break;
    case "key": if(!full(p)||questEnabled(game)&&workSlot(p))room(game.keyRoom,"key",95,true); break;
    case "case": if(carrying(p,"key"))room(312,"case",110); break;
    case "radio": if(carrying(p,"tape"))add("radio:"+slot,"radio",110,devicePoint(radio,3,south)); break;
    case "evidence":
      if(carrying(p,"log")||carrying(p,"film")){
        const another=questEnabled(game)&&!full(p)&&game.evidenceRooms.some((n,i)=>!game.found[i]&&Math.floor(n/100)===p.floor);
        add("fax:"+slot,"fax",another?93:110,devicePoint(radio,2,south));
      }
      if(!full(p)||questEnabled(game)&&workSlot(p))for(const [i,n] of game.evidenceRooms.entries())if(!game.found[i])room(n,"collect",95,true);
      break;
    case "fax": if(carrying(p,"log")||carrying(p,"film"))add("fax:"+slot,"fax",110,devicePoint(radio,2,south)); break;
    case "water": for(const [i,n] of valves.entries())if(!game.water[i]&&(nextValve(game)==null||nextValve(game)===n))room(n,"water",95); break;
    case "pump": add("pump","pump",95,devicePoint(panel,2,north)); break;
    case "exit": add("exit","escape",95,devicePoint(exit,2,south)); break;
  }
  // The journal explicitly lists the five note-room hints. Collect them
  // when a teammate has the higher-priority mission, never delay the exit.
  addNotes();
  return list;
}
const estimate = (p,q) => xy(p,q)+(p.floor===q.floor?0:16);
function choice(game,slot,p,team,brain,rules) {
  const options=tasks(game,slot,p,team,rules).filter(t=>(brain.avoid.get(t.key)||0)<=brain.time);
  const claimed=new Set(),claimedRooms=new Set();
  for(const [other,b] of team.brains)if(other!==slot&&alive(game.players[other])&&b.task&&b.task.kind!=="stay"&&b.task.kind!=="escort"&&!(b.threatSince!=null&&b.time-b.threatSince>1.8)){
    claimed.add(b.task.key);if(b.task.room)claimedRooms.add(b.task.room);
  }
  // Each survivor may carry a different fuse or piece of evidence; delivery
  // tasks are private and needn't wait for the other carrier.
  const available=options.filter(t=>(!claimed.has(t.key)&&!claimedRooms.has(t.room))||t.priority===110);
  const current=available.find(t=>t.key===brain.task?.key);
  available.sort((a,b)=>b.priority-a.priority||estimate(p,a.target)-estimate(p,b.target)||a.key.localeCompare(b.key));
  const mandatory=questEnabled(game)&&game.ghost.active?available.filter(t=>t.priority>=45):available;
  if(current&&(mandatory.includes(current)||!questEnabled(game))&&(!mandatory.length||current.priority>=mandatory[0].priority))return current;
  if(mandatory.length)return mandatory[0];
  // One autonomous escort can protect another bot who is genuinely
  // completing a quest. Never escort a human or another escort/standby.
  const covered=new Set([...team.brains.entries()].filter(([id,b])=>id!==slot&&b.task?.kind==="escort").map(([,b])=>b.task.leader));
  const leaders=[...team.brains.entries()].filter(([id,b])=>id!==slot&&game.players[id]?.bot&&alive(game.players[id])&&
    b.task&&b.task.priority>=45&&!covered.has(id));
  leaders.sort(([a],[b])=>estimate(p,game.players[a])-estimate(p,game.players[b]));
  if(leaders.length){
    const leader=leaders[0][0],q=game.players[leader];
    return {key:"escort:"+leader,kind:"escort",target:{...flat(q),floor:q.floor},leader};
  }
  if(available.length)return available[0];
  // No unclaimed objective currently exists. Secure a fixed point near
  // the public mission, never a player's position. Different bots get
  // different points. Re-plan only if the mission stage changes or danger
  // forces ordinary movement away; do not trail a survivor.
  const stageKey=game.stage+":"+(game.investigation?.records?.length||0)+":"+game.rung;
  if(brain.task?.kind==="stay"&&brain.task.phase===stageKey)return brain.task;
  const objectiveTarget=options.filter(q=>q.priority>=45).sort((a,b)=>b.priority-a.priority||estimate(p,a.target)-estimate(p,b.target))[0]?.target;
  const hint=game.stage==="case"?roomPoint(312):game.stage==="radio"?devicePoint(radio,3,south):
    game.stage==="fax"?devicePoint(radio,2,south):game.stage==="pump"?devicePoint(panel,2,north):
    game.stage==="exit"?devicePoint(exit,2,south):null;
  const anchor=objectiveTarget||hint;
  const occupied=Object.values(game.players).filter(q=>q!==p&&alive(q));
  const seenGhost=game.ghost.active&&!game.ghost.delay&&sight(p,game.ghost,game)?game.ghost:null;
  const reserved=[...team.brains.entries()].filter(([id,b])=>id!==slot&&b.task?.kind==="stay").map(([,b])=>b.task.target);
  let candidates=[0,14.2].flatMap(x=>[-18,-11,-4,1].map(z=>({x,z,floor:anchor?.floor??p.floor})));
  if(anchor){
    const x=anchor.x<7.1?0:14.2;
    candidates.push(...[-4,-2.6,2.6,4].map(dz=>({x,z:Math.max(-19.5,Math.min(1.5,anchor.z+dz)),floor:anchor.floor})));
  }
  candidates=candidates.filter(q=>clear(q.x,q.z,q.floor,game.stage!=="search",cctvUnlocked(game),game)&&
    (!seenGhost||seenGhost.floor!==q.floor||xy(seenGhost,q)>5)&&!occupied.some(a=>a.floor===q.floor&&xy(a,q)<2.3)&&!reserved.some(a=>a.floor===q.floor&&xy(a,q)<2.3));
  candidates.sort((a,b)=>anchor?(estimate(a,anchor)+.35*estimate(p,a))-(estimate(b,anchor)+.35*estimate(p,b)):estimate(p,a)-estimate(p,b));
  const target=candidates[0]||{...flat(p),floor:p.floor};
  return {key:"standby:"+slot+":"+stageKey,kind:"stay",phase:stageKey,target};

}
function stairCost(p,t,s,adaptive=false) {
  // Distance to the two publicly known landings, with the opposite flight
  // included. The path between them still uses real navigation/collision.
  if(adaptive){
    const start=walkingDistance(p,{x:s.x,z:s.landing,floor:p.floor}),end=walkingDistance({...foot(s,t.floor),floor:t.floor},t);
    if(Number.isFinite(start+end))return start+end;
  }
  return xy(p,{x:s.x,z:s.landing})+xy(t,{x:s.x,z:s.landing});
}
// The foot at depth -.85 and the stair region starting at -.77 must
// overlap, or a short step can turn back toward the foot on every tick.
const STAIR_ENTRY_RADIUS = .10;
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
      s=stairs.filter(s=>powered||s.id==="main").sort((a,b)=>stairCost(p,target,a,questEnabled(game))-stairCost(p,target,b,questEnabled(game)))[0];
      brain.stair=s.id;
    }
    const start=foot(s,p.floor);
    if(xy(p,start)<STAIR_ENTRY_RADIUS)return point(s,sideOf(p.floor),TURN);
    return waypoint(p,start)||null;
  }
  brain.stair=null;
  if(destinationStair){
    const start=foot(destinationStair,p.floor);
    if(xy(p,start)<STAIR_ENTRY_RADIUS)return flat(target);
    return waypoint(p,start)||null;
  }
  return waypoint(p,flat(target))||null;
}
function visibleThreat(game,p,profile) {
  const g=game.ghost;
  if(!g.active||g.delay||g.stun||isCloaked(g)||distance(g,p)>(p.job==="blind"?Math.max(ECHO.ghostRange,profile.vision):profile.vision)||!sight(g,p,game))return false;
  // In the open, close footsteps are audible. Farther away, only react
  // to the part of the corridor currently in the survivor's view cone.
  return distance(p,g)<3.8*footstepMultiplier(g)*ghostListeningMultiplier(p)||Math.cos(yawTo(p,g)-p.yaw)>.38;
}
function segmentClearance(a,b,threat) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((threat.x-a.x)*dx+(threat.z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(a.x+dx*t-threat.x,a.z+dz*t-threat.z);
}
function stationaryDetour(game,p,g,goal) {
  if (!goal||p.floor!==g.floor) return null;
  const len=xy(g,goal);
  if(len<1.45)return null;
  const dx=(goal.x-g.x)/len,dz=(goal.z-g.z)/len;
  const walkable=(a,b)=>{
    const n=Math.max(1,Math.ceil(xy(a,b)/.18));
    for(let i=1;i<=n;i++){
      const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
      if(!clear(x,z,p.floor,game.stage!=="search",cctvUnlocked(game),game))return false;
    }
    return true;
  };
  const choices=[];
  // Commit to one side before passing a motionless threat; choosing a
  // heading anew every frame can oscillate at the capture-radius boundary.
  for(const side of [-1,1]){
    const offset={x:-dz*side*1.43,z:dx*side*1.43};
    const a={x:g.x+offset.x-dx*1.55,z:g.z+offset.z-dz*1.55};
    const b={x:g.x+offset.x+dx*1.55,z:g.z+offset.z+dz*1.55};
    if(!walkable(p,a)||!walkable(a,b)||segmentClearance(p,a,g)<Math.min(xy(p,g),1.25)-.025)continue;
    choices.push({points:[a,b],score:xy(p,a)+xy(b,goal),x:g.x,z:g.z,floor:g.floor});
  }
  return choices.sort((a,b)=>a.score-b.score)[0]||null;
}
function fleeOrDodge(game,p,g,goal,clearance) {
  // In a corridor a motionless ghost need not be an impassable roadblock.
  // Sample real walkable steps around its contact radius. A moving ghost
  // warrants more distance; if no safe route exists back away instead.
  const desired=goal?yawTo(p,goal):yawTo(g,p);
  let best=null,score=-Infinity;
  for(const angle of [0,.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4,1.75,-1.75,2.3,-2.3,Math.PI]){
    const yaw=desired+angle,at={x:p.x-Math.sin(yaw)*1.15,z:p.z-Math.cos(yaw)*1.15};
    if(!clear(at.x,at.z,p.floor,game.stage!=="search",cctvUnlocked(game),game))continue;
    const mid={x:(p.x+at.x)/2,z:(p.z+at.z)/2};
    if(!clear(mid.x,mid.z,p.floor,game.stage!=="search",cctvUnlocked(game),game))continue;
    const current=xy(p,g),end=xy(at,g),nearest=segmentClearance(p,at,g);
    // If already inside the preferred buffer, a direction is safe only
    // if it immediately leads outward rather than cutting through.
    if(nearest<Math.min(current,clearance)-.025||end<Math.min(current+.18,clearance))continue;
    const n=(goal?-xy(at,goal):0)+Math.min(end,clearance+1.5)*(g.moving?1.65:.16);
    if(n>score){best=at;score=n;}
  }
  return best;
}
// Choose a real navigable refuge rather than turn anew at every one-metre
// local sample. The bot only uses the position of a ghost it recently saw.
function refuge(game,p,g,goal,brain){
  const candidates=[0,14.2].flatMap(x=>[-21.4,-17,-11,-4,1,3.4].map(z=>({x,z,floor:p.floor})));
  for(const r of roomsOn(p.floor).filter(r=>hideable(r.number))){
    const l=locker(r.number);candidates.push({x:l.x,z:l.z+.94,floor:p.floor,hide:r.number});
  }
  let best=null,bestScore=-Infinity;
  const current=xy(p,g);
  for(const t of candidates){
    if(xy(p,t)<3||!clear(t.x,t.z,t.floor,game.stage!=="search",cctvUnlocked(game),game))continue;
    const first=nav(game,p,t,{});if(!first||xy(p,first)<.12)continue;
    const span=Math.min(1.5,xy(p,first)),a={x:p.x+(first.x-p.x)*span/xy(p,first),z:p.z+(first.z-p.z)*span/xy(p,first)};
    if(segmentClearance(p,a,g)<Math.min(current,1.6)-.06||xy(a,g)<Math.min(current+.03,2.8))continue;
    const travel=walkingDistance(p,t),ghostTravel=walkingDistance(g,t);
    if(!Number.isFinite(travel)||!Number.isFinite(ghostTravel))continue;
    const cover=!sight({...g,floor:p.floor},t,game);
    // A hidden refuge is useful only if it can be reached before the
    // pursuer. Prefer actual cover and relative route advantage.
    const score=Math.min(9,ghostTravel-travel)+Math.min(8,xy(t,g))*.45+(cover?3:0)+(t.hide&&cover?7:0)-travel*.12-(goal?xy(goal,t)*.035:0);
    if(score>bestScore){best=t;bestScore=score;}
  }
  return best;
}
function dodgeSwing(game,p,g,threat,rules){
  const r=attackRules(g),yaw=g.attack?.yaw;
  if(!Number.isFinite(yaw))return null;
  const lead=Math.max(0,Math.min(1.5,(g.attack.remaining||0)*rules.ghostSprint));
  const predicted={x:g.x+Math.sin(yaw)*lead,z:g.z+Math.cos(yaw)*lead};
  const limit=Math.cos(r.angle*Math.PI/360);
  let best=null,score=-Infinity;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,x=p.x+Math.sin(a)*1.12,z=p.z+Math.cos(a)*1.12;
    const at={x,z,floor:p.floor};
    if(!clear(x,z,p.floor,game.stage!=="search",cctvUnlocked(game),game)||
      !clear((x+p.x)/2,(z+p.z)/2,p.floor,game.stage!=="search",cctvUnlocked(game),game))continue;
    const d=Math.hypot(x-predicted.x,z-predicted.z)||.01;
    const dot=((x-predicted.x)*Math.sin(yaw)+(z-predicted.z)*Math.cos(yaw))/d;
    const n=Math.max(d-r.reach,(limit-dot)*1.8)+Math.min(2,xy(at,threat))*.12;
    if(n>score){score=n;best=at;}
  }
  return best;
}
// Kept as a compatibility query for older clients; no assistant mode.
export const assistantMode = () => false;
function forAction(game,slot,p,task,brain,team,input) {
  if(["escort","stay"].includes(task.kind))return false;
  const storage=["search","key","collect","note","clue"].includes(task.kind);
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
  if(questEnabled(game)&&full(p)&&["search","key","collect"].includes(task.kind)){
    const spare=spareToDrop(p);
    if(spare){input.drop=spare.id;brain.interactAt=brain.time+.22;return true;}
  }
  if(task.kind==="pickup"){
    if(full(p)){
      const spare=questEnabled(game)?spareToDrop(p):p.items.find(i=>i.type==="light"&&lightCharge(i)===0)||p.items.find(i=>i.type==="ward");
      if(spare) input.drop=spare.id;
    }else if(action?.kind==="pickup"){
      // Pick the actual visible prompt, not a nominated item through another
      // object. An overlapping quest drop can be recovered as well.
      if(action.id===task.id||game.drops.some(d=>d.item.id===action.id&&objective(d.item.type)))use=action.id;
    }
  }else if(storage){
    if(action?.kind==="toggle"&&action.number===task.room&&action.type===task.type){
      if(!opened(game,task.type,task.room))use=true;
      else if(task.kind==="search")team.searched.add(task.room);
    }else if(task.kind==="search"&&["fuse","note","ward"].includes(action?.kind)){
      if(questEnabled(game)&&(action.kind==="note"||action.kind==="ward"&&(wardCount(p)>0||p.items.length>=3)))team.searched.add(task.room);
      else use=true;
    }
    else if(task.kind==="search"&&action?.kind==="locked")team.searched.add(task.room);
    else if(action?.kind===task.kind)use=true;
  }else if(action?.kind===task.kind&&(task.kind!=="rescue"||action.slot===task.rescueSlot)&&(task.kind!=="bell"||action.room===task.room)&&
      (task.kind!=="water"||valves[action.i]===task.room))use=true;
  if(use||input.drop){input.use=p.questPose&&questEnabled(game)?questBotRequest(game,p):use;brain.interactAt=brain.time+.22;return true;}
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
  const speed=(input.run?rules.sprint:rules.walk)*boost(p,input.run);
  const amount=Math.min(pace,d/Math.max(.00001,speed*dt));
  const sx=dx/d*amount,sz=dz/d*amount;
  input.forward=-Math.sin(input.yaw)*sx-Math.cos(input.yaw)*sz;
  input.right=Math.cos(input.yaw)*sx-Math.sin(input.yaw)*sz;
}
export function survivorInput(game,slot,p,dt,rules) {
  const input={yaw:p.yaw,pitch:0,forward:0,right:0,run:false,light:false,use:false,ward:false,skill:false,drop:false,channel:false};
  if(!p.bot||p.eliminated||p.downed)return input;
  const profile=BOT_PROFILES[game.ghost.difficulty]||BOT_PROFILES.normal;
  if(p.rescuing!=null&&canRescue(game,p,game.players[p.rescuing])){
    // Don't abandon a teammate simply because the ghost is somewhere on
    // the map. If it actually approaches, protect the pair or step away.
    const g=game.ghost;
    if(visibleThreat(game,p,profile)){
      const d=distance(p,g);
      input.yaw=yawTo(p,g);
      input.pitch=Math.max(-.55,Math.min(.55,Math.atan2(height(g)-height(p),Math.max(.1,xy(p,g)))));
      input.light=usableLight(p);
      const guardReady=guardCanStun(game,{...p,yaw:input.yaw});
      const medicReady=!p.recharge&&p.job==="medic"&&d<5.5;
      input.skill=guardReady||medicReady;
      const danger=d<(g.motion>.18?profile.caution+.8:swinging(g)?attackRules(g).reach+.3:1.4);
      if(wardCount(p)&&!g.stunRest&&!dashProtected(g)&&!goldProtected(g)&&!p.shield&&!input.skill&&danger)input.ward=true;
      if(danger&&!p.shield&&!input.skill&&!input.ward&&(!input.light||g.beamRest||dashProtected(g)||goldProtected(g))){
        const threat={x:g.x,z:g.z,floor:g.floor,moving:g.motion>.18};
        const at=fleeOrDodge(game,p,threat,null,profile.caution+.55);
        input.run=!!at;
        steer(p,at,input,dt,rules,1);
      }
    }
    return input;
  }
  const {team,brain}=memory(game,slot);
  brain.time+=dt;
  if(brain.lastHits!==p.hits){
    brain.lastHits=p.hits;brain.task=null;brain.nextDecision=0;brain.stair=null;brain.stuck=0;brain.heard=null;brain.detour=null;brain.escape=null;
  }
  if(p.hidden){
    if(!questEnabled(game)||p.hideTime>=Math.min(p.quiet||12,9)&&!visibleThreat(game,p,profile)||p.hideTime>(p.quiet||17)-1){
      input.use=true;brain.escape=null;brain.nextDecision=0;
    }
    return input;
  }
  if(p.camera!=null){
    if(archiveRequired(game)){if(!archiveWatching(p))input.channel=2;}
    else input.use=true;
    return input;
  }
  const shadow=questEnabled(game)?cloakShadowHint(game,p):null;
  const unseenNear=questEnabled(game)?cloakSound(game,p):null;
  const escortNearby=questEnabled(game)&&Object.values(game.players).some(q=>q!==p&&standing(q)&&q.floor===p.floor&&distance(p,q)<5&&sight(p,q,game)&&q.light&&usableLight(q));
  // During an active minigame, use the same checked choice tokens as a
  // player. Keep the original interaction view, and don't force the bot
  // to stay if the ghost is about to land a hit; moving cancels the session.
  if(questEnabled(game)&&p.questPose&&
      !(shadow||unseenNear?.distance<=2||visibleThreat(game,p,profile)&&!p.shield&&
        (distance(p,game.ghost)<2.7||swinging(game.ghost)||!escortNearby&&game.ghost.motion>.18&&distance(p,game.ghost)<profile.caution+2.5&&
        ((p.x-game.ghost.x)*Math.sin(game.ghost.yaw)+(p.z-game.ghost.z)*Math.cos(game.ghost.yaw))>0))){
    input.pitch=p.pitch;
    input.use=questBotRequest(game,p);
    if(game.team)p.botTask={kind:"quest",label:"กำลังทำภารกิจ"};
    return input;
  }
  if(brain.time>=brain.nextDecision||!brain.task){
    const next=choice(game,slot,p,team,brain,rules);
    if(next?.key!==brain.task?.key){brain.stair=null;brain.stuck=0;brain.detour=null;}
    brain.task=next;brain.nextDecision=brain.time+profile.decision;
  }
  const task=brain.task;
  if(game.team){
    const names={stay:"รอภารกิจ · เฝ้าทาง",escort:"คุ้มกันบอททำภารกิจ",search:"กำลังค้น",clue:"ตรวจเบาะแส",key:"ค้นกุญแจ",collect:"ค้นหลักฐาน",note:"ค้นบันทึก",pickup:"เก็บของ",camera:"ดูภาพย้อนหลัง",rescue:"ช่วยเพื่อน",panel:"ติดตั้งฟิวส์",bell:"กดกริ่ง",case:"ไขกล่อง",radio:"ไปเปิดเทป",fax:"ส่งหลักฐาน",water:"หมุนวาล์ว",pump:"เปิดปั๊ม",escape:"ไปประตูดาว"};
    p.botTask=task?{kind:task.kind,label:(names[task.kind]||"ช่วยทีม")+(task.room?" "+task.room:"")}:null;
  }
  if(task?.kind==="escort"){
    const leader=game.players[task.leader],activeTask=team.brains.get(task.leader)?.task;
    if(!leader?.bot||!alive(leader)||!activeTask||activeTask.priority<45){
      brain.task=null;brain.nextDecision=0;return input;
    }
    task.target={...flat(leader),floor:leader.floor};
  }
  let goal=task?.target;
  const reached=goal&&p.floor===goal.floor&&(task.kind!=="rescue"||canRescue(game,p,game.players[task.rescueSlot]))&&xy(p,goal)<(task.kind==="escort"?3.1+Number(slot)*.15:task.kind==="rescue"?RESCUE_RULES.reach-.15:task.kind==="stay"?.22:.10);
  let at=reached?null:goal&&nav(game,p,goal,brain);
  if(at&&xy(p,at)>.015)input.yaw=yawTo(p,at);
  const noNearbyCue=questEnabled(game)&&!shadow&&!unseenNear&&!normalStepCue(game,p)&&!visibleThreat(game,p,profile);
  const sinceThreat=brain.lastThreat?brain.time-brain.lastThreat.at:Infinity;
  // A real player can use brief sprint bursts where neither footsteps nor
  // a recent visual warning suggest a hunter nearby. Walking between bursts
  // stops broadcasting a continuous run trail. Never read the ghost's
  // private target, position on another floor, or route to decide.
  const quietBurst=noNearbyCue&&sinceThreat>5&&((brain.time+Number(slot)*1.7)%7)<2.7;
  input.run=!!at&&profile.pace>=.85&&(!game.ghost.active||(!game.investigation&&xy(p,at)>2.5)||
    questEnabled(game)&&((onStair(p)||onStair({...at,floor:p.floor}))&&noNearbyCue||xy(p,at)>2.4&&(p.shield>0||brain.lastThreat&&p.floor!==brain.lastThreat.floor||
      Object.keys(game.players).length>1&&sinceThreat>3&&noNearbyCue||quietBurst||
      sinceThreat>8&&noNearbyCue&&p.power>0)));
  const g=game.ghost;
  // A visible nearby swing is a clear movement/sound cue, not a hidden
  // target coordinate. React before impact on the next host step.
  const swingCue=swinging(g)&&distance(p,g)<=attackRules(g).reach+.75&&visibleThreat(game,p,profile);
  if(brain.time>=brain.nextSense||swingCue||shadow){
    if(shadow){
      brain.heard={...shadow,shadow:true,at:brain.time,moving:true,swing:false};
      brain.lastThreat=brain.heard;
    }else if(visibleThreat(game,p,profile)){
      brain.heard={x:g.x,z:g.z,floor:g.floor,at:brain.time,moving:g.motion>.18,swing:swinging(g)};
      brain.lastThreat=brain.heard;
    }else brain.heard=null;
    brain.nextSense=brain.time+profile.reaction;
  }
  const threat=brain.heard&&g.active&&!g.delay&&!g.stun&&brain.time-brain.heard.at<=profile.reaction+.05?brain.heard:null;
  if(brain.detour){
    if(p.floor!==brain.detour.floor||!g.active||g.delay||g.stun||
        threat&&(threat.moving||threat.swing||xy(threat,brain.detour)>.3))brain.detour=null;
    else {
      while(brain.detour.points.length&&xy(p,brain.detour.points[0])<.09)brain.detour.points.shift();
      if(!brain.detour.points.length)brain.detour=null;
      else {
        at=brain.detour.points[0];input.yaw=yawTo(p,at);input.run=true;
      }
    }
  }
  if(threat){
    if(!questEnabled(game))brain.threatSince??=brain.time;
    if(game.team&&!questEnabled(game))p.botTask={kind:"avoid",label:"หลบผี"};
    // Keep the torch off between perceived encounters. An empty battery
    // cannot illuminate the hallway; rely on skills, wards and escape.
    const d=distance(p,threat);
    const leader=task?.kind==="escort"?game.players[task.leader]:null;
    const defend=questEnabled(game)&&leader&&standing(leader)&&leader.floor===p.floor&&distance(p,leader)<6&&
      distance(leader,threat)<5&&sight(p,leader,game);
    input.light=usableLight(p)&&(!questEnabled(game)||!threat.shadow&&(defend||!p.shield&&(d<5.8||threat.moving&&d<8)));
    const reach=attackRules(g).reach;
    const clearance=threat.moving?profile.caution+.55:threat.swing?reach+.22:1.27;
    const danger=threat.moving?profile.caution+.8:threat.swing?reach+.35:1.4;
    const approach=at&&xy(at,threat)<xy(p,threat)-.15&&segmentClearance(p,at,threat)<clearance;
    input.yaw=yawTo(p,threat);
    input.pitch=Math.max(-.55,Math.min(.55,Math.atan2(height(threat)-height(p),Math.max(.1,xy(p,threat)))));
    const guardReady=guardCanStun(game,{...p,yaw:input.yaw});
    const medicReady=!p.recharge&&p.job==="medic"&&(d<(questEnabled(game)?3.5:5.5)||defend&&distance(leader,threat)<3.7&&!leader.shield);
    if(guardReady||medicReady||!p.recharge&&(p.job==="runner"||p.job==="blind"&&!questEnabled(game)))input.skill=true;
    // A charged aimed torch buys time, but drains quickly; still use cover.
    // Use the limited guard dash / renewable medic shield before spending a ward.
    if(wardCount(p)&&!g.stunRest&&!dashProtected(g)&&!goldProtected(g)&&(threat.shadow||visibleThreat(game,p,profile))&&
        (!p.shield||defend)&&!guardReady&&!medicReady&&(d<(approach?4.5:danger)||defend&&distance(leader,threat)<2.9&&d<5.5))input.ward=true;
    const protectedNow=p.shield||guardReady||medicReady||input.ward;
    const incoming=threat.shadow||threat.swing||threat.moving&&((p.x-threat.x)*Math.sin(g.yaw)+(p.z-threat.z)*Math.cos(g.yaw))/Math.max(.01,d)>.35;
    if(questEnabled(game)&&!protectedNow&&(d<2.35||!defend&&(incoming&&d<danger+1.0||approach&&d<5.1||brain.escape))){
      brain.threatSince??=brain.time;
      const attack=threat.swing&&d<reach+1.5?dodgeSwing(game,p,g,threat,rules):null;
      if((brain.escape?.target.hide&&xy(p,brain.escape.target)<.35||d>2.6)&&actionAt(game,{...p,pitch:0})?.kind==="hide"){
        input.use=true;input.light=false;input.pitch=0;return input;
      }
      const oldAt=brain.escape&&nav(game,p,brain.escape.target,brain.escape.nav);
      const unsafe=oldAt&&d<2.4&&segmentClearance(p,oldAt,threat)<d-.25;
      if(!brain.escape||brain.time>=brain.escape.until||xy(p,brain.escape.target)<.25||unsafe){
        const target=refuge(game,p,threat,goal,brain);
        brain.escape=target?{target,until:brain.time+5,nav:{}}:null;
      }
      at=attack||(brain.escape&&nav(game,p,brain.escape.target,brain.escape.nav))||
        fleeOrDodge(game,p,{...threat,moving:true},null,clearance)||at;
      goal=null;
      if(game.team)p.botTask={kind:"avoid",label:"หลบผี"};
    }else if(!questEnabled(game)&&!protectedNow&&!brain.detour&&(d<danger||approach&&d<4.7)){
      if(!threat.moving&&!threat.swing&&approach&&at)brain.detour=stationaryDetour(game,p,threat,at);
      at=brain.detour?.points[0]||fleeOrDodge(game,p,{...threat,moving:threat.moving||threat.swing},threat.swing?null:at||goal,clearance)||fleeOrDodge(game,p,threat,null,clearance);
    }
    // An autonomous standby bot should not burn its entire flashlight in
    // one place. On real danger, retreat rather than wait for a capture.
    if(!questEnabled(game)&&task?.kind==="stay"&&d<7){
      at=fleeOrDodge(game,p,threat,null,clearance)||at;goal=null;
      brain.nextDecision=0;
    }
    if(questEnabled(game)&&goal)brain.threatSince=null;
    input.run=!!at;
    if(!questEnabled(game)&&reached&&d<danger&&!protectedNow){
      at=fleeOrDodge(game,p,threat,null,clearance);input.run=!!at;goal=null;
    }
  }else {
    brain.threatSince=null;
    if(questEnabled(game)&&brain.escape&&brain.lastThreat&&brain.time-brain.lastThreat.at<4.5){
      const target=brain.escape.target;
      if(xy(p,target)<.35){
        if(target.hide){
          input.yaw=Math.PI;input.pitch=0;
          if(actionAt(game,{...p,yaw:input.yaw,pitch:0})?.kind==="hide"){input.use=true;return input;}
        }
        brain.escape=null;
      }else{
        at=nav(game,p,target,brain.escape.nav);
        if(at){goal=null;input.yaw=yawTo(p,at);input.run=false;if(game.team)p.botTask={kind:"avoid",label:"หลบผี"};}
      }
    }else if(questEnabled(game))brain.escape=null;
    if(!p.recharge&&at&&p.job==="runner"&&xy(p,at)>4&&game.ghost.active)input.skill=true;
  }
  if(reached&&goal&&(!threat||p.shield||input.ward||input.skill&&(p.job==="guard"||p.job==="medic")||distance(p,threat)>=(threat.moving?profile.caution+.8:threat.swing?attackRules(g).reach+.35:1.4))){
    forAction(game,slot,p,task,brain,team,input);
  }else if(at&&blockingDoor(game,p,{...at,floor:p.floor},DOOR_RULES.body)){
    // Static routes intentionally include this openable edge. When closed,
    // resolve the current leaf at its approach point instead of walking
    // into it or losing the task. The latch can expire or open from inside.
    const door=blockingDoor(game,p,{...at,floor:p.floor},DOOR_RULES.body);
    const approach=doorApproach(p,door);
    if(xy(p,approach)<=.10){
      input.yaw=yawTo(p,door);input.pitch=0;input.run=false;
      if(roomDoorAction(game,{...p,yaw:input.yaw,pitch:0})?.kind==="roomDoor")input.use=true;
      at=null;brain.stuck=0;
    }else steer(p,approach,input,dt,rules,threat?1:questEnabled(game)&&profile.pace>=.85?1:profile.pace);
  }else steer(p,at,input,dt,rules,threat?1:questEnabled(game)&&profile.pace>=.85?1:profile.pace);
  if(at&&xy(p,at)>.25){
    if(brain.lastX!==null&&Math.hypot(p.x-brain.lastX,p.z-brain.lastZ)<.006)brain.stuck+=dt;else brain.stuck=0;
    if(brain.stuck>2&&task){brain.avoid.set(task.key,brain.time+2.5);brain.task=null;brain.stair=null;brain.nextDecision=0;brain.stuck=0;}
  }else brain.stuck=0;
  brain.lastX=p.x;brain.lastZ=p.z;
  return input;
}
