import {scoreSnapshot,scoreSnapshotByKey,scoreTotal} from "./score-system.js";
// Host-only initial roster and immutable terminal outcome. The mechanical
// result still drives map-specific escape, cutscene and retry behavior.
import { displayName } from "./player-name.js";
const number=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
const stats=p=>({lives:number(p?.lives),hits:number(p?.hits)});
const hunterStats=g=>({catches:number(g?.catches)});
// Hospital scoped combat temporarily swaps primary/secondary references.
const orderedHunters=game=>[game.ghost,game.partner].filter(Boolean).sort((a,b)=>Number(!!a.secondary)-Number(!!b.secondary));

export function initRoundOutcome(game,names={}){
 const survivors=Object.entries(game.players).map(([slot,p])=>({
  slot:Number(slot),name:p.name,job:p.job,bot:!!p.bot,perk:p.perk??null,
  disconnected:false,status:"not-escaped",...stats(p)
 }));
 const hunters=orderedHunters(game).map((g,index)=>({
  slot:g.slot,name:g.slot==null?"บอทผู้ล่า"+(index?" "+(index+1):""):displayName(names[g.slot],g.slot),
  type:g.type,bot:g.slot==null,perk:g.perk??null,status:"active",disconnected:false,...hunterStats(g)
 }));
 game.roundOutcomeRoster={survivors,hunters};
}

const currentStatus=(game,slot,p)=>(game.dorm?.escapedSlots??game.hospital?.escapedSlots)?.some(id=>Number(id)===Number(slot))?"escaped":p?.eliminated?"dead":"not-escaped";
export function noteRoundDeparture(game,slot){
 if(game.result||!game.roundOutcomeRoster)return;
 const p=game.players[slot],row=game.roundOutcomeRoster.survivors.find(r=>r.slot===Number(slot));
 if(p&&row){
  const status=currentStatus(game,slot,p);
  Object.assign(row,stats(p),{performance:scoreSnapshot(game,p),disconnected:true,status:status==="not-escaped"?"disconnected":status});
  if(p.escapeRoute!=null)row.escapeRoute=p.escapeRoute;
  return;
 }
 const current=orderedHunters(game),index=current.findIndex(g=>g.slot===slot);
 const hunter=game.roundOutcomeRoster.hunters[index];
 if(hunter){Object.assign(hunter,hunterStats(current[index]),{performance:scoreSnapshot(game,current[index]),disconnected:true,status:"disconnected"});}
}

export function finishRound(game,mechanicalResult,reason){
 if(game.result)return false;
 game.result=mechanicalResult;
 // Terminal timeout/death releases every final-exit claim without
 // destroying the committed physical progress or opening a locked route.
 for(const record of Object.values(game.exitOpenings??{})){record.owner=null;delete record.nextSound;}
 for(const p of Object.values(game.players??{})){delete p.exitPose;delete p.firstAidPose;}
 if(game.firstAid)game.firstAid.sessions={};
 if(reason)game.lossReason=reason;
 const roster=game.roundOutcomeRoster;
 if(!roster)return true; // Legacy/synthetic partial worlds retain mechanics.
 const actualEscapes=new Set((game.dorm?.escapedSlots??game.hospital?.escapedSlots??[]).map(Number));
 const survivors=roster.survivors.map(row=>{
  const p=game.players[row.slot];
  // Both live maps count only actual host-validated individual escapes.
  // Keep the original dorm compatibility mode independent.
  const escaped=game.dorm||game.hospital?actualEscapes.has(row.slot):mechanicalResult==="won"&&!!p&&!p.eliminated;
  const status=escaped?"escaped":p?.eliminated?"dead":row.disconnected?(row.status==="dead"?"dead":"disconnected"):"not-escaped";
  const performance=scoreSnapshotByKey(game,String(row.slot));
  return Object.freeze({...row,...(p?stats(p):{}),performance,score:scoreTotal(performance),status,...(p?.escapeRoute!=null?{escapeRoute:p.escapeRoute}:{})});
 });
 const escaped=survivors.filter(row=>row.status==="escaped").length,total=survivors.length;
 const winner=escaped*2>total?"survivors":escaped*2===total&&total>0?"draw":"hunter";
 const currentHunters=orderedHunters(game);
 const hunters=roster.hunters.map((row,index)=>{const performance=row.disconnected?row.performance??{}:scoreSnapshot(game,currentHunters[index]);return Object.freeze({...row,...(row.disconnected?{}:hunterStats(currentHunters[index])),performance,score:scoreTotal(performance,true)})});
 game.roundOutcome=Object.freeze({winner,total,escaped,survivors:Object.freeze(survivors),hunters:Object.freeze(hunters)});
 return true;
}
