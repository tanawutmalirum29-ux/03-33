# รอบ 72 — ทดสอบเปิร์กเสียงด้วย seed และทีมอื่น
36 เกม holdout ใหม่ source65, hospital standard, block1 (ชุดผู้รอดชีวิตสลับอาชีพ), จับคู่ Silent/Hearing/Fear โดยตำแหน่งเกิดและ seed/roles เดิมทุกชุด เปลี่ยนแต่ major ผู้ล่า.
| ระดับ/เปิร์ก | ชนะเดิม→ใหม่ | เสมอเดิม→ใหม่ | ตี ก่อน→หลัง | หนี ก่อน→หลัง | ตาย ก่อน→หลัง |
|---|---|---|---|---|---|
| ปกติ Hearing | 0→1/6 | 2→0 | 61→61 | 19→18 | 5→6 |
| ปกติ Fear | 0→3/6 | 2→1 | 61→80 | 19→13 | 5→11 |
| ยาก Hearing | 2→3/6 | 0→1 | 68→74 | 16→11 | 8→13 |
| ยาก Fear | 2→0/6 | 0→3 | 68→74 | 16→17 | 8→7 |
รวม block0+1: ปกติ Silent 0/12, Hearing 3/12, Fear 3/12; ยาก Silent2/12, Hearing4/12, Fear2/12. Fear ปกติมีผลทีมดีกว่า baseline ทั้งสอง block (ไม่เสียผลทีมเดิม); Hearing ยากไม่เสียผลทีมเดิมและลดคนหนี. แต่อัตราชนะรวมยังไม่ถึง60%, ยังไม่ควรเปลี่ยนเปิร์กทุกตัวเหมือนกัน.
- Nox (blackout) hard: fear เปลี่ยน loss→win และ loss→draw ในสอง seed; silent คือเปิร์กแนะนำเดิม. 
- Warden hard: Hearing ทำ draw→win และลดคนหนีทั้งสอง seed; current major Bloodlust ต้องเทียบจริง.
- Doll hard: Hearing loss→draw และคง win; current Hope Extinguished ต้องเทียบจริง.
- Vesper hard: Hearing loss→win ใน holdout; current Restless ต้องเทียบจริง.
ทดสอบแบบแยกอาชีพและเทียบ current recommended ต่อ ไม่แก้สเตตัสหรือความสามารถเดิม.
