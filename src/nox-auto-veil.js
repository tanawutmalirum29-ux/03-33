// Passive cloak presentation is host-owned and independent of Nox's
// existing manually activated flashlight-break ability. No speed/damage
// change; no target data is exposed through the halo.
import {HEARTBEAT_RANGE} from "./heartbeat.js";
import {distance,sight} from "./floor.js";
import {samePhotoDimension} from "./world-dimension.js";
export const NOX_AUTO_VEIL=Object.freeze({wait:3,fadeOut:1.5,fadeIn:1.2,visibleRange:32});
export function tickNoxAutoVeil(game,g,dt){
 if(g?.type!=="blackout"||!Number.isFinite(dt)||dt<=0)return;
 if(!g.active||g.hearts===0||game.result||g.practiceAbsent){delete g.autoVeil;delete g.autoVeilAway;return;}
 const nearby=Object.values(game.players||{}).some(p=>!p.eliminated&&!p.escaped&&
   samePhotoDimension(p,g)&&p.floor===g.floor&&distance(p,g)<HEARTBEAT_RANGE);
 const interrupted=nearby||g.attack||g.stun||g.frozen||g.delay||g.transit||g.vault||g.breakWall||g.power>0;
 g.autoVeilAway=interrupted?0:Math.min(NOX_AUTO_VEIL.wait,(g.autoVeilAway||0)+dt);
 const amount=g.autoVeil||0;
 const next=interrupted||g.autoVeilAway<NOX_AUTO_VEIL.wait?Math.max(0,amount-dt/NOX_AUTO_VEIL.fadeIn):
   Math.min(1,amount+dt/NOX_AUTO_VEIL.fadeOut);
 if(next>1e-8)g.autoVeil=next;else delete g.autoVeil;
}
// The faint figure is visible only where a player could actually see it.
// Do not send coordinates for the passive-hidden body through walls.
export function noxAutoObscured(game,g,viewer){
 if(g?.type!=="blackout"||!(g.autoVeil>0))return false;
 if(viewer===g)return false;
 return !viewer||viewer.eliminated||viewer.escaped||viewer.hidden||viewer.camera!=null||
   !samePhotoDimension(viewer,g)||viewer.floor!==g.floor||distance(viewer,g)>NOX_AUTO_VEIL.visibleRange||!sight(viewer,g,game);
}
