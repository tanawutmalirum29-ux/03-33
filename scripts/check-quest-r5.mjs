// Deterministic hostile speedrun survey. The test never sets actor positions,
// inventory, chapter state, clocks or game.result. It supplies the ordinary
// host move/use inputs from the chosen-route pilot, or runs native bot AI.
// It is NOT a human-player benchmark. Every round starts through newGame.
// Full matrix: hospital, all four exits, 1-8 humans, 1-2 hunters, three
// types, two seeds (384); dorm, 1-4 humans, one hunter, 128 seeded rounds.
// Run: node scripts/check-quest-speedrun.mjs --workers=6 --dt=.05
// Replay one fixture: --offset=31 --rounds=1 --workers=1 --dt=.025
import { Worker,isMainThread,parentPort,workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import { newGame,step,removePlayer } from "../src/game.js";
import { makeQuestMetrics } from "./quest-r5-metrics.mjs";
import * as Hospital from "../src/hospital.js";
import * as Story from "../src/story.js";
import * as Bot from "../src/hospital-bot.js";
const {hospitalObjectiveInput,hospitalBotAssignments}=Bot;

const jobs=["runner","medic","blind","guard"],ghosts=["warden","doll","blackout"];
const arg=(key,fallback)=>process.argv.find(a=>a.startsWith("--"+key+"="))?.slice(key.length+3)??fallback;
const bool=(key,defaultValue)=>arg(key,defaultValue?"1":"0")==="1";
const round=(n)=>Math.round(n*100)/100;
const idle=p=>({yaw:p.yaw,pitch:0,forward:0,right:0,run:false,light:false});
function legacyMatrix(){
 const all=[];
 // Interleave both maps so an early interruption still yields mixed data.
 for(let seed=0;seed<2;seed++)for(let count=1;count<=8;count++)for(let route=0;route<4;route++)for(let type=0;type<3;type++)for(let hunters=1;hunters<=2;hunters++){
  const i=all.length;
  all.push({map:"hospital",count,hunters,route,ghostType:ghosts[type],partnerType:ghosts[(type+seed+1)%3],seed:5+seed*119+count*13+route*89+type*7+hunters*23,difficulty:["normal","hard","easy"][(seed+type+route)%3],mode:i%8===0?"disconnect":i%8===1?"interrupt":i%8===2?"invalid":"direct"});
 }
 for(let i=0;i<128;i++){
  const count=1+i%4,type=i%3;
  all.push({map:"dorm",count,hunters:1,route:null,ghostType:ghosts[type],seed:10001+i*31,difficulty:["normal","hard","easy"][Math.floor(i/4)%3],mode:i%8===0?"disconnect":"native"});
 }
 // Round ordering rotates hospital/dorm so every sample has map coverage.
 const ordered=[];let dorm=384;
 for(let i=0;i<384;i++){ordered.push(all[i]);if((i+1)%3===0)ordered.push(all[dorm++]);}
 return ordered.map((row,index)=>({...row,index}));
}
// 384 informed rounds preserve legacy seeds/modes for paired analysis.
// 128 native rounds cover each size × hunter count × nominal route group
// twice. Native chooses its real route; nominal route is a stratification
// label, NOT a forced goal. Both datasets have 512 unique IDs altogether.
function matrix(){
 const old=legacyMatrix().filter(r=>r.map==="hospital");
 const informed=old.map((r,i)=>({...r,index:i,legacyIndex:r.index,pilot:"informed",strategy:"fastest-known"}));
 const native=[];
 for(let seed=0;seed<2;seed++)for(let count=1;count<=8;count++)for(let route=0;route<4;route++)for(let hc=1;hc<=2;hc++){
  const type=(seed+count+route+hc)%3,partner=(type+seed+1)%3;
  native.push({map:"hospital",count,hunters:hc,route,ghostType:ghosts[type],partnerType:ghosts[partner],seed:50001+seed*917+count*113+route*41+hc*17,difficulty:["normal","hard","easy"][(seed+count+route)%3],mode:"native-hospital",pilot:"native",strategy:"game-ai"});
 }
 return [...informed,...native.map((r,i)=>({...r,index:384+i}))];
}
const taskKey=t=>t.item?"item:"+t.item.id:`${t.kind}:${t.floor}:${t.x}:${t.z}:${t.route??""}:${t.phase??""}`;
const missionKey=(game,t)=>Hospital.hospitalTaskId?.(game,t)??taskKey(t);
function estimate(p,t){return Math.hypot(p.x-t.x,p.z-t.z)+35*Math.abs(p.floor-t.floor);}
function hospitalInputs(game,route,dt,strategy="fastest-known"){
 const actors=Object.entries(game.players).filter(([,p])=>!p.eliminated&&!p.downed&&!p.transit);
 const escapes=Hospital.escapeTasks(game.hospital);
 const choice=strategy==="rush"&&escapes.length ? [...escapes].sort((a,b)=>(game.hospital.routeProgress[b.route]||0)-(game.hospital.routeProgress[a.route]||0)||Math.min(...actors.map(([,p])=>estimate(p,a)))-Math.min(...actors.map(([,p])=>estimate(p,b))))[0] : escapes[route];
 const escape=choice;
 const owners=Object.fromEntries(Object.entries(game.questWork?.sessions||{}).map(([slot,session])=>[session.id,slot]));
 const options=actors.map(([slot,p])=>{
  const current=Hospital.currentTasks(game,p),goal=current.length?current:escape?[escape]:[];
  // The chapter and known route are public. Prioritize own carried fuse
  // and remaining non-overlapping tasks using nearest legitimate route.
  const owned=t=>String(owners[Hospital.hospitalTaskId?.(game,t)])===String(slot);
  const available=t=>owners[Hospital.hospitalTaskId?.(game,t)]==null||owned(t);
  return {slot,p,goals:goal.filter(available).sort((a,b)=>Number(owned(b))-Number(owned(a))||Number(b.kind==="panel"&&p.items.some(i=>i.type==="fuse"))-Number(a.kind==="panel"&&p.items.some(i=>i.type==="fuse"))||estimate(p,a)-estimate(p,b))};
 });
 // Allow the nearest available player to claim each unique stage task,
 // while multiple carriers can still approach the shared fuse panel.
 options.sort((a,b)=>(a.goals[0]?estimate(a.p,a.goals[0]):Infinity)-(b.goals[0]?estimate(b.p,b.goals[0]):Infinity));
 const assigned=new Set(),input={},noTask=[],goalsBySlot=new Map(),supportBySlot=new Map();
 for(const {slot,p,goals} of options){
  const pick=goals.find(t=>!assigned.has(missionKey(game,t))||t.kind==="panel"&&p.items.some(i=>i.type==="fuse"));
  if(!pick)noTask.push(slot);
  else {assigned.add(missionKey(game,pick));goalsBySlot.set(slot,pick);}
  input[slot]=hospitalObjectiveInput(game,Number(slot),p,pick,dt);
 }
 // Stress-only formation: unassigned standing teammates actively follow a
 // real assigned ally via legal movement, allowing natural coordinated
 // defensive opportunities. Never change any actor position directly.
 if(strategy==="group"&&actors.length>=2){
  const leader=options.find(o=>goalsBySlot.has(o.slot))??options[0];
  if(leader)for(const {slot,p} of options){
    if(slot===leader.slot||p.questPose||p.transit||p.downed||p.eliminated)continue;
    const q=leader.p;
    const angle=(Number(slot)+1)*Math.PI/4;
    const guard={x:q.x+Math.cos(angle)*1.2,z:q.z+Math.sin(angle)*1.2,floor:q.floor,kind:"guard"};
    goalsBySlot.delete(slot);if(!noTask.includes(slot))noTask.push(slot);
    supportBySlot.set(slot,{kind:"escort"});
    input[slot]=hospitalObjectiveInput(game,Number(slot),p,guard,dt);
  }
 }
 const legal=new Set(options.flatMap(o=>o.goals.map(t=>missionKey(game,t))));
 return {input,noTask,goalsBySlot,supportBySlot,legalCount:legal.size};
}
function projection(game){
 const h=game.hospital;
 return {stage:game.stage,chapter:h?.chapter,done:h?.done?.length||0,log:h?.log?.length||0,installed:game.installed,rung:game.rung,found:game.found?.filter(Boolean).length||0,sent:game.sent?.filter(Boolean).length||0,water:game.water?.filter(Boolean).length||0,clues:game.investigation?.records?.length||0,routes:JSON.stringify(h?.routeProgress??{}),ready:JSON.stringify(h?.routeReadyAt??{}),result:game.result};
}
function activeWorkers(game){
 // Supported core state contract: per-player quest work, possibly a map of
 // host sessions. We deliberately *read* only; no reflection-based writes.
 return Object.values(game.players).filter(p=>p.questPose||p.questWork||p.quest||p.questSession);
}
function coreReport(game){
 return game.questWork??game.questState??game.quests??null;
}
export function simulate(spec,{dt=.05,quest=true,limitSeconds=null}={}){
 const {map,count,hunters:huntersCount,route,ghostType,partnerType,seed,difficulty,mode,index,attritionChapter,strategy="fastest-known"}=spec;
 let rnd=seed>>>0;const old=Math.random;
 Math.random=()=>((rnd=(Math.imul(rnd,1664525)+1013904223)>>>0)/4294967296);
 const started=performance.now();
 try{
  const slots=Array.from({length:count},(_,i)=>i),careers=Object.fromEntries(slots.map(i=>[i,jobs[(i+seed)%jobs.length]]));
  const nativeHospital=mode==="native-hospital"||spec.pilot==="native",native=map==="dorm"||nativeHospital;
  const game=newGame(slots,{map,difficulty,careers,ghostType,botSlots:native?slots:[],investigation:map==="dorm",rescuePilot:true,questEnabled:quest,
    ...(huntersCount===2?{secondGhost:{slot:null,type:partnerType,perk:"lightborn"}}:{})});
  if(quest&&!game.questEnabled)throw new Error("questEnabled integration absent; run --quest=0 only for explicit legacy comparison");
  const metrics=makeQuestMetrics(game,dt);
  let elapsed=0,activeTime=0,personTime=0,checkpointReadySeconds=0,checkpointWorkingSeconds=0,acceptedWorkPersonSeconds=0,takeovers=0,canceled=0,peakConcurrency=0,peakWorkingConcurrency=0,maxAvailableTasks=0,availableTaskSamples=0,availableTaskSum=0,idleNoTask=0,unassignedTime=0,readyWait=0,gateOnlySeconds=0,routeCountdownSeconds=0,caseSeconds=null,routeOpenedSeconds=null,firstHit=null,activeHunter=false,disconnects=0,activeDisconnects=0,interrupts=0,actualInterrupts=0,nextInterrupt=48,ownInvalid=0,invalidAdvances=0,peakClustering=0,peakFloorPopulation=0,clusterSamples=0,clusterSum=0,standingPersonSeconds=0,attritionAt=null,attritionEligibleAt=null,attritionActualChapter=null,attritionRetained=null,attritionRemoved=0,attritionAliveBefore=0,attritionTakeovers=0,releasedItemViolations=0,destroyedFlashlights=0;
  const floorTime={},exactFloorSeconds={},chapterProgress=[],chapterCounters={},releasedIds=new Map(),recoveredIds=new Set(),steps=Math.ceil((limitSeconds??game.seconds)/dt)+10;
  const originalCount=Object.keys(game.players).length;
  const initializedTotal=game.hospital?Hospital.caseTotal(game.hospital):null;
  const authoredFloorCounts={};
  if(game.hospital)for(let c=0;c<Hospital.chapters.length;c++)for(const task of Hospital.caseChapter(game.hospital,c))authoredFloorCounts[task.floor]=(authoredFloorCounts[task.floor]||0)+1;
  const lastOwner=new Map(),taskTimings=new Map(),workFloorSeconds={};
  let observedRoute=route;
  let lastCommitAt=0,longestPreCaseStall=0,longestRouteStall=0;
  let before=JSON.stringify(projection(game));
  for(let frame=0;!game.result&&frame<steps;frame++){
   const t=frame*dt;
   // Native smoke executes hospitalBotInput internally through botSlots.
   // Observe the same host-private allocation ahead of the tick; it only
   // caches reservations, never modifies authoritative actor/game state.
   const nativeReservations=nativeHospital?(Bot.hospitalBotAssignmentSnapshot?.(game)??hospitalBotAssignments(game)):null;
   const nativeSupport=nativeHospital?(Bot.hospitalSupportSnapshot?.(game)??new Map()):null;
   const nativeUnassigned=nativeHospital?Object.entries(game.players).filter(([slot,p])=>!p.eliminated&&!p.downed&&!p.transit&&!nativeReservations.has(slot)).map(([slot])=>slot):[];
   const {input:inputs,noTask,goalsBySlot,supportBySlot,legalCount}=native?{input:{},noTask:nativeUnassigned,goalsBySlot:nativeReservations??new Map(),supportBySlot:nativeSupport??new Map(),legalCount:null}:hospitalInputs(game,route,dt,strategy);
   // Separate attrition scenarios: an eight-player case remains fixed,
   // even if seven teammates disconnect after a chosen completed chapter.
   // Retain the healthiest surviving actor; no teleport/inventory edit.
   if(mode==="attrition"&&game.hospital&&attritionAt==null&&game.hospital.chapter>=attritionChapter){
    const alive=Object.entries(game.players).filter(([,p])=>!p.eliminated);
    const retained=alive.sort((a,b)=>Number(!b[1].downed)-Number(!a[1].downed)||(b[1].lives??0)-(a[1].lives??0)||Number(!!game.questWork?.sessions?.[b[0]])-Number(!!game.questWork?.sessions?.[a[0]])||b[1].items.length-a[1].items.length)[0];
    if(attritionEligibleAt==null)attritionEligibleAt=t;
    const activeOther=retained&&Object.keys(game.questWork?.sessions||{}).some(slot=>slot!==retained[0]);
    // Prefer interruption while at least one departing teammate owns a
    // real session; fall back after 25s so this is still natural attrition.
    if(retained&&(activeOther||t-attritionEligibleAt>=25||game.hospital.chapter>attritionChapter)){
      attritionAt=round(t);attritionActualChapter=game.hospital.chapter;attritionRetained=Number(retained[0]);attritionAliveBefore=alive.length;
      for(const slot of Object.keys(game.players))if(slot!==retained[0]){
        if(game.questWork?.sessions?.[slot])activeDisconnects++;
        const leaving=game.players[slot],items=!leaving.eliminated?[...leaving.items]:[];
        metrics.removal(slot,"attrition",t);
        removePlayer(game,Number(slot));delete inputs[slot];disconnects++;attritionRemoved++;
        for(const item of items){
          if(item.type==="light"){destroyedFlashlights++;if(game.drops.some(drop=>drop.item.id===item.id))releasedItemViolations++;continue;}
          releasedIds.set(item.id,item.type);
          if(!game.drops.some(drop=>drop.item.id===item.id))releasedItemViolations++;
        }
      }
    }
   }
   // Deterministic, ordinary disconnection path. Never mutate inventory.
   if(mode==="disconnect"&&count>=2&&!disconnects&&t>=120){
    const at=Object.entries(game.players).filter(([slot,p])=>Number(slot)!==0&&!p.eliminated).sort((a,b)=>Number(!!(b[1].questPose||b[1].questWork))-Number(!!(a[1].questPose||a[1].questWork)))[0];
    if(at&&(game.questWork?.sessions?.[at[0]]||t>=180)){
      if(game.questWork?.sessions?.[at[0]])activeDisconnects++;
      const leaving=game.players[at[0]],items=!leaving.eliminated?[...leaving.items]:[];
      metrics.removal(at[0],"disconnect",t);
      removePlayer(game,Number(at[0]));delete inputs[at[0]];disconnects++;
      for(const item of items){if(item.type==="light"){destroyedFlashlights++;if(game.drops.some(drop=>drop.item.id===item.id))releasedItemViolations++;continue;}releasedIds.set(item.id,item.type);if(!game.drops.some(drop=>drop.item.id===item.id))releasedItemViolations++;}
    }
   }
   let interruptSlot=null;
   if(mode==="interrupt"&&!native&&t>=nextInterrupt){
    const at=Object.entries(game.players).find(([slot,p])=>inputs[slot]&&game.questWork?.sessions?.[slot]);
    if(at){interruptSlot=at[0];inputs[at[0]]={...idle(at[1]),forward:.7,right:.2,use:false};interrupts++;nextInterrupt=t+48;}
   }
   let invalid=false;
   // Invalid request is a different test from normal input: do not allow
   // accidental valid use from another actor on the same step when
   // attributing this packet's effect. No positions or quest fields touched.
   if(mode==="invalid"&&!native&&frame%Math.round(41/dt)===20){
    for(const [slot,p] of Object.entries(game.players))inputs[slot]={...idle(p),use:"quest:invalid:" + seed};
    ownInvalid++;invalid=true;
   }
   const prev=projection(game),prevSessions=Object.entries(game.questWork?.sessions||{}).map(([slot,s])=>({slot,id:s.id,work:s.work??null,stage:game.questWork.tasks[s.id]?.stage}));
   const measuredBefore=metrics.before();
   step(game,inputs,dt);elapsed=(frame+1)*dt;
   const next=projection(game);
   // Native telemetry reads the actual cache generated by hospitalBotInput
   // this step; never invokes the planner a second time on the latest game.
   const observedGoals=nativeHospital?(Bot.hospitalBotAssignmentSnapshot?.(game)??goalsBySlot):goalsBySlot;
   const observedSupport=nativeHospital?(Bot.hospitalSupportSnapshot?.(game)??supportBySlot):supportBySlot;
   const observedNoTask=nativeHospital?Object.entries(game.players).filter(([slot,p])=>!p.eliminated&&!p.downed&&!p.transit&&!observedGoals.has(slot)).map(([slot])=>slot):noTask;
   if(interruptSlot!=null&&!game.questWork?.sessions?.[interruptSlot])actualInterrupts++;
   // Independently compare quest/checkpoint progress, not elapsed time or
   // legitimate automatic combat/room effects.
   if(invalid && (next.log>prev.log||next.installed>prev.installed||next.rung>prev.rung||next.routes!==prev.routes||next.result==="won"))invalidAdvances++;
   if(game.hospital){
    if(nativeHospital||strategy==="rush"){
      const plans=Hospital.hospitalEscapePlans(game.hospital);
      const wonRoute=plans.findIndex(plan=>plan.name===game.hospital.escape);
      const started=Object.keys(game.hospital.routeReadyAt||{}).map(Number).sort((a,b)=>game.hospital.routeReadyAt[a]-game.hospital.routeReadyAt[b])[0];
      const progress=Object.keys(game.hospital.routeProgress||{}).map(Number).sort((a,b)=>game.hospital.routeProgress[b]-game.hospital.routeProgress[a])[0];
      observedRoute=wonRoute>=0?wonRoute:started??progress??route;
    }
    if(caseSeconds===null&&Hospital.hospitalCaseComplete(game.hospital))caseSeconds=elapsed;
    if(routeOpenedSeconds===null&&game.hospital.routeReadyAt?.[observedRoute]!=null)routeOpenedSeconds=elapsed;
    if(game.hospital.routeReadyAt?.[observedRoute]!=null){
      if(game.hospital.liftClock<game.hospital.routeReadyAt[observedRoute]){readyWait+=dt;routeCountdownSeconds+=dt;}
      else if(quest&&game.elapsedPlay<(Hospital.MINIMUM_ESCAPE_SECONDS??0)){readyWait+=dt;gateOnlySeconds+=dt;}
    }
   }else if(game.stage==="exit"){
    if(caseSeconds===null)caseSeconds=elapsed;
    if(quest&&game.elapsedPlay<(Story.DORM_MIN_WIN_SECONDS??0)){readyWait+=dt;gateOnlySeconds+=dt;}
   }
   const readyAt=game.hospital?.routeReadyAt?.[observedRoute];
   const routeCountdown=readyAt!=null&&game.hospital.liftClock<readyAt;
   const routeGateOnly=readyAt!=null&&!routeCountdown&&quest&&game.elapsedPlay<(Hospital.MINIMUM_ESCAPE_SECONDS??0);
   metrics.after(measuredBefore,{elapsed,goalsBySlot:observedGoals,supportBySlot:observedSupport,noTask:observedNoTask,legalCount,routeGateOnly,routeCountdown});
   const progressing=activeWorkers(game);
   const sessions=game.questWork?.sessions||{};
   let committed=false;
   for(const [slot,s] of Object.entries(sessions)){
    if(lastOwner.has(s.id)&&lastOwner.get(s.id)!==slot){takeovers++;if(attritionAt!=null)attritionTakeovers++;}
    lastOwner.set(s.id,slot);
    const task=game.questWork.tasks[s.id],p=game.players[slot],rec=taskTimings.get(s.id)??{id:s.id,type:task.spec.type,floor:task.spec.floor,nominalSeconds:task.spec.seconds,firstAt:elapsed,doneAt:null,workSeconds:0,readySeconds:0,creditedSeconds:0,owners:new Set(),cancels:0};
    rec.owners.add(slot);
    if(p?.questPose?.phase==="working"){rec.workSeconds+=dt;workFloorSeconds[rec.floor]=(workFloorSeconds[rec.floor]||0)+dt;}
    else if(p?.questPose?.phase==="ready")rec.readySeconds+=dt;
    taskTimings.set(s.id,rec);
   }
   for(const {slot,id,work,stage} of prevSessions){
    const rec=taskTimings.get(id),task=game.questWork?.tasks?.[id];
    if(work!=null&&task){
      const completed=task.stage>stage;
      const delta=completed?Math.max(0,task.spec.seconds/task.checkpoints.length-work):sessions[slot]?.id===id?Math.max(0,(sessions[slot].work||0)-work):0;
      acceptedWorkPersonSeconds+=delta;if(rec)rec.creditedSeconds+=delta;
    }
    if(sessions[slot]?.id!==id){
      if(task?.done){if(rec)rec.doneAt=elapsed;committed=true;}
      else {canceled++;if(rec)rec.cancels++;}
    }
   }
   if(committed||next.log>prev.log||next.clues>prev.clues||next.installed>prev.installed||next.routes!==prev.routes){
    if(caseSeconds===null)longestPreCaseStall=Math.max(longestPreCaseStall,elapsed-lastCommitAt);
    else if(routeOpenedSeconds===null)longestRouteStall=Math.max(longestRouteStall,elapsed-lastCommitAt);
    lastCommitAt=elapsed;
   }
   if(progressing.length)activeTime+=dt;
   if(progressing.some(p=>p.questPose?.phase==="working"))checkpointWorkingSeconds+=dt;
   if(progressing.some(p=>p.questPose?.phase==="ready"))checkpointReadySeconds+=dt;
   personTime+=progressing.length*dt;peakConcurrency=Math.max(peakConcurrency,progressing.length);peakWorkingConcurrency=Math.max(peakWorkingConcurrency,progressing.filter(p=>p.questPose?.phase==="working").length);
   let frameUnassigned=0,frameIdle=0;
   if(map==="dorm"){
    const waiting=Object.entries(game.players).filter(([,p])=>!p.eliminated&&!p.downed&&["stay","escort"].includes(p.botTask?.kind)).map(([slot])=>slot);
    frameUnassigned=waiting.length;frameIdle=waiting.filter(slot=>(game.players[slot]?.motion??0)<.1).length;
   }else if(observedNoTask.length){frameUnassigned=observedNoTask.length;frameIdle=observedNoTask.filter(slot=>(game.players[slot]?.motion??0)<.1).length;}
   unassignedTime+=frameUnassigned*dt;idleNoTask+=frameIdle*dt;
   const living=Object.values(game.players).filter(p=>!p.eliminated&&!p.downed);
   standingPersonSeconds+=living.length*dt;
   for(const p of living)exactFloorSeconds[p.floor]=(exactFloorSeconds[p.floor]||0)+dt;
   if(releasedIds.size)for(const p of living)for(const item of p.items)if(releasedIds.has(item.id))recoveredIds.add(item.id);
   // The actual chapter's active work and no-assignment clocks stay distinct
   // from navigation and later route wait; availability sampled once/sec.
   const chapter=game.hospital&&prev.chapter<Hospital.chapters.length?prev.chapter:null;
   const ch=chapter==null?null:(chapterCounters[chapter]??={observedSeconds:0,standingPersonSeconds:0,unassignedPersonSeconds:0,idleNoTaskPersonSeconds:0,workingPersonSeconds:0,peakWorking:0,availabilitySamples:0,availableSum:0,peakAvailable:0});
   if(ch){const working=progressing.filter(p=>p.questPose?.phase==="working").length;ch.observedSeconds+=dt;ch.standingPersonSeconds+=living.length*dt;ch.unassignedPersonSeconds+=frameUnassigned*dt;ch.idleNoTaskPersonSeconds+=frameIdle*dt;ch.workingPersonSeconds+=working*dt;ch.peakWorking=Math.max(ch.peakWorking,working);}
   if(frame%Math.max(1,Math.round(1/dt))===0){
    const counts={};
    for(const p of living){counts[p.floor]=(counts[p.floor]||0)+1;floorTime[p.floor]=(floorTime[p.floor]||0)+1;}
    peakFloorPopulation=Math.max(peakFloorPopulation,0,...Object.values(counts));
    if(t>10&&living.length){const cluster=Math.max(0,...living.map(p=>living.filter(q=>p.floor===q.floor&&Math.hypot(p.x-q.x,p.z-q.z)<3).length));peakClustering=Math.max(peakClustering,cluster);clusterSamples++;clusterSum+=cluster;}
    if(game.hospital){const count=new Set(living.flatMap(p=>Hospital.currentTasks(game,p).map(t=>missionKey(game,t)))).size;availableTaskSamples++;availableTaskSum+=count;maxAvailableTasks=Math.max(maxAvailableTasks,count);if(ch){ch.availabilitySamples++;ch.availableSum+=count;ch.peakAvailable=Math.max(ch.peakAvailable,count);}}
   }
   const after=JSON.stringify(next);
   if(after!==before){
    if(prev.stage!==next.stage||prev.chapter!==next.chapter)chapterProgress.push({stage:next.stage,chapter:next.chapter,seconds:round(elapsed),log:next.log});
    before=after;
   }
   activeHunter ||= game.ghost.active;
   if(firstHit===null&&(game.ghost.catches||game.partner?.catches))firstHit=elapsed;
  }
  if(caseSeconds===null)longestPreCaseStall=Math.max(longestPreCaseStall,elapsed-lastCommitAt);
  else if(routeOpenedSeconds===null)longestRouteStall=Math.max(longestRouteStall,elapsed-lastCommitAt);
  const timing=[...taskTimings.values()].map(({owners,workSeconds,readySeconds,creditedSeconds,firstAt,doneAt,...other})=>({...other,owners:[...owners],workSeconds:round(workSeconds),readySeconds:round(readySeconds),creditedSeconds:round(creditedSeconds),firstAt:round(firstAt),doneAt:doneAt==null?null:round(doneAt),wallSeconds:doneAt==null?null:round(doneAt-firstAt)}));
  const won=game.result==="won",minimum=game.hospital?(Hospital.MINIMUM_ESCAPE_SECONDS??0):(Story.DORM_MIN_WIN_SECONDS??0);
  const noEarlyWin=!won||!quest||(elapsed+dt>=minimum&&(game.elapsedPlay??elapsed)+1e-7>=minimum);
  const legitimateWin=!won||(game.hospital?Hospital.hospitalCaseComplete(game.hospital):game.stage==="exit"&&game.installed===2&&game.rung===game.order.length&&game.sent.every(Boolean)&&game.water.every(Boolean));
  const expectedRoute=game.hospital?(Hospital.hospitalEscapePlans?.(game.hospital)??Hospital.escapePlans)[observedRoute]:null;
  const completedRoute=!won||!game.hospital||game.hospital.escape===expectedRoute.name&&game.hospital.routeProgress[observedRoute]===expectedRoute.prep.length&&game.hospital.routeReadyAt[observedRoute]!=null&&game.hospital.liftClock+1e-7>=game.hospital.routeReadyAt[observedRoute];
  const expectedTotal=game.hospital&&quest?22+6*(count-1):initializedTotal;
  const graphCheck=()=>{
    if(!game.hospital||!Hospital.hospitalDependencyTasks)return 0;
    const nodes=Hospital.hospitalDependencyTasks(game.hospital),seen=new Set();
    let violations=0;
    for(const [c,i] of game.hospital.log){
      const node=nodes.find(n=>n.chapter===c&&n.index===i);
      if(!node){violations++;continue;}
      if(seen.has(node.id)||node.requires.some(id=>!seen.has(id)))violations++;
      seen.add(node.id);
    }
    return violations;
  };
  const observation=metrics.finish(graphCheck);
  return {...spec,observation,roundOutcome:game.roundOutcome??null,quest,dt,result:game.result||"unfinished",reason:game.lossReason??null,elapsed:round(elapsed),engineElapsed:round(game.elapsedPlay??elapsed),clockRemaining:round(game.seconds),
   actualTotal:initializedTotal,finalTotal:game.hospital?Hospital.caseTotal(game.hospital):null,expectedTotal,totalStable:!game.hospital||Hospital.caseTotal(game.hospital)===initializedTotal,caseDone:game.hospital?.log.length??game.investigation?.records.length??null,caseSeconds:caseSeconds==null?null:round(caseSeconds),routeOpenedSeconds:routeOpenedSeconds==null?null:round(routeOpenedSeconds),route:spec.route,actualRoute:observedRoute,escape:game.hospital?.escape??null,routeSteps:game.hospital?.routeProgress?.[observedRoute]??null,
   activeHunter,firstHit:firstHit==null?null:round(firstHit),catches:[game.ghost,game.partner].filter(Boolean).map(g=>g.catches),rescue:game.rescueStats??null,
   activeSeconds:round(activeTime),activePersonSeconds:round(personTime),acceptedWorkPersonSeconds:round(acceptedWorkPersonSeconds),checkpointWorkingSeconds:round(checkpointWorkingSeconds),checkpointReadySeconds:round(checkpointReadySeconds),takeovers,canceled,readyWaitSeconds:round(readyWait),gateOnlySeconds:round(gateOnlySeconds),routeCountdownSeconds:round(routeCountdownSeconds),idleNoTaskPersonSeconds:round(idleNoTask),unassignedPersonSeconds:round(unassignedTime),peakConcurrency,peakWorkingConcurrency,maxAvailableTasks,meanAvailableTasks:availableTaskSamples?round(availableTaskSum/availableTaskSamples):null,peakClustering,meanCluster:clusterSamples?round(clusterSum/clusterSamples):null,peakFloorPopulation,floorPersonSamples:floorTime,floorPersonSeconds:Object.fromEntries(Object.entries(exactFloorSeconds).map(([f,t])=>[f,round(t)])),standingPersonSeconds:round(standingPersonSeconds),idleNoTaskFraction:standingPersonSeconds?round(idleNoTask/standingPersonSeconds):0,authoredFloorCounts,workFloorSeconds:Object.fromEntries(Object.entries(workFloorSeconds).map(([f,t])=>[f,round(t)])),taskTimings:timing,longestPreCaseStall:round(longestPreCaseStall),longestRouteStall:round(longestRouteStall),
   disconnects,activeDisconnects,interrupts,actualInterrupts,ownInvalid,invalidAdvances,originalCount,attritionAt,attritionActualChapter,attritionRetained,attritionAliveBefore,attritionRemoved,attritionTakeovers,releasedItems:releasedIds.size,releasedQuestItems:[...releasedIds.values()].filter(t=>!["light","ward"].includes(t)).length,recoveredReleasedItems:recoveredIds.size,recoveredQuestItems:[...recoveredIds].filter(id=>!["light","ward"].includes(releasedIds.get(id))).length,releasedItemViolations,destroyedFlashlights,remainingCount:Object.keys(game.players).length,noEarlyWin,legitimateWin,completedRoute,chapterProgress,chapterCounters:Object.fromEntries(Object.entries(chapterCounters).map(([c,v])=>[c,{...Object.fromEntries(Object.entries(v).map(([k,n])=>[k,round(n)])),meanAvailable:v.availabilitySamples?round(v.availableSum/v.availabilitySamples):null}])),coreStateKeys:Object.keys(coreReport(game)||{}),runtimeMs:round(performance.now()-started)};
 }finally{Math.random=old;}
}
function observationStats(rows){
 const maps={timeCategories:{},idleReasons:{},supportIntentTime:{},observedSupportEffects:{},hostEvents:{}},floor={},chapter={},phase={},combat={},group={};
 const add=(dst,src)=>{for(const [key,value] of Object.entries(src||{}))if(Number.isFinite(value))dst[key]=(dst[key]||0)+value;};
 let totalStanding=0,errors=0,sessionViolations=0,dependencyViolations=0,allHuntersActive=0,maxLock=0,maxGroup=0,hitEvents=0,takeoverEvents=0,removalEvents=0,hostOverflow=0;
 for(const r of rows){const o=r.observation;if(!o)continue;
  for(const [key,dst] of Object.entries(maps))add(dst,o[key]);
  for(const [key,v] of Object.entries(o.floorCategories||{}))add(floor[key]??={},v);
  for(const [key,v] of Object.entries(o.chapterCategories||{}))add(chapter[key]??={},v);
  for(const [key,v] of Object.entries(o.phaseCategories||{}))add(phase[key]??={},v);
  add(combat,o.combat);add(group,o.group);
  totalStanding+=o.standingPersonSecondsObserved;errors+=o.categoryBalanceError;sessionViolations+=o.sessionViolations;dependencyViolations+=o.dependencyViolations;
  if(o.hunterActivity?.length===r.hunters&&o.hunterActivity.every(g=>g.activeSeconds>0))allHuntersActive++;
  maxLock=Math.max(maxLock,o.combat?.maxContinuousLockSeconds||0);maxGroup=Math.max(maxGroup,o.group?.largestAfterSpawn||0);
  hitEvents+=o.hitEvents?.length||0;takeoverEvents+=o.takeoverEvents?.length||0;removalEvents+=o.removalEvents?.length||0;hostOverflow+=o.hostEventOverflow||0;
 }
 const avg=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,round(v/Math.max(1,rows.length))]));
 return {meanCategorySeconds:avg(maps.timeCategories),categoryShare:Object.fromEntries(Object.entries(maps.timeCategories).map(([k,v])=>[k,totalStanding?round(100*v/totalStanding):0])),meanIdleReasons:avg(maps.idleReasons),meanSupportIntentTime:avg(maps.supportIntentTime),actualSupportEffects:maps.observedSupportEffects,hostEvents:maps.hostEvents,
  meanFloorCategories:Object.fromEntries(Object.entries(floor).map(([k,v])=>[k,avg(v)])),meanChapterCategories:Object.fromEntries(Object.entries(chapter).map(([k,v])=>[k,avg(v)])),meanPhaseCategories:Object.fromEntries(Object.entries(phase).map(([k,v])=>[k,avg(v)])),
  combatTotals:combat,maxContinuousLockSeconds:maxLock,groupTotals:group,groupLargest:maxGroup,groupPersonFraction:group.personSeconds?round(100*group.nearPersonSeconds/group.personSeconds):0,fourGroupPersonFraction:group.personSeconds?round(100*group.near4PersonSeconds/group.personSeconds):0,
  allHuntersActive,categoryBalanceError:round(errors),sessionViolations,dependencyViolations,hitEvents,takeoverEvents,removalEvents,hostEventOverflow:hostOverflow};
}
function stats(rows){
 const floorCounts={};for(const r of rows)for(const [floor,sec] of Object.entries(r.floorPersonSeconds||{}))floorCounts[floor]=(floorCounts[floor]||0)+sec;
 const times=rows.filter(r=>r.result==="won").map(r=>r.elapsed).sort((a,b)=>a-b);
 const mean=a=>a.length?round(a.reduce((s,x)=>s+x,0)/a.length):null;
 const mid=times.length%2?times[(times.length-1)/2]:(times[times.length/2-1]+times[times.length/2])/2;
 return {observation:observationStats(rows),rounds:rows.length,wins:times.length,losses:rows.filter(r=>r.result==="lost").length,unfinished:rows.filter(r=>r.result==="unfinished").length,activeHunters:rows.filter(r=>r.activeHunter).length,earliestWinSeconds:times[0]??null,meanWinSeconds:mean(times),medianWinSeconds:times.length?round(mid):null,meanElapsedSeconds:mean(rows.map(r=>r.elapsed)),
   meanActiveSeconds:mean(rows.map(r=>r.activeSeconds)),meanActivePersonSeconds:mean(rows.map(r=>r.activePersonSeconds)),meanAcceptedWorkPersonSeconds:mean(rows.map(r=>r.acceptedWorkPersonSeconds)),meanWaitSeconds:mean(rows.map(r=>r.readyWaitSeconds)),meanGateOnlySeconds:mean(rows.map(r=>r.gateOnlySeconds)),winnerMeanGateOnlySeconds:mean(rows.filter(r=>r.result==="won").map(r=>r.gateOnlySeconds)),gateOver60:rows.filter(r=>r.gateOnlySeconds>60).length,gateOver120:rows.filter(r=>r.gateOnlySeconds>120).length,maxGateOnlySeconds:Math.max(0,...rows.map(r=>r.gateOnlySeconds)),meanRouteCountdownSeconds:mean(rows.map(r=>r.routeCountdownSeconds)),meanCheckpointWorkingSeconds:mean(rows.map(r=>r.checkpointWorkingSeconds)),meanCheckpointReadySeconds:mean(rows.map(r=>r.checkpointReadySeconds)),takeovers:rows.reduce((n,r)=>n+r.takeovers,0),canceled:rows.reduce((n,r)=>n+r.canceled,0),meanNoTaskPersonSeconds:mean(rows.map(r=>r.idleNoTaskPersonSeconds)),meanUnassignedPersonSeconds:mean(rows.map(r=>r.unassignedPersonSeconds)),meanStandingPersonSeconds:mean(rows.map(r=>r.standingPersonSeconds)),meanIdleFraction:mean(rows.map(r=>r.idleNoTaskFraction)),meanFloorPersonSeconds:Object.fromEntries(Object.entries(floorCounts).map(([f,seconds])=>[f,round(seconds/Math.max(1,rows.length))])),meanPreCaseStall:mean(rows.map(r=>r.longestPreCaseStall)),meanRouteStall:mean(rows.map(r=>r.longestRouteStall)),peakConcurrency:Math.max(0,...rows.map(r=>r.peakConcurrency)),peakWorkingConcurrency:Math.max(0,...rows.map(r=>r.peakWorkingConcurrency)),maxAvailableTasks:Math.max(0,...rows.map(r=>r.maxAvailableTasks)),meanClustering:mean(rows.filter(r=>r.meanCluster!=null).map(r=>r.meanCluster)),peakClustering:Math.max(0,...rows.map(r=>r.peakClustering)),
   actualTotals:[...new Set(rows.map(r=>r.actualTotal))],expectedTotals:[...new Set(rows.map(r=>r.expectedTotal))],rescues:rows.reduce((n,r)=>n+(r.rescue?.saved||0),0),disconnects:rows.reduce((n,r)=>n+r.disconnects,0),activeDisconnects:rows.reduce((n,r)=>n+r.activeDisconnects,0),interrupts:rows.reduce((n,r)=>n+r.interrupts,0),actualInterrupts:rows.reduce((n,r)=>n+r.actualInterrupts,0),invalidAttempts:rows.reduce((n,r)=>n+r.ownInvalid,0),invalidAdvances:rows.reduce((n,r)=>n+r.invalidAdvances,0),
   earlyWins:rows.filter(r=>!r.noEarlyWin).length,illegalWins:rows.filter(r=>!r.legitimateWin||!r.completedRoute).length,totalMismatches:rows.filter(r=>r.actualTotal!==r.expectedTotal||!r.totalStable).length,attritionReached:rows.filter(r=>r.attritionAt!=null).length,attritionWins:rows.filter(r=>r.attritionAt!=null&&r.result==="won").length,releasedItems:rows.reduce((n,r)=>n+r.releasedItems,0),releasedQuestItems:rows.reduce((n,r)=>n+r.releasedQuestItems,0),recoveredQuestItems:rows.reduce((n,r)=>n+r.recoveredQuestItems,0),releasedItemViolations:rows.reduce((n,r)=>n+r.releasedItemViolations,0)};
}
function group(rows,key){return Object.fromEntries([...new Set(rows.map(key))].map(k=>[k,stats(rows.filter(r=>key(r)===k))]));}
if(!isMainThread){
 // Work queue, not static shards: a fast dorm/replayed scenario immediately
 // takes the next hospital row so no workers idle merely because maps differ.
 parentPort.on("message",spec=>{
  if(spec===null){parentPort.close();return;}
  try{parentPort.postMessage({row:simulate(spec,workerData.options)});}
  catch(e){parentPort.postMessage({error:String(e.stack),spec});}
 });
 parentPort.postMessage({ready:true});
}else if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
 const dt=Number(arg("dt",".05")),threads=Number(arg("workers",Math.min(6,availableParallelism()))),offset=Number(arg("offset","0")),n=Number(arg("rounds","512")),quest=bool("quest",true);
 const teamFilter=arg("teams","1,2,3,4,5,6,7,8").split(",").map(Number),routeFilter=arg("routes","0,1,2,3").split(",").map(Number);
 let pool=matrix().filter(m=>teamFilter.includes(m.count)&&routeFilter.includes(m.route));
 const pilots=arg("pilots","informed,native").split(",");
 pool=pool.filter(m=>pilots.includes(m.pilot));
 if(bool("baseline-match",false)){
  const old=legacyMatrix().filter(m=>m.map==="hospital"&&[1,4,7,8].includes(m.count));
  const groups=new Map();
  for(const s of old){const key=s.count+":"+s.route;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);}
  pool=[...groups.values()].map(group=>group[(group[0].count+3*(group[0].route??0))%group.length]).map(o=>matrix().find(x=>x.legacyIndex===o.index));
 }
 const attritionSpecs=()=>{
  const all=legacyMatrix().filter(m=>m.map==="hospital");
  return [4,7,9].flatMap((chapter,stage)=>[0,1,2,3].flatMap(route=>[0,1].map(variant=>{
    const hc=1+variant,type=ghosts[(route+stage+variant)%3];
    const spec=all.filter(s=>s.count===8&&s.hunters===hc&&s.route===route&&s.ghostType===type)[(route+stage+variant)%2];
    return {...spec,index:1000+stage*8+route*2+variant,legacyIndex:spec.index,mode:"attrition",pilot:"informed",strategy:"fastest-known",attritionChapter:chapter,suite:"attrition"};
  })));
 };
 const pairedSpecs=()=>[4,7].map(chapter=>({index:1300+chapter,map:"hospital",count:8,hunters:1,route:0,ghostType:"warden",partnerType:"doll",seed:132,difficulty:"normal",mode:"attrition",pilot:"informed",strategy:"fastest-known",attritionChapter:chapter,suite:"paired"}));
 const stressSpecs=()=>{
  const all=matrix().filter(s=>s.pilot==="informed");
  return ["rush","group","invalid"].flatMap((strategy,kind)=>[0,1,2,3].flatMap(route=>[0,1].map(variant=>{
    const count=strategy==="group"?[4,8][variant]:[1,8][variant],hc=variant+1,type=ghosts[(kind+route+variant)%3];
    const spec=all.filter(s=>s.count===count&&s.route===route&&s.hunters===hc&&s.ghostType===type)[(kind+route)%2];
    return {...spec,index:1400+kind*8+route*2+variant,mode:strategy==="invalid"?"invalid":"direct",strategy:strategy==="invalid"?"fastest-known":strategy,pilot:"stress-"+strategy,suite:"stress"};
  })));
 };
 if(bool("attrition",false))pool=attritionSpecs();
 if(bool("paired132",false))pool=pairedSpecs();
 if(bool("stress",false))pool=stressSpecs();
 if(bool("round5-all",false)){
  const mixed=id=>(Math.imul(id+1,2654435761)>>>0);
  const primary=matrix().map(r=>({...r,suite:"primary"})).sort((a,b)=>mixed(a.index)-mixed(b.index));
  const extra=[...attritionSpecs(),...stressSpecs()].sort((a,b)=>mixed(a.index)-mixed(b.index));
  pool=[...pairedSpecs()];
  for(let i=0;i<primary.length;i++){if(i%10===0&&extra.length)pool.push(extra.shift());pool.push(primary[i]);}
  pool.push(...extra);
  assert.equal(pool.length,562);assert.equal(new Set(pool.map(r=>r.index)).size,562);
 }
 const indices=arg("indices",null)?.split(",").map(Number);
 if(indices)pool=pool.filter(spec=>indices.includes(spec.index));
 // Interleave heavy/light teams and both controllers for meaningful
 // streaming progress and balanced worker utilization. IDs/seeds remain
 // fixed; specific replay/filter modes retain their authored ordering.
 if(!bool("baseline-match",false)&&!bool("attrition",false)&&!bool("paired132",false)&&!bool("stress",false)&&!indices&&pool.length===512){
  const mixed=id=>(Math.imul(id+1,2654435761)>>>0);
  pool.sort((a,b)=>mixed(a.index)-mixed(b.index));
 }
 const selected=pool.slice(offset,offset+n);
 assert(selected.length&&dt>0&&dt<=.1&&Number.isInteger(threads)&&threads>0&&threads<=16);
 const options={dt,quest,limitSeconds:arg("limit-seconds",null)==null?null:Number(arg("limit-seconds",null))};
 const rows=[],errors=[];let cursor=0;
 await Promise.all(Array.from({length:Math.min(threads,selected.length)},()=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url),{workerData:{options}});
  w.on("message",message=>{
    if(message.row){rows.push(message.row);console.log(JSON.stringify(message.row));}
    else if(message.error){errors.push(message);console.error(JSON.stringify(message));}
    w.postMessage(cursor<selected.length?selected[cursor++]:null);
  });
  w.on("error",reject);w.on("exit",code=>code?reject(Error("worker exit "+code)):resolve());
 })));
 const files=readdirSync(new URL("../src/",import.meta.url)).filter(n=>n.endsWith(".js")).sort();
 const hash=createHash("sha256");for(const file of files)hash.update(file).update(readFileSync(new URL("../src/"+file,import.meta.url)));
 const harnessHash=createHash("sha256").update(readFileSync(new URL(import.meta.url))).update(readFileSync(new URL("./quest-r5-metrics.mjs",import.meta.url))).digest("hex");
 const summary={sourceSha256:hash.digest("hex"),harnessSha256:harnessHash,expectedRounds:selected.length,completedRounds:rows.length,errors:errors.length,dt,quest,overall:stats(rows),byMap:group(rows,m=>m.map),byHospitalTeam:group(rows.filter(m=>m.map==="hospital"),m=>m.count),byHospitalExit:group(rows.filter(m=>m.map==="hospital"),m=>m.route),byGhost:group(rows,m=>m.ghostType),byHunterCount:group(rows,m=>m.hunters),byDifficulty:group(rows,m=>m.difficulty),byPilot:group(rows,m=>m.pilot),bySuite:group(rows,m=>m.suite??"primary"),byStrategy:group(rows,m=>m.strategy),byActualExit:group(rows,m=>m.actualRoute),byAttritionChapter:group(rows.filter(m=>m.mode==="attrition"),m=>m.attritionChapter)};
 console.error(JSON.stringify(summary));
 if(errors.length||rows.some(r=>!r.noEarlyWin||!r.legitimateWin||!r.completedRoute||r.invalidAdvances||r.actualTotal!==r.expectedTotal||!r.totalStable||r.releasedItemViolations||r.observation?.categoryBalanceError>.05||r.observation?.sessionViolations||r.observation?.dependencyViolations))process.exitCode=1;
}
