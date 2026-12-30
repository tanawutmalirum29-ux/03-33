import {dormRoute,dormClear,nextTurn} from "../src/dorm-path.js";
import {stairAt,stairFoot} from "../src/dorm-plan.js";
import {dormRoutes,target,done} from "../src/dorm-quests.js";
import {osmanState,cameraControl,osmanCaptureReady} from "../src/osman-world.js";
import {writeFileSync} from "node:fs";
import {recommendedMinorPerks} from "../src/minor-perks.js";
// Paired matches on the live bot host. No warps, injected inputs or forced wins.
// Adjacent tiers: <higher> <lower> <dorm|hospital> <0..5> <survivors|hunter|control> [seedBlock].
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {jobs,ghosts} from "../src/abilities.js";
import {completedWork} from "../src/dorm-quests.js";
import {hospitalCaseProgress} from "../src/hospital.js";
import {advanceRound} from "../src/team-round.js";
const [higher,lower,map,n,expert,block="0"]=process.argv.slice(2),i=Number(n);
assert(["normal:easy","hard:normal","expert:hard"].includes(higher+":"+lower));
const groups=[
 ["runner","medic","blind","guard"],
 ["novice","electrician","journalist","psychologist"],
 ["engineer","magician","roman","kairos"],
 ["magician","blind","electrician","medic"],
 ["guard","psychologist","kairos","engineer"],
 ["journalist","roman","runner","novice"]
];
const hunters=["warden","doll","cursedDoll","blackout","shadow","osman"];
assert(["dorm","hospital"].includes(map)&&Number.isInteger(i)&&groups[i]);
assert(["survivors","hunter","control"].includes(expert)&&/^\d+$/.test(block));
assert(Object.keys(jobs).every(job=>groups.flat().filter(id=>id===job).length===2));
assert.deepEqual(Object.keys(ghosts).sort(),hunters.slice().sort());
const seed=31001+i+Number(block)*20+(map==="hospital"?10:0),roles=groups[(i+Number(block))%6],type=hunters[i];
const original=Math.random;
let s=seed;
Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
  const options={map,mapScope:"auto",survivorCount:roles.length,hunterCount:1,
    survivorsLevel:expert==="survivors"?higher:lower,huntersLevel:expert==="hunter"?higher:lower,
    survivors:roles.map(role=>({role,minorPerks:recommendedMinorPerks("survivors",role)})),hunters:[{role:type,minorPerks:recommendedMinorPerks("hunters",type)}]};
  const game=createBotArena(options);
  const actors=[...Object.values(game.players),game.ghost];
  const start=actors.map(({x,z,floor,perk,minorPerks})=>[x,z,floor,perk,minorPerks??[]]);
  const limit=280;
  for(let seconds=0;!game.result&&seconds<limit;seconds++){
    advanceRound(game,{},1);
    if(seconds%120===0)console.error(map,i,expert,seconds+1,game.dorm?completedWork(game):hospitalCaseProgress(game.hospital).done,game.ghost.catches,Math.round(performance.now()/1000));
  }
  const g=game.ghost,S=osmanState(game),stair=stairAt(g);
  const routes=dormRoutes(game).map(id=>{const q=target(game,id).stand;return {id,open:done(game,id),goal:q,length:dormRoute(game,g,q).length,next:nextTurn(game,g,q)};});
  const cameras=S.cameras.map(c=>({id:c.id,point:cameraControl(c),ready:osmanCaptureReady(game,g,c.id),dist:c.floor===g.floor?Math.hypot(c.x-g.x,c.z-g.z):null}));
  console.log(JSON.stringify({time:game.team.time,pos:{x:g.x,z:g.z,floor:g.floor},stair,legal:dormClear(game,g.x,g.z,g.floor),roam:g.roam,trail:g.trail,world:S.world?.id,clock:S.clock,cooldown:S.cooldownUntil,channel:!!S.channel,routes,cameras,done:game.dorm.done,profile:game.dorm.profileId}));
}finally{Math.random=original;}
