import test from "node:test";
import assert from "node:assert/strict";
import {newGame} from "../src/game.js";
import {hospitalRouteStatus,hospitalRouteNotice,hospitalActiveExit} from "../src/hospital-guide.js";
import {ESCAPE_WAIT_SECONDS} from "../src/hospital.js";
import {readFileSync} from "node:fs";
test("hospital journal reflects all early exits, actual prerequisites, countdown and ready state",()=>{
 const game=newGame([0],{map:"hospital"}),h=game.hospital;
 const start=hospitalRouteStatus(h);assert.equal(start.length,3);assert.ok(start.every(r=>r.phase==="prepare"&&r.progress===0&&r.total===2));
 h.routeProgress[1]=1;let next=hospitalRouteStatus(h);
 assert.ok(hospitalRouteNotice(start,next).includes("1/2"));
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
test("hospital guide describes early alternatives, 2 preparations and each countdown without changing dorm instructions",()=>{
 const html=readFileSync(new URL("../public/index.html",import.meta.url),"utf8");
 const hospital=html.split('id="hospitalInstructions"')[1].split('id="dormInstructions"')[0];
 assert.match(hospital,/เลือกได้ตั้งแต่เริ่ม/);assert.match(hospital,/2 จุด/);assert.match(hospital,/15 วิ/);assert.match(hospital,/12 วิ/);
 assert.match(hospital,/หรือเริ่มเตรียมทางหนีภาคพื้นดิน/);assert.doesNotMatch(hospital,/หลังรวมหลักฐานครบ เลือก/);
 assert.match(html.split('id="dormInstructions"')[1],/12 นาที 33 วินาที/);
});
