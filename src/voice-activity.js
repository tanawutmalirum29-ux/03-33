import { isCloaked } from "./ghost-powers.js";
import { voiceActor, voiceGain } from "./voice.js";
import { sight, together } from "./floor.js";
import { ghostCanSee } from "./hearing.js";

// Quantized, recipient-specific metadata only. No audio, positions, hidden
// player identities, or raw microphone samples are sent on the data channel.
export function voiceActivityFor(game, viewer, samples, slots) {
  const allowed=new Set(slots);
  const listener=game&&voiceActor(game,viewer);
  if(game&&(game.result||!listener||listener.hearts===0||listener.eliminated||listener.hidden||listener.camera!=null))return [];
  const active=[];
  for(const {slot,level} of samples){
    if(!Number.isInteger(slot)||slot<0||slot>9||!allowed.has(slot)||!Number.isFinite(level)||level<=0)continue;
    if(!game){active.push({slot,level:Math.min(3,Math.max(1,Math.ceil(level*18)))});continue;}
    if(slot===viewer)continue;
    const source=voiceActor(game,slot);
    if(!source||source.hearts===0||source.eliminated||source.hidden||source.bot||source.obscured||
      (source.type&&(!source.active||source.delay||isCloaked(source))))continue;
    const gain=voiceGain(game,slot,viewer);
    const audible=level*gain;
    if(audible<.006)continue;
    if(listener.type&&!ghostCanSee(listener,source,game))continue;
    if(listener.job!=="blind"&&!listener.type&&!sight(listener,source,game))continue;
    active.push({slot,level:Math.min(3,Math.max(1,Math.ceil(audible*24)))});
  }
  return active;
}

export function sanitizeSpeakers(value) {
  if(!Array.isArray(value))return [];
  const found=new Set(),out=[];
  for(const s of value.slice(0,10)){
    if(!Number.isInteger(s?.slot)||s.slot<0||s.slot>9||found.has(s.slot)||!Number.isInteger(s.level)||s.level<1||s.level>3)continue;
    found.add(s.slot);out.push({slot:s.slot,level:s.level});
  }
  return out;
}

// Blind speech echoes are short-range ambient geometry around an audible
// speaker, never a second long-range cane reveal or a beacon for other actors.
export function speechEchoes(game,viewer,speakers) {
  if(!game||viewer?.job!=="blind"||viewer.eliminated||viewer.hidden||viewer.camera!=null)return [];
  const viewerSlot=Number(Object.keys(game.players).find(i=>game.players[i]===viewer));
  if(!Number.isInteger(viewerSlot))return [];
  const out=[];
  for(const s of sanitizeSpeakers(speakers)){
    const source=voiceActor(game,s.slot);
    if(!source||source===viewer||source.hidden||source.eliminated||source.bot||source.obscured||
      (source.type&&(!source.active||source.delay||isCloaked(source)))||!together(viewer,source)||
      !Number.isFinite(source.x)||!Number.isFinite(source.z)||voiceGain(game,s.slot,viewerSlot)<=0)continue;
    out.push({...s,x:source.x,z:source.z,floor:source.floor,radius:2.3+s.level*.7,strength:.42+s.level*.15});
  }
  return out.slice(0,4);
}
