# หอพัก V2 รอบตรวจรับสุดท้าย — ทางหนี / AI ช่วยเพื่อน / ทรัพยากร

ตรวจบน branch PR #88 หลัง merge main ล่าสุดลง branch ทดสอบ (`c5c1e77`) ตามบรีฟล่าสุด: คง 18:33, host escape gate 09:17, จำนวนงาน 18/24/30/36 สำหรับมนุษย์ 1–4 และยอมรับเวลาเฉลี่ยรอบชนะเดิมประมาณ 10:17. ไม่ขยายเวลา/จำนวน puzzle หรือค่า stat ผีเพื่อให้ผลดูดี ไม่แตะแมพโรงพยาบาล.

## วิธีทดสอบแบบควบคุมทางหนี

สคริปต์ `scripts/check-dorm-v2-balance.mjs` ใช้ host `step()` และ bot controller ของเกมจริง, PRNG seed/career/จำนวนคน/ghost type/difficulty เดียวกับชุด 300 ก่อนหน้า, timestep .08s. ตั้งค่าที่นั่งมนุษย์ก่อนเปิด bot controller เพื่อให้จำนวนงานขยายถูกต้อง. ไม่ teleport, ปิดล่า, ปรับพลัง ไอเทม หรือสถานะภารกิจ.

ตัวเลือก `--route front|rear|fire` เป็น WeakMap policy เฉพาะการทดลองที่กรอง **เป้าหมายงาน AI จากรายการ public objectives หลังส่งหลักฐานเท่านั้น**. ไม่แก้ availability ของ route/gate, ไม่สุ่มปิดทางออก, ไม่เปลี่ยน RNG/สถานะ game, ไม่ส่ง policy ให้ client และไม่ใช้ใน production. `--route natural` ไม่มี policy. ยืนยัน fixture ว่าสถานะ serialized และสิทธิ์ทั้งสาม route เหมือนเดิมก่อน/หลังตั้ง policy. ทุกเส้นทางทดสอบ seed 0–35 (1–4 คน × ผีสามแบบ × ความยากสามแบบ), 36 รอบต่อ policy รวม baseline 144 รอบ; ทุกรอบ matched จนถึง report (เวลา report, captures และการเปิดลิ้นชักตรงกัน). รายงานผล conditional post-report เพื่อแยกความเสี่ยงช่วงสืบหลักฐานออกจากประสิทธิภาพแต่ละทาง.

```sh
mkdir -p /tmp/dorm-forced
for route in natural front rear fire; do
  for k in 0 18; do
    node scripts/check-dorm-v2-balance.mjs --route "$route" --count 18 --start "$k" --dt .08 > "/tmp/dorm-forced/$route-$k.jsonl" &
  done
done
wait
```

## Baseline: ผลรอบควบคุมก่อนปรับ AI

| Policy | ถึงจุดส่งหลักฐาน | ชนะ | ชนะหลังส่งหลักฐาน | เวลาจาก report ถึงหนีคนแรกเฉลี่ย | จำนวนถูกจับหลัง report |
|---|---:|---:|---:|---:|---:|
| Natural | 15/36 | 15/36 | 100.00% | 75.81s | — |
| บังคับเลือกทางหน้า | 15/36 | 13/36 | 86.67% | 74.53s | 8 |
| บังคับเลือกทางหลัง | 15/36 | 14/36 | 93.33% | 73.83s | 10 |
| บังคับเลือกดาดฟ้า | 15/36 | 13/36 | 86.67% | 80.71s | 9 |

ไม่มี simulation cap, หนีก่อน 557s หรือหนีผิด route ในกรณี forced. Natural เลือกทางหลัง 8, ดาดฟ้า 5, หน้า 2. Forced ทั้งสามมีโอกาสสำเร็จคล้ายกันในกลุ่มเล็กของรอบที่ถึง report; ทางหลังชนะเพิ่มเพียงหนึ่ง matched seed, จึงไม่เพียงพอสำหรับกล่าวว่าทางอื่นไม่สามารถเล่นได้หรือจำเป็นต้องลดความยากเส้นทางนั้น. ความนิยมด้านหลังจาก nearest-task heuristic หลัง report เป็นปัจจัยที่ชัดเจนกว่าการเพิ่มหรือลด stat ผี.

### การช่วยเพื่อนและไอเทม (natural 36)

- ทั้งหมด 50 เหตุการณ์ลงไปกองกับพื้น สำเร็จช่วย 2, หมดเวลา 48, Bot rescue time รวม 6.7s, เวลา down รวม 583.4s; จึงตรวจ AI ที่ยังทำงาน puzzle หรือวิ่งตามเบาะแสความกลัวเดิมแม้เพื่อนอยู่ใกล้และช่วยได้
- Duo 9 รอบ ชนะ 4, ลงกอง 8, ช่วย 1, หมดเวลา 7. 17 ยันต์ใช้จริง 16 โดน, ได้ยันต์เพิ่มเพียง 1, รวมช่วงไม่มี ward 3,773 player-seconds, แต่ยังมีแสงใช้ (lightless = 0)
- Doll 12 รอบ ชนะ 3, ลงกอง 19, ช่วย 2, หมดเวลา 17, ยันต์ใช้ 33/โดน31, เพิ่มยันต์ 4; wardless 4,174.3 player-seconds, lightless เพียง 0.2s. ทั้งนี้ Doll ต้าน stun ตามกติกาเดิม จึงไม่ใช่หลักฐานให้เพิ่มจำนวนไอเทมหรือปรับ stat
- การวัดรอบเล่นจริงโดยคนยังไม่มีในชุดนี้. กลุ่มย่อยมีเพียง 9/12 รอบ ไม่ใช่จำนวนมากพอที่จะอ้างความสำเร็จถาวรจากการเปลี่ยนผลทีละ seed.

หลักฐาน baseline: [natural](dorm-v2-pr88/final-pass/forced-baseline/natural.jsonl.gz), [front](dorm-v2-pr88/final-pass/forced-baseline/front.jsonl.gz), [rear](dorm-v2-pr88/final-pass/forced-baseline/rear.jsonl.gz), [fire](dorm-v2-pr88/final-pass/forced-baseline/fire.jsonl.gz) และ summary แยกแต่ละ policy, [source SHA-256](dorm-v2-pr88/final-pass/forced-baseline/tested-source.sha256).

## Candidate และ retest

ปรับเฉพาะพฤติกรรม AI ตามหลักฐาน:
- ช่วยเพื่อนแทรกการทำ puzzle ที่หยุดพักได้ โดยตรวจเวลาคงเหลือ ระยะ A* จริง ผู้ช่วยคนอื่น อันตรายที่เพิ่งเห็น และ shield/recovery ที่มีจริง; ไม่ช่วยทะลุพื้นหรือครบเวลาเอง, ไม่ลืม progress ที่ commit ไว้
- ใช้ drop/ward/drawer ที่เห็นและเข้าถึงได้จริง. หาของในระยะสั้นระหว่างงาน ไม่รู้ cache ที่ซ่อน, ไม่เพิ่มจำนวน stock; ปล่อยหน้าที่/ของลงพื้นผ่าน input จริง
- หลัง report จัดอันดับเส้นทางจากระยะเดินทั้ง key และ gate รวมงานที่ยังเหลือและจุดอันตรายล่าสุดที่มองเห็น. จำลองเส้นทาง stair C ที่ทราบว่าเปิดเมื่อได้ key บนสำเนาสถานะสำหรับวิธีวางแผนเท่านั้น ไม่ปลดล็อกจริง
- ทดสอบ unit เพิ่มการเลือก forced ไม่เปลี่ยน game state / route availability, การช่วยเพื่อนแทรก puzzle, เก็บยันต์จาก drop จริงโดยไม่แก้ inventory ตรง.

Matched candidate ครบ 144/144; ทุกกลุ่มมีลายเซ็นก่อน report เท่ากันภายในกลุ่ม candidate และ no cap/no early escape/no wrong forced route. SHA-256 ของไฟล์ gameplay snapshot ตรงทุกไฟล์หลังจบ.

| Policy | ถึง report ก่อน→หลัง | ชนะก่อน→หลัง | ชนะ conditional หลัง report ใหม่ | เวลา report→หนีคนแรกใหม่ |
|---|---:|---:|---:|---:|
| Natural | 15→14 | 15→14/36 | 14/14 | 74.98s |
| Front | 15→14 | 13→13/36 | 13/14 | 95.55s |
| Rear | 15→14 | 14→13/36 | 13/14 | 91.75s |
| Fire | 15→14 | 13→13/36 | 13/14 | 85.32s |

Natural 36 รอบ: จำนวนช่วยเพื่อนสำเร็จ 2/50 → 13/60 เหตุการณ์ down, รับ ward เพิ่ม 14→24, ช่วงไม่มี ward ลด 16,793.6→14,456.6 player-seconds. Duo ใน sample เล็กชนะ 4→3/9 (ไม่อ้างว่าดีขึ้น) แต่ช่วย 1/8 → 6/15, รับ ward 1→4, ช่วงไม่มี ward 3773→2582.8 player-seconds; Doll ชนะ 3→5/12 และ rescue 2→6. Natural ชนะรวม 15→14/36 ไม่ใช่ win-rate improvement ที่ยืนยันแล้ว. เวลาชนะเฉลี่ย 613.49→637.79s ไม่เพิ่มภารกิจ. ใน candidate แบบ forced ทุกทางชนะเท่ากัน 13/14 เมื่อผ่าน report; Natural ยังเลือก rear 10/fire3/front1 ตามต้นทุนจริงและตำแหน่ง. ไม่บังคับให้สัดส่วนเท่ากัน และไม่เปลี่ยนสมดุลทางผ่านจากผลเล็ก.

หลักฐาน candidate: [natural](dorm-v2-pr88/final-pass/forced-candidate/natural.jsonl.gz), [front](dorm-v2-pr88/final-pass/forced-candidate/front.jsonl.gz), [rear](dorm-v2-pr88/final-pass/forced-candidate/rear.jsonl.gz), [fire](dorm-v2-pr88/final-pass/forced-candidate/fire.jsonl.gz), [SHA-256](dorm-v2-pr88/final-pass/forced-candidate/tested-source.sha256).

## เทียบวิธีวัด idle โรงพยาบาล PR #85 แบบอ่านอย่างเดียว

แหล่งอ้างอิง `origin/hospital-readonly` commit `24bc9551467d82fa21e20d75763df012843f9ed2`:
- `scripts/check-quest-r5.mjs` L199–201 / 261–268: native อ่าน allocation snapshot หลัง tick ของผู้ที่ยังยืนได้, ไม่นับตาย/ล้ม/transit ใน no-task; ตัวเศษ `idleNoTaskPersonSeconds` เพิ่ม dt เมื่อไม่มี objective และ motion <0.1, ตัวหาร `standingPersonSeconds` เพิ่มจากทุกคนที่ยังยืนได้ (ไม่นับตาย/ล้ม). L316/L347 round fraction ต่อรอบ 0.01 แล้วเฉลี่ย `meanIdleFraction`.
- `scripts/quest-r5-metrics.mjs` L110–144: หมวดงานจริง, ช่วยคน, ซ่อน, ป้องกัน, เดินทาง, การใช้ support ที่เกิดผลจริง และ stationary reason แยกกัน; guard/watch intent ไม่ได้แปลว่า active work.
- `docs/qa/r5-data/round5-rounds.csv` 562 แถว; เลือก primary/native 128 รอบ (เกมโรงพยาบาล native จริง ไม่ใช่ 384 informed pilot). คำนวณซ้ำ: idle เฉลี่ย 364.65 คน-วินาที/รอบ หรือ 62.52s ต่อผู้รอดต้นรอบ, mean fraction แบบ round-to-0.01 8.60%, pooled = 12.62% (ที่รายงานโรงพยาบาลเลือกแสดง). รายกลุ่ม n16:

| เริ่มด้วยคน | Idle person-s/รอบ | Idle s/คนต้นรอบ | Mean ratio % | Pooled % |
|---|---:|---:|---:|---:|
| 1 | 0.00 | 0.00 | 0.00 | 0.00 |
| 2 | 53.60 | 26.80 | 2.94 | 4.09 |
| 3 | 91.33 | 30.44 | 4.19 | 5.37 |
| 4 | 230.96 | 57.74 | 8.06 | 9.78 |

ตัวเลขโรงพยาบาลเป็นหลักฐานจากคนละ map, 1–8 คน, 26:33 รอบ/13:17 gate, timestep .05, mission graph/ผู้ล่า 1–2 ต่างจาก Dorm V2. เทียบ **นิยามและวิธีรวมตัวเลข** ไม่ถือว่าเป็นความยากหรือสมดุลเท่ากัน.

Dorm ใช้ observer แบบอ่านเฉพาะ brain/job ที่ controller จัดสรรจริงหลัง tick (ไม่เรียก choose ซ้ำ, ไม่สร้าง brain/assignment, ไม่เปลี่ยน RNG/state); นับ idle แบบเดียวกันแม้มีนิยามที่กว้างกว่าเวลายืนเฉยจริง เช่น hidden หรือ standby ไม่มี objective แต่ motion ต่ำ. เพิ่มหมวด occupied puzzle/accepted revision, rescue ที่ helper จริง, hiding, beam/ward/guard/medic effect, support inventory ที่เปลี่ยนจริง, travel-objective/support/unassigned, stationary reason gate-only/guard-watch/assigned-stalled/support-intent/unassigned-ready-work/dependency. Split phase จากสถานะ report ก่อน tick, ไม่นับ eliminated/escaped/downed ใน standing time. Gate-only ใช้เมื่อมีทางหนีเตรียมแล้วก่อน 557s และไม่มี objective ทางเลือกเหลือ; รายงานเวลา route-ready-before-gate แยกด้วยเพื่อไม่ตีความการเตรียมทางอื่นว่าไม่มีอะไรทำ. Mean exact, mean แบบ Hospital rounded และ pooled แสดงต่างหาก. ไม่ผสม implementation โรงพยาบาลเข้ามาใน production.



### Idle baseline 36 รอบของ Dorm V2 ก่อนแก้ AI

สร้างสำเนาอ่านอย่างเดียวจาก `c5c1e77`, สร้าง optional forced policy เฉพาะ QA ตาม snapshot เดิม, ตรวจ SHA256 ของ gameplay ทั้งเจ็ดไฟล์ตรงกับ baseline แล้วจึงเพิ่ม observer แบบอ่านอย่างเดียว. รัน natural seed เดิม 0–35 ใหม่: **ทุก field gameplay ที่บันทึกตรงกับ baseline เดิมทั้ง 36 กรณี** (ไม่นับเวลา CPU และผล observer เพิ่ม). ไม่สรุปย้อนหลังจากผลหนีหรือ lastProgress. หมวด person-time balance error 0 ทุกกรณี.

| เริ่มด้วยคน | รอบ | Idle คน-วินาที/รอบ | Idle s/ผู้รอดต้นรอบ | Mean ratio Hospital % | Pooled % |
|---|---:|---:|---:|---:|---:|
| 1 | 9 | 8.72 | 8.72 | 2.67 | 2.23 |
| 2 | 9 | 63.98 | 31.99 | 7.56 | 7.96 |
| 3 | 9 | 156.41 | 52.14 | 13.33 | 13.94 |
| 4 | 9 | 144.68 | 36.17 | 9.67 | 9.81 |
| รวม | 36 | 93.45 | 32.25 | 8.31 | 9.86 |

Main-case: idle เฉลี่ย 92.59 คน-วินาที/รอบ ทุก 36 กรณี, 32.02s ต่อผู้รอดต้นรอบ, mean8.61%/pooled10.32%. Escape-phase: ถึงช่วงนี้ 15/36 กรณี, เฉลี่ย idle ทุก 36 รอบ 0.86 คน-วินาที, 0.23s ต่อผู้รอดต้นรอบ; mean fraction เฉพาะ 15 รอบที่มีเวลายืน 1.00%/pooled1.70%. เวลาที่จัดหมวด stationary จริงรวมคิดเป็น pooled8.05% ซึ่งต่ำกว่า no-task idle 9.86% เพราะ compatibility metric อาจนับคนซ่อน/คุ้มกัน/ช่วยเพื่อนที่ไม่มี objective.

[Raw baseline idle 36](dorm-v2-pr88/final-pass/idle-baseline/rounds.jsonl.gz) · [idle summary](dorm-v2-pr88/final-pass/idle-baseline/idle-summary.json) · [SHA pre-observer](dorm-v2-pr88/final-pass/idle-baseline/source-before-observer.sha256) · [SHA observer-only snapshot](dorm-v2-pr88/final-pass/idle-baseline/source-with-observer.sha256).

## Acceptance 300 รอบ

**จบครบ 300/300 รอบบน gameplay snapshot สุดท้าย** (6 shard ×50) seed 0–299 ครบไม่ซ้ำ; ทุกผีเริ่มไล่ล่า, ไม่มี stderr, ไม่มี simulation cap, ไม่มีการหนีก่อน 557s. SHA-256 ของ gameplay หลักและสคริปต์ observer ที่เก็บก่อนรันตรงทั้งเก้ารายการตอนรันจบ. ทุก record ของ candidate natural36 และ acceptance seed 0–35 ตรงกันทุก field gameplay (ยกเว้น CPU wall time/observer fields) ยืนยันว่าการอ่าน allocation/idle และ client sound ring ไม่ได้แอบปรับผล. ตรวจ category/phase person-time balance error เป็น 0 ทุก 300 รอบ.

| ตัววัด | รอบ 300 เดิมหลังย้ายรีเลย์ | รอบตรวจรับสุดท้าย |
|---|---:|---:|
| ชนะผู้รอด AI | 142/300 (47.33%) | 147/300 (49.00%) |
| ผีชนะ | 158 | 153 |
| เร็วที่สุด | 557.04s | 557.04s |
| หนีคนแรกเฉลี่ย | 606.98s | 605.58s |
| จบรอบชนะเฉลี่ย | 617.20s | 613.82s (10:13.82) |
| รอบชนะ 12–17 นาที | 8 | 11 |
| Idle gate violations / simulation cap | 0/0 | 0/0 |
| Duo ชนะ | 28/75 (37.33%) | 34/75 (45.33%) |
| Doll ชนะฝ่ายมนุษย์ | 38/100 (38%) | 44/100 (44%) |

คง 18:33/09:17 ตามบรีฟล่าสุด; เวลาเฉลี่ยจริง 10:13.82 ใกล้ 10:17 ที่ยอมรับไว้ ไม่พยายามบังคับกลับเข้า 12–17 ด้วยเวลารอ. ผลเปลี่ยน matched seeds: 105 ชนะทั้งคู่, 116 แพ้ทั้งคู่, 42 แพ้→ชนะ, 37 ชนะ→แพ้. ถึง report 147/300 และชนะทั้ง 147 รอบนั้น, report→หนีคนแรกเฉลี่ย 71.50s, ถูกจับหลัง report รวม23 ครั้ง. ทางหนีแรก rear109/front22/fire16; คนที่หนีทั้งหมด rear138/front39/fire48. Rear ยังเป็นทางที่บอตเลือกมาก; controlled forced candidate 13/14 ทุกทางเป็นหลักฐานว่าทั้งสามไปได้จริง แต่ไม่ใช่หลักฐานคนจริงชนะเท่ากัน.

การช่วยจริงเกิด 127/497 เหตุการณ์ down; หมดเวลา 370, ใช้ยันต์จริง 915 ครั้ง (โดน886), รับยันต์เพิ่มเติมจากทรัพยากรที่มีอยู่ 226. เปิดลิ้นชักเฉลี่ย 16.82 จุดต่อรอบ ไม่เพิ่ม stock หรือ stat ผี. Duo ช่วย 21/81, Doll ช่วย 53/188. เวลา work interruption 2,906 ครั้งจาก 9,693 start (เป็นเหตุการณ์นับต่อรอบ/ช่วงงาน), สูตร puzzle และจำนวนงานเดิมไม่ขยาย.

### ผลแบ่งตามจำนวนมนุษย์

| กลุ่ม | ชนะ/รอบ | % | เวลาเฉลี่ยรอบชนะ | ช่วย/Down |
|---|---:|---:|---:|---:|
| 1 | 32/75 | 42.67 | 612.24s | 0/0 |
| 2 | 34/75 | 45.33 | 601.66s | 21/81 |
| 3 | 39/75 | 52.00 | 618.40s | 40/167 |
| 4 | 42/75 | 56.00 | 620.62s | 66/249 |

### ผลแบ่งตามชนิดผี

| กลุ่ม | ชนะ/รอบ | % | เวลาเฉลี่ยรอบชนะ | ช่วย/Down |
|---|---:|---:|---:|---:|
| blackout | 54/100 | 54.00 | 611.73s | 39/152 |
| doll | 44/100 | 44.00 | 615.73s | 53/188 |
| warden | 49/100 | 49.00 | 614.40s | 35/157 |

### ผลแบ่งตามความยาก

| กลุ่ม | ชนะ/รอบ | % | เวลาเฉลี่ยรอบชนะ | ช่วย/Down |
|---|---:|---:|---:|---:|
| easy | 88/108 | 81.48 | 611.57s | 38/142 |
| hard | 22/96 | 22.92 | 632.83s | 50/190 |
| normal | 37/96 | 38.54 | 607.88s | 39/165 |

## Idle/no-task ของชุดตรวจรับ 300 รอบ

นิยามเทียบ Hospital รักษา strict numerator: ผู้รอดที่ยืนได้หลัง tick, ไม่ได้รับ objective allocation จาก brain จริงและ motion <0.1m/s. Idle คน-วินาทีรวมกันทุกคน; หารด้วยจำนวนคนตั้งต้นของแต่ละรอบแล้วเฉลี่ยเพื่อได้วินาทีต่อคน, แยกจาก pooled = รวม idle person-seconds / รวมจำนวนคนเริ่มทุกเดิม. Percent ใช้ mean fraction แบบ Hospital (round 0.01 ก่อนเฉลี่ย), exact mean ratio และ pooled standing person-time. ไม่ตีค่า idle no-task ว่าไม่มีการเล่นทั้งหมด เพราะคนซ่อน/ช่วยเพื่อน/เฝ้าระวังอาจเข้าหมวดนี้.

| จำนวนคนต้นรอบ | Idle คน-วินาทีเฉลี่ย/รอบ | วินาที idle/คนเริ่มรอบ (mean) | Mean % แบบ Hospital | Exact mean % | Pooled % |
|---|---:|---:|---:|---:|---:|
| 1 | 11.53 | 11.53 | 2.92 | 2.91 | 2.57 |
| 2 | 66.27 | 33.13 | 8.32 | 8.33 | 8.46 |
| 3 | 162.73 | 54.24 | 13.83 | 13.83 | 14.18 |
| 4 | 198.10 | 49.53 | 12.16 | 12.16 | 12.97 |
| รวม 300 | 109.65 | 37.11 | 9.31 | 9.31 | 11.23 |

รวม pooled วินาทีต่อคนต้นรอบ **43.86s**; แตกต่างจาก 37.11s เพราะ mean แบบแรกให้น้ำหนักแต่ละรอบเท่ากัน ส่วน pooled ให้น้ำหนักตามจำนวนคน. เวลา idle ทั้งรอบ 109.65 คน-วินาที/รอบ. ห้ามสรุปเฉพาะค่า ratio อย่างเดียวว่าไม่มีเวลาว่าง.

### แยกช่วงเนื้อเรื่อง/ทางหนี

| กลุ่ม | Phase | รอบที่มีเวลายืน | Idle คน-วินาที/รอบทั้งหมด | Idle s/คนต้นรอบทั้งหมด | Idle s/คน เมื่อถึง phase | Mean % เฉพาะ phase | Pooled % |
|---|---|---:|---:|---:|---:|---:|---:|
| รวม | main-case | 300 | 103.34 | 35.30 | 35.30 | 9.53 | 11.34 |
| รวม | escape-phase | 147 | 6.32 | 1.81 | 3.69 | 3.66 | 9.68 |
| 1 | main-case | 75 | 11.53 | 11.53 | 11.53 | 2.96 | 2.73 |
| 1 | escape-phase | 32 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 |
| 2 | main-case | 75 | 65.78 | 32.89 | 32.89 | 8.81 | 9.04 |
| 2 | escape-phase | 34 | 0.49 | 0.24 | 0.54 | 0.65 | 0.89 |
| 3 | main-case | 75 | 153.20 | 51.07 | 51.07 | 14.07 | 14.30 |
| 3 | escape-phase | 39 | 9.53 | 3.18 | 6.11 | 5.15 | 12.48 |
| 4 | main-case | 75 | 182.86 | 45.71 | 45.71 | 12.29 | 12.85 |
| 4 | escape-phase | 42 | 15.25 | 3.81 | 6.81 | 7.50 | 14.60 |

เฉลี่ยวินาที phase รวมรอบที่ไม่ถึง phase เป็น 0; ratio เฉลี่ยเฉพาะรอบที่มี standing time ใน phase นั้น เพื่อไม่ทำให้ค่าเปอร์เซ็นต์ลดหลอก. นับก่อน/หลัง report จากสถานะก่อน tick. ช่วง escape pooled9.68% แต่กลุ่ม4 คน14.60% จึงยังมีช่องว่างการเฝ้ารอเพื่อนจบกลอน.

### แยกสิ่งที่ทำจริงและสาเหตุยืนนิ่ง

| หมวด | Person-s/รอบ | % standing time (pooled) |
|---|---:|---:|
| defending | 8.64 | 0.88 |
| helping | 1.48 | 0.15 |
| hiding | 28.58 | 2.93 |
| quest-occupied | 474.32 | 48.58 |
| quest-working | 48.28 | 4.94 |
| stationary | 89.89 | 9.21 |
| support-host-action | 0.30 | 0.03 |
| travel-objective | 257.63 | 26.38 |
| travel-support | 23.40 | 2.40 |
| travel-unassigned | 43.94 | 4.50 |

- quest-working นับ tick ที่ revision คืบจริง/เพิ่งเสร็จ; quest-occupied คือมี board เปิดอยู่และกำลังให้ความสนใจแม้ไม่มี revision ใหม่ใน tick นี้ (รวมกัน 53.52%); ไม่หมายความว่าเวลานั้นยืนนิ่งว่าง
- helping/defending/hiding/support-host-action ใช้สถานะ host effect ที่สังเกตได้จริง ไม่ใช้เพียง intent; travel-support อิง job สำรอง/rescue, และ actual inventory changes แยกต่างหาก ไม่เดา intent จากตำแหน่งผีลับ
- stationary **89.89 คน-วินาที/รอบ (9.21%)**, แตกต่างจาก no-task compatibility 109.65 คน-วินาที (11.23%) ซึ่งรวมสถานะที่ไม่มี objective แต่มีพฤติกรรมจริงบางอย่าง.

| สาเหตุ stationary | Person-s/รอบ | % standing time |
|---|---:|---:|
| assigned-stalled | 1.69 | 0.17 |
| gate-only | 0.76 | 0.08 |
| guard-watch | 83.77 | 8.58 |
| support-intent-no-effect | 2.74 | 0.28 |
| unassigned-ready-work | 0.92 | 0.09 |

Guard-watch/standby คือยืนนิ่งเฝ้าจริง ไม่เครดิตเป็น active work. unassigned-ready-work หมายถึง objective เปิดตาม public gameplay แต่เพื่อนอาจจองอยู่ ไม่ใช่หลักฐานว่าคนนั้นสามารถทำงานซ้ำได้. Gate-only เฉลี่ย 0.76 person-s/รอบ (0.08%), ไม่ซ่อนการรอตาม gate.

### เปรียบเทียบ idle seed เดิม 36 รอบอย่างตรงไปตรงมา

| ตัววัด | Baseline 36 | Final 36 |
|---|---:|---:|
| Idle person-s/รอบ | 93.45 | 109.21 |
| Idle s/initial survivor | 32.25 | 36.01 |
| Hospital mean ratio % | 8.31 | 9.44 |
| Pooled % | 9.86 | 11.52 |

Idle แบบกว้างเพิ่มใน matched cohort นี้ (ไม่ได้อ้างว่าลดลง), ขณะที่ช่วยเพื่อนและเก็บของที่มีจริงดีขึ้น และ full 300 ยืนยัน duo/Doll win สูงขึ้น. Hospital native 128 pooled 12.62% vs Dorm pooled11.23%; ไม่ใช่การทดลองแผนที่/จำนวนผี/ผู้เล่นเท่ากัน. กลุ่ม 3–4 และช่วงทางหนีควรตรวจว่าคนจริงมีเวลาเฝ้ารอมากหรือไม่ ไม่ทำให้บอตวิ่งไปมาไร้เหตุเพื่อลดตัวเลขและไม่เพิ่มงานตามข้อกำหนดล่าสุด.

หลักฐาน [summary](dorm-v2-pr88/final-pass/acceptance-300/summary.json) · [cohort](dorm-v2-pr88/final-pass/acceptance-300/cohort-summary.json) · [idle summary](dorm-v2-pr88/final-pass/acceptance-300/idle-summary.json) · [matched36 idle](dorm-v2-pr88/final-pass/acceptance-300/idle-matched36-summary.json) · [matched previous300](dorm-v2-pr88/final-pass/acceptance-300/previous300-comparison.json) · [source SHA-256](dorm-v2-pr88/final-pass/acceptance-300/tested-source.sha256) · [hospital method reference](dorm-v2-pr88/final-pass/hospital-method-reference.json).

Raw 300: [000–049](dorm-v2-pr88/final-pass/acceptance-300/rounds-000.jsonl.gz), [050–099](dorm-v2-pr88/final-pass/acceptance-300/rounds-050.jsonl.gz), [100–149](dorm-v2-pr88/final-pass/acceptance-300/rounds-100.jsonl.gz), [150–199](dorm-v2-pr88/final-pass/acceptance-300/rounds-150.jsonl.gz), [200–249](dorm-v2-pr88/final-pass/acceptance-300/rounds-200.jsonl.gz), [250–299](dorm-v2-pr88/final-pass/acceptance-300/rounds-250.jsonl.gz). ทุก shard gzip ตรวจ integrity แล้ว.

```sh
gzip -dc docs/qa/dorm-v2-pr88/final-pass/acceptance-300/rounds-*.jsonl.gz > /tmp/dorm-final-300.jsonl
node scripts/summarize-dorm-v2-idle.mjs /tmp/dorm-final-300.jsonl
node scripts/summarize-dorm-v2-cohort.mjs /tmp/dorm-final-300.jsonl
node scripts/compare-dorm-v2-balance.mjs docs/qa/dorm-v2-pr88/balance-relay/rounds.jsonl.gz /tmp/dorm-final-300.jsonl
```

## ข้อจำกัด

รอบสุดท้ายเป็น native bot controller/host simulation เท่านั้น. ไม่ใช่ผู้เล่นมนุษย์ 300 คน ไม่ใช่ 300 กลุ่มทดสอบทางเครือข่ายจริง. Forced-route baseline/candidate 144+144, observer replay36 และ final300 รวม 624 execution ในการตรวจรับครั้งนี้ โดยใช้ seed ซ้ำกันตามการทดลอง matched; อย่านับเป็น 624 seed อิสระ. เวลาจริงของ puzzle, FPS โทรศัพท์จริง, ความยากที่คนรับรู้, การช่วยกันของเพื่อนจริง และ forced objective ที่เพื่อนเลือกยังต้อง playtest คนจริง. ทางหลังยังเป็นที่เลือกมากใน AI, แต่การบังคับเลือกสามทางในชุดปรับได้ผล conditional เท่ากัน. คงโจทย์และเวลาที่ผู้ใช้อนุมัติ ไม่กล่าวว่าทุกข้อด้านสมดุลคนจริงผ่าน.
