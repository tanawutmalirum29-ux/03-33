import {chaseAt} from "../src/chase-plan.js";
import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {ravenView,pressRaven,tickRavenMovement,ravenDodgeLane} from "../src/raven.js";
import {beginAttack,attackYaw,attackRules,meleeBarrierBlocked} from "../src/ghost-combat.js";
import {scoreSnapshot} from "../src/score-system.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {noteRemoteInput,expireRemoteInputs} from "../src/remote-input.js";
import {clear,sight} from "../src/floor.js";
const idle={yaw:0,pitch:0,forward:0,right:0,light:false};
const skill={...idle,forward:-1,skill:true};
function fixture({survivor=0,hunter=2,second=false,map="dorm"}={}){
 const others=[0,1,2,3].filter(i=>i!==survivor&&i!==hunter),slots=second?[survivor,hunter,...others]:[survivor,hunter,others[0]];
 const g=newGame(slots,{map,dormV2:map==="dorm",mapScope:"full",ghostSlot:hunter,careers:{[survivor]:"raven"},rescuePilot:true,spawnRandom:()=>.5,...(second?{secondGhost:{slot:others[1],type:"warden"}}:{})}),p=g.players[survivor],h=g.ghost;
 const x=map==="dorm"?8:-39,z=map==="dorm"?-6.75:-15,floor=map==="dorm"?2:12;
 Object.assign(p,{x,z,floor,yaw:0,lives:2,shield:0});
 for(const q of Object.values(g.players))if(q!==p)q.floor=floor+1;
 for(const h of [g.ghost,g.partner].filter(Boolean))Object.assign(h,{active:true,delay:0,stun:0,wakeRemaining:0,attack:null,x:p.x,z:p.z-.5,floor:p.floor,yaw:0,hearts:4});
 assert(clear(p.x,p.z,p.floor,true,true,g));assert(sight(h,p,g));
 return {g,p,h};
}
function arm(h,p,t){h.attack=null;h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=t;}
test("180ms inclusive boundary: host contact before/equal succeeds, just after hits; both maps",()=>{
 for(const map of ["dorm","hospital"])for(const ms of [179,180,181]){
  const {g,p,h}=fixture({map});arm(h,p,ms/1000);
  step(g,{0:{...skill}},.25);
  assert.equal(p.lives,ms<=180?2:1,map+" "+ms);
  assert.equal(h.catches,ms<=180?0:1);
  assert.equal(scoreSnapshot(g,p).skill,ms<=180?1:undefined);
 }
});
test("an already-missing attack earns nothing, even if Raven spends a charge",()=>{
 for(const map of ["dorm","hospital"]){
  const {g,p,h}=fixture({map});arm(h,p,.08);h.attack.yaw=Math.PI;h.yaw=Math.PI;
  step(g,{0:{...skill}},.30);
  assert.equal(p.lives,2);assert.equal(h.catches,0);assert.equal(scoreSnapshot(g,p).skill,undefined);assert(p.ravenStagger>0);
 }
});
test("late active sweep can deal ordinary damage once the perfect interval is over",()=>{
 const {g,p,h}=fixture();arm(h,p,.12);h.attack.yaw=Math.PI;
 step(g,{0:{...skill}},.18);assert.equal(h.attack.phase,"strike");assert.equal(p.lives,2);
 // A subsequent actual contact during the still-live sweep. The hunter's
 // position is fixture-controlled to distinguish it from the first miss.
 Object.assign(h,{x:p.x,z:p.z+.35});step(g,{},.025);
 assert.equal(p.lives,1);assert.equal(h.catches,1);assert.equal(scoreSnapshot(g,p).skill,undefined);
});
test("two hunters committing identical sequence numbers at same time: one perfect, other real hit",()=>{
 const {g,p,h}=fixture({second:true});const other=g.partner;
 arm(h,p,.08);arm(other,p,.08);assert.equal(h.attackSeq,other.attackSeq);
 step(g,{0:{...skill}},.2);
 assert.equal(scoreSnapshot(g,p).skill,1);assert.equal(p.lives,1);assert.equal(h.catches+other.catches,1);assert.equal([h,other].filter(q=>q.attack?.outcome==="miss").length,1);
});
const peer=()=>{const sender=new HospitalFrameSender(1),receiver=new HospitalFrameReceiver(1);return (g,slot,t)=>{
 const raw=JSON.stringify({type:"frame",game:stateFor(g,slot)}),data=sender.prepare(raw,t);assert(data);assert(sender.commit(data,t));
 const got=receiver.receive(data.packet);assert.deepEqual(got.message,JSON.parse(raw));if(got.ack)assert(sender.ack(got.ack));return got.message.game;
};};
test("swapped host/guest seats and modeled input arrival delay: host/recipient codec agree, never backdate",()=>{
 for(const survivor of [0,2])for(const delay of [0,50,225]){
  const hunter=survivor===0?2:0,{g,p,h}=fixture({survivor,hunter,map:"hospital"}),receive=peer(),hunterReceive=peer(),inputs={},received=new Map();
  arm(h,p,.2);
  // Input is emitted at 75ms; only its host receipt time controls the
  // actual dodge. 225ms delivery is after the already resolved attack.
  const arrival=75+(survivor===0?0:delay);let sent=false;
  for(let t=0;t<450;t+=25){
   if(!sent&&t>=arrival){inputs[survivor]=sanitizeRemoteInput({...skill,clientTime:75,x:9999});noteRemoteInput(received,survivor,t);sent=true;}
   expireRemoteInputs(inputs,received,t);step(g,inputs,.025);
   if(t%100===0){
    const own=receive(g,survivor,t),hv=hunterReceive(g,hunter,t);
    assert.equal(own.players[survivor].lives,p.lives);assert.equal(own.raven.own.charges,ravenView(g,p).own.charges);
    assert(!hv.raven?.own);assert.equal(hv.ghost.catches,h.catches);
   }
  }
  const late=survivor!==0&&delay===225;assert.equal(p.lives,late?1:2);assert.equal(scoreSnapshot(g,p).skill,late?undefined:1);
 }
});

test("real low window barrier defeats both current and original dodge contact despite clear sight",()=>{
 for(const map of ["dorm","hospital"]){
  const {g,p,h}=fixture({map});let setup;
  outer:for(const floor of map==="dorm"?[1,2,3,4]:[10,11,12,13])for(const w of chaseAt(g,floor).windows)for(const side of [-1,1])for(const off of [.55,.70,.85,1]){
   const dx=w.axis==="z"?side:0,dz=w.axis==="x"?side:0;
   Object.assign(p,{x:w.x+dx*off,z:w.z+dz*off,floor});Object.assign(h,{x:w.x-dx*off,z:w.z-dz*off,floor});
   if(clear(p.x,p.z,floor,true,true,g)&&clear(h.x,h.z,floor,true,true,g)&&sight(h,p,g)&&meleeBarrierBlocked(g,h,p)&&ravenDodgeLane(g,p,dx,dz)>.3){
     setup={dx,dz};break outer;
   }
  }
  assert(setup,"authored transparent sill fixture "+map);arm(h,p,.075);
  const yaw=Math.atan2(setup.dx,setup.dz);step(g,{0:{...skill,yaw}},.25);
  assert.equal(ravenView(g,p).own.charges,1);assert.equal(p.lives,2);assert.equal(scoreSnapshot(g,p).skill,undefined);assert.equal(h.attack?.outcome,"miss");
 }
});
