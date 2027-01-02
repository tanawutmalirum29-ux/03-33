# Velcross: ทดลองจังหวะเข้าหาในโรงพยาบาล — ไม่รับทั้งสอง candidate

ทดสอบจริง 16 คู่เกม (seed และ loadout ตรงกัน), Expert ผู้ล่ากับ Hard ผู้รอดชีวิต. ฐาน runtime 9b05a48, PR177. พบ 8/8 การพุ่งถูกขัดจากการใช้ยันต์จริงใน replay เดิม, ไม่แก้กลไกยันต์หรือเพิ่มภูมิคุ้มกัน.

Candidate 1: Expert Hospital เดินเข้าหาก่อนเริ่มรอยแยก เมื่อเห็นคนไกล >5 ม. และไม่มี stunRest ของตัวเอง. ใช้ระยะที่เห็นจริงและสถานะตัวเองเท่านั้น. 10 คู่ W3/D3/L4→W5/D1/L4, หนี26→23 แต่ตีรวม218→211, พุ่ง100→87, โดน55→51, ขัด23→26, หมดอายุ1→9; Standard block69 เสมอ→แพ้. ไม่รับ.

Candidate 2: ขอบเขตเฉพาะ Full 8v2 Expert Hospital (คู่ผู้ล่าช่วยกดดันขณะเดินเข้าระยะ). รัน holdout block70–75, 3 ทีมและคู่ Os­man/Warden/Vesper. 6 คู่ W4/D1/L1→W5/D0/L1, หนี13→13, ตี199→179, พุ่ง68→55, โดน41→33, ขัด18→8. แต่ block72 ชนะ→แพ้ (หนี2→6 ตี38→21) จึงไม่รับ แม้ผลรวมชนะมากขึ้น. เทสต์ระบบ 10/10 ผ่าน ไม่ถือว่าเกมเพลย์ผ่าน. ไม่ลดค่าความสามารถคนหรือแก้เกณฑ์.

| แบบ | block | ขนาด | คู่ผู้ล่า | ผลก่อน→หลัง | หนี | ตีรวม | พุ่ง/โดน/ขัด |
|---|---:|---|---|---|---|---|---|
| allHospital | 65 | full | velcross, osman | draw→draw | 4→4 | 27→25 | 11/4/6→8/6/1 |
| allHospital | 65 | standard | velcross | survivors→survivors | 4→3 | 9→8 | 4/1/2→5/4/1 |
| allHospital | 66 | full | velcross, osman | hunter→hunter | 1→0 | 35→41 | 13/8/1→12/7/4 |
| allHospital | 66 | standard | velcross | survivors→hunter | 3→1 | 12→15 | 9/5/2→9/6/2 |
| allHospital | 67 | full | velcross, osman | hunter→hunter | 2→2 | 36→30 | 14/9/1→9/6/3 |
| allHospital | 67 | standard | velcross | survivors→survivors | 3→3 | 6→7 | 3/2/1→7/3/1 |
| allHospital | 68 | full | velcross, osman | hunter→hunter | 0→2 | 38→32 | 13/9/3→11/6/3 |
| allHospital | 68 | standard | velcross | survivors→survivors | 3→4 | 9→9 | 7/3/2→8/3/5 |
| allHospital | 69 | full | velcross, osman | draw→hunter | 4→1 | 32→31 | 14/8/4→11/5/4 |
| allHospital | 69 | standard | velcross | draw→survivors | 2→3 | 14→13 | 12/6/1→7/5/2 |
| fullPairOnly | 70 | full | velcross, warden | hunter→hunter | 1→1 | 37→32 | 11/9/1→9/4/1 |
| fullPairOnly | 71 | full | velcross, shadow | hunter→hunter | 1→2 | 35→30 | 11/6/2→10/8/0 |
| fullPairOnly | 72 | full | velcross, osman | hunter→survivors | 2→6 | 38→21 | 17/13/3→7/3/1 |
| fullPairOnly | 73 | full | velcross, warden | hunter→hunter | 0→0 | 38→33 | 11/5/3→8/6/1 |
| fullPairOnly | 74 | full | velcross, shadow | survivors→hunter | 5→1 | 24→33 | 7/4/3→8/5/1 |
| fullPairOnly | 75 | full | velcross, osman | draw→hunter | 4→3 | 27→30 | 11/4/6→13/7/4 |

[ข้อมูล candidate 1](all-hospital-pairs.json) · [ข้อมูล candidate 2](full-varied-pairs.json) พร้อมคะแนนและผลงานรายตัว. จุดที่ตรวจแล้วไม่ทำซ้ำ: ขยายอายุรอยแยกไม่ช่วยการถูกยันต์, ปรับระยะเริ่มอย่างเดียวไม่พอ.
