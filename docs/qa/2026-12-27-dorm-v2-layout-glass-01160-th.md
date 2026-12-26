# 0.11.60 — ตรวจและแก้ผังหอพัก V2, หน้าต่างและห้องน้ำ

ฐาน production 0.11.59 commit 278fcaa8d70dea3c18852e983dc186059cba330b.

แก้เฉพาะหอพัก V2 (โหมดเต็ม 18:33) ตามรายงานของเจ้าของเกม ไม่เปลี่ยนเวลาหรือจำนวนภารกิจ, short dorm 12:33 หรือ Hospital Draft.

## ต้นเหตุและการแก้
- 4 ช่องเปิดระหว่างห้องบริการชั้น 1 เดิมเป็นช่องทะลุผ่านห้องช่าง/รปภ./สำนักงาน และห้องน้ำ/ครัว/อาหารที่ผู้เล่นสับสน. ปิดด้วยผนังจริงทั้งภาพและ collision, แต่ละห้องมีทางเข้าเฉพาะจาก corridor.
- 8 ห้องบริการปลายทางชั้น2–3 จากความลึก4m เป็น2.4m แยกทางเดินกลับ1.6m ออกจากห้อง (จุดงานเดิมถูกเก็บ). ไม่บังคับให้เดินผ่านห้องน้ำ/ห้องพัก. 304–305 รักษาช่องผนังพัง1.3m ที่ตั้งใจไว้ พร้อมกรอบอิฐแตก/ป้ายชัดเจน; ห้อง312 ยังคงล็อก.
- 24 ผนังห้องพักด้าน x±15.5 หันเข้าทางเดินปิดภายใน ไม่ใช่ facade ที่ x±23. 23 ช่องหน้าต่างกลายเป็นผนังทึบ; 312 เป็นผนังทึบมีไม้กระดานเตือน. ภาพก่อนหน้าผิดเพราะใช้ legacy synthetic rainy window shader ทั้งที่อยู่ข้างใน.
- เฉพาะ facade จริงใช้ transparent pane batched material ให้เห็น actual exterior ผ่านกรอบและเหล็กดัด; collision ยังคงเป็นผนังกั้น. กระจกห้องน้ำ/โต๊ะเครื่องแป้ง/รถ/ป้อมแยกเป็น static glass/mirror ที่ไม่วาดทับฟ้า. หอพัก V2 ปิด synthetic storm และ rain audio เท่านั้น, เพลง/เสียงลม/การกระทำ และ weather legacy short/menu ไม่เปลี่ยน.
- ห้องน้ำในห้องพัก 24 ห้อง: ย้ายบานประตูเปิดไปชิดวงกบด้านไกล ไม่บังช่องยืน/อ่าง/โถ/ฝักบัว, ตั้งกรอบตามช่องเปิดจริง, ลบโค้ดสร้างวงกบเก่าซ้ำที่ลอยในห้อง. F1 สร้างคูหา WC 2 จุดและอ่าง, F2 ห้องน้ำรวมจัดส่วนโถแยกพร้อมทางเข้าชัด. เปลี่ยนโต๊ะงานจาก generic desk เป็น cabinet/valve manifold เฉพาะสองห้องน้ำ โดยรักษาขนาด station, drawer และ anchor. ย้าย soot boxes ของห้องไหม้จากพื้นเปียกเป็นคราบ alpha เบาในพื้นที่แห้ง.
- 21 service doorway frames มี jamb/lintel/ป้ายตรง metadata portal โดยไม่บีบช่องเดิน. ไม่แก้ attack/flashlight/score outcome หรือ net payload.

## ตรวจรับ
- Layout/physics/route targeted **32/32**: เดินจริงครบ46 ห้องและ24 en-suites, ทดสอบพื้นที่เข้าถึงโถ อ่าง ฝักบัว, 50 stations, 18 stair transitions, host story ปลายทางทั้งสาม, ปิด partition จริงและ 304–305 เท่านั้นเป็น breach. จำนวน 46/24 rooms, 24 doors, 50 stations, 43 hides, 84 drawers, 12 CCTV ไม่เปลี่ยน.
- Combined targeted **54/54**: layout, route safety, 50m hunter LOS (เปลี่ยน fixture เป็น north corridor ใหม่32m และยืนยันตำแหน่งทางผ่านห้องเดิมถูกบัง), audio dry lifecycle, classic legacy weather, mirror/window materials [log](01160-evidence/targeted.txt).
- Actual before/after plan from coordinates [ผัง](01160-evidence/plan.png). Actual combined WebGL positioned views: 22 matched room/bath/service screenshots, clear camera positions, no errors [log](01160-evidence/room-layout-browser.txt) · [ห้อง](01160-evidence/rooms-comparison.webp) · [ห้องน้ำ](01160-evidence/ensuite-comparison.webp) · [บริการ](01160-evidence/service-comparison.webp).
- Final corrected render cases: 12/12 portal/glass, 3/3 cabinet/soot, 0 page/console errors. [กระจกก่อน-หลัง](01160-evidence/glass-before-after.webp) · [log](01160-evidence/glass-browser.txt) · [ห้องน้ำ final](01160-evidence/bath-final.webp) · [log](01160-evidence/bath-browser.txt). บันทึกเป็น actual renderer fixture ไม่ใช่ผล FPS มือถือจริงหรือการแข่งขัน WAN.
- Final release npm test **620/620** ผ่าน 0 fail/skipped [raw](01160-evidence/tests.txt); Production Build และ Worker dry-run ผ่าน. 01159 score/range/short dorm regressions ไม่เสีย.
