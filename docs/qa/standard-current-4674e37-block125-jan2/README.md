# Standard 4v1 — ทดสอบซ้ำชุดใหม่บน runtime 4674e37

72 เกมจริง seed block125, 6 ผู้ล่า × 2 แมพ × 3 คู่ระดับ × 2 ฝั่งระดับสูง. เปิร์กหลัก/เล็กแนะนำจริงทั้งสองทีม. 12 คนครบทุกกลุ่ม กลุ่มละคนละสองเกม. ไม่ใช่ paired comparison กับ block35 (seed/ทีมต่างกัน). ไม่รวมเสมอเป็นชนะ; Normal/Easy และ Hard/Normal ≥60%, Expert/Hard >80%.

|แมพ|ระดับสูง|ฝั่งสูง|W/D/L|ชนะจริง|เกณฑ์|
|---|---|---|---|---:|---|
|dorm|normal|hunter|3/0/3|50.0%|ยังไม่ถึง|
|dorm|normal|survivors|5/0/1|83.3%|ผ่าน|
|dorm|hard|hunter|3/2/1|50.0%|ยังไม่ถึง|
|dorm|hard|survivors|4/0/2|66.7%|ผ่าน|
|dorm|expert|hunter|3/0/3|50.0%|ยังไม่ถึง|
|dorm|expert|survivors|3/2/1|50.0%|ยังไม่ถึง|
|hospital|normal|hunter|0/2/4|0.0%|ยังไม่ถึง|
|hospital|normal|survivors|6/0/0|100.0%|ผ่าน|
|hospital|hard|hunter|1/3/2|16.7%|ยังไม่ถึง|
|hospital|hard|survivors|5/1/0|83.3%|ผ่าน|
|hospital|expert|hunter|1/2/3|16.7%|ยังไม่ถึง|
|hospital|expert|survivors|3/1/2|50.0%|ยังไม่ถึง|

รวม 37/13/22 ชนะ 51.4% ผ่าน 4/12 กลุ่ม; ยังไม่มี Expert กลุ่มใดผ่าน >80%. ผล Dorm Expert hunter 3/6, Hospital Expert hunter 1/6; Normal Hospital hunter 0/6.

## ผลรายอาชีพ (เฉพาะฝั่งระดับสูง)

W/D/L ของผู้รอดชีวิตคือผลทีม ไม่ใช่อัตราหนีส่วนตัว; escaped ใน performance คือหนีจริง. คะแนนและผลงานรวมจาก authoritative host. จำนวน swing ใน QA แยก hit/miss/interrupted หากมีข้อมูล; ไม่มี field สกิลไม่ได้อ้างว่าไม่ใช้.

|แมพ|ระดับ|ฝั่ง|อาชีพ|W/D/L|คะแนนรวม|ผลงาน host|
|---|---|---|---|---|---:|---|
|dorm|expert|hunter|warden|0/0/1|1827|chaseSeconds=8.25, downs=5, heartsHit=9, skill=2|
|dorm|expert|hunter|doll|1/0/0|4728|chaseSeconds=63.75, deaths=3, downs=12, heartsHit=19|
|dorm|expert|hunter|cursedDoll|0/0/1|2000|chaseSeconds=19.75, downs=6, heartsHit=9, skill=2|
|dorm|expert|hunter|blackout|1/0/0|5685|chaseSeconds=22.25, deaths=4, downs=12, heartsHit=20, skill=8|
|dorm|expert|hunter|shadow|1/0/0|5057|chaseSeconds=28.25, deaths=3, downs=12, heartsHit=19, skill=5|
|dorm|expert|hunter|osman|0/0/1|3255|chaseSeconds=22.5, deaths=1, downs=9, heartsHit=14, skill=2|
|dorm|expert|survivors|journalist|1/1/0|4882|delaySeconds=7.25, questPercent=933.33, quests=9.33, rescue=2, skill=3, stop=2|
|dorm|expert|survivors|roman|1/0/1|5167|delaySeconds=5.5, escaped=1, exitOpen=1, questPercent=933.33, quests=9, skill=4, stop=3|
|dorm|expert|survivors|runner|2/0/0|3755|delaySeconds=21.5, escaped=2, questPercent=533.33, quests=5.33, rescue=1, skill=3, stop=5|
|dorm|expert|survivors|novice|1/1/0|7825|delaySeconds=4.75, escaped=2, exitOpen=1, questPercent=1366.67, quests=13.67, rescue=2, skill=4, stop=4|
|dorm|expert|survivors|medic|1/1/0|5888|delaySeconds=1.75, escaped=2, exitOpen=2, questPercent=891.67, quests=8.92, rescue=5, stop=2|
|dorm|expert|survivors|blind|1/1/0|6996|delaySeconds=4.25, escaped=2, exitOpen=1, questPercent=1125, quests=11.25, rescue=2, skill=8, stop=3|
|dorm|expert|survivors|guard|2/0/0|7377|delaySeconds=13, escaped=1, questPercent=1375, quests=13.75, rescue=1, skill=5, stop=5|
|dorm|expert|survivors|electrician|0/2/0|4532|delaySeconds=9.5, escapeChase=1, questPercent=825, quests=8.25, rescue=3, stop=4|
|dorm|expert|survivors|psychologist|1/1/0|5369|delaySeconds=9.5, escaped=2, exitOpen=1, questPercent=900, quests=9, rescue=1, skill=2, stop=3|
|dorm|expert|survivors|engineer|1/0/1|5728|delaySeconds=7.75, escapeChase=1, escaped=2, exitOpen=1, questPercent=883.33, quests=8.83, rescue=3, skill=1, stop=5|
|dorm|expert|survivors|magician|0/1/1|3622|delaySeconds=7.25, questPercent=600, quests=6, rescue=2, skill=6, stop=2|
|dorm|expert|survivors|kairos|1/0/1|5209|delaySeconds=19.75, escaped=1, exitOpen=1, questPercent=966.67, quests=9.67, stop=5|
|dorm|hard|hunter|warden|0/1/0|3697|chaseSeconds=8.5, deaths=2, downs=8, heartsHit=14, skill=6|
|dorm|hard|hunter|doll|1/0/0|5027|chaseSeconds=13.5, deaths=4, downs=12, heartsHit=20|
|dorm|hard|hunter|cursedDoll|1/0/0|5745|chaseSeconds=12.25, deaths=4, downs=12, heartsHit=20, skill=9|
|dorm|hard|hunter|blackout|0/1/0|3023|chaseSeconds=6.5, deaths=2, downs=5, heartsHit=11, skill=7|
|dorm|hard|hunter|shadow|1/0/0|5333|chaseSeconds=6.25, deaths=4, downs=12, heartsHit=20, skill=4|
|dorm|hard|hunter|osman|0/0/1|2721|chaseSeconds=5.25, deaths=1, downs=7, heartsHit=12, skill=2|
|dorm|hard|survivors|journalist|1/0/1|7174|delaySeconds=16.75, escaped=1, questPercent=1391.67, quests=13.92, rescue=2, skill=1, stop=3|
|dorm|hard|survivors|roman|1/0/1|5550|delaySeconds=7.25, escaped=1, exitOpen=1, questPercent=1041.67, quests=10.42, skill=2, stop=3|
|dorm|hard|survivors|runner|2/0/0|3761|delaySeconds=3.75, escaped=2, questPercent=600, quests=6, rescue=1, stop=5|
|dorm|hard|survivors|novice|1/0/1|4334|delaySeconds=11.25, escaped=1, exitOpen=1, questPercent=700, quests=7, rescue=1, skill=4, stop=3|
|dorm|hard|survivors|medic|2/0/0|6875|delaySeconds=1.5, escaped=2, questPercent=1300, quests=13, rescue=2, stop=2|
|dorm|hard|survivors|blind|2/0/0|5872|delaySeconds=7, escaped=1, exitOpen=1, questPercent=900, quests=9, rescue=2, skill=11, stop=2|
|dorm|hard|survivors|guard|2/0/0|5050|escaped=2, exitOpen=1, questPercent=900, quests=9, skill=1, stop=2|
|dorm|hard|survivors|electrician|1/0/1|5353|delaySeconds=0.25, escaped=2, exitOpen=1, questPercent=891.67, quests=8.92, rescue=2, stop=4|
|dorm|hard|survivors|psychologist|1/0/1|4159|delaySeconds=16.5, escapeChase=1, escaped=1, questPercent=766.67, quests=7.67, skill=1, stop=3|
|dorm|hard|survivors|engineer|1/0/1|5362|delaySeconds=2.25, escaped=1, exitOpen=1, questPercent=1016.67, quests=10.17, skill=2, stop=2|
|dorm|hard|survivors|magician|1/0/1|3081|delaySeconds=11, questPercent=441.67, quests=4.42, rescue=2, skill=8, stop=2|
|dorm|hard|survivors|kairos|1/0/1|3952|delaySeconds=12.25, escapeChase=1, escaped=1, exitOpen=1, questPercent=650, quests=6.5, rescue=1, stop=4|
|dorm|normal|hunter|warden|0/0/1|1389|chaseSeconds=4.5, downs=4, heartsHit=7, skill=1|
|dorm|normal|hunter|doll|1/0/0|3633|chaseSeconds=16.5, deaths=3, downs=8, heartsHit=15|
|dorm|normal|hunter|cursedDoll|1/0/0|5155|chaseSeconds=7.5, deaths=4, downs=12, heartsHit=19, skill=3|
|dorm|normal|hunter|blackout|0/0/1|1924|chaseSeconds=2, deaths=1, downs=4, heartsHit=7, skill=4|
|dorm|normal|hunter|shadow|1/0/0|5029|chaseSeconds=14.25, deaths=3, downs=12, heartsHit=19, skill=5|
|dorm|normal|hunter|osman|0/0/1|1835|chaseSeconds=2.5, downs=5, heartsHit=10, skill=1|
|dorm|normal|survivors|journalist|1/0/1|6018|delaySeconds=1.5, escaped=1, questPercent=1125, quests=11.25, rescue=3, skill=1, stop=2|
|dorm|normal|survivors|roman|2/0/0|5678|delaySeconds=2.5, escaped=2, questPercent=1066.67, quests=10.67, rescue=1, stop=2|
|dorm|normal|survivors|runner|2/0/0|4130|escaped=2, exitOpen=1, questPercent=700, quests=7, stop=3|
|dorm|normal|survivors|novice|1/0/1|5912|delaySeconds=4.5, escaped=1, exitOpen=1, questPercent=975, quests=9.75, rescue=3, skill=4, stop=4|
|dorm|normal|survivors|medic|2/0/0|5400|delaySeconds=3.25, escaped=2, exitOpen=1, questPercent=900, quests=9, rescue=2, stop=4|
|dorm|normal|survivors|blind|2/0/0|5616|delaySeconds=2, escaped=2, exitOpen=1, questPercent=900, quests=9, skill=8, stop=2|
|dorm|normal|survivors|guard|2/0/0|5730|escaped=2, exitOpen=1, questPercent=1000, quests=10, rescue=1, skill=2, stop=2|
|dorm|normal|survivors|electrician|1/0/1|3721|delaySeconds=0.25, escaped=1, questPercent=700, quests=7, rescue=1, stop=2|
|dorm|normal|survivors|psychologist|1/0/1|3501|delaySeconds=0.25, escaped=1, questPercent=600, quests=6, rescue=2, skill=1, stop=2|
|dorm|normal|survivors|engineer|2/0/0|6178|delaySeconds=0.25, escaped=2, exitOpen=1, questPercent=1075, quests=10.08, rescue=2, skill=2, stop=3|
|dorm|normal|survivors|magician|2/0/0|5553|delaySeconds=1.75, escaped=2, exitOpen=1, questPercent=941.67, quests=9.42, rescue=1, skill=3, stop=2|
|dorm|normal|survivors|kairos|2/0/0|5587|delaySeconds=7.5, escapeChase=1, escaped=2, exitOpen=1, questPercent=983.33, quests=9.83, stop=4|
|hospital|expert|hunter|warden|0/0/1|1495|chaseSeconds=17.25, downs=4, heartsHit=7, skill=2|
|hospital|expert|hunter|doll|0/1/0|3039|chaseSeconds=19.25, deaths=2, downs=8, heartsHit=12|
|hospital|expert|hunter|cursedDoll|0/1/0|4067|chaseSeconds=38.25, deaths=2, downs=11, heartsHit=15, skill=3|
|hospital|expert|hunter|blackout|1/0/0|3760|chaseSeconds=19.75, deaths=3, downs=8, heartsHit=13, skill=4|
|hospital|expert|hunter|shadow|0/0/1|2492|chaseSeconds=25.75, deaths=1, downs=6, heartsHit=10, skill=3|
|hospital|expert|hunter|osman|0/0/1|3176|chaseSeconds=38, deaths=1, downs=9, heartsHit=14, interrupt=1|
|hospital|expert|survivors|journalist|0/1/1|5587|delaySeconds=17.25, escapeChase=2, escaped=1, exitOpen=1, questPercent=1016.67, quests=10.17, skill=1, stop=3|
|hospital|expert|survivors|roman|0/0/2|6766|delaySeconds=20.25, questPercent=1343.33, quests=13.43, skill=3, stop=7|
|hospital|expert|survivors|runner|1/0/1|4962|delaySeconds=8.75, escaped=1, exitOpen=1, questPercent=883.33, quests=8.83, skill=2, stop=5|
|hospital|expert|survivors|novice|0/1/1|6050|delaySeconds=6.5, escaped=2, exitOpen=1, questPercent=1100, quests=11, skill=2, stop=2|
|hospital|expert|survivors|medic|2/0/0|5670|escaped=2, questPercent=1100, quests=11, stop=2|
|hospital|expert|survivors|blind|2/0/0|5765|delaySeconds=21.5, escaped=1, questPercent=1000, quests=10, skill=6, stop=7|
|hospital|expert|survivors|guard|2/0/0|7655|delaySeconds=4.75, escaped=2, exitOpen=1, questPercent=1400, quests=14, skill=3, stop=5|
|hospital|expert|survivors|electrician|1/1/0|4820|delaySeconds=10, escaped=1, exitOpen=1, questPercent=900, quests=9, stop=4|
|hospital|expert|survivors|psychologist|1/1/0|6215|delaySeconds=18.25, escaped=1, exitOpen=1, questPercent=1100, quests=11, rescue=1, skill=4, stop=4|
|hospital|expert|survivors|engineer|1/0/1|6527|delaySeconds=12.25, escaped=1, exitOpen=1, questPercent=1173.33, quests=11.73, rescue=1, skill=4, stop=4|
|hospital|expert|survivors|magician|1/0/1|4276|delaySeconds=18.5, escaped=1, exitOpen=1, questPercent=666.67, quests=6.67, skill=6, stop=4|
|hospital|expert|survivors|kairos|1/0/1|4013|delaySeconds=12.5, escapeChase=1, escaped=1, exitOpen=1, questPercent=616.67, quests=6.17, rescue=2, stop=5|
|hospital|hard|hunter|warden|0/1/0|3224|chaseSeconds=17, deaths=2, downs=7, heartsHit=13, skill=3|
|hospital|hard|hunter|doll|0/1/0|3082|chaseSeconds=16, deaths=2, downs=7, heartsHit=14|
|hospital|hard|hunter|cursedDoll|0/0/1|1780|chaseSeconds=15, deaths=1, downs=5, heartsHit=7|
|hospital|hard|hunter|blackout|1/0/0|4723|chaseSeconds=6.25, deaths=3, downs=9, heartsHit=15, skill=12|
|hospital|hard|hunter|shadow|0/1/0|3572|chaseSeconds=31, deaths=2, downs=9, heartsHit=14, skill=2|
|hospital|hard|hunter|osman|0/0/1|1834|chaseSeconds=16.75, deaths=1, downs=4, heartsHit=9|
|hospital|hard|survivors|journalist|2/0/0|5793|delaySeconds=14, escapeChase=1, escaped=1, exitOpen=1, questPercent=1000, quests=10, rescue=1, skill=1, stop=7|
|hospital|hard|survivors|roman|2/0/0|6734|delaySeconds=4.5, escaped=2, exitOpen=1, questPercent=1180, quests=11.8, rescue=1, skill=2, stop=5|
|hospital|hard|survivors|runner|1/1/0|6200|escaped=2, exitOpen=1, questPercent=1200, quests=12|
|hospital|hard|survivors|novice|2/0/0|5315|delaySeconds=21.5, escaped=1, questPercent=840, quests=8.4, rescue=1, skill=6, stop=9|
|hospital|hard|survivors|medic|1/1/0|5413|delaySeconds=19, escaped=1, questPercent=996.67, quests=9.97, rescue=1, stop=7|
|hospital|hard|survivors|blind|1/1/0|6406|delaySeconds=13.75, escaped=1, exitOpen=2, questPercent=1116.67, quests=11.17, skill=5, stop=4|
|hospital|hard|survivors|guard|1/1/0|6723|delaySeconds=14.5, escaped=1, exitOpen=1, questPercent=1200, quests=12, skill=6, stop=5|
|hospital|hard|survivors|electrician|2/0/0|6725|delaySeconds=20, escapeChase=1, escaped=2, exitOpen=2, questPercent=1183.33, quests=11.83, stop=4|
|hospital|hard|survivors|psychologist|2/0/0|7815|delaySeconds=6.75, escapeChase=1, escaped=2, exitOpen=1, questPercent=1350, quests=13.5, skill=8, stop=3|
|hospital|hard|survivors|engineer|2/0/0|5801|delaySeconds=10.25, escaped=2, exitOpen=1, questPercent=966.67, quests=9.67, skill=4, stop=5|
|hospital|hard|survivors|magician|2/0/0|5570|delaySeconds=10, escaped=2, questPercent=900, quests=9, rescue=1, skill=4, stop=7|
|hospital|hard|survivors|kairos|2/0/0|7106|delaySeconds=8.5, escaped=2, exitOpen=2, questPercent=1266.67, quests=12.67, skill=1, stop=5|
|hospital|normal|hunter|warden|0/0/1|2096|chaseSeconds=18, downs=6, heartsHit=10, skill=2|
|hospital|normal|hunter|doll|0/0/1|1673|chaseSeconds=11.5, downs=5, heartsHit=9|
|hospital|normal|hunter|cursedDoll|0/1/0|3131|chaseSeconds=15.25, deaths=2, downs=8, heartsHit=13|
|hospital|normal|hunter|blackout|0/1/0|2872|chaseSeconds=16, deaths=2, downs=6, heartsHit=11, skill=3|
|hospital|normal|hunter|shadow|0/0/1|1714|chaseSeconds=17, deaths=1, downs=4, heartsHit=7, skill=1|
|hospital|normal|hunter|osman|0/0/1|1118|chaseSeconds=18.75, downs=2, heartsHit=7, skill=1|
|hospital|normal|survivors|journalist|2/0/0|5519|delaySeconds=11.25, escapeChase=1, escaped=2, questPercent=983.33, quests=9.83, stop=6|
|hospital|normal|survivors|roman|2/0/0|7025|delaySeconds=5, escapeChase=1, escaped=2, exitOpen=1, questPercent=1300, quests=13, skill=1, stop=3|
|hospital|normal|survivors|runner|2/0/0|5877|delaySeconds=22.5, escapeChase=2, escaped=2, exitOpen=1, questPercent=900, quests=9, skill=5, stop=6|
|hospital|normal|survivors|novice|2/0/0|7186|delaySeconds=7, escapeChase=1, escaped=2, exitOpen=1, questPercent=1216.67, quests=12.17, rescue=1, skill=5, stop=4|
|hospital|normal|survivors|medic|2/0/0|5622|delaySeconds=7.25, escaped=2, exitOpen=1, questPercent=1000, quests=10, stop=5|
|hospital|normal|survivors|blind|2/0/0|6082|delaySeconds=0.75, escaped=2, questPercent=1100, quests=11, rescue=1, skill=4, stop=1|
|hospital|normal|survivors|guard|2/0/0|6848|delaySeconds=39.25, escapeChase=7, escaped=2, questPercent=1100, quests=11, skill=3, stop=4|
|hospital|normal|survivors|electrician|2/0/0|7362|delaySeconds=0.5, escaped=2, exitOpen=2, questPercent=1400, quests=14, stop=1|
|hospital|normal|survivors|psychologist|2/0/0|5880|escaped=2, exitOpen=2, questPercent=1000, quests=10, skill=4, stop=1|
|hospital|normal|survivors|engineer|2/0/0|6034|delaySeconds=19.5, escapeChase=3, escaped=2, exitOpen=1, questPercent=950, quests=9.5, skill=3, stop=6|
|hospital|normal|survivors|magician|2/0/0|5489|delaySeconds=8, escapeChase=2, escaped=2, questPercent=950, quests=9.5, rescue=1, stop=4|
|hospital|normal|survivors|kairos|2/0/0|6320|escaped=2, exitOpen=1, questPercent=1200, quests=12, stop=2|

[Normal 24 เกม](normal.json) · [Hard 24 เกม](hard.json) · [Expert 24 เกม](expert.json). ระบุ actual scores/skill/attacks/downs/escapes; ไม่รวม Master และ Compact/Large/Full ในตัวอย่างนี้.
