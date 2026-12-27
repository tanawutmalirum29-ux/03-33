import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {actionAt} from "../src/story.js";
import {questView,questBotRequest} from "../src/quest-work.js";
import {hospitalDependencyTasks,hospitalTaskId,hospitalTaskLockReason,hospitalQuestOverview,hospitalCaseComplete,hospitalVerificationTier,hospitalQuestSpecs,caseTotal,currentTasks,escapeTasks,chapters,caseChapter} from "../src/hospital.js";
import {hospitalClear} from "../src/hospital-plan.js";

const dt=.05,idle=(use=false)=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use});
const game=(n=1)=>newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5});
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const caseId=(c,i)=>"hospital:chapter:"+c+":"+i;
const node=(g,c,i)=>hospitalDependencyTasks(g.hospital).find(n=>n.id===caseId(c,i));
const status=(g,c,i)=>hospitalQuestOverview(g).find(q=>q.id===caseId(c,i))?.status;
function stepAll(g,slots=Object.keys(g.players)){
  step(g,Object.fromEntries(slots.map(slot=>[slot,idle(questView(g,g.players[slot])?questBotRequest(g,g.players[slot]):false)])),dt);
}
function begin(g,slot,q){
  const p=g.players[slot];put(p,q);const expected=hospitalTaskId(g,q);
  step(g,Object.fromEntries(Object.keys(g.players).map(id=>[id,idle(String(id)===String(slot)?true:questView(g,g.players[id])?questBotRequest(g,g.players[id]):false)])),dt);
  assert.equal(questView(g,p)?.id,expected,JSON.stringify({q,action:actionAt(g,p),id:expected,log:g.hospital.log}));
}
function solve(g,slot,q){
  begin(g,slot,q);
  for(let i=0;i<1000&&questView(g,g.players[slot]);i++)stepAll(g);
  assert.equal(questView(g,g.players[slot]),null,"quest must finish");
}
function ready(g,slot,c,i){return currentTasks(g,g.players[slot]).includes(node(g,c,i).task);}
function logHas(g,c,i){return g.hospital.log.some(([a,b])=>a===c&&b===i);}
function solveNode(g,c,i,slot=0){
  if(!logHas(g,c,i)){
    const n=node(g,c,i);
    for(const req of n.requires){
      const [, ,a,b]=req.split(":");solveNode(g,Number(a),Number(b),slot);
    }
    if(n.task.kind==="panel"){
      for(let f=0;f<2;f++){
        if(g.installed<=f){
          if(!g.players[slot].items.some(q=>q.type==="fuse"))throw Error("panel requires physical fuse; use power helper");
          solve(g,slot,n.task);
        }
      }
    }else solve(g,slot,n.task);
  }
}
function power(g){
  if(g.installed===2)return;
  if(!logHas(g,0,1))solve(g,0,node(g,0,1).task);
  for(let i=0;i<2;i++){
    if(!logHas(g,1,i))solve(g,0,node(g,1,i).task);
    if(g.installed<=i)solve(g,0,chapters[2][0]);
  }
}

// This explicitly audits the authored graph, not a simulated play result.
test("every fixed roster 22–64 has a unique acyclic graph and at least n independent initial ready jobs",()=>{
  for(let n=1;n<=8;n++)for(let seed=0;seed<4;seed++){
    const g=game(n),h=g.hospital,graph=hospitalDependencyTasks(h),done=new Set();
    assert.equal(graph.length,22+6*(n-1));assert.equal(caseTotal(h),graph.length);
    assert.equal(new Set(graph.map(q=>q.id)).size,graph.length);
    assert(graph.every(q=>hospitalClear(q.task.x,q.task.z,q.task.floor,g)));
    assert(currentTasks(g,g.players[0]).length>=n);
    const tier=n>=7?2:n===6?1:0;
    assert.equal(hospitalVerificationTier(h),tier);
    const supplemental=graph.filter(q=>q.index>=chapters[q.chapter].length);
    assert.equal(supplemental.length,6*(n-1));
    assert(supplemental.every(q=>(q.task.verificationTier||0)===tier&&q.task.workSeconds===20+7*tier));
    const specs=hospitalQuestSpecs(g);
    assert.equal(specs.filter(q=>q.verificationTier===tier&&tier>0).length,tier?6*(n-1):0);
    const send=graph.find(q=>q.id===caseId(8,0)),close=graph.find(q=>q.id===caseId(9,0));
    assert(supplemental.every(q=>!close.requires.includes(q.id)&&!send.requires.includes(q.id)&&!q.required));
    assert.equal(graph.filter(q=>q.required).length,22);
    assert(graph.filter(q=>q.required).every(q=>q.requires.every(id=>graph.find(n=>n.id===id).required)));
    for(let k=0;k<graph.length;k++){
      const next=graph.find(q=>!done.has(q.id)&&q.requires.every(id=>done.has(id)));
      assert(next,"dependency cycle");done.add(next.id);
    }
    if(n>1){removePlayer(g,n-1);assert.equal(caseTotal(h),graph.length);assert.equal(hospitalDependencyTasks(h).length,graph.length);assert.equal(hospitalVerificationTier(h),tier);}
  }
});

test("cross-chapter work unlocks from its own clue even while another chapter-1 actor is still working",()=>{
  const g=game(2),a=g.players[0],b=g.players[1];
  put(a,node(g,0,0).task);put(b,node(g,0,1).task);step(g,{0:idle(true),1:idle(true)},dt);
  assert.equal(g.hospital.chapter,0);assert.notEqual(questView(g,a).id,questView(g,b).id);
  for(let k=0;k<650&&!logHas(g,0,0);k++)stepAll(g);
  assert(logHas(g,0,0));assert(!logHas(g,0,1));assert(questView(g,b));
  assert.equal(g.hospital.chapter,0);
  assert(ready(g,0,3,0));assert(ready(g,0,3,2));assert(!ready(g,0,1,0));assert(!ready(g,0,3,1));
  begin(g,0,node(g,3,0).task);
  const view=stateFor(g,0);assert.equal(view.questWork,undefined);
  assert.equal(view.questView.id,caseId(3,0));assert.equal(questView(g,b).id,caseId(0,1));
  const other=stateFor(g,1);assert.equal(other.questView.id,caseId(0,1));assert.notEqual(view.questView.nonce,other.questView.nonce);
  const ghost=stateFor(g,8);assert.equal(ghost.questWork,undefined);assert.equal(ghost.questView,undefined);assert.equal(ghost.questOverview,undefined);
  assert.deepEqual(escapeTasks(g.hospital),[]);
});

test("live registry/CCTV require real dual fuse installation, offline ambulance does not; panel logs once across chapters",()=>{
  const g=game(4),p=g.players[0];
  solve(g,0,node(g,0,0).task);
  assert.equal(status(g,3,1),"locked");
  const cctv=hospitalDependencyTasks(g.hospital).find(q=>q.task.questType==="cctv"&&q.task.name==="CCTV");
  assert(cctv);assert.equal(hospitalQuestOverview(g).find(q=>q.id===cctv.id).status,"locked");
  put(p,node(g,3,1).task);assert.match(actionAt(g,p).text,/ไฟลิฟต์/);step(g,{0:idle(true)},dt);assert(!questView(g,p));
  solve(g,0,node(g,0,1).task);
  solve(g,0,node(g,1,0).task);
  assert.equal(p.items.filter(i=>i.type==="fuse").length,1);
  solve(g,0,chapters[2][0]);assert.equal(g.installed,1);assert(!logHas(g,2,0));assert(!ready(g,0,3,1));
  solve(g,0,node(g,1,1).task);solve(g,0,chapters[2][0]);
  assert.equal(g.installed,2);assert(logHas(g,2,0));assert.equal(g.hospital.log.filter(([c,i])=>c===2&&i===0).length,1);
  assert(ready(g,0,3,1));assert.equal(hospitalQuestOverview(g).find(q=>q.id===cctv.id).status,"open");
  assert.equal(g.hospital.chapter,3,"optional intake extras no longer block mandatory chapter progress");
  assert.deepEqual(escapeTasks(g.hospital),[]);
});

test("ordered bedside bells have true prerequisite chain, reject wrong station and preserve prior completed bell",()=>{
  const g=game(),h=g.hospital,p=g.players[0];
  solve(g,0,node(g,0,0).task);power(g);
  solveNode(g,4,2);solveNode(g,3,1);solveNode(g,3,3);
  const first=h.order[0],wrong=h.order[1];
  assert(ready(g,0,5,first));assert(!ready(g,0,5,wrong));
  put(p,node(g,5,wrong).task);assert.match(actionAt(g,p).text,/กริ่ง/);
  step(g,{0:idle(true)},dt);assert.equal(questView(g,p),null);
  solve(g,0,node(g,5,first).task);assert(logHas(g,5,first));
  assert(ready(g,0,5,wrong));assert(!ready(g,0,5,h.order[2]));
  put(p,node(g,5,h.order[2]).task);step(g,{0:idle(true)},dt);
  assert.equal(questView(g,p),null);assert(logHas(g,5,first));
  solve(g,0,node(g,5,wrong).task);solve(g,0,node(g,5,h.order[2]).task);
  assert.deepEqual(h.log.filter(([c,i])=>c===5&&i<3).map(([,i])=>i),h.order);
  assert(ready(g,0,6,0));
});

test("real host checkpoint completion across 22 and 64 roster tasks unlocks routes only once and rejects corrupt log",()=>{
  for(const n of [1,8]){
    const g=game(n),h=g.hospital;
    let peak=0;
    for(let tick=0;tick<26000&&!hospitalCaseComplete(h)&&!g.result;tick++){
      const inUse=new Set(Object.values(g.questWork?.sessions||{}).map(q=>q.id));
      const inputs={};
      for(const [slot,p] of Object.entries(g.players)){
        const active=questView(g,p);
        if(active){inputs[slot]=idle(questBotRequest(g,p));continue;}
        // Fixture positions only: real host validates every station and
        // active pulse; no log manipulation or completion bypass.
        const tasks=currentTasks(g,p).filter(q=>q.kind!=="pickup");
        const t=tasks.find(q=>!inUse.has(hospitalTaskId(g,q)));
        if(t){put(p,t);inUse.add(hospitalTaskId(g,t));inputs[slot]=idle(true);}
        else inputs[slot]=idle();
      }
      step(g,inputs,dt);
      peak=Math.max(peak,Object.keys(g.questWork?.sessions||{}).length);
      if(!hospitalCaseComplete(h))assert.deepEqual(escapeTasks(h),[]);
    }
    assert(hospitalCaseComplete(h),JSON.stringify({n,chapter:h.chapter,log:h.log,remaining:g.seconds,result:g.result,installed:g.installed}));
    assert.equal(h.log.filter(([c,i])=>i<chapters[c].length).length,22);assert.equal(new Set(h.log.map(x=>x.join(":"))).size,h.log.length);
    assert.equal(h.chapter,10);assert.equal(escapeTasks(h).length,4);assert(peak>=n);
    const done=h.log.slice(),clone=structuredClone(h);clone.log=[...done.slice(0,-1),done[0]];assert(!hospitalCaseComplete(clone));
    clone.log=done.slice().reverse();assert(!hospitalCaseComplete(clone));
    clone.log=done.filter(([c,i])=>c!==9||i!==0);assert(!hospitalCaseComplete(clone));
    if(n===8)assert(h.log.some(([c],i)=>i>0&&c<h.log[i-1][0]),"parallel completion order crosses chapters");
  }
});
