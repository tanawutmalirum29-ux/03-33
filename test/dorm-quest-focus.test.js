import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {dormMission,objectives,recommendationObjectives,available,target,EARLIEST_ESCAPE,routes} from "../src/dorm-quests.js";
import {dormTaskClaims} from "../src/dorm-task-focus.js";
import {trackedMission,resetDormGuide} from "../src/dorm-ui.js";
import {solveDormView} from "../src/dorm-ai.js";
const idle={forward:0,right:0,run:false,light:false,yaw:0,pitch:0};
const dt=.025;
function world(n,bots=[]){
 const g=newGame(Array.from({length:n+2},(_,i)=>i),{dormV2:true,ghostSlot:n,secondGhost:{slot:n+1,type:"doll"},botSlots:bots,spawnRandom:()=>.38});
 g.ghost.wakeRemaining=g.partner.wakeRemaining=5000;
 return g;
}
function start(g,slot,id){
 const p=g.players[slot],at=target(g,id);
 Object.assign(p,at.stand,{yaw:Math.atan2(at.dx,at.dz),pitch:0});
 step(g,{[slot]:{...idle,yaw:p.yaw,use:true}},dt);
 assert.equal(p.work?.id,id,"real host board began");
 return p;
}
const choose=(g,slot)=>dormMission(g,g.players[slot]).id;
test("initial 1–8 real humans spread across distinct available objectives until scarce; host and guest agree",()=>{
 for(let n=1;n<=8;n++){
  const g=world(n),list=objectives(g);
  const ids=Object.keys(g.players).map(id=>choose(g,id));
  assert(ids.every(id=>available(g,id)));
  assert.equal(new Set(ids).size,Math.min(n,list.length));
  for(let i=0;i<n;i++){
   const snapshot=stateFor(g,i);
   assert.equal(choose(snapshot,i),ids[i]);
   assert.equal(trackedMission(snapshot,snapshot.players[i]).id,ids[i]);
  }
  assert.equal(stateFor(g,n).dormTaskClaims,undefined);
  assert.equal(stateFor(g,n+1).dormTaskClaims,undefined);
 }
});
test("real board owner is respected, own work beats focus, abandoning unlocks recommendation immediately",()=>{
 const g=world(3),id=choose(g,0),p=start(g,1,id);
 assert.equal(dormMission(g,p,"spare").id,id);
 assert.notEqual(choose(g,0),id);
 assert.notEqual(dormMission(g,g.players[0],id).id,id);
 let snap=stateFor(g,0);
 assert.deepEqual(snap.dormTaskClaims,[[1,id,1]]);
 assert.notEqual(choose(snap,0),id);
 assert.equal(stateFor(g,3).dormTaskClaims,undefined);
 assert.equal(stateFor(g,4).dormTaskClaims,undefined);
 const work=p.work;step(g,{1:{...idle,yaw:p.yaw,work:{session:work.session,step:work.step,button:-1}}},dt);
 assert(!p.work);assert(available(g,id));
 assert.equal(stateFor(g,0).dormTaskClaims,undefined);
 assert.equal(choose(g,0),id);
 start(g,0,id);
 // Actual movement interrupts the board, no fake task lock.
 step(g,{0:{...idle,yaw:g.players[0].yaw,forward:.5}},dt);
 assert(!g.players[0].work);assert.equal(choose(g,0),id);
});
test("actual bot navigation claims avoid clashes, danger releases claim, disconnect clears and reconnect view agrees",()=>{
 for(let n=2;n<=8;n++){
  const bots=Array.from({length:n-1},(_,i)=>i+1),g=world(n,bots);
  step(g,{},dt);
  const claimed=dormTaskClaims(g,id=>available(g,id));
  assert(claimed.length>0,"actual controller followed a public task");
  const free=objectives(g).filter(id=>!claimed.some(row=>row[1]===id));
  if(free.length)assert(free.includes(choose(g,0)));
  assert.deepEqual(stateFor(g,0).dormTaskClaims,claimed);
  assert.equal(stateFor(g,n).dormTaskClaims,undefined);
  assert.equal(stateFor(g,n+1).dormTaskClaims,undefined);
  const [slot,id]=claimed[0],bot=g.players[slot];
  // Real visible attacker after the countdown: a bot interrupts to defend
  // or flee. No stale path reservation while it actually does other work.
  g.ghost.wakeRemaining=0;g.ghost.active=true;
  Object.assign(g.ghost,{x:bot.x,z:bot.z+.9,floor:bot.floor});
  bot.shield=0;
  step(g,{},dt);
  assert(!dormTaskClaims(g,k=>available(g,k)).some(row=>row[0]===slot&&row[1]===id));
  removePlayer(g,slot);
  const fresh=stateFor(g,0);
  assert(!fresh.dormTaskClaims?.some(row=>row[0]===slot));
  assert.equal(choose(fresh,0),choose(g,0));
 }
});
test("completed real host puzzle never remains the recommendation; last available task may be shared",()=>{
 const g=world(2),p=start(g,0,"tools");
 for(let i=0;i<4800&&p.work;i++){
   const packet=solveDormView(g,p,dt);
   step(g,{0:{...idle,yaw:p.yaw,...(packet?{work:packet}:{})}},dt);
 }
 assert(g.dorm.done.includes("tools"));assert(!p.work);
 assert.notEqual(choose(g,0),"tools");assert.notEqual(choose(g,1),"tools");
 // Set a deterministic pre-power fixture with all other initial tasks
 // finished, leaving only the actually available fuse panel.
 const one=world(4);
 one.dorm.done.push(...objectives(one),...routes.map(r=>r+"Key"));one.dorm.spares=1;
 assert.deepEqual(recommendationObjectives(one),["breaker"]);
 for(const slot of Object.keys(one.players))assert.equal(choose(one,slot),"breaker");
 start(one,2,"breaker");
 for(const slot of Object.keys(one.players))assert.equal(choose(one,slot),"breaker");
});
test("post-case exits recommend opening immediately, then identify a real open exit",()=>{
 const g=world(2);
 // Explicit post-case fixture; no minimum round-time gate.
 g.dorm.done.push("report",...routes.map(r=>r+"Key"));g.dorm.power=63;
 const before=trackedMission(g,g.players[0]);assert(routes.includes(before.id));
 assert.match(before.hint,/0 \/ 50 วิ/);
 for(const id of routes){
   g.exitOpenings[id]={elapsed:50,open:true,owner:null,point:target(g,id)};
   g.dorm.done.push(id);
 }
 const after=trackedMission(g,g.players[0]);assert(routes.includes(after.id));assert(available(g,after.id));assert.match(after.title,/หนีออกทาง/);
 resetDormGuide();
});
test("downed, eliminated, hidden or stale work cannot prevent the team from receiving unfinished task",()=>{
 const g=world(3),id=choose(g,0),p=start(g,1,id);
 for(const flag of ["downed","eliminated","hidden","escaped"]){
  p[flag]=flag==="downed"?{remaining:5}:true;
  assert(!dormTaskClaims(g,k=>available(g,k)).some(row=>row[0]===1));
  assert.equal(choose(g,0),id);
  p[flag]=flag==="downed"?null:false;
 }
});

test("a human who actually starts a board later in the same host tick wins over the earlier bot navigation claim",()=>{
 const g=world(3,[1]);step(g,{},dt);
 const intent=dormTaskClaims(g,k=>available(g,k)).find(row=>row[0]===1&&row[2]===0);
 assert(intent);const id=intent[1];
 start(g,2,id);
 const claims=stateFor(g,0).dormTaskClaims.filter(row=>row[1]===id);
 assert.deepEqual(claims,[[2,id,1]]);
 assert.notEqual(choose(g,0),id);
});

test("actual negotiated frame key/delta and reconnect carry only the current survivor task claims",async()=>{
 const {HospitalFrameSender,HospitalFrameReceiver}=await import("../src/frame-codec.js");
 const g=world(3,[2]);step(g,{},dt);
 const sender=new HospitalFrameSender(42),receiver=new HospitalFrameReceiver(42);
 const send=(s,r,at)=>{
   const frame=s.prepare(JSON.stringify({type:"frame",game:stateFor(g,0)}),at);
   assert(frame);assert(s.commit(frame,at));
   const result=r.receive(frame.packet);
   assert(result.message);if(result.ack)s.ack(result.ack);
   return {view:result.message.game,packet:frame.packet};
 };
 let first=send(sender,receiver,0);
 assert(first.view.dormTaskClaims?.some(row=>row[0]===2));
 assert.equal(choose(first.view,0),choose(g,0));
 removePlayer(g,2);
 const next=send(sender,receiver,50);
 assert.equal(next.view.dormTaskClaims,undefined);
 assert.equal(choose(next.view,0),choose(g,0));
 // The new connection starts with an independent recipient keyframe;
 // an earlier frame from the prior connection cannot resurrect a claim.
 const newcomer=new HospitalFrameReceiver(43),newSender=new HospitalFrameSender(43);
 assert(newcomer.receive(first.packet).stale);
 const joined=send(newSender,newcomer,100);
 assert.equal(joined.view.dormTaskClaims,undefined);
 assert.equal(choose(joined.view,0),choose(g,0));
});

test("occupied breaker no longer hides real available supply/route work, host and wire guest select same free board and map",async()=>{
 const {liveMapData}=await import("../src/live-minimap.js");
 const g=world(2);g.dorm.done.push("tools","spare","audit6");g.dorm.spares=1;
 // Primary list after completing prior supply contains just the breaker;
 // extra is another legal real board. Previously that board was hidden.
 assert.deepEqual(objectives(g),["breaker"]);assert(available(g,"extra"));
 const worker=start(g,1,"breaker");
 assert.deepEqual(stateFor(g,0).dormTaskClaims,[[1,"breaker",1]]);
 // The minimap is deliberately local to one floor. Stage the observer
 // at the supply board instead of assuming a fixed entrance spawn.
 const owner=g.players[0];Object.assign(owner,target(g,"extra").stand);
 const current=trackedMission(g,owner);
 assert.equal(current.id,"extra");assert.notEqual(current.id,worker.work.id);
 assert.equal(dormMission(g,owner,"breaker").id,"extra");
 const guest=JSON.parse(JSON.stringify(stateFor(g,0)));
 const snap=trackedMission(guest,guest.players[0]);assert.equal(snap.id,current.id);
 const map=liveMapData(guest,guest.players[0],snap);
 assert.equal(map.quest.find(q=>q.selected)?.id,current.id);
 assert(map.quest.some(q=>q.id==="breaker"&&!q.selected));
 // The suggested job is physically actionable, not an invented marker.
 start(g,0,current.id);assert.equal(trackedMission(g,g.players[0]).id,"extra");
 assert.equal(trackedMission(g,g.players[1]).id,"breaker");
});

test("if all free jobs have enroute claims, never choose an actively worked task while a legal unworked job remains",async()=>{
 const {markDormBotIntent}=await import("../src/dorm-task-focus.js");
 const g=world(3);
 g.dorm.done.push(...objectives(g),"tools","spare","extra","fireKey","rearKey");g.dorm.spares=1;
 assert.deepEqual(recommendationObjectives(g),["breaker","frontKey"]);
 start(g,1,"breaker");
 g.players[2].bot=true;
 markDormBotIntent(g.players[2],"frontKey",g.team.time);
 assert.deepEqual(dormTaskClaims(g,id=>available(g,id)),[[1,"breaker",1],[2,"frontKey",0]]);
 assert.equal(dormMission(g,g.players[0],"breaker").id,"frontKey");
 const guest=stateFor(g,0);assert.equal(dormMission(guest,guest.players[0]).id,"frontKey");
 // Intent recorded on a prior host tick is not a real current claim.
 g.team.time+=.025;
 assert.deepEqual(dormTaskClaims(g,id=>available(g,id)),[[1,"breaker",1]]);
});

test("no exhausted supply recommendation and exits remain actionable immediately after the case",()=>{
 const g=world(8);g.dorm.power=63;g.dorm.spares=0;
 assert(recommendationObjectives(g).every(id=>!["tools","spare","extra","breaker"].includes(id)));
 g.dorm.done.push("report",...routes,...routes.map(r=>r+"Key"));
 assert(routes.every(id=>recommendationObjectives(g).includes(id)));
 assert(routes.includes(trackedMission(g,g.players[0]).id));
});
