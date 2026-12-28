# 03:33 — ศูนย์รวมแผนพัฒนา

เอกสารสำหรับทีมและ AI ผู้รับงานต่อ อัปเดต 28 ธ.ค. 2569. **ทุกแผนด้านล่างที่มีสถานะ "ออกแบบแล้ว" ยังไม่ใช่ฟีเจอร์ที่เปิดใช้ในเกม**. ใช้พิกัด JSON เป็นฐาน, ตรวจมาตรฐานงานแต่ละชุดก่อนรวม implementation.

## แผนที่และระบบจู๊ค

| งาน | สถานะแผน | ผังและข้อมูล |
|---|---|---|
| หอพักต้องห้าม: หน้าต่าง/ผนังพังและไม้พับ | ออกแบบ 18 จุด (10 ช่องปีน + 8 ไม้), geometry 63/63; implementation 0/6 | [แผนละเอียด](dorm-chase/README.md) · [พิกัด](dorm-chase/placements.json) · [Full](dorm-chase/map-full.svg) · [Standard](dorm-chase/map-standard.svg) · [Compact](dorm-chase/map-compact.svg) |
| โรงพยาบาลร้าง: หน้าต่าง/ผนังพังและไม้พับ | ออกแบบ 41 จุด (26 ช่องปีน + 15 ไม้), geometry 106/106 + static all-down grid; implementation 0/6 | [แผนละเอียด](hospital-chase/README.md) · [พิกัด](hospital-chase/placements.json) · [Full](hospital-chase/map-full.svg) · [Large](hospital-chase/map-large.svg) · [Standard](hospital-chase/map-standard.svg) · [Compact](hospital-chase/map-compact.svg) |
| ท่าเรือมรณะ: ช่องปีนและไม้พับ | ออกแบบ 39 จุด (25 ช่องปีน + 14 ไม้), landing 468/468 และ local grid 88/88; implementation 0/6 | [แผนละเอียด](harbor-chase/README.md) · [พิกัด](harbor-chase/placements.json) · [Full](harbor-chase/map-full.svg) · [Large](harbor-chase/map-large.svg) · [Standard](harbor-chase/map-standard.svg) · [Compact](harbor-chase/map-compact.svg) |
| ท่าเรือมรณะ: แมพที่ 3 | ผัง 2D 12 โซน, 24 ภารกิจ, 4 ทางหนี; gameplay 0/7 | [ดัชนีผังรายโซน](dead-harbor/README.md) · [แผนเต็ม 15 หัวข้อ](dead-harbor/DEVELOPMENT-PLAN.th.md) · [ข้อมูลภารกิจและ scope](dead-harbor/development-plan.json) · [ผัง 4 ขนาด](dead-harbor/map-scopes.svg) |

## ลำดับเสนอสำหรับทีมพัฒนา (ไม่ใช่คำสั่งเริ่มงานอัตโนมัติ)

1. ใช้ระบบกลางเดียวสำหรับปีนและไม้พับ โดยต่อยอด Roman: คนปีนไม้ได้ ผู้ล่าทำลายหรืออ้อม; breakTime 2.5 วินาที ณ ฐานปัจจุบัน; ไม้พังแล้วไม่ใช้ซ้ำในรอบนี้. [ภาพกลไก](dorm-chase/pallet-states.svg).
2. Blockout หอพักและทดสอบ collision/AI/online/โลกภาพถ่ายก่อนนำระบบกลางไปใช้โรงพยาบาล; ผังโรงพยาบาลมีข้อกำหนดเฉพาะเรื่องฟิวส์ก่อนคืนไฟ ลิฟต์/ทางลาด และ scope ปิด. ไม่รวม PR ที่ปนท่าเรือกับระบบจู๊ค.
3. ท่าเรืออยู่ขั้นแผนเท่านั้น ให้สร้าง Blockout ตามผัง A–L ก่อนเริ่มภารกิจ/งานภาพ แล้วตรวจ [จุดปีนและไม้พับท่าเรือ](harbor-chase/README.md) บน blockout; ไม่ถือว่าสถานีหรือโมเดลเกิดแล้ว.

## เอกสารระบบเดิม

- [Adaptive map scope](adaptive-map-scope.th.md)
- [Asymmetric ghost combat](asymmetric-ghost-combat.md)
- [Tactical counterplay](tactical-counterplay.md)

ผลตรวจพิกัดหรือ static grid ไม่ใช่การทดสอบเกมจริง. อัปเดตสถานะเมื่อมีหลักฐาน implementation, CI และการทดสอบเล่นจริงเท่านั้น.
