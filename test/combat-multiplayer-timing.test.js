import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {HospitalFrameSender,HospitalFrameReceiver} from "../src/frame-codec.js";
import {clear,sight} from "../src/floor.js";
import {attackReady} from "../src/ghost-combat.js";

const dt=.025, idle={yaw:Math.PI,pitch:0,forward:0,right:0,light:false,run:false};
function setup(type,secondary=false){
 const game=newGame(Array.from({length:10},(_,i)=>i),{
  dormV2:true,ghostSlot:8,ghostType:secondary?"warden":type,ghostPerk:"golden",
  secondGhost:{slot:9,type:secondary?type:"doll",perk:"golden"},rescuePilot:true
 });
 const h=secondary?game.partner:game.ghost,other=secondary?game.ghost:game.partner;
 Object.assign(h,{x:8,z:-8,floor:2,yaw:0,active:true,skillLock:0,wakeRemaining:0,v2:true});
 Object.assign(other,{x:8,z:7,floor:3,yaw:0,active:true,skillLock:0,wakeRemaining:0,v2:true});
 Object.assign(game.players[0],{x:8,z:-6.75,floor:2,shield:0,v2:true});
 assert(clear(h.x,h.z,h.floor,true,true,game));
 assert(clear(game.players[0].x,game.players[0].z,2,true,true,game));
 assert(sight(h,game.players[0],game));
 return {game,h,other,p:game.players[0]};
}
function peerPair(){
 const sender=new HospitalFrameSender(1),receiver=new HospitalFrameReceiver(1);
 return (game,slot,now)=>{
  const projected=JSON.parse(JSON.stringify({type:"frame",game:stateFor(game,slot)}));
  const prepared=sender.prepare(JSON.stringify(projected),now);
  assert(prepared,"encode authoritative frame");
  assert(sender.commit(prepared,now));
  const got=receiver.receive(prepared.packet);
  assert.deepEqual(got.message,projected,"guest receives exact snapshot; not local prediction");
  if(got.ack)assert(sender.ack(got.ack));
  return got.message.game;
 };
}
const actorIn=(world,id)=>world.ghost.slot===id?world.ghost:world.partner;
test("10-role compressed snapshots synchronize each hunter's hit recovery without leaking perks or applying a second hit",()=>{
 for(const [type,secondary] of [["warden",false],["doll",true],["blackout",true]]){
  const {game,h,other,p}=setup(type,secondary);
  const peers=[0,8,9].map(slot=>({slot,frame:peerPair()}));
  const slot=h.slot,seq=h.attackSeq||0;
  let tick=0;const advance=cmd=>{
    step(game,{[slot]:{...idle,...cmd}},dt);tick++;
    if(tick%4===0||h.catches===1&&h.attack?.remaining===h.attack?.duration){
      for(const {slot:viewer,frame} of peers){
       const snap=frame(game,viewer,tick*25);
       const a=actorIn(snap,slot),b=actorIn(snap,other.slot);
       assert.equal(a.attackSeq,h.attackSeq);
       assert.deepEqual(a.attack,h.attack);
       assert.equal(a.catches,h.catches);assert.equal(b.catches,other.catches);
       if(viewer!==slot)assert.equal(a.perk,undefined);
      }
    }
  };
  advance({attack:true});
  while(!h.catches&&tick<60)advance({});
  assert.equal(h.catches,1,type);assert.equal(p.lives,1);assert.equal(h.attack.outcome,"hit");
  assert.equal(h.attack.duration,2.8);assert.equal(h.attack.remaining,2.8);
  assert.equal(h.attackSeq,seq+1);assert.equal(other.catches,0);
  // Continuous attempted skill/attack/perk spam cannot bypass the one host clock.
  for(let i=0;i<111;i++){advance({attack:true,skill:true,perk:true,forward:1,run:true});assert(h.attack);assert.equal(h.catches,1);assert.equal(h.attackSeq,seq+1);}
  advance({});
  assert(!h.attack, type+" recovery ended at 112×25ms");
  assert(attackReady(h));assert.equal(h.catches,1);assert.equal(other.catches,0);
 }
});
test("Warden dash in a 10-role round sends one windup/strike/recovery to both hunter roles and the survivor",()=>{
 for(const secondary of [false,true]){
  const {game,h,other,p}=setup("warden",secondary);
  p.z=-5;assert(sight(h,p,game));
  const peers=[0,8,9].map(slot=>({slot,frame:peerPair()}));
  let tick=0,lastPhase="",sawTravel=false;const phases=[],seq=h.attackSeq||0;
  const advance=(cmd)=>{
    step(game,{[h.slot]:{...idle,...cmd}},dt);tick++;
    const phase=h.attack?.phase||"idle";
    if(phase!==lastPhase){phases.push(phase);lastPhase=phase;}
    if(h.dash?.phase==="travel"){sawTravel=true;assert.equal(h.catches,0);}
    if(tick%4===0||h.catches===1&&h.attack?.remaining===h.attack?.duration){
      for(const {slot,frame} of peers){
       const a=actorIn(frame(game,slot,tick*25),h.slot);
       assert.deepEqual(a.attack,h.attack);assert.deepEqual(a.dash,h.dash);
       assert.equal(a.catches,h.catches);
      }
    }
  };
  advance({skill:true});
  assert.equal(h.attack?.phase,"windup");assert.equal(h.catches,0);
  for(let i=0;i<55&&!h.catches;i++)advance({});
  assert(sawTravel);assert.equal(h.catches,1);assert.equal(h.attack?.duration,2.8);
  assert.equal(h.attackSeq,seq+1);assert.equal(phases.filter(v=>v==="windup").length,1);
  assert.equal(p.lives,1);assert.equal(other.catches,0);
  for(let i=0;i<112;i++)advance({attack:true,skill:true});
  assert.equal(h.catches,1);assert.equal(h.attackSeq,seq+1);
 }
});

test("a lethal nonterminal impact stays visible at contact through the 2.8s wipe on both survivor and hunter snapshots",()=>{
 for(const [type,secondary] of [["warden",false],["doll",true],["blackout",true]]){
  const {game,h,p}=setup(type,secondary);game.rescuePilot=false;
  Object.assign(p,{lives:1,hits:1,shield:0});
  // One observer stands on the same legal corridor; other survivors are
  // alive downstairs, so this is a lethal hit but not a terminal round.
  Object.assign(game.players[1],{x:8,z:-4.5,floor:2,v2:true});
  const at={x:h.x,z:h.z,floor:h.floor},slot=h.slot,views=[1,8,9].map(v=>({v,frame:peerPair()}));
  for(let i=0;i<50&&!h.catches;i++)step(game,{[slot]:{...idle,attack:i===0}},dt);
  assert(p.eliminated);assert(!game.result);assert.equal(h.attack.duration,2.8);
  for(const {v,frame} of views){
   const observed=actorIn(frame(game,v,100),slot);
   assert.equal(observed.rescueRecovery,true,"visible hit/recovery pose for other players");
   assert.deepEqual({x:observed.x,z:observed.z,floor:observed.floor},at);
   assert.equal(observed.attack.outcome,"hit");
  }
  for(let i=0;i<111;i++){step(game,{[slot]:{...idle,attack:true,skill:true}},dt);assert.deepEqual({x:h.x,z:h.z,floor:h.floor},at);assert(h.attack);}
  step(game,{[slot]:{...idle}},dt);
  assert(attackReady(h));assert.deepEqual({x:h.x,z:h.z,floor:h.floor},at,"hunter never teleports at wipe completion");
  for(const {v,frame} of views){const observed=actorIn(frame(game,v,2900),slot);assert(!observed.attack);assert(!observed.rescueRecovery);}
 }
});
