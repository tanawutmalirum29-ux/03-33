import {cancelMalphasCharge} from "./malphas.js";
import {clearVelcross} from "./velcross-rift.js";
import {clearShadow} from "./shadow-skill.js";
import { INITIAL_SKILL_LOCK } from "./hunter-skill-lock.js";
import { practiceSandbox } from "./practice-authority.js";
import { cancelTrace } from "./trace-state.js";
// The host alone owns hunter hearts and respawn. A ward or guard impact
// calls damageHunter only after its ordinary range/visibility/stun check
// actually succeeds. Death is not survivor elimination or round victory.
import { asHunter, hunters } from "./hunters.js";
import { clear, distance, walkingDistance } from "./floor.js";
import { cctvUnlocked } from "./power.js";
import { hunterSpawnPoint } from "./respawn.js";
import { dormClear, dormRoute } from "./dorm-path.js";
import { levels, stairAt } from "./dorm-plan.js";
import { hospitalPlan,hospitalLevelsFor,hospitalClear } from "./hospital-plan.js";
import { cancelDash } from "./ghost-powers.js";
import { cancelGhostInteraction } from "./ghost-interact.js";
import { cancelListen } from "./listen-perk.js";
import { clearBeamCharge } from "./light-rules.js";

export const HUNTER_HEARTS=4;
export const HUNTER_RESPAWN_SECONDS=10;
export const hunterHealth=()=>({hearts:HUNTER_HEARTS,respawnRemaining:0,deathSeq:0,respawnSeq:0,skillLock:INITIAL_SKILL_LOCK});
export const hunterDead=g=>g?.hearts===0;
const EPS=1e-9;

function clearActiveHunterState(game,g){
  asHunter(game,g,()=>clearBeamCharge(game));
  delete g.vault;delete g.breakWall;cancelMalphasCharge(g);clearVelcross(g,{interrupted:false});delete g.velcrossRecovery;clearShadow(g);cancelDash(g);cancelListen(g);cancelTrace(g,"interrupted",true);cancelGhostInteraction(g);
  Object.assign(g,{
    transit:null,active:false,wakeRemaining:0,power:0,goldTime:0,golden:false,rageTime:0,cloaked:false,
    frozen:false,beamCharge:0,beamHold:0,beamRest:0,beamResisting:false,stun:0,stunRest:0,delay:0,
    attack:null,victim:null,windup:0,motion:0,motionX:0,motionZ:0,cloakTravel:0,cloakStepAge:0,
    routeTo:null,destination:null,trail:null,search:null,noises:[],heard:null,roam:null,roamClock:0,
    roamRest:0,patrolScan:0,patrol:0,huntRest:0,rescueRecovery:false,crouch:false,
  });
}

export function damageHunter(game,g,amount){
  if(!g?.active||hunterDead(g)||![.5,1,1.5].includes(amount)||game.result)return false;
  g.hearts=Math.max(0,(Number.isFinite(g.hearts)?g.hearts:HUNTER_HEARTS)-amount);
  if(g.hearts===0){
    g.deathSeq=(g.deathSeq||0)+1;
    g.respawnRemaining=HUNTER_RESPAWN_SECONDS;
    clearActiveHunterState(game,g);
  }
  return true;
}

// Real authored shared circulation, on a legal floor and outside a stair
// flight, is enough to guarantee a reachable V2 respawn. Never pick a
// locked bedroom, a wall/furniture coordinate, or a player's location.
function dormRespawn(game,g,random){
  const reference={x:-8,z:-9.8,floor:2,v2:true};
  const candidates=[];
  for(const floor of levels)for(const [x,z] of [
    [-8,-9.8],[8,-9.8],[-8,9.8],[8,9.8],[-19,0],[19,0],[-18,10],[18,10],
    [-18,-14],[18,-14],[-2,-9.5],[2,-9.5],[-2,9.5],[2,9.5],
    [-9,-4],[-9,4],[9,-4],[9,4],
  ]){
    const p={x,z,floor,v2:true};
    if(!stairAt(p)&&dormClear(game,x,z,floor))candidates.push(p);
  }
  const players=Object.values(game.players).filter(p=>!p.eliminated&&!p.escaped);
  const other=hunters(game).filter(h=>h!==g&&h.active&&!hunterDead(h));
  for(const [personGap,hunterGap,oldGap] of [[8,5,4],[5,3,3],[2,2,2],[.8,.8,.6],[.6,.6,0]]){
    const safe=candidates.filter(p=>players.every(q=>distance(p,q)>=personGap)&&other.every(q=>distance(p,q)>=hunterGap)&&distance(p,g)>=oldGap);
    // Check A* only for a randomly selected eligible point, not every
    // candidate, keeping the release frame inexpensive on the room host.
    while(safe.length){const i=Math.min(safe.length-1,Math.floor(random()*safe.length)),p=safe.splice(i,1)[0];
      if(dormRoute(game,reference,p).length)return {...p};
    }
  }
  return null;
}

function classicRespawn(game,g,random){
  // Use the already validated ordinary room selection first, including
  // its live door/CCTV lock checks. Fallback corridors are authored walkable
  // navigation points, so even every closed bedroom still permits respawn.
  try{return hunterSpawnPoint(game,random,g);}catch{}
  const players=Object.values(game.players).filter(p=>!p.eliminated&&!p.escaped);
  const powered=game.stage!=="search",cctvOpen=cctvUnlocked(game);
  const candidates=[2,3].flatMap(floor=>[0,14.2].flatMap(x=>[-18,-15,-12,-9,-6,-3,0].map(z=>({x,z,floor}))))
    .filter(p=>clear(p.x,p.z,p.floor,powered,cctvOpen,game)&&Number.isFinite(walkingDistance({x:p.x,z:-9,floor:p.floor},p)));
  for(const [personGap,oldGap] of [[8,4],[4,3],[2,2],[.8,0],[.6,0]]){
    const safe=candidates.filter(p=>players.every(q=>distance(p,q)>=personGap)&&distance(p,g)>=oldGap);
    if(safe.length)return {...safe[Math.min(safe.length-1,Math.floor(random()*safe.length))]};
  }
  return null;
}

export function hunterRespawnPoint(game,g,random=Math.random){
  if(game.hospital){
    const candidates=hospitalLevelsFor(game.hospital).flatMap(f=>hospitalPlan(game.hospital,f).rooms.map(r=>r.station)).filter(p=>hospitalClear(p.x,p.z,p.floor,game));
    const players=Object.values(game.players).filter(p=>!p.eliminated&&!p.escaped),other=hunters(game).filter(h=>h!==g&&h.active&&!hunterDead(h));
    for(const [personGap,hunterGap,oldGap] of [[8,5,4],[5,3,3],[2,2,2],[.8,.8,.6],[.6,.6,0]]){
      const safe=candidates.filter(p=>players.every(q=>distance(p,q)>=personGap)&&other.every(q=>distance(p,q)>=hunterGap)&&distance(p,g)>=oldGap);
      if(safe.length){const {x,z,floor}=safe[Math.min(safe.length-1,Math.floor(random()*safe.length))];return {x,z,floor};}
    }
    return null;
  }
  return game.dorm?dormRespawn(game,g,random):classicRespawn(game,g,random);
}

// Called for hunters who were dead at the beginning of a simulation
// slice, never for a just-inflicted lethal hit in that same slice.
// Cooldowns continue normally but limited perk uses remain spent.
export function tickHunterRespawn(game,g,dt,random=Math.random){
  if(!hunterDead(g)||game.result)return false;
  for(const key of ["recharge","perkRecharge","rageRecharge"])
    if(g[key]>0)g[key]=Math.max(0,g[key]-dt);
  g.respawnRemaining=Math.max(0,(g.respawnRemaining||0)-dt);
  if(g.respawnRemaining>EPS)return false;
  const at=hunterRespawnPoint(game,g,random);
  if(!at){
    // Never invent an invalid location in a future malformed map.
    // The current authored maps have reachable candidates.
    g.respawnRemaining=.025;return false;
  }
  Object.assign(g,at,{hearts:HUNTER_HEARTS,active:true,wakeRemaining:0,respawnRemaining:0,skillLock:practiceSandbox(game)?0:INITIAL_SKILL_LOCK,traceToken:0,
    respawnSeq:(g.respawnSeq||0)+1,yaw:random()*Math.PI*2,pitch:0,motion:0,motionX:0,motionZ:0});
  return true;
}
