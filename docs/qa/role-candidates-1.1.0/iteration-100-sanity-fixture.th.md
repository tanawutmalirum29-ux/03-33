# ตรวจความถดถอย source98 และแก้ fixture สติ
source98 unit 1747/1749, skip0: fail legacy route water เดิม และ sanity-ui.test.js:56 (ทีมอีกคนสติ 97 แทน100). Build สร้าง offline ZIP 1,779,227 bytes. ไม่อ้างว่า unit ทั้งหมดผ่าน.

ตรวจต้นเหตุจาก source98: fixture ตั้ง b.floor=4/13 โดยสมมติว่า a อยู่ชั้นอื่น แต่ spawnRandom สามารถสุ่ม a อยู่ดาดฟ้าได้จริง. ทดลอง 100 seed ต่อแมพกับ fixture เดิม: ในหอพัก seed2/a.floor4/b.floor4 ห่าง3 เมตร สติ98, seed6 ห่าง5.89 เมตร สติ99, ผู้ล่าคนที่สองยังไม่ active ทั้งสองกรณี. จึงเป็น fixture วางคนให้อยู่ใกล้ผีโดยไม่ตั้งใจ ไม่ใช่ Vesper เปิร์กใหม่หรือ meter leakage. ทดสอบซ้ำเดิมครั้งหนึ่งผ่านเพราะสุ่มต่างกัน.

แก้เฉพาะ test/sanity-ui.test.js: กำหนด seed2 และ6 ในทั้งสองแมพ, เลือกชั้นที่ต่างจาก a แน่นอน พร้อม assert.notEqual; ทุกข้อ assert เดิมคงเดิมและเพิ่มการครอบคลุม seed. Focused 4/4. ไม่แก้ runtime, ไม่ลดเกณฑ์/ข้ามเทสต์. source100 e9087c35193c59d0fdd919e1635a22c0093cee13 tree 6e39dee352a91b465deb9b3c39e5f7584f070050.

ยืนยันเพิ่ม: hospital initializer ใช้ Math.random ไม่ใช่ spawnRandom จึง seed Math.random ภายในเฉพาะ test ด้วย t.mock.method; reset seed ต่อแมพ/กรณี (ทั้งการสุ่ม spawn และ perk ของ fixture). Focused 4/4 ซ้ำ. Revision 6bdd1afccaf05230b47f42dec5190751b0a56b83 tree 06dbb70f092f1cab5cb31c3dd8d7da9e7a0fbd4d, runtime ยังคงเดิม. ชุด full source100 เริ่มก่อนการล็อก RNG เพิ่ม จึงจะระบุแยก.

Full unit source100 เริ่มก่อนล็อก RNG รอบสอง: 1748/1749, skip0, 284.27s; sanity ผ่าน, fail เดิม legacy water mask2 order310,311,308. Build จาก dependency ที่มีอยู่ผ่านและ ZIP ถูกสร้าง (1,779,227 bytes). รุ่นใหม่ล็อก RNG ทั้งสองแมพทดสอบเฉพาะ 4/4 แยกตามบันทึกก่อนหน้า.
