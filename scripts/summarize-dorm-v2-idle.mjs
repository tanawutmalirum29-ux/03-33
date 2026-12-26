// Aggregate per-round Dorm idle observations, retaining both Hospital-style
// rounded mean fraction and exact/pooled percentages. Phase fractions are
// conditional on standing time observed in that phase.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const files=process.argv.slice(2);
if(!files.length)throw Error("Pass JSONL or JSONL.gz with idleObservation results");
const rows=files.flatMap(file=>{const b=readFileSync(file);return (file.endsWith(".gz")?gunzipSync(b):b).toString("utf8").trim().split("\n").filter(Boolean).map(line=>JSON.parse(line));});
if(!rows.length||rows.some(r=>!r.idleObservation))throw Error("Missing idle observation");
if(new Set(rows.map(r=>r.i)).size!==rows.length)throw Error("Duplicate scenario");
const rnd=n=>Math.round(n*100)/100;
const mean=a=>a.length?rnd(a.reduce((x,y)=>x+y,0)/a.length):null;
const total=a=>a.reduce((x,y)=>x+y,0);
function bucket(group,phase){
  const entries=group.map(r=>({humans:r.humans,o:phase?r.idleObservation.phases[phase]:r.idleObservation}));
  const observed=entries.filter(r=>r.o.standingPersonSeconds>0);
  const pooledStanding=total(entries.map(r=>r.o.standingPersonSeconds));
  const pooledIdle=total(entries.map(r=>r.o.idleNoTaskPersonSeconds));
  const summarizeMap=key=>{
    const keys=[...new Set(entries.flatMap(r=>Object.keys(r.o[key])))].sort();
    return Object.fromEntries(keys.map(k=>[k,{
      meanPersonSeconds:mean(entries.map(r=>r.o[key][k]||0)),
      meanSecondsPerInitialSurvivor:mean(entries.map(r=>(r.o[key][k]||0)/r.humans)),
      percentOfStandingTime:pooledStanding?rnd(100*total(entries.map(r=>r.o[key][k]||0))/pooledStanding):null
    }]));
  };
  return {rounds:group.length,roundsWithStandingInPhase:observed.length,
    meanStandingPersonSeconds:mean(entries.map(r=>r.o.standingPersonSeconds)),
    meanUnassignedPersonSeconds:mean(entries.map(r=>r.o.unassignedPersonSeconds)),
    meanIdleNoTaskPersonSeconds:mean(entries.map(r=>r.o.idleNoTaskPersonSeconds)),
    meanIdleSecondsPerInitialSurvivor:mean(entries.map(r=>r.o.idleNoTaskPersonSeconds/r.humans)),
    pooledIdleSecondsPerInitialSurvivor:rnd(pooledIdle/total(entries.map(r=>r.humans))),
    meanIdleSecondsPerInitialSurvivorIfPhaseReached:mean(observed.map(r=>r.o.idleNoTaskPersonSeconds/r.humans)),
    hospitalMeanIdlePercent:mean(observed.map(r=>100*r.o.idleNoTaskFraction)),
    exactMeanRoundIdlePercent:mean(observed.map(r=>100*r.o.idleNoTaskFractionExact)),
    pooledIdlePercent:pooledStanding?rnd(100*pooledIdle/pooledStanding):null,
    meanRouteReadyBeforeGatePersonSeconds:mean(entries.map(r=>r.o.routeReadyBeforeGatePersonSeconds)),
    meanCategoryBalanceError:mean(entries.map(r=>r.o.categoryBalanceError)),
    meanStationaryBalanceError:mean(entries.map(r=>r.o.stationaryBalanceError)),
    categories:summarizeMap("categories"),stationaryReasons:summarizeMap("stationaryReasons")};
}
const group=items=>({overall:bucket(items),phases:{"main-case":bucket(items,"main-case"),"escape-phase":bucket(items,"escape-phase")}});
console.log(JSON.stringify({scenarios:rows.length,definition:"standing post-tick, motion < 0.1 and no objective allocation; detailed categories separate",all:group(rows),
  byHumanCount:Object.fromEntries([...new Set(rows.map(r=>r.humans))].sort().map(n=>[n,group(rows.filter(r=>r.humans===n))])),
  byResult:Object.fromEntries([...new Set(rows.map(r=>r.result))].sort().map(n=>[n,group(rows.filter(r=>r.result===n))]))},null,2));
