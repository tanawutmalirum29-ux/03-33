import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {beginDown,startRescue,tickRescue,rescueSecondsLeft,RESCUE_RULES} from "../src/rescue.js";
import {rescueDisplay} from "../src/rescue-ui.js";
import {boost} from "../src/abilities.js";
import {HUMAN_WALK} from "../src/movement-speeds.js";
import {perkStatus} from "../src/survivor-ui.js";
import {publicHuman} from "../src/survivor-perks.js";
import {encodeHospitalFrame,decodeHospitalFrame} from "../src/frame-codec.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {scopeIds} from "../src/map-scope.js";

const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+" != "+b);
const at={x:0,z:-7,floor:3};
function world(options={}){
  const g=newGame([0,1,2,3],{ghostSlot:3,rescuePilot:true,...options});
  Object.assign(g.ghost,{wakeRemaining:1000,active:false});
  if(!g.dorm&&!g.hospital)for(const [id,p] of Object.entries(g.players))
    Object.assign(p,at,{x:Number(id)*.45});
  return g;
}
function fall(g,p){
  Object.assign(p,{lives:1,shield:0,hits:1});
  assert(beginDown(g,p,{x:p.x,z:p.z,floor:p.floor}));
}
const wire=(g,slot)=>decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({type:"frame",game:stateFor(g,slot)}))).game;
const help=RESCUE_RULES.help;
const tick=(g,t)=>tickRescue(g,t,()=>assert.fail("unexpected bleed-out"));

test("only the active pair sees the shared percentage, walking away pauses only the helping clock",()=>{
  const g=world({dormV2:true}),[p,q,r]=Object.values(g.players);
  for(const [i,a] of [p,q,r].entries())Object.assign(a,{x:8+.45*i,z:-7,floor:2});
  fall(g,p);
  assert.equal(rescueDisplay(g,0).mode,"waiting");
  assert(startRescue(g,q,0));tick(g,help*.4);
  for(const slot of [0,1]){
    const view=rescueDisplay(wire(g,slot),slot);
    assert.equal(view.percent,40);assert.equal(view.mode,"help");assert(!("seconds" in view));
  }
  assert(!rescueDisplay(g,2));assert(!rescueDisplay(g,3));
  const before=p.downed.remaining;
  q.x=12;tick(g,.5);
  assert.equal(rescueDisplay(g,0).mode,"paused");
  assert.equal(rescueDisplay(wire(g,0),0).percent,40);
  assert(!rescueDisplay(wire(g,1),1));near(p.downed.remaining,before-.5);
  q.x=8.45;tick(g,.2);
  assert(!rescueDisplay(g,1));assert.equal(rescueDisplay(g,0).percent,40);
  assert(startRescue(g,q,0));tick(g,help*.1);
  assert.equal(rescueDisplay(g,1).percent,50);
  removePlayer(g,1);
  assert.equal(rescueDisplay(g,0).mode,"paused");assert.equal(rescueDisplay(g,0).percent,50);
  assert(startRescue(g,r,0));tick(g,help*.5);
  assert(!p.downed);assert.equal(g.rescueStats.saved,1);
  for(const slot of [0,2])assert.equal(rescueDisplay(wire(g,slot),slot).percent,100);
  g.team.time+=.6;assert(!rescueDisplay(g,0));assert(!rescueDisplay(g,2));
});

test("a queued helper cannot multiply progress, taking over uses only their rate and the unfinished work",()=>{
  const g=world({humanPerks:{1:"solidarity"}}),[p,q,r]=Object.values(g.players);
  fall(g,p);assert(startRescue(g,q,0));assert(startRescue(g,r,0));
  tick(g,help*.4/1.3);
  assert.equal(rescueDisplay(g,0).percent,40);assert.equal(rescueDisplay(g,1).percent,40);
  assert(!rescueDisplay(g,2));near(rescueSecondsLeft(p.downed,r),help*.6);
  q.floor=2;tick(g,help*.1);
  assert.equal(rescueDisplay(g,2).percent,50);assert(!rescueDisplay(g,1));
  r.x=6;tick(g,2);
  near(rescueSecondsLeft(p.downed,q),help*.5/1.3);
  q.floor=3;assert(startRescue(g,q,0));
  p.downed.remaining=help*.5/1.3;tick(g,help*.5/1.3);
  assert(!p.downed);assert.equal(g.rescueStats.saved,1);
  fall(g,p);assert.equal(p.downed.progress,0);
  assert.equal(rescueDisplay(g,0).mode,"waiting");
});

test("paused progress never prevents bleeding out or authorizes help across worlds",()=>{
  const g=world(),p=g.players[0],q=g.players[1];
  fall(g,p);assert(startRescue(g,q,0));tick(g,help*.9);
  q.worldId=1;tick(g,help*.1);
  assert.equal(rescueDisplay(g,0).percent,90);assert(!rescueDisplay(g,1));
  p.downed.remaining=.01;step(g,{},.025);assert(p.eliminated);
  assert(!rescueDisplay(g,0));assert.equal(g.rescueStats.saved,0);
});

for(const map of ["dorm","hospital"])for(const mapScope of scopeIds){
 test(map+" "+mapScope+" second wind fires on final quest only, once, without an exit interaction",()=>{
  const g=world({map,mapScope,dormV2:true,humanPerks:{0:"secondWind",1:"secondWind",2:"hope"},ghostPerk:"hopeExtinguished"});
  const [p,q,r]=Object.values(g.players);
  fall(g,p);fall(g,r);step(g,{},.025);
  assert(p.downed&&r.downed);assert(!p.injuryTime);assert(!p.secondWind);
  if(g.dorm)g.dorm.done.push("report");
  else completeCaseFixture(g.hospital);
  step(g,{},.025);
  assert(!p.downed);assert.equal(p.lives,1);assert.equal(p.hits,1);assert.equal(p.downCount,1);
  assert(r.downed);assert(!r.injuryTime);assert(!q.injuryTime);
  assert.equal(g.rescueStats.saved,1);assert.equal(p.shield,RESCUE_RULES.shield);
  assert.equal(p.injuryTime,3);near(HUMAN_WALK*boost(p),6.08);assert.equal(perkStatus(p).state,"active");
  assert.equal(rescueDisplay(g,0).mode,"sprint");
  assert(g.ghost.hopeExtinguished);assert(!g.ghost.stun);assert(!p.exitPose);
  const client=wire(g,0).players[0];assert.equal(client.injuryTime,3);assert(!client.downed);
  assert(!("secondWind" in publicHuman(p)));
  for(let i=0;i<119;i++)step(g,{},.025);
  assert(p.injuryTime>0);step(g,{},.025);assert(!p.injuryTime);
  near(HUMAN_WALK*boost(p),3.8);assert(!rescueDisplay(g,0));
  fall(g,p);step(g,{},.025);assert(p.downed);
  assert.equal(g.rescueStats.saved,1);
 });
}

test("all equipped downed players get up, prior help clears and standing wearers cannot bank the trigger",()=>{
 const g=world({humanPerks:{0:"secondWind",1:"secondWind",2:"secondWind"}});
 const [p,q,r]=Object.values(g.players);
 fall(g,p);fall(g,q);assert(startRescue(g,r,0));tick(g,.7);
 g.stage="exit";step(g,{},.025);
 assert(!r.rescuing&&!p.downed&&!q.downed);assert.equal(g.rescueStats.saved,2);
 assert(!rescueDisplay(g,2));assert(!p.rescueCompleteUntil);
 fall(g,r);step(g,{},.025);assert(r.downed);assert(!r.injuryTime);
});

test("active self recovery competes with a real helper ETA without changing progress or consuming a use",async()=>{
 const {newGame}=await import("../src/game.js");
 const {beginDown,toggleSelfRevive,selfRecoveryBeatsHelp}=await import("../src/rescue.js");
 const g=newGame([0,1,2],{ghostSlot:2,dormV2:true,rescuePilot:true,selfRevive:true});
 const p=g.players[0],q=g.players[1];
 p.lives=1;assert(beginDown(g,p,{x:p.x,z:p.z,floor:p.floor}));
 p.downed.progress=4;
 assert.equal(selfRecoveryBeatsHelp(g,p,q,10),false);
 assert(toggleSelfRevive(g,p));
 assert.equal(selfRecoveryBeatsHelp(g,p,q,5),true);
 assert.equal(selfRecoveryBeatsHelp(g,p,q,0),false);
 p.downed.progress=4.95;
 assert.equal(selfRecoveryBeatsHelp(g,p,q,0),true);
 assert.equal(p.downed.progress,4.95);assert.equal(p.selfRevives||0,0);
 p.motion=1;assert.equal(selfRecoveryBeatsHelp(g,p,q,5),false);
});
