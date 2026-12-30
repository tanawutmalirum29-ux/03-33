// Controlled actual round setup with seed-matched solo/dual hunter starts.
// --require-ready activates Vesper with the existing initial lock untouched.
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {roundSpawnClear,spawnDistance,ROUND_HUNTER_GAP} from "../src/round-spawn.js";
import {inShadowZone,findShadowEntry} from "../src/shadow-zone.js";
import {useShadow,shadowActive} from "../src/shadow-skill.js";
const required=process.argv.includes("--require-ready"),rnd=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/2**32);
const at=p=>[p.x,p.z,p.floor,p.yaw];
for(const map of ["dorm","hospital"])for(const scope of ["compact","standard","large","full"])for(let seed=1;seed<=12;seed++)for(const mode of ["single","primary","secondary"]){
 const pair=mode!=="single",secondary=mode==="secondary",count=(seed-1)%8+1,slots=Array.from({length:count+1+Number(pair)},(_,i)=>i);
 const game=newGame(slots,{...(map==="hospital"?{map:"hospital"}:{dormV2:true}),mapScope:scope,questEnabled:true,ghostSlot:0,ghostType:secondary?"osman":"shadow",secondGhost:pair?{slot:1,type:secondary?"shadow":"osman"}:null,spawnRandom:rnd(seed)});
 const h=secondary?game.partner:game.ghost,other=pair?(secondary?game.ghost:game.partner):null,players=Object.values(game.players),near=inShadowZone(game,h)||!!findShadowEntry(game,h);
 const minGap=Math.min(...players.map(p=>spawnDistance(h,p))),otherGap=other?spawnDistance(h,other):null;
 assert(roundSpawnClear(game,h));assert(minGap>=ROUND_HUNTER_GAP);assert(otherGap==null||otherGap>=8);
 const start=at(h),otherStart=other?at(other):null;
 if(required){assert(near);Object.assign(h,{active:true,wakeRemaining:0,skillLock:30,delay:0,stun:0,recharge:0});assert(useShadow(game,h));assert(shadowActive(h));assert.equal(h.recharge,0);}
 console.log(JSON.stringify({map,scope,seed,mode,count,near,start,otherStart,starts:players.map(at),minGap,otherGap}));
}
