// One cosmetic selection at scene construction. Do not use the gameplay
// PRNG or the lobby's chosen hunter; repeats on a subsequent reload are OK.
export const TITLE_GHOSTS=Object.freeze(["warden","doll","blackout","cursedDoll"]);
const draw=()=>globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
export function chooseTitleGhost(randomWord=draw){
  return TITLE_GHOSTS[Math.floor(randomWord()/0x100000000*TITLE_GHOSTS.length)];
}
// Same over-the-shoulder corridor portrait, adjusted to each original
// model's height and silhouette without scaling its rig or moving any actor.
const portraits={
  warden:{x:.39,z:-1.44,yaw:2.02,cameraY:1.27,lookYaw:-1.26,lookPitch:.37},
  doll:{x:.39,z:-1.22,yaw:1.91,cameraY:1.05,lookYaw:-1.18,lookPitch:.22},
  cursedDoll:{x:.35,z:-1.02,yaw:1.91,cameraY:.79,lookYaw:-1.12,lookPitch:.18},
  blackout:{x:.39,z:-1.52,yaw:1.91,cameraY:1.27,lookYaw:-1.09,lookPitch:.31},
};
export const titleGhostPortrait=type=>portraits[type]||portraits.warden;
