# ผลบอทระดับติดกัน — source 235

ตรวจจาก runtime เดียวกับ PR #177 head c118420e199fbae07f0d40451709a915a1a1f8cc (tree 128cef2e304235d9bd1152ac75254c1dc5d56b71). รันจริง 72 เกม, 24 ชุดคู่ (3 แบบต่อชุด: คนระดับสูงกว่า / ผีระดับสูงกว่า / ระดับต่ำทั้งคู่), role/start ตรงกันทั้งสามแบบ. Standard 4v1 สองแมพ, หกทีม, seed block 0, คนใช้ composure และผีใช้ silent เหมือนกันทั้งชุด; ไม่รวม Master (Raven, Velcross, Malphas). ไม่ใช่การทดสอบทุกขนาดทีมและยังไม่ยืนยันผลของเปิร์กอื่น.

คำสั่ง: `node scripts/run-adjacent-role-matches.mjs --resume OUTPUT 3 1`. เกณฑ์เดิมชนะ ≥60% สำหรับ Normal/Easy และ Hard/Normal; Expert/Hard >80% วัดแยก. ไม่นับเสมอเป็นชนะ. [ข้อมูลจริงทั้งหมด](raw-adjacent-235.json)

## ผลระดับ/ฝ่าย/แมพ

| ระดับคู่ | แมพ | ฝ่ายระดับสูง | ชนะ | เสมอ | แพ้ | ชนะ % | คนรอด |
|---|---|---|---:|---:|---:|---:|---:|
| normal | dorm | survivors | 5 | 0 | 1 | 83.3% | 20 |
| normal | dorm | hunter | 2 | 2 | 2 | 33.3% | 11 |
| normal | hospital | survivors | 6 | 0 | 0 | 100.0% | 24 |
| normal | hospital | hunter | 0 | 0 | 6 | 0.0% | 24 |
| normal | รวม | survivors | 11 | 0 | 1 | 91.7% | 44 |
| normal | รวม | hunter | 2 | 2 | 8 | 16.7% | 35 |
| hard | dorm | survivors | 6 | 0 | 0 | 100.0% | 22 |
| hard | dorm | hunter | 4 | 1 | 1 | 66.7% | 8 |
| hard | hospital | survivors | 5 | 1 | 0 | 83.3% | 21 |
| hard | hospital | hunter | 1 | 2 | 3 | 16.7% | 16 |
| hard | รวม | survivors | 11 | 1 | 0 | 91.7% | 43 |
| hard | รวม | hunter | 5 | 3 | 4 | 41.7% | 24 |

Normal/Easy: คน 11/12 (91.7%) ผ่านเกณฑ์รวม, ผี 2/12 (16.7%) ไม่ผ่าน. Hard/Normal: คน 11/12 (91.7%) ผ่านเกณฑ์รวม, ผี 5/12 (41.7%) ไม่ผ่าน. ผีระดับสูงกว่าในโรงพยาบาล Normal แพ้ทั้ง 6 และรอด 4 คนทุกเกม. Hard ในโรงพยาบาลชนะเพียง Warden, เสมอ 2, แพ้ 3.

## ผลควบคุมและความสามารถรวม

| ระดับคู่ | แบบ | คนหนี | หัวใจที่ตีได้ | ล้ม | ตาย | เวลา delay (s) | ช่วย | งานแบบสถิติ |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| normal | control | 44 | 59 | 29 | 4 | 259.75 | 4 | 244.000 |
| normal | survivors | 44 | 53 | 27 | 4 | 162.00 | 7 | 243.000 |
| normal | hunter | 35 | 124 | 70 | 13 | 131.00 | 23 | 241.999 |
| hard | control | 44 | 86 | 47 | 4 | 87.75 | 15 | 241.999 |
| hard | survivors | 43 | 60 | 29 | 4 | 158.50 | 11 | 243.998 |
| hard | hunter | 24 | 161 | 96 | 22 | 172.00 | 37 | 243.002 |

ตัวเลขงาน/เวลาเป็นค่าสถิติที่เกมส่งออก (รวมหลายคน) ไม่ใช่จำนวนเควสเฉพาะตัวหรือเวลารอบทั้งหมด. Normal hunter เพิ่มหัวใจ 59→124 แต่ยังปิดเกมไม่ได้; Hard hunter เพิ่ม 86→161, หนี 44→24. ทั้งสองต้องปรับการเลือกเป้าหมาย/เปลี่ยนการไล่ล่าและการกันทางหนีอย่างถูกกติกา.

## แยกผู้ล่ารายตัว (ระดับสูงกว่า)

| ระดับ | ผี | แมพ | ผล | คนรอด (control → stronger) | หัวใจ | ล้ม | สกิล (สถิติ) | คะแนน |
|---|---|---|---|---:|---:|---:|---:|---:|
| normal | warden | dorm | hunter | 4 → 0 | 20 | 12 | 3 | 5257 |
| normal | warden | hospital | survivors | 4 → 4 | 10 | 7 | 2 | 2265 |
| normal | doll | dorm | survivors | 4 → 3 | 10 | 5 | 0 | 2065 |
| normal | doll | hospital | survivors | 3 → 4 | 8 | 4 | 0 | 1427 |
| normal | cursedDoll | dorm | survivors | 3 → 3 | 8 | 4 | 4 | 2043 |
| normal | cursedDoll | hospital | survivors | 3 → 4 | 15 | 9 | 3 | 3144 |
| normal | blackout | dorm | draw | 4 → 2 | 15 | 9 | 10 | 4256 |
| normal | blackout | hospital | survivors | 3 → 4 | 3 | 2 | 1 | 697 |
| normal | shadow | dorm | hunter | 4 → 1 | 18 | 10 | 3 | 4461 |
| normal | shadow | hospital | survivors | 4 → 4 | 3 | 2 | 0 | 621 |
| normal | osman | dorm | draw | 4 → 2 | 10 | 5 | 1 | 2436 |
| normal | osman | hospital | survivors | 4 → 4 | 4 | 1 | 1 | 633 |
| hard | warden | dorm | hunter | 4 → 1 | 15 | 8 | 4 | 3931 |
| hard | warden | hospital | hunter | 4 → 1 | 16 | 9 | 7 | 4452 |
| hard | doll | dorm | draw | 4 → 2 | 11 | 7 | 0 | 2169 |
| hard | doll | hospital | survivors | 4 → 4 | 10 | 6 | 0 | 1921 |
| hard | cursedDoll | dorm | hunter | 3 → 0 | 19 | 12 | 1 | 5005 |
| hard | cursedDoll | hospital | draw | 4 → 2 | 14 | 7 | 0 | 3091 |
| hard | blackout | dorm | hunter | 4 → 0 | 19 | 11 | 6 | 5253 |
| hard | blackout | hospital | draw | 1 → 2 | 14 | 9 | 9 | 4122 |
| hard | shadow | dorm | hunter | 4 → 1 | 19 | 12 | 2 | 4780 |
| hard | shadow | hospital | survivors | 4 → 4 | 12 | 8 | 0 | 2425 |
| hard | osman | dorm | survivors | 4 → 4 | 5 | 3 | 1 | 1047 |
| hard | osman | hospital | survivors | 4 → 3 | 7 | 4 | 0 | 1651 |

## แยกผู้รอดชีวิตรายตัว (ระดับสูงกว่า)

| ระดับ | อาชีพ | เกม | ทีมชนะ/เสมอ/แพ้ | หนี | งาน | ถ่วงเวลา (s) | ช่วย | สกิล (สถิติ) | คะแนน |
|---|---|---:|---|---:|---:|---:|---:|---:|---:|
| normal | blind | 4 | 3/0/1 | 3 | 19.584 | 13.50 | 1 | 15 | 11803 |
| normal | electrician | 4 | 3/0/1 | 3 | 19.500 | 42.75 | 1 | 0 | 11633 |
| normal | engineer | 4 | 4/0/0 | 4 | 21.917 | 23.75 | 0 | 5 | 13215 |
| normal | guard | 4 | 4/0/0 | 4 | 17.750 | 13.50 | 2 | 10 | 11029 |
| normal | journalist | 4 | 4/0/0 | 4 | 17.000 | 6.75 | 0 | 3 | 9811 |
| normal | kairos | 4 | 4/0/0 | 4 | 18.500 | 3.00 | 0 | 0 | 9894 |
| normal | magician | 4 | 3/0/1 | 4 | 22.500 | 9.50 | 1 | 3 | 12824 |
| normal | medic | 4 | 3/0/1 | 3 | 21.833 | 2.75 | 2 | 0 | 11633 |
| normal | novice | 4 | 4/0/0 | 4 | 19.000 | 12.25 | 0 | 5 | 11347 |
| normal | psychologist | 4 | 4/0/0 | 4 | 24.333 | 1.50 | 0 | 4 | 13175 |
| normal | roman | 4 | 4/0/0 | 4 | 20.417 | 3.00 | 0 | 3 | 11437 |
| normal | runner | 4 | 4/0/0 | 3 | 20.666 | 29.75 | 0 | 6 | 11510 |
| hard | blind | 4 | 4/0/0 | 4 | 21.083 | 6.00 | 4 | 13 | 13146 |
| hard | electrician | 4 | 4/0/0 | 4 | 20.583 | 2.25 | 0 | 0 | 11690 |
| hard | engineer | 4 | 3/1/0 | 2 | 24.166 | 28.75 | 0 | 5 | 12721 |
| hard | guard | 4 | 4/0/0 | 4 | 22.834 | 0.00 | 2 | 6 | 12515 |
| hard | journalist | 4 | 4/0/0 | 4 | 22.000 | 15.75 | 1 | 1 | 12217 |
| hard | kairos | 4 | 3/1/0 | 4 | 17.333 | 5.75 | 0 | 2 | 10137 |
| hard | magician | 4 | 3/1/0 | 3 | 23.250 | 25.75 | 3 | 7 | 13329 |
| hard | medic | 4 | 4/0/0 | 2 | 14.833 | 24.50 | 0 | 0 | 8208 |
| hard | novice | 4 | 4/0/0 | 4 | 20.000 | 1.25 | 0 | 8 | 11484 |
| hard | psychologist | 4 | 4/0/0 | 4 | 19.666 | 21.25 | 0 | 7 | 11414 |
| hard | roman | 4 | 3/1/0 | 4 | 15.000 | 12.00 | 0 | 4 | 9006 |
| hard | runner | 4 | 4/0/0 | 4 | 23.250 | 15.25 | 1 | 3 | 12878 |

สกิลในตารางคือจำนวนที่เกมบันทึก ไม่ใช่อัตราสำเร็จ (ไม่มี denominator การพยายามใช้ใน runner นี้); ไม่สรุปความชำนาญรายตัวจาก 4 เกมต่ออาชีพ และไม่สรุปว่าผ่าน 80% Expert จากชุดนี้. ชุดควบคุมระดับเท่ากันฝ่ายคนชนะ 12/12 (Easy) และ 11/12 (Normal) สะท้อนความไม่สมดุลเบื้องต้นใน Standard 4v1; ต้องเทียบชุดอื่นและเกณฑ์ย่อยด้วย.
