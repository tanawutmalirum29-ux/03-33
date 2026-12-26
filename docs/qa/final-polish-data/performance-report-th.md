# ตรวจประสิทธิภาพและทรัพยากร Final Polish — 03:33 โรงพยาบาล
ต้นทาง PR85 24bc955/tree 444324. ใช้ Chromium software/WebGL viewport 760×428, DPR1, quality low และ engine render จริง. ฉากทดสอบจัดตำแหน่งตัวละครเพื่อวัด draw calls/ทรัพยากรเท่านั้น ไม่ใช่การแข่งขันจริง. ไม่เหมารวมตัวเลข ms จาก software renderer เป็น FPS บนมือถือ.

## 1. การจัดการหน่วยความจำที่มีอยู่
- สร้าง floor โรงพยาบาลเมื่อจำเป็น; แสดง floor ปัจจุบัน/ระดับที่มองเห็นได้ตามทางเชื่อม; 4 floor สูงสุด.
- Static meshes รวมตามวัสดุ; ใช้ template furniture/ประตู/ไฟซ้ำ; instance เมื่อ ≥4; ป้ายเป็น atlas ชั้นละชุด.
- รายละเอียดเป็น cell LOD ตามระยะ; เฉพาะ cell ใกล้และ prewarm 1 ต่อ frame; LRU เก็บ cell inactive ล่าสุด8; dispose geometry ที่เป็นเจ้าของและ instanced mesh เมื่อออกจาก cache.
- ตัวละครแต่ละ slot มีโมเดลเดียว; เปลี่ยนอาชีพ dispose geometry; ผี primary cache สูงสุด3 variants; partner เปลี่ยนแล้ว dispose. วัสดุ world ใช้ร่วมกัน.
- การทดสอบตำแหน่งจริงทุก134 ห้องทั้ง4ชั้น ×3 traversal =402 ตำแหน่ง/804 render frames, ไม่มี browser error. หลัง GC heap30.21→30.64→30.71 MiB. Reachable geometry bytes39.16→39.16→40.40 MiB (ทิศ reverse LRU ต่าง), สูงสุด41.42; GPU geometries424→424→430, texture9 คงที่. ไม่พบ growth แบบไม่จำกัด.

## 2. พบและแก้ resource leak ที่พิสูจน์ซ้ำได้
เมื่อมองเป็นผีและเปลี่ยนผีคู่หูระหว่างหุ่นพยาบาลกับเงาไฟดับหลายรอบ: `vision.originalColor` สร้าง shader clone จาก pulse material ของโมเดลเฉพาะ instance. `scene.releaseModel` ลบ geometry และ dispose pulse ต้นฉบับ แต่ไม่ได้ dispose shader clone ใน WeakMap. WebGLProgram.usedTimes เพิ่มทุกครั้งที่ render blackout ใหม่. WeakMap ไม่แทนการ dispose โปรแกรม GPU โดยตรง.
แก้ `vision.releaseOwnedMaterials(obj)` เรียก dispose เฉพาะ clone ของ obj.userData.ownedMaterials, ลบ key, แล้ว scene dispose ของต้นฉบับตามเดิม. ไม่ dispose shared world shader/geometry; ไม่ปรับตำแหน่ง ชน การมองเห็นหรือกติกา.

|ทดสอบ 18 รอบ สลับคู่หูจริง|ก่อนแก้|หลังแก้|
|---|---:|---:|
|WebGLProgram references ต้น→ท้าย|15→24|15→16 (วน15/16)|
|จำนวน program|4|4|
|Draw calls หุ่น/เงา|74/81|74/81|
|Triangles หุ่น/เงา|77,566/79,332|77,566/79,332|
|GPU geometries หุ่น/เงา|72/79|72/79|
|GPU textures|6|6|
|Browser errors|0|0|

Regression `node scripts/check-hospital-material-release.mjs [checkout]` ตั้ง environment PLAYWRIGHT_MODULE และ CHROMIUM_MODULE หรือ CHROMIUM_EXECUTABLE ตามเครื่อง. Script assertion FAIL บน baseline (actual ref17 expected16) และ PASS ทั้ง tiny patch candidate และ polish QA freeze; actual geometry/triangles unchanged. ทดสอบจริง 18 รอบทั้งสองฝั่ง. Heap ไม่แตกต่างอย่างมีนัย จึงไม่อ้างลด MiB จาก shader fix.

## 3. Comparative repeated rounds (exact pre-watchdog source manifest 2f9c6720…)
8 rounds/157 render frames เปลี่ยนอาชีพทั้ง4/ผี3 เงื่อนไขเท่ากัน, ไม่มี browser error.

|ฉาก|ก่อน Draw/Triangles|หลัง Draw/Triangles|
|---|---:|---:|
|F1 lobby|64/52,596|64/52,596|
|B1 parking|26/46,146|26/46,146|
|F2 ICU|22/58,432|22/58,432|
|RF helipad|24/17,924|22/18,614|
|MRI|40/50,744|40/50,744|
|CT|45/60,108|45/60,108|
|ห้องผ่าตัด|39/100,812|39/100,812|
|ห้องเก็บศพ|11/30,990|11/30,990|
|ครัว|46/58,844|46/58,844|
|ห้องน้ำ|11/28,294|11/28,294|
|ฟิวส์|19/35,494|19/35,494|
|8 มนุษย์+2 ผี idle|260/292,235|260/292,235|
|8 มนุษย์+2 ผีทำงาน|264/293,371|264/293,371|
ช่วง final 8+2 draws256–274 เท่ากัน; roof เพิ่ม690 triangles (+3.85%) แต่ลด2 draw calls จาก visual polish. Reachable scene geometry ends42.87→42.93 MiB (+64 KiB); forced-GC heap32.42→32.52 MiB; GPU textures18 ทั้งสอง. รอบ6–8 heap ~32 MiB คงที่. Startup/frame time แปรผันจากการทดสอบพร้อมกันใน cloud จึงไม่สรุป speedup/real mobile FPS. ไม่มี evidence ให้เสี่ยง rewrite geometry/dorm.

หลักฐานดิบ: base.jsonl, current-freeze.jsonl, hunter-old.jsonl, hunter-fixed.jsonl, material-regression-{old,fixed,final}.jsonl, tour-base.jsonl. Script source check-hospital-material-release.mjs + bench.mjs/tour.mjs (read-only QA bundle seams). ข้อจำกัด: ไม่ใช่ iPhone/iPad/Android hardware FPS, shader ref count ไม่เท่ากับ VRAM bytes. Browser engine software renderer จริงและใช้ source render production ไม่ได้ทดสอบ network latency ใน benchmark นี้.

## 4. Final freeze revalidation
รัน comparative ซ้ำบน exact tree `f9b7f92421cb6d2cd4d2ef7676c0ea5478febfba` (source manifest `a6f0dcbfcd06d7b211e470c95f41571c6c7a9cd80905e2c75baa46f5a4243a7f`) หลังจบ 562 simulation: 8 rounds/157 render frames, 0 errors. ทุกฉากด้านในและ team fixture draw/triangle ตรงกับตารางข้างบนทุกค่า, roof22/18,614 คงเดิม, team range256–274. Reachable geometry42.93 MiB, GPU textures18, GPU geometries451, forced GC heapรอบ1–8 30.64/31.41/31.54/31.86/32.24/32.13/32.14/32.54 MiB. Evidence performance-final-freeze.jsonl. ไม่มี regression ใน metric rendering ที่วัดได้, ไม่มีคำอ้าง FPS มือถือจริง.
