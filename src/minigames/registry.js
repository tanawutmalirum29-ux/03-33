// Public authoring surface for reusable minigame families. Stable mechanic
// IDs are intentionally independent of map names, location and story titles.
// Only host/controller adapters own station sessions and reward callbacks.
import {QUEST_TYPES,makeCheckpointPuzzle,plannedCheckpointSteps,CHECKPOINT_PROFILES} from "./checkpoints.js";
import {STAGED_TYPES,STAGED_PHASES,stagedPlan,createStagedBoard,initializeStagedPhase,stagedBoardView,advanceStagedBoard,pressStagedPhase,commitStagedPhase,applyStagedInput} from "./staged-board.js";
import {DEVICE_MODES,newDeviceControl,deviceView,applyDeviceControl,deviceBotIntent} from "./device-control.js";

export const minigameRegistry=Object.freeze({
 checkpoint:Object.freeze({types:QUEST_TYPES,profiles:CHECKPOINT_PROFILES,create:makeCheckpointPuzzle,plannedSteps:plannedCheckpointSteps,
   device:Object.freeze({modes:DEVICE_MODES,create:newDeviceControl,view:deviceView,apply:applyDeviceControl,botIntent:deviceBotIntent})}),
 staged:Object.freeze({types:STAGED_TYPES,phases:STAGED_PHASES,plan:stagedPlan,create:createStagedBoard,initializePhase:initializeStagedPhase,
   view:stagedBoardView,advance:advanceStagedBoard,pressPhase:pressStagedPhase,commitPhase:commitStagedPhase,apply:applyStagedInput}),
});
export const minigameFamily=(family,type)=>Object.hasOwn(minigameRegistry,family)&&minigameRegistry[family].types.includes(type)?minigameRegistry[family]:null;
