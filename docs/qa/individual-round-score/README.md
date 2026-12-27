# Individual score and no team clock penalty (draft)

This branch intentionally leaves the summary layout to the lobby/results UI branch. Do not merge until combined UI, full regression, real browser checks and the matched 100-round survey pass. Score reads ordinary simulation events already resolved on the player's host, not a separate server or anti-cheat protocol. No per-frame score broadcast. All clients receive the same terminal `roundOutcome` facts and can calculate the totals with the pure helpers in `src/score-system.js`.

## Result contract
- Each roster row has `performance` (event counts or elapsed seconds), `score` (integer, computed using the same central rates). Missing counters mean zero.
- `scoreTotal(performance, hunter)`, `scoreBreakdown(performance,hunter)`, `scoreAwards(roundOutcome)`. Sort within each team by score descending, keeping stable roster order for ties. Awards are omitted at zero. All other roster and winner fields preserved.
- Point rates follow the requested initial values. Quest progress comes from committed authored checkpoints, with duplicate indices ignored; the completion bonus is split by checkpoint contribution. Engineer transferred checkpoints are attributed to the engineer. Temporary unfinished puzzle work is not banked until committed. Escape opener receives the opening bonus; each actual escape receives one bonus.
- A final-heart strike is charged once when the valid hit lands, even when ordinary rescue delays actual death. A vault or Hope Extinguished strike that commits both hearts gets two heart credits; down/death are separate events credited to the hunter that caused collapse, including delayed expiry. A rescued survivor can be caught again normally. No change to the rescue durations, health, or team winner calculation.
- Chasing samples at 0.25s with same-floor visibility, genuine approach/motion and confirmation; a survivor's delay duration is capped to actual elapsed time even with two hunters. This is a first tuning candidate. Passive roles earn through their existing work: electrician opens exits, doll chases/hits. Support skill awards depend on actual effect, not mere activation.

## Evidence so far
- Controlled strikes using the actual simulation functions in a lightweight JavaScript harness: legacy, dorm, hospital all used 0.025 seconds per 0.025s tick, first-heart injury and second-heart down gave 2 hit credits and 1 down; no clock penalty.
- A full native-AI dorm solo round (seed 25, dt=0.1, Warden normal) in the lightweight harness ended with one survivor escape, 17 credited task completions and score 8,210, hunter 0. This is a smoke run, NOT a representative balance result.
- Lightweight harness executes repository logic with a test-only module loader/decoder; not equivalent to Node's full suite, production build, actual browser, physical mobile or live WAN.

## Required before merge
1. Run `npm test`, `npm run build`, Wrangler dry run on the exact combined branch. Add direct browser regression of score view, mobile and desktop, for both maps. No fake UI.
2. Run `node scripts/check-individual-score.mjs --count=100 --output=score-candidate.json` and the same script (copy only the script into a clean pre-change checkout) on the same 100 seeds. Compare actual win/tie/loss, scores by role and category, contribution, support, and hunt detection. No automatic timer or balance changes.
3. Verify edge cases: near-timeout, shields/misses, adrenaline, two hunters, interrupted puzzles, all character effects, disconnected/reconnected roster, terminal result sync. Audit the high-resolution chase recognition and special skill/perk scoring with real inputs; no anti-cheat feature required.
4. UI agent integrates new data with existing two-column results, displays breakdown and MVP/reward badges without changing winner. Preserve responsive behavior and test actual mobile-sized browser layouts.
