import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {hospitalRouteStatus,hospitalRouteNotice,hospitalActiveExit} from "../src/hospital-guide.js";
import {ESCAPE_WAIT_SECONDS} from "../src/hospital.js";
import {completeCaseFixture} from "./hospital-case-fixture.js";
import {readFileSync} from "node:fs";
test("hospital journal reflects all gated exits, actual prerequisites, countdown and ready state",()=>{
 const game=newGame([0],{map:"hospital",questEnabled:false}),h=game.hospital;
 const start=hospitalRouteStatus(h);assert.equal(start.length,4);assert.ok(start.every(r=>r.phase==="locked"&&r.progress===0&&r.total===2));
 completeCaseFixture(h);const unlocked=hospitalRouteStatus(h);assert.ok(unlocked.every(r=>r.phase==="prepare"));assert.match(hospitalRouteNotice(start,unlocked),/เปิดทางหนีทั้ง 4/);
 h.routeProgress[1]=1;let next=hospitalRouteStatus(h);
 assert.ok(hospitalRouteNotice(unlocked,next).includes("1/2"));
 h.routeProgress[1]=2;let open=hospitalRouteStatus(h);
 assert.equal(open[1].phase,"open");assert.ok(hospitalRouteNotice(next,open).includes("เตรียมครบ"));
 h.liftClock=27;h.routeReadyAt[1]=27+ESCAPE_WAIT_SECONDS;
 let waiting=hospitalRouteStatus(h);assert.equal(waiting[1].wait,15);assert.equal(hospitalActiveExit(h).route,1);
 assert.ok(hospitalRouteNotice(open,waiting).includes("15 วิ"));
 h.liftClock=41.2;assert.equal(hospitalRouteStatus(h)[1].wait,1);
 h.liftClock=42;const ready=hospitalRouteStatus(h);
 assert.equal(ready[1].phase,"ready");assert.ok(hospitalRouteNotice(waiting,ready).includes("พร้อมหนี"));
 assert.equal(hospitalRouteNotice(ready,ready),"");assert.equal(hospitalActiveExit(h).route,1);
});
test("hospital guide describes gated alternatives, 4 preparations, minimum play and each countdown while retaining dorm duration",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
 const hospital=html.split('id="hospitalInstructions"')[1].split('id="dormInstructions"')[0];
 assert.match(hospital,/ล็อกจนกว่าคดี 22–64 งาน/);assert.match(hospital,/4 จุด/);assert.match(hospital,/15 วิ/);assert.match(hospital,/12 วิ/);assert.match(hospital,/13:17/);assert.match(hospital,/เริ่มล่า 5 วิ/);
 assert.match(hospital,/ปลดพร้อมกัน/);assert.doesNotMatch(hospital,/เลือกได้ตั้งแต่เริ่ม/);
 const dorm=html.split('id="dormInstructions"')[1].split("</section>")[0];assert.match(dorm,/หอพักต้องห้าม · 18:33/);assert.doesNotMatch(dorm,/โหมดสั้น|12:33|6:17/);
 const live=newGame([0],{map:"dorm",dormV2:true});assert.equal(live.seconds,1113);assert(live.dorm);
});

test("quest-mode journal has four preparations and distinguishes route countdown from minimum-play lock",()=>{
 const g=newGame([0,1],{map:"hospital",questEnabled:true}),h=g.hospital;
 assert(hospitalRouteStatus(h).every(r=>r.total===4&&r.phase==="locked"));
 completeCaseFixture(h);h.routeProgress[3]=4;h.liftClock=600;h.elapsedPlay=600;h.routeReadyAt[3]=612;
 assert.equal(hospitalRouteStatus(h)[3].phase,"waiting");
 h.liftClock=612;h.elapsedPlay=612;assert.equal(hospitalRouteStatus(h)[3].phase,"timeLock");
 h.liftClock=797;h.elapsedPlay=797;assert.equal(hospitalRouteStatus(h)[3].phase,"ready");
});
