import {distance,sight} from "../src/floor.js";
import {hospitalBotAssignmentSnapshot,hospitalSupportSnapshot} from "../src/hospital-bot.js";
import {observeDormBotAllocation} from "../src/dorm-ai.js";
import {hospitalCaseComplete,hospitalEscapePlans} from "../src/hospital.js";
import {dormRoutes,done} from "../src/dorm-quests.js";
import {exitOpeningState} from "../src/exit-opening.js";
import {hunters} from "../src/hunters.js";
import {isCloaked} from "../src/ghost-powers.js";
import {scoreSnapshot} from "../src/score-system.js";
// QA-only observer: real cached orders, public gate progress and actual
// visible threat. No policy invokes this routine or changes state.
export function observeCompactExit(game){
 let next=0;const rows=[];
 const point=p=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2),floor:p.floor});
 function tick(){
  const t=game.team.time;if(t+1e-8<next)return;next+=2;
  const end=game.hospital?hospitalCaseComplete(game.hospital):done(game,"report");
  const routes=game.hospital?hospitalEscapePlans(game.hospital).map((q,i)=>i):dormRoutes(game);
  const exits=routes.map(id=>{const x=exitOpeningState(game.hospital??game,id);return {id,elapsed:x.elapsed,open:x.open,owner:x.owner}});
  const primary=game.hospital?hospitalBotAssignmentSnapshot(game):null,support=game.hospital?hospitalSupportSnapshot(game):null;
  rows.push({t,end,exits,players:Object.entries(game.players).map(([slot,p])=>{
   const plan=primary?.get(slot)??support?.get(slot)??(game.dorm?observeDormBotAllocation(game,p):null);
   const seen=hunters(game).filter(h=>h.active&&!h.delay&&!isCloaked(h)&&!h.stun&&!h.frozen&&distance(p,h)<8&&sight(p,h,game)).map(h=>({...point(h),d:distance(p,h)}));
   return {slot,job:p.job,...point(p),status:p.eliminated?"dead":p.escaped?"escaped":p.downed?"down":"active",lives:p.lives,plan:plan?.id??plan?.key??plan?.route??plan?.kind,exit:p.exitPose?.id,remaining:p.downed?.remaining,seen,score:scoreSnapshot(game,p)};
  })});
 }
 return {tick,finish:()=>rows};
}
