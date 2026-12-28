// Scale character travel once, in metres per second. Fixed routes use the
// reciprocal for their duration so the destination and skill range stay put.
export const MOVEMENT_SCALE=.5;
// Tune ordinary walking separately from sneaking, crawling and fixed routes.
const WALK_SCALE=.845; // 30% faster than the previous .65 walk scale.
export const HUMAN_WALK=2.9*WALK_SCALE;
export const HUMAN_SNEAK=1.3*MOVEMENT_SCALE;
export const BASE_SPEED=3.65*WALK_SCALE;
export const GHOST_SNEAK=1.45*MOVEMENT_SCALE;

// Animation reference for boosted movement only. Never an input speed.
export const FAST_GAIT_SPEED=5.8*WALK_SCALE;
