// Scale character travel once, in metres per second. Fixed routes use the
// reciprocal for their duration so the destination and skill range stay put.
export const MOVEMENT_SCALE=.5;
export const HUMAN_WALK=2.9*MOVEMENT_SCALE;
export const HUMAN_SNEAK=1.3*MOVEMENT_SCALE;
export const BASE_SPEED=3.65*MOVEMENT_SCALE;
export const GHOST_SNEAK=1.45*MOVEMENT_SCALE;

// Animation reference for boosted movement only. Never an input speed.
export const FAST_GAIT_SPEED=5.8*MOVEMENT_SCALE;
