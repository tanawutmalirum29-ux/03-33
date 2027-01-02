# Compact/Large — 96 เกม, สอง block ที่ใช้ runtime ปัจจุบัน

PR177 9b05a48 (tree6f15255d) หลังแก้ Large F1 cart strip. Block63 เดิม 48 เกม; ใช้ผลทดแทนทั้ง 6 เกม Hospital Large5v1 ที่รันจริงหลังแก้ (คะแนน/เวลาก่อนแก้อยู่ในรายงานบั๊ก). Hospital6v2 6 คู่หลังแก้ตรงเดิมทุกค่า, Dorm/Compact ไม่กระทบจากขอบ scope ของ code. Block64 อีก48 เกมใหม่บน runtime หลังแก้ (หมุนอาชีพ/ทีม/seed ตาม script เดิม). สามเกม Hospital5v1 block64 เคยเป็น holdout ในรายงานบั๊ก; นับหนึ่งครั้งเท่านั้น. รวม96 เกมไม่ซ้ำของชุดนี้ ครบ12 ผู้รอดชีวิตเดิมและ6 ผู้ล่าเดิมทั่วชุด ไม่ใช่ทุกอาชีพในทุกขนาด.

แก้ตัวเลข block63: ก่อนแก้บั๊ก 10/24 กลุ่มผ่าน แต่หลังแก้จริง 9/24 ผ่าน (Hospital Large Normal คน1/2→2/2; Hard ผีและ Expert ผี2/2→1/2 เพราะชัยชนะเดิมอาศัยคู่แข่งติดฉาก). ไม่เปลี่ยนเกณฑ์มาตรฐานเพื่อให้ดีขึ้น. ทั้งสอง block รวมผ่าน 7/24 กลุ่ม, 4 เกมต่อกลุ่ม. Normal/Easy และ Hard/Normal ≥60%; Expert/Hard >80%. เสมอไม่นับชนะ. ตัวเลขนี้ยังเป็นตัวอย่างขนาดเล็ก ไม่ใช่ผลรับรองทั้งเกม.

|แมพ|ขนาด|ระดับสูง|ฝั่งสูง|63 หลังแก้ W/D/L|64 W/D/L|รวม W/D/L|ชนะจริง|เป้า|
|---|---|---|---|---|---|---|---:|---|
|dorm|compact|normal|hunter|0/0/2|1/0/1|1/0/3|25%|ยังไม่ถึง|
|dorm|compact|normal|survivors|2/0/0|2/0/0|4/0/0|100%|ผ่าน|
|dorm|compact|hard|hunter|0/1/1|2/0/0|2/1/1|50%|ยังไม่ถึง|
|dorm|compact|hard|survivors|1/0/1|1/0/1|2/0/2|50%|ยังไม่ถึง|
|dorm|compact|expert|hunter|1/1/0|2/0/0|3/1/0|75%|ยังไม่ถึง|
|dorm|compact|expert|survivors|1/0/1|0/1/1|1/1/2|25%|ยังไม่ถึง|
|dorm|large|normal|hunter|2/0/0|1/0/1|3/0/1|75%|ผ่าน|
|dorm|large|normal|survivors|0/0/2|2/0/0|2/0/2|50%|ยังไม่ถึง|
|dorm|large|hard|hunter|2/0/0|1/0/1|3/0/1|75%|ผ่าน|
|dorm|large|hard|survivors|2/0/0|1/1/0|3/1/0|75%|ผ่าน|
|dorm|large|expert|hunter|1/0/1|1/0/1|2/0/2|50%|ยังไม่ถึง|
|dorm|large|expert|survivors|1/1/0|2/0/0|3/1/0|75%|ยังไม่ถึง|
|hospital|compact|normal|hunter|2/0/0|2/0/0|4/0/0|100%|ผ่าน|
|hospital|compact|normal|survivors|1/1/0|0/1/1|1/2/1|25%|ยังไม่ถึง|
|hospital|compact|hard|hunter|1/0/1|1/1/0|2/1/1|50%|ยังไม่ถึง|
|hospital|compact|hard|survivors|2/0/0|0/1/1|2/1/1|50%|ยังไม่ถึง|
|hospital|compact|expert|hunter|2/0/0|1/1/0|3/1/0|75%|ยังไม่ถึง|
|hospital|compact|expert|survivors|0/0/2|1/0/1|1/0/3|25%|ยังไม่ถึง|
|hospital|large|normal|hunter|0/0/2|1/0/1|1/0/3|25%|ยังไม่ถึง|
|hospital|large|normal|survivors|2/0/0|2/0/0|4/0/0|100%|ผ่าน|
|hospital|large|hard|hunter|1/0/1|1/0/1|2/0/2|50%|ยังไม่ถึง|
|hospital|large|hard|survivors|2/0/0|2/0/0|4/0/0|100%|ผ่าน|
|hospital|large|expert|hunter|1/0/1|2/0/0|3/0/1|75%|ยังไม่ถึง|
|hospital|large|expert|survivors|1/1/0|1/0/1|2/1/1|50%|ยังไม่ถึง|

[ข้อมูล Dorm Compact](dorm-compact.json), [Dorm Large](dorm-large.json), [Hospital Compact](hospital-compact.json), [Hospital Large](hospital-large.json) พร้อม seed, role, loadout, คะแนน, สกิล, ผลการแข่งขันจริง. ทำซ้ำ node scripts/check-full-team-auto-jan2.mjs <tier> <map> <solo|pair|five|six> <hunter|survivors> <63|64>. Standard72 และ Full8v2 เป็นชุดแยก.
