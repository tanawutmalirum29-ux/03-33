// One inexpensive local weather clock for the visual and audio atmosphere.
// It has no effect on collision, vision rules, ghost AI or shared quest state.
export const STORM_PERIOD=16;
export function weatherAt(seconds) {
  const t=Number.isFinite(seconds)?Math.max(0,seconds):0;
  const cycle=Math.floor(t/STORM_PERIOD);
  // Vary the strike within each period, without Math.random in the render loop.
  const phase=4+3*((cycle*37%11)/10);
  const elapsed=t-cycle*STORM_PERIOD-phase;
  const flash=elapsed>=0&&elapsed<1.45 ? Math.min(1,elapsed/.08)*Math.exp(-Math.max(0,elapsed-.08)*3.4) : 0;
  return {flash,thunderId:elapsed>=.92&&elapsed<1.92?cycle:-1};
}
