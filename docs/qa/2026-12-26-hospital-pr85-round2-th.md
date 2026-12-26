# ตรวจรับรอบสอง — แมพโรงพยาบาลร้าง PR #85

ฐาน `7fd20e309a77b56be085015f16e7e38aa7e8488b` (Draft PR #85). แก้และทดสอบบนสาขา feature เท่านั้น; ไม่รวม main, ไม่ deploy.

## คู่มือ/การแสดงผลและเสียง

- ผู้เล่นเปิดคู่มือหอพักหรือโรงพยาบาลจากหน้าวิธีเล่นได้โดยตรง; คู่มือโรงพยาบาลระบุชัดว่าทางหนีภาคพื้นดินทำได้แต่ต้น ต้องเตรียม 2 จุดและรอ 15 วินาที, ดาดฟ้าทำเนื้อเรื่องและรอ ฮ. 12 วินาที; ผีเริ่มไล่เมื่อเก็บฟิวส์หรือเริ่มเตรียมทางหนี. ลิฟต์ร่วมได้ 6 คนเมื่อชั้นต้นทางและปลายทางตรงกัน, ต้องมีไฟก่อน.
- สมุด M แสดงทั้ง 3 ทางหนีและขั้น 0/2, 1/2, เตรียมครบ, รอเปิด, พร้อมหนีจากสถานะโฮสต์. Countdown อัปเดตเฉพาะข้อความ เดิมไม่ redraw แผนที่ทุกวินาที. HUD แสดงทางพร้อมหนี/กำลังรอ; ตัดข้อความเดิมที่ว่าต้องรอถึงบท 7 เพื่อเปิดทุกทาง.
- ทดสอบ actual browser 760×428 และ 390×844 ผ่านหน้าวิธีเล่น เลือกโรงพยาบาล เริ่มรอบ เปิดสมุดเห็น 3 ทางและ 0/2 ตั้งแต่ต้น; 0 page/console errors. Portrait ใช้ระบบหมุนแนวนอนเดิม. ทดสอบ helper/ข้อความ 2 ข้อผ่านและคงคู่มือหอพักเดิม.
- ตรวจ WebAudio จริงใน Chromium (fixture มี analyser ต่อจาก master ของ engine เดิม โดยปิดเพลง): AudioContext ready และ clock เดิน, สัญญาณจริงไม่เป็นศูนย์สำหรับ door/glass/pulse/motor/call; panner มี output สองช่อง. ค่าลดทอนคำนวณที่จุดเดียวกัน open .763, closed .328, ต่างชั้น .161; ไม่มี page/console errors. การฟังลำโพง/หูฟัง Android/iOS จริงยังไม่ตรวจ จึงไม่รับรองคุณภาพบนฮาร์ดแวร์จริง.

## แอนิเมชันหลบซ่อน

- Host state แยก enter/hidden/exit; โค้ด animation ขยับ rig และกล้องตามระยะเวลาเดียวกัน. คลานใต้เตียง/รถ ย่อตัวเข้าตู้ เปิดปิดบาน และค่อยออก; ผีก้มตรวจค้นและบังคับออก. ผียังโจมตีได้ระหว่างเข้า/ออก, ไม่มอบ immunity; ห้ามใช้ item/skill/เดินทะลุขณะ transition, รักษาพื้นที่ออกที่ปลอดภัย การทิ้งของเมื่อหลุด และการซ่อนตำแหน่งจากผี.
- ชุดทดสอบเฉพาะ 28/28 รวมการโจมตีระหว่างเคลื่อนไหว, input ค้าง, การค้นยกเลิก, การออกบังคับ, disconnect และ redaction ทั้งสองผี. Render fixture จริง 13 ภาพจาก host interact/step, no console errors (ตำแหน่งถูกจัดไว้เพื่อทดสอบ ไม่ใช่การเล่นครบเกม).

## เครือข่าย: โหมดประหยัดเน็ต

- โฮสต์เลือกเน็ตประหยัดก่อนเริ่มรอบในล็อบบี้โรงพยาบาล; บันทึกสถานะการเลือกเมื่อเชื่อมใหม่, guest เปลี่ยนค่าไม่ได้. Host-only snapshots 8–10Hz ตามประมาณข้อมูลจริง/ความแออัด; input ผู้เล่นยัง 20Hz, host physics 40Hz; ผลชนะ/แพ้ส่ง JSON reliable ตามเดิม. โหมดปกติ 20Hz.
- Negotiated per-recipient ACKed DEFLATE dictionary จาก keyframe (เป็นการบีบ snapshot เต็มเทียบกับ baseline ที่ตอบรับแล้ว ไม่ใช่ delta ต่อกันจนเสียลำดับ): keyframe รอบใหม่ไม่อาศัยข้อมูลเฟรมก่อน, resync/standalone ขณะรอ ACK, epoch/sequence/checksum, จำกัดขนาด, fallback รุ่นเดิมและ dorm, ไม่บีบข้อมูลควบคุมผู้เล่นฝ่าย guest. ป้องกันข้ามผู้รับและ stale ACK, เลี่ยงส่ง keyframe ทุกคนพร้อมกัน.
- **ผลรวมที่ทดสอบซ้ำหลังรวมแพตช์:** 16 วินาทีจำลองจริง, 8 Lobby connections, real Miniflare signaling + ordered RTC surrogate, มี movement, 5 log/2 fuse installs/1 hit, 134 light/207 door state burst, loss/corruption/ACK loss; ทุกเฟรมที่รับกู้คืนและ decode ตรง state. ไม่รวม voice media และ overhead เครือข่าย (รวม voice-activity metadata).
  | แบบ | raw reference | economy payload | host Kbps เฉลี่ย | สูงสุด 1 วินาที |
  | --- | ---: | ---: | ---: | ---: |
  | 6 คน + 2 ผีผู้เล่น | 9,459,863 B | 941,150 B | 470.575 | 629.672 |
  | 8 คน + 2 ผี AI | 10,455,034 B | 1,094,657 B | 547.329 | 716.128 |
- ลด ~90% เทียบ raw reference ในตัวอย่าง stress, เฉลี่ยต่ำกว่าเป้า 600–700 Kbps ทั้งสองแบบ; อยู่ใต้เพดานจริงทุกวินาทีไม่ได้ โดยเฉพาะ voice media/overhead หรืออุปกรณ์เก่า. ทดสอบ Miniflare reconnect/host authority/capacity 8 และ dorm 5 ผ่าน. สอง Chromium pages ในชุดรวมล่าสุด: host เลือก toggle, guest ไม่เห็น toggle, lobby 10 ช่อง, start/HUD ทั้งคู่และ guest W, 34 binary snapshots, 0 page errors. ไม่ใช่ 8 โทรศัพท์หรือ WebRTC ICE จริง.

## ภาพเฉพาะห้องและประสิทธิภาพ

- Render fixture จาก scene จริงก่อน 134 และหลัง 134 รวม 268 ภาพที่ตำแหน่งที่ตรวจ clear ครบ 134/134. ทุก capture ไม่มี page/console error; ตรวจ footprint/ประเภทอุปกรณ์จริงกว่า 180 model variants และห้องเฉพาะระบบ MRI/CT/X-ray มี scanner หลักหนึ่งตัวต่อห้อง, WC 8 จุดไม่ทับที่ซ่อน, ไม่ทำลายตู้/เตียงที่ใช้ซ่อน. ห้องผ่าตัด, ICU, ห้องเก็บศพ, ห้องครัว, ห้องน้ำมีอุปกรณ์เฉพาะหน้าที่ (ไม่ได้ตรวจทุกมุม/เคลื่อนไหวครบทุกห้อง).
- ใช้ label atlas, lazy zone geometry, cached detail ที่จำกัดจำนวน, shared door/lamp geometry; fixed-camera WebGL software 760×428 เทียบ draw submissions ก่อน → หลัง: F1 lobby 85→54, B1 garage 39→29, MRI 37→37, ICU 35→26, roof 16→17. First-floor build+render ครั้งเดียวที่วัด F1 734→581ms, B1 268→154ms, F2 275→222ms, roof 201→223ms; ไม่ใช่ sustained FPS หรือเครื่องจริง. 5 render unit tests ผ่าน.

## สำรวจสมดุลผีไล่จริง

- แก้ข้อบกพร่องโรงพยาบาล: บอทเดินเกิน waypoint แล้วค้างกับรถ B1, กระเป๋า/ของสำรองและการใช้ไฟ/สกิล/ยันต์ โดยใช้กติกาและ input จริง, บอทช่วยทางหนีที่ทีมเริ่ม, ผี AI อาจลาดตระเวนเส้นทางสาธารณะที่เริ่มแล้ว. ไม่ปรับค่าสเตตัสหรือเวลาทางหนีตามการคาดเดา.
- Baseline route-directed 48 รอบ normal: ประตูหน้า 16/16, ฉุกเฉิน 16/16, ลานจอดรถ 8/16 (เดี่ยว/สองคนค้างที่รถจนหมดเวลา). Baseline roof native bots 10/16.
- หลังแก้: 64 รอบ normal Warden คนเดียว/คู่ Doll, ทีม 1/2/4/8 × seed 4/6 × 4 ทาง; หน้ารอด 16/16 median 67.28 วิ, ฉุกเฉิน 15/16 median 78.78 วิ, B1 16/16 median 61.22 วิ, roof 16/16 median 255.67 วิ. เสริม Blackout 48 รอบ seed 1,2,3,5,7,8 ทีม 1/2: ทั้งสี่ทาง 12/12 ต่อทาง. 112 รอบผี AI ทำงานจริง, ฝั่งคนชนะ 111/112. ทางพื้นดินขับอินพุตตาม journal/waypoints ที่รู้เป้าหมาย, roof ใช้ native survivor bots; ไม่มีวาร์ป/เติมไอเทม/บังคับผลชนะ. เป็น simulation ทีมที่เดินอย่างมีประสิทธิภาพ ไม่ใช่อัตราชนะผู้เล่นจริง. ตัวเลขชี้ว่าทางหนีพื้นดินอาจง่ายเกินไปสำหรับทีมรู้ผัง โดยเฉพาะทางหน้า: เพียง 1/28 รอบมีการถูกตีแม้ผี active. ต้องลองผู้เล่นจริงและโต้ตอบกันก่อนปรับตัวเลข.
- สคริปต์ทดสอบซ้ำ: `node scripts/check-hospital-active-balance.mjs`; `node scripts/check-hospital-active-balance.mjs --seeds=1,2,3,5,7,8 --ghost=blackout --teams=1,2 --hunters=1`. เครือข่าย: `node scripts/check-hospital-network.mjs --economy --stress` และเพิ่ม `--all-human` สำหรับ 8 คน + ผี AI.

## ผลทดสอบชุดรวม
`npm test` 513/513 (0 fail, 0 skipped), `npm run build` ผ่าน. Cloudflare Worker dry-run ผ่าน gzip 437.07 KiB เท่านั้น (ไม่มีการ Deploy).

## เกณฑ์ที่ไม่สามารถยืนยันในสภาพแวดล้อมนี้

- FPS และเสียงจาก Android, iPhone/iPad จริง, ความร้อน/หน่วยความจำ/สมรรถนะบนอุปกรณ์จริง.
- การเล่น 8 ต่อเชื่อมคนละเครือข่ายด้วย RTC จริง (สภาพแวดล้อม Chromium ไม่มี ICE candidate); ใช้ Miniflare signaling ร่วม RTC surrogate เท่านั้น. ขนาดข้อมูลไม่รวม overhead และ voice media หากเปิดไมค์.
- ผลสมดุลจากผู้เล่นจริงหลายระดับ; simulation เป็นหลักฐานปัญหาเส้นทาง/กติกา ไม่ใช่การรับประกันอัตราชนะ.

คง Draft จนกว่าผู้ใช้สั่งอนุมัติและผ่านเกณฑ์ P0 ที่เหลือ
