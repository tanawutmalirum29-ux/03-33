// Compare exact deterministic seed cohorts across two full host simulations.
// Supports JSONL and .gz. Report observed outcome transition, not human rates.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const [baselineFile,candidateFile]=process.argv.slice(2);
if(!baselineFile||!candidateFile)throw Error("usage: node scripts/compare-dorm-v2-balance.mjs baseline.jsonl.gz candidate.jsonl.gz");
function load(path){
 const b=readFileSync(path),rows=(path.endsWith(".gz")?gunzipSync(b):b).toString("utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
 const map=new Map(rows.map(r=>[r.i,r]));
 if(map.size!==rows.length)throw Error("duplicate scenario ID");
 return map;
}
const a=load(baselineFile),b=load(candidateFile);
if(a.size!==b.size)throw Error("different cohort sizes");
const pairs=[...a].map(([i,old])=>{
 const next=b.get(i);
 if(!next||["seed","humans","ghostType","difficulty"].some(k=>old[k]!==next[k]))throw Error("unmatched seed/scenario "+i);
 return {i,old,next};
});
const round=v=>Math.round(v*100)/100;
const distribution=items=>{
 const sorted=[...items].sort((x,y)=>x-y);
 if(!sorted.length)return {n:0,mean:null,median:null,p90:null,min:null,max:null};
 return {n:sorted.length,mean:round(sorted.reduce((x,y)=>x+y,0)/sorted.length),median:round(sorted[Math.floor((sorted.length-1)*.5)]),
  p90:round(sorted[Math.floor((sorted.length-1)*.9)]),min:round(sorted[0]),max:round(sorted.at(-1))};
};
function stats(rows){
 const wins=rows.filter(r=>r.result==="won");
 return {n:rows.length,wins:wins.length,losses:rows.filter(r=>r.result==="lost").length,caps:rows.filter(r=>!["won","lost"].includes(r.result)).length,
  winPercent:round(wins.length/rows.length*100),gateViolations:rows.filter(r=>r.firstEscape!=null&&r.firstEscape<557).length,
  winsInTargetWindow:wins.filter(r=>r.elapsed>=720&&r.elapsed<=1020).length,
  winsAfter720:wins.filter(r=>r.elapsed>=720).length,
  winsLastTaskBeforeGate:wins.filter(r=>r.lastProgress<557).length,
  lossesAllRoutesPrepared:rows.filter(r=>r.result==="lost"&&["front","rear","fire"].every(k=>r.tasks.includes(k))).length,
  elapsed:distribution(rows.map(r=>r.elapsed)),winElapsed:distribution(wins.map(r=>r.elapsed)),
  winLastProgress:distribution(wins.map(r=>r.lastProgress)),
  gapFromLastProgressToFirstEscape:distribution(wins.filter(r=>r.firstEscape!=null).map(r=>Math.max(0,r.firstEscape-r.lastProgress))),
  firstEscapes:distribution(rows.map(r=>r.firstEscape).filter(Number.isFinite))};
}
function compare(group){
 const old=group.map(r=>r.old),next=group.map(r=>r.next),both=group.filter(r=>r.old.result==="won"&&r.next.result==="won");
 const transitions={};
 for(const r of group){const key=r.old.result+"->"+r.next.result;transitions[key]=(transitions[key]||0)+1;}
 return {baseline:stats(old),candidate:stats(next),transitions,pairedBothWon:{
  n:both.length,elapsedDelta:distribution(both.map(r=>r.next.elapsed-r.old.elapsed)),lastProgressDelta:distribution(both.map(r=>r.next.lastProgress-r.old.lastProgress))
 }};
}
const grouped=key=>Object.fromEntries([...new Set(pairs.map(r=>key(r.old)))].sort().map(k=>[k,compare(pairs.filter(r=>key(r.old)===k))]));
console.log(JSON.stringify({scenarios:pairs.length,comparison:compare(pairs),byHumanCount:grouped(r=>r.humans),byDifficulty:grouped(r=>r.difficulty),byGhost:grouped(r=>r.ghostType)},null,2));
