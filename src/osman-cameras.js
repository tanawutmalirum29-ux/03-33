// Authored placements, not match-time random sampling. Each tripod has a
// clear rear operating pad, a forward beam aperture and at least one bypass.
import {hospitalCompact,isCompact,dormScope,hospitalScope} from "./map-scope.js";
import {clear} from './floor.js';
import {cctvUnlocked} from './power.js';
const authored={
  classic:{2:[[.65,-6,0],[13.55,-15,0]],3:[[-.65,-6,0],[14.85,-15,0]]},
  // Keep each camera in its original neighbourhood, with the beam
  // parallel to the wall/fixture and a continuous lane alongside it.
  // F1 kitchen: leave the courtyard doorway clear, not a portal in the doorway.
  dorm:{1:[[-17.5,10.75,0],[17.5,10,0],[12.5,-1.5,90]],2:[[-7.75,-8.4,-90],[16.75,10,0]],3:[[7.75,-8.4,90],[-16.75,10,0]],4:[[-9.25,-10,0],[14.75,.75,0]]},
  hospital:{10:[[-30,-2,0],[30,-2,90],[20,18,0]],11:[[-40,-32,90],[40,-32,90],[-7,15,0]],12:[[-20.25,17.9,90],[-39.75,-32,90],[7,15,0]],13:[[-30,-2,0],[32,-18,0],[-7,15,0]]},
};
export const OSMAN_TRIPOD_RADIUS=.42;
export function osmanCameras(game){
  const key=game.hospital?'hospital':game.dorm?'dorm':'classic';
  const pads=isCompact(game.hospital)?{[hospitalCompact.floors[0]]:hospitalCompact.cameras}:authored[key];
  const scope=game.dorm?dormScope(game.dorm):game.hospital?hospitalScope(game.hospital):null;
  return Object.entries(pads).filter(([f])=>!scope||scope.floors.includes(+f)).flatMap(([floor,rows])=>rows.map(([x,z,angle],i)=>({id:`${key}-${floor}-${i+1}`,x,z,floor:Number(floor),yaw:angle*Math.PI/180,...(game.dorm?{v2:true}:{})}))).filter(c=>
    !(game.hospital?.profileId&&c.floor===11&&c.x===-40)||isCompact(game.hospital));
}
export function cameraPlacementValid(game,camera){
 const {x,z,floor,yaw}=camera,fx=Math.sin(yaw),fz=Math.cos(yaw);
 const check=(along,side)=>clear(x+fx*along+fz*side,z+fz*along-fx*side,floor,game.stage!=='search',cctvUnlocked(game),game);
 const footprint=[[-.42,0],[.42,0],[0,.42],[0,-.42],[0,0]];
 const portal=[[-1.2,0],[-.95,0],[1.2,-.72],[1.2,.72],[1.75,0]];
 if(![...footprint,...portal].every(([l,s])=>check(l,s)))return false;
 return [-1,1].some(side=>Array.from({length:15},(_,i)=>-1.75+.25*i).every(l=>check(l,side*1.15)));
}
