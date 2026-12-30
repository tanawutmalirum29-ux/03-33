# ตรวจผู้ล่า Standard 4v1 ทั้ง 6 ตัว 3 คู่ระดับ + แก้เอเวลิน

Baseline source303 (tree 38ac4afe830f8df87990305495945d184c411ab6; docs-only successor runtime เดิม) 36 เกมจริง: 6 ผู้ล่า × 2 แมพ × 3 คู่ระดับ, seed block1 เดียวกัน, เปิร์ก silent/composure คงที่. ไม่ปน Full 8v2 หรือเปิร์ก Echo. เป้าหมายยังเป็น Normal vs Easy ≥60%, Hard vs Normal ≥60%, Expert vs Hard >80%, ไม่มีการปรับเกณฑ์หรือค่าความเร็ว/ระยะตี.

| คู่ระดับ | หอพัก W/D/L | โรงพยาบาล W/D/L | รวม W/D/L | ชนะ | ตีโดน | เกมจบเวลา |
|---|---|---|---|---:|---:|---:|
| normal | 3/0/3 | 0/3/3 | 3/3/6 | 25.0% | 127 | 0 |
| hard | 5/0/1 | 0/3/3 | 5/3/4 | 41.7% | 148 | 1 |
| expert | 3/0/3 | 1/0/5 | 4/0/8 | 33.3% | 127 | 1 |

ไม่มีระดับใดผ่านเป้าหมายในชุด Standard นี้. การหมดเวลา Hard Evelyn เป็นผลชนะตามกติกา แต่เกิดการค้างเดินผิดปกติจึงต้องแก้ ไม่ถือว่าเป็น AI ที่ดี. Expert Vesper หมดเวลาอีกหนึ่งเกม แต่ไม่มี stall ที่ตรวจพบ. Full 298 มีผู้ล่า Expert 5/6 และ Hard/Hard 5/6; เพิ่มระดับผู้ล่าที่ seed เดิมเปลี่ยน Hospital1414 เสมอ→ชนะ และ Dorm1415 ชนะ→แพ้, อีก 4 ผลเดิม. Full ผ่านเป้า absolute แต่ยังไม่ยืนยัน tier delta ของผู้ล่า.

## ผลรายบทบาท (ผู้ล่า W/D/L เป็นคำ)

| ระดับ | แมพ | อาชีพ | ผล | คนหนี | ตีโดน | หมดเวลา | stall สูงสุด (วิ) |
|---|---|---|---|---:|---:|---|---:|
| expert | dorm | warden | survivors | 4 | 7 | False | 3.0 |
| expert | dorm | doll | hunter | 0 | 21 | False | 0.0 |
| expert | dorm | cursedDoll | survivors | 3 | 12 | False | 0.0 |
| expert | dorm | blackout | hunter | 0 | 20 | False | 0.0 |
| expert | dorm | shadow | hunter | 1 | 12 | True | 0.0 |
| expert | dorm | osman | survivors | 4 | 8 | False | 3.0 |
| expert | hospital | warden | survivors | 4 | 6 | False | 3.2 |
| expert | hospital | doll | hunter | 1 | 13 | False | 0.0 |
| expert | hospital | cursedDoll | survivors | 3 | 10 | False | 3.2 |
| expert | hospital | blackout | survivors | 4 | 4 | False | 3.2 |
| expert | hospital | shadow | survivors | 4 | 7 | False | 3.2 |
| expert | hospital | osman | survivors | 4 | 7 | False | 3.0 |
| hard | dorm | warden | hunter | 0 | 19 | False | 0.0 |
| hard | dorm | doll | hunter | 0 | 6 | True | 100.2 |
| hard | dorm | cursedDoll | hunter | 0 | 20 | False | 3.0 |
| hard | dorm | blackout | hunter | 0 | 19 | False | 0.0 |
| hard | dorm | shadow | hunter | 1 | 15 | False | 0.0 |
| hard | dorm | osman | survivors | 4 | 3 | False | 38.0 |
| hard | hospital | warden | survivors | 4 | 7 | False | 0.0 |
| hard | hospital | doll | survivors | 3 | 12 | False | 0.0 |
| hard | hospital | cursedDoll | draw | 2 | 12 | False | 3.2 |
| hard | hospital | blackout | draw | 2 | 12 | False | 3.2 |
| hard | hospital | shadow | draw | 2 | 11 | False | 0.0 |
| hard | hospital | osman | survivors | 4 | 12 | False | 13.8 |
| normal | dorm | warden | survivors | 3 | 10 | False | 0.0 |
| normal | dorm | doll | survivors | 4 | 6 | False | 44.2 |
| normal | dorm | cursedDoll | hunter | 0 | 18 | False | 0.0 |
| normal | dorm | blackout | hunter | 1 | 16 | False | 0.0 |
| normal | dorm | shadow | hunter | 1 | 17 | False | 0.0 |
| normal | dorm | osman | survivors | 3 | 6 | False | 3.2 |
| normal | hospital | warden | survivors | 4 | 2 | False | 3.2 |
| normal | hospital | doll | draw | 2 | 13 | False | 3.2 |
| normal | hospital | cursedDoll | draw | 2 | 13 | False | 3.2 |
| normal | hospital | blackout | survivors | 3 | 9 | False | 3.2 |
| normal | hospital | shadow | draw | 2 | 13 | False | 3.2 |
| normal | hospital | osman | survivors | 4 | 4 | False | 3.0 |

## แก้ route ของเอเวลิน source312

Normal Dorm Standard 4v1: ยืนบนบันได A กลาง flight ไม่มี node สำหรับเลือก patrol ต่อ (ตำแหน่ง -19.98,-8.06,F2). ใช้ fallback ไป landing เดิมของเกมเมื่อไม่มี route/เป้าหมาย, ไม่วาร์ป. Hard Dorm Standard 4v1: ติดใกล้ขอบเฟอร์นิเจอร์ (-1.38,8.49,F3), net displacement ต่ำแม้ระบบบอกเดิน; เมื่อไม่มีเป้าหมายที่เห็น ใช้เส้นทางสั้นด้านข้างที่ตรวจ collision และวัดระยะ route ไป waypoint สาธารณะหรือเสียงที่ได้ยินจริง, จึงกลับไปเดินตาม route ปกติ. ไม่อ่านตำแหน่งผู้รอดชีวิตที่ซ่อนอยู่.

| คู่เดิม | W/D/L | หนีได้ | hits | clock end | stall สูงสุด (วิ) |
|---|---|---:|---:|---:|---:|
| normal | 2/0/4 → 2/0/4 | 14 → 13 | 73 → 78 | 0 → 0 | 44.25 → 3.0 |
| hard | 5/1/0 → 5/1/0 | 2 → 2 | 94 → 110 | 2 → 1 | 100.25 → 8.0 |

แต่ละระดับ 6 paired seed (block1 ที่พบปัญหา rerun บน integrated source312 + fresh blocks0,2..5 จาก candidate307/308; สอง fixes อยู่คนละ rank จึงแยกผลได้). Normal block1 แพ้ 4 คนหนี 6 hits stall44.2s → แพ้ 3 คนหนี 13 hits ไม่มี stall; block0 stall28s →0s. Hard block1 clock-end ชนะ 6 hits stall100.2s → ชนะจบด้วยการล่า 22 hits, ไม่หมดเวลา, stall สูงสุด8s. อีกห้า Hard ผลเท่าเดิมทุกเกม. ไม่ได้เพิ่ม win-rate ที่นับแบบเดิม แต่คุณภาพชัยชนะดีขึ้นจริง.

ข้อมูลรายเกมและ SHA256 ของ raw JSON: [raw-hunter-standard-303-312.json](raw-hunter-standard-303-312.json). ต้องรัน matrix หลังรวมทุก fix ใหม่ก่อนอ้างว่าระดับใดผ่าน. รายงานแต่ละชุดแยกแหล่งข้อมูล ไม่ปนรุ่น.

Integrated source312 Full suite 1904/1905; failure เดิม test/game.test.js:32 Normal Warden mask=2 order310,311,308 stage=water goal0,3.5. Focus stair fixture 4/4.
