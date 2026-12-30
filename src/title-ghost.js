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

// The mark in the corridor is fixed. Keep each model at its authored height.
// The root sets the stance of the feet. The torso takes part of the turn.
const mark={x:.39,z:-1.22};
const view=(yaw,lookYaw,lookPitch,cameraY=1.05)=>Object.freeze({...mark,yaw,lookYaw,lookPitch,cameraY});
const portraits={
  doll:view(1.91,-1.18,.22),
  malphas:view(2.31,-1.25,.12,1.12),
  velcross:view(2.31,-1.24,.12,1.12),
  osman:view(2.31,-1.44,.18),
  warden:view(2.42,-1.44,.26,1.11),
  shadow:view(2.31,-1.4,.135),
  cursedDoll:view(2.32,-1.395,.035),
  blackout:view(2.48,-1.49,.26,1.25),
};
export const titleGhostPortrait=type=>portraits[type]??portraits.warden;
// Pan toward the mark on narrow screens to keep hats and hair in frame.
export const titleCameraYaw=aspect=>Math.min(.39,aspect*.23,aspect*.55-.32);
