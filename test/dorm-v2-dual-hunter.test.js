import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {hunters,asHunter} from "../src/hunters.js";
import {distance,clear,sight} from "../src/floor.js";
import {emitNoise} from "../src/hearing.js";
import {guardCanStun} from "../src/abilities.js";
import {voiceActor} from "../src/voice.js";
const idle={yaw:0,pitch:0,forward:0,right:0,light:false,run:false};
const fixture=(type="warden",perk="lightborn")=>{
 const g=newGame([0,1,2,3],{dormV2:true,ghostSlot:2,secondGhost:{slot:3,type,perk},careers:{0:"guard"},rescuePilot:true});
 // Isolate host interactions with two lawful corridor positions; placement
 // of real starting actors is separately validated by quest/spawn tests.
 Object.assign(g.players[0],{x:8,z:-7,floor:2,v2:true});
 Object.assign(g.players[1],{x:8,z:7,floor:3,v2:true});
 Object.assign(g.ghost,{x:8,z:6,floor:3,v2:true,yaw:0});
 Object.assign(g.partner,{x:8,z:-8,floor:2,v2:true,yaw:0});
 return g;
};
const ticks=(g,n,commands={})=>{for(let i=0;i<n;i++)step(g,Object.fromEntries([0,1,2,3].map(slot=>[slot,{...idle,...(i===0?commands[slot]:{yaw:commands[slot]?.yaw??0,light:commands[slot]?.light??false})}])),.025);};
test("both real hunters have separate five-second waits, attack actual legal victims independently, share one immutable outcome",()=>{
 const g=fixture();
 const start=hunters(g).map(h=>[h.x,h.z,h.floor]);
 ticks(g,199,{2:{attack:true,forward:1},3:{attack:true,forward:1}});
 assert.deepEqual(hunters(g).map(h=>[h.x,h.z,h.floor]),start);
 assert(hunters(g).every(h=>!h.active&&!h.attack));
 ticks(g,1);assert(hunters(g).every(h=>h.active));
 for(const [i,p] of Object.values(g.players).entries())p.shield=0;
 ticks(g,30,{2:{attack:true,yaw:Math.PI},3:{attack:true,yaw:Math.PI}});
 assert.equal(g.ghost.catches,1);assert.equal(g.partner.catches,1);
 assert.equal(g.players[0].lives,1);assert.equal(g.players[1].lives,1);
 assert.equal(g.ghost.slot,2);assert.equal(g.partner.slot,3);
 removePlayer(g,3);assert.equal(g.partner.slot,null);assert.equal(g.ghost.slot,2);
 assert.equal(g.roundOutcomeRoster.hunters[1].disconnected,true);
 removePlayer(g,0);removePlayer(g,1);assert.equal(g.result,"abandoned");assert.equal(g.roundOutcome.hunters.length,2);
});
test("partner-only vision and sound; projections swap canonically without leaking other hunter state",()=>{
 const g=fixture("doll","listen");g.ghost.active=g.partner.active=true;
 assert(emitNoise(g,g.players[0],"walk",{slot:0}));
 assert(g.partner.noises.length);assert(!g.ghost.noises.length);
 g.partner.listenMarks=[{x:8,z:-7,floor:2}];
 g.ghost.trail={slot:1,x:8,z:7,floor:3};
 const first=stateFor(g,2),second=stateFor(g,3),human=stateFor(g,0);
 assert.equal(first.ghost.slot,2);assert.equal(second.ghost.slot,3);
 assert.deepEqual(first.players[0],{obscured:true});assert(!second.players[0].obscured);
 assert.deepEqual(second.players[1],{obscured:true});
 assert.equal(first.partner.perk,undefined);assert.equal(first.partner.listenMarks,undefined);
 assert.equal(second.partner.trail,null);assert.equal(human.partner.perk,undefined);
 assert.equal(second.ghost.noises[0].x,undefined);assert.equal(second.ghost.noises[0].slot,undefined);
 assert.equal(voiceActor(g,3),g.partner);assert.equal(g.ghost.slot,2);
});
test("ward and guard affect the actual second hunter, not distant primary",()=>{
 for(const skill of [false,true]){
  const g=fixture("doll");g.ghost.active=g.partner.active=true;
  Object.assign(g.players[0],{x:8,z:-5,floor:2,yaw:0});
  Object.assign(g.partner,{x:8,z:-9,floor:2,yaw:0});
  assert(sight(g.players[0],g.partner,g),"fixture corridor clear");
  if(skill)assert(guardCanStun(g,g.players[0]));
  ticks(g,24,{0:{[skill?"skill":"ward"]:true}});
  assert(skill?g.players[0].guardHit:g.players[0].wardHit);
  assert(g.partner.stun>0);assert.equal(g.ghost.stun,0);
 }
});
test("simultaneous beam charges are separate; turning one hunter resets only its own",()=>{
 const g=fixture("doll");
 Object.assign(g.players[0],{x:8,z:-5,floor:2});Object.assign(g.partner,{x:8,z:-8,floor:2,yaw:0,active:true});
 Object.assign(g.players[1],{x:8,z:9,floor:3});Object.assign(g.ghost,{x:8,z:6,floor:3,yaw:0,active:true});
 ticks(g,40,{0:{light:true},1:{light:true},2:{yaw:Math.PI},3:{yaw:Math.PI}});
 assert(g.players[0].partnerCharge>.9);assert(g.players[1].beamCharge>.9);
 ticks(g,41,{0:{light:true},1:{light:true},2:{yaw:0},3:{yaw:Math.PI}});
 assert(g.partner.frozen);assert(!g.ghost.frozen);assert.equal(g.players[1].beamCharge,0);
});
test("two AI hunters receive their own audible clue and legal attacks; old short cannot instantiate second",()=>{
 const g=fixture("doll");g.ghost.slot=g.partner.slot=null;
 Object.assign(g.ghost,{active:true});Object.assign(g.partner,{active:true});
 for(let i=0;i<35;i++)step(g,{},.025);
 assert(g.ghost.catches>0);assert(g.partner.catches>0);
 const legacy=newGame([0,1],{secondGhost:{slot:1,type:"doll"}});
 assert.equal(legacy.partner,undefined);assert(legacy.players[1]);
});
test("actual work completion sends same stationary notice to both real hunters, none to survivors",async()=>{
 const {target}=await import("../src/dorm-quests.js");
 const {actionAt}=await import("../src/story.js");
 const {solveDormView}=await import("../src/dorm-ai.js");
 const g=fixture();g.ghost.wakeRemaining=g.partner.wakeRemaining=5000;
 const p=g.players[0],at=target(g,"tools");
 Object.assign(p,at.stand,{yaw:Math.atan2(at.dx,at.dz),pitch:0});
 assert.equal(actionAt(g,p)?.idTask,"tools");
 const tick=extra=>step(g,{0:{...idle,yaw:p.yaw,...extra}},.025);
 tick({use:true});assert.equal(p.work?.id,"tools");
 const view={};for(let i=0;i<4800&&p.work;i++){
  view.work=stateFor(g,0).players[0].work;const packet=solveDormView(g,view,.025);
  tick(packet?{work:packet}:{});
  if(p.work)assert.equal(stateFor(g,3).questCompletionNotices,undefined);
 }
 assert(!p.work);
 const notice=stateFor(g,2).questCompletionNotices;
 assert.deepEqual(notice,stateFor(g,3).questCompletionNotices);
 assert.deepEqual(notice[0],{seq:1,x:at.x,z:at.z,floor:at.floor,ttl:8});
 assert.equal(stateFor(g,0).questCompletionNotices,undefined);
 for(let i=0;i<322;i++)tick({});
 assert.equal(stateFor(g,2).questCompletionNotices,undefined);assert.equal(stateFor(g,3).questCompletionNotices,undefined);
});
test("10 real role IDs 0–9 resolve both human-controlled hunters including high slots",async()=>{
 const {sanitizeSpeakers}=await import("../src/voice-activity.js");
 const g=newGame(Array.from({length:10},(_,i)=>i),{dormV2:true,ghostSlot:8,secondGhost:{slot:9,type:"blackout",perk:"listen"}});
 assert.equal(Object.keys(g.players).length,8);
 assert.equal(stateFor(g,8).ghost.slot,8);assert.equal(stateFor(g,9).ghost.slot,9);
 assert.equal(voiceActor(g,8),g.ghost);assert.equal(voiceActor(g,9),g.partner);
 assert.equal(sanitizeSpeakers(Array.from({length:10},(_,slot)=>({slot,level:1}))).length,10);
});
test("second hunter attack, ward and guard respect actual walls and protected states",()=>{
 const g=fixture();
 Object.assign(g.players[0],{x:-12,z:-6.75,floor:2,yaw:Math.PI/2});
 Object.assign(g.partner,{x:-13.25,z:-6.75,floor:2,yaw:Math.PI/2,active:true});
 assert(clear(g.players[0].x,g.players[0].z,2,true,true,g));assert(clear(g.partner.x,g.partner.z,2,true,true,g));
 assert(!sight(g.partner,g.players[0],g));
 ticks(g,30,{3:{attack:true,yaw:-Math.PI/2}});
 assert.equal(g.partner.catches,0);assert.equal(g.players[0].lives,2);
 for(const protectedBy of ["gold","dash","cloak"]){
  const w=fixture(protectedBy==="cloak"?"blackout":"warden");
  Object.assign(w.partner,{active:true,x:8,z:-9,floor:2,yaw:0});
  Object.assign(w.players[0],{x:8,z:-5,floor:2,yaw:0});
  if(protectedBy==="gold")w.partner.goldTime=5;
  if(protectedBy==="cloak")w.partner.power=5;
  if(protectedBy==="dash")w.partner.dash={phase:"travel",remaining:1,yaw:0,travelled:0};
  ticks(w,20,{0:{skill:true}});
  assert.equal(w.partner.stun,0);assert.equal(w.ghost.stun,0);
 }
});
