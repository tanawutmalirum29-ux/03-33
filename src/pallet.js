import {chaseAt,DROP_SECONDS} from "./chase-plan.js";
import {wallProjection,palletContact,PALLET,ROMAN_WALL as R} from "./roman-wall-geometry.js";
import {stunGhost} from "./abilities.js";
import {asHunter,hunters} from "./hunters.js";
import {scoreEvent} from "./score-system.js";
import {actorInMap,mapDimension} from "./world-dimension.js";

export const PALLET_STUN=1.5;
const live=(game,w,p)=>actorInMap(game,p)&&!p.eliminated&&!p.escaped&&p.hearts!==0&&
  p.floor===w.floor&&!p.hidden&&!p.transit&&!p.practiceAbsent;

// Survivors and committed vault routes still reserve their clearance.
// A free hunter may enter or leave the swing right up to contact.
function blocked(game,w,operator=null){
 const players=Object.values(game.players);
 if(players.some(p=>p!==operator&&live(game,w,p)&&palletContact(w,p.x,p.z)))return true;
 for(const p of [...players,...hunters(game)]){
  if(!p.vault||!live(game,w,p))continue;
  const v=p.vault;
  for(let i=0;i<=20;i++)if(palletContact(w,v.fromX+(v.toX-v.fromX)*i/20,v.fromZ+(v.toZ-v.fromZ)*i/20))return true;
 }
 return false;
}
export function releasePallet(game,w,operator,clearPath){
 if(game.pallets?.[w.id]||blocked(game,w,operator))return false;
 // The prompt is reachable while a survivor finishes crossing the hinge.
 // Keep the operator clear of the wider deck on their own side only.
 if(palletContact(w,operator.x,operator.z)){
  const dest=landing(game,w,operator,clearPath,true);
  if(!dest)return false;
  Object.assign(operator,dest,{motion:0,motionX:0,motionZ:0});
 }
 (game.pallets??={})[w.id]={floor:w.floor,remaining:DROP_SECONDS,ownerSlot:Object.keys(game.players).find(slot=>game.players[slot]===operator),ownerWorld:mapDimension(game)};
 return true;
}
export function palletBoundary(map){
 let next=Infinity;
 for(const id in map?.pallets){
  const t=map.pallets[id].remaining;
  if(t>1e-8)next=Math.min(next,t);
 }
 return next;
}
export function tickPallets(game,dt){
 let due;
 for(const id in game.pallets){
  const state=game.pallets[id];
  if(!state.remaining)continue;
  state.remaining=Math.max(0,state.remaining-dt);
  if(state.remaining<=1e-8)(due??=[]).push(id);
 }
 return due;
}

function landing(game,w,actor,clearPath,sameSideOnly=false){
 const q=wallProjection(w,actor.x,actor.z);
 // Keep the coordinate along the plank. Try the nearest face first,
 // including a tighter clearance if a prop blocks the usual landing.
 const near=q.side<0?-1:1;
 for(const sign of sameSideOnly?[near]:[near,-near]){
  for(const offset of [w.landing,R.body+PALLET.depth/2+.01]){
   const dest={x:q.x+sign*q.nx*offset,z:q.z+sign*q.nz*offset,floor:w.floor};
   if(clearPath(game,actor,dest))return dest;
  }
 }
 return null;
}
export function landPallet(game,id,clearPath){
 const state=game.pallets[id],w=chaseAt(game,state.floor).pallets.find(q=>q.id===Number(id));
 if(!w||blocked(game,w)){delete game.pallets[id];return;}
 const hits=[];
 for(const g of hunters(game)){
  if(!live(game,w,g)||!palletContact(w,g.x,g.z))continue;
  const dest=landing(game,w,g,clearPath);
  // Resolve every body before moving any of them. A failed landing
  // cannot trap a hunter or partially apply a double stun.
  if(!dest){delete game.pallets[id];return;}
  hits.push({g,dest});
 }
 state.remaining=0;
 (game.romanWalls??=[]).push(w);
 for(const {g,dest} of hits){
  Object.assign(g,dest,{motion:0,motionX:0,motionZ:0});
  const previousStun=g.stun||0;
  if(g.active&&asHunter(game,g,()=>stunGhost(game,PALLET_STUN))&&g.stun>previousStun&&state.ownerWorld===mapDimension(game)){
   // Credit only the actual successful contact, never the button press.
   // A cloned pending photo-world board cannot duplicate the original award.
   scoreEvent(game,game.players[state.ownerSlot],"stop");
  }
 }
}

// Keep a Roman placement off both landing pads and the folding hardware.
export function overlapsLane(game,wall){
 const {windows,pallets}=chaseAt(game,wall.floor);
 for(const q of [...windows,...pallets]){
  if(game.pallets?.[q.id]?.broken)continue;
  const along=q.axis,normal=along==="x"?"z":"x";
  const reach=q.landing+R.body+R.thickness/2;
  const ax=wall.ax-q.x,az=wall.az-q.z,dx=wall.bx-wall.ax,dz=wall.bz-wall.az;
  let lo=0,hi=1;
  for(const axis of [along,normal]){
   const pos=axis==="x"?ax:az,delta=axis==="x"?dx:dz;
   const half=axis===along?q.width/2:reach;
   if(Math.abs(delta)<1e-8){if(Math.abs(pos)>half)hi=-1;continue;}
   const a=(-half-pos)/delta,b=(half-pos)/delta;
   lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
  }
  if(lo<=hi)return true;
 }
 return false;
}
