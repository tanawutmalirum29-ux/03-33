import {ghosts} from "./abilities.js";

// One cosmetic selection at scene construction. Do not use the gameplay
// PRNG or the lobby's chosen hunter; repeats on a subsequent reload are OK.
export const TITLE_GHOSTS=Object.freeze(Object.keys(ghosts));
const draw=()=>globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
export function chooseTitleGhost(randomWord=draw){
  // Derive each draw from the current hunter registry. New model IDs
  // automatically get the same probability without maintaining another list.
  const types=Object.keys(ghosts);
  return types[Math.floor(randomWord()/0x100000000*types.length)];
}
// All title draws share the nurse's floor mark, lens and over-shoulder look.
const portrait=Object.freeze({x:.39,z:-1.22,yaw:1.91,cameraY:1.05,lookYaw:-1.18,lookPitch:.22});
export const titleGhostPortrait=()=>portrait;
// On a narrow unrotated screen, pan back toward the mark so the hood,
// hat and loose hair stay inside the lens. Landscape framing is unchanged.
export const titleCameraYaw=aspect=>Math.min(.39,aspect*.23,aspect*.55-.32);

// Fit the crown (including a hat or hood) into the same vertical frame.
// Apply only to the display group, never to a playable model.
const sizes={warden:.8,doll:1,cursedDoll:1.48,blackout:.79,shadow:.96,osman:.85};
export const titleGhostScale=type=>sizes[type]??1;
