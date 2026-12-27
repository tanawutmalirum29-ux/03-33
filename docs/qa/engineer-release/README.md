# 1.0.0 — Task Link, shared minigames, character names and title rotation

## Verified
- Final 1.0.0 combined source on main base 1260c056 (PR #136 Trace and PR #137 all-floor hospital layout): 157/157 focused tests passed, zero skips/failures; includes Task Link, minigame registry, title, names, Trace, frame codec, hospital departments, geometry, both ward/OPD floor tests, and shadow. Final production build and Worker dry-run passed. PR #137 independently reviewed 6/6 actual department tests before merge; 1217/1217 is its reported pre-integration suite, not a claimed full 1.0.0 pass.
- Integrated targeted suites: 96/96, after minigame library extraction 92/92, frame/network regression 25/25, final roster/title/codec/core/registry suite 44/44. These are overlapping suites, not an aggregate unique count.
- Seeded parity: 181 staged-board phases in dormitory and 72 hospital device stations; recipe, board, controls and views matched the pre-extraction implementation. See [reusable library](../../minigame-library.md).
- Host link mechanics both maps: independently earned 50/100%, safe whole-step grants, target completion through normal callbacks, live nonce/revision preserved, peer work not credited to engineer, rejection of reserved/locked/exit stations, simultaneous hunters, static shock exactly 5s, 20s block/cooldown, bot logic and training authority.
- Model from actual rig, WebP portrait and role selection; pose, walk, crouch, down, shock and first-person presentation tests. Chromium UI component checks across mobile/desktop sizes and 15 names. Title selection uses actual hunter registry, equal probabilities for future additions; Vesper rig/camera framing tested at three aspect ratios and rendered through Chromium in isolation.
- Four-second matched real host-state + codec fixture, 8 engineers/2 hunters with four links: payload dorm 590.92 Kbps, hospital 594.93 Kbps; modeled wire 653.95/659.63 Kbps. See [network fixture](../task-link-network/README.md).
- [Task support matrix](../../task-link-station-adapter.md), [training UI and actual host manipulation](../task-link-practice/README.md), [character name evidence](../character-names/README.md), [isolated WebGL FX evidence](../task-link-fx/README.md).
- Full npm test was attempted, 284 reported passes and no reported failures before stopping the lengthy pre-existing functional walkthrough; not a full-suite pass. Targeted suites include the actual changed systems. No long full-round balance simulation restarted.

- Final production Build and Cloudflare Worker dry-run passed on the release source.

## Limitations
[Actual browser entry and host link](../task-link-views/README.md) passed; full-map software WebGL first-frame capture timed out, so the isolated production effect screenshots and panel screenshots are **not** three full-map gameplay perspective captures. No physical phone, native external WAN/WebRTC/voice, or full-round benchmark claim. Reproduction scripts are in the repository.
