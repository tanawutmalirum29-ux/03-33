import {distance,sight} from "../src/floor.js";
import {ghostCanSee,hunterVisible} from "../src/hearing.js";
import {inShadowZone} from "../src/shadow-zone.js";
export function observeShadow(game){
 const g=game.ghost,events=[],samples=[];let last="",time=0,previousDash=null;
 const pos=p=>({x:p.x,z:p.z,floor:p.floor});function tick(){
 const now=game.team.time;
 const key=[g.shadowSeq||0,g.shadowDashSeq||0,!!g.shadowRush,!!g.shadowReform,g.shadowReason||"",!!g.shadowPendingAttack].join("/");
 const changed=key!==last||previousDash!==g.shadowLastDash;
 if(!changed&&now<time)return;
 const visible=Object.entries(game.players).filter(([,p])=>!p.downed&&!p.eliminated&&!p.escaped&&!p.shield&&ghostCanSee(g,p,game)).map(([slot,p])=>({slot,...pos(p),distance:distance(g,p),vx:p.motionX,vz:p.motionZ}));
 const row={time:now,pos:pos(g),active:!!g.shadowActive,rush:!!g.shadowRush,reform:g.shadowReform||0,reason:g.shadowReason||"",pendingAttack:!!g.shadowPendingAttack,seq:g.shadowSeq||0,dashSeq:g.shadowDashSeq||0,recharge:g.recharge||0,visible,strip:inShadowZone(game,g),open:g.attack?.phase??null};
 if(changed){if(previousDash!==g.shadowLastDash&&g.shadowLastDash){const {start,end,success,reason,distance,entry,slid,trimmed}=g.shadowLastDash;row.dash={start,end,success,reason,distance,entry,slid,trimmed};}events.push(row);last=key;previousDash=g.shadowLastDash;}
 if(now>=time){samples.push(row);time=now+.5;}
 }
 return {tick,finish:()=>({events,samples})};
}
