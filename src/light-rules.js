import {scoreEvent} from "./score-system.js";
import {lightbornMultiplier} from "./ghost-perks.js";
// Host-authoritative, continuous exposure by one survivor. No charge is
// accumulated during resistance; an interrupted beam starts over from zero.
export const LIGHT_CHARGE_SECONDS=2;
export const LIGHT_STOP_SECONDS=1.2;
export const LIGHT_RESIST_SECONDS=8;
const EPS=1e-9;
const charge=game=>game.ghost.secondary?'partnerCharge':'beamCharge';
export function clearBeamCharge(game){
 game.ghost.beamCharge=0;
 for(const p of Object.values(game.players))p[charge(game)]=0;
}
export function tickBeamStop(game,dt,canStun){
 const g=game.ghost,eligible=Object.values(game.players).filter(canStun),lit=eligible.length>0;
 if(g.beamRest>0){
   g.beamRest=Math.max(0,g.beamRest-dt);
   if(g.beamRest<EPS)g.beamRest=0;
   g.frozen=false;g.beamHold=0;clearBeamCharge(game);return lit;
 }
 if(g.frozen){
   if(lit)g.beamHold=(g.beamHold||0)+dt;
   if(!lit||g.beamHold+EPS>=LIGHT_STOP_SECONDS*lightbornMultiplier(g,game)){
     g.frozen=false;g.beamHold=0;g.beamRest=LIGHT_RESIST_SECONDS;
   }
   clearBeamCharge(game);return lit;
 }
 for(const p of Object.values(game.players))
   p[charge(game)]=eligible.includes(p)?Math.min(LIGHT_CHARGE_SECONDS,(p[charge(game)]||0)+dt):0;
 g.beamCharge=Math.max(0,...eligible.map(p=>p[charge(game)]));
 if(g.beamCharge+EPS>=LIGHT_CHARGE_SECONDS){
   const owner=eligible.find(p=>p[charge(game)]+EPS>=LIGHT_CHARGE_SECONDS);
   if(owner)scoreEvent(game,owner,"stop");
   g.frozen=true;g.beamHold=0;clearBeamCharge(game);
 }
 return lit;
}
