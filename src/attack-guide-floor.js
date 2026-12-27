import {dormPlan} from "./dorm-scope.js";
import { flights,run } from "./dorm-plan.js";
import { sealed,slab } from "./dorm-path.js";
import { walls } from "./floor.js";
import { roomDoors,doorClosed,openDoorSlab } from "./room-door.js";
import { B,F1,hospitalOutline,hospitalPlan,closedDoors } from "./hospital-plan.js";

// Cosmetic clipping only. The host still decides attack legality with its
// actual range, yaw, sight and combat timing. Floor holes and railings must
// not carry a floating yellow preview when the ghost aims over the courtyard.
const dormGround=[[-30,-24],[30,-24],[30,24],[-30,24]];
const dormDeck=[[-23,-16],[23,-16],[23,3.5],[27.8,3.5],[27.8,15.5],[23,15.5],[23,16],[-23,16]];
const dormCuts=[{x:0,z:0,w:12,d:16},...flights.map(s=>({x:s.x,z:s.z-run/2,w:s.w,d:run}))];
const boxNear=(b,s)=>Math.hypot(b.x-s.x,b.z-s.z)<=s.reach+Math.hypot(b.w,b.d)/2;

function rayBox(x,z,dx,dz,box){
 let ox=x-box.x,oz=z-box.z;
 if(box.cos!=null){
  const {cos,sin}=box;
  [ox,oz]=[ox*cos+oz*sin,oz*cos-ox*sin];
  [dx,dz]=[dx*cos+dz*sin,dz*cos-dx*sin];
 }
 let lo=0,hi=Infinity;
 for(const [o,d,half] of [[ox,dx,box.w/2],[oz,dz,box.d/2]]){
  if(Math.abs(d)<1e-8){if(Math.abs(o)>half)return Infinity;continue;}
  const a=(-half-o)/d,b=(half-o)/d;
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  if(lo>hi)return Infinity;
 }
 return lo;
}
function polygonEdges(points,s){
 return points.map((a,i)=>{
  const b=points[(i+1)%points.length];
  return {x:a[0]-s.x,z:a[1]-s.z,dx:b[0]-a[0],dz:b[1]-a[1]};
 }).filter(e=>{
  const n=e.dx*e.dx+e.dz*e.dz;
  const t=Math.max(0,Math.min(1,-(e.x*e.dx+e.z*e.dz)/n));
  return Math.hypot(e.x+e.dx*t,e.z+e.dz*t)<=s.reach;
 });
}
function rayEdge(dx,dz,e){
 const d=dx*e.dz-dz*e.dx;
 if(Math.abs(d)<1e-8)return Infinity;
 const t=(e.x*e.dz-e.z*e.dx)/d,u=(e.x*dz-e.z*dx)/d;
 return t>=0&&u>=-1e-7&&u<=1+1e-7?t:Infinity;
}
export function attackGuideClip(game,s){
 let boxes,outline;
 if(game.dorm){
  const plan=dormPlan(game.dorm,s.floor);
  if(!plan)return ()=>0;
  outline=s.floor===1?dormGround:dormDeck;
  boxes=[...plan.walls,...plan.doors.map(d=>sealed(game,d)||doorClosed(game,d.number)?d:slab(d)),...(s.floor>1?dormCuts:[])];
 }else if(game.hospital){
  const plan=hospitalPlan(game.hospital,s.floor);
  if(!plan)return ()=>0;
  outline=hospitalOutline(game.hospital,s.floor);
  const holes=s.floor===B?[]:plan.props.filter(p=>p.kind==="stairwell"||p.kind==="lift"||(s.floor===F1&&p.kind==="ramp"));
  boxes=[...plan.walls,...closedDoors(game,s.floor),...holes];
 }else{
  boxes=[...walls,...roomDoors().filter(d=>d.floor===s.floor).map(d=>doorClosed(game,d.number)?d:openDoorSlab(d))];
 }
 const near=boxes.filter(b=>boxNear(b,s)),edges=outline?polygonEdges(outline,s):[];
 return angle=>{
  const dx=Math.sin(angle),dz=Math.cos(angle);
  let reach=s.reach;
  for(const b of near)reach=Math.min(reach,rayBox(s.x,s.z,dx,dz,b));
  for(const e of edges)reach=Math.min(reach,rayEdge(dx,dz,e));
  // Keep the fill a hair in front of a wall or edge, not on its face.
  return reach<s.reach?Math.max(0,reach-.025):reach;
 };
}
