import test from "node:test";
import assert from "node:assert/strict";
import { newGame, step, RULES, stateFor, beamHits, beamCanStun } from "../src/game.js";
import { DASH } from "../src/ghost-powers.js";
import { activate, boost, guardCanStun, stunGhost } from "../src/abilities.js";
import { activeLight, lightCharge } from "../src/inventory.js";
import { echoLocation } from "../src/echo.js";
import { emitNoise, ageNoise, heardDirections } from "../src/hearing.js";
import { searchedLocations, recordSearched } from "../src/team-play.js";
import { actionAt, interact } from "../src/story.js";
const dt=.025;
const idle={yaw:0,pitch:0,forward:0,right:0,light:true,run:false};
function setup(type="warden",slot=1){
 const g=newGame(slot===null?[0]:[0,1],{ghostSlot:slot,ghostType:type});
 Object.assign(g.players[0],{x:0,z:-5,floor:3,shield:99});
 Object.assign(g.ghost,{active:true,skillLock:0,x:0,z:-9,floor:3});
 return g;
}
function advance(game,n,input={}){for(let i=0;i<n;i++)step(game,{0:{...idle},1:{...idle,yaw:Math.PI,...input}},dt);}
test("continuous 2-second beam stops for 1.2 seconds then eight-second resistance and movement under illumination",()=>{
 for(const type of ["warden","doll","blackout"]){
  const game=setup(type),g=game.ghost,p=game.players[0],initial=lightCharge(activeLight(p));
  advance(game,79);assert(!g.frozen&&g.beamCharge>1.9);
  advance(game,1);assert(g.frozen);assert.equal(g.z,-9);
  advance(game,47,{forward:1,yaw:Math.PI});assert(g.frozen);assert.equal(g.z,-9);
  advance(game,1,{forward:1,yaw:Math.PI});assert(!g.frozen&&g.beamRest>0&&g.z>-9);
  assert(initial-lightCharge(activeLight(p))>15.9);
  assert.equal(RULES.flashlightRest,8);assert.equal(g.beamRest,8);
  advance(game,62);assert(!g.frozen&&g.beamRest>6);
 }
});
test("Blackout can trigger its own cooldown to break a fully charged beam, but cannot escape a ward",()=>{
 const game=setup("blackout"),g=game.ghost;advance(game,80);assert(g.frozen);
 advance(game,1,{skill:true,forward:1,yaw:Math.PI});assert(g.power>0&&g.recharge>0&&!g.frozen);
 stunGhost(game,5);g.recharge=0;advance(game,1,{skill:true});assert(g.stun>4.9&&!g.power&&!g.recharge);
});
test("warden dash locks direction, and doll has a passive rather than a burst",()=>{
 const w=setup(),g=w.ghost;activate(w,g);
 assert.equal(g.dash.phase,"windup");assert.equal(g.dash.remaining,DASH.windup);
 assert.equal(g.recharge,18);
 const d=setup("doll");activate(d,d.ghost);assert.equal(boost(d.ghost),1);
 assert.equal(d.ghost.power,0);assert.equal(d.ghost.recharge,0);
 stunGhost(d,5);assert.equal(d.ghost.stun,2);
});
test("guard requires actual facing and same-tick input aims before skill",()=>{
 const game=setup(),p=game.players[0];p.job="guard";p.yaw=Math.PI;
 assert(!guardCanStun(game,p));step(game,{0:{...idle,skill:true}},dt);
 assert(p.guardDash);assert.equal(game.ghost.stun,0);
 for(let i=0;i<22&&!game.ghost.stun;i++)step(game,{0:{...idle}},dt);assert(game.ghost.stun>2.1&&game.ghost.stun<=2.2);
});
test("medic protection cannot extend an already active shield",()=>{
 const game=setup(),p=game.players[0];p.job="medic";p.shield=1.5;
 activate(game,p);assert.equal(p.shield,1.5);
});
test("sound display ages gradually and never sends exact position to a ghost",()=>{
 const game=setup();emitNoise(game,game.players[0],"run",{slot:0});
 ageNoise(game.ghost,2.5);const cues=heardDirections(stateFor(game,1).ghost);
 assert.equal(cues.length,1);assert(cues[0].ttl>0&&cues[0].ttl<cues[0].duration);
 assert(!("x" in cues[0]));ageNoise(game.ghost,2);assert.equal(heardDirections(game.ghost).length,0);
 assert.equal(echoLocation(game,game.ghost),null);
});
test("shared search marks are phase-bound and private to survivors",()=>{
 const game=setup(),action={type:"drawers",number:301};
 recordSearched(game,action);recordSearched(game,action);
 assert.equal(searchedLocations(game).length,1);
 assert.equal(Object.keys(stateFor(game,0).team.searched).length,1);
 assert.equal(stateFor(game,1).team,null);
 game.stage="bells";assert.equal(searchedLocations(game).length,0);
});

test("actual open of an empty drawer shares only that inspected tray, not the unopened neighbour",()=>{
 const game=setup(),p=game.players[0];
 // This fixture explicitly requires an empty drawer, not a randomized medkit cache.
 game.firstAid.points=game.firstAid.points.filter(id=>id!=="legacy:lowerDrawers:302");
 Object.assign(p,{x:4.6,z:-2,floor:3,pitch:-1.15});
 assert.equal(actionAt(game,p).type,"lowerDrawers");
 interact(game,p);
 assert.deepEqual(searchedLocations(game).map(s=>[s.room,s.type]),[[302,"lowerDrawers"]]);
 interact(game,p);assert.equal(searchedLocations(game).length,1);
});

test("interrupted aim resets the timer; a stopped ghost gets eight seconds even when the beam breaks early",()=>{
 const game=setup(),g=game.ghost;advance(game,40);assert(!g.frozen);assert(g.beamCharge>.99);
 step(game,{0:{...idle,yaw:Math.PI}},dt);assert(!g.frozen);assert.equal(g.beamCharge,0);assert.equal(g.beamRest,0);
 advance(game,79);assert(!g.frozen);advance(game,1);assert(g.frozen);
 step(game,{0:{...idle,light:false},1:{...idle,forward:1,yaw:Math.PI}},dt);assert(!g.frozen);assert.equal(g.beamRest,8);
 advance(game,12,{forward:1,yaw:Math.PI});assert(!g.frozen&&g.beamRest>0);
});
test("eight seconds lasts from end of full flashlight hold and charge only begins after immunity",()=>{
 const g=setup(),ghost=g.ghost;
 advance(g,128);assert(!ghost.frozen);assert.equal(ghost.beamRest,8);
 advance(g,319);assert(!ghost.frozen&&ghost.beamRest>0);advance(g,1);assert.equal(ghost.beamRest,0);
 assert.equal(ghost.beamCharge,0);advance(g,79);assert(!ghost.frozen);advance(g,1);assert(ghost.frozen);
});
test("distant aim cannot stun, no beam handoff combines fractions of two independent two-second exposures",()=>{
 const game=newGame([0,1,2],{ghostSlot:2}),g=game.ghost,a=game.players[0],b=game.players[1];
 Object.assign(g,{active:true,skillLock:0,x:0,z:-9,floor:3});
 Object.assign(a,{x:0,z:-3.4,floor:3});Object.assign(b,{x:0,z:-5.5,floor:3});
 const tick=(first,second)=>step(game,{0:{...idle,light:first},1:{...idle,light:second},2:{...idle,light:false,yaw:Math.PI}},dt);
 const battery=lightCharge(activeLight(a));
 for(let i=0;i<100;i++)tick(true,false);assert(!g.frozen);assert.equal(g.beamCharge,0);
 assert(beamHits(game,a));assert(!beamCanStun(game,a));assert(Math.abs(lightCharge(activeLight(a))-(battery-.625))<1e-7);
 a.z=-5.5;
 for(let i=0;i<40;i++)tick(true,false);assert(!g.frozen);
 for(let i=0;i<79;i++)tick(false,true);assert(!g.frozen);assert(g.beamCharge>1.9);
 tick(false,true);assert(g.frozen);
});
test("a manually controlled ghost can still strike while resisting a currently aimed light",()=>{
 const game=setup(),g=game.ghost,p=game.players[0];p.shield=0;p.z=-7.6;
 for(let i=0;i<140&&!g.beamRest;i++)advance(game,1);
 assert(!g.frozen&&g.beamRest>0);advance(game,1,{yaw:Math.PI,attack:true});
 assert(g.attack?.phase==="windup");advance(game,25,{yaw:Math.PI});assert.equal(g.catches,1);
});

test("stepping beyond the 5m stun radius resets charge; returning requires another two full seconds",()=>{
 const game=setup(),g=game.ghost,p=game.players[0];
 advance(game,60);assert(g.beamCharge>1.49);
 p.z=-3.99;advance(game,1);assert.equal(g.beamCharge,0);assert(!g.frozen);assert(beamHits(game,p));assert(!beamCanStun(game,p));
 p.z=-4;assert(beamCanStun(game,p));advance(game,79);assert(!g.frozen);advance(game,1);assert(g.frozen);
});
test("only a fully charged beam interrupts a real locked windup, not a late flicker",()=>{
 const game=setup(),g=game.ghost,p=game.players[0];p.z=-7.6;p.shield=99;
 advance(game,70);assert(!g.frozen);advance(game,1,{yaw:Math.PI,attack:true});assert(g.attack?.phase==="windup");
 advance(game,8);assert(g.attack?.phase==="windup"&&!g.frozen);
 advance(game,1);assert(g.frozen);assert.equal(g.attack?.phase,"recovery");
});

test("back or side light cannot charge, and same-tick turn resets continuous exposure for every ghost",()=>{
 for(const type of ["warden","doll","blackout"]){
   const game=setup(type),g=game.ghost,p=game.players[0];
   advance(game,79);assert(g.beamCharge>1.9);
   advance(game,1,{yaw:0});assert.equal(g.beamCharge,0);assert(!g.frozen);assert(!beamCanStun(game,p));
   advance(game,96,{yaw:0});assert(!g.frozen);
   advance(game,96,{yaw:Math.PI/2});assert(!g.frozen);assert.equal(g.beamCharge,0);
   advance(game,79);assert(!g.frozen);advance(game,1);assert(g.frozen);
   advance(game,1,{yaw:0});assert(g.frozen,"turn is locked during actual stun");
 }
});
test("ghost can backpedal away from direct torch without freezing",()=>{
 const game=setup(),g=game.ghost,p=game.players[0];p.z=-5;
 advance(game,20,{yaw:0,forward:-1});assert(g.z>-9);assert(!g.frozen);assert.equal(g.beamCharge,0);
});
