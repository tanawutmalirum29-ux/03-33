# 0.11.93 integrated model release

Integrated the exact requested PR #118 (fcd9b6b), #120 (bc09308), #121 (9ed9c1e) while retaining current main 1994f39 (PR #122, v0.11.92 assisted edge walking and stable local shadow). No changes to PR122's host shadow collision/movement. Final version bump resolves concurrent version updates.

- Combined source: 130/130 focused tests in 20 suites: treatment, first-aid, cursed doll, shadow crawler, new shadow visual audit, role and perk UI, title, model/animation, ghost combat/health/powers, practice and codec. Earlier pre-PR122 combined 127/127 also passed but is not counted as final.
- PR118 independent 44/44 focused tests; actual host-step first aid both maps completed 60 active seconds despite cancel/resume and 8 timing challenges, +1 heart, down count 2 stayed unchanged; 1st/3rd person poses did not mutate actor or session state.
- PR120 independent 14/14, 12 real WebGL model frames and 5 production first-person frames on physically portrait 390x844 (logical landscape 840x388): fork visible in idle, strike, wipe and swap. New synchronized 1s swap validated in host tests, shared 10s cooldown unchanged. The attached first-person images are from the exact PR branch.
- PR121 independent 20/20 and 9 real WebGL views. Raised shadow mantle height .874m, depth .774m, grounded base .005m; normal human has full legs and distinct original rig. Attached images are from the exact PR branch, not a live multiplayer session. New visual model does not modify host physical actor coordinates or collision.
- Final production build, Worker dry-run PASS. Short local Hospital 10-client shaped economy RTC stress PASS (16 simulated seconds, 738 frames, payload 607.39 Kbps). No external WAN, native mobile device or full balance simulation claimed.
