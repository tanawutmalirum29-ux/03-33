# ยังไม่รับการขยาย route anchor ทุกอาชีพ (candidate293)

ตัวแก้จาก Osman/Lilith ขยายไปผู้ล่าทุกอาชีพใน Standard Dorm 4v1. 9 เกมเป้าหมายแก้การหมดเวลาค้างของ Warden และ Evelyn ได้จริง และ Vesper b5 จาก timeout แพ้เป็นตายครบ4. Focus11/11, full1897/1898 (legacy Normal Warden failure เดิม), build0.

แต่เมื่อทวน 54 เกม Dorm ใน 3 คู่ระดับ (source293 vs source287) จุดเริ่มและอาชีพตรงทุกคู่ พบผลเสียต่อสมดุลและเกิด timeout ใหม่ 4 เกม (Expert block1 Warden control/hunter, Evelyn control, Vesper control). ก่อนแก้มี 2 timeout ใน Hard Dorm ซึ่งหายไป, แต่ไม่ควรเก็บการเปลี่ยนนี้เพื่อให้ผีได้ชัยชนะจาก timeout ใหม่. ผลทดลองเทียบดังนี้:

| ระดับ | ฝ่ายสูงกว่า | W/D/L ก่อน→candidate | 
|---|---|---|
| Normal/Easy | คน | 5/0/1→6/0/0 |
| Normal/Easy | ผี | 2/1/3→2/0/4 |
| Hard/Normal | คน | 6/0/0→6/0/0 |
| Hard/Normal | ผี | 3/2/1→2/2/2 |
| Expert/Hard | คน | 6/0/0→6/0/0 |
| Expert/Hard | ผี | 2/0/4→3/0/3 |

Expert hunter raw 3/6 ใหม่รวม Warden timeout ที่ยังไม่ตรวจว่าเป็นชัยชนะตามกลยุทธ์. จึง **ไม่รับ candidate293** และคืน runtime source287 ทุกไฟล์ รวมเทสต์ที่แก้ตาม candidate นี้; เก็บข้อมูล [raw 54 เกม](raw-rejected-anchor-294.json) เทียบ [source287 adjacent](raw-adjacent-289.json) / [Expert](raw-expert-hard-288.json). ไม่เปลี่ยนกฎชนะ/แพ้หรือเกณฑ์หลังทดสอบ. แนวต่อไปแก้เฉพาะเมื่อพบอาการเดินวนจริง ไม่ขยายการเปลี่ยนเส้นทางทุกตัวทุกครั้ง. งานหลักถัดไปตามผู้ใช้: ให้ Vesper ใช้ร่างเงาเดินทางตั้งแต่เปิดรอบ และแสดงช่วงพักพุ่งบนปุ่มคนเล่น.
