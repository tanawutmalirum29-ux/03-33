# Master 21 ตัวละคร — ทดสอบระดับและ Full รอบ source205
Source205 7f51466f2155f8f9ffd9f1d718e0b5def1df4db3/tree9544bf8d0eb8f16ff2c86a9646ac1fa7b42cb998, ผลจริง 18 เกม seed block1; แยกจากผลเดิมและเกณฑ์ legacy18. ไม่เปลี่ยนค่าสเตตัส/เกณฑ์
## ผู้ล่า Standard 4v1 เทียบระดับข้างเคียง
| แมพ | ผู้ล่า | ระดับ vs คน | ผลผี | คนหนี | หัวใจที่ตี |
|---|---|---|---|---:|---:|
| Dorm | มัลเฟส | Normal/Easy | ชนะ | 0 | 5 |
| Hospital | มัลเฟส | Normal/Easy | แพ้ | 4 | 11 |
| Dorm | เวลครอส | Normal/Easy | แพ้ | 4 | 6 |
| Hospital | เวลครอส | Normal/Easy | แพ้ | 3 | 12 |
| Dorm | มัลเฟส | Hard/Normal | แพ้ | 4 | 3 |
| Hospital | มัลเฟส | Hard/Normal | แพ้ | 3 | 11 |
| Dorm | เวลครอส | Hard/Normal | แพ้ | 3 | 10 |
| Hospital | เวลครอส | Hard/Normal | แพ้ | 4 | 10 |
Normal/Easy 1/4 (มัลเฟส1/2 เวลครอส0/2), Hard/Normal0/4. ยังไม่ถึง60%. Dorm มัลเฟส Normal ชนะเพราะหมดเวลารอบ ไม่ใช่ตีทุกคนตาย. 
## คน Standard (ทีม Raven vs Velcross)
| แมพ | ระดับคน vs ผี | ผลคน | หนี | Raven Perfect/กด |
|---|---|---|---:|---:|
| Dorm | Normal/Easy | เสมอ | 2 | 7/7 |
| Hospital | Normal/Easy | ชนะ | 4 | 4/4 |
| Dorm | Hard/Normal | ชนะ | 3 | 3/3 |
| Hospital | Hard/Normal | ชนะ | 4 | 2/2 |
Normal1/2=50% ไม่ถึง60%, Hard2/2 ในตัวอย่างเล็ก (ไม่ใช่รับรองทุกทีม). 
## Full 8v2 = 10 ตัวละครจริง · Expert vs Hard
| ฝ่าย Expert | แมพ | ผลฝ่าย Expert | คนหนี | หัวใจที่ผู้ล่ารวมตี | Raven Perfect/กด |
|---|---|---|---:|---:|---:|
| มัลเฟส+ออสมัน | Dorm | ชนะ | 1 | 39 | 5/6 |
| มัลเฟส+ออสมัน | Hospital | ชนะ | 3 | 32 | 4/4 |
| เวลครอส+ออสมัน | Dorm | ชนะ | 1 | 37 | 8/8 |
| เวลครอส+ออสมัน | Hospital | ชนะ | 3 | 29 | 11/11 |
| Raven+ทีม 8 คน | Dorm | ชนะ | 7 | 15 | 1/1 |
| Raven+ทีม 8 คน | Hospital | ชนะ | 7 | 18 | 1/1 |
ฝ่าย Expert ชนะ6/6 รอบในกลุ่มนี้ แต่เป็นคนละทีม/คนละฝั่งและ seed เดียวต่อแมพ ไม่ใช่ผลยืนยัน >80% ทุกตัว ทุกขนาด หรือ 1v4; ไม่ปน Standard หรือชุดเดิม. ข้อมูลรายคนและสกิลอยู่ใน raw-tier-full-205.tar.gz.
Full exact source195 และ200 1867/1868 ผ่านทั้งสอง (legacy water-route mask2 เทสต์เดียวไม่ผ่าน, ไม่แก้เกณฑ์); source205 focused74/74, full suite รอตรวจผล. 

Full exact source205 1,870/1,871 ผ่าน; fail เดิม test/game.test.js legacy water route mask2, build ผ่าน. ไม่ข้ามการทดสอบหรือปรับเป้า.
