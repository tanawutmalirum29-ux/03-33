import test from 'node:test';
import {createBotArena} from "../src/bot-arena.js";
import {cameraControl} from "../src/osman-world.js";
import assert from 'node:assert/strict';
import {OSMAN,initOsmanWorld,osmanState,beginOsmanCapture,advanceOsmanWorld,osmanBoundary,crossOsmanPortal,echoEntries,hitOsmanEcho,protectOsmanEcho,osmanPublicStatus,closeOsmanWorld,osmanRecovering,samePhotoDimension,nearestPhotoReturn,osmanReturnSkill,osmanBotGoal} from '../src/osman-world.js';
const cam={id:'classic-3-a',floor:3,x:0,z:-5,yaw:0};
const player=(extra={})=>({job:'runner',floor:3,x:0,z:-3.7,lives:2,hits:0,items:[{id:3,type:'light'}],...extra});
function fixture(){
 const game={ghost:{type:'osman',floor:3,x:0,z:-5.95,yaw:0,active:true,hearts:4},players:{'1':player()},stage:'search',roomDoor:{closed:false},roomDoors:{303:{closed:false}}};
 initOsmanWorld(game,[cam]);return game;
}
function open(game){
 assert.equal(beginOsmanCapture(game,game.ghost,cam.id),true);
 assert.equal(osmanBoundary(game),1.5);
 advanceOsmanWorld(game,1.49);assert.equal(osmanState(game).world,null);
 advanceOsmanWorld(game,.01);return osmanState(game).world;
}
function cross(game,p,into=true){
 const before={...p,floor:3,x:0,z:into?-4:-3.6};Object.assign(p,{floor:3,x:0,z:into?-3.6:-4});
 return crossOsmanPortal(game,p,before,{valid:()=>true});
}
test('capture is host timed, cancels on stun, snapshot independent; shared cooldown starts after collapse',()=>{
 const game=fixture();assert.equal(beginOsmanCapture(game,game.ghost,'bogus'),false);assert.equal(beginOsmanCapture(game,game.ghost,cam.id),true);
 game.ghost.stun=.3;advanceOsmanWorld(game,.7);assert.equal(osmanState(game).channel,null);assert.equal(osmanState(game).world,null);
 game.ghost.stun=0;const world=open(game);assert.equal(world.expires-world.opened,60);assert.equal(beginOsmanCapture(game,game.ghost,cam.id),false);
 game.roomDoors[303].closed=true;assert.equal(world.snapshot.roomDoors[303].closed,false);
 advanceOsmanWorld(game,55);assert.equal(osmanPublicStatus(game,game.ghost).collapsing,true);advanceOsmanWorld(game,5);
 const s=osmanState(game);assert.equal(s.world,null);assert.ok(Math.abs(s.cooldownUntil-s.clock-90)<1e-8);assert.equal(osmanRecovering(game,game.ghost),true);
 advanceOsmanWorld(game,1.5);assert.equal(osmanRecovering(game,game.ghost),false);
 assert.equal(beginOsmanCapture(game,game.ghost,cam.id),false);advanceOsmanWorld(game,88.5);assert.equal(beginOsmanCapture(game,game.ghost,cam.id),true);
});
test('portal uses real crossing and lock; state and last position survive expiry',()=>{
 const game=fixture();const world=open(game),p=game.players['1'];assert.equal(cross(game,p),true);assert.equal(p.worldId,world.id);assert.equal(p.items[0].id,3);
 assert.equal(cross(game,p,false),false);advanceOsmanWorld(game,1.1);
 assert.equal(cross(game,p,false),true);assert.equal(p.worldId,0);advanceOsmanWorld(game,1.1);assert.equal(cross(game,p),true);
 Object.assign(p,{x:12,z:12,lives:1});advanceOsmanWorld(game,57.8,{valid:(_g,q)=>q.x>11.9});
 assert.equal(p.worldId,0);assert.equal(p.x,12);assert.equal(p.z,12);assert.equal(p.lives,1);
});
test('second hunter cannot enter and other-world viewers do not receive echo data',()=>{
 const game=fixture();game.partner={type:'doll',floor:3,x:0,z:-4,hearts:4};open(game);
 assert.equal(cross(game,game.partner),false);assert.equal(cross(game,game.ghost),true);assert.equal(samePhotoDimension(game.ghost,game.partner),false);
 assert.equal(echoEntries(game,game.partner).length,0);assert.equal(Object.hasOwn(osmanPublicStatus(game,game.partner),'echoes'),false);
 assert.equal(JSON.stringify(game).includes('track'),false);
});
function echoFixture(lives=2){
 const game=fixture();game.players['1'].lives=lives;
 for(let i=0;i<220;i++)advanceOsmanWorld(game,.05);
 open(game);assert.equal(cross(game,game.ghost),true);const entry=echoEntries(game,game.ghost)[0];assert.ok(entry);
 Object.assign(game.ghost,{x:entry[1].x,z:entry[1].z,floor:3});return {game,id:entry[0]};
}
test('fallen image has no real effect until expiry; only one nonfatal heart at most',()=>{
 for(const lives of [1,2]){
  const {game,id}=echoFixture(lives);let charges=0,notices=[];
  const hooks={legal:()=>true,valid:()=>true,damage:(p,n)=>{p.lives-=n;charges++},notify:(_p,what)=>notices.push(what)};
  assert.equal(osmanState(game).world.echoes.get('1').hearts,lives);
  for(let i=0;i<lives;i++)assert.equal(hitOsmanEcho(game,game.ghost,id,hooks),true);
  assert.equal(game.players['1'].lives,lives);assert.equal(charges,0);
  assert.equal(osmanState(game).world.echoes.get('1').downed,true);
  assert.equal(hitOsmanEcho(game,game.ghost,id,hooks),false);assert.deepEqual(notices,lives===2?['echo-hit','echo-down']:['echo-down']);
  advanceOsmanWorld(game,60,hooks);
  assert.equal(game.players['1'].lives,1);assert.equal(charges,lives-1);
  advanceOsmanWorld(game,10,hooks);assert.equal(charges,lives-1);
 }
});
test('own fallen echo can be revived after three uninterrupted seconds; revived photo causes no deferred damage',()=>{
 const {game,id}=echoFixture();const p=game.players['1'];assert.equal(cross(game,p),true);
 const e=echoEntries(game,p).find(([k])=>k===id)[1];Object.assign(p,{x:e.x,z:e.z,floor:e.floor});
 const options={legal:()=>true,valid:()=>true,damage:()=>assert.fail('revived echo damages real player')};
 assert.equal(protectOsmanEcho(game,'1',3,true,options),false);
 assert.equal(hitOsmanEcho(game,game.ghost,id,options),true);assert.equal(hitOsmanEcho(game,game.ghost,id,options),true);
 assert.equal(protectOsmanEcho(game,'1',2,true,options),false);p.hits++;
 assert.equal(protectOsmanEcho(game,'1',1,true,options),false);
 p.x+=10;assert.equal(protectOsmanEcho(game,'1',2,true,options),false);p.x=e.x;
 assert.equal(protectOsmanEcho(game,'1',2.99,true,options),false);
 assert.equal(protectOsmanEcho(game,'1',.01,true,options),true);
 assert.equal(osmanState(game).world.echoes.get('1').downed,false);assert.equal(osmanState(game).world.echoes.get('1').hearts,1);assert.equal(p.lives,2);
 advanceOsmanWorld(game,60,options);assert.equal(p.lives,2);
});
test('Osman returns to the real world at his current position using skill, without closing the photo world',()=>{
 const {game}=echoFixture(),h=game.ghost,world=osmanState(game).world;
 Object.assign(h,{x:8,z:12,floor:3});
 assert.equal(osmanReturnSkill(game,h,{valid:()=>true}),true);
 assert.equal(h.worldId,0);assert.equal(h.x,8);assert.equal(h.z,12);assert.equal(osmanState(game).world,world);
 assert.equal(osmanRecovering(game,h),true);assert.equal(osmanReturnSkill(game,h,{valid:()=>true}),false);
});
test('obstructed return searches nearby on same floor',()=>{
 const p={x:3,z:7,floor:13,yaw:1};const point=nearestPhotoReturn({},p,(_g,q)=>q.floor===13&&q.x>=3.25);
 assert.equal(point.floor,13);assert.ok(Math.hypot(point.x-3,point.z-7)<.4);
});
test('single frozen photo captures exact current position and pose at completed shutter, not earlier or later',()=>{
 const game=fixture(),p=game.players['1'];
 // Move before and during the 1.5 second shutter preparation, then again after.
 for(let i=0;i<300;i++){p.x=(i+1)*.05;advanceOsmanWorld(game,.05);}
 assert.equal(beginOsmanCapture(game,game.ghost,cam.id),true);
 for(let i=0;i<30;i++){p.x=15+(i+1)*.05;p.animation={kind:'panel',remaining:.25,duration:.64};advanceOsmanWorld(game,.05);}
 const w=osmanState(game).world;assert.ok(w);assert.ok(Math.abs(w.opened-16.5)<1e-7);
 assert.ok(Math.abs(w.echoes.get('1').pose.x-16.5)<1e-7);
 assert.equal(cross(game,game.ghost),true);
 const atShutter=echoEntries(game,game.ghost)[0][1];
 assert.ok(Math.abs(atShutter.x-16.5)<.001);assert.equal(atShutter.animation.remaining,.25);
 p.x=80;p.animation.remaining=.01;advanceOsmanWorld(game,12.25);
 const still=echoEntries(game,game.ghost)[0][1];assert.equal(still.x,atShutter.x);assert.equal(still.animation.remaining,.25);
 assert.equal('history' in osmanState(game),false);assert.equal('track' in w.echoes.get('1'),false);
});


test("Osman bot cannot route to an unobserved echo from private snapshot coordinates",()=>{
 const game=fixture(),w=open(game),h=game.ghost;
 assert(cross(game,h));
 const echo=echoEntries(game,h)[0][1];
 assert.equal(osmanBotGoal(game,h,[]),null); // hidden from current observation
 // Actual public roster indicates all echoes down, not a secret location.
 w.echoes.get("1").downed=true;
 assert(osmanBotGoal(game,h,[])?.portal);
});

test("expert Osman prioritises a visible injured real survivor and avoids an expiring photograph trip",()=>{
 const game=fixture(),w=open(game),h=game.ghost;h.difficulty="expert";
 const p=game.players["1"];Object.assign(p,{x:0,z:-1.6,lives:1});
 assert(osmanBotGoal(game,h,[])?.portal,"no observed player does not reveal their location");
 assert.equal(osmanBotGoal(game,h,[p]),null,"visible vulnerable real survivor takes priority");
 p.lives=2;assert(osmanBotGoal(game,h,[p])?.portal);
 advanceOsmanWorld(game,52);
 assert.equal(osmanBotGoal(game,h,[]),null);
});

test("expert Standard Osman abandons only a fruitless observed search, not hidden echo coordinates",()=>{
 const game=fixture(),w=open(game),h=game.ghost;h.difficulty="expert";
 assert(cross(game,h));game.hospital={profileId:"standard"};
 assert.equal(osmanBotGoal(game,h,[]),null);
 advanceOsmanWorld(game,10);h.trail={ttl:1};
 assert.equal(osmanBotGoal(game,h,[]),null);
 h.trail=null;advanceOsmanWorld(game,13);
 assert.equal(osmanBotGoal(game,h,[]),null,"a recent legitimate trail renews the search");
 advanceOsmanWorld(game,1.1);
 assert(osmanBotGoal(game,h,[])?.portal);
 assert.equal(w.botStopSearch,true);
 // Only the already-existing return action may switch worlds.
 assert.equal(h.worldId,w.id);
 assert(osmanReturnSkill(game,h,{valid:()=>true}));
 assert.equal(h.worldId,0);assert.equal(osmanBotGoal(game,h,[]),null,"do not immediately re-enter a fruitless photo");
});


test("shutter preserves an already downed survivor's heart and bleed clock; no phantom hit or penalty",()=>{
 const game=fixture(),p=game.players["1"];
 p.lives=1;p.downed={remaining:17,progress:2,helper:null};
 const world=open(game),e=world.echoes.get("1");
 assert.equal(e.hearts,1);assert(e.downed);assert.equal(e.downRemaining,17);
 assert(cross(game,game.ghost));
 const [id,copy]=echoEntries(game,game.ghost)[0];
 assert(copy.downed);assert.equal(copy.echoHearts,1);assert.equal(copy.downRemaining,17);
 assert.equal(hitOsmanEcho(game,game.ghost,id,{legal:()=>true}),false);
 advanceOsmanWorld(game,20);
 assert.equal(osmanPublicStatus(game,game.ghost).roster["1"].photo.downRemaining,17);
 assert.equal(osmanPublicStatus(game,game.ghost).pendingEchoes,0);
 // Even if real-world teammates have since helped and healed the actor,
 // the captured fall was never an attack by Osman.
 p.downed=null;p.lives=2;
 advanceOsmanWorld(game,40,{valid:()=>true,damage:()=>assert.fail("phantom photo penalty")});
 assert.equal(p.lives,2);
});
test("healing the real player later does not change the shutter's heart or down state",()=>{
 const game=fixture(),p=game.players["1"];
 p.lives=1;const world=open(game);
 p.lives=2;
 assert.equal(world.echoes.get("1").hearts,1);
 assert(cross(game,game.ghost));
 const photo=osmanPublicStatus(game,game.ghost).roster["1"];
 assert.equal(photo.lives,2);assert.equal(photo.photo.hearts,1);
});

test("hard Standard 4v1 Osman leaves a fruitless photo later than Expert using only legal return",()=>{
 for(const [difficulty,count,expected] of [["normal",4,false],["hard",1,false],["hard",4,true]]){
  const game=fixture(),w=open(game),h=game.ghost;h.difficulty=difficulty;
  assert(cross(game,h));game.hospital={profileId:"standard"};
  // This isolated fixture only varies public initial roster size.
  if(count===4)for(const id of ["2","3","4"])game.players[id]={...game.players["1"],name:id};
  assert.equal(osmanBotGoal(game,h,[]),null);
  advanceOsmanWorld(game,18.9);assert.equal(osmanBotGoal(game,h,[]),null);
  advanceOsmanWorld(game,.2);
  if(!expected){assert.equal(osmanBotGoal(game,h,[]),null);continue;}
  assert(osmanBotGoal(game,h,[])?.portal);
  assert.equal(h.worldId,w.id);assert(osmanReturnSkill(game,h,{valid:()=>true}));
  assert.equal(osmanBotGoal(game,h,[]),null);
 }
});

test("Hard Standard Dorm Osman stops a genuinely stalled public portal approach, then retries without tracking hidden echoes",()=>{
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1,huntersLevel:"hard",hunters:[{role:"osman",perk:"silent"}]});
 const h=game.ghost,c=osmanState(game).cameras[0];
 Object.assign(h,cameraControl(c),{active:true,delay:0,wakeRemaining:0,skillLock:0});
 advanceOsmanWorld(game,10);assert(beginOsmanCapture(game,h,c.id));advanceOsmanWorld(game,1.5);
 const w=osmanState(game).world;assert(w);
 assert(osmanBotGoal(game,h,[])?.portal);
 for(let i=0;i<24;i++){advanceOsmanWorld(game,.25);assert(osmanBotGoal(game,h,[])?.portal);}
 advanceOsmanWorld(game,.25);assert.equal(osmanBotGoal(game,h,[]),null);
 assert(w.botPortalPauseUntil>osmanState(game).clock);assert.equal(h.worldId,0);
 advanceOsmanWorld(game,2.1);assert(osmanBotGoal(game,h,[])?.portal);
 assert.equal(h.worldId,0);
});

test("Hard Standard Dorm 4v1 returns only after 19 seconds without observed contact",()=>{
 for(const [difficulty,scope,count,partner,expected] of [
  ["hard","standard",4,false,true],["expert","standard",4,false,false],
  ["normal","standard",4,false,false],["hard","full",4,false,false],
  ["hard","standard",1,false,false],["hard","standard",4,true,false]
 ]){
  const g=fixture(),h=g.ghost;h.difficulty=difficulty;
  if(count===4)for(const id of ["2","3","4"])g.players[id]={...g.players["1"]};
  const w=open(g);assert(cross(g,h));g.dorm={profileId:scope};
  if(partner)g.partner={type:"doll",floor:3,x:0,z:-4,hearts:4};
  assert.equal(osmanBotGoal(g,h,[]),null);
  advanceOsmanWorld(g,10);h.trail={ttl:1};
  assert.equal(osmanBotGoal(g,h,[]),null);
  h.trail=null;advanceOsmanWorld(g,18.9);
  assert.equal(osmanBotGoal(g,h,[]),null);
  advanceOsmanWorld(g,.2);
  if(expected){
   assert(osmanBotGoal(g,h,[])?.portal);assert(w.botStopSearch);
   assert.equal(h.worldId,w.id);assert(osmanReturnSkill(g,h,{valid:()=>true}));
   assert.equal(h.worldId,0);assert.equal(osmanBotGoal(g,h,[]),null);
  }else assert.equal(osmanBotGoal(g,h,[]),null);
 }
});
