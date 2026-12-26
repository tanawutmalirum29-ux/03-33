import { closedDoors,grounds,F1,hospitalClear,hospitalPlans,outlines,levels } from "./hospital-plan.js";
import { currentTasks,escapeTasks,hospitalTravel,startTravel,liftCanBoard,hospitalDoorAction,toggleHospitalDoor } from "./hospital.js";
import { distance,hospitalPassable,blockedByDevice,sight } from "./floor.js";
import { ghostCanSee } from "./hearing.js";
import { botChaseSpeed,ghostProfile } from "./hunt-tuning.js";
import { rescueAction } from "./rescue.js";
import { actionAt } from "./story.js";
import { CAPACITY,lightCharge,usableLight,wardCount } from "./inventory.js";
import { guardCanStun,boost } from "./abilities.js";
import { asHunter,hunters } from "./hunters.js";
import { isCloaked,dashProtected } from "./ghost-powers.js";
import { goldProtected } from "./ghost-perks.js";
import { canWard,RULES } from "./game.js";

// Cache geometry and steering only on the host. Every edge and every shortcut
// is tested with the same expanded obstacles as the moving actor.
const grids=new Map(),routes=new WeakMap();
const key=(x,z)=>x*256+z;
function grid(floor){
  if(grids.has(floor))return grids.get(floor);
  const shape=floor===F1?grounds:outlines[floor];
  const nodes=new Map(),xs=shape.map(v=>v[0]),zs=shape.map(v=>v[1]);
  for(let x=Math.min(...xs)+1;x<Math.max(...xs);x++){
    for(let z=Math.min(...zs)+1;z<Math.max(...zs);z++){
      if(!hospitalClear(x,z,floor))continue;
      const n={x,z,floor,edges:[]};nodes.set(key(x,z),n);
      for(const other of [nodes.get(key(x-1,z)),nodes.get(key(x,z-1))]){
        if(other&&hospitalPassable(n,other)){n.edges.push(other);other.edges.push(n);}
      }
    }
  }
  grids.set(floor,nodes);
  return grids.get(floor);
}
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function hospitalWaypoint(p,target,game){
  // Ordinary room leaves may be opened by either role, so plan through
  // them, but still steer to and operate the leaf before crossing. Other
  // closed devices remain real path obstacles.
  const devices=closedDoors(game,p.floor).filter(d=>d.kind!=="room");
  if(hospitalPassable(p,target,devices))return target;
  const cached=routes.get(p);
  if(cached?.floor===p.floor&&range(cached,target)<.45&&range(p,cached.next)>.15&&hospitalPassable(p,cached.next,devices))return cached.next;
  const nodes=grid(p.floor);
  const nearest=a=>{
    let best=2.1,found;
    for(let x=Math.floor(a.x)-2;x<=Math.ceil(a.x)+2;x++)for(let z=Math.floor(a.z)-2;z<=Math.ceil(a.z)+2;z++){
      const n=nodes.get(key(x,z));
      if(n&&range(n,a)<best&&hospitalPassable(n,a,devices)){best=range(n,a);found=n;}
    }
    return found;
  };
  const start=nearest(p),end=nearest(target);
  if(!start||!end)return null;
  const queue=[start],prev=new Map([[start,null]]);
  for(let i=0;i<queue.length&&!prev.has(end);i++){
    for(const n of queue[i].edges)if(!prev.has(n)&&!blockedByDevice(queue[i],n,devices)){queue.push(n);prev.set(n,queue[i]);}
  }
  if(!prev.has(end))return null;
  let next=end;
  while(next&&!hospitalPassable(p,next,devices))next=prev.get(next);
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
  return candidates.sort((a,b)=>range(p,a)-range(p,b))[0]||null;
}
function leg(game,p,goal){
  if(p.floor===goal.floor)return {at:goal};
  const to=p.floor+Math.sign(goal.floor-p.floor);
  const choices=hospitalPlans[p.floor].ports.filter(q=>q.kind==="stairs"&&q.to===to||q.kind==="lift"&&liftCanBoard(game,p.floor,q.id,goal.floor));
  const cost=q=>range(p,q)+range(q,goal)+(q.kind==="lift"?2:Math.abs(goal.floor-to)*14);
  const at=choices.sort((a,b)=>cost(a)-cost(b))[0];
  return {at,use:at.kind==="lift"?"lift:"+goal.floor:true};
}
const yawTo=(p,q)=>Math.atan2(p.x-q.x,p.z-q.z);
const hasFuse=p=>p.items.some(i=>i.type==="fuse");
function spareToDrop(p){
  const lights=p.items.filter(i=>i.type==="light").sort((a,b)=>lightCharge(a)-lightCharge(b));
  const wards=p.items.filter(i=>i.type==="ward");
  // Never abandon a fuse or any other quest item. Prefer dead batteries and
  // duplicates before the last working light/ward.
  return lights.find(i=>!lightCharge(i))|| (wards.length>1?wards[0]:null)||
    (lights.length>1?lights[0]:null)||wards[0]||lights[0]||null;
}
function visibleHunter(game,p){
  // Do not expose cloaked hunters, hidden coordinates, walls or another
  // floor to the survivor policy. The ordinary host still validates hits.
  return hunters(game).filter(g=>g.active&&!g.delay&&!g.stun&&!g.frozen&&!isCloaked(g)&&distance(p,g)<5.4&&sight(p,g,game))
    .sort((a,b)=>distance(p,a)-distance(p,b))[0]||null;
}
function nearbySupply(game,p,goal){
  // Leave a slot for a future fuse instead of exhausting the belt. Only
  // actual visible charged drops are candidates, never synthesized stock.
  if(goal?.kind==="pickup"&&goal.item?.type==="fuse")return null;
  const charge=p.items.reduce((n,i)=>n+lightCharge(i),0),wards=wardCount(p);
  return game.drops.filter(d=>d.floor===p.floor&&distance(p,d)<4&&sight(p,d,game)&&
    (d.item.type==="light"&&lightCharge(d.item)>0&&charge<45||d.item.type==="ward"&&!wards))
    .sort((a,b)=>range(p,a)-range(p,b))[0]||null;
}
function matchingAction(action,goal){
  if(!action||!goal||action.kind!==goal.kind)return false;
  if(goal.kind==="unlock"||goal.kind==="leaveSite")return action.route===goal.route&&action.phase===goal.phase;
  return ["task","panel","fuse","escape"].includes(action.kind);
}
function steerHospital(p,target,input,aim=null,dt=.025){
  if(!target)return input;
  const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
  if(d<.035)return input;
  input.yaw=aim??yawTo(p,target);
  // The authoritative move integrates axes independently. Full input can
  // overshoot a narrow but valid waypoint into a wall/car, permanently
  // stranding a bot. Stop precisely at the node using the real step speed.
  const freshRunner=input.skill&&p.job==="runner"&&!p.recharge&&!p.power?1.2:1;
  const speed=(input.run?RULES.sprint:RULES.walk)*boost(p,input.run)*freshRunner;
  const amount=Math.min(1,d/Math.max(.00001,dt*speed));
  input.forward=amount*(-Math.sin(input.yaw)*dx-Math.cos(input.yaw)*dz)/d;
  input.right=amount*(Math.cos(input.yaw)*dx-Math.sin(input.yaw)*dz)/d;
  return input;
}
// Shared ordinary-input pilot. The optional objective is also useful for
// deterministic QA of a chosen escape, without injecting a position or
// modifying game state. The engine still decides every pickup, move and hit.
export function hospitalObjectiveInput(game,slot,p,goal,dt=.025){
  const input={yaw:p.yaw,pitch:0,forward:0,right:0,run:true,light:false};
  if(!p||p.eliminated||p.downed||p.transit)return input;
  if(p.hidden)return {...input,use:true};
  if(p.camera!=null)return {...input,use:true};
  const hunter=visibleHunter(game,p);
  let aim=null;
  if(hunter){
    aim=yawTo(p,hunter);input.yaw=aim;
    const d=distance(p,hunter);
    const guardReady=p.job==="guard"&&asHunter(game,hunter,()=>guardCanStun(game,{...p,yaw:aim}));
    const medicReady=p.job==="medic"&&!p.recharge&&!p.shield&&d<=4.5;
    if(guardReady||medicReady)input.skill=true;
    if(d<4&&!guardReady&&!medicReady&&!p.shield&&!hunter.stunRest&&!dashProtected(hunter)&&!goldProtected(hunter)&&canWard({...p,yaw:aim,pitch:0},hunter,game))
      return {...input,ward:true,light:false};
    // All four roles use the same legitimate skill/torch inputs. A charged
    // beam must really face the hunter; it is off outside perceived danger.
    if(!p.recharge&&(p.job==="runner"||p.job==="blind"))input.skill=true;
    input.light=usableLight(p)&&!hunter.stunRest&&!dashProtected(hunter)&&!goldProtected(hunter);
  }
  if(rescueAction(game,p))return {...input,use:true};
  const ally=Object.values(game.players).find(q=>q.downed&&distance(p,q)<13);
  if(ally)goal=ally;
  if(!goal||goal.kind==="panel"&&!hasFuse(p))return input;
  const nearGoal=p.floor===goal.floor&&range(p,goal)<1.1&&sight(p,goal,game);
  if(nearGoal&&(goal.kind==="fuse"||goal.kind==="pickup")&&p.items.length>=CAPACITY){
    const spare=spareToDrop(p);if(spare)return {...input,drop:spare.id};
  }
  if(!nearGoal&&!hunter&&!ally){
    const spare=nearbySupply(game,p,goal);
    if(spare){
      if(p.items.length<CAPACITY-1)goal={...spare,kind:"pickup"};
      else{
        const empty=p.items.find(i=>i.type==="light"&&!lightCharge(i));
        if(empty)return {...input,drop:empty.id};
      }
    }
  }
  const {at,use}=leg(game,p,goal);
  if(!at)return input;
  if(range(p,at)<1.1&&sight(p,at,game)){
    if(goal.item){input.pitch=-1;input.yaw=yawTo(p,goal);input.light=false;}
    const action=actionAt(game,goal.item?{...p,pitch:-1,yaw:input.yaw}:p);
    if(use&&action?.port)return {...input,use};
    if(action?.kind==="pickup"&&goal.item&&action.id===goal.item.id)return {...input,use:action.id};
    if(!use&&matchingAction(action,goal))return {...input,use:true};
  }
  let n=hospitalWaypoint(p,at,game);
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
  return steerHospital(p,n,input,aim,dt);
}
export function hospitalBotInput(game,slot,p,dt=.025){
  const tasks=currentTasks(game,p);
  // If teammates have started an alternate route, help complete that work
  // rather than force them back into the main investigation. The initial AI
  // plan remains the full case, preserving the authored rooftop path.
  const route=escapeTasks(game.hospital)
    .filter(t=>(game.hospital.routeProgress?.[t.route]||0)>0)
    .sort((a,b)=>(game.hospital.routeProgress[b.route]||0)-(game.hospital.routeProgress[a.route]||0)||range(p,a)-range(p,b))[0];
  const goal=tasks.length?(hasFuse(p)?tasks[0]:tasks[Number(slot)%tasks.length]):route??escapeTasks(game.hospital)[3];
  return hospitalObjectiveInput(game,slot,p,goal,dt);
}
function patrol(game){
  // Visit public objectives and unrelated wards, never a hidden actor.
  const alternatives=escapeTasks(game.hospital).filter(t=>t.kind==="leaveSite"&&game.hospital.routeReadyAt?.[t.route]!=null);
  // An activated gate/flare is a real public environmental event. Merely
  // preparing a route does not give the hunter the next private objective.
  // Existing hearing and vision still determine actual survivor positions.
  const tasks=(alternatives.length?alternatives:currentTasks(game)).filter(t=>!t.item);
  const pick=a=>a[Math.floor(Math.random()*a.length)];
  const {x,z,floor}=tasks.length&&Math.random()<.56?pick(tasks):pick(hospitalPlans[pick(levels)].rooms).station;
  return {x,z,floor};
}
export function hospitalHunt(game,team,dt,scale){
  const g=game.ghost;
  const target=team.find(([,p])=>ghostCanSee(g,p,game))?.[1];
  if(target)g.trail={x:target.x,z:target.z,floor:target.floor,ttl:ghostProfile(g).memory};
  else if(g.trail&&(g.trail.ttl-=dt)<=0)g.trail=null;
  if(!g.roam||(g.roamClock-=dt)<=0||distance(g,g.roam)<1){g.roam=patrol(game);g.roamClock=24;}
  if(g.trail&&distance(g,g.trail)<.35)g.trail=null;
  const {at,use}=leg(game,g,g.trail||g.roam);
  if(use&&range(g,at)<1&&hospitalTravel(game,g)?.port===at&&startTravel(game,g,use))return;
  let n=hospitalWaypoint(g,at,game);
  if(!n){g.roam=null;g.trail=null;return;}
  const door=doorOnLeg(game,g,n);
  if(door){
    if(hospitalDoorAction(game,g,door.id)?.kind==="door"&&toggleHospitalDoor(game,g,door.id))return;
    const approach=hospitalDoorApproach(game,g,door);
    n=approach?hospitalWaypoint(g,approach,game):null;
    if(!n){g.roam=null;g.trail=null;return;}
  }
  if(!hospitalPassable(g,n,closedDoors(game,g.floor))){g.roam=null;g.trail=null;return;}
  const d=range(n,g);
  if(d<.01)return;
  g.yaw=Math.atan2(n.x-g.x,n.z-g.z);
  const f=Math.min(1,dt*botChaseSpeed(game)*scale*(g.beamResisting||1)/d);
  g.x+=(n.x-g.x)*f;g.z+=(n.z-g.z)*f;
}
