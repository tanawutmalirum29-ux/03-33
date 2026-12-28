import {MOVEMENT_SCALE} from "./movement-speeds.js";
// Shared collision geometry for barricades. No actor, renderer or network dependencies.
export const ROMAN_WALL=Object.freeze({uses:3,cooldown:75,immunity:60,breakTime:2.5,humanVault:.85/MOVEMENT_SCALE,hunterVault:1.15/MOVEMENT_SCALE,thickness:.22,height:1.05,reach:1.25,offset:1.35,maxSide:24,minSpan:1.15,body:.23,landing:.67});
export function wallProjection(w,x,z){
 const dx=w.bx-w.ax,dz=w.bz-w.az,length=Math.hypot(dx,dz);
 if(!(length>0))return null;
 const ux=dx/length,uz=dz/length,t=(x-w.ax)*ux+(z-w.az)*uz;
 const along=Math.max(0,Math.min(length,t)),px=w.ax+ux*along,pz=w.az+uz*along;
 return {x:px,z:pz,distance:Math.hypot(x-px,z-pz),t,along,length,ux,uz,nx:-uz,nz:ux,side:(x-px)*(-uz)+(z-pz)*ux};
}
export function romanWallBlocked(game,x,z,floor,r=ROMAN_WALL.body,except=null){
 for(const w of game?.romanWalls||[]){
  if(w.floor!==floor||w.id===except)continue;
  const q=wallProjection(w,x,z);
  if(q&&q.distance<ROMAN_WALL.thickness/2+r-1e-8)return true;
 }
 return false;
}
export const vaultProgress=p=>p?.vault?Math.max(0,Math.min(1,1-p.vault.remaining/p.vault.duration)):0;
export const vaultLift=p=>p?.vault?Math.sin(Math.PI*vaultProgress(p))*.82:0;
