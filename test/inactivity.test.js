import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,stateFor,step,snapshotBatch} from "../src/game.js";
import {tickInactivity,inactivityMarksFor,inactivityWarningFor,inactivityPatrolChoice,inactivityPresentationMarks,inactivityPresentationWarning,INACTIVITY} from "../src/inactivity.js";
import {scoreEvent} from "../src/score-system.js";
import {createInactivityClock} from "../src/inactivity-clock.js";
const fixture=()=>{
 const g=newGame([0,1,2],{map:"hospital",mapScope:"standard",questEnabled:true,ghostSlot:2,spawnRandom:()=>.5}),a=g.players[0],b=g.players[1],h=g.ghost;
 Object.assign(h,{active:true,x:-6,z:0,floor:11,delay:0});
 Object.assign(a,{x:-3,z:0,floor:11});Object.assign(b,{x:4,z:0,floor:11});return {g,a,b,h};
};
test("90 seconds without real contribution warns at 75, broadcasts position only to hunters for 3s and then expires",()=>{
 const {g,a,b,h}=fixture();
 tickInactivity(g,74.75);assert.equal(inactivityWarningFor(g,0),null);
 tickInactivity(g,.25);assert.equal(inactivityWarningFor(g,0).remaining,15);
 scoreEvent(g,b,"questPercent",10);tickInactivity(g,15);
 const marks=inactivityMarksFor(g,h);assert.deepEqual(inactivityPresentationMarks(g,h),marks);
 assert.deepEqual(inactivityPresentationMarks(g,a),[]);
 assert(inactivityPresentationWarning(g,0).exposed);
 const localScene=new T.Scene(),localClock=createInactivityClock(localScene);
 localClock.update(g,h,1,true);assert(localClock.groups[0].root.visible);
 localClock.update(g,a,1,true);assert(!localClock.groups[0].root.visible);
 assert.equal(marks.length,1);assert.equal(marks[0].x,a.x);assert.equal(marks[0].ttl,3);
 assert.equal(stateFor(g,2).inactivityMarks.length,1);
 assert(!stateFor(g,0).inactivityMarks&&!stateFor(g,1).inactivityMarks);
 assert(stateFor(g,0).inactivityWarning.exposed);
 assert.equal(stateFor(g,1).inactivityWarning,undefined);
 const clue=inactivityPatrolChoice(g,h);assert.equal(clue.x,a.x);
 a.x+=1;tickInactivity(g,.25);assert.equal(inactivityMarksFor(g,h)[0].x,a.x);assert.notEqual(clue.x,a.x);
 assert.equal(inactivityPatrolChoice(g,h),null,"do not track the live actor again from the same disclosed event");
 tickInactivity(g,2.75);assert.equal(inactivityMarksFor(g,h).length,0);assert.equal(stateFor(g,2).inactivityMarks,undefined);
});
test("delay/rescue/real exit progress count; downed and other-world actors never exposed",()=>{
 const {g,a,b,h}=fixture();tickInactivity(g,74);
 scoreEvent(g,a,"delaySeconds",3);scoreEvent(g,b,"rescue");tickInactivity(g,20);assert.equal(inactivityMarksFor(g,h).length,0);
 a.exitPose={id:1,elapsed:1};tickInactivity(g,.25);a.exitPose.elapsed=12;tickInactivity(g,80);
 assert(!inactivityMarksFor(g,h).some(q=>q.x===a.x));
 b.downed={remaining:25};tickInactivity(g,100);assert(!inactivityMarksFor(g,h).some(q=>q.x===b.x));
 a.worldId=1;tickInactivity(g,100);assert(!inactivityMarksFor(g,h).some(q=>q.x===a.x));
 h.worldId=1;assert.deepEqual(inactivityMarksFor(g,h),[]);
 g.questEnabled=false;assert.equal(inactivityWarningFor(g,0),null);
});
test("cursed clocks are pooled, animate above the disclosed point and vanish for non-hunters or expired marks",()=>{
 const scene=new T.Scene(),c=createInactivityClock(scene),viewer={floor:11,type:"warden",active:true,hearts:4};
 const g={hospital:{},inactivityMarks:[{seq:1,x:0,z:0,floor:11,ttl:3,inactive:true}]};
 c.update(g,viewer,1,true);assert.equal(c.groups.filter(x=>x.root.visible).length,1);
 const group=c.groups[0];assert.equal(group.fragments.length,3);assert(group.root.position.y>1.9);
 const before=group.fragments[0].position.clone(),second=group.seconds.rotation.z;c.update(g,viewer,1.5,true);assert(!before.equals(group.fragments[0].position));assert.notEqual(group.seconds.rotation.z,second);
 c.update(g,{...viewer,floor:12},2,true);assert(!group.root.visible);c.update(g,viewer,2,false);assert(!group.root.visible);
 g.inactivityMarks[0].ttl=0;c.update(g,viewer,3,true);assert(!group.root.visible);
 assert.equal(c.groups.length,INACTIVITY.limit);
});

for(const map of ["dorm","hospital"])test(map+" real host ticks disclose to both hunter seats, never to survivor cohort",()=>{
 const game=newGame([0,1,2,3],{map,dormV2:map==="dorm",mapScope:"standard",questEnabled:true,ghostSlot:2,secondGhost:{slot:3,type:"warden"},spawnRandom:()=>.5});
 const p=game.players[0],q=game.players[1];
 for(const h of [game.ghost,game.partner])Object.assign(h,{active:true,wakeRemaining:0,delay:0});
 const neutral={yaw:0,pitch:0,forward:0,right:0,light:false};
 const advance=n=>{for(let i=0;i<n;i++)step(game,{0:{...neutral},1:{...neutral},2:{...neutral},3:{...neutral}},.025);};
 advance(3040);assert(stateFor(game,0).inactivityWarning);assert(!stateFor(game,2).inactivityMarks);
 const common=snapshotBatch(game).shared(0).common;assert(!JSON.stringify(common).includes("inactivityWarning"));
 scoreEvent(game,q,"heal");advance(560);
 const one=stateFor(game,2).inactivityMarks,two=stateFor(game,3).inactivityMarks;
 assert(one?.some(m=>m.x===p.x&&m.z===p.z&&m.floor===p.floor));
 assert.deepEqual(one,two);assert(!stateFor(game,0).inactivityMarks&&!stateFor(game,1).inactivityMarks);
 advance(125);assert(!stateFor(game,2).inactivityMarks&&!stateFor(game,3).inactivityMarks);
});

test("expert skips a distant old clue while hard retains its original choice threshold",()=>{
 for(const difficulty of ["hard","expert"]){
  const {g,a,b,h}=fixture();h.difficulty=difficulty;
  Object.assign(h,{x:0,z:0,floor:10});Object.assign(a,{x:27,z:0,floor:11});Object.assign(b,{x:0,z:0,floor:10,downed:{remaining:20}});
  tickInactivity(g,90);assert.equal(inactivityMarksFor(g,h).length,1);
  const clue=inactivityPatrolChoice(g,h);
  if(difficulty==="hard")assert.deepEqual(clue,{x:27,z:0,floor:11});else assert.equal(clue,null);
 }
});

test("expert clue restraint is specific to Standard hospital, not the other map",()=>{
 const game=newGame([0,1,2],{map:"dorm",dormV2:true,mapScope:"standard",ghostSlot:2,spawnRandom:()=>.5});
 const h=game.ghost,p=game.players[0];
 Object.assign(h,{active:true,difficulty:"expert",x:0,z:0,floor:1});
 Object.assign(p,{x:45,z:0,floor:1});game.players[1].downed={remaining:20};
 tickInactivity(game,90);
 assert.equal(inactivityMarksFor(game,h).length,1);
 assert.equal(inactivityPatrolChoice(game,h)?.x,45);
});
