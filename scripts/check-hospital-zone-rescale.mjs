// Actual roster-sized host match, no teleports, forced outcomes or hidden inputs.
import assert from "node:assert/strict";
import {newTeamRound,advanceRound} from "../src/team-round.js";
import {markArena,resolveScope,scopeName} from "../src/map-scope.js";
import {jobs,ghosts} from "../src/abilities.js";
import {characterName} from "../src/character-names.js";
import {recommendedBotPerk} from "../src/bot-loadout.js";
import {recommendedMinorPerks} from "../src/minor-perks.js";
import {hospitalCaseProgress} from "../src/hospital.js";
const [nArg,hArg,higher,side,blockArg="0"]=process.argv.slice(2),n=Number(nArg),h=Number(hArg),block=Number(blockArg);
const lower={normal:"easy",hard:"normal",expert:"hard"}[higher];
assert(Number.isInteger(n)&&n>=1&&n<=9&&[1,2].includes(h)&&n+h<=10&&lower&&["hunters","survivors"].includes(side)&&Number.isInteger(block)&&block>=0);
const map="hospital",scope=resolveScope("auto",n),pool=Object.keys(jobs).filter(r=>r!=="raven"),types=Object.keys(ghosts).filter(r=>!["velcross","malphas"].includes(r));
const roles=Array.from({length:n},(_,i)=>pool[(i+(n+block)*2)%pool.length]),foes=Array.from({length:h},(_,i)=>types[(n+block+i)%types.length]);
const survivorsLevel=side==="survivors"?higher:lower,huntersLevel=side==="hunters"?higher:lower;
const context={map,scope,survivors:n,hunters:h};
const perk=(team,role,level)=>recommendedBotPerk(team,role,{...context,level}),minor=(team,role,level)=>recommendedMinorPerks(team,role,{...context,level});
let seed=76401+n*100+h*10+block,s=seed;const original=Math.random;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/2**32);
try{
 const slots=roles.map((_,i)=>i),survivorBuilds=roles.map(role=>({role,perk:perk("survivors",role,survivorsLevel),minorPerks:minor("survivors",role,survivorsLevel)})),hunterBuilds=foes.map(role=>({role,perk:perk("hunters",role,huntersLevel),minorPerks:minor("hunters",role,huntersLevel)})),[first,second]=hunterBuilds;
 const game=newTeamRound(slots,{map,mapScope:"auto",dormV2:true,spawnRandom:Math.random,botSlots:slots,careers:roles,names:roles.map(characterName),
  humanPerks:survivorBuilds.map(x=>x.perk),humanMinorPerks:survivorBuilds.map(x=>x.minorPerks),selfRevive:true,
  ghostType:first.role,difficulty:huntersLevel,survivorsLevel,huntersLevel,ghostPerk:first.perk,ghostMinorPerks:first.minorPerks,
  secondGhost:h===2?{type:second.role,perk:second.perk,minorPerks:second.minorPerks}:null});
 markArena(game);assert.equal(scopeName(game.hospital),scope);assert.equal(Object.keys(game.players).length,n);
 const actors=[...Object.values(game.players),game.ghost,...(game.partner?[game.partner]:[])],start=actors.map(({x,z,floor,perk})=>[x,z,floor,perk]);assert.equal(actors.length,n+h);
 const caseTotal=hospitalCaseProgress(game.hospital).total,limit=game.seconds+30;
 for(let t=0;!game.result&&t<limit;t++){advanceRound(game,{},1);if(t%120===0)console.error(n,h,higher,side,block,t+1,hospitalCaseProgress(game.hospital).done,Math.round(performance.now()/1000));}
 assert(game.result&&game.roundOutcome,"Incomplete host match");
 const {winner,escaped,survivors,hunters:opponents}=game.roundOutcome;assert.equal(survivors.length+opponents.length,n+h);
 console.log(JSON.stringify({map,scope,n,h,higher,lower,side,block,seed,roles,foes,survivorBuilds,hunterBuilds,start,caseTotal,work:hospitalCaseProgress(game.hospital).done,winner,escaped,seconds:+game.team.time.toFixed(3),remainingSeconds:+game.seconds.toFixed(3),clockExpired:game.seconds<=0,survivors,opponents}));
}finally{Math.random=original}
