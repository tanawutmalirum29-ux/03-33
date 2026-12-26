# 03:33 โรงพยาบาลร้าง · ตรวจรับ F1 ผู้ป่วยนอก

[Draft PR #85](https://github.com/tanawutmalirum29-ux/03-33/pull/85) · 27 ธันวาคม 2569 · สาขา `feature/abandoned-hospital` · ยังไม่รวมเข้าโค้ดหลักและยังไม่เผยแพร่

| รุ่น | คอมมิต | สิ่งที่ใช้ตรวจ |
|---|---|---|
| ฐานของ PR | [d64c32d](https://github.com/tanawutmalirum29-ux/03-33/commit/d64c32d5c74d4628852dc90b36ac2e8447cbe9a4) | มี B1 และการปรับระบบผู้ล่าเดิมอยู่แล้ว ใช้เป็นฐานของภาพและการเล่นทุกคู่ในรายงาน |
| ผัง F1 | [3afd252](https://github.com/tanawutmalirum29-ux/03-33/commit/3afd25237db5aa08e33d688cc54d7abb7076f407) | ตำแหน่งอุปกรณ์ ทางรับเปล สีและป้าย กล้อง เสียง การเดิน ทดสอบโฮสต์และรอบเต็ม |
| ภาพล่าสุด | [d7a108e](https://github.com/tanawutmalirum29-ux/03-33/commit/d7a108e3c22f3468b966873950e1fca81349ce95) | เพิ่มฉากกั้น ตาชั่งและเครื่องมือตรวจภายในขอบชนเดิม เก็บภาพใหม่ ทดสอบทั้งโครงการและสร้าง Worker แบบ dry-run |

ไฟล์ที่ต่างระหว่าง 3afd252 และ d7a108e มีเพียง [hospital-opd-models.js](../../src/hospital-opd-models.js) ซึ่งสร้างภาพอุปกรณ์ ตัวจำลองรอบเต็มนำเข้าไฟล์ 51 ไฟล์เหมือนกัน ค่า SHA-256 ของทั้งข้อมูลนำเข้าและบันเดิลตัวจำลองตรงกัน [ตรวจรายการและแฮช](f1-data/engine-check.json) การเปลี่ยนฐานระหว่างทำงานทำให้ต้องเริ่มชุดเทียบใหม่ ข้อมูลทดลองบนรุ่นก่อน `d64c32d` ไม่รวมในรายงานนี้

## ผังและการเดินทาง

[ผังเดิม](f1-evidence/before.svg) · [ผังหลังปรับ](f1-evidence/after.svg) สร้างด้วยพิกัดห้อง พื้นที่อุปกรณ์ ประตูและจุดเดินทางของแต่ละรุ่นบนตารางเดียวกัน ทิศเหนืออยู่ด้านบน

![ผัง F1 หลังปรับ](f1-evidence/after.svg)

- คงกรอบอาคาร 100 × 80 เมตร พื้นที่ 140 × 120 เมตร ความสูง 4.8 เมตร ห้องและพื้นที่ใช้งาน 49 แห่ง บันได 4 แกนที่ขึ้นหรือลงได้ ลิฟต์ 4 ตัว ทางลาด 2 แห่ง ช่องลม 8 จุดและสวิตช์ 49 จุด
- ประตูโฮสต์ 78 บาน ประกอบด้วยบานหลัก 1 บาน หน้าห้อง 48 บาน หลังห้อง 25 บาน และด้านข้างที่ใช้ร่วมกัน 4 บาน ฉากและบานคูหาห้องน้ำที่เพิ่มเป็นชิ้นส่วนคงที่ มีขอบชนและไม่รับคำสั่งเปิดปิด
- คงจุดซ่อน 50 จุด ใต้เตียง 20 ในตู้ 19 ใต้เคาน์เตอร์หรือม้านั่ง 6 หลังม่าน 5 ตัวรถกู้ชีพ F1 ไม่มีจุดซ่อนผูกอยู่ ประตูตู้จริงยังทำงานกับการซ่อนและการตรวจค้น
- จากประตูหน้าเดินตามสีเหลืองไปลงทะเบียน F1-027 แล้วย้อนเข้าโถง F1-009 อ้อมเคาน์เตอร์และที่นั่งไปคัดกรอง F1-006 มีป้ายรอตรวจ 019, 020, 026 แยกจากปีกห้องตรวจและทางรับยา F1-004 เส้นแดงไป ER น้ำเงินไปรังสี ม่วงไปแล็บ ป้ายติดผนังและเสาใช้ผังสาธารณะ ไม่มีข้อมูลผู้เล่นสด
- รถฝั่งตะวันตกย้ายจาก (−27, 47) ไป (−55, −19) ระยะเส้นตรงถึงกึ่งกลาง ER ที่ (−32, −15.5) ลดจาก **62.70 เป็น 23.26 เมตร** ค่านี้แยกจากระยะเดินจริง ด้านท้ายเปิดพื้นที่นำเปลเลียบฝั่งเหนือของทางลาดแล้วเลี้ยวเข้าอาคารที่ (−50, −10) อีกคันยังอยู่ (27, 47) หน้าอาคาร โคมลานย้ายไปยึดรั้วและกันสาดเพื่อไม่ตั้งเสากลางทาง
- โต๊ะที่มีทางผ่านด้านหลังลดความลึกจาก 0.80 เป็น 0.40 เมตร โดยคงขอบสัมผัสด้านหน้าและพิกัดภารกิจ ช่วยให้เดินวนหลังโต๊ะได้ ปรับแนวที่นั่งรอตรวจให้พ้นช่องออกจากจุดซ่อน พื้นที่กลาง F1-029 ผ่านการตรวจทุก 1 องศารอบวงเส้นผ่านศูนย์กลาง 1.50 เมตร เป็นการตรวจการเคลื่อนที่ในเกม ไม่ใช่การรับรองมาตรฐานอาคาร

| แนววัดกว้าง ณ จุดตัวอย่าง (x, z) | ระหว่างขอบชน | ระยะสำหรับศูนย์กลางตัวละครหลังหักรัศมีฝั่งละ 0.23 ม. |
|---|---:|---:|
| ข้างเคาน์เตอร์ (3.32, 5.14) | 2.00 ม. | 1.54 ม. |
| คอทางเดินหลังโถง (0, 12) | 2.83 ม. | 2.37 ม. |
| เอกซเรย์กับ CT (−6.20, −15.50) | 2.33 ม. | 1.87 ม. |
| ปีกห้องตรวจข้างรถเข็นก่อนผลัก (±27, 0) | 3.545 ม. | 3.085 ม. |
| ท้ายรถถึงขอบลาด (−55, −15.20) | 2.50 ม. | 2.04 ม. |
| ทางเข้าห้อง ER เมื่อเปิด (−32, −11.50) | 2.40 ม. | 1.94 ม. |

## ตรวจโฮสต์และเล่นใน Chromium

| รายการ | ผลที่ตรวจได้ |
|---|---|
| การเดินตามคำสั่ง | [246 เที่ยว](f1-data/paths.jsonl) เริ่มที่จุดเกิดโถงกลางในแต่ละฉากทดสอบ ฝ่ายตรงข้ามอยู่ B1 ใช้เส้นทางของเกมและส่งอินพุตเดินทุก 25 มิลลิวินาที ทั้งสองฝ่ายถึง 49 สถานี 50 จุดซ่อน 22 จุดเดินทางและ 2 ประตูรั้ว ผ่านบันได ลิฟต์และทางลาดถึงปลายทาง ผู้เล่นผ่านช่องลมทั้ง 8 จุด ผีถูกปฏิเสธทั้ง 8 จุดตามสิทธิ์ |
| ทางเชื่อมและขอบเขต | เดินผ่านทางหน้าทุกห้อง จุดวาร์ป จุดเกิด หลังห้อง 25 จุด ประตูข้าง 4 บานทั้งสองทิศ รถถึง ER และเส้นสี 11 เส้นทั้งสองบทบาท ตรวจประตูเปิดและปิดครบ 78 บาน ตรวจช่องเดินบนตาราง 5 ซม. ภายในทุกห้อง ไม่มีพื้นที่เดินได้ที่แยกขาดจากใจกลางห้อง ตรวจรอบรั้วทุก 5 ซม. ทั้งเส้นขอบและระยะ ±15 ซม. ไม่พบทางออกนอกรั้ว |
| กล้องและจุดซ่อน | กวาด 24 มุมที่ทางเข้า วาร์ป จุดเกิด สถานี และจุดซ่อน รวม 5,904 แนวต่อกล้อง ผ่านทั้งบุคคลที่สามและผู้ชม แก้การเฉียดมุมเตียงใน ER ด้วยการตรวจตลอดแนวเลนส์ ชุดทดสอบที่มีอยู่ตรวจเข้า ซ่อน ออกครบ 145 จุดทั้งโรงพยาบาลรวม F1 |
| บังคับตามขนาดทีม | ทีม 1–8 คนมีงาน F1 ตามลำดับ 7, 10, 13, 16, 18, 19, 22, 25 งาน ยอดทั้งคดีคง 22–64 งาน เวลา 26:33 หนีเร็วสุดตามกฎ 13:17 คงค่าสถานะและจำนวนทรัพยากรที่มีผลต่อการเล่น |
| งานและการรับช่วง | [130 กรณี](f1-data/contact.jsonl) จัดสถานะงานก่อนหน้าและตำแหน่งเริ่มใกล้โต๊ะ จากนั้นใช้คำสั่งเริ่มและมินิเกมของโฮสต์ครบ 768 ขั้น ตรวจสองข้อมือที่ 5 ค่า progress ต่อขั้น ระยะใกล้สุดของศูนย์ข้อมือถึงระนาบหน้าโต๊ะ 7.11 ซม. ทีมเต็มรับช่วงครบ 25 งานหลังจบขั้นแรก มีรหัสเซสชันใหม่และคำสั่งเก่าไม่ทำให้งานคืบ |
| กล้องวงจรปิดและแสง | ตรวจสวิตช์ 49 จุดทั้งเปิดและปิดผ่านสองบทบาท ทดสอบสถานีก่อนจ่ายไฟและสลับภาพสด 8 ช่องหลังจ่ายไฟ ระยะใช้ 15 วินาที จอประดับและไฟแสดงสถานะไม่เพิ่มสิทธิ์มองเห็นผี |
| ทางหนี | ทดสอบงานเตรียมครบทั้ง 4 ทาง ได้แก่ ประตูหน้า ฉุกเฉิน ลานจอด B1 และเฮลิคอปเตอร์ ตรวจการนับถอยหลังและการปฏิเสธก่อนเวลา รถเข็นตะวันตกย้ายขอบชนจริงจาก x = −27 ไป −29.25 หลังผลัก การผลักก่อนทำคดีไม่ปลดล็อกเส้นทาง |
| เสียงและบานประตู | บานรั้วหน้าและฉุกเฉินเลื่อนตามเวลาโฮสต์ ตรวจมอเตอร์ระหว่างวิ่งและเสียงหยุดเมื่อครบ 15 วินาที วัด [สัญญาณ Web Audio 44.1 kHz](f1-data/web-audio.json) ทั้งสองประตูและการผลักรถเข็นได้ 5 เสียง ค่ากลับศูนย์หลังหยุดและปิดเสียง ไม่มีการบันทึกไมโครโฟน |
| พื้นที่อื่นและของสุ่ม | เทียบข้อมูลผัง B1, F2, RF ทั้งก้อนและโครงห้อง ประตู จุดโต้ตอบ อุปกรณ์ เส้นทาง กล้องและขอบเขต F1 คงเดิม เทียบสถานะเริ่มเกม 8 ขนาดทีม × 4 seed รวม 32 กรณีตรงกัน รวมฟิวส์และไอเทม ทดสอบ [หอพัก 18 คู่](f1-data/regression.jsonl) ผลแพ้ชนะ เวลา จุดเกิด เวลาผีตื่นและการจับตรงกัน |

**รอบเล่นต่อเนื่องในเบราว์เซอร์** เริ่มเกมที่ตำแหน่งเกิดธรรมชาติด้วยอินพุตสคริปต์ มีผู้เล่นและผีที่ควบคุมด้วยอินพุตคนละช่อง ใช้การฉายข้อมูลตามสิทธิ์ของแต่ละฝ่าย ไม่มีการวาร์ประหว่างการเล่น เปิดใบคัดกรองสำเร็จ เดินเข้าปีกฉุกเฉิน ปิดและเปิดประตู ER เดินออกไปที่รถ ลองทางหนีที่ยังล็อก จากนั้นผีลงบันได D จาก F2 ถึง MRI ใช้เวลาเกม 77.15 วินาที เป็นการตรวจช่วงต้นเกมแยกจากรอบเต็มด้านล่าง [ลำดับภาพ](f1-data/play.jsonl) · [ใบคัดกรอง](f1-evidence/high/play-forms.webp) · [ประตู ER ขณะปิด](f1-evidence/high/play-shut.webp) · [ท้ายรถ](f1-evidence/high/play-road.webp) · [ประตูล็อก](f1-evidence/high/play-lock.webp) · [มุมผี](f1-evidence/high/play-magnet.webp)


## ผลทดสอบและข้อจำกัด

- [npm test 672/672](f1-data/tests.txt) บน d7a108e ผ่าน [build](f1-data/build.txt) และ [Worker dry-run](f1-data/worker-dry-run.txt)
- พบว่าบอททีม 4 คน รอบ 266 เห็นยันต์ที่ F1-049 ผ่านช่องประตูแล้วหันไปกลับระหว่างเดินไปห้องยา ทำได้ 19/40 งานก่อนหมดเวลา จำลองการวนตรงจุดเดียวกันได้ทั้งบนฐานเดิมและผังใหม่ แก้ใน [b27046b](https://github.com/tanawutmalirum29-ux/03-33/commit/b27046b1561729095e6e1542b893ee890d6f0070) ให้เลิกอ้อมเฉพาะเมื่อเสียเป้าหมายเดิมซ้ำในบริเวณเดียวกันบน F1 ยังหยิบได้เมื่อเข้าใกล้ ทดสอบกรณีนี้ที่ 25 และ 50 มิลลิวินาทีแล้ว
- ก่อนแก้บอท ทดสอบสปีดรันที่ 25 มิลลิวินาที 4 คู่ ฐานชนะ 2/4 ผังใหม่ชนะ 3/4 ไม่มีผู้ชนะก่อน 797 วินาที ดู [ฐาน](f1-data/before-25.jsonl) และ [ผังใหม่](f1-data/after-25.jsonl) ตัวอย่างเล็กและผลรายคู่เปลี่ยน จึงยังรับรองอัตราชนะเท่าเดิมไม่ได้
- [ภาพฐาน](f1-data/pre.jsonl) และ [ภาพหลังปรับ](f1-data/final.jsonl) เก็บด้วย Chromium 156 และ SwiftShader มีพิกัด กล้อง คำสั่งวาด จำนวนสามเหลี่ยม geometry และ texture ภาพในห้องเปิดไฟเพื่ออ่านอุปกรณ์ มุมสูงตัดใต้เพดาน ภาพ work และภาพเลื่อนประตูจัดสถานะเพื่อตรวจการแสดงผล แยกจากรอบเล่นต่อเนื่อง
- ยังไม่ยืนยัน FPS และหน่วยความจำบนอุปกรณ์จริง ไม่ได้ทดสอบโทรศัพท์จริง ผู้เล่นหลายเครื่องผ่าน WAN หรือยืนยันว่าทุกท่ามือทุกเฟรมปราศจากการทะลุ
- [ทดสอบผัง](../../test/hospital-f1.test.js) · [เดินจากโถง](../../scripts/check-hospital-f1-walks.mjs) · [มินิเกม](../../scripts/check-hospital-f1-actions.mjs) · [เทียบฐาน](../../scripts/check-hospital-f1-regression.mjs) · [ถ่ายภาพ](../../scripts/capture-hospital-f1.mjs) · [เล่นต่อเนื่อง](../../scripts/play-hospital-f1.mjs)

## ตรวจรายห้อง

| ห้อง | รายละเอียด | ภาพจากเกม |
|---|---|---|
| F1-001 รังสีเอกซ์ | แท่นเอกซเรย์ หัวฉาย ฉากตะกั่วและกล่องส่องฟิล์มปอดอยู่ในแนวเดียวกับจุดอ่านเอกสาร | [เดิม](f1-evidence/before/high/F1-001-entry.webp) · [หน้า](f1-evidence/high/F1-001-entry.webp) · [ใน](f1-evidence/high/F1-001-inside.webp) · [ย้อน](f1-evidence/high/F1-001-reverse.webp) · [บน](f1-evidence/high/F1-001-top.webp) |
| F1-002 เวชระเบียน | แยกแนวตู้แฟ้มจากโต๊ะค้นประวัติ จัดเครื่องพิมพ์และรถขนแฟ้มไว้ด้านข้าง | [เดิม](f1-evidence/before/high/F1-002-entry.webp) · [หน้า](f1-evidence/high/F1-002-entry.webp) · [ใน](f1-evidence/high/F1-002-inside.webp) · [ย้อน](f1-evidence/high/F1-002-reverse.webp) · [บน](f1-evidence/high/F1-002-top.webp) |
| F1-003 ธนาคารเลือด | เก็บถุงเลือดและฉลากชั้นในตู้เย็น แสดงอุณหภูมิ มีโต๊ะตรวจและกล่องขนส่ง | [เดิม](f1-evidence/before/high/F1-003-entry.webp) · [หน้า](f1-evidence/high/F1-003-entry.webp) · [ใน](f1-evidence/high/F1-003-inside.webp) · [ย้อน](f1-evidence/high/F1-003-reverse.webp) · [บน](f1-evidence/high/F1-003-top.webp) |
| F1-004 จ่ายยา | แยกช่องรับยาออกจากชั้นจัดยาและโต๊ะเตรียม เข้าถึงจุดรักษาและจุดสุ่มฟิวส์เดิม | [เดิม](f1-evidence/before/high/F1-004-entry.webp) · [หน้า](f1-evidence/high/F1-004-entry.webp) · [ใน](f1-evidence/high/F1-004-inside.webp) · [ย้อน](f1-evidence/high/F1-004-reverse.webp) · [บน](f1-evidence/high/F1-004-top.webp) |
| F1-005 ฉุกเฉิน · ER | ป้าย ER สี่จุด เปลแรกรับ เตียงพร้อมฉากกั้น จอชีพจร ออกซิเจน รถเข็นเวชภัณฑ์และอ่างล้าง เว้นแนวรับเปลกลางห้อง | [เดิม](f1-evidence/before/high/F1-005-entry.webp) · [หน้า](f1-evidence/high/F1-005-entry.webp) · [ใน](f1-evidence/high/F1-005-inside.webp) · [ย้อน](f1-evidence/high/F1-005-reverse.webp) · [บน](f1-evidence/high/F1-005-top.webp) |
| F1-006 คัดกรอง | เก้าอี้วัดความดัน ตาชั่งและอุปกรณ์วัดไข้ จัดป้ายข้อมือบนโต๊ะบันทึก | [เดิม](f1-evidence/before/high/F1-006-entry.webp) · [หน้า](f1-evidence/high/F1-006-entry.webp) · [ใน](f1-evidence/high/F1-006-inside.webp) · [ย้อน](f1-evidence/high/F1-006-reverse.webp) · [บน](f1-evidence/high/F1-006-top.webp) |
| F1-007 ห้องพักเวร | โต๊ะลงชื่อและเครื่องพิมพ์ กระดานเวร ล็อกเกอร์และโซฟาแยกมุมนั่งพัก | [เดิม](f1-evidence/before/high/F1-007-entry.webp) · [หน้า](f1-evidence/high/F1-007-entry.webp) · [ใน](f1-evidence/high/F1-007-inside.webp) · [ย้อน](f1-evidence/high/F1-007-reverse.webp) · [บน](f1-evidence/high/F1-007-top.webp) |
| F1-008 ตรวจวิเคราะห์ | โต๊ะกล้องจุลทรรศน์ หลอดทดลอง สารเคมี เครื่องวิเคราะห์และอ่างล้าง | [เดิม](f1-evidence/before/high/F1-008-entry.webp) · [หน้า](f1-evidence/high/F1-008-entry.webp) · [ใน](f1-evidence/high/F1-008-inside.webp) · [ย้อน](f1-evidence/high/F1-008-reverse.webp) · [บน](f1-evidence/high/F1-008-top.webp) |
| F1-009 ประชาสัมพันธ์ | เคาน์เตอร์ประชาสัมพันธ์ เครื่องออกบัตร จอคิว นาฬิกาและผังที่เสา เว้นจุดเกิดและจุดรับใบคัดกรอง | [เดิม](f1-evidence/before/high/F1-009-entry.webp) · [หน้า](f1-evidence/high/F1-009-entry.webp) · [ใน](f1-evidence/high/F1-009-inside.webp) · [ย้อน](f1-evidence/high/F1-009-reverse.webp) · [บน](f1-evidence/high/F1-009-top.webp) |
| F1-010 CT Scan | เครื่อง CT วงแหวนสั้น เตียงเลื่อน ชุดควบคุม จอสแกนและอุปกรณ์ฉีดสาร | [เดิม](f1-evidence/before/high/F1-010-entry.webp) · [หน้า](f1-evidence/high/F1-010-entry.webp) · [ใน](f1-evidence/high/F1-010-inside.webp) · [ย้อน](f1-evidence/high/F1-010-reverse.webp) · [บน](f1-evidence/high/F1-010-top.webp) |
| F1-011 MRI | อุโมงค์ MRI ลึกขึ้น เตียงตรวจยาว ตู้ควบคุม ชั้นคอยล์ และคำเตือนสนามแม่เหล็ก | [เดิม](f1-evidence/before/high/F1-011-entry.webp) · [หน้า](f1-evidence/high/F1-011-entry.webp) · [ใน](f1-evidence/high/F1-011-inside.webp) · [ย้อน](f1-evidence/high/F1-011-reverse.webp) · [บน](f1-evidence/high/F1-011-top.webp) |
| F1-012 ยืนยันตัวอย่าง | เครื่องปั่นแยก ตู้เย็นขนาดเล็ก รถนำส่งและตู้ตัวอย่างสำรองแยกจากห้องวิเคราะห์หลัก | [เดิม](f1-evidence/before/high/F1-012-entry.webp) · [หน้า](f1-evidence/high/F1-012-entry.webp) · [ใน](f1-evidence/high/F1-012-inside.webp) · [ย้อน](f1-evidence/high/F1-012-reverse.webp) · [บน](f1-evidence/high/F1-012-top.webp) |
| F1-013 ศูนย์อาหาร | โต๊ะพร้อมที่นั่งสี่ชุด ช่องรับอาหาร จุดคืนถาด ตู้เครื่องดื่มและถังขยะ | [เดิม](f1-evidence/before/high/F1-013-entry.webp) · [หน้า](f1-evidence/high/F1-013-entry.webp) · [ใน](f1-evidence/high/F1-013-inside.webp) · [ย้อน](f1-evidence/high/F1-013-reverse.webp) · [บน](f1-evidence/high/F1-013-top.webp) |
| F1-014 งานครัว | เตา เตาอบ ฮูด โต๊ะเตรียม อ่างล้างและตู้เย็น เว้นช่องเข้าตู้ซ่อน | [เดิม](f1-evidence/before/high/F1-014-entry.webp) · [หน้า](f1-evidence/high/F1-014-entry.webp) · [ใน](f1-evidence/high/F1-014-inside.webp) · [ย้อน](f1-evidence/high/F1-014-reverse.webp) · [บน](f1-evidence/high/F1-014-top.webp) |
| F1-015 คลังยา | ลังยา ตู้เย็นและรถขนลัง แยกโต๊ะตรวจสต็อกออกจากช่องจ่ายยาของ F1-004 | [เดิม](f1-evidence/before/high/F1-015-entry.webp) · [หน้า](f1-evidence/high/F1-015-entry.webp) · [ใน](f1-evidence/high/F1-015-inside.webp) · [ย้อน](f1-evidence/high/F1-015-reverse.webp) · [บน](f1-evidence/high/F1-015-top.webp) |
| F1-016 เจาะเลือด | เก้าอี้เจาะเลือดแบบปรับเอน ที่พักแขน หลอดตัวอย่างและกล่องทิ้งของมีคม | [เดิม](f1-evidence/before/high/F1-016-entry.webp) · [หน้า](f1-evidence/high/F1-016-entry.webp) · [ใน](f1-evidence/high/F1-016-inside.webp) · [ย้อน](f1-evidence/high/F1-016-reverse.webp) · [บน](f1-evidence/high/F1-016-top.webp) |
| F1-017 กู้ชีพ | เตียงกู้ชีพ จอชีพจร ออกซิเจน รถเข็นยา และชุดปลดสลักทางหนีฝั่งตะวันตก | [เดิม](f1-evidence/before/high/F1-017-entry.webp) · [หน้า](f1-evidence/high/F1-017-entry.webp) · [ใน](f1-evidence/high/F1-017-inside.webp) · [ย้อน](f1-evidence/high/F1-017-reverse.webp) · [บน](f1-evidence/high/F1-017-top.webp) |
| F1-018 สังเกตอาการ | เตียงเฝ้าดูอาการ ฉากกั้นและจอติดตามพร้อมโต๊ะบันทึก | [เดิม](f1-evidence/before/high/F1-018-entry.webp) · [หน้า](f1-evidence/high/F1-018-entry.webp) · [ใน](f1-evidence/high/F1-018-inside.webp) · [ย้อน](f1-evidence/high/F1-018-reverse.webp) · [บน](f1-evidence/high/F1-018-top.webp) |
| F1-019 รอตรวจทั่วไป | ที่นั่งเป็นแถว บอร์ดคิวทั่วไปและจุดตรวจคิวรถ | [เดิม](f1-evidence/before/high/F1-019-entry.webp) · [หน้า](f1-evidence/high/F1-019-entry.webp) · [ใน](f1-evidence/high/F1-019-inside.webp) · [ย้อน](f1-evidence/high/F1-019-reverse.webp) · [บน](f1-evidence/high/F1-019-top.webp) |
| F1-020 รอรับรถเข็น | ที่นั่งสองกลุ่ม ช่องรถเข็นและใบนัดที่เคาน์เตอร์ | [เดิม](f1-evidence/before/high/F1-020-entry.webp) · [หน้า](f1-evidence/high/F1-020-entry.webp) · [ใน](f1-evidence/high/F1-020-inside.webp) · [ย้อน](f1-evidence/high/F1-020-reverse.webp) · [บน](f1-evidence/high/F1-020-top.webp) |
| F1-021 สุขาชาย | โถปัสสาวะสองจุด คูหา อ่างล้าง กระจกและถังขยะ | [เดิม](f1-evidence/before/high/F1-021-entry.webp) · [หน้า](f1-evidence/high/F1-021-entry.webp) · [ใน](f1-evidence/high/F1-021-inside.webp) · [ย้อน](f1-evidence/high/F1-021-reverse.webp) · [บน](f1-evidence/high/F1-021-top.webp) |
| F1-022 สุขาหญิง | คูหาส่วนตัวสองช่องพร้อมบานเปิดค้าง อ่างคู่และกระจก | [เดิม](f1-evidence/before/high/F1-022-entry.webp) · [หน้า](f1-evidence/high/F1-022-entry.webp) · [ใน](f1-evidence/high/F1-022-inside.webp) · [ย้อน](f1-evidence/high/F1-022-reverse.webp) · [บน](f1-evidence/high/F1-022-top.webp) |
| F1-023 เจาะเลือด · รหัสผล | เก้าอี้เจาะเลือดพร้อมที่พักแขน รถตัวอย่าง เครื่องอ่านฉลากและโต๊ะจับคู่ผล | [เดิม](f1-evidence/before/high/F1-023-entry.webp) · [หน้า](f1-evidence/high/F1-023-entry.webp) · [ใน](f1-evidence/high/F1-023-inside.webp) · [ย้อน](f1-evidence/high/F1-023-reverse.webp) · [บน](f1-evidence/high/F1-023-top.webp) |
| F1-024 ร้านสะดวกซื้อ | ชั้นสินค้า ป้ายราคา ตู้เครื่องดื่ม ตะกร้า และเครื่องคิดเงิน | [เดิม](f1-evidence/before/high/F1-024-entry.webp) · [หน้า](f1-evidence/high/F1-024-entry.webp) · [ใน](f1-evidence/high/F1-024-inside.webp) · [ย้อน](f1-evidence/high/F1-024-reverse.webp) · [บน](f1-evidence/high/F1-024-top.webp) |
| F1-025 ควบคุมกล้อง | จอเฝ้าระวัง แผงควบคุม ชุดบันทึกและตู้เครือข่าย การดูภาพสดใช้สิทธิ์ที่สถานีเดิม | [เดิม](f1-evidence/before/high/F1-025-entry.webp) · [หน้า](f1-evidence/high/F1-025-entry.webp) · [ใน](f1-evidence/high/F1-025-inside.webp) · [ย้อน](f1-evidence/high/F1-025-reverse.webp) · [บน](f1-evidence/high/F1-025-top.webp) |
| F1-026 รอตรวจเฉพาะทาง | กลุ่มที่นั่งเฉพาะทาง จอเรียกคิวและเอกสาร ทางหลังเคาน์เตอร์อ้อมทางขวา | [เดิม](f1-evidence/before/high/F1-026-entry.webp) · [หน้า](f1-evidence/high/F1-026-entry.webp) · [ใน](f1-evidence/high/F1-026-inside.webp) · [ย้อน](f1-evidence/high/F1-026-reverse.webp) · [บน](f1-evidence/high/F1-026-top.webp) |
| F1-027 ลงทะเบียน | ช่องบริการรับผู้ป่วย เครื่องอ่านบัตร คอมพิวเตอร์และจอคิว จุดควบคุมประตูหน้าอยู่ที่สถานีเดิม | [เดิม](f1-evidence/before/high/F1-027-entry.webp) · [หน้า](f1-evidence/high/F1-027-entry.webp) · [ใน](f1-evidence/high/F1-027-inside.webp) · [ย้อน](f1-evidence/high/F1-027-reverse.webp) · [บน](f1-evidence/high/F1-027-top.webp) |
| F1-028 สุขาครอบครัว | สุขาครอบครัวพร้อมชั้นเปลี่ยนผ้า คูหาสองช่องและอ่างคู่ | [เดิม](f1-evidence/before/high/F1-028-entry.webp) · [หน้า](f1-evidence/high/F1-028-entry.webp) · [ใน](f1-evidence/high/F1-028-inside.webp) · [ย้อน](f1-evidence/high/F1-028-reverse.webp) · [บน](f1-evidence/high/F1-028-top.webp) |
| F1-029 สุขารถเข็น | คูหากว้าง ราวจับและอ่างเดี่ยว ทดสอบวงหมุนในพื้นที่กลางห้อง | [เดิม](f1-evidence/before/high/F1-029-entry.webp) · [หน้า](f1-evidence/high/F1-029-entry.webp) · [ใน](f1-evidence/high/F1-029-inside.webp) · [ย้อน](f1-evidence/high/F1-029-reverse.webp) · [บน](f1-evidence/high/F1-029-top.webp) |
| F1-030 โรคทั่วไป | ชุดวัดความดัน ตาชั่งพร้อมเสาวัด เตียงและแฟ้มตรวจทั่วไป | [เดิม](f1-evidence/before/high/F1-030-entry.webp) · [หน้า](f1-evidence/high/F1-030-entry.webp) · [ใน](f1-evidence/high/F1-030-inside.webp) · [ย้อน](f1-evidence/high/F1-030-reverse.webp) · [บน](f1-evidence/high/F1-030-top.webp) |
| F1-031 ติดตามผล | โต๊ะคอมพิวเตอร์ติดตามผล เครื่องตรวจขนาดเล็กและตู้แฟ้ม | [เดิม](f1-evidence/before/high/F1-031-entry.webp) · [หน้า](f1-evidence/high/F1-031-entry.webp) · [ใน](f1-evidence/high/F1-031-inside.webp) · [ย้อน](f1-evidence/high/F1-031-reverse.webp) · [บน](f1-evidence/high/F1-031-top.webp) |
| F1-032 ระบบหายใจ | ภาพปอด จอวัดและเครื่องตรวจระบบหายใจ เว้นทางเชื่อมห้องอายุรกรรม | [เดิม](f1-evidence/before/high/F1-032-entry.webp) · [หน้า](f1-evidence/high/F1-032-entry.webp) · [ใน](f1-evidence/high/F1-032-inside.webp) · [ย้อน](f1-evidence/high/F1-032-reverse.webp) · [บน](f1-evidence/high/F1-032-top.webp) |
| F1-033 อายุรกรรม | เตียงตรวจ แฟ้มผู้ป่วยและตู้แฟ้มภารกิจข้างทางเชื่อม | [เดิม](f1-evidence/before/high/F1-033-entry.webp) · [หน้า](f1-evidence/high/F1-033-entry.webp) · [ใน](f1-evidence/high/F1-033-inside.webp) · [ย้อน](f1-evidence/high/F1-033-reverse.webp) · [บน](f1-evidence/high/F1-033-top.webp) |
| F1-034 หัวใจ · ECG | จอ ECG และสายวัดข้างเตียง พร้อมรถอุปกรณ์และทางออกหลัง | [เดิม](f1-evidence/before/high/F1-034-entry.webp) · [หน้า](f1-evidence/high/F1-034-entry.webp) · [ใน](f1-evidence/high/F1-034-inside.webp) · [ย้อน](f1-evidence/high/F1-034-reverse.webp) · [บน](f1-evidence/high/F1-034-top.webp) |
| F1-035 กุมารเวช | เตียงเด็กมีราว ตาชั่งทารกและลายผนังสีซีด | [เดิม](f1-evidence/before/high/F1-035-entry.webp) · [หน้า](f1-evidence/high/F1-035-entry.webp) · [ใน](f1-evidence/high/F1-035-inside.webp) · [ย้อน](f1-evidence/high/F1-035-reverse.webp) · [บน](f1-evidence/high/F1-035-top.webp) |
| F1-036 ระบบประสาท | เก้าอี้ตรวจระบบประสาท ไฟฉายตรวจ ค้อนรีเฟล็กซ์และจอข้อมูล | [เดิม](f1-evidence/before/high/F1-036-entry.webp) · [หน้า](f1-evidence/high/F1-036-entry.webp) · [ใน](f1-evidence/high/F1-036-inside.webp) · [ย้อน](f1-evidence/high/F1-036-reverse.webp) · [บน](f1-evidence/high/F1-036-top.webp) |
| F1-037 จักษุ | แผ่นทดสอบสายตา เก้าอี้พร้อมโคมและชุดเลนส์ตรวจตา | [เดิม](f1-evidence/before/high/F1-037-entry.webp) · [หน้า](f1-evidence/high/F1-037-entry.webp) · [ใน](f1-evidence/high/F1-037-inside.webp) · [ย้อน](f1-evidence/high/F1-037-reverse.webp) · [บน](f1-evidence/high/F1-037-top.webp) |
| F1-038 หู คอ จมูก | เก้าอี้ตรวจ กล้องส่องพร้อมสายและช่องเก็บเครื่องมือ | [เดิม](f1-evidence/before/high/F1-038-entry.webp) · [หน้า](f1-evidence/high/F1-038-entry.webp) · [ใน](f1-evidence/high/F1-038-inside.webp) · [ย้อน](f1-evidence/high/F1-038-reverse.webp) · [บน](f1-evidence/high/F1-038-top.webp) |
| F1-039 กระดูกและข้อ | แผ่นภาพกระดูก ชุดแขวนขา ไม้ดามและผ้าพัน | [เดิม](f1-evidence/before/high/F1-039-entry.webp) · [หน้า](f1-evidence/high/F1-039-entry.webp) · [ใน](f1-evidence/high/F1-039-inside.webp) · [ย้อน](f1-evidence/high/F1-039-reverse.webp) · [บน](f1-evidence/high/F1-039-top.webp) |
| F1-040 ผิวหนัง | โคมตรวจผิวหนัง เก้าอี้ ถาดและตู้ยาใต้โต๊ะ | [เดิม](f1-evidence/before/high/F1-040-entry.webp) · [หน้า](f1-evidence/high/F1-040-entry.webp) · [ใน](f1-evidence/high/F1-040-inside.webp) · [ย้อน](f1-evidence/high/F1-040-reverse.webp) · [บน](f1-evidence/high/F1-040-top.webp) |
| F1-041 ติดตามผู้ป่วย | เก้าอี้ซักประวัติ จอข้อมูล แฟ้มและอุปกรณ์ติดตามผล | [เดิม](f1-evidence/before/high/F1-041-entry.webp) · [หน้า](f1-evidence/high/F1-041-entry.webp) · [ใน](f1-evidence/high/F1-041-inside.webp) · [ย้อน](f1-evidence/high/F1-041-reverse.webp) · [บน](f1-evidence/high/F1-041-top.webp) |
| F1-042 ทำแผล | เตียงทำแผล โคม รถถาดเครื่องมือและอ่างในแนวเคาน์เตอร์ | [เดิม](f1-evidence/before/high/F1-042-entry.webp) · [หน้า](f1-evidence/high/F1-042-entry.webp) · [ใน](f1-evidence/high/F1-042-inside.webp) · [ย้อน](f1-evidence/high/F1-042-reverse.webp) · [บน](f1-evidence/high/F1-042-top.webp) |
| F1-043 เย็บแผล | เตียงเย็บแผลพร้อมฉากกั้นข้างเตียง โคมหัตถการและโต๊ะสเตนเลส เว้นประตูเชื่อม | [เดิม](f1-evidence/before/high/F1-043-entry.webp) · [หน้า](f1-evidence/high/F1-043-entry.webp) · [ใน](f1-evidence/high/F1-043-inside.webp) · [ย้อน](f1-evidence/high/F1-043-reverse.webp) · [บน](f1-evidence/high/F1-043-top.webp) |
| F1-044 พันแผลและดาม | เก้าอี้พันแผล อุปกรณ์ดาม ตู้เวชภัณฑ์และม้วนผ้า | [เดิม](f1-evidence/before/high/F1-044-entry.webp) · [หน้า](f1-evidence/high/F1-044-entry.webp) · [ใน](f1-evidence/high/F1-044-inside.webp) · [ย้อน](f1-evidence/high/F1-044-reverse.webp) · [บน](f1-evidence/high/F1-044-top.webp) |
| F1-045 เครื่องมือช่าง | แผงเครื่องมือช่างและกล่องอุปกรณ์ งานเชื่อมกับทางหนี B1 อยู่ตามบทเดิม | [เดิม](f1-evidence/before/high/F1-045-entry.webp) · [หน้า](f1-evidence/high/F1-045-entry.webp) · [ใน](f1-evidence/high/F1-045-inside.webp) · [ย้อน](f1-evidence/high/F1-045-reverse.webp) · [บน](f1-evidence/high/F1-045-top.webp) |
| F1-046 วงจรประตู | บอร์ดวงจร ม้วนสายไฟและจุดต่อสายมอเตอร์ประตูหน้า | [เดิม](f1-evidence/before/high/F1-046-entry.webp) · [หน้า](f1-evidence/high/F1-046-entry.webp) · [ใน](f1-evidence/high/F1-046-inside.webp) · [ย้อน](f1-evidence/high/F1-046-reverse.webp) · [บน](f1-evidence/high/F1-046-top.webp) |
| F1-047 ไฟสำรอง | ชั้นแบตเตอรี่กับชุดสำรอง เว้นจุดเกิดไฟฉายเดิม | [เดิม](f1-evidence/before/high/F1-047-entry.webp) · [หน้า](f1-evidence/high/F1-047-entry.webp) · [ใน](f1-evidence/high/F1-047-inside.webp) · [ย้อน](f1-evidence/high/F1-047-reverse.webp) · [บน](f1-evidence/high/F1-047-top.webp) |
| F1-048 ผ้าสะอาด | ชั้นผ้าพับ ชุดของสะอาดและกล่องสำหรับเคลื่อนย้าย | [เดิม](f1-evidence/before/high/F1-048-entry.webp) · [หน้า](f1-evidence/high/F1-048-entry.webp) · [ใน](f1-evidence/high/F1-048-inside.webp) · [ย้อน](f1-evidence/high/F1-048-reverse.webp) · [บน](f1-evidence/high/F1-048-top.webp) |
| F1-049 อุปกรณ์กู้ภัย | ชั้นกู้ภัย กล่องปฐมพยาบาลและเสบียง แยกจากจุดหยิบไอเทมที่โฮสต์กำหนด | [เดิม](f1-evidence/before/high/F1-049-entry.webp) · [หน้า](f1-evidence/high/F1-049-entry.webp) · [ใน](f1-evidence/high/F1-049-inside.webp) · [ย้อน](f1-evidence/high/F1-049-reverse.webp) · [บน](f1-evidence/high/F1-049-top.webp) |

## บริเวณอาคารและทางสัญจร

- ทางเข้าหลัก [ก่อน](f1-evidence/before/high/front.webp) · [หลัง](f1-evidence/high/front.webp)
- ลานหน้า [ก่อน](f1-evidence/before/high/forecourt.webp) · [หลัง](f1-evidence/high/forecourt.webp)
- ฝั่งรถกู้ชีพ [ก่อน](f1-evidence/before/high/apron.webp) · [หลัง](f1-evidence/high/apron.webp)
- ทางเข้าฉุกเฉิน [ก่อน](f1-evidence/before/high/emergency.webp) · [หลัง](f1-evidence/high/emergency.webp)
- ท้ายรถ [ก่อน](f1-evidence/before/high/ambulance.webp) · [หลัง](f1-evidence/high/ambulance.webp)
- ป้อมยาม [ก่อน](f1-evidence/before/high/guard.webp) · [หลัง](f1-evidence/high/guard.webp)
- ทางลาด [ก่อน](f1-evidence/before/high/ramp.webp) · [หลัง](f1-evidence/high/ramp.webp)
- หลังอาคาร [ก่อน](f1-evidence/before/high/rear.webp) · [หลัง](f1-evidence/high/rear.webp)
- ประตูหน้า [ก่อน](f1-evidence/before/high/front-gate.webp) · [หลัง](f1-evidence/high/front-gate.webp)
- ประตูตะวันตก [ก่อน](f1-evidence/before/high/west-gate.webp) · [หลัง](f1-evidence/high/west-gate.webp)
- ลงทะเบียน [ก่อน](f1-evidence/before/high/registration.webp) · [หลัง](f1-evidence/high/registration.webp)
- ลิฟต์ [ก่อน](f1-evidence/before/high/lifts.webp) · [หลัง](f1-evidence/high/lifts.webp)
- บันได [ก่อน](f1-evidence/before/high/stairs.webp) · [หลัง](f1-evidence/high/stairs.webp)
- ทางตรวจ [ก่อน](f1-evidence/before/high/exam-hall.webp) · [หลัง](f1-evidence/high/exam-hall.webp)
- แผนผัง [ก่อน](f1-evidence/before/high/directory.webp) · [หลัง](f1-evidence/high/directory.webp)
- รถเข็น [ก่อน](f1-evidence/before/high/trolley.webp) · [หลัง](f1-evidence/high/trolley.webp)
- ช่องลม [ก่อน](f1-evidence/before/high/vent.webp) · [หลัง](f1-evidence/high/vent.webp)

[รอบ 266 หลังแก้บอท](f1-data/retest266.jsonl) จบด้วยผล won ทำคดี 40/40 งาน เวลา 1000.35 วินาที
