# Full 8v2 วัดผลซ้ำ Hospital หลังแก้บอทและเส้นทาง

ฐานเดิม [Full 36 เกม](../full-team-auto-jan2/README.md). รัน Hospital 18 เกมใหม่จริง บน PR177 `ce31c8281411e5d5efd392d867fb9b044c1cd060` (3 ระดับประชิด × 2 ฝั่ง × 3 roster blocks52/53/54); ทุกคู่ seed/จุดเกิด/loadout หลัก-ย่อยตรงเดิม, ฝั่งที่ระดับสูงกว่าตามชื่อ. Dorm Full 18 เกมใช้ผลเดิม เพราะการแก้ Dorm ล่าสุด P02 จำกัด Standard 4v1 เท่านั้น, ไม่ได้ทำซ้ำอ้างเป็นเกมใหม่.

## ผล Full ทั้งสองแมพ (W/D/L จากฝ่ายระดับสูง)

|ระดับ|ผีเดิม→ใหม่ (ชนะ)|คนเดิม→ใหม่ (ชนะ)|เป้าหมาย|
|---|---|---|---|
|Normal vs Easy|4/6→5/6 (83.3%)|4/6→4/6 (66.7%)|≥60%|
|Hard vs Normal|5/6→5/6 (83.3%)|3/6→3/6 (50%)|≥60%|
|Expert vs Hard|5/6→5/6 (83.3%)|3/6→1/6 (16.7%)|>80%|

ผีรวม W14/D1/L3→W15/D1/L2, คนรวม W10/D1/L7→W8/D2/L8. **ยังไม่ผ่านทั้งหมด**; ตัวอย่าง Full 36 เกมเดิมและ 18 เกม Hospital รันซ้ำ ไม่ใช่ตัวแทนของทุก map scope. ไม่รวมเสมอเป็นชนะ. Dorm Expert survivors ยัง 1/3, Hospital Expert survivors 2/3→0/3.

## Hospital คู่ที่เปลี่ยน
- Normal hunters block54 Warden/Evelyn: L6→W2, 828.275→774.8s.
- Expert survivors block53 vs Hard Vesper/Osman: W5→D4, 680→763.675s.
- Expert survivors block54 vs Hard Warden/Evelyn: W5→L1, 756.825→784s.
- Hard survivors block54 vs Normal Warden/Evelyn: L3→L1, 732.3→846.325s.
- Hard hunters block54 W1→W1 แต่จบ900.975→749.775; block53 D4→D4.
- Normal hunter53 L7→L7 เวลา768.575→742.075; ออสมันไม่ไปประตูผิดชั้นในภาพแล้ว.
- 11 คู่ผลเวลาและจำนวนหนีเท่าเดิม.

ผล holdout เฉพาะคู่ก่อนหน้าดีขึ้น แต่ broad recheck พบว่าการเพิ่มความสามารถลาดตระเวนให้ Hard ทำให้การแยกระดับกับ Expert ผู้รอดชีวิตถดถอยใน roster อื่น. จึงต้องทดลองคืน scope Hard (ไม่เปลี่ยน Normal Warden/Evelyn ที่ดีขึ้น, ไม่ย้อนการแก้บั๊กทางเดินและโลกภาพถ่าย), ทดสอบซ้ำก่อนรับ. ไม่เปลี่ยนเกณฑ์หรือค่าสถานะ/ข้อมูลที่มองไม่เห็น.

[ข้อมูลจับคู่ 18 เกม](matches.json). รัน `node scripts/check-full-team-auto-jan2.mjs expert hospital eight survivors 54` เปลี่ยน tier/side/block ตามชุดเดิม.
