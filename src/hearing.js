import {silentNearMiss} from "./near-miss.js";
import {samePhotoDimension,dimensionPoint} from "./world-dimension.js";
import { magicianInvisible } from "./magician.js";
import { therapySilent } from "./psychologist-rules.js";
import { hunters,asHunter } from "./hunters.js";
import { QUEST_COMPLETION_TTL } from "./quest-completion.js";
import { EXIT_HEARING,exitNoiseProfile } from "./exit-opening-audio.js";
import { HUNTER_VISUAL_RANGE } from "./hunter-vision-range.js";
import { playerFootstepMultiplier } from "./survivor-perks.js";
import { sanityFear } from "./sanity-ui.js";
import { sameLiftTrip } from "./hospital.js";
import {hasMinor} from "./minor-perks.js";
import { hearingMultiplier } from "./ghost-perks.js";
import { orbitActorOccluded } from "./player-camera.js";
import { actorDistance, actorLayer, distance, sight, walkingDistance, clear } from "./floor.js";
import { height } from "./stairs.js";
import { botSpeed, ghostProfile, teamHunt, botCanFollowCue } from "./hunt-tuning.js";
import {hunterLevel} from "./bot-level.js";

// All sensing originates in the host simulation. No live player position is
// kept as a sound target: a cue is a short-lived point of impact.
export const GHOST_SIGHT = 5.4;
export const HEARING = {
  ...EXIT_HEARING,
  walk:{range:5,ttl:3.2,label:"ฝีเท้า"},
  run:{range:10,ttl:3.5,label:"วิ่ง"},
  storage:{range:8,ttl:3.5,label:"เปิด/ปิดตู้"},
  door:{range:10,ttl:3.5,label:"ประตู"},
  drop:{range:9,ttl:3.5,label:"ของตก"},
  pickup:{range:5,ttl:3.2,label:"หยิบของ"},
  paper:{range:4,ttl:3,label:"กระดาษ"},
  device:{range:15,ttl:3.1,label:"อุปกรณ์"},
  questWork:{range:5,ttl:1.05,label:"กำลังทำภารกิจ"},
  questFail:{range:Infinity,ttl:QUEST_COMPLETION_TTL,label:"ทำเควสพลาด"},
  bell:{range:24,ttl:4,label:"กระดิ่ง"},
  cane:{range:20,ttl:4,label:"ไม้เท้า"},
  voice:{range:10,ttl:3,label:"เสียงพูด"},
  skill:{range:7,ttl:3.2,label:"ใช้สกิล"},
  fear:{range:9,ttl:3,label:"หายใจหวาดกลัว"},
  heartbeat:{range:12,ttl:.85,label:"เสียงหัวใจ"},
};
const originalTtl={walk:1.65,run:2.1,storage:2.5,door:2.5,drop:2.4,pickup:1.65,paper:1.5,device:3.1,questWork:1.05,bell:4,cane:4,voice:1.5,skill:2,fear:2.1,heartbeat:1.5};
function routeMemory(game,point,kind){
 const profile=ghostProfile(game.ghost);
 const minimum=Math.max(profile.soundMemory,(originalTtl[kind]??HEARING[kind]?.ttl??2));
 // Remember the audible impact for a bounded travel time, not the
 // player's live location. The HUD's sound lifetime is kept separate.
 const straight=Math.hypot(game.ghost.x-point.x,game.ghost.z-point.z);
 const route=walkingDistance(game.ghost,point);
 const length=Number.isFinite(route)?Math.max(straight,route):straight;
 return Math.max(minimum,Math.min(profile.maxSoundMemory,length/Math.max(.5,botSpeed(game))+.5));
}
// The simulation sensing and combat checks retain their original 5.4m
// gameplay envelope. A hunter player's camera and recipient projection
// instead use ordinary unobstructed sight across the authored map.
export function ghostPhysicalSight(g,p,game){
  return g?.hearts!==0&&!!p&&!p.eliminated&&!p.hidden&&Number.isFinite(p.x)&&distance(g,p)<=GHOST_SIGHT&&sight(g,p,game);
}
export function ghostCanSee(g,p,game){return !magicianInvisible(p)&&ghostPhysicalSight(g,p,game);}
export function hunterRenderable(g,p,game){
  return !magicianInvisible(p)&&!!g&&g.hearts!==0&&!!p&&!p.eliminated&&!p.hidden&&!p.obscured&&
    [g.x,g.z,p.x,p.z].every(Number.isFinite)&&actorDistance(game,g,p)<=HUNTER_VISUAL_RANGE&&actorLayer(game,g,p);
}
export function hunterVisible(g,p,game,lens=null){
  return hunterRenderable(g,p,game)&&!orbitActorOccluded(game,g,p,false,lens);
}
// These two cues have fixed, map-neutral radii without difficulty multipliers.
export function fearSoundRange(kind,fear,perk){
 const multiplier=perk==="fear"?1.5:1;
 const level=Math.max(0,Math.min(1,Number.isFinite(fear)?fear:0));
 return kind==="heartbeat"?12*level*multiplier:kind==="fear"?9*multiplier:0;
}
const fearSound=kind=>kind==="heartbeat"||kind==="fear";
export const questWorkRange=g=>g?.type==="shadow"&&g.perk==="shadowEcho"?(g.shadowActive===true?8:6.5):HEARING.questWork.range;
export function noiseLevel(game,point,kind){
  const g=game.ghost,profile=HEARING[kind];
  if(!g||g.hearts===0||!profile||!point||!samePhotoDimension(g,point)||point.eliminated||point.escaped||!Number.isFinite(point.x)||!Number.isFinite(point.z))return 0;
  if(therapySilent(point,kind)||((kind==="walk"||kind==="run")&&silentNearMiss(game,point)))return 0;
  // A station fault is broadcast over the PA on every floor.
  if(kind==="questFail")return .9;
  // Routine work is a strictly local physical sound, normally 5m. Walls muffle,
  // rather than reveal a live player marker. No other-floor or photo
  // world hearing; loudness fades smoothly to zero at the boundary.
  if(kind==="questWork"){
    if(g.floor!==point.floor||g.transit||point.transit||point.hidden||point.hospitalHide||point.downed)return 0;
    const d=distance(g,point),range=questWorkRange(g);
    if(!Number.isFinite(d)||d>=range)return 0;
    return Math.min(1,(1-d/range)*(sight(g,point,game)?1:.55)*hearingMultiplier(g));
  }
  const cabin=fearSound(kind)&&sameLiftTrip(g,point);
  const cover=(cabin||sight(g,point,game))&&(!fearSound(kind)||!point.hidden&&!point.hospitalHide);
  if(fearSound(kind)){
    const fear=sanityFear(game,point);
    const range=fearSoundRange(kind,fear,g.perk)*(cover?1:.58);
    const d=cabin?Math.hypot(g.x-point.x,g.z-point.z):distance(g,point);
    if(!range||!Number.isFinite(d)||d>=range)return 0;
    return Math.max(.08,1-d/range)*(cover?1:.63)*(kind==="heartbeat"?fear:1);
  }
  // Sound reach is identical for human and autonomous hunters. Difficulty
  // changes cue selection/memory, not the underlying physical signal.
  const range=profile.range*(kind==="walk"||kind==="run"?playerFootstepMultiplier(point)*(point.crouch?.45:1):1)*hearingMultiplier(g)*(exitNoiseProfile(kind)&&hasMinor(g,"gateEcho")?1.12:1)*(cover?1:.58);
  const d=distance(g,point);
  if(!Number.isFinite(d)||d>=range)return 0;
  return Math.max(.08,1-d/range)*(cover?1:.63);
}
// Cane probability and voice volume are calculated by their existing systems.
// Their confirmed strength can be supplied here instead of recomputing it.
export function emitNoise(game,point,kind,options={}){
  // A station/exit sound may carry a static point, so resolve the actual
  // source from the host slot too. Explicit cane levels cannot bypass this.
  const source=game.players?.[options.sourceSlot??options.slot];
  if(therapySilent(source,kind)||therapySilent(point,kind)||((kind==="walk"||kind==="run")&&(silentNearMiss(game,source)||silentNearMiss(game,point))))return false;
  if(!game.partner||options.level!=null)return listenForNoise(game,point,kind,options);
  let heard=false;
  for(const g of hunters(game))if(asHunter(game,g,()=>listenForNoise(game,point,kind,options)))heard=true;
  return heard;
}
// Host-validated work packets call this after real mechanical input.
 // A sustained session emits one short click at most every 0.8 seconds
 // regardless of network packet rate. Opening an idle panel is silent.
const lastWorkSound=new WeakMap();
export function pulseQuestWorkSound(game,p,slot){
  if(!game?.ghost||!p||p.downed||p.eliminated||p.escaped||p.hidden||p.hospitalHide||p.transit||game.result||therapySilent(p,"questWork"))return false;
  const now=Number.isFinite(game.team?.time)?game.team.time:Number.isFinite(game.elapsedPlay)?game.elapsedPlay:game.questWork?.clock??0;
  const last=lastWorkSound.get(p);
  if(last?.game===game&&now-last.time<.8-1e-8)return false;
  lastWorkSound.set(p,{game,time:now});
  return emitNoise(game,p,"questWork",{slot});
}
function listenForNoise(game,point,kind,{slot=null,sourceSlot=slot,level=null,remember=null,bpm=null}){
  const g=game.ghost,profile=HEARING[kind];
  const source=game.players?.[sourceSlot]??point;
  if(!g||!profile||!g.active||g.delay||g.stun||!point||!samePhotoDimension(g,source)||!samePhotoDimension(g,point)||point.eliminated||point.escaped||game.result||game.players?.[slot]?.eliminated||!Number.isFinite(point.x)||!Number.isFinite(point.z))return false;
  const volume=level==null?noiseLevel(game,point,kind):Math.max(0,Math.min(1,level));
  if(!(volume>0))return false;
  // Hidden people suppress ordinary activity, but voice and real fear sounds
  // are still audible through the muffling above.
  if(point.hidden&&kind!=="voice"&&!fearSound(kind))return false;
  const event={...dimensionPoint(point,{}),...(game.dorm?{v2:true}:{}),x:point.x,z:point.z,floor:point.floor,id:(g.noiseSeq||0)+1,kind,slot,...(sourceSlot!==slot?{sourceSlot}:{}),level:volume,ttl:profile.ttl,duration:profile.ttl,...(kind==="questWork"?{audibleRange:questWorkRange(g)}:{}),...(kind==="heartbeat"&&Number.isFinite(bpm)?{bpm}: {})};
  g.noiseSeq=event.id;
  g.noises=(g.noises||[]).filter(e=>e.ttl>0&&!(e.slot===slot&&e.kind===kind));
  g.noises.push(event);g.noises=g.noises.slice(-8);
  g.heard=event;
  if(g.slot===null&&!source.downed&&botCanFollowCue(game,event)){
    const score=volume*(kind==="bell"||kind==="cane"||kind==="questFail"?1.5:1);
    // For the experimental Standard hospital policy, hidden ordinary sound
    // is an anonymous local sector, not a precise server-side coordinate.
    // Broadcast/public objectives and actually visible actors are unchanged.
    const anonymous=game.hospital?.profileId==="standard"&&!game.partner&&Object.keys(game.players).length===4&&
      hunterLevel(game,g).rank===1&&g.type==="osman"&&
      ["walk","run","fear","heartbeat","questWork"].includes(kind)&&!hunterVisible(g,source,game);
    if(anonymous)event.botAnonymous=true;
    const cue=anonymous?heardDirections(g).find(q=>q.id===event.id):null;
    const at=anonymous?publicSoundSearchPoint(game,g,cue):event;
    const old=g.trail;
    // A louder fresh event can interrupt the route; a faint sound does not
    // erase a more convincing recent clue from another player.
    const grouped=teamHunt(game);
    const freshness=grouped&&old?.budget>0 ? .55+.45*Math.max(0,old.ttl/old.budget) : 1;
    const sameClue=anonymous?old?.anonymousSound&&old.kind===kind&&old.floor===at?.floor&&Math.hypot(old.x-at.x,old.z-at.z)<2:old?.slot===slot;
    if(at&&(!old||sameClue||score >= (old.score||0)*.8*freshness)){
      const ttl=remember??(grouped?routeMemory(game,at,kind):Math.max(ghostProfile(g).soundMemory,(originalTtl[kind]??HEARING[kind]?.ttl??2)));
      // sourceSlot is retained only for host cancellation of downed/escaped
      // source sounds, not a search target or a pursuit identity.
      g.trail={...dimensionPoint(anonymous?g:point,{}),...(game.dorm?{v2:true}:{}),x:at.x,z:at.z,floor:at.floor,slot:anonymous?null:slot,ttl,score,kind,...(anonymous?{anonymousSound:true,sourceSlot}:sourceSlot!==slot?{sourceSlot}:{}),...(grouped?{budget:ttl}:{})};
      g.search=null;g.roam=null;g.roamRest=0;g.patrolScan=0;if(grouped)g.roamClock=0;
    }
  }
  return true;
}
// A committed therapy removes stale non-voice sound cues from its actual
// affected source only. Visual pursuit trails and another actor's cues
// are not sound records and are intentionally preserved.
export function silencePlayerNoise(game,p){
 const slot=Object.keys(game.players??{}).find(id=>game.players[id]===p);
 if(slot==null)return;
 const owned=cue=>cue&&cue.kind&&cue.kind!=="voice"&&String(cue.sourceSlot??cue.slot)===String(slot);
 for(const g of hunters(game)){
  if(g.noises?.some(owned))g.noises=g.noises.filter(q=>!owned(q));
  if(owned(g.heard))g.heard=g.noises?.at(-1)||null;
  if(owned(g.trail)){g.trail=null;g.search=null;g.routeTo=null;g.destination=null;g.roam=null;}
 }
}
export function ageNoise(g,dt){
  g.noises=(g.noises||[]).filter(e=>samePhotoDimension(g,e)&&(e.ttl-=dt)>0);
  // Keep a legacy single cane clue compatible with old world snapshots.
  if(g.heard&&samePhotoDimension(g,g.heard)&&!g.noises.includes(g.heard)){
    if(g.heard.ttl-dt>0&&!g.noises.length){g.heard.ttl-=dt;return;}
  }
  g.heard=g.noises.at(-1)||null;
}
const TAU=Math.PI*2;
const normalize=a=>Math.atan2(Math.sin(a),Math.cos(a));
// A shared physical distance scale for all audible kinds: a nearby quiet
// footstep and nearby loud bell have the same arrow hue. This is deliberately
// a bounded intensity scalar rather than an exact distance/coordinate.
export const SOUND_ARROW_DISTANCE=12;
const clamp01=v=>Math.max(0,Math.min(1,v));
function cueRange(g,e){
  if(Number.isFinite(e.rangeRatio))return clamp01(e.rangeRatio);
  if([g.x,g.z,e.x,e.z].every(Number.isFinite)){
    const dy=g.floor&&e.floor?height(g)-height(e):0;
    return Math.round(clamp01(Math.hypot(g.x-e.x,g.z-e.z,dy)/(e.kind==="questWork"?(e.audibleRange??questWorkRange(g)):SOUND_ARROW_DISTANCE))*255)/255;
  }
  // Old redacted snapshots have only loudness; never fabricate a nearby
  // source from a loud sound. A current host always supplies rangeRatio.
  return 1;
}
// Estimate only from the recipient's eight-sector direction and colour
// distance. Sample plausible points in that sector on the hunter's own map
// floor; the closest legal point to its centre is a search location, never
// the source itself. The ordinary navigator still validates the route.
export function publicSoundSearchPoint(game,g,cue){
  if(!cue||!Number.isFinite(cue.bearing)||!Number.isFinite(cue.rangeRatio))return null;
  const max=cue.kind==="questWork"?questWorkRange(g):SOUND_ARROW_DISTANCE;
  const r=Math.max(.45,Math.min(max,Math.max(0,cue.rangeRatio)*max));
  const candidates=[];
  for(const delta of [0,-Math.PI/16,Math.PI/16,-Math.PI/8,Math.PI/8])for(const dr of [0,-.35,.35,-.7,.7]){
    const d=Math.max(.35,r+dr),a=cue.bearing+delta;
    const q=dimensionPoint(g,{x:g.x-Math.sin(a)*d,z:g.z-Math.cos(a)*d,floor:g.floor});
    if(!clear(q.x,q.z,q.floor,true,true,game))continue;
    candidates.push({q,cost:Math.abs(dr)+Math.abs(delta)*r});
  }
  candidates.sort((a,b)=>a.cost-b.cost);
  return candidates[0]?.q??null;
}
export function soundArrowStyle(rangeRatio,ttl,duration){
  const t=clamp01(Number.isFinite(rangeRatio)?rangeRatio:1);
  const life=duration>0?clamp01(ttl/duration):0;
  const hue=120*(1-t),light=58-9*t;
  return {hue,light,color:`hsl(${hue.toFixed(2)} 92% ${light.toFixed(2)}%)`,
    opacity:(.98-.24*t)*(.2+.8*life)};
}
// Quantize absolute sound bearings to 8 sectors. Guests get a bearing,
// type, loudness, bounded colour-distance scalar and lifetime, never the
// coordinates or exact distance of the underlying short-lived impact.
export function heardDirections(g){
  if(g?.hearts===0)return [];
  return (g.noises||[]).filter(e=>e.ttl>0).map(e=>{
    const bearing=Number.isFinite(e.bearing)?e.bearing:
      Math.round(Math.atan2(g.x-e.x,g.z-e.z)/(TAU/8))*(TAU/8);
    return {id:e.id,kind:e.kind,bearing,level:e.level,ttl:e.ttl,duration:e.duration,rangeRatio:cueRange(g,e),...(e.kind==="heartbeat"&&Number.isFinite(e.bpm)?{bpm:e.bpm}:{})};
  });
}
const directions=["หน้า","หน้าขวา","ขวา","หลังขวา","หลัง","หลังซ้าย","ซ้าย","หน้าซ้าย"];
export function directionFor(bearing,yaw){
  const angle=normalize(yaw-bearing);
  const index=(Math.round(angle/(TAU/8))+8)%8;
  return {index,angle:normalize(index*TAU/8),label:directions[index],pan:Math.sin(angle)};
}
export function soundIndicators(g,yaw){
  const bySector=new Map();
  for(const cue of heardDirections(g).sort((a,b)=>b.level-a.level||b.id-a.id)){
    const dir=directionFor(cue.bearing,yaw);
    if(!bySector.has(dir.index))bySector.set(dir.index,{...cue,...dir,...soundArrowStyle(cue.rangeRatio,cue.ttl,cue.duration),text:HEARING[cue.kind]?.label||"เสียง"});
  }
  return [...bySector.values()].slice(0,3);
}
export const actionNoise = kind => ({
  toggle:"storage",roomDoor:"door",roomLight:"pickup",pickup:"pickup",collect:"pickup",fuse:"pickup",key:"pickup",ward:"pickup",note:"paper",clue:"paper",
  panel:"device",case:"storage",radio:"device",fax:"device",water:"device",pump:"device",bell:"bell",camera:"device",
})[kind];


// Heartbeat/breath cues may not survive the source, including an escape.
export function pruneFearSound(game){
 for(const g of hunters(game)){
   const gone=cue=>cue&&fearSound(cue.kind)&&(!game.players[cue.slot]||game.players[cue.slot].eliminated||game.players[cue.slot].escaped||game.result);
   if(g.noises?.some(gone))g.noises=g.noises.filter(cue=>!gone(cue));
   if(gone(g.heard))g.heard=g.noises?.at(-1)||null;
   if(gone(g.trail))g.trail=null;
 }
}
