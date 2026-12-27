# First aid draft acceptance
Base: main PR #110 (`3a0c70d`). Candidate updated to 0.11.85 after main PR #111 (fear rebalance). Prior results were on the #110-based version; re-running tests on merged source.

## Verified local evidence
- First-aid unit/integration tests exercise finite cache counts 1–10, both current maps and legacy rules, same-ID handoff, cancellation/movement, patient-specific hit reset, two-hunter fixed failure marker, forged-input rejection, disconnection and actual hunter impact on the same simulation tick as potential completion.
- Browser entry-point fixture: Dorm at 760×428 touch emulation and Hospital at 1280×720 desktop, actual skill button, target selection, host input, minigame panel, cancellation, and rendered scene. No page exceptions in the two inspected cases. This is local Chromium, not a WAN/physical device test.
- Art: modeled case, hinged lid, antiseptic and gauze phases; geometry and cancellation tests. Base body mobile geometry budget retained when inactive. Full-quality hand/tool collision across every character and camera angle remains to be verified.

## Merge gates not satisfied
1. Existing architecture is browser-host-authoritative WebRTC: the Worker coordinates room discovery and signaling, not the authoritative movement/combat/inventory simulation. Guest packets are validated by the round authority, but a malicious host can still modify the simulation. This does not fulfill a dedicated server-authoritative requirement; do not describe it as such. Moving that boundary requires a coordinated gameplay/transport change.
2. Full regression run (before the final handoff test) 1065/1070. Five failed cases also appeared on clean main PR #110: broad legacy mission completion, hospital guard/ward stun assertion, retired perk parity, hospital long-name expectation, closet patrol equality. Do not amend unrelated behavior solely to hide failures. The separate constant initialization fix resolved several pre-existing import-order test failures.
3. Real cross-device multiplayer, all roster/varying hunters balance playthroughs and physical-device animation/audio acceptance are not yet verified. No production deployment is claimed.

Do not merge this draft before completing the unmet gates.
