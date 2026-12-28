import {chaseAt,DROP_SECONDS} from "./chase-plan.js";
import {wallProjection,ROMAN_WALL as R} from "./roman-wall-geometry.js";
import {hunters} from "./hunters.js";
import {actorInMap} from "./world-dimension.js";

// Releasing the latch starts a short, non-blocking swing. Recheck the
// entire footprint when it lands; a body in the gap cancels the drop.
function occupied(game,w){
 const overlaps=(x,z)=>wallProjection(w,x,z).distance<R.body+R.thickness/2+.01;
 for(const p of [...Object.values(game.players),...hunters(game)]){
  if(!actorInMap(game,p)||p.eliminated||p.escaped||p.hearts===0||p.floor!==w.floor||p.hidden)continue;
  if(overlaps(p.x,p.z))return true;
  if(p.vault){
   const v=p.vault;
   for(let i=0;i<=20;i++)if(overlaps(v.fromX+(v.toX-v.fromX)*i/20,v.fromZ+(v.toZ-v.fromZ)*i/20))return true;
  }
 }
 return false;
}
export function releasePallet(game,w){
 if(game.pallets?.[w.id]||occupied(game,w))return false;
 (game.pallets??={})[w.id]={floor:w.floor,remaining:DROP_SECONDS};
 return true;
}
export function tickPallets(game,dt){
 if(!game.pallets)return;
 for(const id in game.pallets){
  const state=game.pallets[id];
  if(!state.remaining)continue;
  state.remaining=Math.max(0,state.remaining-dt);
  if(state.remaining>1e-8)continue;
  const w=chaseAt(game,state.floor).pallets.find(q=>q.id===Number(id));
  if(!w||occupied(game,w)){delete game.pallets[id];continue;}
  // Share the low barrier collider with Roman. No owner, charges or immunity.
  state.remaining=0;
  (game.romanWalls??=[]).push(w);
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
