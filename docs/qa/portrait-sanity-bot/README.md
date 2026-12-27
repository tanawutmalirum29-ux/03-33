# 0.11.100 — Setup portraits, sanity brain and bot hit recovery

Base: `37cbca99225b07978a7b45f39d2037e4ec6f9079` (0.11.99 continuous shadow boundary/2m rush).

- Integrated scoped unit/host regressions: **106/106**, Production Build and Worker dry-run pass. No long balance simulation or physical WAN/device run.
- Setup: [13 actual model portraits](role-portraits.webp) rendered once from game models and poses, content-addressed 240×300 WebPs totaling about 62 KB; default runner/warden preload. Offline ZIP contains 13 assets. Real Chromium entrypoint verified 11/11 image checks including opening solo/training before any picker, switching character/role, retaining settings. No runtime portrait rendering for these menus.
- Sanity: [8-row roster at 760×428](sanity-760.webp) and [320×320](sanity-320.webp). Isolated actual roster component with production CSS/SVG verified computed top clip at 0, 25, 50, 75 and 100% loss, no visible numerical text, fixed icon geometry. Existing interpolation/host sanity/hearing untouched. Accessible value retained. This is component Chromium, not a full mobile-device test.
- Bot: initial reproduction confirmed after the 2.8s blood wipe, normal AI still had 6.2s of stationary rotation (easy 9.2s; hard 3.2s). Removed that extra AI-only pause. Simulation using ordinary host tick covers all five ghost types on both maps and three difficulties, hit/down/lethal, 22 scenarios; the hunter resumes sensory movement on the next free tick, keeps authored recovery and wall collision. 38/38 standalone combat tests passed.
