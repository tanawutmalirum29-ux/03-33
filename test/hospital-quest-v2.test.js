import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,removePlayer,stateFor} from "../src/game.js";
import {actionAt} from "../src/story.js";
import {taskTotal,caseTotal,caseChapter,chapters,currentTasks,hospitalQuestSpecs,hospitalQuestOverview,hospitalCaseComplete,hospitalEscapePlans,escapeTasks,escapeClockWait,MINIMUM_ESCAPE_SECONDS,hospitalTaskId,hospitalDependencyTasks} from "../src/hospital.js";
import {questBotRequest,questView,validQuestSpec} from "../src/quest-work.js";
import {hospitalClear} from "../src/hospital-plan.js";
import {completePrereqFixture} from "./hospital-case-fixture.js";
import {hospitalObjectiveInput} from "../src/hospital-bot.js";

const dt=.05;
const neutral=(use=false)=>({yaw:0,pitch:0,forward:0,right:0,run:false,light:false,use});
const game=(n=1)=>newGame(Array.from({length:n},(_,i)=>i),{map:"hospital",questEnabled:true,ghostSlot:8,spawnRandom:()=>.5});
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const advance=(g,secs)=>{for(let i=0;i<Math.ceil(secs/dt)&&!g.result;i++)step(g,Object.fromEntries(Object.keys(g.players).map(id=>[id,neutral()])),dt);};
function solveAt(g,p,q,slot=0){
 put(p,q);const id=hospitalTaskId(g,q),start=g.elapsedPlay;
 step(g,{[slot]:neutral(true)},dt);
 assert.equal(questView(g,p)?.id,id,JSON.stringify({q,action:actionAt(g,p),chapter:g.hospital.chapter,done:g.hospital.done}));
 for(let i=0;i<1800&&questView(g,p);i++)step(g,{[slot]:neutral(questBotRequest(g,p))},dt);
 assert.equal(questView(g,p),null);
 assert.ok(g.elapsedPlay-start>=q.workSeconds-.1);
}
test("hospital has exactly 22 + six story-relevant extras for each initial survivor and fixed bounded windows",()=>{
 for(let n=1;n<=8;n++){
  const g=game(n),h=g.hospital,total=22+6*(n-1);
  assert.equal(taskTotal,22);assert.equal(chapters.length,10);assert.equal(caseTotal(h),total);
  const specs=hospitalQuestSpecs(g),story=specs.filter(q=>q.route==null),routes=specs.filter(q=>q.route!=null);
  assert.equal(story.length,total);assert.equal(routes.length,20);
  assert.equal(new Set(specs.map(x=>x.id)).size,specs.length);
  assert.ok(specs.every(q=>validQuestSpec(q)&&hospitalClear(q.x,q.z,q.floor,g)));
  assert.ok(routes.every(q=>q.status==="locked"));
  assert.ok(story.filter(q=>q.status==="open").length>=n);
  assert.equal(Object.keys(g.questWork?.sessions||{}).length,0);
  assert.equal(hospitalQuestOverview(g).length,total+20);
  if(n>1){removePlayer(g,n-1);assert.equal(caseTotal(h),total);assert.equal(h.parallelLimit,Math.max(2,n));}
 }
});
test("two actual survivors work at independent physical stations concurrently; a locked future station cannot start",()=>{
 const g=game(2),h=g.hospital,a=g.players[0],b=g.players[1],tasks=currentTasks(g,a);
 assert.ok(tasks.length>=2);
 const future=caseChapter(h,3)[1];assert.ok(future);put(b,future);
 step(g,{1:neutral(true)},dt);assert.equal(questView(g,b),null);
 put(a,tasks[0]);put(b,tasks[1]);step(g,{0:neutral(true),1:neutral(true)},dt);
 assert.ok(questView(g,a)&&questView(g,b));
 const aId=questView(g,a).id,bId=questView(g,b).id;assert.notEqual(aId,bId);
 // Real nonce choices cannot be borrowed across actors.
 advance(g,9);
 const cmd=questBotRequest(g,a);
 step(g,{0:neutral(),1:neutral(cmd)},dt);
 assert.equal(questView(g,b).stage,0);
 for(let i=0;i<600&&h.log.length<2;i++)step(g,{0:neutral(questBotRequest(g,a)),1:neutral(questBotRequest(g,b))},dt);
 assert.equal(h.log.length,2);assert.ok(hospitalQuestOverview(g).some(q=>q.id===aId&&q.status==="done"));assert.ok(hospitalQuestOverview(g).some(q=>q.id===bId&&q.status==="done"));
 const snap=stateFor(g,1);assert.equal(snap.questWork,undefined);
});
test("quest-mode full main case and all four unique exits, with real host checkpoints at physical fixture stations and absolute 13:17 gate",()=>{
 for(let route=0;route<4;route++){
  const g=game(),h=g.hospital,p=g.players[0];
  for(let i=0;i<60&&!hospitalCaseComplete(h);i++){
   const tasks=currentTasks(g,p),q=tasks.find(t=>t.floor===p.floor)??tasks[0];assert.ok(q);
   solveAt(g,p,q);
   if(q.kind==="fuse")assert.equal(p.items.filter(x=>x.type==="fuse").length,1);
   assert.equal(g.result,"");
   if(!hospitalCaseComplete(h))assert.deepEqual(escapeTasks(h),[]);
  }
  assert.ok(hospitalCaseComplete(h));assert.equal(h.log.length,22);
  const plan=hospitalEscapePlans(h)[route];assert.equal(plan.prep.length,4);assert.equal(escapeTasks(h).length,4);
  for(const q of plan.prep)solveAt(g,p,q);
  solveAt(g,p,plan.exit);assert.equal(g.result,"");assert.ok(h.routeReadyAt[route]>h.liftClock);
  advance(g,plan.wait+.1);
  if(g.elapsedPlay<MINIMUM_ESCAPE_SECONDS){
    assert.ok(escapeClockWait(h)>0);
    step(g,{0:neutral(true)},dt);assert.equal(g.result,"");
    // Timer deductions are not elapsed play, so must not unlock the exit.
    g.seconds-=30;assert.ok(escapeClockWait(h)>0);
    advance(g,MINIMUM_ESCAPE_SECONDS-g.elapsedPlay+.1);
  }
  step(g,{0:neutral(true)},dt);assert.equal(g.result,"won");assert.equal(h.escape,plan.name);
  assert.ok(g.elapsedPlay>=MINIMUM_ESCAPE_SECONDS);
 }
});
test("one completed bed checkpoint persists after the wrong next physical station",()=>{
 const g=game(),h=g.hospital,p=g.players[0];g.installed=2;
 const first=chapters[5][h.order[0]],n=hospitalDependencyTasks(h).find(q=>q.task===first);completePrereqFixture(h,n.requires);
 const before=h.log.length;solveAt(g,p,first);assert(h.log.some(([c,i])=>c===5&&i===h.order[0]));
 const wrong=chapters[5][h.order[2]];put(p,wrong);
 step(g,{0:neutral(true)},dt);
 assert.equal(questView(g,p),null);assert.equal(h.log.length,before+1);
});
test("hospital bot rescue assigns a single nearby helper while other survivors continue work",async()=>{
 const {hospitalRescueAssignment}=await import("../src/hospital-bot.js");
 const {beginDown}=await import("../src/rescue.js");
 const g=newGame([0,1,2,3],{map:"hospital",questEnabled:true,ghostSlot:8,rescuePilot:true,botSlots:[0,1,2,3]});
 const [a,b,c,d]=Object.values(g.players),target={x:0,z:0,floor:a.floor};
 put(a,target);put(b,{...target,x:1});put(c,{...target,x:2});put(d,{...target,x:3});
 a.lives=1;beginDown(g,a,{...target,gx:0,gz:0});
 assert.equal(hospitalRescueAssignment(g,b),a);
 assert.equal(hospitalRescueAssignment(g,c),null);assert.equal(hospitalRescueAssignment(g,d),null);
 c.rescuing="0";put(c,{...target,x:.5});
 assert.equal(hospitalRescueAssignment(g,c),a);assert.equal(hospitalRescueAssignment(g,b),null);
});
test("fuse search rooms vary once per quest round and stay authoritative across actions and snapshots",async()=>{
 const {initHospital}=await import("../src/hospital.js");
 const a=game(),b=game();initHospital(a,()=>0);initHospital(b,()=>.999);
 assert.notDeepEqual(a.hospital.fuseRooms,b.hospital.fuseRooms);
 for(const g of [a,b]){
  const h=g.hospital,p=g.players[0];
  solveAt(g,p,chapters[0][0]);solveAt(g,p,chapters[0][1]);
  const choices=caseChapter(h,1).filter(t=>t.kind==="fuse");
  assert.deepEqual(choices.map(q=>q.id),h.fuseRooms);
  assert.ok(choices.every(q=>hospitalClear(q.x,q.z,q.floor,g)));
  const first=choices[0];solveAt(g,p,first);
  assert.ok(g.fuses[0].taken);assert.equal(p.items.filter(q=>q.type==="fuse").length,1);
  const second=choices[1];put(p,second);step(g,{0:neutral(true)},dt);
  assert.equal(questView(g,p),null);assert.equal(g.fuses[1].taken,false);
  solveAt(g,p,chapters[2][0]);solveAt(g,p,second);solveAt(g,p,chapters[2][0]);
  assert.equal(g.installed,2);assert.equal(h.chapter,3);
  assert.deepEqual(h.fuseRooms,choices.map(q=>q.id));
 }
});
test("ordered ward calls require a collision-clear approach at real bedside headboards, not desks",async()=>{
 const {hospitalPlans,F2}=await import("../src/hospital-plan.js");
 const {sight,hospitalPassable}=await import("../src/floor.js");
 const {questPresentation}=await import("../src/quest-motion.js");
 const g=game(),h=g.hospital,p=g.players[0];g.installed=2;
 const firstBell=hospitalDependencyTasks(h).find(q=>q.task===chapters[5][h.order[0]]);completePrereqFixture(h,firstBell.requires);
 const tasks=chapters[5],specs=hospitalQuestSpecs(g).filter(q=>q.chapter===5&&q.type==="bell");
 for(const [i,t] of tasks.entries()){
  const room=hospitalPlans[F2].rooms[t.id],bell=room.bedsideBell;
  const bed=hospitalPlans[F2].props.find(b=>b.kind==="bed"&&b.x===bell.bedX&&b.z===bell.bedZ);
  assert.ok(bed&&bed.roomName===room.name);
  assert.deepEqual({x:t.x,z:t.z,floor:t.floor},bell.station);
  assert.ok(Math.abs(bell.contact.x-bed.x)<bed.w/2+.1&&Math.abs(bell.contact.z-(bed.z+bed.dir*1.09))<.01);
  assert.equal(specs[i].reach,.65);
  assert.ok(hospitalClear(t.x,t.z,F2,g)&&sight(t,bell.contact,g));
  const aisle={x:room.x,z:t.z,floor:F2};
  assert.ok(hospitalPassable({x:room.x,z:room.z,floor:F2},aisle)&&hospitalPassable(aisle,t));
  put(p,t);p.questPose={...t,type:"bell",phase:"working",progress:.4};
  const pose=questPresentation(g,p);
  assert.ok(pose.near&&Math.abs(pose.contact.z-.55)<.001&&Math.abs(pose.yaw+Math.PI/2)<.001);
  delete p.questPose;
  assert.ok(Math.hypot(room.station.x-t.x,room.station.z-t.z)>.65);
 }
 const first=tasks[h.order[0]],room=hospitalPlans[F2].rooms[first.id];
 put(p,room.station);step(g,{0:neutral(true)},dt);assert.equal(questView(g,p),null);
 const before=h.log.length;solveAt(g,p,first);assert.equal(h.log.length,before+1);
 const wrong=tasks[h.order[2]];
 put(p,wrong);step(g,{0:neutral(true)},dt);assert.equal(questView(g,p),null);assert.equal(h.log.length,before+1);
 for(let i=1;i<3;i++)solveAt(g,p,tasks[h.order[i]]);
 assert.deepEqual(h.log.filter(([c,i])=>c===5&&i<3).map(([,i])=>i),h.order);
});
test("emergency route physically clears and secures the existing west trolley only after active route work",async()=>{
 const {hospitalPlans,F1,devicePose}=await import("../src/hospital-plan.js");
 const {hospitalInteract}=await import("../src/hospital.js");
 const {completeCaseFixture}=await import("./hospital-case-fixture.js");
 for(const preMoved of [false,true]){
  const g=game(2),h=g.hospital,[p,b]=Object.values(g.players),route=hospitalEscapePlans(h)[1],task=route.prep[3];
  const device=hospitalPlans[F1].devices.find(q=>q.id===task.deviceId),spot=hospitalPlans[F1].spots.find(q=>q.id===device.id);
  const park=devicePose(device,{closed:{[device.id]:true}});
  assert.equal(device.id,11043);assert.equal(task.questType,"move");assert.equal(route.prep.length,4);
  assert.ok(hospitalClear(task.x,task.z,F1,g));
  assert.equal(hospitalClear(device.x,device.z,F1,g),false);
  put(p,task);assert.equal(hospitalInteract(g,p,task,true),false);assert.deepEqual(h.routeProgress,{});
  assert.equal(questView(g,p),null);
  if(preMoved){
   // Ordinary utility movement can be used before the case, but never
   // completes the route's work. It must still be secured afterward.
   put(p,spot);assert.equal(actionAt(g,p).kind,"push");step(g,{0:neutral(true)},dt);
   assert.equal(h.closed[device.id],true);assert.deepEqual(h.routeProgress,{});
  }
  completeCaseFixture(h);let bell=0;h.log=h.log.map(([c,i])=>[c,c===5&&i<3?h.order[bell++]:i]);assert.ok(hospitalCaseComplete(h));g.installed=2;h.routeProgress[1]=3;put(p,task);
  if(!preMoved){
   put(b,park);assert.equal(actionAt(g,p).kind,"locked");
   step(g,{0:neutral(true)},dt);assert.equal(questView(g,p),null);assert.equal(h.routeProgress[1],3);
   put(b,{x:0,z:.4,floor:F1});
  }
  const before=g.elapsedPlay;step(g,{0:neutral(true)},dt);assert.equal(questView(g,p)?.id,hospitalTaskId(g,task));
  for(let i=0;i<120;i++)step(g,{0:neutral(questBotRequest(g,p))},dt);
  assert.equal(h.routeProgress[1],3);assert.equal(!!h.closed[device.id],preMoved);
  if(!preMoved){
   // Destination becomes occupied after work starts; no checkpoint may
   // commit the physical change until it clears.
   put(b,park);
   for(let i=0;i<600;i++)step(g,{0:neutral(questBotRequest(g,p))},dt);
   assert.equal(h.routeProgress[1],3);assert.equal(!!h.closed[device.id],false);
   put(b,{x:0,z:.4,floor:F1});
  }
  for(let i=0;i<1800&&h.routeProgress[1]!==4;i++)step(g,{0:neutral(questBotRequest(g,p))},dt);
  assert.equal(h.routeProgress[1],4);assert.ok(g.elapsedPlay-before>=task.workSeconds-.1);
  assert.equal(h.closed[device.id],true);assert.ok(h.routes.includes(1));
  const rendered=devicePose(device,h);
  assert.equal(rendered.x,park.x);assert.equal(rendered.z,park.z);
  assert.ok(hospitalClear(device.x,device.z,F1,g));assert.equal(hospitalClear(rendered.x,rendered.z,F1,g),false);
  assert.equal(h.last.kind,"push");
  // Generic interaction is now locked; cannot move it back over the route.
  put(p,{...spot,x:park.x});assert.equal(actionAt(g,p).kind,"locked");
  step(g,{0:neutral(true)},dt);assert.equal(h.closed[device.id],true);
 }
});
test("emergency objective pilot walks from previous physical preparation to trolley and completes real move work",async()=>{
 const {completeCaseFixture}=await import("./hospital-case-fixture.js");
 const g=game(),h=g.hospital,p=g.players[0],route=hospitalEscapePlans(h)[1],task=route.prep[3];
 completeCaseFixture(h);let bell=0;h.log=h.log.map(([c,i])=>[c,c===5&&i<3?h.order[bell++]:i]);assert.ok(hospitalCaseComplete(h));
 g.installed=2;h.routeProgress[1]=3;put(p,route.prep[2]);
 const start={x:p.x,z:p.z};let travel=0,attempts=0;
 for(;attempts<5000&&h.routeProgress[1]===3;attempts++){
  const x=p.x,z=p.z;step(g,{0:hospitalObjectiveInput(g,0,p,task,dt)},dt);
  travel+=Math.hypot(p.x-x,p.z-z);
 }
 assert.ok(travel>=Math.hypot(task.x-start.x,task.z-start.z)-1.1);
 assert.equal(h.routeProgress[1],4,JSON.stringify({attempts,travel,p:{x:p.x,z:p.z},target:task,action:actionAt(g,p)}));
 assert.ok(h.closed[task.deviceId]);assert.equal(g.result,"");
});
test("round-fixed keycard, handle, starter and flare searches vary across real room alternatives",async()=>{
 const {initHospital,hospitalInteract}=await import("../src/hospital.js");
 const {completeCaseFixture}=await import("./hospital-case-fixture.js");
 const a=game(),b=game();initHospital(a,()=>0);initHospital(b,()=>.999);
 assert.equal(a.hospital.routeSearchRooms.length,4);assert.equal(b.hospital.routeSearchRooms.length,4);
 for(let i=0;i<4;i++)assert.notEqual(a.hospital.routeSearchRooms[i],b.hospital.routeSearchRooms[i]);
 for(const g of [a,b]){
  const h=g.hospital,p=g.players[0],choices=hospitalEscapePlans(h),ids=[...h.routeSearchRooms];
  assert.equal(choices.length,4);
  for(const [i,plan] of choices.entries()){
   const first=plan.prep[0];assert.equal(first.id,ids[i]);assert.ok(first.title.includes(first.name));
   assert.equal(plan.prep.length,4);
   assert.ok(plan.prep.slice(1).every(q=>q.floor!==first.floor||q.x!==first.x||q.z!==first.z));
   assert.ok(hospitalClear(first.x,first.z,first.floor,g));
   put(p,first);assert.equal(hospitalInteract(g,p,first,true),false);
   assert.equal(questView(g,p),null);assert.deepEqual(h.routeProgress,{});
   const spec=hospitalQuestSpecs(g).find(q=>q.id==="hospital:route:"+i+":0");
   assert.deepEqual([spec.x,spec.z,spec.floor],[first.x,first.z,first.floor]);assert.equal(spec.status,"locked");
  }
  completeCaseFixture(h);let bell=0;h.log=h.log.map(([c,i])=>[c,c===5&&i<3?h.order[bell++]:i]);assert.ok(hospitalCaseComplete(h));g.installed=2;
  for(const [i,plan] of choices.entries()){
   const task=escapeTasks(h)[i];assert.equal(task,hospitalEscapePlans(h)[i].prep[0]);
   solveAt(g,p,task);assert.equal(h.routeProgress[i],1);
   assert.equal(escapeTasks(h)[i],plan.prep[1]);
  }
  assert.deepEqual(h.routeSearchRooms,ids);
  assert.equal(g.result,"");
 }
});
test("cumulative six-task additions distribute work over distinct chapters; eight-player graph stays balanced and powered jobs stay legal",()=>{
 const expected=[6,6,6,8,7,7,6,6,6,6];
 let previous=chapters.map(c=>c.length);
 for(let n=1;n<=8;n++){
  const g=game(n),h=g.hospital,counts=chapters.map((_,c)=>caseChapter(h,c).length);
  assert.equal(counts.reduce((a,b)=>a+b,0),22+6*(n-1));
  if(n>1){const delta=counts.map((x,i)=>x-previous[i]);assert.equal(delta.filter(x=>x===1).length,6);assert.ok(delta.every(x=>x===0||x===1));}
  if(n===8){
   assert.deepEqual(counts,expected);
   const all=chapters.flatMap((_,c)=>caseChapter(h,c)),types=all.reduce((out,q)=>(out[q.questType]=(out[q.questType]||0)+1,out),{});
   assert.ok(types.documents<=18);assert.ok(types.valve>=3&&types.pickup>=7);assert.ok(Object.keys(types).length>=12);
   // Work before power is physical or recorded/offline; no live computer/CCTV at unpowered stations.
   assert.ok(caseChapter(h,0).filter(q=>q.questType==="cctv").every(q=>q.name!=="CCTV"));
   assert.ok(caseChapter(h,1).every(q=>!["computer","cctv","radio"].includes(q.questType)));
   g.installed=0;
   const early=currentTasks(g,g.players[0]);
   assert.ok(early.length>=8&&early.every(q=>q===chapters[0][1]||!["computer","cctv","radio"].includes(q.questType)));
   const first=hospitalDependencyTasks(h).find(q=>q.task===chapters[5][h.order[0]]);
   completePrereqFixture(h,first.requires);g.installed=2;
   const bells=currentTasks(g,g.players[0]);assert.equal(bells.filter(q=>q.questType==="bell").length,1);
   assert(bells.includes(chapters[5][h.order[0]]));
  }
  previous=counts;
 }
});
test("eight native hospital bots reserve eight distinct chapter jobs before pulse ownership",async()=>{
 const {hospitalBotAssignments}=await import("../src/hospital-bot.js");
 const slots=Array.from({length:8},(_,i)=>i),g=newGame(slots,{map:"hospital",questEnabled:true,ghostSlot:8,botSlots:slots});
 const h=g.hospital;
 const tasks=currentTasks(g,g.players[0]);assert.ok(tasks.length>=8);
 // Actors begin next to distinct actual stations; the allocator must
 // match nearest eligible work without duplicated unclaimed assignments.
 for(const [i,p] of Object.values(g.players).entries())put(p,tasks[i]);
 const goals=hospitalBotAssignments(g);assert.equal(goals.size,8);
 assert.equal(new Set([...goals.values()].map(t=>hospitalTaskId(g,t))).size,8);
 for(const [i,p] of Object.values(g.players).entries())assert.equal(goals.get(String(i)),tasks[i]);
 // Acquiring an actual host session reserves it for the same owner.
 step(g,{},dt);const next=hospitalBotAssignments(g);
 assert.equal(new Set([...next.values()].map(t=>hospitalTaskId(g,t))).size,next.size);
 for(const [slot,session] of Object.entries(g.questWork?.sessions||{}))assert.equal(hospitalTaskId(g,next.get(slot)),session.id);
});
test("after the case, native team reserves four distinct unlocked routes, prioritises active work and leaves human choice free",async()=>{
 const {hospitalBotAssignments}=await import("../src/hospital-bot.js");
 const {completeCaseFixture}=await import("./hospital-case-fixture.js");
 const slots=Array.from({length:8},(_,i)=>i);
 const g=newGame(slots,{map:"hospital",questEnabled:true,ghostSlot:8,botSlots:slots});
 const h=g.hospital;completeCaseFixture(h);let bell=0;h.log=h.log.map(([c,i])=>[c,c===5&&i<3?h.order[bell++]:i]);assert.ok(hospitalCaseComplete(h));g.installed=2;
 const tasks=escapeTasks(h);assert.equal(tasks.length,4);
 for(const [i,p] of Object.values(g.players).entries())put(p,tasks[i%4]);
 const goals=hospitalBotAssignments(g);
 assert.equal(goals.size,4);assert.equal(new Set([...goals.values()].map(t=>t.route)).size,4);
 step(g,{},dt);const active=hospitalBotAssignments(g);
 for(const [slot,session] of Object.entries(g.questWork?.sessions||{}))assert.equal(hospitalTaskId(g,active.get(slot)),session.id);
 // A human can freely start any route; native reservations are not host locks.
 const mixed=newGame([0,1,2,3],{map:"hospital",questEnabled:true,ghostSlot:8,botSlots:[1,2,3]});
 const mh=mixed.hospital;completeCaseFixture(mh);bell=0;mh.log=mh.log.map(([c,i])=>[c,c===5&&i<3?mh.order[bell++]:i]);mixed.installed=2;
 const chosen=escapeTasks(mh)[1],human=mixed.players[0];put(human,chosen);step(mixed,{0:neutral(true)},dt);
 assert.equal(questView(mixed,human)?.id,hospitalTaskId(mixed,chosen));
 assert.ok([...hospitalBotAssignments(mixed).values()].every(q=>q.route!==1));
});
