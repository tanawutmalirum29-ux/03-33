export const EXIT_OPEN_SECONDS=50;
// Final exit work units per actual host second. Never applicable to normal quests.
export const exitWorkRate=actor=>actor?.job==="electrician"?1.25:1;
