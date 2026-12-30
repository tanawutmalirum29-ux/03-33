import test from "node:test";
import assert from "node:assert/strict";
import { newGame,step,stateFor,beamHits,RULES } from "../src/game.js";
import { activate,boost,guardCanStun,stunGhost } from "../src/abilities.js";
import { PERKS,eligiblePerks,activatePerk,perkReady,skillCooldown,mainPowerCount,lightbornMultiplier } from "../src/ghost-perks.js";
import { createRoom,addBot,chooseRole,chooseAbilities,chooseGhostPerk,roomFor,resolveGhostPerk,syncMembers,removeBot } from "../src/room.js";
import { cloakSound,normalStepCue } from "../src/ghost-powers.js";
import { noiseLevel,heardDirections,emitNoise } from "../src/hearing.js";
import { hearingChance } from "../src/echo.js";
import { voiceGain } from "../src/voice.js";
import { addItem,wardCount,activeLight } from "../src/inventory.js";
import { beginDown } from "../src/rescue.js";
import { beginAttack,tickAttack } from "../src/ghost-combat.js";
const idle={yaw:Math.PI,pitch:0,forward:0,right:0,light:false,run:false};
function world(perk,type="warden"){
 const game=newGame([0,1,2],{ghostSlot:2,ghostType:type,ghostPerk:perk,careers:{0:"guard",1:"blind"},rescuePilot:true});
 Object.assign(game.ghost,{x:0,z:-12,floor:3,yaw:0,active:true,skillLock:0});
 Object.assign(game.players[0],{x:0,z:-9,floor:3,yaw:0,pitch:0});
 Object.assign(game.players[1],{x:14.2,z:-9,floor:2});
 return game;
}
const tick=(game,dt,ghost={},human={})=>step(game,{2:{...idle,...ghost},0:{...idle,yaw:0,...human}},dt);
test("lobby validates exactly one choice, owner only; hides from survivors, resets on new role",()=>{
 assert.equal(Object.keys(PERKS).length,14);
 const room=createRoom();syncMembers(room,[1,2]);chooseRole(room,2,"ghost");
 assert(!chooseGhostPerk(room,0,"golden"));
 assert(chooseGhostPerk(room,2,"golden"));
 assert(!chooseGhostPerk(room,2,["doom","golden"]));
 assert(!("ghostPerk" in roomFor(room,0)));assert(!("ghostPerk" in roomFor(room,1)));
 assert.equal(roomFor(room,2).ghostPerk,"golden");
 assert(chooseGhostPerk(room,2,"restless"));chooseAbilities(room,2,null,"doll");assert.equal(room.ghostPerk,"lightborn");
 assert(!chooseGhostPerk(room,2,"restless"));assert(!chooseGhostPerk(room,2,"shadowEcho"));chooseAbilities(room,2,null,"shadow");assert(chooseGhostPerk(room,2,"shadowEcho"));chooseAbilities(room,2,null,"doll");assert.equal(room.ghostPerk,"lightborn");chooseAbilities(room,2,null,"random");assert(!chooseGhostPerk(room,2,"restless"));
 assert(chooseGhostPerk(room,2,"trace"));syncMembers(room,[2]);assert.equal(room.ghostPerk,"trace");assert(!chooseGhostPerk(room,2,"doom"));
 chooseRole(room,2,"human");assert(!("ghostPerk" in roomFor(room,2)));
 for(let i=0;i<eligiblePerks("doll",true).length;i++)assert(eligiblePerks("doll",true).includes(resolveGhostPerk(room,"doll",()=>i/eligiblePerks("doll",true).length)));
});
test("Lightborn counts completed classic electrical system, not partial fuses, and multiplies Doll passive",()=>{
 const game=world("lightborn","doll"),g=game.ghost;
 assert(stunGhost(game,5));assert.equal(g.stun,2);g.stun=0;
 game.fuses[0].taken=true;assert(stunGhost(game,5));assert.equal(g.stun,2);g.stun=0;
 game.fuses[1].taken=true;assert(stunGhost(game,5));assert.equal(g.stun,2);g.stun=0;
 game.installed=1;assert(stunGhost(game,5));assert.equal(g.stun,2);g.stun=0;
 game.installed=2;assert(stunGhost(game,5));assert(Math.abs(g.stun-1.8)<1e-9);
});
test("Golden is host-driven, burns an aimed ward, immune to guard and beam; selection and cooldown remain private",()=>{
 const game=world("golden"),g=game.ghost,p=game.players[0];
 assert(perkReady(g));tick(game,.025,{perk:true});assert.equal(g.goldTime,5);assert.equal(g.perkRecharge,45);
 p.light=true;assert(!beamHits(game,p));assert(!guardCanStun(game,p));assert(!stunGhost(game,5));
 const wards=wardCount(p);tick(game,.025,{}, {ward:true,light:true});assert.equal(wardCount(p),wards-1);assert(!g.stun&&!g.frozen);
 const publicState=stateFor(game,0).ghost;for(const key of ["perk","perkRecharge","goldTime","rageTime","rageRecharge"])assert(!(key in publicState));assert(publicState.golden);
 assert.equal(stateFor(game,2).ghost.perk,"golden");
 g.goldTime=.01;tick(game,.025,{perk:true}, {light:false});assert(!g.goldTime);assert(g.perkRecharge>0);assert(!stateFor(game,0).ghost.golden);
 g.perkRecharge=0;g.stun=1;assert(!activatePerk(g));g.stun=0;g.frozen=true;assert(!activatePerk(g));
});
test("missed swing recovery alone reduced by 25%",()=>{
 const game=world("bloodlust"),g=game.ghost;
 assert(beginAttack(g));tickAttack(game,.56);assert.equal(g.attack.phase,"recovery");assert(Math.abs(g.attack.remaining-1.08)<1e-9);
 g.attack=null;game.players[0].z=-10.8;assert(beginAttack(g));assert(tickAttack(game,.41));assert.equal(g.attack.remaining,2.8);
});
test("Silent step cues halve radius even while cloaked; receivers only receive quantized loudness",()=>{
 const game=world("silent","blackout"),g=game.ghost,p=game.players[0];g.cloakStep=1;g.cloakStepAge=.3;
 p.z=-7;assert.equal(normalStepCue(game,p),null);g.perk=null;assert(normalStepCue(game,p));g.power=6;assert(cloakSound(game,p));g.perk="silent";assert.equal(cloakSound(game,p),null);
 p.z=-10;const s=stateFor(game,0).ghost;assert(s.cloakSound);assert.deepEqual(Object.keys(s.cloakSound).sort(),["distance","id"]);assert(!("perk" in s));assert(!("x" in s));
});
test("Hearing perk extends ordinary noises, cane and incoming voice only; snapshots retain sector only",()=>{
 const game=world("hearing"),g=game.ghost,p=game.players[0];p.z=-6;
 assert(noiseLevel(game,p,"walk")>0);const chance=hearingChance(g,p),incoming=voiceGain(game,0,2),outgoing=voiceGain(game,2,0);g.perk=null;
 assert.equal(noiseLevel(game,p,"walk"),0);assert(hearingChance(g,p)<chance);assert(voiceGain(game,0,2)<incoming);assert.equal(voiceGain(game,2,0),outgoing);
 g.perk="hearing";assert(emitNoise(game,p,"walk"));assert(!("x" in heardDirections(g)[0]));assert(!("z" in stateFor(game,2).ghost.noises[0]));
});
test("Revenge triggers only after recovery and cannot retrigger during its cooldown",()=>{
 const game=world("revenge"),g=game.ghost;g.stun=.01;tick(game,.025);assert.equal(g.rageTime,3);assert.equal(g.rageRecharge,20);assert.equal(boost(g),1.15);
 g.rageTime=0;g.stun=.01;tick(game,.025);assert(!g.rageTime);assert(g.rageRecharge>19);g.rageRecharge=0;g.stun=.01;tick(game,.025);assert.equal(g.rageTime,3);
});
test("Restless modifies only activated ghost skill cooldown, not duration",()=>{
 for(const [type,base] of [["warden",18],["blackout",25]]){
 const game=world("restless",type);activate(game,game.ghost);assert.equal(game.ghost.recharge,base*.85);
 }
 const doll=world("restless","doll");assert.equal(doll.ghost.perk,"lightborn");assert.equal(skillCooldown(doll.ghost,40),40);
});
test("Drain only increases battery use when valid beam is actually freezing ghost",()=>{
 const game=world("drain"),g=game.ghost,p=game.players[0],battery=()=>activeLight(p).battery;
 p.light=true;g.frozen=true;const start=battery();tick(game,.1,{}, {light:true});assert(Math.abs(start-battery()-.1*RULES.flashlightGhostDrain*1.3)<1e-7);
 g.frozen=false;g.beamRest=2;const before=battery();tick(game,.1,{}, {light:true});assert(Math.abs(before-battery()-.1*RULES.flashlightGhostDrain)<1e-7);
});
test("Retired Doom cannot shorten down window; Trace is legal solo",()=>{
 const game=world("doom");beginDown(game,game.players[0],{});assert.equal(game.players[0].downed.remaining,50);
 const ordinary=world(null);beginDown(ordinary,ordinary.players[0],{});assert.equal(ordinary.players[0].downed.remaining,50);
 const solo=newGame([0],{ghostPerk:"doom"});assert.notEqual(solo.ghost.perk,"doom");assert.equal(newGame([0],{ghostPerk:"trace"}).ghost.perk,"trace");
});

test("AI ghost activates golden through same gate and cannot use it while stunned",()=>{
 const game=newGame([0,1],{ghostSlot:null,ghostPerk:"golden",rescuePilot:true});
 Object.assign(game.ghost,{x:0,z:-12,floor:3,yaw:0,active:true,skillLock:0});
 Object.assign(game.players[0],{x:0,z:-9,floor:3,yaw:0,light:true});
 step(game,{0:{...idle,yaw:0,light:true}},.025);
 assert.equal(game.ghost.goldTime,5);assert.equal(game.ghost.perkRecharge,45);assert(!game.ghost.frozen);
 const g=game.ghost;g.goldTime=0;g.perkRecharge=0;g.stun=1;
 step(game,{0:{...idle,yaw:0,light:true}},.025);
 assert.equal(g.goldTime,0);assert.equal(g.perkRecharge,0);
});
test("golden Blackout is still cloaked but exposes only an unobstructed glow to nearby humans",()=>{
 const game=world("golden","blackout"),g=game.ghost;
 activate(game,g);assert(activatePerk(g));const seen=stateFor(game,0).ghost,far=stateFor(game,1).ghost;
 assert(seen.cloaked);assert(!("x" in seen));assert(!("perk" in seen));assert.deepEqual(seen.goldHint,{x:g.x,z:g.z,floor:g.floor});
 assert.equal(far.goldHint,null);
 game.players[0].hidden=1;assert.equal(stateFor(game,0).ghost.goldHint,null);
 g.goldTime=0;game.players[0].hidden=0;assert.equal(stateFor(game,0).ghost.goldHint,null);
});

test("Lightborn uses completed V2 zones and caps at three, hospital systems each count once",()=>{
 const game=newGame([0,1],{dormV2:true,ghostSlot:1,ghostPerk:"lightborn"}),g=game.ghost;
 for(const [bits,count] of [[0,0],[1,1],[9,2],[13,3],[63,6]]){
   game.dorm.power=bits;game.installed=99;
   assert.equal(mainPowerCount(game),count);
   assert(Math.abs(lightbornMultiplier(g,game)-(1-.1*Math.min(3,count)))<1e-9);
   g.stun=0;assert(stunGhost(game,5));assert(Math.abs(g.stun-5*(1-.1*Math.min(3,count)))<1e-9);
 }
 const hospital={installed:1,hospital:{log:[[1,0],[1,1]],lights:{1:true}}};
 assert.equal(mainPowerCount(hospital),0);
 hospital.installed=2;assert.equal(mainPowerCount(hospital),1);
 hospital.hospital.log.push([4,1],[4,1]);assert.equal(mainPowerCount(hospital),2);
 hospital.hospital.log.push([7,0]);assert.equal(mainPowerCount(hospital),3);
 assert(Math.abs(lightbornMultiplier(g,hospital)-.7)<1e-9);
 g.perk="golden";assert.equal(lightbornMultiplier(g,hospital),1);
});
test("Lightborn shortens actual continuous flashlight stop but not charge or resistance",async()=>{
 const {tickBeamStop,LIGHT_RESIST_SECONDS}=await import("../src/light-rules.js");
 for(const [bits,seconds] of [[0,1.2],[1,1.08],[3,.96],[7,.84],[63,.84]]){
  const game=newGame([0,1],{dormV2:true,ghostSlot:1,ghostPerk:"lightborn"}),g=game.ghost;
  game.dorm.power=bits;
  for(let i=0;i<199;i++)tickBeamStop(game,.01,()=>true);
  assert(!g.frozen);tickBeamStop(game,.01,()=>true);assert(g.frozen);
  for(let i=0;i<Math.round(seconds*100)-1;i++)tickBeamStop(game,.01,()=>true);
  assert(g.frozen);tickBeamStop(game,.01,()=>true);
  assert(!g.frozen);assert.equal(g.beamRest,LIGHT_RESIST_SECONDS);
 }
});

test("reactive Golden responds to visible lamp, never reads enemy battery or quota",async()=>{
 const {botWantsVisibleGolden}=await import("../src/bot-pursuit.js"),{createBotArena}=await import("../src/bot-arena.js");
 for(const map of ["dorm","hospital"]){
  const game=createBotArena({map,mapScope:"full",survivorCount:1,hunterCount:1,huntersLevel:"expert",survivorsLevel:"hard",hunters:[{role:"warden",perk:"golden"}]},()=>.5);
  const h=game.ghost,p=game.players[0],floor=map==="dorm"?1:11,[x,z]=map==="dorm"?[-5,-19]:[-6,0];
  Object.assign(h,{x,z,floor,active:true,skillLock:0,delay:0,stun:0,stunRest:0});
  Object.assign(p,{x:x+4.8,z,floor,light:false,yaw:Math.PI/2,hidden:0});
  for(const key of ["items","lightStunsLeft","lightStunsTotal","lightEpoch"])Object.defineProperty(p,key,{get(){throw Error("private "+key)},configurable:true});
  const team=[["0",p]];
  assert.equal(botWantsVisibleGolden(game,h,team),false,map);
  p.light=true;assert(botWantsVisibleGolden(game,h,team),map);
  p.hidden=1;assert.equal(botWantsVisibleGolden(game,h,team),false);
  p.hidden=0;p.worldId=7;assert.equal(botWantsVisibleGolden(game,h,team),false);
 }
});
