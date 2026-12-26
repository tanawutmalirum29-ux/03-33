import test from "node:test";
import assert from "node:assert/strict";
import {QUEST_TYPES,questAttempt,questView,questBotRequest,tickQuestWork,cancelQuestWork,questOverview} from "../src/quest-work.js";
import {orderedDeviceOptions,DEVICE_MODES} from "../src/hospital-quest-control.js";
const actor=()=>({job:"runner",x:0,z:0,floor:11,lives:2,hits:0,motion:0});
const world=()=>({hospital:{},questEnabled:true,elapsedPlay:0,players:{0:actor(),1:actor()}});
const spec=(type,extra={})=>({type,id:"r5:"+type,title:type,seconds:2,baseSeconds:20,x:0,z:0,floor:11,checkSight:false,...extra});
const tick=(g,seconds=.25)=>{g.elapsedPlay+=seconds;tickQuestWork(g,seconds);};
const send=(g,p,s,value)=>questAttempt(g,p,s,"quest:"+questView(g,p).nonce+":"+value);
const correct=v=>v.options.find(o=>o.label===v.clueKey).value;
function advance(g,p,s,count=1){
 const stage=questView(g,p).stage;
 for(let i=0;i<160&&questView(g,p)?.stage<stage+count;i++){
  const command=questBotRequest(g,p);if(command&&questAttempt(g,p,s,command))return true;
  tick(g);
 }
 return false;
}
test("all 14 hospital device quests use actual host-controlled phases, distinct modes, and preserve authored time",()=>{
 const modes=new Set(),motion=new Set();
 for(const type of QUEST_TYPES){
  const g=world(),p=g.players[0],s=spec(type,{...(type==="cctv"?{cameraIndices:[0,3,5]}:{})});
  questAttempt(g,p,s,true);const initial=questView(g,p);assert(initial.control,type);
  const v0=initial.progress;tick(g,2);
  assert.equal(questView(g,p).progress,v0);
  // Old raw option packets and premature work do not arm or advance.
  const v=questView(g,p),value=correct(v),rule=DEVICE_MODES[v.control.mode];
  for(let i=0;i<10;i++){send(g,p,s,value);send(g,p,s,rule.work+"-"+value);tick(g);}
  assert.equal(questView(g,p).progress,0,type);
  const started=g.elapsedPlay;let previous=-1;
  for(let i=0;i<1200&&questView(g,p);i++){
   const view=questView(g,p);modes.add(view.control.mode);motion.add(p.questPose.motion);
   assert(!Object.hasOwn(view.control,"expected"));assert(!Object.hasOwn(view,"checkpoints"));
   assert(view.progress>=previous-1e-8);previous=view.progress;
   const req=questBotRequest(g,p);if(req)questAttempt(g,p,s,req);
   tick(g);
  }
  assert.equal(questView(g,p),null,type);assert(g.elapsedPlay-started>=s.seconds,type);
  assert.equal(questOverview(g)[0].status,"done");assert.equal(p.questPose,undefined);
 }
 assert.deepEqual([...modes].sort(),Object.keys(DEVICE_MODES).sort());
 assert(motion.size>=15);
});
test("wire source and socket are separate; wrong terminal resets current step, cancel/takeover retains committed step only",()=>{
 const g=world(),a=g.players[0],b=g.players[1],s=spec("wires",{baseSeconds:3});
 questAttempt(g,a,s,true);let v=questView(g,a);assert.equal(v.control.phase,"source");
 const value=correct(v),wrong=v.options.find(x=>x.value!==value).value,nonce=v.nonce;
 assert.equal(send(g,a,s,"socket-"+value),false);assert.equal(questView(g,a).control.phase,"source");
 send(g,a,s,"grab-"+value);assert.equal(questView(g,a).control.phase,"select");
 send(g,a,s,"socket-"+value);assert.equal(questView(g,a).control.phase,"select","same tick must not arm");
 tick(g);send(g,a,s,"socket-"+wrong);v=questView(g,a);assert.notEqual(v.nonce,nonce);assert.equal(v.stage,0);
 assert.equal(v.control.phase,"source");assert(v.notice);assert.equal(v.progress,0);
 tick(g);advance(g,a,s);assert.equal(questView(g,a).stage,1);
 const committed=questView(g,a).progress;
 tick(g);send(g,a,s,"grab-"+correct(questView(g,a)));tick(g);
 cancelQuestWork(g,a);questAttempt(g,b,s,true);
 const resumed=questView(g,b);assert.equal(resumed.stage,1);assert.equal(resumed.progress,committed);assert.equal(resumed.control.phase,"source");
});
test("radio dial must physically step to correct position; current selection cannot be forged",()=>{
 const g=world(),p=g.players[0],s=spec("radio",{frequency:44.4});
 questAttempt(g,p,s,true);let v=questView(g,p);assert.equal(v.control.mode,"dial");
 const options=orderedDeviceOptions(v.options),initial=v.control.position;
 assert.notEqual(options[initial].value,correct(v));
 send(g,p,s,"stabilize-"+correct(v));assert.equal(questView(g,p).progress,0);
 send(g,p,s,"dial-lock");v=questView(g,p);assert(v.notice);assert.equal(v.control.phase,"dial");
 tick(g);send(g,p,s,"dial-next");v=questView(g,p);assert.equal(v.control.position,(initial+1)%options.length);
 assert.equal(v.progress,0);tick(g);send(g,p,s,"dial-lock");assert.equal(questView(g,p).control.phase,"work");
 tick(g);send(g,p,s,"stabilize-"+correct(questView(g,p)));tick(g,1);
 send(g,p,s,"stabilize-"+correct(questView(g,p)));assert.equal(questView(g,p).progress,0,"late gaps never count");
});
test("CCTV browsing only exposes authored feeds and actual selection before capture; offline recording never becomes live",()=>{
 for(const live of [false,true]){
  const g=world(),p=g.players[0],s=spec("cctv",{baseSeconds:3,...(live?{cameraIndices:[2,4,7]}:{})});
  questAttempt(g,p,s,true);let v=questView(g,p);assert.equal(v.control.mode,"camera");
  send(g,p,s,"browse-camera-15");assert.equal(questView(g,p).camera,undefined);
  const want=correct(v);send(g,p,s,"browse-"+want);v=questView(g,p);
  assert.equal(v.control.selected,want);assert.equal(v.progress,0);
  assert.equal(v.camera,live?Number(want.slice(7)):undefined);
  tick(g);send(g,p,s,"camera-lock");assert.equal(questView(g,p).control.phase,"work");
  tick(g);advance(g,p,s);v=questView(g,p);assert.equal(v.visual,"camera-marker");assert(v.evidence);
  assert.equal(v.camera,live?Number(want.slice(7)):undefined);
 }
});
test("dorm quest remains byte-shape compatible and accepts original hold intent, no hospital control or motion field",()=>{
 const g=world();delete g.hospital;g.players[0].floor=3;
 const p=g.players[0],s=spec("safe",{floor:3,baseSeconds:3,code:"09"});
 questAttempt(g,p,s,true);let v=questView(g,p);assert.equal(v.control,undefined);assert.equal(p.questPose.motion,undefined);
 const val=correct(v);send(g,p,s,val);tick(g,.25);send(g,p,s,val);
 assert(questView(g,p).progress>0);
});

test("supplemental verification tier adds distinct type-specific operations and preserves calibrated total work time",()=>{
 for(const type of QUEST_TYPES){
  const g0=world(),s0=spec(type,{seconds:20,baseSeconds:20,verificationTier:0});
  questAttempt(g0,g0.players[0],s0,true);
  const count=questView(g0,g0.players[0]).steps;
  for(const tier of [1,2]){
   const g=world(),p=g.players[0],s=spec(type,{seconds:20+tier*5,baseSeconds:20,verificationTier:tier});
   assert.equal(questOverview(g,[s])[0].steps,count+tier);
   questAttempt(g,p,s,true);assert.equal(questView(g,p).steps,count+tier);
   const extra=[];let prior=-1;
   for(let i=0;i<2000&&questView(g,p);i++){
    const v=questView(g,p);
    if(v.stage!==prior&&v.stage>=count){extra.push(v.prompt);prior=v.stage;}
    const req=questBotRequest(g,p);if(req)questAttempt(g,p,s,req);tick(g);
   }
   assert.equal(questView(g,p),null,type);assert.equal(new Set(extra).size,tier);assert(g.elapsedPlay>=s.seconds);
  }
 }
});
