# Normal Hospital — สำรวจต่างชั้นตามห้องที่ตรวจจริง
Base source488. Standard 4v1, B1 16 ห้อง / F1 39 ห้อง. Observer block35: Warden ก่อนจบ case เลือกเป้าห้องชั้น F1 78 ครั้ง, Evelyn 83 ครั้ง, ไม่เลือก B1 เลย; ตรวจถึงจริง 26/23 ห้อง F1. Osman เลือก B1 30 และ F1 31 ครั้ง, ตรวจถึงจริง B1 4/F1 19 ห้อง. ไม่จำเป็นต้องแก้ Osman เป็นกลุ่มนี้. ตัวชี้วัดการตรวจเป็นเพียงตำแหน่งใกล้สถานีและแนวสายตาจริง.
 
Candidate489: Normal Warden/Evelyn หากสำรวจชั้นเดิม ≥90 วินาทีและมีบันทึกตรวจสถานีจริง ≥8 แห่งตั้งแต่เข้าชั้น เลือกเดินตรวจอีกชั้นหนึ่งตามเส้นทางที่ถูกกฎหมาย, เว้น 40 วินาทีก่อนลองอีกครั้งหากถูกขัดจังหวะ. ไม่อ่านงาน/พิกัดคนที่ไม่เห็น, ไม่แก้กลไกการมอง/ได้ยินหรือพลัง. การไล่และเบาะแสจริงมีลำดับสูงกว่า. Unit2/2 (scope เดิม).
 
| ฝั่งระดับสูง | ตัว | Block | W/D/L (มุมฝั่งระดับสูง) | หนี | ตี |
|---|---|---:|---|---:|---:|
|Normal hunter|Warden|35|L→D|3→2|6→10|
|Normal hunter|Warden|36|L→L|3→4|14→6|
|Normal hunter|Warden|37|D→L|2→4|14→5|
|Normal hunter|Warden|38|L→D|3→2|13→11|
|Normal hunter|Evelyn|35|L→L|4→3|5→6|
|Normal hunter|Evelyn|36|L→D|4→2|5→11|
|Normal hunter|Evelyn|37|L→L|4→4|7→5|
|Normal hunter|Evelyn|38|D→D|2→2|10→7|
|Hard survivors|Warden|35|W→D|3→2|10→11|
|Hard survivors|Warden|36|D→W|2→4|13→12|
|Hard survivors|Evelyn|35|W→W|4→4|8→6|
|Hard survivors|Evelyn|36|W→W|3→4|7→7|
 
Warden ถดถอยใน Normal holdout และ Hard survivor35 จึงไม่รับ. Evelyn Normal 4 คู่ 0W/1D/3L→0W/2D/2L, หนี14→11, ตี27→29; Hard survivor ทั้งสองคู่ยังชนะ. Warden/Evelyn block35 มีการเดินลง B1 จริง (0→10/13 visit events). จำกัด candidate490 เฉพาะ Evelyn แล้วทดสอบชุดใหม่และ replay exact; ยังไม่รับ runtime. [คู่ทดสอบ](pairs.json).

## Final candidate490 — รับเฉพาะ Evelyn Normal
Fresh Normal/Easy blocks39–41: L4→L3 (ตี5→11), D2→W0 (ตี13→18), D2→D2 (ตี11→15). รวม 7 คู่ Normal 0W/3D/4L→1W/3D/3L; คนหนี22→16, ตีจริง56→73. ไม่มีผล W/D/L หรือจำนวนคนหนีถดถอยในทั้ง 7 คู่. ยังชนะเพียง 14.3% (<60%) จึงยังไม่ผ่านเป้าหมายรวม.
 
Hard survivors vs Normal Evelyn 4 คู่ blocks35–38: W4→W4, W3→W4, W4→W4, W4→W3; ยังชนะครบสี่คู่ และคนหนีรวม15→15. ไม่อ้างว่าแต่ละเกมทุกรายละเอียดดีขึ้น. Replay final Normal Evelyn40, Normal Warden35 (scope exclusion), Hard survivor38 ตรงกับ candidate490 ทั้ง spawn, loadout, ผลทีม, ผลรายคน และเวลา. Fixture สลับชั้นโดยไม่ใช้ตำแหน่งคนซ่อน 1/1. Full suite 1938/1939 ข้อ, เหลือ Classic baseline fail เดิม. รับเฉพาะ Evelyn, ไม่เปลี่ยน Warden/กฎเกม, ยังไม่ merge. [ผล exact scope](scope490.json).
