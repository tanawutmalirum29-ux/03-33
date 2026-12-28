import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {hospitalCaseComplete,caseChapter,chapters,escapeTasks,escapePlans,caseTotal,hospitalInteract,hospitalMission} from "../src/hospital.js";
import {hospitalRouteStatus} from "../src/hospital-guide.js";
import {hospitalBotInput} from "../src/hospital-bot.js";
import {actionAt,ending} from "../src/story.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {exitOpeningState,exitIsOpen,EXIT_OPEN_SECONDS} from "../src/exit-opening.js";
const input={yaw:0,pitch:0,forward:0,right:0,light:false,use:true};
const put=(p,q)=>Object.assign(p,{x:q.x,z:q.z,floor:q.floor});
test("missing chapter, duplicate log, forged route state, remote controls, reconnect snapshot and AI cannot unlock four exits",()=>{
 const g=newGame([0,1],{map:"hospital",questEnabled:false,ghostSlot:8,secondGhost:{slot:9}}),h=g.hospital,p=g.players[1];
 for(const {prep,exit} of escapePlans){
   for(const q of [...prep,exit]){
     put(p,q);
     assert.equal(hospitalInteract(g,p,q,true),false);
     assert.equal(hospitalInteract(g,p,{...q,chapter:22},true),false);
     const forged=sanitizeRemoteInput({...input,chapter:10,routeProgress:{0:2},result:"won",use:"escape:0"});
     step(g,{1:forged},.025);assert.equal(g.result,"");
     step(g,{1:sanitizeRemoteInput(input)},.025);assert.equal(g.result,"");
     assert.deepEqual(h.routeProgress,{});
   }
 }
 assert.ok(hospitalRouteStatus(h).every(r=>r.phase==="locked"));
 assert.ok(hospitalMission(g,p).hint.includes("ทางหนีล็อก"));
 completeCaseFixture(h);const log=h.log.slice();h.log.pop();
 h.routeProgress={0:2,1:2,2:2,3:2};h.routeReadyAt={0:0,1:0,2:0,3:0};
 assert.deepEqual(escapeTasks(h),[]);
 h.log.push(h.log.at(-1));assert.equal(hospitalCaseComplete(h),false);
 h.log=log;h.chapter=9;assert.equal(hospitalCaseComplete(h),false);
 h.chapter=10;assert.equal(hospitalCaseComplete(h),true);
 const reconnect=structuredClone(stateFor(g,1));
 assert.equal(hospitalCaseComplete(reconnect.hospital),true);
 reconnect.hospital.log=[];assert.equal(hospitalCaseComplete(reconnect.hospital),false);
 assert.equal(hospitalCaseComplete(h),true);
});
test("downed, hidden, transiting, non-survivor and stale route actions are rejected",()=>{
 const g=newGame([0,1],{map:"hospital",questEnabled:false,ghostSlot:8}),h=g.hospital,p=g.players[0],q=escapePlans[0].prep[0];
 completeCaseFixture(h);g.installed=2;
 put(p,q);put(g.ghost,q);
 assert.equal(hospitalInteract(g,g.ghost,q,true),false);
 for(const [k,v] of [["downed",{remaining:12}],["hidden",1],["transit",{kind:"stairs"}],["eliminated",true]]){
   p[k]=v;assert.equal(hospitalInteract(g,p,q,true),false);delete p[k];
 }
 assert.ok(hospitalInteract(g,p,q,true));
 assert.equal(hospitalInteract(g,p,q,true),false);
 assert.equal(h.routeProgress[0],1);
 assert.equal(hospitalInteract(g,p,escapePlans[0].exit,true),false);
});

test("the final authored interaction clears stale route choices and opens all four at once",()=>{
 const g=newGame([0],{map:"hospital",questEnabled:false,ghostSlot:8}),h=g.hospital,p=g.players[0];
 completeCaseFixture(h);h.log.pop();h.chapter=9;g.installed=2;
 h.routeProgress={0:2,1:2,2:2,3:2};h.routeReadyAt={0:0,1:0,2:0,3:0};h.routes=[0,1,2,3];
 assert.deepEqual(escapeTasks(h),[]);
 put(p,chapters[9][0]);const a=actionAt(g,p);assert.equal(a.kind,"task");
 assert.equal(hospitalInteract(g,p,{...a,chapter:8},true),false);
 assert.ok(hospitalInteract(g,p,a,true));
 assert.equal(g.result,"");assert.ok(hospitalCaseComplete(h));
 assert.deepEqual(h.routeProgress,{});assert.deepEqual(h.routeReadyAt,{});assert.deepEqual(h.routes,[]);
 assert.equal(escapeTasks(h).length,4);assert.ok(escapeTasks(h).every(q=>q.phase===0));
});
test("actual host rescue permits a revived survivor to finish an already opened exit, not a downed survivor",async()=>{
 const {beginDown}=await import("../src/rescue.js");
 const g=newGame([0,1],{map:"hospital",questEnabled:false,ghostSlot:8,rescuePilot:true}),h=g.hospital,a=g.players[0],b=g.players[1],route=escapePlans[3];
 completeCaseFixture(h);g.installed=2;
 for(const q of route.prep){put(a,q);step(g,{0:{...input}},.025);}
 put(a,route.exit);step(g,{0:{...input}},.025);
 assert.equal(exitOpeningState(g,3).owner,0);
 for(let i=0;i<Math.ceil(EXIT_OPEN_SECONDS/.025)+1;i++)step(g,{0:{...input,use:false}},.025);
 assert(exitIsOpen(g,3));
 put(b,route.exit);b.x+=.5;a.lives=1;
 // Isolate real host rescue transition at an exit from unrelated combat.
 beginDown(g,a,{x:a.x,z:a.z,floor:a.floor,gx:a.x,gz:a.z});
 step(g,{0:{...input}},.025);assert.equal(g.result,"");
 step(g,{1:{...input}},.025);
 assert.equal(b.rescuing,"0");
 for(let i=0;i<205;i++)step(g,{1:{...input,use:false}},.025);
 assert.equal(a.downed,null);assert.equal(g.rescueStats.saved,1);
 assert.equal(g.result,"");
 step(g,{0:{...input}},.025);
 assert.equal(g.result,"");assert.deepEqual(h.escapedSlots,[0]);assert.equal(h.escape,route.name);
 step(g,{1:{...input}},.025);
 assert.equal(g.result,"won");assert.deepEqual(h.escapedSlots,[0,1]);
});
test("story ends at a neutral control station, without active helicopter prep or evacuation",()=>{
 const story=chapters.flat();
 assert.equal(story.length,22);
 assert.ok(story.every(q=>q.kind!=="escape"&&q.kind!=="unlock"&&q.kind!=="leaveSite"));
 assert.ok(story.every(q=>! /เฮลิคอปเตอร์|จุดพลุ|ลาน ฮ\./.test(q.title+" "+q.line)));
 for(const route of escapePlans)assert.notDeepEqual(story.at(-1),route.exit);
 assert.equal(story.at(-1).name,"ห้องควบคุม");
});

test("malformed stale case snapshot cannot project an early successful ending",()=>{
 const g=newGame([0],{map:"hospital",questEnabled:false});g.hospital.escape="ประตูหน้า";
 assert.match(ending(g)[0],/ยังไม่สิ้นสุด/);
 completeCaseFixture(g.hospital);
 assert.match(ending(g)[0],/หนีออกทางประตูหน้า/);
 g.hospital.escape="เฮลิคอปเตอร์";assert.match(ending(g)[0],/เวรสุดท้ายสิ้นสุดลง/);
});
