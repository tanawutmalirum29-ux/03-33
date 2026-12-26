# Dorm V2 PR #88 — visual review

The files in this directory are captured from **the actual game's `createScene()` WebGL renderer**, not a concept image or generated mockup. `scripts/capture-dorm-v2.mjs` bundles the same source as the game and places a synthetic player at collision-clear inspection points. No shipping renderer changes are made for the capture. Full power and flashlight are on to reveal materials and props, so this is an inspection lighting state rather than typical gameplay.

## Visual pass

- 46/46 rooms rendered on the four authored levels.
- 24/24 bedroom en-suite approaches rendered; door/fixture visibility from an actual entry position.
- 9 overview views: lobby, courtyard, outside parking, both wings on floors 2/3, rooftop tanks and plant.
- All 79 frames captured with zero page/console errors after correcting an initial prop renderer exception.
- Room contact sheets `floor-*-room.webp`; en-suite approaches `floor-{2,3}-bath.webp`; exterior/corridor views `floor-*-overview.webp`; additional detail frames for CCTV, workshop, fire damage, room 312, parking, roof tank/plant and lobby.
- Doorway views validate entry appearance, but the physically parked leaf or wardrobe can occlude interior furnishings. A supplemental pass moved the inspection camera to valid interior positions in **all 24 bedrooms** and two representative en-suites (202 and 312): 26 more frames, no page/console errors. `floor-{2,3}-interior.webp` gives a direct view of themed furnishings, linens, AC, occupant items, windows, fire detail and room 312 evidence. `floor-{2,3}-bath-interior.webp` shows shower piping/tray from within the en-suite. The sink remains partly obscured by the open leaf at that angle; no claim of exhaustive inspection from every viewing angle.
- **Total actual frames: 105** across the primary and supplemental surveys. The supplemental draw/CPU/heap records are in `interior-metrics.json`; both survey JSON files report `complete: true`.
- Visual inspection identified initially plain CCTV screens; they now show four distinct low-detail corridor feeds with bezel/indicator details. The screenshots use the revised screens.
- The underlying style remains procedural low-poly geometry, not photorealistic artwork.

## Draws and memory (fixture only)

The log `metrics.json` records actual calls to WebGL draw functions, submitted triangles, frame dimensions, camera positions, and CPU submission time for every frame. Chromium 158 ran headless with SwiftShader at **384×216**, not on a physical device.

| Metric | Observed |
|---|---:|
| Frame count | 79 |
| Draw calls | 27–112 |
| Submitted triangles | 66,308–202,240 |
| Warm CPU submission median | 6.2 ms |
| Warm CPU submission p95 | 90.9 ms |
| First/cold submission | 3,118 ms |
| Browser JS heap estimate | 29.4 MB |

CPU submission timing omits complete GPU rendering/readback; it is **not sustained FPS**. Browser JS heap is **not total application RAM or phone RAM**. Actual target-device 720p FPS/RAM, sustained thermal performance, GPU memory, and native WebRTC remain unverified.

Static boxes use `InstancedMesh` batches per floor/material, while curved props, pipework and signs use merged geometry and a shared sign atlas. New fabric, ceramic, soot, enamel and rubber swatches each reuse one tiny 128×128 procedural canvas texture across the dorm; no per-object textures, new light source or separate scene per room. Classic map materials and behavior are unchanged.

Reproduce after `npm ci` and providing Node Playwright and a functioning Chromium executable:
```sh
CHROME=/path/to/chromium node scripts/capture-dorm-v2.mjs docs/qa/dorm-v2-pr88
DORM_INTERIORS=1 CHROME=/path/to/chromium node scripts/capture-dorm-v2.mjs docs/qa/dorm-v2-pr88
```

This is a visual fixture, not a no-teleport gameplay simulation. The separate collision/walking and game balance tests are required for those claims.
