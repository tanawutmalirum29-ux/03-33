// Host-only initial spawn selection for the two current maps. Never sample
// arbitrary coordinates; use verified circulation pads or authored room
// spawns, and check the live collision layer (including photo tripods).
import {levels as dormLevels,stairAt} from "./dorm-plan.js";
import {dormClear} from "./dorm-path.js";
import {dormScope,shortDorm,isCompact} from "./map-scope.js";
import {sight} from "./floor.js";
import {hospitalPlan,hospitalLevelsFor,hospitalClear,hospitalStairAt} from "./hospital-plan.js";
import {cameraControl} from "./osman-world.js";
import {height} from "./stairs.js";
import {hunters} from "./hunters.js";
import {inShadowZone,findShadowEntry} from "./shadow-zone.js";

export const ROUND_HUNTER_GAP=12;
const TEAM_GAP=1.2,HUNTER_GAP=8;
const dormPads=[[-8,-9.8],[8,-9.8],[-8,9.8],[8,9.8],[-19,0],[19,0],
 [-18,10],[18,10],[-18,-14],[18,-14],[-2,-9.5],[2,-9.5],[-2,9.5],[2,9.5],
 [-9,-4],[-9,4],[9,-4],[9,4],[0,14],[-3,14],[3,14]];
export const spawnDistance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z,height(a)-height(b));
const point=p=>({x:p.x,z:p.z,floor:p.floor,...(p.v2?{v2:true}:{})});
export const roundSpawnClear=(game,p)=>[p.x,p.z,p.floor].every(Number.isFinite)&&
 (game.dorm?dormLevels.includes(p.floor)&&!stairAt(p)&&dormClear(game,p.x,p.z,p.floor):
  !!hospitalPlan(game.hospital,p.floor)&&!hospitalStairAt(p)&&hospitalClear(p.x,p.z,p.floor,game));
export function roundSpawnPads(game){
 const positions=game.dorm?dormScope(game.dorm).floors.flatMap(floor=>dormPads.map(([x,z])=>({x,z,floor,v2:true}))):
  hospitalLevelsFor(game.hospital).flatMap(f=>hospitalPlan(game.hospital,f).rooms.map(r=>point(r.spawn)));
 return positions.filter(p=>roundSpawnClear(game,p));
}
// Vesper can activate immediately at round start. Ordinary room-centre
// pads often sit farther than the intended 1.5 m wall-entry range; use
// actual authored entry/warp/station pads, never a hidden player's position.
// Preserve the same collision validation, 12 m survivor separation and
// random assignment. Osman's authored tripod spawn remains independent.
export function shadowReadySpawnPads(game,pads=roundSpawnPads(game)){
 const authored=game.hospital?hospitalLevelsFor(game.hospital).flatMap(f=>
  hospitalPlan(game.hospital,f).rooms.flatMap(r=>[r.entry,r.warp,r.station,...(r.links||[])]).filter(Boolean).map(point)):pads;
 const unique=new Map([...pads,...authored].map(p=>[[p.floor,p.x,p.z].join(":"),p]));
 return [...unique.values()].filter(p=>roundSpawnClear(game,p)&&(inShadowZone(game,p)||!!findShadowEntry(game,p)));
}
const draw=(list,rand)=>list[Math.max(0,Math.min(list.length-1,Math.floor(rand()*list.length)))];
// Practice can put a large roster on a small layout. When two hunters
// would cover too many pads, move a patrol start before placing anyone.
// Reserve distinct pads up front so a random first pick cannot strand
// the last teammate. Keep Osman's control pad and the 12 m minimum.
function reserveStarts(game,pads,ordered,sources,count){
 const safe=[];
 function pick(index,positions){
  if(index===ordered.length){
   safe.length=0;
   for(const p of pads){
    if(positions.every(q=>spawnDistance(p,q)>=ROUND_HUNTER_GAP&&!sight(p,q,game))&&
       safe.every(q=>spawnDistance(p,q)>=TEAM_GAP))safe.push(p);
    if(safe.length>=count)return true;
   }
   return false;
  }
  const hunter=ordered[index];
  for(const p of [point(hunter),...sources[index]]){
   if(!positions.every(q=>spawnDistance(p,q)>=HUNTER_GAP))continue;
   if(!pick(index+1,[...positions,p]))continue;
   Object.assign(hunter,point(p),{yaw:p.yaw??hunter.yaw});
   return true;
  }
  return false;
 }
 if(!pick(0,[]))throw Error("ไม่มีจุดเกิดผู้รอดชีวิตที่ปลอดภัย");
 return safe;
}
export function assignRoundSpawns(game,rand=Math.random,forceReady=false){
 const pads=roundSpawnPads(game),hunterPositions=[],survivorPositions=[],sources=[];
 // A photo hunter owns a random ready-to-operate camera pad: at 10s it
 // may take its first picture without having to search for a tripod.
 const ordered=[...hunters(game)].sort((a,b)=>Number(b.type==="osman")-Number(a.type==="osman"));
 for(const hunter of ordered){
  const source=hunter.type==="osman"?(game.photoCameras||[]).map(c=>({...cameraControl(c),yaw:c.yaw})):
   forceReady&&hunter.type==="shadow"?shadowReadySpawnPads(game,pads):pads;
  const available=source===pads?pads:source.filter(p=>roundSpawnClear(game,p));
  sources.push(available);
  const choices=available.filter(p=>hunterPositions.every(q=>spawnDistance(p,q)>=HUNTER_GAP));
  const at=draw(choices,rand);
  if(!at)throw Error("ไม่มีจุดเกิดผู้ล่าที่ปลอดภัย");
  Object.assign(hunter,point(at),{yaw:at.yaw??rand()*Math.PI*2});hunterPositions.push(hunter);
 }
 const survivors=Object.values(game.players),scoped=game.hospital?.profileId||shortDorm(game.dorm);
 let pool=pads.filter(p=>hunterPositions.every(q=>spawnDistance(p,q)>=ROUND_HUNTER_GAP&&(!scoped||!sight(p,q,game))));
 if(scoped&&survivors.length&&(pool.length<survivors.length||
    pool.some((p,i)=>pool.slice(i+1).some(q=>spawnDistance(p,q)<TEAM_GAP))))
  pool=reserveStarts(game,pads,ordered,sources,survivors.length);
 for(const survivor of survivors){
  const choices=pool.filter(p=>survivorPositions.every(q=>spawnDistance(p,q)>=TEAM_GAP));
  // Give small teams room to spread before the first chase. Keep the
  // ordinary 12 m minimum if two hunters cover the preferred pads.
  const distant=isCompact(game.hospital)||shortDorm(game.dorm)?
   choices.filter(p=>hunterPositions.every(q=>spawnDistance(p,q)>=(game.dorm?19:26))):[];
  const at=draw(distant.length?distant:choices,rand);
  if(!at)throw Error("ไม่มีจุดเกิดผู้รอดชีวิตที่ปลอดภัย");
  Object.assign(survivor,point(at),{yaw:rand()*Math.PI*2});survivorPositions.push(survivor);
 }
 // Keep the ordinary random spawns and survivor allocation first. Move
 // only Vesper from its original pad to the nearest legal authored
 // shadow-ready point. Preserve the original team separation and scoped
 // line-of-sight constraints. No extra RNG and no change to other starts
 // unless there is genuinely no safe ready point in this arrangement.
 if(!forceReady)for(const hunter of ordered.filter(h=>h.type==="shadow")){
  const ready=shadowReadySpawnPads(game,pads).filter(q=>survivors.every(p=>spawnDistance(q,p)>=ROUND_HUNTER_GAP&&(!scoped||!sight(p,q,game)))&&
   ordered.every(other=>other===hunter||spawnDistance(q,other)>=HUNTER_GAP));
  const cost=q=>spawnDistance(hunter,q)+(q.floor!==hunter.floor?1000:0);
  const at=ready.reduce((best,q)=>!best||cost(q)<cost(best)?q:best,null);
  if(!at)return assignRoundSpawns(game,rand,true);
  Object.assign(hunter,point(at));
 }
}
