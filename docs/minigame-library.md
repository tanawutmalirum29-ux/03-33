# คลังมินิเกมกลางสำหรับแผนที่ใหม่

แยก "กลไก" ออกจาก "ชื่อภารกิจ / สถานที่ / เนื้อเรื่อง / เงื่อนไขปลดล็อก / รางวัล" แล้ว แผนที่เดิมทั้งสองยังใช้กติกาเดิม ไม่ต้องคัดลอกเอนจินเมื่อต้องเพิ่มแผนที่ใหม่

## ใช้คลังกลาง

`src/minigames/registry.js` เป็นจุดเข้าถึงหลัก:

| รูปแบบ | ID กลไกที่รองรับ |
| --- | --- |
| Checkpoint (เลือกคำตอบหรืออุปกรณ์จริง + เวลาทำงานสะสม) | fuse, wires, bell, cctv, documents, safe, generator, radio, valve, computer, move, mechanism, flare, pickup |
| Staged board (แก้กลไกจริงทีละช่วง) | vent, match, circuit, register, frames, pairs, echo, keypad, combination, pins, splice, tune, timing, balance |

ทั้งสองใช้กลไกท่อและหน้าปัดร่วมกันผ่าน `pipe-grid.js` และ `quest-dial.js` ไม่ได้มีเอนจินซ้ำตามแผนที่ โดย `checkpoint.device` ใช้ state machine อุปกรณ์จริงกับกฎโฮสต์ (ต่อสาย/หมุน/ตรวจข้อมูล ฯลฯ) ส่วน `staged` ใช้การสร้างบอร์ด, view, อินพุตที่ถูกต้อง, นับจังหวะและ commit ของ phase จริง

## A. Checkpoint station: เพิ่มจุดใหม่โดยไม่ผูกโรงพยาบาล

กำหนดข้อมูลที่ฝั่งแผนที่/โฮสต์:

```js
const station = {
  id: "observatory:receiver",
  type: "radio",
  title: "ปรับเครื่องรับสัญญาณหอดูดาว",
  minigameProfile: "device",  // "choice" ใช้การเลือก/กดค้างแบบเดิม
  seconds: 24,
  floor: 1, x: 7, z: -4, reach: 1.65,
  minigameCopy: {
    "ส่งข้อมูลผ่านช่องที่ถูกต้อง": "ส่งผลตรวจไปยังกล่องบันทึก",
    "ช่องส่ง: ": "ช่องเครื่องรับ: "
  }
};
```

ใช้ `questAttempt(game, player, station, request)` กับ `questView` และ `tickQuestWork` ตามปกติ โฮสต์ยังเป็นผู้ตรวจเจ้าของ, nonce, การอยู่ในระยะ, การมองเห็น, สถานะคนเล่น และเวลา pulse/checkpoint ก่อนนับความสำเร็จ การเปลี่ยน `title` หรือ `minigameCopy` เปลี่ยนเพียงข้อความ ไม่เปลี่ยนรหัสคำตอบและกลไก แผนที่เป็นผู้ตรวจ prerequisites ก่อนเรียก และจ่าย reward เมื่อฟังก์ชันคืนค่าจบจริงเท่านั้น

`minigameRegistry.checkpoint.create(station)` / `plannedSteps(station)` สร้าง recipe/จำนวนขั้นตามข้อมูลดังกล่าวสำหรับเครื่องมือผู้พัฒนา; ห้ามส่ง recipe หรือเฉลยส่วนตัวให้ Guest

## B. Staged board: เพิ่มกลไกเป็นชุดได้

```js
import {minigameRegistry} from "../src/minigames/registry.js";

const station = {
  id: "factory:coolant",
  type: "match",
  title: "ต่อชุดระบายความร้อน",
  plan: ["match", "pins"],
  phaseLabels: ["จับคู่ชิ้นส่วน", "ยึดแกน"],
  matchOptions: ["A · ท่อหลัก", "B · ท่อสำรอง", "C · ตัวกรอง", "D · ข้อต่อ"]
};
const engine = minigameRegistry.staged;
const board = engine.create(station); // เก็บใน private host store
const context = {siteLabel: "โรงงาน · ห้องเครื่อง"};
const view = engine.view(station, context, board, sessionId);
engine.advance(board, dt);
// หลัง outer host adapter ตรวจ session, step/revision, player ownership,
// range และสถานะแล้วเท่านั้น:
const finished = engine.apply(station, context, board, button, gesture, slot);
```

`engine.plan` คืนสำเนา phase; `engine.apply` ตรวจปุ่ม/gesture, แก้ state และ commit phase เมื่อสำเร็จจริง, คืน true เฉพาะ phase สุดท้าย ไม่จำเป็นต้องเขียนตรรกะใหม่ในทุกแมพ หากต้องการกำหนดเนื้อหาเฉพาะ:
- `phaseLabels`, `title` และ `siteLabel` เปลี่ยนข้อความใน UI
- `frameStreams` / `audioStreams`: ลำดับคำบรรยายภาพหรือเสียงจริงต่อ phase ตามเวลาของแผนที่; `frameLabels`, `audioLabels` ชื่อแหล่งหลักฐาน
- `ledgerSources`, `evacuationRecords`: บัญชีต้นฉบับ/บัญชีเปรียบเทียบในรูป `[[เลขรายการ, ชื่อ], ...]` ต่อ phase; `registerTitles` หัวตาราง
- `pairIcons`, `matchOptions`, `matchStyle`, `variant`, `ventLabels`, `copy`: ปรับชิ้นส่วนและการแสดงผล; กลไกและการตรวจคำตอบยังใช้ส่วนกลาง
- `context.keypadCode` เป็นรหัสลับจากโฮสต์ (1–6 หลัก), `keypadHint` / `keypadRooms` เป็นเบาะแสที่ให้แสดงได้; ห้ามรับรหัสลับจาก Guest
- `context.zoneNames`, `powerMask`, `spares`, `suggestedZone` มาจากสถานะระบบไฟของแผนที่; `echoSite` ชื่อจุดสัญญาณ

UI บอร์ดใช้ view ที่สร้างจาก registry ได้โดยตรง: ตัวควบคุม `workPanel` ใน `dorm-ui.js` รับชื่อ/สถานที่จาก view หรือ presentation adapter และใช้รูปอุปกรณ์โดยไม่ผูกภาพ/หลักฐานของหอพักสำหรับสถานีใหม่

## สิ่งที่ยังอยู่ใน map adapter

- `hospital.js`: สถานีโรงพยาบาลเลือก profile device และข้อความอิงผู้ป่วย/แผนก; ปลดล็อก, คดี, item, ทางหนีและ completion callback เดิม
- `dorm-puzzle-content.js`: ชื่อห้องและหลักฐานของหอพัก, ทะเบียน, ลำดับเทป/ภาพ, คีย์ตู้, วงจร; `dorm-play.js` คุม Host Authority และรางวัลเดิม
- `dorm-puzzles.js`: adapter เรียก registry; Task Link credit และสิทธิ์ฝึกยังผ่านเงื่อนไขเดิม
- `quest-work.js`: session, nonce, pulse/time, checkpoint ownership และ Task Link เป็น host-only ทั้งหมด
- `hospital-quest-control.js` และ `dorm-vent.js` ยัง export ชื่อเดิมเพื่อไม่ทำให้ระบบเก่าที่ import ไฟล์นั้นเสียหาย

ไม่มีการเปลี่ยนเวลาเกม จำนวนภารกิจ เงื่อนไขทางหนี ความยาก หรือคำตอบของสองแผนที่เดิม การเปลี่ยนกลไกใน library กระทบทุกแผนที่ที่เลือก mechanic ID นั้น จึงต้องทดสอบ regression ทั้งสองแมพเสมอ

## การตรวจสอบ

- `node --test test/minigame-registry.test.js` — สร้างตัวอย่างสถานีแผนที่สมมติ, ตรวจโฮสต์และอินพุต, ทดสอบคำอธิบายใหม่ไม่เปลี่ยนคำตอบ
- `node scripts/check-minigame-parity.mjs` — เปรียบเทียบ digest จากก่อนแยกคลังกลาง: ใช้ seed เดียวกันกับทุก phase ของหอพักและทุกสถานีโรงพยาบาล ตรวจบอร์ด สูตรคำตอบ controls และ public views โดยไม่ต้องมี commit เดิมบนเครื่อง; ใช้ `QA_BASE=<commit>` เพื่อเทียบกับ Git commit โดยตรงหากมี revision นั้น
