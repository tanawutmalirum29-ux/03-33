# Hard Osman · Hospital Standard — การนำทางไปยัง echo ที่เห็นจริง

ฐาน PR #177 `6e67ab630b19e174c38a06295b6d815b108daf69`. [audit ก่อนหน้า](../hospital-osman-portal-audit-jan2/README.md) พบการเปลี่ยนเงื่อนไข portal ไม่มีผลจริง. ตรวจ actual decision ในโลกภาพ: block42/44 มีเวลา 75/76 วินาทีรวมที่ไม่มี echo เข้าระยะมองเชิงต่อสู้ 5.4m หรือ trail. Block44 ตรวจต่อในโลก snapshot ที่ถูกต้อง พบ 11 samples (.25s) ที่ echo ถูกเรนเดอร์จริง มุมด้านหน้า 45°, LOS ชัด ชั้น/โลกเดียวกัน ระยะ 5.4–20m; block45 ไม่มี. ไม่ใช้พิกัดซ่อนหรือข้ามโลก.

Candidate20m เฉพาะ Hard Standard solo4 ในโลกภาพ: ใช้ navigation-only scan ทุก .45s ไปยังจุด echo ที่เห็นจริงโดยเงื่อนไขเดียวกัน; เดินตาม collider เดิม ไม่เพิ่ม combat sight, ระยะตี, ความเร็ว, คูลดาวน์ หรือกฎโทษหัวใจ. Unit ครอบคลุม hidden/rear/other-world/real-body/downed/range/scope/level. Focused 86/86. คู่จริง seed/start/loadout ตรงกัน.

| ทีมระดับสูง | Block | ผลจากมุมทีมระดับสูง 20m | หนี | catches host |
|---|---:|---|---:|---:|
|Hard hunter|44|L→D|3→2|11→11|
|Hard hunter|45|D→D|2→2|7→7|
|Hard hunter|46|L→D|3→2|13→15|
|Hard hunter|47|L→L|3→4|10→7|
|Expert survivors|46|D→D|2→2|11→11|
|Expert survivors|47|W→W|3→3|5→5|

Block44: echo เข้าระยะมองจริง 0→4 samples, ล้มในภาพ 0→1, deferred damage จริง 0 ทั้งสอง; จึงไม่อ้างว่าทำหัวใจจริงลด. สี่เกมฝั่ง Hard สูงกว่า: 0W/1D/3L→0W/3D/1L, escapes11→10, catches41→40, มีผลถดถอย block47 และไม่มีชัยชนะเพิ่ม **ไม่รับ candidate20m**.

ลองจำกัดระยะเดิมของ Hard ที่ 12m (block44 มี echo ที่เห็นจริงระยะประมาณ9m ช่วงหลัง) ไม่เปลี่ยนอย่างอื่น. ผล Hard hunter block44 L3→L4 catches11→7; block45/46/47 ผลเหมือน base ทุก metric ที่บันทึก. ไม่รับ candidate12m เพราะถดถอยและไม่เพิ่มเป้าหมาย. คืน runtime และ test เดิมทั้งหมด. ไม่รวม main. ไม่เปลี่ยนกฎหัวใจที่เจ้าของยังไม่ได้ยืนยัน.

[20m pairs](pairs-20m.json), [12m pairs](pairs-12m.json), [20m patch](candidate-20m.patch), [12m patch](candidate-12m.patch) (candidate patches unified=0, ใช้ git apply --unidiff-zero), [observer patch](observer.patch) และ [observer](observer.mjs) เพื่อ QA เท่านั้น. ไม่ทำสมมติฐานระยะเดิมซ้ำ. งานถัดไปควรตรวจการวางแผนเส้นทางค้นห้องในโลกภาพกับการเลือกจังหวะถ่ายตามข้อมูลที่เห็นจริง แยกทดสอบจากกฎการโจมตี.
