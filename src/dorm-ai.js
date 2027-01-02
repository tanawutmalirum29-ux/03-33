import {hunterVisible} from "./hearing.js";
import {botDefensiveBeam,botPaidBeamHold} from "./bot-defense-budget.js";
import {canWard} from "./game.js";
import {samePhotoDimension} from "./world-dimension.js";
import {botPalletInput,botChaseObstacleInput,botPalletExitInput} from "./roman-wall.js";
import {wallProjection} from "./roman-wall-geometry.js";
import {dormPlan,dormDrawersFor,dormLevelsFor} from "./dorm-scope.js";
import {assistedTurn,rememberWalk} from "./bot-assist.js";
import {dialDirection} from "./quest-dial.js";
import { nextDuct } from "./dorm-vent.js";
import { clearDormBotIntent,markDormBotIntent } from "./dorm-task-focus.js";
import {survivorLevel,hunterLevel} from "./bot-level.js";
import {specialistDefense,compareThreats,shortEscapeInput} from "./arena-tactics.js";
import { distance, sight } from "./floor.js";
import { dormClear, dormRoute, intersects, nextTurn } from "./dorm-path.js";
import { curtains, drawers, plans, sites, flights, stairFoot, stairAt, run } from "./dorm-plan.js";
import { dormRoutes, available, neededZone, objectives, recommendationObjectives, target, routes, done, tasks } from "./dorm-quests.js";
import { atWork, dormAction, workOwner } from "./dorm-play.js";
import { blockingDoor, doorApproach, doorClosed, insideDoor, roomDoorAction } from "./room-door.js";
import {selectPursuitTarget,interceptPoint} from "./bot-pursuit.js";
import {inactivityPatrolChoice} from "./inactivity.js";
import {publicPatrolChoice,bloodTrailChoice} from "./bot-patrol.js";
import {HUMAN_SNEAK,HUMAN_WALK} from "./movement-speeds.js";
import { ghostProfile,inspectCompactRoom,awayFromKnockdown } from "./hunt-tuning.js";
import { canRescue, rescueAction, rescueSecondsLeft, selfRecoveryBeatsHelp, RESCUE_RULES } from "./rescue.js";
import { isCloaked, dashProtected, cloakSound, normalStepCue } from "./ghost-powers.js";
import { full, usableLight, wardCount, remainingLightStuns } from "./inventory.js";
import { boost, walkSeconds } from "./abilities.js";
import { goldProtected } from "./ghost-perks.js";
import { hunters as roundHunters,asHunter } from "./hunters.js";
import {exitOpeningState,exitWorkRate,EXIT_OPEN_SECONDS} from "./exit-opening.js";
import {linkStations} from "./task-link-stations.js";

// The bot remembers only symbols it actually saw. It submits the same
// per-revision button packet as a touch player and never calls complete().
const memory=new WeakMap();
export function solveDormView(game,p,dt){
  const v=p.work;
  let m=memory.get(p);
  if(m?.session!==v.session||m?.phase!==v.phaseIndex){
    m={session:v.session,phase:v.phaseIndex,wait:survivorLevel(game).workStart,seen:{},echo:[],tuneDirection:1};
    memory.set(p,m);
  }
  if(v.type==="pairs")v.buttons.forEach((s,i)=>{if(s!=="?")m.seen[i]=s;});
  if(v.type==="echo"){
    if(v.pulse>=0){
      if(!m.playing){m.echo=[];m.last=-1;m.playing=true;}
      if(v.pulse!==m.last)m.echo.push(v.pulse);
    }else if(!v.busy)m.playing=false;
    m.last=v.pulse;
  }
  if(v.busy||(m.wait-=dt)>0)return;
  if(v.type==="timing"&&Math.abs(v.needle-v.goal)>6)return;
  m.wait=survivorLevel(game).workStep;
  const free=i=>!v.marks.includes(i);
  const button=(()=>{
    switch(v.type){
      case "vent":return nextDuct(v);
      case "combination":{
        const step=dialDirection(v.position,v.targets[v.count],8);
        return step===0?2:step<0?0:1;
      }
      case "match":return v.buttons.findIndex((s,i)=>free(i)&&typeof s==="string"&&v.readout.endsWith(s));
      case "register":{
        if(v.ledger){
          const {source,records}=v.ledger;
          const match=records.find(r=>r.name===source.name);
          return !match?1:match.room===source.room?0:2;
        }
        return v.buttons.findIndex((s,i)=>free(i)&&!v.readout.includes(s.split("·").at(-1).trim()));
      }
      case "frames":return v.buttons.map((s,i)=>({s,i})).filter(x=>free(x.i)).sort((a,b)=>a.s.localeCompare(b.s))[0]?.i;
      case "splice":{
        if(v.buttons.every(text=>/^\d{2}:\d{2}/.test(text)))
          return v.buttons.map((s,i)=>({s,i})).filter(x=>free(x.i)).sort((a,b)=>a.s.localeCompare(b.s))[0]?.i;
        // The printed sequence is itself a public clue; match the corresponding
        // words on the tape, without reading the shuffled host-only order.
        const clue=v.readout.split("›")[v.count]?.trim();
        const keys={"แจ้งเหตุ":"ปลุกเด็ก","นัดพบ":"รอที่ดาว","กลับมา":"กลับมาแล้ว"};
        return v.buttons.findIndex((s,i)=>free(i)&&clue&&s.includes(keys[clue]||clue));
      }
      case "keypad":{
        const rooms=v.readout.split("/")[0].match(/\d{3}/g)||[];
        return v.count===3?11:v.buttons.indexOf(rooms[v.count]?.at(-1));
      }
      case "echo":return m.echo[v.count]??3;
      case "pins":return v.pins.findIndex((n,i)=>n!==v.goal[i]);
      case "circuit":{
        if(!v.turns){const zone=neededZone(game);return v.buttons[zone]!=null?zone:v.buttons.findIndex(s=>s!=null);}
        const next=v.turns.findIndex((t,i)=>t!==v.goal[i]);
        return next===-1?v.turns.length:next;
      }
      case "pairs":{
        const revealed=v.buttons.findIndex((s,i)=>free(i)&&s!=="?");
        const pair=v.buttons.findIndex((s,i)=>free(i)&&i!==revealed&&m.seen[i]&&
          (revealed<0?v.buttons.some((_,j)=>free(j)&&i!==j&&m.seen[j]===m.seen[i]):m.seen[i]===m.seen[revealed]));
        return pair>=0?pair:v.buttons.findIndex((s,i)=>free(i)&&!m.seen[i]);
      }
      case "balance":{
        if(v.pressure===v.goal)return 2;
        // +/- combinations are chosen from the displayed pressure/goal.
        if(v.pressure<v.goal)return 1;
        return 0;
      }
      case "timing":return 0;
      case "tune":{
        if(v.strength===100)return 4;
        if(m.lastDial!=null&&v.dial!==m.lastDial&&v.strength<m.lastStrength)m.tuneDirection*=-1;
        if(v.dial<=0)m.tuneDirection=1;
        if(v.dial>=30)m.tuneDirection=-1;
        m.lastDial=v.dial;m.lastStrength=v.strength;
        return m.tuneDirection>0?(v.strength<80?3:2):(v.strength<80?0:1);
      }
    }
  })();
  if(!Number.isInteger(button)||button<0)return;
  return {session:v.session,step:v.step,button};
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function direction(game,p,goal,dt,speed=HUMAN_WALK*boost(p),travel=false){
  const input={yaw:p.yaw-(p.type?Math.PI:0),pitch:0,right:0,forward:0};
  if(!goal)return input;
  let at=travel&&assistedTurn(game,p,goal)||nextTurn(game,p,goal);
  if(!at)return input;
  const d=blockingDoor(game,p,{...at,floor:p.floor},.23);
  if(d&&!p.type){
    at=doorApproach(p,d);
    if(gap(p,at)<.18)return {...input,use:true,yaw:Math.atan2(p.x-d.x,p.z-d.z)};
  }
  const walk={...input,yaw:Math.atan2(p.x-at.x,p.z-at.z),forward:Math.min(1,gap(p,at)/Math.max(.001,dt*speed))};
  walk.routeGoal=goal;walk.routeStep={x:at.x,z:at.z,floor:at.floor??p.floor};
  if(travel&&!d&&gap(p,at)>1.3)return {...walk,straight:true};
  return walk;
}
export function dormNavigateInput(game,p,goal,dt){return direction(game,p,goal,dt);}
const brains=new WeakMap();
const alive=p=>p&&!p.eliminated&&!p.escaped&&!p.downed;
const point=p=>({x:p.x,z:p.z,floor:p.floor,v2:true});
const estimate=(p,q)=>gap(p,q)+Math.abs(p.floor-q.floor)*13;
const fresh=()=>({nextChoice:0,nextFlee:0,job:null,avoid:new Map(),threat:null,last:null,stuck:0});
function brainOf(p){let b=brains.get(p);if(!b){b=fresh();brains.set(p,b);}return b;}
const yawTo=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
const idleFor=p=>({yaw:p.yaw,pitch:0,forward:0,right:0});
// Net displacement, not the last-frame speed, detects a two-point walking
// loop. A moving actor, floor change or a new visible target resets memory.
export function observeDormOscillation(mind,p,now,key){
 const old=mind.oscillation;
 if(!old||old.key!==key||old.floor!==p.floor||gap(old,p)>.36){
   mind.oscillation={...point(p),key,at:now};return false;
 }
 if(now-old.at<.65||!(p.motion>1))return false;
 mind.oscillation={...point(p),key,at:now};return true;
}
// Own route progress, bounded to one unstarted work reservation.
export function observeDormWorkApproach(mind,key,distance,now){
 const prior=mind.workApproach;
 if(!prior||prior.key!==key||distance<prior.best-1.5){mind.workApproach={key,best:distance,at:now};return false;}
 return now-prior.at>18;
}
const usable=(game,p,q)=>dormClear(game,q.x,q.z,q.floor);
const walkLength=path=>path.slice(1).reduce((sum,q,i)=>sum+Math.hypot(q.x-path[i].x,q.z-path[i].z,(q.floor-path[i].floor)*3.8),0);
function measuredRoute(game,p,q){
  if(p.floor===q.floor&&gap(p,q)<.25)return {path:[p,q],length:gap(p,q)};
  const path=dormRoute(game,p,q);
  return {path,length:path.length?walkLength(path)+gap(p,path[0])+gap(q,path.at(-1)):Infinity};
}
function isFreshThreat(game,b){return b.threat&&game.team.time-b.threat.time<4;}
function routeTouchesThreat(path,threat){
  // Segments are compressed by A*, so test distance to the whole corridor,
  // not just endpoints. The threat is always the last visible location.
  for(let i=1;i<path.length;i++){
    const a=path[i-1],q=path[i];
    if(a.floor!==threat.floor||q.floor!==threat.floor)continue;
    const dx=q.x-a.x,dz=q.z-a.z,t=Math.max(0,Math.min(1,((threat.x-a.x)*dx+(threat.z-a.z)*dz)/Math.max(.001,dx*dx+dz*dz)));
    if(Math.hypot(threat.x-a.x-dx*t,threat.z-a.z-dz*t)<5)return true;
  }
  return false;
}
function escapeCost(game,p,o,b){
  const id=o.key.replace(/Key$/,""),first=measuredRoute(game,p,o.at);
  let length=first.length,danger=isFreshThreat(game,b)&&routeTouchesThreat(first.path,b.threat);
  const complete=done(game,id);
  if(o.key.endsWith("Key")){
    // FireKey visibly opens stair C. Evaluate that known future route
    // on a shallow hypothetical map-state copy, never the live round.
    const plan=id==="fire"&&!game.dorm.done.includes("fireKey")?{...game,dorm:{...game.dorm,done:[...game.dorm.done,"fireKey"]}}:game;
    const next=measuredRoute(plan,o.at,target(game,id).stand);
    length+=next.length;danger||=isFreshThreat(game,b)&&routeTouchesThreat(next.path,b.threat);
  }
  // Completed exits need no additional work. Partially opened routes
  // cost only their remaining host-observable time, not another full opening.
  const rem=(EXIT_OPEN_SECONDS-exitOpeningState(game,id).elapsed)/exitWorkRate(p);
  const work=complete?0:rem+(o.key.endsWith("Key")?20:0);
  return walkSeconds(p,length)+work+(danger?12:0);
}

// Repeatedly seeing a hunter at an open exit is a real reason to finish
// another legal route. Memory contains only this survivor's own sightings,
// never the current unseen hunter position or another bot's knowledge.
function observeExitPressure(game,b,g,now){
  if(!done(game,"report")||g.stun||g.frozen)return;
  b.exitHazards??=new Map();
  for(const id of routes){
    if(!done(game,id))continue;
    const at=target(game,id)?.stand;
    if(!at||g.floor!==at.floor||gap(g,at)>8)continue;
    const old=b.exitHazards.get(id);
    const mark=old&&now-old.last<=15?old:{first:now,last:now,until:0};
    mark.last=now;
    if(now-mark.first>=1.25)mark.until=now+35;
    b.exitHazards.set(id,mark);
  }
}
function alternativeEscape(game,p,b,options,now){
  if(survivorLevel(game).rank!==3||!done(game,"report")||!b.exitHazards)return null;
  const blocked=id=>(b.exitHazards.get(id)?.until||0)>now;
  const route=o=>o.key.replace(/Key$/,"");
  const commitment=b.exitDiversion;
  if(commitment?.until>now){
    const next=options.find(o=>route(o)===commitment.id&&!blocked(route(o)));
    if(next&&Number.isFinite(escapeCost(game,p,next,b)))return next;
  }
  if(!routes.some(id=>done(game,id)&&blocked(id)))return null;
  const ranked=options.map(o=>({o,cost:escapeCost(game,p,o,b)+(blocked(route(o))?55:0)}))
    .filter(x=>Number.isFinite(x.cost)).sort((a,b)=>a.cost-b.cost||String(a.o.key).localeCompare(String(b.o.key)));
  const pick=ranked[0]?.o;
  if(!pick||blocked(route(pick)))return null;
  b.exitDiversion={id:route(pick),until:now+30};
  return pick;
}

function approach(game,p,prop,range,kind){
  // A target inside furniture is not a walkable destination. Search the
  // public object perimeter and keep only a valid interaction approach.
  const points=[];
  for(const r of [range*.62,range*.82,range*.96])for(let i=0;i<8;i++){
    const a=i*Math.PI/4,q={x:prop.x+Math.cos(a)*r,z:prop.z+Math.sin(a)*r,floor:prop.floor,v2:true};
    const edge={...prop,x:q.x+(prop.x-q.x)*(kind==="hide"?.35:1),z:q.z+(prop.z-q.z)*(kind==="hide"?.35:1)};
    if(usable(game,p,q)&&sight(q,edge,game))points.push(q);
  }
  return points.sort((a,b)=>estimate(p,a)-estimate(p,b))[0];
}
function fleePlan(game,p,b){
  const threat=b.threat;
  let candidates=[];
  // Nearby cover is preferred once there is a real sight break. Never hide
  // in a visible wardrobe in front of the ghost or follow its live position
  // after it vanishes behind a wall.
  for(const h of dormPlan(game.dorm,p.floor).hides){
    if(gap(p,h)>6||Object.values(game.players).some(q=>q.hidden===h.number))continue;
    const at=approach(game,p,h,1.55,"hide");
    if(at&&gap(p,at)<5&&gap(threat,at)>3.2&&!sight(threat,at,game))
      candidates.push({at,object:h,kind:"hide",score:24-estimate(p,at)});
  }
  for(const r of [3,5,7.5])for(let i=0;i<12;i++){
    const a=i*Math.PI/6,q={x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a),floor:p.floor,v2:true};
    if(!usable(game,p,q))continue;
    const farther=gap(threat,q)-gap(threat,p);
    if(farther<.25)continue;
    candidates.push({at:q,kind:"flee",score:farther*2+(!sight(threat,q,game)?8:0)-r*.12});
  }
  for(const s of flights){
    if(s.id==="C"&&!game.dorm.done.includes("fireKey"))continue;
    for(const dir of [-1,1]){
      const floor=p.floor+dir;if(!dormPlan(game.dorm,floor))continue;
      const at=stairFoot(s,floor,dir<0);
      const foot=stairFoot(s,p.floor,dir>0);
      if(gap(p,foot)<7&&gap(threat,foot)>gap(threat,p)*.7)candidates.push({at,kind:"flee",score:18-gap(p,foot)});
    }
  }
  candidates.sort((a,b)=>b.score-a.score);
  for(const c of candidates.slice(0,7)){
    const route=dormRoute(game,p,c.at);
    if(!route.length)continue;
    // Avoid routes whose first visible segment turns directly into danger.
    if(threat.floor===p.floor&&route[1]?.floor===p.floor&&gap(threat,route[1])<gap(threat,p)-1.2)continue;
    return c;
  }
  return null;
}
function rescuePlan(game,p,b){
  if(!game.rescuePilot)return null;
  const allies=Object.values(game.players).filter(q=>q!==p&&q.downed&&!q.eliminated&&samePhotoDimension(p,q)&&(!q.downed.helper||game.players[q.downed.helper]===p));
  const own=allies.find(q=>String(p.rescuing)===String(Object.keys(game.players).find(k=>game.players[k]===q)));
  for(const q of own?[own]:allies.sort((a,b)=>estimate(p,a)-estimate(p,b))){
    if(q.downed.remaining<=0)continue;
    // Bleeding pauses on contact. Only exposure to the hunter needs
    // to account for the remaining work once the helper arrives.
    const remainingHelp=rescueSecondsLeft(q.downed,p);
    // Never assign a helper that cannot reach the patient before expiry.
    // Short-circuit the cheap lower bound, then use actual navigable length.
    const adjacent=canRescue(game,p,q);
    if(!adjacent&&walkSeconds(p,estimate(p,q))>q.downed.remaining+1.2)continue;
    const travel=adjacent?0:walkSeconds(p,measuredRoute(game,p,q).length-RESCUE_RULES.reach);
    if(travel>q.downed.remaining)continue;
    if(!own&&survivorLevel(game).rank===3&&selfRecoveryBeatsHelp(game,q,p,travel))continue;
    if(Object.values(game.players).some(a=>a!==p&&alive(a)&&((a.rescuing!=null&&game.players[a.rescuing]===q)||(brains.get(a)?.job?.kind==="rescue"&&brains.get(a)?.job?.object===q))))continue;
    const recentlyDangerous=isFreshThreat(game,b)&&estimate(q,b.threat)<6;
    // A visible down/recovery cue, an actual shield or a ready nearby
    // a hunter recovery gives a short rescue window. Do not read an unseen position.
    const visibleThreats=roundHunters(game).filter(h=>h.active&&!isCloaked(h)&&distance(p,h)<8&&sight(p,h,game));
    const recovery=visibleThreats.length?Math.min(...visibleThreats.map(h=>Math.max(h.delay||0,h.stun||0))):0;
    const needsShield=false;
    if(recentlyDangerous&&!needsShield&&Math.max(recovery,p.shield||0)<travel+remainingHelp+.1)continue;
    // The first bot to tick must not take a long rescue from a closer, safe
    // teammate. Active helpers remain assigned; compare real reachable
    // routes and only each candidate's own visible/remembered danger.
    if(!own&&survivorLevel(game).rank===3){
      const cost=travel+remainingHelp+(p.work||p.exitPose?3:0);
      const closer=Object.values(game.players).some(a=>{
        if(a===p||a===q||!a.bot||!alive(a)||a.hidden||a.hospitalHide||a.transit||a.firstAidPose||a.rescuing!=null||a.camera!=null||!samePhotoDimension(a,q))return false;
        const assignment=brains.get(a)?.job;
        if(assignment?.kind==="rescue"&&assignment.object!==q&&assignment.object?.downed)return false;
        const rough=walkSeconds(a,Math.max(0,estimate(a,q)-RESCUE_RULES.reach))+rescueSecondsLeft(q.downed,a)+(a.work||a.exitPose?3:0);
        if(rough+1>=cost)return false;
        const known=brains.get(a)?.threat;
        if(known&&game.team.time-known.time<4&&estimate(q,known)<6&&!(a.shield>rescueSecondsLeft(q.downed,a)))return false;
        const danger=roundHunters(game).some(h=>h.active&&!h.delay&&!h.stun&&!h.frozen&&!isCloaked(h)&&distance(a,h)<8&&sight(a,h,game)&&estimate(q,h)<6);
        if(danger)return false;
        const walk=canRescue(game,a,q)?0:walkSeconds(a,Math.max(0,measuredRoute(game,a,q).length-RESCUE_RULES.reach));
        return walk<=q.downed.remaining&&walk+rescueSecondsLeft(q.downed,a)+(a.work||a.exitPose?3:0)+1<cost;
      });
      if(closer)continue;
    }
    return {kind:"rescue",key:"rescue:"+q.name,at:point(q),object:q,needsShield};
  }
  return null;
}
// Opportunistic scavenging is local, visible and never inspects hidden
// supply indices. Only seek finite wards; preserve the emergency flashlight.
function localSupply(game,p,b,now){
  if(now<(b.nextSupply||0)||isFreshThreat(game,b))return null;
  const needWard=!wardCount(p),needs=item=>needWard&&item.type==="ward";
  if(!needWard)return null;
  const drops=game.drops.filter(d=>d.floor===p.floor&&gap(p,d)<4&&needs(d.item)&&sight(p,d,game)&&!(b.avoid.get("drop:"+d.item.id)>now)).sort((a,b)=>gap(p,a)-gap(p,b));
  if(drops.length){
    const d=drops[0];
    if(!full(p)){
      const yaw=yawTo(p,d),pitch=-.65,a=dormAction(game,{...p,yaw,pitch});
      if(a?.kind==="pickup"&&a.id===d.item.id){b.nextSupply=now+1;b.supplyId=null;return {...idleFor(p),yaw,pitch,use:d.item.id};}
      // A close observed drop is worth a short, walkable approach, not a
      // cross-map detour or a teleport to inventory.
      const route=measuredRoute(game,p,d);
      if(route.length<5){
        if(b.supplyId!==d.item.id){b.supplyId=d.item.id;b.supplySince=now;}
        if(now-b.supplySince<2.5)return {supplyGoal:d};
        b.avoid.set("drop:"+d.item.id,now+7);b.supplyId=null;
      }
    }
  }
  if(full(p))return null;
  b.supplyId=null;
  for(const q of dormPlan(game.dorm,p.floor).drawers){
    if(gap(p,q)>1.42||game.dorm.opened.includes(q.index))continue;
    const yaw=yawTo(p,q),pitch=-.68,a=dormAction(game,{...p,yaw,pitch});
    if(a?.kind!=="searchDrawer")continue;
    b.nextSupply=now+2;
    return {...idleFor(p),yaw,pitch,use:true};
  }
  return null;
}
// Host-only benchmark policy, intentionally external to serialized game
// state. Production rounds never set this WeakMap. It selects only among
// already-available public objectives and cannot unlock/close a route.
const simulationRoute=new WeakMap();
export function setDormSimulationRoute(game,route=null){
  if(route==null)simulationRoute.delete(game);
  else if(!routes.includes(route))throw new Error("Unknown simulation route");
  else simulationRoute.set(game,route);
}
function visibleObjectives(game){
  const list=objectives(game),route=simulationRoute.get(game);
  return route&&game.dorm.done.includes("report")?list.filter(id=>id===route||id===route+"Key"):list;
}
// On a compact two-survivor map, finishing one 50-second gate is
// preferable to leaving two half-open. Reserve the actual opener and use
// the existing standby/support/evade logic for the other player. A fresh
// personally observed threat can divert an unowned gate, never active work.
const sharedCompactGate=new WeakMap();
function compactGateFocus(game,p,b,now){
 if(survivorLevel(game).rank!==3||game.dorm.profileId!=="compact"||game.dorm.humanCount!==2||!done(game,"report"))return null;
 const ids=dormRoutes(game);
 if(ids.some(id=>done(game,id))||!ids.every(id=>done(game,id+"Key")))return null;
 const owner=ids.find(id=>exitOpeningState(game,id).owner!=null);
 if(owner){sharedCompactGate.set(game,owner);return owner;}
 const previous=sharedCompactGate.get(game);
 const ranked=ids.filter(id=>available(game,id)).map(id=>{
    const o={key:id,at:target(game,id).stand},hazard=isFreshThreat(game,b)&&b.threat.floor===o.at.floor&&gap(b.threat,o.at)<7;
    return {id,cost:escapeCost(game,p,o,b)+(hazard?18:0)};
 }).filter(x=>Number.isFinite(x.cost)).sort((a,b)=>a.cost-b.cost||a.id.localeCompare(b.id));
 const old=ranked.find(q=>q.id===previous),pick=old&&old.cost<=ranked[0].cost+6?old:ranked[0];
 if(pick)sharedCompactGate.set(game,pick.id);
 return pick?.id??null;
}
// Coordinate only a public, sole unstarted critical objective with
// teammates' own communicated work intents and traversable routes.
export function dormSoleCaseHandoff(game,p,id,owners){
 if(survivorLevel(game).rank!==3||game.dorm.profileId!=="standard"||game.partner||Object.keys(game.players).length!==4||done(game,"report")||tasks[id]?.optional)return false;
 const required=visibleObjectives(game).filter(k=>!tasks[k]?.optional);
 if(required.length!==1||required[0]!==id)return false;
 const at=target(game,id)?.stand;if(!at||p.floor!==at.floor)return false;
 if(!owners.length||owners.some(a=>a.floor===at.floor||a.work||a.exitPose))return false;
 const own=measuredRoute(game,p,at).length;
 return Number.isFinite(own)&&owners.every(a=>measuredRoute(game,a,at).length>own+12);
}
function choose(game,p,b){
  const others=Object.values(game.players).filter(q=>q!==p&&alive(q));
  const reservations=new Set(others.flatMap(a=>[
    survivorLevel(game).rank>=3&&(a.firstAidPose||a.rescuing!=null)?null:brains.get(a)?.job?.key,
    a.work?.id,a.exitPose?.id]).filter(Boolean));
  const now=game.team.time,focusGate=compactGateFocus(game,p,b,now);
  // An unclaimed public objective always beats looking for extra supplies.
  // Large squads should hand an unstarted critical station to someone
  // already near it, rather than reserve it for a distant runner while
  // the team waits. Genuine active work remains exclusive.
  const nearerBreaker=id=>{
    if(id!=="breaker"||survivorLevel(game).rank!==3||roundHunters(game).length<2||game.dorm.humanCount<6)return false;
    const at=target(game,id)?.stand;
    if(!at)return false;
    const owners=others.filter(a=>brains.get(a)?.job?.key===id);
    if(!owners.length||owners.some(a=>estimate(a,at)<=estimate(p,at)+8))return false;
    const own=measuredRoute(game,p,at).length;
    return Number.isFinite(own)&&owners.every(a=>measuredRoute(game,a,at).length>own+8);
  };
  // A sole unstarted public case station can be handed off to an
  // Expert teammate already on its floor. Reservation is an intent,
  // not active work; use only the team's own communicated locations.
  const nearerCase=id=>dormSoleCaseHandoff(game,p,id,others.filter(a=>brains.get(a)?.job?.key===id));
  const selectable=id=>available(game,id)&&!workOwner(game,id)&&
    (routes.includes(id)&&done(game,id)||!reservations.has(id)||nearerBreaker(id)||nearerCase(id))&&!(b.avoid.get(id)>now);
  // Against two hunters, optional audits are a costly distraction: they
  // expose public completion markers without advancing the escape case.
  // Expert survivors retain supply, route preparation and required work.
  const caseOnly=survivorLevel(game).rank===3&&roundHunters(game).length>=2&&!done(game,"report");
  const worthwhile=id=>!caseOnly||!/^audit\d+$/.test(id);
  let choices=visibleObjectives(game).filter(id=>selectable(id)&&worthwhile(id));
  if(!done(game,"report")){const critical=choices.filter(id=>!tasks[id]?.optional);if(critical.length)choices=critical;}
  // Once all critical work has valid workers, extra hands can explore
  // optional evidence or prepare one route early instead of blocking it.
  if(!choices.length&&!done(game,"report"))choices=recommendationObjectives(game).filter(id=>selectable(id)&&worthwhile(id));
  if(focusGate)choices=choices.filter(id=>id===focusGate);
  const options=choices.map(id=>({kind:"work",key:id,at:target(game,id).stand,object:target(game,id)}));
  const rescue=rescuePlan(game,p,b);
  if(rescue)return rescue;
  const safe=options.filter(o=>!b.threat||now-b.threat.time>4||estimate(o.at,b.threat)>4);
  const ranked=safe.length?safe:options;
  if(ranked.length){
    const alternate=alternativeEscape(game,p,b,ranked,now);if(alternate)return alternate;
    if(done(game,"report")&&ranked.some(o=>routes.includes(o.key)&&done(game,o.key)))
      return ranked.filter(o=>routes.includes(o.key)&&done(game,o.key)).sort((x,y)=>escapeCost(game,p,x,b)-escapeCost(game,p,y,b))[0];
    if(ranked.some(o=>o.key===b.job?.key))return ranked.find(o=>o.key===b.job.key);
    if(game.dorm.done.includes("report")){
      return ranked.map(o=>({o,cost:escapeCost(game,p,o,b)})).sort((a,b)=>a.cost-b.cost||String(a.o.key).localeCompare(String(b.o.key)))[0].o;
    }
    // Large teams can spread across many public jobs. Keep one worker on
    // the case-opening lane rather than all eight choosing nearby audits,
    // without sending extra workers to an already-reserved terminal.
    const urgency=id=>game.dorm.humanCount>5||survivorLevel(game).rank>=1?
      (id==="breaker"?22:id==="tools"||id==="spare"?12:
        ["roll","footage","photo","safe","unlock","tape","roofRelay","report"].includes(id)?9:0):0;
    const rough=ranked.sort((a,b)=>(estimate(p,a.at)-urgency(a.key))-(estimate(p,b.at)-urgency(b.key))||String(a.key).localeCompare(String(b.key)));
    if(survivorLevel(game).rank===3){
      // Estimate is only a shortlist: actual traversable route and a
      // recently observed threat determine whether a job is worth the walk.
      // A ready engineer prefers a valid public source if another available
      // public link target exists, but never reads a puzzle's hidden solution.
      const stations=p.job==="engineer"&&!p.recharge?linkStations(game):[];
      const scored=rough.slice(0,5).map(o=>{
        const route=measuredRoute(game,p,o.at),source=stations.find(q=>q.id===o.key&&q.sourceSupported&&q.unlocked&&!q.started&&!q.done);
        const link=source&&stations.some(q=>q.id!==source.id&&q.supported&&q.unlocked&&!q.done);
        const danger=isFreshThreat(game,b)&&routeTouchesThreat(route.path,b.threat);
        return {o,cost:route.length-urgency(o.key)-(link?5:0)+(danger?12:0)};
      }).filter(o=>Number.isFinite(o.cost)).sort((a,b)=>a.cost-b.cost||String(a.o.key).localeCompare(String(b.o.key)));
      if(scored.length)return scored[0].o;
    }
    return rough[0];
  }
  // Drawers are selected solely by the published map and observed opened
  // state. Never inspect the hidden supply index or hidden puzzle state.
  if(!full(p)&&!wardCount(p)){
    const possible=dormDrawersFor(game.dorm).filter(q=>!game.dorm.opened.includes(q.index)&&!reservations.has("drawer:"+q.index)&&!(b.avoid.get("drawer:"+q.index)>now))
      .sort((a,b)=>estimate(p,a)-estimate(p,b));
    for(const q of possible.slice(0,8)){
      const at=approach(game,p,q,1.4,"drawer");
      if(at)return {kind:"drawer",key:"drawer:"+q.index,at,object:q};
    }
  }
  // Do not pile onto a teammate or block the only work terminal. Spread
  // out among safe patrol points while the others progress their jobs.
  const standby=[];
  const anchor=(focusGate?target(game,focusGate)?.stand:null)||visibleObjectives(game).filter(worthwhile).map(id=>target(game,id)?.stand).filter(Boolean).sort((a,b)=>estimate(p,a)-estimate(p,b))[0]||p;
  for(const [x,z] of [[-8,-9.8],[8,-9.8],[-8,9.8],[8,9.8],[-19,0],[19,0]]){
    const at={x,z,floor:anchor.floor,v2:true},key="standby:"+at.floor+":"+x+":"+z;
    if(!usable(game,p,at)||reservations.has(key)||others.some(a=>a.floor===at.floor&&gap(a,at)<3)||b.avoid.get(key)>now)continue;
    standby.push({kind:"standby",key,at});
  }
  return standby.sort((a,b)=>estimate(p,a.at)-estimate(p,b.at)+(focusGate?(Math.abs(estimate(a.at,anchor)-7)-Math.abs(estimate(b.at,anchor)-7))*.8:0))[0]||null;
}
// Estimation uses only a visible active pursuer, the survivor's own
// remaining focus and the familiar base hunter speed; it does not affect
// damage, flashlight charge or movement integration.
export function pinnedRunnerBeamImpossible(game,p,g,free){
 const charge=g.secondary?p.partnerCharge:p.beamCharge;
 return !free&&survivorLevel(game).rank===3&&p.job==="runner"&&Object.keys(game.players).length===1&&p.lives===1&&!wardCount(p)&&
   !g.attack&&!g.stun&&!g.frozen&&(2-(charge||0))>(distance(g,p)-1.8)/4.5+.6;
}
export function dormSurvivor(game,p,dt){
  clearDormBotIntent(p);
  const b=brainOf(p),now=game.team.time,idle=idleFor(p);
  // Only real, bounded visibility is used. Do not use an unseen second
  // hunter's exact coordinates as a shortcut for navigation or rescue.
  const visible=roundHunters(game).filter(h=>!p.hidden&&h.active&&!h.delay&&!isCloaked(h)&&distance(h,p)<8&&sight(p,h,game))
    .sort((a,b)=>compareThreats(game,p,a,b));
  const g=visible[0]??game.ghost,seen=visible.length>0;
  const dangerous=seen&&!g.stun&&!g.frozen&&!p.shield;
  if(seen){b.threat={...point(g),time:now};if(survivorLevel(game).rank===3)observeExitPressure(game,b,g,now);}
  const escaping=b.threat&&now-b.threat.time<3.3&&!p.shield;
  if(p.hidden){
    // Once hidden, do not continually peek at the ghost's true coordinates.
    const wanted=Math.min(p.quiet||18,6);
    return {...idle,use:p.hideTime>=wanted};
  }
  const folding=botPalletExitInput(game,p,dt);if(folding)return folding;
  const hold=botPaidBeamHold(game,p,dt);if(hold)return hold;
  const level=survivorLevel(game);
  if(seen&&level.rank>=2&&(p.shield>=.6||g.stun>=.6)){
    const safeWindow=botChaseObstacleInput(game,p,g,dt,true);
    if(safeWindow){b.job=null;return safeWindow;}
  }
  const close=dangerous&&distance(g,p)<5.6;
  // In a solo Compact chase, losing sight at a corner does not change
  // the identity of the one pursuer. Retain the net-displacement audit
  // through a brief sight break, rather than clearing it every other frame.
  const soloCompact=level.rank===3&&game.dorm.profileId==="compact"&&!game.partner&&Object.keys(game.players).length===1;
  const chaseKey=soloCompact?"compact-solo-pursuer":seen?g.type:"last-visible";
  // stepSurvivor clears motion before asking AI for input. Sample this
  // actor's actual previous legal displacement instead of that reset field.
  let chaseSample=p;
  if(soloCompact&&escaping&&level.rank>=2){
    const last=b.chaseSample,age=now-(last?.time??now);
    const motion=last&&last.floor===p.floor&&age>0&&age<=.10?gap(last,p)/age:0;
    chaseSample={...p,motion};
    b.chaseSample={...point(p),time:now};
  }else delete b.chaseSample;
  if(escaping&&level.rank>=2&&observeDormOscillation(b,chaseSample,now,chaseKey)){
    b.replanChaseUntil=now+1.6;b.flee=fleePlan(game,p,b);b.nextFlee=now+1.6;
  }
  const routeEscape=escaping&&b.replanChaseUntil>now&&!!b.flee;
  if(close){
    b.job=null;
    const drop=botPalletInput(game,p,g);if(drop)return drop;
  }
  const tactic=close?asHunter(game,g,()=>specialistDefense(game,p,g)):null;
  if(tactic&&!tactic.flee)return tactic;
  if(close&&!tactic?.flee){
    const yaw=yawTo(p,g),canStun=!g.stunRest&&!dashProtected(g)&&!goldProtected(g);
    // A safe recovery-window escape saves a finite ward for an actual hit.
    if(level.rank>=2&&g.attack?.phase==="recovery"){
      const lane=botChaseObstacleInput(game,p,g,dt);
      if(lane?.use?.startsWith("vault:"))return lane;
    }
    if(canStun&&wardCount(p)&&distance(g,p)<level.ward&&canWard({...p,yaw,pitch:0},g,game))return {...idle,ward:true,yaw};
    const obstacle=botChaseObstacleInput(game,p,g,dt);if(obstacle)return obstacle;
    const local=!routeEscape&&shortEscapeInput(game,p,g);if(local)return local;
    if(!routeEscape&&canStun&&botDefensiveBeam(game,p,g)){
      // Interpose a light while retreating, rather than hold indefinitely
      // when the beam resists. It uses the exact normal movement and battery.
      const back={x:p.x+Math.sin(yaw)*.55,z:p.z+Math.cos(yaw)*.55,floor:p.floor};
      const free=usable(game,p,back);
      // A fragile solo player pinned to a wall cannot charge two seconds
      // of light while an active visible hunter closes in. Keep the
      // ordinary safe retreat/ward/vault policies; in this specific case
      // let the already-existing route escape try another direction.
      const cannotFinish=pinnedRunnerBeamImpossible(game,p,g,free);
      if(!cannotFinish)return {...idle,light:true,yaw,forward:free?(level.rank>=2?-1:-.8):0,skill:level.rank>=1&&free&&p.job==="runner"&&!p.recharge};
    }
  }
  if(dangerous){const obstacle=botChaseObstacleInput(game,p,g,dt);if(obstacle)return obstacle;}
  if(dangerous&&!p.work&&!p.exitPose&&distance(g,p)>2.65){
    // A curtain that actually cuts the visible pursuit line or an open
    // bedroom door between this player and the hunter buys a real escape
    // window. Never toggle cover blindly, or claim an unseen ghost's side.
    for(const c of curtains){
      if(c.floor!==p.floor||game.dorm.curtains.includes(c.id)||gap(c,p)>1.35||!intersects(p,g,c))continue;
      const yaw=yawTo(p,c);
      if(dormAction(game,{...p,yaw})?.kind==="curtain")return {...idle,yaw,use:true};
    }
    for(const d of dormPlan(game.dorm,p.floor).doors){
      if(doorClosed(game,d.number)||gap(p,d)>1.4||!insideDoor(p,d)||insideDoor(g,d))continue;
      const yaw=yawTo(p,d),a=roomDoorAction(game,{...p,yaw});
      if(a?.kind==="roomDoor"&&a.number===d.number&&!dormAction(game,{...p,yaw}))return {...idle,yaw,use:true};
    }
  }
  // A downed teammate has a finite deadline. A viable, safe rescue can
  // interrupt a persistent work board; the board retains committed progress.
  // Keep a still-valid rescue going instead of abandoning it to an old trail.
  let rescue=null;
  if(game.rescuePilot&&Object.values(game.players).some(q=>q!==p&&q.downed&&!q.eliminated)){
    if(now>=(b.nextRescueCheck||0)||p.rescuing!=null){
      b.rescue= rescuePlan(game,p,b);b.nextRescueCheck=now+.3;
    }
    rescue=b.rescue?.object?.downed?b.rescue:null;
    if(rescue){
      b.job=rescue;b.flee=null;
      if(p.work)return {...idle,work:{session:p.work.session,step:p.work.step,button:-1}};
      if(p.exitPose)return {...idle,use:"exit:cancel"};
      if(rescue.needsShield&&!p.recharge)return {...idle,skill:true,yaw:yawTo(p,rescue.object)};
      if(p.rescuing!=null&&rescueAction(game,p))return idle;
      if(rescueAction(game,p))return {...idle,use:true};
      const approach=direction(game,p,rescue.object,dt);
      if(level.rank>=1&&p.job==="runner"&&!p.recharge&&approach.forward&&estimate(p,rescue.object)>5)approach.skill=true;
      return approach;
    }
  }else b.rescue=null;
  if(level.rank===3&&b.job?.kind==="rescue"&&!rescue&&p.rescuing==null){b.job=null;b.nextChoice=now;}
  if(escaping){
    if(!b.flee||now>=b.nextFlee&&!(b.flee.kind==="hide"&&estimate(p,b.flee.at)<.5)||b.flee.kind!=="hide"&&estimate(p,b.flee.at)<.22){
      b.flee=fleePlan(game,p,b);b.nextFlee=now+.8;
    }
    const plan=b.flee;
    if(plan){
      if(plan.kind==="hide"&&gap(p,plan.at)<.25){
        if(p.exitPose)return {...idle,use:"exit:cancel"};
        const yaw=yawTo(p,plan.object),a=dormAction(game,{...p,yaw,work:null});
        if(a?.kind==="hide"&&a.number===plan.object.number)
          return {...idle,yaw,use:true,...(p.work?{work:{session:p.work.session,step:p.work.step,button:-1}}:{})};
        // An unavailable hide (occupied or another prompt takes precedence)
        // cannot consume the whole encounter while we stand motionless.
        b.flee=null;b.nextFlee=now;
      }
      const walk=direction(game,p,plan.at,dt);
      return {...walk,skill:p.job==="runner"&&!p.recharge};
    }
    // No route out: cancel work and attempt to reach a walkable space rather
    // than keep tapping on a terminal while a visible attacker closes in.
    if(p.work)return {...idle,work:{session:p.work.session,step:p.work.step,button:-1}};
    if(p.exitPose)return {...idle,use:"exit:cancel"};
  }else b.flee=null;
  if(p.work){delete b.workApproach;b.job={kind:"work",key:p.work.id,at:point(p)};return {...idle,work:solveDormView(game,p,dt)};}
  if(p.exitPose){b.job={kind:"work",key:p.exitPose.id,at:point(p)};markDormBotIntent(p,p.exitPose.id,now);return idle;}
  if(p.rescuing&&rescueAction(game,p))return idle;
  const supply=localSupply(game,p,b,now);
  if(supply){
    if(supply.supplyGoal)return direction(game,p,supply.supplyGoal,dt);
    return supply;
  }
  if(now>=b.nextChoice||!b.job||b.job.kind==="work"&&(!available(game,b.job.key)||workOwner(game,b.job.key))||
      b.job.kind==="rescue"&&!b.job.object?.downed||b.job.kind==="drawer"&&game.dorm.opened.includes(b.job.object.index)){
    b.job=choose(game,p,b);b.nextChoice=now+1;
  }
  const job=b.job;if(!job)return idle;
  // A sole unfinished public objective must not be reserved forever
  // by a teammate repeatedly taking a long detour. Track only our
  // own progress toward it, release an unstarted reservation on a
  // sustained lack of improvement, and let the team reassign normally.
  if(level.rank===3&&game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4&&!done(game,"report")&&job.kind==="work"&&!tasks[job.key]?.optional){
    if(now>=(b.nextWorkAudit??0)){
      b.nextWorkAudit=now+1;
      const remaining=visibleObjectives(game).filter(id=>!tasks[id]?.optional);
      if(remaining.length===1&&remaining[0]===job.key){
        const distance=measuredRoute(game,p,job.at).length;
        if(observeDormWorkApproach(b,job.key,distance,now)){
          b.avoid.set(job.key,now+12);b.job=null;b.nextChoice=now;delete b.workApproach;return idle;
        }
      }else delete b.workApproach;
    }
  }else delete b.workApproach;
  if(job.kind==="work"&&atWork(game,p,job.key)){
    const targetAt=target(game,job.key),yaw=yawTo(p,targetAt);
    // Use the interaction the user would see (room lights, doors and a
    // second workbench may be within reach); don't assert a hidden action.
    const a=dormAction(game,{...p,yaw});
    if(a?.idTask===job.key){markDormBotIntent(p,job.key,now);return {...idle,yaw,use:true};}
  }
  if(job.kind==="rescue"&&rescueAction(game,p))return {...idle,use:true};
  if(job.kind==="rescue")job.at=point(job.object);
  if(job.kind==="drawer"&&gap(p,job.at)<.24){
    const yaw=yawTo(p,job.object),pitch=-.68,a=dormAction(game,{...p,yaw,pitch});
    if(a?.kind==="searchDrawer")return {...idle,yaw,pitch,use:true};
  }
  if(b.last&&gap(b.last,p)<.006&&b.last.floor===p.floor)b.stuck+=dt;else b.stuck=0;
  b.last=point(p);
  if(b.stuck>2.2&&(level.rank>=1||job.kind!=="standby")){
    b.avoid.set(job.key,now+7);b.job=null;b.nextChoice=now;b.stuck=0;
  }
  const d=estimate(p,job.at);
  if(job.kind==="standby"&&d<.25)return idle;
  // An audible but unseen ghost yields no usable bearing. Walk quietly
  // past that area instead of deriving its exact coordinates from the host.
  const cue=roundHunters(game).map(h=>asHunter(game,h,()=>isCloaked(h)?cloakSound(game,p):normalStepCue(game,p))).filter(Boolean).sort((a,b)=>a.distance-b.distance)[0];
  const quiet=!!cue&&!seen&&cue.distance<=5;
  const {straight,...walk}=direction(game,p,job.at,dt,quiet?HUMAN_SNEAK:HUMAN_WALK*boost(p),!quiet&&!seen&&job.kind==="work");
  if(job.kind==="work"&&b.job===job&&available(game,job.key)&&(walk.use||Math.hypot(walk.forward||0,walk.right||0)>.01))markDormBotIntent(p,job.key,now);
  const input={...walk,crouch:quiet};
  if(level.rank>=1&&p.job==="runner"&&!p.recharge&&walk.forward&&quiet&&d>4){
    input.crouch=false;input.skill=true;
  }
  return straight&&b.job===job?rememberWalk(game,p,job.at,input,job.key):input;
}
export {selectPursuitTarget as selectDormGhostTarget};
const patrol=[{x:-8,z:-9.8},{x:8,z:-9.8},{x:-8,z:9.8},{x:8,z:9.8}];
const hunters=new WeakMap();
// Use a straight swept lane only where the current body and every sample
// are traversable. The standard movement/collision tick still owns travel.
// This avoids unnecessary half-metre grid zigzags during visible pursuit.
export function directDormHuntInput(game,g,q,dt,speed){
 if(!q||g.floor!==q.floor||stairAt(g)||stairAt(q)||!sight(g,q,game))return null;
 const d=gap(g,q);
 if(d<.025||d>7)return null;
 const samples=Math.ceil(d/.12);
 for(let i=1;i<=samples;i++){
   const t=i/samples,at={x:g.x+(q.x-g.x)*t,z:g.z+(q.z-g.z)*t,floor:g.floor};
   if(stairAt(at)||!dormClear(game,at.x,at.z,at.floor,.25))return null;
 }
 return {yaw:yawTo(g,q),pitch:0,forward:Math.min(1,d/Math.max(.001,dt*speed)),right:0};
}
// A visible lane switching between legal and blocked is not itself a stall.
// Require repeated switches and a near-stationary body before committing
// briefly to the normal grid route; no change to movement or collision.
export function holdDormDirectRoute(mind,g,direct,now){
  // Repeated legal/blocked direct lanes at a furniture edge can cause
  // the grid route to pull back to its previous node every other tick.
  // Commit briefly to the existing collision-safe route after a
  // fast alternation, then resume ordinary visible interception.
  if(!mind.directProbe||mind.directProbe.floor!==g.floor||now-mind.directProbe.at>1.4||gap(mind.directProbe,g)>.26)
    mind.directProbe={...point(g),at:now,switches:0};
  if(direct&&!mind.directLast&&now-(mind.directLoss??-Infinity)<.25)mind.directProbe.switches++;
  if(!direct&&mind.directLast)mind.directLoss=now;
  mind.directLast=!!direct;
  if(mind.directProbe.switches>=8&&now-mind.directProbe.at>=.6&&gap(mind.directProbe,g)<.26){
    mind.directHold=now+.65;mind.directProbe.switches=0;
  }
  return now<(mind.directHold??0);
}
// A forward silhouette is a search waypoint, never a combat sensor.
export function dormVelcrossVisibleSearch(game,g,team){
  if(g.type!=="velcross")return null;
  return dormForwardVisibleSearch(game,g,team);
}
// Expert Evelyn is a passive hunter and can use the same actually drawn
// forward silhouette to plan a walk. Mechanical sight and attacks stay
// unchanged. Lower tiers retain their established attention.
export function dormDollVisibleSearch(game,g,team){
  if(g.type!=="doll"||hunterLevel(game,g).rank!==3)return null;
  return dormForwardVisibleSearch(game,g,team);
}
function dormForwardVisibleSearch(game,g,team){
  const rank=hunterLevel(game,g).rank;
  if(!game.dorm||rank<2||game.dorm.profileId!=="standard"||game.partner||Object.keys(game.players).length!==4||done(game,"report"))return null;
  const f={x:Math.sin(g.yaw),z:Math.cos(g.yaw)};
  const visible=team.map(([,p])=>({p,d:gap(g,p)})).filter(({p,d})=>!p.echo&&!p.downed&&!p.escaped&&!p.shield&&p.floor===g.floor&&samePhotoDimension(p,g)&&d>5.4&&d<=[0,0,9,10][rank]&&((p.x-g.x)*f.x+(p.z-g.z)*f.z)/d>=Math.cos(Math.PI/4)&&hunterVisible(g,p,game)&&sight(g,p,game)).sort((a,b)=>a.d-b.d);
  for(const {p} of visible){const q=point(p);if(dormRoute(game,g,q).length)return q;}
  return null;
}
export function dormHunt(game,team,dt,speed,goal=null){
  const g=game.ghost,sensed=selectPursuitTarget(game,team);
  if(goal)return direction(game,g,goal,dt,speed);
  let mind=hunters.get(g);if(!mind){mind={last:null,stuck:0,floors:0};hunters.set(g,mind);}
  if(sensed){
    const [slot,p]=sensed;
    g.trail={...point(p),slot,score:1,ttl:ghostProfile(g).memory};g.roam=null;
    // Intercept lateral movement. Keep only the last actual sighting as
    // memory and never chase a prediction through a wall or a floor.
    const rank=hunterLevel(game,g).rank,now=game.team.time;
    // A legal visible target can still leave the body stuck at a grid/
    // obstacle edge. Use own net displacement, not instantaneous speed
    // that may oscillate, then commit to a nearby legal side-step. Scope
    // this trial to Velcross and measured Standard Vesper; no hidden position.
    if((g.type==="velcross"&&rank>=1||g.type==="shadow"&&rank>=2&&game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4)&&gap(g,p)>2.6&&!stairAt(g)){
      const memory=mind.riftWalk;
      if(!memory||memory.slot!==String(slot)||memory.floor!==g.floor){
        mind.riftWalk={slot:String(slot),floor:g.floor,x:g.x,z:g.z,at:now};
      }else{
        const detour=memory.detour;
        if(detour&&now<memory.until&&gap(g,detour)>.15){
          const walk=directDormHuntInput(game,g,detour,dt,speed);
          if(walk)return walk;
        }
        if(gap(memory,g)>.35){Object.assign(memory,{x:g.x,z:g.z,at:now});delete memory.detour;}
        else if(now-memory.at>1.1){
          const choices=[];
          const bearing=Math.atan2(p.z-g.z,p.x-g.x);
          for(const r of [.85,1.4])for(let i=0;i<12;i++){
            const a=bearing+i*Math.PI/6,q={...point(g),x:g.x+r*Math.cos(a),z:g.z+r*Math.sin(a)};
            if(!directDormHuntInput(game,g,q,dt,speed))continue;
            const route=measuredRoute(game,q,p);
            if(Number.isFinite(route.length))choices.push({q,cost:route.length+.35*r});
          }
          choices.sort((a,b)=>a.cost-b.cost);
          memory.at=now;memory.x=g.x;memory.z=g.z;
          if(choices.length){memory.detour=choices[0].q;memory.until=now+1.2;return directDormHuntInput(game,g,memory.detour,dt,speed);}
        }
      }
    }else delete mind.riftWalk;
    if(rank>=2&&gap(g,p)>2.6&&!stairAt(g)&&observeDormOscillation(mind,g,now,String(slot))){
      mind.stableChase={slot:String(slot),goal:point(p),until:now+1.8};
    }
    const stable=mind.stableChase;
    if(stable?.slot===String(slot)&&now<stable.until&&gap(p,stable.goal)<2.2&&gap(g,stable.goal)>.3)
      return direction(game,g,stable.goal,dt,speed);
    const lead=interceptPoint(game,g,sensed,speed);
    if(rank>=1){
      const direct=directDormHuntInput(game,g,rank>=2?lead||p:p,dt,speed)||directDormHuntInput(game,g,p,dt,speed);
      if(rank===3){
        if(holdDormDirectRoute(mind,g,direct,now))return direction(game,g,p,dt,speed);
      }
      if(direct)return direct;
    }
    if(lead&&usable(game,p,lead))return direction(game,g,lead,dt,speed);
  }else if(g.trail&&((g.trail.ttl-=dt)<=0||distance(g,g.trail)<.24))g.trail=null;
  if(inspectCompactRoom(game,dt,g.roam&&distance(g,g.roam)<.24,goal)){
    mind.last=null;mind.stuck=0;
    return direction(game,g,null,dt,speed);
  }
  // Remember our own travel direction on a stair, not any unseen actor.
  // On loss of a visible trail, completing the current flight may be
  // more coherent than reversing to the same-floor landing.
  const flight=stairAt(g);
  if(g.type==="shadow"&&flight&&flight.id!=="C"&&mind.last&&stairAt(mind.last)===flight&&Math.abs(g.z-mind.last.z)>.003)
    mind.flightTravel={id:flight.id,up:g.z<mind.last.z,at:game.team.time};
  mind.stuck=mind.last&&mind.last.floor===g.floor&&gap(mind.last,g)<.004?mind.stuck+dt:0;
  mind.last=point(g);
  let blockedPatrolWall=null;
  if(mind.stuck>3){
    // Hard Vesper can reroll the same unreachable P02 side after an
    // actual three-second stationary patrol. Prefer a real reachable
    // route around the settled pallet on this retry; retain normal
    // perception, pursuit, break timings and Expert's existing policy.
    if(!sensed&&!g.trail&&g.roam?.floor===g.floor&&g.type==="shadow"&&hunterLevel(game,g).rank===2&&
       game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4){
      blockedPatrolWall=(game.romanWalls||[]).find(w=>w.pallet&&w.floor===g.floor&&
        game.pallets?.[w.id]?.landed&&!game.pallets[w.id].remaining&&
        wallProjection(w,g.x,g.z)?.distance<=1.35&&!dormRoute(game,g,g.roam,w).length)??null;
    }
    g.trail=null;g.roam=null;mind.stuck=0;
  }
  if(!g.trail){
    // Once escape is announced, sweep the known gates between
    // sightings. Never consult which gate has a worker or their progress.
    const rank=hunterLevel(game,g).rank,openGates=dormRoutes(game).filter(id=>done(game,id));
    // Normal Evelyn and Nox now notice the visible report completion after a modest
    // delay on Standard. Hard/Expert react immediately; Easy does not
    // coordinate public gates. No private preparation or worker read.
    const report=done(game,"report");
    if(report)mind.reportSeenAt??=game.team.time;
    const normalReady=rank===1&&["doll","blackout"].includes(g.type)&&game.dorm.profileId==="standard"&&!game.partner&&
      Object.keys(game.players).length===4&&game.team.time-(mind.reportSeenAt??Infinity)>=8;
    const gates=rank>=1&&report&&(rank>=2||normalReady||openGates.length>0);
    const gateSignature=openGates.join(",");
    if(gates&&(!mind.gates||mind.gateSignature!==gateSignature)){
      mind.gates=true;mind.gateSignature=gateSignature;mind.gateVisited=new Set();g.roam=null;
    }
    if(!gates){
      const points=floor=>{
        const plan=dormPlan(game.dorm,floor);if(!plan)return [];
        return [...patrol,...plan.rooms.filter(r=>r.id!==312||game.dorm.done.includes("unlock"))]
          .map(q=>({...sites[q.id]?.stand??q,floor,v2:true})).filter(q=>dormClear(game,q.x,q.z,floor));
      }, reachable=q=>dormRoute(game,g,q).length>0;
      const publicArea=bloodTrailChoice(game,g,reachable)||publicPatrolChoice(game,g,points,reachable);
      if(publicArea){g.roam=publicArea;g.roamClock=0;}
      else if((g.type==="velcross"&&rank>=2||g.type==="doll"&&rank===3)&&game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4&&game.team.time>=(mind.scanAt??0)){
        // Normal rendering can show a real silhouette beyond the
        // mechanical vision range. Go to that one visible point only.
        mind.scanAt=game.team.time+[0,0,.9,.65][rank];
        const q=g.type==="doll"?dormDollVisibleSearch(game,g,team):dormVelcrossVisibleSearch(game,g,team);
        if(q){g.roam=q;g.roamClock=0;}
      }
    }
    const idlePing=inactivityPatrolChoice(game,g,q=>dormRoute(game,g,q).length>0);
    if(idlePing){g.roam=idlePing;g.roamClock=0;}
    g.roamClock+=dt;
    if(!g.roam||distance(g,g.roam)<.24||g.roamClock>25){
      g.roamSeed=(Math.imul(g.roamSeed,1664525)+1013904223)>>>0;
      const floor=g.roamClock>25?g.floor%dormLevelsFor(game.dorm).length+1:g.floor;
      if(floor!==g.floor)g.roamClock=0;
      const options=[...patrol,...dormPlan(game.dorm,floor).rooms.filter(r=>r.id!==312||game.dorm.done.includes("unlock"))]
        .map(destination=>({...sites[destination.id]?.stand??destination,floor,v2:true}))
        .filter(q=>dormClear(game,q.x,q.z,floor));
      const ranked=options.map((_,i)=>options[(g.roamSeed+i)%options.length]);
      if(gates){
        const ids=openGates.length?openGates:dormRoutes(game),available=ids.map(id=>({id,q:target(game,id).stand}));
        if(ids.every(id=>mind.gateVisited?.has(id)))mind.gateVisited=new Set();
        const chosen=available.filter(({id,q})=>!mind.gateVisited?.has(id)&&distance(g,q)>2).sort((a,b)=>estimate(g,a.q)-estimate(g,b.q));
        if(chosen.length){mind.gateVisited??=new Set();mind.gateVisited.add(chosen[0].id);ranked.unshift(...chosen.map(({q})=>q));}
        else if(openGates.length){
          // One opened gate can be guarded from its legal nearby approach,
          // not by walking randomly to unrelated rooms.
          const q=available[0].q,near=[];
          for(const r of [6,4])for(let k=0;k<8;k++){const a=k*Math.PI/4,p={x:q.x+Math.cos(a)*r,z:q.z+Math.sin(a)*r,floor:q.floor,v2:true};if(dormClear(game,p.x,p.z,p.floor)&&sight(q,p,game))near.push(p);}
          ranked.unshift(...near);
        }
      }
      const legalRetry=blockedPatrolWall?ranked.filter(q=>dormRoute(game,g,q,blockedPatrolWall).length):[];
      const choices=legalRetry.length?legalRetry:ranked;
      g.roam=choices.find(q=>awayFromKnockdown(game,g,q)&&dormRoute(game,g,q).length)
        ??choices.find(q=>dormRoute(game,g,q).length)??null;
      // If a public gate update (or Warden pursuit ending) leaves no patrol while the body is
      // already on a flight, its baked grid has no middle-flight cell. Normal Evelyn reproduced a 44s idle stall here.
      // Exit the current legal half-flight first; nextTurn already walks
      // ordinary stairs. Do not alter general route costs/assignments or
      // let the hunter use a hidden worker location.
      const standardSolo=game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4;
      if(!g.roam&&(standardSolo&&(rank===3&&(gates&&openGates.length||g.type==="warden"||g.type==="shadow"||g.type==="blackout")||rank===1&&g.type==="doll"||rank===2&&(["warden","blackout"].includes(g.type)||g.type==="shadow"&&mind.stuck>.75))||
        !standardSolo&&g.type==="shadow"&&rank>=2)){
        const s=stairAt(g);
        if(s){
          const upper=g.z<=s.z-run/2,travel=mind.flightTravel;
          const follow=g.type==="shadow"&&!gates&&travel?.id===s.id&&game.team.time-travel.at<2;
          const lower=g.floor-Number(upper),up=follow?travel.up:upper;
          const foot=stairFoot(s,lower+Number(up),!up);
          if(dormClear(game,foot.x,foot.z,foot.floor))g.roam=foot;
        }
      }
    }
  }
  // A public gate waypoint can become an oscillating path near furniture.
  // Check own net displacement, not a hidden survivor. Keep the same gate
  // destination and take one measured, collision-clear lateral step.
  const standardVesper=game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4;
  const ownRoute=g.trail||g.roam,rank=hunterLevel(game,g).rank;
  // Vesper uses the same legal detour for a nonstandard patrol waypoint
  // or the measured Echo-equipped Standard exit route.
  const shadowRoute=g.type==="shadow"&&rank>=2&&(!standardVesper||g.perk==="shadowEcho"&&!g.trail&&done(game,"report"))&&
    ownRoute?.floor===g.floor&&gap(g,ownRoute)>1.2;
  // Hard Evelyn can remain oscillating on a legal route even while the
  // destination changes floors. Only own movement and public route count.
  const dollRoute=g.type==="doll"&&rank===2&&standardVesper&&ownRoute&&(ownRoute.floor!==g.floor||gap(g,ownRoute)>1.2);
  if(!sensed&&(shadowRoute||dollRoute)&&!stairAt(g)){
    const now=game.team.time,goal=ownRoute,memory=mind.echoGateWalk;
    if(!memory||memory.floor!==g.floor||memory.goal.floor!==goal.floor||gap(memory.goal,goal)>.6)mind.echoGateWalk={...point(g),at:now,goal:point(goal)};
    else {
      if(memory.detour&&now<memory.until&&gap(g,memory.detour)>.15){
        const walk=directDormHuntInput(game,g,memory.detour,dt,speed);
        if(walk)return walk;
      }
      if(gap(memory,g)>.35){Object.assign(memory,{...point(g),at:now});delete memory.detour;}
      else if(now-memory.at>1.3){
        const choices=[],bearing=Math.atan2(goal.z-g.z,goal.x-g.x);
        for(const r of [.85,1.4])for(let i=0;i<12;i++){
          const a=bearing+i*Math.PI/6,q={...point(g),x:g.x+r*Math.cos(a),z:g.z+r*Math.sin(a)};
          if(!directDormHuntInput(game,g,q,dt,speed))continue;
          const route=measuredRoute(game,q,goal);
          if(Number.isFinite(route.length))choices.push({q,cost:route.length+.35*r});
        }
        choices.sort((a,b)=>a.cost-b.cost);
        Object.assign(memory,{...point(g),at:now});
        if(choices.length){memory.detour=choices[0].q;memory.until=now+1.2;return directDormHuntInput(game,g,memory.detour,dt,speed);}
      }
    }
  }else delete mind.echoGateWalk;
  return direction(game,g,g.trail||g.roam,dt,speed);
}

// Read-only view of the allocation for the exhibition and simulations.
// Do not invoke choose()/brainOf() or return the mutable job object.
export function observeDormBotAllocation(game,p){
  const job=brains.get(p)?.job;
  const active=p.exitPose?.id??p.work?.id;
  return {kind:active?"work":job?.kind??null,key:active??job?.key??null,objective:!!active||job?.kind==="work"};
}
