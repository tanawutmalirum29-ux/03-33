# Automatic shadow dash direction preview

Normal and training play both render the local shadow-form dash route automatically, without the former "ดูระยะ" button. Bright blue means the checked destination retains shadow; red means it does not. The preview uses the same existing authoritative 2 m rush and 0.30 m shadow-band query. Only the collision-checked path is drawn, 0.028 m above actual floor/tread surfaces. Theoretical distance rings/markers are removed so nothing floats over voids. During a rush, after leaving the form, after death and in spectator/other-player views the preview is hidden. The scene's controlled-hunter check also supports a locally controlled partner slot.

Only offline practice displays the numerical distance/impact readout. Normal mode shows no detailed collision notification, numbers, markers or debug overlays. Practice's existing explicit diagnostic panel remains available. One fixed vertex buffer is reused; precise position/aim/revision changes trigger local recalculation; stationary frames do not. No packet schema, host game rule, collision, character damage or cooldown changes.

Node tests: 34/34 passed (shadow-crawler, shadow-visual). Includes blue/red line geometry and exact buffer reuse, both local hunter slots, non-owners, mode switch, death/rush/form exit, precise sub-grid aim and legal swept stair points, both maps. Existing Chromium scripts are updated for the removal of the range button and automatic practice readout.

## Integrated release 0.11.101

- 64/64 focused host and geometry tests passed on the combined source, Production Build and Worker dry-run pass.
- Reproduced floating attack guide at dorm F2 (0,9.6): old legacy-profile Y = -1.9 m; actor floor Y = -3.8 m. New arc Y = -3.765 m, 0.035 m above the real floor. Eight live-map floors checked; render-only clipping stops at the rail, void, wall and closed door without changing attack reach/angle or authoritative hit checks.
- Shadow preview is automatic in both normal and practice rounds: actual collision-swept path blue/red, fixed reusable vertex buffer, no normal-mode collision text. Numeric detail is practice-only. No physical device or WAN test.
