# Shadow Crawler / เงาเลื้อย — QA

Candidate 0.11.90 is based on main after the possessed-doll and perk-picker work.
- Host owns all movement, collision, shadow state, cooldown and normal attack. Guest sends ordinary facing and the dash/cancel intent. No new signaling protocol or Cloudflare writes.
- Shadow cell size 0.10 m; the cell's centre and corners must be walkable and lie in the collider-derived 0.35 m band. Physics additionally validates native clearance. Dynamic source revisions include doors, gates, carts, hospital push devices and lifts.
- Audit enumerates authored collision geometry independently of cached cells. A blocked or clipped strip is yellow, a missing strip red, a valid strip green. Some fully obstructed objects have no legal strip.
- Practice-only panel: actual zone, audit, collision, predicted/last dash and valid landing points; select collider; all-floor scan/copy; cooldown/actor/path reset. Debug path does not cross multiplayer snapshots.
- Bot beam search selects legal landings with bounded corner lookahead and falls back to normal mode if no worthwhile route exists.

## Local reproducible checks
```sh
npm run build
npm test
node scripts/check-dorm-v2-network.mjs --shadow
node scripts/check-hospital-network.mjs --shadow --ten --economy
node --test test/shadow-crawler.test.js test/shadow-crawler-model.test.js
```

Both 10-instance network tests passed (ordered RTC transport surrogate, local Miniflare signaling, signaling sockets closed during play): 1.5 m successful guest dash, no automatic damage, cancellation starts cooldown, debug paths not transmitted, zero additional signaling requests and sends. This is not a WAN, physical phone, or deployed production test.
Headless Chromium practice UI exercised on dorm 760x428 and hospital 1280x720; held dash, cancellation, debug zone/path toggles and cooldown reset passed with no page error.
Collision audits across all eight floors sampled the real geometry. At the initial seeded fixture, 2,497 colliders were examined; no missing edge was found, and wholly obstructed objects were reported separately. A deliberately damaged spatial index demonstrates that red missing markers are actually detectable.

## 0.11.92 follow-up: wider strip and stable local shadows

- Actual collision-derived band increased from 0.35 m to 0.75 m. A displayed valid cell now checks native collision at its centre and all corners; the band is not merely enlarged artwork.
- Only ordinary walking is assisted: slide along legal shadow cells with native collision. Deliberately insist on a walkable outside step for both 0.60 m of input and 0.35 s before exiting. Releases/direction changes reset this resistance. Failed manual dashes still end immediately; entry within 1.5 m remains unchanged.
- Render the true nearby cells in a persistent 1 m chunk pool with black, dark-edge/light-centre translucent shading. Crossing chunk boundaries or changing a faraway device does not erase the already-rendered local cells. Only locally affected chunks are replaced; no full-floor drawing is required to see nearby shadow in practice. The scan/audit tool still checks every floor.
- Added guest walking, real keyboard walking, local pool continuity, true dark alpha gradient and local dynamic-collision invalidation checks. Browser/mobile viewport and local ordered RTC surrogate tests are not proof of physical-device FPS or WAN performance.

## 0.11.94 follow-up: actual practice entry and attack request

- Reproduced using deployed 0.11.93 HTML/game bundle via actual menu (no artificial game setup): first skill displayed 30 seconds locked and reset cooldown left it locked. Local practice now clears the story-only spawn lock at creation and respawn; ordinary match retains it. Shadow training has a collision-valid starting strip and first dash direction.
- Practice uses identical black shadow surface; the audit overlay identifies missing/blocked samples without drawing green valid marks. Actual nearby zone remains unchanged.
- Attack button/keyboard now accepts a shadow attack request; host cancels shadow, waits for the existing 0.25s reform, then starts regular windup. Direct normal melee while in shadow remains impossible.
- Optional distance view is **practice-only**: 0.5, 1.0, 1.5 m rings and actual aimed path/landing/block result. No client-provided destination or extra network messages.
- Build fingerprints bundle and stylesheet URLs from their contents so a refreshed HTML release does not reuse an old bundle. Offline ZIP retains normal asset names.
- `scripts/check-shadow-practice-entry.mjs` opens the unmodified built entrypoint through its real menus, checks skill availability at spawn, local training commands, range and attack controls, audit and cooldown reset on both maps. It can also accept QA_URL; the normal offline build is used for the reproducible regression.

## 0.11.95 follow-up: doorway graze and 1.8 m manual dash

- Free-aim dash maximum is 1.8 m in the existing 0.15s; automatic initial entry remains 1.5 m. Practice ruler rings are 0.6/1.2/1.8 m.
- Reproduced on dorm door 204, wing A, floor 2: an open leaf can interrupt an otherwise valid dash, and a conservative 0.10 m cell can reject an otherwise legal near-edge endpoint. Only shallow glancing collisions from legal shadow slide tangentially along the actual obstacle and every step still checks native collision. Direct collision and closed-door crossing fail. Total travel budget is still limited to 1.8 m; a last legal landing at most 0.15 m back along the *already checked* path is accepted instead of rejecting a centimetre-scale edge miss. Preview and host now use the same 0.03 m substeps.
- Side-only input keeps the camera-relative direction and avoids rotating a small sideways input into a near-perpendicular walk. Tested precise A/D return and real simulated touch joystick lateral drag. No changes to normal hunter movement, cooldowns or cloud signaling.

## 0.11.96 follow-up: chain isolation and actual stair/wall surfaces

- Reproduced in the 0.11.95 engine: a held lateral direction moved the ghost 0.365m during the 0.10s landing gap. In both maps a previously valid second dash became a collision/outside-zone failure after that drift.
- Rush and full landing gap are now exclusive; walking cannot alter the landing point. A discrete tap is buffered once; a held dash is a separate bounded input intent, so continuous dashes begin as soon as the gap ends and release does not create another tap. Attack/cancel/stun clear the queue. No extra Cloudflare messages; existing P2P input carries the boolean.
- Physical dark footprint now extends from the actual collider face instead of starting after the hunter's .23m body clearance. The small wall-contact apron is visual only; body collision stays intact. The legal shadow band remains 0.75m.
- Native walkable stair treads and mouths are shadow zones; no fake route, unlocked stairs and real collision respected. Dorm staircase overlay uses the 22 authored step tops; hospital uses its authored half flights and U-landing. Discrete tread heights replace interpolated actor heights, and nearby full flights stay rendered through midpoint floor changes.
- Tests cover four consecutive 1.8m rushes up and down dorm stair B, the hospital U-turn/up/down path, gap drift zero with held movement, queued tap and cancellation, wall-contact footprint and stair mesh retention. Guest 10-instance local RTC surrogate chain on both maps retains landing, no extra signaling.
