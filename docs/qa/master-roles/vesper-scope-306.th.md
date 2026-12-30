# Vesper: ลาดตระเวนด้วยเงาใน Compact, Large, Full และห้องผู้ล่า 2 ตัว

ต่อจาก Standard 4v1 ที่ตรวจรับใน source298 และเปิร์ก Echo source303. ขยายเฉพาะบอท Hard/Expert ในผังจริง Compact/Standard/Large/Full รวมถึง Vesper ที่เป็นผู้ล่าคนที่สอง; คนเล่น/Normal/Easy ไม่เปลี่ยน. Full ใช้ identity ของแมพจริงแม้ไม่มีฟิลด์ profileId. Standard 4v1 คงตรรกะเดิม.

นอก Standard 4v1 ให้ใช้เงาเดินทางเฉพาะเมื่อไม่มี trail ที่สังเกตจริงอยู่แล้ว, มี route ของระบบนำทางปกติยาว ≥5.5 ม., และตรวจพบว่าพุ่งคุ้มเวลาเดินรวมคืนร่างอย่างน้อย .75 ม. วางแผนได้สูงสุด 4/3 ช่วงสำหรับ Expert/Hard. เมื่อได้ยินร่องรอยใหม่ให้พุ่งจนจบและพักตามกติกา แล้วเดินตามร่องรอยแทนเสียสกิลใกล้เป้าหมาย. ไม่เพิ่มความเร็ว, ระยะโจมตี, cooldown, การมองเห็น หรือข้อมูลตำแหน่งที่ผู้เล่นไม่ได้รับ. เพิ่มช่องทางออกจากบันไดเมื่อไม่มี route ต่อ และก้าวอ้อมที่ตรวจ collision จริงเมื่อเดินวนเข้าจุดเดิมเป็นเวลานาน, เฉพาะ Vesper ในขนาดที่ขยาย.

## ผล actual 16 คู่ (32 เกม)

สี่ fixture ต่อแมพ: Compact 2v1, Large 6v1, Large 6v2 (Vesper เป็นผู้ล่าคนที่สองคู่ Nox), Full 8v2 (Vesper+Osman, ครบ 10 actor). ทุกคู่ seed/บทบาท/จุดเกิดตรงกัน ใช้ silent/composure, ไม่มี Echo ในชุดนี้. Source303 baseline; candidate306 exact (ก่อนรวมกับการแก้ Evelyn คนละบทบาท). Expert vs Hard block0 8 คู่, fresh Hard vs Normal block1 อีก 8 คู่.

| ชุด | W/D/L เดิม→ใหม่ | หนีได้ | Vesper hits | Vesper พุ่งสำเร็จ | stall สูงสุด (วิ) |
|---|---|---:|---:|---:|---:|
| Expert Dorm | 1/0/3→3/0/1 | 13→3 | 51→67 | 93→130 | 3.25→3.25 |
| Expert Hospital | 2/1/1→2/1/1 | 11→8 | 51→60 | 93→247 | 3.25→3.25 |
| Expert รวม | 3/1/4→5/1/2 | 24→11 | 102→127 | 186→377 | 3.25→3.25 |
| Hard Dorm | 2/0/2→4/0/0 | 10→1 | 63→80 | 68→82 | 13.7→8.0 |
| Hard Hospital | 2/0/2→2/1/1 | 13→10 | 54→59 | 108→85 | 8.5→3.25 |
| Hard รวม | 4/0/4→6/1/1 | 23→11 | 117→139 | 176→167 | 13.7→8.0 |

ไม่มีเกมจบด้วยหมดเวลาในทั้ง 16 คู่. Expert 5/8=62.5% ยังไม่ผ่าน >80%; Hard 6/8=75% ผ่านเป้า ≥60% ในชุดเฉพาะนี้ แต่ไม่ใช่ผลผ่านทุกอาชีพ. พุ่งน้อยลงใน Hard Hospital พร้อมผลทีมดีขึ้นแสดงว่าการประหยัดเพื่อใช้ตอนจำเป็นสำคัญกว่าจำนวนพุ่งอย่างเดียว. Full Expert Hospital มี regression หนึ่งเกม (ชนะ→แพ้ 3→5 escape); fresh Hard Full Hospital ดีขึ้นจากแพ้→เสมอ 5→4 escape. ไม่อ้างว่าทุก fixture ดีขึ้น.

Candidate304 ที่ปลดข้อจำกัดแบบไม่คัดจังหวะถูกปฏิเสธ: 3W1D4L→1W1D6L; คู่ผู้ล่าที่สองทั้งสองแมพชนะ→แพ้. Full ไม่ได้รับการขยายจริงใน 304 เพราะ identity ไม่มี profileId. Candidate305 เพิ่มจังหวะอนุรักษ์สกิล ทำให้4W1D3L แต่ยังพบ stall 13s ใน Full Dorm และ 8.5s ที่บันได Large Dorm. Candidate306 แก้เส้นทางทำให้ Large Dorm จากเดิมแพ้ 6 escapes, candidate305 12 hits → ชนะ 1 escape 29 hits, Full Dorm 1 escape→0, stall max3s. รายละเอียดราย seed และ raw digest พร้อมผล candidate ที่ปฏิเสธอยู่ใน [raw-vesper-scope-306.json](raw-vesper-scope-306.json).

Runner: `node scripts/check-vesper-scope.mjs expert dorm large 0 silent` (fixture compact/large/pair/full; map dorm/hospital; tier expert หรือ hard; block0/1). Observer อ่านเพียงผลจาก host QA, ไม่ใช่ข้อมูล AI.

## ตรวจซ้ำ integrated source316

รวมบนซอร์ส312 ที่มีการแก้เอเวลินแล้ว ตรวจจริงเพิ่ม 8 เกม (Large/Full สองแมพ Expert block0 และ Hard block1). ทั้ง 8 ผลชนะ/แพ้ จำนวนหนี และเวลาจบเกม รวมถึง hits ของผู้ล่าทุกตัว ตรงกับ candidate306 ทุกประการ; SHA256 ของ exact integrated JSON บันทึกไว้ในไฟล์ raw. Focus 47/47. Full suite 1905/1906; ข้อผิดพลาดเดิม test/game.test.js:32 Normal Warden mask2 order310,311,308 stage=water goal0,3.5. ไม่อ้างว่าทั้งหมดผ่าน. ยังไม่รวม main.
