# รับเฉพาะ Expert Osman Standard Hospital 4v1 ชุดฟังและฟื้นตัว
Runtime source137 `c80fb67ac7dacbde2c336d7cdb94808289604e28` tree `6299917f79d195e54afd7b72d48b1534e6388fc9`. นโยบายจำห้องที่ตรวจจริงแล้วในภาพเดียวกันจาก134 ทำงานเฉพาะคนเลือกเปิร์ก Hearing + alertEar + resilient (เปิร์กแนะนำเดิมของออสมัน). การเปลี่ยนเส้นทางตอนคืนโลกจริงสัมพันธ์กับการฟังและเวลาฟื้นตามกฎเดิม; ชุดอื่นรวม Silent คงเดิมเพราะ fixed trial ผลถดถอย. ไม่แก้กติกา ไม่ดูตำแหน่งเงาที่มองไม่เห็น ไม่แก้เวลา10sแรก คูลดาวน์ ระยะตี หรือภาพถ่าย.
Actual auto replay หลังจำกัด scope block0/1/5 ตรง candidate134 ทุกฟิลด์รวม observer. Fixed Silent block0/1 ตรง baseline ทุกฟิลด์รวม resources/windows/Osman observer (เสมอทั้งสอง, หนี2 ทั้งคู่) ไม่เสียผล fixed. Focused3/3 รวม Manual Silent และ missing recovery ไม่เปลี่ยน. 6 auto pairs เดิมได้เสมอเพิ่ม2, หนีลด3, hit+15, คะแนน +44.9%; ชนะ0 เท่าเดิม. ไม่ใช้ผลนี้แทนการผ่าน 80% หรือผลชุดเต็มล่าสุด.

Build final137 v1.1.0 ZIP1,781,273 bytes CRC41 entries ผ่าน. Full unit final137 กำลังรัน; candidate134 ก่อนจำกัด scope ผ่าน1767/1768, skip0, legacy classic failure เดิม. ไม่เรียก full unit final137 ผ่านก่อนผลจริง.

11:39 ICT: final137 unit1768/1769 ผ่าน, skip0, 262.420s; ค้าง legacy classic `test/game.test.js:32` lost mask2 order310,311,308 water goal0,3.5 เดิม. [unit/build](iteration-137-unit-build.tar.gz). ไม่ปรับ test และยังไม่รวม main.
