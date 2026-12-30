import {createMalphasCuePresenter} from "./malphas-release-cue.js";
import {MALPHAS,malphasChargeReady} from "./malphas.js";
import {mergeMalphasActions,sanitizeMalphasAction} from "./malphas-input.js";
import {ravenCanPress,ravenView} from "./raven.js";
import {captureRiftAction,mergeRiftActions} from "./velcross-input.js";
import {hunterMinorView} from "./hunter-minor-tactics.js";
import {BotArena} from "./bot-arena.js";
import {arenaHUD} from "./arena-ui.js";
import {setupArena} from "./arena-setup.js";
import {kairosCanPress,kairosView} from "./kairos.js";
import {osmanState,osmanPublicStatus} from "./osman-world.js";
import {photoDimension} from "./world-dimension.js";
import {romanReady,romanWallPreview,nearestBreak,romanBreakRemaining} from "./roman-wall.js";
import {characterName,syncCharacterNameLabels} from "./character-names.js";
import {ROLE_PORTRAITS} from "./role-portrait-assets.js";
import {shadowActive,shadowReforming,clearShadow} from "./shadow-skill.js";
import {auditShadow,inspectShadowDash,inspectShadowObject,SHADOW_DASH_DISTANCE} from "./shadow-zone.js";
import {FIRST_AID} from "./first-aid.js";
import {validAidActor} from "./medkit-cache.js";
import {magicianReady} from "./magician.js";
import {taskLinkView} from "./task-link.js";
import {createTaskLinkUI,createTaskLinkInputGuard} from "./task-link-ui.js";
import {therapyReady} from "./psychologist.js";
import {syncCursedDollControls,bindCursedDollControls} from "./cursed-doll-ui.js";
import {cursedDollStatus} from "./cursed-doll.js";
import {dormLevelsFor,dormFeedsFor} from "./dorm-scope.js";
import { changeLiveMap,humanCount,ghostPresent } from "./room.js";
import { hunterRespawning, createHunterLifeHUD, smoothRoundActor } from "./hunter-life-presentation.js";
import { hunters,asHunter } from "./hunters.js";
import { roundSummaryTitle,renderRoundSummary } from "./round-summary-ui.js";
import { showQuestExposure } from "./quest-alarm-ui.js";
import {inactivityPresentationMarks,inactivityPresentationWarning} from "./inactivity.js";
import { questCompletionNotices,questCompletionFloor,questFailures,questExposureFor } from "./quest-completion.js";
import { audibleDormEvents } from "./dorm-audio-events.js";
import { makeDormPerfOverlay } from "./dorm-perf.js";
import { setupWardDrills } from "./ward-drills.js";
import { setupDormDrills } from "./dorm-drills.js";
import { resetDormGuide, trackedMission, workPanel } from "./dorm-ui.js";
import { record, pages, chapter } from "./dorm-quests.js";
import { sites, levelName } from "./dorm-plan.js";
import { expireRemoteInput, expireRemoteInputs, noteRemoteInput } from "./remote-input.js";
import { waitingToHunt } from "./hunt-start.js";
import { impactFrame, IMPACT_SECONDS } from "./impact.js";
import { ghostInteraction } from "./ghost-interact.js";
import { listening, recordListenActivity } from "./listen-perk.js";
import { HUMAN_PERKS, eligibleHumanPerks, fearShadeMultiplier } from "./survivor-perks.js";
import { ARCHIVE_DURATION, archiveAvailable, archiveFrame, archiveWatching, archiveEvidenceComplete, postscriptAvailable } from "./archive.js";
import { fearPresentation } from "./fear.js";
import { fearCueFor } from "./fear-awareness.js";
import { sanityFear } from "./sanity-ui.js";
import { rescueDisplay, syncRescuePanel } from "./rescue-ui.js";
import { rescueFeedback } from "./rescue-feedback.js";
import { lightEpoch, RESCUE_RULES, downCount } from "./rescue.js";
import { compactMission, beamStatus } from "./hud-mission.js";
import { hauntFor, hauntCue } from "./haunt-events.js";
import { livingCount, livingSlots, selectSpectator } from "./spectator.js";
import { FREE_ORBIT, nextCameraMode, controlAim, actorAimAngles, independentCamera, movementControls, lockedMovementControls } from "./player-camera.js";
import {emitNoise,heardDirections,soundIndicators,directionFor} from "./hearing.js";
import {voiceGain} from "./voice.js";
import { warningDoorNear } from "./room-door.js";
import {voiceActivityFor,sanitizeSpeakers} from "./voice-activity.js";
import { normalizeName, displayName, limitNameLength } from "./player-name.js";
import { FUSE_TOTAL } from "./power.js";
import { captions, playing, playFilm, readLines, shot, startFilm, stopFilm } from "./playback.js";
import { createFilmVotes, filmId } from "./cinema-vote.js";
import { say, storyEvents } from "./narration.js";
import { feeds, watching } from "./cameras.js";
import { PERKS } from "./ghost-perks.js";
import { traceAimTarget } from "./trace-perk.js";
import { TRACE_COMMAND_LIMIT,mergeTraceCommands,traceReasonText,traceBlockReason } from "./trace-state.js";
import { createTraceGesture,insideTraceCancel } from "./trace-perk-ui.js";
import { createPracticeGame, practiceOptions, practicePerks, practiceOpponentPerks } from "./practice.js";
import { createPracticeUI } from "./practice-ui.js";
import { applyPracticeCommand,practiceSandboxView } from "./practice-sandbox.js";
import {recommendedMinorPerks,minorNames,hasMinor} from "./minor-perks.js";
import { chooseMinorPerksPopup, choosePerkPopup, chooseCharacterPopup, chooseFrom, askToLeave, closePanel, hidePopup, setChoice, setupPanels, showPanel, showScorePopup } from "./panels.js";
import { isCloaked, dashing, cloakSound, normalStepCue } from "./ghost-powers.js";
import { attackReady, attackIntentReady, attackRules, attackPreviewTarget, hitRecovery, recoveringAttack, swinging } from "./ghost-combat.js";
import { JOURNALIST,photoReady } from "./journalist.js";
import { setActionIcon, setText, syncSkillCaption } from "./action-ui.js";
import {osmanCameraBearing,syncOsmanBearing} from "./osman-hud.js";
import { syncLoadout, syncUseButton, syncRescueCallButton,syncSelfReviveButton } from "./survivor-ui.js";
import { canUseHunterPerk, syncHunterPerk, syncInteractionButton } from "./hunter-ui.js";
import { syncSkillButton } from "./skill-ui.js";
import {shadowSkillLocked} from "./hunter-skill-lock.js";
import {syncShadowDashButton} from "./shadow-dash-ui.js";
import { jobs, ghosts, skillOf, guardDashReady, canBreakLight } from "./abilities.js";
import { stairHint, stairLabel } from "./stairs.js";
import { echoDistance, revealed, nearGhostSignal } from "./echo.js";
import { logicalDelta, setupLandscape } from "./landscape.js";
import { logicalPoint, movementSide, stickMotion } from "./touch-stick.js";
import { HIDE } from "./hunt.js";
import { closetThreat } from "./storage.js";
import { createScene } from "./scene.js";
import { newGame, removePlayer, RULES, snapshotBatch, stateFor } from "./game.js";
import {newTeamRound,advanceRound} from "./team-round.js";
import { distance, locationLabel, sight } from "./floor.js";
import { actionAt, actionButtonLabel, ending, fuseCount, mission, noteCount, notes, scenario } from "./story.js";
import { carrying, itemTypes, wardCount, usableLight, canIlluminate } from "./inventory.js";
import { clueText } from "./investigation.js";
import { createBelt, syncTorchButton } from "./belt.js";
import { updateJournal } from "./journal.js";
import { createLiveMinimap } from "./live-minimap.js";
import { exitWorkView,exitRouteInfo,exitProgress,exitStateText,EXIT_SECONDS } from "./exit-ui.js";
import { cancelExitOpening } from "./exit-opening.js";
import { difficultyLabels as practiceLevels,ghostCard,hunterCard,roundHunters,normalizeLiveRoom,addBot, removeBot, addGhostBot, removeGhostBot, seatIndex, seatToken, requestSeat, replySeatRequest, pruneSeatRequests, SEAT_REQUEST_MS, cycleRoomDifficulty, isBotSeat, canStart, chooseAbilities, chooseRole, chooseName, createRoom, syncMembers, chooseBotCareer, resolveGhostType, roomFor, roomPerks, chooseGhostPerk, resolveGhostPerk, chooseHumanPerk, resolveHumanPerks, chooseMinorPerks, resolveHumanMinorPerks } from "./room.js";
import { scopeSummary } from "./map-scope.js";
import { caseChapter, hospitalScenario,hospitalPanelLocation,hospitalEscapePlans, hospitalTravel, hospitalCaseComplete, hospitalCaseProgress, hospitalQuestOverview,hospitalTaskId } from "./hospital.js";
import { liftPickerState, liftDestinationRequest } from "./lift-ui.js";
import { hospitalRouteStatus,hospitalRouteNotice,hospitalActiveExit } from "./hospital-guide.js";
import { levelName as hospitalLevelName,levelCode,hospitalFeedsFor,hospitalPlan,hospitalLevelsFor,hospitalStationLabel } from "./hospital-plan.js";
import { createTeamUI } from "./team-ui.js";
import { applyTeamMessage, archiveShareChoices, rescueCallRemaining } from "./team-play.js";
import { renderRoom, syncLobbySpeaking, seatPermission } from "./lobby-ui.js";
import { Lobby, roomCode } from "./online.js";
import { loadLobbySession, saveLobbySession, clearLobbySession, invitationURL, invitationCode, shareInvitation } from "./lobby-session.js";
import { hospitalAudio } from "./hospital-sound.js";
import { hospitalSound, stopHospitalSounds, syncExitOpeningAudio, stopExitOpeningSounds, silenceEffects, ambience, enable, setMusic, setMusicMode, ghostStep, sound, heardSound, unlock, setupAudioLifecycle, weather, setWeatherDry, audioSnapshot, gameSoundCues, testOutput, outputState, setVoiceSession, setSpeechDucking, setHeartbeat, stopHeardHeartbeats } from "./audio.js";
import { weatherAt } from "./weather.js";
import { questView } from "./quest-work.js";
import { createQuestUI,createQuestTracker } from "./quest-ui.js";

const $ = (id) => document.getElementById(id);
const malphasReleasePresenter=createMalphasCuePresenter();
syncCharacterNameLabels(document);
const canvas = $("world"),
  box = $("box");
const touch = matchMedia("(pointer:coarse)").matches;
let scene;
try {
  scene = createScene(canvas);
} catch (e) {
  $("loading").textContent =
    "เปิดภาพ 3D ไม่สำเร็จ ลองใช้ Chrome หรือ Edge รุ่นใหม่ที่เปิด WebGL 2 และการเร่งกราฟิกไว้";
  throw e;
}

// Opt-in only, local diagnostics. Ordinary 12:33/V2 has no overlay or sampling.
const dormQA=new URLSearchParams(location.search).get("dormqa")==="1"?makeDormPerfOverlay():null;
if(dormQA)globalThis.__dormQAReport=()=>dormQA.report();
let arena=null,arenaPanel=null;
let game = null,
  lobby = null,
  room = null,
  me = 0,
  paused = false,
  finished = false;
const remoteInputAt=new Map();
let inputs = {},
  latest = null,
  lastSend = 0,
  lastDraw = 0,
  lastFrame = performance.now();
let lastHeardSeq=0;
let voiceReceivedAt=-Infinity,lastVoiceSend=-Infinity;
// A room keeps the same peer channels across rematches. Give each intro
// and ending a distinct identity, and hold early ending messages until the
// guest has applied the matching result snapshot.
let roundSerial = 0, filmRound = null, activeFilm = null, filmVotes = null;
let sentFilmVote = false, filmTotal = 1, filmCount = 0;
let postscriptViewed=false,pendingPostscript=false;
const pendingVotes = new Map(), releasedFilms = new Set();
let nearWarningActive=false;
let noticeUntil = 0,
  events = {}, lastAudioState = null;
// All belt input methods share the same gameplay availability. Walking
// and running are deliberately allowed; downed/spectating are not.
const canSelectBelt = () => active() && !spectating() && !downed() && !hunting() && !hiding() && !monitoring() && !actor()?.transit;
const belt = createBelt((item, held) => {
  if (!canSelectBelt()) return;
  if (held && item.type === "ward") return useWard();
  if (held && item.type === "light") return toggle();
  return true;
}, scenario.itemHints);
let archiveCue=-1;
const view = { yaw: 0, pitch: 0, light: false, lightLife: 0, crouch:false, speakers:[], perspective:3, exposure: 1.05, spectateSlot:null, spectateZoom:2.55 };
const perspectiveButton=$("cameraMode");
function syncPerspectiveButton(){
  const mode=String(view.perspective),free=view.perspective===FREE_ORBIT;
  if(perspectiveButton.dataset.mode!==mode){
    perspectiveButton.dataset.mode=mode;perspectiveButton.querySelector("span").textContent=free?"360°":mode;
    const label=m=>m===FREE_ORBIT?"มุมมองอิสระ 360 องศา":"มุมมองบุคคลที่ "+m;
    perspectiveButton.setAttribute("aria-label",label(view.perspective)+" · สลับเป็น "+label(nextCameraMode(view.perspective)));
    perspectiveButton.title=label(view.perspective)+" · C";
  }
  perspectiveButton.disabled=!!(game&&(hiding()||monitoring()||spectating()||downed()||deadHunter()||actor()?.transit||questUI.open||view.traceAim||actor()?.traceChannel));
}
function togglePerspective(){
  if(!active()||spectating()||downed()||hiding()||monitoring()||deadHunter()||actor()?.work||actor()?.transit||questUI.open||view.traceAim||actor()?.traceChannel)return;
  view.perspective=nextCameraMode(view.perspective);
  // Preserve the camera angle when switching presentation modes.
  if(view.perspective===FREE_ORBIT){view.pitch=clamp(view.pitch,-1,.55);notice("มุมมองอิสระ · ลากหมุนรอบตัว · เดินเพื่อหันหน้า",2300);}

  syncPerspectiveButton();
}
perspectiveButton.onclick=togglePerspective;
const liveMinimap=createLiveMinimap($("liveMinimap"),$("liveMinimapCanvas"),$("liveMinimapFloor"),$("liveMinimapCross"));
const syncHunterLife=createHunterLifeHUD($("hud"));
let wasSpectator = false;
const keys = new Set();
let kairosSeen=0,kairosTick=null;
let osmanProtectPointer=null,seenOsmanCapture=null,seenOsmanNotice=0,seenOsmanWorld=0,seenVelcrossNotice=0;
const stick = { right: 0, forward: 0 };
const held = (code) => Number(keys.has(code));
const active = () => game && !paused && !finished && !playing() && !teamUI.open && !practiceUI.isOpen;
const ownHunter=()=>game&&me!=null?hunters(game).find(g=>g.slot===me):null;
const hunting = () => !!ownHunter();
const deadHunter=()=>hunterRespawning(ownHunter());
const hunterWorld=(world,g)=>g&&world.partner===g?{...world,ghost:g,partner:world.ghost,inactivityMarks:inactivityPresentationMarks(world,g)}:world;
let cachedPhotoView=null,cachedPhotoSource=null,cachedPhotoSlot=null;
const clearPhotoView=()=>{cachedPhotoView=cachedPhotoSource=cachedPhotoSlot=null;};
const localWorld=()=>{
 if(!game||!osmanState(game)||game.result)return hunterWorld(game,ownHunter());
 if(cachedPhotoSource!==game||cachedPhotoSlot!==me||!cachedPhotoView){
   cachedPhotoSource=game;cachedPhotoSlot=me;cachedPhotoView=stateFor(game,me);
 }
 return cachedPhotoView;
};
const spectating = () => !!arena||!!game?.players[me]?.eliminated && !hunting();
const downed = ()=>!!game?.players[me]?.downed&&!hunting();
const hiding = () => !spectating() && !!(game?.players[me]?.hidden||game?.players[me]?.hospitalHide);
const actor = () => ownHunter() || game?.players[me];
const motionAxes=()=>({forward:held("KeyW")-held("KeyS")+stick.forward,right:held("KeyD")-held("KeyA")+stick.right});
const aimingWhileMoving=axes=>Math.hypot(axes.forward,axes.right)>.05&&!immobilised()&&!hiding()&&!monitoring()&&!spectating()&&!downed()&&(!hunting()||!listening(actor()));
const explicitControlAim=()=>!!(view.traceAim||photoHeld()||romanAim||use==="roman:place"||hunting()&&shadowActive(actor()));
const aimForControls=(moving=false)=>explicitControlAim()?{yaw:view.yaw,pitch:view.pitch}:controlAim(view,actor(),moving,motionAxes());
const nextControlAim=()=>aimForControls(aimingWhileMoving(motionAxes()));
const monitoring = () => !!game && !spectating() && watching(actor());
const immobilised = () => hunting() && (actor()?.velcrossRecovery || deadHunter() || waitingToHunt(actor()) || actor().stun || actor().delay || actor().frozen);
const movementInterrupted=()=>hunting()&&(deadHunter()||waitingToHunt(actor())||actor().stun||actor().frozen||actor().delay||hitRecovery(actor()));
function teamReply(result){
  if(result?.rescue)return; // rescue cooldown is shown only on its action button
  const reasons={reserved:"มีคนจองของแล้ว","light-locked":"ไฟฉายเป็นของประจำตัว ส่งต่อไม่ได้",autonomous:"บอทเล่นอัตโนมัติ","out-of-reach":"ต้องอยู่ใกล้ 2 เมตรและเห็นกัน","full":"ผู้รับของเต็ม",cooldown:"รอ 2 วินาทีก่อนปักหมุด","offer-missing":"คำขอหมดอายุ","archive-unseen":"ยังส่งช่วงนี้ไม่ได้"};
  if(!result?.ok)notice("ทำรายการไม่ได้ · "+(reasons[result?.reason]||"ลองใหม่"),1800);
  else notice(result.ping?(downed()?"ส่งคำขอช่วยเหลือแล้ว":"ส่งสัญญาณแล้ว"):result.accepted?"ส่งไอเทมสำเร็จ":"ส่งรายการแล้ว",1100);
}
function sendTeamMessage(message){
  if(!game||game.result||playing()||hunting()||spectating()||hiding()||(downed()&&message?.type!=="requestRescue")||(monitoring()&&message?.type!=="archivePing"))return;
  if(message.type==="requestRescue"&&rescueCallRemaining(game,me)>0)return;
  if(hosting())teamReply({...applyTeamMessage(game,me,message),rescue:message.type==="requestRescue"});
  else lobby.send({type:"team-action",message});
}
function sendArchivePing(clip){
  if(!archiveShareChoices(game,me).some(c=>c.index===clip))return;
  sendTeamMessage({type:"archivePing",clip});
}
const shareButtons=[...$("archiveShare").querySelectorAll("button")];
for(const button of shareButtons)button.onclick=()=>sendArchivePing(Number(button.dataset.clip));
let archiveShareSignature;
function syncArchiveShare(game,enabled){
  const choices=enabled?archiveShareChoices(game,me):[],current=game.team?.pings?.[me];
  const signature=JSON.stringify([choices,current?.kind==="archive"?current.clip:null]);
  if(signature===archiveShareSignature)return;archiveShareSignature=signature;
  $("archiveShare").hidden=!choices.length;
  for(const button of shareButtons){
    const record=choices.find(c=>c.index===Number(button.dataset.clip));
    button.hidden=!record;
    if(!record)continue;
    const label=(record.index+1)+" · "+record.room;
    if(button.textContent!==label)button.textContent=label;
    button.setAttribute("aria-label","ส่งกริ่งช่วง "+(record.index+1)+" ห้อง "+record.room);
    button.title="ส่งกริ่งช่วง "+(record.index+1)+" · "+(record.index+1);
    button.setAttribute("aria-pressed",String(current?.kind==="archive"&&current.clip===record.index));
  }
}
const teamUI=createTeamUI(sendTeamMessage,p=>belt.current(p),()=>{
  clearControls();if(document.pointerLockElement)document.exitPointerLock?.();
},text=>notice(text,3200),()=>{if(document.pointerLockElement)document.exitPointerLock?.();});
const questUI=createQuestUI(document,command=>{
  if(wardDrills.active)wardDrills.input(command);
  else use=command;
},{
  onOpen(){if(wardDrills.active)return;teamUI.close();clearControls();unlockMonitorPointer();},
  onMistake(){sound(wardDrills.active?"wrong":"questFail");},
});
const wardDrills=setupWardDrills(questUI,sound);
const taskLinkGuard=createTaskLinkInputGuard(document);
const taskLinkUI=createTaskLinkUI(document,{
  send:queueTaskLinkAction,
  location:s=>game?.dorm&&typeof s.room==="string"&&s.room?s.room:mapLevelName(game,s.floor)+" · "+(typeof s.room==="string"&&s.room?s.room:locationLabel({...s,...(game?.dorm?{v2:true}:{})},game)),
  floorLabel:f=>mapLevelName(game,f),
  labelOwner:slot=>displayName(game?.players[slot]?.name,slot),
  onOpen(){teamUI.quickClose();clearControls();unlockMonitorPointer();},
  onClose(){},
  onNotice:message=>notice(message,2200),
});
let lastTrackerAt=-Infinity,lastTrackerEnabled=false;
const questTracker=createQuestTracker(document,{
  onJournal:()=>{if(active()&&!hunting())pause();},
  onTrack:id=>{if(paused&&game)updateJournal(game,me,view.yaw,true,sendArchivePing,id);},
  labelLocation:t=>Number.isFinite(t.floor)?hospitalLevelName(t.floor)+(t.name?" · "+hospitalStationLabel(t):Number.isFinite(t.x)&&Number.isFinite(t.z)?" · "+locationLabel(t):""):"",
  labelOwner:slot=>displayName(game?.players[slot]?.name,slot),
});
// Practice actions are deliberately not part of the Guest input protocol.
const practiceUI=createPracticeUI({
  world:()=>game,
  available:()=>!!(game?.practice&&!game.result&&!lobby&&me===0&&!paused&&!finished&&!playing()&&practiceSandboxView(game)),
  send:command=>{
    const result=applyPracticeCommand(game,command,{localHost:!lobby&&hosting(),slot:me});
    if(result.ok&&result.selfChanged&&actor()){
      clearControls();Object.assign(view,{yaw:actor().yaw-(hunting()?Math.PI:0),pitch:0,light:false,crouch:false,lightLife:hunting()?0:lightEpoch(actor()),impact:null,effect:null});
      $("impactShade").hidden=true;$("hud").classList.remove("localImpact");view.impactSeq=actor()?.impactCue?.seq||0;
    }
    if(result.ok)refreshHUD();return result;
  },
  onOpen:()=>{teamUI.close();questUI.close();taskLinkUI.close();clearControls();unlockMonitorPointer();},
  onClose:()=>{if(active()&&!deadHunter())lock();},
  onReset:()=>startPractice(game.practice),
});
const turned = () => document.documentElement.classList.contains("turned");
const hosting = () => !lobby || lobby.host;
const mapLevelName=(game,floor)=>game?.hospital?hospitalLevelName(floor):levelName(floor);
const clock = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
function resize() {
  scene.resize($("quality").value === "low",$("quality").value);
}
const syncScreen = setupLandscape(resize, unlock);
setupAudioLifecycle();
// Menu confirmation is separate from successful in-game action cues.
document.addEventListener("click",event=>{
  const button=event.target.closest?.("button");
  if(!event.isTrusted || !button || button.disabled || button.id==="sound")return;
  if(button.closest("#box, #home") || ["map","pause"].includes(button.id))sound("ui");
},true);

// Map and mode are round details, independent of the game's title screen.
let workInput=null;
const work=workPanel(packet=>{
  if(drills.active)drills.input(packet);
  else workInput=packet;
},sound,()=>{
  if(drills.active)return;
  clearControls();unlockMonitorPointer();teamUI.close();
});
const drills=setupDormDrills(work,sound);
let selectedMap="dorm",pair=false,soloBots=0,soloScope="auto";
const nextScope=value=>value==="full"?"auto":"full";
function setupMaps(selector,scope,count){
 for(const card of document.querySelectorAll(selector)){
  const info=scopeSummary(card.dataset.mapId??card.dataset.practiceMap,scope,count);
  card.querySelector("time").textContent=info.time;
  card.querySelector("small").textContent=info.name+" · "+info.floors+" ชั้น · "+info.required+" งาน";
  card.title=info.text+" · "+info.routes+" ทางออก";
 }
}
function updateSoloScope(){
 const n=soloBots+1,button=$("soloScope"),full=soloScope==="full";
 button.textContent=full?"เต็มแมพ":"อัตโนมัติ";
 button.setAttribute("aria-pressed",String(full));
 button.setAttribute("aria-label","ขนาดแมพ "+button.textContent+" · กดเพื่อสลับ");
 button.title=full?"ใช้ผังเต็ม · กดเพื่อปรับตามจำนวนคน":"ปรับตามจำนวนคนรวมบอท · กดเพื่อเล่นเต็มแมพ";
 setupMaps(".setupMap[data-map-id]",soloScope,n);
 $("roundTime").textContent=scopeSummary(selectedMap,soloScope,n).time;
 $("soloHunterInfo").textContent=pair?n<5?"แนะนำคน 5+":"สุ่มตัวที่ 2":"บอท";
}
$("soloScope").onclick=()=>{soloScope=nextScope(soloScope);updateSoloScope();};
function chooseMap(map){
  selectedMap=map;
  const hospital=map==="hospital",info=hospital?hospitalScenario:scenario;
  for(const el of document.querySelectorAll("[data-map-id]"))el.setAttribute("aria-pressed",String(el.dataset.mapId===map));
  for(const el of document.querySelectorAll("[data-map]"))el.textContent=info.map;
  for(const el of document.querySelectorAll(".roundInfo [data-mode]"))el.textContent="โหมด"+info.mode;
  for(const el of document.querySelectorAll("[data-episode]"))el.textContent=info.episode;
  updateSoloScope();
  if($("guestLimit"))$("guestLimit").textContent="1–9 คน";
  $("openPractice").hidden=false;
  $("openDrills").hidden=hospital;
  $("openWardDrills").hidden=!hospital;
  $("dormInstructions").hidden=hospital;$("hospitalInstructions").hidden=!hospital;

}
for(const button of document.querySelectorAll("[data-map-id]"))button.onclick=()=>chooseMap(button.dataset.mapId);
$("soloPair").onclick=()=>{
  pair=!pair;
  $("soloPair").setAttribute("aria-pressed",String(pair));
  $("soloPair").textContent=pair?"2 ตัว":"1 ตัว";
  $("soloPair").title=pair?"ผีตัวที่สองสุ่มชนิด":"ผู้ล่า 1 ตัว";
  updateSoloScope();
  $("soloPair").setAttribute("aria-label",pair?"ผู้ล่า 2 ตัว · ตัวที่สองสุ่ม":"ผู้ล่า 1 ตัว");
};
chooseMap("dorm");
$("soloCount").onclick=()=>chooseFrom($("soloCount"),"จำนวนเพื่อนบอท",Array.from({length:8},(_,n)=>({key:String(n),name:n+" คน"})),String(soloBots),key=>{soloBots=Number(key);$("soloCount").textContent=soloBots+" คน";updateSoloScope();});

function dialog(section, canBack = true) {
  for (const page of box.querySelectorAll("section")) page.hidden = page.id !== section;
  box.classList.toggle("lobby", section === "waiting" && !$("room").hidden);
  box.classList.toggle("guide", section === "paused");
  box.classList.toggle("prepare", section === "prepare"||section==="practice"||section==="arenaSetup");
  box.classList.toggle("practice", section==="practice");
  box.classList.toggle("instructions",section==="instructions");
  box.classList.toggle("result",section==="finish");
  $("back").hidden = !canBack;
  showPanel(section);
  if (section === "paused") $("resume").focus({ preventScroll: true });

}
const lobbyStore=()=>{try{return sessionStorage;}catch{return null;}};
function forgetLobby(){clearLobbySession(lobbyStore());}
function rememberLobby(current=lobby){
  if(!current||current.closed||current.inGame||game)return;
  saveLobbySession(lobbyStore(),{...current.snapshot(),room,slot:current.host?0:me});
}
let inviteTarget=invitationCode(location.href);
function configureInvite(code){
  inviteTarget=code;
  $("inviteInfo").hidden=!code;$("inviteInfo").textContent=code?"คำเชิญเข้าห้อง "+code+" · ตั้งชื่อแล้วกดเข้าห้อง":"";
  $("host").hidden=!!code;$("joinDivider").hidden=!!code;$("code").hidden=!!code;
  $("join").querySelector("button").textContent=code?"เข้าห้องจากลิงก์":"เข้าห้อง";
  $("playerName").required=!!code;
}
function clearInvite(){
  if(!inviteTarget)return;
  inviteTarget=null;configureInvite(null);
  try{const url=new URL(location.href);url.searchParams.delete("room");history.replaceState(null,"",url.href);}catch{}
}
function dismiss() {
  if (paused) resume();
  else if(!game&&box.dataset.section==="wardMenu"){dialog("instructions");$("openWardDrills").focus({preventScroll:true});}
  else if(!game&&box.dataset.section==="drillMenu"){dialog("instructions");$("openDrills").focus({preventScroll:true});}
  else if(!game&&box.dataset.section==="arenaSetup"){dialog("prepare");$("watchArena").focus({preventScroll:true});}
  else if(!game&&box.dataset.section==="practice"){dialog("prepare");}
  else if (!game) {
    lobby?.close();forgetLobby();
    lobby = null;
    syncVoiceUI();
    closePanel();
  }
}
setupPanels(dismiss);
$("back").onclick = dismiss;
$("how").onclick = () => dialog("instructions");
$("openWardDrills").onclick=()=>{unlock();dialog("wardMenu");};
$("openDrills").onclick=()=>{unlock();dialog("drillMenu");};
$("settings").onclick = () => dialog("options");
$("quality").onchange = resize;
$("brightness").oninput = () => (view.exposure = Number($("brightness").value) / 100);
function setAudio(value) {
  $("audio").checked = value;
  $("sound")
    .querySelector("use")
    .setAttribute("href", value ? "#i-sound" : "#i-muted");
  enable(value);
}
$("audio").onchange = () => setAudio($("audio").checked);
$("sound").onclick = () => setAudio(!$("audio").checked);
$("testAudio").onclick=()=>{
  $("audio").checked=true;
  $("sound").querySelector("use").setAttribute("href","#i-sound");
  previousOutputState="";
  testOutput();
  $("audioStatus").textContent="กำลังทดสอบเสียง 2 จังหวะ…";
};
let previousOutputState="";
function updateAudioStatus(){
  if($("options").hidden)return;
  const state=outputState();
  if(previousOutputState===state)return;
  previousOutputState=state;
  $("audioStatus").textContent=({
    muted:"ปิดเสียงเกม", waiting:"แตะเพื่ออนุญาตเสียง",
    recovering:"กำลังเชื่อมเสียง · แตะทดสอบได้",
    ready:"ช่องเสียงพร้อม · กดทดสอบเพื่อฟังเสียง 2 จังหวะ"
  })[state];
}
const reduceHaunt=$("reduceHaunt");
try{const saved=localStorage.getItem("0333-reduce-haunt");reduceHaunt.checked=saved===null?matchMedia("(prefers-reduced-motion: reduce)").matches:saved==="1";}catch{}
view.reduceHaunt=reduceHaunt.checked;
reduceHaunt.onchange=()=>{
  view.reduceHaunt=reduceHaunt.checked;
  try{localStorage.setItem("0333-reduce-haunt",reduceHaunt.checked?"1":"0");}catch{}
};
let lastHauntCue="",hauntCaptionUntil=0,hauntCaptionText="";
let lastFearSeq=0,fearOpacity=-1;
function resetFear(){
  lastFearSeq=0;fearOpacity=0;
  $("fearShade").style.opacity="0";
}
function localFear(dt){
  const suspended=!!(paused||teamUI.open||document.hidden);
  const suppress=!game||game.result||finished||playing()||hunting()||spectating()||hiding()||monitoring();
  const cue=game?(hosting()?fearCueFor(game,me):game.fearCue):null;
  const fresh=!!cue&&cue.seq>lastFearSeq;
  if(cue)lastFearSeq=Math.max(lastFearSeq,cue.seq);
  const fear={level:sanityFear(game,game?.players?.[me],me),caption:cue?.caption||0,cause:cue?.cause,breath:fresh};
  const present=fearPresentation(fear,view.reduceHaunt,!suspended&&!suppress);
  const opacity=Math.round(present.opacity*fearShadeMultiplier(game?.players?.[me])*100)/100;
  if(opacity!==fearOpacity){fearOpacity=opacity;$("fearShade").style.opacity=String(opacity);}
  if(!present.caption&&!present.breath)return "";
  // Preserve priority for actual haunt/audio and imminent capture. Do not
  // infer danger through a wall to avoid leaking hidden ghost position.
  const g=game?.ghost,p=game?.players?.[me];
  const urgent=!!(p&&g?.active&&!g.delay&&!g.stun&&distance(p,g)<=4.5&&sight(p,g,game));
  const competing=!!(!suppress&&(urgent||hauntFor(game,me)));
  if(present.breath&&!competing)sound("fearBreath");
  return competing?"":present.caption;
}
function localHaunt(now,fearCaption=""){
  view.suppressHaunt=!!(!active()||hunting()||spectating()||downed()||monitoring()||hiding());
  const caption=$("hauntCaption"),event=view.suppressHaunt?null:hauntFor(game,me),cue=hauntCue(event);
  if(cue&&cue.id!==lastHauntCue){
    lastHauntCue=cue.id;
    if(!view.reduceHaunt&&!cue.silent)sound(cue.sound||"hauntStep");
    hauntCaptionText=cue.label;hauntCaptionUntil=now+1100;
  }
  // Actual haunt captions have priority. The self-breath caption is a
  // short fallback only, with no additional element or HUD layout shift.
  const hauntVisible=!!event&&now<hauntCaptionUntil;
  const text=hauntVisible?hauntCaptionText:!event?fearCaption:"";
  if(text&&caption.textContent!==text)caption.textContent=text;
  caption.hidden=!text;
}
const musicInput=$("musicVolume");
try {
  const saved=localStorage.getItem("0333-music-volume");
  if(saved!==null && Number.isFinite(Number(saved)))musicInput.value=String(Math.max(0,Math.min(100,Number(saved))));
} catch {}
setMusic(Number(musicInput.value)/100);
musicInput.oninput=()=>{
  setMusic(Number(musicInput.value)/100);
  try {localStorage.setItem("0333-music-volume",musicInput.value);} catch {}
};
let soloHumanPerk="composure",soloMinorPerks=[],soloGhostMinorPerks=[];
function minorButton(id,side,ids,label="เสริม"){
 const button=$(id),names=minorNames(side,ids);button.textContent=label+" "+names.length+"/2";button.title=names.join(" · ")||"เลือกเปิร์กเสริม";button.setAttribute("aria-label",button.textContent+" · "+button.title);
}
$("soloMinorPerks").onclick=()=>chooseMinorPerksPopup($("soloMinorPerks"),"survivors",soloMinorPerks,ids=>{soloMinorPerks=ids;minorButton("soloMinorPerks","survivors",ids);});
$("soloGhostMinorPerks").onclick=()=>chooseMinorPerksPopup($("soloGhostMinorPerks"),"hunters",soloGhostMinorPerks,ids=>{soloGhostMinorPerks=ids;minorButton("soloGhostMinorPerks","hunters",ids);});
function setHumanPerkIcon(button,id){
 const name=HUMAN_PERKS[id]?.name||"เลือกเปิร์ก";
 button.querySelector("use").setAttribute("href","#i-perk-"+id);button.title=name;button.setAttribute("aria-label","เลือกเปิร์กมนุษย์ · "+name);
}
function humanPicker(button,job,current,onPick){
 const allowed=eligibleHumanPerks(jobs[job]);
 choosePerkPopup(button,Object.entries(HUMAN_PERKS).map(([key,item])=>({key,...item,disabled:!allowed.includes(key)})),current,onPick,"เลือกเปิร์กมนุษย์");
}
$("soloHumanPerk").onclick=()=>humanPicker($("soloHumanPerk"),$("soloJob").value,soloHumanPerk,id=>{soloHumanPerk=id;setHumanPerkIcon($("soloHumanPerk"),id);});
// Content-addressed stills captured from the current game models.
// No WebGL work, even on the first setup entry or character selection.
const roundPortraits={humans:ROLE_PORTRAITS,ghosts:ROLE_PORTRAITS};
function setupPortrait(id,key){
  const img=$(id),glyph=img.previousElementSibling,url=ROLE_PORTRAITS[key];
  glyph.querySelector("use").setAttribute("href","#i-skill-"+key);
  img.dataset.role=key;
  img.hidden=!url;glyph.toggleAttribute("hidden",!!url);
  // A missing asset never leaves the role card empty.
  img.onerror=()=>{img.hidden=true;glyph.removeAttribute("hidden");};
  img.onload=()=>{img.hidden=false;glyph.setAttribute("hidden","");};
  if(url&&img.getAttribute("src")!==url)img.src=url;
}
function showAbilities() {
  const allowed=eligibleHumanPerks(jobs[$("soloJob").value]);
  if(!allowed.includes(soloHumanPerk))soloHumanPerk=allowed[0]||"composure";
  setupPortrait("soloHumanPortrait",$("soloJob").value);
  setupPortrait("soloGhostPortrait",$("soloGhost").value);
  setHumanPerkIcon($("soloHumanPerk"),soloHumanPerk);
  for (const [id, key, roles] of [["job", $("soloJob").value, jobs], ["ghost", $("soloGhost").value, ghosts]]) {
    const info=roles[key];
    $(id + "Power").parentElement.querySelector("use").setAttribute("href","#i-skill-"+key);
    $(id + "Power").textContent = info.skill;
    $(id + "Hint").textContent = info.detail;
    $(id + "Hint").scrollTop=0;
  }
}
for(const portrait of $("prepare").querySelectorAll("[data-picker]")){
  portrait.onclick=()=>$(portrait.dataset.picker).click();
}
$("soloJob").onchange = $("soloGhost").onchange = showAbilities;
$("solo").onclick = $("try").onclick = () => {
  setChoice("difficulty",$("soloLevel").value);
  showAbilities();
  dialog("prepare");
};
$("play").onclick = () => {
  setChoice("soloLevel",$("difficulty").value);
  startSolo();
};

// Practice loadouts belong to a fresh local round, never the online lobby.
let practiceConfig=null;
const practiceOpponentDefaults=[
 {key:"random",name:"สุ่มเปิร์ก",detail:"สุ่มเหมือนการเล่นปกติ"},
 {key:"none",name:"ไม่มีเปิร์ก",detail:"ใช้เพื่อฝึกเทียบกติกาพื้นฐานเท่านั้น"},
];
function opponentItems(cfg){
 const perks=cfg.side==="ghost"?HUMAN_PERKS:PERKS;
 const allowed=practiceOpponentPerks(cfg);
 return [...practiceOpponentDefaults,...Object.entries(perks).map(([key,value])=>({key,...value,disabled:!allowed.includes(key)}))];
}
function renderPractice(){
  const cfg=practiceConfig=practiceOptions(practiceConfig||{}),ghost=cfg.side==="ghost";
  minorButton("practiceMinorPerks",ghost?"hunters":"survivors",cfg.minorPerks,"เสริมตัวเอง");
  minorButton("practiceOpponentMinorPerks",ghost?"survivors":"hunters",cfg.opponentMinorPerks,"เสริมคู่ฝึก");
  for(const button of $("practice").querySelectorAll("[data-practice-side]"))button.setAttribute("aria-pressed",String(button.dataset.practiceSide===cfg.side));
  for(const button of $("practice").querySelectorAll("[data-practice-map]"))button.setAttribute("aria-pressed",String(button.dataset.practiceMap===cfg.map));
  for(const button of $("practiceScope").querySelectorAll("button"))
    button.setAttribute("aria-pressed",String(button.dataset.practiceScope===(cfg.mapScope??"full")));
  setupMaps("[data-practice-map]",cfg.mapScope??"full",cfg.count);
  $("practiceJobWrap").hidden=ghost;$("practicePerkWrap").hidden=!ghost;
  if(!ghost)setupPortrait("practiceHumanPortrait",cfg.job);
  setupPortrait("practiceGhostPortrait",cfg.ghostType);
  $("practiceJob").textContent=jobs[cfg.job].name;
  $("practiceJobPower").textContent=jobs[cfg.job].skill;
  $("practiceJobDetail").textContent=jobs[cfg.job].detail;
  $("practiceJobDetail").scrollTop=0;
  $("practiceGhostLabel").textContent=ghost?"ผีของคุณ":"ชนิดผีที่เจอ";
  $("practiceGhost").textContent=ghosts[cfg.ghostType].name;
  $("practiceGhostPower").textContent=ghosts[cfg.ghostType].skill;
  $("practiceGhostDetail").textContent=ghosts[cfg.ghostType].detail;
  $("practiceGhostDetail").scrollTop=0;
  $("practiceBotLabel").textContent=ghost?"คนบอท":"เพื่อนบอท";
  $("practiceCount").textContent=cfg.count+" คน";
  $("practiceLevel").textContent=practiceLevels[cfg.difficulty];
  const opponent=$("practiceOpponentPerk"),opponentItem=opponentItems(cfg).find(item=>item.key===cfg.opponentPerk);
  opponent.querySelector("use").setAttribute("href","#i-perk-"+cfg.opponentPerk);
  const opponentName=(ghost?"เปิร์กคนบอททุกตัว":"เปิร์กผีบอท")+" · "+opponentItem.name;
  opponent.title=opponentName;opponent.setAttribute("aria-label",opponentName);
  opponent.dataset.side=ghost?"human":"ghost";
  if(!ghost)setHumanPerkIcon($("practiceHumanPerk"),cfg.humanPerk);
  if(ghost){
    $("practicePerk").querySelector("use").setAttribute("href","#i-perk-"+cfg.perk);
    $("practicePerkLarge").setAttribute("href","#i-perk-"+cfg.perk);
    $("practicePerk").querySelector("span").textContent=PERKS[cfg.perk].name;
    $("practicePerkDetail").textContent=PERKS[cfg.perk].detail;
    $("practicePerkDetail").scrollTop=0;
  }
}
function openPractice(){
  if(!practiceConfig)practiceConfig=practiceOptions({job:$("soloJob").value,ghostType:$("soloGhost").value,difficulty:$("difficulty").value,humanPerk:soloHumanPerk,map:selectedMap});
  renderPractice();dialog("practice");
}
function changePractice(patch){practiceConfig=practiceOptions({...practiceConfig,...patch});renderPractice();}
function practiceChoice(id,title,items,current,onPick){chooseFrom($(id),title,items,current,onPick);}
$("openPractice").onclick=openPractice;
for(const button of $("practiceScope").querySelectorAll("button"))button.onclick=()=>changePractice({mapScope:button.dataset.practiceScope});
for(const button of $("practice").querySelectorAll("[data-practice-map]"))button.onclick=()=>changePractice({map:button.dataset.practiceMap});
for(const button of $("practice").querySelectorAll("[data-practice-side]"))button.onclick=()=>{
 const side=button.dataset.practiceSide;if(side!==practiceConfig.side)changePractice({side,count:side==="ghost"?3:1});
};
$("practiceMinorPerks").onclick=()=>chooseMinorPerksPopup($("practiceMinorPerks"),practiceConfig.side==="ghost"?"hunters":"survivors",practiceConfig.minorPerks,ids=>changePractice({minorPerks:ids}));
$("practiceOpponentMinorPerks").onclick=()=>chooseMinorPerksPopup($("practiceOpponentMinorPerks"),practiceConfig.side==="ghost"?"survivors":"hunters",practiceConfig.opponentMinorPerks,ids=>changePractice({opponentMinorPerks:ids}));
$("practiceHumanPerk").onclick=()=>humanPicker($("practiceHumanPerk"),practiceConfig.job,practiceConfig.humanPerk,id=>changePractice({humanPerk:id}));
$("practiceJob").onclick=()=>chooseCharacterPopup($("practiceJob"),"อาชีพของคุณ",roleItems(jobs),practiceConfig.job,key=>changePractice({job:key}));
$("practiceGhost").onclick=()=>chooseCharacterPopup($("practiceGhost"),"ชนิดผี",roleItems(ghosts),practiceConfig.ghostType,key=>changePractice({ghostType:key}));
$("practiceCount").onclick=()=>{
 const ghost=practiceConfig.side==="ghost",counts=Array.from({length:ghost?9:8},(_,i)=>i);
 practiceChoice("practiceCount",ghost?"จำนวนคนบอท":"จำนวนเพื่อนบอท",counts.map(n=>({key:String(n),name:n+" คน"})),String(practiceConfig.count),key=>changePractice({count:Number(key)}));
};
$("practiceLevel").onclick=()=>practiceChoice("practiceLevel","ความยาก",Object.entries(practiceLevels).map(([key,name])=>({key,name})),practiceConfig.difficulty,key=>changePractice({difficulty:key}));
$("practiceOpponentPerk").onclick=()=>{
 const cfg=practiceConfig;
 choosePerkPopup($("practiceOpponentPerk"),opponentItems(cfg),cfg.opponentPerk,key=>changePractice({opponentPerk:key}),
   cfg.side==="ghost"?"เปิร์กคนบอททุกตัว · ห้องฝึก":"เปิร์กผีบอท · ห้องฝึก");
};
$("practicePerk").onclick=()=>{
 const allowed=practicePerks(practiceConfig);
 choosePerkPopup($("practicePerk"),Object.entries(PERKS).map(([key,item])=>({key,...item,disabled:!allowed.includes(key)})),practiceConfig.perk,key=>changePractice({perk:key}));
};
function startPractice(cfg=practiceConfig){
 unlock();practiceConfig=practiceOptions(cfg||{});begin(createPracticeGame(practiceConfig),0);
}
$("practicePlay").onclick=()=>startPractice();
$("practiceReset").onclick=()=>{if(game?.practice&&!lobby)startPractice(game.practice);};
$("practiceSetup").onclick=()=>{if(arena)return leaveArena();if(game?.practice&&!lobby){practiceConfig=practiceOptions(game.practice);home();openPractice();}};
function startSolo() {
  unlock();
  // Optional local teammates use the same ordinary bot/quest/rescue rules
  // as a lobby team. Zero remains the original solo default.
  const bots=Array.from({length:soloBots},(_,i)=>i+1),job=$("soloJob").value;
  const otherJobs=Object.keys(jobs).filter(id=>id!==job);
  const careers={0:job},humanPerks={0:soloHumanPerk},humanMinorPerks={0:soloMinorPerks};
  bots.forEach((slot,i)=>{careers[slot]=otherJobs[i%otherJobs.length];humanPerks[slot]="random";humanMinorPerks[slot]=recommendedMinorPerks("survivors",careers[slot]);});
  begin(newGame([0,...bots], { map:selectedMap,mapScope:soloScope,dormV2:selectedMap==="dorm",secondGhost:pair?{type:Object.keys(ghosts)[Math.floor(Math.random()*Object.keys(ghosts).length)]}:null, difficulty: $("soloLevel").value, careers,
    ghostType: $("soloGhost").value, ghostPerk:"random",ghostMinorPerks:soloGhostMinorPerks, humanMinorPerks,humanPerks, botSlots:bots,rescuePilot:true,selfRevive:true, investigation:true,archiveMode:false,questEnabled:true }), 0);
}


const arenaSetup=setupArena($,roleItems);
function openArena(){
  arenaSetup.open({map:selectedMap,mapScope:soloScope,survivorCount:soloBots?soloBots+1:4,hunterCount:pair?2:1});
  dialog("arenaSetup");
}
$("watchArena").onclick=openArena;
$("arenaPlay").onclick=startArena;

// A viewer owns no seat. Keep the simulation isolated from local controls,
// the network input queue, story cutscenes and interactive puzzle panels.
function startArena(){
  if(lobby)return;
  unlock();resetRound();closePanel();
  arena=new BotArena(arenaSetup.config);game=arena.game;me=-1;
  setWeatherDry(true);setMusicMode("game");
  $("home").hidden=true;
  arenaPanel=arenaHUD(arena,$,clock,()=>{paused=!paused;},leaveArena);
  arenaPanel.update(false);
  lastFrame=performance.now();
}
function leaveArena(){
  home();
  openArena();
  $("arenaPlay").focus({preventScroll:true});
}
function arenaFrame(now,dt){
  if(finished)return;
  if(!paused){
    arena.advance(dt);
    if(game.result)return end();
  }
  arenaPanel.update(paused);
  arena.withView((round,p,slot)=>{
    if(arena.waiting)lastAudioState=null;
    else if(!paused){
      const next=audioSnapshot(round,p,{ghost:!!p.type});
      if(next.skill===lastAudioState?.skill)for(const cue of gameSoundCues(lastAudioState,next))sound(cue);
      lastAudioState=next;
      ambience(now,p.motion>.1&&!p.type,!!p.running,0);
    }
    const camera={...view,...arena.camera,exposure:view.exposure*1.4,suppressHaunt:true,
      traceAim:false,effect:null,heartbeatPresentation:null};
    if(scene.render(now,round,slot,camera,null))$("loading").hidden=true;
  });
}

function resetRound() {
  if(arenaPanel){
    arenaPanel.destroy();
    arena=arenaPanel=null;
    me=0;
  }
  practiceUI.close(false);$("practiceSandboxToggle").hidden=true;
  stopExitOpeningSounds();remoteInputAt.clear();
  if(game?.hospital)silenceEffects();
  questUI.close();resetTaskLinkUI();questTracker.reset();lastTrackerAt=-Infinity;lastTrackerEnabled=false;
  archiveCue=-1;nearWarningActive=false;stopFilm();
  renderRoundSummary($("roundSummary"),null,me,null);
  wasSpectator=false;view.spectateSlot=null;view.spectateZoom=2.55;
  $("hud").classList.remove("spectating"); $("spectator").hidden=true;
  filmRound = activeFilm = filmVotes = null;
  sentFilmVote = false;
  pendingVotes.clear();
  releasedFilms.clear();
  postscriptViewed=pendingPostscript=false;
  game = latest = lastAudioState = null;view.photoSeq=0;view.photoFlashAt=-Infinity;$("photoAim").hidden=true;$("hud").classList.remove("photoCaptured");view.hospitalBoarding=null;view.boardingAt=null;view.impact=null;view.impactSeq=0;$("impactShade").hidden=true;$("hud").classList.remove("localImpact");
  setWeatherDry(false);setMusicMode("menu");
  resetFear();
  view.speakers=[];voiceReceivedAt=lastVoiceSend=-Infinity;
  syncVoiceUI();
  finished = paused = false;
  document.exitPointerLock?.();
  clearControls();
  ambience(performance.now(), false, false, 0);
  $("injury").style.opacity = 0;
  $("home").hidden = false;
  $("hud").hidden = true;
  $("practiceTag").hidden=true;
}
function home() {
  teamUI.close();
  lobby?.close();forgetLobby();
  lobby = null;
  syncVoiceUI();
  resetRound();
  closePanel();
}
$("homeButton").onclick = home;
$("quit").onclick = () => askToLeave($("quit"), lobby?.host
  ? "ถ้าคุณออก ห้องจะปิดและเพื่อนทุกคนจะออกจากรอบนี้ด้วย"
  : "ความคืบหน้าในรอบนี้จะหายไป", home);
for(const id of ["playerName","roomName"]){
 const field=$(id);
 const cap=()=>{const value=limitNameLength(field.value);if(value!==field.value)field.value=value;};
 field.addEventListener("input",event=>{if(!event.isComposing)cap();});
 field.addEventListener("compositionend",cap);
}
let preferredName="";
try{preferredName=normalizeName(localStorage.getItem("0333-player-name"));}catch{}
function saveName(value){
  preferredName=normalizeName(value);
  try{localStorage.setItem("0333-player-name",preferredName);}catch{}
  return preferredName;
}
function showFriends(error = "") {
  home();
  dialog("friends");
  $("playerName").value=preferredName;
  configureInvite(inviteTarget);
  const offline = location.protocol === "file:";
  $("host").disabled = offline;
  $("join").querySelector("button").disabled = offline;
  $("error").textContent = offline ? "ชุดดาวน์โหลดใช้เล่นคนเดียว เปิดเกมผ่านเว็บเพื่อเล่นกับเพื่อน" : error;
}
$("multi").onclick = () => {clearInvite();showFriends();};
$("host").onclick = () => {saveName($("playerName").value);openLobby(true,roomCode());};
$("join").onsubmit = (e) => {
  e.preventDefault();
  const code = inviteTarget||$("code").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    $("error").textContent = "ใช้รหัสห้อง 6 ตัว เฉพาะ A–Z และ 0–9";
    $("code").focus();
    $("error").scrollIntoView({block: "nearest"});
    return;
  }
  if(inviteTarget&&!normalizeName($("playerName").value)){
    $("error").textContent="ตั้งชื่อก่อนเข้าห้อง";$("playerName").focus();return;
  }
  $("error").textContent = "";
  saveName($("playerName").value);
  openLobby(false, code);
};
$("playerName").addEventListener("keydown",e=>{
  if(inviteTarget&&e.key==="Enter"){e.preventDefault();$("join").requestSubmit();}
});
let copyTimer;
function inviteFeedback(text){
  $("copyResult").textContent=text;
  clearTimeout(copyTimer);copyTimer=setTimeout(()=>$("copyResult").textContent="",2400);
}
async function copyText(text){
  if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(text);return true;}catch{}}
  const field=document.createElement("textarea");field.value=text;field.readOnly=true;
  Object.assign(field.style,{position:"fixed",left:"-9999px",top:0});document.body.append(field);
  field.focus();field.select();let ok=false;try{ok=document.execCommand("copy");}catch{}field.remove();return ok;
}
$("copy").onclick=async()=>{
  const ok=await copyText($("number").textContent);
  inviteFeedback(ok?"คัดลอกแล้ว":"คัดลอกไม่ได้ กรุณาส่งรหัสให้เพื่อนเอง");
};
function publicInvite(){return invitationURL($("number").textContent,location.href,displayName(room?.names?.[me]||preferredName,me));}
function manualInvite(url){
  const field=$("inviteFallback");field.hidden=false;field.value=url;field.focus();field.select();
  inviteFeedback("คัดลอกลิงก์จากช่องที่แสดง");
}
$("copyInvite").onclick=async()=>{
  const url=publicInvite();if(!url)return;
  const ok=await copyText(url);if(ok)inviteFeedback("คัดลอกลิงก์แล้ว");else manualInvite(url);
};
$("shareInvite").onclick=async()=>{
  const url=publicInvite(),result=await shareInvitation(url,navigator,copyText);
  if(result==="shared")inviteFeedback("แชร์ลิงก์แล้ว");
  else if(result==="copied")inviteFeedback("คัดลอกลิงก์แล้ว");
  else if(result==="manual")manualInvite(url);
};
$("leave").onclick = dismiss;

function showRoom(snapshot, slot) {
  // Rematches use the original, locked roster.
  const entering=$("room").hidden;
  if (game) resetRound();
  room = snapshot;me=slot;
  chooseMap(room.map||'dorm');
  if(!lobby.host)lobby.applyLiveMap(room.map);
  const incoming=snapshot.seatRequests?.find(r=>r.to===slot);
  if(incoming&&($("seatSwap").hidden||$("seatSwap").dataset.request!==String(incoming.id)))hidePopup();
  renderRoom(snapshot, slot, lobby.inGame, roundPortraits);
  syncLobbyEconomy();syncLobbyMap();
  syncLobbyConnection();rememberLobby();
  syncLobbySpeaking(view.speakers);
  dialog("waiting", false);
  if(entering){
    $("humanSeats").scrollTop=$("ghostSeats").scrollTop=0;
    $("roster").querySelector(".self")?.scrollIntoView({block:"nearest"});
  }
}
$("rename").onsubmit=e=>{
  e.preventDefault();
  if(!lobby||game)return;
  const name=saveName($("roomName").value);
  $("roomName").value=name;
  if(lobby.host){chooseName(room,0,name);broadcastRoom();}
  else lobby.send({type:"name",name});
  $("roomName").blur();
};
function syncLobbyConnection(){
  if(!lobby||game)return;
  if($("room").hidden){$("connecting").textContent=lobby.everReady?"กำลังเชื่อมต่อห้องเดิม…":"กำลังเชื่อมต่อ…";return;}
  const pending=lobby.status!=="ready";
  if(pending){
    $("roomStatus").textContent="กำลังเชื่อมต่อห้องเดิม… รอได้ 5 นาที";$("roomStatus").title=$("roomStatus").textContent;
  }
  syncLobbyMap();
  if(lobby.host&&!lobby.canStart())$("start").disabled=true;
}
function broadcastRoom() {
  const guests = lobby.members();
  syncMembers(room, guests);
  for (const slot of guests) lobby.send({ type: "room", room:roomFor(room,slot), slot }, slot);
  showRoom(room, 0);
}
let seatFeedbackTimer,seatExpiryTimer;
function seatFeedback(text){
  clearTimeout(seatFeedbackTimer);
  $("seatFeedback").textContent=text;$("seatFeedback").hidden=!text;
  if(text)seatFeedbackTimer=setTimeout(()=>{$("seatFeedback").hidden=true;},3000);
}
const seatResultText={stale:"ที่นั่งหรือคำขอเปลี่ยนแล้ว ลองอีกครั้ง",pending:"กรุณาตอบหรือยกเลิกคำขอเดิม",busy:"ผู้เล่นคนนี้มีคำขออยู่แล้ว",moved:"ย้ายตำแหน่งแล้ว",requested:"ส่งคำขอสลับตำแหน่งแล้ว",swapped:"สลับตำแหน่งแล้ว",declined:"ปฏิเสธคำขอสลับตำแหน่ง",cancelled:"ยกเลิกคำขอสลับตำแหน่ง",expired:"คำขอสลับตำแหน่งหมดอายุ"};
function seatResultTo(slot,result){
  const text=seatResultText[result.ok?result.status:result.reason]||"ยังย้ายที่นั่งไม่ได้";
  if(slot===0)seatFeedback(text);
  else lobby.send({type:"seat-result",text},slot);
}
function scheduleSeatExpiry(){
  clearTimeout(seatExpiryTimer);
  if(!lobby?.host||!room?.seatRequests?.length)return;
  const current=room,currentLobby=lobby;
  const due=Math.min(...room.seatRequests.map(r=>r.expiresAt));
  seatExpiryTimer=setTimeout(()=>{
    if(lobby!==currentLobby||room!==current||game)return;
    const old=room.seatRequests.slice();
    if(pruneSeatRequests(room)){
      const active=new Set(room.seatRequests.map(r=>r.id));
      broadcastRoom();
      for(const request of old)if(!active.has(request.id)){
        seatResultTo(request.from,{ok:false,reason:"expired"});
        seatResultTo(request.to,{ok:false,reason:"expired"});
      }
    }
    scheduleSeatExpiry();
  },Math.max(1,Math.min(SEAT_REQUEST_MS,due-Date.now()+5)));
}
function handleSeatMove(slot,msg){
  const result=requestSeat(room,slot,msg.index,msg.expected,msg.fromIndex);
  // A rejected stale request may have pruned an old consent or found a
  // different occupant. Always send the current snapshot so the client
  // is never left with locked cards or an outdated seat token.
  broadcastRoom();scheduleSeatExpiry();
  seatResultTo(slot,result);
}
function handleSeatReply(slot,msg){
  const result=replySeatRequest(room,slot,msg.id,msg.decision);
  if(result.ok){
    broadcastRoom();scheduleSeatExpiry();
    for(const id of [result.request.from,result.request.to])seatResultTo(id,result);
  }else{broadcastRoom();scheduleSeatExpiry();seatResultTo(slot,result);}
}
function moveToSeat(index,expected,fromIndex=seatIndex(room,me)){
  if(!lobby||game||!room)return;
  const msg={type:"seat-move",index,expected,fromIndex};
  if(lobby.host)handleSeatMove(0,msg);else lobby.send(msg);
}
function respondSeat(decision){
  if(!lobby||game||!room)return;
  const card=$("seatSwap"),id=Number(card.dataset.request);
  if(card.hidden||!Number.isInteger(id))return;
  const msg={type:"seat-reply",id,decision};
  if(lobby.host)handleSeatReply(0,msg);else lobby.send(msg);
}
$("seatAccept").onclick=()=>respondSeat("accept");
$("seatDecline").onclick=()=>respondSeat($("seatSwap").dataset.incoming==="true"?"decline":"cancel");
function roleItems(data){
  return Object.entries(data).map(([key,item])=>({key,name:item.name,skill:item.skill,detail:item.detail,image:ROLE_PORTRAITS[key],icon:"#i-skill-"+key}));
}
for(const [id,data] of [["soloJob",jobs],["soloGhost",ghosts]]){
  const button=$(id);button.onclick=()=>chooseCharacterPopup(button,button.dataset.label,roleItems(data),button.value,key=>{
    setChoice(id,key);button.dispatchEvent(new Event("change",{bubbles:true}));
  });
}
$("roster").onclick=e=>{
  const seat=e.target.closest(".seat");if(!seat||!lobby||game||!room)return;
  const index=Number(seat.dataset.index),perm=seatPermission(room,me,index,false);
  const card=ghostCard(room,index);
  if(e.target.closest(".seatMinorPerk")&&perm.slot===me){
    const side=perm.ghost?"hunters":"survivors",current=perm.ghost?card.ghostMinorPerks:room.humanMinorPerks?.[me];
    chooseMinorPerksPopup(e.target.closest("button"),side,current,ids=>{
      if(!lobby||game||seatIndex(room,me)!==index)return;
      if(lobby.host){if(chooseMinorPerks(room,me,ids))broadcastRoom();}else lobby.send({type:"minor-perk-choice",ids});
    });return;
  }
  if(e.target.closest(".seatPerk")&&perm.ghost&&perm.slot===me){
    const allowed=roomPerks(room,card);choosePerkPopup(e.target.closest("button"),Object.entries(PERKS).map(([key,item])=>({key,...item,disabled:!allowed.includes(key)})),card.ghostPerk,id=>{if(!lobby||game||seatIndex(room,me)!==index)return;if(lobby.host){if(chooseGhostPerk(room,me,id))broadcastRoom();}else lobby.send({type:"perk-choice",id});});return;
  }
  if(e.target.closest(".seatPerk")&&!perm.ghost&&perm.slot===me){
    humanPicker(e.target.closest("button"),room.careers[me],room.humanPerks?.[me]||"composure",id=>{
      if(!lobby||game||hunterCard(room,me))return;
      if(lobby.host){if(chooseHumanPerk(room,me,id))broadcastRoom();}else lobby.send({type:"human-perk-choice",id});
    });return;
  }
  if(e.target.closest(".seatAction")){
    if(!lobby.host||!perm.action)return;
    if(perm.action==="add"){if(perm.ghost?addGhostBot(room,0,index):addBot(room,index))broadcastRoom();}
    else if(perm.action==="remove"){if(perm.ghost?removeGhostBot(room,0,index):removeBot(room,perm.slot))broadcastRoom();}
    else if(perm.action==="kick"){
      const slot=perm.slot,name=displayName(room.names?.[slot],slot),ownerLobby=lobby;
      askToLeave(e.target.closest("button"),"นำ "+name+" ออกจากห้องหรือไม่?",()=>{if(lobby===ownerLobby&&lobby.host&&!game&&lobby.members().includes(slot)&&!lobby.kick(slot,true))seatFeedback("รอให้การเชื่อมต่อกลับมาก่อน");},"เตะผู้เล่นออก?");
    }
    return;
  }
  const button=e.target.closest(".seatSelect");if(!button||!perm.select)return;
  const source=seatIndex(room,me);
  if(perm.mode==="move"||perm.mode==="swap"){moveToSeat(index,perm.token,source);return;}
  const take={key:"take-seat",name:perm.ghost?"เล่นเป็นผีเอง":"ย้ายเข้าที่นั่งนี้",detail:perm.ghost?"แทนบอทผี":"สลับตำแหน่งกับบอท",icon:"#i-person"};
  const choices=perm.ghost?[...roleItems(ghosts).map(item=>({...item,disabled:item.key==="osman"&&[room,room.second].some(other=>other&&other!==card&&other.ghostEnabled!==false&&other.ghostType==="osman"&&!other.ghostRandom)})),{key:"random",name:"สุ่มชนิดผี",detail:"สุ่มเมื่อเริ่มเกม",icon:"#i-perk-random"}]:roleItems(jobs);
  if(perm.mode==="ai-configure")choices.unshift(take);
  chooseCharacterPopup(button,perm.ghost?"เลือกชนิดผี":"เลือกตัวละคร",choices,perm.ghost?(card.ghostRandom?"random":card.ghostType):room.careers[perm.slot],key=>{
    if(!lobby||game||!room)return;
    if(seatToken(room,index)!==perm.token||seatIndex(room,me)!==source){seatFeedback(seatResultText.stale);return;}
    if(key==="take-seat"){moveToSeat(index,perm.token,source);return;}
    if(perm.ghost){
      if(lobby.host){chooseAbilities(room,0,null,key,index);broadcastRoom();}
      else if(perm.slot===me)lobby.send({type:"abilities",ghostType:key});
    }else if(lobby.host){
      if(perm.ai)chooseBotCareer(room,0,perm.slot,key);else if(perm.slot===me)chooseAbilities(room,0,key,null);
      broadcastRoom();
    }else if(perm.slot===me)lobby.send({type:"abilities",job:key});
  });
};
$("lobbyDifficulty").onclick=()=>{
  if(!lobby?.host||game||!room)return;
  if(cycleRoomDifficulty(room,me))broadcastRoom();
};
function syncLobbyMap(){
 const button=$("lobbyMap"),map=room?.map||"dorm";
 const scope=$("lobbyScope"),full=room?.mapScope==="full",n=room?humanCount(room):0;
 const info=n?scopeSummary(map,full?"full":"auto",n).text:"รอผู้รอดชีวิต";
 const warning=room?.second&&ghostPresent(room)&&ghostPresent(room.second)&&n<5;
 scope.disabled=!lobby?.host||!!game;
 scope.querySelector("b").textContent=(full?"เต็มแมพ":"Auto")+(warning?" · ผู้ล่า 2 แนะนำคน 5+":"");
 scope.querySelector("small").textContent=info;
 scope.title=lobby?.host?"สลับขนาดอัตโนมัติ / เต็มแมพ":"โฮสต์เป็นผู้เลือกขนาดแมพ";
 scope.setAttribute("aria-pressed",String(full));
 scope.setAttribute("aria-label","ขนาดแมพ "+scope.textContent+" · "+scope.title);
 button.dataset.location=map;
 button.textContent=map==="hospital"?"โรงพยาบาลร้าง":"หอพักต้องห้าม";
 button.disabled=!lobby?.host||!!game||!!lobby?.pendingMap||(!lobby.inGame&&!lobby.signalReady);
 button.setAttribute("aria-label","ด่านปัจจุบัน "+button.textContent+(lobby?.host?" · กดเปลี่ยนด่าน":""));
 button.title=lobby?.host?"กดสลับด่านก่อนเริ่มเกม":"โฮสต์เป็นผู้เลือกด่าน";
}
$("lobbyScope").onclick=()=>{
 if(!lobby?.host||game||!room)return;
 room.mapScope=nextScope(room.mapScope);broadcastRoom();
};
$("lobbyMap").onclick=()=>{
 if(!lobby?.host||game||!room)return;
 const next=room.map==="hospital"?"dorm":"hospital";
 if(lobby.requestLiveMap(next,lobby.inGame))syncLobbyMap();
};
function syncLobbyEconomy(){
  const button=$("lobbyEconomy"),available=lobby?.host&&!!room;
  button.hidden=!available;button.disabled=!available||lobby.inGame;
  const economy=available&&lobby.economy;
  button.textContent=economy?"เน็ตประหยัด":"เน็ตปกติ";
  button.setAttribute("aria-pressed",String(!!economy));
  button.setAttribute("aria-label",economy?"โหมดประหยัดเครือข่ายประมาณ 6–10 ครั้งต่อวินาที":"โหมดเครือข่ายปกติ 20 ครั้งต่อวินาที");
  button.title="ลดข้อมูลสถานะที่โฮสต์ส่งให้เพื่อน โดยไม่ลดความถี่คำสั่งควบคุมหรือฟิสิกส์";
}
$("lobbyEconomy").onclick=()=>{
  if(!lobby?.host||game||!room)return;
  if(lobby.setEconomy(!lobby.economy))syncLobbyEconomy();
};

const voiceButtons=[...document.querySelectorAll(".voiceToggle")];
const voiceLabels={off:"ไมค์ปิด",on:"ไมค์เปิด",requesting:"ขอสิทธิ์ไมค์…",denied:"ไมค์ไม่พร้อม",unsupported:"ไมค์ใช้ไม่ได้",lost:"ไมค์ขาดการเชื่อมต่อ"};
function syncVoiceUI(state=lobby?.voice.status()||"off"){
  for(const button of voiceButtons){
    button.hidden=!lobby||spectating();
    button.dataset.voice=state;
    button.setAttribute("aria-pressed",String(state==="on"));
    button.setAttribute("aria-label",voiceLabels[state]);
    button.title=state==="denied"?"อนุญาตไมโครโฟนในเบราว์เซอร์แล้วกดอีกครั้ง":voiceLabels[state]+" · V";
    button.querySelector("use").setAttribute("href",state==="on"?"#i-mic":"#i-mic-off");
    const label=button.querySelector(".voiceLabel");if(label)label.textContent=voiceLabels[state];
  }
}
function toggleVoice(){
  if(!lobby||spectating())return;
  lobby.voice.toggle();
}
for(const button of voiceButtons)button.onclick=toggleVoice;
function onVoiceChanged(state){
  syncVoiceUI(state);
  if(game && ["denied","unsupported","lost"].includes(state))
    notice(state==="denied"?"เปิดไมค์ไม่ได้ · อนุญาตไมโครโฟนในเบราว์เซอร์แล้วลองใหม่":state==="lost"?"ไมค์ถูกตัด · กดเปิดใหม่":"อุปกรณ์นี้ไม่รองรับไมค์ในห้อง");
}
syncVoiceUI();
function openLobby(host, code, saved=null) {
  if(!saved)unlock();
  if (!window.RTCPeerConnection) return showFriends("เบราว์เซอร์นี้ไม่รองรับ WebRTC");
  $("connecting").hidden = false;
  $("room").hidden = true;
  dialog("waiting");
  $("number").textContent = code;
  $("copyResult").textContent = "";$("inviteFallback").hidden=true;
  clearTimeout(seatExpiryTimer);seatFeedback("");
  room = normalizeLiveRoom(saved?.room||createRoom($("soloLevel").value,preferredName,"dorm"));
  me=host?0:(saved?.slot??0);
  $("roomName").value=preferredName;
  lobby = new Lobby(host, code, {
    map:room.map,
    ready() {if(host){clearInvite();normalizeLiveRoom(room,lobby.events.map);broadcastRoom();}},
    mapChanged(map){if(host&&!game&&changeLiveMap(room,0,map))broadcastRoom();},
    connection(){if(!lobby||game)return;if(host&&room&&!$("room").hidden)broadcastRoom();else syncLobbyConnection();},
    state:rememberLobby,
    started:forgetLobby,
    voiceSession:setVoiceSession,
    voiceChanged:onVoiceChanged,
    join(slot) {
      if(!game){
        if(host)broadcastRoom();
        else lobby.send({type:"name",name:preferredName});
      }else if(host){
        // A replacement data channel has no prior compression dictionary.
        // Bootstrap only this seat and catch up missed cinematic transitions.
        lobby.send({type:"resume",game:stateFor(game,slot),slot,round:filmRound,film:activeFilm},slot);
        if(filmVotes){filmVotes.members(filmMembers());publishFilmVotes();}
      }
    },
    away(slot){
      if(!game)return;
      if(host){
        delete inputs[slot];remoteInputAt.delete(String(slot));
        if(filmVotes?.members(filmMembers()))publishFilmVotes();
      }else clearControls();
      notice(host?"เพื่อนหลุดชั่วคราว รอกลับเข้าเกม":"กำลังเชื่อมต่อกับโฮสต์ใหม่…",5000);
    },
    error: showFriends,
    leave(slot) {
      if (!game) return broadcastRoom();
      const wasGhost = hunters(game).some(g=>g.slot===slot);
      removePlayer(game, slot);
      delete inputs[slot];remoteInputAt.delete(String(slot));
      notice(wasGhost ? "ผู้เล่นผีออกแล้ว บอทรับช่วงต่อ" : "เพื่อนออกจากเกมแล้ว");
      // Leaving does not hold a cinematic hostage or leave a stale vote
      // in the numerator.
      if (playing() && filmVotes && filmVotes.members(filmMembers())) publishFilmVotes();
    },
    message(slot, msg) {
      if(!msg||typeof msg!=="object"||Array.isArray(msg))return;
      if (host) {
        // Only a live peer may request its own controls; bot IDs never
        // become remote input, even if a malformed message names a bot.
        if (!lobby.connected().some(p=>p.slot===slot)) return;
        if(!game)syncMembers(room,lobby.members());
        if(!game&&msg.type==="name"){
          if(chooseName(room,slot,msg.name))broadcastRoom();
        }
        if(!game&&msg.type==="seat-move"){handleSeatMove(slot,msg);return;}
        if(!game&&msg.type==="seat-reply"){handleSeatReply(slot,msg);return;}
        if(!game&&msg.type==="perk-choice"&&chooseGhostPerk(room,slot,msg.id))broadcastRoom();
        if(!game&&msg.type==="minor-perk-choice"&&chooseMinorPerks(room,slot,msg.ids))broadcastRoom();
        if(!game&&msg.type==="human-perk-choice"&&chooseHumanPerk(room,slot,msg.id))broadcastRoom();
        if (!game && msg.type === "abilities") {
          chooseAbilities(room, slot, msg.job, msg.ghostType);
          broadcastRoom();
        }
        if (!game && msg.type === "role") {
          chooseRole(room, slot, msg.role);
          if(msg.role==="ghost"&&hunterCard(room,slot)&&msg.ghostType)chooseAbilities(room,slot,null,msg.ghostType);
          broadcastRoom();
        }
        if (game && playing() && msg.type === "cinema-vote" && filmVotes?.cast(slot, msg.id))
          publishFilmVotes();
        if(game&&!playing()&&!game.result&&msg.type==="team-action"){
          const result=applyTeamMessage(game,slot,msg.message);
          lobby.send({type:"team-reply",result:{ok:result.ok,reason:result.reason,accepted:result.accepted,ping:!!result.ping,rescue:msg.message?.type==="requestRescue"}},slot);
          return;
        }
        if (game && !playing() && !game.result && msg.type === "input" && msg.input && (hunters(game).some(g=>g.slot===slot) || (game.players[slot] && !game.players[slot].bot && !game.players[slot].eliminated))) {
          if(game.dorm){
            if(![msg.input.yaw,msg.input.pitch,msg.input.forward,msg.input.right].every(Number.isFinite))return;
            msg.input.work??=inputs[slot]?.work;
          }
          if(game.hospital||game.dorm){const at=performance.now();expireRemoteInput(inputs,remoteInputAt,slot,at);noteRemoteInput(remoteInputAt,slot,at);}
          msg.input.use ||= inputs[slot]?.use;
          msg.input.ward ||= inputs[slot]?.ward;
          msg.input.drop ||= inputs[slot]?.drop;
          msg.input.channel ||= inputs[slot]?.channel;
          const hunterRecord=hunters(game).find(g=>g.slot===slot),remoteHunter=!!hunterRecord;
          if(hunterRecord?.type==="velcross"){
            // Preserve a staged edge and its original aim across newer
            // movement frames. Never promote a repeated stale A to B.
            const queue=mergeRiftActions(inputs[slot]?.riftActions,msg.input.riftAction);
            if(queue.length)msg.input.riftActions=queue;
            msg.input.skill=false;
          }else if(hunterRecord?.type==="malphas"){
            const queue=mergeMalphasActions(inputs[slot]?.malphasActions,msg.input.malphasActions);
            if(queue.length)msg.input.malphasActions=queue;else delete msg.input.malphasActions;
            msg.input.skill=false;
          }else msg.input.skill ||= inputs[slot]?.skill;
          if(hunterRecord?.type!=="malphas")delete msg.input.malphasActions;
          delete msg.input.riftAction;
          if(remoteHunter){msg.input.dollAction??=inputs[slot]?.dollAction;}else delete msg.input.dollAction;
          // Preserve a one-shot Task Link edge arriving ahead of an ordinary
          // motion frame. The host consumes and deduplicates its sequence.
          msg.input.taskLink??=inputs[slot]?.taskLink;
          msg.input.perk = remoteHunter&&(msg.input.perk===true||inputs[slot]?.perk===true);
          if(remoteHunter){
            const pending=mergeTraceCommands(inputs[slot]?.trace,msg.input.trace);
            if(pending.length)msg.input.trace=pending;else delete msg.input.trace;
          }else delete msg.input.trace;
          msg.input.attack = hunterRecord?.type==="velcross"&&hunterRecord.velcrossDash?false:msg.input.attack===true||inputs[slot]?.attack===true;
          inputs[slot] = msg.input;
        }
        return;
      }
      if(msg.type==="kicked"){showFriends("โฮสต์นำคุณออกจากห้อง");return;}
      if(msg.type==="voice-activity"&&msg.round===(game?filmRound:null)){
        view.speakers=sanitizeSpeakers(msg.speakers);voiceReceivedAt=performance.now();
        if(!game&&room)syncLobbySpeaking(view.speakers);
      }
      if(msg.type==="team-reply")teamReply(msg.result);
      if(msg.type==="malphas-release"&&game&&active()&&!hunting()&&!spectating()&&!playing()&&!document.hidden){
        malphasReleasePresenter.accept(msg,latest||game,actor(),filmRound,performance.now(),{mode:view.perspective,yaw:view.yaw,pitch:view.pitch});
      }
      if (msg.type === "room") {clearInvite();showRoom(msg.room, msg.slot);}
      if (!game&&msg.type==="seat-result"&&typeof msg.text==="string")seatFeedback(msg.text);
      if(msg.type==="resume"){
        if(!game||filmRound!==msg.round){
          lobby.start();begin(msg.game,msg.slot,msg.round);
        }else latest=msg.game;
        if(activeFilm&&activeFilm!==msg.film)finishFilm();
        if(msg.game.result&&!msg.film)releasedFilms.add(filmId(msg.round,"ending"));
        if(msg.film===filmId(msg.round,"postscript")&&!postscriptViewed){
          pendingPostscript=true;
          if(finished&&!playing())beginPostscript();
        }
        notice("เชื่อมต่อกับโฮสต์แล้ว");
      }
      if (msg.type === "begin") {
        lobby.start();
        begin(msg.game, msg.slot, msg.round);
      }
      if (msg.type === "cinema-postscript" && game && msg.id===filmId(filmRound,"postscript") && !postscriptViewed) {
        pendingPostscript=true;
        if(finished&&!playing())beginPostscript();
      }
      if (msg.type === "cinema-votes" && matchingFilm(msg.id) && !releasedFilms.has(msg.id)) {
        pendingVotes.set(msg.id, msg);
        if (activeFilm === msg.id) applyFilmVotes(msg);
      }
      if (msg.type === "cinema-release" && matchingFilm(msg.id)) {
        releasedFilms.add(msg.id);
        pendingVotes.delete(msg.id);
        if (activeFilm === msg.id && playing()) finishFilm();
      }
      if ((msg.type === "frame" || msg.type === "result") && game) latest = msg.game;
    },
  },saved||{});
  if(saved?.room&&saved.slot!=null)showRoom(room,me);
  rememberLobby();syncVoiceUI();
}
$("start").onclick = () => {
  if (!lobby.host || game || !lobby.canStart()) return;
  const members = lobby.connected();
  syncMembers(room, members.map((p) => p.slot));
  if (!canStart(room)) return broadcastRoom();
  clearTimeout(seatExpiryTimer);
  lobby.start();
  const world = newTeamRound(room.slots, {...room,mapScope:room.mapScope==="full"?"full":"auto",...roundHunters(room,Math.random,true),humanPerks:resolveHumanPerks(room),humanMinorPerks:resolveHumanMinorPerks(room)});
  const round = ++roundSerial;
  for (const p of members) lobby.send({ type: "begin", game: stateFor(world,p.slot), slot: p.slot, round }, p.slot);
  begin(world, 0, round);
};
$("retry").onclick = () => {
  if (lobby) broadcastRoom();
  else if(arena)startArena();
  else if(game?.practice)startPractice(game.practice);
  else startSolo();
};

function notice(text, ms = 2800) {
  $("notice").textContent = monitoring()||spectating()||hunting()?text:"";
  $("missionNotice").textContent = monitoring()||spectating()||hunting()?"":text;
  noticeUntil = performance.now() + ms;
}
function begin(world, slot, round = ++roundSerial) {
  malphasReleasePresenter.reset(round);
  riftAction=null;malphasActions=[];malphasHold=null;malphasPointer=null;teamUI.resetRoster();
  // Offline retries skip the lobby and resetRound().
  if (finished) renderRoundSummary($("roundSummary"),null,me,null);
  osmanProtectPointer=null;seenOsmanCapture=null;seenOsmanNotice=0;seenOsmanWorld=0;seenVelcrossNotice=0;kairosSeen=0;kairosTick=null;$("kairosRewindFx").hidden=true;
  resetRomanAim();romanResultSeen=0;$("romanAimHint").hidden=$("romanBreak").hidden=true;
  practiceUI.close(false);
  liveMinimap.hide();stopExitOpeningSounds();
  workInput=null;work.update(null,null);resetDormGuide();resetTaskLinkUI();
  if(game?.hospital||world?.hospital)silenceEffects();teamUI.close();stopFilm();game = world;setWeatherDry(!!game.dorm);setMusicMode("game");
  view.speakers=[];voiceReceivedAt=lastVoiceSend=-Infinity;
  wasSpectator=false;view.spectateSlot=null;view.spectateZoom=2.55;
  $("hud").classList.remove("spectating");$("spectator").hidden=true;
  filmRound = round;
  activeFilm = filmVotes = null;
  pendingVotes.clear();
  releasedFilms.clear();
  postscriptViewed=pendingPostscript=false;
  lastHeardSeq=0;
  lastHauntCue="";hauntCaptionUntil=0;hauntCaptionText="";$("hauntCaption").hidden=true;resetFear();
  me = slot;
  syncVoiceUI();
  view.hospitalSounds={};view.hospitalBoarding=null;view.boardingAt=null;
  view.effect = null;view.impact=null;view.impactSeq=game.players[me]?.impactCue?.seq||0;
  $("hud").classList.remove("localImpact");$("impactShade").hidden=true;
  noticeUntil = 0;
  $("notice").textContent = $("missionNotice").textContent = "";
  latest = null;
  inputs = {};remoteInputAt.clear();
  clearControls();traceCommands=[];traceSequence=0;traceHold=null;traceOutcomeSeen=0;view.traceAim=false;view.photoSeq=0;view.photoFlashAt=-Infinity;
  const ghost = hunting();
  $("hud").classList.toggle("humanHud", !ghost);
  lastAudioState = audioSnapshot(localWorld(),actor(),{ghost});
  Object.assign(view, { yaw: ghost ? (world.practice&&actor()?.type==="shadow"?(actor().yaw||0)-Math.PI:Math.PI) : 0, pitch: 0, perspective:3, shadowAimYaw:null, light: false, crouch:false, lightLife: ghost ? 0 : lightEpoch(game.players[me]) });
  $("belt").hidden = $("torch").hidden = $("use").hidden = $("humanKeys").hidden = ghost;$("rescueCall").hidden=true;
  $("ghostKeys").hidden = !ghost;
  $("attack").hidden = !ghost;
  $("perkAction").hidden=!(ghost&&PERKS[actor()?.perk]?.active);
  $("rescuePanel").hidden=true;
  $("hud").classList.remove("hiding", "immobile", "monitoring", "downed", "ghostRespawning", "transit");
  syncHunterLife(ownHunter(),localWorld()?.partner,{reset:true});
  $("slats").hidden = true;
  aidPicker=false;
  if(!ghost)syncUseButton($("use"),null,"ใช้",false);
  paused = finished = false;nearWarningActive=false;
  $("torch").setAttribute("aria-pressed", String(view.light));
  events = { proofs: [...game.found], items: ghost ? [] : game.players[me].items.slice(), installed: 0, sent: 0, power: 0, heard: 0, found: 0, water: 0, frozen: false, hidden: 0, ejections: 0, scare: 0, storageMoves: 0, stage: "search", fuses: 0, hits: 0, rung: 0, mistakes: 0, notes: [...game.notes], stun: 0 };
  if (!ghost) {belt.choose(game.players[me],0);syncTorchButton($("torch"),game.players[me],view.light);}
  $("home").hidden = true;
  $("practiceTag").hidden=!world.practice;
  $("practiceReset").hidden=!world.practice;
  scenario.itemHints.fuse=world.hospital?hospitalPanelLocation(world.hospital):"ตู้ไฟทางเหนือ";
  $("hud").classList.toggle("hospital",!!world.hospital);
  if(world.hospital){
    closePanel();lastFrame=performance.now();$("hud").hidden=false;
    if(!ghost)view.yaw=Math.PI;
    refreshHUD();canvas.classList.add("waking");
    if(!ghost&&!world.practice)captions.add({text:hospitalScenario.intro});
    notice(world.practice?"ห้องฝึก · เริ่มได้ทันที":ghost?"ผู้ล่าเริ่มล่าใน 5 วิ · ระหว่างรอเดินไม่ได้ · E เรียกลิฟต์":"M แผนที่และบันทึก · E โต้ตอบ · คลิกจอเพื่อหมุนกล้อง",4500);
  }else if(world.practice){
    // Practice bypasses the story cutscene but uses all ordinary HUD/input.
    closePanel();lastFrame=performance.now();$("hud").hidden=false;refreshHUD();
    canvas.classList.add("waking");
    notice(hunting()?"ห้องฝึก · เริ่มล่าได้ทันที":"ห้องฝึก · ลองสกิล ยันต์ และไฟฉาย",3500);
  }else enterFilm();
}
const filmMembers = () => [0, ...lobby.connected().map(p => p.slot)];
const matchingFilm = id => game && (id === filmId(filmRound, "") || id === filmId(filmRound, "ending") || id === filmId(filmRound,"postscript"));

function applyFilmVotes(info) {
  filmTotal = info.total;
  filmCount = info.voted.length;
  sentFilmVote ||= info.voted.includes(me);
  updateFilmSkip();
}
function updateFilmSkip() {
  const button = $("skip");
  button.disabled = sentFilmVote;
  const label = (sentFilmVote ? "โหวตแล้ว " : "ข้าม ") + filmCount + "/" + filmTotal;
  button.querySelector("span").textContent = label;
  button.setAttribute("aria-label", label);
}
function publishFilmVotes(gesture = false) {
  if (!filmVotes || !activeFilm) return;
  const info = filmVotes.snapshot();
  applyFilmVotes(info);
  lobby.send({ type: "cinema-votes", ...info });
  if (filmVotes.unanimous()) finishFilm(gesture);
}
function requestFilmSkip() {
  if (!playing() || sentFilmVote) return;
  if (!lobby) return finishFilm(true);
  if (hosting()) {
    if (filmVotes?.cast(me, activeFilm)) publishFilmVotes(true);
  } else {
    // Do not increment the authoritative count locally. Suppress duplicate
    // requests while the reliable ordered peer channel delivers the vote.
    sentFilmVote = true;
    updateFilmSkip();
    lobby.send({ type: "cinema-vote", id: activeFilm });
  }
}
function enterFilm(phase="") {
  paused = false;
  clearControls();
  inputs = {};remoteInputAt.clear();
  closePanel();
  lastFrame = performance.now();
  canvas.classList.remove("waking");
  activeFilm = filmId(filmRound, phase||game.result);
  sentFilmVote = false;
  filmCount = 0;
  filmTotal = Object.entries(game.players).filter(([slot,p])=>
    !p.bot && !isBotSeat(room ?? { slots: [] },Number(slot))
  ).length + hunters(game).filter(g=>g.slot!=null).length;
  startFilm(game, !!lobby, phase);
  document.exitPointerLock?.();
  if (lobby?.host) {
    filmVotes = createFilmVotes(activeFilm, filmMembers());
    publishFilmVotes();
  } else if (lobby) {
    updateFilmSkip();
    const info = pendingVotes.get(activeFilm);
    if (info) applyFilmVotes(info);
    if (releasedFilms.has(activeFilm)) finishFilm();
  }
}
function finishFilm(gesture = false) {
  if (!playing()) return;
  if (lobby?.host) lobby.send({ type: "cinema-release", id: activeFilm });
  activeFilm = filmVotes = null;
  stopFilm();
  clearControls();
  if (game.result) return end();
  $("hud").hidden = false;
  refreshHUD();
  if (gesture) lock();
  else canvas.classList.add("waking");
  const hint = hunting() ? "ผู้ล่า · เริ่มล่าใน 5 วินาที ระหว่างนี้ยังเดินไม่ได้" : game.dorm?"ไปห้องช่างด้านซ้าย · แตะแผนที่เพื่อเลือกจุดหมาย":"คืนไฟแล้วตามหาเทป ก่อนประตูหนีไฟล็อก";
  notice(!gesture && !touch ? hint + " · คลิกจอเพื่อหมุนกล้อง" : hint, 4100);
  lastFrame = performance.now();
}
$("skip").onclick = requestFilmSkip;

function beginPostscript(){
  if(!finished||playing()||postscriptViewed||!postscriptAvailable(game))return false;
  postscriptViewed=true;pendingPostscript=false;
  if(lobby?.host)lobby.send({type:"cinema-postscript",id:filmId(filmRound,"postscript")});
  enterFilm("postscript");
  return true;
}
$("postscript").onclick=()=>{if(hosting())beginPostscript();};
function end() {
  practiceUI.close(false);$("practiceSandboxToggle").hidden=true;
  stopExitOpeningSounds();
  if(game?.hospital)silenceEffects();
  questUI.close();questTracker.reset();
  teamUI.close();
  if (game.result === "abandoned") stopFilm();
  clearControls();
  finished = true;
  paused = false;
  ambience(performance.now(), false, false, 0);
  document.exitPointerLock?.();
  $("hud").hidden = true;
  $("injury").style.opacity = 0;
  const escaped = game.result === "won";
  const [chapter, story] = ending(game);
  const title=game.hospital?"เวรสุดท้ายสิ้นสุดลง":chapter;
  let outcome = escaped ? (spectating() && !game.players[me]?.escaped ? "ทีมหนีออกไปได้ · คุณหมดชีวิต" : title) : game.lossReason==="lives" ? (lobby ? "ทุกคนหมดชีวิตแล้ว" : "ชีวิตหมดแล้ว") : "ประตูล็อกแล้ว";
  let detail = (game.hospital ? hospitalScenario : scenario).map + " · เหลือเวลา " + clock(Math.ceil(game.seconds));
  if(!hunting())detail += " · บันทึก " + noteProgress();
  $("epilogue").textContent = hunting() || game.result === "abandoned" ? "" : escaped ? story :
    game.hospital ? "วิทยุดับลง นาฬิกากลับไปที่ 03:33 และมีชื่อคุณเพิ่มในสมุดเวร" : game.dorm ? (game.dorm.done.includes("report") ? "พยาบาลรับเทปแล้ว แต่ไม่มีใครออกมาทันก่อนประตูหอจะปิด" :
      "หอพักจะถูกรื้อในตอนเช้า หลักฐานของเมย์กับแม่ยังติดอยู่ข้างใน") :
    "โซ่คล้องประตูดังขึ้นอีกครั้ง เสียงปลายสายกระซิบว่า “พรุ่งนี้ ตอนตีสามสามสิบสาม ลองใหม่นะ”";
  if (hunting()) {
    outcome = escaped ? "คุณแพ้ คนหนีออกไปได้" : game.lossReason==="lives" ? "คุณชนะ ทุกคนหมดชีวิตแล้ว" : "คุณชนะ ประตูล็อกแล้ว";
  }
  if (game.result === "abandoned") {
    outcome = "เพื่อนออกหมดแล้ว";
    detail = "สร้างห้องใหม่เพื่อเล่นอีกครั้ง";
  }
  $("outcome").textContent = outcome;
  $("detail").textContent = detail;
  $("roundWait").hidden = hosting() || game.result === "abandoned";
  $("retry").hidden = !hosting() || game.result === "abandoned";
  $("retry").textContent = lobby ? "กลับล็อบบี้" : game.practice?"ฝึกอีกครั้ง":"เล่นอีกครั้ง";
  $("practiceSetup").hidden=!game.practice&&!arena;
  $("practiceSetup").textContent=arena?"จัดทีมใหม่":"เปลี่ยนการฝึก";
  const summaryTitle=roundSummaryTitle(game,me);
  if(summaryTitle) $("outcome").textContent=summaryTitle;
  renderRoundSummary($("roundSummary"),game,me,roundPortraits,showScorePopup);
  if(game.practice){
    $("outcome").textContent="จบการฝึก · "+(summaryTitle||outcome);
    $("epilogue").textContent="";
  }
  if(arena){
    $("arenaWatch").hidden=true;$("retry").textContent="ดูรอบใหม่";
    $("detail").textContent=arena.mapName+" · หนีสำเร็จ "+arena.escaped;
    $("epilogue").textContent="";
  }
  const bonus=!arena&&!game.practice&&postscriptAvailable(game)&&!postscriptViewed;
  $("postscript").hidden=!bonus||!hosting();
  $("postscriptHint").hidden=!bonus||hosting();
  dialog("finish", false);
  if(pendingPostscript&&!hosting())beginPostscript();
}
function switchSpectator(delta=0) {
  if(!spectating())return;
  const next=selectSpectator(game,view.spectateSlot,delta);
  if(next!==view.spectateSlot){
    view.spectateSlot=next;
    const p=next==null?null:game.players[next];
    if(p){view.yaw=p.yaw||0;view.pitch=-.25;}
    if(paused&&p)updateJournal(game,next,view.yaw,true);
  }
  if(next!=null){
    const p=game.players[next];
    $("watchName").textContent=p.name || ("ผู้เล่น "+(next+1));
    $("watchLife").textContent="ชีวิต "+(p.lives??RULES.lives)+"/"+RULES.lives+(p.hidden?" · ซ่อนอยู่":"");
    $("place").textContent="ดูเพื่อน · ชั้น "+p.floor;
  }else{
    $("watchName").textContent="ไม่มีเพื่อนที่ยังรอด";
    $("watchLife").textContent="กำลังจบรอบ";
  }
  $("watchPrev").disabled=$("watchNext").disabled=livingSlots(game).length<2;
}
function syncSpectator() {
  const out=spectating();
  if(out&&!wasSpectator){
    stopExitOpeningSounds();clearControls();captions.clear();readLines(0,true);
    document.exitPointerLock?.();
    lobby?.voice.mute();syncVoiceUI();
    view.effect=null;view.spectateSlot=null;view.spectateZoom=2.55;
    $("injury").style.opacity=0;
    $("hud").classList.remove("hiding","monitoring","immobile","reading");
    $("monitor").hidden=$("slats").hidden=$("radar").hidden=$("soundDirections").hidden=true;
    if(game.players[me]?.escaped){sound("doorOpen");notice("หนีสำเร็จแล้ว · รอเพื่อนหนีออกมา",3200);}
    else{sound("caught");notice("หมดชีวิตแล้ว · ดูเพื่อนเล่นต่อได้",3200);}
  }
  $("hud").classList.toggle("spectating",out);
  $("spectator").hidden=!out;
  if(out)switchSpectator();
  wasSpectator=out;
}
$("watchPrev").onclick=()=>switchSpectator(-1);
$("watchNext").onclick=()=>switchSpectator(1);
function pause() {
  if (!active()) return;
  if(arena){paused=true;return;}
  liveMinimap.hide();stopExitOpeningSounds();
  if(game?.hospital)stopHospitalSounds();
  questUI.close();taskLinkUI.close();
  paused = true;
  readLines(0, true);
  clearControls();
  document.exitPointerLock?.();
  $("pauseHelp").textContent = lobby
    ? "เวลายังเดินอยู่" + (hosting() ? " · ถ้าคุณออก ห้องจะปิด" : "")
    : "หยุดชั่วคราว";
  if(!spectating()||view.spectateSlot!=null)updateJournal(localWorld(),spectating()?view.spectateSlot:me,view.yaw,true,spectating()?null:sendArchivePing,questTracker.selected);
  dialog("paused", false);
}
function resume() {
  paused = false;
  closePanel();
  lock();
}
$("map").onclick = $("pause").onclick = pause;
$("resume").onclick = resume;
$("warpRoom").onclick=()=>{
  const button=$("warpRoom"),floor=Number(button.dataset.floor);
  const items=hospitalPlan(game.hospital,floor).rooms.map(r=>({key:r.code,name:r.code+" · "+(r.display??r.name)}));
  chooseFrom(button,hospitalLevelName(floor),items,button.value,key=>{
    button.value=key;button.textContent=items.find(q=>q.key===key).name;
  });
};
$("warpNow").onclick=()=>{
  if(!paused||!game?.hospital||!hunting()||actor().type!=="blackout"||!$("warpRoom").value)return;
  use="warp:"+$("warpRoom").value;resume();
};

let monitorUnlockPending=false;
function unlockMonitorPointer(){
  if(document.pointerLockElement===canvas){monitorUnlockPending=true;document.exitPointerLock?.();}
}
function lock() {
  if (!practiceUI.isOpen && !questUI.open && !taskLinkUI.open && !monitoring() && !spectating() && !touch && canvas.requestPointerLock && document.pointerLockElement !== canvas) {
    try {
      canvas.requestPointerLock()?.catch(() => notice("ลากเมาส์เพื่อหมุนกล้อง"));
    } catch {
      notice("ลากเมาส์เพื่อหมุนกล้อง");
    }
  }
}
function rotate(x, y) {
  if (practiceUI.isOpen||questUI.open||(immobilised()&&!waitingToHunt(actor())&&!hitRecovery(actor())&&!independentCamera(view.perspective)) || monitoring()) return;
  [x, y] = logicalDelta(x, y, turned());
  const factor = Number($("sensitivity").value) * (touch ? 0.000048 : 0.000024);
  view.yaw -= x * factor;
  const orbit=!view.traceAim&&view.perspective===FREE_ORBIT;
  view.pitch = clamp(view.pitch - y * factor, spectating()||orbit?-1.0:-1.24, (spectating()||orbit) ? .55 : 1.24);
}
function toggle() {
  if (!canSelectBelt() || actor()?.guardDaze) return;
  const player=game.players[me];
  if (!carrying(player,"light")) {view.light=false;syncTorchButton($("torch"),player,false);return notice("ไม่มีไฟฉาย",1100);}
  view.light = !view.light;
  syncTorchButton($("torch"),player,view.light);
  sound("switch");
  notice(view.light ? (usableLight(player)?"เปิดไฟฉาย":"เปิดแสงฉุกเฉิน · 3 ม.") : "ปิดไฟฉาย", 900);
}
function useWard() {
  if (!canSelectBelt() || actor()?.guardDash || actor()?.guardDaze) return;
  const p = game.players[me];
  if (wardCount(p)) ward = belt.selectedWard(p)?.id ?? true;
  else notice("ยันต์หมดแล้ว", 1300);
}
let liftMenuStamp="";
function closeLift({capture=true}={}){
  $("liftMenu").hidden=true;liftMenuStamp="";
  if(capture)lock();
}
function selectLift(floor){
  const access=hospitalTravel(game,actor());
  const request=liftDestinationRequest(access,actor(),hospitalLevelsFor(game.hospital),floor);
  if(!request){if(!liftPickerState(access,actor(),hospitalLevelsFor(game.hospital)))closeLift({capture:false});return;}
  closeLift();use=request;
}
$("liftCancel").onclick=()=>closeLift();
// Use opens on pointerdown; do not consume the same touch's synthetic click as a backdrop cancellation.
$("liftMenu").onpointerdown=e=>{if(e.target===$("liftMenu")){e.preventDefault();closeLift();}};
function syncLiftPicker(){
  if($("liftMenu").hidden)return false;
  const state=liftPickerState(hospitalTravel(game,actor()),actor(),hospitalLevelsFor(game.hospital));
  if(!state||!active()||spectating()||immobilised()){
    closeLift({capture:false});return false;
  }
  const stamp=JSON.stringify(state);
  if(stamp===liftMenuStamp)return true;
  liftMenuStamp=stamp;
  $("liftTitle").textContent="ลิฟต์ "+state.name;
  $("liftStatus").textContent=state.selected!=null?"เลือกชั้นแล้ว · "+hospitalLevelName(state.selected):"อยู่ภายใน · เลือกชั้นปลายทาง";
  $("liftFloors").replaceChildren(...state.floors.map(({floor,current,selected,disabled},i)=>{
    const el=document.createElement("button");el.type="button";
    el.textContent=(i+1)+" · "+hospitalLevelName(floor)+(current?" · ชั้นนี้":selected?" · เลือกแล้ว":"");
    el.disabled=disabled;el.setAttribute("aria-pressed",String(selected));
    if(current)el.setAttribute("aria-current","location");
    el.onclick=()=>selectLift(floor);
    return el;
  }));
  return true;
}
function openLift(){
  if(!liftPickerState(hospitalTravel(game,actor()),actor(),hospitalLevelsFor(game.hospital)))return;
  clearControls();unlockMonitorPointer();
  $("liftMenu").hidden=false;syncLiftPicker();
}
function hunterInteraction(g,aim){
  if(view.traceAim||g.traceChannel||g.cursedSwapRemaining||shadowActive(g)||shadowReforming(g)||g.transit)return null;
  return ghostInteraction(localWorld(),{...g,yaw:aim.yaw+Math.PI,pitch:aim.pitch});
}
function taskLinkShockBlocks(game,p,action){
  if(p?.job!=="engineer"||!(Number(latestTaskLinkView?.shock)>0)||!action)return false;
  return action.kind==="dormWork"||action.kind==="dormOpen"||action.kind==="panel"||
    action.kind==="unlock"||!!action.taskId||action.kind==="leaveSite"&&!exitProgress(game,action.route).open;
}
let romanAim=false,romanPreview=null,romanPreviewAt=-Infinity,romanPreviewKey="",romanResultSeen=0;
function resetRomanAim(){romanAim=false;romanPreview=null;view.romanPreview=null;romanPreviewKey="";}
function refreshRomanAim(force=false){
 const p=actor();
 if(p?.job==="roman"&&p.romanResult?.seq>romanResultSeen){romanResultSeen=p.romanResult.seq;if(!p.romanResult.ok)notice("วางกำแพงไม่ได้ · ลองเปลี่ยนจุด",1800);}
 if(!romanAim||!active()||hunting()||!romanReady(game,p)||hiding()||monitoring()||spectating()||questUI.open){resetRomanAim();$("romanAimHint").hidden=true;return null;}
 const yaw=nextControlAim().yaw,at=performance.now(),key=[p.x.toFixed(2),p.z.toFixed(2),p.floor,yaw.toFixed(3),game.romanWalls?.length||0].join(":");
 if(force||at-romanPreviewAt>=100&&key!==romanPreviewKey||at-romanPreviewAt>400){
  romanPreview=romanWallPreview(game,p,yaw);romanPreviewAt=at;romanPreviewKey=key;view.romanPreview=romanPreview;
 }
 $("romanAimHint").hidden=false;$("romanAimHint").textContent=romanPreview?"เล็งกำแพง · กดใช้เพื่อวาง · กดสกิลซ้ำยกเลิก":"วางไม่ได้ตรงนี้ · เล็งทางเดินที่มีขอบทั้งสองด้าน";
 return romanPreview;
}
function requestRomanBreak(){
 if(!active()||!hunting()||deadHunter()||actor()?.vault)return;
 const g=actor();if(g.breakWall){use="roman:break:"+g.breakWall.id;return;}
 const w=nearestBreak(localWorld(),g,nextControlAim().yaw+Math.PI);
 if(w&&romanBreakRemaining(game,w)<=1e-8)use="roman:break:"+w.id;
}
$("romanBreak").onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();requestRomanBreak();};
$("romanBreak").onclick=e=>{if(e.detail===0)requestRomanBreak();};
function syncRomanBreak(){
 const b=$("romanBreak"),g=actor(),w=active()&&hunting()&&!spectating()&&!deadHunter()&&!g?.vault?nearestBreak(localWorld(),g,nextControlAim().yaw+Math.PI):null;
 const breaking=g?.breakWall;
 b.hidden=!hunting()||!active()||spectating()||deadHunter()||!w&&!breaking;
 if(b.hidden)return;
 const remaining=w?romanBreakRemaining(game,w):0;
 b.disabled=!breaking&&remaining>1e-8;
 b.querySelector("span").textContent=breaking?"ทำลาย "+breaking.remaining.toFixed(1)+" วิ":remaining>0?"ทำลายได้ใน "+Math.ceil(remaining)+" วิ":w?.pallet?"ทำลายไม้":"ทำลายกำแพง";
 const p=b.querySelector("progress");p.hidden=!breaking;if(breaking)p.value=1-breaking.remaining/breaking.duration;
}
function useItem(attackFallback=true) {
  if(romanAim&&actor()?.job==="roman"){if(refreshRomanAim(true)){use="roman:place";resetRomanAim();}return;}
  if(actor()?.vault||actor()?.breakWall)return;
  if(active()&&downed()){if(game.selfRevive)use="self:toggle";else sendTeamMessage({type:"requestRescue"});return;}
  if(actor()?.exitPose&&!hunting()&&active())return requestExitCancel();
  if(view.traceAim||actor()?.traceChannel)return;
  if (questUI.open || !active() || spectating() || downed() || immobilised()) return;
  if(actor().transit||actor().guardDash||actor().guardDaze||actor().hospitalHide&&actor().hospitalHide.phase!=="hidden")return;
  // Reserve E throughout treatment, including the gap between beats. A
  // late key press must never trigger a nearby door, pickup or ward.
  if(treating(actor().firstAidPose))return hitAidTarget();
  const interaction=hunting()?hunterInteraction(actor(),nextControlAim()):actionAt(game,actor());
  if(interaction?.kind==="vault"||interaction?.kind==="pallet"){use=interaction.kind+":"+interaction.id;return;}
  if(interaction?.kind==="lift")return openLift();
  if(interaction?.kind==="liftCall"){if(interaction.verb!=="เข้า")use=true;return;}
  if(hunting()){
    // E doubles as attack. A tap on a disappearing door must never swing.
    if(interaction){if(!["locked","busy"].includes(interaction.kind))use=true;}
    else if(attackFallback)requestAttack();
    return;
  }
  if (monitoring()) {
    use = true;
    return;
  }
  const p = game.players[me];
  const action = actionAt(game, p);
  if (action?.kind === "locked") sound("locked");
  if((game.dorm&&["dormOpen","dormEscape"].includes(action?.kind))||(game.hospital&&action?.kind==="leaveSite")){if(!taskLinkShockBlocks(game,p,action))use=true;return;}
  if (belt.usingWard(game, p, action)) useWard();
  else if(taskLinkShockBlocks(game,p,action))return;
  else use = action?.kind === "pickup" ? action.id : true;
}
function dropSelected() {
  if (!canSelectBelt() || actor()?.guardDash || actor()?.guardDaze) return;
  const item = belt.current(game.players[me]);
  if(item){if(item.type==="light")view.light=false;drop=item.id;}
}
let photoPointer=null;
function photoPressed(){
  return !!(game&&active()&&!hunting()&&!spectating()&&!downed()&&!monitoring()&&!hiding()&&!questUI.open&&actor()?.job==="journalist"&&(photoPointer!=null||held("KeyR")));
}
function photoHeld(){return photoPressed()&&photoReady(actor());}
function sendPhotoRelease(){
  if(game&&lobby&&!hosting()&&actor()?.job==="journalist"&&!spectating()){
    const axes=motionAxes();lobby.send({type:"input",input:{...movementControls(view,actor(),axes,aimingWhileMoving(axes),explicitControlAim()),light:view.light,lightLife:view.lightLife,photoHold:false}});
  }
}
function releasePhotoPointer(){
  const id=photoPointer;photoPointer=null;
  if(id!=null&&$("skill").hasPointerCapture?.(id))try{$("skill").releasePointerCapture(id);}catch{}
}
function requestCursedDoll(index){
  const g=actor();if(!active()||!hunting()||spectating()||practiceUI.isOpen||view.traceAim||g?.transit||g?.type!=="cursedDoll")return;
  const status=cursedDollStatus(game,g)[index];if(!status?.ready)return;
  dollSeq=Math.max(dollSeq,status.seq||0)+1;dollAction={index,seq:dollSeq};
}
function syncCursedDollButtons(g){
  const controls=$("cursedDollControls"),shown=hunting()&&g?.type==="cursedDoll"&&!view.traceAim&&!deadHunter()&&!spectating()&&!g.transit;
  syncCursedDollControls(controls,shown?cursedDollStatus(game,g):[],{shown,blocked:practiceUI.isOpen});
}
function hunterSkillBlocked(g){
  return view.traceAim||g.traceChannel||(g.type==="shadow"?shadowSkillLocked(g):(g.type!=="osman"&&g.skillLock>0))||!g.active||g.transit||shadowReforming(g)||
    g.wardrobeSearch||g.doorPush||g.malphasCharge||g.velcrossDash||g.velcrossRecovery||dashing(g)||listening(g)||swinging(g)||(recoveringAttack(g)&&!canBreakLight(g));
}
function getOsmanStatus(){return game?(game.osman||localWorld()?.osman||osmanPublicStatus(game,actor())):null;}
function osmanProtectHeld(){return !!(active()&&!hunting()&&!downed()&&getOsmanStatus()?.protectReady&&(osmanProtectPointer!=null||held("KeyH")));}
function syncMinorTacticsUI(){
 const cue=active()&&hunting()&&!spectating()&&!paused&&!finished?hunterMinorView(localWorld(),actor()):null;
 const box=$("minorTacticsCue");
 if(!cue?.predator){
   const message=cue?.minorNotice?.kind==="deception"?"ลวงสมบูรณ์ · พักลดลง":cue?.minorNotice?.kind==="patience"?"ความอดทนของปีศาจ · คูลดาวน์ลดลง":"";
   box.textContent=message;box.hidden=!message;return;
 }
 const relative=Math.round((cue.predator.direction*Math.PI/4-(view.yaw+Math.PI))/(Math.PI/4))&7;
 box.textContent="อ่านเกมขาด · "+["↑","↖","←","↙","↓","↘","→","↗"][relative];box.hidden=false;
}
function queueMalphas(kind,revision){
 const aim=nextControlAim();malphasActions=mergeMalphasActions(malphasActions,sanitizeMalphasAction({kind,revision,...aim}));
}
function beginMalphasHold(pointer=null){
 const g=actor();if(malphasHold||!active()||!hunting()||spectating()||!malphasChargeReady(g))return false;
 const revision=g.malphasChargeSeq||0;malphasHold={revision:revision+1};malphasPointer=pointer;queueMalphas("start",revision);return true;
}
function endMalphasHold(cancel=false){
 if(!malphasHold)return false;
 const hold=malphasHold;malphasHold=null;malphasPointer=null;queueMalphas(cancel?"cancel":"release",hold.revision);return true;
}
function syncMalphasUI(){
 const g=actor(),button=$("malphasCharge"),show=active()&&hunting()&&!spectating()&&g?.type==="malphas";
 button.hidden=!show;if(!show)return;
 const elapsed=g.malphasCharge?.elapsed||0,cd=g.malphasChargeCooldown||0,held=!!g.malphasCharge||!!malphasHold;
 button.disabled=!held&&!malphasChargeReady(g);
 button.dataset.state=held?"active":cd>0?"cooldown":button.disabled?"blocked":"ready";
 button.querySelector(".actionCaption").textContent=held?(elapsed>=MALPHAS.chargeMin?"ปล่อยฟาด":"กดค้าง"):cd>0?"รอ "+Math.ceil(cd):"ชาร์จฟาด";
 button.querySelector("progress").value=elapsed;button.querySelector("progress").hidden=!held;
 button.setAttribute("aria-label",held?"ชาร์จฟาด · "+elapsed.toFixed(2)+" วิ · ปล่อยเมื่อพร้อม":cd>0?"ชาร์จฟาด · รอ "+Math.ceil(cd)+" วิ":"ชาร์จฟาด · กด F ค้างแล้วปล่อย");
}
function syncVelcrossUI(){
 const current=actor();
 if(current?.type!=="velcross"||!current.velcrossNotice?.seq||current.velcrossNotice.seq===seenVelcrossNotice)return;
 seenVelcrossNotice=current.velcrossNotice.seq;
 const message={blocked:"วางรอยแยกไม่ได้ · พื้นหรือทางไม่ปลอดภัย", "near-a":"เข้าใกล้รอยแยก A ภายใน 1 ม. ก่อนพุ่ง",collision:"พุ่งติดสิ่งกีดขวาง",interrupted:"การพุ่งถูกขัดจังหวะ",expired:"รอยแยกหมดเวลา"}[current.velcrossNotice.kind];
 if(message)notice(message,1800);
}
function syncOsmanUI(){
 const status=getOsmanStatus(),self=actor(),button=$("osmanProtect"),skillButton=$("skill"),arrow=$("osmanBearing");
 button.hidden=!status?.protectReady||!active()||hunting()||downed();button.disabled=button.hidden;
 if(button.hidden)osmanProtectPointer=null;
 const bearing=!paused&&!finished&&!spectating()?osmanCameraBearing(status,self,view.yaw,(a,b)=>sight(a,b,game)):null;
 syncOsmanBearing(skillButton,arrow,bearing);
 $("osmanProtectProgress").value=status?.protectProgress||0;
 if(status?.portal&&status.portal.worldId!==seenOsmanCapture){
   const nearby=status.cameras.some(c=>self?.floor===c.floor&&Math.hypot(self.x-c.x,self.z-c.z)<8);
   if(status.portal.flash>0&&nearby)sound("osmanShutter");
   seenOsmanCapture=status.portal.worldId;
 }
 if(!status?.portal)seenOsmanCapture=null;
 if(self?.osmanNotice?.seq&&self.osmanNotice.seq!==seenOsmanNotice){seenOsmanNotice=self.osmanNotice.seq;notice(self.osmanNotice.kind==="echo-damage"?"โลกภาพถ่ายจบ · เสีย 1 หัวใจ":self.osmanNotice.kind==="echo-down"?"ภาพของคุณล้ม · รีบเข้าไปชุบก่อนหมดเวลา":self.osmanNotice.kind==="echo-revived"?"ชุบภาพตัวเองสำเร็จ":"ภาพถ่ายของคุณถูกโจมตี",2400);}
 const current=photoDimension(self);if(current!==seenOsmanWorld){seenOsmanWorld=current;stopHospitalSounds();stopExitOpeningSounds();sound("osmanPortal");}
}
$("osmanProtect").onpointerdown=e=>{if(e.button!==0||!getOsmanStatus()?.protectReady)return;e.preventDefault();osmanProtectPointer=e.pointerId;try{e.target.setPointerCapture(e.pointerId)}catch{}};
$("osmanProtect").onpointerup=$("osmanProtect").onpointercancel=$("osmanProtect").onlostpointercapture=()=>osmanProtectPointer=null;
function syncKairosUI(){
 const self=actor(),status=self?.job==="kairos"?kairosView(game,self)?.own:null;
 if(!status||!active()||spectating()){kairosTick=null;return;}
 const event=status.event;
 if(event?.seq&&event.seq!==kairosSeen){
   kairosSeen=event.seq;
   if(event.kind==="rewound"){view.yaw=self.yaw;view.pitch=self.pitch||0;const fx=$("kairosRewindFx");fx.hidden=false;fx.onanimationend=()=>{fx.hidden=true;};sound("kairosRewind");notice("ย้อนเวลากลับสำเร็จ",1500);}
   else if(event.kind==="armed"){sound("kairosAnchor");notice("บันทึกเวลาแล้ว · กดซ้ำภายใน 10 วิ",1500);}
   else if(event.kind==="blocked")notice("จุดบันทึกถูกปิดกั้น · ย้อนเวลาไม่ได้",1800);
   else if(event.kind==="dimension")notice("เปลี่ยนโลก · ยกเลิกจุดบันทึก",1600);
 }
 const second=Math.ceil(status.remaining||0);
 if(second>0&&second<=3&&second!==kairosTick)sound("kairosTick");
 kairosTick=second||null;
}
function useSkill() {
  if(actor()?.guardDaze||actor()?.transit||actor()?.firstAidPose||actor()?.vault||actor()?.breakWall)return;
  if(actor()?.job==="raven"){if(active()&&!spectating()&&!questUI.open&&ravenCanPress(game,actor()))skill=true;return;}
  if(actor()?.job==="kairos"){if(active()&&!spectating()&&!questUI.open&&kairosCanPress(game,actor()))skill=true;return;}
  if(actor()?.job==="roman"){if(romanAim){resetRomanAim();$("romanAimHint").hidden=true;}else if(active()&&romanReady(game,actor())&&!questUI.open){romanAim=true;romanPreviewKey="";refreshRomanAim(true);}return;}
  if(actor()?.job==="medic"){
    if(active()&&validAidActor(actor())&&!actor().exitPose&&!questUI.open){
      aidPicker=!aidPicker;teamUI.quickClose();syncAidPanel();
    }
    return;
  }
  if(actor()?.job==="engineer"){
    if(!active()||spectating()||downed()||hiding()||monitoring()||questUI.open||!$("dormWork").hidden)return;
    refreshTaskLinkUI(true);
    if(!taskLinkUI.toggle())notice(latestTaskLinkView?.shock>0?"ยังช็อตอยู่":latestTaskLinkView?.cooldown>0?"รอคูลดาวน์เชื่อมประสาน":"ยังเปิดรายการเชื่อมประสานไม่ได้",1800);
    return;
  }
  if(actor()?.job==="psychologist"&&!therapyReady(game,actor()))return;
  if(actor()?.job==="magician"&&!magicianReady(game,actor()))return;
  if(actor()?.type==="cursedDoll")return requestCursedDoll(0);
  if(actor()?.type==="osman"){if(active()&&(getOsmanStatus()?.readyCamera||getOsmanStatus()?.returnReady))skill=true;else notice("ยังถ่ายภาพไม่ได้ · เข้าใกล้กล้องไม้เมื่อพร้อม",1100);return;}
  if(actor()?.job==="journalist")return; // hold R or the skill pointer
  if(hunting()&&hunterSkillBlocked(actor()))return;
  if (!active() || spectating() || downed() || hiding() || (immobilised()&&!canBreakLight(actor())) || actor().recharge) return;
  if(hunting()&&skillOf(actor()).passive)return;
  if (actor().job === "guard" && !guardDashReady(game,{...actor(),yaw:nextControlAim().yaw}))
    return notice("ยังพุ่งชนไม่ได้",1400);
  if(actor()?.type==="velcross"){riftAction??=captureRiftAction(actor(),nextControlAim());return;}
  if(actor()?.type==="malphas"){queueMalphas("bind",actor().malphasBindSeq||0);return;}
  skill = true;
}
// Shadow controls are ordinary round intents. Debug never enters the
// network protocol and requires the host-only practice authority.
let shadowDashHeld=false,lastShadowHoldSent=false,shadowReport="",shadowPreviewAt=0,shadowRangeAt=0,shadowDebugGame=null,shadowSeenSeq=null;
const shadowDebugAllowed=()=>!!(game?.practice&&!lobby&&hosting()&&hunting()&&actor()?.type==="shadow"&&practiceSandboxView(game));
const shadowFlags=()=>view.shadowDebug??={zones:false,audit:false,dash:false,collision:false,noCooldown:false,open:false};
function syncShadowUI(){
 const g=actor(),own=active()&&hunting()&&g?.type==="shadow"&&!spectating()&&!deadHunter();
 $("shadowControls").hidden=!(own&&shadowActive(g));
 syncShadowDashButton($("shadowDash"),g,own);
 const range=!!(own&&shadowActive(g)&&shadowDebugAllowed());
 const rangeInfo=$("shadowRangeInfo"),wasHidden=rangeInfo.hidden;rangeInfo.hidden=!range;
 if(!range)rangeInfo.textContent="";
 if(range&&(wasHidden||performance.now()-shadowRangeAt>120)){shadowRangeAt=performance.now();
  const r=g.shadowRush?null:inspectShadowDash(game,g,view.shadowAimYaw??(nextControlAim().yaw+Math.PI));
  const d=r?.end&&r?.start?Math.hypot(r.end.x-r.start.x,r.end.z-r.start.z):0;
  $("shadowRangeInfo").textContent=!r?"กำลังพุ่ง":r.success&&r.blocked?"หยุดในเงา · "+r.distance.toFixed(2)+" / "+SHADOW_DASH_DISTANCE.toFixed(2)+" ม.":r.blocked?"ชน · นอกเงา · "+d.toFixed(2)+" ม.":r.success?"ถึงเงา · "+r.distance.toFixed(2)+" ม."+(r.slid||r.trimmed?" (เฉียดขอบ)":""):"ไม่ถึงเงา · "+r.distance.toFixed(2)+" ม.";
 }
 if(!own||!shadowActive(g))shadowDashHeld=false;
 const allowed=shadowDebugAllowed()&&own;
 if(shadowDebugGame!==game){shadowDebugGame=game;shadowSeenSeq=null;view.shadowDebug=null;shadowReport="";$("shadowDebugInfo").textContent="";}
 if(own&&g.shadowSeq!==shadowSeenSeq){shadowSeenSeq=g.shadowSeq;const reasons={"collision":"พุ่งชนสิ่งกีดขวาง","outside-zone":"จุดลงอยู่นอกเขตเงา","walked-out":"เดินออกจากเงา","no-near-wall":"ไม่พบกำแพงใน 1.5 ม."};if(!shadowActive(g)&&reasons[g.shadowReason])notice(shadowDebugAllowed()?reasons[g.shadowReason]:"หลุดจากเขตเงา",1800);}
 const f=shadowFlags();$("shadowDebugToggle").hidden=!allowed;$("shadowDebugPanel").hidden=!allowed||!f.open;
 $("shadowDebugToggle").setAttribute("aria-expanded",String(allowed&&f.open));
 if(!allowed)return;
 if(f.noCooldown){g.skillLock=0;if(!shadowActive(g))g.recharge=0;}
 for(const b of document.querySelectorAll("[data-shadow-toggle]")){const pressed=String(!!f[b.dataset.shadowToggle]);if(b.getAttribute("aria-pressed")!==pressed)b.setAttribute("aria-pressed",pressed);}
 if(f.dash&&f.open&&performance.now()-shadowPreviewAt>140){
  shadowPreviewAt=performance.now();
  const p=inspectShadowDash(game,g,nextControlAim().yaw+Math.PI);
  const last=g.shadowLastDash;
  if(!shadowReport)$("shadowDebugInfo").textContent="เล็ง "+((nextControlAim().yaw+Math.PI)*180/Math.PI).toFixed(1)+"° · "+SHADOW_DASH_DISTANCE.toFixed(2)+" ม. · "+(p.success?"สำเร็จ":"ไม่สำเร็จ · "+p.reason)+"\nเริ่ม "+p.start?.x.toFixed(2)+", "+p.start?.z.toFixed(2)+" ชั้น "+p.start?.floor+"\nจบ "+p.end?.x.toFixed(2)+", "+p.end?.z.toFixed(2)+" ชั้น "+p.end?.floor+"\nชน: "+(p.blocked?p.blocked.x.toFixed(2)+", "+p.blocked.z.toFixed(2):"ไม่ชน")+"\nล่าสุด: "+(last?last.reason+(last.slid?" · เฉียดขอบ":"")+(last.trimmed?" · ปรับจุดลง "+last.trimmed.toFixed(2)+" ม.":""):"ยังไม่พุ่ง");
 }
}
$("shadowDash").onpointerdown=e=>{if(e.button!==0||!active()||!shadowActive(actor()))return;e.preventDefault();shadowDashHeld=true;use="shadow:dash";try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}};
$("shadowDash").onpointerup=$("shadowDash").onpointercancel=$("shadowDash").onlostpointercapture=()=>{shadowDashHeld=false;};
$("shadowDash").onclick=e=>{if(e.detail===0&&active()&&shadowActive(actor()))use="shadow:dash";};
$("shadowCancel").onclick=()=>{if(active()&&shadowActive(actor())){shadowDashHeld=false;use="shadow:cancel";}};
$("shadowDebugToggle").onclick=()=>{if(shadowDebugAllowed()){const f=shadowFlags();f.open=!f.open;syncShadowUI();}};
$("shadowDebugClose").onclick=()=>{shadowFlags().open=false;syncShadowUI();};
for(const b of document.querySelectorAll("[data-shadow-toggle]"))b.onclick=()=>{
 if(!shadowDebugAllowed())return;const f=shadowFlags(),k=b.dataset.shadowToggle;f[k]=!f[k];b.setAttribute("aria-pressed",String(f[k]));shadowReport="";syncShadowUI();
};
$("shadowResetCooldown").onclick=()=>{if(shadowDebugAllowed()){const g=actor();g.recharge=0;g.skillLock=0;g.shadowGap=0;if(g.shadowReform>0&&!g.shadowPendingAttack)g.shadowReform=0;syncShadowUI();}};
$("shadowResetActor").onclick=()=>{if(shadowDebugAllowed()){clearShadow(actor());applyPracticeCommand(game,{action:"restore",target:"self"},{localHost:true,slot:me});syncShadowUI();}};
$("shadowClearPath").onclick=()=>{if(shadowDebugAllowed()){delete actor().shadowLastDash;shadowReport="";$("shadowDebugInfo").textContent="ล้างแล้ว";}};
$("shadowInspect").onclick=()=>{if(!shadowDebugAllowed())return;const o=inspectShadowObject(game,actor(),nextControlAim().yaw+Math.PI);shadowReport=o?JSON.stringify(o,null,2):"ไม่พบวัตถุในระยะเล็ง";$("shadowDebugInfo").textContent=shadowReport;};
$("shadowScan").onclick=async()=>{
 if(!shadowDebugAllowed())return;const origin=game,rows=[];$("shadowDebugInfo").textContent="กำลังตรวจ Collision ทั้งแมพ…";
 for(const floor of game.hospital?hospitalLevelsFor(game.hospital):game.dorm?dormLevelsFor(game.dorm):[2,3]){
  await new Promise(requestAnimationFrame);if(game!==origin||!shadowDebugAllowed())return;
  const report=auditShadow(game,floor);rows.push({floor,counts:report.counts,issues:report.objects.filter(x=>x.missing)});
 }
 shadowReport=JSON.stringify(rows,null,2);const totals=rows.reduce((a,r)=>[a[0]+r.counts.objects,a[1]+r.counts.withShadow,a[2]+r.counts.missing],[0,0,0]);$("shadowDebugInfo").textContent="ตรวจ "+totals[0]+" วัตถุ · มีเงา "+totals[1]+" · พบจุดผิดปกติ "+totals[2]+"\nคัดลอกรายงานเพื่อดูรายละเอียด";
};
$("shadowCopy").onclick=async()=>{if(!shadowDebugAllowed())return;const message=shadowReport||$("shadowDebugInfo").textContent;try{await navigator.clipboard.writeText(message);notice("คัดลอกรายงานแล้ว",1200);}catch{$("shadowDebugInfo").textContent=message;const r=document.createRange();r.selectNodeContents($("shadowDebugInfo"));getSelection()?.removeAllRanges();getSelection()?.addRange(r);}};
let aidPicker=false;
const aidPanel=$("firstAidPanel"),aidHit=$("aidHit");
function aidCommand(command){use=command;aidPicker=false;}
const treating=pose=>pose?.role==="medic"||pose?.role==="self";
function hitAidTarget(){
  const pose=actor()?.firstAidPose;
  if(active()&&!aidPanel.hidden&&treating(pose)&&pose.challenge)
    aidCommand("heal:hit:"+pose.challenge.seq);
}
// Resolve a timing press on contact, including a second finger on mobile.
// The host owns the arc, clock, and success check.
aidHit.onpointerdown=e=>{if(e.button===0){e.preventDefault();hitAidTarget();}};
aidHit.onclick=e=>{if(e.detail===0)hitAidTarget();};
function cancelAid(){
  if(actor()?.firstAidPose)aidCommand("heal:cancel");
  else {aidPicker=false;aidPanel.hidden=true;}
}
aidPanel.querySelector(".aidCancel").onclick=cancelAid;
function syncAidPanel(){
  const p=game?.players?.[me],pose=p?.firstAidPose;
  if(!active()||hunting()||!validAidActor(p)||p.exitPose||questUI.open||p.work||p.job!=="medic")aidPicker=false;
  aidPanel.hidden=!active()||hunting()||spectating()||downed()||hiding()||monitoring()||(!pose&&!aidPicker);
  if(aidPanel.hidden)return;
  const actions=aidPanel.querySelector(".aidTargets"),meter=$("aidMeter"),challenge=aidPanel.querySelector(".aidChallenge");
  const c=pose?.challenge,patient=pose?.role==="patient";
  actions.hidden=!!pose;
  meter.hidden=challenge.hidden=!pose;
  if(pose){
    aidPicker=false;
    const other=game.players[patient?pose.medic:pose.target];
    setText($("aidTitle"),patient?"ผู้รักษา · "+other?.name:pose.role==="self"?"รักษาตัวเอง":"รักษา · "+other?.name);
    setText($("aidTime"),Math.ceil(FIRST_AID.seconds-pose.progress)+" วิ");
    meter.value=pose.progress;
    aidPanel.dataset.phase=pose.penalty?"penalty":c&&!patient?"timing":"healing";
    const dial=challenge.querySelector(".aidDial");
    aidHit.hidden=dial.hidden=!c||patient;
    setText($("aidHint"),pose.penalty?"จับจังหวะพลาด · พัก "+pose.penalty.toFixed(1)+" วิ":
      !c?"กำลังปฐมพยาบาล":patient?characterName("medic")+" กำลังจับจังหวะ":"กดเมื่อเข็มเข้าแถบสีเขียว");
    if(c&&!patient){
      dial.style.setProperty("--needle",c.elapsed/FIRST_AID.needleSeconds*360+"deg");
      dial.style.setProperty("--start",c.start*360+"deg");
      dial.style.setProperty("--end",c.end*360+"deg");
    }
    return;
  }
  aidPanel.dataset.phase="pick";
  setText($("aidTitle"),"เลือกผู้บาดเจ็บ");
  setText($("aidTime"),"1 กล่อง / ♥");
  const selected=belt.current(p),item=selected?.type==="medkit"?selected:p.items.find(i=>i.type==="medkit");
  const targets=item?Object.entries(game.players).filter(([,q])=>validAidActor(q)&&!q.firstAidPose&&q.lives>0&&q.lives<FIRST_AID.maxHearts&&q.floor===p.floor&&distance(p,q)<=FIRST_AID.reach&&(q===p||sight(p,q,game))):[];
  const key=JSON.stringify([item?.id,me,...targets.map(([id,q])=>[id,q.name])]);
  if(actions.dataset.key===key)return;
  actions.replaceChildren();actions.dataset.key=key;
  if(!targets.length){
    const label=document.createElement("span");label.textContent=item?"ไม่มีผู้บาดเจ็บในระยะ":"ไม่มีกล่องพยาบาล";actions.append(label);
  }
  for(const [id,q] of targets){
    const button=document.createElement("button");button.type="button";
    button.textContent=String(id)===String(me)?"รักษาตัวเอง":"รักษา "+q.name;
    button.onclick=()=>aidCommand("heal:start:"+id+":"+item.id);actions.append(button);
  }
}
function postureBlocked(){
  const g=actor();
  return !!(immobilised()||g?.guardDash||g?.guardDaze||g?.transit||hunting()&&(shadowActive(g)||shadowReforming(g)||view.traceAim||g.traceChannel||g.cursedSwapRemaining||listening(g)||dashing(g)));
}
function toggleCrouch(){if(active()&&!spectating()&&!downed()&&!hiding()&&!monitoring()&&!postureBlocked())view.crouch=!view.crouch;}
function requestAttack(){
 if(active()&&hunting()&&!view.traceAim&&!actor()?.traceChannel&&attackIntentReady(actor())){
   if(actor()?.type==="velcross"&&actor().velcrossDash)riftAction??=captureRiftAction(actor(),nextControlAim());
   else attack=true;
 }
}
function requestPerk(){if(active()&&hunting()&&actor()?.perk!=="trace"&&canUseHunterPerk(actor()))perk=true;}
let traceSequence=0,traceCommands=[],traceHold=null,traceOutcomeSeen=0;
const traceButton=$("perkAction"),traceCancel=$("traceCancel");
function traceCommand(action,id){
  if(!traceHold)return;
  const command={action,token:traceHold.token,life:traceHold.life,...(id!==undefined?{id}:{}),...(action==="release"?{yaw:view.yaw,pitch:view.pitch}:{})};
  traceCommands=mergeTraceCommands(traceCommands,command);
}
const traceGesture=createTraceGesture({
  overCancel:(x,y)=>insideTraceCancel(traceCancel.getBoundingClientRect(),x,y),
  onMove:(x,y)=>rotate(x,y),
  onStart(){
    const g=actor();if(!active()||!hunting()||g?.perk!=="trace")return false;
    if(!canUseHunterPerk(g)){notice("วาร์ป · "+traceReasonText(traceBlockReason(g)||"skill"),1200);return false;}
    traceSequence=Math.max(traceSequence,g.traceToken||0)+1;
    traceHold={token:traceSequence,life:g.respawnSeq||0,ack:false};
    use=skill=attack=perk=false;
    traceCommand("start");return true;
  },
  onChange(info){
    view.traceAim=info.active;
    view.traceCancelHover=info.cancel;
    traceCancel.hidden=!info.active;
    traceCancel.dataset.hover=String(info.cancel);
    if(!info.active){
      $("traceMarkers").hidden=true;$("traceAimHint").hidden=true;$("hud").classList.remove("traceAiming","traceTargeted");
    }
  },
  onFinish(cancel,state){
    const g=actor(),ack=g?.traceAiming&&g.traceToken===traceHold?.token;
    const selected=!cancel&&ack?traceAimTarget(localWorld(),g,view.yaw,view.pitch):null;
    // If the host hasn't acknowledged start yet, send the release edge
    // anyway. It validates the current camera direction against its map.
    // If we already saw the authoritative targets and selected none, cancel.
    if(!cancel&&ack&&!selected)notice("ไม่พบเป้าหมาย · ไม่เสียคูลดาวน์",1100);
    traceCommand(cancel||ack&&!selected?"cancel":"release",selected?.id);
    traceHold=null;
    if(state.id!=null&&traceButton.hasPointerCapture?.(state.id))try{traceButton.releasePointerCapture(state.id);}catch{}
  }
});
function syncTraceHold(){
  const g=actor();
  if(hunting()&&g?.perk==="trace"&&g.traceOutcome?.seq>traceOutcomeSeen){
    traceOutcomeSeen=g.traceOutcome.seq;
    if(!["cancelled","arrived"].includes(g.traceOutcome.reason))notice("วาร์ป · "+traceReasonText(g.traceOutcome.reason),1600);
  }
  if(!traceGesture.active)return;
  if(g?.traceAiming&&g.traceToken===traceHold?.token)traceHold.ack=true;
  // No arbitrary acknowledgement or maximum aiming deadline. A confirmed
  // rejection, interruption, life change or explicit cancel ends the gesture.
  if(!active()||!hunting()||g?.perk!=="trace"||g?.traceChannel||deadHunter()||g.vault||g.breakWall||g.stun||g.frozen||g.delay||(g.respawnSeq||0)!==traceHold?.life||
    (g.traceToken===traceHold?.token&&!g.traceAiming)||(traceHold?.ack&&!g.traceAiming))traceGesture.cancel();
}
let dollAction=null,dollSeq=0;
// Guest retransmits the same edge until the host view acknowledges its
// sequence. The edge is never treated as completion/progress. A reconnect
// takes its next sequence from the actor's authoritative (own) view.
let taskLinkAction=null,taskLinkSeq=0,lastTaskLinkSent=-Infinity,lastTaskLinkBusy=false,
  lastTaskLinkViewAt=-Infinity,latestTaskLinkView=null;
function resetTaskLinkUI(){
  taskLinkAction=null;taskLinkSeq=0;lastTaskLinkSent=-Infinity;lastTaskLinkBusy=false;
  lastTaskLinkViewAt=-Infinity;latestTaskLinkView=null;taskLinkGuard.reset();taskLinkUI.reset();
}
function queueTaskLinkAction(action){
  if(!active()||!actor()||spectating()||downed()||deadHunter()||taskLinkAction)return false;
  taskLinkSeq=Math.max(taskLinkSeq,Number(latestTaskLinkView?.seq)||0)+1;
  taskLinkAction={...action,seq:taskLinkSeq};lastTaskLinkSent=-Infinity;
  return true;
}
const ownTaskLinkView=()=>game?(hosting()?taskLinkView(game,me):game.taskLinkView):null;
function refreshTaskLinkUI(force=false,wardTask){
  const enabled=!!(game&&active()&&!game.result&&!spectating()&&!downed()&&!deadHunter()&&!monitoring()&&!actor()?.transit&&!hiding());
  const at=performance.now();
  if(force||at-lastTaskLinkViewAt>=85){
    lastTaskLinkViewAt=at;
    latestTaskLinkView=ownTaskLinkView();
    const seq=Number(latestTaskLinkView?.seq)||0;
    taskLinkSeq=Math.max(taskLinkSeq,seq);
    if(taskLinkAction&&seq>=taskLinkAction.seq){
      const accepted=taskLinkAction;taskLinkAction=null;
      if(accepted.action==="select"&&!latestTaskLinkView?.active&&!latestTaskLinkView?.pendingTarget)notice("เชื่อมไม่สำเร็จ · ตรวจเงื่อนไขภารกิจ",1700);
      if(accepted.action==="create"&&!latestTaskLinkView?.active&&
         !(latestTaskLinkView?.endedLinks||[]).some(l=>String(l.owner)===String(me)&&l.source?.id===accepted.sourceId&&l.target?.id===accepted.targetId))
        notice("เชื่อมไม่สำเร็จ · ตรวจเครื่องและเงื่อนไขอีกครั้ง",1700);
    }
  }
  if(!enabled&&(spectating()||downed()||deadHunter()))taskLinkAction=null;
  const workId=enabled&&!hunting()?(game.dorm?actor()?.work?.id:wardTask?.id||questView(game,actor())?.id):null;
  taskLinkUI.update(latestTaskLinkView,{enabled,hunter:hunting(),actor:actor(),slot:me,workId,dorm:!!game?.dorm,
    gestureBusy:taskLinkGuard.busy,pending:!!taskLinkAction,blocked:hunting()&&(view.traceAim||actor()?.traceChannel||immobilised()||swinging(actor())||dashing(actor()))});
}
let malphasActions=[],malphasHold=null,malphasPointer=null,riftAction=null,perk=false, attack=false, skill = false, use = false, drop = false, channel = false,
  ward = false,
  look = null,
  movement = null;
function releaseCapture(id) {
  if (id != null && canvas.hasPointerCapture?.(id)) {
    try { canvas.releasePointerCapture(id); } catch { /* pointer already ended */ }
  }
}
function stopMovement() {
  const id = movement?.id;
  movement = null;
  Object.assign(stick, { right: 0, forward: 0 });
  const pad = $("stick");
  pad.hidden = true;
  pad.firstElementChild.style.transform = "";
  releaseCapture(id);
}
function stopLook() {
  const id = look?.id;
  look = null;
  releaseCapture(id);
}
// Cancel uses a dedicated host command, never a repeat Use toggle or client
// supplied elapsed value. On loss of foreground send immediately because a
// guest's next animation frame may never run.
function requestExitCancel(){
  if(!game||hunting()||!actor()?.exitPose)return false;
  use="exit:cancel";stopMovement();return true;
}
function clearControls() {
  if(malphasHold){malphasActions=malphasActions.filter(a=>a.kind==="start");endMalphasHold(true);
    if(game&&lobby&&!hosting()){lobby.send({type:"input",input:{...aimForControls(),forward:0,right:0,malphasActions}});malphasActions=[];}
  }else malphasActions=[];
  osmanProtectPointer=null;
  shadowDashHeld=false;
  const opening=game&&!hunting()&&actor()?.exitPose;
  const wasPhoto=photoPointer!=null||keys.has("KeyR")||actor()?.photoAiming;
  releasePhotoPointer();
  if(wasPhoto&&game&&lobby&&!hosting())lobby.send({type:"input",input:{...aimForControls(),forward:0,right:0,light:view.light,lightLife:view.lightLife,photoHold:false}});
  questUI.stopHold();
  closeLift({capture:false});
  traceGesture.cancel();
  if(traceCommands.length&&game&&lobby&&!hosting()&&lobby.send({type:"input",input:{...aimForControls(),forward:0,right:0,light:view.light,lightLife:view.lightLife,trace:traceCommands}}))traceCommands=[];
  keys.clear();dollAction=null;riftAction=null;
  use = ward = skill = drop = channel = attack = perk = false;
  stopLook();
  stopMovement();
  if(opening){
    if(hosting())cancelExitOpening(game,actor());
    else{
      // Preserve valid aim/axes shape for both maps. Cancel and all cleared
      // actions are sent once; a frozen tab cannot continue working.
      lobby?.send({type:"input",input:{...aimForControls(),forward:0,right:0,light:view.light,lightLife:view.lightLife,use:"exit:cancel"}});
      use="exit:cancel";
    }
    stopExitOpeningSounds();
  }
}
window.addEventListener("wheel", (e) => {
  if(questUI.open)return;
  if(active() && spectating() && !e.ctrlKey && !e.metaKey && e.deltaY){
    view.spectateZoom=clamp(view.spectateZoom+Math.sign(e.deltaY)*.25,1.45,3.3);return;
  }
  if (canSelectBelt() && !e.ctrlKey && !e.metaKey && e.deltaY)
    belt.cycle(game.players[me], Math.sign(e.deltaY));
});
window.addEventListener("keydown", (e) => {
  if(arena&&!finished)return arenaPanel.key(e);
  if(taskLinkUI.key(e))return;
  if(practiceUI.isOpen){if(e.code==='Escape'||e.code==='KeyK'){e.preventDefault();if(!e.repeat)practiceUI.close();}else if(!e.target?.closest?.('#practiceSandbox'))e.preventDefault();return;}
  if(e.code==='KeyK'&&!e.repeat&&game?.practice&&!paused&&!finished){e.preventDefault();practiceUI.open();return;}
  if(e.code==="Escape"&&traceGesture.active){e.preventDefault();traceGesture.cancel();return;}
  if((e.code==="Escape"||e.code==="KeyE")&&active()&&actor()?.exitPose&&!hunting()){e.preventDefault();if(!e.repeat)requestExitCancel();return;}
  if((drills.active||active())&&work.keyboard(e)){e.preventDefault();return;}
  if(questUI.open&&questUI.key(e))return;
  if(!$("liftMenu").hidden){
    if(!e.repeat&&/^Digit[1-4]$/.test(e.code)){e.preventDefault();selectLift(hospitalLevelsFor(game.hospital)[Number(e.code.at(-1))-1]);return;}
    if(e.code==="Escape"||e.code==="KeyE"){e.preventDefault();if(!e.repeat)closeLift();return;}
    if(/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code))closeLift();
    else return;
  }
  if(teamUI.open){if(e.code==="Escape"||e.code==="KeyT")teamUI.close();return;}
  if(teamUI.calloutOpen&&e.code==="Escape"){teamUI.quickClose();return;}
  if(active()&&!aidPanel.hidden&&(e.code==="Escape"||e.code==="Space"&&actor()?.firstAidPose)){
    e.preventDefault();
    if(!e.repeat){if(e.code==="Escape")cancelAid();else hitAidTarget();}
    return;
  }
  if(e.code==="KeyT"&&!e.repeat&&game&&!finished&&!playing()) {if(downed())sendTeamMessage({type:"requestRescue"});else teamUI.toggle();return;}
  if(e.code==="KeyC"&&!e.repeat&&game&&!e.target?.closest?.("input,textarea,select")){togglePerspective();return;}
  if(e.code==="KeyV"&&!e.repeat&&lobby&&game&&!e.target?.closest?.("input,textarea,select")){toggleVoice();return;}
  if (playing()) {
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat && !$("skip").hidden) requestFilmSkip();
    }
    return;
  }
  if (active() && monitoring()) {
    if (e.repeat) return;
    if (e.code === "KeyA" || e.code === "ArrowLeft") channel = -1;
    if (e.code === "KeyD" || e.code === "ArrowRight") channel = 1;
    if(e.code==="KeyB")channel=2;
    if(e.code==="Space"&&archiveWatching(actor())){e.preventDefault();channel=3;}
    if(e.code==="KeyR"&&archiveWatching(actor()))channel=4;
    if(/^Digit[1-3]$/.test(e.code)&&archiveWatching(actor()))sendArchivePing(Number(e.code.at(-1))-1);
    if (e.code === "KeyE" || e.code === "Escape") use = true;
    if (e.code === "KeyP") pause();
    return;
  }
  if (e.code === "KeyM" && !e.repeat && game && !finished) return paused ? resume() : pause();
  if (!active()) return;
  if (e.repeat) return;
  if(deadHunter()){if(e.code==="Escape"||e.code==="KeyP")pause();return;}
  if(spectating()){
    if(e.code==="KeyA"||e.code==="BracketLeft"){switchSpectator(-1);return;}
    if(e.code==="KeyD"||e.code==="BracketRight"){switchSpectator(1);return;}
    if(e.code==="Escape"||e.code==="KeyP"){pause();return;}
    if(/^Arrow/.test(e.code))keys.add(e.code);
    return;
  }
  keys.add(e.code);
  if(e.code==="KeyF"&&hunting()&&actor()?.type==="malphas"){e.preventDefault();beginMalphasHold();return;}
  if(e.code==="KeyX")toggleCrouch();
  if (e.code === "KeyE") useItem();
  if (e.code === "Space"&&hunting()){e.preventDefault();requestAttack();}
  if (e.code === "KeyR") useSkill();
  if (e.code === "KeyY"&&hunting()) requestCursedDoll(1);
  if(e.code==="KeyB"&&hunting()){e.preventDefault();requestRomanBreak();}
  if(e.code==="KeyH"&&hunting()){e.preventDefault();refreshTaskLinkUI(true);taskLinkUI.requestDetach();}
  if(e.code==="KeyQ"){if(hunting()){if(actor()?.perk==="trace"){e.preventDefault();traceGesture.begin("key");}else requestPerk();}else useWard();}
  if (e.code === "KeyG") dropSelected();
  if (/^Digit[1-4]$/.test(e.code) && canSelectBelt())
    belt.choose(game.players[me], Number(e.code.at(-1)) - 1);
  if (e.code === "KeyF" && !hunting()) toggle();
  if (e.code === "KeyF" && hunting()&&shadowActive(actor())){e.preventDefault();use="shadow:dash";}
  if (e.code === "Escape" || e.code === "KeyP") pause();
});
window.addEventListener("keyup", (e) => {keys.delete(e.code);if(e.code==="KeyF"&&malphasHold)endMalphasHold();questUI.keyUp(e);if(e.code==="KeyQ")traceGesture.finish("key");if(e.code==="KeyR")sendPhotoRelease();});
window.addEventListener("blur", () => {
  clearControls();
  if (!lobby) pause();
});
document.addEventListener("pointerlockchange", () => {
  if(document.pointerLockElement){
    monitorUnlockPending=false;
    if(monitoring()||!$("dormWork").hidden)unlockMonitorPointer();
    return;
  }
  if(monitorUnlockPending){monitorUnlockPending=false;return;}
  if(romanAim){resetRomanAim();$("romanAimHint").hidden=true;return;}
  if (active() && !questUI.open && !taskLinkUI.open && !spectating() && !monitoring() && $("dormWork").hidden && !teamUI.calloutOpen) pause();
});
document.addEventListener("mousemove", (e) => {
  if (active() && !deadHunter() && (document.pointerLockElement === canvas||traceGesture.source==="key"&&!look)) rotate(e.movementX, e.movementY);
});
// The canvas owns two independent fingers. One starts a floating move pad
// anywhere on the logical left half; the other drags the view on the right.
const pad = $("stick");
function startMovement(e, point) {
  pad.hidden = false;
  // On near-square screens keep the drawing clear of the first column.
  // The gesture origin still follows the actual finger.
  const extra=$("shadowRangeInfo").hidden?0:Math.min(0,$("shadowRangeInfo").offsetLeft);
  const grid=$("actionGrid"),belt=$("belt");
  let edge=grid.offsetWidth?grid.offsetLeft+extra:point.width;
  if(!hunting()&&belt.offsetWidth&&point.y+pad.offsetHeight/2>belt.offsetTop){
    edge=Math.min(edge,belt.offsetLeft-belt.offsetWidth/2);
  }
  const half=pad.offsetWidth/2;
  const x=clamp(point.x,half,Math.max(half,edge-half-5));
  const bottom=edge<pad.offsetWidth+5?belt.offsetTop-5:point.height;
  pad.style.left = x + "px";
  pad.style.top = clamp(point.y,half,bottom-half) + "px";
  const radius = Math.max(0, (pad.clientWidth - pad.firstElementChild.clientWidth) / 2 - 2);
  movement = { id: e.pointerId, x: e.clientX, y: e.clientY, turned: turned(), radius };
  canvas.setPointerCapture(e.pointerId);
}
function joystick(e) {
  if (movement?.id !== e.pointerId) return;
  if (!active() || spectating() || hiding() || monitoring() || movementInterrupted() || movement.turned !== turned()) {
    stopMovement();
    return;
  }
  const { right, forward, thumbX, thumbY } = stickMotion(
    e.clientX - movement.x, e.clientY - movement.y, movement.turned, movement.radius);
  Object.assign(stick, { right, forward });
  pad.firstElementChild.style.transform = "translate(" + thumbX + "px," + thumbY + "px)";
}
canvas.onpointerdown = (e) => {
  if (questUI.open || !active() || monitoring() || deadHunter()) return;
  unlock();
  if (e.pointerType === "mouse" && !spectating()) lock();
  if (touch && e.pointerType !== "mouse" && !spectating() && !hiding() && !movementInterrupted()) {
    const point = logicalPoint(e.clientX, e.clientY, canvas.getBoundingClientRect(), turned());
    if (movementSide(point)) {
      if (!movement) startMovement(e, point);
      return;
    }
  }
  // Never steal an active camera finger when a second touch arrives.
  if (!document.pointerLockElement && !look) {
    look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.onpointermove = (e) => {
  if (movement?.id === e.pointerId) return joystick(e);
  if (active() && !document.pointerLockElement && look?.id === e.pointerId) {
    rotate(e.clientX - look.x, e.clientY - look.y);
    look.x = e.clientX;
    look.y = e.clientY;
  }
};
function releasePointer(e) {
  if (movement?.id === e.pointerId) stopMovement();
  if (look?.id === e.pointerId) stopLook();
}
canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = releasePointer;
// An OS gesture, full-screen exit or rotation may interrupt a held finger
// without delivering pointerup; do not let a stale movement survive it.
document.addEventListener("visibilitychange", () => { if (document.hidden) clearControls(); });
for (const name of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(name, clearControls);
window.addEventListener("orientationchange", clearControls);
window.visualViewport?.addEventListener("resize", () => { if (movement || look || traceGesture.active || photoPointer!=null) clearControls(); });
// A second finger may never generate a click while the pad owns the first.
$("use").onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();useItem();};
$("use").onclick=e=>{if(e.detail===0)useItem();};
$("rescueCall").onclick=()=>{if(active()&&downed())sendTeamMessage({type:"requestRescue"});};
$("crouch").onpointerdown=e=>{if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();toggleCrouch();};
$("crouch").onclick=e=>{if(e.detail===0)toggleCrouch();};
$("ghostInteract").onpointerdown=e=>{if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();useItem(false);};
$("ghostInteract").onclick=e=>{if(e.detail===0)useItem(false);};
$("malphasCharge").onpointerdown=e=>{
 if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();
 if(beginMalphasHold(e.pointerId))try{$("malphasCharge").setPointerCapture(e.pointerId);}catch{}
};
$("malphasCharge").onpointerup=e=>{if(malphasPointer===e.pointerId){e.preventDefault();endMalphasHold();}};
$("malphasCharge").onpointercancel=$("malphasCharge").onlostpointercapture=e=>{if(malphasPointer===e.pointerId)endMalphasHold(true);};
$("malphasCharge").onkeydown=e=>{if((e.code==="Space"||e.code==="Enter")&&!e.repeat){e.preventDefault();e.stopPropagation();beginMalphasHold();}};
$("malphasCharge").onkeyup=e=>{if(e.code==="Space"||e.code==="Enter"){e.preventDefault();e.stopPropagation();endMalphasHold();}};
$("attack").onpointerdown=e=>{if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();requestAttack();};
// A second finger can tap cancel even while the aiming pointer is captured.
// Releasing the original finger afterwards must never send a second command.
traceCancel.onpointerdown=e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;
  e.preventDefault();traceGesture.cancel();
};
traceCancel.onclick=e=>{if(e.detail===0)traceGesture.cancel();};
traceButton.onpointerdown=e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();
  if(actor()?.perk!=="trace")return requestPerk();
  if(traceGesture.begin("pointer",e.pointerId,e.clientX,e.clientY))try{traceButton.setPointerCapture(e.pointerId);}catch{traceGesture.cancel();}
};
traceButton.onpointermove=e=>traceGesture.move(e.pointerId,e.clientX,e.clientY);
traceButton.onpointerup=e=>{
  traceGesture.move(e.pointerId,e.clientX,e.clientY);
  traceGesture.finish("pointer",e.pointerId);
};
traceButton.onpointercancel=traceButton.onlostpointercapture=e=>traceGesture.finish("pointer",e.pointerId,true);
traceButton.onclick=e=>{if(e.detail===0&&actor()?.perk!=="trace")requestPerk();};
bindCursedDollControls($("cursedDollControls"),requestCursedDoll);
$("attack").onclick=e=>{if(e.detail===0)requestAttack();};
$("skill").onpointerdown=e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();
  if(actor()?.job!=="journalist")return useSkill();
  if(photoReady(actor())&&active()&&!hiding()&&!monitoring()&&!questUI.open&&!spectating()){photoPointer=e.pointerId;try{$("skill").setPointerCapture(e.pointerId);}catch{}}
};
$("skill").onpointerup=$("skill").onpointercancel=$("skill").onlostpointercapture=e=>{if(photoPointer===e.pointerId){releasePhotoPointer();sendPhotoRelease();}};
$("skill").onclick=e=>{if(e.detail===0)useSkill();};
$("drop").onclick = dropSelected;
$("prevFeed").onclick = () => channel = -1;
$("nextFeed").onclick = () => channel = 1;
$("archiveFeed").onclick=()=>channel=2;
$("archivePause").onclick=()=>channel=3;
$("archiveRestart").onclick=()=>channel=4;
$("leaveFeed").onclick = ()=>useItem();
// Secondary touch does not reliably synthesize click on iOS while the
// primary finger holds the movement pad. Act on the actual pointer press.
let torchPressAt=-Infinity;
$("torch").onpointerdown=e=>{
  if(e.pointerType==="mouse"&&e.button!==0)return;
  e.preventDefault();torchPressAt=performance.now();toggle();
};
$("torch").onclick=e=>{if(e.detail===0&&performance.now()-torchPressAt>400)toggle();};

function checkEvents() {
  const game=localWorld();
  const g = game.ghost, ghost = hunting(), p = game.players[me];
  const taken = fuseCount(game);
  const realm=photoDimension(actor());
  if(game.osman&&realm!==(events.osmanRealm||0)){
    captions.clear();view.hospitalSounds={};stopHospitalSounds();stopExitOpeningSounds();
    // A different map snapshot is not an objective change. Rebase only
    // the map event cursor, preserving actual injury/skill notifications.
    Object.assign(events,{osmanRealm:realm,proofs:[...game.found],notes:[...game.notes],installed:game.installed,
      sent:game.sent.filter(Boolean).length,found:game.found.filter(Boolean).length,water:game.water.filter(Boolean).length,
      stage:game.stage,fuses:taken,rung:game.rung,mistakes:game.mistakes,storageMoves:game.storageMoves,
      caseCount:game.hospital?.log.length,chapter:game.hospital?.chapter,routes:game.hospital?.routes?.length,
      dormCount:game.dorm?.done.length,dormSound:game.dorm?.sound?.seq||0,incident:game.dorm?.incident?.time,unlocked:game.dorm?.done.includes("unlock"),
      clueCount:game.investigation?.records.length||0,archiveComplete:archiveEvidenceComplete(game),
      routeStatus:game.hospital&&!ghost?hospitalRouteStatus(game):[],dormExits:game.dorm&&!ghost?["front","rear","fire"].filter(id=>exitProgress(game,id).open):[]});
    lastAudioState=audioSnapshot(game,actor(),{ghost});
  }
  if(g.flickerSeq&&g.flickerSeq!==(events.flickerSeq||0)&&(ghost||p&&distance(p,g)<=8&&sight(p,g,game)))sound("flicker");
  if(g.dashSeq&&g.dashSeq!==(events.dashSeq||0)&&(ghost||p&&distance(p,g)<=8&&sight(p,g,game)))sound("dash-warden");
  if(ghost&&g.cloakSeq&&g.cloakSeq!==(events.cloakSeq||0))sound("cloak-blackout");
  const stepCue=!ghost&&(isCloaked(g)?cloakSound(game,p):normalStepCue(game,p));
  if(stepCue&&stepCue.id!==events.cloakStep){ghostStep(stepCue.distance,isCloaked(g)?.45:1);events.cloakStep=stepCue.id;}
  const partner=game.partner;
  if(partner&&!ghost&&p){
    const state={...game,ghost:partner,partner:g};
    const cue=isCloaked(partner)?cloakSound(state,p):normalStepCue(state,p);
    if(cue&&cue.id!==events.otherStep){ghostStep(cue.distance,isCloaked(partner)?.45:1);events.otherStep=cue.id;}
    if(partner.attackSeq&&partner.attackSeq!==events.otherAttack&&distance(p,partner)<=7)sound("windup-"+partner.type);
    if(partner.flickerSeq&&partner.flickerSeq!==events.otherFlicker&&distance(p,partner)<=8&&sight(p,partner,game))sound("flicker");
    if(partner.dashSeq&&partner.dashSeq!==events.otherDash&&distance(p,partner)<=8&&sight(p,partner,game))sound("dash-warden");
  }
  if((g.attackSeq||0)!==(events.attackSeq||0)&&g.attackSeq){
    const listener=actor();
    if(ghost||listener&&listener.floor===g.floor&&distance(listener,g)<=7)sound("windup-"+g.type);
  }
  const page = game.notes.findIndex((found, i) => found && !events.notes[i]);
  const hits = ghost ? g.catches : p.hits;
  const scare = closetThreat(p);
  const nextAudio = audioSnapshot(game, actor(), {ghost,scare});
  const rescueCue=rescueFeedback(lastAudioState,nextAudio,p?.lives,RULES.lives,!!game.selfRevive&&(p?.selfRevives||0)<2);
  for(const cue of gameSoundCues(lastAudioState,nextAudio))sound(cue);
  lastAudioState = nextAudio;
  const self = actor(), found = game.found.filter(Boolean).length, water = game.water.filter(Boolean).length;
  const groundItem = p && game.drops.find((d) => events.items.some((i) => i.id === d.item.id));
  const sent = game.sent.filter(Boolean).length;
  const recovered = p && p.items.find((i) => !events.items.some((old) => old.id === i.id));
  if (!ghost) {
    const clues=game.investigation?.records||[];
    const freshClues=clues.slice(events.clueCount||0);
    if(freshClues.length)captions.add(...freshClues.map(clue=>({text:clueText(game,clue)})));
    const changed = page >= 0 || taken !== events.fuses || found !== events.found ||
      game.installed !== events.installed || water !== events.water || game.stage !== events.stage || game.mistakes !== events.mistakes;
    const lines = game.hospital?game.hospital.log.slice(events.caseCount||0).map(([c,i])=>({text:caseChapter(game.hospital,c)[i].line})):game.dorm ? game.dorm.done.slice(events.dormCount||0).map(id=>({text:record(game,id)})) : changed ? storyEvents(game, events) : [];
    if(game.dorm){
      game.notes.forEach((read,i)=>{if(read&&!events.notes[i])lines.push(say("เมย์",pages[i][1]));});
      if(game.dorm.done.includes("unlock")&&!events.unlocked){sound("bell");sound("power");}
      for(const effect of audibleDormEvents(game,p,events.dormSound??0))heardSound(effect.kind,effect.volume);
      const scare=game.dorm.incident;
      if(scare&&scare.time!==events.incident&&distance(p,sites[scare.site])<(sight(p,sites[scare.site],game)?10:5)&&!view.reduceHaunt){
        sound(scare.cue);notice(scare.text,2000);
      }
    }
    if (scare && !events.scare) {
      captions.clear();
      captions.add(say(p.hidden>=1000?"เสียงใต้เตียง":"เสียงในตู้", "ตรงนี้มีเจ้าของแล้ว"));
    }
    if(archiveEvidenceComplete(game)&&!events.archiveComplete){
      lines.push({text:"พบภาพเพิ่มเติม · ดูได้หลังหนีสำเร็จในหน้าสรุปผล"});
    }
    if (lines.length) {
      noticeUntil = 0;
      captions.add(...lines);
    }
    if (game.installed > events.installed || game.stage !== events.stage || (taken && !events.fuses) || game.mistakes > events.mistakes) {
      view.effect = { at: performance.now(), power: game.installed > events.installed || ["bells", "exit"].includes(game.stage), fax: game.stage === "water" };
    }
  }
  const frozen = !!immobilised();
  const controlBlocked=!!movementInterrupted(),hitWipe=!!(ghost&&hitRecovery(self));
  if (controlBlocked !== (events.controlBlocked||false)){
    // Keep the camera finger/pointer and arrow look active throughout the
    // hit wipe. The host still rejects movement, attacks and skills.
    if(hitWipe||events.hitWipe||independentCamera(view.perspective)){for(const key of ["KeyW","KeyA","KeyS","KeyD"])keys.delete(key);stopMovement();riftAction=null;use=ward=skill=drop=channel=attack=perk=false;}
    else clearControls();
  }
  if(rescueCue){
    if(rescueCue.kind!=="saved"){clearControls();teamUI.close();}
    if(rescueCue.kind==="expired"){view.yaw=p.yaw;view.pitch=p.pitch;}
    if(rescueCue.kind==="expired")notice(rescueCue.text,1800);
  } else if (self.power > events.power) {
    notice(skillOf(self).name + " · " + skillOf(self).skill, 1500);
  } else if (p && p.hidden !== events.hidden) {
    clearControls();
    if (p.hidden) {
      view.yaw = p.hideYaw??Math.PI;
      view.pitch = 0;
      notice(game.hospital?"ซ่อนตัวแล้ว · ระวังผีมาค้นหา":p.hidden>=1000?"อยู่นิ่ง ๆ ใต้เตียง · ดูฝีเท้าก่อนออก":"ค่อย ๆ หายใจ · ออกก่อนผีตู้มา");
    } else if (p.ejections > events.ejections) {
      notice((game.hospital||game.dorm)?"คุณถูกไล่ออกจากที่ซ่อน!":"ผีตู้ผลักคุณออกมาแล้ว!");
    } else notice(game.hospital?"ออกจากที่ซ่อนแล้ว":events.hidden>=1000?"ออกจากใต้เตียงแล้ว":"ออกจากตู้แล้ว");
  } else if (scare && !events.scare) {
    // The closet warning uses its caption instead of a generic notice.
  } else if (hits > events.hits) {
    if(!ghost){teamUI.close();if(p.eliminated){clearControls();view.yaw=p.yaw;view.pitch=p.pitch;}}
    notice(ghost ? "โจมตีโดน!" : "บาดเจ็บ! เหลือ "+(p.lives??RULES.lives)+"/"+RULES.lives+" หัวใจ"+
      (p.injuryTime>0?` · วิ่งเร็วขึ้น ${Math.round((RULES.injuryBoost-1)*100)}% นาน ${RULES.injuryTime} วิ`:""));
  } else if (groundItem) {
    notice("ทิ้ง" + itemTypes[groundItem.item.type].name + "ลงพื้น", 1200);
  } else if (ghost && g.frozen && !events.frozen) {
    notice("ถูกไฟฉายส่อง! รอให้แสงหลุดหรือแบตหมด");
  } else if (g.stun > events.stun) {
    notice(ghost ? "ถูกสตัน!" : "ผีถูกสตันแล้ว");
  } else if(game.hospital&&game.mistakes>events.mistakes){
    notice("ผิดลำดับ · เริ่มเรียกใหม่ตามคิวในสมุด");sound("locked");
  } else if (taken > events.fuses) {
    if (ghost) notice("มีคนเก็บฟิวส์แล้ว ระวังยันต์และ "+characterName("guard"));
    else notice(taken === 1 ? "มันตื่นแล้ว! หนีหรือใช้ยันต์และสกิล "+characterName("guard") :
      taken === FUSE_TOTAL ? (game.hospital?"ครบแล้ว ไป"+hospitalPanelLocation(game.hospital):"ครบแล้ว ไปที่ตู้ไฟระหว่างสองปีก") : "เก็บฟิวส์ได้อีกชิ้น");
  } else if (game.stage !== events.stage) {
    if (ghost) notice("คนทำภารกิจคืบหน้า");
  } else if(game.dorm&&game.installed>events.installed){
    notice("เปิดไฟ "+game.installed+"/6 · ฟิวส์เหลือ "+game.dorm.spares,1600);
  } else if (game.installed > events.installed || sent > events.sent) {
    notice(game.installed > events.installed ? "ติดตั้งฟิวส์แล้ว " + game.installed + " / " + FUSE_TOTAL + " · ไฟบางส่วนกลับมา" : "ส่งหลักฐานแล้ว " + sent + " / 2");
  } else if (found > events.found || water > events.water) {
    if (ghost) notice("คนทำภารกิจคืบหน้า");
  } else if (!game.dorm&&game.mistakes > events.mistakes) {
    notice(ghost?"คนกดกริ่งผิดลำดับ":game.investigation?"ผิดลำดับ · ดูบันทึกแล้วเริ่มใหม่":"ผิดลำดับ เริ่มกดกริ่งใหม่ตั้งแต่ห้อง " + game.order[0]);
  } else if (!game.dorm&&game.rung > events.rung) {
    notice(ghost?"คนกดกริ่งสำเร็จ":game.investigation?"กริ่งดังแล้ว · ดูลำดับถัดไปในบันทึก":"กริ่งดังแล้ว ต่อไปห้อง " + game.order[game.rung]);
  } else if (page >= 0) {
    // The discovered page is shown by storyEvents above.
  } else if (recovered) {
    notice("เก็บ" + itemTypes[recovered.type].name + "แล้ว", 1200);
  }
  let lastStep;
  if(!ghost&&p?.wardSeq&&p.wardSeq!==(events.wardSeq||0)){if(!p.wardHit)sound("ward-miss");notice(p.wardHit?"ยันต์ถูกผี":"ยันต์ถูกใช้ · ไม่โดนหรือผีต้านอยู่",1400);}
  const routeStatus=game.hospital&&!ghost?hospitalRouteStatus(game):[];
  const dormExits=game.dorm&&!ghost?["front","rear","fire"].filter(id=>exitProgress(game,id).open):[];
  const justOpened=dormExits.find(id=>!(events.dormExits||[]).includes(id));
  if(justOpened)notice(exitRouteInfo(game,justOpened).name+" · เปิดแล้ว มาหนีได้",2900);
  if(game.hospital&&!ghost){
    const routeNotice=hospitalRouteNotice(events.routeStatus,routeStatus);
    if(routeNotice)notice(routeNotice,3800);
  }
  const transit=self.transit?.kind;
  if(transit&&!events.transit){clearControls();if(game.hospital&&transit==="lift"){stopHospitalSounds();hospitalSound("liftStart",{gain:.48,at:[0,0,-1.5]});}else sound(transit==="vent"?"doorOpen":transit==="lift"?"bell":"doorOpen");}
  if(events.transit&&!transit){if(game.hospital&&events.transit==="lift")hospitalSound("liftArrive",{gain:.48,at:[0,0,-1.5]});else{view.pitch=0;view.yaw=events.arrivalYaw;sound("doorOpen");}}
  const questWorldPrefix=ghost&&game.osman?.inside&&g.type==="osman"?"โลกจริง · ":"";
  const completions=ghost?questCompletionNotices(game).filter(q=>q.seq>(events.completionSeq||0)):[];
  if(completions.length){
    events.completionSeq=Math.max(...completions.map(q=>q.seq));
    notice(questWorldPrefix+"ทำภารกิจสำเร็จ · "+(completions.length>1?completions.length+" จุด · "+[...new Set(completions.map(q=>questCompletionFloor(q.floor)))].join(" / "):questCompletionFloor(completions[0].floor))+" · ดูจุดที่ทำเสร็จ",3000);
  }
  const failure=ghost&&!deadHunter()?questFailures(game).at(-1):null;
  if(failure&&failure.seq>(events.failureSeq||0)){
    events.failureSeq=failure.seq;
    if(!failure.quiet)sound("questFail");
    // A Task Link shock already has one dedicated fixed-position alert.
    // Consume the original failure sequence without duplicating its notice.
    const shockPoint=(ownTaskLinkView()?.shockNotices||[]).some(q=>q.failureSeq!=null?q.failureSeq===failure.seq:q.floor===failure.floor&&Math.hypot(q.x-failure.x,q.z-failure.z)<.05);
    if(!shockPoint)notice(questWorldPrefix+"ผู้รอดชีวิตทำเควสพลาด · "+questCompletionFloor(failure.floor)+" · ดูหมุด ! บนแผนที่",3500);
  }
  const idleWarning=!ghost?inactivityPresentationWarning(game,me):null;
  if(idleWarning&&idleWarning.seq!==(events.idleWarnSeq||0)){
    events.idleWarnSeq=idleWarning.seq;
    notice(idleWarning.exposed?"ไม่ได้ช่วยงาน · เปิดเผยตำแหน่ง 3 วิ":"ช่วยทีมทำภารกิจหรือถ่วงผู้ล่าภายใน "+idleWarning.remaining+" วิ",3500);
  }
  const idleMark=ghost?inactivityPresentationMarks(game,ownHunter()).at(-1):null;
  if(idleMark&&idleMark.seq>(events.idleMarkSeq||0)){events.idleMarkSeq=idleMark.seq;notice("พบผู้รอดชีวิตไม่ช่วยงาน · "+questCompletionFloor(idleMark.floor),3000);}
  events = { osmanRealm:realm,idleWarnSeq:events.idleWarnSeq,idleMarkSeq:events.idleMarkSeq,failureSeq:events.failureSeq,routeStatus,dormExits,chapter:game.hospital?.chapter,routes:game.hospital?.routes?.length,transit,arrivalYaw:self.transit?.yaw,caseCount:game.hospital?.log.length,completionSeq:events.completionSeq,otherStep:events.otherStep,otherAttack:partner?.attackSeq,otherDash:partner?.dashSeq,otherFlicker:partner?.flickerSeq, proofs: [...game.found], items: p?.items.slice() || [], installed: game.installed, sent, power: self.power, heard: g.heard?.ttl || 0, found, water, frozen, controlBlocked,hitWipe, hidden: p?.hidden, ejections: p?.ejections, scare, lastStep, storageMoves: game.storageMoves,
    dormCount:game.dorm?.done.length,dormSound:game.dorm?Math.max(events.dormSound??0,game.dorm.sound?.seq??0):undefined,unlocked:game.dorm?.done.includes("unlock"),incident:game.dorm?.incident?.time,
    stage: game.stage, fuses: taken, hits, rung: game.rung, mistakes: game.mistakes,
    notes: [...game.notes], stun: g.stun, clueCount:game.investigation?.records.length||0,archiveComplete:archiveEvidenceComplete(game),attackSeq:g.attackSeq||0,cloakStep:events.cloakStep,dashSeq:g.dashSeq||0,flickerSeq:g.flickerSeq||0,cloakSeq:g.cloakSeq||0,wardSeq:p?.wardSeq||0 };
}

const soundCards=[...$("soundDirections").children];
function ghostHearingHUD(game){
  const g=ownHunter()||game.ghost, enabled=hunting()&&!deadHunter()&&!game.result&&!finished&&!paused&&!playing()&&!document.hidden;
  const indicators=enabled?soundIndicators(g,view.yaw):[];
  $("soundDirections").hidden=!indicators.length;
  for(let i=0;i<soundCards.length;i++){
    const card=soundCards[i],cue=indicators[i];card.hidden=!cue;
    if(!cue)continue;
    const svg=card.querySelector("svg");
    svg.style.transform="rotate("+cue.angle+"rad)";
    svg.style.color=cue.kind==="questFail"?"#ff687b":cue.color;
    card.style.opacity=String(cue.opacity);
    // Direction and colour are the only visible information. Preserve an
    // accessible label without populating text boxes or leaking coordinates.
    card.setAttribute("aria-label",(cue.kind==="questFail"?cue.text+" · ":"")+cue.label+" · "+(cue.rangeRatio<.34?"ใกล้":cue.rangeRatio<.67?"ปานกลาง":"ไกล"));
  }
  if(!enabled&&hunting())lastHeardSeq=Math.max(lastHeardSeq,...heardDirections(g).map(c=>c.id));
  if(enabled)for(const cue of heardDirections(g).sort((a,b)=>a.id-b.id)){
    if(cue.id<=lastHeardSeq)continue;
    lastHeardSeq=cue.id;
    if(cue.kind!=="questFail")heardSound(cue.kind,cue.level,directionFor(cue.bearing,view.yaw).pan,cue.bpm);
  }
}
function noteProgress(){
  if(game.hospital){const p=hospitalCaseProgress(game.hospital);return p.done+"/"+p.total;}
  return noteCount(game)+"/"+notes.length;
}
function syncMalphasReleasePose(){
  // Check the newest authoritative snapshot, not delayed interpolation.
  // The host already has the true pose, so no local priority correction is needed.
  if(!hosting()&&active()&&!hunting()&&!spectating()&&!playing()&&!document.hidden){
    malphasReleasePresenter.sync(hosting()?game:latest||game,actor(),filmRound,performance.now(),{mode:view.perspective,yaw:view.yaw,pitch:view.pitch});
  }else malphasReleasePresenter.suspend();
}
function refreshHUD() {
  practiceUI.refresh();
  const game=localWorld();
  const life=syncHunterLife(ownHunter(),game?.partner);
  const showingExit=active()&&!hunting()&&!spectating()&&!downed()&&!monitoring()&&exitWorkView(game,actor());
  const wardTask=!photoDimension(actor())&&game.hospital&&!practiceUI.isOpen&&!showingExit&&!paused&&!finished&&!playing()&&!hunting()&&!spectating()&&!downed()?questView(game,actor()):null;
  questUI.update(wardTask);
  const overviewEnabled=!!(!photoDimension(actor())&&game.hospital&&!hunting()&&!spectating()&&!finished);
  const trackerNow=performance.now();
  if(overviewEnabled!==lastTrackerEnabled||trackerNow-lastTrackerAt>=160){
    lastTrackerEnabled=overviewEnabled;lastTrackerAt=trackerNow;
    questTracker.update(overviewEnabled?hospitalQuestOverview(game):[],overviewEnabled,overviewEnabled?actor():null);
  }
  const alertEnabled=!paused&&!playing()&&!finished&&!spectating();
  const alert=nearGhostSignal(game,actor(),nearWarningActive,alertEnabled);
  const instinct=alertEnabled&&!hunting()&&actor()?.instinctTime>0;
  const visible=alert.active||instinct;
  $("questDanger").hidden=!visible;
  $("nearGhost").hidden=!visible;
  $("nearGhost").textContent=alert.active?"ผีอยู่ใกล้ๆ !!":"สัญชาตญาณ · ผีอยู่ใกล้";
  if(visible&&!nearWarningActive)sound("nearGhost");
  nearWarningActive=visible;
  const rescue=hunting()||spectating()||finished?null:rescueDisplay(game,me);
  syncRescuePanel($("rescuePanel"),rescue);
  const g = hunting()?actor():game.partner?
    hunters(game).filter(q=>q.active&&!isCloaked(q)&&sight(actor(),q,game))
      .sort((a,b)=>Number(b.victim===String(me))-Number(a.victim===String(me))||distance(actor(),a)-distance(actor(),b))[0]||game.ghost:game.ghost;
  syncSpectator();
  syncAidPanel();syncShadowUI();syncOsmanUI();syncVelcrossUI();syncMalphasUI();syncMinorTacticsUI();syncKairosUI();refreshRomanAim();syncRomanBreak();
  if(!spectating())checkEvents();
  work.update(game,!photoDimension(actor())&&game.dorm&&!practiceUI.isOpen&&!spectating()&&!hunting()&&!downed()?actor():null);
  refreshTaskLinkUI(false,wardTask);
  const exposure=alertEnabled&&!hunting()&&!(Number(latestTaskLinkView?.shock)>0)?questExposureFor(game,me):null;
  showQuestExposure(document,exposure);
  syncPerspectiveButton();
  ghostHearingHUD(game);
  if (paused && (!spectating()||view.spectateSlot!=null)) updateJournal(localWorld(),spectating()?view.spectateSlot:me,view.yaw,false,spectating()?null:sendArchivePing,questTracker.selected);
  $("carrierStatus").textContent="";
  if(!hunting())$("cursedDollControls").hidden=$("perkAction").hidden=true;
  teamUI.refresh(game,me,!hunting()&&!spectating()&&!downed()&&!hiding()&&!monitoring()&&!paused&&!finished&&!playing(),performance.now(),getOsmanStatus());
  if (performance.now() > noticeUntil) $("notice").textContent = $("missionNotice").textContent = "";
  $("pages").textContent = noteProgress();
  $("timer").textContent = clock(Math.ceil(game.seconds));
  $("timer").style.color = game.seconds < 30 ? "#ff7966" : "";
  if(hunting()&&life.dead){liveMinimap.hide();
    // The eliminated hunter cannot scout, swing, use equipment or show
    // stale action cues during the respawn wait.
    for(const id of ["attack","skill","perkAction","ghostInteract","use","crouch"])$(id).hidden=true;
    $("objective").textContent=ghosts[g.type].name;
    $("goal").textContent="กำลังเกิดใหม่";
    $("place").textContent=$("prompt").textContent=$("threat").textContent="";
    $("injury").style.opacity=0;
    return;
  }
  if(spectating()){
    liveMinimap.hide();
    $("objective").textContent=(game.dorm||game.hospital)&&game.players[me]?.escaped?"คุณหนีออกมาได้แล้ว":"หมดชีวิตแล้ว";
    $("goal").textContent=(game.dorm||game.hospital)&&game.players[me]?.escaped?"รอเพื่อนหนีออกมา · กำลังรับชมเพื่อน":"กำลังรับชมเพื่อน";
    $("place").textContent=view.spectateSlot==null?"": "ดูเพื่อน · "+mapLevelName(game,game.players[view.spectateSlot].floor);
    $("watchTeam").textContent="รอด "+livingCount(game)+" คน"+(game.botMode==="free"&&Object.values(game.players).every(p=>p.eliminated||p.bot)?" · บอทเล่นอิสระ":"");
    $("prompt").textContent=$("threat").textContent="";
    $("injury").style.opacity=0;
    return;
  }
  const self=actor(),baseTask=game.dorm?trackedMission(game,self):mission(game,self);
  let task=baseTask;
  if(game.hospital&&!hunting()&&!photoDimension(self)){
    const selected=hospitalQuestOverview(game).find(q=>q.id===questTracker.selected&&(["open","working"].includes(q.status)||q.type==="exit"&&q.status==="done"));
    task=selected?{title:selected.type==="exit"&&selected.status==="done"?"หนีทาง"+exitRouteInfo(game,selected.route)?.name:selected.title,hint:hospitalLevelName(selected.floor)+" · "+hospitalStationLabel(selected),id:selected.id,target:selected}:
      {...baseTask,id:hospitalTaskId(game,baseTask.target)};
  }
  if(photoDimension(self)&&!hunting())task={title:"โลกภาพถ่าย",hint:"ปกป้องภาพตัวเอง หรือเดินกลับลำแสง",target:null};
  view.questMarkerTask=task;
  const live = watching(self);
  liveMinimap.update(game,self,task,aimForControls().yaw,!live&&!paused&&!playing()&&!finished&&!self?.work&&!self?.transit&&!questUI.open&&!teamUI.open,performance.now(),me);
  if ($("monitor").hidden === live) {clearControls();if(live)unlockMonitorPointer();}
  $("monitor").hidden = !live;
  $("hud").classList.toggle("monitoring", live);
  if (live) {
    const recording=archiveWatching(self)?archiveFrame(game,self.archiveTime):null;
    const archive=!!recording;
    syncArchiveShare(game,archive);
    $("archiveFeed").hidden=!archiveAvailable(game);$("archiveFeed").textContent=archive?"กลับสด":"ย้อนหลัง";
    $("archiveFeed").setAttribute("aria-pressed",String(archive));
    $("prevFeed").hidden=$("nextFeed").hidden=archive;
    $("archivePause").hidden=$("archiveRestart").hidden=$("archiveCaption").hidden=!archive;
    $("feedMode").textContent=archive?"ARCHIVE":"LIVE";
    const feedList=game.hospital?hospitalFeedsFor(game.hospital):game.dorm?dormFeedsFor(game.dorm):feeds,feed=feedList[self.camera];
    if(recording){
      $("feedName").textContent="ภาพย้อนหลัง · 03:33";
      $("feedCount").textContent=(recording.index+1)+"/3 · "+Math.ceil(Math.max(0,ARCHIVE_DURATION-recording.time))+" วิ";
      $("archivePause").textContent=self.archivePaused?"เล่น":"หยุด";$("archivePause").disabled=recording.ended;
      $("archiveCaption").textContent=recording.ended?"จบภาพย้อนหลัง · ดูใหม่ได้":recording.pressed?"ช่วง "+(recording.index+1)+" · แม่บ้านกดกริ่งห้อง "+recording.room:"ช่วง "+(recording.index+1)+" · แม่บ้านกำลังปลุกเด็กในหอ";
      if(recording.pressed&&archiveCue!==recording.index){sound("bell");archiveCue=recording.index;}
      if(!recording.pressed&&archiveCue===recording.index)archiveCue=-1;
    }else if(feed){
      archiveCue=-1;$("feedName").textContent=mapLevelName(game,feed.floor)+" · "+feed.name;
      $("feedCount").textContent="CAM 0"+(self.camera+1)+" / "+feedList.length;
    }else{
      $("feedName").textContent="กำลังกลับกล้องสด";$("feedCount").textContent="";
    }
    $("feedWarning").textContent=hunters(game).some(q=>swinging(q)&&q.victim===String(me))?"ผีกำลังจับคุณ!":game.hospital?"ห้อง CCTV · เหลือ "+Math.ceil(self.monitorTime)+" วิ":game.dorm?"ตัวคุณยังอยู่ห้อง CCTV ชั้น 1":"ตัวคุณยังอยู่ที่ห้อง 210";
    return;
  }
  archiveCue=-1;
  $("place").textContent = stairLabel(self) || mapLevelName(game,self.floor) + " · " + locationLabel(self,game);
  syncLiftPicker();
  $("hud").classList.toggle("transit",!!self.transit);
  if(self.transit){
    const ride=self.transit;
    const elapsed=ride.duration-ride.remaining;
    const phase=ride.kind==="lift"?(elapsed<ride.departure?"กำลังปิดประตู":elapsed<ride.arrive?"กำลังเดินทาง":"กำลังเปิดประตู"):"";
    $("prompt").textContent=({stairs:"บันได",ramp:"ทางลาด",lift:"ลิฟต์",vent:"มุดท่อ"})[ride.kind]+" → "+ride.name+(phase?" · "+phase:"");
    $("threat").textContent="";
    return;
  }
  const isDown=downed();
  if(isDown&&!$("hud").classList.contains("downed"))clearControls();
  $("hud").classList.toggle("downed",isDown);
  const posture=$("crouch"),stance=view.crouch?"ยืน":"ย่อง";
  posture.hidden=isDown||hiding()||monitoring()||spectating()||shadowActive(self);
  posture.disabled=postureBlocked();
  posture.setAttribute("aria-pressed",String(view.crouch));
  posture.setAttribute("aria-label",stance+" · X");
  if($("postureCaption").textContent!==stance)$("postureCaption").textContent=stance;
  setActionIcon(posture,view.crouch?"hunt-stand":"hunt-crouch");
  $("hud").classList.toggle("immobile", !!immobilised());
  syncCursedDollButtons(self);
  const skillButton=$("skill");
  skillButton.hidden=!!self.hidden||!!self.hospitalHide||!!skillOf(self).passive||!!skillOf(self).custom&&!["velcross","malphas"].includes(self.type)||shadowActive(self);
  const blocked=hunting()?(g.type==="osman"&&!getOsmanStatus()?.readyCamera&&!getOsmanStatus()?.returnReady)||hunterSkillBlocked(g)||(immobilised()&&!canBreakLight(g)):
    !!self.firstAidPose||self.job==="medic"&&(!validAidActor(self)||!!self.exitPose)||
    self.job==="psychologist"&&!therapyReady(game,self)||self.job==="journalist"&&!photoReady(self)||
    self.job==="magician"&&!magicianReady(game,self)||
    self.job==="kairos"&&!kairosCanPress(game,self)||self.job==="raven"&&!ravenCanPress(game,self)||
    self.job==="guard"&&!guardDashReady(game,{...self,yaw:nextControlAim().yaw});
  const engineer=self.job==="engineer",linked=engineer&&taskLinkUI.active;
  const taskLinkCooldown=engineer?Number(latestTaskLinkView?.cooldown)||0:0;
  const timeStatus=self.job==="kairos"?kairosView(game,self)?.own:null;
  const ravenStatus=self.job==="raven"?ravenView(game,self)?.own:null;
  const skillActor=self.job==="raven"?{...self,ravenCharges:ravenStatus?.charges??2,ravenGap:ravenStatus?.gap,ravenRecovery:ravenStatus?.recovery,ravenActive:ravenStatus?.active}:self.job==="kairos"?{...self,kairosRemaining:timeStatus?.remaining||0,kairosCooldown:timeStatus?.cooldown||0}:engineer?{...self,power:0,recharge:taskLinkCooldown,taskLinkActive:!!linked}:self.job==="roman"?{...self,romanAiming:romanAim}:self.type==="osman"?{...self,osmanWorldRemaining:getOsmanStatus()?.remaining||0}:self;
  const info=syncSkillButton(skillButton,skillActor,engineer?(!!taskLinkAction||(!linked&&!taskLinkUI.selectable)):self.job==="roman"?!romanReady(game,self)&&!romanAim:blocked||!!self.vault||!!self.breakWall);
  syncSkillCaption(skillButton,info);

  const recoveryVisible=g.rescueRecovery&&g.delay&&(hunting()||distance(self,g)<=7&&sight(self,g,game));
  const armRepair=g.type==="doll"&&!g.stun&&g.attack?.outcome&&g.attack.outcome!=="interrupted";
  const status = !hunting()&&self.guardDaze>0?"มึนจากการชน · "+(Math.ceil((self.guardDaze-1e-9)*10)/10).toFixed(1)+" วิ":hunting()&&g.traceChannel?"กำลังวาร์ป · "+Math.ceil(g.traceChannel.remaining*10)/10+" วิ":hunting()&&view.traceAim?"เล็งจุดภารกิจเพื่อวาร์ป":waitingToHunt(g)?"เริ่มล่าใน "+Math.ceil(g.wakeRemaining)+" วินาที":hunting()&&recoveringAttack(g)?(hitRecovery(g)?"เช็ดเลือด "+(Math.ceil((g.attack.remaining-1e-9)*10)/10).toFixed(1):(armRepair?"เก็บแขนมาต่อ ":g.attack.outcome==="miss"?"ตีพลาด · ตั้งหลัก ":"ตั้งหลัก ")+Math.ceil(g.attack.remaining))+" วิ": g.delay && (!g.rescueRecovery||recoveryVisible) ? (g.rescueRecovery?(hunting()?"ตั้งหลัก ":"ผีตั้งหลัก "):"เริ่มล่าใน ") + Math.ceil(g.delay) + (g.rescueRecovery?" วิ":" วินาที")
    : g.stun ? (hunting()?"ถูกสตัน ":"ผีถูกสตัน ") + Math.ceil(g.stun) + " วิ"
    : hunting()&&listening(g)?"เงี่ยหูฟัง "+Math.ceil(g.listenTime)+" วิ · กดซ้ำยกเลิก"
    : hunting()&&g.stunRest>0?"ต้านสตั้นอีก "+Math.ceil(g.stunRest)+" วิ"
    : hunting()&&shadowActive(g)?(g.shadowRush?.entry?"กำลังพุ่งเข้ากำแพง":"ร่างเงา"+(g.shadowRush?" · กำลังพุ่ง":""))
    : hunting()&&g.type==="shadow"&&g.shadowReason==="no-near-wall"&&g.recharge>(g.perk==="restless"?15:18)?"ไม่พบกำแพงที่เข้าถึงได้ใน 1.5 ม.":hunting()&&shadowReforming(g)?"กำลังคืนร่าง"
    : hunting()&&isCloaked(g)?"ล่องหน "+Math.ceil(g.power)+" วิ"
    : hunting()&&g.malphasCharge?"กำลังชาร์จฟาด · "+g.malphasCharge.elapsed.toFixed(2)+" วิ":!hunting()&&self.malphasSlow>0?"ถูกตราวิญญาณ · เคลื่อนที่ช้าลง":hunting()&&g.velcrossDash?"พุ่งรอยแยก · กดโจมตีเอง":hunting()&&g.velcrossRecovery?"พลาด · ตั้งหลัก "+g.velcrossRecovery.toFixed(1)+" วิ"
    : hunting()&&g.dash?.phase==="travel"?"พุ่ง · ต้านสตั้น"
    : g.dash?.phase==="impact"?"เสียจังหวะ"
    : (g.frozen||g.beamCharge>0) ? beamStatus(hunterWorld(game,g),self,hunting())
    : g.beamRest && hunting() ? "ต้านแสง "+Math.ceil(g.beamRest)+" วิ"
    : warningDoorNear(game,self) ? "ผีกำลังทุบประตู "+warningDoorNear(game,self).number
    : hunting()&&g.hopeExtinguished?"ความหวังดับสูญ · โจมตีเสีย 2 หัวใจ"
    : !hunting()&&self.therapyRemaining>0?"บำบัด · "+(Math.ceil(self.therapyRemaining*10)/10).toFixed(1)+" วิ":"";
  if (hunting()) {
    syncHunterPerk($("perkAction"),g,traceGesture.active);
    const aim=nextControlAim(),interaction=hunterInteraction(g,aim);
    syncInteractionButton($("ghostInteract"),interaction);
    $("use").hidden = true;
    const button=$("attack");
    button.hidden=false;
    button.disabled=!attackIntentReady(g)||view.traceAim||!!g.traceChannel;
    button.dataset.state=g.attack?.phase||(button.disabled?"blocked":"ready");
    const targetHit=!button.disabled&&!g.velcrossDash&&!!attackPreviewTarget(localWorld(),aim.yaw+Math.PI);
    button.dataset.hit=String(targetHit);
    const reach=attackRules(g).reach;
    button.setAttribute("aria-label","โจมตี · ระยะ "+reach+" ม. · "+(targetHit?"อยู่ในระยะ":g.attack?.phase==="windup"?"กำลังง้าง":"เล็งเป้าหมาย"));
    button.querySelector(".attackRange").textContent=reach+" ม."+(targetHit?" ✓":"");
    button.querySelector("span").textContent=g.attack?.phase==="recovery"?g.attack.remaining.toFixed(1):g.attack?.phase==="windup"?"ง้าง":g.attack?.phase==="strike"?"ตี":"โจมตี";
    $("objective").textContent = ghosts[g.type].name + " · จับ " + g.catches;
    $("goal").textContent="เหลือ "+livingCount(game)+" คน · "+(!g.active?"รอเริ่มล่า":game.hospital&&g.type==="blackout"?g.warpWait>0?"วาร์ป "+Math.ceil(g.warpWait)+" วิ":"M เลือกห้องวาร์ป":"ตามเสียง")+(game.partner?" · ผู้ล่า 2":"")+(hasMinor(g,"windowSeal")?(g.windowSealCooldown>0?" · ปิดช่อง "+Math.ceil(g.windowSealCooldown)+" วิ":" · ปิดช่องพร้อม"):"") ;
    $("prompt").textContent = g.vault?"กำลังปีนข้าม":g.breakWall?"กำลังทำลาย":status || (interaction?.text||stairHint(game,g));
    $("threat").textContent = swinging(g)?"กำลังโจมตี!":"";
    return;
  }
  $("attack").hidden=$("ghostInteract").hidden=true;
  const p = game.players[me], action = actionAt(game, p);
  $("rescueCall").hidden=!(p.downed&&game.selfRevive);
  if(p.vault){$("prompt").textContent="กำลังปีนข้าม";$("threat").textContent="";syncUseButton($("use"),"busy","กำลังข้าม",false);return;}
  if(p.downed){
    view.light=false;
    $("objective").textContent=task.title;
    $("goal").textContent=task.hint;
    $("prompt").textContent=$("threat").textContent="";
    $("injury").style.opacity=.25;
    $("use").hidden=false;
    if(game.selfRevive){
      syncSelfReviveButton($("use"),p,game);
      syncRescueCallButton($("rescueCall"),rescueCallRemaining(game,me),"T");
    }else syncRescueCallButton($("use"),rescueCallRemaining(game,me));
    return;
  }
  const short=game.dorm||game.hospital?task:compactMission(game,p,task);
  $("objective").textContent = short.title;
  $("goal").textContent = short.hint+(game.rescuePilot&&downCount(p)>=RESCUE_RULES.maxDowns?" · ล้มอีกครั้งหมดชีวิต":"");
  if(p.adrenalinePending){
    $("objective").textContent="อะดรีนาลีน · จะล้มใน "+Math.ceil(p.adrenalineTime*10)/10+" วิ";
    $("goal").textContent="ความเร็ว +50% · หาที่ปลอดภัยก่อนล้ม";
  }else if(p.teamspiritTime>0){
    $("goal").textContent+=" · แรงใจเพื่อน +15% "+Math.ceil(p.teamspiritTime)+" วิ";
  }
  const wanted=game.hospital?"fuse":({search:"fuse",case:"key",radio:"tape",evidence:"log",fax:"log"})[game.stage];
  const carriers=Object.values(game.players).filter(q=>!q.eliminated&&q!==p&&q.items?.some(i=>i.type===wanted||(["evidence","fax"].includes(game.stage)&&i.type==="film")));
  $("carrierStatus").textContent=carriers.length?carriers.slice(0,1).map(q=>q.name+": "+q.items.filter(i=>i.type===wanted||(["evidence","fax"].includes(game.stage)&&i.type==="film")).map(i=>itemTypes[i.type].name).join("/")).join("")+(carriers.length>1?" +"+(carriers.length-1):""):"";
  if(game.dorm){
    $("carrierStatus").textContent=chapter(game)+" · ไฟ "+game.installed+"/6 · ฟิวส์ "+game.dorm.spares;
    const exit=["front","rear","fire"].find(id=>exitProgress(game,id).open);
    if(exit)$("carrierStatus").textContent=exitRouteInfo(game,exit).name+" · เปิดแล้ว · หนีได้";
  }
  if(game.hospital){
    const route=hospitalActiveExit(game);
    if(route)$("carrierStatus").textContent=route.title+" · "+(route.phase==="ready"?"เปิดแล้ว · หนีได้":route.elapsedSeconds+" / "+EXIT_SECONDS+" วิ");
    else if(hospitalCaseComplete(game.hospital))$("carrierStatus").textContent=hospitalEscapePlans(game.hospital).length+" ทางหนี · ดูสมุด M";
  }
  $("hud").classList.toggle("hiding", !!p.hidden||!!p.hospitalHide);
  $("slats").hidden = !p.hidden || !!p.hospitalHide;
  $("slats").classList.toggle("underBed",!game.hospital&&p.hidden>=1000);
  $("belt").hidden = $("torch").hidden = !!p.hidden||!!p.hospitalHide;
  if(p.hospitalHide&&p.hospitalHide.phase!=="hidden"){
    const enter=p.hospitalHide.phase==="enter";
    $("threat").textContent=enter?"กำลังซ่อนตัว · ยังหลบการโจมตีไม่ได้":"กำลังออกจากที่ซ่อน";
    $("prompt").textContent=enter?"รอซ่อนตัวให้เสร็จ":"รอออกจากที่ซ่อน";
    syncUseButton($("use"),"busy","รอสักครู่",false);
    return;
  }
  if (p.hidden) {
    const remaining = p.quiet - p.hideTime;
    const scare = closetThreat(p);
    $("injury").style.opacity = scare * 0.72;
    const clue = !events.lastStep ? "ซ่อนอยู่" : g.search?.phase === "search" ? "ผีกำลังค้นหา" :
      g.search?.phase === "leave" && !g.stun ? "ผีกำลังเดินออกไป" : "ผีอยู่ใกล้ตู้";
    $("threat").textContent = p.hidden>=1000?(scare?"รีบออกจากใต้เตียง!":"ซ่อนใต้เตียง · อีก "+Math.ceil(remaining)+" วิ"):scare ? "ผีตู้มาแล้ว!  " + Math.ceil(remaining + HIDE.grace) + " วิ" :
      clue + " · อีก " + Math.ceil(remaining) + " วิผีตู้จะมา";
    if(game.hospital)$("threat").textContent="ซ่อนอยู่ · เหลือ "+Math.max(0,Math.ceil(remaining+HIDE.grace))+" วิ";
    $("prompt").textContent = (game.hospital||game.dorm)?(touch?"แตะเพื่อออกจากที่ซ่อน":"[ E ]  ออกจากที่ซ่อน"):touch ? "แตะ “ออก” เพื่อออกจากตู้" : "[ E ]  ออกจากตู้";
    syncUseButton($("use"),"leave","ออก",true);
    return;
  }
  const torch=$("torch"),hasLight=carrying(p,"light"), charged=usableLight(p);
  if(view.light&&!hasLight)view.light=false;
  if(view.light&&hasLight&&!charged&&torch.dataset.state==="on"){
    notice("แบตหมด · แสงฉุกเฉิน 3 ม. ไม่หยุดผู้ล่า",1800);
  }
  const enabled=syncTorchButton(torch,p,view.light);
  if(p.guardDaze)torch.disabled=true;
  belt.show(p,enabled,action);
  syncLoadout($("survivorPerk"),$("passiveJob"),p);
  const danger = g.active && !isCloaked(g) && !p.shield && sight(g, p, game) && (game.partner?!g.stun&&!g.delay:!status);
  $("injury").style.opacity = danger ? clamp((4 - distance(g, p)) * 0.23, 0, 0.64) : 0;
  $("threat").textContent = hunters(game).some(q=>swinging(q)&&q.victim===String(me)) ? "หลบการโจมตี!" :
    p.shield ? "คุ้มครอง " + Math.ceil(p.shield) + " วินาที" : status ||
    (revealed(game,p,g) ? "ผี " + mapLevelName(game,g.floor) + " · " + Math.ceil(echoDistance(g,p)) + " ม." :
    danger && distance(g,p)<6 && g.type==="warden"&&g.dash?.phase==="windup"?"ระวัง! ผีกำลังพุ่ง":
    "");
  const label = touch ? "" : "[ E ]  ";
  if(action?.kind==="rescue"&&p.rescuing===action.slot){
    if(rescue?.mode==="help"){
      syncUseButton($("use"),"rescue","กำลังช่วย",false);
      $("prompt").textContent="";
      return;
    }
    action.text="รอช่วยเพื่อน";
  }
  if(treating(p.firstAidPose)){
    const timing=!!p.firstAidPose.challenge;
    syncUseButton($("use"),timing?"timing":"busy",timing?"จับจังหวะ":"รอจังหวะ",timing);
    $("prompt").textContent="";
    return;
  }
  if(showingExit){
    const percent=showingExit.percent+"%";
    syncUseButton($("use"),"opening",percent,true,showingExit.name+" · "+percent+" · แตะหรือเดินออกเพื่อหยุด");
    $("prompt").textContent="";
    return;
  }
  // Status belongs to the authoritative station, not a selected inventory
  // item: a teammate-owned station must show its worker and saved progress.
  if(romanAim&&p.job==="roman"){syncUseButton($("use"),"romanBuild","วางกำแพง",!!romanPreview);$("prompt").textContent="";return;}
  if(action?.kind==="vault"||action?.kind==="pallet"){syncUseButton($("use"),"vault",action.verb,true);$("prompt").textContent=label+action.text;return;}
  const wardWhileShocked=belt.usingWard(game,p,action);
  if(!wardWhileShocked&&taskLinkShockBlocks(game,p,action)){
    syncUseButton($("use"),"busy","ยังช็อต",false);
    $("prompt").textContent="ทำภารกิจอีกครั้งใน "+Math.ceil(Number(latestTaskLinkView?.shock)||0)+" วิ";
    return;
  }
  const routeId=game.hospital?action?.route:action?.idTask;
  if(action&&routeId!=null&&exitRouteInfo(game,routeId)){
    const state=exitProgress(game,routeId);
    if(state.open||state.owner!=null||state.elapsed>0){
      const status=exitStateText(game,routeId);
      syncUseButton($("use"),state.open?"escape":state.owner!=null?"busy":"repair",
        state.open?"หนี":state.owner!=null?"ไม่ว่าง":"ทำต่อ",state.owner==null,status);
      $("prompt").textContent=state.open?label+status:"";
      return;
    }
  }
  const wardReady = belt.usingWard(game, p, action);
  if(p.repair&&action?.kind==="panel"){
    syncUseButton($("use"),"panel","ติดตั้ง",true);
    $("prompt").textContent="ติดตั้งฟิวส์ · "+Math.ceil(p.repair.remaining*10)/10+" วิ";
    return;
  }
  if(action?.kind==="liftCall"&&action.verb==="เข้า"){
    syncUseButton($("use"),"liftCall","เดินเข้า",false);
    $("prompt").textContent=action.text;return;
  }
  const ready=!p.guardDash&&!p.guardDaze&&(wardReady||!p.adrenalinePending&&action&&action.kind!=="locked");
  syncUseButton($("use"),wardReady?"useWard":action?.kind,actionButtonLabel(game,action,wardReady),!!ready);
  if (wardReady) {
    $("prompt").textContent = label + "ใช้ยันต์";
    return;
  }
  $("prompt").textContent = action ? (action.kind === "locked" ? "" : label) + action.text
    : stairHint(game,p);
}

// Guests interpolate the latest positions, but the camera always responds locally.
function follow(dt) {
  if (!latest) return;
  if (hunters(game).some(q=>q.slot!=null&&!hunters(latest).some(r=>r.slot===q.slot))) notice("ผู้เล่นผีออกแล้ว บอทรับช่วงต่อ");
  const k = 1 - Math.exp(-22 * dt);
  const smooth=(a,b)=>smoothRoundActor(a,b,k,latest);
  const players = {};
  for (const [i, p] of Object.entries(latest.players)) players[i] = smooth(game.players[i], p);
  const magicianDecoys=latest.magicianDecoys?.map(d=>smooth(game.magicianDecoys?.find(p=>p.owner===d.owner),d));
  game = { ...latest, ...(magicianDecoys?{magicianDecoys}:{}), players, ghost: smooth(game.ghost, latest.ghost), ...(latest.partner?{partner:smooth(game.partner,latest.partner)}:{}) };
}
function localImpactFrame(now){
  if(!view.impact)return null;
  const frame=impactFrame(game,view.impact.cue,(now-view.impact.at)/1000);
  if(!frame){view.impact=null;$("hud").classList.remove("localImpact");$("impactShade").hidden=true;}
  return frame;
}
function update(now, dt) {
  if (finished || (paused && !lobby)) return;
  syncTraceHold();
  if(game.result){stopExitOpeningSounds();if(localImpactFrame(now))return;}
  const priorRespawn=ownHunter()?.respawnSeq??0,priorDead=deadHunter();
  if (priorDead) {clearControls();}
  else if(hunting()&&actor()?.osmanPhoto&&view.perspective===1){
    const turn=actor().yaw-Math.PI-view.yaw;
    const k=1-Math.exp(-dt*12);
    view.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*k;
    view.pitch+=(actor().pitch-view.pitch)*k;
  }
  else if (!independentCamera(view.perspective)&&!hitRecovery(actor())&&((immobilised()&&!waitingToHunt(actor()))||(hunting()&&(swinging(actor())||dashing(actor()))))) {
    view.yaw = actor().yaw - Math.PI;
    view.pitch = actor().pitch;
  } else if (!monitoring()) {
    view.yaw += (held("ArrowLeft") - held("ArrowRight")) * dt * 2.1;
    view.pitch = clamp(view.pitch + (held("ArrowUp") - held("ArrowDown")) * dt * 1.5, spectating()||!view.traceAim&&view.perspective===FREE_ORBIT?-1:-1.24, (spectating()||!view.traceAim&&view.perspective===FREE_ORBIT) ? .55 : 1.24);
  }
  if (hiding()) {
    const shelter=game.players[me]?.hospitalHide;
    if(shelter){view.yaw=shelter.yaw;view.pitch=0;view.light=false;}else {
    const center=actor().hideYaw??Math.PI;
    view.yaw = clamp(view.yaw, center - 0.8, center + 0.8);
    view.pitch = clamp(view.pitch, -0.35, 0.35);
    }
  }
  const axes=motionAxes();
  view.explicitAim=explicitControlAim();
  const motion=hunting()&&swinging(actor())&&!view.explicitAim?lockedMovementControls(view,actor(),axes):movementControls(view,actor(),axes,aimingWhileMoving(axes),view.explicitAim);
  const aim={yaw:motion.yaw,pitch:motion.pitch};
  if(hunting()&&actor()?.type==="shadow")view.shadowAimYaw=aim.yaw+Math.PI;
  const crouch=view.crouch&&!shadowActive(actor());
  const taskLinkBusy=taskLinkGuard.busy;
  const input = {
    ...aim,
    ...(hunting()&&!view.traceAim&&view.perspective!==1?{viewMode:view.perspective,viewYaw:view.yaw,viewPitch:view.pitch}:{}),
    ...(!hunting()&&hunters(game).some(h=>h.type==="malphas")?{viewMode:view.perspective,viewYaw:Math.round(view.yaw*1000)/1000,viewPitch:Math.round(view.pitch*1000)/1000}:{}),
    light: view.light, lightLife: view.lightLife,
    use, ward, skill, drop, channel, attack, perk,
    ...(riftAction?{riftAction}:{}),
    ...(malphasActions.length?{malphasActions:[...malphasActions]}:{}),
    ...(shadowActive(actor())&&(shadowDashHeld||held("KeyF"))&&use!=="shadow:cancel"?{shadowHold:true}:{}),
    ...(dollAction?{dollAction}:{}),
    ...(taskLinkAction?{taskLink:taskLinkAction}:{}),
    ...(taskLinkBusy?{taskLinkBusy:true}:{}),
    ...(photoPressed()?{photoHold:true}:{}),
    ...(osmanProtectHeld()?{photoProtect:true}:{}),
    ...(workInput?{work:workInput}:{}),
    ...(traceCommands.length?{trace:traceCommands.slice(0,TRACE_COMMAND_LIMIT)}:{}),
    forward:motion.forward,right:motion.right,
    crouch,
  };
  if(hunting()&&hitRecovery(actor()))Object.assign(input,{forward:0,right:0,use:false,ward:false,skill:false,attack:false,perk:false,channel:false,drop:false});
  if(actor()?.vault)Object.assign(input,{forward:0,right:0,use:false,ward:false,skill:false,attack:false,perk:false,channel:false,drop:false});
  if(view.traceAim||actor()?.traceChannel)Object.assign(input,{use:false,ward:false,skill:false,attack:false,perk:false,channel:false,drop:false});
  if(actor()?.traceChannel)Object.assign(input,{forward:0,right:0});
  if(priorDead)Object.assign(input,{forward:0,right:0,crouch:false,light:false,use:false,ward:false,skill:false,drop:false,channel:false,attack:false,perk:false});
  if(questUI.open)Object.assign(input,{forward:0,right:0,ward:false,skill:false,drop:false,channel:false,attack:false,perk:false});
  if(practiceUI.isOpen){Object.assign(input,{forward:0,right:0,use:false,ward:false,skill:false,drop:false,channel:false,attack:false,perk:false,photoHold:false});delete input.work;delete input.trace;}
  if(spectating()||downed())Object.assign(input,{...(spectating()?{forward:0,right:0}:{}),crouch:false,light:false,use:!spectating()&&downed()&&game.selfRevive&&input.use==="self:toggle"?"self:toggle":false,ward:false,skill:false,drop:false,channel:false,attack:false,perk:false});
  if(view.traceAim||actor()?.traceChannel||priorDead||questUI.open||practiceUI.isOpen||spectating()||downed()){delete input.dollAction;delete input.shadowHold;}
  if(practiceUI.isOpen||spectating()||downed()||priorDead||questUI.open||view.traceAim||actor()?.traceChannel||actor()?.vault||hitRecovery(actor()))delete input.riftAction;
  if(practiceUI.isOpen||spectating()||downed()||priorDead||questUI.open||view.traceAim||actor()?.traceChannel||actor()?.vault||hitRecovery(actor()))delete input.malphasActions;
  if(practiceUI.isOpen||spectating()||downed()||priorDead||questUI.open){delete input.photoProtect;delete input.taskLink;delete input.taskLinkBusy;}
  if (hosting()) {
    if((game.hospital||game.dorm)&&lobby)expireRemoteInputs(inputs,remoteInputAt,now);
    if(!game.players[0]?.eliminated){if(actor()?.type==="malphas"){const queue=mergeMalphasActions(inputs[0]?.malphasActions,input.malphasActions);if(queue.length)input.malphasActions=queue;}inputs[0]=input;}
    else delete inputs[0];
    if(dt>0){workInput=null;traceCommands=[];riftAction=null;malphasActions=[];}
    use = ward = skill = drop = channel = attack = perk = false;dollAction=null;
    advanceRound(game,inputs,dt,()=>lobby?.publishMalphasReleaseCues(game,filmRound,now));
    clearPhotoView();
    if (lobby && (now - lastSend >= lobby.frameInterval() || game.result)) {
      // Unlike interpolated frames, a result must never be dropped under backpressure.
      lobby.broadcast(snapshotBatch(game),game,filmRound,now);
      lastSend = now;
    }
  } else {
    if (!spectating() && (now - lastSend > 50 || !!input.shadowHold!==lastShadowHoldSent || !!input.taskLinkBusy!==lastTaskLinkBusy || input.taskLink&&now-lastTaskLinkSent>50 || workInput || traceCommands.length || dollAction || riftAction || malphasActions.length || use || ward || skill || drop || channel || attack || perk)) {
      const sent=lobby.send({ type: "input", input });
      lastShadowHoldSent=!!input.shadowHold;lastTaskLinkBusy=!!input.taskLinkBusy;if(sent&&input.taskLink)lastTaskLinkSent=now;
      workInput=null;if(sent)traceCommands=[];
      use = ward = skill = drop = channel = attack = perk = false;dollAction=null;riftAction=null;malphasActions=[];
      lastSend = now;
    }
    follow(dt);
  }
  const localHunter=ownHunter(),nowDead=deadHunter();
  if(localHunter&&(nowDead!==priorDead||(localHunter.respawnSeq??0)!==priorRespawn)){
    clearControls();
    if(!nowDead){
      view.yaw=(localHunter.yaw??Math.PI)-Math.PI;
      view.pitch=localHunter.pitch??0;
      view.crouch=false;
      view.effect=null;
    }
  }
  if (!hunting() && game.players[me] && view.lightLife !== lightEpoch(game.players[me])) {
    view.light = false;
    view.lightLife = lightEpoch(game.players[me]);
    syncTorchButton($("torch"),game.players[me],false);
  }
  const confirmed=!hunting()&&game.players[me]?.impactCue;
  if(confirmed&&confirmed.seq!==view.impactSeq){
    view.impactSeq=confirmed.seq;view.impact={cue:confirmed,at:now};
    $("hud").classList.add("localImpact");$("impactShade").hidden=false;
    clearControls();teamUI.close();questUI.close();sound("closet");
    if(confirmed.shock)notice("ช็อกสุดขีด · ล้มทันที");
    if(game.result)sound("caught");
  }
  if (game.result === "abandoned") return end();
  if (game.result) {
    if(localImpactFrame(now))return;
    teamUI.close();syncSpectator();
    stopExitOpeningSounds();
    if(game.practice||game.hospital)return end();
    enterFilm();
    if (game.result === "won") sound("doorOpen");
    return;
  }
  refreshHUD();
  // Leave queued lines intact during timed tasks; on compact screens even
  // two lines of narration would cover the dial or route instructions.
  readLines(dt,paused||spectating()||archiveWatching(actor())||!!actor()?.work||
    !!actor()?.exitPose||!aidPanel.hidden||teamUI.calloutOpen||photoHeld());
  if(spectating()){ambience(now,false,false,0);return;}
  const danger = hiding() ? closetThreat(game.players[me]) : !hunting()?Math.max(...hunters(game).map(q=>q.active&&!q.delay&&!q.stun&&!isCloaked(q)?clamp(1-distance(game.players[me],q)/7,0,1):0)):0;
  const audioWorld=localWorld();
  if(game.hospital)hospitalAudio(audioWorld,actor(),view.yaw,now,view.hospitalSounds,hospitalSound,{enabled:!paused});
  syncExitOpeningAudio(audioWorld,actor(),view.yaw,now,{enabled:!photoDimension(actor())&&!paused&&!finished&&!game.result&&!spectating()&&!playing()&&!monitoring(),ghost:hunting()});
  const moving = (actor().motion || 0) > 0.1;
  ambience(now, moving && !paused && !monitoring() && !hunting() && !(actor().job === "runner" && actor().power && !actor().running), actor().running, danger);
}
// The host samples the real received microphone tracks once for both AI
// hearing and cosmetic indicators, including the lobby. Each recipient gets
// only their permitted speaking slots; no precise new location packet.
function updateVoiceActivity(now) {
  if(!lobby)return;
  if(!lobby.host){
    if(now-voiceReceivedAt>650&&view.speakers.length){view.speakers=[];if(!game&&room)syncLobbySpeaking([]);}
    return;
  }
  const events=lobby.voice.speech();
  if(game&&!playing()&&!game.result&&!finished){
    for(const speech of events){
      const p=game.players[speech.slot];
      if(!p||p.eliminated)continue;
      recordListenActivity(game,p,"voice");
      for(const g of hunters(game))asHunter(game,g,()=>{
        const level=voiceGain(game,speech.slot,g.slot);
        if(level*speech.level>.006)emitNoise(game,p,"voice",{slot:String(speech.slot),level:Math.min(1,level*speech.level*5)});
      });
    }
  }
  const connected=lobby.connected(),slots=[0,...connected.map(p=>p.slot)];
  const samples=lobby.voice.activeSpeakers();
  view.speakers=voiceActivityFor(game,0,samples,slots);
  if(!game&&room)syncLobbySpeaking(view.speakers);
  if(now-lastVoiceSend>=180){
    for(const peer of connected){
      // Send one clear on a transition to silence. The receiver also
      // expires old indicators if a congested channel drops this update.
      if(!samples.length&&!peer.hadSpeakers)continue;
      const speakers=voiceActivityFor(game,peer.slot,samples,slots);
      if(!speakers.length&&!peer.hadSpeakers)continue;
      if(lobby.send({type:"voice-activity",round:game?filmRound:null,speakers},peer.slot))
        peer.hadSpeakers=speakers.length>0;
    }
    lastVoiceSend=now;
  }
}
function frame(now) {
  requestAnimationFrame(frame);clearPhotoView();
  syncScreen();
  const dt = clamp((now - lastFrame) / 1000, 0, 0.25);
  lastFrame = now;
  setWeatherDry(!!game?.dorm);
  // The legacy storm clock also runs in menus, paused rounds and cinematic shots.
  // Gameplay/film updates below may override the neutral walking/danger mix.
  if (!playing() && (!active() || paused)) ambience(now, false, false, 0);
  weather(weatherAt(now / 1000));
  updateAudioStatus();
  lobby?.voice.update(game);
  updateVoiceActivity(now);
  setSpeechDucking(lobby?.voice.musicSpeaking()||false);
  if(arena)return arenaFrame(now,dt);
  if (playing()) {
    if (game.result === "abandoned" || playFilm(now, dt, !hosting())) finishFilm();
  } else if (game) update(now, dt);
  else if(drills.active)drills.tick(dt);
  else if(wardDrills.active)wardDrills.tick(dt);
  else $("tc").textContent = "03:33:" + String(Math.floor(now / 1000) % 60).padStart(2, "0");
  const heart=game?.players?.[me];
  view.heartbeatPresentation=active()&&!document.hidden&&!game.result&&!hunting()&&!spectating()&&heart&&!heart.eliminated?setHeartbeat(heart.heartbeat,heart.heartbeatPhase,heart.heartbeatProximity):setHeartbeat(0,0);
  if(!active()||!hunting()||game.result||document.hidden||deadHunter())stopHeardHeartbeats();
  localHaunt(now,localFear(dt));
  const fps = playing() || active() ? 61 : lobby && !game ? 1 : 16;
  if (now - lastDraw < 1000 / fps) return;
  lastDraw = now;
  const questCamera=questUI.camera;
  const feedsForMap=game?.hospital?hospitalFeedsFor(game.hospital):feeds;
  const renderGame=questUI.open&&questCamera!=null&&feedsForMap[questCamera]&&game?.players[me]?
    {...game,players:{...game.players,[me]:{...game.players[me],camera:questCamera,monitorTime:1}}}:game;
  const profile=!!dormQA&&!!game?.dorm;
  if(profile)scene.profileStart();
  const cpuStart=profile?performance.now():0;
  const film=shot()||localImpactFrame(now);
  const photo=photoHeld()&&!film;
  if(actor()?.job==="journalist"&&actor()?.photoSeq>0&&actor()?.photoSeq!==view.photoSeq){view.photoSeq=actor().photoSeq;view.photoFlashAt=now;}
  const photoCard=$("photoAim");
  photoCard.hidden=!photo;
  $("hud").classList.toggle("photoCaptured",!!(actor()?.job==="journalist"&&now-(view.photoFlashAt??-Infinity)<150));
  if(photo){
    const held=Math.min(JOURNALIST.focus,actor()?.photoProgress||0);
    $("photoProgress").value=held;
    $("photoStatus").textContent=held>0?"กำลังจับภาพ "+held.toFixed(1)+" / 3.5 วิ":"เล็งผีค้างไว้ · ไม่เกิน 15 ม.";
  }
  syncMalphasReleasePose();
  // The correction is consumed exclusively by the normal visible model pose,
  // never HUD, audio, attack guides, player controls, or world simulation.
  const renderView=photo?{...view,perspective:1}:view;
  const modelPose=(id,h)=>malphasReleasePresenter.modelState(renderGame,actor(),filmRound,now,{mode:renderView.perspective,yaw:renderView.yaw,pitch:renderView.pitch},id,h);
  const rendered=scene.render(now,renderGame===game&&game&&osmanState(game)&&!game.result?localWorld():renderGame,me,{...renderView,malphasModelPose:!film&&!photo&&!hunting()&&!spectating()&&!questUI.open?modelPose:null},film);
  if(rendered)$("loading").hidden=true;
  if(profile){
    const at=performance.now(),stats=scene.profileEnd(),p=actor();
    const live=!!rendered&&!!active()&&!document.hidden&&!film&&!spectating();
    dormQA.record({...stats,at,cpuMs:at-cpuStart,key:filmRound??roundSerial,floor:p?.floor,
      quality:$("quality").value,role:hunting()?"hunter":"survivor",scene:p?.work?"work":monitoring()?"CCTV":hunters(game).some(g=>g.active)?"hunt-active":"walk",
      active:live,jsHeapBytes:performance.memory?.usedJSHeapSize??null});
  }else dormQA?.pause();
}
requestAnimationFrame(frame);

// sessionStorage survives a mobile tab discard/reload but does not let an
// invite link obtain another tab's private room identity.
const savedLobby=loadLobbySession(lobbyStore());
if(location.protocol!=="file:"&&savedLobby&&!inviteTarget){
  clearInvite();openLobby(savedLobby.host,savedLobby.code,savedLobby);
}else if(inviteTarget){
  forgetLobby();showFriends();
  // On a portrait invite, let the orientation interstitial receive the first
  // gesture before activating the name field or opening the soft keyboard.
  if($("entry").hidden)$("playerName").focus({preventScroll:true});
}else forgetLobby();
