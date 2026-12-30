// Actual native spawn selection, without teleport or injected enemy coordinates.
// Run in old/new source with same seed. --require-ready also validates the skill.
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {roundSpawnClear,spawnDistance,ROUND_HUNTER_GAP} from "../src/round-spawn.js";
import {inShadowZone,findShadowEntry} from "../src/shadow-zone.js";
import {useShadow,shadowActive} from "../src/shadow-skill.js";
const required=process.argv.includes("--require-ready");
const rnd=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/2**32);
for(const map of ["dorm","hospital"])for(const scope of ["compact","standard","large","full"]){
 const count={compact:2,standard:4,large:6,full:8}[scope];
 for(let seed=1;seed<=30;seed++){
  const game=newGame(Array.from({length:count},(_,i)=>i),{...(map==="hospital"?{map:"hospital"}:{dormV2:true}),mapScope:scope,ghostType:"shadow",spawnRandom:rnd(seed),questEnabled:true});
  const h=game.ghost,at={x:h.x,z:h.z,floor:h.floor},on=inShadowZone(game,h),near=on||!!findShadowEntry(game,h);
  assert(roundSpawnClear(game,h));const minGap=Math.min(...Object.values(game.players).map(p=>spawnDistance(h,p)));assert(minGap>=ROUND_HUNTER_GAP);
  if(required){assert(near);Object.assign(h,{active:true,wakeRemaining:0,skillLock:30,delay:0,stun:0,recharge:0});assert(useShadow(game,h));assert(shadowActive(h));assert.equal(h.recharge,0);}
  console.log(JSON.stringify({map,scope,seed,at,on,near,minGap,starts:Object.values(game.players).map(p=>[p.x,p.z,p.floor,p.yaw])}));
 }
}
