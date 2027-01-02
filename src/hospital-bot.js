import {questCompletionNotices} from "./quest-completion.js";
import {shadowBotTravelEnter} from "./shadow-skill.js";
import {hunterVisible} from "./hearing.js";
import {botDefensiveBeam,botPaidBeamHold} from "./bot-defense-budget.js";
import {assistedTurn,rememberWalk} from "./bot-assist.js";
import {selectPursuitTarget,interceptPoint} from "./bot-pursuit.js";
import {inactivityPatrolChoice} from "./inactivity.js";
import {publicPatrolChoice,bloodTrailChoice} from "./bot-patrol.js";
import {specialistDefense,compareThreats} from "./arena-tactics.js";
import {recordBot} from "./bot-input.js";
import {survivorLevel,hunterLevel} from "./bot-level.js";
import {samePhotoDimension} from "./world-dimension.js";
import {linkStations} from "./task-link-stations.js";
import {isCompact} from "./map-scope.js";
import {readGrid} from "./nav-grid.js";
import {botVault,botPalletInput,botChaseObstacleInput,botPalletExitInput} from "./roman-wall.js";
import { closedDoors,grounds,F1,F2,ROOF,hospitalClear,hospitalStaticClear,insideHospital,hospitalPlan,hospitalLevelsFor,hospitalPlans,outlines,levels,hospitalStairAt,hospitalStairWaypoint,walkHospital,hospitalLiftDoorBlocks } from "./hospital-plan.js";
import { currentTasks,escapeTasks,hospitalTravel,startTravel,liftCanBoard,hospitalInsideLift,liftDoorOpen,hospitalDoorAction,toggleHospitalDoor,hospitalTaskId,hospitalAvailableTasks,hospitalCaseComplete,hospitalRequiredTask,hospitalEscapePlans } from "./hospital.js";
import { distance,hospitalPassable,blockedByDevice,sight } from "./floor.js";
import { botChaseSpeed,ghostProfile,inspectCompactRoom,awayFromKnockdown,recoveredSiteChoice } from "./hunt-tuning.js";
import {questBotRequest,questView} from "./quest-work.js";
import {exitOpeningState,exitIsOpen,exitWorkRate,EXIT_OPEN_SECONDS} from "./exit-opening.js";
import { rescueSecondsLeft, rescueFraction,selfRecoveryBeatsHelp, RESCUE_RULES,rescueAction,canRescue,repeatedRescue,standing } from "./rescue.js";
import { actionAt } from "./story.js";
import { CAPACITY,lightCharge,usableLight,wardCount,remainingLightStuns } from "./inventory.js";
import { boost,walkSeconds } from "./abilities.js";
import { asHunter,hunters,hunterAllyPoint } from "./hunters.js";
import { isCloaked,dashProtected } from "./ghost-powers.js";
import { goldProtected } from "./ghost-perks.js";
import {hasMinor} from "./minor-perks.js";
import { canWard,RULES } from "./game.js";
import { hospitalSupportAssignments,hospitalSupportUse,isHospitalSupport } from "./hospital-support.js";
export { hospitalSupportSnapshot } from "./hospital-support.js";

// Cache geometry and steering only on the host. Every edge and every shortcut
// is tested with the same expanded obstacles as the moving actor.
const grids=new Map(),routes=new WeakMap(),retreats=new WeakMap(),rescueThreats=new WeakMap(),rescuePlans=new WeakMap();
const key=(x,z)=>x*256+z;
function gridBounds(floor){
  const shape=floor===F1?grounds:outlines[floor];
  const xs=shape.map(v=>v[0]),zs=shape.map(v=>v[1]);
  const left=Math.min(...xs)+1,top=Math.min(...zs)+1;
  return {left,top,width:Math.max(...xs)-left,height:Math.max(...zs)-top};
}
export function bakeHospitalGrid(floor,h){
  const {left,top,width,height}=gridBounds(floor);
  const cells=new Uint8Array(width*height);
  for(let i=0;i<cells.length;i++){
    const x=left+Math.floor(i/height),z=top+i%height;
    if(isCompact(h)?!hospitalStaticClear(x,z,floor,h):!hospitalClear(x,z,floor,h?{hospital:h,staticGrid:true}:null))continue;
    const p={x,z,floor};
    cells[i]=1;
    if(cells[i-height]&&hospitalPassable(p,{x:x-1,z,floor},[],h))cells[i]|=2;
    if(i%height&&cells[i-1]&&hospitalPassable(p,{x,z:z-1,floor},[],h))cells[i]|=4;
  }
  return cells;
}
function grid(floor,h){
  // Raw architectural queries and a live legacy Full round use different
  // grids even though Full keeps its legacy wire format.
  const id=h?(h.profileId??"full")+":"+floor:floor;
  if(grids.has(id))return grids.get(id);
  const {left,top,width,height}=gridBounds(floor),nodes=new Map();
  const cells=typeof HOSPITAL_GRIDS==="undefined"?bakeHospitalGrid(floor,h):readGrid(HOSPITAL_GRIDS[id],width*height);
  for(let i=0;i<cells.length;i++){
    if(!cells[i])continue;
    const x=left+Math.floor(i/height),z=top+i%height;
    const n={x,z,floor,edges:[]};nodes.set(key(x,z),n);
    for(const other of [cells[i]&2&&nodes.get(key(x-1,z)),cells[i]&4&&nodes.get(key(x,z-1))]){
      if(other){n.edges.push(other);other.edges.push(n);}
    }
  }
  grids.set(id,nodes);
  return nodes;
}
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// The automatic first tread extends 54 cm beyond each upper stair wall.
// A diagonal shortcut across it can board the opposite flight. Integer
// grid edges already miss the treads. Exclude them from smoothing too.
// blockedByDevice expands each side by the actor's 0.23 m radius.
const flightTreads=new Map(levels.map(f=>[f,hospitalPlans[f].ports.filter(q=>q.kind==="stairs").map(q=>
  ({x:q.x,z:q.core.z-q.dir*.27,w:2-.46,d:.54-.46}))]));
export function hospitalWaypoint(p,target,game){
  // Ordinary room leaves may be opened by either role, so plan through
  // them, but still steer to and operate the leaf before crossing. Other
  // closed devices remain real path obstacles.
  const devices=[...closedDoors(game,p.floor).filter(d=>d.kind!=="room"),...(game?.photoCameras||[]).filter(c=>c.floor===p.floor).map(c=>({...c,w:.84,d:.84,kind:"tripod"}))];
  const h=game?.hospital;
  if(h&&(!insideHospital(p,h)||!insideHospital({...target,floor:target.floor??p.floor},h)))return null;
  const treads=isCompact(h)?null:flightTreads.get(p.floor);
  const avoidSteps=treads&&!hospitalStairAt(target)&&!hospitalStairAt(p)&&!blockedByDevice(p,p,treads);
  const legClear=q=>hospitalPassable(p,q,devices,h)&&(!avoidSteps||!blockedByDevice(p,q,treads));
  if(legClear(target))return target;
  const cached=routes.get(p);
  if(cached?.floor===p.floor&&range(cached,target)<.45&&range(p,cached.next)>.15&&legClear(cached.next))return cached.next;
  const nodes=grid(p.floor,h);
  const anchors=a=>{
    const found=[];
    for(let x=Math.floor(a.x)-2;x<=Math.ceil(a.x)+2;x++)for(let z=Math.floor(a.z)-2;z<=Math.ceil(a.z)+2;z++){
      const n=nodes.get(key(x,z));
      if(n&&range(n,a)<2.1&&hospitalPassable(n,a,devices,h))found.push(n);
    }
    return found.sort((x,y)=>range(x,a)-range(y,a));
  };
  const starts=anchors(p),ends=anchors(target);
  if(!ends.length)return null;
  const find=(from,to,canReach=legClear)=>{
    const queue=[...from],prev=new Map(from.map(n=>[n,null])),goals=new Set(to);
    let end=from.find(n=>goals.has(n));
    for(let i=0;i<queue.length&&!end;i++){
      for(const n of queue[i].edges)if(!prev.has(n)&&!blockedByDevice(queue[i],n,devices)){
        queue.push(n);prev.set(n,queue[i]);if(goals.has(n)){end=n;break;}
      }
    }
    if(!end)return null;
    let next=end;
    while(next&&!canReach(next))next=prev.get(next);
    return next;
  };
  // A survivor may be on a legal sub-metre strip alongside a
  // trolley yet have no visible integer grid anchor. Align a short
  // physical step on that strip only when it can connect to the actual
  // route; ordinary movement/colliders still validate every step.
  // Large F1 has the same physical cart geometry; an actual Kairos
  // reached this strip while going to a support station.
  const recoveryFloor=p.floor===F2&&(h?.profileId??"full")==="full"||
    p.floor===F1&&h?.profileId==="large";
  if(!starts.length&&p.job&&recoveryFloor){
    for(const d of [.15,.3,.6,1.2])for(let i=0;i<8;i++){
      const a=i*Math.PI/4,q={x:p.x+Math.cos(a)*d,z:p.z+Math.sin(a)*d,floor:p.floor};
      if(!hospitalClear(q.x,q.z,q.floor,game)||!legClear(q))continue;
      const local=anchors(q);if(!local.length)continue;
      const reachable=n=>hospitalPassable(q,n,devices,h)&&(!avoidSteps||!blockedByDevice(q,n,treads));
      if(find(local,ends,reachable))return q;
    }
  }
  if(!starts.length)return null;
  // Preserve the established route whenever its nearest anchors connect.
  // A narrow real position can see two grid anchors but the closest is
  // isolated by discrete sampling (e.g. F1 lab/storage pinch point).
  // If that pair fails, search alternative legal anchors; no teleports
  // or altered collision, and never use an out-of-scope position.
  const next=find(starts.slice(0,1),ends.slice(0,1))||
    (starts.length>1||ends.length>1?find(starts,ends):null);
  if(next)routes.set(p,{x:target.x,z:target.z,floor:p.floor,next});
  return next;
}
function doorOnLeg(game,p,n){
  if(!n)return null;
  return closedDoors(game,p.floor).filter(d=>d.kind==="room"&&blockedByDevice(p,n,[d]))
    .sort((a,b)=>range(p,a)-range(p,b))[0]||null;
}
export function hospitalDoorApproach(game,p,d){
  const alongX=d.w>d.d,side=Math.sign(alongX?p.z-d.z:p.x-d.x)||1;
  const candidates=[];
  for(const normal of [.45,.62,.85,1,.34,.38,.42]){
    for(const offset of [0,-.3,.3,-.55,.55,-.85,.85,-1.24,1.24,-1.28,1.28]){
      const q={x:d.x+(alongX?offset:side*normal),z:d.z+(alongX?side*normal:offset),floor:p.floor};
      if(range(q,d)>=1.36||!hospitalClear(q.x,q.z,q.floor,game))continue;
      if(hospitalDoorAction(game,{...p,...q},d.id)?.kind==="door")candidates.push(q);
    }
  }
  candidates.sort((a,b)=>range(p,a)-range(p,b));
  if(p.floor===F2&&p.job&&game.hospital.closed[d.id]){
    // Across the narrow staff gallery the opposite leaf can own Use.
    // A legal request by ID is insufficient: bots send ordinary input.
    return candidates.find(q=>{
      const a=actionAt(game,{...p,...q,yaw:yawTo(q,d),pitch:0});
      return a?.kind==="door"&&a.point.door===d.id;
    })??null;
  }
  return candidates[0]??null;
}
function leg(game,p,goal,preferredLift=null){
  const stair=hospitalStairWaypoint(p,goal);
  if(stair)return {at:stair,walkingStairs:true};
  if(p.floor===goal.floor)return {at:goal};
  const inside=hospitalInsideLift(game,p);
  if(inside)return {at:{x:p.x,z:p.z,floor:p.floor,id:inside.id,kind:"lift"},use:"lift:"+goal.floor};
  const to=p.floor+Math.sign(goal.floor-p.floor);
  const choices=hospitalPlan(game.hospital,p.floor).ports.filter(q=>q.kind==="stairs"&&q.to===to||q.kind==="lift"&&
    (liftCanBoard(game,p.floor,q.id,goal.floor)||game.hospital.liftTrips?.[q.id]?.destination===p.floor));
  const cost=q=>range(p,q)+range(q,goal)+(q.kind==="lift"?2:Math.abs(goal.floor-to)*14);
  const at=choices.find(q=>q.kind==="lift"&&q.id===preferredLift)??choices.sort((a,b)=>cost(a)-cost(b))[0];
  if(!at)return {};
  if(at.kind==="stairs"&&range(p,at)<1.25)return {at:{x:at.x,z:at.core.z+at.dir*.85,floor:p.floor},walkingStairs:true};
  if(at.kind==="lift"){
    if(liftDoorOpen(game.hospital,at.id,p.floor)>=.999999)
      return {at:{...at,z:25.2,floor:p.floor}}; // physically walk into the cabin
    return {at,use:game.hospital.liftTrips?.[at.id]?undefined:true}; // call outside, then wait
  }
  return {at};
}
const yawTo=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
const hasFuse=p=>p.items.some(i=>i.type==="fuse");
function spareToDrop(p){
  const lights=p.items.filter(i=>i.type==="light").sort((a,b)=>lightCharge(a)-lightCharge(b));
  const wards=p.items.filter(i=>i.type==="ward");
  // Never abandon a fuse or any other quest item. Prefer dead batteries and
  // duplicates before the last working light/ward.
  return (wards.length>1?wards[0]:null)|| (lights.length>1?lights[0]:null)||wards[0]||lights[0]||null;
}
function visibleHunter(game,p,max=5.4){
  // Do not expose cloaked hunters, hidden coordinates, walls or another
  // floor to the survivor policy. The ordinary host still validates hits.
  return hunters(game).filter(g=>g.active&&!g.delay&&!g.stun&&!g.frozen&&!isCloaked(g)&&distance(p,g)<max&&sight(p,g,game))
    .sort((a,b)=>compareThreats(game,p,a,b))[0]||null;
}
// A pickup can be visible through an F1 service door even when the first
// waypoint to reach it leads out of sight. Alternate acquisition and loss
// at the same spot otherwise reverses a survivor's heading every tick.
// Only abandon an optional detour after repeated failed approaches. The
// item, explicit objectives and the host pickup check remain untouched.
const detours=new WeakMap();
function loopingDetour(game,p,drop){
  let prior=detours.get(p);
  if(prior&&(range(p,prior.drop)>=4||prior.attempts<3&&range(prior,p)>1)){
    detours.delete(p);prior=null;
  }
  if(!drop){
    if(prior)prior.tracking=false;
    return false;
  }
  if(range(p,drop)<1.1||hospitalPassable(p,drop,closedDoors(game,F1),game.hospital)){
    detours.delete(p);return false;
  }
  if(!prior||prior.drop.item.id!==drop.item.id){
    detours.set(p,{x:p.x,z:p.z,drop,attempts:1,tracking:true});
    return false;
  }
  if(!prior.tracking){prior.tracking=true;prior.attempts++;}
  return prior.attempts>=3;
}
function nearbySupply(game,p,goal){
  // Leave a slot for a future fuse instead of exhausting the belt. Only
  // actual visible charged drops are candidates, never synthesized stock.
  if(goal?.kind==="pickup"&&goal.item?.type==="fuse")return null;
  const charge=p.items.reduce((n,i)=>n+lightCharge(i),0),wards=wardCount(p);
  return game.drops.filter(d=>d.floor===p.floor&&distance(p,d)<4&&sight(p,d,game)&&
    (d.item.type==="ward"&&!wards))
    .sort((a,b)=>range(p,a)-range(p,b))[0]||null;
}
// A checkpoint is not worth standing still while a hunter closes in.
// Choose a reachable nearby piece of cover using only a currently visible
// enemy, real geometry and a short remembered retreat, never hidden poses.
function retreatPoint(game,p,g){
  const remembered=retreats.get(p);
  if(remembered&&remembered.until>game.elapsedPlay&&range(p,remembered.target)>1)return remembered.target;
  const candidates=[];
  const add=(x,z)=>{
    if(hospitalClear(x,z,p.floor,game))candidates.push({x,z,floor:p.floor});
  };
  for(const r of hospitalPlan(game.hospital,p.floor).rooms){
    for(const a of [r.entry,r.spawn])if(a&&range(p,a)>3&&range(p,a)<15)add(a.x,a.z);
  }
  for(const radius of [5,9,13])for(let i=0;i<12;i++){
    const a=i*Math.PI/6;add(p.x+Math.cos(a)*radius,p.z+Math.sin(a)*radius);
  }
  const score=q=>range(g,q)-.65*range(p,q)+(sight(q,g,game)?0:5);
  for(const q of candidates.sort((a,b)=>score(b)-score(a)).slice(0,12)){
    if(range(g,q)<range(g,p)+1)continue;
    const next=hospitalWaypoint(p,q,game);
    if(!next||range(next,p)<.05)continue;
    retreats.set(p,{target:q,until:game.elapsedPlay+3.2});return q;
  }
  return null;
}
// A free expert helper very close to a teammate can conserve that
// teammate's limited self revive by taking over a visible active recovery.
// We never consult its private remaining uses. Compare the same published
// percentage and one-second minimum as the ordinary assistance system.
export function conserveHospitalSelfRecovery(game,target,helper,travel){
 if(survivorLevel(game).rank!==3||game.hospital.profileId!=="standard"||
  !target.downed?.self||target.downed.helper!=null||helper.floor!==target.floor||
  helper.work||helper.questPose||helper.exitPose||helper.rescuing!=null||travel>3)return false;
 const selfETA=(1-rescueFraction(target.downed))*RESCUE_RULES.selfHelp;
 const assistETA=travel+Math.max(RESCUE_RULES.minFriendHelp,rescueSecondsLeft(target.downed,helper));
 return travel+.15<selfETA&&assistETA<=selfETA+1.5;
}
// Reserve a single viable rescuer for each downed teammate, prioritising
// an actual ongoing rescue. Other survivors remain on objectives instead
// of converging on one danger area. No damage or revive rule is changed.
export function hospitalRescueAssignment(game,p){
  if(!game.rescuePilot||!standing(p))return null;
  const expert=survivorLevel(game).rank===3;
  const slot=Object.keys(game.players).find(id=>game.players[id]===p);
  // Re-evaluate at a bounded decision cadence, or immediately when the
  // roster/down episode/actual helper changes. Avoid repeated path scans
  // for eight bots on the same authoritative frame.
  const signature=expert?Object.entries(game.players).map(([id,q])=>[id,q.floor,q.downCount,!!q.downed,!!q.downed?.self,q.rescuing??"",q.lives,!!q.hidden,!!q.transit,!!q.firstAidPose,!!q.escaped,!!q.eliminated].join(":")).join("|"):null;
  const cache=expert?rescuePlans.get(game):null;
  if(cache&&cache.signature===signature&&cache.bot===p.bot&&game.elapsedPlay-cache.at<.25)return cache.assignments.get(slot)||null;
  const pending=Object.entries(game.players).filter(([,q])=>q.downed&&!q.eliminated)
    .sort(([,a],[,b])=>Number(repeatedRescue(a))-Number(repeatedRescue(b))||a.downed.remaining-b.downed.remaining);
  const used=new Set(),assignments=new Map();
  for(const [id,target] of pending){
    const active=Object.entries(game.players).find(([,a])=>String(a.rescuing)===id&&canRescue(game,a,target));
    if(active){used.add(active[0]);assignments.set(active[0],target);}
  }
  for(const [id,target] of pending){
    if([...assignments.values()].includes(target))continue;
    const candidates=Object.entries(game.players).filter(([slot,q])=>!used.has(slot)&&standing(q)&&q!==target&&
      (!p.bot||q.bot)&&!q.hidden&&!q.transit&&!q.firstAidPose&&q.camera==null&&samePhotoDimension(q,target)&&
      (distance(q,target)<13||expert&&Math.abs(q.floor-target.floor)===1&&range(q,target)<15));
    // Approximate the first legal route leg and the floor-transition cost;
    // a distant floor is only eligible if it can arrive within the real timer.
    const times=new Map();
    const calculate=q=>{
      if(canRescue(game,q,target))return 0;
      if(!expert)return walkSeconds(q,distance(q,target)-RESCUE_RULES.reach);
      const {at,walkingStairs}=leg(game,q,target);
      if(!at)return Infinity;
      const next=walkingStairs?at:hospitalWaypoint({...q},at,game);
      if(!next)return Infinity;
      const metres=range(q,next)+range(next,at)+(q.floor===target.floor?0:range(at,target)+24*Math.abs(q.floor-target.floor));
      return walkSeconds(q,Math.max(0,metres-RESCUE_RULES.reach));
    };
    const travel=q=>{if(!times.has(q))times.set(q,calculate(q));return times.get(q);};
    const eta=q=>travel(q)+rescueSecondsLeft(target.downed,q);
    const ranked=candidates.filter(([,q])=>{
      // Repeated falls at an unchanged spot while a hunter is actually
      // visible are unsafe; prioritise another surviving objective.
      const visible=visibleHunter(game,q);
      if(repeatedRescue(target)&&visible)return false;
      if(expert){
        // Assign a different, safer teammate instead of repeatedly sending
        // a threatened bot toward the patient. Use only that bot's observation.
        const remembered=rescueThreats.get(q);
        if(visible&&(range(q,visible)<4.5||target.floor===visible.floor&&range(target,visible)<6))return false;
        if(!visible&&remembered&&game.elapsedPlay-remembered.at<2.5&&remembered.floor===target.floor&&range(remembered,target)<5)return false;
      }
      return travel(q)<=target.downed.remaining&&(!expert||!selfRecoveryBeatsHelp(game,target,q,travel(q))||conserveHospitalSelfRecovery(game,target,q,travel(q)));
    }).sort(([,a],[,b])=>eta(a)-eta(b)||Number(!!a.questPose)-Number(!!b.questPose));
    const choice=ranked[0];if(choice){used.add(choice[0]);assignments.set(choice[0],target);}
  }
  if(expert)rescuePlans.set(game,{signature,bot:p.bot,at:game.elapsedPlay,assignments});
  return assignments.get(slot)||null;
}
function matchingAction(action,goal){
  if(!action||!goal||action.kind!==goal.kind)return false;
  if(goal.kind==="unlock"||goal.kind==="leaveSite")return action.route===goal.route&&action.phase===goal.phase;
  return ["task","panel","fuse","escape"].includes(action.kind);
}
function steerHospital(p,target,input,aim=null,dt=.025){
  if(!target)return input;
  const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
  // A graph vertex may be a tiny alignment step around a parked
  // car or narrow opening. Stopping 3.5 cm short can make the next
  // edge invalid forever. Complete real grid steps precisely; keep
  // the ordinary arrival tolerance at authored interaction targets.
  if(d<(target.edges?.length ? .001 : .035))return input;
  input.yaw=aim??yawTo(p,target);
  // The authoritative move integrates axes independently. Full input can
  // overshoot a narrow but valid waypoint into a wall/car, permanently
  // stranding a bot. Stop precisely at the node using the real step speed.
  const freshRunner=input.skill&&p.job==="runner"&&!p.recharge&&!p.power?1.2:1;
  const speed=RULES.walk*boost(p)*freshRunner;
  const amount=Math.min(1,d/Math.max(.00001,dt*speed));
  input.forward=amount*(-Math.sin(input.yaw)*dx-Math.cos(input.yaw)*dz)/d;
  input.right=amount*(Math.cos(input.yaw)*dx-Math.sin(input.yaw)*dz)/d;
  return input;
}
export function hospitalNavigateInput(game,p,goal,dt){
 const input={yaw:p.yaw,pitch:0,forward:0,right:0,light:false};
 const {at,use,walkingStairs}=leg(game,p,goal);if(!at)return input;
 if(use&&range(p,at)<1.1&&hospitalTravel(game,p)?.port?.id===at.id)return {...input,use};
 let n=walkingStairs?at:hospitalWaypoint(p,at,game);
 const door=doorOnLeg(game,p,n);
 if(door){
   const yaw=yawTo(p,door);
   if(hospitalDoorAction(game,{...p,yaw},door.id)?.kind==="door")return {...input,yaw,use:true};
   const approach=hospitalDoorApproach(game,p,door);n=approach?hospitalWaypoint(p,approach,game):null;
 }
 return steerHospital(p,n,input,null,dt);
}
// Shared ordinary-input pilot. The optional objective is also useful for
// deterministic QA of a chosen escape, without injecting a position or
// modifying game state. The engine still decides every pickup, move and hit.
export function hospitalObjectiveInput(game,slot,p,goal,dt=.025){
  const input={yaw:p.yaw,pitch:0,forward:0,right:0,light:false};
  if(!p||p.eliminated||p.downed||p.transit)return input;
  if(p.hidden)return {...input,use:true};
  if(p.camera!=null)return {...input,use:true};
  const folding=botPalletExitInput(game,p,dt);if(folding)return folding;
  const hold=botPaidBeamHold(game,p,dt);if(hold)return hold;
  // A one-heart solo player on their final recovery cannot afford to
  // wait until melee distance while opening in the exposed courtyard.
  // The strong existing heartbeat is a public local warning. Only react
  // early if there is also an unobstructed visible hunter; never use a
  // hidden position, change range globally, or reset the actual gate work.
  const fragileOpening=survivorLevel(game).rank===3&&game.hospital.profileId==="compact"&&Object.keys(game.players).length===1&&
    p.exitPose&&p.lives===1&&(p.selfRevives||0)>=2&&(p.heartbeatProximity||0)>=.4;
  const hunter=visibleHunter(game,p,fragileOpening?7.8:5.4);
  if(survivorLevel(game).rank>=2){
    const safeThreat=hunter??hunters(game).filter(g=>g.active&&!g.delay&&g.stun>=.6&&!isCloaked(g)&&samePhotoDimension(p,g)&&g.floor===p.floor&&distance(p,g)<6.2&&sight(p,g,game)).sort((a,b)=>distance(p,a)-distance(p,b))[0];
    if(safeThreat&&(p.shield>=.6||safeThreat.stun>=.6)){
      const safeWindow=botChaseObstacleInput(game,p,safeThreat,dt,true);
      if(safeWindow)return safeWindow;
    }
  }
  let aim=null,retreat=null;
  if(hunter){
    rescueThreats.set(p,{x:hunter.x,z:hunter.z,floor:hunter.floor,at:game.elapsedPlay});
    const drop=botPalletInput(game,p,hunter);if(drop)return drop;
    aim=yawTo(p,hunter);input.yaw=aim;
    const d=distance(p,hunter);
    const tactic=d<5.6?asHunter(game,hunter,()=>specialistDefense(game,p,hunter)):null;
    if(tactic&&!tactic.flee)return tactic;
    if(survivorLevel(game).rank>=2&&hunter.attack?.phase==="recovery"){
      const lane=botChaseObstacleInput(game,p,hunter,dt);
      if(lane?.use?.startsWith("vault:"))return lane;
    }
    if(!tactic?.flee&&d<survivorLevel(game).ward&&!p.shield&&!hunter.stunRest&&!dashProtected(hunter)&&!goldProtected(hunter)&&canWard({...p,yaw:aim,pitch:0},hunter,game))
      return {...input,ward:true,light:false};
    // The same skill/torch restrictions apply to all roles. A charged
    // beam must really face the hunter; it is off outside perceived danger.
    if(!p.recharge&&p.job==="runner")input.skill=true;
    input.light=!tactic?.flee&&botDefensiveBeam(game,p,hunter);
    const obstacle=botChaseObstacleInput(game,p,hunter,dt);if(obstacle)return obstacle;
    if(game.questEnabled===true&&(d<5.2||fragileOpening&&d<7.8))retreat=retreatPoint(game,p,hunter);
  }
  if(game.questEnabled===true&&!retreat){const saved=retreats.get(p);if(saved&&saved.until>game.elapsedPlay&&range(p,saved.target)>1)retreat=saved.target;}
  if(retreat){
    // Prefer cover over a queued choice. The host cancels the session on
    // actual motion; already committed checkpoints remain resumable.
    const n=hospitalWaypoint(p,retreat,game),door=doorOnLeg(game,p,n);
    if(door){const yaw=yawTo(p,door),action=actionAt(game,{...p,yaw});if(action?.kind==="door"&&action.point.door===door.id)return {...input,yaw,light:false,use:true};}
    if(n)return steerHospital(p,n,input,aim,dt);
  }
  const ally=game.questEnabled===true?hospitalRescueAssignment(game,p):Object.values(game.players).find(q=>q.downed&&distance(p,q)<13);
  if(game.questEnabled===true?(ally&&canRescue(game,p,ally)):rescueAction(game,p))return {...input,use:true};
  if(ally)goal=ally;
  // An autonomous survivor may finish its own active physical checkpoint,
  // following the same nonce and choices as a person. Never start a second
  // job or keep a stale goal while someone else worked in parallel.
  if(game.questEnabled===true&&!ally){
    const view=questView(game,p);
    if(view){
      const own=hospitalAvailableTasks(game,p).find(t=>hospitalTaskId(game,t)===view.id);
      if(own)goal=own;
    }
  }
  if(p.exitPose&&!hunter&&!ally)return {...input,light:false,skill:false};
  if(!goal||goal.kind==="panel"&&!hasFuse(p))return input;
  if(isHospitalSupport(goal)&&!hunter&&!ally){const action=hospitalSupportUse(game,p,goal,input);if(action)return action;}
  const nearGoal=p.floor===goal.floor&&range(p,goal)<1.1&&sight(p,goal,game);
  if(nearGoal&&(goal.kind==="fuse"||goal.kind==="pickup")&&p.items.length>=CAPACITY){
    const spare=spareToDrop(p);if(spare)return {...input,drop:spare.id};
  }
  if(!nearGoal&&!hunter&&!ally&&!isHospitalSupport(goal)){
    const spare=nearbySupply(game,p,goal);
    const loop=p.floor===F1&&p.items.length<CAPACITY-1&&loopingDetour(game,p,spare);
    if(spare&&!loop){
      if(p.items.length<CAPACITY-1)goal={...spare,kind:"pickup"};

    }
  }
  const {at,use,walkingStairs}=leg(game,p,goal);
  if(walkingStairs)return steerHospital(p,at,input,aim,dt);
  if(!at)return input;
  if(range(p,at)<1.1&&sight(p,at,game)){
    if(goal.item){input.pitch=-1;input.yaw=yawTo(p,goal);input.light=false;}
    const action=actionAt(game,goal.item?{...p,pitch:-1,yaw:input.yaw}:p);
    if(use&&action?.port)return {...input,use};
    if(action?.kind==="pickup"&&goal.item&&action.id===goal.item.id)return {...input,use:action.id};
    if(!use&&matchingAction(action,goal))return {...input,use:goal.kind==="leaveSite"?true:game.questEnabled===true?questBotRequest(game,p):true};
  }
  const remote=!hunter&&!ally&&assistedTurn(game,p,at);
  const nudge=remote&&(!isCompact(game.hospital)||hospitalPassable(p,remote,closedDoors(game,p.floor),game.hospital));
  let n=nudge?remote:hospitalWaypoint(p,at,game);
  const door=doorOnLeg(game,p,n);
  if(door){
    const yaw=yawTo(p,door);
    const action=actionAt(game,{...p,yaw});
    if(action?.kind==="door"&&action.point.door===door.id)return {...input,yaw,light:false,use:true};
    const approach=hospitalDoorApproach(game,p,door);
    n=approach?hospitalWaypoint(p,approach,game):null;
  }
  // While aiming at a visible hunter, retreat/strafe toward the real route
  // instead of turning the torch away to move. No collision bypass.
  const walk=steerHospital(p,n,input,aim,dt);
  return !hunter&&!ally&&!door?rememberWalk(game,p,n,walk):walk;
}
// Host-private reservations, never transmitted as completed/owned work.
// Preserve a bot's legal route and allocate each free station to exactly
// one eligible nearby bot. A real pulse session always has precedence.
const assignmentCache=new WeakMap();
// QA only: copy the actual cached assignments without running the
// allocator, changing routing, or publishing private reservations.
export function hospitalBotAssignmentSnapshot(game){return new Map(assignmentCache.get(game)?.goals??[]);}
const taskKey=(game,t)=>hospitalTaskId(game,t)??(t?.item?"pickup:"+t.item.id:null);
const botReady=p=>standing(p)&&!p.hidden&&!p.hospitalHide&&p.camera==null;
const taskCost=(p,q)=>walkSeconds(p,range(p,q)+Math.abs(p.floor-q.floor)*24);
// Compact teams cannot afford two half-open gates. Select a shared route
// by the entire remaining public preparation sequence + real opening time,
// not the nearest first panel. Only a survivor's recent visible danger may
// penalise their route; never look at the hunter's hidden current position.
export function compactExitRoute(game,entries,previous=null){
 const h=game.hospital;
 if(survivorLevel(game).rank!==3||h.profileId!=="compact"||!hospitalCaseComplete(h)||Object.keys(game.players).length!==2||!entries.length||entries.length>2)return null;
 const plans=hospitalEscapePlans(h);
 if(plans.some((_,i)=>exitIsOpen(h,i)))return null;
 const working=plans.findIndex((_,i)=>exitOpeningState(h,i).owner!=null);
 if(working>=0)return working;
 const realSession=Object.values(game.questWork?.sessions??{}).find(q=>/^hospital:route:\d+:[01]$/.test(q.id));
 if(realSession)return Number(realSession.id.split(":")[2]);
 const now=game.elapsedPlay;
 const score=(p,i)=>{
   const plan=plans[i],points=[...plan.prep.slice(h.routeProgress?.[i]??0),plan.exit];
   let cost=(EXIT_OPEN_SECONDS-exitOpeningState(h,i).elapsed)/exitWorkRate(p),from=p;
   const memory=rescueThreats.get(p);
   for(const q of points){
     cost+=taskCost(from,q)+(q.kind==="unlock"?(q.workSeconds??20):0);
     if(memory&&now-memory.at<8&&memory.floor===q.floor&&range(memory,q)<7)
       cost+=18*(1-(now-memory.at)/8);
     from=q;
   }
   return cost;
 };
 const ranked=plans.map((_,i)=>({i,cost:Math.min(...entries.map(([,p])=>score(p,i)))})).sort((a,b)=>a.cost-b.cost||a.i-b.i);
 const keep=ranked.find(q=>q.i===previous);
 return keep&&keep.cost<=ranked[0].cost+5?keep.i:ranked[0]?.i??null;
}

export function hospitalBotAssignments(game){
  const h=game.hospital,entries=Object.entries(game.players).filter(([,p])=>p.bot&&botReady(p)&&!(survivorLevel(game).rank===3&&p.firstAidPose));
  const sessions=Object.entries(game.questWork?.sessions||{});
  const signature=[h.chapter,h.log.length,h.done.join(","),JSON.stringify(h.routeProgress),JSON.stringify(h.routeReadyAt),Object.keys(h.exitOpenings||{}).map(id=>id+":"+h.exitOpenings[id].owner+":"+h.exitOpenings[id].open).join("|"),game.installed,
    game.fuses.map(x=>Number(x.taken)).join(""),game.drops.filter(d=>d.item.type==="fuse").map(d=>d.item.id).join(","),
    sessions.map(([slot,q])=>slot+":"+q.id+":"+(game.questWork?.tasks?.[q.id]?.stage??0)).join("|"),entries.map(([slot,p])=>slot+":"+Number(hasFuse(p))+":"+String(p.rescuing??"")).join("|")].join(";");
  const old=assignmentCache.get(game);
  if(old&&old.signature===signature&&game.elapsedPlay-old.time<.5)return old.goals;
  const objectives=new Map(),goals=new Map(),taken=new Set();
  const unlocked=escapeTasks(h),ready=unlocked.filter(t=>exitIsOpen(h,t.route));
  const activeRoute=unlocked.filter(t=>(h.routeProgress?.[t.route]||0)>0)
    .sort((a,b)=>(h.routeProgress[b.route]||0)-(h.routeProgress[a.route]||0)||a.route-b.route);
  // An open route is ready for every survivor; it is not an exclusive task.
  // Otherwise reserve the current worker and split the remaining workers.
  const alternatives=unlocked.filter(t=>!activeRoute.includes(t));
  const initial=h.profileId?alternatives:[unlocked[3]].filter(Boolean);
  const concentrated=compactExitRoute(game,entries,old?.compactRoute);
  const routes=ready.length?ready:concentrated!=null?unlocked.filter(t=>t.route===concentrated):entries.length>1?[...activeRoute,...alternatives]:activeRoute.length?activeRoute:initial;
  for(const [slot,p] of entries){
    let tasks=hospitalCaseComplete(h)?[]:currentTasks(game,p);
    if(survivorLevel(game).rank===3&&(hunters(game).length>=2||h.profileId==="standard"))tasks=tasks.filter(t=>hospitalRequiredTask(game,t));
    // An open exit on a different floor is not automatically the quickest
    // exit. Keep a local sufficiently advanced shared opening as an option
    // when the remaining work plus normal travel is competitive.
    const partial=survivorLevel(game).rank===3&&ready.length&&h.profileId==="standard"?unlocked.filter(t=>{
      const work=exitOpeningState(h,t.route);
      if(t.kind!=="leaveSite"||work.open||work.elapsed<20||t.floor!==p.floor)return false;
      const cost=taskCost(p,t)+(EXIT_OPEN_SECONDS-work.elapsed)/exitWorkRate(p);
      return cost<Math.min(...ready.map(q=>taskCost(p,q)))+3;
    }):[];
    const own=[...routes,...partial].filter(t=>exitOpeningState(h,t.route).owner==null||String(exitOpeningState(h,t.route).owner)===String(slot));
    objectives.set(slot,(tasks.length?tasks:own).filter(t=>taskKey(game,t)!=null));
  }
  const exclusive=t=>t.kind!=="leaveSite"||!exitIsOpen(h,t.route);
  const reserved=(t)=>exclusive(t)&&taken.has(taskKey(game,t));
  const assign=(slot,t)=>{const key=taskKey(game,t);if(!key||reserved(t)||goals.has(slot))return false;
    if(exclusive(t))taken.add(key);goals.set(slot,t);return true;};
  // Reserve genuine opening work and quest sessions even for human peers.
  for(const t of unlocked){const owner=exitOpeningState(h,t.route).owner;if(t.kind!=="leaveSite"||owner==null)continue;
    const own=objectives.get(String(owner))?.find(q=>q.route===t.route);
    if(own)assign(String(owner),own);else taken.add(taskKey(game,t));}
  for(const [slot,q] of sessions){
    const own=objectives.get(slot)?.find(t=>taskKey(game,t)===q.id);
    if(own)assign(slot,own);else taken.add(q.id);
  }
  // A real fuse in the belt is a critical dependency: reserve the powered
  // panel for its closest carrier before any unrelated unstarted task.
  const panels=entries.filter(([slot,p])=>!goals.has(slot)&&p.rescuing==null&&hasFuse(p)).flatMap(([slot,p])=>objectives.get(slot).filter(q=>q.kind==="panel").map(q=>({slot,q,cost:taskCost(p,q)}))).sort((a,b)=>a.cost-b.cost);
  for(const {slot,q} of panels)if(assign(slot,q))break;
  // Existing safe reservations avoid changing directions at every step.
  // A rescuer temporarily releases unstarted work for another survivor.
  for(const [slot,p] of entries){
    if(goals.has(slot)||p.rescuing!=null)continue;
    const previous=old?.goals.get(slot),key=taskKey(game,previous);
    const t=objectives.get(slot).find(q=>taskKey(game,q)===key);
    if(t){
      const rank=survivorLevel(game).rank;
      const mayHandOff=(rank===3&&(hunters(game).length>=2||h.profileId==="standard")||rank===2&&h.profileId==="standard")&&entries.length>=3&&hospitalRequiredTask(game,t)&&!hospitalCaseComplete(h)&&
        entries.some(([other,q])=>{
          if(other===slot||goals.has(other)||q.rescuing!=null)return false;
          const earlier=old?.goals.get(other);
          if(earlier&&hospitalRequiredTask(game,earlier)&&earlier.kind!=="guard")return false;
          return objectives.get(other)?.some(o=>taskKey(game,o)===key)&&taskCost(q,t)+(rank===3?4:8)<taskCost(p,t);
        });
      // Release a remote, unstarted reservation to an idle or optional
      // worker already substantially closer. Actual sessions stay owned.
      if(!mayHandOff)assign(slot,t);
    }
  }
  const pairs=[],stations=survivorLevel(game).rank===3&&entries.some(([,p])=>p.job==="engineer"&&!p.recharge)?linkStations(game):[];
  for(const [slot,p] of entries)if(!goals.has(slot)&&p.rescuing==null){
    objectives.get(slot).forEach((q,index)=>{
      if(reserved(q))return;
      const opening=q.kind==="leaveSite"&&!exitIsOpen(h,q.route)
        ?(EXIT_OPEN_SECONDS-exitOpeningState(h,q.route).elapsed)/exitWorkRate(p):0;
      const source=p.job==="engineer"&&!p.recharge?stations.find(s=>s.id===taskKey(game,q)&&s.sourceSupported&&s.unlocked&&!s.started&&!s.done):null;
      const canLink=source&&stations.some(s=>s.id!==source.id&&s.supported&&s.unlocked&&!s.done);
      pairs.push({slot,q,cost:taskCost(p,q)+opening+index*.2/RULES.walk-(canLink?1.5:0)+
        (q.route!=null&&activeRoute.length&&!activeRoute.includes(q)?1000:0)+(hospitalRequiredTask(game,q)?0:2000)});
    });
  }
  pairs.sort((a,b)=>a.cost-b.cost||Number(a.slot)-Number(b.slot)||String(taskKey(game,a.q)).localeCompare(String(taskKey(game,b.q))));
  for(const {slot,q} of pairs)assign(slot,q);
  assignmentCache.set(game,{signature,time:game.elapsedPlay,goals,compactRoute:concentrated,idle:old?.idle??new Map()});
  return goals;
}
function idleHospitalGoal(game,slot,p,assignments){
  const supply=nearbySupply(game,p,null);
  if(supply&&p.items.length<CAPACITY-1)return {...supply,kind:"pickup"};
  const cache=assignmentCache.get(game),key=String(slot),previous=cache?.idle.get(key);
  // Stand aside in a reachable local position, not on another actor's
  // task station. Never follow a human or bunch at someone else's panel.
  const reserved=[...assignments.values(),...[...(cache?.idle??[])].filter(([s])=>s!==key).map(([,q])=>q)];
  const clearOf=q=>reserved.every(t=>t.floor!==q.floor||range(t,q)>2.4);
  if(previous&&previous.floor===p.floor&&hospitalClear(previous.x,previous.z,p.floor,game)&&clearOf(previous))return previous;
  const options=[];
  const add=(x,z)=>{const q={x,z,floor:p.floor,kind:"guard"};if(hospitalClear(x,z,p.floor,game)&&clearOf(q)&&sight(p,q,game))options.push(q);};
  add(p.x,p.z);
  for(const r of [3,5,7])for(let i=0;i<8;i++){const angle=(i+Number(slot)*.45)*Math.PI/4;add(p.x+Math.cos(angle)*r,p.z+Math.sin(angle)*r);}
  options.sort((a,b)=>range(p,a)-range(p,b));
  const target=options[0]??{x:p.x,z:p.z,floor:p.floor,kind:"guard"};
  cache?.idle.set(key,target);return target;
}
// A fragile runner should not begin a second 50-second opening while
// a teammate already has a substantially quicker shared gate. Use public
// gate progress plus authored walkable approach, not the actual hidden
// hunter. Existing quest work and gate owners retain their commitment.
export function largeEscapeRendezvous(game,p,goal){
 const h=game.hospital;
 if(survivorLevel(game).rank!==3||h.profileId!=="large"||!game.partner||
   Object.keys(game.players).length!==6||!hospitalCaseComplete(h)||p.lives!==1||(p.selfRevives||0)<2||
   p.exitPose||p.questPose||p.work||p.rescuing!=null||p.firstAidPose||p.transit||
   goal?.kind!=="leaveSite"||visibleHunter(game,p))return goal;
 const plans=hospitalEscapePlans(h);
 if(plans.some(q=>exitIsOpen(h,q.exit.route)))return goal;
 const own=exitOpeningState(h,goal.route);
 if(own.owner!=null||own.elapsed>0)return goal;
 const ownETA=taskCost(p,goal)+EXIT_OPEN_SECONDS/exitWorkRate(p);
 const choices=[];
 for(const plan of plans){
  const gate=plan.exit,work=exitOpeningState(h,gate.route);
  if(gate.route===goal.route||work.owner==null||work.elapsed<3)continue;
  const remain=EXIT_OPEN_SECONDS-work.elapsed;
  const eta=Math.max(remain,taskCost(p,gate));
  if(eta+8>=ownETA)continue;
  const memory=rescueThreats.get(p);
  if(memory&&game.elapsedPlay-memory.at<5&&memory.floor===gate.floor&&range(gate,memory)<8)continue;
  for(const r of [5,7])for(let k=0;k<8;k++){
   const a=k*Math.PI/4,q={x:gate.x+Math.cos(a)*r,z:gate.z+Math.sin(a)*r,floor:gate.floor,kind:"guard",rendezvousRoute:gate.route};
   if(!hospitalClear(q.x,q.z,q.floor,game)||!hospitalPassable(q,gate,closedDoors(game,gate.floor),h))continue;
   choices.push({q,cost:eta+taskCost(p,q)*.1});
  }
 }
 choices.sort((a,b)=>a.cost-b.cost);
 return choices[0]?.q??goal;
}

export function hospitalBotInput(game,slot,p,dt=.025){
  if(game.questEnabled===true&&p.bot){
    const assigned=hospitalBotAssignments(game),support=hospitalSupportAssignments(game,assigned),goal=assigned.get(String(slot))??support.get(String(slot))??idleHospitalGoal(game,slot,p,assigned);
    return hospitalObjectiveInput(game,slot,p,largeEscapeRendezvous(game,p,goal),dt);
  }
  let tasks=hospitalCaseComplete(game.hospital)?[]:currentTasks(game,p);
  const required=tasks.filter(t=>hospitalRequiredTask(game,t));
  if(required.length)tasks=required;
  if(game.questEnabled===true&&tasks.length){
    const active=Object.entries(game.questWork?.sessions||{});
    const available=tasks.filter(t=>{const id=hospitalTaskId(game,t);return !active.some(([owner,q])=>q.id===id&&String(owner)!==String(slot));});
    if(available.length)tasks=available;
  }
  // If teammates have started an alternate route, help complete that work
  // rather than force them back into the main investigation. The initial AI
  // plan remains the full case, preserving the authored rooftop path.
  const unlocked=escapeTasks(game.hospital),open=unlocked.filter(t=>exitIsOpen(game.hospital,t.route)).sort((a,b)=>range(p,a)-range(p,b));
  const route=open[0]??unlocked
    .filter(t=>(game.hospital.routeProgress?.[t.route]||0)>0)
    .sort((a,b)=>(game.hospital.routeProgress[b.route]||0)-(game.hospital.routeProgress[a.route]||0)||range(p,a)-range(p,b))[0];
  const goal=tasks.length?(hasFuse(p)?tasks[0]:tasks[Number(slot)%tasks.length]):route??unlocked[3]??unlocked[0];
  return hospitalObjectiveInput(game,slot,p,goal,dt);
}
const exitPatrolMemory=new WeakMap();
function lastRunnerSweep(game,g,openCount){
 const roster=Object.values(game.players);
 return hunterLevel(game,g).rank===3&&game.hospital.profileId==="standard"&&!game.partner&&openCount===1&&roster.some(p=>p.escaped)&&roster.filter(p=>!p.eliminated&&!p.escaped).length===1;
}
// Nox can reposition unseen when a public escape announcement changes the
// endgame. Other hunters retain their current patrol commitment.
const patrolSignature=(game,g,ids)=>ids.slice().sort().join(",")+(g.type==="blackout"?":"+Number(lastRunnerSweep(game,g,ids.length)):"");
// The round's case progress is a public HUD count. After completion,
// sweep static known exits, not the hidden next preparation station or
// actual worker location. Same-floor ally map pin can separate patrols.
export function expertHospitalExitPatrol(game,g){
 const rank=hunterLevel(game,g).rank;
 if(rank<1||g.worldId>0||!game.hospital.questMode||!hospitalCaseComplete(game.hospital))return null;
 const plans=hospitalEscapePlans({...game.hospital,routeSearchRooms:undefined}),ally=hunterAllyPoint(game,g);
 const candidates=plans.map(plan=>({i:plan.exit.route,at:plan.exit,open:exitIsOpen(game.hospital,plan.exit.route)}))
   .filter(({at})=>hospitalClear(at.x,at.z,at.floor,game)&&awayFromKnockdown(game,g,at));
 if(!candidates.length)return null;
 // Open/closed gate state is public even when the hunter is far away.
 // Guard real opened gates before sweeping still-locked ones. No use of
 // hidden preparation, worker position, elapsed opening or inventory.
 const open=candidates.filter(q=>q.open);
 // Normal hunters also check known gates after the public case-complete signal.
 // With one public gate open and one survivor remaining after a
 // teammate escaped, sweep other known entrances too. The public
 // roster and gate flags suffice; no hidden worker state is read.
 const lastRunner=lastRunnerSweep(game,g,open.length);
 const pool=open.length&&!lastRunner?open:candidates;
 const signature=patrolSignature(game,g,open.map(q=>q.i));
 let memory=exitPatrolMemory.get(g);
 if(!memory||memory.signature!==signature)memory={signature,visited:new Set(g.type==="blackout"&&lastRunner?open.map(q=>q.i):[]),last:null};
 if(pool.every(q=>memory.visited.has(q.i)))memory.visited.clear();
 const remaining=pool.filter(q=>!memory.visited.has(q.i));
 const ranked=remaining.map(({i,at})=>({
   i,at,cost:range(g,at)+Math.abs(g.floor-at.floor)*22+(ally&&ally.floor===at.floor&&range(ally,at)<11?20:0)+(i===memory.last&&remaining.length>1?25:0)
 })).sort((a,b)=>a.cost-b.cost||a.i-b.i);
 const {i,at}=ranked[0];memory.visited.add(i);memory.last=i;exitPatrolMemory.set(g,memory);
 // If one gate is open, sweep its known approach rather than standing
 // motionless at the exact exit. Static nearby walkable positions only.
 if(open.length===1&&g.floor===at.floor&&range(g,at)<1.2){
   const near=[];
   for(const r of [6,4])for(let k=0;k<8;k++){
     const angle=k*Math.PI/4,q={x:at.x+Math.cos(angle)*r,z:at.z+Math.sin(angle)*r,floor:at.floor};
     if(hospitalClear(q.x,q.z,q.floor,game)&&sight(at,q,game)&&hospitalPassable(at,q,closedDoors(game,at.floor),game.hospital))near.push(q);
   }
   if(near.length)return {...near[0],exitRoute:i};
 }
 return {x:at.x,z:at.z,floor:at.floor,exitRoute:i};
}
// Expert search remembers only places actually reached by this hunter.
// Search neighbouring unvisited rooms in a coherent sweep, instead of
// rerolling a distant floor every time a waypoint expires. No actors,
// private task reservations or unrevealed quest data enter this planner.
const hospitalSweeps=new WeakMap();
const searchKey=q=>[q.floor,q.x,q.z].join(":");
export function hospitalRoomSweep(game,g){
 const rank=hunterLevel(game,g).rank;
 // Expert pairs in Large/Full coordinate actual reachable room sweeps.
 // Solo hunters retain the established patrol: tests found regressions
 // without a teammate covering other floors.
 const wide=rank===3&&!!game.partner&&Object.keys(game.players).length>=5&&
   ["large","full"].includes(game.hospital.profileId??"full");
 // Normal Warden/Evelyn gained from room memory, while the broader
 // Full re-audit found that adding it to Hard pairs hurt Expert survivor
 // difficulty separation. Retain the original Hard routes.
 const pairTypes={warden:"doll",doll:"warden"};
 const fullSweep=rank===1&&!!pairTypes[g.type]&&
   !!game.partner&&hunters(game).some(other=>other!==g&&other.type===pairTypes[g.type])&&
   Object.keys(game.players).length===8&&(game.hospital.profileId??"full")==="full";
 if(rank<1||(!wide&&!fullSweep&&game.hospital.profileId!=="standard")||g.worldId>0)return null;
 // Easier tiers forget ordinary searched rooms sooner; expert retains its
 // established coherent sweep. These are map memories from actual visits.
 const remember=[0,24,45,75][rank],initialFloorCost=[0,20,28,32][rank];
 let memory=hospitalSweeps.get(g);
 if(!memory){memory={visits:new Map(),lastFloor:null,floorSince:0};hospitalSweeps.set(g,memory);}
 const now=game.team.time,floors=hospitalLevelsFor(game.hospital);
 if(memory.lastFloor!==g.floor){memory.lastFloor=g.floor;memory.floorSince=now;}
 const stations=floors.flatMap(floor=>(hospitalPlan(game.hospital,floor)?.rooms??[]).map(r=>r.station)).filter(q=>
  hospitalClear(q.x,q.z,q.floor,game)&&awayFromKnockdown(game,g,q));
 // Normal solo Vesper was visiting the same room clusters
 // repeatedly while their own mapped checks left half of the map unseen.
 // Prefer fresh public rooms for a sweep cycle, but keep attainable
 // nearby choices and normal sound/sighting pursuit precedence.
 const coverage=rank===1&&g.type==="shadow"&&!game.partner&&
   game.hospital.profileId==="standard"&&Object.keys(game.players).length===4&&!hospitalCaseComplete(game.hospital);
 if(coverage){memory.cycle??=new Set();if(memory.cycle.size>=Math.ceil(stations.length*.75))memory.cycle.clear();}
 // A station is searched only if the hunter actually got close enough.
 for(const q of stations)if(q.floor===g.floor&&range(g,q)<2.4&&sight(g,q,game)){
   const key=searchKey(q);memory.visits.set(key,now);if(coverage)memory.cycle.add(key);
 }
 const ally=hunterAllyPoint(game,g);
 const ranked=stations.filter(q=>q.floor!==g.floor||range(g,q)>2.5).map(q=>{
  const visit=memory.visits.get(searchKey(q));
  const age=visit==null?Infinity:now-visit;
  const recent=age<remember?remember-age:0;
  const vertical=Math.abs(g.floor-q.floor);
  // A prolonged sweep naturally makes another floor competitive, while
  // avoiding repeated trips up/down before finishing neighbouring rooms.
  const floorCost=vertical*Math.max(9,initialFloorCost-(now-memory.floorSince)*.35);
  return {q,cost:range(g,q)+floorCost+recent*1.1+(coverage&&memory.cycle.has(searchKey(q))?35:0)+(ally&&q.floor===ally.floor&&range(q,ally)<12?20:0)};
 }).sort((a,b)=>a.cost-b.cost||searchKey(a.q).localeCompare(searchKey(b.q)));
 // A Standard Normal hunter can spend the whole work phase on one floor.
 // After a sustained actual sweep and at least eight distinct visited
 // stations, spend one patrol leg exploring the other mapped floor.
 // This relies only on the hunter's own visit memory and legal map routes.
 const surveyOther=rank===1&&g.type==="doll"&&!game.partner&&
   game.hospital.profileId==="standard"&&Object.keys(game.players).length===4&&!hospitalCaseComplete(game.hospital)&&
   now-memory.floorSince>=90&&now>=(memory.otherRetry??0)&&
   stations.filter(q=>q.floor===g.floor&&memory.visits.has(searchKey(q))&&memory.visits.get(searchKey(q))>=memory.floorSince).length>=8;
 if(surveyOther){
   const other=ranked.filter(({q})=>q.floor!==g.floor).slice(0,10).find(({q})=>{
     const {at,walkingStairs}=leg(game,g,q);
     return !!at&&(walkingStairs||hospitalWaypoint({...g},at,game));
   });
   memory.otherRetry=now+40;
   if(other)return {...other.q,roomSweep:true};
 }
 const choice=ranked.slice(0,10).find(({q})=>{
  const {at,walkingStairs}=leg(game,g,q);
  return !!at&&(walkingStairs||hospitalWaypoint({...g},at,game));
 });
 return choice?{...choice.q,roomSweep:true}:null;
}
// For the first public post-case interval, locked gates cannot yet be
// opened instantly. Sweep the known physical route hardware/rooms instead
// of making a long trip to an empty gate. No actual preparation progress,
// worker, randomized assignment, hidden inventory or unseen actor is read.
// Standard has fixed map hardware; stop as soon as a public gate opens.
// Normal Lilith and Normal Warden use public early hardware after matched evidence.
const earlyExitSearch=new WeakMap();
export function hospitalEarlyExitSearch(game,g){
 const rank=hunterLevel(game,g).rank,h=game.hospital;
 if(rank!==1||!["cursedDoll","warden"].includes(g.type)||h.profileId!=="standard"||Object.keys(game.players).length!==4||game.partner||g.worldId>0||!h.questMode||!hospitalCaseComplete(h))return null;
 const plans=hospitalEscapePlans({...h,routeSearchRooms:undefined});
 if(plans.some((_,i)=>exitIsOpen(h,i)))return null;
 const now=game.team.time;
 let state=earlyExitSearch.get(g);
 if(!state){state={at:now,seen:new Set()};earlyExitSearch.set(g,state);}
 // The public opening alone needs 50 s; late patrols use the normal gate sweep.
 if(now-state.at>=50)return null;
 const points=plans.flatMap(plan=>plan.prep).filter(q=>hospitalClear(q.x,q.z,q.floor,game)&&awayFromKnockdown(game,g,q));
 const choices=points.filter(q=>!state.seen.has(searchKey(q))).map(q=>({q,cost:range(g,q)+Math.abs(g.floor-q.floor)*28}));
 choices.sort((a,b)=>a.cost-b.cost||searchKey(a.q).localeCompare(searchKey(b.q)));
 for(const {q} of choices){
  const {at,walkingStairs}=leg(game,g,q);
  if(!at||(!walkingStairs&&!hospitalWaypoint({...g},at,game)))continue;
  state.seen.add(searchKey(q));
  if(q.floor===g.floor&&range(g,q)<1.2)continue;
  return {x:q.x,z:q.z,floor:q.floor,earlyExit:true};
 }
 return null;
}
// Do not change the first randomly selected room or draw another random
// number. In a new photograph, only replace a proposed room after it has
// actually been checked on foot. The public room map is sufficient.
const photoRoomVisits=new WeakMap();
export function avoidRepeatedPhotoRoom(game,g,proposed){
 // This map search pairs with the tested hearing/recovery loadout on
 // the return to reality. Keep other manual builds (including Silent)
 // on their existing patrol because matched tests found regressions.
 if(g.type!=="osman"||!(g.worldId>0)||hunterLevel(game,g).rank!==3||
    g.perk!=="hearing"||!hasMinor(g,"alertEar")||!hasMinor(g,"resilient")||
    game.hospital.profileId!=="standard"||game.partner||Object.keys(game.players).length!==4)return proposed;
 let memory=photoRoomVisits.get(g);
 if(!memory||memory.world!==g.worldId){memory={world:g.worldId,seen:new Set()};photoRoomVisits.set(g,memory);}
 const stations=(hospitalPlan(game.hospital,g.floor)?.rooms??[]).map(r=>r.station)
   .filter(q=>hospitalClear(q.x,q.z,q.floor,game));
 for(const q of stations)if(range(g,q)<2.4&&sight(g,q,game))memory.seen.add(searchKey(q));
 if(!memory.seen.has(searchKey(proposed)))return proposed;
 const candidates=stations.filter(q=>range(g,q)>2.5&&!memory.seen.has(searchKey(q)))
   .sort((a,b)=>range(g,a)-range(g,b)||searchKey(a).localeCompare(searchKey(b)));
 for(const q of candidates.slice(0,8)){
  if(hospitalWaypoint({...g},q,game))return {x:q.x,z:q.z,floor:q.floor};
 }
 return proposed;
}
const preparedGateNotices=new WeakMap();
// The existing anonymous completion-map mark identifies a static finished
// preparation station. An Expert familiar with the published map can infer
// the associated gate, independently of any hidden route progress or worker.
// Commit to the gate once per new notice, never to a live player.
export function publicPreparedExitChoice(game,g){
 const h=game.hospital;
 if(hunterLevel(game,g).rank!==3||g.type!=="shadow"||g.worldId>0||h.profileId!=="standard"||
    game.partner||Object.keys(game.players).length!==4||!hospitalCaseComplete(h))return null;
 const plans=hospitalEscapePlans(h);
 if(plans.some(p=>exitIsOpen(h,p.exit.route)))return null;
 const last=preparedGateNotices.get(g)??0;
 const marks=questCompletionNotices(game).filter(q=>q.seq>last).sort((a,b)=>b.seq-a.seq);
 if(!marks.length)return null;
 const choices=[];
 for(const m of marks)for(const plan of plans){
   const final=plan.prep.at(-1),gate=plan.exit;
   if(!final||m.floor!==final.floor||range(m,final)>.05||!hospitalClear(gate.x,gate.z,gate.floor,game)||!awayFromKnockdown(game,g,gate))continue;
   choices.push({m,gate,cost:range(g,gate)+Math.abs(g.floor-gate.floor)*22+2*(8-m.ttl)});
 }
 choices.sort((a,b)=>a.cost-b.cost||b.m.seq-a.m.seq);
 preparedGateNotices.set(g,marks[0].seq);
 for(const {gate} of choices){
   const {at,walkingStairs}=leg(game,g,gate);
   if(at&&(walkingStairs||hospitalWaypoint({...g},at,game)))return {x:gate.x,z:gate.z,floor:gate.floor,exitRoute:gate.route,preparedNotice:true};
 }
 return null;
}
function patrol(game){
  const early=hospitalEarlyExitSearch(game,game.ghost);if(early)return early;
  const expertExit=expertHospitalExitPatrol(game,game.ghost);if(expertExit)return expertExit;
  const localSweep=hospitalRoomSweep(game,game.ghost);if(localSweep)return localSweep;
  // Visit public objectives and unrelated wards, never a hidden actor.
  const alternatives=escapeTasks(game.hospital).filter(t=>t.kind==="leaveSite"&&exitIsOpen(game.hospital,t.route));
  // An activated gate/flare is a real public environmental event. Merely
  // preparing a route does not give the hunter the next private objective.
  // Existing hearing and vision still determine actual survivor positions.
  // A real opened exit in a frozen photograph is not an escape objective
  // for Osman. Search rooms on his own snapshot floor rather than
  // spending a short photo window traveling to an unrelated public gate.
  // Full 8v2 showed the same bug; keep other scopes unchanged.
  const g=game.ghost,rank=hunterLevel(game,g).rank,count=Object.keys(game.players).length;
  const photoRoomOnly=g.type==="osman"&&g.worldId>0&&(
    rank===2&&game.hospital.profileId==="standard"&&!game.partner&&count===4||
    rank>=1&&(game.hospital.profileId??"full")==="full"&&!!game.partner&&count===8);
  const tasks=(photoRoomOnly?[]:alternatives.length?alternatives:game.questEnabled===true?[]:currentTasks(game)).filter(t=>!t.item);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const floorRooms=()=>{
    const g=game.ghost,level=g.type==="osman"&&g.worldId>0?g.floor:pick(hospitalLevelsFor(game.hospital));
    const rooms=hospitalPlan(game.hospital,level).rooms.map(r=>r.station);
    // A photo hunter searches its own floor first rather than choosing a
    // random distant floor in the short-lived snapshot.
    const nearby=g.type==="osman"&&g.worldId>0?rooms.filter(q=>range(g,q)>2&&range(g,q)<18):[];
    return nearby.length?nearby:rooms;
  };
  const away=points=>{const preferred=points.filter(p=>awayFromKnockdown(game,game.ghost,p));return preferred.length?preferred:points;};
  const {x,z,floor}=tasks.length&&Math.random()<.56?pick(away(tasks)):pick(away(floorRooms()));
  return avoidRepeatedPhotoRoom(game,game.ghost,{x,z,floor});
}
// Use the legal direct lane to a visible survivor, avoiding a staircase
// or a closed door. Fall back to the existing grid route if blocked.
export function hospitalDirectTarget(game,g,target){
 if(!target||g.floor!==target.floor||range(g,target)>7||hospitalStairAt(g)||!sight(g,target,game)||hospitalLiftDoorBlocks(game,g,target))return null;
 const d=range(g,target),n=Math.max(1,Math.ceil(d/.12));
 if(d<.025)return null;
 for(let i=1;i<=n;i++){
  const t=i/n,q={x:g.x+(target.x-g.x)*t,z:g.z+(target.z-g.z)*t,floor:g.floor};
  if(hospitalStairAt(q)||!hospitalClear(q.x,q.z,q.floor,game))return null;
 }
 if(!hospitalPassable(g,target,closedDoors(game,g.floor),game.hospital))return null;
 return target;
}
// A controlled hunter receives the same visible body projection at
// ordinary rendering distance. A Normal Vesper may occasionally spot
// a silhouette in the current forward view and walk to the last observed
// point. This is navigation only: ghostCanSee, attacks, skills, hearing
// and all mechanical ranges remain unchanged. No camera peek, hidden
// player position or through-wall projection is read.
const visualSearch=new WeakMap(),patrolGaze=new WeakMap();
export function hospitalVisibleSearch(game,g,team){
 // Nox can notice a distant rendered silhouette in the forward view
 // during patrol; unlike combat sensing, this only sets a last seen point.
 // Vesper retains the tested short exit-only policy.
 const nox=g.type==="blackout",vesper=g.type==="shadow"&&hospitalCaseComplete(game.hospital),rank=hunterLevel(game,g).rank;
 // Hard Evelyn can plan towards a moderately distant forward silhouette genuinely
 // drawn for a human hunter. Ordinary 5.4m combat perception is untouched.
 const hard=rank===2&&g.type==="doll";
 // Only Warden and Lilith improved on both paired Expert blocks.
 const expert=rank===3&&["warden","cursedDoll"].includes(g.type);
 // Expert Nox, Vesper and Osman scan one camera heading at a time while
 // moving. This reflects the ordinary independent third-person view.
 const sweep=rank===3&&["blackout","shadow","osman"].includes(g.type);
 const standardSolo=game.hospital.profileId==="standard"&&Object.keys(game.players).length===4;
 const fullOsman=rank===3&&g.type==="osman"&&(game.hospital.profileId??"full")==="full"&&Object.keys(game.players).length===9;
 if((!hard&&!expert&&!sweep&&(!nox&&!vesper||rank!==1))||g.worldId>0||
    game.partner||(!standardSolo&&!fullOsman))return null;
 const now=game.team.time,last=visualSearch.get(g)??-Infinity;
 if(now-last<(sweep?.50:expert?.35:hard?.45:.65))return null;
 visualSearch.set(g,now);
 // Never scan all sectors on a single frame. The current gaze sweeps
 // left and right at a bounded cadence without modifying body or aim.
 const index=patrolGaze.get(g)??0,offset=sweep?[0,-Math.PI/3,0,Math.PI/3][index%4]:0;
 if(sweep)patrolGaze.set(g,index+1);
 const f={x:Math.sin(g.yaw+offset),z:Math.cos(g.yaw+offset)};
 const choices=team.map(([,p])=>({p,d:range(g,p)}))
   .filter(({p,d})=>!p.echo&&p.floor===g.floor&&samePhotoDimension(p,g)&&d>5.4&&d<=(sweep?28:expert?15:hard?12:nox?25:10)&&
     ((p.x-g.x)*f.x+(p.z-g.z)*f.z)/d>=Math.cos(Math.PI/4)&&hunterVisible(g,p,game)&&sight(g,p,game))
   .sort((a,b)=>a.d-b.d);
 for(const {p} of choices){
   const q={x:p.x,z:p.z,floor:g.floor};
   if(hospitalWaypoint({...g},q,game))return q;
 }
 return null;
}
// The caller retains its own real car choice while it is being summoned.
// Only the same floor/nearby landing and same cross-floor patrol goal can
// retain it; intervening pursuit, a changed goal or unusable car releases it.
const hunterLiftCalls=new WeakMap();
export function hospitalHunt(game,team,dt,scale,goal=null){
  const g=game.ghost;
  const sensed=selectPursuitTarget(game,team);
  const lead=!goal&&sensed&&interceptPoint(game,g,sensed,botChaseSpeed(game)*scale*boost(g));
  if(sensed){const [slot,target]=sensed;g.trail={x:target.x,z:target.z,floor:target.floor,slot,ttl:ghostProfile(g).memory};}
  else if(g.trail&&(g.trail.ttl-=dt)<=0)g.trail=null;
  const rank=hunterLevel(game,g).rank;
  const isEnd=rank>=1&&!(g.worldId>0)&&game.hospital.questMode&&hospitalCaseComplete(game.hospital);
  if(isEnd&&rank===1&&["cursedDoll","warden"].includes(g.type)&&game.hospital.profileId==="standard"&&Object.keys(game.players).length===4&&!game.partner&&!earlyExitSearch.has(g))earlyExitSearch.set(g,{at:game.team.time,seen:new Set()});
  if(isEnd&&!goal&&!sensed&&!g.trail){
    const publicOpen=patrolSignature(game,g,hospitalEscapePlans(game.hospital).filter(p=>exitIsOpen(game.hospital,p.exit.route)).map(p=>p.exit.route));
    const early=g.roam?.earlyExit&&game.team.time-(earlyExitSearch.get(g)?.at??-Infinity)<50&&!hospitalEscapePlans(game.hospital).some(p=>exitIsOpen(game.hospital,p.exit.route));
    if(!early&&exitPatrolMemory.get(g)?.signature!==publicOpen){g.roam=null;g.roamClock=0;}
  }
  const idlePing=!goal&&!sensed&&!g.trail?inactivityPatrolChoice(game,g,q=>!!leg(game,g,q).at):null;
  if(idlePing){g.roam=idlePing;g.roamClock=24;}
  const scan=!idlePing&&!goal&&!sensed&&!g.trail?hospitalVisibleSearch(game,g,team):null;
  if(scan){g.roam=scan;
    // A genuinely visible distant route needs sufficient time to walk
    // towards its last observed point. No extra speed or active tracking.
    const long=rank===3&&["blackout","shadow","osman"].includes(g.type);
    g.roamClock=long?Math.min(8,Math.max(4,range(g,scan)/4.5+1)):4;
  }
  if(isEnd&&!scan&&!idlePing&&!goal&&!sensed&&!g.trail){
    const prep=publicPreparedExitChoice(game,g);
    if(prep){g.roam=prep;g.roamClock=Math.max(24,Math.min(65,range(g,prep)/4.5*2+Math.abs(g.floor-prep.floor)*16));}
  }
  if(!scan&&!idlePing&&!isEnd&&!goal&&!sensed&&!g.trail){
    const points=floor=>(hospitalPlan(game.hospital,floor)?.rooms??[]).map(r=>r.station)
      .filter(q=>hospitalClear(q.x,q.z,q.floor,game)),reachable=q=>!!leg(game,g,q).at;
    const area=recoveredSiteChoice(game,g,points,reachable)||bloodTrailChoice(game,g,reachable)||publicPatrolChoice(game,g,points,reachable);
    if(area){g.roam=area;g.roamClock=24;}
  }
  const arrived=g.roam&&distance(g,g.roam)<1;
  if(inspectCompactRoom(game,dt,arrived,goal))return;
  if(!g.roam||(g.roamClock-=dt)<=0||arrived){
    g.roam=patrol(game);
    g.roamClock=(isEnd||g.roam?.roomSweep)&&g.roam?Math.max(24,Math.min(65,range(g,g.roam)/4.5*2+Math.abs(g.floor-g.roam.floor)*16)):24;
  }
  if(g.trail&&distance(g,g.trail)<.35)g.trail=null;
  const direct=!goal&&sensed&&hunterLevel(game,g).rank>=1?
    hospitalDirectTarget(game,g,hunterLevel(game,g).rank>=2?lead||sensed[1]:sensed[1])||hospitalDirectTarget(game,g,sensed[1]):null;
  const actualGoal=goal||lead||g.trail||g.roam;
  const stableLift=rank===3&&["warden","doll","cursedDoll"].includes(g.type)&&game.hospital.profileId==="standard"&&!game.partner&&
    Object.keys(game.players).length===4&&!goal&&!sensed&&!g.trail;
  let call=hunterLiftCalls.get(g);
  if(!stableLift||!call||actualGoal?.floor!==call.target.floor||range(actualGoal,call.target)>1||
     call.floor!==g.floor||range(g,call.port)>4||
     !(liftCanBoard(game,g.floor,call.port.id,actualGoal.floor)||game.hospital.liftTrips?.[call.port.id]?.destination===g.floor)){
    hunterLiftCalls.delete(g);call=null;
  }
  const {at,use,walkingStairs}=leg(game,g,actualGoal,call?.port.id??null);
  if(!at)return;
  if(use&&range(g,at)<1&&hospitalTravel(game,g)?.port?.id===at.id&&startTravel(game,g,use)){
    if(stableLift&&use===true&&at.kind==="lift"&&actualGoal?.floor!==g.floor){
      hunterLiftCalls.set(g,{floor:g.floor,port:{x:at.x,z:at.z,id:at.id},target:{x:actualGoal.x,z:actualGoal.z,floor:actualGoal.floor}});
    }else hunterLiftCalls.delete(g);
    return;
  }
  let n=direct||(walkingStairs?at:hospitalWaypoint(g,at,game));
  if(!n){g.roam=null;g.trail=null;return;}
  const door=doorOnLeg(game,g,n);
  if(door){
    if(hospitalDoorAction(game,g,door.id)?.kind==="door"&&toggleHospitalDoor(game,g,door.id))return;
    const approach=hospitalDoorApproach(game,g,door);
    n=approach?hospitalWaypoint(g,approach,game):null;
    if(!n){g.roam=null;g.trail=null;return;}
  }
  if(!walkingStairs&&!hospitalPassable(g,n,closedDoors(game,g.floor),game.hospital)){g.roam=null;g.trail=null;return;}
  const d=range(n,g);
  if(d<(n.edges?.length ? .001 : .01))return;
  if(g.type==="shadow"&&!sensed&&!goal&&!walkingStairs&&shadowBotTravelEnter(game,g,{...n,floor:n.floor??g.floor},botChaseSpeed(game)*scale*boost(g)))return;
  g.yaw=Math.atan2(n.x-g.x,n.z-g.z);
  if(botVault(game,g,{yaw:g.yaw-Math.PI,forward:1,right:0}))return;
  const f=Math.min(1,dt*botChaseSpeed(game)*scale*boost(g)/d);
  recordBot(g,{forward:1});
  walkHospital(game,g,(n.x-g.x)*f,(n.z-g.z)*f);
}
