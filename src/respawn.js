import { doorClosed } from "./room-door.js";
import { clear, distance, roomsOn, walkingDistance } from "./floor.js";
import { CCTV_ROOM, cctvUnlocked } from "./power.js";

// Randomise room rather than tile so larger rooms do not get more weight.
// All points are in the ordinary room aisle (away from the desk and bed).
const layouts = new Map();
function accessibleRooms(powered,cctvOpen) {
  const key=Number(powered)*2+Number(cctvOpen);
  if(layouts.has(key))return layouts.get(key);
  const rooms = [2,3].flatMap(floor => roomsOn(floor)
    .filter(room => cctvOpen || room.number !== CCTV_ROOM)
    .map(room => ({
      points: [0,-1.7,1.1,-1.15].flatMap(dz => [4,3.8,4.2].map(dx => ({
        x:room.wing + room.side * dx,z:room.z + dz,floor,
      }))).filter(p => clear(p.x,p.z,floor,powered,cctvOpen) &&
        Number.isFinite(walkingDistance({x:room.wing,z:room.z},p))),
      room,
    })));
  layouts.set(key,rooms);
  return rooms;
}
export function respawnPoint(game, player, random = Math.random) {
  const powered = game.stage !== "search", cctvOpen = cctvUnlocked(game);
  const ghost = game.ghost;
  const resetGhost = { x:0,z:-18.5,floor:ghost.floor };
  const teammates = Object.values(game.players).filter(p => p !== player && !p.eliminated);
  const rooms=accessibleRooms(powered,cctvOpen).filter(({room})=>!doorClosed(game,room.number));
  // Prefer a different room distant from the old and reset ghost, never
  // standing on an ally. Relax only these preferences, NEVER map validity.
  for (const [ghostGap,teamGap,deathGap] of [[7,1.2,4],[4,.8,3],[2,.6,2],[0,.35,0],[0,0,0]]) {
    const candidates = rooms.map(({points}) => points.filter(p =>
      distance(p,ghost)>=ghostGap && distance(p,resetGhost)>=ghostGap &&
      distance(p,player)>=deathGap && teammates.every(t => distance(p,t)>=teamGap)
    )).filter(points => points.length);
    if(candidates.length){
      const points=candidates[Math.floor(random()*candidates.length)];
      return {...points[Math.floor(random()*points.length)]};
    }
  }
  // The fixed authored map always has an accessible bedroom. Do not fall
  // back to an unchecked tile if its layout is modified in future.
  throw new Error("ไม่มีตำแหน่งเกิดใหม่ที่เดินถึงได้");
}

// Draw a room before drawing a point. All candidates connect to the hall;
// the locked CCTV room and blocked room entrances are never eligible.
export function hunterSpawnPoint(game, random = Math.random, previous = null) {
  const powered = game.stage !== "search", cctvOpen = cctvUnlocked(game);
  const players = Object.values(game.players).filter(p => !p.eliminated);
  const rooms = accessibleRooms(powered,cctvOpen).filter(({room})=>!doorClosed(game,room.number));
  for (const gap of [8,4,2,0.8]) {
    const candidates=rooms.map(({points})=>points.filter(p=>
      clear(p.x,p.z,p.floor,powered,cctvOpen,game)&&players.every(q=>distance(p,q)>=gap)&&
      (!previous||distance(p,previous)>=Math.min(gap,4))
    )).filter(points=>points.length);
    if(candidates.length){
      const points=candidates[Math.floor(random()*candidates.length)];
      return {...points[Math.floor(random()*points.length)]};
    }
  }
  throw new Error("ไม่มีตำแหน่งเกิดผู้ล่าที่ปลอดภัย");
}
