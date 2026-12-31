// Read-only host QA. Snapshot cached assignments and actual action requests;
// do not call the live planner or alter its memory. Record after each step.
import {hospitalBotAssignmentSnapshot,hospitalSupportSnapshot} from "../src/hospital-bot.js";
import {hospitalCaseComplete,hospitalEscapePlans,hospitalTaskId} from "../src/hospital.js";
import {listenBot,takeBotInput} from "../src/bot-input.js";
export function observeHospitalEndgame(game){
 const events=[],previous=new Map(),requests=new Map(),lastPositions=new Map();
 const actors=Object.entries(game.players);for(const [,p] of actors)listenBot(p);
 let began=null,next=0,global="";
 const time=()=>+game.team.time.toFixed(3),pos=p=>[+p.x.toFixed(2),+p.z.toFixed(2),p.floor];
 const point=q=>q?{id:hospitalTaskId(game,q),kind:q.kind,route:q.route,phase:q.phase,x:q.x,z:q.z,floor:q.floor,title:q.title}:null;
 function tick(){
  const inputs=actors.map(([id,p])=>[id,takeBotInput(p)]);
  if(!hospitalCaseComplete(game.hospital))return;
  const t=time();
  if(began==null){began=t;events.push({time:t,event:"case-complete",plans:hospitalEscapePlans(game.hospital).map(q=>({prep:q.prep.map(point),exit:point(q.exit)}))});}
  const h=game.hospital,assign= hospitalBotAssignmentSnapshot(game),support=hospitalSupportSnapshot(game);
  const routes={progress:h.routeProgress,readyAt:h.routeReadyAt,openings:Object.fromEntries(Object.entries(game.exitOpenings??{}).map(([k,v])=>[k,{open:v.open,elapsed:Math.floor(v.elapsed),owner:v.owner}])),cars:h.cars,trips:Object.fromEntries(Object.entries(h.liftTrips??{}).map(([k,v])=>[k,{mode:v.mode,origin:v.origin,destination:v.destination,started:v.started}]))};
  const gsig=JSON.stringify(routes);if(gsig!==global){global=gsig;events.push({time:t,event:"route-state",...JSON.parse(gsig)});}
  for(const [slot,p] of actors){
   const input=inputs.find(([id])=>slot===id)?.[1];
   if(input?.use){const sig=String(input.use),old=requests.get(slot);if(!old||old.sig!==sig||t-old.time>=1){events.push({time:t,event:"use",slot,use:input.use,goal:point(assign.get(slot)??support.get(slot)),pos:pos(p)});requests.set(slot,{sig,time:t});}}
   const session=game.questWork?.sessions?.[slot],progress=session?game.questWork?.tasks?.[session.id]:null;
   const state={status:p.eliminated?"dead":p.escaped?"escaped":p.downed?"down":"active",lives:p.lives,goal:point(assign.get(slot)??support.get(slot)),session:session?{id:session.id,stage:progress?.stage}:null,opening:p.exitPose?{id:p.exitPose.id}:null,transit:p.transit?{kind:p.transit.kind,car:p.transit.car,origin:p.transit.origin?.floor,end:p.transit.end?.floor}:null,rescue:p.rescuing??null,firstAid:!!p.firstAidPose,vault:p.vault?.wallId??null};
   const sig=JSON.stringify(state);if(previous.get(slot)!==sig){previous.set(slot,sig);events.push({time:t,event:"actor-change",slot,pos:pos(p),...state});}
  }
  if(t+1e-6<next)return;next=t+1;
  for(const [slot,p] of actors){if(p.eliminated||p.escaped)continue;const goal=assign.get(slot)??support.get(slot),q=pos(p);
   const prior=lastPositions.get(slot);events.push({time:t,event:"position",slot,pos:q,goal:point(goal),moved:prior?+(Math.hypot(q[0]-prior[0],q[1]-prior[1])).toFixed(2):null});lastPositions.set(slot,q);}
 }
 return {tick,finish:()=>({caseCompleteAt:began,events})};
}
