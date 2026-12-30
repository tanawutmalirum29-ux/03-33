# คำสั่งให้ AI ตัวถัดไปทำงานต่อ · 03:33 v1.1.0

ทำงานต่อใน [PR #174](https://github.com/tanawutmalirum29-ux/03-33/pull/174) สาขา `codex/role-benchmarks` เปิด PR ไว้ให้เจ้าของตรวจตามคำสั่งล่าสุด ห้ามรวมเข้า `main` หรือเผยแพร่เกมจนกว่าเจ้าของจะสั่ง อ่าน [ผลที่บันทึกไว้](role-benchmarks-1.1.0.md) ก่อน ห้ามนับเกมที่รันไม่จบเป็นแพ้หรือชนะ

## สถานะล่าสุด — 30 ธันวาคม 2569, รอบ 160 (12:41 น.)

**ห้ามรวม main / deploy จนกว่าเจ้าของจะสั่ง**. เป้าหมายคงเดิม แยก win/draw/loss, ไม่ลดเกณฑ์. Expert auto Standard ยืนยัน source137 ครบ36/36 แล้ว; lower Standard auto ยืนยัน source144 ครบ72/72; fixed/varied/Full ยังเป็น source121 จนกว่าจะมีการรัน revision ล่าสุดแยกครบ:

| ชุดจริง | คนระดับสูงกว่าชนะ | ผีระดับสูงกว่าชนะ |
|---|---:|---:|
| Expert vs Hard, Standard, auto major + recommended minor | 8/12 (66.7%) | 5/12 (41.7%) |
| Expert vs Hard, Standard, fixed | 9/12 (75%) | 7/12 (58.3%) |
| Hard vs Normal, Standard, auto | 9/12 (75%) | 4/12 (33.3%) |
| Normal vs Easy, Standard, auto | 11/12 (91.7%) | 4/12 (33.3%) |
| Expert vs Hard, Full 8v2 | 5/6 (83.3%) | 6/6 (100%) |
| Expert vs Hard, varied 1v1/2v1/5v1/6v2 | 3/8 (37.5%) | 7/8 (87.5%) |

- [source121 auto](role-candidates-1.1.0/iteration-121-auto-loadout.th.md), [fixed + 1,728 ปะทะ + 288 skill](role-candidates-1.1.0/iteration-121-full-report.th.md), [72 เกมระดับล่าง source144](role-candidates-1.1.0/iteration-144-lower-auto-full.th.md), [Full](role-candidates-1.1.0/iteration-121-full8v2-complete.th.md), [varied](role-candidates-1.1.0/iteration-121-expert-varied-team.th.md).
- 16/18 อาชีพ Expert ผ่าน skill >80% จาก staged เดิม (นารา/เวสเปอร์ 6/8 ยังไม่ผ่าน); ห้ามนับการตีธรรมดาแทนสกิลในตัวเลขนี้.
- [source126](role-candidates-1.1.0/iteration-126-lilith-hospital-scope.th.md) รับเฉพาะ Hospital Standard Expert survivor counter ของลิลิธจากสัญญาณสลับร่างที่มองเห็นจริง; 4 นัด Hospital ชนะ 2 เท่าเดิม เสมอเพิ่ม1 แพ้ลด1.
- [source129](role-candidates-1.1.0/iteration-129-hospital-exit-coordination.th.md) ประสานเปิดทางหนี Large 6v2 และถอยจากประตูเมื่อเห็นผู้ล่า Compact solo. ไม่เปลี่ยนกฎหรือค่าสเตตัส.
- [source132](role-candidates-1.1.0/iteration-132-dorm-runner-pinned-beam.th.md) ไค Expert solo หอพักเพิ่มงาน39→42, คะแนน +9.83%, skill2→6 ใน 5 นัด; ชนะ2/5 เท่าเดิม. Final replay 6/6 exact, unit1765/1766 legacy fail เดิม, skip0, build ผ่าน. Candidate133 ออสมันกำลังทดสอบ.
- [source137](role-candidates-1.1.0/iteration-137-osman-hearing-scope.th.md) Expert Osman Hospital Standard 4v1 เฉพาะ Hearing/alertEar/resilient; 6 auto คู่เสมอ1→3, ตี39→54, หนี20→17, ชนะ0 เท่าเดิม. Fixed Silent2/2 exact หลังจำกัด scope; final unit1768/1769 classic legacy fail เดิม skip0, build CRCผ่าน.
- [source144](role-candidates-1.1.0/iteration-142-144-vesper-exit-visible.th.md) Normal Vesper Hospital Standard เฉพาะท้ายเกม เดินตามสิ่งที่ human projection เห็นจริง ไม่เพิ่มระยะโจมตี; 6 คู่ เสมอ1→2 ตี47→52 คะแนน+11.63%, ชนะ0 เท่าเดิม. Combined3/3, focused65/65, buildผ่าน, final unit1771/1772 legacy fail เดิม skip0. Source137 auto Expert ครบ36/36 ดูรายงานรายอาชีพด้านล่าง. Lower source144 ครบ72/72.
- [source147 Warden Hard Hospital](role-candidates-1.1.0/iteration-146-147-blood-minor.th.md): auto minor ฟังละเอียด + รอยโลหิต เฉพาะ Standard4v1; 4 คู่ชนะ0→1 เสมอ0→1 หนี14→10 ตี35→44, actual auto4/4 exact, focused18/18 buildผ่าน unit1772/1773 legacy fail เดิม. Cross-tier Expert คนเจอ Hard Warden ชนะ→แพ้ หนี4→0; Hard/Hard แพ้ผู้ล่า→เสมอ. ต้องแก้ Expert คนต่อ ไม่ลด Hard. Vesper/Osman ไม่รับจากผลถดถอยบางคู่. [ทดลองอีธาน148](role-candidates-1.1.0/iteration-148-engineer-target-trial.th.md) ไม่รับ skill0 เท่าเดิม. [ประสานงาน149](role-candidates-1.1.0/iteration-149-engineer-team-trial.th.md) ไม่รับ เพราะเกมตรงเดิม.
- [source156 Normal Warden](role-candidates-1.1.0/iteration-152-156-normal-warden.th.md) Hearing + alertEar/bloodhound Hospital Standard4v1, 4 คู่ชนะ1→2 หนี10→7 ตี42→55; actual auto4/4, focused21/21 buildผ่าน full unit pending. [วิเคราะห์ผู้ล่า 18 เกม](role-candidates-1.1.0/iteration-155-hunter-audit.th.md) เผยจุดอ่อนการค้นหา.
- [source160 ฟีเจอร์เจ้าของ](role-candidates-1.1.0/iteration-160-requested-features.th.md): เสียงทำภารกิจ 5 ม., เปิร์กหลักพริบตา 4 ม./120 วิ ใช้ระหว่างง้างตีและข้ามเฉพาะสิ่งกีดขวางที่กำหนด, ไม้พับแนวนอนตามภาพที่เจ้าของอนุมัติ. Final build CRC41 ผ่าน, unit และ actual match ใหม่ยังต้องตรวจ.
- [Source137 Expert auto 36/36 รายอาชีพ](role-candidates-1.1.0/iteration-137-auto-full.th.md): คน 8/12 ผี5/12 เท่าเดิม (34/36 exact). [Lower source144 ครบ72/72](role-candidates-1.1.0/iteration-144-lower-auto-full.th.md) คน Normal 11/12, Hard 9/12; ผีทั้งสอง 4/12. 70/72 JSON ตรง source121; source147 เปลี่ยน Warden Hard เฉพาะ Hospital Standard เท่านั้น ผล cross-tier แยกรายงาน.
- Unit source121 1759/1760 ไม่ข้าม; legacy classic `test/game.test.js:32` ยังไม่ผ่านจากเสียชีวิตจริง. ต้องแยกจากผล QA ใหม่ ไม่อ้างว่า unit ทั้งหมดผ่าน. Build ผ่าน. ผลทั้งหมด host simulation ไม่ใช่ iPad/เครือข่ายจริง.

งานต่อ: ใช้ผลจาก source ที่ตรง tree เท่านั้น; resume ไฟล์ที่ขาด; ตรวจรอบรวมใหม่หลังเลือกนโยบายผู้ล่า/ผู้รอดชีวิตจาก holdout หลาย seed. ฝั่งผีโรงพยาบาล Hard และ Expert ยังเป็นปัญหาหลัก. อย่าบังคับนาราถ่ายหรือเวสเปอร์ใช้สกิลเพื่อทำตัวเลข ถ้าการเล่นจริงจะแย่ลง. แยก fixed และ auto จากกัน และแยก 4v1/Full/varied. ห้ามรวม main เอง.

## ประวัติ — 30 ธันวาคม 2569, รอบ 31

**ห้ามรวม main / deploy จนกว่าเจ้าของจะสั่ง**. เป้าหมายเดิมยังไม่ผ่าน: ปกติ vs ง่าย และยาก vs ปกติ ≥60% ทั้งสองฝั่ง; ผู้เชี่ยวชาญ vs ยาก >80% ทั้งสองฝั่ง. วัดชนะจริง, สกิล, จู๊ค/ปะทะ, คะแนนรายตัวแยกกัน. ผลเสมอไม่ใช่ชนะ.

| ชุดทดสอบที่จบครบ | คนผู้เชี่ยวชาญชนะ | ผีผู้เชี่ยวชาญชนะ |
|---|---:|---:|
| รอบ 21 Standard กติกาเดิม | 7/12 (58.3%) | 10/12 (83.3%) |
| รอบ 21 Full 8v2 18 เกม (ก่อนชุบตัวเอง) | 2/6 (33.3%) | 6/6 (100%) |
| รอบ 25 Standard เปิร์กคงที่ หลังเพิ่มชุบตัวเอง | 9/12 (75%) | 3/12 (25%) |
| รอบ 25 Standard เปิร์กแนะนำ | 7/12 (58.3%) | 4/12 (33.3%) |

รอบ 26–27 แก้ออสมันให้ภาพถ่ายใช้หัวใจและสถานะล้ม ณ ตอนถ่าย เวลาตายค้างในภาพ และสลับดูออสมันในโลกภาพได้. คนผู้เชี่ยวชาญชนะออสมันยาก 4/4 ในชุดคู่ล่าสุด (กลุ่มตัวอย่างจำกัด). รอบ 29 แก้ติดไล่วนในหอพักสำเร็จ 6/6 สถานการณ์จริง. รอบ 30 แก้เลือกชุบเพื่อนเทียบเวลาชุบตัวเอง: เกม 4 คู่ก่อน/หลังชนะเท่าเดิม 4/4 กู้ชีพ 15/17 → 17/17 หมดเวลาล้ม 2 → 0; ไม่ใช่ผลเพิ่มอัตราชนะ. รอบ 31 ทดสอบการค้นห้องโรงพยาบาลจากสถานที่ที่ผีไปถึงจริง 84/84 เฉพาะด้าน และกำลังจำลอง 6 คู่เกมเต็ม.

- [รอบ 25 เปิร์กคงที่และคะแนนรายอาชีพ](role-candidates-1.1.0/iteration-25-fixed-full.th.md)
- [รอบ 21 Full 8v2](role-candidates-1.1.0/iteration-21-full-8v2/report.th.md)
- [รอบ 27–29 ออสมันและการไล่วน](role-candidates-1.1.0/iteration-27-29-paired-results.th.md)
- [รอบ 31 เปิร์กแนะนำครบ 36 เกมและผลกู้ชีพ 8 เกม](role-candidates-1.1.0/iteration-31-results.th.md)
- [Checkpoint ข้อมูลดิบล่าสุด (แยก source tree)](role-candidates-1.1.0/iteration-31-checkpoint.tar.gz)

กติกาล่าสุดจากเจ้าของ: ชุบตัวเอง 15 วิ ทำได้ 2 ครั้งในสามครั้งแรกที่ล้ม ครั้งที่สี่ตาย, ทดเปอร์เซ็นต์ให้เพื่อนชุบขั้นต่ำ 1 วิ, วางไม้โดนผีจริงจึงได้คะแนน, รักษาแสงที่จ่ายสิทธิ์แล้วครบเวลา, จู๊คหน้าต่าง/ไม้จริง, ภาพถ่ายแยกโลกตามที่ระบุ. ไม่ย้อนกติกาเพื่อปรับตัวเลข. การทดสอบล่าสุดเป็น host headless; ยังไม่ยืนยัน iPad/เครือข่ายจริง.

### วิธีทำงานต่อจาก checkpoint ล่าสุด
เทียบ source tree ของโฟลเดอร์กับ revision ที่รันจริงก่อนนำผลมาใช้ ห้ามนำไฟล์รอบ 21/25 มาป้อนเป็นรอบ 31. รอบ 31 source tree `42a3d93c83b60b74163d9ad1d57c5ef18a4b57af` มีการทดสอบเฉพาะด้าน 84/84; เมื่อเกมคู่โรงพยาบาลจบ คัดลอกเฉพาะไฟล์ JSON ที่จบสมบูรณ์จาก tree เดียวกันเข้าสู่โฟลเดอร์ full suite แล้วใช้:
```sh
ROLE_RESOURCES=1 ROLE_WINDOWS=1 ROLE_OSMAN=1 node scripts/check-bot-roles.mjs --resume <โฟลเดอร์ผลรอบ31> 2
```
ตรวจข้อมูล raw ทั้งหมดก่อนรายงาน ชุด lower-tier/varied/Full ของรอบใหม่ยังต้องทดสอบแยก. ถ้าตรง revision ไม่ได้ ให้ใช้ข้อมูลเดิมเป็นประวัติเท่านั้น.

## 1. วิธีเก็บ baseline ดั้งเดิม (ก่อนรอบ 12; ไม่ใช่สถานะล่าสุด)

- ใช้พฤติกรรมเกมที่ commit `d0444e1` ตรวจด้วย `git diff d0444e1 -- src` ต้องไม่มีความเปลี่ยนแปลงของเกมเมื่อใช้ผลเดิม ถ้าเกมเปลี่ยน ให้แยกสำเนาสาขาเดิมสำหรับเก็บผลก่อนปรับ
- ถ้าอยู่เครื่องเดิม ให้ตรวจ `/workspace/scratch/role-run` ก่อน อาจมีเกมจบเพิ่มหลังบันทึก หากยังรันอยู่ให้ใช้ผลที่จบแล้วเมื่อเสร็จ ห้ามรันซ้อนในโฟลเดอร์เดิม ไฟล์เปล่าและไฟล์ที่ยังเขียนอยู่ใช้ไม่ได้
- เครื่องใหม่ให้ดึงสาขา PR ใช้ Node.js และติดตั้งแพ็กเกจตาม lockfile รันจากรากโครงการตามนี้ โฟลเดอร์ผลลัพธ์แยกจาก Git และคัดลอกเฉพาะไฟล์ที่ตรวจแล้ว คำสั่ง `--resume` จะรันเฉพาะไฟล์ที่ขาด

```sh
out="$(mktemp -d)"
cp docs/qa/role-data-1.1.0/*.json* "$out/"
node scripts/check-bot-roles.mjs --resume "$out" 4
node --test test/{role-metrics,expert-bots,bot-levels,arena-osman,bot-arena,round-outcome,round-outcome-hospital}.test.js
```

หากหยุดกลางคัน ให้ใช้โฟลเดอร์เดิมกับ `--resume` อีกครั้ง เมื่อครบแล้วใช้ `node scripts/check-bot-roles.mjs "$out"` เพื่อตรวจและสร้างรายงานซ้ำโดยไม่แข่งใหม่

## 2. ตรวจผลและรายงานภาษาไทย

1. ตรวจ 36 เกมเต็มแบบ 4 คนต่อ 1 ผี บนสองแมพ แมพละ 6 ชุด ชุดละ 3 เกม สลับคนผู้เชี่ยวชาญ ผีผู้เชี่ยวชาญ และยากเจอยาก โดยใช้ตัวละคร จุดเกิด เปิร์ก และค่าเริ่มสุ่มตรงกัน ต้องนับเสมอไว้ในตัวหาร
2. ตรวจการปะทะ 1,728 ครั้ง รวมยากเจอยาก 576 ครั้ง และด่านสกิล 288 ครั้ง แยกการเริ่มใช้กับผลสำเร็จ ไครอสที่ยังไม่โดนตีให้แสดงจำนวนครั้งที่ไม่มีโอกาสคืนหัวใจด้วย
3. เปิด `report.html` ตรวจทั้งมือถือและเดสก์ท็อป สลับแมพ ฝั่ง และตัวละครทั้ง 18 ตัว อัปเดตผลใน Markdown และส่ง HTML พร้อม CSV ทั้งสี่ไฟล์และข้อมูลดิบให้ผู้ใช้ เก็บผลทดสอบก่อนปรับแยกจากหลังปรับ
4. แยกเกณฑ์ **ชนะมากกว่า 80%** **สำเร็จรายสถานการณ์มากกว่า 80%** และ **คะแนนเพิ่มจากยากเจอยากมากกว่า 80%** ออกจากกัน ระบุจำนวนตัวอย่างจริง ห้ามอ้างว่าเก่งขึ้น 80% เมื่อหลักฐานยังไม่พอ

## 3. ตรวจจุดอ่อนที่พบแล้วพัฒนาต่อ

- นาราเล็ง 8 ครั้งแต่ถ่ายไม่จบในสถานการณ์ถูกไล่ ตรวจเวลาที่เล็งต่อเนื่อง ระยะปลอดภัย การเสียแนวสายตา และจังหวะยอมยกเลิกเพื่อหลบ เทียบกับการถ่ายเมื่อปลอดภัย
- เวสเปอร์สำเร็จ 3/8 และน็อกซ์ 5/8 ตรวจการอ่านทาง การยกเลิกสกิลเมื่อเป้าหมายเปลี่ยนทิศ และจังหวะออกจากเงาหรือพรางตัวเพื่อโจมตี
- คนมือเปล่าระยะ 1.25 เมตรหลบได้ 41/144 ผีเจอคนมีของครบตีโดน 20/144 ตรวจจังหวะหลอกตี การเปลี่ยนทิศ การรอยันต์หมด และการเลือกเป้าหมาย ตรวจออสมันแยกการเข้ากล้องจากการทำดาเมจในโลกภาพ
- ปรับการตัดสินใจจากข้อมูลที่ตัวละครรับรู้ได้ตามปกติ รักษากติกา ความเร็ว ระยะตี คูลดาวน์ และระดับง่ายถึงผู้เชี่ยวชาญ ทดสอบซ้ำด้วย `--run` ในโฟลเดอร์ใหม่ทุกครั้งที่เปลี่ยนพฤติกรรมเกม ตรวจผลถดถอยและรายงานข้อจำกัดของกลุ่มตัวอย่าง

## สถานะย้อนหลัง · รอบ 12 (29 ธันวาคม 2569)

ไม่ต้องนำผลจากรอบ 11 และ 12 ไปปนกัน ทั้งสองรุ่นมีต้นฉบับระบุในรายงานและรวบรวมผลก่อน/หลังเป็นคู่เดิม

| ชุดทดสอบเกมเต็ม | ผู้รอดชีวิตชนะ | ผู้ล่าชนะ |
|---|---:|---:|
| ผู้เชี่ยวชาญ vs ยาก Standard 4v1 · รอบ 12 | 3/12 (25%) | 7/12 (58.3%) |
| ปกติ vs ง่าย Standard 4v1 · รอบ 12 | 10/12 (83.3%) | 7/12 (58.3%) |
| ยาก vs ปกติ Standard 4v1 · รอบ 12 | 6/12 (50%) | 8/12 (66.7%) |
| ผู้เชี่ยวชาญ vs ยาก Compact/Large หลายทีม · รอบ 12 | 4/16 (25%) | 14/16 (87.5%) |
| ผู้เชี่ยวชาญ vs ยาก Full 8v2 · รอบ 11 (รุ่นเก่า) | 0/6 (0%) | 5/6 (83.3%) |

ผล **ยังไม่ถึงเป้าครบทุกคู่ระดับ** ผลเสมอและเกมที่ไม่สำเร็จไม่ถูกนับเป็นชนะ

- [รอบ 12 Standard 36 เกม, 1,728 ปะทะ, 288 ด่านสกิล](role-candidates-1.1.0/iteration-12-full-report.th.md)
- [รอบ 12 ไต่ระดับ 72 เกมเต็ม](role-candidates-1.1.0/iteration-12-adjacent-full.th.md)
- [รอบ 12 ด่านปะทะทั้งสามคู่ระดับ 864 ครั้ง](role-candidates-1.1.0/iteration-12-adjacent-screen.th.md)
- [รอบ 12 เกมทีมหลายขนาด 48 เกม, 16 ชุดทีม](role-candidates-1.1.0/iteration-12-varied-team.th.md)
- [รอบ 11 Full 8v2 18 เกมจริง](role-candidates-1.1.0/iteration-11-full8v2-complete.th.md)
- [รอบ 12 unit/integration 1,632/1,641 ผ่าน, 9 ปัญหาเดิม](role-candidates-1.1.0/iteration-12-full-unit.th.md)

ลำดับแก้ต่อ: เส้นทางติดไม้พับและกำแพงโรมันจริง การกระจายทีม/ทางหนี โรงพยาบาลที่คนเสียชีวิตก่อนถึงช่วงท้าย และการเอาตัวรอดใน Compact กับทีม 6 คนเจอผู้ล่าสองตัว ต้องเก็บผลเดิมและผลหลังปรับแยกกัน ห้ามปรับความเร็ว/ระยะตี/คูลดาวน์ หรือข้อมูลที่ตัวละครไม่สามารถรู้ตามกติกาเพื่อทำให้ตัวเลขสูงขึ้น

## สถานะล่าสุด · 30 ธันวาคม 2569 เวลา 07:15 น.

PR #174 / v1.1.0 ยังไม่รวม main ตามคำสั่งเจ้าของ. **ห้ามสรุปว่าผ่านครบ** หรือปนข้อมูลจากคนละรุ่น/คนละชุดเปิร์ก. ผลข้างล่างเป็นเกมเต็มแบบจับคู่จริง (เสมอไม่ใช่ชนะ); ตัวเลขเป็นอัตราชนะ ไม่ใช่ความคืบหน้าโครงการ.

| รุ่น / เงื่อนไข | ผู้รอดชีวิตชนะ | ผู้ล่าชนะ |
|---|---:|---:|
| source68 Expert vs Hard Standard 4v1 fixed | 10/12 (83.3%) | 7/12 (58.3%) |
| source68 Expert vs Hard Standard 4v1 major แนะนำเท่านั้น | 6/12 (50%) | 4/12 (33.3%) |
| source68 Normal vs Easy Standard fixed | 12/12 (100%) | 3/12 (25%) |
| source68 Hard vs Normal Standard fixed | 12/12 (100%) | 4/12 (33.3%) |
| source81 Normal vs Easy Standard auto major + minor แนะนำ | 11/12 (91.7%) | 4/12 (33.3%) |
| source81 Hard vs Normal Standard auto major + minor แนะนำ | 9/12 (75%) | 4/12 (33.3%) |
| source86 Expert vs Hard Standard auto major + minor แนะนำ | 7/12 (58.3%) | 2/12 (16.7%) |
| source77 Expert vs Hard Compact/Large หลายทีม | 3/8 (37.5%) | 7/8 (87.5%) |
| source65 Expert vs Hard Full 8v2 | 5/6 (83.3%) | 6/6 (100%) |

ล่าสุด source86 เพิ่มกลยุทธ์ออสมัน Hard Standard 4v1 เท่านั้น (7 คู่ ชนะ0→3, คนหนี24→16; ยืนยันซ้ำพร้อมเปิร์กแนะนำจริง seed31016 จากแพ้เป็นเสมอ คนหนี4→2, ตี2→14). Unit 1,746/1,747, build ผ่าน, ไม่ข้ามเทสต์; fail เดิม test/game.test.js:32 route legacy ผู้เล่นแพ้จริง mask2 water. ยังคงเกณฑ์เดิม.

- [source68 fixed: 36 เกม 1,728 ปะทะ 288 ด่านสกิล](role-candidates-1.1.0/iteration-68-fixed-full-report.th.md)
- [source68 major แนะนำ](role-candidates-1.1.0/iteration-68-recommended-full-report.th.md)
- [source68 ladder fixed 72 เกม](role-candidates-1.1.0/iteration-68-adjacent-full.th.md)
- [source81 ladder auto+minor 72 เกม พร้อมคะแนนรายอาชีพและเปิร์กจริง](role-candidates-1.1.0/iteration-81-auto-loadout.th.md)
- [source77 Compact/Large 24 เกม](role-candidates-1.1.0/iteration-77-varied-team.th.md) · [ประสานทางหนีทีมคู่](role-candidates-1.1.0/iteration-77-compact-pair.th.md)
- [source65 Full 8v2 18 เกม](role-candidates-1.1.0/iteration-65-full8v2-complete.th.md)
- [source81 ลิลิธ Normal](role-candidates-1.1.0/iteration-81-lilith-holdout.th.md) · [source86 ออสมัน Hard](role-candidates-1.1.0/iteration-86-osman-hard-photo.th.md) · [ยืนยัน auto loadout](role-candidates-1.1.0/iteration-86-auto-osman-replay.th.md)
- [source86 Expert vs Hard auto+minor 36 เกม แยกอาชีพและเปิร์กจริง](role-candidates-1.1.0/iteration-86-auto-loadout.th.md)
- [source86 full unit](role-candidates-1.1.0/iteration-86-combined-unit.th.md)
- [การทดลองที่ปฏิเสธ: หนีหลังชุบ 6v2](role-candidates-1.1.0/iteration-88-rescue-relocation.th.md) · [Quiet ของลูเซียนเมื่อมี minor แนะนำ](role-candidates-1.1.0/iteration-89-magician-minor-holdout.th.md)

ลำดับถัดไป: ทำให้ผู้ล่า Standard โดยเฉพาะโรงพยาบาลถึงเป้า, คน Compact เดี่ยว/6v2 และด่านสกิลนารา/เวสเปอร์ที่ยังไม่ถึงเกณฑ์. เก็บ baseline ทุกครั้งและตรวจ seed ใหม่ก่อนนำกลยุทธ์เข้าเกม. ทดสอบ auto Expert+Hard แยก 36 เกมด้วย `node scripts/run-expert-auto-loadout.mjs --resume <ผลลัพธ์ของ source เดียวกัน> 3 1` และรายงานด้วย `python scripts/report-auto-loadout.py <ผล> <ปลายทาง> <label> --suite expert`. สำหรับ Normal/Easy+Hard/Normal ใช้ `scripts/run-adjacent-auto-loadout.mjs` และ `--suite lower`. ห้ามนำ JSON จากคนละ source มารวมแล้วเรียกว่าเป็นการทดสอบ source เดียวกัน.

07:30 ICT: candidate94 น็อกซ์ Hard Standard hospital 4v1 ใช้วาร์ปห้องตามสกิลเดิมจากเบาะแสสาธารณะ. เกม auto 4 คู่ ชนะ 0→2 เสมอ 4→2 คนหนี 8→6 ตี 45→57 วาร์ปจริง 23; [รายงานและ raw](role-candidates-1.1.0/iteration-94-nox-hard-warp.th.md). Expert คงเดิมเพราะ trial กว้างผลถดถอย. เกณฑ์รวมยังไม่ผ่าน.

07:43 ICT: source98 เปลี่ยน auto major เวสเปอร์ Expert เฉพาะ Hospital Standard 4v1 เป็น Fear. 6 คู่ ชนะ0→1 เสมอ2→4 แพ้4→1 ตี59→76; actual auto replay 2/2 ตรงผล. [รายงาน](role-candidates-1.1.0/iteration-98-vesper-major-holdout.th.md). Source94 unit1748/1749 build ผ่าน, fail legacy เดิม. 108 เกม source94 อยู่ระหว่างรันเพื่อวัดทั้งสามระดับแยกกัน; ยังไม่รวม main.

07:51 ICT: source94 auto Expert 36/36 เกม 6/12 คน (50%) ผี 2/12 (16.7%) ไม่ถึงเป้า; [รายงานรายอาชีพ](role-candidates-1.1.0/iteration-94-auto-loadout.th.md). การปรับ Nox Hard ทำให้เกม Expert คนโรงพยาบาลหนึ่งชุดจากชนะเป็นเสมอ; ไม่ลดความสามารถกลับเพื่อให้เปอร์เซ็นต์ผ่าน. Vesper source98 ยังอยู่คนละชุด. [แก้ fixture สติ](role-candidates-1.1.0/iteration-100-sanity-fixture.th.md) โดยไม่แก้ runtime หรือเกณฑ์; full source100 กำลังรัน.

07:56 ICT: แยกรูปร่าง pin ตำแหน่งนาฬิกาอาถรรพ์จากเควสพลาดโดยไม่เปลี่ยนเกม [รายงานและภาพ geometry ก่อน/หลัง](role-candidates-1.1.0/iteration-103-pin-silhouette.th.md); focused9/9. Browser/iPad จริงยังไม่ได้ตรวจ.

08:00 ICT: source94 auto ระดับล่างครบ 72 เกม: Normal/Easy คน11/12 (91.7%), ผี4/12 (33.3%); Hard/Normal คน9/12 (75%), ผี4/12 (33.3%) โดยหอพักผี Hard 4/6 (66.7%) โรงพยาบาล 0/6. [รายงานและ raw](role-candidates-1.1.0/iteration-94-lower-auto-loadout.th.md). เป้าระดับล่างฝั่งคนผ่าน แต่ผียังไม่ผ่าน; ไม่ถือเสมอเป็นชนะ. source100 unit 1748/1749, skip0, sanity fixture ผ่าน, legacy route เดิมยัง fail; source100 เริ่ม suite ก่อนล็อก RNG รอบที่สอง; focused ของ revision ใหม่ 4/4.

08:11 ICT: source103 auto Expert 36/36 เกม คน 6/12=50% ผี 2/12=16.7% เสมอ7 (เดิม6). มีเกมเดียวเปลี่ยนจริงเทียบ source94 คือ Vesper Expert Hospital แพ้→เสมอ หนี4→2; อีก 35 ผล JSON ตรงทุกฟิลด์. [รายงาน](role-candidates-1.1.0/iteration-103-auto-loadout.th.md). ช่างไฟ Hope ผ่านสัญญาณ Dorm 4 คู่ แต่ Hospital holdout มีถดถอย; กำลังยืนยัน actual auto เฉพาะ Dorm. GateEcho Nox หนี2→0 ชนะ แต่ตัวอื่นถดถอย จึงต้อง holdout เฉพาะ Nox.

08:12 ICT: source105 Hope ช่างไฟ Expert Dorm Standard 4v1 auto เท่านั้น. 4 คู่ชนะ3→4 หนี12→14, actual auto replay 2/2 ตรงทุกฟิลด์; focused40/40. [รายงาน](role-candidates-1.1.0/iteration-105-electrician-auto-replay.th.md). ไม่ใช้โรงพยาบาลเพราะ holdout ถดถอย; ไม่ใช้ข้อมูลฝ่ายตรงข้าม.

08:31 ICT: source105 **fixed** ครบ 36/1,728/288 เกมจริง Expert คน9/12 (75%) ผี7/12 (58.3%), หอพักคน6/6 ผี5/6, โรงพยาบาลคน3/6 ผี2/6. [รายงานครบรายอาชีพ](role-candidates-1.1.0/iteration-105-fixed-full-report.th.md); fixed ไม่ปะปน auto. Source105 unit1750/1751 build ผ่าน, Full 8v2 11/18+ กำลังรัน. Lilith Revenge 4 คู่ชนะ0→1 เสมอ1 คงเดิม กำลังยืนยัน auto; Nara parallel ไม่รับเพราะ skill ไม่เพิ่มและถูกตี.

08:33 ICT: source108 แนะนำ Revenge ลิลิธ Expert Standard Hospital 4v1 เท่านั้น ผ่าน initial+holdout 4 คู่ ชนะ0→1 (หนี12→9, ตี40→51) และ actual auto replay2/2 ตรงทุกฟิลด์สำคัญ. [รายงาน](role-candidates-1.1.0/iteration-108-lilith-auto-replay.th.md). ไม่เปลี่ยน Vesper/Osman ที่ผลทดลองถดถอย.

08:50 ICT: source105 Full 8v2 ครบ18/18 (คน 5/6=83.3%, ผี6/6=100%) [รายงาน](role-candidates-1.1.0/iteration-105-full8v2-complete.th.md), source108 auto Expert 36/36 คน7/12=58.3%, ผี3/12=25% [รายงาน](role-candidates-1.1.0/iteration-108-auto-loadout.th.md). นารา Quiet 5 คู่ชนะ2→4, ชุด auto กำลังยืนยัน. ตัดผนังนอก ray ใน candidate110 มีผลเกมเต็ม Standard หนึ่งเกมและ Full หนึ่งเกม JSON ตรงทุกฟิลด์, ตัวละคร ณ 180วิ ตรงกันและ CPU ลดจาก67.32→46.66s; hash สถานะดิบต่าง ต้องวินิจฉัยก่อนรับ ไม่อ้างว่าเทียบตรงทั้งหมด.

08:52 ICT: รับ source110 เร่งตรวจผนังโรงพยาบาล; 16,000 rays เทียบเดิมตรง, 180 วิสถานะทุกฟิลด์ตรงหลัง normalize เฉพาะ salt/nonce สุ่มของ session, CPU ลด 14–31% สองครั้ง และเกมเต็ม Standard + Full 2 เกม JSON ตรงทุกฟิลด์. [หลักฐาน](role-candidates-1.1.0/iteration-110-hospital-profile.th.md). ไม่อ้าง FPS จริง, ไม่เปลี่ยนกติกา.

08:53 ICT: source111 นารา Quiet auto Expert Hospital Standard4v1, actual replay2/2 ตรงทุก JSON, [รายงาน](role-candidates-1.1.0/iteration-111-nara-auto-replay.th.md). รวม source110 performance + source111 เป็น source112, focused7/7. ยังไม่รวม main.

09:03 ICT: source112 actual auto Expert 36/36 คน8/12 (66.7%) ผี3/12 (25%); [รายงาน](role-candidates-1.1.0/iteration-112-auto-loadout.th.md). ผลเปลี่ยน 2 JSON จาก source108 ทั้งคู่ Nara เปิร์ก Quiet; อีก34 ตรงเดิม. Unit1752/1753 skip0 build CRC ผ่าน, fail legacy เดิม. เจอต้นเหตุออสมันยืนนิ่งจริง: กลางบันไดไม่มี grid start ขณะเปลี่ยนเป้าประตูเปิด ไม่ใช่ cooldown/กล้อง; [รายละเอียด](role-candidates-1.1.0/iteration-113-osman-gate-trial.th.md). Candidate114 กำลังตรวจ.
