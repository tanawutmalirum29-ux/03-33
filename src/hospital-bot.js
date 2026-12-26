import { closedDoors,grounds,F1,hospitalClear,hospitalPlans,outlines,levels } from "./hospital-plan.js";
import { currentTasks,hospitalTravel,startTravel,liftCanBoard,hospitalDoorAction,toggleHospitalDoor } from "./hospital.js";
import { distance,hospitalPassable,blockedByDevice,sight } from "./floor.js";
import { ghostCanSee } from "./hearing.js";
import { botChaseSpeed,ghostProfile } from "./hunt-tuning.js";
import { rescueAction } from "./rescue.js";
import { actionAt } from "./story.js";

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
export function hospitalBotInput(game,slot,p){
  const input={yaw:p.yaw,pitch:0,forward:0,right:0,run:true};
  if(rescueAction(game,p))return {...input,use:true};
  const ally=Object.values(game.players).find(q=>q.downed&&distance(p,q)<13);
  const tasks=currentTasks(game,p);
  const fuse=p.items.some(i=>i.type==="fuse");
  const goal=ally??(fuse?tasks[0]:tasks[Number(slot)%tasks.length]);
  if(!goal||goal.kind==="panel"&&!fuse)return input;
  const {at,use}=leg(game,p,goal);
  if(range(p,at)<1.1&&sight(p,at,game)){
    if(goal.item)input.pitch=-1;
    const action=actionAt(game,goal.item?{...p,pitch:-1}:p);
    if(use&&action?.port)return {...input,use};
    if(action?.kind==="pickup"&&goal.item)return {...input,use:action.id};
    if(["task","panel","fuse","escape"].includes(action?.kind))return {...input,use:true};
  }
  const g=[game.ghost,game.partner].find(g=>g?.active&&!g.delay&&!g.stun&&distance(p,g)<4&&sight(p,g,game));
  if(g&&p.items.some(i=>i.type==="ward"))return {...input,yaw:Math.atan2(p.x-g.x,p.z-g.z),ward:true};
  let n=hospitalWaypoint(p,at,game);
  const door=doorOnLeg(game,p,n);
  if(door){
    const yaw=Math.atan2(p.x-door.x,p.z-door.z);
    const action=actionAt(game,{...p,yaw});
    if(action?.kind==="door"&&action.point.door===door.id)return {...input,yaw,use:true};
    const approach=hospitalDoorApproach(game,p,door);
    n=approach?hospitalWaypoint(p,approach,game):null;
  }
  if(n){input.yaw=Math.atan2(p.x-n.x,p.z-n.z);input.forward=1;}
  return input;
}
function patrol(game){
  // Visit public objectives and unrelated wards, never a hidden actor.
  const tasks=currentTasks(game).filter(t=>!t.item);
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
