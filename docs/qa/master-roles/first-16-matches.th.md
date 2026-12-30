# ผลทดสอบ Master 16 แมตช์ (30 ธ.ค. 2569)
ผลจริงจาก source 747fa0385c2ee476b70b6c029678e7842f12eb89 / tree db7c335c95868175e246a199e4bc27b989a7db9d (ก่อนแก้ UI/rig เพิ่มเติม) ใช้ host game จริง ไม่บังคับการเคลื่อนที่ การโจมตี หรือผลชนะ ไม่ใช้กับเกณฑ์ benchmark 18 อาชีพเดิม

| ระดับสูงกว่า vs รองลงมา | ฝั่งทดสอบ | ชนะ | เสมอ | แพ้ | รวม |
|---|---|---:|---:|---:|---:|
| ปกติ vs ง่าย | ผู้รอดชีวิต | 1 | 0 | 1 | 2 |
| ปกติ vs ง่าย | ผู้ล่า | 0 | 0 | 2 | 2 |
| ยาก vs ปกติ | ผู้รอดชีวิต | 2 | 0 | 0 | 2 |
| ยาก vs ปกติ | ผู้ล่า | 0 | 0 | 2 | 2 |
| ผู้เชี่ยวชาญ vs ยาก | ผู้รอดชีวิต | 2 | 1 | 1 | 4 |
| ผู้เชี่ยวชาญ vs ยาก | ผู้ล่า | 1 | 3 | 0 | 4 |

ผู้เชี่ยวชาญรวม 4 เกมต่อฝั่ง สองแมพ Standard 4v1 และ Full 8v2 (10 ตัวละครจริง) ยังไม่ผ่านเป้าชนะ >80% และผลผู้ล่าระดับปกติ/ยากยังไม่ถึง 60% ตัวเลขเล็กและใช้ทั้งสอง Master ในเกมเดียว ไม่ใช่อัตราชนะเฉพาะตัวแบบแยกผลจากเพื่อน จำเป็นต้องเพิ่มชุดเทียบและวัดผลทั้งสองฝั่งต่อ ไม่เปลี่ยนเกณฑ์

| แมพ | ระดับ | ฝั่งทดสอบ | ขนาด | ผลชนะทีม | หนี | Raven คะแนน | Raven สกิล* | Raven ถ่วงวินาที** | Velcross คะแนน | Velcross ตี | Velcross สกิล* |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| dorm | expert | hunter | full | hunter | 0 | 3642 | 3 | 7.25 | 7647 | 26 | 3 |
| dorm | expert | hunter | standard | draw | 2 | 4016 | 5 | 15.25 | 4248 | 17 | 3 |
| dorm | expert | survivors | full | hunter | 1 | 1079 | 6 | 9.5 | 7647 | 27 | 3 |
| dorm | expert | survivors | standard | survivors | 3 | 3577 | 6 | 9 | 3002 | 13 | 2 |
| dorm | hard | hunter | standard | survivors | 3 | 2977 | 2 | 2.25 | 2475 | 11 | 2 |
| dorm | hard | survivors | standard | survivors | 3 | 4521 | 8 | 543.75 | 2060 | 4 | 3 |
| dorm | normal | hunter | standard | survivors | 3 | 3451 | 1 | 2 | 3717 | 16 | 2 |
| dorm | normal | survivors | standard | hunter | 1 | 2869 | 5 | 3 | 4107 | 16 | 3 |
| hospital | expert | hunter | full | draw | 4 | 4043 | 6 | 16.75 | 3445 | 13 | 7 |
| hospital | expert | hunter | standard | draw | 2 | 3608 | 2 | 2.5 | 3454 | 13 | 4 |
| hospital | expert | survivors | full | survivors | 8 | 2532 | 8 | 27.25 | 1003 | 5 | 0 |
| hospital | expert | survivors | standard | draw | 2 | 3107 | 2 | 0.5 | 3380 | 12 | 6 |
| hospital | hard | hunter | standard | survivors | 4 | 3155 | 2 | 8.25 | 1670 | 8 | 3 |
| hospital | hard | survivors | standard | survivors | 4 | 4827 | 3 | 5.75 | 832 | 4 | 1 |
| hospital | normal | hunter | standard | survivors | 4 | 2750 | 0 | 0 | 1227 | 6 | 2 |
| hospital | normal | survivors | standard | survivors | 4 | 3879 | 0 | 3 | 364 | 2 | 0 |

*ช่องสกิลคือเครดิต score-system ที่บันทึกโดย host ไม่ใช่จำนวนครั้งที่กดหรืออัตราความสำเร็จ จึงเพิ่ม passive QA probe ใน harness รอบถัดไปเพื่อแยกการกด การพุ่ง การตีสำเร็จ การพลาด และ Perfect Dodge จริง

**เวลา delay จาก score-system; ค่า 543.75 วินาทีในหอพัก Hard survivor เป็นผลจาก host match 933.025 วินาที ไม่ยืนยันว่าไล่คนเดียวต่อเนื่องทั้งหมด ต้องทวน trace ก่อนใช้ปรับคะแนน

การทดสอบการทำงาน: focused 51/51, Lobby/DO 8 connection 6 สถานการณ์ผ่าน (ordered in-memory RTC surrogate, ไม่ใช่ WAN); touch/keyboard Velcross และ Raven ใน Chromium software WebGL ทั้งสองแมพผ่าน สกิลกดจริงและหัวใจตรง host. Full suite source170 พบข้อผิดพลาด registry/circular, rig obstacle, generic HUD state; แก้แยกใน source171/174 แล้ว (focused 32/32 และ 44/44 ตามลำดับ) ยังรอ full source174. Legacy water route มี failure อยู่ก่อนเปลี่ยน Master. ไม่ใช่ผล pass ครบหรือรับรองสมดุล.
