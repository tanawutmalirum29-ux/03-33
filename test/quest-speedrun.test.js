import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {caseTotal,caseChapter,chapters,currentTasks,availableCaseTasks,hospitalCaseComplete,hospitalEscapePlans,hospitalQuestSpecs,hospitalDependencyTasks} from "../src/hospital.js";
import {questBotRequest,questView} from "../src/quest-work.js";
import {exit} from "../src/floor.js";
import {actionAt} from "../src/story.js";
const idle=(p,use=false)=>({yaw:p.yaw,pitch:p.pitch||0,forward:0,right:0,run:false,light:false,use});
const DT=.025;

// These are isolated adversarial station fixtures, NOT playthroughs. The
// survey script never moves actors by assignment. Here a known station setup
// exercises actual game.step/actionAt authority without hours of navigation.
function place(p,q){Object.assign(p,{x:q.x,z:q.z,floor:q.floor,yaw:0,pitch:0});}
function perform(game,slot,use=false){const inputs=Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,idle(p,String(id)===String(slot)?use:false)]));step(game,inputs,DT);}
function completeCheckpoint(game,slot){
 const initial=questView(game,game.players[slot]);assert(initial);
 let view=initial,elapsed=0;
 const bound=Math.ceil((initial.duration+2)/DT);
 for(let i=0;i<bound&&view&&view.stage===initial.stage;i++){
  perform(game,slot,questBotRequest(game,game.players[slot]));elapsed+=DT;view=questView(game,game.players[slot]);
 }
 assert(!view||view.stage===initial.stage+1,"legitimate checkpoint advanced");
 assert(elapsed>=initial.remaining-DT,"host pulsing—not packet burst—consumed real elapsed work: "+JSON.stringify({elapsed,remaining:initial.remaining,duration:initial.duration,initialStage:initial.stage,nextStage:view?.stage,session:!!view,result:game.result}));
 return view;
}

test("hospital authored counts 22..64, graph has distinct real station IDs, no early route progress",()=>{
 for(let n=1;n<=8;n++){
  const g=newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true});
  assert.equal(caseTotal(g.hospital),22+6*(n-1));
  assert.equal(chapters.reduce((sum,_,c)=>sum+caseChapter(g.hospital,c).length,0),caseTotal(g.hospital));
  assert(!hospitalCaseComplete(g.hospital));
  const specs=hospitalQuestSpecs(g);
  const mains=specs.filter(s=>s.chapter!=null);
  assert.equal(mains.length,caseTotal(g.hospital));
  assert.equal(new Set(specs.map(s=>s.id)).size,specs.length);
  assert(mains.every(s=>Number.isFinite(s.x)&&Number.isFinite(s.z)&&Number.isFinite(s.floor)&&s.seconds>0));
  assert(new Set(mains.map(s=>s.floor)).size>=3);
  assert(currentTasks(g).length>=n);
  // Isolated graph projection: every available task is unlocked by its
  // actual prerequisite log, not a mutable chapter number.
  const graph={...g.hospital,log:[],chapter:0,done:[]},nodes=hospitalDependencyTasks(graph),done=new Set();
  for(let k=0;k<nodes.length;k++){
   const open=availableCaseTasks(graph);
   const ready=nodes.filter(q=>!done.has(q.id)&&q.requires.every(id=>done.has(id)));
   assert(ready.length>0);
   assert(open.every(t=>ready.some(q=>q.task===t)||t.kind==="panel"&&graph.log.some(([c,i])=>c===1&&i<2)));
   const bells=open.filter(t=>t.questType==="bell");assert(bells.length<=1);
   const chosen=ready[0];done.add(chosen.id);graph.log.push([chosen.chapter,chosen.index]);
  }
  for(const plan of hospitalEscapePlans(g.hospital)){
   place(g.players[0],plan.exit);
   perform(g,0,true);
   assert.equal(g.result,"");
   assert.deepEqual(g.hospital.routeReadyAt,{});
   assert.deepEqual(g.hospital.routeProgress,{});
   assert.equal(g.hospital.log.length,0);
  }
 }
});
test("real host step refuses instant/wrong/stolen and stale quest commands; disconnect permits takeover",()=>{
 const g=newGame([0,1],{map:"hospital",questEnabled:true});
 // Security-only fixture isolates packet/ownership authority from combat;
 // complete-round survey leaves the real hunter wake timer untouched.
 g.ghost.wakeRemaining=600;
 const goal=currentTasks(g,g.players[0])[0];
 place(g.players[0],goal);place(g.players[1],goal);
 assert.equal(actionAt(g,g.players[0]).kind,"task");
 perform(g,0,true);
 const first=questView(g,g.players[0]);assert(first);
 const answer=first.options.find(o=>o.label===first.clueKey);assert(answer);
 const token="quest:"+first.nonce+":"+answer.value;
 perform(g,0,token);assert.equal(questView(g,g.players[0]).stage,0);
 perform(g,1,true);assert(!questView(g,g.players[1]));
 perform(g,1,token);assert(!questView(g,g.players[1]));
 assert.equal(g.hospital.log.length,0);
 // Idle beyond nominal duration cannot finish the work.
 for(let n=0;n<Math.ceil((first.duration+1)/DT);n++)perform(g,0);
 assert.equal(questView(g,g.players[0]).stage,0);
 assert.equal(questView(g,g.players[0]).remaining,first.duration);
 completeCheckpoint(g,0);
 const second=questView(g,g.players[0]);assert(second&&second.stage===1);
 perform(g,0,token);assert.equal(questView(g,g.players[0]).stage,1);
 const hidden=stateFor(g,1);
 assert(!("questWork" in hidden));assert(!hidden.questView);
 const initialCount=caseTotal(g.hospital);
 removePlayer(g,0);
 assert.equal(caseTotal(g.hospital),initialCount,"disconnect cannot reduce the authored case");
 perform(g,1,true);
 const takeover=questView(g,g.players[1]);assert(takeover&&takeover.stage===1);
 assert.notEqual(takeover.nonce,second.nonce);
 assert.equal(g.hospital.log.length,0);
 // The new owner completes the remaining actual checkpoints, waiting
 // through each host timer; the earlier checkpoint remains committed.
 for(let n=1;n<takeover.steps;n++){
  completeCheckpoint(g,1);
 }
 assert.equal(g.hospital.log.length,1);
 assert.equal(g.hospital.chapter,0);
 assert.notEqual(g.result,"won");
});
test("dorm early exit cannot be triggered while main quest is unfinished",()=>{
 const g=newGame([0],{map:"dorm",investigation:true,questEnabled:true});
 place(g.players[0],{...exit,floor:2});
 for(let n=0;n<5;n++)perform(g,0,n%2?"quest:invalid:confirm":true);
 assert.equal(g.stage,"search");assert.equal(g.result,"");assert.equal(g.installed,0);
});
