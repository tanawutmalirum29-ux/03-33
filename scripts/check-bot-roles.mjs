// node scripts/check-bot-roles.mjs --run <output-directory> [workers]
// --resume fills missing files from a checkpoint of the same game revision.
// Without a flag this validates an existing suite and rebuilds the report.
import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {spawn} from "node:child_process";
import {join,resolve} from "node:path";
import assert from "node:assert/strict";
import {jobs,ghosts} from "../src/abilities.js";
import {sides,maps,scenarios,validateSuite,roleStats} from "./role-metrics.mjs";

const args=process.argv.slice(2),resume=args[0]==="--resume",run=resume||args[0]==="--run";
if(run)args.shift();
assert(args[0],"Expected an output directory");
const out=resolve(args[0]),workers=Number(args[1]||2);
assert(Number.isInteger(workers)&&workers>0);
const queue=[];
const add=(name,file,params,env={})=>queue.push({path:join(out,name),file,params,env});
for(const map of maps){
  for(const side of sides)add("fights-"+side+"-"+map+".jsonl","check-expert-bots",["duel",map],{EXPERT_SIDE:side});
  add("skills-"+map+".jsonl","check-role-skills",["all",map]);
}
for(let i=0;i<6;i++)for(const map of maps)for(const side of sides){
  add([map,i,side].join("-")+".json","check-role-matches",[map,String(i),side]);
}
function execute({path,file,params,env}){
  return new Promise((done,fail)=>{
    const cp=spawn(process.execPath,[fileURLToPath(new URL("./"+file+".mjs",import.meta.url)),...params],
      {env:{...process.env,...env},stdio:["ignore","pipe","inherit"]});
    let text="";
    cp.stdout.setEncoding("utf8");cp.stdout.on("data",s=>text+=s);
    cp.on("error",fail);
    cp.on("close",code=>{
      if(code!==0)return fail(new Error("Failed "+path));
      try{
        writeFileSync(path+".part",text);
        renameSync(path+".part",path);
        done();
      }catch(e){fail(e);}
    });
  });
}
if(run){
  mkdirSync(out,{recursive:true});
  // A new run gets a fresh folder. Never mix snapshots from different builds.
  if(!resume)assert(!queue.some(x=>existsSync(x.path)),"Use a fresh output directory");
  const pending=queue.filter(x=>!existsSync(x.path));
  if(resume)console.error("Checkpoint",queue.length-pending.length,"files saved,",pending.length,"remaining");
  let next=0;
  await Promise.all(Array.from({length:Math.min(workers,pending.length)},async()=>{
    while(next<pending.length){
      const task=pending[next++];
      console.error("Running",task.path);await execute(task);
    }
  }));
}
const data={matches:[],skills:[],fights:[]};
for(const {path,file} of queue){
  const key=file==="check-role-matches"?"matches":file==="check-role-skills"?"skills":"fights";
  data[key].push(...readFileSync(path,"utf8").trim().split(/\r?\n/).map(line=>JSON.parse(line)));
}
const human=Object.keys(jobs),foe=Object.keys(ghosts);
validateSuite(data,human,foe);
const roles=Object.fromEntries(Object.entries({...jobs,...ghosts}).map(([id,{name,skill}])=>
  [id,{name,skill,side:human.includes(id)?"survivors":"hunter"}]));
const stats=["all",...maps].flatMap(map=>Object.entries(roles).map(([id,r])=>({map,...roleStats(data,id,r.side,map)})));
const report={roles,stats,...data};
const template=readFileSync(new URL("./role-report.html",import.meta.url),"utf8");
const payload=JSON.stringify(report).replaceAll("<","\\u003c");
writeFileSync(join(out,"report.html"),template.replace("/*BENCHMARK_DATA*/null",()=>payload));
const csv=(file,rows)=>{
  const keys=Object.keys(rows[0]);
  const line=row=>row.map(x=>'"'+String(x??"").replaceAll('"','""')+'"').join(",");
  writeFileSync(join(out,file),"\uFEFF"+[line(keys),...rows.map(r=>line(keys.map(k=>r[k])))].join("\r\n")+"\r\n");
};
const summarize=r=>({
  map:r.map,side:r.side,role:r.role,name:roles[r.role].name,
  teamWins:r.won.success,draws:r.ties,losses:r.losses,matches:r.won.n,escaped:r.personal?.success,
  controlWins:r.controlWins.success,score:r.score,controlScore:r.baseline,
  scoreChangePercent:r.gain==null?null:+(100*r.gain).toFixed(2),higherScorePairs:r.better.success,
  firstContactWins:r.fight.success,contacts:r.fight.n,controlContactWins:r.fightControl.success,
  ...Object.fromEntries(scenarios.map(s=>[s,r.byScenario[s].success])),
  triggered:r.triggered.success,drills:r.triggered.n,skillSuccess:r.skill.success,opportunities:r.skill.n,
  controlSkillSuccess:r.skillControl.success,controlOpportunities:r.skillControl.n,
  teamOver80:r.won.pass,contactOver80:r.fight.pass,skillOver80:r.skill.pass
});
csv("roles.csv",stats.map(summarize));
csv("matches.csv",data.matches.flatMap(m=>[...m.survivors,...m.opponents].map(r=>({
  map:m.map,seed:m.seed,expert:m.expert,winner:m.winner,escaped:m.escaped,time:m.seconds,work:m.work,
  role:r.job??r.type,name:roles[r.job??r.type].name,slot:r.slot,perk:r.perk,status:r.status,score:r.score,
  ...Object.fromEntries(["skill","questPercent","quests","delaySeconds","escapeChase","stop","rescue","heal","exitOpen","chaseSeconds","heartsHit","downs","deaths","interrupt"].map(k=>[k,r.performance[k]??0]))
}))));
csv("skills.csv",data.skills.map(t=>({map:t.map,role:t.role,level:t.level,k:t.k,seed:t.seed,opponent:t.opponent,
  triggered:t.trigger,success:t.success,opportunity:t.role!=="kairos"||t.firstHit!=null||t.success,
  castAt:t.castAt,successAt:t.successAt,firstHit:t.firstHit,exitRate:t.rate,source:t.firstLink,anchor:t.event?.kind,dollPlaced:t.placed})));
csv("fights.csv",data.fights.map(f=>Object.fromEntries(
  ["map","job","type","expert","scenario","seed","hitAt","skillAt","powerAt","swingAt","missAt","firstSwing","cutAt","backstepAt","wardAt","stunAt","stops"].map(k=>[k,f[k]]))));
console.log("Verified",data.matches.length,"matches,",data.fights.length,"contacts and",data.skills.length,"skill drills.");
for(const s of stats.filter(row=>row.map==="all"))console.log(s.role,
  [s.won,s.fight,s.skill].map(v=>v.success+"/"+v.n).join(" "),s.gain==null?"n/a":Math.round(s.gain*100)+"%");
