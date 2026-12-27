# Osman — v1.0.8 QA

Base: v1.0.7, 30a5b1f0d5be2515f7be2e6518e5db5091fecbe3.

The owner corrected the original replay proposal: **a still photograph at the instant the 1.5-second shutter channel completes**. Each genuine survivor has at most one frozen pose/copy. A later change in their real position, animation, or health does not change the photograph. No ten-second retrospective or forward recording; no AI-controlled replay, ring buffers, video files, or continuous path history.

## Implementation
- Original articulated photographer (coat, hat, hand-held plate, photo stance, attack and wipe), antique tripod and directional 3D beam.
- Authored, clearance-checked camera positions: classic 4, Dorm V2 9, hospital 12. The host checks rear control range, collision and real movement across the front plane. One world, 60s from shutter, 90s global cooldown from collapse.
- Separate dynamic map snapshot, a single frozen capture record per survivor, real health/item objects remain authoritative. Two echo hits down the still image; no real damage until expiry. The live survivor can enter and revive their own downed image by holding H or touch for 3 seconds, interrupted by movement/hits. At expiry, an image still down costs one real heart (never eliminates the survivor). Osman can press the skill button inside to return to the same legal position in the real world while the photo world remains open.
- The game registers Osman in the normal role picker, solo/practice/online choices and content-addressed portrait assets. A room supports at most one Osman.
- Recipient-specific snapshots, no shared common frame, public-map block or remote bot delegation during Osman rounds. Rendering separates desaturated surfaces from color real actors; no full-screen CSS grayscale. The visual QA fixture is not real device evidence.

## Test commands
```sh
node --test test/osman-world.test.js test/osman-host.test.js test/osman-cameras.test.js test/osman-model.test.js
npm run build
# Local WebGL software test, optional external Playwright/Chromium binary:
node scripts/check-osman-visual.mjs /tmp/osman-render
node scripts/check-osman-ui.mjs /tmp/osman-ui
node scripts/check-scored-results.mjs
npm test
```

## Combined verification

The practice picker, hospital warp to the camera, timed shutter, photo scene, revived image and return were exercised in software Chromium. The [round tests](../individual-round-score/README.md) also cover selecting Osman in the second online round, receiving a portal without private echoes on an outside client and clearing the previous result. A hit to an image alone awards no hearts. When deferred harm affects a real survivor, the hunter earns one heart credit per real injury and one skill credit per effective world. The tests cover local WebRTC, simulated mobile viewports and selected host interactions. Physical iPad performance, live WAN conditions and a full PvP balance study remain unmeasured.
