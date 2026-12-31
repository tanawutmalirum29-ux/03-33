# แยกทดสอบหน้าต่าง F1 บน runtime446 (ไม่รับ)

ถอด patrol451 ออก คงเพียงช่อง HW27/HW28 ใน Standard ตาม patch 454. 18 เกม blocks21–23, matched start/loadout กับฐานเดิมทุกคู่. ผล W/D/L ฝ่ายระดับสูง:

| อาชีพ | Normal Hunter ก่อน→หลัง | คนหนี | Hard Survivor ก่อน→หลัง | คนหนี |
|---|---|---:|---|---:|
| Lilith | 1/2/0→0/2/1 | 5→8 | 2/0/1→2/1/0 | 8→8 |
| Nox | 0/0/3→0/0/3 | 10→10 | 1/2/0→1/2/0 | 8→8 |
| Vesper | 0/2/1→0/1/2 | 7→8 | 3/0/0→3/0/0 | 12→12 |

Nox ทั้งหกเกมผลเดิม; Lilith/Vesper ฝั่งผู้ล่า Normal ถดถอย, ทั้งชุดไม่มีชัยชนะ Normal hunter. มีการปีน HW28 สำเร็จจริงเพียงหนึ่งครั้ง (Hard vs Vesper, ไม่มีโดนใน 10s). จึงยังไม่รับผังใหม่แบบแยกเดี่ยวและไม่ปรับเกณฑ์. ข้อมูล [Lilith](cursedDoll.json), [Nox](blackout.json), [Vesper](shadow.json) มี audit follow-up หลังปีน; ตัดเฉพาะ trace ตัวใหญ่ของ Hunter.
