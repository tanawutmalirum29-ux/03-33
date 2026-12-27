# 0.11.98 — Local setup, hunter seats and Shadow Crawler

Base: `62080ed9911ac05bf8b300203f3673ffa675142c` (includes PR #130 animation). Preserve the existing practice admin panel, as requested by the owner.

## QA

- Integrated automated regression: **118/118** (practice, lobby, seat consent, both maps, ghost perks and shadow collision/visual tests). Build and Cloudflare Worker dry-run pass.
- The actual built game entry point was opened in Chromium: 568×320, 1024×768, 1280×720 and 390×844 (rotated game). Solo and both practice roles: all visible buttons inside the viewport and hit-testable; no panel or section overflow. Practice map choice does not overwrite solo map; leaving and reopening retains the training map and role.
- Actual UI launch and reset: dorm/human and hospital/ghost. Correct game HUD, existing sandbox toggle opens, reset preserves selected map and role. Solo setup screenshot: [568×320](solo-568x320.webp).
- On the old seat implementation, two direct regression cases failed: moving between ghost cards changed selected character and perk. Fixed cases and related standalone room/lobby checks pass 78/78. Actual Chromium multiplayer seat run was stopped without a completed sample; no WAN or physical device result claimed.
- [Room 206 shadow landing detail](../shadow-short-landing/README.md): exact collision distances 1.05/1.08m reproduced in host geometry; valid short landings keep shadow, invalid outside-shadow landings reform, 0.30m usable strip and 1.8m maximum rush.
- No full-round balance simulation or physical Android/iOS/WAN device test in this release.
