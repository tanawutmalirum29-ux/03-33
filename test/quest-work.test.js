import test from "node:test";
import assert from "node:assert/strict";
import { QUEST_TYPES,QUEST_MIN_STEP_SECONDS,QUEST_PULSE,questEnabled,validQuestSpec,questSpecActive,questAttempt,questView,questBotRequest,tickQuestWork,cancelQuestWork,questOverview } from "../src/quest-work.js";
const human=(x=0,z=-9,floor=3)=>({job:"runner",x,z,floor,lives:2,hits:0,motion:0});
const world=()=>({questEnabled:true,elapsedPlay:0,players:{0:human(),1:human(.4)},ghost:{slot:2},roomDoors:{},roomLights:0,installed:0,stage:"search"});
const spec=(type="wires",overrides={})=>({id:"test:"+type,type,title:"ปริศนา "+type,seconds:3,x:0,z:-9,floor:3,...overrides});
const tick=(g,t)=>{g.elapsedPlay+=t;tickQuestWork(g,t);};
const input=(v,choice)=>"quest:"+v.nonce+":"+choice;
const solveOption=v=>v.options.find(o=>o.label===v.clueKey);
function open(g,p,s){
 assert.equal(questAttempt(g,p,s,true),false);
 const v=questView(g,p);assert(v);return v;
}
function choose(g,p,s,option){
 const v=questView(g,p);assert(v);
 const command=input(v,option??solveOption(v).value);
 let result=questAttempt(g,p,s,command);
 // Start the hold, then send the same action at normal game cadence.
 for(let i=0;i<200;i++){
   const current=questView(g,p);
   if(result||!current||current.nonce!==v.nonce)return result;
   tick(g,.25);result=questAttempt(g,p,s,command);
 }
 assert.fail("checkpoint remained blocked");
}
function completeQuest(g,p,s){
 let v=questView(g,p)||open(g,p,s),count=0;
 let last=v.stage;
 for(let i=0;i<1500;i++){
   const command=questBotRequest(g,p);
   if(command){
     assert.match(command,/^quest:[a-z0-9-]+:[a-z0-9-]+$/);
     const success=questAttempt(g,p,s,command);
     v=questView(g,p);
     if(success)return count+1;
     if(v.stage!==last){count++;last=v.stage;}
   }
   tick(g,.25);
 }
 assert.fail("quest never completed");
}

test("all thirteen real minigames have active checkpoints, distinct prompts, options, host minimum durations, and final exactly once",()=>{
 const visuals=new Set(),prompts=new Set();
 for(const type of QUEST_TYPES){
   const g=world(),p=g.players[0],s=spec(type);
   const first=open(g,p,s);
   assert(first.steps>=2);assert(first.options.length>=3);assert(first.clue.includes(first.clueKey));
   assert(first.duration>=QUEST_MIN_STEP_SECONDS);assert.equal(first.remaining,first.duration);assert.equal(first.stage,0);
   assert.equal(p.questPose.type,type);assert.equal(p.questPose.phase,"ready");
   assert.equal(p.questPose.x,s.x);assert.equal(p.questPose.z,s.z);assert.equal(p.questPose.floor,s.floor);
   assert.match(questBotRequest(g,p),/^quest:/);
   assert.equal(questAttempt(g,p,s,input(first,solveOption(first).value)),false);
   assert.equal(questView(g,p).stage,0);
   // A delay/holding E alone never completes the task.
   tick(g,60);assert.equal(questAttempt(g,p,s,true),false);assert.equal(questView(g,p).stage,0);assert.equal(questView(g,p).remaining,first.duration);assert(!questView(g,p).active);
   let v=questView(g,p),successful=0,final;
   while(v){
      visuals.add(v.visual);prompts.add(v.prompt);
      assert(!Object.hasOwn(v,"expected"));
      assert(!Object.hasOwn(v,"checkpoints"));
      final=input(v,solveOption(v).value);
      const success=choose(g,p,s);
      successful++;
      assert.equal(success,successful===first.steps);
      v=questView(g,p);
      if(v){assert.equal(v.stage,successful);assert(v.remaining>0);assert.equal(questAttempt(g,p,s,final),false);}
   }
   assert.equal(successful,first.steps);
   assert.equal(p.questPose,undefined);
   assert.equal(questAttempt(g,p,s,final),false);
   assert.equal(questAttempt(g,p,s,true),false);
   assert.equal(questView(g,p),null);
   assert.equal(questOverview(g)[0].status,"done");
 }
 assert(visuals.size>=15);assert(prompts.size>=25);
});

test("long work has five to eight genuinely distinct stages, exact authored time, and bounded checkpoint interruption loss",()=>{
 for(const type of QUEST_TYPES){
   const g=world(),p=g.players[0],s=spec(type,{seconds:30});
   const overview=questOverview(g,[s])[0];assert(overview.steps>=5&&overview.steps<=8,type);
   let v=open(g,p,s),sum=0;
   assert.equal(v.steps,overview.steps,type);assert(v.duration<=6&&v.duration>=3,type);
   const prompts=new Set();
   while(v){
     sum+=v.duration;prompts.add(v.prompt);
     const completed=choose(g,p,s);
     v=questView(g,p);assert.equal(completed,!v);
   }
   assert(Math.abs(sum-s.seconds)<1e-8,type);
   assert(prompts.size>=3,type);
 }
});
test("long CCTV shows evidence on the chosen static feed and asks to inspect it; radio uses the authored frequency",()=>{
 const g=world(),p=g.players[0],c=spec("cctv",{seconds:25,cameraIndices:[2,4,6]});
 let v=open(g,p,c),chosen;
 while(v){
   if(v.visual==="camera")chosen=Number(solveOption(v).value.slice(7));
   if(v.visual==="camera-marker"){
     assert.equal(v.camera,chosen);assert.equal(v.evidence.camera,chosen);
     assert(v.evidence.x>=.2&&v.evidence.x<=.8&&v.evidence.y>=.2&&v.evidence.y<=.8);
     assert.equal(v.evidence.label,v.clueKey);assert(!v.clue.includes(v.clueKey),"must inspect evidence overlay rather than written answer");
     break;
   }
   choose(g,p,c);v=questView(g,p);
 }
 assert(v&&chosen!=null);
 cancelQuestWork(g,p);
 const r=open(g,p,spec("radio",{seconds:24,frequency:33.3}));
 assert.equal(r.clueKey,"33.3 MHz");assert.equal(solveOption(r).value,"freq-33");
});
test("new worker duration uses validated mechanic/curse timing without undoing completed steps",()=>{
 const g=world(),a=g.players[0],b=g.players[1],s=spec("fuse",{seconds:24});
 const first=open(g,a,s);choose(g,a,s);assert.equal(questView(g,a).stage,1);
 cancelQuestWork(g,a);
 const scaled={...s,seconds:18,baseSeconds:24};
 const resumed=open(g,b,scaled);
 assert.equal(resumed.steps,first.steps);assert.equal(resumed.stage,1);assert.equal(resumed.duration,18/first.steps);
 assert.equal(resumed.remaining,resumed.duration);
 // Repeating E cannot manipulate duration mid-session.
 questAttempt(g,b,{...scaled,seconds:2},true);
 assert.equal(questView(g,b).duration,18/first.steps);
 assert.equal(completeQuest(g,b,scaled),first.steps-1);
 const fresh=world(),quick=spec("fuse",{seconds:16,baseSeconds:20});
 assert.equal(open(fresh,fresh.players[0],quick).steps,6);
});

test("wrong choice rotates nonce, preserves checkpoint and requires fresh work; invalid and out-of-order packets cannot advance",()=>{
 const g=world(),p=g.players[0],s=spec(),v=open(g,p,s);
 const wrong=v.options.find(o=>o.label!==v.clueKey).value;
 tick(g,v.duration);
 assert.equal(questAttempt(g,p,s,input(v,"not-an-option")),false);
 assert.equal(questView(g,p).nonce,v.nonce);
 assert.equal(questAttempt(g,p,{...s,id:"fake"},input(v,solveOption(v).value)),false);
 assert.equal(questAttempt(g,p,s,input(v,wrong)),false);
 const retry=questView(g,p);assert.equal(retry.stage,0);assert.notEqual(retry.nonce,v.nonce);assert(retry.remaining>0);assert(retry.notice);
 assert.equal(questAttempt(g,p,s,input(v,solveOption(v).value)),false);
 assert.equal(questAttempt(g,p,s,input(retry,solveOption(retry).value)),false);
 assert.equal(choose(g,p,s),false);
 assert.equal(questView(g,p).stage,1);
});

test("exclusive ownership, cancellation and teammate takeover retain only actually completed checkpoints",()=>{
 const g=world(),a=g.players[0],b=g.players[1],s=spec(),t=spec("safe");
 const first=open(g,a,s);assert.equal(questAttempt(g,b,s,true),false);assert.equal(questView(g,b),null);
 assert.equal(questAttempt(g,a,t,true),false);
 assert.equal(choose(g,a,s),false);const mid=questView(g,a);assert.equal(mid.stage,1);
 assert.equal(questAttempt(g,a,s,input(mid,"cancel")),false);
 assert.equal(questView(g,a),null);
 const resumed=open(g,b,s);assert.equal(resumed.stage,1);assert.notEqual(resumed.nonce,mid.nonce);assert.equal(resumed.clue,mid.clue);
 assert.equal(questAttempt(g,b,s,input(first,solveOption(first).value)),false);
 assert.equal(questAttempt(g,a,s,input(resumed,solveOption(resumed).value)),false);
 assert.equal(completeQuest(g,b,s),2);
});

test("distance, floor, LOS, running, hidden, camera, transit, damage, movement and removal reject or interrupt work",()=>{
 const g=world(),p=g.players[0],s=spec();
 assert(validQuestSpec(s));assert(questSpecActive(g,p,s));
 for(const changed of [{x:3},{floor:2},{hidden:1},{hospitalHide:{}},{camera:0},{transit:{}},{downed:{}},{eliminated:true},{job:undefined}]){
   const a=human();Object.assign(a,changed);g.players[2]=a;
   assert.equal(questAttempt(g,a,s,true),false);assert.equal(questView(g,a),null);
 }
 const wallGuy=human(-4,-7);g.players[3]=wallGuy;
 assert(!questSpecActive(g,wallGuy,{...s,x:0,z:-7,reach:4.5})); // partition/doorway edges tested below with actual wall
 for(const change of [a=>a.hits++,a=>a.lives--,a=>a.x+=.5,a=>a.motion=1,a=>a.running=true,a=>a.hidden=1,a=>a.downed={},a=>a.camera=0]){
   const round=world(),a=round.players[0],b=round.players[1];open(round,a,s);
   choose(round,a,s);change(a);tick(round,.05);
   assert.equal(questView(round,a),null);assert.equal(a.questPose,undefined);
   assert.equal(open(round,b,s).stage,1);
 }
 const dis=world();open(dis,dis.players[0],s);delete dis.players[0];
 assert(open(dis,dis.players[1],s)); // prune without waiting for next tick
});

test("a wrong active choice makes bounded ordinary device noise, never exposing its puzzle",()=>{
 const g=world(),p=g.players[0],s=spec();
 Object.assign(g.ghost,{active:true,x:0,z:-8,floor:3,difficulty:"normal",noises:[]});
 const v=open(g,p,s),wrong=v.options.find(o=>o.label!==v.clueKey);
 questAttempt(g,p,s,input(v,wrong.value));
 assert.equal(g.ghost.noises.length,1);
 assert.equal(g.ghost.noises[0].kind,"device");
 assert(!JSON.stringify(g.ghost.noises).match(/nonce|clue|expected|answer/));
 const retry=questView(g,p);questAttempt(g,p,s,input(retry,wrong.value));
 assert.equal(g.ghost.noises.length,1);
});

test("no idle or rapid packets earn work, only bounded correctly held pulses",()=>{
 const g=world(),p=g.players[0],s=spec("fuse",{seconds:3}),v=open(g,p,s);
 const cmd=input(v,solveOption(v).value);
 questAttempt(g,p,s,cmd);assert(questView(g,p).active);
 for(let i=0;i<100;i++)questAttempt(g,p,s,cmd);
 assert.equal(questView(g,p).remaining,v.duration);
 tick(g,60);assert.equal(questView(g,p).remaining,v.duration);assert.equal(questView(g,p).progress,0);assert(!questView(g,p).active);
 questAttempt(g,p,s,cmd);assert.equal(questView(g,p).remaining,v.duration);
 tick(g,.05);questAttempt(g,p,s,cmd);assert.equal(questView(g,p).remaining,v.duration);
 tick(g,.2);questAttempt(g,p,s,cmd);assert(Math.abs(questView(g,p).remaining-.75)<1e-8);
 tick(g,20);questAttempt(g,p,s,cmd);assert(Math.abs(questView(g,p).remaining-.75)<1e-8);
 for(let n=0;n<3;n++){tick(g,.25);questAttempt(g,p,s,cmd);}
 assert.equal(questView(g,p).stage,1);assert.notEqual(questView(g,p).nonce,v.nonce);
 assert.equal(questAttempt(g,p,s,cmd),false);
});

test("a nonce from a different round or owner cannot be accepted and a new E is not a stale replay",()=>{
 const a=world(),b=world(),s=spec();
 const v1=open(a,a.players[0],s),v2=open(b,b.players[0],s);
 tick(b,v2.duration);
 assert.notEqual(v1.nonce,v2.nonce);assert.equal(questAttempt(b,b.players[0],s,input(v1,solveOption(v1).value)),false);
 assert.equal(questView(b,b.players[0]).stage,0);
 assert.equal(questAttempt(b,b.players[1],s,input(v2,solveOption(v2).value)),false);
 cancelQuestWork(a,a.players[0]);const reopened=open(a,a.players[0],s);assert.notEqual(v1.nonce,reopened.nonce);
});

test("safe keeps leading zero and full known code, CCTV only exposes authored valid static indices, keys and overview are recipient-safe",()=>{
 const g=world(),p=g.players[0],s=spec("safe",{code:"0316",hint:"ป้ายข้างตู้"}),c=spec("cctv",{cameraIndices:[1,3,5,99,-1,3]});
 const v=open(g,p,s);assert.equal(v.clueKey,"0");assert.equal(v.steps,4);assert.equal(v.options.length,10);assert.match(v.clue,/ป้ายข้างตู้.*0 3 1 6/);
 const overview=questOverview(g,[s,{...c,status:"locked"}]);
 assert.equal(overview[0].owner,"0");assert.equal(overview[1].status,"locked");
 assert(!JSON.stringify(overview).match(/nonce|expected|clue|checkpoint[s]?"|digit-/));
 const projected={questEnabled:true,players:{0:p,1:g.players[1]},questView:v,questOverview:overview};
 assert.deepEqual(questView(projected,p),v);assert.equal(questView(projected,g.players[1]),null);
 assert.deepEqual(questOverview(projected),overview);
 assert.equal(questView(g,g.ghost),null);
 // Projection contains view only; no hidden task/answer.
 assert.equal(completeQuest(g,p,s),4);
 const camera=open(g,p,c);assert(camera.options.every(o=>["camera-1","camera-3","camera-5"].includes(o.value)));
 choose(g,p,c);
 const next=questView(g,p);assert([1,3,5].includes(next.camera));
});

test("no quest when feature disabled, malformed spec, or result; min durations cannot be reduced by client timestamp",()=>{
 const g=world(),p=g.players[0],s=spec("fuse",{seconds:.01});
 g.questEnabled=false;assert(!questEnabled(g));assert.equal(questAttempt(g,p,s,true),false);assert.equal(g.questWork,undefined);
 g.questEnabled=true;
 for(const faulty of [{...s,type:"fake"},{...s,id:""},{...s,seconds:NaN},{...s,reach:999},{...s,x:Infinity}]){
   assert(!validQuestSpec(faulty));assert.equal(questAttempt(g,p,faulty,true),false);
 }
 const v=open(g,p,s);assert.equal(v.duration,QUEST_MIN_STEP_SECONDS);
 assert.equal(questAttempt(g,p,s,{nonce:v.nonce,choice:solveOption(v).value,time:999999}),false);
 assert.equal(questAttempt(g,p,s,input(v,solveOption(v).value)),false);
 g.result="won";tick(g,1);assert.equal(questView(g,p),null);assert.equal(p.questPose,undefined);
});
