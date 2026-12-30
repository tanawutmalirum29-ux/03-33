import {HUMAN_SCALE,HUNTER_SCALE} from "./movement-speeds.js";
// Shared collision geometry for barricades. No actor, renderer or network dependencies.
export const ROMAN_WALL=Object.freeze({uses:3,cooldown:75,immunity:60,breakTime:2.5,humanVault:1.7/HUMAN_SCALE,hunterVault:2.3/HUNTER_SCALE,thickness:.22,height:1.05,reach:1.25,offset:1.35,maxSide:24,minSpan:1.15,body:.23,landing:.67});
export function wallProjection(w,x,z){
 const dx=w.bx-w.ax,dz=w.bz-w.az,length=Math.hypot(dx,dz);
 if(!(length>0))return null;
 const ux=dx/length,uz=dz/length,t=(x-w.ax)*ux+(z-w.az)*uz;
 const along=Math.max(0,Math.min(length,t)),px=w.ax+ux*along,pz=w.az+uz*along;
 return {x:px,z:pz,distance:Math.hypot(x-px,z-pz),t,along,length,ux,uz,nx:-uz,nz:ux,side:(x-px)*(-uz)+(z-pz)*ux};
}
// A tilted pallet covers a rectangle in plan. Roman skill walls retain
// their old capsule. Treat a body grazing a corner as a circle, so a long
// pallet never gains an extra half-width of reach beyond its posts.
export const PALLET=Object.freeze({depth:.90,tilt:28*Math.PI/180,thickness:.10});
// Sideways deck angle derived from the authored span: low edge rests
// close to the ground, high edge reaches the existing vault height.
export function palletSideTilt(width){
 const span=width-.10,target=ROMAN_WALL.height-.035,t=PALLET.thickness;
 let lo=.03,hi=.75;
 for(let i=0;i<24;i++){const a=(lo+hi)/2,s=Math.sin(a),c=Math.cos(a);
  const rise=(span-t*s)/c*s+t*c;
  if(rise<target)lo=a;else hi=a;
 }
 return (lo+hi)/2;
}
export function palletContact(w,x,z,r=ROMAN_WALL.body){
 const q=wallProjection(w,x,z);
 const across=Math.abs(q.side)-PALLET.depth/2;
 if(!r)return across<0&&q.t>=0&&q.t<=q.length;
 return Math.hypot(q.t-q.along,Math.max(0,across))<r-1e-8;
}
export function romanWallBlocked(game,x,z,floor,r=ROMAN_WALL.body,except=null){
 for(const w of game?.romanWalls||[]){
  if(w.floor!==floor||w.id===except)continue;
  if(w.pallet){
   if(palletContact(w,x,z,r))return true;
   continue;
  }
  const q=wallProjection(w,x,z);
  if(q&&q.distance<ROMAN_WALL.thickness/2+r-1e-8)return true;
 }
 return false;
}
export const vaultProgress=p=>p?.vault?Math.max(0,Math.min(1,1-p.vault.remaining/p.vault.duration)):0;
// Retiming the two halves separately keeps the high point over the sill
// for short approaches. The simulation still moves along the original route.
export function vaultPhase(p){
 if(!p?.vault)return 0;
 const t=vaultProgress(p),crest=Math.max(.01,Math.min(.99,p.vault.crest??.5));
 return t<=crest?.5*t/crest:1-.5*(1-t)/(1-crest);
}
export function vaultArc(p){
 const u=vaultPhase(p),t=Math.max(0,Math.min(1,(Math.min(u,1-u)-.09)/.41));
 return t*t*(3-2*t);
}
export const vaultLift=p=>vaultArc(p)*((p?.vault?.sill??ROMAN_WALL.height)-.23);
