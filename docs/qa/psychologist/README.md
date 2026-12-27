# Psychologist / นักจิตวิทยา — gameplay QA

Base f59ace1 (0.11.84), isolated gameplay commit; distinct model/portrait delivered separately.

* Passive: loss of sanity is 25% lower, including continuous and witnessed-hit losses; safe recovery rate unchanged.
* Active บำบัด: restores 50 percentage points of actual authoritative fear level (clamps to 100) to self and all living teammates within 12m on the same floor at cast. Radius is not blocked by room walls, no cross-floor or future entrant buff. Actual fear record, darkness exposure, safe dwell and witness state are preserved. Affected participants receive their own 4.5s timer, overlapping treatment refreshes rather than stacks silence duration. Normal 45s base cooldown, no charges, standard cooldown perk compatibility.
* All affected actor-generated simulation sounds, footsteps/run, actions, exit opening station work, cane, device alarms, heartbeat, fear breaths, and Listen radar activity are suppressed to both controlled/AI hunters. Source attribution is checked even for supplied sound levels or static station points; existing source-specific non-voice sound records and hearing/search leads are removed. Listen impact provenance remains in host-only WeakMaps. Unaffected actors and explicitly transmitted voice remain audible. Visual quest success/failure markers, normal physical LOS, own sound feedback and real proximity chest glow are preserved. Direct door/switch/quest failure playback respects event provenance. Exit opening audio already uses only host hearing on hunter clients; own elevator sounds and unattributed environmental audio are unchanged.
* Team snapshots expose the bounded treatment remaining to human participants/teammates, not hunter actor projections, and include no hidden radial positions. Real bot input selects the skill for low sanity.

Verification: 58/58 passed across psychologist, hearing, listen-perk, quest-failure, fear-rebalance, sanity-heartbeat and dorm audio event suites; final psychologist suite 8/8 passed including actual autonomous bot activation, both maps' real host cast, actual private level restoration, walls/radius/floor restriction, both hunter recipients/codec, explicit voice, no stale gameplay/radar cues, direct local playback, 4.475s still silent and 4.500s expires, 45s actual cooldown and repeat, passive witness and continuous losses, unaffected safe recovery. No physical device or external network testing claimed.

## Integrated release v0.11.86

- Original articulated Three.js model, four actual WebGL render angles above; 21 draw calls, 23,632 triangles, original geometry, no embedded reference screenshot.
- Integrated on top of main 29f0746 (0.11.85). 120/120 tests passed, including practice sandbox, real psychologist, hearing/listen, sanity and heartbeat, model and doorway regression.
- Real Chromium role picker, 8 survivor choices, 568×320 / 760×428 / rotated 768×1024. All eight portraits loaded. Same tile, hero, detail and confirmation geometry within .25px on role switch; psychologist detail without scroll, bot action still visible, solo/practice/lobby selection and keyboard passed with no page errors. See three picker screenshots in this folder.
- Production build and Worker dry-run passed. Hospital 10-player economy shaped local RTC stress PASS, 610.935 Kbps payload (16 simulated seconds), 756 frames; not physical WAN/mobile.

### Final v0.11.87 following concurrent first-aid merge

Main advanced to 19bc402 (first-aid PR #112, version 0.11.86). Rebased without discarding first aid: kept medicine model/pose, independent UI and authoritative 3s failed-treatment marker while honoring therapy's audio-only suppression. Final combined 151/151 targeted tests passed (including first-aid, first-aid visuals, skill UI and quest notice tests). Production Build and Worker dry-run passed again. Identical local shaped 10-member network PASS, 607.39 Kbps payload, 738 validated frames. Picker screenshots above came from pre-rebase candidate; its layout was retained in final source.
