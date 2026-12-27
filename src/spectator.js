import {B,F1,F2,ROOF,closedDoors} from "./hospital-plan.js";
import { clear, north, south, hospitalPassable } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { height, onStair } from "./stairs.js";

// Slot ids never come from client input for observing. Only living, finite
// human snapshots can be followed; ghosts and eliminated players aren't candidates.
export function livingSlots(game) {
  return Object.keys(game?.players || {}).map(Number).filter(slot => {
    const p = game.players[slot];
    return p && !p.eliminated && p.job && Number.isFinite(p.x) && Number.isFinite(p.z);
  }).sort((a,b)=>a-b);
}
export function selectSpectator(game, current, delta=0) {
  const slots = livingSlots(game);
  if (!slots.length) return null;
  const at = slots.indexOf(current);
  if (at >= 0) return slots[(at+Math.sign(delta)+slots.length)%slots.length];
  return slots.find(slot=>current==null||slot>current) ?? slots[0];
}
export const livingCount = game => Object.values(game?.players || {}).filter(p=>!p.eliminated).length;

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
// Camera occupies the same conservative walkable envelope as an actor,
// plus vertical clearance from floors/ceilings. A swept boom, rather than
// simply testing its endpoint, prevents crossing a thin wall or shutter.
export function spectatorClear(game, at, floor) {
  if(game.dorm){const base=height({...at,floor,v2:true});return at.y>=base+.28&&at.y<=base+3.12&&clear(at.x,at.z,floor,true,true,game);}
  const s=onStair(at);
  if(!s&&!game.hospital){
    if(at.z<north-1.74 || at.z>south+1.74) return false;
    const crossing=at.z<north+2.0 || at.z>south-2.0;
    if(at.x<(crossing?-1.68:-6.87)||at.x>(crossing?15.88:21.07)) return false;
  }
  const levelAt=height({...at,floor});
  return at.y >= levelAt+.30 && at.y <= levelAt+2.68 &&
    clear(at.x,at.z,floor,game.stage!=="search",cctvUnlocked(game),game);
}
// A diagonal can graze a cubicle corner between two 5 cm samples.
// On the hospital floors, test the complete expanded segment and bisect only
// when needed. Keep the usual camera distances and fallback behaviour.
export function hospitalBoom(game,floor,eye,desired,length){
  if(!game.hospital||(floor!==B&&floor!==F1&&floor!==F2&&floor!==ROOF))return null;
  const from={...eye,floor},obstacles=closedDoors(game,floor);
  const steps=Math.floor(length/.05);
  let near=0,far=steps,position=eye;
  while(near<far){
    const sample=far===steps?far:Math.ceil((near+far)/2);
    const t=sample*.05/length;
    const at={x:eye.x+desired.x*t,y:eye.y+desired.y*t,z:eye.z+desired.z*t};
    if(spectatorClear(game,at,floor)&&hospitalPassable(from,at,obstacles,game.hospital)){
      position=at;near=sample;
    }else far=sample-1;
  }
  return {position,distance:near*.05};
}
const RADIUS=2.55, SHOULDER=1.18;
export function orbitCamera(game, target, yaw, pitch, zoom=RADIUS) {
  const base=height(target), aim={x:target.x,y:base+SHOULDER,z:target.z};
  yaw=Number.isFinite(yaw)?yaw:0;
  pitch=clamp(Number.isFinite(pitch)?pitch:-.25,-1.0,.55);
  zoom=clamp(Number.isFinite(zoom)?zoom:RADIUS,1.45,3.3);
  function sweep(angle) {
    const vx=Math.sin(angle)*Math.cos(pitch), vz=Math.cos(angle)*Math.cos(pitch), vy=-Math.sin(pitch);
    if((target.floor===F1||target.floor===F2||target.floor===ROOF)&&game.hospital){
      const reach=hospitalBoom(game,target.floor,aim,{x:vx*zoom,y:vy*zoom,z:vz*zoom},zoom);
      return {...reach,aim,yaw:angle};
    }
    let position={...aim}, distance=0;
    // Retract just before the first blocked point. The movement collision
    // radius (.23 m) already exceeds the camera near-plane diagonal.
    for(let d=.05;d<=zoom+.00001;d+=.05){
      const at={x:aim.x+vx*d,y:aim.y+vy*d,z:aim.z+vz*d};
      if(!spectatorClear(game,at,target.floor))break;
      position=at;distance=d;
    }
    return {position,distance,aim,yaw:angle};
  }
  let best=sweep(yaw);
  if(best.distance>=.70)return best;
  // In a tight corner or stair lane, slide toward the nearest clear side
  // instead of moving through the wall or inside the followed character.
  for(let i=1;i<=12;i++){
    for(const side of [-1,1]){
      const lens=sweep(yaw+side*i*Math.PI/12);
      if(lens.distance>=.70)return lens;
      if(lens.distance>best.distance)best=lens;
    }
  }
  return best;
}
