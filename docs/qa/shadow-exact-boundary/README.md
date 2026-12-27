# Continuous collision boundary and 2 m manual dash

Base 987743b (0.11.98). New screenshot diagnostics in dorm floor 2 wing B north showed 1.11 and 1.77 m blocked, even though the path end appeared in shadow. Reproduced on real authored collision geometry with the previous 1.8 m max:

| Representative fixture (x, z, F2; heading) | Previous travelled distance | Distance from native inflated collider boundary | Old grid status |
| --- | ---: | ---: | --- |
| 12.95, -14.15; 30π/32 | 1.11 m | 0.00345 m (sofa) | blocked |
| 15.45, -13.15; 53π/32 | 1.77 m | 0.00563 m (wall) | blocked |

Coordinates reproduce the observed readouts, not an assertion that the screenshots transmit exact player position. Both native collision points were clear. The cell's unrelated corners crossed the collider, so its conservative classification rejected the entire cell. Native physics now validates the actual actor centre (including collision clearance), and continuous separation from the real inflated collider edge must be 0–0.30 m inclusive. No render cell can override that rule. Debug raster samples each centre with the same authority, and physical wall apron remains decorative. The checked dash path and collision restrictions remain in force; no teleport/penetration/automatic damage.

Manual dash is now exactly 2.00 m maximum, same .15 s travel and .10 s gap. Automatic entry remains 1.5 m. Range overlay rings are 0.5 / 1 / 1.5 / 2 m. Legal early landing/slide keeps form; a genuine out-of-shadow landing still fails. Two-map edge test asserts native-clear 0.000001 m to 0.299999 m accepted, 0.3001 m rejected, collision interior rejected. Closed hospital door preserves real collision: open route enters the door leaf volume, closed route slides along the inflated face instead. Regression traces cover previous room 206, current wing B north, stairs, held walk and rush, attack, practice starts, and rendered overlay. No physical device/browser/network run claimed.
