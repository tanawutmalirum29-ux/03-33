# แก้ผู้รอดชีวิตติดรถเข็น F1 — Large Hospital

ฐาน PR177 runtime 79264f2, การทดสอบ Standard 72 และ Compact/Large 48 อยู่ในรายงานก่อนหน้า. จาก Large 5v1 block63 พบ Kairos slot1 คะแนน0 และหมดเวลาใน 4/6 เกม. Passive replay สี่เกมตรงต้นฉบับทั้ง seed จุดเกิด loadout เวลา ผลทีมและผลรายตัว. ต้นเหตุไม่ใช่สกิลย้อนเวลา: หลังเดินจากจุดเกิด42.1,5.4 F1 เข้าช่องข้างรถเข็นที่ x27.657275702037293,z2.048323714863976 F1 เวลา5s, ตัวละครยืนนิ่งและมี goal จริง (prepare ต่อด้วย fuse ห้องยา21.5,17.42). ตำแหน่ง clear=true แต่ตัววางแผน waypoint=null เพราะรถเข็น id11044 x27,z1.42,w1.64,d.78 ขวาง integer anchors ใกล้ตัว. สะสมตัวอย่างตำแหน่งเดิม 1409 samples (t5–1413) ใน Expert survivors, Expert hunter, Normal hunter; Hard survivor control 707 samples (t5–711) ก่อนกลับมาเล่นเอง.

ขยาย fallback ขยับสั้น 0.15–1.2m ไปจุด legal ที่ยืนยัน graph route ต่อถึง goal เดิมได้ ซึ่งมีอยู่แล้วใน Full F2 ให้ Large F1 ด้วย เฉพาะผู้รอดชีวิตที่ไม่มี start anchor. ไม่ย้ายสิ่งของ/กำแพง ไม่วาร์ป ไม่เปลี่ยนความเร็ว/กติกา/ข้อมูลซ่อน. Fixture พิกัดจริงก่อนแก้ waypoint null; หลังแก้เดินด้วย collision ปกติทุก step ≤3.8m/s ถึงห้องยา. Full F2 fixture เดิมยังผ่าน.

## ผล actual host ทั้งหกเกม block63
ผลในตาราง winner ฝั่งจริง ไม่ใช่ W/D/L ฝั่งที่ระดับสูง.

|ระดับสูง/ฝั่ง|winner ก่อน→หลัง|หนี|งาน|เวลาวินาที|คะแนน Kairos|
|---|---|---:|---:|---:|---:|
|normal hunter|hunter→survivors|0→3|8→19|1413→608.3|0→1989|
|normal survivors|hunter→survivors|0→5|19→19|1413→602.475|1201→2371|
|hard hunter|hunter→survivors|0→4|8→19|1413→622.825|0→2508|
|hard survivors|survivors→survivors|3→4|19→19|1258.225→604.2|3050→2450|
|expert hunter|hunter→survivors|0→5|8→19|1413→604.725|0→1904|
|expert survivors|hunter→survivors|0→3|8→19|1413→670.3|0→2149|

ทุกคู่ seed/จุดเกิด/loadout ตรงเดิม. ทั้ง 6 เกมหลังแก้ ไม่พบตัวอย่างค้างพิกัดเดิมเลย และภารกิจครบ19/19. Expert survivors จากแพ้หมดเวลาเป็นหนี3คน แม้ Kairos ตายหลังทำงานได้. ผู้ล่าที่เคยชนะจากคู่แข่งติดฉากเสียชัยชนะนั้น ถือเป็นการแก้บั๊กจริง ไม่ใช่ทำให้ AI ผู้ล่าอ่อนลงด้วยการเปลี่ยนค่าสถานะ. ต้องวัดความเก่งเทียบคู่แข่งที่ไม่ติดฉากต่อ.

## Holdout
Large6v2 block63 ทั้ง 6 เกม (สามคู่ระดับ สลับฝั่ง) และ fresh Large5v1 block64 3 เกม Hard hunter, Expert hunter/survivors: ทั้ง 9 คู่ seed/start/loadout, winner, escaped, seconds, work, survivor/opponent score และ performance ตรงเดิม. ไม่อ้างเพิ่ม win rate ของบอทโดยรวม.

[ข้อมูลหกคู่](target63.json), [holdout](holdout.json), [early trace จริง](early-trace.json). QA observer ไม่เป็นข้อมูลที่ให้ runtime AI ใช้.

วิธีตรวจซ้ำ: คัดลอก observer.mjs ไป scripts/check-large-kairos-idle-local.mjs แล้วรัน node scripts/check-large-kairos-idle-local.mjs expert hospital five survivors 63.

ตรวจรับ exact canonical: focus Full F2 + Large F1 ผ่าน2/2, actual replay Expert people/Normal hunter block63 ตรง candidate ทั้งจุดเกิด loadout เวลา ผลทีมและคะแนนรายตัว. Suite 1,951/1,952 ผ่าน; ข้อเดิม Classic Dorm mask2 order310/311/308 stage water เพียงรายการเดียว; viewport protection ผ่าน; build และ diff-check ผ่าน. ปัญหาจาก build แยกที่ symlink public ถูกคืนแล้วและไม่อยู่ใน commit นี้.
