// Host-authoritative, deterministic collision-derived shadow cells.
// Cells are aligned in world space (not light/render quality), and a cell
// is accepted only when its full corners and centre lie on walkable floor.
// Coarse spatial buckets hold authored fixed shapes once per map/floor;
// only dynamic geometry is rebuilt when its collision state changes.
import {dormShadowSources,dormShadowBounds} from "./dorm-path.js";
import {hospitalPlans,closedDoors,hospitalStairClear,insideHospital,hospitalStairStep,hospitalLiftDoorBlocks} from "./hospital-plan.js";
import {clear,legacyShadowSources,locationLabel} from "./floor.js";
import {updateFloor,height} from "./stairs.js";
import {cctvUnlocked} from "./power.js";
import {shadowStairArea,shadowOnTreads} from "./shadow-stairs.js";
// The usable wall-side band is exactly .30m; physical body clearance is separate.
// Stair treads retain their continuous routes across logical floors.
export const SHADOW_WIDTH=.30,SHADOW_CELL=.10,SHADOW_RADIUS=.23,SHADOW_DASH_DISTANCE=1.8,SHADOW_ENTRY_DISTANCE=1.5,SHADOW_LANDING_TOLERANCE=.15,SHADOW_STEP=.03;
const BUCKET=3,EPS=1e-7,outer=SHADOW_RADIUS+SHADOW_WIDTH;
const fixed=new Map(),cache=new WeakMap();
const finite=(...v)=>v.every(Number.isFinite);
const mapOf=g=>g.hospital?"hospital":g.dorm?"dorm":"legacy";
const cellKey=(x,z)=>x+","+z;
const cellAt=p=>({i:Math.floor(p.x/SHADOW_CELL),j:Math.floor(p.z/SHADOW_CELL)});
const center=(i,j,floor,v2)=>({x:(i+.5)*SHADOW_CELL,z:(j+.5)*SHADOW_CELL,floor,...(v2?{v2:true}:{})});
function shape(raw,i,kind,floor,dynamic){
 const rotation=!dynamic&&Number.isFinite(raw.cos)?Math.atan2(raw.sin||0,raw.cos):0;
 // Hospital collision uses width and .15 half-depth for rotated barriers.
 const w=raw.w,d=!dynamic&&Number.isFinite(raw.cos)? .30:raw.d;
 return {...raw,w,d,floor,kind:raw.kind||kind||"wall",authoredId:raw.id??raw.number??null,id:(dynamic?"dynamic:":"fixed:")+floor+":"+(raw.kind||kind)+":"+(raw.id??raw.number??i)+":"+i,cos:Math.cos(rotation),sin:Math.sin(rotation),rotation};
}
function extent(b,margin=outer){
 return {x:(Math.abs(b.cos)*b.w+Math.abs(b.sin)*b.d)/2+margin,z:(Math.abs(b.sin)*b.w+Math.abs(b.cos)*b.d)/2+margin};
}
function index(shapes){
 const buckets=new Map();
 for(const s of shapes){
  if(!finite(s.x,s.z,s.w,s.d)||s.w<=0||s.d<=0)continue;
  const e=extent(s);
  for(let i=Math.floor((s.x-e.x)/BUCKET);i<=Math.floor((s.x+e.x)/BUCKET);i++)
   for(let j=Math.floor((s.z-e.z)/BUCKET);j<=Math.floor((s.z+e.z)/BUCKET);j++){
    const k=cellKey(i,j);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(s);
   }
 }
 return {shapes,buckets};
}
function sources(g,f){
 if(g.hospital)return {fixed:hospitalPlans[f]?.solid??[],dynamic:closedDoors(g,f)};
 if(g.dorm)return dormShadowSources(g,f);
 return legacyShadowSources(g,f);
}
function dynamicKey(g,f){
 const h=g.hospital;
 if(h)return JSON.stringify([f,h.closed,h.cars,h.liftOpen,h.liftTrips,Object.values(h.exitOpenings??{}).map(x=>[x.elapsed,x.open])]);
 if(g.dorm)return JSON.stringify([f,!!g.roomDoor?.closed,Object.entries(g.roomDoors??{}).map(([id,q])=>[id,!!q.closed]),g.dorm.cartZ,g.dorm.done,Object.values(g.exitOpenings??{}).map(x=>x.open)]);
 return JSON.stringify([f,!!g.roomDoor?.closed,Object.entries(g.roomDoors??{}).map(([id,q])=>[id,!!q.closed]),g.installed,g.stage]);
}
export function shadowIndex(g,floor){
 const kind=mapOf(g),key=kind+":"+floor;
 let maps=cache.get(g);if(!maps){maps=new Map();cache.set(g,maps);}
 const signature=dynamicKey(g,floor),old=maps.get(floor);
 if(old?.signature===signature)return old;
 const list=sources(g,floor);
 if(!fixed.has(key))fixed.set(key,index(list.fixed.map((b,i)=>shape(b,i,"wall",floor,false))));
 const staticIndex=fixed.get(key);
 const current={signature,kind,floor,static:staticIndex,dynamic:index(list.dynamic.map((b,i)=>shape(b,i,"device",floor,true))),cells:new Map()};
 maps.set(floor,current);return current;
}
export const shadowRevision=(g,floor)=>shadowIndex(g,floor).signature;
function nearby(index,p){
 const key=cellKey(Math.floor(p.x/BUCKET),Math.floor(p.z/BUCKET));
 return [...(index.static.buckets.get(key)??[]),...(index.dynamic.buckets.get(key)??[])];
}
function local(b,p){
 const dx=p.x-b.x,dz=p.z-b.z;
 return {x:dx*b.cos+dz*b.sin,z:dz*b.cos-dx*b.sin};
}
function separation(b,p,r=SHADOW_RADIUS){
 const q=local(b,p),x=Math.abs(q.x)-b.w/2-r,z=Math.abs(q.z)-b.d/2-r;
 if(x<0&&z<0)return Math.max(x,z);
 return Math.hypot(Math.max(x,0),Math.max(z,0));
}
function legal(g,p,idx){
 const b=nearby(idx,p);
 if(g.hospital){
  const stair=hospitalStairClear(p.x,p.z,p.floor);
  if(stair!=null)return stair;
  return insideHospital(p)&&!b.some(s=>separation(s,p)<EPS);
 }
 if(g.dorm)return dormShadowBounds(g,p.x,p.z,p.floor)&&!b.some(s=>separation(s,p)<EPS);
 return clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g);
}
function classify(g,idx,i,j){
 const k=cellKey(i,j),old=idx.cells.get(k);if(old)return old;
 const c=center(i,j,idx.floor,idx.kind==="dorm"),b=nearby(idx,c);
 const near=b.filter(s=>{const d=separation(s,c);return d>=-EPS&&d<=SHADOW_WIDTH+EPS;});
 const stair=shadowStairArea(g,c);
 const half=SHADOW_CELL/2;
 // The cell is the actual rule, not an approximate overlay. Require
 // corner clearance so crossing within one displayed cell cannot clip.
 const corners=[-1,1].flatMap(x=>[-1,1].map(z=>({...c,x:c.x+x*half,z:c.z+z*half})));
 const cornerInBand=p=>shadowStairArea(g,p)||nearby(idx,p).some(s=>{const d=separation(s,p);return d>=-EPS&&d<=SHADOW_WIDTH+EPS;});
 const realClear=p=>legal(g,p,idx)&&clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g);
 const status=!near.length&&!stair?"outside":!realClear(c)||!corners.every(realClear)?"blocked":!corners.every(cornerInBand)?"edge":"valid";
 const bandDistance=stair?SHADOW_WIDTH/2:near.length?Math.min(...near.map(s=>separation(s,c))):SHADOW_WIDTH/2;
 const result={...c,i,j,status,bandDistance,ids:near.map(s=>s.id)};
 if(status!=="outside")idx.cells.set(k,result);
 return result;
}
export function shadowCell(g,p){
 if(!p||!finite(p.x,p.z,p.floor)||!(g.hospital?[10,11,12,13]:g.dorm?[1,2,3,4]:[2,3]).includes(p.floor))return null;
 const idx=shadowIndex(g,p.floor),{i,j}=cellAt(p);return classify(g,idx,i,j);
}
export function inShadowZone(g,p){
 if(!p||!finite(p.x,p.z,p.floor))return false;
 if(shadowStairArea(g,p))return clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g);
 const c=shadowCell(g,p);
 return c?.status==="valid"&&clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g);
}
// Surface normal of the nearest shadow-producing collider, used solely
// for walk guidance on the host. It never changes a dash trajectory.
export function shadowBoundaryNormal(g,p){
 const idx=shadowIndex(g,p.floor);let nearest=null,best=Infinity;
 for(const b of nearby(idx,p)){
  const d=separation(b,p);
  if(d>=-EPS&&d<=SHADOW_WIDTH+SHADOW_CELL&&d<best){best=d;nearest=b;}
 }
 if(!nearest)return null;
 const b=nearest,q=local(b,p),x=Math.max(0,Math.abs(q.x)-b.w/2-SHADOW_RADIUS),z=Math.max(0,Math.abs(q.z)-b.d/2-SHADOW_RADIUS);
 let nx=(Math.sign(q.x)||1)*x,nz=(Math.sign(q.z)||1)*z;
 if(Math.hypot(nx,nz)<EPS){
  if(Math.abs(q.x)-b.w/2>=Math.abs(q.z)-b.d/2)nx=Math.sign(q.x)||1;
  else nz=Math.sign(q.z)||1;
 }
 const n=Math.hypot(nx,nz);
 return {x:(nx*b.cos-nz*b.sin)/n,z:(nx*b.sin+nz*b.cos)/n};
}
// Rendering of nearby tiles uses the same classification. Dynamic geometry
// invalidates only chunks it can affect, not the entire floor every frame.
export const SHADOW_CHUNK_CELLS=10;
export function shadowChunkRevision(idx,cx,cz,g){
 const size=SHADOW_CHUNK_CELLS*SHADOW_CELL,minX=cx*size,minZ=cz*size,near=new Map();
 // Use the actual local dynamic spatial buckets; a moving cart elsewhere
 // does not force every visible chunk to scan the full floor's devices.
 for(let i=Math.floor((minX-SHADOW_CELL)/BUCKET);i<=Math.floor((minX+size+SHADOW_CELL)/BUCKET);i++)
  for(let j=Math.floor((minZ-SHADOW_CELL)/BUCKET);j<=Math.floor((minZ+size+SHADOW_CELL)/BUCKET);j++)
   for(const b of idx.dynamic.buckets.get(cellKey(i,j))??[])near.set(b.id,b);
 const local=[...near.values()].filter(b=>{
  const e=extent(b,outer+SHADOW_CELL);
  return b.x+e.x>=minX&&b.x-e.x<=minX+size&&b.z+e.z>=minZ&&b.z-e.z<=minZ+size;
 }).sort((a,b)=>a.id.localeCompare(b.id)).map(b=>[b.id,b.x,b.z,b.w,b.d,b.rotation]);
 return JSON.stringify([g?.dorm?.done?.includes("fireKey")??null,!g?.hospital&&!g?.dorm?g?.stage:null,local]);
}
export function shadowChunkCells(g,idx,cx,cz,blocked=false){
 const out=[],size=SHADOW_CHUNK_CELLS;
 for(let i=cx*size;i<(cx+1)*size;i++)for(let j=cz*size;j<(cz+1)*size;j++){
  const c=classify(g,idx,i,j);
  if(c.status==="valid"||blocked&&c.status==="blocked")out.push(c);
 }
 return out;
}
// The visual shadow begins at the physical wall, not at the playable
// centre of a body with a .23m radius. The small wall-contact apron is
// decorative only; no collision or dash rule is overridden.
export function shadowRenderChunkCells(g,idx,cx,cz){
 const out=[],size=SHADOW_CHUNK_CELLS;
 for(let i=cx*size;i<(cx+1)*size;i++)for(let j=cz*size;j<(cz+1)*size;j++){
  const c=center(i,j,idx.floor,idx.kind==="dorm");
  if(shadowOnTreads(g,c))continue; // rendered separately on actual tread tops
  const trueCell=classify(g,idx,i,j);
  const sources=nearby(idx,c),dist=sources.length?Math.min(...sources.map(b=>separation(b,c,0))):Infinity;
  const floorOk=g.dorm?dormShadowBounds(g,c.x,c.z,c.floor):g.hospital?insideHospital(c):true;
  if(!floorOk)continue;
  const onLanding=shadowStairArea(g,c)&&!shadowOnTreads(g,c);
  const apron=dist>=-SHADOW_CELL/2-EPS&&dist<=outer+EPS;
  if(trueCell.status==="valid"||apron||onLanding)out.push({...c,status:trueCell.status==="valid"?"valid":"apron",bandDistance:onLanding?.45:Math.max(0,Math.min(outer,dist)),playable:trueCell.status==="valid"});
 }
 return out;
}
// Native floor transition plus exact current collision. The dash and preview
// use the same substep path, so collision cannot be skipped at frame edges.
export function shadowStep(g,from,x,z){
 const q=g.hospital?hospitalStairStep(from,x,z):{x,z,floor:from.floor,...(g.dorm?{v2:true}:{})};
 if(!g.hospital)updateFloor(q,from.z);
 if(g.hospital&&hospitalLiftDoorBlocks(g,from,q))return null;
 return clear(q.x,q.z,q.floor,g.stage!=="search",cctvUnlocked(g),g)?q:null;
}
// A glancing contact can follow the actual obstacle face without auto-aim,
// but a head-on impact stops the rush at the last collision-safe point.
// Only a legal shadow landing keeps the form; no phasing through walls/closed doors.
export function shadowRushStep(g,from,yaw,n,entry=false){
 const ux=Math.sin(yaw),uz=Math.cos(yaw),x=from.x+ux*n,z=from.z+uz*n;
 const direct=shadowStep(g,from,x,z);
 if(direct&&(!entry||direct.floor===from.floor))return {next:direct,slid:false};
 const blocked={x,z,floor:from.floor};
 if(entry||!inShadowZone(g,from))return {blocked};
 const idx=shadowIndex(g,from.floor);
 let best=null,progress=0;
 for(const b of nearby(idx,blocked)){
  if(separation(b,blocked)>=EPS)continue;
  const q=local(b,blocked),prev=local(b,from);
  // Face that the attempted point grazed, expressed in world axes.
  let nx=0,nz=0;
  if(Math.abs(q.x)-b.w/2>=Math.abs(q.z)-b.d/2)nx=Math.sign(prev.x)||Math.sign(q.x)||1;
  else nz=Math.sign(prev.z)||Math.sign(q.z)||1;
  const ax=nx*b.cos-nz*b.sin,az=nx*b.sin+nz*b.cos,inward=-(ux*ax+uz*az);
  if(inward<=EPS||inward>.65)continue;
  const dx=(ux+inward*ax)*n,dz=(uz+inward*az)*n,advance=dx*ux+dz*uz;
  if(advance<=progress+EPS)continue;
  const next=shadowStep(g,from,from.x+dx,from.z+dz);
  if(next&&next.floor===from.floor&&inShadowZone(g,next)){best=next;progress=advance;}
 }
 return best?{next:best,slid:true}:{blocked};
}
// A conservative .10m grid cell may straddle a real jamb even though the
// physical point is legal. If the last valid point is within 0.15m along
// the already traversed path, settle there instead of failing by centimetres.
// The complete return tail is checked again against current collision.
export function settleShadowLanding(g,path){
 if(!path?.length)return null;
 const end=path.at(-1);if(inShadowZone(g,end))return {end,path,trimmed:0};
 let back=0,from=end;
 for(let i=path.length-2;i>=0;i--){
  const q=path[i];if(q.floor!==end.floor)break;
  back+=Math.hypot(q.x-from.x,q.z-from.z);if(back>SHADOW_LANDING_TOLERANCE+EPS)break;
  const step=shadowStep(g,from,q.x,q.z);if(!step||step.floor!==q.floor)break;
  if(inShadowZone(g,q))return {end:q,path:path.slice(0,i+1),trimmed:back};
  from=q;
 }
 return null;
}
function traceShadowPath(g,from,yaw,distance=SHADOW_DASH_DISTANCE,entry=false){
 if(!finite(from?.x,from?.z,from?.floor,yaw))return {success:false,reason:"invalid",path:[]};
 const start={x:from.x,z:from.z,floor:from.floor,...(g.dorm?{v2:true}:{})},path=[start];
 let p=start,left=Math.max(0,Math.min(entry?SHADOW_ENTRY_DISTANCE:SHADOW_DASH_DISTANCE,distance)),blocked=null,slid=false,traveled=0;
 while(left>EPS){
  const n=Math.min(left,SHADOW_STEP),result=shadowRushStep(g,p,yaw,n,entry);
  if(!result.next){blocked=result.blocked;break;}
  traveled+=Math.hypot(result.next.x-p.x,result.next.z-p.z);
  p=result.next;path.push(p);left-=n;slid||=result.slid;
 }
 return {start,end:p,blocked,path,slid,distance:traveled};
}
export function inspectShadowDash(g,from,yaw,distance=SHADOW_DASH_DISTANCE){
 const trace=traceShadowPath(g,from,yaw,distance);
 if(!trace.start)return trace;
 const startsInside=inShadowZone(g,trace.start);
 // 1.8m is a maximum, not a required distance. A collision may stop us
 // earlier, but the host and preview must both accept a legal final shadow.
 const landing=startsInside?settleShadowLanding(g,trace.path):null;
 const success=!!landing;
 return {...trace,...(landing?{end:landing.end,path:landing.path,trimmed:landing.trimmed,distance:trace.distance-landing.trimmed}:{}),success,reason:!startsInside?"outside-start":success?"ok":trace.blocked?"collision":"outside-zone"};
}
// Entry is the one deliberate automatic targeting action. Subsequent dashes
// remain free aim. Select the nearest reachable actual wall by distance to
// its physical edge, not camera, mesh lighting or a client-supplied point.
const ENTRY_WALLS=new Set(["wall","outer","bathroom","rail","banister","liftWall","liftFrame"]);
export function findShadowEntry(g,p){
 if(!p||!finite(p.x,p.z,p.floor)||!clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g))return null;
 const idx=shadowIndex(g,p.floor),wallSet=new Map(),r=SHADOW_ENTRY_DISTANCE;
 for(let i=Math.floor((p.x-r)/BUCKET);i<=Math.floor((p.x+r)/BUCKET);i++)
  for(let j=Math.floor((p.z-r)/BUCKET);j<=Math.floor((p.z+r)/BUCKET);j++){
   const k=cellKey(i,j);
   for(const b of [...(idx.static.buckets.get(k)??[]),...(idx.dynamic.buckets.get(k)??[])]){
    if(ENTRY_WALLS.has(b.kind)&&separation(b,p,0)<=r+EPS)wallSet.set(b.id,b);
   }
  }
 const walls=[...wallSet.values()].sort((a,b)=>separation(a,p,0)-separation(b,p,0)||a.id.localeCompare(b.id));
 for(const b of walls){
  const e=extent(b),candidates=[];
  for(let i=Math.floor(Math.max(b.x-e.x,p.x-r)/SHADOW_CELL);i<=Math.floor(Math.min(b.x+e.x,p.x+r)/SHADOW_CELL);i++)
   for(let j=Math.floor(Math.max(b.z-e.z,p.z-r)/SHADOW_CELL);j<=Math.floor(Math.min(b.z+e.z,p.z+r)/SHADOW_CELL);j++){
    const c=center(i,j,p.floor,idx.kind==="dorm"),dist=Math.hypot(c.x-p.x,c.z-p.z),sep=separation(b,c);
    if(dist>r+EPS||dist<EPS||sep<-EPS||sep>SHADOW_WIDTH+EPS)continue;
    candidates.push({c,dist,score:dist+2*Math.abs(sep-SHADOW_WIDTH/2)});
   }
  // Prefer the middle of the legal strip, so the player has room to
  // move instead of landing one pixel from an unintended exit.
  candidates.sort((a,b)=>a.score-b.score||a.dist-b.dist||a.c.i-b.c.i||a.c.j-b.c.j);
  for(const {c,dist} of candidates){
   if(!inShadowZone(g,c))continue;
   const yaw=Math.atan2(c.x-p.x,c.z-p.z),trace=traceShadowPath(g,p,yaw,dist,true);
   if(!trace.blocked&&trace.end.floor===p.floor&&inShadowZone(g,trace.end))
    return {yaw,distance:dist,start:trace.start,end:trace.end,wallId:b.id,wallDistance:separation(b,p,0)};
  }
 }
 return null;
}
export function shadowSources(g,floor){const i=shadowIndex(g,floor);return [...i.static.shapes,...i.dynamic.shapes];}
// Local gameplay overlay scans a bounded viewport. Debug full-floor mode
// enumerates collider edge bands, not the entire rectangular map grid.
export function* shadowCellStream(g,p,{all=false,radius=10,blocked=false,priority=false}={}){
 const idx=shadowIndex(g,p.floor),seen=new Set();
 const shapes=shadowSources(g,p.floor);
 if(priority&&!all)shapes.sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
 let checked=0;
 for(const b of shapes){
  const e=extent(b),half=SHADOW_CELL/2;
  for(let i=Math.floor(Math.max(b.x-e.x,all?-Infinity:p.x-radius)/SHADOW_CELL);i<=Math.floor(Math.min(b.x+e.x,all?Infinity:p.x+radius)/SHADOW_CELL);i++)
   for(let j=Math.floor(Math.max(b.z-e.z,all?-Infinity:p.z-radius)/SHADOW_CELL);j<=Math.floor(Math.min(b.z+e.z,all?Infinity:p.z+radius)/SHADOW_CELL);j++){
    // Even a large blocked fixture yields frequently. Rendering can spend
    // a bounded time slice, while host physics always uses exact clearance.
    if(++checked%64===0)yield null;
    const c=center(i,j,p.floor,idx.kind==="dorm"),d=separation(b,c);
    if(d<-half||d>SHADOW_WIDTH+half)continue;
    const k=cellKey(i,j);if(seen.has(k))continue;seen.add(k);
    const q=classify(g,idx,i,j);
    if(q.status==="valid"||blocked&&q.status==="blocked")yield q;
   }
 }
}
export function shadowCells(g,p,options){return [...shadowCellStream(g,p,options)].filter(Boolean);}
// Expected edges are sampled directly from original independent collider
// shapes, not from existing cached cells. Reports include missing/blocked.
export function auditShadow(g,floor){
 const idx=shadowIndex(g,floor),objects=[],marks=[];
 for(const b of shadowSources(g,floor)){
  let valid=0,blocked=0,missing=0;
  for(const axis of ["x","z"])for(const side of [-1,1]){
   const length=axis==="x"?b.d:b.w,n=Math.max(1,Math.ceil(length/.5));
   for(let i=0;i<=n;i++){
    const a=-length/2+i/n*length,offset=(axis==="x"?b.w:b.d)/2+SHADOW_RADIUS+SHADOW_WIDTH/2;
    const lx=axis==="x"?side*offset:a,lz=axis==="z"?side*offset:a;
    const p={x:b.x+lx*b.cos-lz*b.sin,z:b.z+lx*b.sin+lz*b.cos,floor,...(g.dorm?{v2:true}:{})};
    const actual=shadowCell(g,p);
    const status=!legal(g,p,idx)||!clear(p.x,p.z,p.floor,g.stage!=="search",cctvUnlocked(g),g)||actual?.status==="blocked"?"blocked":actual?.status==="valid"?"valid":actual?.status==="edge"?"clipped":"missing";
    if(status==="valid")valid++;else if(status==="blocked"||status==="clipped")blocked++;else missing++;
    marks.push({...p,id:b.id,status});
   }
  }
  objects.push({id:b.id,authoredId:b.authoredId,name:b.name||b.kind,kind:b.kind,map:idx.kind,floor,room:locationLabel({...b,v2:g.dorm?true:undefined}),x:b.x,y:height({...b,v2:g.dorm?true:undefined}),z:b.z,w:b.w,d:b.d,rotation:b.rotation,collision:true,valid,blocked,missing});
 }
 return {objects,marks,counts:{objects:objects.length,withShadow:objects.filter(x=>x.valid).length,missing:objects.filter(x=>x.missing).length,blocked:objects.filter(x=>x.blocked).length}};
}
export function inspectShadowObject(g,p,yaw){
 const all=shadowSources(g,p.floor),dx=Math.sin(yaw),dz=Math.cos(yaw);
 let best=null,score=Infinity;
 for(const b of all){
  const x=b.x-p.x,z=b.z-p.z,forward=x*dx+z*dz,lateral=Math.abs(x*dz-z*dx);
  if(forward<0||forward>4||lateral>Math.max(b.w,b.d)/2+.35)continue;
  if(forward+lateral*.5<score){score=forward+lateral*.5;best=b;}
 }
 if(!best)return null;
 const o=auditShadow(g,p.floor).objects.find(o=>o.id===best.id);
 return o?{...o,status:o.missing?"missing":o.valid?"valid":"blocked",reason:o.missing?"expected walkable edge missing":o.valid?"valid collision-derived edge":"all sampled edges blocked or clipped"}:null;
}
