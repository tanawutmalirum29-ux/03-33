# Hard Warden — แก้ grid anchor ขวางด้วยกำแพงโรมันจริง
ฐาน runtime474 (source481 docs). Block35 Hard Warden หอพัก Standard 4v1 ค้าง 40 วิ จุด x=-5.3375,z=-18.5,F1 ใกล้ผิวกำแพงโรมันหมายเลข1; ร่างจริงอยู่ห่าง 0.3497m (radius .23 + half-wall .11; ยังอยู่ฝั่งถูกต้อง) แต่กริดชี้ผ่านขอบกำแพง ทำให้ collision ปฏิเสธการเดิน. Expert พบอีกกำแพงใกล้เฟอร์นิเจอร์ที่ x=-8.5439,z=-11.475; ไม่เหมือนกันทุกจุด.
 
## ทดลองแล้วคัดทิ้ง
- Candidate481 เดินเบี่ยงผิวกำแพง: 8 คู่ดีขึ้น แต่ fixture ทั้งสองไม่ผ่าน (Hard เบี่ยง .38m แล้วกลับไป anchor; Expert มีเฟอร์นิเจอร์ขวางแนวตั้งฉาก). ไม่รับ.
- Candidate484 เพิ่มการเดินเบี่ยงแบบต่อเนื่อง/ตรวจมุมด้านข้าง: fixture 2/2 แต่ Expert block35 จำนวนหนี 3→4 แม้ไม่ติดกำแพง; ไม่รับ.
- Candidate485 จำกัดเฉพาะ Hard: block35 แพ้→ชนะ, แต่ holdout38 หนี 3→4; ไม่รับ.
 
## Candidate487
ใช้ A* ที่มีอยู่แล้วคำนวณอ้อมกำแพงเมื่อ **Hard Warden Standard solo 4v1** มีการชนขอบจริงต่อเนื่อง 1.5 วิ; หากไม่มีทางอ้อมที่ถูกกฎหมายให้คงทางเดิม. ตรวจรัศมีร่างจริง .23m และลำดับการตรวจ collision x/z ทุกช่วงก่อนเลือก anchor ใหม่. ไม่แก้กำแพง ความเร็ว คูลดาวน์ พลังโจมตี การคุ้มกัน 60 วินาที หรือข้อมูลลับ. Fixture ตำแหน่งจริงเดินอ้อมกว่า 2.5m โดยกำแพงยังอยู่ ไม่พัง/ไม่ปีน/ไม่เทเลพอร์ต ผ่าน 1/1.
 
| Block | W/D/L | หนี | ตีจริง |
|---|---|---:|---:|
|35|L→W|4→1|4→18|
|36|L→L|4→4|4→4|
|37|W→W|0→0|20→20|
|38|L→L|3→3|8→9|
|39|W→W|0→0|19→19|
|40|W→W|1→1|18→18|
|41|W→W|0→0|19→19|
 
รวม 4W/0D/3L→5W/0D/2L, หนี 12→9, ตีจริง 92→107. 5 คู่ตรงกัน ไม่มีคู่ที่หนีเพิ่มหรือ W/D/L ถดถอย; อัตราชนะ 5/7=71.4% ในชุดเฉพาะตัวนี้ เทียบเกณฑ์ Hard≥60% แต่ไม่ใช่ผลรวม 18 อาชีพ. block35 stall40→0, block38 ไม่มี stall ยาว. Expert ไม่ถูกแก้. [ข้อมูลจับคู่](pairs.json). รอ exact combined replay และ full tests ก่อนรับ runtime.

Exact combined verification with Vesper stair fix: 4/4 replays match (Warden Hard35 +38, Vesper Hard35, unchanged Expert Warden35), including spawn, loadout, W/D/L, escapes, time and personal results. Full suite 1937/1938 only old Classic case16 failure; no new failure. รับเฉพาะ Hard Warden Standard solo4.
