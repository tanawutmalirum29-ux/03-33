import {practiceSandbox} from "./practice-authority.js";
import {dormBoardStation,dormBoardContext} from "./dorm-puzzle-content.js";
import {minigameRegistry} from "./minigames/registry.js";

// Host board/phase lifecycle stays with the map adapter. The reusable
// minigame registry owns generation, input validation, view and clock.
const family=minigameRegistry.staged;
const initPhase=(b,type)=>family.initializePhase(dormBoardStation(b.id),b,type);
export const advanceBoard=family.advance;
export {gestureMode} from "./minigames/staged-board.js";
export function boardFor(game,id){return family.create(dormBoardStation(id,game));}
export function dormPlannedSteps(id){return family.plan(dormBoardStation(id)).length;}
export function puzzleView(game,b,session){return family.view(dormBoardStation(b.id,game),dormBoardContext(game,b.id,b.type),b,session);}
export function drillBoard(game,id,phase=0){
 const board=boardFor(game,id),type=board.plan[phase];
 const practice=phase?initPhase(board,type):board;
 practice.plan=[type];practice.phaseLabel=dormBoardStation(id).phaseLabels[phase];
 return practice;
}
export function press(game,b,i,gesture,slot){
 if(!b||b.finished)return false;
 // Session/nonce/range validation is performed by dorm-play before this
 // mechanical input. Only a real solve commits the phase.
 return family.apply(dormBoardStation(b.id,game),dormBoardContext(game,b.id,b.type),b,i,gesture,slot);
}
export function practiceCommitDormPhase(game,b,slot){
 if(!practiceSandbox(game)||b.finished)return false;
 b.step++;return family.commitPhase(dormBoardStation(b.id,game),b,slot);
}
// An inactive engineering station may receive one whole independent phase.
// Ordinary puzzle phases can receive help; the adapter reserves the final
// story/physical confirmation for the player, and excludes inventory/exit work.
export function grantDormLinkPhase(b,active=false,allowFinal=false){
  if(!b||b.finished)return false;
  const grants=b.linkGrants??=[];
  const index=b.plan.findIndex((type,i)=>i>=b.phaseIndex+(active?1:0)&&(i<b.plan.length-1||allowFinal)&&!grants.includes(i)&&["pins","timing","balance","tune","vent","match","pairs","register","frames","echo","keypad","combination","splice"].includes(type));
  if(index<0)return false;
  b.earned??=b.phaseIndex;grants.push(index);
  if(!active){
    let index=b.phaseIndex;while(grants.includes(index))index++;
    if(index===b.plan.length){b.finished=true;}
    else if(index!==b.phaseIndex){Object.assign(b,initPhase({...b,phaseIndex:index,step:b.step+1},b.plan[index]));delete b.second;}
  }
  return true;
}
