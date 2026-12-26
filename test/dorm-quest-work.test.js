import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step} from "../src/game.js";
import {actionAt,dormQuestSpec,dormSafeCode,DORM_MIN_WIN_SECONDS,mission} from "../src/story.js";
import {questBotRequest,questView,questEnabled} from "../src/quest-work.js";
import {addItem} from "../src/inventory.js";
import {desk,panel,north,exit,bells} from "../src/floor.js";
import {hideable,storageFor,opened} from "../src/storage.js";
import {pendingClue} from "../src/investigation.js";
import {archiveRequired} from "../src/archive.js";

const DT=.025;
const round=(seed=9,opts={})=>{
  const old=Math.random;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  try{return newGame([0,1],{investigation:true,questEnabled:true,ghostSlot:1,difficulty:"normal",...opts});}
  finally{Math.random=old;}
};
const at=(p,x,z,floor,pitch=0)=>Object.assign(p,{x,z,floor,yaw:0,pitch});
function atRoom(p,number,container=false){
  const r=desk(number),cabinet=container&&!hideable(number);
  at(p,r.wing+r.side*(cabinet?4:4.6),r.z-(cabinet?1.65:0),Math.floor(number/100),
    !container?0:storageFor(number)==="lowerDrawers"?-1.15:-.6);
}
function tick(g,p,use=false,more={}){
  step(g,{0:{yaw:p.yaw,pitch:p.pitch,forward:0,right:0,light:false,run:false,use,...more}},DT);
}
function complete(g,p,kind){
  const a=actionAt(g,p),spec=dormQuestSpec(g,p,a);
  assert.equal(a.kind,kind);
  assert.ok(spec,"missing mission checkpoint "+kind);
  const started=g.elapsedPlay;
  tick(g,p,true);
  assert.ok(questView(g,p),"tap must open a playable task, not finish it");
  for(let i=0;i<Math.ceil((spec.seconds+60)/DT)&&questView(g,p);i++)
    tick(g,p,questBotRequest(g,p));
  assert.equal(questView(g,p),null,"ordinary host choice requests finish the task");
  assert.ok(g.elapsedPlay-started>=spec.seconds-.1,"mission can't collapse to one tap");
}
function openStorage(g,p,n){
  atRoom(p,n,true);
  if(!opened(g,storageFor(n),n)){
    assert.equal(actionAt(g,p)?.kind,"toggle");
    tick(g,p,true);
  }
}

test("enabled dorm installs each real fuse separately; quick taps and forged choice cannot commit it",()=>{
  const g=round(),p=g.players[0];assert(questEnabled(g));assert.equal(g.seconds,753);
  g.fuses.forEach(f=>f.taken=true);
  const a=addItem(g,"fuse",p),b=addItem(g,"fuse",p);
  at(p,panel.x,north,3);
  assert.equal(actionAt(g,p).items.length,1);
  tick(g,p,true);assert.ok(questView(g,p));
  const initial=questView(g,p).progress;
  // Merely opening the panel and standing idle doesn't perform work.
  // At least two seconds of actual host time must make no progress.
  for(let i=0;i<80;i++)tick(g,p);
  assert.equal(questView(g,p).progress,initial);
  for(let i=0;i<20;i++)tick(g,p,i%2?"quest:forged:999":true);
  assert.equal(g.installed,0);assert(p.items.includes(a)&&p.items.includes(b));
  for(let i=0;i<3000&&questView(g,p);i++)tick(g,p,questBotRequest(g,p));
  assert.equal(g.installed,1);
  assert(!p.items.includes(a)&&p.items.includes(b));
  assert.equal(g.stage,"search");
  complete(g,p,"panel");
  assert.equal(g.installed,2);assert.equal(g.stage,"bells");assert(!p.items.includes(b));
});

test("two teammates cannot start the same physical fuse slot concurrently; the other can install the second slot",()=>{
  const g=newGame([0,1,2],{investigation:true,questEnabled:true,ghostSlot:2});
  const a=g.players[0],b=g.players[1];
  const first=addItem(g,"fuse",a),second=addItem(g,"fuse",b);
  at(a,panel.x-.3,north,3);at(b,panel.x+.3,north,3);
  const input=(p,use)=>({yaw:p.yaw,pitch:p.pitch,forward:0,right:0,light:false,run:false,use});
  step(g,{0:input(a,true),1:input(b,true)},DT);
  assert.ok(questView(g,a));assert.equal(questView(g,b),null);
  for(let i=0;i<3000&&questView(g,a);i++)step(g,{0:input(a,questBotRequest(g,a)),1:input(b,true)},DT);
  assert.equal(g.installed,1);assert(!a.items.includes(first));assert(b.items.includes(second));
  if(!questView(g,b))step(g,{1:input(b,true)},DT);
  assert.ok(questView(g,b));
  for(let i=0;i<3000&&questView(g,b);i++)step(g,{1:input(b,questBotRequest(g,b))},DT);
  assert.equal(g.installed,2);assert(!b.items.includes(second));assert.equal(g.stage,"bells");
});
test("fuse work keeps the existing mechanic and machine-curse duration modifiers",()=>{
  for(const [mechanic,machine] of [[false,false],[true,false],[false,true],[true,true]]){
    const g=round(15,{humanPerks:mechanic?{0:"mechanic"}:{},ghostPerk:machine?"machine":null}),p=g.players[0];
    addItem(g,"fuse",p);at(p,panel.x,north,3);
    const spec=dormQuestSpec(g,p,actionAt(g,p));
    const expected=14*(machine?1.25:1)/(mechanic?1.2:1);
    assert.ok(Math.abs(spec.seconds-expected)<1e-8);
  }
});
test("walking away interrupts a live checkpoint; completed steps survive the new session without spending a fuse",()=>{
  const g=round(12),p=g.players[0];
  const fuse=addItem(g,"fuse",p);
  at(p,panel.x,north,3);
  tick(g,p,true);
  for(let i=0;i<3000&&questView(g,p)?.stage===0;i++)tick(g,p,questBotRequest(g,p));
  const before=questView(g,p);
  assert.equal(before.stage,1);
  tick(g,p,false,{right:1});
  assert.equal(questView(g,p),null);
  assert.equal(g.installed,0);assert(p.items.includes(fuse));
  tick(g,p,true);
  const after=questView(g,p);
  assert.equal(after.stage,1);
  assert.notEqual(after.nonce,before.nonce,"the old in-flight command cannot be replayed");
  for(let i=0;i<3000&&questView(g,p);i++)tick(g,p,questBotRequest(g,p));
  assert.equal(g.installed,1);
});
test("taking a fuse, clue and safe code are actual host activities at the authored rooms without consuming ordinary storage actions",()=>{
  const g=round(14),p=g.players[0],fuse=g.fuses[0];
  openStorage(g,p,fuse.room);
  assert.equal(actionAt(g,p)?.kind,"fuse");
  tick(g,p,true);
  assert.equal(fuse.taken,false);assert.ok(questView(g,p));
  for(let i=0;i<2000&&questView(g,p);i++)tick(g,p,questBotRequest(g,p));
  assert.equal(fuse.taken,true);
  assert.ok(p.items.some(i=>i.type==="fuse"));
  // New phase has its original mandatory fieldwork; attempting a bell
  // first is still prohibited even if the player invents a task token.
  g.stage="bells";g.installed=2;
  atRoom(p,g.order[0]);
  assert.equal(actionAt(g,p)?.kind,"locked");
  tick(g,p,"quest:invalid:0");assert.equal(g.rung,0);
  while(pendingClue(g)){
    const clue=pendingClue(g);
    openStorage(g,p,clue.room);
    const before=g.investigation.records.length;
    complete(g,p,"clue");
    assert.equal(g.investigation.records.length,before+1);
  }
  for(const number of g.order){
    atRoom(p,number);complete(g,p,"bell");
  }
  assert.equal(g.stage,"key");assert.equal(g.rung,bells.length);
  assert.equal(dormSafeCode(g),g.order.map(n=>n%10).join(""));
  // Reading a different code or skipping the key clue cannot open a safe.
  while(pendingClue(g)){const clue=pendingClue(g);openStorage(g,p,clue.room);complete(g,p,"clue");}
  openStorage(g,p,g.keyRoom);
  const spec=dormQuestSpec(g,p,actionAt(g,p));
  assert.equal(spec.type,"safe");assert.equal(spec.code,dormSafeCode(g));
  complete(g,p,"key");assert.equal(g.stage,"case");assert(p.items.some(i=>i.type==="key"));
});

test("archive preparation is shared, does not replace the actual playback evidence and re-entry after interruption stays possible",()=>{
  const g=round(20,{archiveMode:true}),p=g.players[0];
  g.installed=2;g.stage="bells";
  atRoom(p,210);
  assert.equal(actionAt(g,p)?.kind,"camera");
  complete(g,p,"camera");
  assert.ok(g.dormArchivePrepared);
  assert.ok(archiveRequired(g));assert.deepEqual(g.archiveSeen,[false,false,false]);
  assert.equal(p.camera,0);
  tick(g,p,true);assert.equal(p.camera,null);
  assert.equal(dormQuestSpec(g,p,actionAt(g,p)),null);
  tick(g,p,true);assert.equal(p.camera,0);
  assert.equal(questView(g,p),null);
  assert.ok(archiveRequired(g),"opening the console never marks playback complete");
});

test("dorm escape minimum uses host simulated elapsed time, not a lowered countdown or fast forged completion",()=>{
  const g=round(30),p=g.players[0];g.stage="exit";g.installed=2;
  at(p,exit.x,exit.z-1,2);
  // Damage penalties may have removed real countdown seconds, but not
  // increased the independent host elapsed clock.
  g.seconds=100;g.elapsedPlay=DORM_MIN_WIN_SECONDS-1;
  assert.equal(actionAt(g,p)?.kind,"locked");
  assert.match(mission(g,p).hint,/รอระบบ/);
  tick(g,p,true);tick(g,p,"quest:forged:4");
  assert.equal(g.result,"");assert.equal(questView(g,p),null);
  for(let i=0;i<41;i++)tick(g,p);
  assert.ok(g.elapsedPlay>=DORM_MIN_WIN_SECONDS);
  complete(g,p,"escape");
  assert.equal(g.result,"won");
  assert.ok(g.elapsedPlay>=377);
});

test("enabled compact dorm campaign runs through the new mission tasks using only existing bot navigation and host inputs",()=>{
  const g=round(9,{botSlots:[0]});
  Object.assign(g.ghost,{x:17.3,z:-9,floor:2});
  let taskStarted=false;
  for(let i=0;i<30122&&!g.result;i++){
    step(g,{},DT);
    if(questView(g,g.players[0]))taskStarted=true;
  }
  assert.equal(taskStarted,true);
  assert.equal(g.result,"won",JSON.stringify({stage:g.stage,elapsed:g.elapsedPlay,seconds:g.seconds,items:g.players[0].items,quest:questView(g,g.players[0]),task:g.players[0].botTask}));
  assert(g.installed===2&&g.sent.every(Boolean)&&g.water.every(Boolean));
  assert.ok(g.elapsedPlay>=377&&g.elapsedPlay<=753);
});
