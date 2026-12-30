# รับเฉพาะ Hospital — Lilith visible swap counter
Runtime source126 7bac19ea9c46d0007f6d25b786814b2392de9990 tree 35108354c284cf65ed3d06b2587423161160576b.
จำกัด Expert Hospital Standard 4v1 เท่านั้น. ไม่เปลี่ยนผู้รอดชีวิต Dorm, ระดับอื่น, ขนาดทีมอื่น, ระยะ/เวลา/สกิล/กฎเดิน.
เทสต์เฉพาะ 9/9; ครอบคลุม inactive doll, hidden doll, visible countdown และการคงพฤติกรรม Dorm.
Actual 4 replays: Hospital block0 และ1 ตรง candidate125 ทุกค่า (block0 loss1 escape, block1 draw2 escapes), Dorm block1/3 ตรง source121 ทุกค่า (ชนะ4/4 both). Hospital holdout 2/3 จาก 125 ตรงตาม scope policy ไม่เสียชัยชนะ. ข้อจำกัด: initial hospital hits เพิ่ม14→16 แม้ cue separation ดีขึ้น; 4 เกม Hospital ชนะ 2 เท่าเดิม, เสมอ0→1, แพ้2→1, escapes9→10. รับเฉพาะเนื่องจากไม่เสียผลชนะในกลุ่มทดสอบและเพิ่มการหนีหนึ่งคน. ไม่อ้างว่าเกิน 80%.
Full acceptance ยังต้องตรวจ; ไม่รวม main.
