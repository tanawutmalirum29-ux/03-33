# 0.11.83 — fixed character selection
The left side shows a larger selected character portrait, title, skill, full detail and confirmation. The right side has square portraits only (role names accessible from labels/titles). Selected check overlays its tile without using a row. All frame, image, title, skill, description box, confirm, grid and every tile coordinates stay fixed when choosing different roles; if necessary only the description can scroll.

Actual Chromium app passed at 568×320, 760×428, 768×1024 (tablet portrait rotated by app), switching runner → novice → journalist. Every rect matched within 0.25px, zero outer overflow and the two longest descriptions fit without internal scroll. Confirmation, keyboard preview/cancel passed. [Raw log](browser-log.txt).
- Same smallest screen, [novice](novice-568x320.webp) and [journalist](journalist-568x320.webp)
- [760×428](journalist-760x428.webp), [768×1024](journalist-768x1024.webp)

Owner's blind and guard description wording is preserved; skill descriptions omit charge counts but actual skill badges retain them. Guard collision self-daze exact 0.2s after contact with a tangible hunter, closed door, wall or obstacle; no penalty for open-air full dash. Host stops movement and consumes conflicting taps; no immunity or other change to damage/cooldown. Verified actual game step in both supported maps and against protected/hidden hunters; no physical mobile/WAN claim.

Final integrated run: **106/106** targeted automated tests passed, including host guard collision and .2s movement recovery, actual charge counts/concise descriptions, heartbeat audio vs proximity glow, codec, NPC and lobby regressions. User-provided blind wording is checked exactly. Browser geometry check used the two longest descriptions; shorter blind wording cannot expand fixed regions.
