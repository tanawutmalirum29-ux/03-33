import test from "node:test";
import assert from "node:assert/strict";
import { HUMAN_PERKS, eligibleHumanPerks, resolveHumanPerk, tickHumanPerk, humanSpeedMultiplier, fearShadeMultiplier, bondTarget, publicHuman } from "../src/survivor-perks.js";
import { newGame, step, stateFor, canWard, removePlayer } from "../src/game.js";
import { activate, boost } from "../src/abilities.js";
import { beginDown, startRescue, tickRescue } from "../src/rescue.js";
import { addItem, lightCharge } from "../src/inventory.js";
import { noiseLevel } from "../src/hearing.js";
import { normalStepCue } from "../src/ghost-powers.js";
import { panel, north } from "../src/floor.js";
import { createRoom, syncMembers, chooseHumanPerk, chooseRole, roomFor, resolveHumanPerks, addBot } from "../src/room.js";
const idle={yaw:0,pitch:0,light:false,forward:0,right:0,run:false};
function world(perk,opts={}){
 const game=newGame([0,1,2],{ghostSlot:2,humanPerks:{0:perk,1:"composure"},rescuePilot:true,...opts});
 Object.assign(game.players[0],{x:0,z:-7,floor:3,yaw:0});
 Object.assign(game.players[1],{x:14.2,z:-7,floor:3});
 Object.assign(game.ghost,{x:0,z:-8,floor:3,yaw:0,active:true});
 return game;
}
function ticks(game,seconds,player={},ghost={}){
 for(let i=0;i<Math.ceil(seconds/.025);i++)step(game,{0:{...idle,...(i===0?player:{})},2:{...idle,yaw:Math.PI,...(i===0?ghost:{})}},.025);
}
test("all 13 perks are available without unlocks and invalid choices never enter a round",()=>{
 assert.equal(Object.keys(HUMAN_PERKS).length,13);assert.equal(eligibleHumanPerks().length,13);
 assert.equal(eligibleHumanPerks({passive:true}).length,12);assert.equal(resolveHumanPerk("unknown"),null);assert.equal(resolveHumanPerk("lastchance"),null);assert.equal(resolveHumanPerk("endurance"),null);
 for(const key of Object.keys(HUMAN_PERKS))assert.equal(world(key).players[0].perk,key);
});
test("private human selection belongs to its real actor and stays out of the ghost lobby and game snapshot",()=>{
 const r=createRoom();syncMembers(r,[1,2]);assert(chooseRole(r,2,"ghost"));
 assert(chooseHumanPerk(r,0,"hope"));assert(chooseHumanPerk(r,1,"economy"));
 assert(!chooseHumanPerk(r,2,"lastchance"));assert(!chooseHumanPerk(r,1,"lastchance"));assert(!chooseHumanPerk(r,1,"endurance"));assert(!chooseHumanPerk(r,1,"bad"));assert(addBot(r));
 assert.equal(roomFor(r,0).humanPerks[1],"economy");assert(!("ghostPerk" in roomFor(r,0)));
 assert(!("humanPerks" in roomFor(r,2)));assert(!chooseHumanPerk(r,r.botSlots[0],"hope"));
 assert.equal(resolveHumanPerks(r,()=>0)[r.botSlots[0]],"adrenaline");
 const g=world("hope");assert(!("perk" in stateFor(g,2).players[0]));assert(!("hopeActive" in stateFor(g,2).players[0]));
 assert.equal(stateFor(g,0).players[0].perk,"hope");assert(!("roundPerks" in stateFor(g,2)));assert(!("roundPerkRoster" in stateFor(g,0)));assert(!("roundPerkRoster" in stateFor(g,2)));removePlayer(g,1);
 g.result="won";assert.equal(stateFor(g,2).roundPerks.survivors[0],"hope");assert.equal(stateFor(g,0).roundPerks.survivors[1],"composure");
});
test("retired endurance no longer adds time; solidarity accelerates help and recovery triggers after help",()=>{
 const g=world("endurance",{ghostPerk:"doom"}),p=g.players[0],q=g.players[1];
 beginDown(g,p,{...p});assert.equal(p.perk,"composure");assert.equal(p.downed.remaining,37.5);
 q.perk="solidarity";q.x=p.x+.2;q.z=p.z;assert(startRescue(g,q,0));
 tickRescue(g,2.2,()=>{});assert(p.downed);tickRescue(g,.12,()=>{});assert(!p.downed);
 p.perk="recovery";beginDown(g,p,{...p});assert(startRescue(g,q,0));tickRescue(g,3,()=>{});assert.equal(p.recoveryTime,4);
 assert.equal(humanSpeedMultiplier(p,true),1.15);assert.equal(humanSpeedMultiplier(p,false),1);
});
test("economy lowers actual flashlight drain and quiet/keen change range, not visibility",()=>{
 const a=world("economy"),b=world("composure");
 for(const g of [a,b]){g.ghost.active=false;g.players[0].items=[{type:"light",id:1,battery:100}];step(g,{0:{...idle,light:true}},1);}
 assert.equal(lightCharge(a.players[0].items[0]),98.125);assert.equal(lightCharge(b.players[0].items[0]),97.5);
 const g=world("quiet"),p=g.players[0],h=g.ghost;p.z=h.z+4;
 assert.equal(noiseLevel(g,p,"walk"),0);p.perk="composure";assert(noiseLevel(g,p,"walk")>0);
 h.cloakStep=1;h.cloakStepAge=.3;p.z=h.z+8;assert.equal(normalStepCue(g,p),null);
 p.perk="keen";assert(normalStepCue(g,p));
});
test("devotion range respects aim, mastery applies cooldown, hope only after actual installation, composure halves shade",()=>{
 const g=world("devotion"),p=g.players[0];p.z=g.ghost.z+7;p.yaw=0;
 addItem(g,"ward",p);assert(canWard(p,g.ghost,g));p.yaw=Math.PI;assert(!canWard(p,g.ghost,g));
 p.perk="mastery";p.job="runner";p.recharge=0;activate(g,p);assert.equal(p.recharge,24*.85);
 p.power=0;p.perk="hope";g.fuses.forEach(f=>f.taken=true);ticks(g,.025);assert.equal(boost(p),1);
 g.installed=2;ticks(g,.025);assert.equal(boost(p),1.05);g.installed=1;ticks(g,.025);assert.equal(boost(p),1);
 p.perk="composure";assert.equal(fearShadeMultiplier(p),.5);
});
test("retired Last Chance does not absorb a legitimate final-heart attack; shield does not activate Adrenaline",()=>{
 const g=world("lastchance"),p=g.players[0];assert.equal(p.perk,"composure");
 ticks(g,.7,{}, {attack:true});assert(!p.downed);assert.equal(p.lives,1);assert.equal(g.ghost.catches,1);
 ticks(g,5);ticks(g,.7,{}, {attack:true});assert(p.downed);assert.equal(g.ghost.catches,2);
 const a=world("adrenaline"),q=a.players[0];q.shield=8;ticks(a,.6,{}, {attack:true});
 assert(!q.adrenalinePending);assert(!q.adrenalineWait);assert.equal(a.ghost.catches,0);assert(!q.downed);
});
test("instinct stays private, reports nearby invisibility without cooldown; bond identifies a downed teammate",()=>{
 const g=world("instinct"),p=g.players[0],q=g.players[1];ticks(g,.025);assert.equal(p.instinctTime,1);
 assert(!("instinctTime" in publicHuman(p)));ticks(g,3);assert.equal(p.instinctTime,1);
 g.ghost.type="blackout";g.ghost.power=6;ticks(g,.025);assert.equal(p.instinctTime,1);
 g.ghost.active=false;g.ghost.wakeRemaining=5000;ticks(g,.025);assert.equal(p.instinctTime,0);
 p.perk="bond";q.downed={remaining:8};assert(bondTarget(p,q));q.floor=2;assert(!bondTarget(p,q));q.floor=3;q.downed=null;assert(!bondTarget(p,q));assert(!bondTarget(g.ghost,q));
});
test("fuse install uses real timed action, stale perk cannot alter duration, moving away preserves inventory",()=>{
 for(const perk of ["mechanic","composure"]){
  const g=world(perk),p=g.players[0];g.ghost.active=false;Object.assign(p,{x:panel.x,z:north,floor:3});
  addItem(g,"fuse",p);ticks(g,.025,{use:true});assert(p.repair);assert.equal(g.installed,0);assert.equal(p.repair.total,2);
  ticks(g,.025,{forward:1});assert(!p.repair);assert(p.items.some(i=>i.type==="fuse"));assert.equal(g.installed,0);
  Object.assign(p,{x:panel.x,z:north,floor:3});ticks(g,.025,{use:true});ticks(g,1.7);
  assert.equal(g.installed,0);
  ticks(g,.4);assert.equal(g.installed,1);assert(!p.items.some(i=>i.type==="fuse"));
 }
});
