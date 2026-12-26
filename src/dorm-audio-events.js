import {distance,sight} from "./floor.js";
export const DORM_SOUND_LIMIT=8;
export const DORM_SOUND_LIFETIME=1.5;

// Only local survivor audio presentation uses these public, short-lived
// events. The authoritative ghost hearing pipeline stays unchanged.
export function audibleDormEvents(game,listener,afterSeq=0){
  if(!game?.dorm||!listener||listener.eliminated)return [];
  const d=game.dorm,now=game.team?.time??d.elapsed;
  const pending=Array.isArray(d.sounds)?d.sounds:d.sound?[d.sound]:[];
  const seen=new Set(),heard=[];
  for(const e of pending){
    if(!Number.isSafeInteger(e?.seq)||e.seq<=afterSeq||seen.has(e.seq))continue;
    seen.add(e.seq);
    if(Number.isFinite(e.time)&&Number.isFinite(now)&&(now-e.time>DORM_SOUND_LIFETIME||e.time>now+.1))continue;
    const range=e.kind==="device"?13:7;
    const volume=(1-distance(listener,e)/range)*(sight(listener,e,game)?1:.38);
    if(volume>0)heard.push({seq:e.seq,kind:e.kind,volume:Math.min(1,volume)});
  }
  return heard;
}
