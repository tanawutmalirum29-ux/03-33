# Expert Hospital — ระยะเตือนก่อนล้มครั้งที่ 3 (2 ม.ค.)

ฐาน PR #177 `c1180c360dd17e7b6bf45deb16b408441be2040a` (runtime ตรงกับ 3f3466b). Expert survivors vs Hard Nox, Standard 4v1, block35/36/37 ใช้เปิร์กแนะนำจริงและ seed/start/loadout ตรงกันทุกคู่. Block35 ทำซ้ำเพราะต้องเก็บช่วงก่อนล้ม; outcome/time/rescueStats ตรงกับ [audit ก่อนหน้า](../hospital-rescue-audit-jan2/README.md) และ source478. Block36/37 เป็นคนละ seed. Observer ไม่ใช้ RNG/แก้ input, เก็บทุก .15s ก่อนล้ม, raw trace ที่บันทึกในรายงานถูกลด sample ให้ตรวจง่าย.

พบล้มครั้ง 3 ทั้ง 6 กรณี; ทุกคนไม่มี ward เหลือ แม้ยังมีสิทธิ์ flashlight stun 2–3 ครั้ง. เพียง 2 กรณีมี LOS ที่ 5.4–7.8m พร้อม heartbeat ที่ผู้เล่นเห็นจริง ≥.4: Kairos block35 เตือน 1.35s ก่อนล้ม (4 samples), Electrician block36 เตือน 6.75s (20 samples). อีกสี่กรณีไม่มีช่วงเตือนตามเงื่อนไขนี้. ไม่ตีความว่า AI มองเห็นผีล่องหน.

ทดลองให้เฉพาะ Expert Standard หัวใจ1, เคยล้ม ≥2 ครั้ง, ไม่มี ward, ไม่กำลังชุบ, heartbeat ≥.4 และมองเห็นผู้ล่าจริง ใช้การหาเส้นหลบเดิมที่ 7.8m (เหมือนกลไก Compact solo ที่มีอยู่) แทน 5.4m; ไม่มี radar/พิกัดซ่อน, ไม่เปลี่ยนความเร็ว, คูลดาวน์, จำนวนสตั้นหรือหัวใจ.

| Block | ผล base→trial | หนี | ล้มทั้งหมด | ช่วยได้ | หมดเวลา | catches (host) |
|---|---|---:|---:|---:|---:|---:|
| 35 | L→L | 0→0 | 11→11 | 8→9 | 3→2 | 15→16 |
| 36 | D→D | 2→2 | 8→8 | 6→6 | 2→2 | 13→13 |
| 37 | W→W | 3→3 | 4→4 | 3→3 | 1→1 | 6→6 |

Kairos ล้มช้าลงเพียง 2.1s; Electrician 0.9s; จำนวนเหตุล้มครั้ง 3 ยัง 6 เท่าเดิม. ไม่ได้เพิ่มชัยชนะ/คนหนี และ Engineer ใน block35 ล้มเร็วกว่าฐาน. แม้ focused tests 74/74 แต่ผลจริงไม่ผ่านหลักฐานการปรับปรุง จึง **ไม่รับ candidate** และคืน runtime เดิม. บันทึก [ผล](pairs.json), [patch](candidate.patch) และ [observer](observer.mjs) เพื่อไม่ทดลองสมมติฐานเดิมซ้ำ. ไม่มีการ merge หรือเปลี่ยนเกณฑ์.
