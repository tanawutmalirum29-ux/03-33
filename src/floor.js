import {samePhotoDimension,sameGeometryDimension,dimensionMapFor} from "./world-dimension.js";
import {romanWallBlocked} from "./roman-wall-geometry.js";
import { dormClear, dormSight, dormViewLayer, dormBodySight } from "./dorm-path.js";
import {dormPassageAt} from "./dorm-scope.js";
import { location, stairAt } from "./dorm-plan.js";
import { insideHospital,barriersNear,closedDoors,hospitalClear, hospitalLocation, hospitalPlans, isHospitalFloor, hospitalStairAt } from "./hospital-plan.js";
import { doorBlocks, doorObstructs, doorClosed, roomDoorSpec } from "./room-door.js";
import { cctvDoor, cctvUnlocked } from "./power.js";
import { END, RUN, START, height, onStair, stairClear, stairs } from "./stairs.js";
// All coordinates are in metres. The simulation, scene and journal share this plan.
export const wings = [0, 14.2];
export const rows = [-2, -9, -16];
export const sides = [-1, 1];
// The middle partition is shared by both wings; only the two far sides
// face outdoors. This describes the existing floor plan, not new walls.
export const exteriorFacing = (wing,side) => (wing === wings[0] && side === -1) || (wing === wings[1] && side === 1);
export const north = -21.5, south = 3.5;
export const exit = { x: 14.2, z: 5.16, floor: 2 };
export const panel = { x: 7.1, z: -22.89 };
export const radio = { x: 7.1, z: 4.86 };
export const bells = [308, 310, 311];
export const rooms = [];
export const walls = [], furniture = [];
const block = (x, z, w, d) => ({ x, z, w, d });

for (const wing of wings) {
  for (const side of sides) {
    const at = (x) => wing + side * x;
    // Only build the shared partition between the two wings once.
    if (!(wing && side === -1)) walls.push(block(at(7.1), -9, 0.2, 21));
    for (const z of [1.5, -5.5, -12.5, -19.5]) walls.push(block(at(4.5), z, 5.2, 0.2));
    for (const [i, z] of rows.entries()) {
      const number = 301 + (wing ? 6 : 0) + i * 2 + Number(side > 0);
      rooms.push({ number, wing, side, z, x: at(6.14) });
      for (const end of sides) walls.push(block(at(1.9), z + end * 2.15, 0.2, 2.7));
      // The open hinged leaf is real geometry; its old footprint is
      // kept for navigation, not a permanent invisible obstacle.
      furniture.push(block(at(3.4), z - 3.1, 1.65, 0.62), {...block(at(2.72), z - 0.61, 1.48, 0.12),openDoor:number});
      furniture.push(block(at(6.14), z, 1, 1.5), block(at(5.56), z + 2.01, 2.72, 1.36));
    }
  }
}
for (const z of [north, south]) {
  for (const x of [-1.9, 16.1]) walls.push(block(x, z, 0.2, 4));
  const s = stairs[z === south ? 0 : 1];
  walls.push(block(s.x + s.dir * 9.0, s.z, 14.4, 0.2));
}
for (const { x, z } of [panel, radio]) furniture.push(block(x, z, 1.8, 0.9));

// The levels share structural walls but have independent room numbers and contents.
const lower = rooms.map((r) => ({ ...r, number: r.number - 100 }));
export const roomsOn = (floor) => floor === 2 ? lower : rooms;
export const allRooms = [...rooms, ...lower];
export const desk = (number) => allRooms.find((r) => r.number === number);
export function together(a, b) {
  if(!a||!b||!sameGeometryDimension(a,b))return false;
  if (a.transit || b.transit) return a===b;
  if(isHospitalFloor(a.floor)||isHospitalFloor(b.floor)){
    const ca=hospitalStairAt(a),cb=hospitalStairAt(b);
    if(ca&&ca===cb){
      const lower=p=>p.floor-Number(p.x>=ca.x);
      return lower(a)===lower(b);
    }
    return a.floor==null||b.floor==null||a.floor===b.floor;
  }
  if (a.floor == null || b.floor == null || a.floor === b.floor) return true;
  if(a.v2||b.v2)return Math.abs(a.floor-b.floor)===1&&!!stairAt(a)&&stairAt(a)===stairAt(b)&&Math.abs(a.z-b.z)<3.6;
  const s = onStair(a);
  return !!s && s === onStair(b);
}
export function locationLabel(p,game) {
  if(p.v2)return dormPassageAt(game?.dorm,p)?.name??location(p);
  if(isHospitalFloor(p.floor))return hospitalLocation(p);
  if (p.z < north + 1.9) return "ทางเชื่อมเหนือ";
  if (p.z > south - 1.9) return "ทางเชื่อมใต้";
  const room = roomsOn(p.floor).find((r) => Math.abs(p.x - (r.wing + r.side * 4.5)) < 2.6 && Math.abs(r.z - p.z) < 3.5);
  return room ? "ห้อง " + room.number : p.x < 7.1 ? "ปีก A" : "ปีก B";
}

export function distance(a,b) {
  if (!a||!b||![a.x,a.z,b.x,b.z].every(Number.isFinite)||!together(a,b)) return Infinity;
  const dy = a.floor && b.floor ? height(a) - height(b) : 0;
  return Math.hypot(a.x-b.x, a.z-b.z, dy);
}
// Sharing a visible stairwell does not extend combat, hearing, interaction
// or AI range. Non-dorm maps retain their own floor and sight rules.
export const actorLayer=(game,a,b)=>samePhotoDimension(a,b)&&(game?.dorm?dormViewLayer(dimensionMapFor(game,a),a,b):together(a,b));
export const actorSight=(game,a,b)=>samePhotoDimension(a,b)&&(game?.dorm?dormBodySight(dimensionMapFor(game,a),a,b):sight(a,b,game));
export const actorDistance=(game,a,b)=>game?.dorm&&a.floor!==b.floor&&actorLayer(game,a,b)
  ?Math.hypot(a.x-b.x,a.z-b.z,height(a)-height(b)):distance(a,b);
const dividers = stairs.flatMap((s) => [
  block(s.x, s.z + s.dir*(START+RUN)/2, 0.22, START+RUN),
  ...sides.map((side) => block(s.x+side*1.9, s.z+s.dir*END/2, 0.2, END)),
]);
const barriers = [...walls,...dividers];
const solid = [...barriers, ...furniture];
const radius = 0.23;
export function clear(x, z, floor = 3, powered = true, cctvOpen = powered, game = null) {
  if(game?.photoCameras?.some(c=>c.floor===floor&&Math.hypot(c.x-x,c.z-z)<.65))return false;
  if(romanWallBlocked(game,x,z,floor))return false;
  if(game?.dorm)return dormClear(game,x,z,floor);
  if(isHospitalFloor(floor))return hospitalClear(x,z,floor,game);
  const stair = stairClear(x,z,floor,powered);
  if (stair != null) return stair;
  if (floor === 2 && !cctvOpen && Math.abs(cctvDoor.x-x)<cctvDoor.w/2+radius && Math.abs(cctvDoor.z-z)<cctvDoor.d/2+radius) return false;
  if(doorObstructs(game,x,z,floor,radius))return false;
  return !solid.some((b) => {
    const n=b.openDoor&&(floor===2?b.openDoor-100:b.openDoor);
    // No invisible slab when an ordinary leaf is closed, nor in the
    // separate CCTV doorway (which has its own powered shutter).
    if(n&&(n===210||doorClosed(game,n)))return false;
    return Math.abs(b.x - x) < b.w / 2 + radius && Math.abs(b.z - z) < b.d / 2 + radius;
  });
}

// Clip the ray against each wall. Widen obstacles for a moving body.
function unobstructed(a, b, boxes, r) {
  const dx = b.x - a.x || 1e-8, dz = b.z - a.z || 1e-8;
  for (const box of boxes) {
    if(box.cos!=null){
      const local=p=>({x:(p.x-box.x)*box.cos+(p.z-box.z)*box.sin,z:(p.z-box.z)*box.cos-(p.x-box.x)*box.sin});
      if(!unobstructed(local(a),local(b),[{x:0,z:0,w:box.w,d:box.d}],r))return false;
      continue;
    }
    const x1 = (box.x - box.w / 2 - r - a.x) / dx, x2 = (box.x + box.w / 2 + r - a.x) / dx;
    const z1 = (box.z - box.d / 2 - r - a.z) / dz, z2 = (box.z + box.d / 2 + r - a.z) / dz;
    if (Math.max(0, Math.min(x1, x2), Math.min(z1, z2)) <= Math.min(1, Math.max(x1, x2), Math.max(z1, z2)))
      return false;
  }
  return true;
}
// Use the actual thickness/width of a closed shutter, not just a centre-line
// crossing. Static map queries remain valid without a round; live game
// queries supply the authoritative game to include its current barriers.
export function shutterBlocks(a,b,game,r=0) {
  return !!game && !game.dorm && !cctvUnlocked(game) && a.floor===2 && b.floor===2 &&
    !unobstructed(a,b,[cctvDoor],r);
}
export const sight = (a,b,game)=> sameGeometryDimension(a,b)&&mapSight(a,b,dimensionMapFor(game,a?.worldId?a:b));
function mapSight(a,b,game){
  if(game?.dorm||a?.v2||b?.v2)return dormSight(game,a,b);
  if(!a||!b||![a.x,a.z,b.x,b.z].every(Number.isFinite)||!together(a,b))return false;
  const h=game?.hospital;
  if(hospitalPlans[a.floor]){
    if(h?.profileId&&(!insideHospital(a,h)||!insideHospital(b.floor==null?{...b,floor:a.floor}:b,h)))return false;
    if(!unobstructed(a,b,barriersNear(a.x,a.z,a.floor,b,true,h),0)||!unobstructed(a,b,closedDoors(game,a.floor),0))return false;
  }else if(!unobstructed(a,b,barriers,0))return false;
  return !shutterBlocks(a,b,game)&&!doorBlocks(game,a,b);
}
export function hospitalPassable(a,b,obstacles=[],h){
  if(h?.profileId&&(!insideHospital(a,h)||!insideHospital(b.floor==null?{...b,floor:a.floor}:b,h)))return false;
  return unobstructed(a,b,obstacles,radius)&&unobstructed(a,b,barriersNear(a.x,a.z,a.floor,b,false,h),radius);
}
export const blockedByDevice=(a,b,obstacles)=>!unobstructed(a,b,obstacles,radius);
const passable = (a, b) => unobstructed(a, b, solid, radius);

// The four corners form a patrol loop. Doorways and the aisle between the
// bed and the door allow a pursuer to turn corners without cutting through walls.
export const patrol = [{ x: 0, z: south }, { x: 14.2, z: south }, { x: 14.2, z: north }, { x: 0, z: north }];
const nodes = [...patrol];
for (const x of wings) for (const z of rows) {
  nodes.push({ x, z });
  for (const s of sides) nodes.push({ x: x + s * 4, z }, { x: x + s * 4, z: z - 1.7 });
}
const costs = nodes.map((a) => nodes.map((b) => passable(a, b) ? distance(a, b) : Infinity));
for (const k of costs.keys()) for (const row of costs) for (const j of costs.keys())
  row[j] = Math.min(row[j], row[k] + costs[k][j]);

// Reuse the route to a stationary clue until the next turn. Keep the cache
// local to the host, outside the snapshots sent to other players.
const routes = new WeakMap();
export function waypoint(from, to) {
  if (passable(from, to)) return to;
  const route = routes.get(from);
  if (route && route.x === to.x && route.z === to.z && distance(from, route.next) > 0.03 && passable(from, route.next))
    return route.next;
  const last = nodes.map((p) => passable(p, to) ? distance(p, to) : Infinity);
  let next = null, best = Infinity;
  for (const [i, p] of nodes.entries()) {
    const d = distance(from, p);
    if (d < 0.03 || !passable(from, p)) continue;
    for (const [j, end] of last.entries()) {
      const length = d + costs[i][j] + end;
      if (length < best) {
        best = length;
        next = p;
      }
    }
  }
  if(!next){
    // After a legal dodge or slide along furniture, the actor can be just
    // outside a collider but have no straight segment to a fixed graph
    // node. Find a small local escape corner before rejoining the graph.
    // All legs still use the same expanded-body collision geometry.
    for(const radius of [.28,.55,.85,1.15])for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,p={x:from.x+Math.cos(angle)*radius,z:from.z+Math.sin(angle)*radius};
      if(!passable(from,p))continue;
      if(passable(p,to)){const length=radius+distance(p,to);if(length<best){best=length;next=p;}continue;}
      for(const [j,node] of nodes.entries()){
        if(!passable(p,node))continue;
        for(const [k,end] of last.entries()){
          const length=radius+distance(p,node)+costs[j][k]+end;
          if(length<best){best=length;next=p;}
        }
      }
    }
  }
  if (next) routes.set(from, { x: to.x, z: to.z, next });
  return next;
}

// Measure a walk via the very same turns the bot uses, including the detour
// around an open bedroom door. Never use a straight line through a wall.
export function walkingDistance(from, to) {
  if(from.v2||to.v2||isHospitalFloor(from.floor))return distance(from,to);
  const point = { x: from.x, z: from.z };
  let length = 0;
  for (let i = 0; i <= nodes.length+4; i++) {
    const next = waypoint(point, to);
    if (!next) return Infinity;
    length += distance(point, next);
    if (next === to) return length;
    point.x = next.x;
    point.z = next.z;
  }
  return Infinity;
}

// The original compatibility map still uses the same collision footprints.
export function legacyShadowSources(game,floor){
 const fixed=solid.filter(b=>!b.openDoor);
 const dynamic=furniture.filter(b=>b.openDoor).flatMap(b=>{
  const n=floor===2?b.openDoor-100:b.openDoor;
  return n===210||doorClosed(game,n)?[]:[{...b,kind:"door",id:n}];
 });
 for(const room of roomsOn(floor))if(doorClosed(game,room.number)){
  const d=roomDoorSpec(room.number,game);if(d)dynamic.push({...d,kind:"door",id:room.number});
 }
 if(floor===2&&!cctvUnlocked(game))dynamic.push({...cctvDoor,kind:"door",id:"cctv"});
 return {fixed,dynamic};
}
