// Compare deterministic outputs against a pre-extraction baseline digest.
// Optional QA_BASE compares directly with a locally available Git revision.
// This is a seeded rule/view parity check, not a gameplay simulation.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {newGame} from "../src/game.js";
import {tasks} from "../src/dorm-quests.js";
import {hospitalQuestSpecs} from "../src/hospital.js";
import * as dorm from "../src/dorm-puzzles.js";
import * as quest from "../src/quest-work.js";
const base=process.env.QA_BASE;
const provenance="b301d684554a163d87c8615449097ed2a3122716";
const expected={dorm:"ef96aeeb3bfefd38605b126034eb3ce03349b9301f4f875ed60d5bc2e7e50bef",hospital:"3b8f11f563fa6cae227e9d5f0938ad7be8ff7abcf392ab732dd1ae29bb2d04f2"};
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const hash=()=>createHash("sha256");
const accumulate=(h,x)=>h.update(JSON.stringify(canonical(x))+"\n");
const old=async file=>{
 const code=execFileSync("git",["show",base+":src/"+file],{encoding:"utf8"}).replace(/from\s+["']\.\/([^"']+)["']/g,(_,name)=>"from "+JSON.stringify(pathToFileURL(path.resolve("src",name)).href));
 return import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
};
const od=base?await old("dorm-puzzles.js"):null,oq=base?await old("quest-work.js"):null;
const seeded=(seed,fn)=>{const prev=Math.random;let n=seed>>>0;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);try{return fn();}finally{Math.random=prev;}};
const game=seeded(199,()=>newGame([0],{map:"dorm",dormV2:true,questEnabled:true}));
const dormDigest=hash(),hospitalDigest=hash();
let boards=0,checkpoints=0;
for(const id of Object.keys(tasks)){
 const count=dorm.dormPlannedSteps(id);if(od)assert.equal(count,od.dormPlannedSteps(id),id);
 if(!count)continue;
 const after=seeded(51,()=>dorm.boardFor(game,id));
 if(od)assert.deepEqual(after,seeded(51,()=>od.boardFor(game,id)),id);
 accumulate(dormDigest,[id,after]);
 for(let phase=0;phase<count;phase++){
  const a=seeded(77+phase,()=>dorm.drillBoard(game,id,phase)),view=dorm.puzzleView(game,a,7);
  if(od){const b=seeded(77+phase,()=>od.drillBoard(game,id,phase));assert.deepEqual(a,b,id+" phase "+phase);assert.deepEqual(view,od.puzzleView(game,b,7),id+" phase view "+phase);}
  accumulate(dormDigest,[id,phase,a,view]);boards++;
 }
}
const h=seeded(193,()=>newGame([0,1,2,3,4,5,6,7],{map:"hospital",questEnabled:true}));
for(const s of hospitalQuestSpecs(h)){
 if(!quest.validQuestSpec(s))continue;
 const spec={...s,checkSight:false};
 const create=()=>{const p={job:"runner",x:s.x,z:s.z,floor:s.floor,lives:2};return [{questEnabled:true,hospital:{},players:{0:p}},p];};
 const [ga,pa]=create();
 seeded(173,()=>quest.questAttempt(ga,pa,spec));
 const ta=ga.questWork.tasks[s.id],control=ga.questWork.sessions[0].control;
 const clean=v=>{const {nonce,...rest}=v;return rest;};
 const view=clean(quest.questView(ga,pa));
 if(oq){const [gb,pb]=create();seeded(173,()=>oq.questAttempt(gb,pb,spec));const tb=gb.questWork.tasks[s.id];
  assert.deepEqual(ta.checkpoints,tb.checkpoints,s.id+" recipe");
  assert.deepEqual(control,gb.questWork.sessions[0].control,s.id+" controls");
  assert.deepEqual(view,clean(oq.questView(gb,pb)),s.id+" view");}
 accumulate(hospitalDigest,[s.id,ta.checkpoints,control,view]);
 checkpoints++;
}
const digests={dorm:dormDigest.digest("hex"),hospital:hospitalDigest.digest("hex")};
if(!base)assert.deepEqual(digests,expected,"seeded output changed from the pre-extraction baseline");
console.log("MINIGAME_PARITY_PASS",JSON.stringify({base:base??provenance,dormPhases:boards,hospitalStations:checkpoints,digests}));
