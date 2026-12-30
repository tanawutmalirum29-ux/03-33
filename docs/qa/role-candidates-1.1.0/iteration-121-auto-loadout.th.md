# Source121 — ครบ 36 เกมจริง Expert vs Hard auto loadouts
Runtime 1eed1254bff0edd8bb3c01b5fe2b123e8b982ae1 tree 1e3ac430a54593c85e171dcd3c556243c7968ec8.
ครบ 36/36 (Vesper หนึ่งเกมใช้ diagnostic source เดียวกัน เก็บ payload เกมครบและแยกส่วน observer ไว้ใน archive รอบก่อน).
35/36 JSON ตรงกับ 119 ทุกค่า. ต่าง Vesper Dorm Expert hunter เสมอ→ชนะ (หนี2→1, ตี5→14). ตามกติกาเดิมไม่รวม draw เป็น win.
| ฝั่ง | หอพัก | โรงพยาบาล | รวม | เสมอ | แพ้ |
|---|---:|---:|---:|---:|---:|
| Expert survivors | 4/6 | 4/6 | 8/12 (66.7%) | 2 | 2 |
| Expert hunter | 4/6 | 1/6 | 5/12 (41.7%) | 4 | 3 |
| Hard control (ผู้รอดชีวิต) | | | 6/12 | 5 | 1 |
ผู้ล่าเพิ่มจาก 3/12 ณ source115 เป็น 5/12; ยังไม่ถึง 80%. ไม่เปลี่ยนกติกาหรือเกณฑ์.
Unit เต็ม 1759/1760 ผ่าน ไม่ข้าม, 302.831s. Fail เดิม legacy classic test/game.test.js:32 mask2 order310,311,308 stage water goal0,3.5 แพ้จริง; ไม่เลี่ยงเกณฑ์. Direct build สำเร็จ ZIP 1,780,021 bytes ตรวจ CRC41 entries ผ่าน. ไม่อ้างผลมือถือจริง.
Staged 1728 contacts/chase/juke และ 288 skill opportunities ครบแล้ว. Expert 16/18 อาชีพสำเร็จ >80%, Nara และ Vesper ยัง 6/8; Vesper k0/k2 hospital เลือกตีธรรมดาและโดนจริง ไม่ใช่ skill success; ยังนับไม่ผ่านตามเกณฑ์เดิม. Nara k2/k3 hospital เริ่มถ่ายแต่ไม่ครบ. Full fixed กำลังเสร็จ.
