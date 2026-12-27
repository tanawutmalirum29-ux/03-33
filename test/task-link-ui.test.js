import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { taskLinkSource,taskLinkTargetReason,createTaskLinkInputGuard } from "../src/task-link-ui.js";
const source=(id,x,sourceReady=true)=>({id,x,z:0,sourceReady,unlocked:true,supported:true,progress:0,stage:0,maxUnits:4});
test("engineer selects the nearest strictly host-approved unstarted source",()=>{
 const actor={job:"engineer",x:0,z:0},view={stations:[source("too-close-invalid",.1,false),source("far",1.3),source("near",.7)]};
 assert.equal(taskLinkSource(view,actor)?.id,"near");
 assert.equal(taskLinkSource({...view,cooldown:1},actor),null);
 assert.equal(taskLinkSource({...view,shock:.1},actor),null);
 assert.equal(taskLinkSource(view,{...actor,job:"runner"}),null);
});
test("selection never enables a locked, completed, blocked, unsupported, linked, or identical destination",()=>{
 const s=source("destination",1);
 assert.equal(taskLinkTargetReason(s,"source"),"");
 assert.equal(taskLinkTargetReason(s,s.id),"เครื่องต้นทาง");
 assert.match(taskLinkTargetReason({...s,unlocked:false,reason:"ต้องเปิดระบบไฟ"},"source"),/เปิดระบบไฟ/);
 assert.match(taskLinkTargetReason({...s,lockedFor:19.1},"source"),/20 วิ/);
 assert.match(taskLinkTargetReason({...s,linked:true},"source"),/เชื่อม/);
 assert.match(taskLinkTargetReason({...s,supported:false,reason:"ต้องนำส่งหลักฐาน"},"source"),/หลักฐาน/);
 assert.match(taskLinkTargetReason({...s,done:true},"source"),/สำเร็จ/);
});
test("input sensor protects active touch gesture plus transport grace, clears on session close",()=>{
 let now=0;
 const handlers=new Map(),panel={hidden:false},doc={getElementById:id=>id==="dormWork"?panel:{hidden:true},
  addEventListener:(type,fn)=>handlers.set(type,fn)};
 const guard=createTaskLinkInputGuard(doc,{now:()=>now});
 const target={closest:s=>s.includes("#workKeys")};
 handlers.get("pointerdown")({pointerId:8,target});assert(guard.busy);
 now=600;assert(guard.busy);
 handlers.get("pointerup")({pointerId:8});now=850;assert(guard.busy);now=901;assert(!guard.busy);
 handlers.get("keydown")({code:"Enter"});assert(guard.busy);
 panel.hidden=true;assert(!guard.busy);panel.hidden=false;assert(!guard.busy);
});
test("intent is one-shot sequenced acknowledgement; target data not sent as completion",()=>{
 const main=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
 assert.match(main,/taskLinkAction=\{\.\.\.action,seq:taskLinkSeq\}/);
 assert.match(main,/seq>=taskLinkAction.seq\)\{[\s\S]*?taskLinkAction=null/);
 assert.match(main,/msg.input.taskLink\?\?=inputs\[slot\]\?\.taskLink/);
 assert.match(main,/taskLinkBusy\?\{taskLinkBusy:true\}/);
 assert.match(main,/hosting\(\)\?taskLinkView\(game,me\):game.taskLinkView/);
});

test("destination list hides completed/source and sorts exact progress on each update",async()=>{
 const {taskLinkDestinations}=await import("../src/task-link-ui.js");
 const list=[{...source("done",0),done:true,progress:1},{...source("late",1),progress:.67},
  {...source("source",0),progress:0},{...source("middle",1),progress:.2},{...source("early",10),progress:0}];
 assert.deepEqual(taskLinkDestinations(list,"source").map(s=>s.id),["early","middle","late"]);
 list[3].progress=.8;
 assert.deepEqual(taskLinkDestinations(list,"source").map(s=>s.id),["early","late","middle"]);
});
