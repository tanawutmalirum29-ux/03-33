import test from "node:test";
import assert from "node:assert/strict";
import {over80,gain,roleStats,validateSuite} from "../scripts/role-metrics.mjs";

test("role benchmarks use a strict threshold and a defined score baseline",()=>{
  assert.equal(over80(4,5),false);
  assert.equal(over80(0,0),false);
  assert.equal(over80(5,6),true);
  assert.equal(gain(9,5),.8);
  assert.equal(gain(12,0),null);
});

test("roles count only matched teams, separate maps and do not award draws",()=>{
  const match=(map,expert,winner,score)=>({map,i:0,expert,winner,
    survivors:[{job:"runner",score,status:"escaped"}],opponents:[{type:"shadow",score:10}]});
  const matches=[match("dorm","control","hunter",50),match("dorm","survivors","draw",90),
    match("dorm","hunter","hunter",20),match("hospital","survivors","survivors",150),
    match("hospital","control","survivors",100)];
  const fights=["control","survivors","hunter"].map(expert=>({map:"dorm",expert,scenario:"chase",
    job:"runner",type:"shadow",hitAt:expert==="survivors"?undefined:3}));
  const rows={matches,skills:[],fights};
  const runner=roleStats(rows,"runner","survivors","dorm");
  assert.equal(runner.gain,.8);
  assert.equal(runner.ties,1);
  assert.equal(runner.won.success,0);
  assert.equal(runner.personal.success,1);
  assert.equal(runner.fight.success,1);
  assert.equal(runner.fightControl.success,0);
  assert.equal(roleStats(rows,"runner","survivors").won.n,2);
  const hunter=roleStats(rows,"shadow","hunter","dorm");
  assert.equal(hunter.fight.n,1);
  assert.equal(hunter.fight.success,1);
  assert.equal(hunter.won.success,1);
});

test("Kairos can arm without a chance to restore health",()=>{
  const skills=[{}, {firstHit:1,success:true},{firstHit:2}].map(t=>({role:"kairos",level:"expert",trigger:true,...t}));
  const s=roleStats({skills,matches:[],fights:[]},"kairos","survivors");
  assert.equal(s.noOpportunity,1);
  assert.equal(s.triggered.success,3);
  assert.deepEqual(s.skill,{success:1,n:2,pass:false});
});

test("the full report rejects incomplete or duplicated rounds",()=>{
  const data={matches:[],skills:[],fights:[]};
  assert.throws(()=>validateSuite(data,["runner"],["shadow"]),/Missing or extra/);
  data.matches=Array(2).fill({expert:"survivors",i:0,map:"dorm"});
  assert.throws(()=>validateSuite(data,["runner"],["shadow"]),/Duplicate/);
});
