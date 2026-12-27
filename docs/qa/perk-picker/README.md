# Perk picker QA
Implementation cdeaed76: all existing perk contexts use one fixed left preview and right image-only square icon grid, preserving eligibility and explicit confirmation. Disabled perks can be read but not applied; their warning precedes the canonical detail (cooldown suffix intact).

- Focused Node tests: 16/16 passed (picker controller, practice and skill UI). The current career/ghost counts are reflected dynamically in selector assertions.
- Chromium component fixture: PASS at 568×320, 760×428 and 768×1024 (rotated logical landscape). production markup, style, controller, authorized perk definition/eligibility calls; no WebGL. Human, ghost and 13-choice practice-opponent modes, touch selection, keyboard, valid confirmation, disabled preview, fixed geometry, no overflow.
- The full entrypoint reached ENTRY_READY but lobby fixture generation was slow; stopped to prioritize component tests. No claim of a full match, actual physical device or cross-network test.

Final integration v0.11.89 on exact main 851f350: 68/68 picker, skill, lobby, ghost perk, practice and new character regression; 17/17 survivor-perk and trace UI tests; 2/2 selected perk parity and classic installation tests. Updated stale roster assertions to include the psychologist and cursed doll. The old extensive breaker simulation was not restarted (UI-only change). Production build and Cloudflare Worker dry-run passed. No gameplay, network, or eligibility changes.
