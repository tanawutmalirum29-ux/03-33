# Short shadow landing and 0.30 m wall strip

Base: `b766d7b` (0.11.97). User reported room 206, forbidden dorm, floor 2, wing A south. Screenshots show blocked path labels 1.05 / 1.80 m and 1.08 / 1.80 m with the end marker over shadow. We reproduced these exact lengths with the actual open room 206 door geometry, at a representative position `(-10.75, 11.45, F2)` and headings `29π/32` and `30π/32`. This is not a claim that the screenshot contains precise player coordinates: it reproduces the same diagnostic using real geometry.

Before: host rejected any collision regardless of final legal shadow; preview likewise skipped landing verification if blocked. After: dash stops at the last clear point, and validates the same landing rule as the preview (existing maximum 0.15 m swept-path settling). A legal short landing retains shadow, 0 cooldown, existing 0.10 s gap, no auto damage. Repeated blocked attempts retain the legal shadow rather than reforming. An invalid endpoint still reforms normally with cooldown. No automatic entry change, no collision bypass, no moving through closed doors. The usable strip constant is exactly 0.30 m, still independent of the 0.23 m actor clearance. Renderer/debug derive width from that constant.

| Fixture | Before | After |
| --- | --- | --- |
| Open room 206, heading 29π/32 | Collision false, 1.08 m, valid final shadow | Stops 1.08 m, shadow retained |
| Open room 206, heading 30π/32 | Collision false, 1.05 m, valid final shadow | Stops 1.05 m, shadow retained |
| Hospital F1 closed fixture near door F1-001-door-0 | Collision rejected | Stops 0.21 m after swept-tail settle, shadow retained |
| Hospital F1 actual invalid landing | Collision rejected | Collision rejected, cannot cross door |
| Full legal dash / walk out | 1.8 m max / normal reform | Same |

Scoped Node test suite: 45/45 passed (shadow-crawler, shadow-visual, shadow-crawler-model, practice); focused rerun including both maps, held-walk and short landings: 9/9. Actual map floor collider audit and stair traces passed. Browser regression script is extended with room 206 case, but the Chromium run was interrupted before results to avoid competing with unrelated browser work. No claim of browser/physical device validation or live deployment.
