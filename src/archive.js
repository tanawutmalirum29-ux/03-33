// Host-owned playback clock. The recording is a deterministic reconstruction
// of the round's bell sequence using the real map, not saved live player data.
import { desk, bells } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { notes } from "./narration.js";
import { pendingClue } from "./investigation.js";

export const ARCHIVE_CHANNEL=8;
export const ARCHIVE_SHOT_SECONDS=4;
export const ARCHIVE_DURATION=3*ARCHIVE_SHOT_SECONDS;
export const ARCHIVE_PRESS=2.15;
export const archiveRequired=game=>!!game.archiveMode&&game.stage==="bells"&&!([0,1,2].every(i=>game.archiveSeen?.[i]));
export function archiveAvailable(game){
 return !!game&&!game.dorm&&!game.result&&cctvUnlocked(game)&&game.stage!=="search"&&
  (game.archiveMode||game.stage!=="bells"||!pendingClue(game))&&Array.isArray(game.order)&&
  game.order.length===3&&new Set(game.order).size===3&&game.order.every(n=>bells.includes(n));
}
export function archiveRecords(game){
 return (game.archiveSeen||[]).flatMap((seen,i)=>seen&&bells.includes(game.order?.[i])?[{index:i,room:game.order[i]}]:[]);
}
// Team evidence, independent of the selected story route or individual viewer.
export function archiveEvidenceComplete(game){
 return !!game&&Array.isArray(game.archiveSeen)&&[0,1,2].every(i=>game.archiveSeen[i]===true)&&
  Array.isArray(game.order)&&game.order.length===3&&new Set(game.order).size===3&&game.order.every(n=>bells.includes(n))&&
  Array.isArray(game.notes)&&notes.every((_,i)=>game.notes[i]===true);
}
export const postscriptAvailable=game=>game?.result==="won"&&game.stage==="exit"&&archiveEvidenceComplete(game);
export const archiveWatching=p=>!p?.v2&&p?.camera===ARCHIVE_CHANNEL;
export function enterArchive(game,p){
 if(!archiveAvailable(game))return false;
 p.archiveReturn=p.camera;
 const next=game.archiveMode?(game.archiveSeen||[]).findIndex(v=>!v):-1;
 p.archiveTime=(next>=0?next:0)*ARCHIVE_SHOT_SECONDS;
 p.archivePaused=false;p.camera=ARCHIVE_CHANNEL;
 return true;
}
export function clearArchive(p){
 delete p.archiveReturn;delete p.archiveTime;delete p.archivePaused;
}
export function leaveArchive(p,toLive=false){
 const channel=Number.isInteger(p.archiveReturn)&&p.archiveReturn>=0&&p.archiveReturn<ARCHIVE_CHANNEL?p.archiveReturn:0;
 p.camera=toLive?channel:null;clearArchive(p);
}
export function tickArchive(game,p,dt){
 if(!archiveWatching(p)||!archiveAvailable(game)||p.archivePaused||!Number.isFinite(dt)||dt<=0)return;
 const from=Math.max(0,Math.min(ARCHIVE_DURATION,p.archiveTime||0));
 const to=Math.min(ARCHIVE_DURATION,from+dt);
 p.archiveTime=to;
 // Credit only a clip whose actual playback clock reached its end.
 for(let i=0;i<3;i++)if(from<(i+1)*ARCHIVE_SHOT_SECONDS&&to>=(i+1)*ARCHIVE_SHOT_SECONDS-1e-8){
  game.archiveSeen??=[false,false,false];game.archiveSeen[i]=true;
 }
 if(to>=ARCHIVE_DURATION-1e-8){p.archiveTime=ARCHIVE_DURATION;p.archivePaused=true;}
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const smooth=t=>t*t*(3-2*t);
export function archiveFrame(game,time){
 if(!archiveAvailable(game))return null;
 const t=clamp(Number(time)||0,0,ARCHIVE_DURATION),index=Math.min(2,Math.floor(t/ARCHIVE_SHOT_SECONDS)),elapsed=t-index*ARCHIVE_SHOT_SECONDS;
 const room=desk(game.order[index]),s=room.side,wing=room.wing,z=room.z;
 // Fixed security lens on the opposite corridor wall, facing the real room
 // plate and bell, never a live actor. The mother follows a walkable path.
 const camera={x:wing-s*1.38,y:2.45,z:z+2.65,floor:3};
 const look={x:wing+s*1.28,y:1.40,z:z+.75};
 const arriving=elapsed<1.75,leaving=elapsed>2.85;
 const a=smooth(clamp(elapsed/1.75,0,1)),b=smooth(clamp((elapsed-2.85)/1.15,0,1));
 const actor={x:wing+s*(.22+.91*a-.85*b),z:z+2.7-1.63*a-1.45*b,floor:3,
  yaw:arriving?-s*.38:leaving?0:-s*Math.PI/2,
  moving:arriving?1.28:leaving?1.32:0,running:false,
  action:elapsed>=1.85&&elapsed<=2.55?"bell":"",actionProgress:clamp((elapsed-1.85)/.7,0,1)};
 return {camera,look,actor,room:room.number,index,elapsed,time:t,pressed:elapsed>=ARCHIVE_PRESS,ended:t>=ARCHIVE_DURATION};
}
