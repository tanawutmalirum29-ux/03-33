# โรงพยาบาล Standard — การจำจุดลาดตระเวนช่วงเปิดทางหนี (ไม่รับทั้งสองแบบ)

ฐาน runtime 0591b03. Normal ผู้ล่า VS Easy คน 4v1. ตรวจจริง 12 เกม block35/80 พบช่วงติดตามจุดทางหนี 916 ช่วง โดย 635 ช่วงเดินตามรอยตลอดและไม่เคยอยู่ในระยะ 1.2m ของเป้าหมายบนชั้นเดียวกัน; 647 ช่วงติดไล่/สตั้น/โจมตี/เดินทาง/ภาพถ่ายและยังไม่ถึงเป้าหมาย. นี่คือการจำเป้าหมายลาดตระเวนผิด ไม่ใช่ตัวละครหยุดเดิน. ตัวอย่าง Warden80 520–524s, Lilith80 400–404s, Vesper35 520–524s. อ่านสถานะจริงเฉพาะ QA ไม่ส่งตำแหน่งลับ/ความคืบหน้าประตูให้ AI.

แบบกว้าง: หยุดเลือกจุดลาดตระเวนระหว่างมีรอยจริง, phase เปิดทางหนี Normal Standard 4v1 เท่านั้น. ลดการสลับเป้าหมาย แต่ 3/18 trial หยุดด้วย null target หลังรอยหมด (35-0,35-2,80-1); เกมสมบูรณ์ 15 คู่และ 3 ข้อถดถอย draw→loss (Lilith80, Vesper80, Evelyn81) จึงไม่รับ.

แบบแคบ: แก้ null target โดยกลับไปเลือกจุดเดินจริงเมื่อรอย/เป้าหมายหมด และจำกัด Nox/Osman เนื่องจากสองตัวต้องกลับจากการลอบเร้น/ภาพถ่าย; เทสต์จริง fixture 2/2 ผ่าน. 18 คู่หลังแก้จบครบโดยไม่ crash, แต่ fresh Normal block82–84 Nox ชนะ→เสมอที่84 และ Osman83 เสียผู้รอดชีวิตเพิ่มหนึ่งคน. ไม่รับ เพราะผลใหม่ไม่ยืนยันความคืบหน้าแม้ลดการสลับจุด.

ไม่มีการแก้ runtime ใน PR. ไม่ปรับความเร็ว ระยะตี แสง หัวใจ คูลดาวน์ หรือเกณฑ์ผลชนะ.

|แบบ|ระดับสูง|block|ผู้ล่า|ก่อน→หลัง (winner)|หนี| hits | ช่วงตามรอยแต่เป้าไม่ถึง |
|---|---|---|---|---|---:|---:|---:|
|กว้าง|normal|35|warden|survivors→crash|3→-|6→-|53→-|
|กว้าง|normal|35|doll|survivors→survivors|3→3|6→6|18→0|
|กว้าง|normal|35|cursedDoll|draw→crash|2→-|14→-|39→-|
|กว้าง|normal|35|blackout|survivors→survivors|3→3|11→11|60→0|
|กว้าง|normal|35|shadow|survivors→survivors|3→4|6→5|99→0|
|กว้าง|normal|35|osman|survivors→survivors|4→3|9→11|8→0|
|กว้าง|normal|80|warden|survivors→survivors|3→4|10→8|107→0|
|กว้าง|normal|80|doll|hunter→crash|1→-|12→-|42→-|
|กว้าง|normal|80|cursedDoll|draw→survivors|2→3|13→7|82→0|
|กว้าง|normal|80|blackout|hunter→hunter|1→1|14→14|37→0|
|กว้าง|normal|80|shadow|draw→survivors|2→4|9→6|59→1|
|กว้าง|normal|80|osman|survivors→draw|3→2|9→12|31→0|
|กว้าง|normal|81|warden|survivors→draw|4→2|7→11|65→0|
|กว้าง|normal|81|doll|draw→survivors|2→4|15→12|24→1|
|กว้าง|normal|81|cursedDoll|draw→draw|2→2|12→13|65→0|
|กว้าง|normal|81|blackout|survivors→hunter|4→1|11→12|63→0|
|กว้าง|normal|81|shadow|survivors→survivors|3→3|9→9|34→0|
|กว้าง|normal|81|osman|survivors→survivors|4→3|3→5|90→0|
|แคบ|normal|35|blackout|survivors→survivors|3→3|11→11|60→0|
|แคบ|normal|35|osman|survivors→survivors|4→3|9→11|8→0|
|แคบ|normal|80|blackout|hunter→hunter|1→1|14→14|37→0|
|แคบ|normal|80|osman|survivors→draw|3→2|9→12|31→0|
|แคบ|normal|81|blackout|survivors→hunter|4→1|11→12|63→0|
|แคบ|normal|81|osman|survivors→survivors|4→3|3→5|90→0|
|แคบ|normal|82|blackout|survivors→survivors|4→4|6→6|11→0|
|แคบ|normal|82|osman|survivors→survivors|4→4|5→4|17→0|
|แคบ|normal|83|blackout|survivors→survivors|3→3|12→9|101→0|
|แคบ|normal|83|osman|survivors→survivors|3→4|9→7|69→0|
|แคบ|normal|84|blackout|hunter→draw|1→2|14→15|41→0|
|แคบ|normal|84|osman|survivors→survivors|4→4|3→1|18→0|
|แคบ|hard|35|blackout|draw→draw|2→2|12→11|61→0|
|แคบ|hard|35|osman|survivors→survivors|4→4|2→3|30→0|
|แคบ|hard|82|blackout|draw→survivors|2→3|11→7|108→0|
|แคบ|hard|82|osman|survivors→survivors|4→4|4→5|121→0|
|แคบ|hard|83|blackout|hunter→hunter|1→1|14→14|4→0|
|แคบ|hard|83|osman|survivors→survivors|4→4|5→3|8→0|

Normal เดิม: before {'wdl': {'survivors': 5, 'hunter': 1}, 'escaped': 19, 'hits': 57, 'gateIntervals': [357, 289]}; after {'wdl': {'survivors': 3, 'hunter': 2, 'draw': 1}, 'escaped': 13, 'hits': 65, 'gateIntervals': [76, 0]}

Normal holdout ใหม่: before {'wdl': {'survivors': 5, 'hunter': 1}, 'escaped': 19, 'hits': 49, 'gateIntervals': [384, 257]}; after {'wdl': {'survivors': 5, 'draw': 1}, 'escaped': 21, 'hits': 42, 'gateIntervals': [113, 0]}

Hard คน vs Normal ผี: before {'wdl': {'draw': 2, 'survivors': 3, 'hunter': 1}, 'escaped': 17, 'hits': 48, 'gateIntervals': [434, 332]}; after {'wdl': {'draw': 1, 'survivors': 4, 'hunter': 1}, 'escaped': 18, 'hits': 43, 'gateIntervals': [76, 0]}

[แบบกว้าง18คู่ (รวม crash 3)](broad-pairs.json) · [แบบแคบ18คู่](narrow-pairs.json).
