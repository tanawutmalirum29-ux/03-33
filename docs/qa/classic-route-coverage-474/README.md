# Classic Dorm route coverage — ตรวจ failure เดิม
ต้นทาง main cb65f7cd12602abee5e0d342994edc39cea6b068 และ PR #177 source474 3218d4e761c7baa560b557034d610faa61e88607 มี test/game.test.js SHA256 เดียวกัน 5c136f7808c5f1d1e46df622835542b54ede5dc30fb9a3ae3f79b749b02ca6b2.

ตัวเลข 1935/1936 คือ top-level Node tests ไม่ใช่ 95/96 Classic routes. เทสต์เดิมหยุดใน case16 mask2, order310,311,308 หลังแพ้จริงครบ 8 ครั้ง; 15 case ก่อนหน้าผ่าน, 80 เคสหลังยังไม่รันใน invocation เดิม. ข้อความ stage water goal(0,3.5) เป็นทางเดินก่อนจุดทำงาน ไม่ใช่หลักฐานว่าระบบน้ำเสีย.

ทดสอบ case16 แยกด้วย driver เดิม, seed เดิม, 8 ครั้งเดิม บน main และ PR: ทั้งคู่แพ้ 8/8; event/ตำแหน่งของการแพ้ทั้ง 8 ตรงกัน byte-for-byte ([main](main-case16.json), [PR](pr-case16.json)). จึงยืนยันว่าไม่ได้เกิดจาก Vesper patch และมีปัญหาอยู่ใน main ด้วย. ไม่แก้เกณฑ์ข้อสอบเพื่อให้ผ่าน.

กำลังทำ diagnostic เพิ่มที่ case17–96 ไม่หยุดเมื่อ case ใดแพ้ครบ 8 แต่สุดท้าย assertion ยังคง fail หากมี case ที่ไม่สำเร็จ. ไม่แก้ unit test จริง.

## ผล diagnostic 16–96
รันครบ 81 เส้นทางเพิ่มเติม: ผ่าน 52/81, แพ้ครบ 8 ครั้ง 29/81, รวมการแพ้จริง 370 attempts. เมื่อรวม 15 เส้นทางที่ผ่านก่อน case16 ใน invocation ของเทสต์เดิม ได้ 67/96 เส้นทาง (69.8%) ไม่ใช่ 95/96. ข้อมูล [รายกรณี](pr-cases16-96.json) มีผลและเหตุผลการแพ้แต่ละครั้ง. กำลังเปรียบเทียบ main ทั้ง 96 cases แบบแบ่งชุดอิสระ รวมถึงรัน PR cases1–15 ซ้ำเพื่อเก็บผลราย attempt. เกณฑ์ 8 attempts และเกมจริงยังคงเดิม; ไม่แก้เทสต์หลัก.

PR cases1–15 รันแยกแล้วผ่าน 15/15 มี defeated attempts 42 ครั้ง. ยืนยันทั้ง 96 เคสผ่าน 67, แพ้ครบ 8 ครั้ง 29, รวม defeats 412. [ข้อมูล cases1–15](pr-cases1-15.json).

## ผล main ครบ 96 เคส — ยืนยันตรงกันทั้งหมด
main cb65f7cd12602abee5e0d342994edc39cea6b068 รันครบ 96 เคส แบ่ง 4 ชุดอิสระ ด้วย driver เดิม/seed เดิม/8 attempts เดิม. ผล 67/96 ผ่าน, 29/96 แพ้ครบ 8, defeats 412. เปรียบเทียบ JSON รายกรณีและข้อความ loss ทุก attempt เทียบ PR source474 ตรงกันทั้ง 96/96 (ไม่มีกรณีต่างกัน). นี่เป็น baseline limitation ที่มีใน main และ PR เท่ากัน ไม่ใช่ regression ใหม่; ยังไม่ใช่ test pass. [main full](main-full.json). ไม่ได้ลดความยากหรือแก้เกณฑ์.
