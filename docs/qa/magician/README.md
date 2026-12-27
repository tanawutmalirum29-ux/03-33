# 0.11.102 – นักมายากล / Magician
- Host-authoritative skill: 5 seconds of invisibility, 45-second base cooldown, no limited uses. The independent illusion walks with clearance checks, emits no footsteps/blood, cannot interact, and is not a participant. A strike hitting it consumes one miss recovery; the true survivor remains physically attackable. Injury evidence and step audio retain the real position.
- Both supported maps, human/AI players, both hunter recipient projections and the compressed frame codec are covered by automated scenarios. The actual model and captured game-rig WebP portrait are included.
- Scoped automated regression: 70/70 passed (`test/magician.test.js`, ghost-combat, combat-multiplayer-timing, hearing, blood-trail, role-portrait-assets, skill-ui, psychologist, dorm-v2-expanded-lobby).
- Production build and Cloudflare Worker dry-run passed. Physical mobile and native multi-device WAN testing not performed; no full-round balance claim.
