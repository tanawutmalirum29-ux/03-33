# Standard — ช่องปีนจริงและจุดไล่ล่า B1 (ไม่รับ candidate)

ฐาน runtime PR177 79264f2; 36 เกมฝั่งคนจาก Standard block35 ไม่พบ authored window vault ใน host observer (ไม่ได้แปลว่าไม่มี vault ใด ๆ: Roman/ไม้พับแยกประเภท). ตรวจซ้ำ 6 เกมแบบ passive ทุก 0.125s ผลและสถิติรายคนตรงต้นฉบับทุกค่า.

|ตัวอย่าง|เห็นผี ≤7.5m|ช่องปีน ≤2.4m|ช่องปีน ≤5m + LOS|ปีนหน้าต่างจริง|vault starts ทุกชนิด|
|---|---:|---:|---:|---:|---:|
|hospital expert warden|274|11|18|0|3|
|hospital expert cursedDoll|613|0|14|0|2|
|hospital expert blackout|478|9|29|0|7|
|dorm hard doll|646|17|31|0|0|
|dorm hard blackout|709|21|24|0|3|
|dorm hard shadow|828|13|29|0|0|

ตัวเลข sample ต่อผู้เล่น ไม่ใช่วินาทีหรือจำนวนการไล่แยกครั้ง. โอกาสหน้าต่างจริงน้อย. ทดลอง lookahead Expert Hospital ขยายระยะเห็นจริง 5.4→7.5m เฉพาะการเลือกเส้นปีน, ทางเข้าถึง 4.2m, คง LOS, sweep collision และ margin เวลาเดิม. 3 เกมตรงเดิมทั้งหมด (D2/L1/L0) ไม่มีประโยชน์จึงไม่รับ.

จาก 36 catch events ใน 3 เกม Expert Hospital พบ18ครั้งอยู่ B1 z<-25 และ13ครั้งในระยะ7m ของจุดร้อน (5,-28),(-23,-28); พิกัดที่บันทึกเป็นผู้ล่าขณะ catch ไม่ใช่ตำแหน่งเหยื่อแบบเที่ยงตรง. ทดลองเพิ่มเฉพาะ Standard สองช่องจริง: HW27 (6.8,-29) ผนังห้องชันสูตร B1-007 ไปโถง; HW28 (-21.19,-29) ห้องไฟ B1-001 ไปโถง. ทั้งคนและผีปีนได้ตามกติกาเดิม. Geometry windows68/68 pallets40/40, route checker exit0 ไม่มี station split. ไม่ได้ทดสอบ renderer ของ candidate เพราะผลการแข่งขันไม่ผ่าน.

ผล W/D/L ของฝั่งระดับสูง ตามด้วยจำนวนคนหนี และ (จำนวน catch ของผู้ล่า):

|ฝั่งสูง|ผี|Base35|ทั้งคู่35|เฉพาะ HW27|เฉพาะ HW28|HW27 holdout36|
|---|---|---|---|---|---|---|
|expert survivors|warden|D2 (7)|W3 (6)|D2 (7)|W3 (6)|D2 (9)→D2 (9)|
|expert survivors|cursedDoll|L1 (15)|L1 (16)|D2 (12)|D2 (12)|D2 (8)→L0 (17)|
|expert survivors|blackout|L0 (15)|L1 (15)|L0 (15)|L1 (15)|D2 (13)→D2 (13)|
|hard hunter|warden|L4 (5)|L4 (8)|L4 (5)|L4 (8)|D2 (13)→D2 (13)|
|hard hunter|cursedDoll|W1 (13)|W1 (13)|W1 (13)|W1 (13)|W1 (16)→W1 (16)|
|hard hunter|blackout|W0 (18)|D2 (11)|W0 (18)|D2 (11)|D2 (18)→D2 (18)|

ทั้ง 24 คู่แผนที่ (6 ทั้งคู่ + 12 แยก + 6 holdout) จุดเกิด seed loadout ตรง. ทั้งคู่เพิ่มผล Expert Warden D→W แต่ Hard Nox W→D จึงไม่รับ. HW28 ตัวเดียวก็ทำ Hard Nox W→D. HW27 ตัวเดียวทำ Expert Lilith L→D ใน block35 แต่ block36 D2→L0 catches8→17 ทำให้ผลถดถอย จึงไม่รับแม้ Hard hunter 6 คู่เดิมทุกผล.

ทั้งคู่ทำให้ Electrician และ Novice ปีนจริงสองครั้งในเกม Lilith35, 1.1s ต่อครั้ง ไม่ถูกตีภายใน 10s แต่มองไม่เห็นผีตอนเริ่มปีน; ไม่อ้างว่าเป็นจู๊คสำเร็จ. HW28 ตัวเดียวปีนจริงหนึ่งครั้งเช่นกัน. ไม่มีการเปลี่ยน runtime หรือผังจริงใน PR. [ข้อมูล audit](natural-audit.json), [lookahead](lookahead.json), ผลทั้ง 24 คู่แยกตามไฟล์ high-side-role-index.

วิธีทำซ้ำ passive audit: คัดลอก observer.mjs ไปที่ scripts/check-natural-window-opportunities-local.mjs แล้วรัน node scripts/check-natural-window-opportunities-local.mjs expert hard hospital 2 survivors 35 (เปลี่ยน role index/ระดับ/แมพตามตาราง). Observer อ่านข้อมูลสำหรับ QA เท่านั้น ไม่ใช้ใน AI.
