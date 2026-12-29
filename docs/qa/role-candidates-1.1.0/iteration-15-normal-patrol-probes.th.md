# รอบ 15 · ผีปกติอ่านสัญญาณจบคดีของโรงพยาบาล

เปลี่ยนเฉพาะช่วงท้ายของ AI ผีระดับปกติ: เมื่อจำนวนภารกิจหลักที่ผู้เล่นเห็นบอกว่าจบคดี ให้ตรวจทางหนีที่รู้จากผังจริงได้ก่อนประตูเปิด ไม่ใช้ตำแหน่งผู้เล่นลับ ความคืบหน้าเปิดประตูที่ผู้ล่าไม่เห็น หรือเปลี่ยนความเร็ว/ระยะตี. เกณฑ์เดิมคงไว้.

ผล paired probe โรงพยาบาลจากชุด 13 ก่อนแก้ เทียบชุดทดลองนโยบายเดียว: 12 เกม รันจบจริง ทุก seed/ตำแหน่งเกิด/อาชีพตรงกัน.

| ฝั่งทดสอบ | ทีม | ผลก่อน→หลัง | จำนวนคนหนี |
|---|---:|---|---:|
| normal hunter | 0 | hunter→hunter | 1→1 |
| normal hunter | 1 | hunter→hunter | 0→0 |
| normal hunter | 2 | hunter→hunter | 1→0 |
| normal hunter | 3 | survivors→survivors | 3→4 |
| normal hunter | 4 | draw→hunter | 2→1 |
| normal hunter | 5 | survivors→survivors | 3→3 |
| hard survivors | 0 | draw→draw | 2→2 |
| hard survivors | 1 | survivors→survivors | 3→4 |
| hard survivors | 2 | survivors→survivors | 4→4 |
| hard survivors | 3 | survivors→survivors | 3→3 |
| hard survivors | 4 | hunter→draw | 1→2 |
| hard survivors | 5 | draw→draw | 2→2 |
ผีปกติเจอง่ายที่โรงพยาบาลชนะ 3/6→4/6, หอพักเดิม 4/6 ไม่แตะโค้ด AI หอพัก; ค่าประมาณรวมจากการทดลอง 7/12→8/12 (66.7%). ยังต้องตรวจ 72 เกมที่ต้นฉบับผสานแล้ว. คนระดับยากเจอผีปกติที่ปรับแล้วชนะ 3/6 เท่าเดิม (ทีม 4 จากแพ้เป็นเสมอ); รวมหอพักเดิม 7/12 ยังต่ำกว่า 60%. ไม่ลดความฉลาดผีเพื่อให้คนผ่าน.

Regression 1/1: ปกติไม่เริ่มตรวจทางหนีก่อนคดีจบ, ตำแหน่งคนที่ซ่อนอยู่ไม่มีผลต่อจุดที่เลือก, ง่ายยังไม่ได้พฤติกรรมนี้.

ข้อมูลดิบ [iteration-15-normal-patrol-probes-data.zip](iteration-15-normal-patrol-probes-data.zip) SHA256 `9376a47d397737133772ddecbbc45057137710c58c82ec36f7db1ef6ffb5ca87`.
