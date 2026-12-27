import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {hospitalRouteStatus,hospitalRouteNotice,hospitalActiveExit} from "../src/hospital-guide.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {readFileSync} from "node:fs";

test("hospital journal reflects independent preparations, saved 50-second work and open state",()=>{
 const game=newGame([0,1],{map:"hospital",questEnabled:false}),h=game.hospital;
 const start=hospitalRouteStatus(game);assert.equal(start.length,4);assert.ok(start.every(r=>r.phase==="locked"&&r.progress===0&&r.total===2));
 completeCaseFixture(h);const unlocked=hospitalRouteStatus(game);assert.ok(unlocked.every(r=>r.phase==="prepare"));
 assert.match(hospitalRouteNotice(start,unlocked),/เลือกเตรียมทางหนีทั้ง 4/);
 h.routeProgress[1]=1;let next=hospitalRouteStatus(game);
 assert.ok(hospitalRouteNotice(unlocked,next).includes("1/2"));
 h.routeProgress[1]=2;const open=hospitalRouteStatus(game);
 assert.equal(open[1].phase,"open");assert.ok(hospitalRouteNotice(next,open).includes("เตรียมครบ"));
 game.players[0].name="ผู้เปิด";
 game.exitOpenings[1]={elapsed:24,open:false,owner:0};
 const working=hospitalRouteStatus(game);assert.equal(working[1].phase,"working");assert.equal(working[1].elapsedSeconds,24);assert.equal(working[1].percent,48);
 assert.match(working[1].state,/ผู้เปิด.*24 \/ 50/);assert.equal(hospitalActiveExit(game).route,1);
 // Advancing work must not produce repeated toast messages.
 game.exitOpenings[1].elapsed=25;
 assert.equal(hospitalRouteNotice(working,hospitalRouteStatus(game)),"");
 game.exitOpenings[1].owner=null;
 const paused=hospitalRouteStatus(game);assert.equal(paused[1].phase,"paused");assert.match(paused[1].state,/ทำต่อได้/);
 game.exitOpenings[1]={elapsed:50,open:true,owner:null};
 const ready=hospitalRouteStatus(game);assert.equal(ready[1].phase,"ready");
 assert.ok(hospitalRouteNotice(paused,ready).includes("พร้อมหนี"));assert.equal(hospitalActiveExit(game).route,1);
 assert.equal(hospitalRouteNotice(ready,ready),"");assert.equal(ready[0].phase,"prepare");
});
test("both help panels explain personal escapes and cumulative 50 seconds without old half-time or short countdown rules",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
 const hospital=html.split('id="hospitalInstructions"')[1].split('id="dormInstructions"')[0];
 assert.match(hospital,/คดีหลัก 22 งาน/);assert.match(hospital,/สะสม 50 วิ/);assert.match(hospital,/ครั้งละหนึ่งคน/);
 assert.match(hospital,/แต่ละคนต้องไปกดหนีด้วยตนเอง/);assert.match(hospital,/เริ่มล่า 5 วิ/);
 assert.doesNotMatch(hospital,/13:17|22–64 งาน|รอ 15 วิ/);
 const dorm=html.split('id="dormInstructions"')[1].split("</section>")[0];assert.match(dorm,/หอพักต้องห้าม · 12:33 ถึง 18:33/);assert.match(dorm,/สะสม 50 วิ/);assert.match(dorm,/แต่ละคนต้องกดหนี/);assert.doesNotMatch(dorm,/09:17|โหมดสั้น|6:17/);
 const live=newGame([0],{map:"dorm",dormV2:true});assert.equal(live.seconds,1113);assert(live.dorm);
 const auto=newGame([0],{map:"dorm",dormV2:true,mapScope:"auto"});assert.equal(auto.seconds,753);
 for(const guide of [hospital,dorm])assert.match(guide,/คูลดาวน์ 5 วิแสดงบนปุ่มเดิม/);assert.doesNotMatch(dorm,/เสียเวลา 18 วิ/);
});
test("quest-mode guide has two preparations and no clock gate even at first second",()=>{
 const g=newGame([0,1],{map:"hospital",questEnabled:true}),h=g.hospital;
 assert(hospitalRouteStatus(g).every(r=>r.total===2&&r.phase==="locked"));
 completeCaseFixture(h);h.routeProgress[3]=2;h.liftClock=1;h.elapsedPlay=1;
 assert.equal(hospitalRouteStatus(g)[3].phase,"open");
 g.exitOpenings[3]={elapsed:50,open:true,owner:null};
 assert.equal(hospitalRouteStatus(g)[3].phase,"ready");assert.equal(hospitalRouteStatus(g)[0].phase,"prepare");
 // The legacy read-only substate view is supported when no owner name
 // accompanies it; numeric zero remains a real owner.
 assert.equal(hospitalRouteStatus(h)[3].phase,"ready");
});
