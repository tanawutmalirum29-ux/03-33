# เปิร์กที่เข้ากับลิลิธและผู้คุม — ทดสอบก่อนเลือก

ทดสอบ actual host runtime 0591b03 (ไม่มีการแก้ค่าเกม). สลับเฉพาะ main perk ที่มีในเกมจริง, จุดเกิดพิกัด/ทีม/เปิร์กคนและ minor perk ผู้ล่าตรงกันทั้งหมด. ไม่บังคับผู้เล่นที่เลือกเปิร์กเอง. คัดเลือกจาก block85–92, ยืนยันอิสระ 93–100.

## Expert Lilith Standard Hospital 4v1

ชุดแรก ความแค้น 2W/4D/2L, ร่างทอง 1W/5D/2L, ความหวังดับสูญ 5W/0D/3L. แต่ชุดใหม่ ความแค้น 4W/1D/3L, ความหวังดับสูญ 3W/2D/3L; หนี17→19, ตี105→83. มีชนะ→เสมอ 93/94 และชนะ→แพ้96 จึงไม่เปลี่ยนค่าเริ่มต้น. ผลรวม 16 seed ความแค้น6W/5D/5L, ความหวังดับสูญ8W/2D/6L แต่ holdout ถดถอย. ไม่ใช้ข้อมูลเลือกเปิร์กเป็นหลักฐานอิสระ.

|block|ความแค้น|ความหวังดับสูญ|ร่างทอง|หนี (เดิม→หวัง→ทอง)|ตี (เดิม→หวัง→ทอง)|
|---|---|---|---|---|---|
|85|draw|hunter|draw|2→1→2|16→19→16|
|86|draw|hunter|draw|2→1→2|14→14→15|
|87|hunter|hunter|draw|1→1→2|15→17→9|
|88|draw|hunter|hunter|2→1→1|13→15→15|
|89|draw|survivors|survivors|2→4→3|13→5→6|
|90|survivors|survivors|draw|3→3→2|11→8→9|
|91|hunter|hunter|draw|1→0→2|16→18→16|
|92|survivors|survivors|survivors|3→4→4|8→6→9|
|93|hunter|draw|-|1→2|15→10|
|94|hunter|draw|-|1→2|15→11|
|95|survivors|survivors|-|3→4|5→9|
|96|hunter|survivors|-|1→4|17→9|
|97|draw|survivors|-|2→4|16→7|
|98|survivors|hunter|-|4→1|12→14|
|99|survivors|hunter|-|4→1|11→11|
|100|hunter|hunter|-|1→1|14→12|

## Normal Warden Standard Hospital 4v1

ความหวังดับสูญเทียบประสาทหลอน 6 seed: เดิม 0W/0D/6L → 0W/2D/4L; หนี 19→18, ตี57→47. ไม่ได้ชัยชนะ และสองเกมเก่าหนีเพิ่ม; ไม่เปลี่ยนค่าเริ่มต้น.

|block|ประสาทหลอน→ความหวังดับสูญ|หนี|ตี|
|---|---|---|---|
|35|survivors→survivors|3→4|6→5|
|80|survivors→survivors|3→4|10→6|
|81|survivors→draw|4→2|7→8|
|82|survivors→survivors|3→3|11→9|
|83|survivors→draw|3→2|13→11|
|84|survivors→survivors|3→3|10→8|

[Lilith ทุก build](lilith-pairs.json) · [Warden 6 คู่](warden-pairs.json). ไม่มี runtime changes.
