# เปิร์กเสริมผู้ล่า Hard — โรงพยาบาล Standard 4v1
ทดลองคู่ seed/ทีม/ฝั่งเดิมบน source144 โดยเปลี่ยนเพียง minor จากฟังละเอียด + ต้านทาน เป็นฟังละเอียด + รอยโลหิต (alertEar + bloodhound) ไม่เพิ่มค่าสเตตัสพื้นฐานหรือข้อมูลที่ผู้เล่นมองไม่เห็น. Warden major Hearing เดิม.

| Warden block | ผลผู้ล่า | คนหนี | ตี | คะแนน |
|---|---|---|---|---|
|0|แพ้→ชนะ|4→1|10→17|2165→4616|
|1|แพ้→แพ้|4→4|7→8|1471→1801|
|2|แพ้→แพ้|3→3|10→10|2393→2393|
|3|แพ้→เสมอ|3→2|8→9|1956→2752|

รวม 4 คู่จริง ชนะ 0→1 เสมอ 0→1 แพ้ 4→2, คนหนี 14→10, ตี 35→44, คะแนน 7985→11562 (+44.8%). ไม่มีคู่ที่คนหนีเพิ่ม. รับ auto recommendation เฉพาะ Warden Hard Hospital Standard 4v1, ไม่บังคับผู้เล่นที่เลือก minor เอง ไม่เปลี่ยนค่าในแมพ/ระดับอื่น. Lobby และ arena ใช้ context เดียวกัน; actual auto replay 4/4 ตรง JSON กับ explicit trial.

Vesper (shadow) 6 คู่: หนี 3→1, 3→1, 2→3, 3→4, 1→2, 3→1. ชนะ 1→3 แต่เสียผลเสมอหนึ่งและชนะหนึ่งใน holdout; ไม่รับเป็นค่าแนะนำทั่วไป. Osman block0 เสมอ→แพ้ หนี2→3; ไม่รับ. ผู้เล่นยังเลือก minor เองได้.

Source147 runtime 8cdbe9dba51b3d10eda761120a849175507c9c51 tree 7576e478491a53dba23734df6d1175d8c68ddd83. Focused 18/18, build ZIP 1781642 bytes CRC 41 ผ่าน, full unit กำลังรัน. [หลักฐานเกมจริง](iteration-146-147-blood-minor.tar.gz). ยังไม่ถึงเป้ารวมและไม่รวม main.

12:04 ICT: full unit 1772/1773, skip0, 294.137s; failure เดิม test/game.test.js:32 legacy route lost mask2 order310,311,308 water goal0,3.5. ทดสอบ cross-tier source147 จริงอีก 2 เกม:
- Expert survivors พบ Hard Warden (seed31011): ชนะทีมคน→แพ้ หนี4→0 ตี13→18 คะแนนผู้ล่า2721→5263.
- Hard/Hard control: ทีมคนชนะ→เสมอ หนี3→2 ตี11→12 คะแนนผู้ล่า2897→3303.
เป็นผลจาก Hard Warden เก่งขึ้นจริง ไม่ลด Hard เพื่อแต่งเปอร์เซ็นต์ให้ Expert. ต้องปรับกลยุทธ์ Expert survivor ต่อ. ไม่อ้างว่า Expert suite source147 ครบ. [หลักฐาน unit และ cross-tier](iteration-147-unit-cross-tier.tar.gz).
