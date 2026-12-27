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
