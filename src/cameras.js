import {dormFeedsFor} from "./dorm-scope.js";
import { sites, cameras } from "./dorm-plan.js";
import { F1,hospitalPlan,hospitalFeedsFor,hospitalFeeds,isHospitalFloor } from "./hospital-plan.js";
import { ARCHIVE_CHANNEL, ARCHIVE_DURATION, archiveAvailable, archiveWatching, enterArchive, leaveArchive, tickArchive } from "./archive.js";
import { CCTV_ROOM, cctvUnlocked } from "./power.js";
import { desk, distance, sight } from "./floor.js";
import { REACH } from "./reach.js";
import { publishQuestCompletion } from "./quest-completion.js";

export const CONTROL_ROOM = CCTV_ROOM;
export const terminal = { ...desk(CONTROL_ROOM), floor: 2 };

// The mount and the live view use the same lens position and orientation.
export const feeds = [3, 2].flatMap((floor) => [
  ["ปีก A", -1.36, 0.95, 0.3, -12],
  ["ปีก B", 15.55, -18.8, 13.95, -6],
  ["ทางเชื่อมเหนือ", -1.22, -22.84, 12.6, -21.1],
  ["ทางเชื่อมใต้", 15.52, 4.82, 1.5, 3.15],
].map(([name, x, z, tx, tz]) => ({
  floor, name, x, z, y: 2.56, yaw: Math.atan2(x - tx, z - tz), pitch: -0.21,
})));

export const watching = (p) => Number.isInteger(p?.camera) && (isHospitalFloor(p.floor)?!!hospitalFeeds[p.camera]:p.v2?!!cameras[p.camera]:(!!feeds[p.camera]||archiveWatching(p)));
export const atTerminal = (game, p) => game.dorm ? !!p?.job&&!p.eliminated&&!p.downed&&!p.hidden&&game.dorm.done.includes("footage")&&distance(p,sites.CCTV)<1.86&&sight(p,sites.CCTV,game) : !!p?.job && !p.eliminated && !p.downed && !p.hidden && cctvUnlocked(game) &&
  distance(p, terminal) < REACH.storage && sight(p, terminal);

// Monitoring takes place in real time. The host keeps the viewer at the
// console and ignores movement, gaze, drops and skills until they leave.
export function updateCamera(game, p, input, dt=0) {
  if (p.eliminated || !watching(p)) return false;
  p.light = false;
  if(game.hospital){
    const channels=hospitalFeedsFor(game.hospital).length;
    const terminal=hospitalPlan(game.hospital,F1).spots.find(q=>q.kind==="camera");
    if(p.camera<0||p.camera>=channels||input?.use||!p.monitorTime||(p.monitorTime-=dt)<=0||distance(p,terminal)>1.4){p.camera=null;delete p.monitorTime;}
    else if(input?.channel===-1||input?.channel===1)p.camera=(p.camera+input.channel+channels)%channels;
  }else if (!atTerminal(game, p) || input?.use) leaveArchive(p);
  else if(game.dorm){
    const n=dormFeedsFor(game.dorm).length;
    if(p.camera>=n)p.camera=null;
    else if(input?.channel===1||input?.channel===-1)p.camera=(p.camera+input.channel+n)%n;
  }else if(archiveWatching(p)){
    if(!archiveAvailable(game)||input?.channel===2)leaveArchive(p,true);
    else if(input?.channel===3&&p.archiveTime<ARCHIVE_DURATION)p.archivePaused=!p.archivePaused;
    else if(input?.channel===4){p.archiveTime=0;p.archivePaused=false;}
    if(archiveWatching(p)){
      const required=game.archiveMode&&game.stage==="bells"&&!game.archiveSeen?.every(Boolean);
      tickArchive(game,p,dt);
      if(required&&game.archiveSeen?.length===3&&game.archiveSeen.every(Boolean))publishQuestCompletion(game,terminal);
    }
  }else if(input?.channel===2){
    enterArchive(game,p);
  }else if(input?.channel===-1||input?.channel===1)
    p.camera=(p.camera+input.channel+feeds.length)%feeds.length;
  if (input) input.use = input.ward = input.drop = input.channel = input.skill = false;
  return true;
}
