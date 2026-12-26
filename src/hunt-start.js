// Initial preparation time is host-owned simulation time. The cinematic
// never advances simulation and later combat recovery has its own timer.
export const HUNT_START_SECONDS = 5;
export const waitingToHunt = ghost => !ghost?.active && Number(ghost?.wakeRemaining) > 0;
