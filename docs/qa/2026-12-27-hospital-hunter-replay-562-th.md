# QA หลังปรับการมองเห็นและไฟฉาย 5 ม. — โรงพยาบาล Draft PR85
Commit d64c32d5c74d4628852dc90b36ac2e8447cbe9a4, tree b6f6d9d877a132f18f4bb411d3081dbeb9d42069, source manifest SHA256 a15d44e712b15af99530ab2dcd06bdd84bde7305db05f37f601e4f5956e8ee28. เทียบผลก่อนปรับ Final Polish f9b7f92421cb6d2cd4d2ef7676c0ea5478febfba. รัน host engine จริง 562 scenario IDs/seed เดิม dt=.05s, ไม่ teleport/บังคับผล. Harness เก่าตรง byte; คัดลอกแยกเพื่อเพิ่มเพียง output game.roundOutcome ที่ host สร้างจริง, ไม่แก้ engine. Source hash ตรวจซ้ำหลังรันผ่าน.
Batch 511 + 51: cloud kill exit137 เนื่องจากทรัพยากรพร้อมงานอื่น; resume เฉพาะ ID ขาดด้วย 3 workers; exit0. รอบ diagnostic ก่อนเพิ่ม outcome 3 รอบไม่นับ. ตรวจ assert-full 512 primary+24 attrition+24 stress+2 paired; ไม่ซ้ำ/ไม่ผสม source. ทุก562 roundOutcome มีค่า, ตรวจ initial roster, จำนวน escape, threshold, hunter roster, early/illegal win, task count, session, resource, category, invalid advance แล้ว **0 violations**.
## ผลเปรียบเทียบจริง
|ชุด|escape เดิม|escape ใหม่|ทีมมนุษย์ชนะ|เสมอ|ผีชนะ|
|---|---:|---:|---:|---:|---:|
|หลัก512|325|322|202|43|267|
|เหลือ1จาก8 (24)|9|11|0|0|24|
|stress24|9|9|7|0|17|
|paired2|2|1|0|0|2|
คะแนนทีมตาม host ใหม่: ผู้รอดหนีได้มากกว่าครึ่งชนะ, เท่าครึ่งเสมอ, ต่ำกว่าครึ่งผีชนะ. Mechanical escape ไม่เท่ากับคะแนนทีม. ผลเก่าก่อนเพิ่มระบบไม่มี score object จึงไม่สร้างตัวเลขชนะทีมเดิมจากการคาดเดา. ใน attrition 8→1 แม้ผู้รอดคนเดียวหนีได้ ทีมมนุษย์ยังแพ้ตาม roster เริ่มต้น8.
หลัก322/512 escape (62.89%) vs325/512 (63.48%); 40 loss→escape,43 escape→loss. เร็วสุด797.05s คงเดิม; mean956.05 vs948.72 (+7.33s), median906.00 vs910.50 (-4.50s). idle เดิม24.77% vs25.63%, gate-only เฉลี่ย0.85 vs1.09s, สูงสุด52.90 vs78.10s. ทั้งหมด562 result เปลี่ยน90, elapsed เปลี่ยน436: ไม่อ้างว่าเท่ากัน. ไม่มีชัยชนะก่อนเกณฑ์ 797s หรือข้ามงาน/เส้นทาง.
|คน|escape เดิม|escape ใหม่|มนุษย์/เสมอ/ผี|mean ใหม่ (s)|idle ใหม่/เดิม %|
|---:|---:|---:|---:|---:|---:|
|1|24|26|26/0/38|1207.58|0.0/0.0|
|2|29|31|11/20/33|1035.54|6.92/7.42|
|3|39|37|21/0/43|930.17|12.22/12.44|
|4|42|40|21/10/33|919.13|23.5/23.4|
|5|48|46|31/0/33|910.42|25.87/27.58|
|6|45|49|27/11/26|913.55|30.72/31.48|
|7|45|45|31/0/33|968.9|26.09/27.57|
|8|53|48|34/2/28|894.22|30.98/31.4|
### Controller
- informed: escape 232/384 (เดิม 238), score {'draw': 34, 'hunter': 211, 'survivors': 139}, mean 970.58s (เดิม 966.23), idle 28.75% (เดิม 29.86).
- native: escape 90/128 (เดิม 87), score {'hunter': 56, 'survivors': 63, 'draw': 9}, mean 918.58s (เดิม 900.81), idle 13.0% (เดิม 12.62).
### Attrition / stress
- บท4: escape 1/8 (เดิม 1), คะแนนทีมผี8/8; ไม่ลดจำนวนงาน64.
- บท7: escape 3/8 (เดิม 1), คะแนนทีมผี8/8; ไม่ลดจำนวนงาน64.
- บท9: escape 7/8 (เดิม 7), คะแนนทีมผี8/8; ไม่ลดจำนวนงาน64.
- fastest-known: escape 5/8 (เดิม 4); score {'hunter': 5, 'survivors': 3}.
- rush: escape 4/8 (เดิม 5); score {'survivors': 4, 'hunter': 4}.
- group: escape 0/8 (เดิม 0); score {'hunter': 8}.
Paired seed132 c4 ยัง escape1542.70s, c7 จากชนะ1169.25s เปลี่ยนเป็นแพ้1126.55s หลังทำคดี64/64; คะแนนทีมผีทั้งคู่. Attrition รวม11/24 escape (เดิม9), earliest859.65s. Stress9/24 escape (เดิม9) earliest837.85s (เดิม938.45), actual score7 survivor/17 hunter.
## หลักฐาน / ข้อจำกัด
all562.jsonl (host score เพิ่ม field roundOutcome), final-summary.json, matched-compare.json, src-manifest.sha256, SOURCE-COMMIT/TREE, round5-{rounds,chapter-time,floor-time,observed-events,task-timings}.csv. Harness observation-only patch + compare-vision5.py ตรวจคะแนนและ seed matched. กลุ่ม informed รู้คำตอบล่วงหน้า, native ใช้ AI ตามเกม, stress deliberate malformed/group. ไม่ใช่ผลเล่นด้วยมือหรือ WebRTC, mobile hardware, network latency. ไม่ได้แก้สมดุลเพิ่มเติม; Draft PR85 ยังไม่ Merge/Deploy.

## ขอบเขตของผลและสถานะ PR ล่าสุด
รายงานนี้ตรวจเฉพาะ commit d64c32d ไม่ใช่ซอร์ส F1 รุ่นที่ปรับต่อมา: ในขณะที่แนบหลักฐาน PR #85 อยู่ที่ 4bd6bee ซึ่งเพิ่มโมเดล/ผัง F1 และเปลี่ยนการเลือกเส้นทางแวะหยิบของของบอทใน hospital-bot.js จึงต้องแยกผลเดิมนี้จากผลตรวจ F1 ล่าสุด ไม่อ้างว่า replay เหล่านี้รับรองซอร์สที่ปรับหลังจากนั้น. ไม่แก้โค้ดรุ่น F1 และไม่ Merge/Deploy.

- [CSV 562 รอบ](hunter-round-replay-data/rounds-562.csv)
- [ผลดิบทุกเหตุการณ์และตารางแยกบท/ชั้น/งาน](hunter-round-replay-data/raw-562-and-breakdowns.zip)
- [ผลเปรียบเทียบ seed ตรงกัน](hunter-round-replay-data/matched-compare.json), [source manifest](hunter-round-replay-data/src-manifest.sha256), [ตัวตรวจคะแนน](hunter-round-replay-data/compare-vision5.py) และ [patch เฉพาะการสังเกต](hunter-round-replay-data/harness-observation-only.patch)
