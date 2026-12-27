import test from "node:test";
import assert from "node:assert/strict";
import {newGame,stateFor,step} from "../src/game.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
import {target} from "../src/dorm-quests.js";
import {questAttempt,questBotRequest,questView} from "../src/quest-work.js";
import {publishQuestCompletion,questCompletionNotices,questExposureFor,questFailures,
  questMarkers,questFloorBadge,tickQuestCompletions,QUEST_COMPLETION_TTL} from "../src/quest-completion.js";
import {questAlarm} from "../src/quest-alarm.js";
import {liveMapData} from "../src/live-minimap.js";
import {followQuestPose,sampleQuestMotion} from "../src/quest-motion.js";

const ttl=QUEST_COMPLETION_TTL;
function team(hospital){
  const g=newGame([0,1,8,9],{...(hospital?{map:"hospital"}:{dormV2:true}),
    ghostSlot:8,secondGhost:{slot:9},spawnRandom:()=>.5});
  for(const ghost of [g.ghost,g.partner]){
    Object.assign(ghost,{active:true,delay:0,wakeRemaining:0,x:31,z:-23,floor:hospital?13:4});
  }
  return g;
}
function verify(g,point){
  const {x,z,floor}=point;
  const mark={seq:1,x,z,floor,ttl,failed:true};
  assert.equal(questCompletionNotices(g).length,0);
  assert.equal(questExposureFor(g,1),null);
  assert.deepEqual(questExposureFor(g,0),{seq:1,ttl});
  for(const hunter of [g.ghost,g.partner]){
    assert.notEqual(hunter.floor,floor);
    assert.equal(hunter.heard.kind,"questFail");
    assert.equal(hunter.heard.slot,null);
    const view=stateFor(g,hunter.slot);
    assert.deepEqual(view.questFailures,[mark]);
    assert.equal(view.questExposure,undefined);
    assert.equal(view.questFailureSeq,undefined);
    assert.equal(questFloorBadge(questMarkers(view),floor)," !");
    assert.deepEqual(liveMapData(view,{...hunter,floor}).quest,[{x,z,floor,kind:"failure"}]);
  }
  const mine=stateFor(g,0);
  assert.deepEqual(mine.questExposure,{seq:1,ttl});
  assert.deepEqual(questExposureFor(mine,0),{seq:1,ttl});
  assert.equal(stateFor(g,1).questExposure,undefined);
  for(const slot of [0,1]){
    assert.equal(stateFor(g,slot).questFailures,undefined);
    assert.equal(stateFor(g,slot).questFailureSeq,undefined);
  }
  // A packet received over the normal binary transport contains the same
  // recipient-specific data as local play, including marker dismissal.
  const receivers=[0,1,8,9].map(slot=>{
    const sender=new HospitalFrameSender(1),receiver=new HospitalFrameReceiver(1);
    return time=>{
      const raw=JSON.stringify({type:"frame",game:stateFor(g,slot)});
      const packet=sender.prepare(raw,time);
      sender.commit(packet,time);
      const response=receiver.receive(packet.packet);
      if(response.ack)sender.ack(response.ack,1);
      const {game}=response.message;
      const expected=JSON.parse(raw).game;
      assert.deepEqual(game.questExposure,expected.questExposure);
      assert.deepEqual(game.questFailures,expected.questFailures);
    };
  });
  receivers.forEach(check=>check(0));
  g.players[0].x+=7;
  assert.deepEqual(questFailures(g),[mark]);
  tickQuestCompletions(g,2.25);
  assert.deepEqual(stateFor(g,0).questExposure,{seq:1,ttl:ttl-2.25});
  tickQuestCompletions(g,ttl-2.25);
  assert.equal(stateFor(g,0).questExposure,undefined);
  assert.equal(stateFor(g,8).questFailures,undefined);
  receivers.forEach(check=>check(125));
}
const station={id:"ward:test",x:4,z:7,floor:11,type:"wires",title:"สายไฟ",seconds:3,checkSight:false};
test("hospital mistakes warn the player and both hunters across floors; cancellation and duplicate packets are silent",()=>{
  const g=team(true),p=g.players[0];
  Object.assign(p,{x:4,z:7.5,floor:11});
  const use=cmd=>questAttempt(g,p,station,cmd);
  use(true);
  const cancel=questView(g,p).nonce;
  use("quest:"+cancel+":cancel");
  use(true);
  const v=questView(g,p);
  const bad=v.options.find(o=>o.label!==v.clueKey).value;
  use("quest:"+cancel+":grab-"+bad);
  use("quest:"+v.nonce+":grab-missing");
  assert.deepEqual(questMarkers(g),[]);
  const wrong="quest:"+v.nonce+":grab-"+bad;
  use(wrong);use(wrong);
  assert.equal(questView(g,p).stage,0);
  assert.notEqual(questView(g,p).nonce,v.nonce);
  use("quest:"+questView(g,p).nonce+":cancel");
  assert.equal(questView(g,p),null);
  verify(g,station);
});
test("dorm mistakes use the authored prop; rejected and stale button presses cannot ping twice",()=>{
  const g=team(false),p=g.players[0],point=target(g,"tools");
  Object.assign(p,point.stand,{yaw:Math.atan2(point.dx,point.dz)});
  const tick=input=>step(g,{0:{yaw:p.yaw,pitch:0,right:0,forward:0,...input}},.025);
  tick({use:true});
  const {session,step:revision,buttons,readout}=p.work;
  const button=buttons.findIndex(s=>!readout.endsWith(s));
  tick({work:{session,step:revision,button:99}});
  assert.equal(g.questFailures,undefined);
  tick({work:{session,step:revision,button}});
  assert.equal(g.mistakes,1);
  verify(g,point);
});
test("a real error gives the bot a stationary trail, success clears it from the map and drills remain private",()=>{
  const g=newGame([0],{map:"hospital"});
  Object.assign(g.ghost,{active:true,delay:0,wakeRemaining:0,x:-40,z:32,floor:10});
  questAlarm(g,station,0);
  assert.equal(g.ghost.trail.x,station.x);
  assert.equal(g.ghost.trail.floor,11);
  assert.equal(g.ghost.trail.slot,null);
  questAlarm(g,station,0);
  assert.equal(questFailures(g).length,1);
  assert.deepEqual(questExposureFor(g,0),{seq:2,ttl});
  publishQuestCompletion(g,station);
  assert.equal(questExposureFor(g,0),null);
  assert.equal(questFailures(g).length,0);
  assert.equal(questMarkers(g).length,1);
  assert.equal(questFloorBadge(questMarkers(g),11)," ●");
  const drill={drill:true};questAlarm(drill,station,0);
  assert.deepEqual(drill,{drill:true});
});
test("water puzzle checks revisions, all nine tiles and the timed work step on the host",()=>{
  const g=team(true),p=g.players[0],spec={...station,type:"valve"};
  Object.assign(p,{x:4,z:7,floor:11});
  const use=cmd=>questAttempt(g,p,spec,cmd);
  g.elapsedPlay=0;use(true);
  const v=questView(g,p);
  assert.equal(v.control.phase,"pipe");assert.equal(v.control.buttons.length,9);
  assert.equal(v.control.layout,undefined);
  use("quest:"+v.nonce+":flush-water");
  assert.equal(questView(g,p).control.phase,"pipe");
  const cmd=questBotRequest(g,p);use(cmd);
  g.elapsedPlay+=.3;use(cmd);
  assert.equal(questView(g,p).control.revision,1);
  for(let i=0;i<16&&questView(g,p).control.phase==="pipe";i++){
    g.elapsedPlay+=.3;use(questBotRequest(g,p));
  }
  const locked=questView(g,p);
  assert.equal(locked.control.phase,"work");
  assert.equal(locked.progress,0);
  for(let i=0;i<100&&questView(g,p);i++){g.elapsedPlay+=.25;use(questBotRequest(g,p));}
  assert.equal(questView(g,p),null);
  assert.deepEqual(questFailures(g),[]);
});
test("wrist and prop animation interpolates only within the same working checkpoint",()=>{
  const pose={...station,hospital:true,type:"documents",motion:"stamp",phase:"working",progress:.4,stage:1,steps:3};
  const next={...pose,progress:.5};
  const visual=followQuestPose(pose,next,.03);
  assert(visual.progress>pose.progress&&visual.progress<next.progress);
  assert.equal(next.progress,.5);
  assert(sampleQuestMotion(next).R.y<sampleQuestMotion(pose).R.y);
  for(const change of [{stage:2},{x:3},{motion:"file"},{phase:"ready"},{progress:.32}]){
    const changed={...next,...change};assert.equal(followQuestPose(pose,changed,.03),changed);
  }
  assert.equal(followQuestPose(next,null,.03),null);
});
