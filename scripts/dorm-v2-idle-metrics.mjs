// Read-only QA observation for Dorm V2, not a game controller. We track the
// same no-assignment + motion<.1 person-time as Hospital #85, then separately
// classify what each standing actor actually does (task, rescue, defence,
// hiding, movement, support or stationary reason).
import { beamHits } from "../src/game.js";
import { routes, objectives, escapeReady } from "../src/dorm-quests.js";

const inc=(obj,key,amount)=>obj[key]=(obj[key]||0)+amount;
const rounded=v=>Math.round(v*100)/100;
const sum=obj=>Object.values(obj).reduce((a,b)=>a+b,0);
const bucket=()=>({standingPersonSeconds:0,unassignedPersonSeconds:0,idleNoTaskPersonSeconds:0,routeReadyBeforeGatePersonSeconds:0,categories:{},stationaryReasons:{}});
const itemIDs=p=>p.items.map(item=>item.id).join(",");
export function makeDormIdleMetrics(game,dt,readAllocation){
  const overall=bucket(),phases={"main-case":bucket(),"escape-phase":bucket()};
  const perSlot=Object.fromEntries(Object.keys(game.players).map(id=>[id,bucket()]));
  let downedPersonSeconds=0,eliminatedPersonSeconds=0;
  const before=()=>({phase:game.dorm.done.includes("report")?"escape-phase":"main-case",
    doneCount:game.dorm.done.length,openedCount:game.dorm.opened.length,
    actors:Object.fromEntries(Object.entries(game.players).map(([id,p])=>[id,{x:p.x,z:p.z,floor:p.floor,items:itemIDs(p),wardSeq:p.wardSeq||0,guardUses:p.guardUses||0,recharge:p.recharge||0,workID:p.work?.id,workStep:p.work?.step}]))});
  function after(pre){
    const legalGoals=objectives(game).length;
    const preparedBeforeGate=game.dorm.done.includes("report")&&routes.some(r=>game.dorm.done.includes(r))&&!escapeReady(game);
    for(const [id,p] of Object.entries(game.players)){
      if(p.eliminated||p.escaped){eliminatedPersonSeconds+=dt;continue;}
      if(p.downed){downedPersonSeconds+=dt;continue;}
      const old=pre.actors[id],assignment=readAllocation(game,p);
      const assigned=Boolean(assignment?.objective);
      // Strict compatibility numerator/denominator: post-tick standing,
      // no objective allocation and host motion strictly below .1 m/s.
      const idleNoTask=!assigned&&(p.motion??0)<.1;
      const moving=(p.motion??0)>.1||old&&old.floor===p.floor&&Math.hypot(p.x-old.x,p.z-old.z)>.1*dt;
      const boardActive=!!p.work;
      const boardAdvanced=boardActive&&old?.workID===p.work.id&&p.work.step>old.workStep;
      const justWorked=old?.workID&&!boardActive&&game.dorm.done.length>pre.doneCount&&
        (game.dorm.done.includes(old.workID)||old.workID==="breaker");
      const helping=p.rescuing!=null&&String(game.players[p.rescuing]?.downed?.helper)===id;
      const defended=!!p.guardDash||p.light&&beamHits(game,p)||old&&(p.wardSeq||0)>old.wardSeq||
        old&&(p.guardUses||0)>old.guardUses||old&&p.job==="medic"&&(p.recharge||0)>old.recharge;
      const supportInventory=old&&old.items!==itemIDs(p)&&!boardActive&&!((p.wardSeq||0)>old.wardSeq);
      const supportIntent=["drawer","rescue","pickup"].includes(assignment?.kind);
      let category,reason;
      if(boardAdvanced||justWorked)category="quest-working";
      else if(boardActive)category="quest-occupied";
      else if(helping)category="helping";
      else if(p.hidden)category="hiding";
      else if(defended)category="defending";
      else if(supportInventory)category="support-host-action";
      else if(moving)category=assigned?"travel-objective":supportIntent?"travel-support":"travel-unassigned";
      else{
        category="stationary";
        if(preparedBeforeGate&&!legalGoals)reason="gate-only";
        else if(assignment?.kind==="standby")reason="guard-watch";
        else if(supportIntent)reason="support-intent-no-effect";
        else if(assigned)reason="assigned-stalled";
        else if(legalGoals)reason="unassigned-ready-work";
        else reason="unassigned-or-dependency";
      }
      for(const b of [overall,phases[pre.phase],perSlot[id]]){
        b.standingPersonSeconds+=dt;
        if(!assigned)b.unassignedPersonSeconds+=dt;
        if(idleNoTask)b.idleNoTaskPersonSeconds+=dt;
        if(preparedBeforeGate)b.routeReadyBeforeGatePersonSeconds+=dt;
        inc(b.categories,category,dt);
        if(reason)inc(b.stationaryReasons,reason,dt);
      }
    }
  }
  function serialize(b){
    return {standingPersonSeconds:rounded(b.standingPersonSeconds),
      unassignedPersonSeconds:rounded(b.unassignedPersonSeconds),
      idleNoTaskPersonSeconds:rounded(b.idleNoTaskPersonSeconds),
      idleNoTaskFraction:b.standingPersonSeconds?rounded(b.idleNoTaskPersonSeconds/b.standingPersonSeconds):0,
      idleNoTaskFractionExact:b.standingPersonSeconds?Number((b.idleNoTaskPersonSeconds/b.standingPersonSeconds).toFixed(7)):0,
      routeReadyBeforeGatePersonSeconds:rounded(b.routeReadyBeforeGatePersonSeconds),
      categories:Object.fromEntries(Object.entries(b.categories).map(([k,v])=>[k,rounded(v)])),
      stationaryReasons:Object.fromEntries(Object.entries(b.stationaryReasons).map(([k,v])=>[k,rounded(v)])),
      categoryBalanceError:rounded(Math.abs(sum(b.categories)-b.standingPersonSeconds)),
      stationaryBalanceError:rounded(Math.abs(sum(b.stationaryReasons)-(b.categories.stationary||0)))};
  }
  return {before,after,finish:()=>({...serialize(overall),
    phases:Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,serialize(v)])),
    perSlot:Object.fromEntries(Object.entries(perSlot).map(([k,v])=>[k,serialize(v)])),
    downedPersonSeconds:rounded(downedPersonSeconds),eliminatedPersonSeconds:rounded(eliminatedPersonSeconds)
  })};
}
