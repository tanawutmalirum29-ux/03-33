# 03:33 โรงพยาบาลร้าง — Final Polish / Final QA (PR #85)

**สถานะ: Draft, Final QA ซอร์สตรึงและ replay 562/562 เสร็จ; ไม่ Merge / Deploy**
Commit ซอร์ส Final Polish ใน Draft: `ffc935117ac1d208e6b175ec6eacfb7243b216a1`; เอกสาร/ผล QA ที่ตามมาไม่เปลี่ยน src. ฐาน PR #85 commit `24bc9551467d82fa21e20d75763df012843f9ed2` (tree `444324297369214fed989fed443f9e06ef6a17d2`). ซอร์สตรึงเพื่อทดสอบ tree `f9b7f92421cb6d2cd4d2ef7676c0ea5478febfba`, SHA256 manifest `a6f0dcbfcd06d7b211e470c95f41571c6c7a9cd80905e2c75baa46f5a4243a7f` (ตรวจ hash ตามไฟล์ [source-manifest](final-polish-data/source-manifest.sha256); แก้เอกสาร/คำอธิบาย UI หลังตรึงโดยไม่เปลี่ยนกฎ).

**เจ้าของเกมยืนยัน 27 ธ.ค. 2569 00:03 น. พอใจเวลาและสัดส่วนเวลาว่าง**; คง 26:33, ชนะขั้นต่ำ 13:17, จำนวนงาน 22–64, DAG ข้ามบท, 14 minigames, 4 routes, 134 ห้อง, ผีเริ่มไล่หลัง 5 วิ, รับช่วงและ checkpoint, ไม่ลดเป้า idle เพิ่ม ไม่เพิ่มเวลา/งานเพื่อทำให้สถิติสวยขึ้น ไม่แก้พลัง/ระยะ/ความเร็วตัวละครหรือหอพักโดยพลการ

## สิ่งที่แก้ไขตามหลักฐานจริง

| ปัญหา/รายละเอียด | การแก้เฉพาะจุด |
|---|---|
| ฟิวส์ตกพื้นและ team offer/accept ทำให้ถือสองตัวทั้งที่กติกาคือหนึ่งตัว | ใช้กติกา inventory host เดียวกันทั้งเก็บจากพื้นและส่งต่อ รวมทั้งการตรวจซ้ำตอนรับของและการจองหมดอายุ, ข้อความไทยชัดเจน; ผู้ถือหนึ่งตัวต้องติดตั้งก่อน ไม่เปลี่ยนระยะเวลาเควสหรือจำนวนงาน |
| Guest ไม่ส่งอีก แต่ host ยังใช้ forward ล่าสุดจนถึง timeout เดิม 8s | เฉพาะ hospital ใช้ receipt time host 500ms; ลบ input เก่าและขอบคำสั่งค้างก่อน merge แพ็กเก็ตใหม่, ไม่แก้สเตตัสไฟฉายจริงหรือ input cadence; fresh packet กลับเดินได้; host และ dorm ไม่โดนเปลี่ยน |
| เริ่มรอบซ้ำ สลับโมเดลผีเงาไฟดับกับหุ่นพยาบาลแล้ว clone material ไม่ถูก dispose | คืนเฉพาะ per-model owned material clone ของ Vision ก่อน release. ทดสอบ 18 รอบ program references เดิม 15→24 (เพิ่มทุก Blackout), ใหม่ 15/16 คงที่; ตัวเลข draws/triangles เดิมตรงกัน |
| ภาพปลายทางขึ้นเฮลิคอปเตอร์และพลุยังไม่สมบูรณ์ | ไฟนำร่อนตาม checkpoint, รูปร่าง/ตำแหน่งพลุและ smoke จาก host flare readyAt, จุดเรืองแสง+แสงสะท้อน roof shader แบบมีขอบเขต (ไม่มี dynamic shadow pass), ใบพัด/บินเข้า/ลงจอด/ประตูตาม clock เดิม, cinematics 6 วินาทีหลังชัยชนะโฮสต์ (ไม่มีเพิ่มเวลาของแมตช์/ภูมิคุ้มกัน; คนชนะเดินจากตำแหน่งจริงจุดรับบน pad ไปขึ้นเครื่อง ปิดประตู ออกบิน). ไม่เปลี่ยนเงื่อนไขผ่านเวลา/ระยะจุดรับ อนิเมชันขึ้นบันไดตัวเครื่องแก้เท้าทะลุด้วย IK เฉพาะโรงพยาบาล. |
| เสียง map/flight ขาดรายละเอียดและเอฟเฟกต์ค้างข้ามจบรอบ/ขณะเข้า modal | map-local flare ignition, radio response, landing lights, helicopter approach/seat/door/departure cadence, lift, cart, supply, heal. Rotor ตรงตำแหน่งแอร์คราฟต์จริงใน render; ลดเสียงด้วยระยะ/LOS/slab เช่นเดิม. ยกเลิก transients เมื่อเปลี่ยนสถานะ/จบรอบโดยไม่ยุ่งเพลงหรือเสียงหอพัก; ไม่ส่งพิกัดเสียงใหม่เข้าระบบ AI. |

## ผลตรวจสอบซอร์สที่ตรึงแล้ว
- Unit + integration `npm test -- --test-concurrency=3` **646/646** ผ่าน 0 fail/skipped. ตรวจ guide หลังแก้ข้อความและหอพัก 5/5. Production Build + Worker dry-run ผ่าน; ไม่มีการ deploy. [log](final-polish-data/unit-integration.log) · [build](final-polish-data/build.log) · [dry-run](final-polish-data/worker-dry-run.log)
- หอพัก deterministic native 18 รอบเดิม ผลจบ/เวลาจับ/จุดเกิดเทียบ main เหมือนทุกบรรทัด [ดิบ](final-polish-data/dorm18.jsonl); ไม่ปรับสมดุลหอพัก.
- 134 ห้อง: geometry 36/36 baseline tests, 145 shelter entry/hidden/exit จริง, 24 vents/ramp transitions และ 16 ghost vent denials ผ่าน, 144 route variants 4752 supply, 576 exit-lock เดิม. Diagnostic exact final WebGL **268/268 ภาพ (สองมุมต่อห้อง)** และ 2 curtain states, 0 errors. ภาพชุดแรกถูกแทนที่ทั้งหมดหลังพบ test fixture HTML ไม่ระบุ UTF-8 ทำให้ regex ชื่อห้องไทยถูก decode ผิดและเลือก furniture generic เฉพาะภาพทดสอบเก่า; Production HTML ระบุ UTF-8 อยู่แล้ว. ถ่ายซ้ำจากซอร์สที่ตรึงและยืนยันห้องน้ำ/ซักรีดเฉพาะแผนกจริง [raw](final-polish-data/room-render-utf8.log). ผล collision/ตำแหน่งเดิมยังใช้ได้. [B1](final-polish-evidence/base-room-B1-inside-sheet.webp) · [F1](final-polish-evidence/base-room-F1-inside-sheet.webp) · [F2](final-polish-evidence/base-room-F2-inside-sheet.webp) · [RF](final-polish-evidence/base-room-RF-inside-sheet.webp). ไม่มีการรื้อผัง/collision. ป้าย enclosed rooms 133/133 + โถงเปิด F1-009 มีป้ายแผนกใหญ่และรหัส HUD; ไม่ได้บังคับวัตถุรหัสเพิ่มบนโถงเปิด. ข้อจำกัด: ม่านเปิดยังเป็นจุดซ่อนตามกติกาเดิม; การปิดอัตโนมัติจะชน 228 จุดเข้าและเปลี่ยน LOS, จึงไม่แก้เพื่อไม่ทำลายกติกาที่พอใจ (19 ม่าน/3,877 แนวเข้า open, 247 เส้นทางเข้าไม่ผ่านหากปิดก่อนเข้า).
- มินิเกมจริง 14/14 ทั้ง mobile Chromium 568×320 touch และ desktop 1280×720 keyboard/mouse, 80 checkpoints ต่อขนาด รวม 160, 9 device modes, 0 errors. Actual host test 47/47 ทั้ง correct/wrong ทุกประเภท, stale nonce, cancel, attack, inventory, owner, transfer, snapshot codec/privacy. [browser](final-polish-data/minigame-browser.json) · [host](final-polish-data/minigame-host-tests.log); fixture ใช้ UI และ engine จริงบนตำแหน่งสถานีทดสอบ ไม่ใช่ physical mobile หรือ WAN.
- ภาพ final exact renderer 63: 18 motion fixture stages × 2 มุม (ครอบคลุม 17 ประเภท), trolley commit จริง, steel gate, flare+landing, terminal host winner 12 frames, 5 primary ghost projected winner frames; console/runtime 0. [FPP-I](final-polish-evidence/quests-first-1.webp) · [FPP-II](final-polish-evidence/quests-first-2.webp) · [TPP-I](final-polish-evidence/quests-third-1.webp) · [TPP-II](final-polish-evidence/quests-third-2.webp) · [ทางหนีภาคพื้นดิน](final-polish-evidence/steel-trolley.webp) · [พลุ/ลงจอด](final-polish-evidence/arrival.webp) · [ขึ้นเครื่อง/บินออก](final-polish-evidence/boarding.webp) · [มุมผู้เล่นผี](final-polish-evidence/projected-guest.webp). ปลายพลุบุคคล1 อาจอยู่นอกเฟรมเมื่อจงใจก้มมอง; เจนภาพไม่ได้ใช้แทนภาพเกม. คัตซีนขึ้นเครื่องคือการแสดงผลหลัง host ชนะตามกติกาเดิม ไม่ใช่การเดินเข้าห้องโดยสารใน gameplay แยกต่างหาก.
- Authority: 190/190 targeted ผ่านก่อนเพิ่ม main timeout tests; 4 selected full-engine routes ด้วย active hunters/normal input ชนะ 4/4 และ durations เหมือน Round5; simultaneous winners, attack, last-heart death, lift/hiding disconnection, unique item recovery, stale input, wardrobe, guest/partner. [4 route raw](final-polish-data/real-route-4.jsonl) · [targeted](final-polish-data/authority-tests.log). Permanent channel-close ไม่มี in-round rejoin (กติกาเดิม), แต่ host สั่ง remove/recover item และช่วยกันรับช่วงได้; transient gap หยุด input เก่า ไม่ลบสถานะก่อนครบ disconnect grace.
- Audio exact final WebAudio Chromium: 33/33 positional cue types RMS >0, actual open/closed/slab gain 0.7634/0.3283/0.1606, measured RMS 0.01497/0.00742/0.00254; stop ongoing rotor RMS 0.01941→0, 0 errors. [raw](final-polish-data/audio-browser.json) · [27/27 audio/position/lifecycle](final-polish-data/audio-tests.log). เสียงเดิน/วิ่งมนุษย์, ghostStep และทิศเสียงเดิน/วิ่งของผีวัดใน WebAudio เพิ่ม 5/5 มีสัญญาณจริง; [log](final-polish-data/footsteps-browser.json). ชุดนี้วัด synthesized effect และทิศทาง/attenuation ไม่ได้วัดไมโครโฟนจริง; เพลงเดิมไม่เปลี่ยน.
- Main app actual Chromium + local Worker (host lobby) 6 ขนาด 320×568, 390×844, 760×428, 768×1024, 1024×768, 1280×720; 42 checks/ขนาดรวม 252, 0 runtime/console errors, 0 blocked buttons หรือ horizontal overflow. ทดสอบเลือกแมพสร้างห้อง/บอทผีสองตัว, HUD, เปิดสมุด/สี่ชั้น, กลับเกม. [log](final-polish-data/ui-layout-six.jsonl). ทดสอบเพิ่ม UI projection fixture ที่มีสถานะ host ล้ม/หมดเวลา/ชนะจาก terminal valid/เปิดลิฟต์ (engine ได้ผลจาก downstream fixture, renderer stub ไม่ใช่เล่นเต็มรอบ): 13 checks ×6; ปุ่มทั้งหมดสัมผัสได้และไม่มีล้น/console error. Checker แจ้ง #objective ว่า hit=false เพราะ HUD label ตั้ง pointer-events:none ตามแบบ แต่ label เห็นและอยู่ในกรอบทั้ง6; ไม่ใช่ปุ่มที่บัง. [raw](final-polish-data/ui-result-down-lift-fixture.jsonl).
- การจำลอง game engine **562/562 รอบ same source ผ่านการตรวจซ้ำเสร็จ** (512 หลัก + 24 attrition + 24 stress + 2 paired) จากซอร์ส Final Polish. รายละเอียดด้านล่าง ผลรุ่นนี้แยกจาก Round5.

## Full-round online QA (local RTC surrogate)

รันจาก newGame 1593 วินาที จน host จบจริงตามการเล่น ไม่ตั้งชัยชนะ/วาร์ป/เงื่อนไขภารกิจโดยตรง. 900Kbps shaped link, real local Durable Object signaling, modeled ordered RTC channel fault injection, 20Hz input. ไมค์/voice indicator lifecycle unit 14/14; ไม่ใช่เสียงสตรีมจริง. Native Chromium ICE 0 candidates, จึงไม่อ้าง native WebRTC WAN.

| สูตร | Base 24bc payload/ผล | Final engine payload/ผล | Final modeled wire | p95 packet delivery |
|---|---|---|---:|---:|
| 8 มนุษย์+2 AI | 553.10Kbps · ชนะ 996.525s | 552.525Kbps · ชนะ 961.45s | 635.984 Kbps | 161.44ms |
| 6 มนุษย์+2 ผู้เล่นผี | 475.686Kbps · ชนะ 882.60s | 479.331Kbps · ชนะ 829.45s | 568.388 Kbps | 141.49ms |

ทั้งคู่คดีครบ64/52 ฟิวส์2 และทางหนี 4 steps แนวหน้าจริง, receive snapshot exact 55,263/55,265 และ 56,985/56,987 (drop/corrupt/ACK retry จงใจ), terminal projected result ตรง host, floor changes 40/30, quest pulses 14,392/10,148. Peak 1s 755.848/707.568 Kbps; payload เฉลี่ยอยู่ในงบ 1 Mbps. Stress 16s base 594.10/556.95 Kbps (ข้อมูลสูง); ไม่เทียบ peak กับช่วง gameplay เฉลี่ยโดยตรง. [8+2](final-polish-data/polish-final-network-full8.log) · [6+2](final-polish-data/polish-final-network-full6.log). Exact final watchdog actual Lobby fixture: guest stop movement หลัง 500ms receive TTL, คงที่ช่วง gap 1025ms, resume เมื่อ fresh packet; stale use/attack ไม่ merge, 7 channels remain connected [log](final-polish-data/watchdog-lobby.log). Exact final disconnect: guest 2 มี fuse จริง ณ154.925s; IDs 21/22/34 หล่นครบ, original roster8 ไม่ลด, 7 connections คงอยู่. [log](final-polish-data/final-disconnect.log).

## ประสิทธิภาพ

Actual Chromium software renderer 8 rounds/157 frames across 4 levels, 0 errors. 8+2 warm fixture draws256–274 เหมือนเดิม, triangles291.6–297.1k. Indoor sampled counts exact pre/post, RF 24→22 draws และ17,924→18,614 triangles (+690 polish). Geometry reachable42.87→42.93 MiB, JS heap GC32.42→32.54 MiB, textures18 คงที่ช่วงรอบ6–8. Full 134-room ×3 traversal baseline all 402 positions/804 draws, texture9 stable, no runtime error. ทดสอบ repeated partner swap ก่อน/หลัง leak fix 18 rounds, clone refs plateau 15/16, per-rig counts identical. Timings CPU/GL software concurrent with simulations, ห้ามสรุปว่าเทียบเท่า FPS มือถือหรือพิสูจน์ไม่มี leak ทั้งหมด. [Full diagnostic report](final-polish-data/performance-report-th.md) · [Exact final-freeze rerun raw](final-polish-data/performance-final-freeze.jsonl).

## ตรวจผัง B1 ตามคำขอเพิ่มเติม (อ่านและตรวจภาพ ไม่เปลี่ยนผัง)

[ผังจากพิกัดจริง](final-polish-evidence/b1-actual-plan.png) · [ตัวอย่างห้องสาธารณูปโภค 9 ภาพ](final-polish-evidence/b1-weak-utility-rooms.jpg) · [ห้องน้ำ 6 ภาพ](final-polish-evidence/b1-bathrooms.jpg) · [กล้อง/ข้อผิดพลาด renderer](final-polish-data/b1-room-render.log). ภาพ WebGL จากซอร์ส final fixture ระบุ UTF-8 ตรง Production ตั้งกล้อง 3 มุมต่อห้อง จุดกล้อง clear 15/15, 0 console/page errors; มุมแรก B1-016 ถ่ายจากกลางห้องเมื่อจุดนอกที่เลือกไม่ clear (ไม่สรุปว่าประตูใช้ไม่ได้).

- B1 มี 16 ห้อง, 112 ช่องจอด, รถจอด 78 คันรวมรถพยาบาลหนึ่ง, บันได/ลิฟต์อย่างละ 4, ทางลาด 2, จุดหลบซ่อน 19, สวิตช์ 16, supply 4. แกนอาคาร 100×80 ม. ทางลาดยื่นด้านข้าง. ภารกิจบังคับ B1 ตั้งแต่ 4 (solo) ถึง 10 (8 มนุษย์); มีจุดเตรียมทางหนีภาคพื้นดินหลังปลดล็อก. โครงสร้างและพื้นที่ไล่ล่าหลักใช้ได้; ไม่มีเหตุผลให้ขยายหรือย้ายภารกิจใน Final Polish.
- B1-004 ชื่อรถกู้ชีพ แต่เป็นห้องม้านั่ง 4 จุด/สถานีตรวจ CCTV; รถพยาบาลจริงอยู่ในลาน (3.25,17.7) ห่างศูนย์กลางห้องราว 29 ม. ข้อเสนอด้านความชัดเจน: ชื่อห้องเตรียมรถกู้ชีพ/พักเวรหน่วยกู้ชีพ หรือจัด service bay ในรอบอนาคต โดยไม่เปลี่ยนตำแหน่งเควส.
- B1-009 มีเครื่องซัก 2 และอบ 2 แต่การจัดพื้นที่ยังคล้ายคลัง; B1-014 ห้องขยะติดเชื้อควรสื่อการแยกขยะและป้ายเตือนให้ชัดกว่าห้องเก็บของ.
- B1-015/016 มีชักโครกจริง อ่าง/กระจก และชั้นเก็บของซ่อนตัวได้ แต่มีโถเดียวต่อห้อง ขาดคูหา/ฉากกั้นและองค์ประกอบที่บอกหน้าที่ชัดเจน. ข้อเสนอคือปรับภายในภายหลังโดยรักษาทางเดิน, shelter, collision และจุดภารกิจ.
- ข้อสังเกตเหล่านี้เป็น quality review ไม่ใช่การยืนยัน Softlock/บั๊ก; ยังไม่ได้เปลี่ยนระดับความยาก ผัง ตำแหน่งวัตถุ หรือจำนวนงาน.

## รายการทดสอบที่ต้องใช้อุปกรณ์จริงก่อนเปิดให้คนทั่วไปเล่น

1. Android, iPhone, iPad อย่างน้อยอย่างละหนึ่งเครื่อง ตามสภาพการใช้งานจริง: cold-load lobby/map, touch ทุกหน้าที่รองรับ, เข้าเกมในทั้ง 4 ชั้น, มินิเกม 14 แบบ, มุม 1/3, ปรับความดังและทิศเสียง เปิด/ปิดไมค์ พักแอปกลับเข้า, เล่นเต็ม 26:33 และเริ่มใหม่ 3 รอบ. บันทึกรุ่น OS/browser, resolution/quality, FPS median/p95 frame time, peak RAM/heap เมื่อเครื่องมือรองรับ, load time, battery และอุณหภูมิเริ่ม/จบ; ระบุเครื่องที่ไม่สามารถวัด metric ใดได้.
2. ออนไลน์จริง 8 endpoints ต่างเครือข่าย (6 มนุษย์+2 ผีผู้เล่น) และ 8 มนุษย์+2 ผี AI. โฮสต์จริงจำกัด upload 1 Mbps, เปิด/ปิดเสียงพูดหลายคน, เล่นจนจบสองทางหนี, ลิฟต์/ซ่อน/ทำเควสพร้อมกัน, เสียสัญญาณระยะสั้นและหลุดถาวร; บันทึก bytes RTC/overhead/voice แยก, ping/packet loss, จังหวะ input ค้างและ state mismatch. ห้ามนำผล local surrogate มาแทน WAN.
3. ตรวจภาพ props/มือที่สถานีจริงในแต่ละชั้นบนเครื่องจริง; เน้นห้อง MRI, CT, OR, ICU, โถง F1, ลานจอด B1 และ RF, ทดสอบซ่อนตัว และการกระจายผู้เล่นหลายจุด. ตรวจความสว่าง/เสียงตามอุปกรณ์ ไม่เปลี่ยนสเตตัสเพียงเพราะผลจำลอง.

ข้อจำกัดการเข้าถึง: รอบนี้ไม่มี Android/iPhone/iPad จริงหรือเครื่องผู้เล่นภายนอก 8 เครื่อง, จึงยังไม่สามารถรับรอง FPS/ความร้อน/แบตเตอรี่หรือ WAN+ไมค์จริงได้. ผลจาก Chromium และ software renderer แยกชัดเจนข้างต้น.


## Final simulation: 562 รอบบน source เดียว

ชุดนี้รันเกม engine จริงด้วย seed เดิมและตัวควบคุมเดิมทั้งหมด; ไม่ใช่สถิติผู้เล่นจริง. เปรียบเทียบกับ Round5 ทุก round ID แบบ field-by-field โดยไม่นับ runtimeMs (เวลาคอมพิวเตอร์คำนวณคนละรอบ). ผล **562/562 เหมือนทุก field** รวม win/loss, elapsed, quest timing, idle, floor, event, attrition, route, caseDone. ไม่มี violation ที่ตรวจพบในชุดจำลอง; ไม่ชนะก่อน 13:17, ไม่ข้ามงานบังคับ และรอบไม่ค้าง 0.
| ชุด | จำนวน | ชนะ/แพ้ | ชนะเร็วสุด | เวลาเฉลี่ยเมื่อชนะ | Idle นิยามเดิม |
|---|---:|---:|---:|---:|---:|
| หลัก | 512 | 325/187 | 13:17.05 | 15:48.72 | 25.63% |
| ผู้รอดชีวิตสุดท้าย | 24 | 9/15 | 14:19.95 | 17:45.53 | 22.53% |
| Stress รวมกลุ่ม | 24 | 9/15 | 15:38.45 | 18:06.24 | 34.55% |
| Paired | 2 | 2/0 | 19:29.25 | 22:35.97 | 17.97% |

- ชุดหลัก 512 รอบ: อัตราชนะ 63.48%, เวลาชนะมัธยฐาน 15:10.50, เวลารอเพราะ gate เฉลี่ยทุกเกม 1.09s (เฉพาะรอบชนะ 1.71s). ประสิทธิผลชนะเร็วที่สุดยัง ≥13:17.
- Native bot 128 รอบ ชนะ 87/128, เวลาเฉลี่ยรอบชนะ 15:00.81, Idle เดิม 12.62%; informed controller 384 รอบ ชนะ 238/384, Idle 29.86%. Idle ของ bot native และ informed มีพฤติกรรมต่างกัน ให้รายงานแยก ไม่ใช้ค่าหนึ่งแทนอีกค่า. เจ้าของเกมยืนยันพอใจค่าเวลาและ idle รุ่นก่อน และผล replay ตรงกันทุก field.
- ผู้รอดชีวิตสุดท้าย 24 รอบ: ช่วงบท4,7,9 ชนะ 1/8, 1/8, 7/8. เส้นทางจบมีอยู่แต่ไม่รับประกันชนะ; ไม่ลดจำนวนงาน 64 เมื่อสมาชิกเสียชีวิต.
- ตารางตามขนาดทีม (ทั้งหมด 64 รอบต่อขนาด รวมตัวควบคุมสองแบบ):
| มนุษย์ | จำนวนเควส | ชนะ/แพ้ | เฉลี่ยเมื่อชนะ | Idle นิยามเดิม |
|---:|---:|---:|---:|---:|
| 1 | 22 | 24/40 | 20:01.97 | 0.00% |
| 2 | 28 | 29/35 | 17:12.28 | 7.42% |
| 3 | 34 | 39/25 | 15:18.39 | 12.44% |
| 4 | 40 | 42/22 | 15:09.97 | 23.40% |
| 5 | 46 | 48/16 | 15:03.05 | 27.58% |
| 6 | 52 | 45/19 | 15:08.51 | 31.48% |
| 7 | 58 | 45/19 | 15:38.71 | 27.57% |
| 8 | 64 | 53/11 | 15:25.33 | 31.40% |

[ผลดิบ + CSV + source manifest + deterministic comparison (ZIP)](final-polish-data/final-replay-evidence.zip) · [ผลสรุป final](final-polish-data/final-replay-summary.json)


## สรุปความพร้อม

งาน Final Polish ที่อยู่ในขอบเขตและตรวจได้อัตโนมัติ/Chromium เสร็จแล้ว ไม่มีการเปลี่ยนเวลา จำนวนงาน สเตตัสตัวละคร หรือผังหอพัก. ระบบเกมผ่าน unit/integration, production build, Worker dry-run และผล replay ยืนยันความสมดุลเดิม. จุด B1 ที่พบเป็นข้อเสนอเก็บงานภาพตามคำขอใหม่ ไม่ถือเป็นบั๊กปิดกั้นการเล่น. ยังมีข้อจำกัดของมือถือจริง/8 เครื่อง WAN และ voice จริงดังระบุ รวมถึงข้อจำกัดของม่านและการเข้ารอบหลัง disconnect ถาวรที่รักษากติกาเดิม. พร้อมให้เจ้าของตรวจรับ Draft; **ไม่อนุมัติหรือดำเนินการ Merge/Deploy เอง**.
