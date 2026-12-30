# ช่างไฟ Expert — Holdout ไม่ใช่ทุกแมพ
source103 tree 766617b67ff42041f0a73b803ddb0b646d5571f4, เปลี่ยนเฉพาะ major ช่างไฟจาก Quiet เป็น Hope; ทั้งสอง seed ใหม่/สองแมพ.
| แมพ/คู่ | ผลเดิม→ใหม่ | หนี | ช่างไฟ คะแนน |
|---|---|---|---|
| Dorm Doll block2 | ชนะ→ชนะ | 4→3 | หนีทั้งคู่ 2234→3786 |
| Hospital Doll block2 | ชนะ→ชนะ | 4→4 | หนีทั้งคู่ 2685→3412 |
| Dorm Nox block4 | ชนะ→ชนะ | 4→4 | หนีทั้งคู่ 2163→2613 |
| Hospital Nox block4 | ชนะ→เสมอ | 3→2 | หนีทั้งคู่ 4160→4160 |

เมื่อรวมกับ initial: Dorm 4 คู่ ชนะ3→4, คนหนี12→14, ยังมีกรณีหนีลด1; Hospital 4 คู่ ชนะ2→2 แต่มีถดถอยชนะ→เสมอหนึ่งคู่. จึงไม่ใช้ Hospital. ทดลองรับเฉพาะ Expert Dorm Standard 4v1 ไม่อ่านชนิดผู้ล่าหรือ loadout ฝ่ายตรงข้าม; ต้องยืนยัน actual auto replay และ host/lobby/manual ก่อนส่ง runtime.
