// QA-only observation of the actual host's cached orders. No movement,
// planner invocation, RNG, score writes or hidden-state use by runtime AI.
import {hospitalBotAssignmentSnapshot,hospitalSupportSnapshot} from "../src/hospital-bot.js";
import {inactivityWarningFor} from "../src/inactivity.js";
import {scoreSnapshot} from "../src/score-system.js";
export function observeSurvivorIdle(game){
 const trace=[];let next=0;
 const pos=q=>q?{x:+q.x.toFixed(2),z:+q.z.toFixed(2),floor:q.floor}:null;
 const task=q=>q?{...pos(q),kind:q.kind,id:q.id,supportKey:q.supportKey,name:q.name}:null;
 function tick(){
  const t=game.team.time;if(t+1e-8<next)return;next+=2;
  const primary=hospitalBotAssignmentSnapshot(game),support=hospitalSupportSnapshot(game);
  trace.push({t,chapter:game.hospital.chapter,players:Object.entries(game.players).map(([slot,p])=>({
   slot,job:p.job,pos:pos(p),primary:task(primary.get(slot)),support:task(support.get(slot)),
   warning:inactivityWarningFor(game,slot),status:p.eliminated?"dead":p.escaped?"escaped":p.downed?"down":p.transit?"transit":"active",
   work:p.work?.id??null,exit:p.exitPose?.id??null,rescue:p.rescuing??null,motion:p.motion??null,
   score:scoreSnapshot(game,p)
  }))});
 }
 return {tick,finish:()=>trace};
}
