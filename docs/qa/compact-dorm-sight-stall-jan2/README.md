# แก้บอท Expert หอพัก Compact วิ่งวนเส้นสายตา

ฐาน runtime 9b05a48 / PR177. ทดสอบจริงเดิม block75: ผู้รอดชีวิต Expert 12 อาชีพเจอ Hard ผู้ล่า 6 อาชีพ หมุนคู่หนึ่งต่อหนึ่งทั้งสองแมพ รวม24 เกม. ก่อนแก้ Dorm2/12, Hospital1/12, รวม3/24. Hospital ไม่กระทบจาก patch นี้.

## สาเหตุที่ตรวจซ้ำได้

อีธานพบออสมัน seed137517; งาน7/10, HP2, ไม่ถูกตี, อยู่นอกโลกภาพถ่าย. งาน report ยังเปิดและไม่มีเจ้าของ. เวลา164–752.5s วิ่งสลับพิกัด F2 x−10.150634,z6.502453 กับ x−10.055646,z6.500906 ทุก0.025s (80 ตัวอย่างสลับเห็น/ไม่เห็น 40/40) แต่ความเร็วขณะเดิน3.8 ม./วิ. ตัวตรวจจับ oscillation ถูก reset ผ่านคีย์ seen/last-visible และ stepSurvivor รีเซ็ต motion=0 ก่อนเรียก AI. แก้เฉพาะคีย์อย่างเดียวได้ผลเหมือนเดิมทุกค่า. ใช้ระยะเคลื่อนที่จริงของตัวเองจาก tick ก่อนหน้า (อายุ≤0.10s ชั้นเดียวกัน) และคงคีย์ผู้ล่าคนเดียวระหว่างสายตาขาดชั่วครู่. ไม่มีความเร็วหรือระยะโจมตีเพิ่ม, ไม่อ่านตำแหน่งผีลับ, ไม่ย้ายตัวข้ามสิ่งกีดขวาง.

ผลหลังแก้: เวลาหมด753.025s → หนีได้461.75s, งาน7→10, คะแนน3530→5406; การทำรายงานเริ่มเดินหน้าจริง t195.875s. ไม่พบการวนยาวจุดเดิม. Regression test รัน seed จริงจนงาน ≥8 ก่อน 240s.

## ผลคู่เกม (ไม่รวมเสมอเป็นชนะ)

- Expert block75 ทั้ง12 อาชีพ: W2/L10 → W4/L8; Guard และ Engineer เปลี่ยนแพ้เป็นชนะ, ไม่เสียชัยชนะเดิม. Hospital คง 1/12 ดังนั้นชุด24 เกมเป็น5/24 หลังแก้.
- Expert holdout block76 อีก6 คู่ใหม่: W0/L6 → W2/L4; Runner และ Blind ชนะใหม่. รวม Expert Dorm 18 คู่ W2/L16 → W6/L12 (33.3%, ยังไม่ผ่าน>80%).
- Hard holdout block76 อีก6 คู่ทดลอง: W5/L1 → W4/L2 (Kairos ชนะ→แพ้), จึงไม่รับส่วน Hard. จำกัดแก้จริงเฉพาะ Expert Compact 1v1; Hard, Normal, Easy, หลายคน, แมพอื่น และคนบังคับเองไม่เปลี่ยน.

| block | tier | อาชีพ | ผี | ผลก่อน→หลัง | งาน | เวลา (s) | ใช้จริง? |
|---|---|---|---|---|---|---|---|
| 75 | expert | runner | blackout | hunter→hunter | 9→9 | 306.35→372.3 | ใช่ |
| 75 | expert | medic | shadow | hunter→hunter | 6→9 | 285.975→541.175 | ใช่ |
| 75 | expert | blind | osman | hunter→hunter | 9→9 | 319.975→319.975 | ใช่ |
| 75 | expert | guard | warden | hunter→survivors | 9→10 | 454.325→444.9 | ใช่ |
| 75 | expert | novice | doll | survivors→survivors | 10→10 | 382.8→531.175 | ใช่ |
| 75 | expert | electrician | cursedDoll | hunter→hunter | 8→7 | 281.575→239.45 | ใช่ |
| 75 | expert | journalist | blackout | hunter→hunter | 9→7 | 408.2→222.4 | ใช่ |
| 75 | expert | psychologist | shadow | survivors→survivors | 10→10 | 332.35→403.975 | ใช่ |
| 75 | expert | engineer | osman | hunter→survivors | 7→10 | 753.025→461.75 | ใช่ |
| 75 | expert | magician | warden | hunter→hunter | 9→6 | 304.225→216.725 | ใช่ |
| 75 | expert | roman | doll | hunter→hunter | 6→9 | 289.45→474.325 | ใช่ |
| 75 | expert | kairos | cursedDoll | hunter→hunter | 9→9 | 328.475→328.475 | ใช่ |
| 76 | expert | runner | shadow | hunter→survivors | 9→10 | 753.025→622.575 | ใช่ |
| 76 | expert | roman | cursedDoll | hunter→hunter | 9→9 | 360.7→500.575 | ใช่ |
| 76 | expert | blind | warden | hunter→survivors | 9→10 | 318.475→463.25 | ใช่ |
| 76 | expert | novice | cursedDoll | hunter→hunter | 5→5 | 173.775→173.4 | ใช่ |
| 76 | expert | journalist | shadow | hunter→hunter | 9→6 | 462.475→229.175 | ใช่ |
| 76 | expert | engineer | warden | hunter→hunter | 7→9 | 278.2→361.45 | ใช่ |
| 76 | hard | medic | osman | survivors→survivors | 10→10 | 328.475→328.475 | ไม่ |
| 76 | hard | kairos | blackout | survivors→hunter | 10→7 | 324.55→232.775 | ไม่ |
| 76 | hard | guard | doll | survivors→survivors | 10→10 | 342.575→342.575 | ไม่ |
| 76 | hard | electrician | blackout | survivors→survivors | 10→10 | 335.775→334.825 | ไม่ |
| 76 | hard | psychologist | osman | survivors→survivors | 10→10 | 385.3→385.3 | ไม่ |
| 76 | hard | magician | doll | hunter→hunter | 6→9 | 291.125→415.725 | ไม่ |

[คู่เกม Dorm block75](dorm-pairs-75.json) · [คู่เกมใหม่ block76](dorm-pairs-76.json) · [Hospital block75 เดิม](hospital-block75.json) · [หลักฐานพิกัดจริงก่อน/หลัง](engineer-corner-samples.json). ค่าในผลหลายเกมแตกต่างแม้ outcome เดิม จึงไม่สรุปว่าเก่งขึ้นทุกสถานการณ์.

ตรวจย้อน 2 เกมที่ได้รับผลจาก scope ใหม่ในรายงาน Compact/Large เดิม (block63,64, Expert solo Dorm): ผลแพ้และงาน9/5 เท่าเดิม เวลาจริง351.75→329.65 และ201.875→223.725 วินาที; [ข้อมูลคู่เกม](prior-compact-solo-pairs.json). หน้าตาราง W/D/L เดิมไม่ต้องเปลี่ยนจำนวนชนะ แต่ระยะเวลาเดิมไม่ใช่ runtime ใหม่. Rerun บน checkout ที่ใช้จริง 5 เกม: 4 เกม Expert ที่ชนะเพิ่มตรงผล candidate ทุกค่า และ Hard Kairos ที่ยกเลิกขอบเขต Hard กลับไปตรงฐานทุกค่า.

## ตรวจรับโค้ด

- ชุดทดสอบเต็ม 1,952/1,953 ผ่าน; ล้มเหลวเดิมเพียง Classic Dorm test/game.test.js:32 mask2 order310,311,308 stage water (ยืนยันแล้วว่าเกิดกับ main ก่อน patch). ไม่มี test fail ใหม่. npm run build สำเร็จ exit0; diff-check ผ่าน. ไม่ใช่การยืนยัน physical device หรือ production.
