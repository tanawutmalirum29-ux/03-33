# Cursed Doll controls QA
Core implementation: 7369a8f; custom role/control follow-up: f94b866.
- 64/64 focused Node tests passed, including real host for both live maps, two ghosts, hit unlock, 20-second round elapsed, 10-second shared swap cooldown, replay rejection, cross-floor placement/swap, owner-only proximity and recipient baseline codec round-trip, heartbeat/fear exclusion, and core combat/practice/room/hearing regressions.
- Real Chromium component integration: production HTML, CSS and pointer/keyboard handlers; actual game host state. 568×320 dorm and 760×428 hospital. Rectangles invariant before/after unlock, no overlap at center hit tests, actual touch placement and keyboard placement after real melee hit. Attack/perk controls preserved. PNGs show control fixture, not full 3D game art.
- Full-game entrypoint attempt initially timed out, then entered a non-interactive intro (fixture lacked skip). Updated actual entrypoint fixture skips cinematic; final merged full-game/3D validation is separate. No physical mobile or cross-network RTC test is claimed.
- Additional earlier hospital-authority-edges legacy assertion uses guard stun 2.0 s while this base's unchanged GUARD_DASH.stun is 2.2 s; not attributed to cursed doll changes.

## Integrated v0.11.88 on main 3d330c8

- Combined original cursed-doll model and stationary props with actual host-authoritative action and autonomous AI, preserving first aid, psychologist and practice. Normal attack 2.1m / 130°, four hunter hearts and standard recovery. Original model WebGL six views in ../cursed-doll/; static props use two draw calls for two dolls in the test.
- Final 106/106 targeted tests passed including map/owner/codec, real bot activation, grace/injury unlock, shared cooldown, cross-floor swap, no artificial heartbeat, host rejects replay/invalid action, models, title and skill UI, psychologist/first-aid and practice regression.
- Actual full entrypoint Chromium touch and keyboard both maps 568×320 and 760×428. All four attack/perk/doll controls hit-tested within viewport, rectangles invariant through unlock and placement. The deterministic fixture skipped intro and freezes continuous rendering after starting, not a physical phone or real match. See final-ui.log.
- Production build and Worker dry-run passed. Ordinary 10-client shaped local RTC stress passes 607.39 Kbps average and 738 frames; separate cursed doll recipient codec tests verify roundtrip and privacy. No physical WAN/ICE/mobile test.

Owner's final instruction: every ability and perk with its own cooldown ends its description with the actual cooldown, no usage-count suffix. Role cooldown text is derived from the same live default metadata. Focused 43/43 regression passed after the text change.
