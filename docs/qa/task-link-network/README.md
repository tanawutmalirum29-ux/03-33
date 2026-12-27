# Engineer Task Link — Economy Mode transport QA

Tested the catalogue codec change from `bbb09f4e99599fa6f40f6daa3e24df3d2ac8110e` to `2310c2b1789d17c22fe403e611ae999760529fcb`. AMD EPYC 7763 64-Core Processor (9 available logical CPUs), Node v24.24.0. Four seconds of **simulated game time**, seed 4137, host 40 Hz, one host and nine recipient snapshots (eight humans and two human-controlled hunters). Both maps tested.

Reproduce from the repository with dependencies installed:

```sh
node scripts/check-task-link-bandwidth.mjs --compare-ref=bbb09f4e99599fa6f40f6daa3e24df3d2ac8110e
```

The optional historical codec comparison imports only the named Git revision of `src/frame-codec.js`, with the same installed fflate version. Without `--compare-ref`, the script measures the current codec alone.

The authorized hospital and dorm fixture initializes real prerequisite state/location (not a full quest playthrough), then invokes the ordinary Host Authority skill controller for four simultaneous links, keeps all links active, and calls real `step()` with movement inputs. Both codecs receive identical `stateFor()` snapshots when their independent actual `Lobby.frameInterval()` Economy pacing schedules a send. Each recipient has its own real sender/decoder and immediate ACK. The script checks exact JSON equality on every decoded frame; it does not infer traffic from uncompressed JSON sizes.

| Map / roster | Payload before | Payload after | Modeled wire before | Modeled wire after | Snapshot batches before → after | Peak batch after |
|---|---:|---:|---:|---:|---:|---:|
| Dorm, 8 non-engineers | 423.77 | 423.77 | 491.69 | 491.69 | 40 → 40 | 15,140 B |
| Dorm, 8 engineers / 4 links / 63 stations | 1,143.34 | 590.92 | 1,223.59 | 653.95 | 16 → 34 | 37,195 B |
| Hospital, 8 non-engineers | 557.45 | 557.45 | 624.22 | 624.22 | 38 → 38 | 20,621 B |
| Hospital, 8 engineers / 4 links / 76 stations | 1,502.93 | 594.93 | 1,597.11 | 659.63 | 16 → 24 | 47,108 B |

All rates above are aggregate Kbps (= compressed bytes × 8 / synthetic interval in ms), not per-recipient. The wire model is an estimate of payload + 32 bytes/message + 60 bytes per 1,200-byte packet, excluding packet loss, signaling, microphone media, carrier overhead, and real WebRTC congestion. Keyframes remain larger bursts; 18 keyframes total per case. No real WAN, phone, thermal, or full-round measurement is claimed.

The root cause was the catalogue's repeated metadata exceeding the bounded 32 KiB dictionary, evicting the preceding actor/world state. Negotiated `maps-baseline-5` uses lossless catalogue tuples, scoped string tables, and same-recipient endpoint references, preserving the existing complete decoded UI projection. Old independent codec remains logical JSON, no shared dictionary across recipients. Hunters never receive the human catalogue or link IDs/remote endpoint topology. No change to game rules or physics.

Focused test command (30/30 passed):

```sh
node --test test/frame-cue-codec.test.js test/exit-opening.test.js test/hospital-network.test.js test/live-map-lobby.test.js
```

Tests include four actual links and all eight engineers on both maps, owner and non-owner catalogue round trips, both hunter views, acknowledged dictionary delta, corruption/legacy compatibility, and the separate narrow bug correction permitting escape through an already-open exit while quest-shocked (initiating/minigame opening remains blocked).
