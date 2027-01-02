# Standard 4v1 ตรวจซ้ำผู้ล่าฝั่งที่ยังไม่ถึงเป้าหมาย

ฐาน [source478 block35](../current-role-tier-478/README.md), ผลใหม่ actual host บน runtime `e3e8f9f63eab3ac21894c1e86c17cea5098141c1`. 18 เกมใหม่จริง (Normal Hospital, Hard Dorm, Expert Dorm × 6 ผู้ล่า) ใช้ seed, จุดเกิด, เปิร์กหลัก/ย่อยเดิมทุกคู่. เปรียบเทียบ runtime หลังแก้หลายจุด ไม่อ้างว่าผลทุกคู่เกิดจาก patch เดียว. ฝั่งสูงเป็นผู้ล่า; เสมอไม่นับชนะ.

|แมพ/ระดับ|ก่อน W/D/L|หลัง W/D/L|ชนะ|เป้า|
|---|---|---|---|---|
|Hospital Normal vs Easy|0/1/5|0/1/5|0%|≥60%|
|Dorm Hard vs Normal|1/1/4|3/0/3|50%|≥60%|
|Dorm Expert vs Hard|2/1/3|2/1/3|33.3%|>80%|

## ผลรายตัว (จำนวนคนหนีจาก 4)
|อาชีพ|Hospital Normal|Dorm Hard|Dorm Expert|
|---|---|---|---|
|Warden|L3→L3|L4→W1|L3→L3|
|Evelyn|L4→L3|W0→W0|W0→W0|
|Lilith|D2→D2|L4→L4|W0→W0|
|Nox|L3→L3|L4→L4|L3→L3|
|Vesper|L4→L4|D2→W0|D2→D2|
|Osman|L4→L4|L3→L3|L4→L4|

Hard Warden และ Vesper ที่เคยค้างเส้นทางดีขึ้นใน seed นี้; role อื่นส่วนใหญ่ตรงเดิม. Hospital Normal Warden ลาดตระเวน426.8s/เห็นเป้าหมายช่วงทำงาน .5s, Vesper429s/5.75s: การค้นหาเป็นปัญหาหลัก ไม่ใช่แค่ติดผนัง. Expert Warden ยังติดใกล้เฟอร์นิเจอร์และกำแพง Roman ช่วง299–307.75s และช่วง317s เป็นต้นไป. Osman Dorm ชนะยัง 0 ในสองระดับที่ตรวจ; ต้องแยกตรวจการเข้า/ออกโลกภาพและการตีจริง. ไม่เปลี่ยนเกณฑ์หรือค่าสถานะ.

[หลักฐานรายตัวจริง](matches.json) รวมผล, loadouts, ทรัพยากร, สกิล, คะแนน, เวลาค้นหาและจุดติดขัด. รันด้วย `node scripts/check-current-role-tier.mjs normal easy hospital 0 hunter 35` เปลี่ยนระดับ/แมพ/role index ตามตาราง.
