# Standard 4v1 — ตรวจซ้ำครบทุกคู่ระดับและอาชีพ

ผล actual host runtime PR177 commit 79264f2f4aa728636b8aa34bd280c9c21d6cb37f (tree 3428f51f1167aed47f1d96f9000ceff3b5969467) block35 เทียบ source478. 72 เกมใหม่ 6 ผู้ล่า × 2 แมพ × 3 คู่ระดับ × 2 ฝั่ง. ทั้ง 72 คู่ใช้ seed จุดเกิด loadout เดิม ตรวจ assert ทุกคู่. W/D/L นับจากฝั่งระดับสูง ไม่รวมเสมอเป็นชนะ. เป้าหมาย Normal/Easy และ Hard/Normal ≥60%; Expert/Hard >80%. ผลชุดนี้ไม่ใช่ผลครบหลาย seed ทุกขนาดหรือ Master ใหม่.

|แมพ|ระดับสูง|ฝั่งสูง|ก่อน W/D/L|หลัง W/D/L|ชนะจริง|เป้า|
|---|---|---|---|---|---:|---|
|dorm|normal|hunter|3/1/2|3/1/2|50.0%|ยังไม่ถึง|
|dorm|normal|survivors|5/0/1|5/0/1|83.3%|ผ่าน|
|dorm|hard|hunter|1/1/4|3/0/3|50.0%|ยังไม่ถึง|
|dorm|hard|survivors|3/1/2|3/1/2|50.0%|ยังไม่ถึง|
|dorm|expert|hunter|2/1/3|4/1/1|66.7%|ยังไม่ถึง|
|dorm|expert|survivors|6/0/0|6/0/0|100.0%|ผ่าน|
|hospital|normal|hunter|0/1/5|0/1/5|0.0%|ยังไม่ถึง|
|hospital|normal|survivors|6/0/0|6/0/0|100.0%|ผ่าน|
|hospital|hard|hunter|2/2/2|2/2/2|33.3%|ยังไม่ถึง|
|hospital|hard|survivors|4/2/0|5/1/0|83.3%|ผ่าน|
|hospital|expert|hunter|2/1/3|2/1/3|33.3%|ยังไม่ถึง|
|hospital|expert|survivors|3/1/2|3/1/2|50.0%|ยังไม่ถึง|

## รายอาชีพฝั่งสูง (ผลทีมและผลงานรวมในตัวอย่าง)
ผู้รอดชีวิตแต่ละอาชีพลงสองเกมตามทีมจริง ผล W/D/L เป็นผลทีม ไม่ใช่สถิติหนีสำเร็จรายบุคคล; escaped ในคอลัมน์ผลงานคือหนีจริง. ผู้ล่าแต่ละตัวลงหนึ่งเกมต่อคู่ระดับ/แมพ. คะแนนและ performance จาก host; ถ้าไม่มี field ไม่ได้สรุปว่าใช้สกิลสำเร็จ 100%. รายละเอียดการปีน/ไล่/ทรัพยากรอยู่ใน JSON.

|แมพ|ระดับ|ฝั่ง|อาชีพ|W/D/L|คะแนน|ผลงาน host|
|---|---|---|---|---|---:|---|
|dorm|normal|hunter|warden|1/0/0|4272|chaseSeconds=11, deaths=3, downs=9, heartsHit=16, skill=5|
|dorm|normal|hunter|doll|1/0/0|5019|chaseSeconds=9.5, deaths=4, downs=12, heartsHit=20|
|dorm|normal|hunter|cursedDoll|0/1/0|4201|chaseSeconds=5.5, deaths=2, downs=11, heartsHit=17, skill=3|
|dorm|normal|hunter|blackout|1/0/0|5315|chaseSeconds=7.25, deaths=4, downs=12, heartsHit=19, skill=5|
|dorm|normal|hunter|shadow|0/0/1|1304|chaseSeconds=7, downs=3, heartsHit=6, skill=3|
|dorm|normal|hunter|osman|0/0/1|1139|chaseSeconds=4.5, downs=3, heartsHit=6, skill=1|
|dorm|normal|survivors|journalist|2/0/0|4220|escaped=2, exitOpen=1, questPercent=700, quests=7, rescue=1, stop=2|
|dorm|normal|survivors|roman|2/0/0|4828|escaped=2, questPercent=908.33, quests=9.08, skill=1, stop=1|
|dorm|normal|survivors|runner|1/0/1|4731|delaySeconds=0.25, escaped=1, questPercent=900, quests=9, skill=1, stop=5|
|dorm|normal|survivors|novice|2/0/0|6059|delaySeconds=0.75, escaped=2, exitOpen=2, questPercent=1075.0, quests=10.75, skill=2, stop=1|
|dorm|normal|survivors|medic|1/0/1|4400|escaped=1, exitOpen=1, questPercent=833.33, quests=8.33, rescue=1|
|dorm|normal|survivors|blind|1/0/1|4957|delaySeconds=4, escapeChase=1, escaped=1, questPercent=850, quests=8.5, skill=6, stop=4|
|dorm|normal|survivors|guard|1/0/1|6029|delaySeconds=7.25, escaped=1, questPercent=1175.0, quests=11.75, skill=3, stop=3|
|dorm|normal|survivors|electrician|2/0/0|7021|delaySeconds=5.25, escapeChase=1, escaped=2, exitOpen=1, questPercent=1316.67, quests=13.17, stop=3|
|dorm|normal|survivors|psychologist|2/0/0|4411|delaySeconds=1.0, escaped=2, exitOpen=1, questPercent=741.67, quests=7.42, rescue=1, stop=2|
|dorm|normal|survivors|engineer|2/0/0|4843|delaySeconds=0.75, escaped=2, questPercent=800, quests=8.0, rescue=2, skill=2, stop=3|
|dorm|normal|survivors|magician|2/0/0|3963|delaySeconds=4.25, escaped=2, questPercent=700, quests=7, skill=1, stop=2|
|dorm|normal|survivors|kairos|2/0/0|6520|escaped=2, exitOpen=2, questPercent=1200, quests=12, stop=2|
|dorm|hard|hunter|warden|1/0/0|4994|chaseSeconds=6.75, deaths=3, downs=12, heartsHit=18, skill=6|
|dorm|hard|hunter|doll|1/0/0|5047|chaseSeconds=23.5, deaths=4, downs=12, heartsHit=20|
|dorm|hard|hunter|cursedDoll|0/0/1|1142|chaseSeconds=5.75, downs=3, heartsHit=6, skill=1|
|dorm|hard|hunter|blackout|0/0/1|2229|chaseSeconds=4.5, downs=6, heartsHit=10, skill=4|
|dorm|hard|hunter|shadow|1/0/0|5089|chaseSeconds=9.25, deaths=4, downs=11, heartsHit=19, skill=4|
|dorm|hard|hunter|osman|0/0/1|2320|chaseSeconds=10, deaths=1, downs=6, heartsHit=11|
|dorm|hard|survivors|journalist|2/0/0|6499|delaySeconds=4.5, escapeChase=1, escaped=2, exitOpen=1, questPercent=1150, quests=11.5, rescue=1, skill=1, stop=3|
|dorm|hard|survivors|roman|1/0/1|4872|delaySeconds=5.75, escaped=1, exitOpen=1, questPercent=816.67, quests=8.17, rescue=2, skill=1, stop=5|
|dorm|hard|survivors|runner|1/0/1|3909|delaySeconds=17.0, escaped=1, questPercent=575, quests=5.75, rescue=3, skill=5, stop=2|
|dorm|hard|survivors|novice|2/0/0|5941|delaySeconds=17.5, escaped=1, exitOpen=1, questPercent=1041.67, quests=10.42, skill=5, stop=5|
|dorm|hard|survivors|medic|0/1/1|4713|delaySeconds=6.5, escaped=1, exitOpen=1, questPercent=791.67, quests=7.92, rescue=3, stop=3|
|dorm|hard|survivors|blind|0/1/1|6190|delaySeconds=6.5, escaped=1, exitOpen=1, questPercent=1100.0, quests=10.33, skill=8, stop=3|
|dorm|hard|survivors|guard|1/0/1|5570|delaySeconds=7.25, escaped=1, questPercent=975, quests=9.75, rescue=2, skill=4, stop=4|
|dorm|hard|survivors|electrician|1/1/0|5636|delaySeconds=8.75, escaped=1, questPercent=1000.0, quests=10.0, rescue=3, stop=6|
|dorm|hard|survivors|psychologist|2/0/0|5301|delaySeconds=2, escaped=2, exitOpen=1, questPercent=950, quests=9.5, skill=2, stop=1|
|dorm|hard|survivors|engineer|1/0/1|3841|delaySeconds=8.5, escaped=1, exitOpen=1, questPercent=683.33, quests=6.5, rescue=1, skill=1, stop=1|
|dorm|hard|survivors|magician|0/1/1|4952|delaySeconds=7.25, escaped=1, questPercent=866.67, quests=8.67, rescue=1, skill=5, stop=3|
|dorm|hard|survivors|kairos|1/0/1|7086|delaySeconds=13.5, escaped=2, exitOpen=1, questPercent=1250, quests=12.5, rescue=2, skill=1, stop=4|
|dorm|expert|hunter|warden|1/0/0|4348|chaseSeconds=9, deaths=3, downs=9, heartsHit=16, skill=6|
|dorm|expert|hunter|doll|1/0/0|4958|chaseSeconds=28.75, deaths=4, downs=12, heartsHit=19|
|dorm|expert|hunter|cursedDoll|1/0/0|4962|chaseSeconds=31, deaths=4, downs=12, heartsHit=19|
|dorm|expert|hunter|blackout|1/0/0|4523|chaseSeconds=26.5, deaths=3, downs=9, heartsHit=15, skill=9|
|dorm|expert|hunter|shadow|0/1/0|4345|chaseSeconds=37.5, deaths=2, downs=9, heartsHit=16, skill=9|
|dorm|expert|hunter|osman|0/0/1|643|chaseSeconds=6.5, downs=1, heartsHit=4, skill=1|
|dorm|expert|survivors|journalist|2/0/0|6686|delaySeconds=8.75, escaped=1, questPercent=1300, quests=13, rescue=1, skill=3, stop=2|
|dorm|expert|survivors|roman|2/0/0|3784|delaySeconds=4.75, escaped=2, exitOpen=1, questPercent=633.33, quests=6.33, stop=2|
|dorm|expert|survivors|runner|2/0/0|7421|delaySeconds=0.25, escaped=2, exitOpen=2, questPercent=1366.67, quests=13.67, rescue=1, stop=2|
|dorm|expert|survivors|novice|2/0/0|6549|delaySeconds=3, escaped=2, exitOpen=2, questPercent=1133.33, quests=11.33, skill=4, stop=2|
|dorm|expert|survivors|medic|2/0/0|3984|delaySeconds=1.25, escaped=2, exitOpen=1, questPercent=633.33, quests=6.33, rescue=1, stop=3|
|dorm|expert|survivors|blind|2/0/0|5630|delaySeconds=5.5, escaped=2, exitOpen=1, questPercent=825, quests=8.25, skill=10, stop=5|
|dorm|expert|survivors|guard|2/0/0|5179|delaySeconds=3.75, escaped=2, exitOpen=1, questPercent=775, quests=7.75, rescue=2, skill=5, stop=3|
|dorm|expert|survivors|electrician|2/0/0|3921|delaySeconds=7, escaped=2, questPercent=666.67, quests=6.67, stop=5|
|dorm|expert|survivors|psychologist|2/0/0|5060|delaySeconds=10.0, escaped=2, exitOpen=1, questPercent=866.67, quests=8, rescue=1, skill=2, stop=2|
|dorm|expert|survivors|engineer|2/0/0|5364|delaySeconds=5.0, escapeChase=1, escaped=2, questPercent=941.67, quests=9.42, rescue=1, skill=1, stop=3|
|dorm|expert|survivors|magician|2/0/0|5005|escaped=2, exitOpen=1, questPercent=883.33, quests=8.5, skill=2, stop=2|
|dorm|expert|survivors|kairos|2/0/0|6539|delaySeconds=3.75, escaped=2, exitOpen=2, questPercent=1175, quests=11.75, stop=4|
|hospital|normal|hunter|warden|0/0/1|1669|chaseSeconds=4.25, deaths=1, downs=4, heartsHit=6, skill=2|
|hospital|normal|hunter|doll|0/0/1|1380|chaseSeconds=14.75, deaths=1, downs=3, heartsHit=6|
|hospital|normal|hunter|cursedDoll|0/1/0|3540|chaseSeconds=14.75, deaths=2, downs=9, heartsHit=14, skill=2|
|hospital|normal|hunter|blackout|0/0/1|3039|chaseSeconds=14.25, deaths=1, downs=7, heartsHit=11, skill=7|
|hospital|normal|hunter|shadow|0/0/1|1708|chaseSeconds=23.75, deaths=1, downs=4, heartsHit=6, skill=2|
|hospital|normal|hunter|osman|0/0/1|1743|chaseSeconds=21.25, downs=5, heartsHit=9, interrupt=1|
|hospital|normal|survivors|journalist|2/0/0|5267|delaySeconds=5.75, escapeChase=1, escaped=2, exitOpen=1, questPercent=900, quests=9, stop=5|
|hospital|normal|survivors|roman|2/0/0|5131|delaySeconds=0.25, escaped=2, exitOpen=1, questPercent=900, quests=9, skill=2, stop=2|
|hospital|normal|survivors|runner|2/0/0|6029|delaySeconds=9.5, escapeChase=1, escaped=2, exitOpen=2, questPercent=1000, quests=10, skill=2, stop=4|
|hospital|normal|survivors|novice|2/0/0|6652|delaySeconds=10.5, escaped=2, exitOpen=1, questPercent=1200, quests=12, skill=3, stop=3|
|hospital|normal|survivors|medic|2/0/0|6366|delaySeconds=2, escaped=2, exitOpen=1, heal=1, questPercent=1200, quests=12, stop=1|
|hospital|normal|survivors|blind|2/0/0|6188|delaySeconds=6.0, escaped=2, questPercent=1100, quests=11, skill=4, stop=5|
|hospital|normal|survivors|guard|2/0/0|6393|delaySeconds=7.75, escapeChase=2, escaped=2, questPercent=1100, quests=11, skill=4, stop=5|
|hospital|normal|survivors|electrician|2/0/0|5634|delaySeconds=4.75, escapeChase=2, escaped=2, exitOpen=1, questPercent=1000, quests=10, stop=2|
|hospital|normal|survivors|psychologist|2/0/0|6386|delaySeconds=3.75, escaped=2, questPercent=1083.33, quests=10.83, skill=9, stop=3|
|hospital|normal|survivors|engineer|2/0/0|6579|delaySeconds=17.75, escapeChase=2, escaped=2, exitOpen=1, questPercent=1116.67, quests=11.17, skill=1, stop=7|
|hospital|normal|survivors|magician|2/0/0|6714|delaySeconds=1.25, escaped=2, exitOpen=1, questPercent=1300, quests=13, stop=1|
|hospital|normal|survivors|kairos|2/0/0|6769|delaySeconds=9.75, escapeChase=1, escaped=2, exitOpen=2, questPercent=1200, quests=12, stop=4|
|hospital|hard|hunter|warden|0/0/1|1037|chaseSeconds=3.5, downs=3, heartsHit=5, skill=1|
|hospital|hard|hunter|doll|0/0/1|2542|chaseSeconds=20.75, deaths=1, downs=6, heartsHit=13|
|hospital|hard|hunter|cursedDoll|1/0/0|3605|chaseSeconds=22.25, deaths=3, downs=8, heartsHit=13, skill=2|
|hospital|hard|hunter|blackout|1/0/0|5798|chaseSeconds=9, deaths=4, downs=12, heartsHit=19, skill=11|
|hospital|hard|hunter|shadow|0/1/0|2806|chaseSeconds=23, deaths=2, downs=6, heartsHit=11, skill=2|
|hospital|hard|hunter|osman|0/1/0|3021|chaseSeconds=10.25, deaths=2, downs=8, heartsHit=12|
|hospital|hard|survivors|journalist|2/0/0|6542|delaySeconds=27.25, escaped=1, exitOpen=2, questPercent=1166.67, quests=11.67, rescue=1, stop=6|
|hospital|hard|survivors|roman|1/1/0|5987|delaySeconds=12.25, escaped=1, questPercent=1120, quests=11.2, rescue=1, skill=2, stop=5|
|hospital|hard|survivors|runner|2/0/0|6220|delaySeconds=20.0, escapeChase=1, escaped=2, exitOpen=1, questPercent=1000, quests=10, skill=5, stop=6|
|hospital|hard|survivors|novice|2/0/0|6255|delaySeconds=1.75, escaped=2, exitOpen=1, questPercent=1133.33, quests=11.33, rescue=1, skill=1, stop=2|
|hospital|hard|survivors|medic|2/0/0|6043|delaySeconds=11.0, escaped=2, heal=1, questPercent=1100, quests=11, stop=6|
|hospital|hard|survivors|blind|2/0/0|6480|delaySeconds=26.75, escapeChase=2, escaped=2, exitOpen=1, questPercent=1000, quests=10, skill=6, stop=7|
|hospital|hard|survivors|guard|2/0/0|7262|delaySeconds=7.25, escaped=2, exitOpen=2, questPercent=1266.67, quests=12.67, skill=3, stop=5|
|hospital|hard|survivors|electrician|2/0/0|4546|delaySeconds=15.25, escaped=1, questPercent=800, quests=8, stop=10|
|hospital|hard|survivors|psychologist|2/0/0|6510|delaySeconds=6.75, escapeChase=1, escaped=2, questPercent=1100, quests=11, skill=6, stop=6|
|hospital|hard|survivors|engineer|1/1/0|9165|delaySeconds=1.5, escaped=2, exitOpen=2, questPercent=1666.67, quests=16.67, skill=6, stop=3|
|hospital|hard|survivors|magician|1/1/0|7056|delaySeconds=5.25, escaped=2, exitOpen=2, questPercent=1266.67, quests=12.67, skill=2, stop=3|
|hospital|hard|survivors|kairos|1/1/0|3676|delaySeconds=28.5, escaped=1, exitOpen=1, questPercent=580, quests=5.8, stop=8|
|hospital|expert|hunter|warden|0/0/1|2166|chaseSeconds=23, downs=6, heartsHit=9, skill=4|
|hospital|expert|hunter|doll|1/0/0|3479|chaseSeconds=39.5, deaths=3, downs=8, heartsHit=13|
|hospital|expert|hunter|cursedDoll|0/1/0|3410|chaseSeconds=40, deaths=2, downs=9, heartsHit=13, skill=1|
|hospital|expert|hunter|blackout|0/0/1|3012|chaseSeconds=20.75, deaths=1, downs=7, heartsHit=12, interrupt=2, skill=4|
|hospital|expert|hunter|shadow|1/0/0|4968|chaseSeconds=39, deaths=4, downs=11, heartsHit=18, skill=3|
|hospital|expert|hunter|osman|0/0/1|1924|chaseSeconds=36.75, deaths=1, downs=5, heartsHit=8|
|hospital|expert|survivors|journalist|0/1/1|5562|delaySeconds=7.0, escaped=1, exitOpen=1, questPercent=1000, quests=10, skill=3, stop=5|
|hospital|expert|survivors|roman|0/1/1|5495|delaySeconds=5, questPercent=1120, quests=11.2, skill=4, stop=2|
|hospital|expert|survivors|runner|1/1/0|5844|delaySeconds=11.25, escaped=2, questPercent=1100, quests=11, skill=1, stop=3|
|hospital|expert|survivors|novice|0/1/1|5592|delaySeconds=0.5, escaped=1, exitOpen=1, questPercent=1000, quests=10, rescue=1, skill=4, stop=2|
|hospital|expert|survivors|medic|2/0/0|6774|delaySeconds=1.25, escaped=2, exitOpen=1, questPercent=1300, quests=13, stop=2|
|hospital|expert|survivors|blind|2/0/0|6299|delaySeconds=9.5, escaped=2, exitOpen=1, questPercent=1100, quests=11, skill=2, stop=6|
|hospital|expert|survivors|guard|2/0/0|4784|delaySeconds=8, escaped=2, questPercent=800, quests=8, skill=4, stop=4|
|hospital|expert|survivors|electrician|1/0/1|4313|delaySeconds=11, escaped=1, exitOpen=1, questPercent=800, quests=8, stop=3|
|hospital|expert|survivors|psychologist|1/0/1|6605|delaySeconds=18.0, escaped=1, exitOpen=1, questPercent=1080, quests=10.8, rescue=1, skill=7, stop=8|
|hospital|expert|survivors|engineer|1/0/1|7057|delaySeconds=27.0, escapeChase=1, escaped=1, questPercent=1270, quests=12.7, skill=4, stop=9|
|hospital|expert|survivors|magician|1/0/1|7227|delaySeconds=5.75, escaped=1, questPercent=1380, quests=13.8, skill=5, stop=5|
|hospital|expert|survivors|kairos|1/0/1|5454|delaySeconds=9.5, escapeChase=1, escaped=1, questPercent=1050, quests=10.5, stop=5|

ข้อมูลรายเกม: [Dorm Normal](dorm-normal.json), [Dorm Hard](dorm-hard.json), [Dorm Expert](dorm-expert.json), [Hospital Normal](hospital-normal.json), [Hospital Hard](hospital-hard.json), [Hospital Expert](hospital-expert.json) รวมข้อมูลก่อน/หลังจริง, start, loadouts, score, resource, window chases และเวลาติดขัด/ลาดตระเวน (ไม่รวม trace รายเฟรม). ใช้คำสั่ง node scripts/check-current-role-tier.mjs <higher> <lower> <map> <0..5> <hunter|survivors> 35.

## Candidate ที่ไม่รับ: Normal Osman Dorm
ทดสอบเพิ่มเวลา no-contact return เป็น 27s (ยังช้ากว่า Hard 19s) กับ seed35–37 แบบจับคู่จริง; 35 L4→L4 ตี5→3 เวลาในภาพ127.25→104.5s, 36 L3→L3 ตี11→13 เวลาในภาพ180→136.75s, 37 D2→L3 ตี13→10 เวลาในภาพ149.5→146.5s. W0/D1/L2→W0/D0/L3; ไม่รับและไม่เปลี่ยน runtime.
