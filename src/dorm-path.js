import {dormAllowed,dormPlan,dormLevelsFor} from "./dorm-scope.js";
import {dormScope,shortDorm} from "./map-scope.js";
import {readGrid} from "./nav-grid.js";
import { ROMAN_WALL, romanWallBlocked, wallProjection } from "./roman-wall-geometry.js";
import { bedroomDoorFit, bedroomHead, portalHead, dormHeight, fireGates, flights, levels, plans, run, storey, stairAt, stairFoot, curtains, cart, cartPosition } from "./dorm-plan.js";

// Gate path collisions read authoritative permanent-open state, never cosmetic animation.
const gateRoute={"ประตูหน้า":"front","รั้วหลัง":"rear","หนีไฟ":"fire"};
const openExitGate=(game,b)=>b.kind==="gate"&&game?.exitOpenings?.[gateRoute[b.id]]?.open===true;

export const sealed = (game,d) => (shortDorm(game?.dorm)&&dormScope(game.dorm).closed.includes(d.number))||d.number===312 && !game?.dorm?.done.includes("unlock");
export function slab(d){
  const {pin,arm,span}=bedroomDoorFit(d);
  return {x:d.x+d.side*(pin+arm),z:d.z-arm+pin,w:span,d:d.w,floor:d.floor};
}
const contains = (b,x,z,r) => Math.abs(b.x-x)<b.w/2+r && Math.abs(b.z-z)<b.d/2+r;
// All queries, including sight and the offline navigation grid, use
// the same immutable plan as the renderer. Cache by plan, not floor.
const layers=new WeakMap();
function geometry(plan){
  if(layers.has(plan))return layers.get(plan);
  const {props,shell:walls,doors,rooms,portals=[]}=plan;
  // Only the raised third-person lens can reach these crosspieces.
  const headers=doors.map(d=>({...d,w:.24,bottom:bedroomHead-.028}));
  for(const q of [...portals,...rooms.map(r=>r.portal??r.bathroom?.opening)]){
    if(!q)continue;
    const width=q.width??q.w;
    headers.push({x:q.x,z:q.z,w:q.axis==="z"?.18:width,d:q.axis==="z"?width:.18,bottom:portalHead-.0325});
  }
  const solid=[...walls,...props.filter(p=>!p.walkable)];
  const opaque=[...walls.filter(w=>w.kind!=="rail"&&!w.chase),
    ...props.filter(b=>["fridge","mail","vending","pillar","closet","files","tank","shelf","booth","bunk","car","washer"].includes(b.kind))];
  const layer={solid,opaque,headers,doors};
  layers.set(plan,layer);
  return layer;
}
export function intersects(a,b,box,r=0){
  const dx=b.x-a.x||1e-9,dz=b.z-a.z||1e-9;
  const x1=(box.x-box.w/2-r-a.x)/dx,x2=(box.x+box.w/2+r-a.x)/dx;
  const z1=(box.z-box.d/2-r-a.z)/dz,z2=(box.z+box.d/2+r-a.z)/dz;
  return Math.max(0,Math.min(x1,x2),Math.min(z1,z2))<=Math.min(1,Math.max(x1,x2),Math.max(z1,z2));
}
const leaf = (game,d) => sealed(game,d)|| (d.number===303?game?.roomDoor:game?.roomDoors?.[d.number])?.closed ? d : slab(d);
const bounds = (x,z,f) => f===1?Math.abs(x)<30&&Math.abs(z)<24:
  Math.abs(x)<23&&Math.abs(z)<16&&(Math.abs(x)>6||Math.abs(z)>8)||x>=23&&x<27.8&&z>3.5&&z<15.5;
// A lens can pass above low furniture. Keep anything with an upright mirror,
// shelving or task equipment solid at every height. Walking uses the full base.
const lowProps={bed:1.06,burnt:1.06,covered:1.06,bench:1.2,sofa:1.2,cot:1.12,
  toilet:1,washer:1.16,crate:.91,bin:1.18,well:.96,stove:1.22,counter:1.2};
export function dormClear(game,x,z,f,r=.23,lensY=0){
  const plan=dormPlan(game?.dorm,f);
  if(!plan||!bounds(x,z,f)||!dormAllowed(game?.dorm,{x,z,floor:f}))return false;
  const {solid,headers,doors}=geometry(plan);
  if(lensY-r<1.7&&game?.photoCameras?.some(c=>c.floor===f&&Math.hypot(c.x-x,c.z-z)<.42+r))return false;
  if(lensY-r<=ROMAN_WALL.height&&romanWallBlocked(game,x,z,f,r))return false;
  if(solid.some(b=>contains(b,x,z,r)&&!openExitGate(game,b)&&
    (!b.chase||b.chase.id!==game?.vaultSill&&(lensY-r<=b.chase.sill||lensY+r>=2.55))&&
    lensY-r<=(lowProps[b.kind]??Infinity)))return false;
  if(f===1&&lensY-r<1.2&&contains(cartPosition(game.dorm),x,z,r))return false;
  if(lensY+r>=portalHead-.0325&&headers.some(b=>lensY+r>=b.bottom&&contains(b,x,z,r)))return false;
  if(x>23&&!game.dorm.done.includes("fireKey")&&fireGates[f].some(g=>contains(g,x,z,r)))return false;
  const s=stairAt({x,z});
  if(s&&(s.id==="C"&&!game.dorm.done.includes("fireKey") ||
    (z>s.z-run/2 ? f===dormLevelsFor(game.dorm).at(-1) : f===1)))return false;
  return !doors.some(d=>contains(leaf(game,d),x,z,r));
}
export function dormSight(game,a,b){
  if(!a||!b||![a.x,a.z,b.x,b.z].every(Number.isFinite))return false;
  const f=a.floor??b.floor;
  if(!plans[f]||!dormLevelsFor(game?.dorm).includes(f))return false;
  if(a.floor&&b.floor&&a.floor!==b.floor){
    const s=stairAt(a);
    if(!s||s!==stairAt(b)||Math.abs(a.floor-b.floor)!==1||Math.abs(a.z-b.z)>=3.6)return false;
  }
  return clearRay(game,a,b,f);
}
function clearRay(game,a,b,f,standing=false){
  const plan=dormPlan(game.dorm,f);
  if(!plan)return false;
  const {opaque,doors}=geometry(plan);
  if(Math.max(a.x,b.x)>23&&!game.dorm.done.includes("fireKey")&&fireGates[f].some(g=>intersects(a,b,g)))return false;
  if(curtains.some(c=>c.floor===f&&game?.dorm?.curtains?.includes(c.id)&&intersects(a,b,c)))return false;
  return !opaque.some(w=>!(standing&&(w.kind==="washer"||w.kind==="banister"))&&intersects(a,b,w))&&
    !doors.some(d=>intersects(a,b,leaf(game,d)));
}

// Rendering only. The logical floor changes halfway along a 7 m flight.
// Include the clear landings and reject stacked flights in the same shaft.
export function dormViewLayer(game,a,b){
  if(!a||!b||!dormAllowed(game?.dorm,a)||!dormAllowed(game?.dorm,b)||a.transit||b.transit||!plans[a.floor]||!plans[b.floor])return false;
  const sa=stairAt(a),sb=stairAt(b);
  if(a.floor===b.floor)return !sa||sa!==sb||(a.z<=sa.z-run/2)===(b.z<=sa.z-run/2);
  if(Math.abs(a.floor-b.floor)!==1)return false;
  const lo=a.floor<b.floor?a:b,hi=lo===a?b:a;
  const flight=sa??sb??flights.find(q=>Math.abs(lo.x-q.x)<q.w/2);
  if(!flight||flight.id==="C"&&!game.dorm.done.includes("fireKey"))return false;
  const mid=flight.z-run/2;
  if(lo.z<=mid||hi.z>mid||Math.abs(lo.x-flight.x)>=flight.w/2||Math.abs(hi.x-flight.x)>=flight.w/2)return false;
  // Sight from a landing must pass through the slab opening. Use the actual
  // ceiling and floor at its edges, so stepping back has no distance cutoff.
  if(sa&&sb)return true;
  const eye=p=>dormHeight(p)+(p.downed ? .45 : p.crouch ? 1.13 : 1.57);
  const bottom=eye(lo),top=eye(hi),deck=(hi.floor-3)*storey;
  const rayY=z=>bottom+(top-bottom)*(lo.z-z)/(lo.z-hi.z);
  return (lo.z<=flight.z||rayY(flight.z)<deck-.30)&&
    (hi.z>=flight.z-run||rayY(flight.z-run)>deck);
}

// A door jamb can hide the centre of a body before it hides both shoulders.
// Probe inside the target radius from the supplied origin (a body for
// gameplay, or a swept lens for display). Doors and curtains still block.
export function dormBodySight(game,a,b){
  if(!dormViewLayer(game,a,b)||![a.x,a.z,b.x,b.z].every(Number.isFinite))return false;
  const standing=!a.crouch&&!b.crouch&&!a.downed&&!b.downed;
  const clear=end=>clearRay(game,a,end,a.floor,standing)&&
    (a.floor===b.floor||clearRay(game,a,end,b.floor,standing));
  if(clear(b))return true;
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  if(length<.001)return false;
  const offset=.17/length;
  return clear({x:b.x-dz*offset,z:b.z+dx*offset})||clear({x:b.x+dz*offset,z:b.z-dx*offset});
}

// Bake only the traversable half-metre cells once. Replacing each flight by
// a weighted edge avoids four overlapping sets of nodes inside the shaft.
const W=121,H=97,area=W*H;
const cell=(x,z,f)=>Math.round(x*2)+60+(Math.round(z*2)+48)*W+(f-1)*area;
const position=n=>({x:(n%W-60)/2,z:(Math.floor(n/W)%H-48)/2,floor:1+Math.floor(n/area),v2:true});
const offsets=[-1,1,-W,W], links=new Map();
const grids=new Map();
export function bakeDormGrid(dorm){
  const open=new Uint8Array(area*4);
  for(const f of dormLevelsFor(dorm)){
    for(let iz=-47;iz<48;iz++)for(let ix=-59;ix<60;ix++)
      if(bounds(ix/2,iz/2,f)&&dormAllowed(dorm,{x:ix/2,z:iz/2,floor:f}))open[cell(ix/2,iz/2,f)]=1;
    const {solid,doors}=geometry(dormPlan(dorm,f));
    for(const b of [...solid,...(f===1?[{...cart,z:1.5,d:cart.d+3}]:[]),...doors.map(slab),...flights.map(s=>({x:s.x,z:s.z-run/2,w:s.w,d:run-.5}))]){
      const w=b.w/2+.24,d=b.d/2+.24;
      for(let i=Math.ceil((b.x-w)*2);i<=(b.x+w)*2;i++)
        for(let j=Math.ceil((b.z-d)*2);j<=(b.z+d)*2;j++)
          if(Math.abs(i)<60&&Math.abs(j)<48)open[cell(i/2,j/2,f)]=0;
    }
  }
  for(let n=0;n<open.length;n++)if(open[n]){
    for(let i=0;i<offsets.length;i++)if(open[n+offsets[i]])open[n]|=2<<i;
  }
  return open;
}
function gridFor(d){
  const key=shortDorm(d)?d.profileId:"full";
  if(grids.has(key))return grids.get(key);
  const bits=typeof DORM_GRID==="undefined"?bakeDormGrid(d):readGrid(DORM_GRID[key],area*4);
  grids.set(key,bits);
  if(!links.size)
  for(const f of levels)if(f!==4){
    for(const s of flights){
      const a=cell(s.x,s.z,f),b=cell(s.x,s.z-run,f+1);
      links.set(a,{to:b,s});links.set(b,{to:a,s});
    }
  }
  return bits;
}
const cache=new WeakMap(),blockedLegs=new WeakMap();
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const estimate=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)+Math.abs(a.floor-b.floor)*2;
const cameraClear=(game,p)=>!(game?.photoCameras||[]).some(c=>c.floor===p.floor&&Math.hypot(c.x-p.x,c.z-p.z)<.65);
const nearest=(p,game,open,blocked=()=>false)=>{
  const n=cell(p.x,p.z,p.floor);
  if(open[n]&&cameraClear(game,position(n))&&!blocked(position(n)))return n;
  let choice,dist=Infinity;
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    const m=n+i+j*W;
    if(!open[m])continue;
    const q=position(m),d=length(p,q);if(!cameraClear(game,q)||blocked(q))continue;
    if(d<dist&&q.floor===p.floor&&!geometry(dormPlan(game.dorm,p.floor)).solid.some(w=>intersects(p,q,w,.225))){choice=m;dist=d;}
  }
  return choice;
};
// A* frontier. Entries may become stale when a shorter turn is found.
function push(heap,e){
  let i=heap.length;
  while(i>0&&heap[(i-1)>>1].score>e.score){
    const parent=(i-1)>>1;heap[i]=heap[parent];i=parent;
  }
  heap[i]=e;
}
function pop(heap){
  const result=heap[0],last=heap.pop();
  if(heap.length){
    let i=0;
    while(i*2+1<heap.length){
      let j=i*2+1;
      if(heap[j+1]?.score<heap[j].score)j++;
      if(last.score<=heap[j].score)break;
      heap[i]=heap[j];i=j;
    }
    heap[i]=last;
  }
  return result;
}
export function dormRoute(game,from,to,avoidWall=null){
  if(!dormAllowed(game.dorm,from)||!dormAllowed(game.dorm,to))return [];
  const open=gridFor(game.dorm);
  const onFlight=stairAt(to);
  const landing=onFlight?stairFoot(onFlight,to.floor,to.z>onFlight.z-run/2):to;
  const blocked=q=>avoidWall?romanWallBlocked({romanWalls:[avoidWall]},q.x,q.z,q.floor,.24):false;
  const start=nearest(from,game,open,blocked),end=nearest(landing,game,open,blocked);
  if(start==null||end==null)return [];
  const locked=!game.dorm.done.includes("unlock"), fire=game.dorm.done.includes("fireKey");
  const gate312=plans[3].doors.find(d=>d.number===312);
  const cost=new Map([[start,0]]),prev=new Map(),queue=[{n:start,score:0,g:0}];
  while(queue.length){
    const {n,g}=pop(queue);
    if(n===end){
      const path=[];
      for(let at=end;at!=null;at=prev.get(at)){
        const p=position(at),last=path.at(-1),before=path.at(-2);
        if(before&&before.floor===p.floor&&last.floor===p.floor&&
          (before.x===last.x&&p.x===last.x||before.z===last.z&&p.z===last.z))path.pop();
        path.push(p);
      }
      return path.reverse();
    }
    if(cost.get(n)<g)continue;
    const relax=(m,step)=>{
      const next=g+step;
      if((cost.get(m)??Infinity)<=next)return;
      const p=position(m);if(!cameraClear(game,p)||blocked(p))return;
      if(avoidWall){const a=position(n);if(a.floor===p.floor&&blocked({x:(a.x+p.x)/2,z:(a.z+p.z)/2,floor:p.floor}))return;}
      if(locked&&p.floor===gate312.floor&&contains(gate312,p.x,p.z,.24))return;
      if(!fire&&p.x>23&&fireGates[p.floor].some(gate=>contains(gate,p.x,p.z,.24)))return;
      cost.set(m,next);prev.set(m,n);push(queue,{n:m,score:next+estimate(p,to),g:next});
    };
    for(let i=0;i<offsets.length;i++)if(open[n]&(2<<i))relax(n+offsets[i],.5);
    const link=links.get(n);
    if(link&&open[link.to]&&(link.s.id!=="C"||fire))relax(link.to,run+2);
  }
  return [];
}
const hardPalletWait=new WeakMap();
export function nextTurn(game,p,to){
  const s=stairAt(p);
  if(s){
    // Equal logical floor can mean two different physical half-flights.
    // A direct crossing of the midpoint changes floor, so take the
    // proper landing when the destination is on the other half.
    if(stairAt(to)===s&&p.floor===to.floor&&
      (p.z<=s.z-run/2)===(to.z<=s.z-run/2)&&Math.abs(p.z-to.z)<3.6)return to;
    const lower=p.floor-Number(p.z<=s.z-run/2);
    const up=to.floor>lower;
    return stairFoot(s,lower+Number(up),!up);
  }
  if(to.floor===p.floor&&length(p,to)<.35)return to;
  // Leave a landing on the same side of the shaft as a moving target.
  const dest=stairAt(to);
  if(dest&&p.floor===to.floor&&Math.abs(p.x-dest.x)<.5&&
    (p.z<=dest.z-run/2)===(to.z<=dest.z-run/2)&&Math.abs(p.z-to.z)<4.2)return to;
  let entry=cache.get(p);
  if(!entry||length(entry.goal,to)>.85||entry.goal.floor!==to.floor||entry.num!==game.dorm.done.length||
    length(entry.at,p)>.45||entry.stuck>12){
    entry={path:dormRoute(game,p,to),goal:{...to},at:{x:p.x,z:p.z},num:game.dorm.done.length,stuck:0};
    cache.set(p,entry);
  }
  entry.stuck=length(entry.at,p)<.002?entry.stuck+1:0;
  entry.at={x:p.x,z:p.z};
  while(entry.path.length&&entry.path[0].floor===p.floor&&length(p,entry.path[0])<.09)entry.path.shift();
  // A live target can alternate the chosen path every tick. The nearest
  // grid anchor may be a short step behind the actual body, causing an
  // endless back-and-forth before the next node. For the reproduced
  // Standard Dorm Osman/Lilith rounds, discard that tiny anchor only when the
  // entire direct link to the next same-floor node is collision-clear.
  // Door/stair/board collisions and movement speed remain authoritative.
  if(game.dorm.profileId==="standard"&&Object.keys(game.players??{}).length===4&&
     !game.partner&&["osman","cursedDoll"].includes(game.ghost?.type)&&entry.path.length>1){
    const [anchor,after]=entry.path,d=length(p,after);
    if(anchor.floor===p.floor&&after.floor===p.floor&&length(p,anchor)<.35&&d>.09&&d<=18&&
       !stairAt(p)&&!stairAt(anchor)&&!stairAt(after)){
      const n=Math.ceil(d/.08),clear=Array.from({length:n},(_,i)=>{
        const t=(i+1)/n,x=p.x+(after.x-p.x)*t,z=p.z+(after.z-p.z)*t;
        return !stairAt({x,z,floor:p.floor})&&dormClear(game,x,z,p.floor,p.type?.25:.23);
      }).every(Boolean);
      if(clear)entry.path.shift();
    }
  }
  // In the measured Vesper patrol, the baked nearest grid cell was
  // just across a still-immune diagonal Roman wall. The host kept
  // rejecting that tiny movement until the wall became breakable.
  // A hunter can see a nearby barrier and walk around its physical
  // footprint instead; never ignore collision, immunity or vault time.
  const wardenContact=p.type==="warden"&&p.difficulty==="hard";
  // Expert Nox can pin its real body against an immune Roman wall.
  // Reuse the actual stalled-contact detour only on patrol and short
  // walls; retain chasing and the long-wall break route as before.
  const noxContact=p.type==="blackout"&&p.difficulty==="expert"&&!!p.roam&&!(p.trail?.ttl>0);
  const romanContact=wardenContact||noxContact;
  if(p===game.ghost&&(p.type==="shadow"&&["expert","hard"].includes(p.difficulty)||romanContact)&&p.slot===null&&
     game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players??{}).length===4){
    const step=entry.path[0];
    if(step?.floor===p.floor){
      for(const w of game.romanWalls||[]){
        const hard=p.difficulty==="hard";
        if(w.floor!==p.floor||!!w.pallet!==(hard&&!romanContact)||noxContact&&Math.hypot(w.bx-w.ax,w.bz-w.az)>8)continue;
        const here=wallProjection(w,p.x,p.z),d=length(p,step);
        if(!here||here.distance>(romanContact?.65:1.35)||d<.025||!hard&&!noxContact&&!dormSight(game,p,{x:here.x,z:here.z,floor:p.floor}))continue;
        const n=Math.ceil(Math.min(d,.65)/.055);
        const obstructs=Array.from({length:n},(_,i)=>{
          const f=Math.min(d,.65)*(i+1)/(n*d);
          return romanWallBlocked({romanWalls:[w]},p.x+(step.x-p.x)*f,p.z+(step.z-p.z)*f,p.floor,romanContact?.23:.24);
        }).some(Boolean);
        if(!obstructs)continue;
        // Hard and Expert Nox on patrol first attempt their usual route.
        // Only genuine repeated motionless contact justifies
        // replacing it, even if patrol destinations are being rerolled.
        if(hard||noxContact){
          const now=game.team.time,m=hardPalletWait.get(p);
          if(!m||m.id!==w.id||m.floor!==p.floor||now-m.checked>.25||length(m,p)>.22){
            hardPalletWait.set(p,{id:w.id,x:p.x,z:p.z,floor:p.floor,at:now,checked:now});continue;
          }
          m.checked=now;if(now-m.at<1.5||now<(m.retryAt??0))continue;m.retryAt=now+.35;
        }
        const detour=dormRoute(game,p,to,w);
        while(detour.length&&detour[0].floor===p.floor&&length(p,detour[0])<.09)detour.shift();
        const at=detour[0];
        if(!at||at.floor!==p.floor||length(p,at)<.025)continue;
        const travel=length(p,at),checks=Math.ceil(travel/.06);
        if(!Array.from({length:checks},(_,i)=>{
          const f=(i+1)/checks,x=p.x+(at.x-p.x)*f,z=p.z+(at.z-p.z)*f;
          if(romanContact){
            const beforeZ=p.z+(at.z-p.z)*i/checks;
            return dormClear(game,x,beforeZ,p.floor,.23)&&dormClear(game,x,z,p.floor,.23);
          }
          return dormClear(game,x,z,p.floor,.25);
        }).every(Boolean))continue;
        entry.path=detour;
        break;
      }
    }
  }
  const step=entry.path[0];
  // During evacuation, a static grid point may lie inside a dynamic low
  // barricade. Only when the current leg is physically blocked and the
  // path has a legal node across its face, walk to a proper vault approach.
  // No hidden opponent data or collision override is involved.
  // A Roman skill wall can also obstruct the only unfinished station
  // before report. In Standard solo-hunter rounds use the same physical
  // blocked-leg and legal vault/detour logic, without waiting for a ghost
  // to remove the still-immune wall. Pallet evacuation rules stay unchanged.
  const preReportRoman=game.dorm.profileId==="standard"&&!game.partner&&Object.keys(game.players??{}).length===4&&!game.dorm.done.includes("report");
  if(p.job&&p.bot&&step?.floor===p.floor&&(game.dorm.done.includes("report")||game.partner&&game.dorm.humanCount>=6||preReportRoman)){
    for(const w of game.romanWalls||[]){
      if(w.floor!==p.floor||preReportRoman&&w.pallet)continue;
      const here=wallProjection(w,p.x,p.z);
      if(!here||Math.abs(here.side)<.05||here.distance>1.35)continue;
      const dynamic={romanWalls:[w]},gap=length(p,step);
      // Compressed grid segments can clip a slanted wall near the actor
      // even when their distant endpoint is a legal cell.
      let blocked=romanWallBlocked(dynamic,step.x,step.z,p.floor,.24);
      if(!blocked&&gap>.05&&(!game.partner||entry.stuck>=6)){
        for(let d=.10;d<=Math.min(1.35,gap)+1e-8;d+=.10){
          const f=d/gap;
          if(romanWallBlocked(dynamic,p.x+(step.x-p.x)*f,p.z+(step.z-p.z)*f,p.floor,.23)){blocked=true;break;}
        }
      }
      if(!blocked)continue;
      if(!(dormSight(game,p,{x:here.x,z:here.z,floor:p.floor})||dormSight(game,p,{x:(w.ax+w.bx)/2,z:(w.az+w.bz)/2,floor:p.floor})))continue;
      // Earlier than evacuation, only the demonstrated large two-hunter
      // squad failure activates the correction after a real blocked walk.
      const prior=blockedLegs.get(p),now=game.team.time;
      if(!game.dorm.done.includes("report")&&!preReportRoman&&entry.stuck<6&&!(prior?.id===w.id&&prior.until>now))continue;
      blockedLegs.set(p,{id:w.id,until:now+3});
      const cross=entry.path.find(q=>q.floor===p.floor&&!romanWallBlocked({romanWalls:[w]},q.x,q.z,p.floor,.24)&&here.side*wallProjection(w,q.x,q.z).side<-.01);
      const detourStep=()=>{
        const detour=dormRoute(game,p,to,w);
        if(!detour.length)return null;
        entry.path=detour;
        while(entry.path.length&&entry.path[0].floor===p.floor&&length(p,entry.path[0])<.09)entry.path.shift();
        return entry.path[0]??null;
      };
      // A same-side destination need not cross the obstacle at all, even
      // if the baked route would cross it and come back. Avoid the blocked
      // edge instead. The map and real object collision are unchanged.
      const sameSide=!game.partner&&to.floor===p.floor&&here.side*wallProjection(w,to.x,to.z).side>0;
      if(!cross||sameSide){const alternate=detourStep();if(alternate)return alternate;if(!cross)continue;}
      const sign=Math.sign(here.side),offset=w.landing??ROMAN_WALL.landing;
      const along=Math.max(.35,Math.min(here.length-.35,here.along));
      const x=w.ax+here.ux*along,z=w.az+here.uz*along;
      const near={x:x+here.nx*sign*offset,z:z+here.nz*sign*offset,floor:p.floor,v2:true};
      const at={x:x-here.nx*sign*offset,z:z-here.nz*sign*offset,floor:p.floor,v2:true};
      if(dormClear(game,near.x,near.z,near.floor)&&dormClear(game,at.x,at.z,at.floor))return length(p,near)>.15?near:at;
      if(!game.partner||entry.stuck>=6){const alternate=detourStep();if(alternate)return alternate;}
    }
  }
  return step??(to.floor===p.floor?to:null);
}

// Shared collision sources for the shadow zones, never visual mesh bounds.
export function dormShadowSources(game,f){
 const plan=dormPlan(game.dorm,f);
 if(!plan)return {fixed:[],dynamic:[]};
 const {solid,doors}=geometry(plan);
 return {fixed:solid.filter(b=>b.kind!=="gate"),
 dynamic:[...solid.filter(b=>b.kind==="gate"&&!openExitGate(game,b)),
 ...(!plan.closed&&!game.dorm.done.includes("fireKey")?fireGates[f]??[]:[]),
 ...(f===1?[{...cartPosition(game.dorm),kind:"cart",id:"moving-cart"}]:[]),
 ...doors.map(d=>({...leaf(game,d),kind:"door",id:d.number}))]};
}
export function dormShadowBounds(game,x,z,f){
 if(!dormPlan(game.dorm,f)||!bounds(x,z,f)||!dormAllowed(game.dorm,{x,z,floor:f}))return false;
 const s=stairAt({x,z});
 return !s||!(s.id==="C"&&!game.dorm.done.includes("fireKey")||(z>s.z-run/2?f===dormLevelsFor(game.dorm).at(-1):f===1));
}
