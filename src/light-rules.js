// One shared resistance duration after a real flashlight stop. Flickering,
// handing off beams, or another stun cannot immediately renew the stop.
export const LIGHT_RESIST_SECONDS=8;

// A broken flash before the full stop still gets only its anti-flicker gap.
export const LIGHT_BREAK_RESIST_SECONDS=.6;
