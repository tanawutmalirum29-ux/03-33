# คาดประตูจากหมุดงานเตรียมขั้นสุดท้าย (รับเฉพาะ Vesper หลังทดสอบ exact)

Expert Standard 4v1 ก่อนประตูแรกเปิด ใช้หมุดจบภารกิจเตรียมทางหนีขั้นสุดท้ายที่มีอยู่แล้วในสมุดผู้ล่า เพื่อคาดประตูตามผังคงที่ แค่เปลี่ยนจุดลาดตระเวนหนึ่งครั้งต่อหมุด. เป้าหมายที่เห็น/เสียงจริงมีสิทธิ์ก่อน; ไม่ดู routeProgress, คนทำงาน, ตำแหน่งลับ หรือเปลี่ยนความเร็ว. Test3/3 รวม fixture โยน error เมื่ออ่าน routeProgress. ตรวจว่าพิกัดงานขั้นสุดท้าย 3 จุดไม่ทับงานคดีหลัก.

6 คู่ block21 เทียบ runtime446:
- W/D/L 2/1/3→2/2/2; หนี13→13, ตี72→74. Warden ชนะ→เสมอ, Evelyn ชนะคงเดิม, Lilith แพ้3หนี→แพ้4, Nox แพ้3→เสมอ2, Vesper เสมอ2→ชนะ1, Osman แพ้3เดิม.
- Actual prepared-notice selections 3/3/2/3/3/2 (ตามลำดับอาชีพ); จึงยืนยันว่าใช้หมุดจริงระหว่างเกม ไม่ใช่ fixture อย่างเดียว.
- ไม่รับกว้าง; ทดสอบ Nox/Vesper ที่ดีขึ้นอีกสาม blocks22–24 (ใช้ฐานเดิม exact ใน22/23). [raw](initial.json), [patch](candidate469.patch), [test](test-example.txt).

## Holdout Nox/Vesper blocks22–24 จำนวน6คู่
ทั้ง 6 คู่ W/D/L ไม่ถดถอย, ผลชนะเสมอแพ้คงเดิมทั้ง6, คนหนี11→11, ตี80→87. Nox 2W/0D/1L, Vesper 0W/3D/0L. รวม block21–24: Nox 2W/0D/2L→2W/1D/1L; Vesper 0W/4D/0L→1W/3D/0L. 4 ตัวอื่นไม่ใช้. ยังไม่ผ่าน >80%; ทดสอบ scope จำกัด Nox/Vesper อีกสอง seed ใหม่และชุดรวมก่อนรับ. [Nox](holdout-blackout.json), [Vesper](holdout-shadow.json).

## Fresh blocks25–26, จำกัด 2 ตัว
Nox: แพ้3หนี→แพ้3, เสมอ2→แพ้3; ไม่รับ Nox. Vesper: แพ้4→แพ้4, แพ้3→เสมอ2. รวม 6 seed Vesper จาก0W/4D/2L→1W/4D/1L, หนี15→13, ตี69→73; ไม่มีเกม Vesper ที่ผล W/D/L หรือจำนวนหนีแย่ลง. ยังไม่ถึง >80% แน่นอน. จำกัดเฉพาะ Vesper แล้วทดสอบ exact ล่าสุดก่อน publish runtime. Full suite สองตัว 1935/1936, failure เดิม classic dorm mask2 stage water. [Nox](fresh-blackout.json) [Vesper](fresh-shadow.json).

## รับเฉพาะ Vesper (source474)
Replay โค้ดสุดท้าย scope shadow เท่านั้น: block21 ชนะ 1 คนหนี 527.5s ตี13; block26 เสมอ 2 คนหนี 572.075s ตี11; Nox block26 เสมอ 2 คนหนี 522.95s ตี11 ตรงฐานก่อนแก้. ทั้งสามตรงกันทั้ง spawn, loadout, survivor/hunter performance, outcome และเวลา กับต้นฉบับที่คาดไว้. Full suite exact 1935/1936 โดย fail เดิม test/game.test.js:32, mask=2 order=310,311,308 stage=water goal=0,3.5; ไม่มี failure ใหม่. ไม่อ้างว่า benchmark ถึงเป้า; ยังไม่รวม main.
