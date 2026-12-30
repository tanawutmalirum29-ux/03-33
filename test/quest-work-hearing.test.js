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
