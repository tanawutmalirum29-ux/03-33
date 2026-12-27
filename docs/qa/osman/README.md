# Osman — development checkpoint (not a playable release)

Base: v1.0.7, 30a5b1f0d5be2515f7be2e6518e5db5091fecbe3.

The owner corrected the original replay proposal: **a still photograph at the instant the 1.5-second shutter channel completes**. Each genuine survivor has at most one frozen pose/copy. A later change in their real position, animation, or health does not change the photograph. No ten-second retrospective or forward recording; no AI-controlled replay, ring buffers, video files, or continuous path history.

## Implementation on this branch
- Original articulated photographer (coat, hat, hand-held plate, photo stance, attack and wipe), antique tripod and directional 3D beam.
- Authored, clearance-checked camera positions: classic 4, Dorm V2 9, hospital 12. The host checks rear control range, collision and real movement across the front plane. One world, 60s from shutter, 90s global cooldown from collapse.
- Separate dynamic map snapshot, a single frozen capture record per survivor, real health/item objects remain authoritative. Two echo hits down the still image; no real damage until expiry. The live survivor can enter and revive their own downed image by holding H or touch for 3 seconds, interrupted by movement/hits. At expiry, an image still down costs one real heart (never eliminates the survivor). Osman can press the skill button inside to return to the same legal position in the real world while the photo world remains open.
- Host preview uses `newGame(...,{ghostType:"osman",osmanPreview:true})` or local URL opt-in `?osmanpreview=1`. **Normal selection stays disabled** while the real browser flow, map interactions, two-hunter networking, AI, and release checks are unfinished.
- Recipient-specific snapshots, no shared common frame, public-map block or remote bot delegation during Osman rounds. Rendering attempts separate desaturated surfaces from color real actors; no full-screen CSS grayscale. The visual QA fixture is not real device evidence.

## Test commands
```sh
node --test test/osman-world.test.js test/osman-host.test.js test/osman-cameras.test.js test/osman-model.test.js
npm run build
# Local WebGL software test, optional external Playwright/Chromium binary:
node scripts/check-osman-visual.mjs /tmp/osman-render
npm test
```

Do not release solely because these focused tests pass. Complete photo-aware interaction/quest/item/skill/voice/spectator/protection UI and both host/guest render paths; verify all maps, two hunters, cleanup and rejoin; check actual frame/network sizes. In particular, avoid enabling the shared frame/public-map relay for a split dimension or accepting any client-supplied location/health/world ID. Test photos from physically current pose, not an old recording. If using local software Chromium, label it software-rendered; no physical iPad or WAN acceptance is implied.
