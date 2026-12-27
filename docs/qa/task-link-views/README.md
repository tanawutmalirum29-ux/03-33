# Task Link full-game browser evidence attempt

**Status: partial; full-map screenshots not verified.** Source tested:
`bbb09f4e99599fa6f40f6daa3e24df3d2ac8110e` (integrated engineer release).
Cloud Chromium, software WebGL, touch viewport 760 × 428, one local offline practice host. No physical mobile or WAN result is implied.

The QA-only bundle imports the production main entrypoint, actual practice API, same host minigame commit path, actual recipient snapshots and production renderer. Only the automatic animation loop is stopped to capture three deliberate still frames. Nonlocal teammate and hunter are placed at real collision/LOS-checked station approaches; no host progress or endpoint UI is fabricated.

Observed in actual browser:
- Bundle built and main entrypoint initialized (`BUNDLE_READY`, `ENTRY_READY`).
- Legal live practice link created: cafeteria audit6 → bathroom audit25, both dorm floor 1.
- Source engineer slot 0 reached one naturally committed phase out of two using the explicit practice advance command.
- Target runner slot 1 already held a genuine balance minigame; assistance recorded one of four phases with independent earned count zero. The genuine active owner remained slot 1.
- `HOST_LINK_OK`, then `DRAW_START engineer`. No page error was emitted, but the first full Dorm scene software render did not return. The run was interrupted after approximately 95 seconds. There is **no** full-map WebGL screenshot or draw-call result from this attempt; teammate/hunter scene frames were not reached.

Separate Node host preflight of the same scenario yielded one link for engineer and teammate; the hunter received only the local destination audit25 with `canDetach: true`. It did not receive the links array. These are simulation/recipient-authority results, not screenshots or online browser evidence.

For verified isolated production FX WebGL screenshots see [task-link-fx](../task-link-fx/README.md), which explicitly renders the production Task Link effect without the full map.

## Repeat on a GPU-capable browser

Install Playwright separately and point the optional environment variables to its browser module and executable. No source code changes needed. The script writes three full-game PNGs and a capture report only after successful rendering and privacy checks:

```bash
SCREENSHOT_DIR=docs/qa/task-link-views \
RENDER_TIMEOUT_MS=90000 \
node scripts/check-task-link-views.mjs
```

Optional: `PLAYWRIGHT_MODULE`, `CHROMIUM_EXECUTABLE`, `CHROMIUM_BINARY_MODULE`. If rendering fails, do not label component images or mockups as gameplay results.
