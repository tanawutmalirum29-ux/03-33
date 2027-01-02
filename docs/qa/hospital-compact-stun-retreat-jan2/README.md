# Hospital Compact Expert — ทดลองออกจากงานตอนผู้ล่าสตั้น (ไม่รับทั้งสองแบบ)

ฐาน runtime 0591b03, 1v1, Expert คน VS Hard ผี. รันจริง 36 คู่เกม ทุกอาชีพ 3 seed rotation. ตำแหน่งเกิดและ loadout ตรงกันทุกคู่.

## สิ่งที่พบ

5 replay ตรงผลเดิมทั้งหมด: ขณะแตะ checkpoint คนยืนทำงานใกล้ผู้ล่าที่ถูกสตั้น แล้วถูกตีทันทีหลังฟื้น 5 เหตุการณ์. ตัวอย่าง Runner: 1.91ม. ยืน113 เฟรมก่อนโดนตี46.275s; Guard 56 เฟรม, Electrician 93/100 เฟรม, Journalist113 เฟรม. Medic/Journalist อีกสองเหตุการณ์ชาร์จไฟฉายได้1.5วินาทีแล้วหันหลบจนหลุดก่อนครบ2วินาที (อีกคนละปัญหา).

Candidate: ถ้าเห็นผู้ล่าสตั้นจริง≥0.6s และตัวเองทำงานอยู่ ให้ใช้ทางถอยเดิม, ยกเว้น checkpoint สุดท้ายใกล้เสร็จ, ไม่แก้ค่าความเร็ว/หัวใจ/stun/แสง/ความรู้ลับ. block75 ชนะ1→3 งาน79→87; block76 ชนะ5→4 งาน107→100, Runner vs Vesper ชนะ→แพ้ (งาน10→1) จึงไม่รับแบบกว้าง.

Candidate แคบยกเว้น Runner เพื่อรักษาจังหวะสกิลวิ่ง: Runner75/76 เล่นซ้ำตรงฐานทุกค่า. แต่ block77 ใหม่ชนะ6→5, งาน96→96; Guard และ Novice ชนะ→แพ้, Psychologist แพ้→ชนะ. เทสต์เจาะจง Runner ของแบบแรก1/1 และ Electrician ของแบบแคบ1/1 ผ่าน แต่ผลเกมจริงถดถอย จึงไม่รับทั้งสองแบบ. ไม่แก้ runtime และไม่ลดเกณฑ์.

| block | คน | ผี | ผลก่อน→หลัง | งาน | เวลา (s) |
|---|---|---|---|---|---|
| 75 | runner | blackout | hunter→hunter | 7→10 | 261→420.925 |
| 75 | medic | shadow | hunter→hunter | 5→6 | 229.925→252.825 |
| 75 | blind | osman | hunter→survivors | 10→10 | 415.625→465.675 |
| 75 | guard | warden | hunter→hunter | 6→5 | 250.875→210.225 |
| 75 | novice | doll | hunter→hunter | 6→7 | 251.9→254.775 |
| 75 | electrician | cursedDoll | hunter→hunter | 1→6 | 98.7→236.625 |
| 75 | journalist | blackout | hunter→hunter | 6→6 | 258.625→243.025 |
| 75 | psychologist | shadow | survivors→survivors | 10→10 | 408.8→404.525 |
| 75 | engineer | osman | hunter→survivors | 10→10 | 398.075→404.1 |
| 75 | magician | warden | hunter→hunter | 10→9 | 392.9→358.775 |
| 75 | roman | doll | hunter→hunter | 2→2 | 247.25→247.25 |
| 75 | kairos | cursedDoll | hunter→hunter | 6→6 | 226.875→257.05 |
| 76 | runner | shadow | survivors→hunter | 10→1 | 449.05→138.1 |
| 76 | medic | osman | hunter→hunter | 5→10 | 235.25→378.45 |
| 76 | blind | warden | survivors→survivors | 10→10 | 450.125→450.125 |
| 76 | guard | doll | hunter→hunter | 6→6 | 265.7→265.7 |
| 76 | novice | cursedDoll | hunter→hunter | 10→10 | 445.8→380.7 |
| 76 | electrician | blackout | hunter→hunter | 8→5 | 264.85→223.925 |
| 76 | journalist | shadow | hunter→hunter | 10→10 | 420.925→420.925 |
| 76 | psychologist | osman | survivors→survivors | 10→10 | 387.8→387.8 |
| 76 | engineer | warden | survivors→survivors | 10→10 | 440.075→440.075 |
| 76 | magician | doll | hunter→hunter | 9→9 | 329.525→329.525 |
| 76 | roman | cursedDoll | hunter→hunter | 9→9 | 304→342.825 |
| 76 | kairos | blackout | survivors→survivors | 10→10 | 393.925→393.925 |
| 77 | runner | osman | survivors→survivors | 10→10 | 409.025→409.025 |
| 77 | medic | warden | hunter→hunter | 10→10 | 397.375→468.9 |
| 77 | blind | doll | hunter→hunter | 1→1 | 100.325→99.95 |
| 77 | guard | cursedDoll | survivors→hunter | 10→6 | 441.425→253.525 |
| 77 | novice | blackout | survivors→hunter | 10→8 | 467.35→284.55 |
| 77 | electrician | shadow | survivors→survivors | 10→10 | 389.15→389.15 |
| 77 | journalist | osman | hunter→hunter | 7→7 | 272.55→272.55 |
| 77 | psychologist | warden | hunter→survivors | 4→10 | 211.9→440.225 |
| 77 | engineer | doll | survivors→survivors | 10→10 | 385.025→428.6 |
| 77 | magician | cursedDoll | hunter→hunter | 9→9 | 366.9→366.9 |
| 77 | roman | blackout | hunter→hunter | 5→5 | 216.55→216.55 |
| 77 | kairos | shadow | survivors→survivors | 10→10 | 410.525→449.9 |

[ข้อมูลคู่ 75](pairs-75.json) · [คู่ 76](pairs-76.json) · [คู่ 77](pairs-77.json) พร้อมคะแนนและผลงานครบ. Block75/76 เป็น candidate กว้าง, block77 เป็น candidate แคบ.
