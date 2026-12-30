# Candidate116 — แก้ออสมันค้างที่กล้องขณะยังล็อกสกิลหลังเกิดใหม่
Source115 ฐาน 2ea244de9386d346b9664b47ac6ad31ae68d99f4; candidate116 c110e211d8fcdb66e3c7bf072771d30e00a503af.
16/16 focused tests; ไม่เปลี่ยนเวลารอ คูลดาวน์ กฎกล้อง หรือความเร็ว.
ผลจับคู่จริง 6 เกม Osman, auto-loadouts, โรงพยาบาลและหอพัก Standard:
- Dorm expert survivors และ expert hunter เหมือน source115 ทุกค่า; Hard vs Hard control เวลา 328.05→297.375, หนี 4 เท่าเดิม, ตี 2 เท่าเดิม.
- Hospital Hard vs Hard control เหมือนเดิมทุกค่า. Expert survivors หนี 4→3 แต่ยังชนะ (ผู้ล่าระดับ hard ตี 5→7). Expert hunter ตี 4→5 ยังแพ้ หนี 4 เท่าเดิม.
- จาก trace เกม Expert hunter โรงพยาบาล: ก่อนแก้อยู่ B1 หน้ากล้อง (-30.00,-2.96) ไม่ขยับ 498.75–512.5s. หลังแก้ 498s อยู่ชั้น1 (-39.70,-23.35), เคลื่อนต่อเนื่องไปประตูจริง; ไม่พบ stall ครั้งนั้น.
ชนะ/แพ้/เสมอไม่เปลี่ยนทั้ง 6. ยังทดสอบ holdout และระดับอื่นต่อ ไม่ถือว่าผ่านเป้าชนะ 80%. Raw พร้อม source hash แนบ.
