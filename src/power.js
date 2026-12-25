// Shared between the host, the scene and the mission HUD.
export const FUSE_TOTAL = 2;
export const powerLevel = (game) => Math.max(0, Math.min(FUSE_TOTAL, game?.installed || 0));
export const cctvUnlocked = (game) => powerLevel(game) === FUSE_TOTAL;
export const CCTV_ROOM = 210;
export const cctvDoor = { x: 16.1, z: -9, w: 0.20, d: 1.60, floor: 2 };
export const circuit = (index, floor, wing = 0) => (index + (floor === 2 ? 1 : 0) + wing) % 3;
