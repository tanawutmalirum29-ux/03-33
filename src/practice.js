import {normalizeMinorPerks} from "./minor-perks.js";
import { eligibleHumanPerks, resolveHumanPerk } from "./survivor-perks.js";
// Offline rehearsal uses the actual game simulation, map, attacks, abilities,
// AI and inventory. Its options are kept separate from a normal story round.
import { newGame } from "./game.js";
import {resetOsmanCooldown} from "./osman-world.js";
import { jobs, ghosts } from "./abilities.js";
import { eligiblePerks, resolvePerk } from "./ghost-perks.js";
import { clear,distance } from "./floor.js";
import { inShadowZone,shadowIndex,shadowChunkCells,inspectShadowDash,SHADOW_CHUNK_CELLS,SHADOW_CELL } from "./shadow-zone.js";
import { registerPracticeSandbox } from "./practice-authority.js";

import {botLevels} from "./bot-level.js";
const levels=Object.keys(botLevels);
const survivorBotJobs=o=>Object.keys(jobs).filter(job=>o.side==="ghost"||job!==o.job);
function allowedOpponent(o){
 // All survivor bots share the same selected training perk. Availability
 // is the intersection of their careers; future passive careers cannot
 // accidentally receive an ineligible active-skill perk.
 if(o.side==="ghost")return eligibleHumanPerks().filter(id=>survivorBotJobs(o).slice(0,o.count).every(job=>eligibleHumanPerks(jobs[job]).includes(id)));
 return eligiblePerks(o.ghostType,o.count>=1);
}
export function practiceOpponentPerks(raw){
 const o=practiceOptions(raw);return allowedOpponent(o);
}
const integer=(n,fallback,min,max)=>Number.isInteger(n)?Math.max(min,Math.min(max,n)):fallback;
export function practiceOptions(raw={}){
 if(!raw||typeof raw!=="object")raw={};
 const side=raw.side==="ghost"?"ghost":"human";
 const job=Object.hasOwn(jobs,raw.job)?raw.job:"runner";
 const ghostType=Object.hasOwn(ghosts,raw.ghostType)?raw.ghostType:"warden";
 const difficulty=levels.includes(raw.difficulty)?raw.difficulty:"normal";
 // count is the number of survivor bots; the real player always has slot 0.
 const count=side==="ghost"?integer(raw.count,3,0,8):integer(raw.count,1,0,7);
 const perk=side==="ghost"?resolvePerk(raw.perk,ghostType,count>=2):null;
 const humanPerk=side==="human"?resolveHumanPerk(raw.humanPerk||"composure",jobs[job])||"composure":null;
 const map=raw.map==="hospital"?"hospital":"dorm";
 const o={side,job,ghostType,difficulty,count,perk,humanPerk,map};
 if(["compact","standard","large"].includes(raw.mapScope))o.mapScope=raw.mapScope;
 const opponentPerk=raw.opponentPerk==="none"||allowedOpponent(o).includes(raw.opponentPerk)?raw.opponentPerk:"random";
 const minorPerks=normalizeMinorPerks(side==="ghost"?"hunters":"survivors",raw.minorPerks),opponentMinorPerks=normalizeMinorPerks(side==="ghost"?"survivors":"hunters",raw.opponentMinorPerks);
 return {...o,opponentPerk,...(minorPerks.length?{minorPerks}:{}),...(opponentMinorPerks.length?{opponentMinorPerks}:{})};
}
export function practicePerks(raw){
 const o=practiceOptions(raw);
 return o.side==="ghost"?eligiblePerks(o.ghostType,o.count>=2):[];
}
export function createPracticeGame(raw={}){
 const o=practiceOptions(raw), ghost=o.side==="ghost";
 const botSlots=Array.from({length:o.count},(_,i)=>i+1),slots=[0,...botSlots];
 const careers={[0]:o.job}, available=survivorBotJobs(o);
 // A mixed cast uses ordinary career abilities and bot decisions.
 for(const [i,slot] of botSlots.entries())careers[slot]=available[i%available.length];
 const game=newGame(slots,{
   map:o.map,mapScope:o.mapScope,dormV2:o.map==="dorm",ghostSlot:ghost?0:null, difficulty:o.difficulty, careers, ghostType:o.ghostType,
   ghostMinorPerks:ghost?o.minorPerks:o.opponentMinorPerks,humanMinorPerks:Object.fromEntries(slots.map(id=>[id,ghost?o.opponentMinorPerks:id===0?o.minorPerks:[]])),
   ghostPerk:ghost?o.perk:o.opponentPerk==="none"?null:o.opponentPerk, humanPerks:Object.fromEntries(slots.filter(id=>!ghost||id!==0).map(id=>[id,id===0?o.humanPerk:ghost?(o.opponentPerk==="none"?null:o.opponentPerk):"random"])), botSlots, investigation:true, rescuePilot:true,selfRevive:true, archiveMode:false,questEnabled:true,
 });
 // Practice starts already unlocked, so it does not require waiting for the
 // initial countdown to try an attack or ability. Ordinary simulation rules
 // still own movement, aiming, stun, battery and rescue. Explicit local
 // sandbox tools control rehearsal state without accepting network input.
 game.practice={...o};registerPracticeSandbox(game);
 // A single real human can still exercise down/rescue when targets are added later.
 game.rescuePilot=true;game.rescueStats??={downs:0,saved:0,expired:0};
 game.ghost.active=true;
 game.ghost.wakeRemaining=0;
 game.ghost.delay=0;
 // The story spawn lock is separate from recharge; local practice starts
 // unlocked for every hunter, exactly as the practice HUD promises.
 game.ghost.skillLock=0;
 if(game.ghost.type==="osman")resetOsmanCooldown(game,game.ghost);
 // The corridor is closer to the team than the story-only spawn. Verify the
 // real collision geometry and fall back to the ordinary spawn if it changes.
 if(game.ghost.type!=="osman"&&!game.hospital&&clear(0,-6,3,false,false,game)){
   game.ghost.x=0;game.ghost.z=-6;game.ghost.floor=3;
 }
 if(ghost&&game.ghost.type==="shadow")prepareShadowPractice(game);
 return game;
}
// Local practice uses the same collision and free-aim skill as a real round.
// Start on a legal nearby strip, facing a proven dash lane, rather than a
// middle-of-room spawn from which the first skill press would be wasted.
function prepareShadowPractice(game){
 const p=game.ghost,idx=shadowIndex(game,p.floor),size=SHADOW_CHUNK_CELLS*SHADOW_CELL;
 const cx=Math.floor(p.x/size),cz=Math.floor(p.z/size),origin={...p};
 const directions=[p.yaw,0,Math.PI/2,Math.PI,-Math.PI/2,Math.PI/4,Math.PI*3/4,-Math.PI/4,-Math.PI*3/4];
 const safe=q=>Object.values(game.players).every(h=>distance(h,q)>.65);
 // A dash can legally cross open ground; a practice start must also be
 // good for ordinary walking, especially with a narrower wall band.
 const lane=q=>{
  if(!inShadowZone(game,q)||!safe(q))return null;
  let dash=null;
  for(const yaw of directions){
   const r=inspectShadowDash(game,q,yaw);if(!r.success)continue;
   dash??={q,yaw};
   if(!r.slid&&r.path.every(at=>inShadowZone(game,at)))return {q,yaw,continuous:true};
  }
  return dash;
 };
 const place=({q,yaw})=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor,yaw});
 let fallback=null,dashFallback=lane(p);
 if(dashFallback?.continuous){place(dashFallback);return;}
 for(let ring=0;ring<=6;ring++){
  const candidates=[];
  for(let i=-ring;i<=ring;i++)for(let j=-ring;j<=ring;j++){
   if(Math.max(Math.abs(i),Math.abs(j))!==ring)continue;
   candidates.push(...shadowChunkCells(game,idx,cx+i,cz+j));
  }
  candidates.sort((a,b)=>distance(a,origin)-distance(b,origin));
  for(const q of candidates){
   if(!safe(q)||!inShadowZone(game,q))continue;
   fallback??=q;
   const found=lane(q);if(!found)continue;
   dashFallback??=found;
   if(found.continuous){place(found);return;}
  }
 }
 if(dashFallback)place(dashFallback);
 else if(fallback)Object.assign(p,{x:fallback.x,z:fallback.z,floor:fallback.floor});
}
