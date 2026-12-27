import {scoreEvent} from "./score-system.js";
import { PSYCHOLOGIST } from "./psychologist-rules.js";
import { distance } from "./floor.js";
import { restoreTeamSanity } from "./fear-awareness.js";
import { silencePlayerNoise } from "./hearing.js";
import { silenceListenActivity } from "./listen-perk.js";
export const therapyReady=(game,p)=>!!game&&!game.result&&p?.job==="psychologist"&&Object.values(game.players).includes(p)&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null&&!p.adrenalinePending&&!p.guardDaze&&!p.recharge;
const recipients=(game,p)=>Object.values(game.players).filter(q=>!q.eliminated&&!q.escaped&&!q.transit&&q.floor===p.floor&&distance(p,q)<=PSYCHOLOGIST.radius+1e-9);
export function castTherapy(game,p){
 if(!therapyReady(game,p))return false;
 // Radial mental support affects living teammates at cast, not future
 // entrants, other floors or hunters. Walls don't arbitrarily shrink it.
 const affected=recipients(game,p);const useful=affected.some(q=>{const slot=Object.keys(game.players).find(id=>game.players[id]===q);return (game.teamSanity?.[slot]??100)<99||q!==p&&!q.therapyRemaining;});
 for(const q of affected){
  restoreTeamSanity(game,q,PSYCHOLOGIST.restore);
  q.therapyRemaining=Math.max(q.therapyRemaining||0,PSYCHOLOGIST.duration);
  silencePlayerNoise(game,q);silenceListenActivity(game,q);
 }
 if(useful)scoreEvent(game,p,"skill");
 return true;
}
export function tickTherapy(game,dt){
 if(!Number.isFinite(dt)||dt<=0)return;
 for(const p of Object.values(game.players)){
  if(p.eliminated||p.escaped){delete p.therapyRemaining;continue;}
  if(p.therapyRemaining>0){
   p.therapyRemaining=Math.max(0,p.therapyRemaining-dt);
   if(p.therapyRemaining<=1e-9)delete p.therapyRemaining;
  }
 }
}
export function therapyBotReady(game,p,input){
 if(!therapyReady(game,p)||!input||input.use||input.ward||input.drop||p.work||p.questPose||p.repair||p.exitPose||p.rescuing!=null)return false;
 const nearby=new Set(recipients(game,p)),ids=Object.entries(game.players).filter(([,q])=>nearby.has(q));
 return ids.some(([slot])=>(game.teamSanity?.[slot]??100)<=50);
}
