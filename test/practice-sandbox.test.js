import test from 'node:test';
import assert from 'node:assert/strict';
import {createPracticeGame} from '../src/practice.js';
import {applyPracticeCommand,practiceSandboxView,practiceFloors,practiceDestinations,PRACTICE_LIMITS} from '../src/practice-sandbox.js';
import {newGame,step,stateFor} from '../src/game.js';
import {clear} from '../src/floor.js';
import {activeLight,LIGHT_BATTERY_SECONDS,dropItem} from '../src/inventory.js';
import {beginDown} from '../src/rescue.js';
const host={localHost:true,slot:0},send=(g,c)=>applyPracticeCommand(g,c,host);
const neutral={yaw:0,pitch:0,forward:0,right:0,run:false,light:false};
const tick=(g,seconds=.1,extra={})=>{for(let t=0;t<seconds-1e-8;t+=.025)step(g,{0:{...neutral,...extra}},Math.min(.025,seconds-t));};
const pos=p=>[p.x,p.z,p.floor];

test('practice commands are local capability only; no copied flag, normal game or guest can mutate',()=>{
 const normal=newGame([0,1],{map:'dorm',dormV2:true});normal.practice={side:'human'};const before=Object.keys(normal.players).length;
 assert.equal(send(normal,{action:'addHuman'}).ok,false);assert.equal(Object.keys(normal.players).length,before);assert.equal(practiceSandboxView(normal),null);
 const g=createPracticeGame({count:1});for(const identity of [{localHost:false,slot:0},{localHost:true,slot:1},{}])assert.equal(applyPracticeCommand(g,{action:'addHuman'},identity).ok,false);
 assert.equal(practiceSandboxView(stateFor(g,0)),null);assert.equal(send(structuredClone(g),{action:'addHuman'}).ok,false);
});
for(const map of ['dorm','hospital'])for(const side of ['human','ghost'])test(`${map} ${side}: live roster expands to supported capacity and removes only bots`,()=>{
 const g=createPracticeGame({map,side,count:0});send(g,{action:'ai',side:'all',enabled:false});
 for(let i=Object.keys(g.players).length;i<8;i++)assert(send(g,{action:'addHuman'}).ok,JSON.stringify(practiceSandboxView(g)));
 assert.equal(practiceSandboxView(g).humans,PRACTICE_LIMITS.humans);assert(!send(g,{action:'addHuman'}).ok);
 for(const p of Object.values(g.players)){assert(clear(p.x,p.z,p.floor,true,true,g));assert.equal(p.items.filter(i=>i.type==='light').length,1);}
 const ids=Object.values(g.players).flatMap(p=>p.items.map(i=>i.id));assert.equal(new Set(ids).size,ids.length);
 assert(send(g,{action:'addHunter',type:'doll'}).ok);assert.equal(practiceSandboxView(g).hunters,2);assert(!send(g,{action:'addHunter'}).ok);
 while(practiceSandboxView(g).humanBots)assert(send(g,{action:'removeHuman'}).ok);
 while(practiceSandboxView(g).hunterBots)assert(send(g,{action:'removeHunter'}).ok);
 assert.equal(practiceSandboxView(g).humans,side==='human'?1:0);assert.equal(practiceSandboxView(g).hunters,side==='ghost'?1:0);assert(!g.result);
 assert(!send(g,{action:'removeHuman',slot:0}).ok);assert(!send(g,{action:'removeHunter'}).ok);
 if(side==='ghost')assert.equal(g.ghost.slot,0);else assert.equal(g.ghost.practiceAbsent,true);
 tick(g,.1,{forward:1});assert(!g.result);
 assert(send(g,{action:'addHuman'}).ok);assert(send(g,{action:'addHunter'}).ok);
});
for(const map of ['dorm','hospital'])test(`${map}: per-side/all AI freeze cancels real work/attacks and timer freeze preserves manual movement`,()=>{
 const g=createPracticeGame({map,side:'human',count:1});const p=g.players[0],bot=g.players[1],h=g.ghost;
 bot.work={id:'fake',session:1};bot.repair={remaining:3};bot.motion=2;h.attack={phase:'windup',remaining:.1};h.motion=3;
 assert(send(g,{action:'ai',side:'all',enabled:false}).ok);assert(!bot.work&&!bot.repair&&!h.attack);
 const original=[pos(bot),pos(h),pos(p)],time=g.seconds;
 assert(send(g,{action:'timer',paused:true}).ok);tick(g,.25,{forward:1});assert.equal(g.seconds,time);assert.notDeepEqual(pos(p),original[2]);assert.deepEqual(pos(bot),original[0]);assert.deepEqual(pos(h),original[1]);assert.equal(h.motion,0);assert.equal(bot.motion,0);
 assert(send(g,{action:'ai',side:'human',enabled:true}).ok);assert.equal(practiceSandboxView(g).humansAI,true);assert.equal(practiceSandboxView(g).huntersAI,false);
 assert(send(g,{action:'timer',paused:false}).ok);tick(g,.05);assert(g.seconds<time);
});
for(const map of ['dorm','hospital'])for(const side of ['human','ghost'])test(`${map} ${side}: authored warp and inventory restore remain legal`,()=>{
 const g=createPracticeGame({map,side,count:1});send(g,{action:'ai',side:'all',enabled:false});const p=side==='human'?g.players[0]:g.ghost;
 const floor=practiceFloors(g).at(-1).floor,choices=practiceDestinations(g,floor);assert(choices.length>1);
 assert(!send(g,{action:'warp',target:'floor:999'}).ok);assert(send(g,{action:'warp',target:'floor:'+floor}).ok);assert.equal(p.floor,floor);assert(clear(p.x,p.z,p.floor,true,true,g));
 const actor=practiceDestinations(g,'actors')[0];assert(actor);assert(send(g,{action:'warp',target:actor.id}).ok);assert(clear(p.x,p.z,p.floor,true,true,g));
 assert(send(g,{action:'spawn',type:'ward',where:'ground'}).ok);const drop=g.drops.at(-1);assert.equal(drop.item.type,'ward');assert(clear(drop.x,drop.z,drop.floor,true,true,g));assert(!send(g,{action:'spawn',type:'fuse',where:'ground'}).ok);
 if(side==='human'){
  assert(send(g,{action:'spawn',type:'ward',where:'inventory'}).ok);const light=activeLight(p);light.battery=4;assert(send(g,{action:'spawn',type:'light',where:'ground'}).ok);assert.equal(light.battery,LIGHT_BATTERY_SECONDS);const id=light.id;dropItem(g,p,id);assert(!send(g,{action:'spawn',type:'light',where:'ground'}).ok);
  p.hits=1;p.lives=1;p.recharge=30;assert(beginDown(g,p,{x:p.x,z:p.z,floor:p.floor}));assert(send(g,{action:'restore',target:'self'}).ok);assert.equal(p.lives,2);assert.equal(p.downCount,0);assert.equal(p.recharge,0);assert(!p.downed);assert(!activeLight(p));
 }else{p.hearts=0;p.active=false;p.respawnRemaining=8;p.recharge=30;assert(send(g,{action:'restore',target:'self'}).ok);assert.equal(p.hearts,4);assert.equal(p.recharge,0);assert(p.active);}
});

test('existing quest items keep identity; no new story token or torch can be fabricated',()=>{
 const g=createPracticeGame({map:'hospital',side:'human',count:0});const p=g.players[0];send(g,{action:'ai',side:'all',enabled:false});
 const item={id:g.nextItemId++,type:'fuse',questMarker:'original'};g.drops.push({...p,item});const next=g.nextItemId;
 assert(send(g,{action:'spawn',type:'fuse',where:'inventory'}).ok);assert.equal(p.items.find(i=>i.type==='fuse'),item);assert.equal(g.nextItemId,next);assert(!g.drops.some(d=>d.item.id===item.id));
 assert(!send(g,{action:'spawn',type:'fuse',where:'ground'}).ok);assert.equal(g.nextItemId,next);
});
test('manual ghost can attack a frozen target while clock is paused, with actual hit recovery',()=>{
 const g=createPracticeGame({map:'dorm',side:'ghost',count:1});const h=g.ghost,p=g.players[1];send(g,{action:'ai',side:'all',enabled:false});send(g,{action:'timer',paused:true});
 Object.assign(h,{x:0,z:12.8,floor:1,v2:true,yaw:0});Object.assign(p,{x:0,z:13.9,floor:1,v2:true,shield:0});
 assert(clear(h.x,h.z,h.floor,true,true,g));assert(clear(p.x,p.z,p.floor,true,true,g));const time=g.seconds;
 tick(g,.025,{yaw:Math.PI,attack:true});for(let t=0;t<1.5;t+=.025)tick(g,.025,{yaw:Math.PI});
 assert.equal(p.lives,1);assert.equal(h.catches,1);assert.equal(g.seconds,time);assert.equal(h.attack?.outcome,'hit');
});

test('AI-off ghost still takes authentic flashlight stun and novice circle damage while never moving',()=>{
 const lamp=createPracticeGame({map:'dorm',side:'human',count:0,job:'runner',ghostType:'warden',opponentPerk:'none'});send(lamp,{action:'ai',side:'hunter',enabled:false});
 const p=lamp.players[0],g=lamp.ghost;Object.assign(p,{x:0,z:13.9,floor:1,v2:true,yaw:0});Object.assign(g,{x:0,z:12.8,floor:1,v2:true,yaw:0,active:true,delay:0,stun:0});
 const before=pos(g);tick(lamp,2.05,{yaw:0,light:true});assert(g.frozen);assert.deepEqual(pos(g),before);tick(lamp,1.3,{yaw:0,light:true});assert(!g.frozen&&g.beamRest>0);assert.deepEqual(pos(g),before);
 const holy=createPracticeGame({map:'dorm',side:'human',count:0,job:'novice',ghostType:'warden',opponentPerk:'none'});send(holy,{action:'ai',side:'hunter',enabled:false});
 Object.assign(holy.players[0],{x:0,z:13.9,floor:1,v2:true});Object.assign(holy.ghost,{x:0,z:12.8,floor:1,v2:true,active:true,delay:0,yaw:0});tick(holy,.025,{skill:true});assert.equal(holy.ghost.hearts,2.5);assert.equal(holy.ghost.motion,0);
});
test('paused humans lose timed shields without making autonomous decisions, and are still rescuable',async()=>{
 const {startRescue}=await import('../src/rescue.js');const g=createPracticeGame({map:'dorm',side:'human',count:1});send(g,{action:'ai',side:'all',enabled:false});
 const p=g.players[0],bot=g.players[1];Object.assign(p,{x:0,z:13.9,floor:1,v2:true});Object.assign(bot,{x:0,z:12.8,floor:1,v2:true,shield:.05});const before=pos(bot);
 tick(g,.1);assert.equal(bot.shield,0);assert.deepEqual(pos(bot),before);assert(beginDown(g,bot,{x:bot.x,z:bot.z,floor:bot.floor}));assert(startRescue(g,p,'1'));tick(g,3.1);assert(!bot.downed);assert.deepEqual(pos(bot),before);
});

test('removing the last hunter leaves no threat, light/echo target, shadow or ghost footsteps',async()=>{
 const {heartbeatProximityTarget}=await import('../src/heartbeat.js');
 const {fearConditions}=await import('../src/fear.js');const {nearGhostSignal,echoLocation}=await import('../src/echo.js');
 const {normalStepCue,cloakSound,cloakShadowHints}=await import('../src/ghost-powers.js');const {audioSnapshot,gameSoundCues}=await import('../src/audio.js');
 const g=createPracticeGame({map:'dorm',side:'human',job:'blind',ghostType:'blackout',count:0}),p=g.players[0],h=g.ghost;
 Object.assign(p,{x:0,z:13.9,floor:1,v2:true,power:1,echo:{x:0,z:13.9,floor:1}});
 Object.assign(h,{x:0,z:12.8,floor:1,v2:true,active:true,cloaked:true,power:3,cloakStep:3,cloakStepAge:.3});
 const previous=audioSnapshot(g,p);assert(send(g,{action:'removeHunter'}).ok);assert.equal(practiceSandboxView(g).hunters,0);
 assert.equal(h.active,false);assert.equal(h.hearts,0);assert.equal(h.eliminated,true);
 assert.equal(heartbeatProximityTarget(g,p),0);assert.equal(fearConditions(g,0).nearby,false);assert.equal(nearGhostSignal(g,p).active,false);
 assert.equal(echoLocation(g,p),null);assert.equal(normalStepCue(g,p),null);assert.equal(cloakSound(g,p),null);assert.deepEqual(cloakShadowHints(g,p),[]);
 const cues=gameSoundCues(previous,audioSnapshot(g,p));assert(!cues.includes('wake')&&!cues.includes('ward'));
 tick(g,.2);assert(h.practiceAbsent&&!h.active&&h.hearts===0);assert(send(g,{action:'addHunter'}).ok);assert(g.ghost.active&&!g.ghost.practiceAbsent);
});
