# 03:33 โรงพยาบาลร้าง · ชั้น B1

**Draft PR [#85](https://github.com/tanawutmalirum29-ux/03-33/pull/85) · 27 ธ.ค. 2569 ตามเวลาไทย**

ฐาน `867c1d0f310b5a611081d6f41853a205052094dd` และซอร์สที่ตรวจ `652d44f34b19bc28b6988749e072f9c7a88bc723` อยู่บนสาขา `feature/abandoned-hospital` คงสถานะ Draft ไม่มีการ merge หรือ deploy

**สิ่งที่ควรพิจารณาก่อนรับงาน** ชุดทดสอบผ่าน 655/655 ข้อ หอพักตรงฐานทั้ง 18 คู่ ทางหนีลานจอดที่กำหนดไว้ชนะ 7/16 ทั้งสองฝั่ง แต่ผลรวมโรงพยาบาลที่ช่วงจำลอง 50 มิลลิวินาทีลดจาก 59/96 เป็น 56/96 มีการเปลี่ยนเส้นทางจากเครื่องกีดขวางและแนวมองในห้อง รายงานผลต่างและข้อจำกัดไว้ด้านล่าง ยังไม่มีผลทดสอบผู้เล่นจริงหรือเครื่องมือถือจริง

| ชุดดีเซล | คลังรถเข็น | ป้ายรถกู้ชีพ |
|---|---|---|
| ![เครื่องกำเนิดไฟ](b1-evidence/high/B1-002-inside.webp) | ![ขนย้ายผู้ป่วย](b1-evidence/high/B1-012-inside.webp) | ![รถพยาบาล B15](b1-evidence/high/garage-ambulance.webp) |

## ผังและทางเดิน

| [ก่อนปรับ · 867c1d0](b1-evidence/before.svg) | [หลังปรับ · 652d44f](b1-evidence/after.svg) |
|---|---|
| ![ผัง B1 เดิม](b1-evidence/before.svg) | ![ผัง B1 หลังปรับ](b1-evidence/after.svg) |

[สคริปต์สร้างผัง](../../scripts/plan-hospital-b1.mjs) อ่านพิกัดของแต่ละรุ่นด้วยมาตราส่วนเดียวกัน สี่เหลี่ยมเฟอร์นิเจอร์แสดงขอบเขตชน จุดเขียวแสดงที่ซ่อน เส้นสีแสดงแนวเดินและการส่งเปลโดยประมาณ ผังแยกจากภาพเกมจริงด้านล่าง

- คงอาคารหลัก 100 × 80 เมตรพร้อมปีกทางลาดเดิมทั้งสองข้าง ตรวจข้อมูลห้อง 16 ห้อง ประตู 21 บาน จุดเปลี่ยนชั้น 10 จุด อุปกรณ์ ตำแหน่งเกิด วาร์ป ภารกิจ ไอเทมและที่ซ่อนตรงกับฐาน พิกัดรถและเสาเดิมทั้งหมดคงที่ ข้อมูลผังชั้นอื่นตรงกัน
- ทางเดินกลางลานเชื่อมฝั่งงานอาคาร ชันสูตรและซักรีดทางเหนือกับคลัง ป้อมยามและกู้ชีพทางใต้ มีทางแยกไปลิฟต์ สายส่งเปล 007–008 และทางสีแดง 004–B15 เส้นขอบและทางข้ามเป็นสีระดับพื้น ทางไล่ล่าจึงไม่มีรั้วเพิ่ม
- ช่องจอด A–D โซนละ 28 ช่อง มีรถ 78 คัน รวมรถพยาบาลที่พิกัด (3.25, 17.70) จัดล้อ ตัวถังและท้ายรถให้ต่างกัน คงที่ซ่อนใต้รถ 6 จุดและตำแหน่งเสา 16 ต้น เพิ่มเลขช่อง ป้ายเสา ทางเข้าลาน ทางออก กระจกมุมอับ ไฟฉุกเฉิน ท่อ สปริงเกลอร์ รางสาย คราบน้ำและรอยยาง
- ประตูหน้า 16 บานกว้าง 1.52 ม. ประตูหลัง 5 บานกว้าง 1.75 ม. ห้อง 001, 002, 004, 006 และ 008 ย่อความลึกแผงจาก 0.80 เหลือ 0.40 ม. โดยยึดขอบที่มือจับไว้เดิม ช่องหลังแผงถึงผนังด้านในกว้าง 0.695 ม. สำหรับตัวละครกว้าง 0.46 ม. ช่องนี้ใช้เดินเรียงเดี่ยว
- คูหาทั้งห้าช่องใช้บานเปิดค้างพร้อมขอบชนตามบานจริง ไม่มีคำสั่งกดเปิดปิดเพิ่ม กระจกป้อมยามเป็นช่องมองคงที่ ส่วนจอในป้อมเป็นอุปกรณ์ประกอบ จุดดูกล้องสดที่ใช้ได้จริงยังอยู่ชั้น 1 และต้องคืนไฟก่อน
- ระดับเท้าตามพื้นทางลาดยาว 28 ม. ต่างระดับ 4 ม. และชานราบทั้งสองปลาย ระยะเวลาเดินทางคงที่ 5.8 วินาที ปรับช่องเพดานบันได ป้าย A–D ราวและชานพัก เพิ่มธรณีลิฟต์ ปุ่มและสถานะหน้าช่อง ประตูเหล็กทางหนีม้วนเข้าหัวประตูตามนาฬิกาโฮสต์ เสียงมอเตอร์และเสียงหยุดใช้เวลาเดียวกัน ขอบแผนที่ยังปิด การหนีสำเร็จใช้สถานีและกติกาเดิม

## ภาพที่ตรวจครบ 16 ห้อง

ทั้งสองระดับภาพมาจาก `createScene` ของเกมใน Chromium 156 ผ่าน WebGL แบบซอฟต์แวร์ ภาพเข้าอยู่ถัดจากธรณีด้านใน 34 ซม. ภาพในและภาพออกเป็นมุมบุคคลที่หนึ่ง ภาพบนใช้กล้องตั้งฉากในชุดตรวจที่สูงจากพื้น 2.65 ม. จึงเห็นพื้นที่ใต้เพดานโดยตรง เปิดไฟห้องเพื่ออ่านวัสดุและเครื่องมือ แต่ละระดับมี 64 ภาพห้อง 15 ภาพลานและทางสัญจร 10 ภาพสถานี 5 ภาพท่าทำงาน และ 2 ภาพกล้องสด รวม **192 ภาพหลังปรับ** ขนาดสูง 1120 × 630 และต่ำ 840 × 473

| ห้อง | อุปกรณ์และการใช้งาน | ภาพสูง | ภาพต่ำ |
|---|---|---|---|
| B1-001 ห้องไฟ | ตู้สวิตช์สองฝั่ง รางสายบนเพดาน มาตรและไฟเตือน ตำแหน่งฟิวส์จริงหน้าแผงมีแถบยืนซ่อม แยกโต๊ะตรวจออกมาด้านข้าง | [เข้า](b1-evidence/high/B1-001-entry.webp) · [ใน](b1-evidence/high/B1-001-inside.webp) · [ออก](b1-evidence/high/B1-001-reverse.webp) · [บน](b1-evidence/high/B1-001-top.webp) | [เข้า](b1-evidence/low/B1-001-entry.webp) · [ใน](b1-evidence/low/B1-001-inside.webp) · [ออก](b1-evidence/low/B1-001-reverse.webp) · [บน](b1-evidence/low/B1-001-top.webp) |
| B1-002 เครื่องกำเนิดไฟ | ชุดดีเซลบนฐาน ถังเชื้อเพลิง ท่อไอเสีย หม้อน้ำและแบตเตอรี่ เว้นทางรอบเครื่องและหันแผงสตาร์ตเข้าทางเดิน | [เข้า](b1-evidence/high/B1-002-entry.webp) · [ใน](b1-evidence/high/B1-002-inside.webp) · [ออก](b1-evidence/high/B1-002-reverse.webp) · [บน](b1-evidence/high/B1-002-top.webp) | [เข้า](b1-evidence/low/B1-002-entry.webp) · [ใน](b1-evidence/low/B1-002-inside.webp) · [ออก](b1-evidence/low/B1-002-reverse.webp) · [บน](b1-evidence/low/B1-002-top.webp) |
| B1-003 คลังช่าง | ปากกาจับชิ้นงาน แผงแขวนเครื่องมือ ม้วนเคเบิลและช่องอะไหล่ แยกตำแหน่งต่อสายออกจากลิ้นชักค้นฟิวส์ | [เข้า](b1-evidence/high/B1-003-entry.webp) · [ใน](b1-evidence/high/B1-003-inside.webp) · [ออก](b1-evidence/high/B1-003-reverse.webp) · [บน](b1-evidence/high/B1-003-top.webp) | [เข้า](b1-evidence/low/B1-003-entry.webp) · [ใน](b1-evidence/low/B1-003-inside.webp) · [ออก](b1-evidence/low/B1-003-reverse.webp) · [บน](b1-evidence/low/B1-003-top.webp) |
| B1-004 เตรียมรถกู้ชีพ | เตรียมเปล ออกซิเจน เป้และตู้ฉุกเฉินข้างโต๊ะเดินรถ เครื่องบันทึกภาพออฟไลน์อยู่จุดเดิม ทางสีแดงพาไป B15 | [เข้า](b1-evidence/high/B1-004-entry.webp) · [ใน](b1-evidence/high/B1-004-inside.webp) · [ออก](b1-evidence/high/B1-004-reverse.webp) · [บน](b1-evidence/high/B1-004-top.webp) | [เข้า](b1-evidence/low/B1-004-entry.webp) · [ใน](b1-evidence/low/B1-004-inside.webp) · [ออก](b1-evidence/low/B1-004-reverse.webp) · [บน](b1-evidence/low/B1-004-top.webp) |
| B1-005 ป้อมยาม | สมุดเวร จอ วิทยุ โคมไฟ เก้าอี้และกุญแจ หน้าต่างหันเข้าลาน มองผ่านได้แต่ฐานยังชนได้ | [เข้า](b1-evidence/high/B1-005-entry.webp) · [ใน](b1-evidence/high/B1-005-inside.webp) · [ออก](b1-evidence/high/B1-005-reverse.webp) · [บน](b1-evidence/high/B1-005-top.webp) | [เข้า](b1-evidence/low/B1-005-entry.webp) · [ใน](b1-evidence/low/B1-005-inside.webp) · [ออก](b1-evidence/low/B1-005-reverse.webp) · [บน](b1-evidence/low/B1-005-top.webp) |
| B1-006 ปั๊มน้ำ | ปั๊มและชุดท่อ ถังสำรอง มาตรแรงดัน แผนผังติดผนัง ตะแกรงระบายน้ำ และวงล้อวาล์วที่มือจับได้ตรงจุด | [เข้า](b1-evidence/high/B1-006-entry.webp) · [ใน](b1-evidence/high/B1-006-inside.webp) · [ออก](b1-evidence/high/B1-006-reverse.webp) · [บน](b1-evidence/high/B1-006-top.webp) | [เข้า](b1-evidence/low/B1-006-entry.webp) · [ใน](b1-evidence/low/B1-006-inside.webp) · [ออก](b1-evidence/low/B1-006-reverse.webp) · [บน](b1-evidence/low/B1-006-top.webp) |
| B1-007 ชันสูตร | โต๊ะสเตนเลสพร้อมโคมตรวจอยู่เยื้องแนวกลาง 1.07 ม. เพื่อเว้นจุดเกิด อ่าง ถาด ตาชั่งและแฟ้มอยู่รอบโต๊ะ เปลเดิมและหลังม่านยังใช้ซ่อนตัวได้ | [เข้า](b1-evidence/high/B1-007-entry.webp) · [ใน](b1-evidence/high/B1-007-inside.webp) · [ออก](b1-evidence/high/B1-007-reverse.webp) · [บน](b1-evidence/high/B1-007-top.webp) | [เข้า](b1-evidence/low/B1-007-entry.webp) · [ใน](b1-evidence/low/B1-007-inside.webp) · [ออก](b1-evidence/low/B1-007-reverse.webp) · [บน](b1-evidence/low/B1-007-top.webp) |
| B1-008 เก็บศพ | แถวตู้เย็น 12 ช่องมีเลข 01–12 ป้าย 2–4 °C มือจับ รางเปล รถเข็นและทะเบียน แยกตู้ซ่อนเปิดได้ไว้ฝั่งตรงข้าม | [เข้า](b1-evidence/high/B1-008-entry.webp) · [ใน](b1-evidence/high/B1-008-inside.webp) · [ออก](b1-evidence/high/B1-008-reverse.webp) · [บน](b1-evidence/high/B1-008-top.webp) | [เข้า](b1-evidence/low/B1-008-entry.webp) · [ใน](b1-evidence/low/B1-008-inside.webp) · [ออก](b1-evidence/low/B1-008-reverse.webp) · [บน](b1-evidence/low/B1-008-top.webp) |
| B1-009 ซักรีด | แยกฝั่งรับผ้าเปื้อนกับจ่ายผ้าสะอาด มีเครื่องซัก 2 เครื่อง เครื่องอบ 2 เครื่อง โต๊ะพับ ตะกร้าล้อ น้ำยา ท่อและช่องลม | [เข้า](b1-evidence/high/B1-009-entry.webp) · [ใน](b1-evidence/high/B1-009-inside.webp) · [ออก](b1-evidence/high/B1-009-reverse.webp) · [บน](b1-evidence/high/B1-009-top.webp) | [เข้า](b1-evidence/low/B1-009-entry.webp) · [ใน](b1-evidence/low/B1-009-inside.webp) · [ออก](b1-evidence/low/B1-009-reverse.webp) · [บน](b1-evidence/low/B1-009-top.webp) |
| B1-010 อะไหล่ไฟฟ้า | ชั้นสีเหลืองแยกม้วนสาย ฟิวส์และกล่องอะไหล่ มีเครื่องรับวิทยุที่โต๊ะงาน | [เข้า](b1-evidence/high/B1-010-entry.webp) · [ใน](b1-evidence/high/B1-010-inside.webp) · [ออก](b1-evidence/high/B1-010-reverse.webp) · [บน](b1-evidence/high/B1-010-top.webp) | [เข้า](b1-evidence/low/B1-010-entry.webp) · [ใน](b1-evidence/low/B1-010-inside.webp) · [ออก](b1-evidence/low/B1-010-reverse.webp) · [บน](b1-evidence/low/B1-010-top.webp) |
| B1-011 เวชภัณฑ์ | ชั้นสีเขียวอ่อน ลังเวชภัณฑ์ ผ้าพันแผล และรถเข็นจ่ายของหน้าชั้น | [เข้า](b1-evidence/high/B1-011-entry.webp) · [ใน](b1-evidence/high/B1-011-inside.webp) · [ออก](b1-evidence/high/B1-011-reverse.webp) · [บน](b1-evidence/high/B1-011-top.webp) | [เข้า](b1-evidence/low/B1-011-entry.webp) · [ใน](b1-evidence/low/B1-011-inside.webp) · [ออก](b1-evidence/low/B1-011-reverse.webp) · [บน](b1-evidence/low/B1-011-top.webp) |
| B1-012 ขนย้ายผู้ป่วย | รถเข็นคนไข้ เปลพับ ไม้ค้ำและอุปกรณ์พยุงชิดผนัง เปิดทางไปตู้ซ่อน | [เข้า](b1-evidence/high/B1-012-entry.webp) · [ใน](b1-evidence/high/B1-012-inside.webp) · [ออก](b1-evidence/high/B1-012-reverse.webp) · [บน](b1-evidence/high/B1-012-top.webp) | [เข้า](b1-evidence/low/B1-012-entry.webp) · [ใน](b1-evidence/low/B1-012-inside.webp) · [ออก](b1-evidence/low/B1-012-reverse.webp) · [บน](b1-evidence/low/B1-012-top.webp) |
| B1-013 ทำความสะอาด | รถม็อบและถังอยู่กลางด้านข้าง แยกชั้นน้ำยา ราวเก็บด้าม อ่างล้างและทางระบาย | [เข้า](b1-evidence/high/B1-013-entry.webp) · [ใน](b1-evidence/high/B1-013-inside.webp) · [ออก](b1-evidence/high/B1-013-reverse.webp) · [บน](b1-evidence/high/B1-013-top.webp) | [เข้า](b1-evidence/low/B1-013-entry.webp) · [ใน](b1-evidence/low/B1-013-inside.webp) · [ออก](b1-evidence/low/B1-013-reverse.webp) · [บน](b1-evidence/low/B1-013-top.webp) |
| B1-014 ขยะติดเชื้อ | ถังมีฝา ภาชนะของมีคม จุดปิดผนึก ป้าย BIOHAZARD พื้นล้างได้และทางระบาย เว้นช่องหน้าอ่าง | [เข้า](b1-evidence/high/B1-014-entry.webp) · [ใน](b1-evidence/high/B1-014-inside.webp) · [ออก](b1-evidence/high/B1-014-reverse.webp) · [บน](b1-evidence/high/B1-014-top.webp) | [เข้า](b1-evidence/low/B1-014-entry.webp) · [ใน](b1-evidence/low/B1-014-inside.webp) · [ออก](b1-evidence/low/B1-014-reverse.webp) · [บน](b1-evidence/low/B1-014-top.webp) |
| B1-015 ห้องน้ำชาย | สองคูหาพร้อมโถปัสสาวะ อ่าง กระจก กระดาษ ถังขยะและแนวท่อ | [เข้า](b1-evidence/high/B1-015-entry.webp) · [ใน](b1-evidence/high/B1-015-inside.webp) · [ออก](b1-evidence/high/B1-015-reverse.webp) · [บน](b1-evidence/high/B1-015-top.webp) | [เข้า](b1-evidence/low/B1-015-entry.webp) · [ใน](b1-evidence/low/B1-015-inside.webp) · [ออก](b1-evidence/low/B1-015-reverse.webp) · [บน](b1-evidence/low/B1-015-top.webp) |
| B1-016 ห้องน้ำหญิง | สามคูหาและถังสุขอนามัยแยกจากถังทั่วไป มีเคาน์เตอร์อ่าง กระจกและจุดซ่อนเดิม | [เข้า](b1-evidence/high/B1-016-entry.webp) · [ใน](b1-evidence/high/B1-016-inside.webp) · [ออก](b1-evidence/high/B1-016-reverse.webp) · [บน](b1-evidence/high/B1-016-top.webp) | [เข้า](b1-evidence/low/B1-016-entry.webp) · [ใน](b1-evidence/low/B1-016-inside.webp) · [ออก](b1-evidence/low/B1-016-reverse.webp) · [บน](b1-evidence/low/B1-016-top.webp) |

### ลานจอด ทางสัญจร และสถานี

| จุดตรวจ | ภาพ | จุดตรวจ | ภาพ |
|---|---|---|---|
| แนวกลาง | [สูง](b1-evidence/high/garage-centre.webp) · [ต่ำ](b1-evidence/low/garage-centre.webp) | โซนและเสา | [สูง](b1-evidence/high/garage-zone.webp) · [ต่ำ](b1-evidence/low/garage-zone.webp) |
| รถพยาบาล | [สูง](b1-evidence/high/garage-ambulance.webp) · [ต่ำ](b1-evidence/low/garage-ambulance.webp) | เส้นทางส่งเปล | [สูง](b1-evidence/high/garage-service.webp) · [ต่ำ](b1-evidence/low/garage-service.webp) |
| หน้าต่างยาม | [สูง](b1-evidence/high/garage-security.webp) · [ต่ำ](b1-evidence/low/garage-security.webp) | บันได | [สูง](b1-evidence/high/garage-stairs.webp) · [ต่ำ](b1-evidence/low/garage-stairs.webp) |
| ชานพัก | [สูง](b1-evidence/high/garage-stairs-ride.webp) · [ต่ำ](b1-evidence/low/garage-stairs-ride.webp) | หน้าลิฟต์ | [สูง](b1-evidence/high/garage-lifts.webp) · [ต่ำ](b1-evidence/low/garage-lifts.webp) |
| ในลิฟต์ | [สูง](b1-evidence/high/garage-lift-ride.webp) · [ต่ำ](b1-evidence/low/garage-lift-ride.webp) | ทางลาดปิด | [สูง](b1-evidence/high/garage-ramp-locked.webp) · [ต่ำ](b1-evidence/low/garage-ramp-locked.webp) |
| ทางลาดเปิด | [สูง](b1-evidence/high/garage-ramp.webp) · [ต่ำ](b1-evidence/low/garage-ramp.webp) | ขณะขึ้นทางลาด | [สูง](b1-evidence/high/garage-ramp-ride.webp) · [ต่ำ](b1-evidence/low/garage-ramp-ride.webp) |
| ประตูเหล็กปิด | [สูง](b1-evidence/high/garage-exit.webp) · [ต่ำ](b1-evidence/low/garage-exit.webp) | เปิด 8 วินาที | [สูง](b1-evidence/high/garage-exit-8.webp) · [ต่ำ](b1-evidence/low/garage-exit-8.webp) |
| เปิด 15 วินาที | [สูง](b1-evidence/high/garage-exit-15.webp) · [ต่ำ](b1-evidence/low/garage-exit-15.webp) | กล้องทางรถกู้ชีพ | [สูง](b1-evidence/high/cctv-0.webp) · [ต่ำ](b1-evidence/low/cctv-0.webp) |
| กล้องฝั่งห้องไฟ | [สูง](b1-evidence/high/cctv-1.webp) · [ต่ำ](b1-evidence/low/cctv-1.webp) | มือวางฟิวส์ | [สูง](b1-evidence/high/work-fuse.webp) · [ต่ำ](b1-evidence/low/work-fuse.webp) |
| สตาร์ตเครื่อง | [สูง](b1-evidence/high/work-generator.webp) · [ต่ำ](b1-evidence/low/work-generator.webp) | จับสายไฟ | [สูง](b1-evidence/high/work-wires.webp) · [ต่ำ](b1-evidence/low/work-wires.webp) |
| หมุนวาล์ว | [สูง](b1-evidence/high/work-valve.webp) · [ต่ำ](b1-evidence/low/work-valve.webp) | เปิดลิ้นชัก | [สูง](b1-evidence/high/work-pickup.webp) · [ต่ำ](b1-evidence/low/work-pickup.webp) |
| สถานี 001 | [สูง](b1-evidence/high/detail-B1-001.webp) · [ต่ำ](b1-evidence/low/detail-B1-001.webp) | สถานี 002 | [สูง](b1-evidence/high/detail-B1-002.webp) · [ต่ำ](b1-evidence/low/detail-B1-002.webp) |
| สถานี 003 | [สูง](b1-evidence/high/detail-B1-003.webp) · [ต่ำ](b1-evidence/low/detail-B1-003.webp) | สถานี 004 | [สูง](b1-evidence/high/detail-B1-004.webp) · [ต่ำ](b1-evidence/low/detail-B1-004.webp) |
| สถานี 005 | [สูง](b1-evidence/high/detail-B1-005.webp) · [ต่ำ](b1-evidence/low/detail-B1-005.webp) | สถานี 006 | [สูง](b1-evidence/high/detail-B1-006.webp) · [ต่ำ](b1-evidence/low/detail-B1-006.webp) |
| สถานี 008 | [สูง](b1-evidence/high/detail-B1-008.webp) · [ต่ำ](b1-evidence/low/detail-B1-008.webp) | สถานี 009 | [สูง](b1-evidence/high/detail-B1-009.webp) · [ต่ำ](b1-evidence/low/detail-B1-009.webp) |
| สถานี 010 | [สูง](b1-evidence/high/detail-B1-010.webp) · [ต่ำ](b1-evidence/low/detail-B1-010.webp) | สถานี 013 | [สูง](b1-evidence/high/detail-B1-013.webp) · [ต่ำ](b1-evidence/low/detail-B1-013.webp) |

[พิกัดและสถิติทุกภาพ](b1-data/views.jsonl) · [สคริปต์จับภาพ](../../scripts/capture-hospital-b1.mjs) ภาพท่าทำงานและประตูตั้งสถานะจำลองเพื่อดูช่วงที่ต้องการ ภาพเดินทางเรียกกลไกเดินทางจริง ภาพกล้องสดเปิดสถานีและสลับช่องด้วยคำสั่งเกม ทดสอบกติกาการเริ่มงานและปลดทางหนีแยกด้วยโฮสต์

## ผลตรวจการเล่น

| การตรวจ | ผลที่สังเกต |
|---|---|
| [ทดสอบหลัก](b1-data/tests.txt) | `npm test` ผ่าน 655/655 ไม่มีการข้ามหรือยกเลิก |
| [ตรวจ B1 หอพักและเสียง](b1-data/scope.txt) | ผ่าน 34/34 รวมชุด B1 ใหม่ 9 ข้อ |
| [การเดินและกล้อง](../../test/hospital-b1.test.js) | ส่งคำสั่งเดินเป็นคนและผี ผ่านประตูหน้า 16 ประตูหลัง 5 และคูหา 5 ช่อง ทดสอบประตูห้องเปิดและปิดด้วยแนวเดิน ตรวจพื้นที่ว่างทุก 5 ซม. ไม่พบพื้นที่แยกในห้อง ตรวจขอบ 16 ด้าน 23,580 ตัวอย่าง ไม่พบจุดลอด |
| มุมมอง | จุดเข้า วาร์ป เกิด สถานี และที่ซ่อนในห้องรวม 77 จุด × 24 ทิศ ผ่าน 1,848 มุมต่อกล้องบุคคลที่สามและผู้ชม แก้กรณีแนวกล้องเฉี่ยวมุมป้อมยามและคูหาโดยตรวจตลอดแนวเฉพาะ B1 |
| [จุดงานและไอเทม](../../test/hospital-room-acceptance.test.js) | ตรวจการสุ่มจุดภารกิจด้วย seed 120 ค่าและจุดเตรียมหนี 144 ชุด ตรวจเสบียง 4,752 ครั้งทุกชั้น ป้องกันจุดหนีที่ยังล็อกทับคำสั่งหยิบของ จุดใช้งาน B1 มี 61 จุด รวมสวิตช์ 16 ที่ซ่อน 19 ประตู 21 เสบียง 4 ม่าน 1 |
| [ซ่อนและออก](../../test/hospital-all-shelters-ports.test.js) | ทดสอบเข้าซ่อนและออกผ่านโฮสต์ 145 จุดทุกชั้น รวม 13 จุดในห้อง B1 และ 6 ใต้รถ ตรวจตำแหน่งหลังออกว่าว่าง |
| [เดินทาง](../../test/hospital-transport.test.js) และ [วาร์ป](../../test/hospital-geometry.test.js) | คนกับผีขึ้นลงทางลาดทั้งสองด้าน รวม 8 เที่ยว เที่ยวละ 232 ขั้นเวลา ตรวจตอนปิดด้วย ลิฟต์ครบ 4 ตัว ทุกคู่ชั้นและตำแหน่งลง 6 คน ทดสอบร่วมโดยสาร บันได A–D ก่อนมีไฟ และวาร์ปด้วยรหัสห้อง |
| ท่าทำงาน ไฟและกล้อง | ตรวจแนวมือกับแผงและลิ้นชัก สวิตช์ 16 ห้องให้ผู้รอดชีวิตเปิดและผีปิด เครื่องบันทึก 004 แยกจากกล้องสดชั้น 1 ทดสอบล็อกเมื่อไฟดับและสลับสองช่อง B1 หลังคืนไฟ |
| ทางหนีและ [Web Audio](b1-data/web-audio.json) | ปฏิเสธการเตรียมหนีก่อนงานครบ ทดสอบสัญญาณตามเวลาเปิด 15 วินาที ใน Chromium ตรวจสัญญาณบน effectsBus ที่ 44.1 kHz มอเตอร์และเสียงโลหะมีค่าสูงกว่า 0 หลังหยุดและปิดเสียงเป็น 0 ค่านี้วัดสัญญาณในเบราว์เซอร์ ยังไม่ได้ฟังผ่านลำโพงจริง |
| [หอพัก 18 คู่](b1-data/dorm18.jsonl) | ผู้เล่น 1, 2, 4 คน × ผี 3 ชนิด × seed 4 และ 6 ที่ 25 มิลลิวินาที ผลชนะ เวลาจบ เวลาเริ่มล่า จังหวะจับครั้งแรก จำนวนจับและตำแหน่งเกิดตรงกันทุกคู่ [ตัวเปรียบเทียบ](../../scripts/check-hospital-b1-regression.mjs) ตรวจผังทุกชั้นและพิกัดอ้างอิง B1 ด้วย |
| [บิลด์](b1-data/build.txt) และ [Worker dry-run](b1-data/worker-dry-run.txt) | `npm run build` และ Wrangler 4.177.0 ออกด้วยรหัส 0 ทั้งคู่ ตรวจ 20 ไฟล์ ขนาด Worker 1,153.88 KiB บีบอัด 439.15 KiB จบด้วย dry-run |

## ผลต่อการไล่ล่าและเวลา

ใช้ [ตัวจำลองเดิมของรอบ 5](../../scripts/check-quest-r5.mjs) จับคู่ตาม [ดัชนีเดียวกัน](b1-data/indices.txt) ก่อนและหลัง 96 คู่ ชุดละ 96 เกมที่ 50 มิลลิวินาทีต่อขั้น คำสั่งเดินและทำงานผ่านโฮสต์ตามปกติ ครอบคลุมคน 1–8 คน ผี 1–2 ตัว ทั้งสามชนิด และทางออกทั้งสี่ทาง ชุดรู้ทาง 64 คู่มี 2 กรณีต่อขนาดทีมและทางออก ชุด AI เกม 32 คู่ให้บอทเลือกทางหนีเอง ค่า route ตั้งต้นเป็นเพียงกลุ่มตัวอย่างสำหรับชุดหลัง ดูเส้นทางจริงได้ที่ actualRoute พบเวลาที่ใช้ใน B1 ใน 90/96 เกมของแต่ละรุ่น

| ชุดที่ 50 มิลลิวินาที | ชนะก่อน | ชนะหลัง | เวลาจบเฉลี่ยก่อน → หลัง (วินาที) | เฉลี่ยเฉพาะชนะก่อน → หลัง (วินาที) |
|---|---:|---:|---:|---:|
| รวม | 59/96 | 56/96 | 811.20 → 810.23 | 951.99 → 956.51 |
| รู้ทางและระบุทางหนี | 38/64 | 35/64 | 817.49 → 817.05 | 959.28 → 967.00 |
| เฉพาะทางลานจอดในชุดรู้ทาง | 7/16 | 7/16 | 746.63 → 741.79 | 915.17 → 915.17 |
| AI เลือกเอง | 21/32 | 21/32 | 798.64 → 796.61 | 938.79 → 939.05 |

- ผลชนะตรงกัน 93 คู่ เวลาจบตรงกัน 81 คู่ หมดเวลา 2 รอบทั้งสองรุ่นที่ดัชนี 163 และ 374 เวลาจบเท่าเดิม แพ้เพราะพลังชีวิตหมดเพิ่มจาก 35 เป็น 38 รอบ ชนะเร็วที่สุด 797.05 วินาทีเท่ากันทั้งสองรุ่น
- จำนวนงานบังคับ 22, 28, 34, 40, 46, 52, 58 และ 64 ตามขนาดทีมยังตรงตลอดรอบ ไม่มีการชนะก่อนเกณฑ์หรือข้ามงานบังคับ ไม่พบคำสั่งผิดที่ทำให้งานคืบหน้า การรับช่วงผิดเงื่อนไขหรือการปล่อยของผิดกฎตามตัวตรวจ ไม่มีการแก้เวลารอบ ความเร็ว พลังตัวละคร ระบบรับช่วง การเลือกงานของ AI หรือเกณฑ์กันจบเร็ว
- เมื่อตรวจการเล่นซ้ำที่ 50 มิลลิวินาที ทั้งสามคู่ที่ผลเปลี่ยนให้เวลาและผลตรงกับรอบที่บันทึกไว้ครั้งแรก จุดเริ่มต่างในตารางเป็นตำแหน่งแรกที่แยกจากกันเมื่อปัดเป็นเซนติเมตรตาม [บันทึกการเล่นซ้ำ](b1-data/replays.jsonl) ซึ่งเก็บชั้น พิกัด x และ z พลังชีวิต และชนิดการเดินทาง ลำดับตัวละครเริ่มจากผีหลัก ผีร่วม แล้วตามด้วยผู้เล่น
- ทวนเฉพาะสามคู่บนซอร์สสุดท้ายด้วยขั้นเวลาละเอียดขึ้นเป็น 25 มิลลิวินาที ผลขึ้นกับช่วงเวลาและเส้นทางวิ่ง จึงแยกจากตารางหลัก ตัวอย่างนี้ยังใช้ยืนยันความยากเท่ากันทุกกรณีไม่ได้

| ดัชนี | บริเวณที่ตำแหน่งเริ่มต่างที่ 50 มิลลิวินาที | ก่อน → หลัง ที่ 50 มิลลิวินาที | ก่อน → หลัง ที่ 25 มิลลิวินาที |
|---|---|---|---|
| 98 | ใน 007 เวลา 75.65 วินาที | ชนะ 849.35 → แพ้ 628.35 | ชนะ 943.15 ทั้งคู่ |
| 107 | หน้าป้อม 005 เวลา 131.10 วินาที | ชนะ 867.70 → แพ้ 583.60 | แพ้ 531.35 → ชนะ 855.13 |
| 258 | ทางเข้าห้อง 007 เวลา 197.35 วินาที | ชนะ 950.35 → แพ้ 860.05 | แพ้ 966.33 ทั้งคู่ |

[ผลจับคู่ 50 มิลลิวินาที](b1-data/balance-50ms.csv) · [ตรวจซ้ำ 25 มิลลิวินาที](b1-data/balance-25ms.csv) · [สรุป](b1-data/balance.json) · [แฮชซอร์สและชุดจำลอง](b1-data/simulation-manifest.json)

เริ่มจำลอง 96 คู่หลังล็อกผังและการเดินทาง ขณะที่ยังเก็บงานกล้อง เสียงและภาพ แฮชรวมไฟล์ซอร์สจึงต่างจากรุ่นสุดท้าย ตรวจซ้ำโดยรวมไฟล์ที่ตัวจำลองใช้ด้วย esbuild 0.25.12 แบบ ESM บน Node พร้อม minify ชุดจำลองฝั่งหลังทั้งสองรุ่นมี 47 ไฟล์อินพุตและ SHA-256 ของผลรวมตรงกัน ทวนสามคู่ที่ผลเปลี่ยนโดยใช้ซอร์สสุดท้ายโดยตรง ขอบเขตนี้เป็นตัวอย่างเจาะจง B1 ยังไม่ได้เล่นซ้ำครบทั้ง 512 กรณีของรอบ 5

## ภาระการเรนเดอร์

เทียบจากกล้องตรงกัน 24 มุมต่อระดับ ได้แก่ทางเข้า 16 ห้องและลาน 8 มุม ใช้ลำดับเดียวกันก่อนและหลัง ไม่นับกล้องตั้งฉากหรือภาพท่าทำงาน รวม 48 คู่ วัดด้วยสถิติ renderer.info ของ Three.js ใน Chromium

| ระดับ | คำสั่งวาดเฉลี่ยก่อน → หลัง | คำสั่งวาดสูงสุด | สามเหลี่ยมเฉลี่ยก่อน → หลัง | สามเหลี่ยมสูงสุด | เท็กซ์เจอร์สูงสุด |
|---|---:|---:|---:|---:|---:|
| ต่ำ | 21.1 → 21.6 | 59 → 60 | 32,499 → 48,245 | 51,608 → 62,266 | 6 → 6 |
| สูง | 26.3 → 26.8 | 91 → 94 | 37,220 → 55,506 | 75,326 → 99,152 | 6 → 6 |

[สถิติก่อน](b1-data/pre-matched.jsonl) · [สถิติหลัง](b1-data/post-matched.jsonl) · [ทดสอบสลับชั้นและรอบ](b1-data/render-perf.jsonl)

- เครื่องจักรและเฟอร์นิเจอร์ใช้โมเดลซ้ำตามชนิด ขนาดและทิศ รวมวัสดุลงกลุ่มตามพื้นที่ ใช้ระบบ LOD เดิมและรูปทรงหยาบเมื่อไกล ป้ายและเลขช่องจอดใช้แผ่นภาพเดียวของชั้น พื้นที่สัมผัสใช้เงาแบบคงที่ กระจกยามรวมบานในวัสดุโปร่งแสงเดียว
- ค่าเฉลี่ยเพิ่มประมาณ 0.5 คำสั่งวาดต่อเฟรมทั้งสองระดับ แต่จำนวนสามเหลี่ยมเฉลี่ยเพิ่มราว 48% ที่ระดับต่ำและ 49% ที่ระดับสูงจากรูปทรงห้อง ระบบประกอบและรถ เป็นภาระที่ต้องตรวจบนมือถือจริง
- ทดสอบซ้ำบนหน้าจอจำลอง 760 × 428 ระดับต่ำ สลับชั้นและเริ่มรอบใหม่สามครั้งต่อรุ่น ในไฟล์วัดภาระ `base` หมายถึง 867c1d0 ส่วน `freeze2` คือชื่อที่สคริปต์ใช้เรียกซอร์สใหม่ 652d44f ไม่พบข้อผิดพลาดหน้าเกม ตัวอย่างกลางลานใช้ 26 คำสั่งวาดทั้งคู่ หลังเก็บขยะรอบสาม JS heap เพิ่มจาก 32.12 เป็น 34.67 MB ตัวเลขนี้ไม่รวมหน่วยความจำ GPU
- ทดสอบบนเครื่องคลาวด์ด้วยซอฟต์แวร์ WebGL ภาพใช้โมเดลและวัสดุจริง ไม่ได้วัด FPS บน Android หรือ iOS และยังไม่ได้ทดสอบเครือข่ายหลายเครื่อง ไมโครโฟนหรือเครื่องเสียงจริง กระจกมุมอับเป็นวัสดุจำลอง ไม่มีการเรนเดอร์มุมสะท้อนซ้ำ

## วิธีตรวจซ้ำ

ใช้ Node 24.22.3, npm 11.19.1 และแพ็กเกจตาม lockfile แต่ละรุ่น ใช้ Playwright 1.62.1 และ Chromium 156 สำหรับการตรวจภาพเท่านั้น ตั้ง `BASE` ให้ชี้ไปยัง checkout ฐาน 867c1d0 และ `OUT` เป็นโฟลเดอร์ผลลัพธ์ภายนอกทั้งสอง checkout รันคำสั่งจำลองทั้งสองช่วงเวลาจากแต่ละ checkout แยกกัน

```sh
npm test
npm run build
WRANGLER_SEND_METRICS=false ./node_modules/.bin/wrangler deploy --dry-run --outdir "$OUT/worker"
node --test test/hospital-b1.test.js test/dorm-scope-regression.test.js test/audio-lifecycle.test.js
node scripts/check-hospital-b1-regression.mjs "$BASE"
node scripts/plan-hospital-b1.mjs "$BASE" "$OUT/plans"
CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/capture-hospital-b1.mjs "$OUT/images"
CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/check-hospital-render-perf.mjs "$BASE" . "$OUT/perf"
IDS=$(cat docs/qa/b1-data/indices.txt)
node scripts/check-quest-r5.mjs --indices="$IDS" --workers=2 --dt=.05
node scripts/check-quest-r5.mjs --indices=98,107,258 --workers=3 --dt=.025
```

ใช้สคริปต์จับภาพจากสาขานี้เรียกจากโฟลเดอร์ของแต่ละรุ่น โดยส่งตัวกรอง `(entry|garage-(centre|zone|ambulance|lifts|service|stairs|ramp|exit))(-low)?$` ต่อท้ายชื่อโฟลเดอร์ผลลัพธ์เมื่อต้องการเฉพาะ 24 มุมต่อระดับ ถ้าติดตั้ง Playwright แยก ให้ตั้ง `PLAYWRIGHT_MODULE` เป็นตำแหน่งโมดูลที่ใช้ทดสอบ สคริปต์วัดภาระต้องใช้ทางเข้า ESM `index.mjs` แก้การตอบคำขอ favicon ของเซิร์ฟเวอร์ทดสอบเพื่อให้ Chromium จบรอบได้ตามปกติ
