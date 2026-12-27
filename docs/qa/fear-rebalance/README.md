# Fear/sanity rebalance (host authority)

Release 0.11.84; source baseline main 3a0c70d (0.11.83).

| Condition | Before | After |
| --- | --- | --- |
| Darkness alone delay | 8 s | 15 s accumulated (light/friend pauses, not resets) |
| Darkness drain after delay | 4.2%/s | 0.4%/s |
| 60 s isolated darkness, starting at 100 | 0% | 82% |
| Visible ghost within 2m | 10.5%/s | 1.5%/s |
| 2–4m | 10.5%/s | 1.0%/s* |
| 4–7m | 10.5%/s | 0.5%/s* |
| 10 s within 2m, no other loss | 0% | 85% |
| Witness real hit | 38%, no cooldown | 8%, per-player 10s cooldown |
| Last heart while unsafe | 2.2%/s | 0.2%/s |
| Continuous stacked loss | uncapped | max 2%/s |
| Clear environmental light | 17%/s immediately | 0.8%/s after 5 continuous safe seconds |
| Visible nearby companion | 17%/s immediately | 0.4%/s after 5 continuous safe seconds |
| Flashlight alone | counted as recovery | only blocks darkness |
| Dark pre-delay | 2.5%/s free recovery | no free recovery |

*Continuous short smoothstep transitions: 2–2.4m (1.5→1%), 4–4.4m (1→.5%), 6.6–7m (.5→0%). Nearest strongest visible active ghost only (no additive multiple hunters). No ghost through walls, cloak, floor separation, dead or stunned/delayed hunter. Witness uses existing actual hit path and visible teammates, adds a separate event and is never multiplied or counted twice for simultaneous hunters.

Host full environment sample remains 5Hz, with fixed .2s slices and capped .25s incoming time; witness cooldown is independent actual host time, checked each host tick. A real nearby visible hunter appearing between samples immediately breaks an active safe dwell. Recovery sources are max(ambient, companion), not summed. Flashlight prevents dark but never permits recovery on its own. Last-heart loss applies outside actual safe ambient/companion, or when danger interrupts them; safe recovery therefore has exactly the stated .8/.4% rates. Camera/downed/transit hold real level and accumulated darkness without recovery; hidden remains dark and isolated. A disconnected survivor is removed by the existing game, no fake mid-round restoration; new round starts at 100.

Host value quantized to 0.1 percentage point; same recipient-safe value feeds actual audio/hearing/perk behavior. The separate visual-only 160ms interpolation drives both rounded numeric display and continuously interpolated existing badge bar, without modifying host gameplay or adding DOM elements. Heartbeat sound and real proximity chest glow retain their previous independent behavior.

Verification: 45/45 passed in 7 targeted suites (fear-rebalance, fear, sanity-ui, sanity-heartbeat, heartbeat-proximity, heartbeat, frame-cue-codec) after restoring deterministic 5Hz sampling; then 12/12 passed in final targeted fear-rebalance + sanity-ui after adjusting continuous bar and adding brief visible danger interruption regression. Both exact examples verified through real host `step` on Dorm and Hospital, plus recipient frames/codec, witness cooldown, safe dwell, bot parity, cloak, context transitions and float/clamp rules. Four hundred .025s host fear-only ticks with 8 survivors and two hunters co-located measured ~0.196ms/tick Dorm, ~0.117ms Hospital in the local process; this is only a scoped microbenchmark, not FPS, complete game performance or real network bandwidth. Physical mobile and external multiplayer were not tested.

## Final release validation

- 94/94 focused regression tests (11 suites, including hearing, Listen, guard dash and ghost perks); revised the old 26-second breath test to require no breath before 34% fear and a real breath afterward.
- Production build and Cloudflare Worker dry-run passed.
- Hospital Economy mode, 8 human + 2 human-controlled hunters, 16-second identical deterministic local RTC stress profile: payload 613.34 → 610.94 Kbps; modeled overhead included 703.90 Kbps after, p95 delivery 263.04 ms, 756 matched recipient frames. Dropped/corrupt frame and ACK recovery passed. Not physical WAN/ICE, device or actual microphone audio.
