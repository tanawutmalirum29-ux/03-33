// Host-only initial spawn selection for the two current maps. Never sample
// arbitrary coordinates; use verified circulation pads or authored room
// spawns, and check the live collision layer (including photo tripods).
import {levels as dormLevels,stairAt} from "./dorm-plan.js";
import {dormClear} from "./dorm-path.js";
import {isCompact} from "./map-scope.js";
import {sight} from "./floor.js";
import {hospitalPlan,hospitalLevelsFor,hospitalClear,hospitalStairAt} from "./hospital-plan.js";
import {cameraControl} from "./osman-world.js";
import {height} from "./stairs.js";
import {hunters} from "./hunters.js";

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
 const positions=game.dorm?dormLevels.flatMap(floor=>dormPads.map(([x,z])=>({x,z,floor,v2:true}))):
  hospitalLevelsFor(game.hospital).flatMap(f=>hospitalPlan(game.hospital,f).rooms.map(r=>point(r.spawn)));
 return positions.filter(p=>roundSpawnClear(game,p));
}
const draw=(list,rand)=>list[Math.max(0,Math.min(list.length-1,Math.floor(rand()*list.length)))];
export function assignRoundSpawns(game,rand=Math.random){
 const pads=roundSpawnPads(game),hunterPositions=[],survivorPositions=[];
 // A photo hunter owns a random ready-to-operate camera pad: at 10s it
 // may take its first picture without having to search for a tripod.
 const ordered=[...hunters(game)].sort((a,b)=>Number(b.type==="osman")-Number(a.type==="osman"));
 for(const hunter of ordered){
  const source=hunter.type==="osman"?(game.photoCameras||[]).map(c=>({...cameraControl(c),yaw:c.yaw})):pads;
  const choices=source.filter(p=>roundSpawnClear(game,p)&&hunterPositions.every(q=>spawnDistance(p,q)>=HUNTER_GAP));
  const at=draw(choices,rand);
  if(!at)throw Error("ไม่มีจุดเกิดผู้ล่าที่ปลอดภัย");
  Object.assign(hunter,point(at),{yaw:at.yaw??rand()*Math.PI*2});hunterPositions.push(hunter);
 }
 for(const survivor of Object.values(game.players)){
  const choices=pads.filter(p=>hunterPositions.every(q=>spawnDistance(p,q)>=ROUND_HUNTER_GAP&&(!isCompact(game.hospital)||!sight(p,q,game)))&&survivorPositions.every(q=>spawnDistance(p,q)>=TEAM_GAP));
  const at=draw(choices,rand);
  if(!at)throw Error("ไม่มีจุดเกิดผู้รอดชีวิตที่ปลอดภัย");
  Object.assign(survivor,point(at),{yaw:rand()*Math.PI*2});survivorPositions.push(survivor);
 }
}
