import test from "node:test";
import assert from "node:assert/strict";
import {newGame,stateFor} from "../src/game.js";
import {noiseLevel,pulseQuestWorkSound,heardDirections,ageNoise} from "../src/hearing.js";
import {questAttempt,questView,cancelQuestWork} from "../src/quest-work.js";
const world=(controlled=false)=>{
 const g=newGame(controlled?[0,1,2]:[0,1],{ghostSlot:controlled?2:null,questEnabled:true});
 Object.assign(g.ghost,{active:true,x:0,z:-4,floor:3,delay:0,perk:"lightborn"});
 Object.assign(g.players[0],{x:0,z:-5,floor:3,lives:2,hits:0,motion:0});
 return g;
};
test("quest work sound tapers continuously to zero at five meters, same for human and bot, walls muffle and floors block",()=>{
 for(const controlled of [false,true]){
  const g=world(controlled),p=g.players[0],levels=[1,2,4,4.99,5,5.01].map(d=>noiseLevel(g,{...p,z:g.ghost.z-d},"questWork"));
  assert(levels[0]>levels[1]&&levels[1]>levels[2]&&levels[2]>levels[3]&&levels[3]>0);
  assert.equal(levels[4],0);assert.equal(levels[5],0);
  assert.equal(noiseLevel(g,{...p,floor:2},"questWork"),0);
  assert(noiseLevel(g,{...p,x:2.7,z:-4},"questWork")<noiseLevel(g,{...p,x:0,z:-6.7},"questWork"));
  p.therapyRemaining=1;assert.equal(noiseLevel(g,p,"questWork"),0);
 }
});
test("validated work sends local directional cues to human hunter without coordinates, and ordinary bots follow impact",()=>{
 for(const controlled of [false,true]){
  const g=world(controlled),p=g.players[0];
  g.team.time=5;
  assert(pulseQuestWorkSound(g,p,"0"));assert.equal(g.ghost.noises[0].kind,"questWork");
  assert.equal(pulseQuestWorkSound(g,p,"0"),false);assert.equal(g.ghost.noises.length,1);
  if(controlled){
   const cue=heardDirections(stateFor(g,2).ghost)[0];assert.equal(cue.kind,"questWork");assert(!("x" in cue)&&!("slot" in cue));
   assert(!stateFor(g,0).ghost.noises.some(e=>e.kind==="questWork"));
  }else {assert.equal(g.ghost.trail.kind,"questWork");assert.equal(g.ghost.trail.z,p.z);}
  g.team.time+=.8;assert(pulseQuestWorkSound(g,p,"0"));
  ageNoise(g.ghost,2);assert.equal(g.ghost.noises.length,0);
 }
});
test("ordinary quest opening/forged packets/cancellation silent; correct work pulses audible without repeated packet spam",()=>{
 const g=world();g.questEnabled=true;g.elapsedPlay=0;const p=g.players[0],s={id:"test:wires",type:"wires",title:"ซ่อมไฟ",x:p.x,z:p.z,floor:p.floor,seconds:8};
 questAttempt(g,p,s,true);let v=questView(g,p);assert(v);assert.equal(g.ghost.noises.length,0);
 questAttempt(g,p,s,"quest:badnonce:bad");assert.equal(g.ghost.noises.length,0);
 const cmd="quest:"+v.nonce+":"+v.options.find(o=>o.label===v.clueKey).value;
 questAttempt(g,p,s,cmd);assert.equal(g.ghost.noises.at(-1)?.kind,"questWork");
 const seq=g.ghost.noiseSeq;questAttempt(g,p,s,cmd);assert.equal(g.ghost.noiseSeq,seq);
 cancelQuestWork(g,p);g.team.time+=2;questAttempt(g,p,s,cmd);assert.equal(g.ghost.noiseSeq,seq);
});
test("Vesper echo perk extends only physical work sound; no coordinates, no floor/world bypass, no extra event from idle",()=>{
 for(const controlled of [false,true]){
  const game=world(controlled),g=game.ghost,p=game.players[0];
  g.type="shadow";g.perk="shadowEcho";
  const source=d=>({...p,z:g.z-d});
  assert(noiseLevel(game,source(6),"questWork")>0);assert.equal(noiseLevel(game,source(6.5),"questWork"),0);
  g.shadowActive=true;assert(noiseLevel(game,source(7),"questWork")>0);assert.equal(noiseLevel(game,source(8),"questWork"),0);
  assert.equal(noiseLevel(game,{...source(3),floor:g.floor-1},"questWork"),0);
  assert.equal(noiseLevel(game,{...source(3),worldId:999},"questWork"),0);
  assert.equal(noiseLevel(game,{...source(3),hidden:true},"questWork"),0);
  assert.equal(noiseLevel(game,{...source(3),therapyRemaining:1},"questWork"),0);
  game.team.time=3;Object.assign(p,source(7));assert(pulseQuestWorkSound(game,p,"0"));
  const c=heardDirections(g)[0];assert(c);assert(c.rangeRatio>.8&&c.rangeRatio<1);assert(!("x" in c)&&!("slot" in c)&&!("audibleRange" in c));
  if(controlled){assert(!stateFor(game,0).ghost.noises.some(e=>e.kind==="questWork"));}
  else {assert.equal(g.trail.kind,"questWork");assert.equal(g.trail.z,p.z);}
  assert.equal(pulseQuestWorkSound(game,p,"0"),false);
  g.type="warden";assert.equal(noiseLevel(game,source(6),"questWork"),0);
 }
});
