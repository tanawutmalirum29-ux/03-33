# รอบ 73 — เปิร์กหลักเฉพาะผู้ล่าในโรงพยาบาล 4v1
36 เกมจริงเพิ่มเติม source65 (ระดับปกติ/ยากไม่มีการเปลี่ยนจาก source68) สลับชุดตัวละคร block2 และ block3 จับคู่ seed/start/roles เปลี่ยนเฉพาะ major ผู้ล่า; ระดับยากเทียบ recommended เดิมโดยตรง, ปกติเทียบ random perk ที่เลือกแบบ deterministic แยก RNG จากเกม (ชุดนี้สุ่มได้ hearing/revenge เท่านั้น จึงไม่สรุปแทนทุกเปิร์ก). 
| ระดับ / บอท | เดิม / ใหม่ | ชนะ เดิม→ใหม่ (2 คู่) | เสมอ | คนหนี |
|---|---|---|---|---|
| ปกติ ผู้คุม | Revenge→Fear | 1→0 | 1→2 | 3→4 |
| ปกติ เอเวลิน | Hearing→Fear | 0→0 | 1→0 | 5→6 |
| ปกติ ลิลิธ | Hearing→Fear | 0→0 | 1→1 | 5→5 |
| ปกติ น็อกซ์ | Revenge→Fear | 1→2 | 0→0 | 4→1 |
| ปกติ เวสเปอร์ | Revenge→Hearing | 0→0 | 0→0 | 7→7 |
| ยาก ผู้คุม | Bloodlust→Hearing | 0→1 | 0→0 | 6→3 |
| ยาก เอเวลิน | HopeExtinguished→Hearing | 0→0 | 1→0 | 5→6 |
| ยาก น็อกซ์ | Silent→Fear | 0→0 | 0→1 | 7→5 |
| ยาก เวสเปอร์ | Restless→Hearing | 1→0 | 1→0 | 3→7 |
ปกติรวม 2/10→2/10, ยากรวม 1/8→1/8 แม้จำนวนตีเพิ่ม แต่มีบางอาชีพเสียหายจริง จึงไม่ใช้ทั้งชุด.
สรุปเลือกเฉพาะ **น็อกซ์ปกติ/ยาก Fear** และ **ผู้คุมยาก Hearing** เฉพาะ Standard Hospital 4v1 และเฉพาะการเลือกบอทอัตโนมัติ. น็อกซ์ยากมีหลักฐานสอง seed ก่อนหน้าจาก Silent→Fear เป็น loss→win และ loss→draw; สอง seed ใหม่ loss เท่าเดิมและ loss→draw, คนหนีลดทุกคู่. น็อกซ์ปกติ 2 seed ใหม่ win เพิ่ม 1 และคง win, ก่อนหน้าจาก Silent ดีขึ้นอีก 1 ชนะ. ผู้คุมยากเปรียบ recommended Bloodlust โดยตรงได้ชนะเพิ่ม1 และอีกนัดเท่าเดิม; ผลก่อนหน้าเทียบ Silent มี draw→win. ตัวอื่นและโหมดอื่นคงตามเดิม, ไม่เพิ่มสเตตัสและไม่อ้างว่าจะผ่าน 60% ทุกอาชีพ. ผู้เล่นเลือกเองได้เหมือนเดิม.

นำเข้า policy เฉพาะ context ที่ผ่านจริง: source73 7ddf1fd56553e1f62ada983489d5815a680b4ad1 tree5da79f8919cb415dd201a06739fc28d6f36c7d1b. ทดสอบจริงผ่าน lobby/host/arena, explicit human/bot และ scope อื่นคงเดิม 38/38. รันเกมโดยไม่ระบุ major เพื่อให้ autoเลือกจริง 3 นัด ตรง replay explicit perk ก่อนหน้าใน seed/start/roles/winner/escaped/seconds/survivors/opponents ทุกช่อง: Nox normal Fear ชนะ, Warden hard Hearing ชนะ, Nox hard Fear เสมอ. ไม่ปะปนผล fixed-loadout ที่ผู้ทดสอบเลือกเอง.
