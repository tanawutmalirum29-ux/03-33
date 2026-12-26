// Extra QA metrics for controlled route policy and AI resource/rescue tests.
// Each row is a real host simulation; route wins are conditional on reaching
// the report, not a human head-to-head win-rate claim.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const files=process.argv.slice(2);
if(!files.length)throw Error("Pass JSONL or JSONL.gz");
const rows=files.flatMap(file=>{const b=readFileSync(file);return (file.endsWith(".gz")?gunzipSync(b):b).toString("utf8").trim().split("\n").filter(Boolean).map(line=>JSON.parse(line));});
const key=r=>[r.routePolicy||"natural",r.i].join(":");
if(!rows.length||new Set(rows.map(key)).size!==rows.length)throw Error("No cases or duplicate route/seed");
const rnd=n=>Math.round(n*100)/100, sum=a=>a.reduce((x,y)=>x+y,0);
const mean=a=>a.length?rnd(sum(a)/a.length):null;
const counter=(arr,key)=>arr.reduce((a,b)=>(a[key(b)]=(a[key(b)]||0)+1,a),{});
function stats(group){
 const wins=group.filter(r=>r.result==="won"),reported=group.filter(r=>r.milestones?.report!=null),
  escaped=wins.filter(r=>r.firstEscape!=null),actors=group.flatMap(r=>r.actorStats||[]),encounters=group.map(r=>r.rescueStats||{});
 const resources=Object.fromEntries(["workStarts","workCompleted","workInterrupted","workSeconds","rescueSeconds","downSeconds","hideSeconds","defenselessSeconds","lightlessSeconds","wardlessSeconds","newLights","newWards","wardSpent","wardHits"].map(k=>[k,rnd(sum(actors.map(p=>p[k]||0)))]));
 return {rounds:group.length,wins:wins.length,losses:group.filter(r=>r.result==="lost").length,caps:group.filter(r=>!["won","lost"].includes(r.result)).length,
  winPercent:rnd(100*wins.length/group.length),reachedReport:reported.length,conditionalWinAfterReport:reported.length?rnd(100*wins.filter(r=>r.milestones?.report!=null).length/reported.length):null,
  meanWinSeconds:mean(wins.map(r=>r.elapsed)),meanFirstEscape:mean(escaped.map(r=>r.firstEscape)),earliestEscape:escaped.length?Math.min(...escaped.map(r=>r.firstEscape)):null,
  earlyEscapes:group.filter(r=>r.firstEscape!=null&&r.firstEscape<557).length,
  wrongForcedEscape:group.filter(r=>r.routePolicy!=="natural"&&(r.escapeRoutes||[]).some(k=>r.routePolicy!==k)).length,
  meanReportToFirstEscape:mean(escaped.filter(r=>r.milestones?.report!=null).map(r=>r.firstEscape-r.milestones.report)),
  capturesAfterReport:sum(reported.map(r=>r.catches-r.catchesAtReport)),
  firstRoutes:counter(escaped,r=>r.route),individualRoutes:counter(group.flatMap(r=>r.escapeRoutes||[]),route=>route),
  downs:sum(encounters.map(r=>r.downs||0)),rescues:sum(encounters.map(r=>r.saved||0)),expired:sum(encounters.map(r=>r.expired||0)),
  meanDrawersOpened:mean(group.map(r=>r.drawersOpened).filter(Number.isFinite)),actorCount:actors.length,resources};
}
const policies=[...new Set(rows.map(r=>r.routePolicy||"natural"))];
const grouped=(group,key)=>Object.fromEntries([...new Set(group.map(key))].sort().map(k=>[k,stats(group.filter(r=>key(r)===k))]));
const overall=Object.fromEntries(policies.map(policy=>{
  const group=rows.filter(r=>(r.routePolicy||"natural")===policy);
  return [policy,{overall:stats(group),byHumanCount:grouped(group,r=>r.humans),byGhost:grouped(group,r=>r.ghostType),byDifficulty:grouped(group,r=>r.difficulty)}];
}));
const seeds=new Map();
for(const r of rows){
  const sig=JSON.stringify([r.milestones?.report??null,r.catchesAtReport??null,r.drawersAtReport??null]);
  const set=seeds.get(r.i)||new Set();set.add(sig);seeds.set(r.i,set);
}
console.log(JSON.stringify({scenarios:rows.length,policies,preReportSignatureMismatches:[...seeds].filter(([,s])=>s.size>1).map(([id])=>id),byPolicy:overall},null,2));
