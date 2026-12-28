import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor,removePlayer} from "../src/game.js";
import {attackYaw,beginAttack} from "../src/ghost-combat.js";
import {F1, F2} from "../src/hospital-plan.js";
import {teamHitRevealFor} from "../src/team-hit-reveal.js";
const deactivate=g=>{g.active=false;g.wakeRemaining=5000;};
const ticks=(g,n)=>{for(let i=0;i<n;i++)step(g,{},.025);};
const frame=(g,slot)=>stateFor(g,slot).teamHitReveal||[];
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} != ${b}`);
function world(dormV2=true,perk="composure"){
 const g=newGame([0,1,2,3,4,5],{dormV2,ghostSlot:4,secondGhost:dormV2?{slot:5,type:"doll",perk:"silent"}:null,ghostPerk:"silent",humanPerks:{0:perk},rescuePilot:true});
 deactivate(g.ghost);if(g.partner){deactivate(g.partner);g.partner.floor=1;}
 Object.assign(g.players[1],{x:14,z:-7,floor:2});return g;
}
function swing(g,p,h=g.ghost,{shield=0,miss=false}={}){
 const x=g.dorm?8:0;
 Object.assign(p,{x,z:-7,floor:3,shield});
 Object.assign(h,{x,z:miss?-12:-8,floor:3,active:true,wakeRemaining:0,attack:null,delay:0,stun:0,frozen:false,power:0});
 h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;
 step(g,{},.025);
}
const find=(g,slot,kind)=>frame(g,slot).find(r=>r.kind===kind);
for(const dormV2 of [false,true]){
 test(`genuine ${dormV2?"V2":"classic"} strike reveals both live actors to teammate on different floor for exactly two seconds`,()=>{
  const g=world(dormV2);const p=g.players[0];swing(g,p);
  assert.equal(p.lives,1);assert.equal(frame(g,1).length,2);assert.equal(frame(g,2).length,2);assert.equal(frame(g,0).length,0);assert.equal(frame(g,4).length,0);if(g.partner){
    assert.deepEqual(frame(g,5),frame(g,1));
    assert.deepEqual(teamHitRevealFor(stateFor(g,5),5),frame(g,5));
    assert.equal(stateFor(g,5).players[0].obscured,true);
  }
  assert.deepEqual(teamHitRevealFor(g,1),frame(g,1));assert(!("perk" in find(g,1,"hunter").actor));assert(!("items" in find(g,1,"survivor").actor));
  near(find(g,1,"hunter").remaining,2);near(find(g,1,"survivor").remaining,2);
  p.x+=.1;assert.equal(find(g,1,"survivor").actor.x,p.x);
  ticks(g,79);near(find(g,1,"survivor").remaining,.025);ticks(g,1);assert.equal(frame(g,1).length,0);assert.equal(frame(g,5).length,0);
 });
}
test("actual down reveals victim 10 seconds, attacker 2 seconds; no stale viewer disclosure after elimination",()=>{
 const g=world(),p=g.players[0];Object.assign(p,{lives:1,hits:1});swing(g,p);assert(p.downed);
 near(find(g,1,"survivor").remaining,10);near(find(g,1,"hunter").remaining,2);
 assert.equal(find(g,1,"survivor").actor.downed,true);
 g.players[3].eliminated=true;assert.equal(frame(g,3).length,0);
 ticks(g,80);assert(!find(g,1,"hunter"));near(find(g,1,"survivor").remaining,8);
 ticks(g,319);near(find(g,1,"survivor").remaining,.025);ticks(g,1);assert.equal(frame(g,1).length,0);
});
test("adrenaline delays real down disclosure; distinct attacking hunter event not extended",()=>{
 const g=world(true,"adrenaline"),p=g.players[0];Object.assign(p,{lives:1,hits:1});swing(g,p,g.partner);assert(p.adrenalinePending);
 assert.equal(p.hitSeq,1);assert.equal(stateFor(g,1).players[0].hitSeq,1);
 for(const slot of [4,5])assert.equal(stateFor(g,slot).roundRoster[0].hitSeq,1);
 near(find(g,1,"survivor").remaining,2);assert.equal(find(g,1,"hunter").secondary,true);assert.equal(find(g,1,"hunter").slot,5);
 ticks(g,80);assert.equal(frame(g,1).length,0);
 ticks(g,80);assert(p.downed);near(find(g,1,"survivor").remaining,10);assert(!find(g,1,"hunter"));
 assert.equal(p.hitSeq,1,"delayed collapse is not another hit");
});
test("miss and shielded attacks create no reveal; unrelated member disconnection drops stale victim record",()=>{
 let g=world(),p=g.players[0];swing(g,p,g.ghost,{miss:true});assert.equal(frame(g,1).length,0);
 assert.equal(p.hitSeq,undefined);
 g=world();p=g.players[0];swing(g,p,g.ghost,{shield:8});assert.equal(frame(g,1).length,0);
 assert.equal(p.hitSeq,undefined);
 g=world();p=g.players[0];swing(g,p);assert.equal(frame(g,1).length,2);removePlayer(g,0);assert.equal(frame(g,1).length,0);
});
test("two distinct hunters attacking different teammates have independent windows and recipient filters",()=>{
 const g=world();swing(g,g.players[0]);const p=g.players[2];ticks(g,40);
 swing(g,p,g.partner);assert.equal(frame(g,1).length,4);
 assert.equal(frame(g,0).length,2);assert.equal(frame(g,2).length,2);
 ticks(g,39);assert.equal(frame(g,1).length,2);assert.equal(find(g,1,"hunter").secondary,true);
 ticks(g,41);assert.equal(frame(g,1).length,0);
});

test("hospital authoritative second-hunter hit uses same cross-floor rules",()=>{
 const g=newGame([0,1,8,9],{map:"hospital",ghostSlot:8,secondGhost:{slot:9,type:"doll",perk:"silent"},ghostPerk:"silent",rescuePilot:true});
 deactivate(g.ghost);const p=g.players[0],h=g.partner;
 Object.assign(p,{x:0,z:0,floor:F1,lives:1,hits:1,shield:0});Object.assign(g.players[1],{x:0,z:0,floor:F2});
 Object.assign(h,{x:0,z:-1,floor:F1,active:true,wakeRemaining:0,attack:null,delay:0,stun:0,frozen:false,power:0});
 h.yaw=attackYaw(h,p);assert(beginAttack(h));h.attack.remaining=.01;step(g,{},.025);
 assert(p.downed);assert.equal(find(g,1,"hunter").slot,9);near(find(g,1,"survivor").remaining,10);
 assert.equal(frame(g,9).length,0);assert.equal(frame(g,8).length,2);
 near(find(g,8,"survivor").remaining,2);assert.equal(find(g,8,"hunter").slot,9);
 ticks(g,79);near(find(g,8,"survivor").remaining,.025);ticks(g,1);
 assert.deepEqual(frame(g,8),[]);near(find(g,1,"survivor").remaining,8);
});

test("each hunter sees only partner strikes, including a last heart, never a shield, miss or photograph",async()=>{
 const {recordTeamPhotoReveal}=await import("../src/team-hit-reveal.js");
 const g=world(),a=g.ghost,b=g.partner;
 swing(g,g.players[0],a,{miss:true});assert.deepEqual(frame(g,5),[]);
 swing(g,g.players[0],a,{shield:3});assert.deepEqual(frame(g,5),[]);
 recordTeamPhotoReveal(g,g.players[0],a,6);assert.deepEqual(frame(g,5),[]);
 swing(g,g.players[0],a);ticks(g,40);swing(g,g.players[2],b);
 assert.deepEqual(frame(g,5).map(e=>e.slot),[0,4]);
 assert.deepEqual(frame(g,4).map(e=>e.slot),[2,5]);
 near(find(g,5,"survivor").remaining,.975);
 assert(!("items" in find(g,4,"survivor").actor));assert(!("perk" in find(g,4,"hunter").actor));
 ticks(g,39);assert.deepEqual(frame(g,5),[]);assert.equal(frame(g,4).length,2);
 removePlayer(g,2);assert.deepEqual(frame(g,4),[]);
 const last=world();last.rescuePilot=false;last.players[0].lives=1;
 swing(last,last.players[0]);assert(last.players[0].eliminated);
 near(find(last,5,"survivor").remaining,2);last.partner.hearts=0;assert.deepEqual(frame(last,5),[]);
});
