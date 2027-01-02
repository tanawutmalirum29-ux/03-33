# Hospital Compact Expert — ใช้ไฟฉายระหว่างถอย

ฐาน runtime 0591b03; Expert คน VS Hard ผี, Compact 1v1. ไม่เปลี่ยนค่าเดิน/แสง/หัวใจ/คูลดาวน์/ระยะตี และใช้เฉพาะคนล่าที่มองเห็นจริง.

การตรวจย้อนหลังพบ Medic และ Journalist หันหนีก่อนสะสมแสงครบ 2s: charge 1.52/1.575 เมื่อระยะลงถึง 2.1m. ทดลองถอยโดยรักษาการส่องและระยะ ใช้ collider จริง; หยุดใช้เมื่อเห็น windup. ตัวอย่างทดสอบจริง seed 137504/137514 สตั้นที่ 27.675/29.65s และเสียสิทธิ์ปกติ 5→4; ครั้งแรกที่โดนตี 27.625→186.525s และ 29.6→36.15s.

แบบกว้าง 24 คู่: block75 ชนะ 1→2 งาน 79→101; block78 สด ชนะ 7→6 งาน 95→100. Electrician vs Osman ชนะ→แพ้ งาน10→8, จึง **ไม่รับแบบกว้าง** แม้รวมงานเพิ่ม 174→201. ไม่มีการเปลี่ยน runtime ใน PR จากการทดสอบนี้.

| block | คน | ผี | ผลก่อน→หลัง | งาน | เวลา (s) |
|---|---|---|---|---|---|
| 75 | runner | blackout | lost→lost | 7→7 | 261→261 |
| 75 | medic | shadow | lost→lost | 5→6 | 229.925→254.75 |
| 75 | blind | osman | lost→lost | 10→10 | 415.625→434.825 |
| 75 | guard | warden | lost→lost | 6→6 | 250.875→250.875 |
| 75 | novice | doll | lost→lost | 6→10 | 251.9→461.15 |
| 75 | electrician | cursedDoll | lost→lost | 1→7 | 98.7→251.9 |
| 75 | journalist | blackout | lost→lost | 6→8 | 258.625→290.975 |
| 75 | psychologist | shadow | won→won | 10→10 | 408.8→408.8 |
| 75 | engineer | osman | lost→won | 10→10 | 398.075→455.675 |
| 75 | magician | warden | lost→lost | 10→10 | 392.9→393.075 |
| 75 | roman | doll | lost→lost | 2→10 | 247.25→480.825 |
| 75 | kairos | cursedDoll | lost→lost | 6→7 | 226.875→261.75 |
| 78 | runner | warden | won→won | 10→10 | 443.575→443.575 |
| 78 | medic | doll | lost→lost | 10→10 | 340.925→397.525 |
| 78 | blind | cursedDoll | lost→lost | 4→4 | 179.925→175.35 |
| 78 | guard | blackout | won→won | 10→10 | 443.95→443.95 |
| 78 | novice | shadow | won→won | 10→10 | 424.425→424.425 |
| 78 | electrician | osman | won→lost | 10→8 | 417.475→341.95 |
| 78 | journalist | warden | lost→lost | 9→10 | 379.1→464.775 |
| 78 | psychologist | doll | won→won | 10→10 | 428.55→442.825 |
| 78 | engineer | cursedDoll | lost→lost | 1→4 | 103.65→159.9 |
| 78 | magician | blackout | won→won | 10→10 | 424.85→444.575 |
| 78 | roman | shadow | lost→lost | 1→4 | 130.025→201.625 |
| 78 | kairos | osman | won→won | 10→10 | 433.025→484.675 |

[คู่ block75](pairs-75.json) · [คู่ block78](pairs-78.json).

## แบบจำกัดเฉพาะช่วงท้ายของการสะสมแสง (ไม่รับ)

จำกัด charge 1.4–<2s และระยะ 1.8–3.0m แทนแบบกว้าง .65–<2s และระยะ 1.8–4.2m. แบบจำกัด 2.1m ผ่านเฉพาะ Journalist 1/2; ขยายถึง 3m ทำให้เทสต์จริง 2/2 ผ่าน (เสีย quota ตามจริง), แต่ผลเกมไม่ผ่าน holdout. ทั้งสาม block ชนะ 12→10/36 งาน 279→285; block78 Magician vs Nox ชนะ→แพ้ และ block79 Kairos vs Warden ชนะ→แพ้, Journalist vs Doll งาน 8→5. จึงไม่รับทั้งแบบกว้างและแคบ ไม่ปรับเกณฑ์ ไม่เปลี่ยน runtime.

| block | คน | ผี | ผลก่อน→หลัง | งาน | เวลา (s) |
|---|---|---|---|---|---|
| 75 | runner | blackout | lost→lost | 7→7 | 261→261 |
| 75 | medic | shadow | lost→lost | 5→10 | 229.925→430.575 |
| 75 | blind | osman | lost→lost | 10→10 | 415.625→415.625 |
| 75 | guard | warden | lost→lost | 6→6 | 250.875→250.875 |
| 75 | novice | doll | lost→lost | 6→6 | 251.9→266.975 |
| 75 | electrician | cursedDoll | lost→lost | 1→1 | 98.7→98.7 |
| 75 | journalist | blackout | lost→lost | 6→7 | 258.625→268.95 |
| 75 | psychologist | shadow | won→won | 10→10 | 408.8→408.8 |
| 75 | engineer | osman | lost→lost | 10→10 | 398.075→356.275 |
| 75 | magician | warden | lost→lost | 10→10 | 392.9→392.9 |
| 75 | roman | doll | lost→lost | 2→2 | 247.25→247.25 |
| 75 | kairos | cursedDoll | lost→lost | 6→7 | 226.875→283.175 |
| 78 | runner | warden | won→won | 10→10 | 443.575→443.575 |
| 78 | medic | doll | lost→lost | 10→10 | 340.925→436.5 |
| 78 | blind | cursedDoll | lost→lost | 4→4 | 179.925→179.925 |
| 78 | guard | blackout | won→won | 10→10 | 443.95→443.95 |
| 78 | novice | shadow | won→won | 10→10 | 424.425→424.425 |
| 78 | electrician | osman | won→won | 10→10 | 417.475→417.475 |
| 78 | journalist | warden | lost→lost | 9→9 | 379.1→379.1 |
| 78 | psychologist | doll | won→won | 10→10 | 428.55→468.6 |
| 78 | engineer | cursedDoll | lost→lost | 1→1 | 103.65→103.65 |
| 78 | magician | blackout | won→lost | 10→10 | 424.85→366.675 |
| 78 | roman | shadow | lost→lost | 1→1 | 130.025→130.775 |
| 78 | kairos | osman | won→won | 10→10 | 433.025→434.575 |
| 79 | runner | doll | lost→lost | 10→10 | 418.5→418.5 |
| 79 | medic | cursedDoll | lost→lost | 6→6 | 262.125→262.125 |
| 79 | blind | blackout | won→won | 10→10 | 421.55→423.5 |
| 79 | guard | shadow | lost→lost | 8→8 | 284.075→284.075 |
| 79 | novice | osman | won→won | 10→10 | 395.9→395.9 |
| 79 | electrician | warden | lost→lost | 10→10 | 343.025→343.025 |
| 79 | journalist | doll | lost→lost | 8→5 | 291.65→226.8 |
| 79 | psychologist | cursedDoll | lost→lost | 8→10 | 310.45→458.375 |
| 79 | engineer | blackout | lost→lost | 5→5 | 188.75→188.75 |
| 79 | magician | shadow | won→won | 10→10 | 424.525→424.525 |
| 79 | roman | osman | lost→lost | 10→10 | 349.3→356.25 |
| 79 | kairos | warden | won→lost | 10→10 | 477.525→439.825 |

[คู่แบบจำกัด 75](narrow-pairs-75.json) · [78](narrow-pairs-78.json) · [79](narrow-pairs-79.json). รวม 60 คู่ candidate เทียบฐาน (36 seed ต่างกัน ไม่อ้างว่าเป็น 60 การทดสอบอิสระ).
