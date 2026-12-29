// One seed, map and composition define a matched set. A role receives its
// team's result once, while the top-level totals count each match once.
import assert from "node:assert/strict";

export const sides=["survivors","hunter","control"];
export const maps=["dorm","hospital"];
export const scenarios=["contact","chase","kit","juke"];
export const over80=(success,count)=>count>0&&success*5>count*4;
export const gain=(value,baseline)=>baseline>0?(value-baseline)/baseline:null;
const sum=(items,read)=>items.reduce((n,item)=>n+(read(item)??0),0);
const count=(items,ok)=>items.filter(ok).length;
const matchId=m=>[m.map,m.i].join("/");
const fightId=f=>[f.map,f.job,f.type,f.scenario].join("/");
const trialId=t=>[t.map,t.role,t.k].join("/");
const byKey=(rows,key)=>new Map(rows.map(row=>[key(row),row]));
function distinct(rows,key,size){
  assert.equal(rows.length,size,"Missing or extra trials");
  const keyed=byKey(rows,key);
  assert.equal(keyed.size,size,"Duplicate trials");
  return keyed;
}

export function validateSuite({matches,fights,skills},jobs,ghosts){
  const ids=[...jobs,...ghosts];
  const pairs=[];
  for(const side of sides){
    const rounds=distinct(matches.filter(r=>r.expert===side),matchId,maps.length*ghosts.length);
    const duels=distinct(fights.filter(r=>r.expert===side),fightId,maps.length*jobs.length*ghosts.length*scenarios.length);
    for(const map of maps){
      const selected=[...rounds.values()].filter(r=>r.map===map);
      for(const id of jobs)assert.equal(count(selected,m=>m.roles.includes(id)),2,id+" lineup");
      for(const id of ghosts)assert.equal(count(selected,m=>m.type===id),1,id+" lineup");
      for(const id of ghosts)for(const job of jobs)for(const scenario of scenarios){
        const f=duels.get(fightId({map,job,type:id,scenario}));
        assert(f&&Number.isInteger(f.seed));
        assert(f.hitAt===undefined||Number.isFinite(f.hitAt)&&f.hitAt>0&&f.hitAt<=6);
      }
    }
    for(const m of rounds.values()){
      assert(["won","lost"].includes(m.result)&&m.seconds>0&&Number.isInteger(m.seed));
      assert.equal(m.roles.length,4);
      assert.equal(m.opponents.length,1);
      assert.equal(m.type,m.opponents[0].type);
      assert.deepEqual(m.roles,m.survivors.map(r=>r.job));
      assert.equal(m.start.length,5);
      for(const [x,z,floor,perk] of m.start)assert([x,z,floor].every(Number.isFinite)&&perk);
      for(const r of [...m.survivors,...m.opponents])assert(r.bot&&Number.isFinite(r.score));
      assert.equal(m.escaped,count(m.survivors,r=>r.status==="escaped"));
      assert.equal(m.winner,m.escaped>2?"survivors":m.escaped===2?"draw":"hunter");
      if(pairs.length){
        const reference=pairs[0].rounds.get(matchId(m));
        for(const k of ["seed","roles","type","start"])assert.deepEqual(m[k],reference[k],"Unpaired "+k);
      }
    }
    if(pairs.length)for(const [key,row] of duels)assert.equal(row.seed,pairs[0].duels.get(key).seed);
    pairs.push({rounds,duels});
  }
  assert.equal(matches.length,3*pairs[0].rounds.size);
  assert.equal(fights.length,3*pairs[0].duels.size);
  const n=maps.length*ids.length*4;
  assert.equal(skills.length,2*n);
  const expert=distinct(skills.filter(t=>t.level==="expert"),trialId,n);
  const hard=distinct(skills.filter(t=>t.level==="hard"),trialId,n);
  for(const map of maps)for(const role of ids)for(let k=0;k<4;k++){
    const id=trialId({map,role,k}),e=expert.get(id),h=hard.get(id);
    assert(e&&h&&e.seed===h.seed&&e.opponent===h.opponent,"Unpaired skill "+id);
    for(const t of [e,h])assert(typeof t.success==="boolean"&&typeof t.trigger==="boolean");
  }
}

export function roleStats({matches,skills,fights},role,side,map="all"){
  const human=side==="survivors";
  const onMap=row=>map==="all"||row.map===map;
  const actor=m=>human?m.survivors.find(r=>r.job===role):m.opponents.find(r=>r.type===role);
  const rounds=matches.filter(m=>onMap(m)&&actor(m));
  const control=byKey(rounds.filter(m=>m.expert==="control"),matchId);
  const tested=rounds.filter(m=>m.expert===side);
  const pair=tested.map(m=>({m,a:actor(m),b:actor(control.get(matchId(m)))}));
  const duels=fights.filter(f=>onMap(f)&&(human?f.job:f.type)===role);
  const drills=skills.filter(t=>onMap(t)&&t.role===role);
  function rate(rows,ok){
    const success=count(rows,ok);
    return {success,n:rows.length,pass:over80(success,rows.length)};
  }
  const outcome=m=>m.winner===side;
  const evade=f=>human?f.hitAt==null:f.hitAt!=null;
  // No need to spend a healthy anchor if the challenger never dealt damage.
  // Keep these rows in the activation rate and report the missing opportunities.
  const opportunity=t=>role!=="kairos"||t.firstHit!=null||t.success;
  const x=drills.filter(t=>t.level==="expert"),y=drills.filter(t=>t.level==="hard");
  const value=sum(pair,r=>r.a.score),baseline=sum(pair,r=>r.b.score);
  const challenges=duels.filter(f=>f.expert===side);
  const won=rate(tested,outcome),ties=count(tested,m=>m.winner==="draw");
  return {role,side,won,ties,losses:won.n-won.success-ties,controlWins:rate([...control.values()],outcome),
    personal:human?rate(pair,r=>r.a.status==="escaped"):null,
    score:value,baseline,gain:gain(value,baseline),better:rate(pair,r=>r.a.score>r.b.score),
    fight:rate(challenges,evade),fightControl:rate(duels.filter(f=>f.expert==="control"),evade),
    byScenario:Object.fromEntries(scenarios.map(id=>[id,rate(challenges.filter(f=>f.scenario===id),evade)])),
    triggered:rate(x,t=>t.trigger),skill:rate(x.filter(opportunity),t=>t.success),
    skillControl:rate(y.filter(opportunity),t=>t.success),noOpportunity:count(x,t=>!opportunity(t))};
}
