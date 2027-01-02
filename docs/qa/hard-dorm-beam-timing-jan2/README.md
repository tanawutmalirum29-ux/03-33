# Hard Dorm — รักษาชาร์จไฟฉายที่เกือบครบ (candidate ไม่รับ)

ฐาน runtime PR177 79264f2. ตรวจ passive Hard Standard4v1 vs Normal Evelyn/Nox/Vesper block35 ทุก .125s, ผลจริงตรงฐานทุกค่า. 836 samples มีเงื่อนไข host beamCanStun จากมุมเล็งที่ถูกต้อง, ไม่มี immunity และเหลือ quota; 496 ในจำนวนนี้ actual light off. 18 ช่วงต่อเนื่องตามตำแหน่งเดิม ≥2s เป็นเพียงโอกาสในข้อมูลเดิม ไม่ใช่การรับประกันว่าจะชาร์จสำเร็จเมื่อเปลี่ยนพฤติกรรม. 10 actual charge episodes ≥.8s ถูกตัดขณะยัง legal แต่ light off. รวม paid stops แค่2.

ทดลองใช้ input เดิมก้าวถอยและรักษาชาร์จเดิมเมื่อระยะและเวลาปลอดภัยตามการปะทะ (pessimistic 1.3×ความเร็วผู้ล่า), ขาเดินจริง clear/LOS, มองเห็นผี, ไม่มี immunity และไม่อยู่ในระยะตี. เฉพาะ Hard Standard Dorm4v1; ไม่เพิ่มความเร็วหรือแก้ host charge/damage. ทดสอบ threshold .8s,1.5s,1.85s (ช่วงสุดท้าย .15s). Direct host fixture 2/2 จ่าย quota และ freeze จริง; ไม่มีการทำให้ผลจำลองเป็นชนะ.

ตัวอย่าง Vesper35 Magician เริ่มชาร์จเวลา273.525s เหมือนเดิม; ฐานยกเลิกที่1.925s (275.525s, ระยะ2.92, quota3). Candidate 1.85 รักษาได้และจ่าย quota3→2, ระยะ3.47, หนีรวม2→3, แบตทีม182.37→148.37. ทีม paid stop รวม1 เท่าเดิม (Electrician ไม่ได้ใช้เดิม); ไม่อ้างว่าเพิ่มจำนวน stun ทั้งทีม.

ผลฝั่งระดับสูง W/D/L+จำนวนคนหนี / catches ผู้ล่า / paid light stops:

|ฝั่งสูง|Block|ผี|ก่อน|.8s|1.5s|1.85s|
|---|---|---|---|---|---|---|
|hard survivors|35|warden|W3 / 9 / 0|W3 / 9 / 1|—|W3 / 9 / 0|
|hard survivors|35|doll|L1 / 19 / 1|L1 / 19 / 0|L1 / 19 / 1|L1 / 19 / 1|
|hard survivors|35|cursedDoll|W4 / 9 / 1|W4 / 9 / 1|—|W4 / 9 / 1|
|hard survivors|35|blackout|L1 / 17 / 0|L1 / 17 / 0|—|L1 / 17 / 0|
|hard survivors|35|shadow|D2 / 11 / 1|W4 / 8 / 1|W4 / 6 / 1|W3 / 11 / 1|
|hard survivors|35|osman|W4 / 1 / 1|W4 / 1 / 1|—|W4 / 1 / 1|
|hard survivors|36|doll|D2 / 10 / 2|D2 / 10 / 2|—|D2 / 10 / 2|
|hard survivors|36|blackout|D2 / 14 / 1|W4 / 9 / 1|L0 / 19 / 2|D2 / 14 / 1|
|hard survivors|36|shadow|W3 / 8 / 1|W4 / 8 / 0|W3 / 8 / 1|W3 / 8 / 1|
|hard survivors|37|doll|W4 / 6 / 1|W4 / 6 / 1|—|W4 / 6 / 1|
|hard survivors|37|blackout|D2 / 15 / 0|D2 / 15 / 0|—|D2 / 15 / 0|
|hard survivors|37|shadow|D2 / 10 / 6|D2 / 10 / 6|—|D2 / 10 / 6|
|hard survivors|38|doll|W3 / 7 / 1|W3 / 7 / 1|—|W3 / 7 / 1|
|hard survivors|38|blackout|L1 / 16 / 1|L1 / 16 / 1|—|L1 / 16 / 1|
|hard survivors|38|shadow|W4 / 12 / 0|D2 / 13 / 1|W4 / 12 / 0|W4 / 12 / 0|
|expert hunter|35|warden|W1 / 16 / 0|W1 / 16 / 1|—|W1 / 16 / 0|
|expert hunter|35|doll|W0 / 19 / 2|W0 / 19 / 0|—|W0 / 19 / 1|
|expert hunter|35|cursedDoll|W0 / 19 / 4|W0 / 19 / 3|—|W0 / 19 / 4|
|expert hunter|35|blackout|W1 / 15 / 1|L3 / 12 / 0|—|L3 / 12 / 2|
|expert hunter|35|shadow|D2 / 16 / 1|W1 / 16 / 0|—|D2 / 16 / 3|
|expert hunter|35|osman|L4 / 3 / 0|D2 / 15 / 6|—|L4 / 3 / 0|

.8s ไม่รับ: Hard คน Vesper38 W4→D2, Expert Nox35 W1→L3. 1.5s ไม่รับ: Nox36 D2→L0. 1.85s แม้ผู้รอดชีวิต Hard 15 เกมไม่เสียผลชนะ และเพิ่ม Vesper35 D2→W3 แต่ Expert Nox35 W1→L3 จึงไม่รับ. ทดสอบอีก 6 คู่ fresh block39 ก่อนสรุป; Expert Nox39 D2→W1 เป็นผลดีอีกเกม แต่ไม่ลบผลถดถอยใน seed35.

|ฝั่งสูง|ผี|ก่อน39|1.85s39|
|---|---|---|---|
|expert hunter|doll|W0 / 19 / 1|W0 / 18 / 1|
|expert hunter|blackout|D2 / 13 / 3|W1 / 13 / 2|
|expert hunter|shadow|L3 / 12 / 1|L3 / 12 / 1|
|hard survivors|doll|L0 / 16 / 2|L0 / 16 / 2|
|hard survivors|blackout|W4 / 7 / 0|W4 / 7 / 0|
|hard survivors|shadow|W4 / 4 / 0|W4 / 4 / 0|

ทั้งหมดจับคู่ seed/start/loadout เดิม. ไม่มี runtime change ที่รับจากรอบนี้, เก็บหลักฐานเพื่อไม่ลอง threshold ซ้ำหรือเลือก seed เฉพาะที่ดี. [audit](audit.json), [Hard people](hard-survivors.json), [Expert hunters](expert-hunter.json), [fresh39](holdout39.json).

ทำซ้ำ passive: คัดลอก observer.mjs ไป scripts/check-dorm-beam-opportunity-local.mjs แล้วรัน node scripts/check-dorm-beam-opportunity-local.mjs hard normal dorm 4 survivors 35 (เปลี่ยน index 1/3/4).
