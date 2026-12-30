# Local stair and camera lock trials, 117–119
ฐาน source115 2ea244de9386d346b9664b47ac6ad31ae68d99f4.
- 117 70287adc7a7b74cb37eaed9250e8b151f0722ebd: หอพัก Expert solo Standard 4v1, เมื่อไม่มี patrol ที่เดินถึงได้และอยู่กลางบันได ใช้จุดลงที่ถูกกฎหมายเหมือน 115 แต่ทุกช่วงเกม. ไม่เปลี่ยนตัว planner.
- 6 เกม initial: Warden เสมอ→ชนะ (หนี2→1 ตี12→16); Vesper เสมอ→แพ้ (หนี2→3 ตี5→9 แต่ stall 41s หายจริง); อีกสี่ JSON ตรงเดิมหมด.
- 6 holdouts: Warden block1,2 เหมือนเดิม, block3 แพ้→ชนะ (หนี3→1, ตี14→17). Vesper block1,3 เหมือนเดิม, block2 ชนะเท่าเดิม (หนี1, ตี17→14).
ไม่รับ 117 แบบกว้างเพราะผล Vesper ถดถอย; เก็บเฉพาะ Warden เพิ่มใน candidate119 และ fallback เดิม 115 สำหรับทุกผีหลังเปิดประตู. ทดลอง Vesper เดินต่อทิศที่ตัวเองเพิ่งเคลื่อนที่ ไม่ใช้ตำแหน่งซ่อนของผู้รอดชีวิต.
- 118 f2b617d3fbd4bda2ba6c223d45a927389d212119: จำกัด camera-lock policy เฉพาะ Expert. 16/16 เทสต์เฉพาะ; actual 4 เกม: Expert Osman hospital hunter ตรง 116 ทุกค่า (ตีกลับมา 5, ไม่ค้างหน้า camera); คู่ Hard Dorm hunter, Hospital Expert survivors ที่เจอ Hard และ Dorm Hard vs Hard control ตรง source115 ทุกค่า; ไม่เปลี่ยนกฎ host.
- Hard Dorm diagnostic (116 ที่ไม่รับ): ก่อนแก้ 486.875s ตี9, หลังแก้424.1s ตี3 และบอทค้างกลางบันไดใหม่ 392.75s เป็นต้นไป. เป็นเหตุผลที่ยังไม่เปลี่ยนผู้ล่าระดับยากรวม.
- candidate119 10e5582c8d3ee76f102efb646f4638a41a78b92a รวม 118 + เฉพาะ Warden ก่อนเปิดประตู. เทสต์เฉพาะ 18/18 ผ่าน กำลังเทียบใหม่ทั้ง 36 เกม และ holdout. ไม่รวม main.
