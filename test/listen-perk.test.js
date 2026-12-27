import test from "node:test";
import assert from "node:assert/strict";
import { LISTEN, remainingListens, listening, startListen, recordListenActivity, tickListen, botWantsListen } from "../src/listen-perk.js";
import { PERKS, perkReady, activatePerk } from "../src/ghost-perks.js";
import { newGame, step, stateFor } from "../src/game.js";
import { tickTeam } from "../src/team-play.js";
import { stunGhost } from "../src/abilities.js";
import { attackReady } from "../src/ghost-combat.js";
import { addItem } from "../src/inventory.js";
import { panel,north } from "../src/floor.js";
import { tickTeamSanity } from "../src/fear-awareness.js";
import { ageNoise,emitNoise } from "../src/hearing.js";
const idle={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
function world(perk="listen",type="warden"){
 const g=newGame([0,1,2],{ghostSlot:2,ghostPerk:perk,ghostType:type,humanPerks:{0:"composure",1:"composure"}});
 Object.assign(g.ghost,{x:0,z:-9,floor:3,yaw:0,active:true,skillLock:0});
 Object.assign(g.players[0],{x:-4,z:-9,floor:3,yaw:0});
 Object.assign(g.players[1],{x:14.2,z:-9,floor:2});
 return g;
}
const tick=(g,player={},ghost={},dt=.025)=>step(g,{0:{...idle,...player},2:{...idle,yaw:Math.PI,...ghost}},dt);
function pulse(g,dt=.6){tickTeam(g,dt);return tickListen(g,dt);}
test("all ghosts can choose Listen and Fear; listens burn a charge and cooldown, no move/strike/skill while listening",()=>{
 for(const type of ["warden","doll","blackout"]){
  const g=world("listen",type),h=g.ghost;assert(PERKS.listen.active);assert.equal(remainingListens(h),3);
  assert(perkReady(h));tick(g,{}, {perk:true,forward:1,right:1,run:true,attack:true,skill:true});
  assert(listening(h));assert.equal(remainingListens(h),2);assert.equal(h.perkRecharge,LISTEN.cooldown);
  assert.equal(h.x,0);assert.equal(h.z,-9);assert(!h.attack&&!h.dash&&!h.power);assert(!attackReady(h));
  tick(g,{}, {forward:1,attack:true,skill:true,yaw:1});
  assert.equal(h.x,0);assert.equal(h.z,-9);assert.equal(h.yaw,1+Math.PI);assert(!h.attack&&!h.dash&&!h.power);assert.equal(remainingListens(h),2);
  assert(!perkReady(h));
 }
});
test("actual movement creates an anonymous wall-penetrating sample; still and hidden do not appear; distant activity on both floors does",()=>{
 const g=world(),h=g.ghost,p=g.players[0],q=g.players[1];
 tick(g,{}, {perk:true});assert.deepEqual(h.listenMarks,[]);
 // A real nonzero displacement is recorded exactly by step, even with a quiet perk.
 p.perk="quiet";const x=p.x,z=p.z;
 for(let i=0;i<24;i++)tick(g,{forward:.5});
 assert(Math.hypot(p.x-x,p.z-z)>.1);
 assert(h.listenMarks.length>0);const mark=h.listenMarks[0];
 assert.deepEqual(Object.keys(mark).sort(),["floor","ttl","x","z"]);assert.equal(mark.floor,3);
 assert(Math.abs(mark.x/LISTEN.grid-Math.round(mark.x/LISTEN.grid))<1e-9);
 assert(!("listenMarks" in stateFor(g,0).ghost));assert(!("listenUses" in stateFor(g,1).ghost));assert(stateFor(g,2).ghost.listenMarks.length);
 assert(!stateFor(g,2).players[1]?.job);
 // Do not issue a live update when the target is still or appears elsewhere.
 const original=structuredClone(h.listenMarks);
 p.x=-4;p.z=-12;p.hidden=301;assert(!recordListenActivity(g,p,"voice"));
 // Real voice on the other floor is now part of this same limited scan.
 assert(recordListenActivity(g,q,"voice"));pulse(g,.6);assert(h.listenMarks.some(m=>m.floor===2&&m.x===14&&m.z===-9));
 assert(h.listenMarks.filter(m=>m.floor===3).every(m=>original.some(o=>o.x===m.x&&o.z===m.z)));
 pulse(g,.6);pulse(g,.6);assert.equal(h.listenMarks.length,0);
 // Far side of the building, same floor, and no positional cap.
 p.hidden=0;p.x=19;p.z=-21;p.floor=3;recordListenActivity(g,p,"movement");pulse(g,.6);
 assert(h.listenMarks.some(m=>m.floor===3&&m.x===19&&m.z===-21));
});
test("pre-session activity isn't a reveal, sampled positions persist only briefly and never follow stale actors",()=>{
 const g=world(),h=g.ghost,p=g.players[0];recordListenActivity(g,p,"voice");tickTeam(g,.2);
 assert(startListen(g));pulse(g,.1);assert.equal(h.listenMarks.length,0);
 recordListenActivity(g,p,"voice");pulse(g,.5);assert(h.listenMarks.length);const x=h.listenMarks[0].x,z=h.listenMarks[0].z;
 p.x=-3;p.z=-8;pulse(g,.6);assert(h.listenMarks.every(m=>m.x===x&&m.z===z));pulse(g,1.5);assert.equal(h.listenMarks.length,0);
});
test("stun cancels, cooldown and maximum three charges never reset, and no start during attack/dash/freeze",()=>{
 const g=world(),h=g.ghost;h.active=false;assert(!activatePerk(h,g));h.active=true;
 h.frozen=true;assert(!activatePerk(h,g));h.frozen=false;h.attack={phase:"recovery",remaining:1};assert(!activatePerk(h,g));h.attack=null;h.dash={phase:"windup"};assert(!activatePerk(h,g));h.dash=null;
 assert(activatePerk(h,g));recordListenActivity(g,g.players[0],"voice");pulse(g,.1);assert(h.listenMarks.length);
 assert(stunGhost(g,2));assert(!listening(h));assert.deepEqual(h.listenMarks,[]);assert.equal(remainingListens(h),2);assert(!activatePerk(h,g));
 for(let i=0;i<2;i++){h.stun=0;h.stunRest=0;h.perkRecharge=0;assert(activatePerk(h,g));pulse(g,LISTEN.duration+.01);}
 assert.equal(remainingListens(h),0);h.perkRecharge=0;assert(!activatePerk(h,g));
});
test("AI Listen uses an actual prior noise, not a visible actor or invented location",()=>{
 const g=world(),h=g.ghost,p=g.players[0];h.slot=null;h.z=-11;
 assert(!botWantsListen(h,false));assert(emitNoise(g,p,"run"));assert(botWantsListen(h,false));assert(!botWantsListen(h,true));
 step(g,{0:idle},.025);assert(listening(h));assert.equal(remainingListens(h),2);
});
test("Removed Machine and Mechanic IDs cannot alter actual timed installation or bypass interruption",()=>{
 const g=world("machine"),p=g.players[0];g.ghost.active=false;
 Object.assign(p,{x:panel.x,z:north,floor:3});addItem(g,"fuse",p);
 tick(g,{use:true});assert.equal(p.repair.total,2);assert.equal(g.installed,0);
 tick(g,{forward:1});assert(!p.repair);assert(p.items.some(i=>i.type==="fuse"));
 Object.assign(p,{x:panel.x,z:north,floor:3});p.perk="mechanic";tick(g,{use:true});assert.equal(p.repair.total,2);
 for(let i=0;i<85;i++)tick(g);assert.equal(g.installed,1);assert(!p.items.some(i=>i.type==="fuse"));
});
test("Fear scent is host-derived from continuous darkness, limited and directional, not affected by cosmetic Composure",()=>{
 const g=world("fear"),h=g.ghost,p=g.players[0];p.perk="composure";p.light=false;h.z=-11; // wall separates the ghost; test darkness alone
 let cues=0,last=0;
 // Fear breath begins at 34% fear: 15s grace + 85s at 0.4pp/s.
 for(let i=0;i<990;i++){tickTeamSanity(g,.1);ageNoise(h,.1);}
 assert.equal(h.noiseSeq,0);
 for(let i=0;i<110;i++){tickTeamSanity(g,.1);ageNoise(h,.1);if(h.noiseSeq!==last){last=h.noiseSeq;cues++;}}
 assert(cues>=1&&cues<=3);assert(!("fear" in p));assert(h.noises.every(n=>n.kind==="fear"));
 const s=stateFor(g,2);assert(s.ghost.noises.every(n=>!Object.hasOwn(n,"x")&&!Object.hasOwn(n,"z")));
 const prior=h.noiseSeq;p.light=true;for(let i=0;i<200;i++){tickTeamSanity(g,.1);ageNoise(h,.1);}
 assert.equal(h.noiseSeq,prior);p.light=false;p.hidden=301;for(let i=0;i<260;i++)tickTeamSanity(g,.1);assert(g.teamSanity[0]<100);assert(h.noiseSeq>prior);
});

test("listen runs exactly five seconds; last-charge cancel drops markers without refund or new activation",()=>{
 const g=world(),h=g.ghost;assert.equal(LISTEN.duration,5);
 h.listenUses=2;tick(g,{}, {perk:true});assert.equal(h.listenUses,3);
 assert.equal(h.listenTime,4.975);
 for(let i=0;i<198;i++)tick(g);
 assert(Math.abs(h.listenTime-.025)<1e-9);
 tick(g);assert(!listening(h));assert.equal(h.listenTime,0);
 h.listenUses=2;h.perkRecharge=0;tick(g,{}, {perk:true});assert.equal(h.listenUses,3);
 recordListenActivity(g,g.players[1],"voice");pulse(g,.6);assert(h.listenMarks.length);
 const cooldown=h.perkRecharge,x=h.x,z=h.z;
 const input={...idle,perk:true,attack:true,skill:true,forward:1};
 step(g,{2:input},.025);
 assert(!input.perk);assert(!listening(h));assert(!h.listenMarks.length);assert(!h.listenOrigin&&!h.listenLead);assert.equal(h.listenUses,3);
 assert(Math.abs(h.perkRecharge-(cooldown-.025))<1e-9);
 assert.equal(h.x,x);assert.equal(h.z,z);assert(!h.attack&&!h.dash);
 tick(g,{}, {perk:true});assert.equal(h.listenUses,3);assert(!listening(h));
});

test("each V2 hunter cancels only their own authoritative session and codec removes private markers",async()=>{
 const {HospitalFrameSender,HospitalFrameReceiver}=await import("../src/frame-codec.js");
 const g=newGame([0,1,2,3],{dormV2:true,ghostSlot:2,ghostPerk:"listen",secondGhost:{slot:3,type:"blackout",perk:"listen"}});
 for(const h of [g.ghost,g.partner])Object.assign(h,{active:true,skillLock:0,wakeRemaining:0,delay:0,x:0,z:0,floor:1});
 step(g,{2:{...idle,perk:true},3:{...idle,perk:true}},.025);assert(listening(g.ghost)&&listening(g.partner));
 recordListenActivity(g,g.players[0],"voice");
 for(let i=0;i<25;i++)step(g,{},.025);
 const tx=new HospitalFrameSender(1),rx=new HospitalFrameReceiver(1);
 const send=at=>{const message={type:"frame",game:stateFor(g,3)},data=tx.prepare(JSON.stringify(message),at);assert(data);tx.commit(data,at);const decoded=rx.receive(data.packet);if(decoded.ack)assert(tx.ack(decoded.ack,1));return decoded.message.game;};
 const initial=send(0);assert(initial.ghost.listenTime>0);assert(initial.ghost.listenMarks.length>0);assert(!Object.hasOwn(initial.partner,"listenMarks"));
 step(g,{3:{...idle,perk:true}},.025);
 assert(listening(g.ghost));assert(!listening(g.partner));
 const cancelled=send(125);assert.equal(cancelled.ghost.listenTime,0);assert.deepEqual(cancelled.ghost.listenMarks,[]);assert(!Object.hasOwn(cancelled.partner,"listenMarks"));
 for(const h of [stateFor(g,0).ghost,stateFor(g,0).partner])assert(!Object.hasOwn(h,"listenTime")&&!Object.hasOwn(h,"listenMarks"));
});
