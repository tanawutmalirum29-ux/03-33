// Host movement in metres per second. Ratios compare against the released
// walk speeds. Apply once to the old actual speed (or inversely to time).
export const HUMAN_WALK=3.8;
export const BASE_SPEED=4.5;
export const HUMAN_SCALE=HUMAN_WALK/2.4505;
export const HUNTER_SCALE=BASE_SPEED/3.08425;
export const HUMAN_SNEAK=1.008;
export const GHOST_SNEAK=1.058;
export const HUMAN_CRAWL=.504;

// Presentation only. These are the upper ends of the two gait blends.
export const HUMAN_FAST_GAIT=6.08;
export const HUNTER_FAST_GAIT=4.901*HUNTER_SCALE;
