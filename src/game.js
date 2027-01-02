import {recordMalphasReleaseCue,rememberMalphasViewer} from "./malphas-release-cue.js";
import {tickMalphasMinor,observeDeception,beforePriceMovement,afterPriceMovement,trackDevilPatience,resetDevilPatience} from "./malphas-minor-tactics.js";
import {reduceCursedDollCooldown} from "./cursed-doll.js";
import {reduceOsmanCooldown} from "./osman-world.js";
import {malphasBotIntent} from "./malphas-bot.js";
import {MALPHAS,malphasChargeReady,startMalphasCharge,advanceMalphasCharge,releaseMalphasCharge,cancelMalphasCharge,tickMalphasCooldown,placeMalphasBind,tickMalphasMarks,applyMalphasMarks,malphasMarksFor} from "./malphas.js";
import {takeMalphasAction,discardMalphasActions,validMalphasAction} from "./malphas-input.js";
import {ravenBotInput} from "./raven-bot.js";
import {recordNearMissWalk,nearMissTracking} from "./near-miss.js";
import {pressRaven,cancelRaven,tickRavenMovement,finishRavenSlice,ravenBoundary,ravenView} from "./raven.js";
import {takeRiftAction,discardRiftActions,riftActionMatches} from "./velcross-input.js";
import {botVelcrossPrep,botVelcrossDashIntent} from "./velcross-bot.js";
import {tickHunterMinor,trackHunterMinor,hunterMinorView,rewardMovementHit,movementSkillEnded} from "./hunter-minor-tactics.js";
import {velcrossDashing,velcrossRecovering,pressVelcross,tickVelcrossTimers,tickVelcrossDash,interruptVelcrossDash,clearVelcross,velcrossMarkers} from "./velcross-rift.js";
import {activateFlicker,tryBotFlicker} from "./flicker-perk.js";
import {tryNoxBotWarp} from "./nox-bot-warp.js";
import {windowSealBoundary,tickWindowSealCooldown} from "./window-seal.js";
import {applyMinorPerks} from "./minor-perks.js";
import {tickNoxAutoVeil,noxAutoObscured} from "./nox-auto-veil.js";
import {botRandomPerk} from "./bot-loadout.js";
import {safeStrikeFollowthrough,avoidVisibleDollSwap} from "./arena-tactics.js";
import {recordBot} from "./bot-input.js";
import {pressKairos,tickKairos,cancelKairos,resetKairos,kairosBotReady,kairosView} from "./kairos.js";
import {OSMAN,initOsmanWorld,osmanState,osmanBoundary,advanceOsmanWorld,withOsmanMap,withRealOsmanMap,returnOsmanActor,osmanReturnSkill,beginOsmanCapture,walkToOsmanCamera,cancelOsmanCapture,crossOsmanPortal,hitOsmanEcho,protectOsmanEcho,osmanPublicStatus,osmanCaptureReady,osmanRecovering,osmanBotGoal,osmanSurvivorGoal,echoEntries} from "./osman-world.js";
import {osmanCameras,cameraPlacementValid} from "./osman-cameras.js";
import {assignRoundSpawns} from "./round-spawn.js";
import {photoDimension,samePhotoDimension,dimensionPoint} from "./world-dimension.js";
import {nearGhostSignal,scoreEchoEffect} from "./echo.js";
import {initScore,scoreImpact,scoreCollapse,scoreEvent,tickScoreChase,scoreActiveSkill,scoreSkillEpisode} from "./score-system.js";
import {palletBoundary} from "./pallet.js";
import {hunterLens,rememberHunterView} from "./player-camera.js";
import {recentWalk} from "./bot-assist.js";
import {splitSurvivor} from "./shared-frame.js";
import {placeRomanWall,dropPallet,beginVault,tickVault,abortVaultForImpact,botVault,botRomanWall,botBreakVisiblePallet,botBreakObstructingRomanWall,botBreakObstructingPallet,nearestBreak,romanBreakRemaining,beginRomanBreak,tickRomanBreak,tickRomanWalls,settlePallets} from "./roman-wall.js";
import {initTaskLinks,clearTaskLinks,handleTaskLinkInput,tickTaskLinks,tickTaskLinkDetach,cancelTaskLinkDetach,removeTaskLinkActor,taskLinkView,taskLinkHumanEngineer,taskLinkBotEngineer,taskLinkBotHunter} from "./task-link.js";
import {shadowActive,shadowReforming,clearShadow,endShadow,useShadow,beginShadowRush,tickShadowRush,tickShadowReform,shadowGapTick,shadowWalk,shadowBotTarget,shadowBotIntent,shadowBotEnter,shadowBotTravelEnter,shadowBotTravelAllowed,shadowBotNeedsTravelRoute} from "./shadow-skill.js";
import {shadowStrike,selectPursuitTarget,swingBearing,botWantsVisibleGolden,counterStep,rememberSwing} from "./bot-pursuit.js";
import {inShadowZone} from "./shadow-zone.js";
import {initFirstAid,firstAidInput,tickFirstAid,interruptFirstAid,aidBotInput} from "./first-aid.js";
import {drawers as dormDrawers} from "./dorm-plan.js";
import {allRooms} from "./floor.js";
import {storageFor} from "./storage.js";
import {legacyMedkitStorage} from "./medkit-cache.js";
import { clearMagician,tickMagicianDecoys,magicianDecoyEntries,magicianSeenBody,magicianTeamDecoys,magicianBotReady,magicianInvisible } from "./magician.js";
import { tickTherapy,therapyBotReady } from "./psychologist.js";
import {advanceCursedSwap,cancelCursedSwap,botCursedDoll,tickCursedDolls,cursedDollAction,cursedDollsFor,cursedDollStatus,unlockCursedDollHit} from "./cursed-doll.js";
import { cancelPhotoAim,tickPhotoAim,journalistBotAim } from "./journalist.js";
import { practiceSandbox, practiceTimerPaused, practiceHumanPaused, practiceHunterPaused } from "./practice-authority.js";
import {recordTeamHitReveal,recordTeamDownReveal,tickTeamHitReveal,teamHitRevealFor} from "./team-hit-reveal.js";
import { tickHunterSkillLock } from "./hunter-skill-lock.js";
import { dormTaskClaims,markDormBotIntent } from "./dorm-task-focus.js";
import { initNovice, publicNoviceZones, noviceSlow, applyNoviceField, tickNoviceZones } from "./novice-field.js";
import { tickHeartbeat } from "./heartbeat.js";
import { tickBloodTrails,bloodMarksFor } from "./blood-trail.js";
import { hunters,asHunter,hunterAllyPoint } from "./hunters.js";
import { hunterHealth,hunterDead,damageHunter,tickHunterRespawn } from "./ghost-health.js";
import { initRoundOutcome, noteRoundDeparture, finishRound } from "./round-outcome.js";
import { initExitOpenings, cancelExitOpening, tickExitOpening, exitOpeningsFor, hasEscapes } from "./exit-opening.js";
import {tickInactivity,inactivityMarksFor,inactivityWarningFor} from "./inactivity.js";
import { tickQuestCompletions,questCompletionNotices,questFailures,questExposureFor } from "./quest-completion.js";
import {dormDrawersFor} from "./dorm-scope.js";
import {hunterLevel,readyToSwing,setBotLevels} from "./bot-level.js";
import {ARENA,resolveScope,dormScope,identity} from "./map-scope.js";
import { newDorm,available,escapeReady } from "./dorm-quests.js";
import { tickDorm, tickWork, floorNoise } from "./dorm-play.js";
import { dormHunt, dormSurvivor, dormNavigateInput } from "./dorm-ai.js";
import { tickQuestWork, cancelQuestWork, questView, questOverview } from "./quest-work.js";
import { B,hospitalPlan,hospitalLevelsFor,hospitalClear,walkHospital } from "./hospital-plan.js";
import { initHospital,tickHospitalLifts,tickTravel,hospitalWarp,sameLiftTrip,leaveHospitalHide,hospitalQuestOverview,hospitalLiftLanding,hospitalCaseComplete } from "./hospital.js";
import { hospitalBotInput,hospitalNavigateInput,hospitalHunt,hospitalWaypoint } from "./hospital-bot.js";
import { ageGhostInteraction, beginGhostInteraction, tickGhostInteraction, cancelGhostInteraction, wardrobeTarget } from "./ghost-interact.js";
import { recordFearWitness, witnessSequence } from "./fear.js";
import { LIGHT_RESIST_SECONDS, LIGHT_CHARGE_SECONDS, LIGHT_STOP_SECONDS, tickBeamStop, clearBeamCharge, beamQuotaAllows } from "./light-rules.js";
import { recordListenActivity, listening, tickListen, cancelListen, botWantsListen } from "./listen-perk.js";
import { tickTeamSanity, fearCueFor } from "./fear-awareness.js";
import { resolveHumanPerk, tickHumanPerk, batteryMultiplier, wardReachMultiplier, adrenalineImpact, clearAdrenaline, updateInstinct, publicHuman, revealedRoundPerks, HIT_ESCAPE } from "./survivor-perks.js";
import { resolvePerk, publicGhost, goldProtected, activatePerk, perkReady, tickPerks, triggerRevenge } from "./ghost-perks.js";
import { clearArchive } from "./archive.js";
import { RESCUE_RULES, rescueFraction, beginDown, finishDown, downCount, clearRescue, lightEpoch, potentialHelper, canEnterDown, canStartSelfRevive, toggleSelfRevive, publicInjuryStatus, recordRescueMovement, standing, tickRescue, cancelRescueShield, tickRescueShield } from "./rescue.js";
import { DOOR_RULES, blockingDoor, forceRoomDoor, roomDoorState, tickRoomDoor } from "./room-door.js";
import { tickHaunts, hauntFor, notifyDrawerHaunt, notifyNoteHaunt } from "./haunt-events.js";
import { createTeamState, tickTeam, teamFor, rescueCallRemaining } from "./team-play.js";
import { HUNT_START_SECONDS, waitingToHunt } from "./hunt-start.js";
import { respawnPoint, hunterSpawnPoint } from "./respawn.js";
import { survivorInput } from "./human-bot.js";
import { actionNoise, ageNoise, emitNoise, ghostCanSee, ghostPhysicalSight, hunterVisible, heardDirections } from "./hearing.js";
import { displayName } from "./player-name.js";
import { animate, tickAnimation } from "./actor-motion.js";
import { cctvUnlocked } from "./power.js";
import { updateCamera, watching } from "./cameras.js";
import { issueInitialLight, addItem, drainLight, dropItem, spendWard, usableLight, canIlluminate, flashlightStunLimit, LIGHT_NORMAL_DRAIN, LIGHT_NORMAL_RANGE, wardCount } from "./inventory.js";
import { activate, boost, canBreakLight, ghosts, jobs, stunGhost, tickPower, tickGuardDash, tickGuardDaze, GUARD_DASH } from "./abilities.js";
import { height, updateFloor } from "./stairs.js";
import { clear, distance, sight, together } from "./floor.js";
import { pursue } from "./hunt.js";
import { DASH, isCloaked, dashProtected, dashing, tickDash, cancelDash, tacticalDashYaw, normalStepCue, redactCloakedGhost } from "./ghost-powers.js";
import { ATTACK_WALK_FACTOR, HIT_RECOVERY_SECONDS, attackReady, attackIntentReady, attackRules, attackYaw, meleeBarrierBlocked, canTrackSwing, beginAttack, cancelAttack, blockHitRecovery, dashAttackStrike, dashAttackMiss, cloakAttack, attackTarget, recoveringAttack, hitRecovery, swinging, tickAttack } from "./ghost-combat.js";
import {GHOST_SNEAK,HUMAN_SNEAK} from "./movement-speeds.js";
import { BASE_SPEED, HUMAN_WALK, teamHunt, botCanFollowCue, rememberBotKnockdown, ghostProfile } from "./hunt-tuning.js";
import { storageState, updateHiding } from "./storage.js";
import { createInvestigation } from "./investigation.js";
import { actionAt, interact, scenario, story } from "./story.js";

import { cancelTrace,handleTrace,tickTrace,traceTargets,traceWarnings,botTrace } from "./trace-perk.js";
import "./hospital-trace.js";

// Seconds and metres. Ghost patrol and chase speeds exceed ordinary human movement.
export const RULES = {
  seconds: scenario.seconds, lives: 2,
  walk: HUMAN_WALK,
  ghostSpeed: BASE_SPEED,
  flashlightReach: LIGHT_NORMAL_RANGE, flashlightStunReach: 5, flashlightDrain: LIGHT_NORMAL_DRAIN, flashlightGhostDrain: 12.5 / 1.5, flashlightCharge: LIGHT_CHARGE_SECONDS, flashlightHold: LIGHT_STOP_SECONDS, flashlightRest: LIGHT_RESIST_SECONDS, wardReach: 6, wardTime: 3.5,
  wake: HUNT_START_SECONDS, respawn: 4.5, shield: 8, windup: 0.65, injuryTime: HIT_ESCAPE.seconds, injuryBoost: HIT_ESCAPE.multiplier,
};
function spawn(slot) {
  return { x: [0, -0.82, 0.82, -0.42, 0.42][slot], z: slot >= 3 ? 2.25 : 1.42 };
}

// The same actor records are used for initial roster and live local training
// additions. No independent practice damage/movement implementation.
export function createSurvivorRecord(slot,{job="runner",name,bot=false}={}){
 return {...spawn(slot),floor:3,name:displayName(name,slot),bot:!!bot,job:Object.hasOwn(jobs,job)?job:"runner",power:0,recharge:0,
  yaw:0,pitch:0,light:false,hits:0,downCount:0,lives:RULES.lives,eliminated:false,shield:0,items:[],motion:0,noiseWait:0,animation:null,camera:null,hidden:0,hideTime:0,quiet:0,ejections:0};
}
export function createHunterRecord({slot=null,difficulty="normal",type="warden"}={}){
 // Preserve the actual chosen decision profile. The shared movement and
 // sensing rules are identical to those of a human hunter.
 return {...hunterHealth(),slot,difficulty,floor:3,type:Object.hasOwn(ghosts,type)?type:"warden",power:0,recharge:0,pitch:0,catches:0,motion:0,x:0,z:-18.5,yaw:0,
  frozen:false,beamCharge:0,beamHold:0,beamRest:0,active:false,wakeRemaining:RULES.wake,delay:0,stun:0,stunRest:0,cloakStep:0,cloakTravel:0,
  routeTo:null,destination:null,victim:null,windup:0,attack:null,attackSeq:0,patrol:0,trail:null,search:null,noises:[],noiseSeq:0,roam:null,roamClock:0,roamSeed:(Math.random()*4294967296)>>>0};
}

export function newGame(slots = [0], { map="dorm", dormV2=false, secondGhost=null, ghostSlot = null, difficulty = "normal", survivorsLevel=difficulty, careers = {}, names = {}, ghostType = "warden", ghostPerk = null, humanPerks = {}, ghostMinorPerks = [], humanMinorPerks = {}, botSlots = [], investigation = false, botMode = "free", rescuePilot = false, selfRevive=false, archiveMode = false, spawnRandom = Math.random, mapScope="full", questEnabled = map==="hospital" } = {}) {
  const players = {};
  if(map!=="hospital"&&!dormV2)secondGhost=null;
  if(secondGhost?.slot!=null&&secondGhost.slot===ghostSlot)secondGhost=null;
  const bots = new Set(Array.isArray(botSlots) ? botSlots.map(Number) : []);
  for (const slot of slots) {
    if (slot !== ghostSlot && slot!==secondGhost?.slot)
      players[slot] = createSurvivorRecord(slot,{job:careers[slot],name:names[slot],bot:bots.has(Number(slot))});
  }
  const survivorPerkContext={map:dormV2||map==="hospital"?map:null,scope:dormV2||map==="hospital"?resolveScope(mapScope,Object.keys(players).length):null,survivors:Object.keys(players).length,hunters:secondGhost?2:1};
  // No loadout is synthesized for legacy callers. The lobby/practice will
  // pass explicit choices for the new tactical round.
  for(const [slot,p] of Object.entries(players)){
    const requested=humanPerks?.[slot];
    const selected=p.bot&&requested==="random"?botRandomPerk("survivors",p.job,survivorsLevel,survivorPerkContext):requested;
    const id=resolveHumanPerk(selected,jobs[p.job])||(typeof selected==="string"&&selected?"composure":null);
    if(id)p.perk=id;
    applyMinorPerks(p,humanMinorPerks?.[slot]);
  }
  const game = {
    drops: [], nextItemId: 1,
    players, flashlightStunLimit:flashlightStunLimit(Object.keys(players).length), teamSanity:Object.fromEntries(Object.keys(players).map(id=>[id,100])), roomDoor:roomDoorState(), seconds: RULES.seconds, ...(map==="hospital"?{elapsedPlay:0,questEnabled:questEnabled===true}:{}), result: "", botMode:"free", team:createTeamState(), ...storageState(), ...story(),
    ghost: createHunterRecord({slot:ghostSlot,difficulty,type:ghostType}),
  };
  if(difficulty==="expert"||survivorsLevel!==difficulty)setBotLevels(game,{survivorsLevel,huntersLevel:difficulty});
  if(Object.values(players).some(p=>p.perk))game.humanPerksEnabled=true;
  const perkContext={map:dormV2||map==="hospital"?map:null,scope:dormV2||map==="hospital"?resolveScope(mapScope,Object.keys(players).length):null,survivors:Object.keys(players).length,hunters:secondGhost?2:1};
  if(ghostPerk)game.ghost.perk=resolvePerk(ghostSlot==null&&ghostPerk==="random"?botRandomPerk("hunters",game.ghost.type,difficulty,perkContext):ghostPerk,game.ghost.type,rescuePilot===true&&Object.keys(players).length>=2);
  applyMinorPerks(game.ghost,ghostMinorPerks);
  if(game.humanPerksEnabled)game.roundPerkRoster={ghost:game.ghost.perk||null,survivors:Object.fromEntries(Object.entries(players).map(([id,p])=>[id,p.perk||null])),names:Object.fromEntries(Object.entries(players).map(([id,p])=>[id,p.name]))};
  if(rescuePilot===true&&(Object.keys(players).length>=2||selfRevive)){game.rescuePilot=true;if(selfRevive)game.selfRevive=true;game.rescueStats={downs:0,saved:0,expired:0};}
  if(dormV2||map==="hospital"){
    if(secondGhost){
      const type=secondGhost.type==="osman"?(game.ghost.type!=="osman"&&Object.hasOwn(ghosts,"osman")?"osman":"doll"):Object.hasOwn(ghosts,secondGhost.type)?secondGhost.type:"doll";
      game.partner={...game.ghost,secondary:true,slot:secondGhost.slot??null,type,noises:[],roamSeed:(Math.random()*4294967296)>>>0,
        perk:resolvePerk(secondGhost.slot==null&&(!secondGhost.perk||secondGhost.perk==="random")?botRandomPerk("hunters",type,difficulty,perkContext):secondGhost.perk||"random",type,!!game.rescuePilot)};
      applyMinorPerks(game.partner,secondGhost.minorPerks);
      if(game.roundPerkRoster)game.roundPerkRoster.partner=game.partner.perk;
    }
    const exhibition=map===ARENA&&ghostSlot==null&&secondGhost?.slot==null&&Object.values(players).every(p=>p.bot);
    const scope=exhibition?ARENA:resolveScope(mapScope,Object.keys(players).length);
    if(map==="hospital")initHospital(game,Math.random,scope);
    else newDorm(game,spawnRandom,scope);
  }
  else if(investigation){
    game.investigation=createInvestigation(Object.keys(players).length);game.roomDoors={};game.roomLights=0;
    if(archiveMode===true){game.archiveMode=true;game.archiveSeen=[false,false,false];}
    if(game.investigation.teamSize<=2&&clear(-.8,-2,3,false))
      game.drops.push({x:-.8,z:-2,floor:3,item:{id:game.nextItemId++,type:"ward"}});
  }
  for (const player of Object.values(players))
    for (const type of scenario.startingItems) type==="light"?issueInitialLight(game,player):addItem(game,type,player);
  if(hunters(game).some(g=>g.type==="osman")){const cameras=osmanCameras(game);if(cameras.some(c=>!cameraPlacementValid(game,c)))throw Error("Invalid authored Osman camera");initOsmanWorld(game,cameras,{openingDelay:OSMAN.openingDelay});}
  if(game.dorm||game.hospital)assignRoundSpawns(game,spawnRandom);
  else Object.assign(game.ghost,hunterSpawnPoint(game,spawnRandom));
  initFirstAid(game,game.dorm?dormDrawersFor(game.dorm).filter(q=>!game.dorm.wardCaches.includes(q.index)).map(q=>"dorm:"+q.index):game.hospital?hospitalLevelsFor(game.hospital).flatMap(f=>hospitalPlan(game.hospital,f).spots.filter(q=>q.kind==="heal"||q.kind==="supply"&&q.id%2===0).map(q=>"hospital:"+q.id)):allRooms.map(q=>"legacy:"+legacyMedkitStorage(storageFor(q.number))+":"+q.number),spawnRandom);
  initTaskLinks(game);
  initNovice(game);
  initExitOpenings(game);
  initScore(game);
  initRoundOutcome(game,names);
  tickCursedDolls(game,0);
  return game;
}

function dropCarriedItems(game, player) {
  if(photoDimension(player)){returnOsmanActor(game,player,{onExit:p=>clearOsmanInteractions(game,p)});return withRealOsmanMap(game,()=>dropRealItems(game,player));}
  return dropRealItems(game,player);
}
function dropRealItems(game,player){
  cancelPhotoAim(player,true);cancelExitOpening(game,player);cancelQuestWork(game,player);
  // Release unique quest items before flipping the eliminated flag. Their
  // existing IDs and location remain authoritative and teammates can recover.
  if(player.hospitalHide)leaveHospitalHide(game,player,true);
  player.hidden = 0;delete player.hospitalHide;
  if(player.transit){
    // On disconnect release the inventory at a walkable landing.
    Object.assign(player,player.transit.kind==="lift"?hospitalLiftLanding(player.transit):player.transit.origin);delete player.transit;
  }
  for (const { id } of [...player.items]) dropItem(game, player, id);
}
function concludeIfNoSurvivors(game) {
  // A rehearsal can revive or add targets after every survivor is down.
  // Ordinary matches retain the terminal outcome.
  if (practiceSandbox(game)) return;
  if (game.result || Object.values(game.players).some(p => !p.eliminated)) return;
  const result=hasEscapes(game) ? "won" : Object.keys(game.players).length ? "lost" : "abandoned";
  finishRound(game,result,result==="lost"?"lives":undefined);
}
export function removePlayer(game, slot) {
  noteRoundDeparture(game,slot);
  const hunter=hunters(game).find(g=>g.slot===slot);
  if (hunter) {
    removeTaskLinkActor(game,hunter);cancelTrace(hunter);clearVelcross(hunter);cancelMalphasCharge(hunter);hunter.slot = null;
    return;
  }
  const leaving = game.players[slot];
  if (!leaving) return;
  removeTaskLinkActor(game,leaving);resetKairos(game,leaving);clearMagician(game,leaving);interruptFirstAid(game,leaving,{depart:true});
  // Never strand a unique quest item on a disconnected client.
  cancelExitOpening(game,leaving);cancelQuestWork(game,leaving);clearRescue(game,leaving);
  if (!leaving.eliminated) dropCarriedItems(game, leaving);
  delete game.players[slot];
  if(game.teamSanity)delete game.teamSanity[slot];
  for(const g of hunters(game)){
    if (String(g.victim) === String(slot)) { g.victim = null; g.windup = 0; }
    if (g.trail && String(g.trail.slot) === String(slot)) g.trail = null;
    g.noises = (g.noises || []).filter(noise => String(noise.slot) !== String(slot));
    g.heard = g.noises.at(-1) || null;
  }
  concludeIfNoSurvivors(game);
  tickTeam(game,0);
}

// A remote ghost needs the team size, but not the wardrobe or its timer.
export function survivorRoster(game){
 return Object.fromEntries(Object.entries(game?.players||{}).map(([slot,p])=>[slot,{name:p.name,bot:!!p.bot,lives:p.eliminated?0:p.lives??2,eliminated:!!p.eliminated,...publicInjuryStatus(p),...((game.dorm||game.hospital)&&p.escaped?{escaped:true}:{})}]));
}
// Caches live for exactly one synchronous simulation tick. A split view
// is valid only for survivor seats and is never used for reliable results.
export function snapshotBatch(game){
  const batch={};
  const project=slot=>stateFor(game,slot,batch);
  if(osmanState(game)||hunters(game).some(h=>["velcross","malphas"].includes(h.type)))return project;
  project.shared=slot=>{
    if(!game.players[slot]||game.result||hunters(game).some(g=>g.slot===slot))throw Error("Invalid survivor seat");
    batch.split=true;
    try{return splitSurvivor(project(slot),batch.patches);}
    finally{batch.split=false;}
  };
  return project;
}
export function stateFor(game, slot, batch={}) {
  const hunter=slot!=null&&hunters(game).find(h=>h.slot===slot);
  return recipientFrame(game,slot,hunter||game.players[slot],batch);
}

// Local spectators have no seat. Two AI hunters both have a null network
// slot, so resolve their identity by actor, never by a synthetic slot number.
export function botView(game,actor,slot){
  // The local watch mode may follow the owner through their legitimate
  // photo-world perspective. It still cannot switch to an arbitrary echo
  // or inspect a non-Osman actor across dimensions.
  if(photoDimension(actor)&&!(actor===osmanState(game)?.owner&&actor.slot==null&&slot==null&&photoDimension(actor)===osmanState(game)?.world?.id))
    throw new Error("A viewer can only follow real-world bots or Osman in his photo");
  if(slot!=null&&game.players[slot]===actor&&actor.bot)return stateFor(game,slot);
  if(slot==null&&hunters(game).includes(actor)&&actor.slot==null)
    return recipientFrame(game,null,actor,{});
  throw new Error("Unknown bot spectator target");
}
function recipientFrame(game,slot,viewer,batch){
  const g=viewer&&viewer===game.partner?viewer:game.ghost;
  return asHunter(game,g,()=>{
    const make=()=>{const view=projectState(game,slot,osmanState(game)?{}:batch,viewer);
      if(hunters(game).some(h=>h.type==="velcross"))view.velcrossRifts=velcrossMarkers(game,viewer);
      if(hunters(game).some(h=>h.type==="malphas"))view.malphasMarks=malphasMarksFor(game,viewer);
      if(hunters(game).includes(viewer))view.hunterMinor=hunterMinorView(game,viewer);
      return view;
    };
    if(!osmanState(game))return make();
    return withOsmanMap(game,viewer,()=>osmanRecipientView(game,viewer,make(),slot));
  });
}
function osmanRecipientView(game,viewer,view,slot){
  const state=osmanState(game);
  const own=String(slot);
  if(view.players)for(const [id,p] of Object.entries(view.players)){
    if(id!==own&&!samePhotoDimension(viewer,game.players[id]))view.players[id]={obscured:true,eliminated:!!game.players[id]?.eliminated};
    else if(id!==own&&p.osmanNotice)delete view.players[id].osmanNotice;
  }
  for(const kind of ["ghost","partner"]){
    const h=game[kind],v=view[kind];if(!h||!v)continue;
    if(!samePhotoDimension(viewer,h))view[kind]={obscured:true,type:h.type,slot:h.slot,secondary:!!h.secondary,active:false};
  }
  // Until each independently scoped positional overlay has dedicated
  // coverage, keep that channel absent during an open photo world.
  if(state.world){
    for(const key of ["taskLinkView","traceWarnings","bloodMarks","questExposure","dormTaskClaims","magicianDecoys","cursedDolls","haunt"])delete view[key];
    // Quest markers are anonymous authored REAL-world station events,
    // independent of photo geometry. Ordinary real-world hunters retain
    // them; Osman can also see them inside his photograph to choose Flip
    // Back. Other cross-world positional overlays remain isolated.
    const questAudience=!!viewer&&!hunterDead(viewer)&&(viewer===game.ghost||viewer===game.partner)&&
      (!photoDimension(viewer)||viewer===state.owner&&viewer.type==="osman");
    if(!questAudience){delete view.questCompletionNotices;delete view.questFailures;}
    view.team=null;
    view.noviceZones=publicNoviceZones(game,viewer);
    if(photoDimension(viewer)){delete view.questView;delete view.questOverview;delete view.firstAid;}
  }
  view.osman=osmanPublicStatus(game,viewer);
  return view;
}
function publicShadowHunter(g){
 const {autoVeilAway,shadowLastDash,shadowPendingAttack,shadowDebug,shadowBotWalk,shadowWalkDir,shadowWalkOut,shadowWalkOutTime,shadowDashQueued,...rest}=g;
 if(rest.shadowRush){const {path,start,...rush}=rest.shadowRush;rest.shadowRush=rush;}
 return rest;
}
function projectState(game,slot,batch,viewer){
  const {magicianDecoys:privateMagicianDecoys,firstAid:privateFirstAid,teamSanity,roundPerkRoster,roundRoster,roundOutcomeRoster,roundOutcome,questWork,exitOpenings:privateExitOpenings,questCompletionNotices:privateCompletions,questCompletionSeq,questFailures:privateFailures,questFailureSeq,traceSequence,traceWarnings:cachedTraceWarnings,bloodMarks:cachedBloodMarks,noviceZones:privateNoviceZones,noviceSeq:privateNoviceSeq,dormTaskClaims:cachedDormTaskClaims,...publicGame}=game;
  delete publicGame.teamHitReveal;
  const linkedTasks=taskLinkView(game,slot);if(linkedTasks)publicGame.taskLinkView=linkedTasks;
  const reveals=teamHitRevealFor(game,slot);if(reveals.length)publicGame.teamHitReveal=reveals;
  if(game.players[slot]?.downed)publicGame.rescueCallCooldown=Math.ceil(Math.max(0,rescueCallRemaining(game,slot)-1e-9));
  if(privateNoviceZones?.length)publicGame.noviceZones=publicNoviceZones(game);
  const warnings=traceWarnings(game);if(warnings.length)publicGame.traceWarnings=warnings;
  if(game.result&&roundOutcome)publicGame.roundOutcome=roundOutcome;
  // Private puzzle solutions / nonces never cross into another actor’s frame.
  if(game.questEnabled && !photoDimension(game.players[slot]) && !hunters(game).some(g=>g.slot===slot)){
    publicGame.questView=questView(game,game.players[slot]);
    publicGame.questOverview=batch.overview??=game.hospital?hospitalQuestOverview(game).filter(q=>q.owner!=null||q.stage>0||q.steps>0).map(({id,owner,stage,steps,progress,status})=>({id,owner,stage,steps,progress:Math.round(progress*100)/100,status})):questOverview(game);
  }
  // Anonymous physical traces are visible only through the actual
  // recipient's sight, even when the wounded owner is no longer visible.
  if(privateExitOpenings){
    publicGame.exitOpenings=viewer===game.ghost?exitOpeningsFor(game,viewer,true):batch.exits??=exitOpeningsFor(game,viewer);
    if(game.hospital)publicGame.hospital={...game.hospital,exitOpenings:publicGame.exitOpenings};
  }
  if(privateFirstAid&&viewer&&game.players[slot]===viewer){
    const nearby=privateFirstAid.points.filter(k=>game.hospital?hospitalPlan(game.hospital,viewer.floor)?.spots.some(q=>k==="hospital:"+q.id&&distance(viewer,q)<2.5):!game.dorm&&allRooms.some(q=>k==="legacy:"+legacyMedkitStorage(storageFor(q.number))+":"+q.number&&distance(viewer,{...q,floor:viewer.floor})<5));
    publicGame.firstAid={points:nearby};
  }
  const timeView=kairosView(game,viewer,{authoritative:true});if(timeView)publicGame.kairos=timeView;
  const raven=ravenView(game,viewer,{authoritative:true});if(raven)publicGame.raven=raven;
  const dolls=cursedDollsFor(game,viewer);if(dolls.length)publicGame.cursedDolls=dolls;
  if(game.players[slot]&&!game.result){const decoys=magicianTeamDecoys(game,viewer);if(decoys.length)publicGame.magicianDecoys=decoys;}
  const marks=hunterDead(viewer)?[]:bloodMarksFor(game,viewer);
  if(marks.length)publicGame.bloodMarks=marks;
  if(viewer===game.ghost&&!hunterDead(game.ghost)){
    const idleMarks=inactivityMarksFor(game,viewer);if(idleMarks.length)publicGame.inactivityMarks=idleMarks;
    if(privateCompletions?.length)publicGame.questCompletionNotices=questCompletionNotices(game).map(q=>({...q}));
    if(privateFailures?.length)publicGame.questFailures=questFailures(game);
  }else if(game.players[slot]&&privateFailures?.length){
    const exposure=questExposureFor(game,slot);
    if(exposure)publicGame.questExposure=exposure;
  }
  if(game.players[slot]&&viewer===game.players[slot]){
    const idleWarning=inactivityWarningFor(game,slot);if(idleWarning)publicGame.inactivityWarning=idleWarning;
  }
  if(game.partner){
    const other=game.partner;
    publicGame.partner=asHunter(game,other,()=>(isCloaked(other)||noxAutoObscured(game,other,viewer))?redactCloakedGhost(game,game.players[slot]):
      {...publicShadowHunter(publicGhost(other)),stepCue:normalStepCue(game,game.players[slot]),trail:null,noises:[],heard:null,roam:null,search:null,victim:null,routeTo:null,destination:null});
    // Cloak stays redacted for world rendering and all survivors.
    if(viewer===game.ghost&&publicGame.partner.obscured){
      const point=hunterAllyPoint(game,game.ghost);
      if(point)publicGame.partner.allyMapPoint=point;
    }
  }
  if(game.hospital&&game.ghost.slot===slot){
    // Do not include precise coordinates of a player's last sound in a
    // hunter's snapshot. The hearing system supplies an audible bearing.
    const {last,event,alarms,fuseRooms,routeSearchRooms,...hospital}=publicGame.hospital;
    publicGame.hospital=hospital;
  }
  if(game.ghost.slot!==slot&&game.players[slot]&&teamSanity){publicGame.teamSanity=teamSanity;publicGame.fearCue=fearCueFor(game,slot);}
  let projectedPlayers;
  if(game.ghost.slot!==slot){
    const base=batch.players??=Object.fromEntries(Object.entries(game.players).map(([id,p])=>{
      const {impactCue,heartbeat,heartbeatPhase,heartbeatProximity,therapyRemaining,romanResult,...rest}=p;
      if(!p.eliminated&&!p.escaped&&Number.isFinite(therapyRemaining)&&therapyRemaining>0)rest.therapyRemaining=Math.round(therapyRemaining*100)/100;
      if(rest.work)rest.work={id:rest.work.id};
      return [id,rest];
    }));
    const patches={};
    projectedPlayers=batch.split?base:{...base};
    for(const [id,p] of Object.entries(game.players)){
      const {impactCue,heartbeat,heartbeatPhase,heartbeatProximity,romanResult}=p;
      const own=id===String(slot),fields={};
      if(own&&p.work)fields.work=p.work;
      if(own&&romanResult)fields.romanResult=romanResult;
      if(!game.result&&Number.isFinite(heartbeat)&&Number.isFinite(heartbeatPhase)&&
        (own||viewer&&!viewer.eliminated&&!viewer.hidden&&viewer.floor===p.floor&&!p.hidden&&!p.eliminated&&sight(viewer,p,game)))Object.assign(fields,{heartbeat,heartbeatPhase,...(Number.isFinite(heartbeatProximity)&&heartbeatProximity>0?{heartbeatProximity}:{})});
      if(own&&impactCue)fields.impactCue=impactCue;
      if(Object.keys(fields).length){
        if(batch.split)patches[id]=fields;
        else projectedPlayers[id]={...base[id],...fields};
      }
    }
    if(batch.split)batch.patches=patches;
  }
  if(game.dorm){
    const {supplies,wardCaches,...observable}=game.dorm;
    publicGame.dorm=observable;
    if(game.ghost.slot!==slot&&game.players[slot]&&!game.result){
      const claims=batch.claims??=dormTaskClaims(game,id=>available(game,id));
      if(claims.length)publicGame.dormTaskClaims=claims;
    }
  }
  if (game.ghost.slot !== slot) return { ...publicGame, players:projectedPlayers, fearWitness:witnessSequence(game,slot), ...(game.result?{roundPerks:revealedRoundPerks(game)}:{}), ghost:(isCloaked(game.ghost)||noxAutoObscured(game,game.ghost,viewer))?redactCloakedGhost(game,game.players[slot]):{...publicShadowHunter(publicGhost(game.ghost)),...(game.partner?{noises:[],heard:null,trail:null,roam:null,search:null,victim:null,routeTo:null,destination:null}:{}),stepCue:normalStepCue(game,game.players[slot])}, team:teamFor(game,slot), haunt:hauntFor(game,slot) };
  const players = {};
  const lens=hunterLens(game,game.ghost);
  for (const [id, player] of Object.entries(game.players)){
    if(player.eliminated){players[id]={eliminated:true,lives:0,...((game.dorm||game.hospital)&&player.escaped?{escaped:true}:{})};continue;}
    if(hunterDead(game.ghost)){players[id]={obscured:true};continue;}
    if(player.hidden&&!magicianInvisible(player)){players[id]={hidden:true};continue;}
    const body=magicianSeenBody(game,id,player,game.ghost,lens);
    if(!body||!(sameLiftTrip(game.ghost,body)||hunterVisible(game.ghost,body,game,lens))){players[id]={obscured:true};continue;}
    const view=publicHuman(body);
    if(game.result){delete view.heartbeat;delete view.heartbeatPhase;delete view.heartbeatProximity;}
    players[id]=player.downed?{...view,downed:{remaining:player.downed.remaining,...(player.downed.self?{self:true,gestureStep:Math.floor(rescueFraction(player.downed)*24)}:{})}}:view;
  }
  // Only link a visible pair. Never send the hunter a hidden helper,
  // the private rescue timer, or a queued helper's target.
  for(const [id,body] of Object.entries(players)){
    const down=game.players[id].downed,helper=down?.helper;
    if(!body.downed||helper==null||!players[helper]?.job||game.players[helper]?.rescuing!==id)continue;
    const step=Math.floor(rescueFraction(down)*24);
    body.rescueGesture={step,peer:helper};
    players[helper].rescueGesture={step,peer:id};
  }
  // A local scare and a used drawer can pinpoint an otherwise unseen survivor.
  if(game.dorm){
    const {power,done,exit,curtains,cartZ,escapedSlots,humanCount,requiredTasks,elapsed}=game.dorm;
    publicGame.dorm={...identity(dormScope(game.dorm)),power,done,exit,curtains,cartZ,escapedSlots,humanCount,requiredTasks,elapsed,spares:0};
  }
  const noises=heardDirections(game.ghost);
  return { ...publicGame, ...(game.result?{roundPerks:revealedRoundPerks(game)}:{}), team:teamFor(game,slot), haunt:null, roundRoster:survivorRoster(game), players, ghost:{...publicShadowHunter(game.ghost),...(game.ghost.type==="cursedDoll"?{cursedDollUI:cursedDollStatus(game,game.ghost)}:{}),...(game.ghost.traceAiming?{traceStations:traceTargets(game,game.ghost)}:{}),noises,heard:noises.at(-1)||null,trail:null,search:null} };
}

function move(game, player, input, dt, crawl=false, paceScale=1) {
  if(player.type||crawl)recordBot(player,input);
  if(!crawl&&!player.malphasCharge&&!player.osmanPhoto&&(player.bot||player.type&&player.slot==null)&&!player.attack&&botVault(game,player,input))return;
  // Bound individual collision probes even if a slow host delivers a
  // coarse tick. Do not replay one-shot interactions or cooldowns.
  const slices=Math.max(1,Math.ceil(dt/.025));
  for(let i=0;i<slices;i++){
    const before=!player.type&&!crawl&&nearMissTracking(player)?{x:player.x,z:player.z,floor:player.floor,worldId:photoDimension(player),...(player.v2?{v2:true}:{})}:null;
    const stopped=moveSlice(game,player,input,dt/slices,crawl,paceScale);
    if(before&&!stopped)recordNearMissWalk(game,player,before,(game.team?.time||0)-dt+dt*i/slices);
    if(stopped||player.hearts===0)break;
  }
}
function moveSlice(game,player,input,dt,crawl,paceScale){
  const before=osmanState(game)?{...player}:null;
  const { yaw, forward, right } = input;
  // Stationary actors cannot cross a stair or a door. Their interaction
  // timers and novice fields still run at full simulation frequency.
  if((game.hospital||game.dorm)&&forward===0&&right===0){
    if(player.type)applyNoviceField(game,player);
    return;
  }
  // Only host-owned skills and effects can accelerate a walk. Ignore
  // legacy run flags even on direct (offline) input.
  const pace=crawl?RESCUE_RULES.crawl:
    input.crouch===true?(player.type?GHOST_SNEAK:HUMAN_SNEAK)*(player.malphasSlow>0?MALPHAS.bindSlow:1):
    (player.type?RULES.ghostSpeed:RULES.walk)*boost(player);
  const amount = (pace * paceScale * (player.type?noviceSlow(game,player):1) * dt) / Math.max(1, Math.hypot(forward, right));
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const x = player.x + (cos * right - sin * forward) * amount;
  const z = player.z - (cos * forward + sin * right) * amount;
  // A human-controlled ghost holds movement against the door to force it.
  if(player===game.ghost&&!player.malphasCharge&&!swinging(player)&&Math.hypot(forward,right)>.05){
    const dx=x-player.x,dz=z-player.z,len=Math.hypot(dx,dz);
    // Check the intended direction, not only the sub-step touching the
    // leaf. This keeps pressure steady at the collision boundary.
    const ahead=len>0?{x:player.x+dx/len*.55,z:player.z+dz/len*.55,floor:player.floor}:player;
    const door=blockingDoor(game,player,ahead,DOOR_RULES.body);if(door)forceRoomDoor(game,player,dt,door);
  }
  const powered = game.stage !== "search";
  if(game.hospital){
    // Walking owns both axes; crossing the U-landing changes floor with no teleport.
    walkHospital(game,player,x-player.x,z-player.z);
  }else if(game.dorm){
    if (clear(x, player.z, player.floor, powered, cctvUnlocked(game),game)) player.x=x;
    const next={x:player.x,z,floor:player.floor,v2:true};
    updateFloor(next,player.z);
    if(clear(next.x,z,next.floor,powered,true,game))Object.assign(player,next);
  }else{
    if (clear(x, player.z, player.floor, powered, cctvUnlocked(game),game)) player.x=x;
    updateFloor(player);
    if (clear(player.x, z, player.floor, powered, cctvUnlocked(game),game)) player.z = z;
    updateFloor(player);
  }
  if(player.type)applyNoviceField(game,player);
  if(before&&crossOsmanPortal(game,player,before,{onCross:p=>clearOsmanInteractions(game,p)})){
    // Stop any following actions in the old map within this host tick.
    input.use=input.ward=input.skill=input.drop=input.attack=input.perk=input.channel=false;delete input.work;
    return true;
  }
}

function clearOsmanInteractions(game,p){
  cancelKairos(game,p,"dimension");
  cancelExitOpening(game,p);cancelQuestWork(game,p);interruptFirstAid(game,p);cancelPhotoAim(p,true);
  delete p.work;delete p.repair;delete p.questPose;delete p.rescuing;if(p.downed)delete p.downed.self;delete p.echo;delete p.camera;p.camera=null;
  if(p.type){cancelMalphasCharge(p);clearVelcross(p);cancelTrace(p,"dimension");cancelGhostInteraction(p);p.noises=[];p.heard=p.trail=p.search=p.routeTo=p.destination=p.roam=null;}
}
// Physical beam aiming remains separate from the ghost-sight stun limit.
export function beamHits(game, p) {
  const g=game.ghost;
  if (!g.active || g.delay || g.stunRest || isCloaked(g) || dashProtected(g) || goldProtected(g) || !p.light || !usableLight(p) || p.eliminated ||
      p.downed || p.hidden || watching(p) || !together(p,g)) return false;
  const d=distance(p,g);
  if(d>RULES.flashlightReach||!sight(p,g,game))return false;
  const forward=(p.x-g.x)*Math.sin(p.yaw)+(p.z-g.z)*Math.cos(p.yaw);
  const dy=height(g)-height(p)+(p.crouch?.44:0),eyeDist=Math.hypot(p.x-g.x,p.z-g.z,dy);
  const aim=forward*Math.cos(p.pitch)+dy*Math.sin(p.pitch);
  return d<.05||aim>eyeDist*.928;
}

// A ghost's model points along +Z at yaw zero. Only frontal exposure
// can charge a stun. Side/back beams still illuminate but reset charge.
export function facesLight(g,p){
 const dx=p.x-g.x,dz=p.z-g.z,d=Math.hypot(dx,dz);
 return d<.05||Number.isFinite(g.yaw)&&(Math.sin(g.yaw)*dx+Math.cos(g.yaw)*dz)>d*1e-6;
}
export function beamCanStun(game,p){
 const g=game.ghost;
 return !!p&&beamQuotaAllows(game,p)&&!g.stun&&beamHits(game,p)&&distance(g,p)<=RULES.flashlightStunReach&&ghostPhysicalSight(g,p,game)&&facesLight(g,p);
}

export function canWard(p, g, game) {
  if(!p||!samePhotoDimension(p,g)||p.eliminated||p.downed||p.hidden||watching(p)||!wardCount(p)||!g.active||g.delay||g.stun||g.stunRest||dashProtected(g)||goldProtected(g)||!sight(p,g,game))return false;
  const d=distance(p,g);
  if(d>RULES.wardReach*wardReachMultiplier(p)||!Number.isFinite(p.yaw))return false;
  const forward=(p.x-g.x)*Math.sin(p.yaw)+(p.z-g.z)*Math.cos(p.yaw);
  const pitch=Number(p.pitch)||0,aim=forward*Math.cos(pitch)+(height(g)-height(p))*Math.sin(pitch);
  return d<.05||aim>=d*Math.cos(Math.PI/4);
}

function loseLife(game,target,at){
  cancelKairos(game,target);
  clearMagician(game,target);clearAdrenaline(target);delete target.teamspiritTime;
  cancelExitOpening(game,target);cancelQuestWork(game,target);delete target.work;delete target.repair;delete target.rescueShield;delete target.guardDash;delete target.injuryTime;
  clearRescue(game,target);clearArchive(target);
  const wasDown=!!target.downed;
  if(wasDown){target.downed=null;game.rescueStats.expired++;}
  if(target.lightEpoch!=null)target.lightEpoch=lightEpoch(target)+1;
  target.hits++;
  target.lives=Math.max(0,(target.lives??RULES.lives)-1);
  animate(target,"caught");target.motion=0;
  if(target.lives===0){
    scoreCollapse(game,target,true);
    dropCarriedItems(game,target);
    Object.assign(target,{eliminated:true,shield:0,running:false,light:false,power:0,recharge:0,camera:null,hidden:0,hideTime:0,quiet:0,noiseWait:0,echo:null});
    concludeIfNoSurvivors(game);
  }else Object.assign(target,respawnPoint(game,target),{shield:RULES.shield,running:false,light:false,lightAwaitOff:!target.bot,power:0,camera:null});
  if(game.result==="lost"&&at)game.lastCatch=at;
}
function expireRescue(game,p){loseLife(game,p,p.downed?.at);}
function injure(game,p){
 cancelExitOpening(game,p);cancelQuestWork(game,p);
 // The first clean hit consumes a heart here, without a respawn or fall.
 delete p.work;delete p.repair;delete p.guardDash;clearRescue(game,p);clearArchive(p);
 p.lightEpoch=lightEpoch(p);p.hits++;p.lives=Math.max(1,p.lives-1);p.camera=null;
 if(p.secondWind==="active")p.secondWind="spent";
 p.injuryTime=RULES.injuryTime;p.shield=Math.max(p.shield||0,HIT_ESCAPE.shieldSeconds);
 animate(p,"injured");
}

function haunt(game, inputs, dt) {
  const g = game.ghost;
  const controlled = g.slot !== null;if(!controlled)g.crouch=false;
  const input = controlled && inputs[g.slot];
  if(controlled)rememberHunterView(g,input);
  const riftAction=g.type==="velcross"?takeRiftAction(input):null;
  const validRift=riftActionMatches(g,riftAction);
  const malphasAction=g.type==="malphas"?takeMalphasAction(input):null;
  const validMalphas=validMalphasAction(g,malphasAction);
  const trace=input?.trace,dollAction=input?.dollAction;if(input){delete input.trace;delete input.dollAction;}
  if(dollAction&&!g.vault&&!g.breakWall&&cursedDollAction(game,g,dollAction)){if(input)input.use=input.ward=input.skill=input.drop=input.attack=input.perk=false;return;}
  if(waitingToHunt(g)){
    discardRiftActions(input);discardMalphasActions(input);
    // The countdown consumes all action taps; AI and locomotion
    // cannot execute even on the exact release tick. Looking is allowed.
    if(input)input.use=input.ward=input.skill=input.drop=input.channel=input.attack=input.perk=false;
    if(input&&Number.isFinite(input.yaw))g.yaw=input.yaw+Math.PI;
    if(input&&Number.isFinite(input.pitch))g.pitch=input.pitch;
    g.motion=g.motionX=g.motionZ=0;
    return;
  }
  tickPower(g, dt);
  tickVelcrossTimers(g,dt);tickMalphasCooldown(g,dt);
  if(g.warpWait>0)g.warpWait=Math.max(0,g.warpWait-dt);
  tickPerks(g,dt);
  ageNoise(g,dt);
  if(tickTravel(g,input,dt,game)){discardRiftActions(input);discardMalphasActions(input);cancelMalphasCharge(g);interruptVelcrossDash(g);clearShadow(g);cancelTrace(g,"travel");return;}
  const use=game.hospital?input?.use:input?.use===true;
  const shadowIntent=input?.use;
  // Remote Velcross stage/aim envelopes are the only accepted remote
  // rift inputs; slot zero's direct simulation API retains ordinary taps.
  const skill = g.type==="velcross"?(validRift&&riftAction.stage!=="attack"||g.slot===0&&!riftAction&&input?.skill):input?.skill;
  const attack = g.type==="velcross"&&g.velcrossDash?(validRift&&riftAction.stage==="attack"||g.slot===0&&!riftAction&&input?.attack===true):input?.attack===true;
  const perk = input?.perk === true;
  const previousFrozen=g.frozen;
  // Consume taps even while immobilised. A queued skill or interaction
  // must not trigger a frame later when a survivor looks away.
  if (input) input.use = input.ward = input.skill = input.drop = input.attack = input.perk = false;
  g.delay = Math.max(0, g.delay - dt);if(g.delay<=1e-9)g.delay=0;
  if(!g.delay&&g.rescueRecovery)delete g.rescueRecovery;
  const previousStun=g.stun;
  g.stun = Math.max(0,g.stun-dt);
  g.stunRest=previousStun>0&&!g.stun?1:Math.max(0,(g.stunRest||0)-dt);
  if(!controlled&&g.trail&&!botCanFollowCue(game,g.trail)){
    g.trail=g.search=g.routeTo=g.destination=g.roam=null;
  }
  const team = [...Object.entries(game.players),...magicianDecoyEntries(game),...echoEntries(game,g).filter(([,p])=>p.echoHearts>0&&!p.echoDowned)].filter(([, p]) => (p.echo===true||standing(p)) && !p.shield && !p.hidden && together(p, g))
    .sort(([, a], [, b]) => distance(a, g) - distance(b, g));
  if(!g.cursedSwapRemaining&&g.perk==="golden"&&perkReady(g)){
    // Anticipate a visible guard charge or a falling board. Never use
    // hidden cooldowns, loadouts or input packets to time the counter.
    const useGold=controlled?perk:botWantsVisibleGolden(game,g,team);
    if(useGold)activatePerk(g,game);
  }
  // A distant beam can still spend battery, but only the ghost's real
  // sight range and a single uninterrupted 2s beam can stop it.
  const lit=tickBeamStop(game,dt,p=>beamCanStun(game,p));
  // Solo AI chooses to approach an aimed light cautiously, without any
  // mechanical stun or additional immunity; human/team ghosts stay mobile.
  const tactical=!!(game.dorm||game.hospital);
  const levelRank=hunterLevel(game,g).rank;
  const aimed=Object.values(game.players).some(p=>beamQuotaAllows(game,p)&&beamHits(game,p));
  // A normal/hard hunter can recognise its own resistance and the real
  // uninterrupted beam timer. Don't waste a safe melee opening merely
  // because the torch is lit. Easy keeps its hesitation.
  const threatenedByBeam=team.some(([,p])=>ghostCanSee(g,p,game)&&beamCanStun(game,p));
  const timeToStop=LIGHT_CHARGE_SECONDS-(g.beamCharge||0),attackTime=attackRules(g).windup+attackRules(g).strike;
  const soloCautious=!controlled&&!teamHunt(game)&&levelRank<3&&(!tactical||levelRank===0?aimed:!g.beamRest&&threatenedByBeam&&timeToStop<=attackTime+.15);
  if((previousStun>0&&!g.stun)||(previousFrozen&&!g.frozen&&!g.stun))triggerRevenge(g);
  // Player ghosts and team bots retain the existing movement fraction.
  // Solo AI still resists freezing for all eight seconds but approaches
  // more cautiously in direct light to keep the established solo routes viable.
  g.beamResisting=lit&&g.beamRest ? (g.slot===null&&!teamHunt(game)?.48:Math.min(.8,.58+.045*Object.values(game.players).filter(p=>!p.eliminated).length)) : 0;
  // Blackout has a single cooldown-limited escape; wards and guard stun remain absolute.
  if(canBreakLight(g)&&(skill||(!controlled&&g.beamHold>=.5)))activate(game,g);
  if (g.stun || g.frozen) g.power = 0;
  const stopped = g.delay || g.stun || g.frozen;
  if(g.cursedSwapRemaining){
    if(input)input.channel=false;
    if(stopped)cancelCursedSwap(game,g);
    else if(advanceCursedSwap(game,g,dt))return;
  }
  // A stopped ghost cannot bank an attack; recovery still counts down.
  if(g.vault){discardRiftActions(input);discardMalphasActions(input);cancelMalphasCharge(g);tickVault(game,g,dt);return;}
  if(g.breakWall&&tickRomanBreak(game,g,dt,input?{...input,skill,attack,perk,use:shadowIntent}:null)){discardRiftActions(input);discardMalphasActions(input);cancelMalphasCharge(g);return;}
  // While stunned an expert can still remember what is visibly in front of
  // them. This is a snapshot, never a live hidden position; its TTL ages.
  if(stopped&&!controlled&&levelRank===3&&(g.stun||g.frozen)){
    const visible=team.find(([,p])=>ghostCanSee(g,p,game));
    if(visible){const [slot,p]=visible;g.trail=dimensionPoint(p,{x:p.x,z:p.z,floor:p.floor,slot,score:1,ttl:ghostProfile(g).memory,...(game.dorm?{v2:true}:{})});g.roam=null;}
    else if(g.trail&&(g.trail.ttl-=dt)<=0)g.trail=null;
  }
  if (stopped) {discardRiftActions(input);discardMalphasActions(input);cancelMalphasCharge(g);interruptVelcrossDash(g);if(g.type==="osman")cancelOsmanCapture(game);cancelTaskLinkDetach(game,g);if(shadowActive(g))endShadow(g,"stun");if(shadowReforming(g))clearShadow(g);cancelTrace(g,g.stun?"stunned":g.frozen?"frozen":"interrupted",true);cancelGhostInteraction(g);cancelDash(g);if(listening(g))cancelListen(g);cancelAttack(g);tickAttack(game,dt);return;}
  // A miss, blocked hit or completed strike has a committed recovery.
  // Ignore held movement and action taps until it completes, but keep the
  // player's input intact so they can walk again without releasing it.
  if(recoveringAttack(g)){
    discardRiftActions(input);discardMalphasActions(input);
    if(g.dash?.phase==="impact")tickDash(game,dt);
    if(!hitRecovery(g)){
      if(input&&Number.isFinite(input.yaw))g.yaw=input.yaw+Math.PI;
      if(input&&Number.isFinite(input.pitch))g.pitch=input.pitch;
    }
    tickAttack(game,dt);
    return;
  }
  if(g.type==="malphas"){
    const bot=!controlled?malphasBotIntent(game,g,team):null;
    if(g.malphasCharge){
      const q=g.malphasCharge;
      // A lost controller cancels without releasing a buffered attack.
      if(controlled&&!input){cancelMalphasCharge(g);return;}
      if(validMalphas&&malphasAction.kind==="cancel"||bot?.cancel){cancelMalphasCharge(g);return;}
      if(validMalphas&&malphasAction.kind==="release"||bot?.release){
        g.yaw=bot?.yaw??malphasAction.yaw+Math.PI;g.pitch=bot?0:malphasAction.pitch;
        if(releaseMalphasCharge(g)){recordMalphasReleaseCue(game,g,dt);const victim=tickAttack(game,dt);if(victim)applyHunterImpact(game,g,victim,dt);}
        return;
      }
      // The held charge is a visible, capped walking stance. Nothing
      // strikes on its own; holding past the maximum cancels next slice.
      if(q.elapsed>=MALPHAS.chargeMax-1e-8){cancelMalphasCharge(g);return;}
      if(input&&Number.isFinite(input.yaw)){g.yaw=input.yaw+Math.PI;g.pitch=input.pitch;}
      if(!advanceMalphasCharge(g,dt))return;
      const walking=input?{...input,crouch:false}:bot?.walk;
      if(bot?.yaw!=null)g.yaw=bot.yaw;
      if(walking){g.crouch=false;move(game,g,walking,dt,false,MALPHAS.chargeSpeed/(RULES.ghostSpeed*Math.max(1,boost(g))));}
      return;
    }
    if(validMalphas&&malphasAction.kind==="start"||bot?.start){
      g.yaw=bot?.yaw??malphasAction.yaw+Math.PI;g.pitch=bot?0:malphasAction.pitch;
      if(startMalphasCharge(game,g)){cancelGhostInteraction(g);return;}
    }
    if(bot?.bind&&placeMalphasBind(game,g,bot.yaw,bot.pitch)){cancelGhostInteraction(g);return;}
    if(validMalphas&&malphasAction.kind==="bind"||g.slot===0&&skill){
      const aim=validMalphas?malphasAction:input;
      if(aim&&Number.isFinite(aim.yaw)&&Number.isFinite(aim.pitch)&&placeMalphasBind(game,g,aim.yaw+Math.PI,aim.pitch)){cancelGhostInteraction(g);return;}
    }
  }
  if(g.type==="velcross"){
    if(velcrossRecovering(g)){discardRiftActions(input);return;}
    if(velcrossDashing(g)){
      const pace=15*Math.min(1,boost(g)*noviceSlow(game,g));
      const bot=!controlled?botVelcrossDashIntent(game,g,team,pace):null;
      tickVelcrossDash(game,g,dt,{attack:attack||!!bot?.attack,yaw:bot?.yaw??(validRift&&riftAction.stage==="attack"?riftAction.yaw+Math.PI:Number.isFinite(input?.yaw)?input.yaw+Math.PI:undefined),pitch:validRift&&riftAction.stage==="attack"?riftAction.pitch:input?.pitch,
        scale:h=>Math.min(1,boost(h)*noviceSlow(game,h)),
        onStep:(h,before)=>{
          applyNoviceField(game,h);
          if(h.hearts===0)return false;
          if(osmanState(game)&&crossOsmanPortal(game,h,before,{onCross:p=>clearOsmanInteractions(game,p)}))return false;
          return true;
        },
        onHit:victim=>applyHunterImpact(game,g,victim,dt)
      });return;
    }
    if(skill){
      const aim=validRift?riftAction:input;
      if(aim&&Number.isFinite(aim.yaw))g.yaw=aim.yaw+Math.PI;
      if(aim&&Number.isFinite(aim.pitch))g.pitch=aim.pitch;
      if(pressVelcross(game,g)){cancelGhostInteraction(g);return;}
    }
    if(!controlled&&botVelcrossPrep(game,g,team,15*Math.min(1,boost(g)*noviceSlow(game,g)))){cancelGhostInteraction(g);return;}
  }
  if(g.perk==="flicker"){
    const yaw=g.attack?.yaw??(controlled&&Number.isFinite(input?.yaw)?input.yaw+Math.PI:g.yaw);
    if(controlled&&perk){if(activateFlicker(game,g,yaw)&&!g.attack&&!attack)return;}
    else if(!controlled)tryBotFlicker(game,g,team);
  }
  const moving=!!input&&Math.hypot(input.forward||0,input.right||0)>.12;
  if(g.type==="osman"&&g.osmanPhoto){
    walkToOsmanCamera(game,dt,moving,(yaw,distance)=>{
      const pace=RULES.ghostSpeed*boost(g)*noviceSlow(game,g);
      move(game,g,{yaw:yaw-Math.PI,forward:Math.min(1,distance/(dt*pace)),right:0},dt);
    });
    return;
  }
  const osmanGoal=!controlled&&g.type==="osman"?osmanBotGoal(game,g,team.filter(([,p])=>ghostCanSee(g,p,game)).map(([,p])=>p)):null;
  if(osmanGoal?.waitAtCamera&&distance(g,osmanGoal.point)<.2)return;
  if(g.type==="osman"&&photoDimension(g)&&(skill||!controlled&&osmanGoal?.portal)){if(osmanReturnSkill(game,g,{onExit:p=>clearOsmanInteractions(game,p)}))return;}
  if(g.type==="osman"&&(skill||osmanGoal?.capture)&&!photoDimension(g)){
    const c=osmanState(game)?.cameras.find(c=>osmanCaptureReady(game,g,c.id));
    if(c&&beginOsmanCapture(game,g,c.id,moving))return;
  }
  if(g.perk==="trace"&&!controlled&&!photoDimension(g)){
    if(g.traceChannel){tickTrace(game,g,dt);return;}
    if(botTrace(game,g,team.some(([,p])=>ghostCanSee(g,p,game))))return;
  }
  if(g.perk==="trace"&&!photoDimension(g)&&(g.traceAiming||g.traceChannel||trace)){
    if(input&&Number.isFinite(input.yaw)&&!g.attack&&!g.dash)g.yaw=input.yaw+Math.PI;
    if(input&&Number.isFinite(input.pitch))g.pitch=input.pitch;
    const channel=g.traceChannel;
    if(handleTrace(game,g,trace,input?.yaw,input?.pitch)){
      cancelGhostInteraction(g);
      if(g.traceChannel){if(channel===g.traceChannel)tickTrace(game,g,dt);return;}
      // Aim allows ordinary walking and native stairs. A
      // simultaneous skill or strike tap is consumed rather than queued.
      if(g.traceAiming)tickTrace(game,g,dt);
      if(controlled&&input&&g.active&&!g.attack&&!g.dash&&!g.transit){g.crouch=input.crouch===true;move(game,g,input,dt);}
      return;
    }
  }
  const linkGoal=!controlled?taskLinkBotHunter(game,g):null;
  if(tickTaskLinkDetach(game,g,dt,input?{...input,skill,attack,perk,use:shadowIntent,trace,dollAction}:null))return;
  if(linkGoal){const yaw=Math.atan2(g.x-linkGoal.x,g.z-linkGoal.z);g.yaw=yaw+Math.PI;move(game,g,{yaw,forward:1,right:0},dt);return;}
  if(g.type==="shadow"){
    if(input&&Number.isFinite(input.yaw)&&!g.shadowRush)g.yaw=input.yaw+Math.PI;
    if(input&&Number.isFinite(input.pitch))g.pitch=input.pitch;
    const target=!controlled?shadowBotTarget(game,g,team):null;
    const pace=RULES.ghostSpeed*boost(g)*noviceSlow(game,g);
    if(shadowReforming(g)){
      // Turning is still legal while reforming. Once windup starts neither
      // the player nor the AI may turn the committed swing or cancel it.
      if(g.shadowPendingAttack&&target){
        const aim=shadowStrike(game,g,target,Math.max(0,g.shadowReform-dt),pace);
        if(aim)g.yaw=aim.yaw;
        else if(levelRank===3&&ghostCanSee(g,target,game)&&distance(g,target)>attackRules(g).reach&&
          Math.cos(attackYaw(g,target)-g.yaw)<Math.cos(attackRules(g).angle*Math.PI/360)){
          // Still free to turn during reform, even when a visible runner
          // has moved outside current melee range. Do not preserve the
          // obsolete bearing just because the original forecast expired.
          g.yaw=attackYaw(g,target);
        }
      }
      const result=tickShadowReform(g,dt);
      if(result==="attack")beginAttack(g);
      return;
    }
    if(shadowActive(g)){
      // All normal control, movement and damage remain in the host tick.
      if(skill||shadowIntent==="shadow:cancel"){endShadow(g);return;}
      let travelWaypoint=null;
      if(!controlled&&!target&&shadowBotTravelAllowed(game,g)&&shadowBotNeedsTravelRoute(g)){
        if(game.dorm)travelWaypoint=dormHunt(game,team,dt,pace).routeStep;
        else if(game.hospital){
          const goal=g.trail||g.roam;
          if(goal?.floor===g.floor){const q=hospitalWaypoint(g,goal,game);if(q)travelWaypoint={...q,floor:q.floor??g.floor};}
        }
      }
      const bot=controlled?null:shadowBotIntent(game,g,target,pace,travelWaypoint);
      if((attack||bot?.attack)&&attackIntentReady(g)){if(bot?.yaw!=null)g.yaw=bot.yaw;endShadow(g,"attack",true);return;}
      if(bot?.cancel){endShadow(g);return;}
      // A tap is a one-shot request; a held control is an ongoing
      // intent, not a repeated queued tap. Neither may inject walking
      // during the rush OR its .10s landing interval.
      if(shadowIntent==="shadow:dash")g.shadowDashQueued=true;
      if(g.shadowRush){g.yaw=g.shadowRush.yaw;tickShadowRush(game,g,dt,{scale:noviceSlow(game,g),onStep:h=>applyNoviceField(game,h)});return;}
      if(g.shadowGap>1e-9){shadowGapTick(g,dt);return;}
      if(g.shadowDashQueued||input?.shadowHold===true||bot?.dash){
        delete g.shadowDashQueued;if(bot?.yaw!=null)g.yaw=bot.yaw;
        if(beginShadowRush(game,g))tickShadowRush(game,g,dt,{scale:noviceSlow(game,g),onStep:h=>applyNoviceField(game,h)});
        return;
      }
      if(controlled&&input)shadowWalk(game,g,input,dt,pace,h=>applyNoviceField(game,h));
      else if(bot?.walk){g.yaw=bot.yaw;shadowWalk(game,g,{yaw:g.yaw-Math.PI,forward:1,right:0},dt,pace,h=>applyNoviceField(game,h));if(g.shadowBotWalk)g.shadowBotWalk.remaining-=dt;}
      else if(!inShadowZone(game,g))endShadow(g,"outside-zone");
      return;
    }
    if(skill||!controlled&&target&&shadowBotEnter(game,g,target,pace)){
      if(useShadow(game,g)||shadowReforming(g))return;
    }
  }
  // Listen starts only when free of beam/stun/attack and locks locomotion
  // and actions. The player may still turn to interpret private echoes.
  // An explicit fresh tap cancels the existing session. Consume this frame's
  // other taps as while listening, without refunding a charge or resetting cooldown.
  if(controlled&&perk&&listening(g)){
    activatePerk(g,game);
    cancelGhostInteraction(g);
    if(input&&Number.isFinite(input.yaw))g.yaw=input.yaw+Math.PI;
    if(input&&Number.isFinite(input.pitch))g.pitch=input.pitch;
    return;
  }
  if(g.perk==="listen"&&perkReady(g)&&(controlled?perk:botWantsListen(g,team.some(([,p])=>ghostCanSee(g,p,game)),game)))activatePerk(g,game);
  if(listening(g)){
    cancelGhostInteraction(g);
    if(input&&Number.isFinite(input.yaw))g.yaw=input.yaw+Math.PI;
    if(input&&Number.isFinite(input.pitch))g.pitch=input.pitch;
    tickListen(game,dt);
    return;
  }
  if(controlled&&!attack&&!skill&&typeof shadowIntent==="string"&&/^(?:vault|roman:break):[1-9][0-9]*$/.test(shadowIntent)){
    if(Number.isFinite(input?.yaw))g.yaw=input.yaw+Math.PI;
    const id=Number(shadowIntent.split(":").at(-1));
    if(shadowIntent.startsWith("vault:"))beginVault(game,g,id,g.yaw);
    else beginRomanBreak(game,g,id);
    return;
  }
  if (input) {
    if(!swinging(g)&&!dashing(g)&&Number.isFinite(input.yaw))g.yaw=input.yaw+Math.PI;
    if(Number.isFinite(input.pitch))g.pitch=input.pitch;
    if (skill&&g.type!=="shadow"&&g.type!=="osman"&&g.type!=="velcross"&&g.type!=="malphas"&&!swinging(g)&&!g.wardrobeSearch&&!g.doorPush) activate(game, g);
  }
  if (!g.active) return;
  if(dashing(g)){
    cancelGhostInteraction(g);
    tickDash(game,dt,()=>!!g.attack?.fromDash&&!!attackTarget(game,g.dash.yaw),{scale:h=>noviceSlow(game,h),afterStep:h=>applyNoviceField(game,h)});
    if(hunterDead(g))return;
    if(g.dash?.phase==="impact"){dashAttackMiss(g);return;}
    if(g.dash){
      if(g.attack?.fromDash)g.attack.remaining=g.dash.phase==="windup"?attackRules(g).windup*g.dash.remaining/DASH.windup:0;
      return;
    }
    movementSkillEnded(g);
    if(dashAttackStrike(g)){
      const victim=tickAttack(game,0);
      if(victim)applyHunterImpact(game,g,victim,dt);
    }
    return;
  }
  if(use&&!attack&&hospitalWarp(game,g,use))return;
  if(!controlled&&tryNoxBotWarp(game,g,team))return;
  if(use&&!attack&&beginGhostInteraction(game,g,use)&&(g.transit||g.vault))return;
  // A bot may inspect a wardrobe only at its actual remembered clue,
  // never by scanning players' hidden IDs. Existing legacy rounds retain
  // the authored look-around/leave escape window.
  const clue=game.dorm?g.trail:game.investigation&&g.search?.phase==="search"?g.search.clue:null;
  if(!controlled&&clue&&g.difficulty!=="easy"&&!g.wardrobeCooldown&&!g.wardrobeSearch&&
    (!game.dorm||!team.some(([,p])=>ghostCanSee(g,p,game)))){
    const target=wardrobeTarget(game,g);
    if(target&&(!game.dorm||target.floor===clue.floor)&&Math.hypot(target.x-clue.x,target.z-clue.z)<1.5)
      beginGhostInteraction(game,g);
  }
  if(tickGhostInteraction(game,g,dt,input)){tickAttack(game,dt);return;}
  // A visible guard charge is a committed straight lane. Expert hunters
  // can step diagonally back and aside before committing an attack.
  if(!controlled&&tactical&&levelRank===3&&!g.attack&&!g.dash&&!g.shadowActive&&!g.shadowReform&&!dashProtected(g)&&!goldProtected(g)){
    const charging=team.find(([,p])=>p.guardDash&&ghostCanSee(g,p,game)&&p.floor===g.floor);
    if(charging){
      const [,p]=charging,heading=p.yaw,ux=-Math.sin(heading),uz=-Math.cos(heading),dx=g.x-p.x,dz=g.z-p.z;
      const forward=dx*ux+dz*uz,side=dx*uz-dz*ux;
      if(forward>0&&forward<GUARD_DASH.distance+.65&&Math.abs(side)<.95){
        const pace=RULES.ghostSpeed*boost(g)*noviceSlow(game,g);
        let best=null;
        for(const offset of [.75,-.75,1.15,-1.15,Math.PI/2,-Math.PI/2,.4,-.4,0]){
          const yaw=heading+offset,vx=-Math.sin(yaw)*pace,vz=-Math.cos(yaw)*pace;
          let margin=Infinity,legal=true;
          for(let t=.05;t<=.55;t+=.05){
            const x=g.x+vx*t,z=g.z+vz*t;
            if(!clear(x,z,g.floor,true,true,game)){legal=false;break;}
            const travel=Math.min(GUARD_DASH.distance,GUARD_DASH.speed*t),rx=p.x+ux*travel,rz=p.z+uz*travel;
            margin=Math.min(margin,Math.hypot(x-rx,z-rz));
          }
          if(legal&&(!best||margin>best.margin))best={yaw,margin};
        }
        if(best&&best.margin>.50){g.yaw=best.yaw+Math.PI;move(game,g,{yaw:best.yaw,forward:1,right:0},dt);return;}
      }
    }
  }
  // Bots request the same attack only against a visible, in-range person.
  if(attackReady(g)&&!osmanRecovering(game,g)){
    if(controlled){if(attack)beginAttack(g);}
    else {
      const max=attackRules(g).reach;
      const target=!soloCautious&&(tactical
        ?selectPursuitTarget(game,team,{max,filter:([,p])=>!meleeBarrierBlocked(game,g,p)})
        :team.find(([,p])=>ghostCanSee(g,p,game)&&distance(g,p)<=max));
      // Start reacting to an approaching opponent before they reach the
      // weapon. A warning sighting can never authorize a distant strike.
      const sighting=target||(!soloCautious&&tactical&&team.find(([,p])=>distance(g,p)<max+2&&ghostCanSee(g,p,game)));
      const ready=!tactical||readyToSwing(game,g,sighting);
      if(target&&ready){
        g.yaw=tactical?swingBearing(game,g,target):attackYaw(g,target[1]);
        beginAttack(g);
      }
    }
  }
  const heldSwing=swinging(g);
  if(heldSwing){
    // Move BEFORE impact validation, with the committed attack bearing.
    // The swing preserves the normal walking pace (including
    // back/strafe), but cannot force a door, turn the committed bearing,
    // or travel after recovery begins.
    const bearing=g.attack.yaw, r=attackRules(g);
    g.crouch=false;
    let walking;
    if(controlled&&input)walking={...input,yaw:bearing-Math.PI,crouch:false};
    else if(!controlled){
      const swingFilter=([,p])=>canTrackSwing(g,p,bearing,r)&&ghostCanSee(g,p,game);
      const ahead=tactical?selectPursuitTarget(game,team,{filter:swingFilter}):team.find(swingFilter);
      if(tactical)walking=counterStep(game,g,team);
      if(!walking&&ahead){
        const p=ahead[1],yaw=bearing-Math.PI,d=distance(g,p);
        // Easy AI hesitates before following a target during a swing;
        // hard AI can also step sideways toward a visible evasive player.
        // Everyone still uses exactly the same legal walking speed, locked
        // bearing, range, collision, strike timing and recovery restriction.
        const level=hunterLevel(game,g);
        const hesitant=level.rank===0&&(d>r.reach||(g.attack.phase==="windup"&&g.attack.remaining>r.windup*.4));
        if(!hesitant){
          const dx=p.x-g.x,dz=p.z-g.z;
          walking={yaw,forward:level.rank>=2?(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/d:1,
            right:level.rank>=2?(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/d:0,crouch:false};
        }
      }
    }
    if(walking)move(game,g,walking,Math.min(dt,g.attack.remaining),false,ATTACK_WALK_FACTOR);
  }
  if(hunterDead(g))return;
  const before=g.attack,victim=tickAttack(game,dt);
  if(heldSwing&&!controlled&&tactical&&before!==g.attack)rememberSwing(game,g,before);
  if(victim){applyHunterImpact(game,g,victim,dt);return;}
  if(heldSwing)return;
  if(!controlled&&g.type==="cursedDoll"&&botCursedDoll(game,g,team.some(([,p])=>ghostCanSee(g,p,game))))return;
  // The actual P02 stall reproduces on Normal Warden in Standard Dorm:
  // a visible target across the board prevents ordinary break logic.
  // Use the same already legal approach/break as Evelyn, not extra reach.
  const wardenPallet=g.type==="warden"&&levelRank>=1&&game.dorm?.profileId==="standard"&&
    !game.partner&&Object.keys(game.players).length===4;
  if(!controlled&&(g.type==="doll"&&levelRank>=2||wardenPallet)&&game.romanWalls?.length){
    const decision=botBreakVisiblePallet(game,g,team.filter(([,p])=>ghostCanSee(g,p,game)).map(([,p])=>p));
    if(decision?.breaking)return;
    if(decision?.approach){
      const at=decision.approach,d=distance(g,at),yaw=Math.atan2(g.x-at.x,g.z-at.z),speed=RULES.ghostSpeed*boost(g)*noviceSlow(game,g);
      g.yaw=yaw+Math.PI;move(game,g,{yaw,forward:Math.min(1,d/Math.max(.001,dt*speed)),right:0},dt);return;
    }
  }
  if(!controlled&&game.romanWalls?.length&&!team.some(([,p])=>ghostCanSee(g,p,game))){
    const wall=nearestBreak(game,g);if(wall&&romanBreakRemaining(game,wall)<=1e-8&&beginRomanBreak(game,g,wall.id))return;
  }
  if (controlled) {
    if (input){g.crouch=input.crouch===true;move(game, g, input, dt);}
  } else {
    if(osmanGoal?.portal&&g.floor===osmanGoal.point.floor&&distance(g,osmanGoal.point)<4){
      const goal=osmanGoal.point,d=distance(g,goal);
      if(d>.025){const yaw=Math.atan2(g.x-goal.x,g.z-goal.z);g.yaw=yaw+Math.PI;move(game,g,{yaw,forward:Math.min(1,d/Math.max(.001,dt*RULES.ghostSpeed)),right:0},dt);return;}
    }
    const nearby = tactical?selectPursuitTarget(game,team,{min:1.600001}):team.find(([, p]) => ghostCanSee(g,p,game) && distance(p,g)>1.6);
    // Dash only along a visible target bearing, not toward a hidden player.
    if(!g.search&&!g.recharge&&!soloCautious){
      if(g.type==="warden"&&nearby){
        // Preserve the established solo route difficulty; use the lead in teams and exhibitions.
        const p=nearby[1],bearing=teamHunt(game)||hunterLevel(game,g).rank>=3?tacticalDashYaw(game,p):p.motion>.5&&distance(g,p)>2.1?attackYaw(g,p):null;
        if(bearing!==null){g.yaw=bearing;activate(game,g);}
      }
      else if(g.type==="blackout"&&(nearby||(g.trail&&distance(g,g.trail)<7)))activate(game,g);
    }
    if(dashing(g))return;
    if(game.dorm){
      const speed=RULES.ghostSpeed*boost(g)*noviceSlow(game,g);
      const walk=dormHunt(game,team,dt,speed,osmanGoal?.point);
      if(g.type==="shadow"&&!team.some(([,p])=>ghostCanSee(g,p,game))&&shadowBotTravelEnter(game,g,walk.routeStep,speed))return;
      g.yaw=walk.yaw+Math.PI;
      // Expert Vesper can be blocked by the end of a lowered board
      // without facing the board's nearest interaction point. Turn and
      // break only when the actual local route intersects the settled
      // rectangular deck, using the same player interaction and timing.
      if(g.type==="shadow"&&levelRank===3&&game.dorm.profileId==="standard"&&!game.partner&&
         Object.keys(game.players).length===4){
        const board=botBreakObstructingPallet(game,g,walk);
        if(board?.breaking)return;
        if(board?.approach){
          const at=board.approach,d=distance(g,at),yaw=Math.atan2(g.x-at.x,g.z-at.z);
          g.yaw=yaw+Math.PI;move(game,g,{yaw,forward:Math.min(1,d/Math.max(.001,dt*speed)),right:0},dt);return;
        }
      }
      // Expert Warden can also stop on a now-breakable Roman wall. Use
      // the same real obstructing-leg break that Expert Nox uses.
      if((g.type==="blackout"||g.type==="warden")&&levelRank===3&&game.dorm.profileId==="standard"&&!game.partner&&
        Object.keys(game.players).length===4&&botBreakObstructingRomanWall(game,g,walk))return;
      move(game,g,walk,dt);
    }else{
      const before=osmanState(game)?{...g}:null;
      if(game.hospital){hospitalHunt(game,team,dt,noviceSlow(game,g),osmanGoal?.point);applyNoviceField(game,g);}
      else pursue(game,team,dt,osmanGoal?.point);
      if(before)crossOsmanPortal(game,g,before,{onCross:p=>clearOsmanInteractions(game,p)});
    }
  }
}

// Resolve an already charged final-heart impact. When adrenaline defers
// collapse, this is called at the actual new location, never the old hit point.
function settleFinalHeart(game,target,at,dt=0){
    cancelKairos(game,target);
    const hasTime=practiceTimerPaused(game)||game.seconds>dt;
    if(game.rescuePilot&&canEnterDown(game,target)&&hasTime&&beginDown(game,target,at)){
      scoreCollapse(game,target);
      clearMagician(game,target);recordTeamDownReveal(game,target);
      cancelQuestWork(game,target);delete target.work;animate(target,"caught");
    }else{
      const others=game.rescuePilot&&!potentialHelper(game,target)?Object.values(game.players).filter(p=>p!==target&&p.downed&&!p.eliminated):[];
      loseLife(game,target,at);
      for(const p of others)expireRescue(game,p);
    }
}
function collapseAdrenaline(game,p,at={x:p.x,z:p.z,floor:p.floor,...(game.dorm?{v2:true}:{})}){
    if(!p.adrenalinePending||p.eliminated||p.downed)return false;
    if(p.hospitalHide)leaveHospitalHide(game,p,true);
    if(p.transit&&p.transit.kind!=="lift"){const at0=p.transit.start??p.transit.end;if(at0&&hospitalClear(at0.x,at0.z,at0.floor,game)){p.x=at0.x;p.z=at0.z;p.floor=at0.floor;}p.transit=null;at={...at,x:p.x,z:p.z,floor:p.floor};}
    clearAdrenaline(p);
    settleFinalHeart(game,p,at);
    return true;
}
const vaultImpacts=new WeakMap();
export function clearVaultActivity(p){if(!p)return;vaultImpacts.delete(p);delete p.vault;delete p.breakWall;}
// Latch once, at the host-confirmed transition into escape preparation.
function tickEscapePerks(game){
 if(game.result)return;
 const equipped=hunters(game).filter(g=>g.perk==="hopeExtinguished"&&!g.hopeExtinguished);
 const waiting=Object.values(game.players).filter(p=>p.perk==="secondWind"&&!p.secondWind);
 if(!equipped.length&&!waiting.length)return;
 const ready=game.hospital?hospitalCaseComplete(game.hospital):game.dorm?escapeReady(game):game.stage==="exit";
 if(!ready)return;
 // Consume the opportunity even for standing players. A later down or
 // opening a second route must never grant another rescue.
 for(const p of waiting){
   p.secondWind="spent";
   if(p.escaped||p.eliminated||!p.downed||p.downed.remaining<=0||!finishDown(game,p))continue;
   p.lives=1;
   // Share the existing escape sprint, including AI, footsteps and
   // expiry. No impact, extra heart, rescue credit or hunter stun.
   p.secondWind="active";
   p.injuryTime=HIT_ESCAPE.seconds;
 }
 if(!equipped.length)return;
 for(const g of equipped)g.hopeExtinguished=true;
 game.hopeExtinguished=true; // anonymous, one round-wide sound; no pre-activation loadout leak
}
function settleVaultImpact(game,p){
 const hit=vaultImpacts.get(p);if(!hit||p.vault)return;
 vaultImpacts.delete(p);
 if(p.eliminated||p.downed||game.result)return;
 const at={x:p.x,z:p.z,floor:p.floor,gx:hit.gx,gz:hit.gz,...(game.dorm?{v2:true}:{})};
 if(p.lives>1){p.lives=1;if(!hit.hopeExtinguished)p.hits++;}
 delete p.injuryTime;clearAdrenaline(p);
 p.impactCue={...at,seq:hit.seq,type:hit.type,gyaw:hit.gyaw,age:hit.age,shock:true};
 settleFinalHeart(game,p,at);
}
function applyHunterImpact(game,g,victim,dt){
    const [slot, target] = victim;
    // The cane pulse also uses .echo, but contains a point, not an Osman copy.
    if(target.echo===true){
      resetDevilPatience(g);hitOsmanEcho(game,g,slot,{notify:(p,kind)=>{p.osmanNotice={kind,seq:(p.osmanNotice?.seq||0)+1};}});
      g.delay=HIT_RECOVERY_SECONDS;return;
    }
    if(target.shield>0){blockHitRecovery(g);return;}
    cancelRaven(game,target);
    const shock=target.rescuing!=null;
    const interrupted=!!(target.work||target.questPose||target.repair||target.exitPose||shock);
    interruptFirstAid(game,target,{hit:true});
    cancelPhotoAim(target,true);cancelExitOpening(game,target);
    recordTeamHitReveal(game,target,g);
    const empowered=g.perk==="hopeExtinguished"&&g.hopeExtinguished===true;
    const finalHeart=shock||empowered||(target.lives??RULES.lives)<=1;
    if(finalHeart||target.vault)cancelKairos(game,target);
    const at={x:target.x,z:target.z,floor:target.floor,gx:g.x,gz:g.z,...(game.dorm?{v2:true}:{})};
    if(target.hospitalHide)leaveHospitalHide(game,target,true);
    const pending=!!target.adrenalinePending;
    const recordImpact=()=>{
      scoreImpact(game,g,target,target.vault||empowered||shock?Math.max(1,target.lives??RULES.lives):1);
      if(interrupted)scoreEvent(game,g,"interrupt");
      if(g.attack?.fromDash||g.attack?.rift||g.attack?.charged||g.type==="blackout"&&cloakAttack(g)||g.type==="shadow"&&g.shadowReason==="attack")scoreActiveSkill(game,g);
    };
    // A genuine follow-up strike accelerates the already charged collapse;
    // do not add another catch, heart loss, or rearm the perk.
    if(target.vault){
      if(target.vault.hit){blockHitRecovery(g);return;}
      target.vault.hit=true;
      recordImpact();
      g.catches++;unlockCursedDollHit(game,g);recordFearWitness(game,target);
      vaultImpacts.set(target,{gx:g.x,gz:g.z,seq:g.secondary?-g.attackSeq:g.attackSeq,type:g.type,gyaw:g.yaw,age:g.attack.strikeElapsed||0,hopeExtinguished:empowered});
      if(abortVaultForImpact(game,target))settleVaultImpact(game,target);
    }else if(pending){
      target.impactCue={...at,seq:g.secondary?-g.attackSeq:g.attackSeq,type:g.type,gyaw:g.yaw,age:g.attack.strikeElapsed||0};
      collapseAdrenaline(game,target,at);
    }else{
      recordImpact();
      g.catches++;
      unlockCursedDollHit(game,g);
      recordFearWitness(game,target);
      // Consume both hearts as a single physical impact; the existing
      // final-heart rescue/adrenaline path owns the actual collapse.
      if((shock||empowered)&&target.lives>1){target.lives=1;if(shock&&!empowered)target.hits++;}
      if(!finalHeart)injure(game,target);
      else if(!shock&&downCount(target)<RESCUE_RULES.maxDowns&&adrenalineImpact(target)){
        // Cancel conflicting final-heart jumpscare/camera and ordinary
        // work, but leave the player mobile to find a safer collapse spot.
        cancelQuestWork(game,target);delete target.impactCue;delete target.work;delete target.repair;delete target.guardDash;delete target.injuryTime;
        clearRescue(game,target);clearArchive(target);target.camera=null;
        animate(target,"injured");
      }else{
        target.impactCue={...at,seq:g.secondary?-g.attackSeq:g.attackSeq,type:g.type,gyaw:g.yaw,age:g.attack.strikeElapsed||0,...(shock?{shock:true}:{})};
        settleFinalHeart(game,target,at,dt);
      }
      if(game.result==="lost")game.lastCatch=at;
    }
    // Signal the actual contact even when a vault or adrenaline defers
    // losing the last heart. Blocked and duplicate strikes return above.
    target.hitSeq=(target.hitSeq||0)+1;
    resetDevilPatience(g);
    if(!g.attack?.rift)rewardMovementHit(g);
    // Each physical contact has exactly the ordinary 2.8s wipe. Once it
    // completes, a bot resumes its normal sensory/route decision; no second
    // difficulty-based stationary turn or cooldown follows the animation.
    if(target.downed)rememberBotKnockdown(game,g,at,slot);
    g.rescueRecovery=true;
    clearBeamCharge(game);
    Object.assign(g, { delay: HIT_RECOVERY_SECONDS, beamHold:0, beamRest:0, beamResisting:false, frozen:false, power: 0, victim: null, windup: 0, trail: null, search: null, routeTo: null, destination: null, patrol: 0, roam:null, roamClock:0, noises:[],heard:null });
    delete g.huntRest;
}
// Runs on the solo player or the friend's computer that created the room.
function osmanFinishHooks(game){return {onExit:p=>clearOsmanInteractions(game,p),damage:p=>{
  // Echo hits are temporary. Only the unrecovered image that actually
  // injures a survivor earns a heart, once per affected player.
  const {owner,world}=osmanState(game);
  const interrupted=!!(p.work||p.questPose||p.repair||p.exitPose);
  injure(game,p);
  p.hitSeq=(p.hitSeq||0)+1;
  scoreImpact(game,owner,p,1);
  if(interrupted)scoreEvent(game,owner,"interrupt");
  scoreSkillEpisode(game,owner,"osman:"+world.id);
},notify:(p,kind)=>{p.osmanNotice={kind,seq:(p.osmanNotice?.seq||0)+1};}};}
export function step(game, inputs, dt) {
  if(game.result){for(const h of hunters(game)){clearVelcross(h,{interrupted:false});cancelMalphasCharge(h);}tickMalphasMarks(game,0);clearTaskLinks(game);advanceOsmanWorld(game,Math.max(dt||0,.0001),osmanFinishHooks(game));return;}
  if(!Number.isFinite(dt)||dt<=0)return;
  const waiting=hunters(game).filter(g=>!practiceHunterPaused(game,g)&&waitingToHunt(g));
  const dead=hunters(game).filter(g=>!practiceHunterPaused(game,g)&&hunterDead(g));
  const locked=hunters(game).filter(g=>g.active&&!hunterDead(g)&&g.skillLock>0);
  const deferred=Object.values(game.players).filter(p=>p.adrenalinePending&&!p.eliminated&&!p.downed);
  const buffed=Object.values(game.players).filter(p=>p.teamspiritTime>0).map(p=>[p,p.teamspiritSeq]);
  // Split a larger tick at the boundary rather than starting movement
  // early or delaying the release until the next arbitrary frame.
  const photoWorld=osmanState(game)?.world;
  const boundary=Math.min(Object.values(game.players).some(p=>p.job==="raven"&&!p.eliminated)||hunters(game).some(h=>h.type==="malphas")? .025:Infinity,ravenBoundary(game),windowSealBoundary(game),windowSealBoundary(photoWorld?.snapshot),...hunters(game).map(h=>h.windowSealCooldown).filter(t=>t>1e-8),palletBoundary(game),palletBoundary(photoWorld?.snapshot),osmanBoundary(game),...waiting.map(g=>g.wakeRemaining),...dead.map(g=>g.respawnRemaining).filter(t=>t>0),...locked.map(g=>g.skillLock).filter(t=>t>1e-9),...hunters(game).flatMap(g=>[g.traceChannel?.remaining,g.cursedSwapRemaining,g.velcrossRecovery,g.velcrossRift?.remaining]).filter(t=>t>1e-9),...deferred.map(p=>p.adrenalineTime).filter(t=>t>0),...buffed.map(([p])=>p.teamspiritTime).filter(t=>t>0),...(game.noviceZones||[]).map(z=>z.remaining).filter(t=>t>0),...Object.values(game.players).flatMap(p=>[p.injuryTime,p.guardDaze,p.therapyRemaining,magicianInvisible(p)?p.power:0]).filter(t=>t>1e-9));
  if(Number.isFinite(boundary)&&dt>boundary+1e-9){
    const first=boundary;
    step(game,inputs,first);
    return step(game,inputs,dt-first);
  }
  for(const h of hunters(game)){tickWindowSealCooldown(h,dt);tickMalphasMinor(h,dt);}
  tickTaskLinks(game,dt,{phase:"start"});
  tickTherapy(game,dt);tickMagicianDecoys(game,dt);
  tickCursedDolls(game,dt);
  tickTeamHitReveal(game,dt);
  tickQuestCompletions(game,Math.min(dt,Math.max(0,game.seconds)));
  for(const g of hunters(game))if(g.active&&g.wakeRemaining)g.wakeRemaining=0;
  if(game.hospital&&!practiceTimerPaused(game))game.elapsedPlay=(game.elapsedPlay||0)+Math.min(dt,Math.max(0,game.seconds));
  if(game.hospital)tickHospitalLifts(game,dt);
  // Advance existing swings only. Resolve contact at the end of this
  // exact movement slice, with independent real and photo-world boards.
  const photoDue=photoWorld&&withOsmanMap(game,photoWorld.id,()=>{
    if(game.hospital)tickHospitalLifts(game,dt);
    tickRoomDoor(game,dt);return tickRomanWalls(game,dt,true);
  });
  tickTeam(game,dt);tickKairos(game);tickMalphasMarks(game,dt);
  const due=tickRomanWalls(game,dt,true);
  tickRoomDoor(game,dt);for(const g of hunters(game))asHunter(game,g,()=>ageGhostInteraction(game,dt));
  for(const [slot,player] of Object.entries(game.players)){
    const outcome=withOsmanMap(game,player,()=>{
      applyMalphasMarks(game,player);
      const visible=(h,p)=>h.slot==null?ghostCanSee(h,p,game):hunterVisible(h,p,game,hunterLens(game,h));
      const seen=beforePriceMovement(game,player,hunters(game),visible);
      const outcome=stepSurvivor(game,inputs,dt,slot,player);
      afterPriceMovement(game,player,seen,visible);applyMalphasMarks(game,player);return outcome;
    });
    // Use the whole last slice of the post-hit boost before expiring it. Hunters
    // and photo damage resolve later, so fresh hits keep all three seconds.
    if(player.injuryTime>0){
      player.injuryTime-=dt;
      if(player.injuryTime<=1e-9){
        delete player.injuryTime;
        if(player.secondWind==="active")player.secondWind="spent";
        if(!player.guardDash)player.running=false;
      }
    }
    if(outcome==="stop"){advanceOsmanWorld(game,dt,osmanFinishHooks(game));return;}
  }
  tickEscapePerks(game);
  // Apply the current legal look before checking beams, so turning away
  // this very frame breaks the two-second charge. Committed attacks and
  // dashes keep their locked direction and frozen ghosts cannot turn.
  for(const g of hunters(game))asHunter(game,g,()=>{
  const look=game.ghost.slot!==null&&inputs[game.ghost.slot],hunter=game.ghost;
  if(look&&hunter.active&&!hunter.delay&&!hunter.stun&&!hunter.frozen&&!hunter.osmanPhoto&&!swinging(hunter)&&!dashing(hunter)&&Number.isFinite(look.yaw))hunter.yaw=look.yaw+Math.PI;
  });
  // Torch stays on during Blackout cloak, but only a valid beam target
  // incurs extra battery drain.
  const elapsed = Math.max(0, Math.min(dt, game.seconds));
  for (const p of Object.values(game.players)) {
    if (p.eliminated || p.downed || p.hidden || watching(p)) continue;
    const litSeconds = elapsed;
    let factor=RULES.flashlightDrain;
    for(const g of hunters(game))asHunter(game,g,()=>{
      if(!beamQuotaAllows(game,p)||!beamHits(game,p)||distance(g,p)>RULES.flashlightStunReach||!ghostPhysicalSight(g,p,game))return;
      if(beamCanStun(game,p))cancelRescueShield(p);
      factor=Math.max(factor,RULES.flashlightGhostDrain*(g.perk==="drain"&&g.frozen?1.3:1));
    });
    drainLight(p, litSeconds*batteryMultiplier(p)*factor);
  }
  for(const g of hunters(game))if(!game.result)asHunter(game,g,()=>withOsmanMap(game,g,()=>{tickHunterMinor(g,elapsed);
    const visible=(h,p)=>h.slot==null?ghostCanSee(h,p,game):hunterVisible(h,p,game,hunterLens(game,h));
    observeDeception(game,g,visible);tickHunter(game,inputs,dt);
    trackDevilPatience(game,g,elapsed,visible,h=>{
      if(h.type==="cursedDoll")return reduceCursedDollCooldown(game,h,.25);
      if(h.type==="osman")return reduceOsmanCooldown(game,h,.25);
      const field=h.type==="malphas"&&(h.malphasChargeCooldown||0)>(h.recharge||0)?"malphasChargeCooldown":"recharge";
      if(!(h[field]>1e-9))return false;h[field]*=.75;return true;
    });}));
  for(const p of Object.values(game.players))finishRavenSlice(game,p);
  settlePallets(game,due);
  if(photoDue)withOsmanMap(game,photoWorld.id,()=>settlePallets(game,photoDue));
  for(const g of hunters(game))if(!game.result)asHunter(game,g,()=>withOsmanMap(game,g,()=>trackHunterMinor(game,g,(h,p)=>h.slot==null?ghostCanSee(h,p,game):hunterVisible(h,p,game,hunterLens(game,h)),(h,w)=>sight(h,{...w,v2:h.v2},game))));
  if(tickScoreChase(game,elapsed,(h,p)=>samePhotoDimension(h,p)&&withOsmanMap(game,h,
    ()=>h.slot==null?ghostCanSee(h,p,game):hunterVisible(h,p,game)))){
    for(const p of Object.values(game.players))scoreEchoEffect(game,p);
  }
  if(!practiceTimerPaused(game))game.seconds = Math.max(0, game.seconds - dt);
  if((game.seconds>0||practiceTimerPaused(game))&&!game.result)tickFirstAid(game,practiceTimerPaused(game)?dt:elapsed);
  if (game.seconds === 0 && !game.result&&!practiceTimerPaused(game)) {
    const result=hasEscapes(game) ? "won" : "lost";
    finishRound(game,result,result==="lost"?"timeout":undefined);
  }
  if(!game.result){tickRescue(game,elapsed,p=>expireRescue(game,p));tickQuestWork(game,elapsed);tickInactivity(game,elapsed);}
  if(game.dorm)tickDorm(game,dt);
  else if(!game.hospital)tickHaunts(game,elapsed);
  tickEscapePerks(game);
  tickTaskLinks(game,0,{phase:"finish"});
  if(!game.result)tickBloodTrails(game,elapsed);
  tickTeamSanity(game,elapsed);
  for(const g of hunters(game))tickNoxAutoVeil(game,g,elapsed);
  tickHeartbeat(game,elapsed);
  tickNoviceZones(game,elapsed);
  for(const g of waiting){
    g.wakeRemaining=Math.max(0,g.wakeRemaining-dt);
    if(g.wakeRemaining<=1e-9){g.wakeRemaining=0;g.active=true;}
  }
  // A lethal hit starts a fresh full 10-second timer at this tick; only
  // hunters already dead at slice entry accrue respawn time.
  for(const g of dead)tickHunterRespawn(game,g,dt);
  for(const g of locked)if(g.active&&!hunterDead(g))tickHunterSkillLock(g,dt);
  // Fresh effects start at the impact tick; only already-active effects
  // accrue elapsed time in this slice. No last-frame early collapse or boost loss.
  for(const p of deferred)if(p.adrenalinePending&&!p.eliminated&&!p.downed&&!game.result){
    p.adrenalineTime=Math.max(0,p.adrenalineTime-dt);
    if(p.adrenalineTime<=1e-9)collapseAdrenaline(game,p);
  }
  for(const [p,seq] of buffed)if(!p.eliminated&&p.teamspiritSeq===seq){
    p.teamspiritTime=Math.max(0,p.teamspiritTime-dt);if(p.teamspiritTime<=1e-9)p.teamspiritTime=0;
  }
  updateInstinct(game);
  advanceOsmanWorld(game,dt,osmanFinishHooks(game));
  tickKairos(game);
  if(game.result){for(const h of hunters(game)){clearVelcross(h,{interrupted:false});cancelMalphasCharge(h);}tickMalphasMarks(game,0);}
}
function stepSurvivor(game,inputs,dt,slot,player){
    if(hunters(game).some(h=>h.type==="malphas"))rememberMalphasViewer(player,inputs[slot]);
    const ravenWasBusy=player.job==="raven"&&(player.rescuing!=null||player.firstAidPose||player.vault||player.transit||player.work||player.questPose||player.repair||player.exitPose);
    const inside=photoDimension(player)>0;
    const intent=inputs[slot]?.taskLink;if(intent){delete inputs[slot].taskLink;if(!player.bot&&!inside)handleTaskLinkInput(game,player,intent);}
    if(practiceHumanPaused(game,player)){
      // Suspend the bot's decisions, not its physical responses to the
      // trainee. Existing shield/skill/injury timers still expire, while
      // a real player may attack or rescue the stationary target.
      if(!player.eliminated){tickHumanPerk(player,dt,game.installed>=2);player.shield=Math.max(0,(player.shield||0)-dt);tickRescueShield(player,dt);tickPower(player,dt);tickAnimation(player,dt);}
      player.motion=player.motionX=player.motionZ=0;player.running=false;player.light=false;
      cancelPhotoAim(player,true);cancelExitOpening(game,player);cancelQuestWork(game,player);delete player.work;delete player.repair;delete player.rescuing;if(player.downed)delete player.downed.self;return;
    }
    if(!player.eliminated)tickHumanPerk(player,dt,game.installed>=2);
    if (player.eliminated || player.downed) {
      clearMagician(game,player);delete player.guardDaze;delete player.guardDash;
      interruptFirstAid(game,player);
      cancelPhotoAim(player,true);cancelExitOpening(game,player);cancelQuestWork(game,player);delete player.work;delete player.repair;
      const input = inputs[slot];
      // A downed survivor may crawl slowly on the current floor, never
      // use objects, hide or force a stair transition. Do not
      // accelerate or reset the existing rescue deadline.
      if(player.downed){
        // A downed body inside a moving cabin is still a physical rider.
        // Its rescue clock continues, but crawling cannot enter the shaft.
        if(player.transit?.kind==="lift"){delete player.downed.self;tickTravel(player,input,dt,game);return;}
        tickAnimation(player,dt);tickPower(player,dt);player.running=false;player.crouch=false;player.motion=player.motionX=player.motionZ=0;
        let crawlInput=input;
        const moving=!!input&&Math.hypot(input.forward||0,input.right||0)>.05;
        if(moving)delete player.downed.self;
        else if(input?.use==="self:toggle")toggleSelfRevive(game,player);
        if(player.bot&&!player.downed.helper&&canStartSelfRevive(game,player)){
          player.downed.self=true;crawlInput=null;
        }
        if(player.bot&&!player.downed.helper&&!player.downed.self){
          const ally=Object.values(game.players).filter(q=>standing(q)&&q.floor===player.floor&&distance(player,q)>1.4&&distance(player,q)<6&&sight(player,q,game)).sort((a,b)=>distance(player,a)-distance(player,b))[0];
          if(ally)crawlInput={yaw:Math.atan2(player.x-ally.x,player.z-ally.z),pitch:0,forward:1,right:0};
        }
        if(!player.downed.self&&crawlInput&&Number.isFinite(crawlInput.yaw)&&Number.isFinite(crawlInput.forward)&&Number.isFinite(crawlInput.right)){
          const old={x:player.x,z:player.z,floor:player.floor};
          player.yaw=crawlInput.yaw;player.pitch=Number.isFinite(crawlInput.pitch)?crawlInput.pitch:0;
          move(game,player,{yaw:player.yaw,forward:crawlInput.forward,right:crawlInput.right},dt,true);
          if(player.floor!==old.floor)Object.assign(player,old);
          player.motion=Math.hypot(player.x-old.x,player.z-old.z)/Math.max(dt,.0001);
          player.motionX=(player.x-old.x)/Math.max(dt,.0001);player.motionZ=(player.z-old.z)/Math.max(dt,.0001);
          if(player.motion>.12)recordListenActivity(game,player,"movement");
        }
      }
      // Consume all stale action taps even if the downed/removed player
      // tries to send malicious inventory or skill input.
      if (input) input.use = input.ward = input.skill = input.drop = input.channel = false;
      return;
    }
    player.shield = Math.max(0, player.shield - dt);tickRescueShield(player,dt);
    player.running = false;player.crouch=false;
    player.motion=player.motionX=player.motionZ=0;
    player.noiseWait=Math.max(0,(player.noiseWait||0)-dt);
    tickAnimation(player,dt);
    tickPower(player, dt);
    if(tickGuardDaze(player,dt)){
      interruptFirstAid(game,player);
      cancelExitOpening(game,player);cancelQuestWork(game,player);delete player.repair;
      const stale=inputs[slot];if(stale){stale.use=stale.ward=stale.skill=stale.drop=stale.channel=false;delete stale.work;}
      return;
    }
    if(player.ravenStagger>0||tickRavenMovement(game,player,dt)){
      if(player.ravenStagger>0)player.ravenStagger=Math.max(0,player.ravenStagger-dt);
      const stale=inputs[slot];if(stale){stale.use=stale.ward=stale.skill=stale.drop=stale.channel=false;delete stale.work;}
      return;
    }
    if(player.vault){
      if(inputs[slot]){inputs[slot].use=inputs[slot].ward=inputs[slot].skill=inputs[slot].drop=inputs[slot].channel=false;delete inputs[slot].work;}
      tickVault(game,player,dt);settleVaultImpact(game,player);return;
    }
    if(tickTravel(player,inputs[slot],dt,game)){interruptFirstAid(game,player);cancelPhotoAim(player,true);cancelExitOpening(game,player);cancelQuestWork(game,player);return;}
    let input = player.bot ? recentWalk(game,player,markDormBotIntent)??(game.dorm?dormSurvivor(game,player,dt):game.hospital?hospitalBotInput(game,slot,player,dt):survivorInput(game,slot,player,dt,RULES)) : inputs[slot];
    if(player.bot){
      const goal=osmanSurvivorGoal(game,slot,player);
      if(goal?.protect)input={yaw:player.yaw,pitch:0,forward:0,right:0,light:false,photoProtect:true};
      else if(goal?.point){
        const q=goal.point,d=distance(player,q);
        if(goal.portal&&player.floor===q.floor&&d<4){
          const yaw=Math.atan2(player.x-q.x,player.z-q.z);input={yaw,pitch:0,forward:Math.min(1,d/Math.max(.001,dt*RULES.walk*boost(player))),right:0,light:false};
        }else if(game.dorm)input={...dormNavigateInput(game,player,q,dt),light:false};
        else if(game.hospital)input=hospitalNavigateInput(game,player,q,dt);
        else if(player.floor===q.floor){const yaw=Math.atan2(player.x-q.x,player.z-q.z);input={yaw,pitch:0,forward:Math.min(1,d/Math.max(.001,dt*RULES.walk)),right:0,light:false};}
      }else if(inside&&!goal?.evade)input={yaw:player.yaw,pitch:player.pitch,forward:0,right:0};
    }
    if(player.bot&&!inside){input=safeStrikeFollowthrough(game,player,input,dt);input=avoidVisibleDollSwap(game,player,input);}
    if(player.job==="engineer"&&!inside){if(player.bot)taskLinkBotEngineer(game,player,input);else taskLinkHumanEngineer(game,player,input);}
    // Movement intent interrupts assistance even when a collider prevents travel.
    // Looking around alone is not movement. Do not start again from a stale tap.
    if(input&&Math.hypot(input.forward||0,input.right||0)>.05){
      if(player.rescuing!=null){delete player.rescuing;if(input.use===true)input.use=false;}
    }else if(player.rescuing!=null&&(input?.skill||input?.ward||input?.drop||typeof input?.use==="string")){
      delete player.rescuing;
    }
    input=aidBotInput(game,player,input);
    const treating=firstAidInput(game,player,input);
    if(treating){cancelExitOpening(game,player);cancelQuestWork(game,player);cancelPhotoAim(player);delete player.work;delete player.repair;delete player.rescuing;if(input){input.use=input.ward=input.skill=input.drop=input.channel=false;delete input.work;}}
    // Tap on the same proximity warning the player receives. Don't make
    // noise while hidden or override a ward, rescue or timed interaction.
    if(player.bot&&(game.dorm||game.hospital)&&player.job==="blind"&&!player.recharge&&input&&!input.use&&!input.ward&&
       !input.drop&&!player.work&&!player.questPose&&!player.exitPose&&player.rescuing==null&&!treating&&nearGhostSignal(game,player).active)input.skill=true;
    if(player.bot&&player.job==="journalist")input=journalistBotAim(game,player,input);
    if(player.bot&&player.job==="raven"&&!ravenWasBusy&&!treating)input=ravenBotInput(game,player,input,dt);
    if(player.bot&&(therapyBotReady(game,player,input)||(!game.dorm&&!game.hospital&&magicianBotReady(game,player,input))||kairosBotReady(game,player,input)))input.skill=true;
    if(player.adrenalinePending&&input){input.use=input.channel=false;delete input.work;}
    if(player.bot)recordBot(player,input);
    const opening=!inside&&tickExitOpening(game,player,input,dt);
    if(input?.use==="exit:cancel")input.use=false;
    if(opening){cancelPhotoAim(player);recordListenActivity(game,player,"repair");}
    if(game.dorm&&!inside){
      tickWork(game,player,input,dt,slot);
      if(game.result){cancelPhotoAim(player);return "stop";}
      if(player.eliminated){cancelPhotoAim(player,true);return;} // an individual escape ends this actor’s tick
    }
    const previousCamera=player.camera, previousHidden=player.hidden;
    const questMove=player.questPose&&input&&(Math.hypot(input.forward||0,input.right||0)>.12||input.skill||input.ward||input.drop);
    if(questMove){
      cancelQuestWork(game,player);
      // A move plus a stale quest tap is a cancel, not a fresh checkpoint.
      if(typeof input.use==="string"&&input.use.startsWith("quest:"))input.use=false;
    }
    if (updateCamera(game, player, input, dt) || updateHiding(player, input, dt, game) || !input) {
      if(!input)tickPhotoAim(game,player,undefined,dt);else cancelPhotoAim(player);cancelQuestWork(game,player);delete player.repair;
      if(previousCamera!=null&&player.camera!==previousCamera){recordListenActivity(game,player,"camera");if(player.camera==null)animate(player,"stopCamera");}
      if(previousHidden&&!player.hidden){recordListenActivity(game,player,"leave");animate(player,"leave");}
      return;
    }
    input.channel = false;player.crouch=input.crouch===true;
    // A packet from the previous life must not turn the torch back on.
    // Older input producers can re-arm by sending an explicit off state.
    const sameLife = input.lightLife === lightEpoch(player);
    if (sameLife || input.lightLife == null && !input.light) player.lightAwaitOff = false;
    const torchAllowed = player.bot || (input.lightLife == null ? !player.lightAwaitOff : sameLife);
    const oldLight=player.light;
    Object.assign(player, { yaw: input.yaw, pitch: input.pitch, light: torchAllowed && !!input.light && canIlluminate(player) });
    if(oldLight!==player.light)recordListenActivity(game,player,"light");
    if(input.use==="roman:place"){
      input.use=false;
      const placed=placeRomanWall(game,player,input.yaw);if(player.job==="roman")player.romanResult={seq:(player.romanResult?.seq||0)+1,ok:placed};
      if(placed){animate(player,"romanBuild");emitNoise(game,player,"device",{slot});recordListenActivity(game,player,"skill");}
    }else if(typeof input.use==="string"&&/^pallet:[1-9][0-9]*$/.test(input.use)){
      const id=Number(input.use.split(":")[1]);input.use=false;
      if(dropPallet(game,player,id,input.yaw)){
        animate(player,"pallet");emitNoise(game,player,"device",{slot});recordListenActivity(game,player,"device");
        return;
      }
    }else if(typeof input.use==="string"&&/^vault:[1-9][0-9]*$/.test(input.use)){
      const id=Number(input.use.split(":")[1]);input.use=false;
      if(beginVault(game,player,id,input.yaw)){cancelQuestWork(game,player);cancelPhotoAim(player,true);delete player.work;delete player.repair;return;}
    }
    if(player.bot&&player.job==="roman"&&botRomanWall(game,player)){animate(player,"romanBuild");emitNoise(game,player,"device",{slot});}
    if (input.skill) {
      input.skill = false;
      if(player.job==="raven"){
        if(!ravenWasBusy&&!input.use&&!input.ward&&!input.drop&&pressRaven(game,player,input)){
          animate(player,"ravenDodge");recordListenActivity(game,player,"skill");emitNoise(game,player,"run",{slot});
          tickRavenMovement(game,player,dt);
          input.use=input.ward=input.drop=input.channel=false;delete input.work;return;
        }
      }else if(player.job==="kairos"){
        const action=pressKairos(game,player,{
          onArm:p=>{animate(p,"kairosArm");recordListenActivity(game,p,"skill");emitNoise(game,p,"device",{slot});},
          beforeRewind:p=>{cancelExitOpening(game,p);cancelQuestWork(game,p);interruptFirstAid(game,p);clearRescue(game,p);clearArchive(p);delete p.work;delete p.repair;},
          onRewind:(p,result)=>{animate(p,"kairosRewind");recordListenActivity(game,p,"skill");emitNoise(game,p,"device",{slot});if(result.healed)scoreEvent(game,p,"skill");}
        });
        if(action==="rewound"){input.forward=input.right=0;input.use=input.ward=input.drop=input.channel=false;delete input.work;return;}
      }else {
      const oldPower=player.power;
      activate(game, player);
      if(player.power>oldPower){recordListenActivity(game,player,"skill");animate(player,"skill");if(player.job!=="blind"&&player.job!=="runner"&&player.job!=="magician")emitNoise(game,player,"skill",{slot});}
      }
    }
    const { x, z } = player;const originalWorld=photoDimension(player);
    const guardDashing=tickGuardDash(game,player,dt);if(guardDashing)player.crouch=false;
    if(!guardDashing)move(game, player, input, dt);
    if(photoDimension(player)!==originalWorld)return;
    if(player.vault){input.use=input.ward=input.drop=false;delete player.repair;cancelQuestWork(game,player);return;}
    if(player.transit){cancelPhotoAim(player,true);return;}
    if(tickPhotoAim(game,player,input,dt,{stun:(g,seconds)=>asHunter(game,g,()=>stunGhost(game,seconds)),onPhoto:()=>{scoreEvent(game,player,"skill");recordListenActivity(game,player,"skill");emitNoise(game,player,"device",{slot});animate(player,"photo");}}))input.skill=false;
    const travel=Math.hypot(player.x-x,player.z-z);
    player.motion=travel/Math.max(dt,.0001);
    player.motionX=(player.x-x)/Math.max(dt,.0001);player.motionZ=(player.z-z)/Math.max(dt,.0001);
    if(player.motion>.12)recordListenActivity(game,player,"movement");
    if(game.rescuePilot)recordRescueMovement(player,travel);
    player.running = travel>0 && (guardDashing || (player.injuryTime>0 && !player.crouch));
    if(player.motion>.12 && !player.noiseWait && !(player.job==="runner"&&player.power&&!player.running)){
      if(game.hospital&&player.floor===B){
        const plan=hospitalPlan(game.hospital,B),pool=plan.pools.find(q=>distance(q,player)<1.95);
        const car=plan.props.find(q=>q.alarm&&Math.abs(q.x-player.x)<1.54&&Math.abs(q.z-player.z)<2.87);
        const alarm=car&&(game.hospital.alarms[car.x+","+car.z]??Infinity)>=game.seconds+8;
        if(pool||alarm){
          if(alarm)game.hospital.alarms[car.x+","+car.z]=game.seconds;
          game.hospital.last={kind:alarm?"alarm":"water",x:player.x,z:player.z,floor:B};
          game.hospital.event=(game.hospital.event||0)+1;
          emitNoise(game,player,alarm?"bell":"device",{slot});
        }
      }
      emitNoise(game,player,player.running?"run":"walk",{slot});
      if(game.dorm)floorNoise(game,player,slot);
      player.noiseWait=player.crouch?.72:player.running?.29:.44;
    }
    if(guardDashing){input.use=input.ward=input.drop=false;delete player.repair;return;}
    if (input.drop&&!inside) {
      if(dropItem(game, player, input.drop)){recordListenActivity(game,player,"drop");animate(player,"drop");emitNoise(game,player,"drop",{slot});}
      input.drop = input.use = input.ward = false;
    }
    if (input.ward) {
      const requested = input.ward;
      input.ward = false;
      const hit=hunters(game).filter(g=>canWard(player,g,game)).sort((a,b)=>distance(player,a)-distance(player,b))[0];
      if(spendWard(player,requested)){
        cancelRescueShield(player);
        recordListenActivity(game,player,"ward");animate(player,"ward");
        player.wardSeq=(player.wardSeq||0)+1;
        player.wardHit=!!hit&&asHunter(game,hit,()=>stunGhost(game,RULES.wardTime)&&damageHunter(game,hit,1));
        if(player.wardHit)scoreEvent(game,player,"stop");
      }
    }
    let use=input.use;input.use=false;
    if(inside){
      protectOsmanEcho(game,slot,dt,input.photoProtect===true&&Math.hypot(input.forward||0,input.right||0)<.12);
      if(use){const action=actionAt(game,player);if(!["roomDoor","roomLight","door","switch","lift","liftCall","ramp","vent","hide","leave","rescue","push","curtain","cart","toggle","vault"].includes(action?.kind))use=false;}
    }
    if(!inside&&!game.questEnabled&&(game.hospital||game.humanPerksEnabled)){
      const panelAction=player.repair||use?actionAt(game,player):null;
      const ids=panelAction?.kind==="panel"?panelAction.items.map(item=>item.id).join(","):null;
      const stationary=Math.hypot(input.forward||0,input.right||0)<.12&&travel<.025;
      let done=false;
      if(player.repair){
        if(!ids||ids!==player.repair.ids||!stationary)delete player.repair;
        else{
          recordListenActivity(game,player,"repair");player.repair.remaining=Math.max(0,player.repair.remaining-dt);
          if(player.repair.remaining<=1e-9){delete player.repair;use=true;done=true;}
          else use=false;
        }
      }
      if(!done&&use===true&&ids){
        // The tap begins a real timed install, and never consumes an item
        // before the host checks the same location and inventory at completion.
        if(stationary){const total=2;recordListenActivity(game,player,"repair");player.repair={remaining:total,total,ids};animate(player,"panel");}
        use=false;
      }
    }
    if (use) {
      const beforeQuest=player.questPose?.phase;
      const action=interact(game, player, use);
      if(action?.kind==="rescue"){cancelQuestWork(game,player);if(Math.hypot(input.forward||0,input.right||0)>.05)delete player.rescuing;}
      if(player.questPose&&beforeQuest!==player.questPose.phase){
        recordListenActivity(game,player,"repair");
        // Accepted work input produces the bounded questWork cue in the
        // host checkpoint adapter, not a long-range generic device pulse.
      }
      if(action&&action.kind!=="locked")recordListenActivity(game,player,action.kind);
      notifyDrawerHaunt(game,slot,action);
      notifyNoteHaunt(game,slot,action);
      const noise=game.hospital&&(action?.kind==="glass"||action?.kind==="escape")?"bell":
        game.hospital&&["task","switch","camera","push","door","curtain","unlock"].includes(action?.kind)?"device":actionNoise(action?.kind);
      if(noise)emitNoise(game,player,noise,{slot});
      if (game.result) return "stop";
    }
    if(player.questPose)recordListenActivity(game,player,"repair");
}
function tickHunter(game,inputs,dt){
  const trainingGhost=game.ghost;
  const intent=trainingGhost.slot!=null&&inputs[trainingGhost.slot]?.taskLink;if(intent){delete inputs[trainingGhost.slot].taskLink;handleTaskLinkInput(game,trainingGhost,intent);}
  if(practiceHunterPaused(game,trainingGhost)){
    discardRiftActions(trainingGhost.slot!=null&&inputs[trainingGhost.slot]);discardMalphasActions(trainingGhost.slot!=null&&inputs[trainingGhost.slot]);cancelMalphasCharge(trainingGhost);
    if(trainingGhost.cursedSwapRemaining)cancelCursedSwap(game,trainingGhost);
    // A stationary dummy still reacts to the player's real attacks, ward,
    // holy circle and uninterrupted flashlight. It never makes an AI
    // decision, attack, movement, interaction or automatic respawn here.
    if(trainingGhost.practiceAbsent)return;
    applyNoviceField(game,trainingGhost);
    if(hunterDead(trainingGhost))return;
    tickPower(trainingGhost,dt);tickMalphasCooldown(trainingGhost,dt);interruptVelcrossDash(trainingGhost);tickVelcrossTimers(trainingGhost,dt);tickPerks(trainingGhost,dt);ageNoise(trainingGhost,dt);
    trainingGhost.delay=Math.max(0,(trainingGhost.delay||0)-dt);
    const previous=trainingGhost.stun||0;trainingGhost.stun=Math.max(0,previous-dt);
    trainingGhost.stunRest=previous>0&&!trainingGhost.stun?1:Math.max(0,(trainingGhost.stunRest||0)-dt);
    tickBeamStop(game,dt,p=>beamCanStun(game,p));
    trainingGhost.motion=trainingGhost.motionX=trainingGhost.motionZ=0;return;
  }
  applyNoviceField(game,game.ghost);
  if(hunterDead(game.ghost)){
    discardRiftActions(game.ghost.slot!=null&&inputs[game.ghost.slot]);discardMalphasActions(game.ghost.slot!=null&&inputs[game.ghost.slot]);cancelMalphasCharge(game.ghost);
    clearVelcross(game.ghost,{interrupted:false});
    if(photoDimension(game.ghost))returnOsmanActor(game,game.ghost,{onExit:p=>clearOsmanInteractions(game,p)});
    if(game.ghost.cursedSwapRemaining)cancelCursedSwap(game,game.ghost);
    const input=game.ghost.slot!=null&&inputs[game.ghost.slot];
    if(input){input.use=input.ward=input.skill=input.drop=input.channel=input.attack=input.perk=false;delete input.trace;if(input.dollAction)cursedDollAction(game,game.ghost,input.dollAction);delete input.dollAction;}
    return;
  }
  const gx=game.ghost.x,gz=game.ghost.z,traceSeq=game.ghost.traceArrivalSeq,swapSeq=game.ghost.cursedSwapSeq;
  haunt(game, inputs, dt);
  if(hunterDead(game.ghost)||traceSeq!==game.ghost.traceArrivalSeq||swapSeq!==game.ghost.cursedSwapSeq)return;
  game.ghost.cloakStepAge=Math.max(0,(game.ghost.cloakStepAge||0)-dt);
  if(game.ghost.active&&!game.ghost.delay&&!game.ghost.stun&&!game.ghost.frozen){
    const g=game.ghost;g.cloakTravel=(g.cloakTravel||0)+Math.hypot(g.x-gx,g.z-gz);
    if(g.cloakTravel>=.8){g.cloakTravel%=.8;g.cloakStep=(g.cloakStep||0)+1;g.cloakStepAge=.35;}
  }else game.ghost.cloakTravel=0;
  const ghostTravel=Math.hypot(game.ghost.x-gx,game.ghost.z-gz);
  game.ghost.motion=game.ghost.delay||game.ghost.stun||game.ghost.frozen||ghostTravel>20*dt ? 0 : ghostTravel/Math.max(dt,.0001);
  // Measured host travel (including lateral/back movement) drives the Warden rig.
  const travel=game.ghost.motion > 0;
  game.ghost.motionX=travel?(game.ghost.x-gx)/Math.max(dt,.0001):0;
  game.ghost.motionZ=travel?(game.ghost.z-gz)/Math.max(dt,.0001):0;
}
