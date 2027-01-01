# Full Hospital Vesper + Osman — ตรวจคู่ผู้ล่าจริง (ยังไม่รับ candidate)

ฐาน PR177 `ecd2c6c92fd68fde51afb810c4ea41aa31e89a88` runtime c72a1871. Actual Full8v2 block53, Normal/Easy และ Expert/Hard, observer passive ที่ตรวจแต่ละผู้ล่าผ่าน asHunter และคืน reference เดิม; ผลตรงชุด 36 เกมทุกฟิลด์สำคัญ. คู่ผู้ล่าคนละชั้น/คนละโลกบ่อย ไม่ใช่ยืนประกบกันเสมอ. Normal ระยะห่าง <12m ในชั้น/โลกเดียว 42s, Expert22s. Normal Vesper dash37, Expert49, ทุก dash ที่บันทึก success; แต่เวลา patrol สูง521.25/494.5s, skill 13.5/18s. Osman ใช้โลกภาพ Normal238.5s, Expert210.75s, ถ่าย 5 รอบทั้งคู่, ผู้รอดชีวิตเข้าสู่ภาพจริง 1 ครั้งและได้รับ photo-hit 1 ครั้งต่อเกม.

Expert ช่วงท้าย patrol140s; observer trace 53 sample ที่พร้อมใช้ skill และเป้าหมายเดินลาดตระเวนชั้นเดียวไกลกว่า8m, 41 sample ขณะไม่มีทางหนีเปิด. ตัวอย่างเวลา515.5s อยู่หลังคา (-13.12,22.6) ไปจุดสาธารณะ (-19,-9), ไม่เห็นเป้าหมาย. ระบบเดิมไม่อนุญาต planned shadow travel ใหม่หลัง report.

ทดลองเฉพาะ Expert Full8v2 ใน Hospital ให้พิจารณา planned travel ระหว่างทางหนีทุกบานยังล็อกตามสถานะสาธารณะ, คง collision preview, ต้นทุนคืนร่าง/คูลดาวน์เดิม, ความคุ้มระยะ .75m, ไม่ใช้เมื่อมี trail, ไม่เพิ่มการอ่านข้อมูล. เมื่อประตูเปิดไม่อนุญาตเริ่ม planned travel เพิ่ม. Focus6/6. ผลคู่จริง:

|Block/level|ผลจากผู้ล่า|หนี|Vesper hits|Osman hits|Vesper dash รวม (ท้ายเกม)|เวลาจบ|
|---|---|---|---|---|---|---|
|53 Expert|L→L|8→8|7→8|5→4|49→55 (8→14)|722.225→676.3|
|53 Normal (ฐาน)|L|7|16|7|37|768.575|
|56 Expert (fresh ฐาน)|W|2|16|13|66 (7)|900.825|

ไม่ถูกกติกาที่จะนับจำนวน dash เป็นชัยชนะ: การพุ่งเพิ่มแต่ทีมตีรวมเท่าเดิม หนีครบ8 และเสียเวลาเร็วกว่าก่อน. **ไม่รับ** candidate คืน runtime/test. ไม่จำเป็นรัน holdout56 candidate เพราะไม่มีผลดีในรอบแรก; ฐาน56 ใช้ศึกษาความแตกต่างของการเล่นคู่ในทีมใหม่. [ผลจริง](results.json) ลบ trace/samples ขนาดใหญ่คง event, บทบาท จุดเกิด และ metrics. ไม่ merge main หรือเปลี่ยนเกณฑ์.
