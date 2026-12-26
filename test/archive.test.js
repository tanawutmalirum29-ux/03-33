import { beginAttack, attackYaw } from "../src/ghost-combat.js";
import test from "node:test";
import assert from "node:assert/strict";
import { questView,questBotRequest } from "../src/quest-work.js";
import { newGame, step, stateFor, removePlayer } from "../src/game.js";
import { archiveAvailable, archiveRequired, archiveRecords, archiveFrame, ARCHIVE_CHANNEL, ARCHIVE_DURATION } from "../src/archive.js";
import { atTerminal, terminal, feeds, updateCamera } from "../src/cameras.js";
import { pendingClue, readClue } from "../src/investigation.js";
import { mission, actionAt, interact } from "../src/story.js";
import { desk, clear } from "../src/floor.js";
import { makeHuman, poseHuman } from "../src/human-models.js";
import * as T from "three";

const dt=.025,idle={yaw:-Math.PI/2,pitch:0,forward:0,right:0,light:false,run:false};
function world(mode=true,slots=[0,1]){
 const g=newGame(slots,{archiveMode:mode,investigation:true,ghostSlot:slots.length>2?slots.at(-1):null});
 g.installed=2;g.stage="bells";g.fuses.forEach(f=>f.taken=true);
 g.ghost.active=false;g.ghost.delay=999;
 return g;
}
function terminalAt(p){Object.assign(p,{floor:2,x:terminal.x-1.6,z:terminal.z,yaw:-Math.PI/2,pitch:0});}
function finishInteraction(g,p){
 const slot=Number(Object.keys(g.players).find(id=>g.players[id]===p));
 interact(g,p);
 for(let n=0;questView(g,p)&&n<2400;n++){
  step(g,{[slot]:{yaw:p.yaw,pitch:p.pitch,forward:0,right:0,run:false,light:false,use:questBotRequest(g,p)}},dt);
 }
 assert.equal(questView(g,p),null);
}
function openMonitor(g,p){terminalAt(p);assert(atTerminal(g,p));assert.equal(actionAt(g,p).kind,"camera");finishInteraction(g,p);assert.equal(p.camera,0);}
function input(g,id=0,command={}){step(g,{[id]:{...idle,...command}},dt);}
function ticks(g,n){for(let i=0;i<n;i++)step(g,{},dt);}
function bellAt(p,n){
 const d=desk(n);Object.assign(p,{floor:3,x:d.wing+d.side*4.6,z:d.z,pitch:0,yaw:d.side>0?-Math.PI/2:Math.PI/2});
}
test("eight live feeds remain unchanged, and the default archive cannot reveal clues before papers are known",()=>{
 const g=world(false),p=g.players[0];g.installed=1;assert(!archiveAvailable(g));assert(!atTerminal(g,p));
 g.installed=2;openMonitor(g,p);assert.equal(feeds.length,8);assert(!archiveAvailable(g));assert.equal(archiveFrame(g,0),null);
 input(g,0,{channel:2});assert.equal(p.camera,0);
 input(g,0,{channel:-1});assert.equal(p.camera,7);input(g,0,{channel:1});assert.equal(p.camera,0);
 let c;while(c=pendingClue(g))assert(readClue(g,c));
 assert(archiveAvailable(g));input(g,0,{channel:2});assert.equal(p.camera,ARCHIVE_CHANNEL);
 assert(!g.archiveMode);ticks(g,481);assert.equal(g.rung,0);assert.equal(g.stage,"bells");assert.equal(archiveRecords(g).length,3);
 input(g,0,{channel:2});assert.equal(p.camera,0);
});
test("optional archive route gates bells and records each completed clip, all six shuffled orders",()=>{
 const orders=[[308,310,311],[308,311,310],[310,308,311],[310,311,308],[311,308,310],[311,310,308]];
 for(const order of orders){
  const g=world(true),p=g.players[0];g.order=order;
  assert(archiveRequired(g));assert.equal(pendingClue(g),null);assert.equal(mission(g,p).title,"ภาพย้อนหลัง 0/3");
  bellAt(p,order[0]);assert.equal(actionAt(g,p)?.kind,"locked");interact(g,p);assert.equal(g.rung,0);
  openMonitor(g,p);const start=g.seconds;
  input(g,0,{channel:2});assert.equal(p.camera,ARCHIVE_CHANNEL);
  ticks(g,161);assert.deepEqual(archiveRecords(g).map(r=>r.room),[order[0]]);
  ticks(g,161);assert.deepEqual(archiveRecords(g).map(r=>r.room),order.slice(0,2));
  ticks(g,161);assert.deepEqual(archiveRecords(g).map(r=>r.room),order);
  assert(!archiveRequired(g));assert(Math.abs(p.archiveTime-ARCHIVE_DURATION)<1e-6);assert(p.archivePaused);
  assert(g.seconds<start-ARCHIVE_DURATION);
  input(g,0,{use:true});assert.equal(p.camera,null);assert.equal(p.archiveTime,undefined);
  for(const n of order){bellAt(p,n);assert.equal(actionAt(g,p)?.kind,"bell");finishInteraction(g,p);}
  assert.equal(g.stage,"key");assert.equal(g.rung,3);
 }
});
test("pause, restart, leaving and a second real viewer cannot credit missing frames or break the live channel",()=>{
 const g=world(true),p=g.players[0],q=g.players[1];openMonitor(g,p);
 input(g,0,{channel:3});assert.equal(p.camera,0); // ignored outside archive
 input(g,0,{channel:2});ticks(g,40);input(g,0,{channel:3});const t=p.archiveTime,last=g.seconds;
 ticks(g,240);assert.equal(t,p.archiveTime);assert(g.seconds<last-5.9);assert.deepEqual(g.archiveSeen,[false,false,false]);
 input(g,0,{channel:3});ticks(g,120);assert.deepEqual(g.archiveSeen,[true,false,false]);
 input(g,0,{channel:4});assert(p.archiveTime<.05);
 input(g,0,{use:true});assert.equal(p.camera,null);
 openMonitor(g,q);input(g,1,{channel:2});assert(q.archiveTime>=4&&q.archiveTime<4.05);
 ticks(g,321);assert.deepEqual(g.archiveSeen,[true,true,true]);
 input(g,1,{channel:2});assert.equal(q.camera,0);assert(!q.archiveTime);
});
test("unreachable terminal, capture and disconnect cancel archive viewing without giving future records",()=>{
 const g=world(true,[0,1,2]),p=g.players[0];terminalAt(p);input(g,0,{channel:2});assert.equal(p.camera,null);
 openMonitor(g,p);input(g,0,{channel:2});ticks(g,40);
 Object.assign(g.ghost,{active:true,delay:0,stun:0,x:p.x,z:p.z-.5,floor:2,victim:"0",windup:.64});
 g.ghost.yaw=attackYaw(g.ghost,p);assert(beginAttack(g.ghost));g.ghost.attack.remaining=.01;
 step(g,{},dt);assert.equal(p.camera,null);assert.equal(p.archiveTime,undefined);assert.deepEqual(g.archiveSeen,[false,false,false]);
 const q=g.players[1];g.ghost.active=false;g.ghost.delay=999;openMonitor(g,q);input(g,1,{channel:2});ticks(g,161);
 assert(g.archiveSeen[0]);removePlayer(g,1);assert.deepEqual(g.archiveSeen,[true,false,false]);
 assert.equal(g.players[1],undefined);
});
test("archive frames depict only current round order, the mother path stays in the actual corridor, visual rig stays finite",()=>{
 const g=world(true);
 const matte=new T.MeshBasicMaterial(),mats={plain:matte,neon:matte};
 const mother=makeHuman(mats,"medic",undefined,{archiveMother:true});
 assert(mother.userData.rig.p.archiveMother);assert(!makeHuman(mats,"medic").userData.rig.p.archiveMother);
 for(let t=0;t<=12;t+=.125){
  const f=archiveFrame(g,t);assert.equal(f.room,g.order[f.index]);assert(clear(f.actor.x,f.actor.z,3,true,true));
  poseHuman(mother,f.actor,.025,t);assert(mother.position.toArray().every(Number.isFinite));
  mother.traverse(obj=>assert(obj.position.toArray().every(Number.isFinite)));
 }
});
