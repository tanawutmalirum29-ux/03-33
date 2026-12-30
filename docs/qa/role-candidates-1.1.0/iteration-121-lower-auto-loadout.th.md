# Source121 เกมเต็ม Standard — เปิร์กแนะนำอัตโนมัติ

ทดสอบจริงซ้ำบน source121 ครบ 72 เกม ผล JSON ตรง source94 ทุกค่า (72/72); ไม่ได้ผสมข้อมูลเก่า ผลคะแนนและชนะทุกตัวจึงเท่ากัน.

Source tree: 1e3ac430a54593c85e171dcd3c556243c7968ec8; ตรวจครบ 72 เกม/24 ชุดจับคู่ seed, ตำแหน่งเริ่ม, อาชีพและผู้ล่าตรงกัน. ทุกเกม 4v1 จนจบ; ผลเสมอไม่ใช่ชนะ. เลือก major โดย policy arena ตามอาชีพ/ระดับ/บริบท และ minor สองช่องตามคำแนะนำเดิม. Major อาจต่างตามระดับที่ทดสอบโดยเจตนา; ไม่ปะปนกับผล fixed perk.

| คู่ระดับ | แมพ | ฝั่ง | ชนะ | เสมอ | แพ้ | ควบคุมระดับล่าง ชนะ | เกณฑ์ |
|---|---|---|---:|---:|---:|---:|---|
| normal/easy | all | survivors | 11/12 (91.7%) | 0 | 1 | 12/12 | ผ่าน |
| normal/easy | all | hunter | 4/12 (33.3%) | 2 | 6 | 0/12 | ยังไม่ผ่าน |
| normal/easy | dorm | survivors | 5/6 (83.3%) | 0 | 1 | 6/6 | ผ่าน |
| normal/easy | dorm | hunter | 3/6 (50.0%) | 2 | 1 | 0/6 | ยังไม่ผ่าน |
| normal/easy | hospital | survivors | 6/6 (100.0%) | 0 | 0 | 6/6 | ผ่าน |
| normal/easy | hospital | hunter | 1/6 (16.7%) | 0 | 5 | 0/6 | ยังไม่ผ่าน |
| hard/normal | all | survivors | 9/12 (75.0%) | 1 | 2 | 8/12 | ผ่าน |
| hard/normal | all | hunter | 4/12 (33.3%) | 4 | 4 | 2/12 | ยังไม่ผ่าน |
| hard/normal | dorm | survivors | 5/6 (83.3%) | 1 | 0 | 4/6 | ผ่าน |
| hard/normal | dorm | hunter | 4/6 (66.7%) | 1 | 1 | 2/6 | ผ่าน |
| hard/normal | hospital | survivors | 4/6 (66.7%) | 0 | 2 | 4/6 | ผ่าน |
| hard/normal | hospital | hunter | 0/6 (0.0%) | 3 | 3 | 0/6 | ยังไม่ผ่าน |

## normal/easy คะแนนรายอาชีพ แยกแมพ
| แมพ | ฝั่ง | อาชีพ | จำนวน | คะแนนทดสอบ | ควบคุม | เปลี่ยนแปลง |
|---|---|---|---:|---:|---:|---:|
| all | survivors | blind | 4 | 12450.0 | 8611.0 | +44.6% |
| all | survivors | electrician | 4 | 11295.0 | 12678.0 | -10.9% |
| all | survivors | engineer | 4 | 11926.0 | 11604.0 | +2.8% |
| all | survivors | guard | 4 | 12612.0 | 11562.0 | +9.1% |
| all | survivors | journalist | 4 | 10527.0 | 13205.0 | -20.3% |
| all | survivors | kairos | 4 | 8884.0 | 10734.0 | -17.2% |
| all | survivors | magician | 4 | 12496.0 | 12185.0 | +2.6% |
| all | survivors | medic | 4 | 11631.0 | 11010.0 | +5.6% |
| all | survivors | novice | 4 | 12590.0 | 11988.0 | +5.0% |
| all | survivors | psychologist | 4 | 14832.0 | 12979.0 | +14.3% |
| all | survivors | roman | 4 | 12041.0 | 11589.0 | +3.9% |
| all | survivors | runner | 4 | 11038.0 | 13284.0 | -16.9% |
| all | hunter | blackout | 2 | 9830.0 | 2324.0 | +323.0% |
| all | hunter | cursedDoll | 2 | 4250.0 | 1761.0 | +141.3% |
| all | hunter | doll | 2 | 4566.0 | 1137.0 | +301.6% |
| all | hunter | osman | 2 | 5459.0 | 3011.0 | +81.3% |
| all | hunter | shadow | 2 | 1929.0 | 1059.0 | +82.2% |
| all | hunter | warden | 2 | 5034.0 | 1807.0 | +178.6% |
| dorm | survivors | blind | 2 | 6688.0 | 4887.0 | +36.9% |
| dorm | survivors | electrician | 2 | 4772.0 | 5797.0 | -17.7% |
| dorm | survivors | engineer | 2 | 4607.0 | 5190.0 | -11.2% |
| dorm | survivors | guard | 2 | 6149.0 | 5760.0 | +6.8% |
| dorm | survivors | journalist | 2 | 4757.0 | 8022.0 | -40.7% |
| dorm | survivors | kairos | 2 | 3718.0 | 5224.0 | -28.8% |
| dorm | survivors | magician | 2 | 5764.0 | 5500.0 | +4.8% |
| dorm | survivors | medic | 2 | 5258.0 | 5530.0 | -4.9% |
| dorm | survivors | novice | 2 | 5290.0 | 4845.0 | +9.2% |
| dorm | survivors | psychologist | 2 | 6772.0 | 5303.0 | +27.7% |
| dorm | survivors | roman | 2 | 5581.0 | 3610.0 | +54.6% |
| dorm | survivors | runner | 2 | 5415.0 | 6528.0 | -17.0% |
| dorm | hunter | blackout | 1 | 4944.0 | 1022.0 | +383.8% |
| dorm | hunter | cursedDoll | 1 | 890.0 | 561.0 | +58.6% |
| dorm | hunter | doll | 1 | 3227.0 | 367.0 | +779.3% |
| dorm | hunter | osman | 1 | 4843.0 | 2283.0 | +112.1% |
| dorm | hunter | shadow | 1 | 1292.0 | 944.0 | +36.9% |
| dorm | hunter | warden | 1 | 3630.0 | 104.0 | +3390.4% |
| hospital | survivors | blind | 2 | 5762.0 | 3724.0 | +54.7% |
| hospital | survivors | electrician | 2 | 6523.0 | 6881.0 | -5.2% |
| hospital | survivors | engineer | 2 | 7319.0 | 6414.0 | +14.1% |
| hospital | survivors | guard | 2 | 6463.0 | 5802.0 | +11.4% |
| hospital | survivors | journalist | 2 | 5770.0 | 5183.0 | +11.3% |
| hospital | survivors | kairos | 2 | 5166.0 | 5510.0 | -6.2% |
| hospital | survivors | magician | 2 | 6732.0 | 6685.0 | +0.7% |
| hospital | survivors | medic | 2 | 6373.0 | 5480.0 | +16.3% |
| hospital | survivors | novice | 2 | 7300.0 | 7143.0 | +2.2% |
| hospital | survivors | psychologist | 2 | 8060.0 | 7676.0 | +5.0% |
| hospital | survivors | roman | 2 | 6460.0 | 7979.0 | -19.0% |
| hospital | survivors | runner | 2 | 5623.0 | 6756.0 | -16.8% |
| hospital | hunter | blackout | 1 | 4886.0 | 1302.0 | +275.3% |
| hospital | hunter | cursedDoll | 1 | 3360.0 | 1200.0 | +180.0% |
| hospital | hunter | doll | 1 | 1339.0 | 770.0 | +73.9% |
| hospital | hunter | osman | 1 | 616.0 | 728.0 | -15.4% |
| hospital | hunter | shadow | 1 | 637.0 | 115.0 | +453.9% |
| hospital | hunter | warden | 1 | 1404.0 | 1703.0 | -17.6% |

## hard/normal คะแนนรายอาชีพ แยกแมพ
| แมพ | ฝั่ง | อาชีพ | จำนวน | คะแนนทดสอบ | ควบคุม | เปลี่ยนแปลง |
|---|---|---|---:|---:|---:|---:|
| all | survivors | blind | 4 | 11437.0 | 11905.0 | -3.9% |
| all | survivors | electrician | 4 | 9090.0 | 9630.0 | -5.6% |
| all | survivors | engineer | 4 | 12600.0 | 12594.0 | +0.0% |
| all | survivors | guard | 4 | 14063.0 | 11915.0 | +18.0% |
| all | survivors | journalist | 4 | 11228.0 | 10294.0 | +9.1% |
| all | survivors | kairos | 4 | 11109.0 | 10064.0 | +10.4% |
| all | survivors | magician | 4 | 10712.0 | 11912.0 | -10.1% |
| all | survivors | medic | 4 | 8885.0 | 12198.0 | -27.2% |
| all | survivors | novice | 4 | 13042.0 | 11445.0 | +14.0% |
| all | survivors | psychologist | 4 | 12465.0 | 12525.0 | -0.5% |
| all | survivors | roman | 4 | 11912.0 | 12978.0 | -8.2% |
| all | survivors | runner | 4 | 11806.0 | 12594.0 | -6.3% |
| all | hunter | blackout | 2 | 6884.0 | 5504.0 | +25.1% |
| all | hunter | cursedDoll | 2 | 8106.0 | 8152.0 | -0.6% |
| all | hunter | doll | 2 | 6988.0 | 2700.0 | +158.8% |
| all | hunter | osman | 2 | 5842.0 | 3291.0 | +77.5% |
| all | hunter | shadow | 2 | 5880.0 | 1167.0 | +403.9% |
| all | hunter | warden | 2 | 7567.0 | 7748.0 | -2.3% |
| dorm | survivors | blind | 2 | 6379.0 | 5605.0 | +13.8% |
| dorm | survivors | electrician | 2 | 4119.0 | 4322.0 | -4.7% |
| dorm | survivors | engineer | 2 | 5779.0 | 5318.0 | +8.7% |
| dorm | survivors | guard | 2 | 6943.0 | 7256.0 | -4.3% |
| dorm | survivors | journalist | 2 | 5393.0 | 4095.0 | +31.7% |
| dorm | survivors | kairos | 2 | 5209.0 | 5396.0 | -3.5% |
| dorm | survivors | magician | 2 | 6307.0 | 5330.0 | +18.3% |
| dorm | survivors | medic | 2 | 2952.0 | 5147.0 | -42.6% |
| dorm | survivors | novice | 2 | 6791.0 | 5366.0 | +26.6% |
| dorm | survivors | psychologist | 2 | 5440.0 | 5778.0 | -5.8% |
| dorm | survivors | roman | 2 | 5522.0 | 5067.0 | +9.0% |
| dorm | survivors | runner | 2 | 5401.0 | 7012.0 | -23.0% |
| dorm | hunter | blackout | 1 | 3113.0 | 1386.0 | +124.6% |
| dorm | hunter | cursedDoll | 1 | 5078.0 | 4537.0 | +11.9% |
| dorm | hunter | doll | 1 | 4571.0 | 702.0 | +551.1% |
| dorm | hunter | osman | 1 | 2253.0 | 1751.0 | +28.7% |
| dorm | hunter | shadow | 1 | 3368.0 | 456.0 | +638.6% |
| dorm | hunter | warden | 1 | 5402.0 | 4941.0 | +9.3% |
| hospital | survivors | blind | 2 | 5058.0 | 6300.0 | -19.7% |
| hospital | survivors | electrician | 2 | 4971.0 | 5308.0 | -6.3% |
| hospital | survivors | engineer | 2 | 6821.0 | 7276.0 | -6.3% |
| hospital | survivors | guard | 2 | 7120.0 | 4659.0 | +52.8% |
| hospital | survivors | journalist | 2 | 5835.0 | 6199.0 | -5.9% |
| hospital | survivors | kairos | 2 | 5900.0 | 4668.0 | +26.4% |
| hospital | survivors | magician | 2 | 4405.0 | 6582.0 | -33.1% |
| hospital | survivors | medic | 2 | 5933.0 | 7051.0 | -15.9% |
| hospital | survivors | novice | 2 | 6251.0 | 6079.0 | +2.8% |
| hospital | survivors | psychologist | 2 | 7025.0 | 6747.0 | +4.1% |
| hospital | survivors | roman | 2 | 6390.0 | 7911.0 | -19.2% |
| hospital | survivors | runner | 2 | 6405.0 | 5582.0 | +14.7% |
| hospital | hunter | blackout | 1 | 3771.0 | 4118.0 | -8.4% |
| hospital | hunter | cursedDoll | 1 | 3028.0 | 3615.0 | -16.2% |
| hospital | hunter | doll | 1 | 2417.0 | 1998.0 | +21.0% |
| hospital | hunter | osman | 1 | 3589.0 | 1540.0 | +133.1% |
| hospital | hunter | shadow | 1 | 2512.0 | 711.0 | +253.3% |
| hospital | hunter | warden | 1 | 2165.0 | 2807.0 | -22.9% |

## ผลทุกเกม
| คู่ระดับ | seed | แมพ | ชุด | ฝั่งทดสอบ | ผู้รอดชีวิต | ผู้ล่า | ผล | หนีได้ | งาน | เวลาจบ (วิ) |
|---|---:|---|---:|---|---|---|---|---:|---:|---:|
| normal/easy | 31001 | dorm | 0 | survivors | runner, medic, blind, guard | warden | survivors | 4/4 | 14 | 459.125 |
| normal/easy | 31001 | dorm | 0 | hunter | runner, medic, blind, guard | warden | draw | 2/4 | 14 | 598.675 |
| normal/easy | 31001 | dorm | 0 | control | runner, medic, blind, guard | warden | survivors | 4/4 | 14 | 411.4 |
| normal/easy | 31002 | dorm | 1 | survivors | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 14 | 335.8 |
| normal/easy | 31002 | dorm | 1 | hunter | novice, electrician, journalist, psychologist | doll | draw | 2/4 | 14 | 546.575 |
| normal/easy | 31002 | dorm | 1 | control | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 14 | 374.7 |
| normal/easy | 31003 | dorm | 2 | survivors | engineer, magician, roman, kairos | cursedDoll | hunter | 0/4 | 13 | 459.175 |
| normal/easy | 31003 | dorm | 2 | hunter | engineer, magician, roman, kairos | cursedDoll | hunter | 0/4 | 12 | 933.025 |
| normal/easy | 31003 | dorm | 2 | control | engineer, magician, roman, kairos | cursedDoll | survivors | 4/4 | 14 | 366.55 |
| normal/easy | 31004 | dorm | 3 | survivors | magician, blind, electrician, medic | blackout | survivors | 4/4 | 14 | 318.1 |
| normal/easy | 31004 | dorm | 3 | hunter | magician, blind, electrician, medic | blackout | hunter | 1/4 | 14 | 496.875 |
| normal/easy | 31004 | dorm | 3 | control | magician, blind, electrician, medic | blackout | survivors | 4/4 | 14 | 479.575 |
| normal/easy | 31005 | dorm | 4 | survivors | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 14 | 451.7 |
| normal/easy | 31005 | dorm | 4 | hunter | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 14 | 420 |
| normal/easy | 31005 | dorm | 4 | control | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 14 | 478.85 |
| normal/easy | 31006 | dorm | 5 | survivors | journalist, roman, runner, novice | osman | survivors | 4/4 | 14 | 478.85 |
| normal/easy | 31006 | dorm | 5 | hunter | journalist, roman, runner, novice | osman | hunter | 0/4 | 12 | 474.15 |
| normal/easy | 31006 | dorm | 5 | control | journalist, roman, runner, novice | osman | survivors | 4/4 | 14 | 571.925 |
| normal/easy | 31011 | hospital | 0 | survivors | runner, medic, blind, guard | warden | survivors | 4/4 | 15 | 641.35 |
| normal/easy | 31011 | hospital | 0 | hunter | runner, medic, blind, guard | warden | survivors | 4/4 | 15 | 778.125 |
| normal/easy | 31011 | hospital | 0 | control | runner, medic, blind, guard | warden | survivors | 3/4 | 15 | 517.65 |
| normal/easy | 31012 | hospital | 1 | survivors | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 15 | 443.175 |
| normal/easy | 31012 | hospital | 1 | hunter | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 15 | 522.325 |
| normal/easy | 31012 | hospital | 1 | control | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 15 | 504.4 |
| normal/easy | 31013 | hospital | 2 | survivors | engineer, magician, roman, kairos | cursedDoll | survivors | 4/4 | 15 | 504.725 |
| normal/easy | 31013 | hospital | 2 | hunter | engineer, magician, roman, kairos | cursedDoll | survivors | 3/4 | 15 | 512.05 |
| normal/easy | 31013 | hospital | 2 | control | engineer, magician, roman, kairos | cursedDoll | survivors | 4/4 | 15 | 467.775 |
| normal/easy | 31014 | hospital | 3 | survivors | magician, blind, electrician, medic | blackout | survivors | 4/4 | 15 | 500.375 |
| normal/easy | 31014 | hospital | 3 | hunter | magician, blind, electrician, medic | blackout | hunter | 1/4 | 15 | 709.325 |
| normal/easy | 31014 | hospital | 3 | control | magician, blind, electrician, medic | blackout | survivors | 4/4 | 15 | 547.475 |
| normal/easy | 31015 | hospital | 4 | survivors | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 15 | 530.25 |
| normal/easy | 31015 | hospital | 4 | hunter | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 15 | 484.225 |
| normal/easy | 31015 | hospital | 4 | control | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 15 | 456.075 |
| normal/easy | 31016 | hospital | 5 | survivors | journalist, roman, runner, novice | osman | survivors | 4/4 | 15 | 604.525 |
| normal/easy | 31016 | hospital | 5 | hunter | journalist, roman, runner, novice | osman | survivors | 4/4 | 15 | 511.725 |
| normal/easy | 31016 | hospital | 5 | control | journalist, roman, runner, novice | osman | survivors | 4/4 | 15 | 631.325 |
| hard/normal | 31001 | dorm | 0 | survivors | runner, medic, blind, guard | warden | draw | 2/4 | 14 | 616.8 |
| hard/normal | 31001 | dorm | 0 | hunter | runner, medic, blind, guard | warden | hunter | 0/4 | 13 | 466.15 |
| hard/normal | 31001 | dorm | 0 | control | runner, medic, blind, guard | warden | hunter | 1/4 | 14 | 489.475 |
| hard/normal | 31002 | dorm | 1 | survivors | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 14 | 294.35 |
| hard/normal | 31002 | dorm | 1 | hunter | novice, electrician, journalist, psychologist | doll | hunter | 0/4 | 13 | 462.525 |
| hard/normal | 31002 | dorm | 1 | control | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 14 | 319.7 |
| hard/normal | 31003 | dorm | 2 | survivors | engineer, magician, roman, kairos | cursedDoll | survivors | 3/4 | 14 | 482.725 |
| hard/normal | 31003 | dorm | 2 | hunter | engineer, magician, roman, kairos | cursedDoll | hunter | 0/4 | 13 | 453.05 |
| hard/normal | 31003 | dorm | 2 | control | engineer, magician, roman, kairos | cursedDoll | hunter | 1/4 | 14 | 545.775 |
| hard/normal | 31004 | dorm | 3 | survivors | magician, blind, electrician, medic | blackout | survivors | 4/4 | 14 | 403.075 |
| hard/normal | 31004 | dorm | 3 | hunter | magician, blind, electrician, medic | blackout | draw | 2/4 | 14 | 461.5 |
| hard/normal | 31004 | dorm | 3 | control | magician, blind, electrician, medic | blackout | survivors | 4/4 | 14 | 340.725 |
| hard/normal | 31005 | dorm | 4 | survivors | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 14 | 466.5 |
| hard/normal | 31005 | dorm | 4 | hunter | guard, psychologist, kairos, engineer | shadow | hunter | 1/4 | 14 | 933.025 |
| hard/normal | 31005 | dorm | 4 | control | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 14 | 386.85 |
| hard/normal | 31006 | dorm | 5 | survivors | journalist, roman, runner, novice | osman | survivors | 4/4 | 14 | 307.95 |
| hard/normal | 31006 | dorm | 5 | hunter | journalist, roman, runner, novice | osman | survivors | 4/4 | 14 | 486.875 |
| hard/normal | 31006 | dorm | 5 | control | journalist, roman, runner, novice | osman | survivors | 4/4 | 14 | 488.425 |
| hard/normal | 31011 | hospital | 0 | survivors | runner, medic, blind, guard | warden | survivors | 3/4 | 15 | 598.575 |
| hard/normal | 31011 | hospital | 0 | hunter | runner, medic, blind, guard | warden | survivors | 4/4 | 15 | 465.75 |
| hard/normal | 31011 | hospital | 0 | control | runner, medic, blind, guard | warden | survivors | 3/4 | 15 | 498.75 |
| hard/normal | 31012 | hospital | 1 | survivors | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 15 | 414.8 |
| hard/normal | 31012 | hospital | 1 | hunter | novice, electrician, journalist, psychologist | doll | survivors | 4/4 | 15 | 558 |
| hard/normal | 31012 | hospital | 1 | control | novice, electrician, journalist, psychologist | doll | survivors | 3/4 | 15 | 511.525 |
| hard/normal | 31013 | hospital | 2 | survivors | engineer, magician, roman, kairos | cursedDoll | hunter | 1/4 | 15 | 534.05 |
| hard/normal | 31013 | hospital | 2 | hunter | engineer, magician, roman, kairos | cursedDoll | draw | 2/4 | 15 | 506.1 |
| hard/normal | 31013 | hospital | 2 | control | engineer, magician, roman, kairos | cursedDoll | draw | 2/4 | 15 | 617.075 |
| hard/normal | 31014 | hospital | 3 | survivors | magician, blind, electrician, medic | blackout | hunter | 1/4 | 15 | 615.275 |
| hard/normal | 31014 | hospital | 3 | hunter | magician, blind, electrician, medic | blackout | draw | 2/4 | 15 | 442.75 |
| hard/normal | 31014 | hospital | 3 | control | magician, blind, electrician, medic | blackout | draw | 2/4 | 15 | 659.35 |
| hard/normal | 31015 | hospital | 4 | survivors | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 15 | 530.075 |
| hard/normal | 31015 | hospital | 4 | hunter | guard, psychologist, kairos, engineer | shadow | survivors | 3/4 | 15 | 511.3 |
| hard/normal | 31015 | hospital | 4 | control | guard, psychologist, kairos, engineer | shadow | survivors | 4/4 | 15 | 532.525 |
| hard/normal | 31016 | hospital | 5 | survivors | journalist, roman, runner, novice | osman | survivors | 4/4 | 15 | 469.5 |
| hard/normal | 31016 | hospital | 5 | hunter | journalist, roman, runner, novice | osman | draw | 2/4 | 15 | 653.5 |
| hard/normal | 31016 | hospital | 5 | control | journalist, roman, runner, novice | osman | survivors | 3/4 | 15 | 550.65 |

## เปิร์กจริงทุกเกม
| คู่ระดับ | แมพ/ชุด | ฝั่งทดสอบ | major และ minor คน (ลำดับ slot) | major และ minor ผี |
|---|---|---|---|---|
| normal/easy | dorm/0 | survivors | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| normal/easy | dorm/0 | hunter | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| normal/easy | dorm/0 | control | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| normal/easy | dorm/1 | survivors | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| normal/easy | dorm/1 | hunter | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| normal/easy | dorm/1 | control | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| normal/easy | dorm/2 | survivors | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| normal/easy | dorm/2 | hunter | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| normal/easy | dorm/2 | control | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| normal/easy | dorm/3 | survivors | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| normal/easy | dorm/3 | hunter | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| normal/easy | dorm/3 | control | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| normal/easy | dorm/4 | survivors | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| normal/easy | dorm/4 | hunter | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| normal/easy | dorm/4 | control | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| normal/easy | dorm/5 | survivors | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| normal/easy | dorm/5 | hunter | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| normal/easy | dorm/5 | control | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| normal/easy | hospital/0 | survivors | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| normal/easy | hospital/0 | hunter | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| normal/easy | hospital/0 | control | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| normal/easy | hospital/1 | survivors | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| normal/easy | hospital/1 | hunter | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| normal/easy | hospital/1 | control | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| normal/easy | hospital/2 | survivors | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| normal/easy | hospital/2 | hunter | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| normal/easy | hospital/2 | control | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| normal/easy | hospital/3 | survivors | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| normal/easy | hospital/3 | hunter | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | fear+alertEar/resilient |
| normal/easy | hospital/3 | control | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| normal/easy | hospital/4 | survivors | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| normal/easy | hospital/4 | hunter | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| normal/easy | hospital/4 | control | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| normal/easy | hospital/5 | survivors | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| normal/easy | hospital/5 | hunter | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| normal/easy | hospital/5 | control | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| hard/normal | dorm/0 | survivors | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| hard/normal | dorm/0 | hunter | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| hard/normal | dorm/0 | control | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| hard/normal | dorm/1 | survivors | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| hard/normal | dorm/1 | hunter | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| hard/normal | dorm/1 | control | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| hard/normal | dorm/2 | survivors | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| hard/normal | dorm/2 | hunter | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| hard/normal | dorm/2 | control | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| hard/normal | dorm/3 | survivors | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| hard/normal | dorm/3 | hunter | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| hard/normal | dorm/3 | control | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | silent+alertEar/resilient |
| hard/normal | dorm/4 | survivors | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| hard/normal | dorm/4 | hunter | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| hard/normal | dorm/4 | control | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| hard/normal | dorm/5 | survivors | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| hard/normal | dorm/5 | hunter | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| hard/normal | dorm/5 | control | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| hard/normal | hospital/0 | survivors | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| hard/normal | hospital/0 | hunter | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | hearing+alertEar/hunterVault |
| hard/normal | hospital/0 | control | adrenaline+quickVault/softStep; solidarity+steadyHands/softStep; keen+sharpEar/softStep; mastery+spareCharge/softStep | bloodlust+alertEar/hunterVault |
| hard/normal | hospital/1 | survivors | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| hard/normal | hospital/1 | hunter | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| hard/normal | hospital/1 | control | mastery+softStep/steadyHands; quiet+softStep/steadyHands; mastery+softStep/steadyHands; solidarity+steadyHands/softStep | hopeExtinguished+swiftBreak/windowSeal |
| hard/normal | hospital/2 | survivors | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| hard/normal | hospital/2 | hunter | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| hard/normal | hospital/2 | control | quiet+softStep/steadyHands; mastery+softStep/steadyHands; mastery+softStep/steadyHands; mastery+quickVault/softStep | hearing+alertEar/resilient |
| hard/normal | hospital/3 | survivors | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | fear+alertEar/resilient |
| hard/normal | hospital/3 | hunter | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | fear+alertEar/resilient |
| hard/normal | hospital/3 | control | mastery+softStep/steadyHands; keen+sharpEar/softStep; quiet+softStep/steadyHands; solidarity+steadyHands/softStep | fear+alertEar/resilient |
| hard/normal | hospital/4 | survivors | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| hard/normal | hospital/4 | hunter | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| hard/normal | hospital/4 | control | mastery+spareCharge/softStep; solidarity+steadyHands/softStep; mastery+quickVault/softStep; quiet+softStep/steadyHands | restless+alertEar/resilient |
| hard/normal | hospital/5 | survivors | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| hard/normal | hospital/5 | hunter | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |
| hard/normal | hospital/5 | control | mastery+softStep/steadyHands; mastery+softStep/steadyHands; adrenaline+quickVault/softStep; mastery+softStep/steadyHands | hearing+alertEar/resilient |

ผลนี้เป็น host simulation จนจบ ไม่ใช่ผลมือถือจริง ไม่ใช้แทนด่านสั้นหรือเกณฑ์สกิล รายละเอียดความสามารถและคะแนนดิบรวมอยู่ใน ZIP.
ข้อมูลดิบ [iteration-121-lower-auto-loadout-data.zip](iteration-121-lower-auto-loadout-data.zip) SHA-256 f72d503ec2057730d3d7a7637311e81263970fddefd6f6ebfc27d693fb92c46a.
