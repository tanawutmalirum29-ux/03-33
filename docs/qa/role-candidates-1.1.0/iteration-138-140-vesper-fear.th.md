# Normal/Hard Vesper — ทดลองเปิร์กกลิ่นความกลัว (ไม่รับอัตโนมัติ)
ทดสอบจริง Hospital Standard 4v1, เปลี่ยน major Restless→Fear ตามเปิร์กจริงของเกม, minor เหมือนเดิม. ไม่มีการปรับระยะ/กติกาเพิ่มนอกผลเปิร์ก.
| คู่ | ผลผู้ล่า | หนี | ตี |
|---|---|---|---|
| Normal block0 | แพ้→แพ้ |4→3|4→9|
| Normal block1 | แพ้→แพ้ |3→3|7→10|
| Normal block2 | แพ้→แพ้ |3→3|8→11|
| Normal block3 | แพ้→เสมอ |3→2|9→12|
| Normal block4 fresh | เสมอ→แพ้ |2→3|9→11|
| Normal block5 fresh | แพ้→แพ้ |3→3|10→10|
| Hard block0 | แพ้→แพ้ |3→4|11→11|
รอบ140 นโยบายอัตโนมัติเฉพาะ Normal Vesper, actual no-override recreates 4/4 initial cases ทุกฟิลด์, focused host/lobby/arena/manual15/15. Runtime `673606ef62be471232b33bcf4e0dc90f2020a4f3` tree `a3874b1435ab64c79e31b4ea0276409441cdf88c`.
**ไม่รับ** เพราะ fresh block4 เสียผลเสมอ ทำให้ Normal ทั้ง6 ชนะ0 เท่าเดิม เสมอ1 เท่าเดิม; แม้จำนวนตี/คะแนนเพิ่ม แต่มีผลถดถอยจริง. Hard ก็แย่ลงหนึ่งนัด. ผู้เล่นยังเลือก Fear ได้ตามเดิม. ไม่ปรับเกณฑ์.
