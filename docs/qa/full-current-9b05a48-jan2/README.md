# Full 8v2 — 24 actual matches, 10 actors

Runtime PR177 9b05a48, blocks63/64 fresh, both maps × 3 adjacent difficulty tiers × 2 sides × 2 actual teams. All 24 matches have exactly 8 survivors and 2 hunters, complete outcome from original host. Recommended perks (not forced win), no hidden positions or altered scoring. Standard72 and Compact/Large96 are separate reports. W/D/L measured from higher-tier side, draws not wins. 2 games per group, preliminary only; Normal/Hard target>=60%, Expert>80%. Here 6/12 groups pass.

|แมพ|ระดับสูง|ฝั่งสูง|W/D/L|ชนะจริง|เป้า|
|---|---|---|---|---:|---|
|dorm|normal|hunter|2/0/0|100%|ผ่าน|
|dorm|normal|survivors|0/0/2|0%|ยังไม่ถึง|
|dorm|hard|hunter|2/0/0|100%|ผ่าน|
|dorm|hard|survivors|1/0/1|50%|ยังไม่ถึง|
|dorm|expert|hunter|2/0/0|100%|ผ่าน|
|dorm|expert|survivors|2/0/0|100%|ผ่าน|
|hospital|normal|hunter|1/0/1|50%|ยังไม่ถึง|
|hospital|normal|survivors|2/0/0|100%|ผ่าน|
|hospital|hard|hunter|0/2/0|0%|ยังไม่ถึง|
|hospital|hard|survivors|1/0/1|50%|ยังไม่ถึง|
|hospital|expert|hunter|2/0/0|100%|ผ่าน|
|hospital|expert|survivors|1/0/1|50%|ยังไม่ถึง|

## รายเกม
|แมพ|block|ระดับสูง|ฝั่งสูง|ผู้ล่า|ผล|หนี|งาน|เวลา s|
|---|---|---|---|---|---|---|---:|---:|---:|
|dorm|63|expert|hunter|warden/doll|W|0|13|520.7|
|dorm|64|expert|hunter|cursedDoll/blackout|W|1|18|600.2|
|dorm|63|expert|survivors|warden/doll|W|7|18|392.45|
|dorm|64|expert|survivors|cursedDoll/blackout|W|5|18|496.325|
|dorm|63|hard|hunter|warden/doll|W|0|17|576.85|
|dorm|64|hard|hunter|cursedDoll/blackout|W|0|10|329.4|
|dorm|63|hard|survivors|warden/doll|W|6|18|478.25|
|dorm|64|hard|survivors|cursedDoll/blackout|L|0|15|585.875|
|dorm|63|normal|hunter|warden/doll|W|1|18|665.55|
|dorm|64|normal|hunter|cursedDoll/blackout|W|0|13|463.4|
|dorm|63|normal|survivors|warden/doll|L|2|18|565.8|
|dorm|64|normal|survivors|cursedDoll/blackout|L|2|18|515.125|
|hospital|63|expert|hunter|warden/doll|W|1|22|917.15|
|hospital|64|expert|hunter|cursedDoll/blackout|W|0|22|712.425|
|hospital|63|expert|survivors|warden/doll|L|3|22|691.65|
|hospital|64|expert|survivors|cursedDoll/blackout|W|5|22|682.275|
|hospital|63|hard|hunter|warden/doll|D|4|22|729.4|
|hospital|64|hard|hunter|cursedDoll/blackout|D|4|22|739.05|
|hospital|63|hard|survivors|warden/doll|L|1|22|949.8|
|hospital|64|hard|survivors|cursedDoll/blackout|W|5|22|797.05|
|hospital|63|normal|hunter|warden/doll|W|1|22|896.6|
|hospital|64|normal|hunter|cursedDoll/blackout|L|6|22|728.4|
|hospital|63|normal|survivors|warden/doll|W|7|22|877.875|
|hospital|64|normal|survivors|cursedDoll/blackout|W|7|22|772.75|

Hospital passive idle observer found several 20–66s stationary samples with nonlocal cached goal. These are diagnostic candidates, not yet confirmed path faults: normal jobs or gate actions may legitimately hold position, and original observer did not capture every quest/exit pose. No zero-score not-escaped cases observed in these full games; all hospital games completed22/22 work. Follow-up reads actual action input and pose. [Dorm actual per actor](dorm.json), [Hospital actual per actor](hospital.json). Reproduce with node scripts/check-full-team-auto-jan2.mjs <tier> dorm eight <side> <63|64>; for Hospital QA_SURVIVOR_IDLE=1 node scripts/check-hospital-full-pair-jan2.mjs <tier> hospital eight <side> <63|64>.
