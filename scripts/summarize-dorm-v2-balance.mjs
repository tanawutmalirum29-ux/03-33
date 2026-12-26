// Summarize the raw, per-round JSONL emitted by check-dorm-v2-balance.mjs.
// Accept any number of disjoint seed shards, preserving failures and caps.
import { readFileSync } from "node:fs";
const paths=process.argv.slice(2);
if(!paths.length)throw Error("Pass one or more JSONL result files");
const rows=paths.flatMap(path=>readFileSync(path,"utf8").trim().split("\n").filter(Boolean).map(line=>JSON.parse(line)));
if(!rows.length)throw Error("No completed rounds");
const ids=new Set();
for(const row of rows){if(ids.has(row.i))throw Error("Duplicate scenario: "+row.i);ids.add(row.i);}
const count=rows.length,rounded=x=>Math.round(x*100)/100,mean=values=>values.length?rounded(values.reduce((a,b)=>a+b,0)/values.length):null;
const counts=(rows,key)=>rows.reduce((a,b)=>(a[key(b)]=(a[key(b)]||0)+1,a),{});
const stats=c=>{
 const wins=c.filter(r=>r.result==="won"),escapes=c.map(r=>r.firstEscape).filter(Number.isFinite);
 return {rounds:c.length,wins:wins.length,losses:c.filter(r=>r.result==="lost").length,other:c.length-wins.length-c.filter(r=>r.result==="lost").length,
  winPercent:rounded(wins.length/c.length*100),earliestEscape:escapes.length?Math.min(...escapes):null,meanFirstEscape:mean(escapes),
  meanRoundElapsed:mean(c.map(r=>r.elapsed)),meanWinElapsed:mean(wins.map(r=>r.elapsed)),meanTaskCount:mean(c.map(r=>r.taskCount)),catches:c.reduce((sum,r)=>sum+(r.catches||0),0)};
};
const grouped=(key)=>Object.fromEntries(Object.keys(counts(rows,key)).sort().map(value=>[value,stats(rows.filter(r=>String(key(r))===String(value)))]));
const durations=rows.flatMap(r=>(r.completedFinalAttempts||r.activityDurations||[]));
console.log(JSON.stringify({
 scenarios:count,firstScenario:Math.min(...ids),lastScenario:Math.max(...ids),allHuntsStarted:rows.every(r=>r.startedHunt),
 ...stats(rows),gateViolations:rows.filter(r=>r.firstEscape!=null&&r.firstEscape<557).length,
 byHumanCount:grouped(r=>r.humans),byDifficulty:grouped(r=>r.difficulty),byGhost:grouped(r=>r.ghostType),
 byScenarioGroup:grouped(r=>[r.humans,r.ghostType,r.difficulty].join("/")),
 firstRoutes:counts(rows.filter(r=>r.route),r=>r.route),
 individualRoutes:counts(rows.flatMap(r=>r.escapeRoutes||[]),r=>r),
 completedFinalAttempts:Object.fromEntries([...new Set(durations.map(d=>d.task))].sort().map(task=>{
  const values=durations.filter(d=>d.task===task).map(d=>d.seconds);
  return [task,{n:values.length,meanSeconds:mean(values)}];
 })),
 minGhostTravelMeters:Math.min(...rows.map(r=>r.ghostTravel)),minSurvivorTravelMeters:Math.min(...rows.map(r=>r.playerTravel)),
 averageCaseWallSeconds:mean(rows.map(r=>r.wallMs/1000))
},null,2));
