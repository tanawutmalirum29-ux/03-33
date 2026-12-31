# น็อกซ์ Hard/Expert: เดินออกจากช่วงกลางบันไดหอพัก

ฐาน source441 GitHub `5c91a6fb10d9147b8294f7b6629b596ceb7c0175` (runtime source440). จาก 72 เกมใหม่พบ Nox Hard block21 ค้างบนช่วงกลางบันได F2 x19.98,z-9.7 และ Expert block21 F2 x-19.97,z-11.17. จุดกริดปกติไม่มีเซลล์กลางเที่ยวบันได; ถ้าไม่มี roam จึงยืนค้าง. ใช้ fallback ทางขึ้น/ลงเดิมของ Warden เฉพาะ Nox Hard/Expert Standard solo ที่ไม่มี roam และอยู่บนบันไดจริง. เดินลง/ขึ้นปกติ ผ่าน collision จริง ไม่เคลื่อนย้ายทันที ไม่อ่านผู้เล่นที่ซ่อน ไม่เพิ่มความเร็วหรือสกิล.

ผลทดสอบ 9 คู่ seed เดียวกัน (18 เกมจริง):
- Hard hunter blocks21–23: ชนะ/เสมอ/แพ้ 2/0/1 เท่าเดิม, คนหนี 6→4, ตีหัวใจ 35→44. block21 ชนะเดิม หนี1→0, ตี17→19, stationary 126.75→1.50 วิ; block23 แพ้เดิม หนี4→3, ตี2→9, stationary 36→15.25 วิ.
- Expert hunter blocks21–23: 1/1/1→1/2/0, คนหนี7→5, ตีหัวใจ41→43. block21 แพ้ 4→เสมอ 2, stationary 45.25→5.25 วิ.
- Expert survivors vs Hard Nox blocks21–23: ชนะ 3/3 เหมือนเดิม ทุกผล JSON ตรงกัน; ไม่ทำให้คน Expert ที่ชนะเดิมสูญเสียชัยชนะในชุดนี้.
- อีก 6 คู่ JSON เหมือนเดิมทั้งหมด. ผลยังไม่ใช่การผ่านเป้า Expert >80%.

เทสต์เฉพาะ 3/3: สองจุดจริง Nox Hard/Expert และ Warden เดิม, host เดินจนออกจากบันไดทุกกรณี ไม่กระโดดตำแหน่ง.

รันซ้ำ `node scripts/check-current-role-tier.mjs hard normal dorm 3 hunter 21`; เปลี่ยนระดับเป็น expert/hard และฝ่ายเป็น hunter/survivors ตามชุด. ผลดิบย่อ (ไม่รวม trace รายวินาที): ทั้งเก้า JSON ในโฟลเดอร์นี้.

เทสต์ทั้งโปรเจกต์ 1932/1933; ข้อเดิม classic dorm mask2 water.
