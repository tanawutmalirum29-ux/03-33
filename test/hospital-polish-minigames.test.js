// Adversarial station fixtures: actual game.step, sanitized guest intents and
// recipient-projected clues; never mutate quest state, inventory or log to finish.
import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {hospitalAvailableTasks,hospitalCaseComplete,hospitalTaskId,hospitalEscapePlans,caseTotal,currentTasks,hospitalQuestSpecs,hospitalCaseProgress} from "../src/hospital.js";
import {QUEST_TYPES,questView} from "../src/quest-work.js";
import {deviceBotIntent,orderedDeviceOptions,DEVICE_MODES} from "../src/hospital-quest-control.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {hospitalClear} from "../src/hospital-plan.js";
import { sight } from "../src/floor.js";
import {addItem,CAPACITY} from "../src/inventory.js";
import {HospitalFrameSender,HospitalFrameReceiver,encodeHospitalFrame,decodeHospitalFrame} from "../src/frame-codec.js";
const dt=.05;
const idle=(p,use=false,extra={})=>sanitizeRemoteInput({yaw:p.yaw||0,pitch:0,forward:0,right:0,run:false,light:false,use,...extra});
const place=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
const projected=(g,slot)=>stateFor(g,Number(slot)).questView;
const intent=v=>{const o=v.options.find(x=>x.label===v.clueKey);assert(o);return "quest:"+v.nonce+":"+deviceBotIntent(v,o.value);};
const send=(g,slot,use=false,extra={})=>step(g,Object.fromEntries(Object.entries(g.players).map(([id,p])=>[id,idle(p,String(slot)===id?use:false,String(slot)===id?extra:{})])),dt);
const noReward=g=>JSON.stringify([g.hospital.log,g.installed,g.hospital.routeProgress,g.hospital.routeReadyAt,Object.values(g.players).map(p=>p.items)]);
function wrong(v){
 const c=v.control,o=v.options.find(x=>x.label!==v.clueKey);if(!o)return null;
 if(c.phase==="source")return "grab-"+o.value;
 if(c.phase==="select")return DEVICE_MODES[c.mode].select+"-"+o.value;
 if(c.phase==="dial"){const options=orderedDeviceOptions(v.options);return options[c.position].label!==v.clueKey?"dial-lock":null;}
 return null; // camera browse wrong selection is valid until confirmation
}
test("all authored hospital devices finish only via sanitized host inputs and recipient-scoped clues, including routes",()=>{
 const g=newGame([0,1,2,3,4,5,6,7,8],{map:"hospital",ghostSlot:8,spawnRandom:()=>.42});
 const requiredTypes=new Set(hospitalQuestSpecs(g).filter(q=>!q.optional&&q.type!=="exit").map(q=>q.type));
 const seen=new Set(),wrongSeen=new Set(),wrongPending=new Map(),nextAt={},badToken={},routeOpened=new Set();
 let checkpointCount=0,rewardChecks=0;
 for(let tick=0;tick<26000&&!g.result;tick++){
  const input={},owned=new Set([...Object.values(g.questWork?.sessions||{}).map(s=>s.id),...Object.values(g.players).filter(p=>p.exitPose).map(p=>"hospital:route:"+p.exitPose.id+":open")]);
  for(const [slot,p] of Object.entries(g.players)){
   if(p.exitPose){input[slot]=idle(p);continue;}
   let v=questView(g,p);
   if(v){
    if((nextAt[slot]??0)>tick){input[slot]=idle(p);continue;}
    v=projected(g,slot);
    assert(v?.control&&v.owner==slot);
    assert.equal(stateFor(g,8).questView,undefined);
    assert.equal(stateFor(g,Number(slot)).questWork,undefined);
    seen.add(v.type);
    assert.equal(v.options.some(o=>o.label===v.clueKey),true);
    let cmd=intent(v);
    if(!badToken[slot]){badToken[slot]=v.nonce;cmd="quest:"+v.nonce+":invalid/packet";}
    else if(!wrongSeen.has(v.type)&&!wrongPending.has(v.type)){
      const bad=wrong(v);
      if(bad){cmd="quest:"+v.nonce+":"+bad;wrongPending.set(v.type,{slot,nonce:v.nonce,stage:v.stage});}
      else if(v.control.phase==="browse"){
        const wrongOption=v.options.find(x=>x.label!==v.clueKey);
        if(wrongOption){
          if(v.control.selected===wrongOption.value){cmd="quest:"+v.nonce+":camera-lock";wrongPending.set(v.type,{slot,nonce:v.nonce,stage:v.stage});}
          else cmd="quest:"+v.nonce+":browse-"+wrongOption.value;
        }
      }
    }
    input[slot]=idle(p,cmd);nextAt[slot]=tick+5;
    if(v.stage<v.steps-1)checkpointCount++;
    continue;
   }
   const tasks=hospitalAvailableTasks(g,p).filter(q=>q.kind!=="pickup")
      .filter(q=>!hospitalCaseComplete(g.hospital)||q.kind!=="leaveSite"||g.hospital.routeReadyAt[q.route]==null);
   const q=tasks.find(t=>!owned.has(hospitalTaskId(g,t)));
   if(q){place(p,q);owned.add(hospitalTaskId(g,q));input[slot]=idle(p,true);}
   else input[slot]=idle(p);
  }
  step(g,input,dt);
  for(const [type,bad] of wrongPending){
    const next=questView(g,g.players[bad.slot]);
    if(next?.notice){assert.notEqual(next.nonce,bad.nonce);assert.equal(next.stage,bad.stage);wrongSeen.add(type);wrongPending.delete(type);}
    else if(!next||next.nonce!==bad.nonce)wrongPending.delete(type);
  }
  for(const [slot,p] of Object.entries(g.players)){
   const v=questView(g,p);if(v&&v.type==="pickup"){assert(!p.items.some(x=>x.type==="fuse")||g.hospital.log.some(([c])=>c===1));rewardChecks++;}
  }
  if(hospitalCaseComplete(g.hospital)){
   for(const k of Object.keys(g.hospital.routeReadyAt))routeOpened.add(Number(k));
   if(routeOpened.size===4)break;
  }
 }
 assert(hospitalCaseComplete(g.hospital),JSON.stringify({log:g.hospital.log.length,seconds:g.seconds,result:g.result}));
 assert.equal(hospitalCaseProgress(g.hospital).done,22);
 assert([...requiredTypes].every(t=>seen.has(t)),"all required authored minigame types occur; final opening has no puzzle");
 assert.equal(routeOpened.size,4);assert(rewardChecks>0);assert(checkpointCount>0);assert([...requiredTypes].every(t=>wrongSeen.has(t)),"each required type rejected an actual wrong device choice");console.log("authored minigames:",[...seen].sort().join(","),"wrong choices:",wrongSeen.size,"route stations opened:",routeOpened.size);
});
test("real guest missing-input rejoin, movement cancel, and repeated stale packet preserve committed checkpoint",()=>{
 const g=newGame([0,1,2],{map:"hospital",ghostSlot:2,spawnRandom:()=>.2}),p=g.players[0],b=g.players[1],q=currentTasks(g,p)[0];
 place(p,q);place(b,q);send(g,0,true);let v=projected(g,0);assert(v);
 const snapshot=noReward(g);
 send(g,1,true);assert.equal(projected(g,1),null);
 for(let i=0;i<1000&&projected(g,0)?.stage===0;i++){const view=projected(g,0);send(g,0,i%5===0?intent(view):false);}
 v=projected(g,0);assert.equal(v.stage,1);const stale=intent(v);assert.equal(noReward(g),snapshot);
 // A disconnected guest sends no input, not a synthetic completion.
 step(g,{1:idle(b)},dt);assert.equal(projected(g,0),null);
 send(g,0,true);v=projected(g,0);assert.equal(v.stage,1);assert.notEqual(v.nonce,stale.split(":")[1]);
 for(let i=0;i<20;i++)send(g,0,stale);
 assert.equal(projected(g,0).stage,1);assert.equal(projected(g,0).progress,v.progress);
 send(g,0,intent(v),{forward:.8});assert.equal(projected(g,0),null);
 assert.equal(noReward(g),snapshot);
 place(p,q);send(g,1,true);const resumed=projected(g,1);assert.equal(resumed?.stage,1);assert.notEqual(resumed?.nonce,v.nonce);
});

test("an actual hunter attack interrupts active quest; host preserves completed checkpoint, no reward until resumed",()=>{
 const g=newGame([0,1,2],{map:"hospital",ghostSlot:2,spawnRandom:()=>.2}),p=g.players[0],q=currentTasks(g,p)[0],hunter=g.ghost;
 place(p,q);send(g,0,true);let v=projected(g,0);
 for(let i=0;i<1100&&projected(g,0)?.stage===0;i++)send(g,0,i%5===0?intent(projected(g,0)):false);
 v=projected(g,0);assert.equal(v.stage,1);while(!hunter.active&&g.elapsedPlay<6)send(g,0);assert(hunter.active);
 // Set only the physical combat fixture position: attack proceeds through
 // ordinary host hit geometry, windup, strike and injury rules.
 const near=Array.from({length:24},(_,i)=>({floor:p.floor,x:p.x+Math.sin(i*Math.PI/12)*.9,z:p.z+Math.cos(i*Math.PI/12)*.9})).find(x=>hospitalClear(x.x,x.z,x.floor,g)&&sight(x,p,g));
 assert(near);place(hunter,near);const yaw=Math.atan2(p.x-near.x,p.z-near.z)-Math.PI;
 p.shield=0;
 for(let i=0;i<25;i++){
   const guest=projected(g,0);step(g,{0:idle(p,guest&&i%5===0?intent(guest):false),1:idle(g.players[1]),2:idle(hunter,false,{yaw,attack:i===0})},dt);
 }
 assert.equal(p.hits,1);assert.equal(p.lives,1);assert.equal(projected(g,0),null);
 assert.equal(g.hospital.log.length,0);assert.equal(p.questPose,undefined);
 send(g,0,true);const resumed=projected(g,0);assert.equal(resumed?.stage,1);assert.notEqual(resumed.nonce,v.nonce);
});
test("authored fuse pickup and install never reward a full belt or incomplete station work",()=>{
 const g=newGame([0,1,2],{map:"hospital",ghostSlot:2,spawnRandom:()=>.2}),p=g.players[0];
 function solve(q){place(p,q);send(g,0,true);assert(projected(g,0));for(let i=0;i<1200&&projected(g,0);i++){const v=projected(g,0);send(g,0,i%5===0?intent(v):false);}assert.equal(projected(g,0),null);}
 const cam=currentTasks(g,p).find(t=>t.questType==="cctv");assert(cam);solve(cam);
 const fuse=currentTasks(g,p).find(t=>t.kind==="fuse");assert(fuse);place(p,fuse);
 while(p.items.length<CAPACITY)addItem(g,"ward",p); // finite starting fixture, not quest reward
 const count=g.hospital.log.length;
 send(g,0,true);assert.equal(projected(g,0),null);assert.equal(p.items.length,CAPACITY);assert.equal(g.hospital.log.length,count);
 send(g,0,false,{drop:p.items.at(-1).id});assert.equal(p.items.length,CAPACITY-1);
 send(g,0,true);const v=projected(g,0);assert(v);
 assert.equal(g.hospital.log.length,count);assert.equal(p.items.some(i=>i.type==="fuse"),false);
 for(let i=0;i<100;i++)send(g,0,false);assert.equal(g.hospital.log.length,count);assert.equal(p.items.some(i=>i.type==="fuse"),false);
 for(let i=0;i<1200&&projected(g,0);i++){const view=projected(g,0);send(g,0,i%5===0?intent(view):false);}
 assert.equal(p.items.filter(i=>i.type==="fuse").length,1);assert.equal(g.hospital.log.length,count+1);
 const panel=currentTasks(g,p).find(t=>t.kind==="panel");assert(panel);place(p,panel);send(g,0,true);assert(projected(g,0));
 assert.equal(g.installed,0);assert.equal(p.items.filter(i=>i.type==="fuse").length,1);
 solveAfterOpen();
 assert.equal(g.installed,1);assert.equal(p.items.filter(i=>i.type==="fuse").length,0);
 function solveAfterOpen(){for(let i=0;i<1600&&projected(g,0);i++){const view=projected(g,0);send(g,0,i%5===0?intent(view):false);}assert.equal(projected(g,0),null);}
});

test("guest quest snapshots retain exact controls and nonce across acknowledged/dropped/reconnected frames",()=>{
 const g=newGame([0,1,2],{map:"hospital",ghostSlot:2,spawnRandom:()=>.2}),p=g.players[0],q=currentTasks(g,p)[0];
 place(p,q);send(g,0,true);
 const sender=new HospitalFrameSender(8),receiver=new HospitalFrameReceiver(8);
 let now=0;
 function frame(slot=0,drop=false){
   const data=JSON.stringify({type:"frame",game:stateFor(g,slot)}),out=sender.prepare(data,now+=100);assert(out);sender.commit(out,now);
   if(drop)return out.packet;
   const decoded=receiver.receive(out.packet);assert(decoded.message,JSON.stringify(decoded));
   if(decoded.ack)sender.ack(decoded.ack,8);
   return decoded.message.game;
 }
 const first=frame();assert.equal(first.questView.nonce,projected(g,0).nonce);
 const missed=frame(0,true);for(let i=0;i<9;i++)send(g,0,i%5===0?intent(projected(g,0)):false);
 const current=frame();assert.deepEqual(current.questView,JSON.parse(JSON.stringify(projected(g,0))));assert(receiver.receive(missed).stale);
 const firstToken=current.questView.nonce;
 step(g,{1:idle(g.players[1])},dt);assert.equal(frame().questView,null);
 send(g,0,true);const fresh=frame();assert.notEqual(fresh.questView.nonce,firstToken);
 // Independent recipient full-frame compression is safe on rejoin: no
 // private task store or another actor’s options survive the boundary.
 const guest=decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({type:"frame",game:stateFor(g,1)})));
 const ghost=decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({type:"frame",game:stateFor(g,2)})));
 assert(guest&&ghost);assert.equal(guest.game.questView,null);assert.equal(ghost.game.questView,undefined);assert.equal(ghost.game.questWork,undefined);
});
