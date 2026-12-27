# Local practice sandbox QA

Base: `f5bdcb8` (same tree as main's 0.11.83 release). Browser fixture controls were exercised on the local sandbox implementation before the final practice-only target-response refinement; the final source was then verified by the 84-test scoped suite below. No public lobby, physical mobile, or WAN test was performed.

## Actual host controls

- In-game **ฝึก** button / `K`; `Escape` closes the fixed three-tab panel. Normal matches, online rooms, and a copied/forged practice flag do not authorize these controls. Only an actual locally created practice world registers the host capability.
- Add/remove real survivor and hunter bots within **8 humans + 2 hunters**; own actor cannot be removed. Remove all bots, then add them again without restarting the map. Initial training menu also supports 0–7 companion bots or 0–8 survivor targets.
- AI switches independently disable human/ghost bot decisions and current work/attack/movement. Ordinary physical interactions with the stationary bot (flashlight, ward, novice circle, manual ghost hit, rescue) still function. Dead AI not moved to a new respawn point while paused.
- Pause round countdown and time penalty independently from host simulation; movement, attack and other manual actions still work. Reset own or all actors' health/down counters/cooldowns/limited ability uses; start a fresh rehearsal from its initial configuration.
- Warp to authored floor/room or near another actor after live collision and separation checks. Cancel transit/hiding/camera/work/attack state and release owned quest/rescue/exit claims before relocation. Invalid/blocked destinations are rejected; no arbitrary world coordinates are accepted.
- Spawn ordinary wards on clear floor or in a valid inventory slot. Flashlight control refills the *existing* charged item, not a replacement for destroyed torch. Story item options move an already existing dropped item with its original ID; no synthetic quest evidence or duplicate fuse/key token. No new protocol operations or production/online cheat commands.

## Test results

Final targeted tests: **84/84 passed** (zero failed):

```sh
node --test test/practice-sandbox.test.js test/practice.test.js test/gesture-lock.test.js test/room.test.js test/inventory.test.js test/single-flashlight.test.js test/ghost-combat.test.js test/rescue.test.js
```

The new tests exercise both maps and both local roles at max capacity, zero targets, host capability, safe teleport, item identities, genuine paused-target flashlight and novice damage, stationary bot rescue, manual ghost hit under timer pause, zero-hunter ghost cues, and ordinary combat/inventory/rescue compatibility. They are not a full-game balance simulation.

Actual Chromium (isolated local host, real entry point and touch/keyboard, manual simulation tick for deterministic inspection) passed:

| Case | Result |
|---|---|
| Dorm human, 568×320 | System controls fit; live roster add/remove, AI off, timer freeze, actual floor warp, ward spawn, restore and K/Escape pass |
| Hospital ghost, 760×428 | Same controls, two hunter roles, actual floor warp, ward ground spawn, restore and K/Escape pass |
| Ordinary game fixture | No training toggle |
| Browser page errors | 0 |
| Panel outer horizontal/vertical overflow | 0 at both sizes |

Reproduce using `scripts/check-practice-sandbox-ui.mjs` with Playwright Chromium. See [raw browser result](browser-log.txt) and screenshots [dorm system](dorm-system.webp), [dorm warp](dorm-warp.webp), [hospital system](hospital-system.webp), [hospital warp](hospital-warp.webp). Screenshots are the actual controls, not a mockup; frame rendering was intentionally frozen after the live match started to isolate UI tests from software-renderer resource use. The final target-response refinement affects mechanical simulation only, not these UI controls.

## Integrated release 0.11.85

Cherry-picked the final sandbox changes onto main f59ace1 (0.11.84 sanity rebalance). The final integrated source passed 124/124 targeted tests, including the entire sandbox suite plus fear rebalance, sanity heartbeat/UI, true proximity, Listen and novice regressions. Production build and Worker dry-run passed. No prior balance simulation restarted.
