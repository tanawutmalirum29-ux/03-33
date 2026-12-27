export const JOURNALIST=Object.freeze({range:15,focus:3.5,reveal:10,stun:1.5,cooldown:40,uses:2,aimDegrees:10,frontDegrees:60});
export const photoUsesLeft=p=>Math.max(0,JOURNALIST.uses-(p?.photoUses||0));
