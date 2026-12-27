# Thai character display names

All playable roles retain their existing IDs, abilities, perks, stats, models and portrait paths. `src/character-names.js` is the central Thai/English metadata; only Thai is shown in the game, never an English suffix. Actual player nickname and narrative NPC/room/item names are unchanged.

- Scoped automated suite: **53/53** passed (identity registry, character picker, role portraits, skills, electrician/journalist/psychologist, practice, room and round outcome).
- Chromium production picker components at **568×320 and 1024×768**: all fifteen character names and existing skill labels matched exact role IDs, the fifteen authored portrait assets loaded, picker/title had no horizontal overflow and confirmation worked. This is isolated UI rendering with production HTML/CSS and the actual picker, not a full Three.js world, a physical device or a real multiplayer session.
- Reproduce with `node scripts/check-character-names-ui.mjs` and the configured Playwright Chromium. Real room rendering for host/bot/hunter, actual round outcome cards, and practice configuration labels also passed; the user nickname remained unchanged. Browser proof uses two mobile-sized screenshots; the desktop pass is from the batched Chromium test.

[ผู้รอดชีวิต ลูเซียน](human-568x320.png) · [ผู้ล่า เวสเปอร์](ghost-568x320.png)
