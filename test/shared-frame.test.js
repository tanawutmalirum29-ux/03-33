import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,snapshotBatch,stateFor} from "../src/game.js";
import {recordTeamHitReveal} from "../src/team-hit-reveal.js";
import {SharedSender,SharedReceiver,restoreSurvivor} from "../src/shared-frame.js";
import {Lobby} from "../src/online.js";
import {BotAssist,assistedTurn,solveRoute,rememberWalk,recentWalk} from "../src/bot-assist.js";
import {voiceRoutes,voiceGain} from "../src/voice.js";

const json=x=>JSON.parse(JSON.stringify(x));
const start=map=>newGame([...Array(10).keys()],{map,dormV2:map==="dorm",ghostSlot:8,secondGhost:{slot:9,type:"blackout"},botSlots:[6,7],questEnabled:true});
for(const map of ["dorm","hospital"]){
 test(map+" split views preserve both hunter filters, hidden actors, offers, impact, work and heartbeat",()=>{
  const g=start(map);
  step(g,{},.025);
  g.players[1].work={id:"board",session:2,answer:"seat-only"};
  g.players[1].impactCue={x:1,z:1};
  g.players[2].hidden=301;
  g.players[3].romanResult={seq:2};
  g.players[4].eliminated=true;
  Object.assign(g.players[5],{heartbeat:.625,heartbeatPhase:.375,heartbeatProximity:1});
  g.team.offers[1]={from:2,to:3};
  recordTeamHitReveal(g,g.players[1],g.ghost);
  const batch=snapshotBatch(g);
  const shared=batch.shared(1).common;
  assert(!JSON.stringify(shared).includes("seat-only"));
  for(const slot of [1,3,2,4,5,6,7,0]){
   const {common,...privatePart}=batch.shared(slot);
   assert.deepEqual(json(common),json(shared));
   assert.deepEqual(json(restoreSurvivor(shared,privatePart)),json(stateFor(g,slot)));
   assert.deepEqual(json(batch(slot)),json(stateFor(g,slot)));
  }
  for(const slot of [8,9]){
   assert.throws(()=>batch.shared(slot));
   assert.deepEqual(json(batch(slot)),json(stateFor(g,slot)));
  }
  g.result="won";assert.throws(()=>snapshotBatch(g).shared(1));
 });
}

function fixture(g){
 const relay=[],answers=[],sender=new SharedSender(23);
 const lobby={group:sender,sharedRelay:true,signalReady:true,socket:{readyState:1,bufferedAmount:0,send:data=>relay.push(data.slice().buffer)}};
 const peers=[1,2,3].map(slot=>{
  const out=[],p={slot,frameEpoch:23,relayBit:1<<(slot-1),out};
  const rx=p.rx=new SharedReceiver(23,data=>answers.push([p,data]),msg=>out.push(msg.game));
  p.channel={readyState:"open",bufferedAmount:0,send:data=>typeof data==="string"?rx.part(JSON.parse(data)):rx.block(data.slice().buffer)};
  return p;
 });
 function ack(){
  for(const [p,data] of answers.splice(0))sender.ack(p,data);
 }
 function send(now){const active=sender.send(lobby,peers,snapshotBatch(g).shared,now);ack();return active;}
 return {peers,relay,send,ack,lobby,sender};
}
test("one encode per cohort, reordered WS, lost delta, cache deletion and late stranger packets preserve a private view",()=>{
 const g=start("hospital"),{peers,relay,send,ack,sender}=fixture(g);
 const actor=g.players[1];
 Object.assign(actor,{heartbeat:1,heartbeatPhase:0,heartbeatProximity:1,impactCue:{seq:1},romanResult:{ok:true}});
 g.team.offers[1]={from:1,to:2};
 assert.equal(send(0).size,3);
 assert.equal(sender.frameSender.seq,1);assert.equal(relay.length,0);
 for(const p of peers)assert.deepEqual(p.out[0],json(stateFor(g,p.slot)));
 g.seconds-=.1;delete actor.impactCue;delete actor.romanResult;
 g.team.offers[1].to=3;
 send(100);
 assert.equal(relay.length,1);assert.equal(new Uint8Array(relay[0])[2],7);
 g.seconds-=.1;delete actor.heartbeatProximity;
 send(200);
 for(const p of peers){
  p.rx.block(relay[1],true);
  p.rx.block(relay[0],true);
  assert.equal(p.out.length,2);
  assert.deepEqual(p.out.at(-1),json(stateFor(g,p.slot)));
  assert.equal(p.rx.parts.size,0);
 }
 ack();
 const stale=new SharedReceiver(24,()=>assert.fail(),()=>assert.fail());
 stale.block(relay[1],true);assert.equal(stale.common.size,0);
});
test("different hit disclosure, a missing dictionary, queued channels and big private boards fall back independently",()=>{
 const g=start("dorm"),{peers,relay,send,lobby}=fixture(g);
 recordTeamHitReveal(g,g.players[1],g.ghost);
 const selected=send(0);
 assert.equal(selected.size,2);assert(!selected.has(peers[0]));
 send(100);assert.equal(new Uint8Array(relay[0])[2],6);
 peers[2].groupKey=null;assert.equal(send(200).size,0);
 peers[2].groupKey=1;
 g.players[2].work={id:"tools",data:"x".repeat(1500)};
 assert.equal(send(300).size,0);
 delete g.players[2].work;
 lobby.socket.bufferedAmount=32768;send(400);
 assert.equal(relay.length,1);
 assert.deepEqual(peers[2].out.at(-1),json(stateFor(g,3)));
});
test("missing WS replies return to RTC after 350ms and obey quota and cooldown",()=>{
 const g=start("dorm"),{peers,relay,send,lobby}=fixture(g);
 send(0);send(110);send(220);assert.equal(relay.length,2);
 g.seconds--;send(470);
 for(const p of peers){
  assert.deepEqual(p.out.at(-1),json(stateFor(g,p.slot)));
  p.rx.block(relay[0],true);assert.equal(p.out.length,2);
 }
 send(600);assert.equal(relay.length,2);
 send(5600);lobby.relayCount=18000;send(5750);assert.equal(relay.length,2);
});
test("unchanged keys refresh within input TTL, identical taps and releases always pass",()=>{
 const packets=[],p={channel:{readyState:"open",bufferedAmount:0,send:m=>packets.push(m)}};
 const send=(time,input)=>Lobby.prototype.send.call({host:false,connected:()=>[p]},{type:"input",input},undefined,time);
 for(let t=0;t<500;t+=50)send(t,{forward:1});
 assert.equal(packets.length,3);
 send(501,{forward:0});send(530,{forward:0,use:true});send(550,{forward:0,use:true});send(570,{forward:0});
 assert.equal(packets.length,7);
});
test("only a current assigned helper can suggest an active bot waypoint and it cannot move the actor",()=>{
 const g=start("hospital"),p=g.players[6],tasks=[];
 g.ghost.active=g.partner.active=false;
 Object.assign(p,{x:1,z:1,floor:11});
 const to={x:10,z:10,floor:11},peer={slot:1,helper:true,channel:{readyState:"open",bufferedAmount:0,send:m=>tasks.push(JSON.parse(m))}};
 const state=new BotAssist(g,1);state.refresh([peer]);
 assert.equal(assistedTurn(g,p,to,100),null);
 assert.equal(tasks.length,1);
 const reply=solveRoute(g,tasks[0],null,()=>to);
 state.answer({...peer},reply,101);
 state.answer(peer,{...reply,epoch:2},101);
 assert.equal(assistedTurn(g,p,to,102),null);
 state.answer(peer,reply,120);
 assert.deepEqual(assistedTurn(g,p,to,130),to);
 assert.equal(p.x,1);
 const walk={forward:1,right:0,yaw:1};
 rememberWalk(g,p,to,walk);
 g.team.time+=.02;
 assert.deepEqual(recentWalk(g,p),walk);
 g.ghost.active=true;Object.assign(g.ghost,{x:2,z:2,floor:11});
 assert.equal(recentWalk(g,p),null);
 assert.equal(assistedTurn(g,p,to,155),null);
 g.ghost.active=false;
 peer.channel.readyState="closed";
 assert.equal(assistedTurn(g,p,to,160),null);
 peer.channel.readyState="open";
 assistedTurn(g,p,to,1000);
 state.answer(peer,{...reply,ticket:tasks[1].ticket},1300);
 assert.equal(assistedTurn(g,p,to,1310),null);
 assert.equal(tasks.length,2);
});
test("cached survivor audio matches directed gains and does not retain a previous tick",()=>{
 for(const map of ["dorm","hospital"]){
  const g=start(map);
  if(map==="dorm"){Object.assign(g.players[1],{x:-8,z:-10,floor:2});Object.assign(g.players[2],{x:-8,z:-9.5,floor:2});assert(voiceGain(g,1,2)>0);}
  const old=voiceRoutes(g);
  for(let i=0;i<10;i++)for(let j=0;j<10;j++)assert.equal(old(i,j),voiceGain(g,i,j));
  g.players[1].eliminated=true;assert.equal(voiceRoutes(g)(2,1),0);
 }
});

test("a future WS block arriving before an older full RTC frame still joins its own ordered part",()=>{
 const g=start("dorm"),{peers,relay,send}=fixture(g);
 send(0);
 const p=peers[0],saved=p.channel.send;
 let late;
 p.channel.send=data=>{late=data;};
 g.seconds--;send(120);p.rx.block(relay[0],true);
 p.rx.clear();
 saved(late);
 assert.deepEqual(p.out.at(-1),json(stateFor(g,1)));
});

test("result cancels pending group encoding and prevents a stale render even if the worker replies late",()=>{
 const g=start("dorm"),{peers,lobby,sender,send}=fixture(g);
 let callback,cancelled=false;
 lobby.frames={enqueue(group,raw,now,reply){callback=reply;return true;},cancel(job){if(job===sender)cancelled=true;}};
 send(0);
 lobby.host=true;lobby.connected=()=>peers;
 const packets=[];
 for(const p of peers)p.channel.send=data=>packets.push(data);
 Lobby.prototype.send.call(lobby,{type:"result",game:{result:"won"}});
 callback({key:{seq:1},seq:1,packet:new Uint8Array(30)});
 assert(cancelled);assert.equal(packets.length,3);
 assert(packets.every(s=>JSON.parse(s).type==="result"));
});
