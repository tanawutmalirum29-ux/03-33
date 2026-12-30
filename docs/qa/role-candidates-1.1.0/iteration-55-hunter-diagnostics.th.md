# รอบ 55 — วัดเวลาผู้ล่าในเกมจริง

Observer แบบอ่านอย่างเดียวทุก 0.25 วินาทีหลัง host tick, trace ประมาณทุก 1 วินาที; ตรวจผล 12 เกมตรงกับต้นฉบับทุกค่า (seed, จุดเกิด, เวลา, ผล, คะแนน, คนที่หนี) ไม่ใช้ข้อมูลนี้ใน AI. เวลาที่มีเป้าหมายในสายตาและอยู่ในโหมดเดินไม่รวมการตี/สกิล/สตั้น.

| ระดับ | แมพ | ผู้ล่า | ผล | ตีโดน | วินาที | ลาดตระเวน % | เดินไล่เมื่อเห็น % | ตามเสียง/ร่องรอย % | สตั้น % | หยุดเกิน 3วิ (ตัวอย่าง) |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| expert | hospital | doll | survivors | 11 | 526.6 | 70.8 | 5.0 | 5.0 | 2.8 | 2 |
| expert | hospital | cursedDoll | survivors | 12 | 438.4 | 58.7 | 6.8 | 8.3 | 5.3 | 1 |
| expert | hospital | blackout | hunter | 13 | 527.8 | 71.0 | 4.1 | 5.9 | 3.4 | 1 |
| expert | hospital | osman | draw | 12 | 546.7 | 57.6 | 7.9 | 2.7 | 5.2 | 2 |
| hard | dorm | warden | hunter | 17 | 671.5 | 75.7 | 2.2 | 4.9 | 3.9 | 0 |
| hard | dorm | doll | survivors | 4 | 354.1 | 80.5 | 2.0 | 4.4 | 2.1 | 0 |
| hard | hospital | warden | survivors | 11 | 552.0 | 70.8 | 5.7 | 1.0 | 5.2 | 3 |
| hard | hospital | doll | survivors | 4 | 482.9 | 81.7 | 4.6 | 1.0 | 1.9 | 1 |
| hard | hospital | cursedDoll | survivors | 12 | 511.5 | 72.5 | 4.7 | 4.2 | 4.3 | 3 |
| hard | hospital | blackout | survivors | 2 | 467.2 | 83.3 | 1.2 | 1.0 | 3.3 | 2 |
| hard | hospital | shadow | survivors | 11 | 759.5 | 82.8 | 2.2 | 1.3 | 3.2 | 2 |
| hard | hospital | osman | survivors | 3 | 519.1 | 45.8 | 2.0 | 4.2 | 2.9 | 6 |

## รุ่น55 ทดลองจำห้องที่เดินตรวจแล้ว
ยังไม่เผยแพร่เกมจริง. เฉพาะ Standard โรงพยาบาล; ง่ายไม่เปลี่ยน, ปกติจำ24วิ, ยาก45วิ, ผู้เชี่ยวชาญ75วิค่าเดิม. Focused64/64.

| ระดับ | ผีชนะ | เสมอ | ตีโดน | คนหนี |
|---|---:|---:|---:|---:|
| ยาก vs ปกติ |0/6→0/6|0→0|43→60|22→19|
| ปกติ vs ง่าย |0/6→0/6|0→1|43→41|22→22|

ผียากกำจัดได้จริง 2→5 คน แต่ยังไม่เพิ่มอัตราชนะ. ทดสอบ holdout ด้วย seed block1 ต่อ.

| ระดับ | แมพ | ผู้ล่า | ผล | ตีโดน | วินาที | ลาดตระเวน % | เดินไล่เมื่อเห็น % | ตามเสียง/ร่องรอย % | สตั้น % | หยุดเกิน 3วิ (ตัวอย่าง) |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| hard | hospital | warden | survivors | 9 | 517.2 | 71.7 | 3.7 | 2.3 | 6.0 | 2 |
| hard | hospital | doll | survivors | 11 | 526.8 | 78.8 | 4.2 | 2.3 | 2.2 | 1 |
| hard | hospital | cursedDoll | survivors | 12 | 517.7 | 61.1 | 7.8 | 7.4 | 8.2 | 1 |
| hard | hospital | blackout | survivors | 12 | 583.0 | 74.8 | 3.3 | 1.9 | 5.1 | 2 |
| hard | hospital | shadow | survivors | 10 | 547.5 | 76.1 | 4.1 | 2.1 | 4.7 | 1 |
| hard | hospital | osman | survivors | 6 | 508.1 | 44.0 | 4.8 | 5.1 | 3.5 | 2 |
| normal | hospital | warden | survivors | 7 | 564.1 | 70.1 | 5.1 | 4.2 | 5.7 | 0 |
| normal | hospital | doll | survivors | 8 | 519.5 | 81.4 | 4.2 | 1.2 | 1.6 | 3 |
| normal | hospital | cursedDoll | draw | 16 | 683.3 | 65.8 | 7.8 | 5.5 | 4.7 | 1 |
| normal | hospital | blackout | survivors | 3 | 478.2 | 76.9 | 3.0 | 6.1 | 3.7 | 2 |
| normal | hospital | shadow | survivors | 5 | 490.7 | 77.1 | 4.8 | 1.3 | 5.0 | 1 |
| normal | hospital | osman | survivors | 2 | 531.0 | 48.7 | 1.1 | 4.0 | 1.3 | 4 |

ข้อมูลดิบ [iteration-55-hunter-diagnostics.tar.gz](iteration-55-hunter-diagnostics.tar.gz). ชุด diagnostic แยกจากเกมจริงและไม่มีข้อมูลผู้เล่นจากเซสชันออนไลน์.
ทำซ้ำ: node scripts/check-hunter-bottleneck-matches.mjs hard normal hospital 0 hunter 0. ผลอ้างอิง source52 และ candidate55 (manifest ใน archive). ไม่รวม main.
