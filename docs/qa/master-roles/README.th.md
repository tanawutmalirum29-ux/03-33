# สถานะทดสอบตัวละคร Master และมัลเฟส (30 ธ.ค. 2569)
สถานะ: ยังเป็น PR แบบ draft ไม่รวม main. เวอร์ชันที่ปล่อยแล้วคือ v1.1.0 ก่อนเพิ่มตัวละคร Master. เกณฑ์ผู้ใช้เดิม Normal/Easy และ Hard/Normal ≥60%, Expert/Hard >80%; ต้องดูผลชนะ/เสมอ/แพ้, การใช้สกิล, การทำงาน, การช่วยเพื่อน, การถ่วง และผลแยกตามแมพ/ขนาดทีม. ตัวเลขจากการเล่น host จริง ไม่ใช่ผลคาดการณ์ ไม่รวมข้าม source เป็นอัตราชนะเดียว.

| ชุดทดสอบ | ผล | ข้อจำกัด |
|---|---|---|
| Raven Expert vs Hard คู่ต่อสู้ครบ 8 ตัวทั้งสองแมพ (192) | ทีมชนะ10/16, เสมอ3, แพ้3; Perfect42/42 ที่เลือกกด | 62.5% ยังไม่ถึง >80%; ไม่วัดฝีมือคนจริง |
| Velcross Expert Dorm Standard (202/204) | 1/6→4/6, หนี14→7, ตี70→91 | 66.7% ยังไม่ถึง >80%; Hospital trial ไม่รับ |
| Velcross Hard Dorm Standard (206/210) | 4/5→5/5, หนี4→3, ตี86→91 | ผ่าน60% เฉพาะตัวอย่างนี้, ไม่อ้าง Hospital; Normal trial มี fresh regression และไม่รับ |
| Malphas Expert Dorm Standard (187) | 2/9→5/9, หนี23→12, ตี103→138 | 55.6% ยังไม่ถึงเป้า |
| Malphas Expert Hospital Standard (194/200) | 0/10→1/10, เสมอ3→4, หนี30→27, ตี79→99 | 10% ยังไม่ถึงเป้า แต่ฟาดง้างโดน15→28 |
| Full 8v2 ทั้งสองแมพ (205) | ฝ่าย Expert ชนะ6/6 (ทีม Raven2, Velcross2, Malphas2) | seed เดียวต่อแมพและฝั่ง, สรุปเฉพาะชุดนี้ไม่ใช่รับรองทุกขนาด |
| Standard lower tiers (205 ก่อนปรับ Hard Velcross210) | ผู้ล่า Normal ชนะ1/4, Hard0/4; Raven Normal1/2, Hard2/2 | ยังต้องแก้; หมายเลข source ระบุชัด |
| Malphas online private release cue (195) | local ordered Lobby ผ่านทั้งสองแมพที่ cadence250ms/50ms และ modeled transit50ms/ขา, Chromium mobile 568×320 HUD ผ่าน | ไม่ใช่ WAN หรือโทรศัพท์จริง; ไม่เพิ่มช่วงหลบหรือส่งพิกัดคนที่ซ่อน |
| Full unit latest source212 | 1870/1871 ผ่าน; focus74/74 | fail เส้นทาง legacy mask2 ที่มีอยู่ก่อน; ไม่ตัดเทสต์หรือเปลี่ยนเกณฑ์ |

[รายงาน Velcross](velcross-search-202.th.md) · [รายงาน Malphas](malphas-soft-counter.th.md) · [ระดับและ Full](tier-full-205.th.md)
ผลและเกณฑ์ตัวละครเดิม 18 ตัวแยกจาก Master 3 ตัวใน PR175 และเอกสาร QA เดิม. ยังไม่อนุมัติรวม PR176/177 เข้า main. ต้องทดสอบข้อจำกัดเพิ่มเติมอย่างตรงไปตรงมา ไม่เพิ่มสเตตัสพื้นฐานหรืออ่านข้อมูลที่ผู้เล่นมองไม่เห็น.

- [Evelyn Expert Dorm (233)](evelyn-visible-233.th.md): 9 matched games, 3/9→7/9 (77.8%), full 1,879/1,880; ยังต่ำกว่า >80% และไม่รวม.

- [Evelyn Expert Dorm + Hearing (235)](evelyn-hearing-235.th.md): ชนะ 10/12 (83.3%) เทียบเดิม 4/12, default replays 4/4 ตรง; เฉพาะ Standard 4v1, ยังไม่รวม.

- [Legacy adjacent tiers source235](adjacent-tier-235.th.md): 72 เกม/24 paired sets, คน Normal/Easy และ Hard/Normal ชนะ 11/12 ทั้งคู่; ผีชนะ 2/12 และ 5/12 ยังไม่ผ่าน 60%.
- [Nox Normal Hospital source258](nox-visible-258.th.md): 12 คู่ ชนะ 1/12→4/12, ตี100→158, ล้ม60→94; fresh 6 คู่ 0W2D4L→2W3D1L. ยังไม่ผ่าน 60%, คงขอบเขต Standard 4v1 และไม่รวม main.
- [Expert/Hard fresh block1 source258](expert-hard-269.th.md): 36 เกม 12 paired sets ครบ คน Expert 10/12 (83.3%) ผ่านเฉพาะชุดนี้; ผี Expert 2/12 (16.7%) ไม่ผ่าน >80%.
