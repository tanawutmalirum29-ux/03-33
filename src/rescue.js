import {samePhotoDimension} from "./world-dimension.js";
import {HUMAN_CRAWL} from "./movement-speeds.js";
import {scoreEvent,scoreRecovered} from "./score-system.js";
import { recordListenActivity } from "./listen-perk.js";
import { downSeconds, helpSeconds, triggerTeamSpirit, clearAdrenaline } from "./survivor-perks.js";
import { clearArchive } from "./archive.js";
import { cancelExitOpening } from "./exit-opening.js";
// Optional host-owned rescue trial. A down is not a lost heart until
// timeout or no helpers remain. No client can assert progress or revive.
import { distance, sight } from "./floor.js";
export const RESCUE_RULES=Object.freeze({down:50,downByCount:Object.freeze([50,30,20]),maxDowns:3,crawl:HUMAN_CRAWL,help:5,selfHelp:15,selfUses:2,minFriendHelp:1,reach:1.65,shield:2,recovery:3.15});
// Share only the hit sequence and rescue clock. Keep the impact position,
// helper identity and assistance progress outside compact rosters.
export function publicInjuryStatus(p){
 const remaining=p.downed?.remaining;
 const status={downed:!!p.downed};
 if(Number.isFinite(remaining))status.downRemaining=Math.max(0,Math.round(remaining*1000)/1000);
 if(p.hitSeq)status.hitSeq=p.hitSeq;
 return status;
}
export const standing=p=>!!p&&!p.eliminated&&!p.escaped&&!p.downed;
export const lightEpoch=p=>p?.lightEpoch??p?.hits??0;
// Count actual downed episodes, never ordinary heart damage. The count is
// authoritative for the entire round; successful assistance does not reset it.
export const downCount=p=>Math.max(0,p?.downCount||0,p?.rescuesReceived||0);
// Host-only memory for autonomous rescue planning; no game rules or
// player permissions change. Repeated assistance at the same spot matters
// only to bot task priority.
const lastRescue=new WeakMap(),repeatDowns=new WeakSet();
export function recordRescueMovement(p,travel){
 const last=lastRescue.get(p);if(last)last.travel+=travel;
}
function repeatedAtCapture(game,p){
 const last=lastRescue.get(p);
 return !!last&&game.team.time-last.time<=10&&last.travel<2&&p.floor===last.floor&&distance(p,last)<2;
}
export const repeatedRescue=p=>!!p.downed&&repeatDowns.has(p.downed);
const slotOf=(game,p)=>Object.keys(game.players).find(id=>game.players[id]===p);
export const selfReviveUsesLeft=p=>Math.max(0,RESCUE_RULES.selfUses-Math.max(0,p?.selfRevives||0));
export const canSelfRevive=(game,p)=>!!game.selfRevive&&!game.result&&!!p&&!p.eliminated&&!p.escaped&&downCount(p)<=RESCUE_RULES.maxDowns&&selfReviveUsesLeft(p)>0;
export const canStartSelfRevive=(game,p)=>canSelfRevive(game,p)&&!!p.downed&&p.downed.remaining>0&&!p.transit;
export function toggleSelfRevive(game,p){
 if(!canStartSelfRevive(game,p))return false;
 if(p.downed.self){delete p.downed.self;return true;}
 if(p.downed.helper!=null)return false;
 p.downed.self=true;return true;
}
export function potentialHelper(game,target){return Object.values(game.players).some(p=>p!==target&&(standing(p)||p.downed&&canSelfRevive(game,p)));}
export const canEnterDown=(game,p)=>potentialHelper(game,p)||canSelfRevive(game,p);
// Work stays on the downed survivor in ordinary (unmodified) seconds.
// Only the active helper sets the rate. A handoff changes the time
// required to finish, never the percentage already earned.
export const rescueFraction=down=>Math.max(0,Math.min(1,(down?.progress||0)/RESCUE_RULES.help));
export const rescueSecondsLeft=(down,helper)=> (1-rescueFraction(down))*
 helpSeconds(helper,RESCUE_RULES.help);
// Compare an active self-recovery to a new helper session using the real
// fractional progress and one-second minimum handoff. Never assume an
// inactive or exhausted self rescue will finish on its own.
export function selfRecoveryBeatsHelp(game,target,helper,travel){
 const down=target?.downed;
 if(!down?.self||down.helper!=null||!canStartSelfRevive(game,target)||target.motion>.12)return false;
 const selfETA=(1-rescueFraction(down))*RESCUE_RULES.selfHelp;
 const friendETA=Math.max(0,travel)+Math.max(RESCUE_RULES.minFriendHelp,rescueSecondsLeft(down,helper));
 return selfETA<=friendETA;
}
export function canRescue(game,helper,target){
 return !!game.rescuePilot&&!game.result&&standing(helper)&&!helper.adrenalinePending&&!!target?.downed&&!target.eliminated&&helper!==target&&
  samePhotoDimension(helper,target)&&!target.escaped&&!helper.hidden&&!helper.hospitalHide&&!helper.transit&&
  !helper.vault&&!helper.guardDash&&!helper.guardDaze&&!helper.firstAidPose&&!target.transit&&!(target.motion>.12)&&
  helper.camera==null&&helper.floor===target.floor&&distance(helper,target)<=RESCUE_RULES.reach&&sight(helper,target,game);
}
export function rescueAction(game,p){
 if(!game.rescuePilot||!standing(p)||p.adrenalinePending||p.hidden||p.camera!=null)return null;
 const options=Object.entries(game.players).filter(([,q])=>canRescue(game,p,q))
   .sort(([,a],[,b])=>distance(p,a)-distance(p,b));
 const selected=options.find(([id])=>id===String(p.rescuing))||options[0];
 if(!selected)return null;
 const [id,q]=selected;
 return {kind:"rescue",slot:id,text:"ช่วย "+(q.name||"เพื่อน")+" ลุก"};
}
export function startRescue(game,p,id){
 const q=game.players[id];
 if(!canRescue(game,p,q))return false;
 if(q.downed.remaining<=0)return false;
 p.rescuing=String(id);
 return true;
}
export function clearRescue(game,p){
 const id=slotOf(game,p);
 delete p.rescuing;
 if(p.downed)delete p.downed.self;
 if(id!=null)for(const other of Object.values(game.players)){
   if(String(other.rescuing)===id)delete other.rescuing;
   if(other.downed?.helper===id){other.downed.helper=null;delete other.downed.assistRate;}
 }
}
export function cancelRescueShield(p){
 if(!(p.rescueShield>0))return false;
 if(p.shield<=p.rescueShield+1e-9)p.shield=0;
 delete p.rescueShield;return true;
}
export function tickRescueShield(p,dt){
 if(p.rescueShield>0){p.rescueShield=Math.max(0,p.rescueShield-dt);if(!p.rescueShield)delete p.rescueShield;}
}
export function rescueDuration(game,p,episode=p?.downed?downCount(p):downCount(p)+1){
 const index=Math.max(0,Math.min(RESCUE_RULES.maxDowns-1,episode-1));
 const base=downSeconds(p,RESCUE_RULES.downByCount[index]);
 return base;
}
export function beginDown(game,p,at){
 if(!game.rescuePilot||game.result||!standing(p)||downCount(p)>=RESCUE_RULES.maxDowns)return false;
 cancelExitOpening(game,p);
 const episode=downCount(p)+1;p.downCount=episode;
 clearAdrenaline(p);
 delete p.rescueCompleteUntil;
 delete p.injuryTime;
 if(p.secondWind==="active")p.secondWind="spent";
 delete p.rescueShield;delete p.guardDash;
 clearRescue(game,p);clearArchive(p);delete p.repair;
 const repeated=repeatedAtCapture(game,p);
 Object.assign(p,{downed:{remaining:rescueDuration(game,p,episode),progress:0,helper:null,at},motion:0,running:false,
  lightEpoch:lightEpoch(p)+1,light:false,lightAwaitOff:true,power:0,camera:null,hidden:0,hideTime:0,quiet:0,echo:null,shield:0});
 if(repeated)repeatDowns.add(p.downed);
 game.rescueStats.downs++;
 triggerTeamSpirit(game,p);
 return true;
}
export function finishDown(game,p){
 if(!p?.downed||p.eliminated||game.result)return false;
 clearRescue(game,p);clearAdrenaline(p);
 scoreRecovered(game,p);
 p.downed=null;p.animation=null;p.shield=p.rescueShield=RESCUE_RULES.shield;p.light=false;p.lightAwaitOff=true;p.motion=0;p.running=false;
 game.rescueStats.saved++;p.rescuesReceived=(p.rescuesReceived||0)+1;
 lastRescue.set(p,{time:game.team.time,x:p.x,z:p.z,floor:p.floor,travel:0});
 return true;
}
// Run only from the host after capture, movement and timer checks. The
// actual survivor inputs start assistance; a single valid helper's progress
// is counted even if several tap simultaneously. Work belongs to the downed
// episode, not the helper. Unattended time alone advances the death clock.
export function tickRescue(game,dt,expire){
 if(!game.rescuePilot||game.result)return;
 const pending=Object.entries(game.players).filter(([,p])=>p.downed&&!p.eliminated);
 if(!pending.length)return;
 if(!Object.values(game.players).some(p=>standing(p)||p.downed&&canSelfRevive(game,p))){
   for(const [,p] of pending)expire(p);
   return;
 }
 for(const p of Object.values(game.players)){
  if(p.rescuing!=null&&!canRescue(game,p,game.players[p.rescuing]))delete p.rescuing;
 }
 for(const [id,p] of pending){
  if(game.result||!p.downed)continue;
  const down=p.downed;
  const helpers=Object.entries(game.players).filter(([,q])=>q.rescuing===id&&canRescue(game,q,p));
  const chosen=helpers.find(([key])=>key===down.helper)||helpers[0];
  const previous=down.helper;
  down.helper=chosen?.[0]??null;
  if(chosen&&down.remaining>0){
    delete down.self;
    const helper=chosen[1];
    const normalRate=RESCUE_RULES.help/helpSeconds(helper,RESCUE_RULES.help);
    // For each real helper session, keep credited percentage and guarantee
    // at least one second of assistance even with almost-complete self work.
    if(previous!==down.helper||!(down.assistRate>0)){
      down.assistRate=game.selfRevive?Math.min(normalRate,(RESCUE_RULES.help-(down.progress||0))/RESCUE_RULES.minFriendHelp):normalRate;
    }
    const rate=down.assistRate;
    down.progress=Math.min(RESCUE_RULES.help,(down.progress||0)+dt*rate);
    helper.yaw=Math.atan2(helper.x-p.x,helper.z-p.z);
    recordListenActivity(game,helper,"rescue");
    if(down.progress+1e-9>=RESCUE_RULES.help&&finishDown(game,p)){
      // The next snapshot has no down record, so retain the confirmed
      // 100% briefly for just the two participants.
      p.rescueCompleteUntil=helper.rescueCompleteUntil=game.team.time+.55;
      scoreEvent(game,helper,"rescue");
    }
  }else if(down.self&&canStartSelfRevive(game,p)&&!(p.motion>.12)){
    delete down.assistRate;
    down.progress=Math.min(RESCUE_RULES.help,(down.progress||0)+dt*RESCUE_RULES.help/RESCUE_RULES.selfHelp);
    recordListenActivity(game,p,"rescue");
    if(down.progress+1e-9>=RESCUE_RULES.help&&finishDown(game,p)){
      p.selfRevives=(p.selfRevives||0)+1;
      p.rescueCompleteUntil=game.team.time+.55;
      game.rescueStats.selfSaved=(game.rescueStats.selfSaved||0)+1;
    }
  }else{
    delete down.assistRate;delete down.self;
    down.remaining=Math.max(0,down.remaining-dt);
    if(down.remaining<=1e-9)expire(p);
  }
 }
}
