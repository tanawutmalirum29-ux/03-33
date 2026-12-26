import test from "node:test";
import assert from "node:assert/strict";
import {makeDormPerfRecorder} from "../src/dorm-perf.js";

const example={key:"private-round-token",floor:1,quality:"low",role:"survivor",scene:"walk",active:true,cpuMs:3,calls:42,triangles:90000,geometries:200,textures:9,programs:6,width:844,height:390};
test("device QA reports completed render cadence, counts and optional heap, not private round ID",()=>{
 const r=makeDormPerfRecorder();
 for(let i=0;i<=60;i++)r.record({...example,at:i*1000/30});
 const report=r.report();
 assert.equal(report.schema,"dorm-v2-device-qa/1");
 assert.ok(report.windows.length>=2);
 assert.ok(report.windows.every(w=>w.fps===30&&w.drawCallsMean===42&&w.trianglesMean===90000&&w.jsHeapBytes===null));
 assert.ok(!JSON.stringify(report).includes(example.key));
});
test("pause, floor transfer and rematch form separate measured windows and checkpoints",()=>{
 const r=makeDormPerfRecorder();
 r.record({...example,at:0});
 r.record({...example,at:20});
 r.record({...example,at:40,active:false});
 r.record({...example,at:8000,floor:2});
 r.record({...example,at:8020,floor:2});
 r.record({...example,at:8040,floor:3});
 r.record({...example,at:8060,floor:3});
 r.record({...example,at:15000,key:"second",floor:1});
 r.record({...example,at:15020,key:"second",floor:1});
 const report=r.report();
 assert.ok(report.windows.filter(w=>w.fps!=null).every(w=>w.fps===50));
 assert.equal(report.checkpoints.filter(c=>c.label==="round-start").length,2);
 assert.ok(report.checkpoints.some(c=>c.label==="floor-change"));
 assert.ok(report.checkpoints.some(c=>c.label==="inactive"));
 r.reset();assert.equal(r.report().windows.length,0);
});
test("bounded samples represent slow rendered frames rather than discarding them",()=>{
 const r=makeDormPerfRecorder({maxWindows:2,windowMs:1000});
 for(const at of [0,50,2500,2550,4500,4550])r.record({...example,at});
 const report=r.report();
 assert.equal(report.windows.length,2);assert.ok(report.droppedWindows>0);
 assert.ok(report.windows.some(w=>w.maxFrameMs>500));
});
