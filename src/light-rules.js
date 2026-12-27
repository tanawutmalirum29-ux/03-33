import {scoreEvent} from "./score-system.js";
import {remainingLightStuns,spendLightStun} from "./inventory.js";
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
// A last-charge survivor retains their already-paid hold for this hunter
// only; no other hunter may be stopped using that spent charge.
export const beamPaidBy=(game,p)=>game.ghost.frozen&&game.ghost.beamOwner!=null&&game.players[game.ghost.beamOwner]===p;
export const beamQuotaAllows=(game,p)=>remainingLightStuns(p)>0||beamPaidBy(game,p);
export function tickBeamStop(game,dt,canStun){
 const g=game.ghost;
 if(!g.frozen)delete g.beamOwner;
 const eligible=Object.entries(game.players).filter(([,p])=>beamQuotaAllows(game,p)&&canStun(p)),lit=eligible.length>0;
 if(g.beamRest>0){
   g.beamRest=Math.max(0,g.beamRest-dt);
   if(g.beamRest<EPS)g.beamRest=0;
   g.frozen=false;g.beamHold=0;delete g.beamOwner;clearBeamCharge(game);return lit;
 }
 if(g.frozen){
   if(lit)g.beamHold=(g.beamHold||0)+dt;
   if(!lit||g.beamHold+EPS>=LIGHT_STOP_SECONDS*lightbornMultiplier(g,game)){
     g.frozen=false;g.beamHold=0;g.beamRest=LIGHT_RESIST_SECONDS;delete g.beamOwner;
   }
   clearBeamCharge(game);return lit;
 }
 const valid=new Set(eligible.map(([,p])=>p));
 for(const p of Object.values(game.players))
   p[charge(game)]=valid.has(p)?Math.min(LIGHT_CHARGE_SECONDS,(p[charge(game)]||0)+dt):0;
 g.beamCharge=Math.max(0,...eligible.map(([,p])=>p[charge(game)]));
 if(g.beamCharge+EPS>=LIGHT_CHARGE_SECONDS){
   // At most one deterministic winner pays, even when simultaneous beams
   // finish charging on the same authoritative tick.
   const winner=eligible.find(([,p])=>p[charge(game)]+EPS>=LIGHT_CHARGE_SECONDS);
   if(winner&&spendLightStun(winner[1])){
     scoreEvent(game,winner[1],"stop");
     g.beamOwner=winner[0];g.frozen=true;g.beamHold=0;clearBeamCharge(game);
   }
 }
 return lit;
}
