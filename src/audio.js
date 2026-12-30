import {taskLinkView} from "./task-link.js";
import {ownTaskLinkAudio,taskLinkSoundCues} from "./task-link-audio.js";
import { heartbeatBpm, heartbeatCrossing, HEARTBEAT_SECOND_PHASE } from "./heartbeat.js";
import { plans } from "./dorm-plan.js";
import { waitingToHunt } from "./hunt-start.js";
import { distance, roomsOn } from "./floor.js";
import { nearDoor, audibleDoors } from "./room-door.js";
import { SCORE_SECONDS, composeScore } from "./music-box.js";
import { questAudioBand, questAudioCue } from "./quest-motion.js";
import { EXIT_AUDIO_ROUTES, EXIT_NOISE_INTERVAL, EXIT_FLARE_KIND, EXIT_FLARE_AT, canonicalExitAudioId, exitNoiseKind, exitSoundRecipe, exitNoiseProfile, exitAcoustics } from "./exit-opening-audio.js";
export { composeScore } from "./music-box.js";
// Procedural audio and the original music-box score; no downloads.
const scoreCache = new Map();
const FOOTSTEP_PLAYBACK_GAIN=.5; // Other audible footsteps only; not world noise or detection.
const SELF_FOOTSTEP_PLAYBACK_GAIN=FOOTSTEP_PLAYBACK_GAIN*.2; // Own walk/run another 80% quieter.

// Capture only fields needed for local presentation. Never persist audio
// choices in shared gameplay state, predict an interaction, or touch AI rules.
export function audioSnapshot(game, actor, {ghost=false,scare=0}={}) {
  const foes=ghost?[actor]:[game.ghost,game.partner].filter(Boolean);
  return {
    roomLightMask:game.roomLights,therapyMutedLightBits:game.therapyMutedLightBits||0,nearbyLightBits:(game.hospital?[]:game.dorm?plans[actor.floor].doors.filter(r=>distance(actor,r)<6):roomsOn(actor.floor).filter(r=>distance(actor,{x:r.wing+r.side*2.18,z:r.z+1.22,floor:actor.floor})<6)).reduce((m,r)=>m|(1<<(r.number>=300?r.number-301:r.number-201+12)),0),
    nearbyDoors:audibleDoors(game,actor),roomDoorSeq:game.roomDoor?.seq||0,roomDoorEvent:game.roomDoor?.event,roomDoorMuted:!!game.roomDoor?.therapyMuted,roomDoorAudible:!game.dorm&&nearDoor(actor,9),
    ghost, hopeExtinguished:!!game.hopeExtinguished, linkAudio:ownTaskLinkAudio(game,actor,ghost,taskLinkView), huntActive:foes.some(g=>!!g.active), huntWaiting:foes.every(g=>waitingToHunt(g)), skill:actor.job || actor.type, power:actor.power||0,photoSeq:actor.photoSeq||0,questWork:ghost?null:questAudioBand(actor.questPose),
    heard:ghost?(actor.heard?.ttl||0):0, stun:Math.max(0,...foes.map(g=>g.stun||0)),
    hits:ghost?actor.catches||0:actor.hits||0,
    downed:!!(!ghost&&actor.downed),hidden:ghost?0:actor.hidden||0, ejections:actor.ejections||0, scare,
    items:ghost?[]:(actor.items||[]).map(i=>({id:i.id,type:i.type})),
    drops:game.drops.map(d=>d.item.id), camera:ghost?null:actor.camera??null,
    dorm:!!game.dorm,stage:game.stage, taken:game.fuses.filter(f=>f.taken).length,
    installed:game.installed||0,sent:game.sent.filter(Boolean).length,
    found:game.found.filter(Boolean).length, water:game.water.filter(Boolean).length,
    rung:game.rung||0, mistakes:game.mistakes||0, notes:game.notes.filter(Boolean).length,clues:game.investigation?.records.length||0,
    storageMoves:game.storageMoves||0, drawers:game.drawers||0, lowerDrawers:game.lowerDrawers||0,
    cupboards:game.cupboards||0, files:[...(game.files||[])],
  };
}

export function gameSoundCues(previous, next) {
  if (!previous || !next) return [];
  const cues=new Set(), add=cue=>cues.add(cue);
  if(previous.huntWaiting&&next.huntActive)add("wake");
  if(!previous.hopeExtinguished&&next.hopeExtinguished)add("hopeExtinguished");
  if(next.power>previous.power){
    add(({runner:"skillRunner",medic:"skillMedic",guard:"skillGuard",psychologist:"skillPsychologist",magician:"ui",novice:"bell",blind:"cane",warden:"skillWarden",doll:"skillDoll",blackout:"skillBlackout"})[next.skill] || "skillGhost");
  }
  for(const cue of taskLinkSoundCues(previous.linkAudio,next.linkAudio))add(cue);
  if(next.photoSeq>(previous.photoSeq||0))add("cameraChannel");
  if(next.stun>previous.stun)add("ward");
  const workCue=questAudioCue(previous.questWork,next.questWork);if(workCue)add(workCue);
  if(next.downed&&!previous.downed||next.hits>previous.hits&&!previous.downed)add("caught");
  if(previous.downed&&!next.downed&&next.hits===previous.hits)add("ui");
  const doorCue={open:"doorOpen",close:"wardrobeClose",warning:"locked",force:"doorOpen"};
  for(const d of next.nearbyDoors||[])if(d.seq>0&&!(next.ghost&&d.therapyMuted)&&previous.nearbyDoors?.some(old=>old.number===d.number&&old.seq!==d.seq))add(doorCue[d.event]||"locked");
  if(next.roomDoorAudible&&!(next.ghost&&next.roomDoorMuted)&&next.roomDoorSeq!==previous.roomDoorSeq)add(doorCue[next.roomDoorEvent]||"locked");
  if(((next.roomLightMask||0)^(previous.roomLightMask||0))&next.nearbyLightBits&~(next.ghost?next.therapyMutedLightBits||0:0))add("switch");
  if(next.ghost)return [...cues];
  if(next.hidden!==previous.hidden) {
    if(next.hidden)add("wardrobeOpen");
    else {add("wardrobeClose");if(next.ejections>previous.ejections)add("caught");}
  }
  if(next.scare&&!previous.scare)add("closet");
  if(next.taken>previous.taken)add("fuse");
  if(next.installed>previous.installed){
    add("panel");if(next.stage==="bells" && previous.stage==="search"){add("power");add("doorOpen");}
  }
  if(next.rung>previous.rung)add("bell");
  if(!next.dorm&&next.mistakes>previous.mistakes){add("bell");add("wrong");}
  if(next.stage!==previous.stage){
    if(next.stage==="case")add("key");
    if(next.stage==="radio")add("case");
    if(next.stage==="evidence")add("radio");
    if(next.stage==="exit")add(next.dorm?"radio":"pump");
  }
  if(next.sent>previous.sent)add("fax");
  if(next.found>previous.found)add("pickup");
  if(next.water>previous.water)add("valve");
  if(next.notes>previous.notes||next.clues>previous.clues)add("paper");
  if(next.camera!==previous.camera)add(previous.camera===null?"cameraOn":next.camera===null?"cameraOff":"cameraChannel");
  if(!next.ghost){
    const acquired=next.items.filter(i=>!previous.items.some(old=>old.id===i.id));
    for(const i of acquired){
      if(i.type==="fuse")add("fuse");
      else if(i.type==="key")add("key");
      else if(i.type==="tape"&&next.stage==="radio"&&previous.stage==="case")add("case");
      else add("pickup");
    }
    if(next.drops.some(id=>previous.items.some(i=>i.id===id) && !previous.drops.includes(id)))add("drop");
    if(next.storageMoves!==previous.storageMoves&&!next.dorm){
      const before=cues.size;
      function storage(old,newValue,kind){
        const changed=old^newValue;
        if(changed&newValue)add(kind+"Open");
        if(changed&old)add(kind+"Close");
      }
      storage(previous.drawers,next.drawers,"drawer");
      storage(previous.lowerDrawers,next.lowerDrawers,"drawer");
      storage(previous.cupboards,next.cupboards,"cupboard");
      next.files.forEach((file,i)=>storage(previous.files[i]||0,file,"file"));
      if(cues.size===before)add("drawer"); // multiple rapid opposite moves between snapshots
    }
  }
  return [...cues];
}

// iOS assigns Web Audio to the ringer/ambient channel by default. A real
// unmuted HTML media stream keeps the media channel active on WebKit versions
// without reliable AudioSession support. The bridge has no audible content,
// downloads, microphone access or persistent background playback.
function silentMediaUrl(win) {
  const count = 8000, bytes = new Uint8Array(44 + count * 2);
  const data = new DataView(bytes.buffer);
  for (const [offset, word] of [[0,"RIFF"],[8,"WAVE"],[12,"fmt "],[36,"data"]])
    for(let i=0;i<word.length;i++)bytes[offset+i]=word.charCodeAt(i);
  data.setUint32(4,bytes.length-8,true); data.setUint32(16,16,true);
  data.setUint16(20,1,true); data.setUint16(22,1,true);
  data.setUint32(24,8000,true); data.setUint32(28,16000,true);
  data.setUint16(32,2,true); data.setUint16(34,16,true);
  data.setUint32(40,count*2,true);
  return "data:audio/wav;base64," + win.btoa(String.fromCharCode(...bytes));
}

export function createAudioEngine({
  win = globalThis.window, doc = globalThis.document, now = () => globalThis.performance?.now() ?? Date.now(),
} = {}) {
  let dryWeather=false, thunderVoices=[];
  let ctx, noise, volume, musicBus, ambienceBus, effectsBus, scoreBuffer, music, wind, rain, enabled = true, activated = false;
  let musicLevel = .65, scoreOffset = 0, musicMode = "menu", lastMusicTarget = null;
  let speechUntil=-Infinity, speechDucked=false;
  let pageHidden = false, installed = false, lastStep = 0, lastThunder = -1;
  let resumePending = null, suspendPending = null, lastResume = -Infinity;
  const transients = new Set(),heartbeatVoices=new Set(),heardHeartbeatVoices=new Set(),hospitalTransients=new Set();
  const exitVoices=new Map(),exitStates=new Map();
  let heartClock=null;
  const nav = win?.navigator;
  const ios = /iPad|iPhone|iPod/.test(nav?.userAgent || "") ||
    (/Mac/.test(nav?.platform || "") && nav?.maxTouchPoints > 1);
  let bridge, bridgePending = null, bridgeAttempt = -Infinity;
  let clockAt = -Infinity, clockValue = -1, lastRecovery = -Infinity, testPending = false;
  let sessionActive = false, retryTimer = null, voiceConnected=false, voiceCapturing=false;
  // "playback" selects the media output even in iOS Silent Mode. Refresh
  // the category after an interruption instead of trusting a stale override.
  function mediaSession(on, refresh = false) {
    if (!nav?.audioSession) return;
    safe(() => {
      const type=voiceConnected && visible() ? (voiceCapturing?"play-and-record":"playback") : on?"playback":"auto";
      // Never bounce the audio session while a live microphone is active.
      if (refresh && type==="playback" && sessionActive) nav.audioSession.type="auto";
      if (nav.audioSession.type!==type)nav.audioSession.type=type;
      sessionActive=type!=="auto" && nav.audioSession.type===type;
    });
  }
  function setVoiceSession(connected,capturing) {
    voiceConnected=!!connected;voiceCapturing=!!capturing && voiceConnected;
    mediaSession(permitted() && activated);
  }
  function startBridge(trusted = false) {
    if (!ios || sessionActive || !permitted() || !activated || typeof win?.Audio !== "function") return;
    if (!bridge) {
      try {
        bridge = new win.Audio(silentMediaUrl(win));
        bridge.loop = true; bridge.muted = false; bridge.volume = 1;
        bridge.playsInline = true; bridge.preload = "auto";
      } catch { bridge = null; return; }
    }
    if (!bridge.paused && !trusted && !bridgePending) return;
    if (!trusted && now() - bridgeAttempt < 1500) return;
    if (!bridge.paused && !bridgePending) return;
    bridgeAttempt=now();
    const token={}; bridgePending=token;
    const result=safe(()=>bridge.play());
    Promise.resolve(result).catch(()=>{}).then(()=>{
      if(bridgePending===token)bridgePending=null;
      if(!permitted())safe(()=>bridge.pause());
    });
  }
  function stopBridge() {
    bridgePending=null; bridgeAttempt=-Infinity;
    if(bridge)safe(()=>bridge.pause());
  }
  function resetClock() {clockAt=now();clockValue=ctx?.currentTime ?? -1;}
  function clearRetry() {
    if(retryTimer!==null)win?.clearTimeout?.(retryTimer);
    retryTimer=null;
  }
  // Same restoration pattern as Fishing/js/audio.js: resume synchronously,
  // verify the rendering clock after 900ms, rebuild the stalled context.
  function restoreAudio() {
    if(!activated || !permitted())return;
    requestResume(false,true);
    clearRetry();
    const current=ctx, clock=current?.currentTime;
    if(current && win?.setTimeout)retryTimer=win.setTimeout(()=>{
      retryTimer=null;
      if(ctx!==current || !permitted())return;
      if(current.state==="running" && current.currentTime>clock)return;
      lastRecovery=now(); discard(true); mediaSession(true,true); requestResume(false,true);
    },900);
  }
  function checkClock() {
    if(!activated || !permitted() || !ctx || ctx.state!=="running")return;
    const time=now();
    if(ctx.currentTime>clockValue+.02 || clockAt===-Infinity) {resetClock();return;}
    // WebKit sometimes advertises running even though its audio clock has
    // stopped. Rebuild once, then let the next gesture recover if required.
    if(time-clockAt>2200 && time-lastRecovery>5000){
      lastRecovery=time; discard(true); mediaSession(true,true); requestResume(false,true);
    }
  }
  const visible = () => !pageHidden && !doc?.hidden;
  const permitted = () => enabled && visible();
  const ready = () => !!ctx && ctx.state === "running" && permitted();
  // WebKit can reject either the operation or its returned promise. No audio
  // state must be able to throw into the render loop or consume a control tap.
  const safe = fn => { try { return fn(); } catch { return undefined; } };

  function disconnect(voice) {
    if (!voice) return;
    for (const node of voice.nodes) safe(() => node.disconnect());
  }

  function stopVoice(voice) {
    if (!voice || voice.stopped) return;
    voice.stopped = true;
    voice.source.onended = null;
    safe(() => voice.source.stop());
    disconnect(voice);
  }

  // Keep the previous quietest gameplay mix (.10 × .65 × .25) as the
  // fixed ceiling. No movement, danger or SFX can cause the score to swell.
  // The existing menu score and slider are unchanged except during speech.
  function scoreTarget() {
    return musicLevel*(musicMode==="game"?.01625:.72)*(speechDucked?.15:1);
  }
  function setSpeechDucking(speaking) {
    const at=now();
    if(speaking&&visible())speechUntil=at+350;
    const next=visible()&&at<speechUntil;
    if(next===speechDucked)return;
    speechDucked=next;
    updateMusicGain(next?.025:.22);
  }
  // Continuous wind/rain noise follows the score at 30% of its mixer gain.
  // This includes the slider, in-game ceiling, voice ducking and recovery.
  // Positional action sounds and thunder remain on the independent effects bus.
  const ambienceTarget = score => score * .3;
  function updateMusicGain(seconds = .12) {
    if (!ctx || !musicBus || !ambienceBus) return;
    const value=scoreTarget();
    if(value===lastMusicTarget)return;
    safe(()=>{
      const at=ctx.currentTime;
      if(value===0){
        musicBus.gain.cancelScheduledValues(at);ambienceBus.gain.cancelScheduledValues(at);
        musicBus.gain.setValueAtTime(0,at);ambienceBus.gain.setValueAtTime(0,at);
      }else{
        musicBus.gain.setTargetAtTime(value,at,seconds);
        ambienceBus.gain.setTargetAtTime(ambienceTarget(value),at,seconds);
      }
      lastMusicTarget=value;
    });
  }
  function setMusicMode(mode) {
    const next=mode==="game"?"game":"menu";
    if(next===musicMode)return;
    musicMode=next;
    // Never stop or re-create the buffer on a scene change.
    updateMusicGain(next==="game"?.08:.22);
  }

  function track(voice) {
    transients.add(voice);
    voice.source.onended = () => {
      transients.delete(voice);heartbeatVoices.delete(voice);heardHeartbeatVoices.delete(voice);hospitalTransients.delete(voice);
      if(voice.exitGroup){const group=exitVoices.get(voice.exitGroup);group?.delete(voice);if(group&&!group.size)exitVoices.delete(voice.exitGroup);}
      voice.stopped = true;
      disconnect(voice);
    };
  }

  // Called by playback transitions. Cancel future ringer strikes as well as
  // effects already sounding; independent ambience remains uninterrupted.
  function silenceEffects() {
    for (const voice of transients) stopVoice(voice);
    transients.clear();hospitalTransients.clear();heartbeatVoices.clear();heardHeartbeatVoices.clear();exitVoices.clear();exitStates.clear();heartClock=null;
  }

  // Presentation-only hospital cues are independently cancellable: leaving
  // a floor, closing a round or pausing does not disturb the score.
  function stopHospitalSounds(){
    for(const voice of hospitalTransients){stopVoice(voice);transients.delete(voice);}
    hospitalTransients.clear();
  }

  function stopLoops() {
    stopVoice(wind); stopVoice(rain);
    stopMusic();
    wind = rain = null;
  }

  function stopExitGroup(id){
    const group=exitVoices.get(id);if(!group)return;
    for(const voice of group){stopVoice(voice);transients.delete(voice);}
    exitVoices.delete(id);
  }
  function stopExitOpeningSounds(){
    for(const id of [...exitVoices.keys()])stopExitGroup(id);
    exitStates.clear();
  }
  function playExitCue(kind,gain,{at=null,pan=0,group}={}){
    const recipe=exitSoundRecipe(kind);if(!recipe||!ready()||!(gain>.002))return;
    if(group)stopExitGroup(group);
    for(const n of recipe){
      const options={delay:n.delay,at,pan};
      const volume=Math.max(0,Math.min(1,gain))*n.level;
      const voice=n.type==="noise"?burst(n.hz,n.len,volume,{...options,type:"bandpass",q:n.q}):
        tone(n.hz,n.end,n.len,volume,{...options,type:n.wave});
      if(!voice||!group)continue;
      voice.exitGroup=group;
      if(!exitVoices.has(group))exitVoices.set(group,new Set());
      exitVoices.get(group).add(voice);
    }
  }

  // Drive local survivor sound directly from the confirmed cumulative host
  // state. Never advance or infer progress. A stale guest snapshot cannot
  // loop work audio; an absent owner, cancel, pause or result kills voices.
  // Hunters use only the existing short-lived bearing/level host cues.
  function syncExitOpeningAudio(game,listener,yaw,at,{enabled=true,ghost=false}={}){
    if(!enabled||!game||game.result||!listener||listener.eliminated||listener.transit||!ready()||!Number.isFinite(at)){
      stopExitOpeningSounds();return;
    }
    if(ghost){for(const id of exitStates.keys())stopExitGroup("local:"+id);exitStates.clear();return;}
    const map=Object.fromEntries(Object.entries(game.exitOpenings||{}).map(([id,record])=>[canonicalExitAudioId(game,id),record]));
    for(const id of exitStates.keys())if(!Object.hasOwn(map,id)){stopExitGroup("local:"+id);exitStates.delete(id);}
    for(const [id,record] of Object.entries(map)){
      if(!Object.hasOwn(EXIT_AUDIO_ROUTES,id)||!record||!Number.isFinite(record.elapsed))continue;
      const group="local:"+id,old=exitStates.get(id);
      const worker=record.owner!=null?game.players?.[record.owner]:null;
      const active=record.owner!=null&&!record.open&&record.elapsed<50&&(!worker||!worker.eliminated&&!worker.downed&&!worker.transit&&!worker.hidden);
      const same=old?.owner===record.owner,advanced=!old||record.elapsed>old.elapsed+1e-6;
      const lastAdvance=advanced||!same?at:(old?.lastAdvance??at);
      const acoustic=exitAcoustics(game,listener,record.point,yaw,id);
      const audible=acoustic&&acoustic.gain>.002;
      const bucket=Math.floor(Math.max(0,record.elapsed+1e-6)/EXIT_NOISE_INTERVAL);
      const stale=at-lastAdvance>750;
      const state={elapsed:record.elapsed,owner:record.owner,open:!!record.open,active,bucket:old?.bucket,lastAdvance,audible:!!audible};
      exitStates.set(id,state);
      if(record.open){
        if(old&&!old.open&&old.active&&audible)playExitCue(exitNoiseKind(id,50),acoustic.gain*.85,{...acoustic,group});
        else if(!audible||(old&&!old.open&&!old.active))stopExitGroup(group);
        continue;
      }
      if(!active||!audible||stale){stopExitGroup(group);state.bucket=null;continue;}
      if(!old?.active||!same||old.bucket!==bucket||!old.audible){
        const launch=id==="hospital:3"&&old&&old.elapsed<EXIT_FLARE_AT&&record.elapsed>=EXIT_FLARE_AT;
        playExitCue(launch?EXIT_FLARE_KIND:exitNoiseKind(id,record.elapsed),acoustic.gain*.8,{...acoustic,group});state.bucket=bucket;
      }else{
        // Keep the actual source stationary but let a turning listener
        // hear it from the correct direction. No new world-state packet.
        const [x,y,z]=acoustic.at;
        for(const voice of exitVoices.get(group)||[]){
          const node=voice.nodes.find(n=>n.panningModel==="HRTF");
          if(node?.positionX){node.positionX.value=x;node.positionY.value=y;node.positionZ.value=z;}
          else if(node?.setPosition)safe(()=>node.setPosition(x,y,z));
        }
      }
    }
  }

  function master(value) {
    if (!volume) return;
    safe(() => {
      volume.gain.cancelScheduledValues(ctx.currentTime);
      volume.gain.setValueAtTime(value, ctx.currentTime);
    });
  }

  function positioned(gain,voice,at){
    const node=ctx.createPanner();
    node.panningModel="HRTF";node.distanceModel="inverse";node.rolloffFactor=0;
    if(node.positionX){
      node.positionX.value=at[0];node.positionY.value=at[1];node.positionZ.value=at[2];
    }else node.setPosition(...at);
    gain.connect(node);node.connect(effectsBus);voice.nodes.push(node);
  }
  function hospitalSound(kind,{gain,at}){
    if(!ready()||!Number.isFinite(gain)||gain<=.002||!Array.isArray(at)||at.length!==3||!at.every(Number.isFinite))return;
    const pan=at[0]/Math.max(1,Math.hypot(...at));
    const keep=voice=>{if(voice)hospitalTransients.add(voice);};
    const hiss=(hz,duration,volume,delay=0)=>keep(burst(hz,duration,gain*volume,{at,pan,delay,type:"bandpass",q:1.45}));
    const beep=(hz,end,duration,volume,delay=0)=>keep(tone(hz,end,duration,gain*volume,{at,pan,delay}));
    switch(kind){
      case "glass":hiss(4250,.86,.47);hiss(6781,.33,.54,.09);break;
      case "water":hiss(1840,.52,.47);hiss(640,.65,.38,.12);break;
      case "alarm":for(let i=0;i<4;i++)beep(1080,710,.43,.21,i*.45);break;
      case "drip":beep(853,1590,.19,.072);hiss(1800,.38,.17,.025);break;
      case "pump":hiss(302,1.27,.21);beep(77,71,1.55,.15);hiss(606,.32,.11,.68);break;
      case "fan":hiss(180,2.76,.26);hiss(728,2.04,.09,.24);break;
      case "motor":hiss(124,3,.43);beep(58,53,2.6,.16);break;
      case "helicopter":hiss(125,2.25,.30);beep(56,49,2.25,.11);for(let i=0;i<8;i++)hiss(390,.12,.12,i*.24);break;
      case "flareLaunch":hiss(2650,.15,.55);hiss(1200,.85,.38,.05);beep(715,220,.36,.12,.09);break;
      case "landingLight":beep(140,95,.26,.17);hiss(1200,.13,.18,.03);break;
      case "rescueRadio":hiss(1900,.22,.19);beep(530,620,.16,.12,.15);beep(660,550,.23,.11,.39);hiss(940,.48,.20,.60);break;
      case "cabinDoor":hiss(510,.36,.30);beep(105,68,.17,.18,.31);break;
      case "flightLift":hiss(145,1.25,.29);beep(54,77,1.25,.10);for(let i=0;i<6;i++)hiss(420,.12,.11,i*.18);break;
      case "flightAway":hiss(110,1.65,.30);beep(74,39,1.65,.12);for(let i=0;i<6;i++)hiss(330,.12,.10,i*.21);break;
      case "liftStart":beep(550,700,.18,.16);hiss(155,1.25,.20,.21);beep(70,63,1.25,.08,.21);break;
      case "liftArrive":hiss(156,.35,.18);beep(690,885,.23,.13,.17);break;
      case "push":hiss(290,.48,.25);hiss(650,.38,.18,.27);beep(96,70,.22,.11,.40);break;
      case "supply":hiss(1350,.23,.22);beep(470,370,.11,.08,.17);break;
      case "heal":hiss(3600,.24,.15);beep(390,560,.21,.09,.17);break;
      case "wind":hiss(361,3.5,.39);hiss(1600,2,.075,.48);break;
      case "pulse":beep(913,915,.19,.086);beep(913,915,.17,.064,.99);break;
      case "phone":for(let i=0;i<7;i++){beep(441,453,.117,.085,i*.109);beep(579,586,.11,.054,i*.11);}break;
      case "call":beep(1190,1190,.42,.081);beep(1190,1190,.26,.066,.56);break;
      case "speaker":case "radio":case "camera":hiss(2455,.25,.33);hiss(945,1.4,.23,.27);hiss(1870,.23,.26,1.2);break;
      case "door":case "hide":case "curtain":hiss(651,1,.32);hiss(240,.48,.34,.55);break;
      case "fuse":hiss(2350,.13,.25);beep(740,450,.10,.055);break;
      case "panel":hiss(1200,.10,.26);hiss(3600,.07,.18,.08);break;
      case "bell":beep(760,755,.26,.12);hiss(2700,.09,.15);break;
      case "cameraChannel":case "switch":hiss(3000,.08,.21);beep(780,620,.08,.055);break;
      case "paper":hiss(3600,.20,.19);hiss(1450,.12,.12,.09);break;
      case "case":hiss(930,.20,.24);beep(420,260,.13,.065);break;
      case "valve":hiss(900,.27,.24);beep(173,280,.18,.055);break;
      case "drawerOpen":hiss(470,.32,.22);hiss(1730,.13,.14,.17);break;
      case "questFlare":hiss(4300,.28,.22);hiss(1600,.16,.16,.10);break;
      case "pickup":hiss(1850,.16,.18);break;
      default:hiss(624,.32,.38);beep(287,105,.59,.065);
    }
  }

  function burst(hz, seconds, strength, { loop = false, type = "lowpass", q = 0.707, offset = 0, delay = 0, pan = 0, at = null } = {}) {
    if (!ready() || !(strength > 0)) return;
    let voice;
    try {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      voice = { source, gain, nodes: [source, filter, gain], stopped: false };
      source.buffer = noise;
      source.loop = loop;
      filter.type = type;
      filter.frequency.value = Math.min(hz, ctx.sampleRate * 0.48);
      filter.Q.value = q;
      const start = ctx.currentTime + delay;
      gain.gain.setValueAtTime(Math.max(0.0001, strength), start);
      source.connect(filter); filter.connect(gain);
      if(at&&ctx.createPanner)positioned(gain,voice,at);
      else if(!loop&&pan&&ctx.createStereoPanner){const stereo=ctx.createStereoPanner();stereo.pan.value=pan;gain.connect(stereo);stereo.connect(effectsBus);voice.nodes.push(stereo);}
      else gain.connect(loop ? ambienceBus : effectsBus);
      if (!loop) track(voice);
      source.start(start, offset);
      if (!loop) {
        gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
        source.stop(start + seconds);
      }
      return voice;
    } catch {
      if (voice) transients.delete(voice);
      stopVoice(voice);
    }
  }

  function stopMusic() {
    if (!music) return;
    if (ctx) scoreOffset=(scoreOffset+Math.max(0,ctx.currentTime-music.started))%SCORE_SECONDS;
    stopVoice(music); music=null;
  }

  function startMusic() {
    if (!ready() || music || musicLevel <= 0) return;
    let voice;
    try {
      if (!scoreBuffer) {
        const rate = Math.min(ctx.sampleRate, 24000);
        if (!scoreCache.has(rate)) scoreCache.set(rate, composeScore(rate));
        const samples = scoreCache.get(rate);
        scoreBuffer=ctx.createBuffer(1,samples.length,rate);
        scoreBuffer.getChannelData(0).set(samples);
      }
      const source=ctx.createBufferSource();
      voice={source,nodes:[source],started:ctx.currentTime,stopped:false};
      source.buffer=scoreBuffer; source.loop=true;
      source.connect(musicBus);
      source.start(ctx.currentTime,scoreOffset);
      music=voice;
    } catch { stopVoice(voice); }
  }

  function setMusic(level) {
    const value=Number(level);
    if(!Number.isFinite(value))return;
    musicLevel=Math.max(0,Math.min(1,value));
    updateMusicGain(.12);
    if(musicLevel===0)stopMusic();
    else startMusic();
  }

  function syncGraph() {
    if (!ready()) {
      master(0);
      stopLoops();
      silenceEffects();
      return;
    }
    resumePending = null;
    // A JS frame, a resume promise, and a statechange may all complete in
    // the same turn. These checks guarantee exactly one source per ambience layer/score.
    if (!wind) wind = burst(180, 0, 0.045, { loop: true });
    if (!dryWeather && !rain) rain = burst(2250, 0, 0.075, { loop: true, type: "bandpass", q: 0.56, offset: 0.79 });
    if (!music) startMusic();
    master(1);
    if(testPending){
      testPending=false;
      tone(660,660,.20,.26,{type:"triangle"});
      tone(880,880,.28,.26,{type:"triangle",delay:.24});
    }
  }

  function discard(close = false) {
    const old = ctx;
    clearRetry();
    master(0);
    stopLoops();
    silenceEffects();
    for (const n of [musicBus,ambienceBus,effectsBus,volume]) if(n) safe(()=>n.disconnect());
    if (old) {
      old.onstatechange = null;
      if (close && old.state !== "closed") {
        const closing = safe(() => old.close());
        if (closing) Promise.resolve(closing).catch(() => {});
      }
    }
    ctx = noise = volume = musicBus = ambienceBus = effectsBus = scoreBuffer = null;
    lastMusicTarget=null;
    resumePending = suspendPending = null;
    lastResume = -Infinity; resetClock();
  }

  function createContext() {
    // Safari releases and embedded web views may expose the prefixed
    // constructor exclusively. If the first constructor fails, try the other.
    const constructors = [...new Set([win?.AudioContext, win?.webkitAudioContext].filter(ctor => typeof ctor === "function"))];
    for (const Audio of constructors) {
      try {
        // Fishing selects the media playback category before creating its graph.
        mediaSession(true);
        ctx = new Audio(); resetClock();
        volume = ctx.createGain();
        volume.gain.value = 0;
        // Use Fishing's proven direct master-to-device route. Per-channel
        // gain limits still prevent the ambient layer drowning out effects.
        volume.connect(ctx.destination);
        ambienceBus=ctx.createGain(); ambienceBus.gain.value=ambienceTarget(scoreTarget()); ambienceBus.connect(volume);
        effectsBus=ctx.createGain(); effectsBus.gain.value=.85; effectsBus.connect(volume);
        musicBus=ctx.createGain(); musicBus.gain.value=scoreTarget(); lastMusicTarget=scoreTarget(); musicBus.connect(volume);
        noise = ctx.createBuffer(1, Math.max(1, Math.round(ctx.sampleRate * 4)), ctx.sampleRate);
        const channel = noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
        const current = ctx;
        ctx.onstatechange = () => {
          if (ctx !== current) return;
          if (current.state === "closed") discard();
          else {syncGraph();if(current.state==="interrupted" && permitted())restoreAudio();}
        };
        return true;
      } catch {
        discard(true);
      }
    }
    return false;
  }

  function requestResume(trusted = false, force = false) {
    if (!activated || !permitted()) return;
    mediaSession(true); startBridge(trusted);
    if (ctx?.state === "closed") discard();
    // After a previously trusted activation we may recreate a context that
    // WebKit closed during interruption, even if no pageshow event arrives.
    // Throttle failed constructors as well as resume promises.
    const time = now();
    if (!ctx) {
      if (!trusted && !force && time - lastResume < 1000) return;
      lastResume = time;
      if (!createContext()) { lastResume = time; return; }
    }
    if (ctx.state === "running") {
      syncGraph();
      return;
    }
    const current = ctx;
    // The resume() from pointerdown/touchstart can wait forever for Safari's
    // subsequent touchend activation. Always let a later trusted gesture
    // retry in its own synchronous user activation, even if an old promise
    // is pending. Automatic retry is throttled and never stacks promises.
    if (!trusted && time-lastResume < (resumePending ? 2000 : 1000) && (!force || resumePending)) return;
    // A pending promise is not proof of a working output. Retry after its
    // grace period; a later real touch can always resume immediately.
    lastResume = time;
    const token = {};
    resumePending = token;
    let result;
    try { result = current.resume(); } catch {
      if (resumePending === token) resumePending = null;
      return;
    }
    syncGraph();
    Promise.resolve(result).then(() => {
      if (ctx !== current) return;
      if (resumePending === token) resumePending = null;
      if (permitted()) syncGraph();
      else suspend();
    }, () => {
      if (ctx !== current) return;
      if (resumePending === token) resumePending = null;
      syncGraph();
    });
  }

  function suspend() {
    speechUntil=-Infinity;setSpeechDucking(false);
    // Disconnect prior loops and effects before suspending hardware: nothing
    // scheduled can become audible unexpectedly after a tab/app is restored.
    master(0);
    stopLoops();
    silenceEffects();
    clearRetry(); stopBridge(); mediaSession(false); resetClock(); testPending=false;
    resumePending = null;
    lastStep = 0;
    if (!ctx || ctx.state === "closed" || ctx.state === "suspended" || suspendPending) return;
    const current = ctx;
    if (typeof current.suspend !== "function") return;
    const token = {};
    suspendPending = token;
    let result;
    try { result = current.suspend(); } catch {
      if (suspendPending === token) suspendPending = null;
      return;
    }
    Promise.resolve(result).catch(() => {}).then(() => {
      if (ctx !== current || suspendPending !== token) return;
      suspendPending = null;
      // A rapid hide/show can resolve suspend() after pageshow. Recover from
      // the final actual state, not the earlier request order.
      if (permitted()) requestResume(false, true);
      else syncGraph();
    });
  }

  function unlock() {
    if (!enabled || !visible()) return;
    activated = true;
    requestResume(true, true);
  }

  function foreground() {
    if (!visible() || !enabled) return suspend();
    lastResume = -Infinity; bridgeAttempt=-Infinity; resetClock();
    if(activated)mediaSession(true,true);
    restoreAudio();
  }

  function install() {
    if (installed || !win || !doc) return;
    installed = true;
    if(ios && enabled && visible())mediaSession(true);
    // Capture every useful gesture before game controls, menus, fullscreen
    // overlays, or touch handling consume the event. Synthetic events do
    // not unlock audio. The original handlers need no special logic.
    for (const name of ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"]) {
      doc.addEventListener(name, e => { if (e.isTrusted && !e.repeat) unlock(); },
        { capture: true, passive: true });
    }
    doc.addEventListener("visibilitychange", foreground);
    win.addEventListener("pagehide", () => { pageHidden = true; suspend(); });
    win.addEventListener("pageshow", () => { pageHidden = false; foreground(); });
    win.addEventListener("focus", foreground);
  }

  // An explicit recovery control also handles an audio device that reports
  // running but is silent at the OS level. Only user confirmation can tell
  // us whether the two audible test notes actually reached its speaker.
  function testOutput() {
    if (!visible()) return;
    enabled=true; activated=true;
    stopBridge(); discard(true); mediaSession(true,true);
    testPending=true; requestResume(true,true);
  }
  function outputState(){
    if(!enabled)return "muted";
    if(ready())return "ready";
    if(!activated)return "waiting";
    return "recovering";
  }

  function enable(on) {
    enabled = !!on;
    if (enabled) unlock();
    else suspend();
  }

  // Inharmonic metal resonances for the mechanical ringer and corridor bell.
  function strike(delay, pitch, decay) {
    if (!ready()) return;
    const start = ctx.currentTime + delay;
    for (const ratio of [1, 1.47, 2.23]) {
      let voice;
      try {
        const metal = ctx.createOscillator(), level = ctx.createGain();
        voice = { source: metal, nodes: [metal, level], stopped: false };
        metal.frequency.value = pitch * ratio;
        level.gain.setValueAtTime(0.055 / ratio, start);
        level.gain.exponentialRampToValueAtTime(0.0001, start + decay);
        metal.connect(level); level.connect(effectsBus);
        track(voice);
        metal.start(start);
        metal.stop(start + decay);
      } catch {
        if (voice) transients.delete(voice);
          stopVoice(voice);
      }
    }
  }

  // Short bounded pitch ramps plus layered material noises distinguish
  // objects without adding long samples or any additional persistent nodes.
  function tone(pitch, end, seconds, strength, {delay=0,type="sine",attack=.012,pan=0,at=null}={}) {
    if (!ready() || !(strength>0)) return;
    let voice;
    try {
      const source=ctx.createOscillator(), gain=ctx.createGain(), start=ctx.currentTime+delay;
      voice={source,nodes:[source,gain],stopped:false};
      source.type=type;
      source.frequency.setValueAtTime(pitch,start);
      source.frequency.exponentialRampToValueAtTime(Math.max(20,end),start+seconds);
      gain.gain.setValueAtTime(.0001,start);
      gain.gain.exponentialRampToValueAtTime(strength,start+Math.min(attack,seconds*.3));
      gain.gain.exponentialRampToValueAtTime(.0001,start+seconds);
      source.connect(gain);
      if(at&&ctx.createPanner)positioned(gain,voice,at);
      else if(pan&&ctx.createStereoPanner){const stereo=ctx.createStereoPanner();stereo.pan.value=pan;gain.connect(stereo);stereo.connect(effectsBus);voice.nodes.push(stereo);}
      else gain.connect(effectsBus);
      track(voice); source.start(start); source.stop(start+seconds);return voice;
    } catch {
      if(voice) transients.delete(voice);
      stopVoice(voice);
    }
  }

  // Original short "lub-dub" effect: low pitch drops and soft tissue
  // transients, on the SFX bus, not music. No timers, media downloads or
  // persistent synth nodes. Phase follows the host scalar, extrapolated
  // between snapshots so slow economy updates still produce both beats.
  function stopHeartbeat(){
    for(const voice of heartbeatVoices){transients.delete(voice);stopVoice(voice);}
    heartbeatVoices.clear();heartClock=null;
  }
  function stopHeardHeartbeats(){
    for(const voice of heardHeartbeatVoices){transients.delete(voice);stopVoice(voice);}
    heardHeartbeatVoices.clear();
  }
  function heartbeatPulse(intensity,second,pan=0,delay=0,own=true,proximity=0){
    if(!ready())return;
    const gain=own&&proximity>0?Math.max(.095,.21*intensity):.082*intensity;
    const pulse=tone(own&&proximity>0?second?88:114:second?74:98,own&&proximity>0?second?52:58:second?42:48,second?.105:.145,gain*(second?.68:1),{attack:.008,pan,delay});
    const texture=burst(second?165:125,second?.055:.085,gain*.19,{q:.8,pan,delay});
    for(const voice of [pulse,texture])if(voice)(own?heartbeatVoices:heardHeartbeatVoices).add(voice);
  }
  function setHeartbeat(value,phase,proximity=0){
    const intensity=Number.isFinite(value)?Math.max(0,Math.min(1,value)):0;
    if(intensity<=0||!Number.isFinite(phase)||phase<0||phase>=1){stopHeartbeat();return null;}
    const at=now();
    let crossing=null;
    if(!heartClock||at-heartClock.at>350||at<heartClock.at){
      stopHeartbeat();heartClock={at,raw:phase,phase,lastPulse:-Infinity};
    }else{
      const previous=heartClock.phase,dt=Math.min(.1,Math.max(0,(at-heartClock.at)/1000));
      let estimate=(previous+dt*heartbeatBpm(intensity)/60)%1;
      if(phase!==heartClock.raw){
        const error=((phase-estimate+1.5)%1)-.5;
        // Small nudges correct drift; a large gap re-anchors without
        // catching up missed pulses or sounding a stale packet twice.
        if(Math.abs(error)>.32){estimate=phase;crossing=null;}
        else{
          estimate=(estimate+Math.max(-.055,Math.min(.055,error)) +1)%1;
          crossing=heartbeatCrossing(previous,estimate);
        }
      }else crossing=heartbeatCrossing(previous,estimate);
      heartClock={at,raw:phase,phase:estimate,lastPulse:heartClock.lastPulse};
    }
    if(crossing!==null&&at-heartClock.lastPulse>=55){heartClock.lastPulse=at;heartbeatPulse(intensity,crossing===HEARTBEAT_SECOND_PHASE,0,0,true,proximity);}
    return {intensity,phase:heartClock.phase};
  }

  function sound(name) {
    if (!ready()) return;
    const near=(hz,seconds,strength,delay=0)=>burst(hz,seconds,strength,{delay});
    const grit=(hz,seconds,strength,delay=0)=>burst(hz,seconds,strength,{type:"bandpass",q:.72,delay});
    switch(name){
      // Furniture: wooden scrape, metal slider, hinge and latch. Closed
      // variants have a distinctly stronger final impact.
      case "drawer":
      case "drawerOpen":
        near(480,.37,.47); grit(1750,.31,.21); tone(136,100,.17,.09);break;
      case "drawerClose":
        near(510,.23,.40); near(210,.18,.62,.12); grit(2380,.09,.17,.12);break;
      case "fileOpen":
        grit(1120,.34,.34); grit(2860,.26,.20); tone(470,320,.24,.055,{type:"triangle"});break;
      case "fileClose":
        grit(1430,.22,.35); near(460,.16,.52,.12); strike(.11,740,.20);break;
      case "cupboardOpen":
        near(280,.27,.36); tone(290,410,.43,.09,{type:"triangle"}); grit(1500,.35,.17);break;
      case "cupboardClose":
        tone(410,270,.29,.07,{type:"triangle"}); near(175,.26,.64,.23); grit(2200,.11,.18,.25);break;
      case "wardrobeOpen":
        near(250,.49,.52); tone(214,345,.51,.08,{type:"triangle"}); grit(780,.46,.16);break;
      case "wardrobeClose":
        tone(340,208,.33,.07,{type:"triangle"}); near(150,.35,.66,.25); near(1800,.14,.25,.25);break;
      case "doorOpen":
        near(240,.53,.57); grit(1340,.42,.23); tone(235,390,.55,.10,{type:"triangle"});
        near(560,.21,.41,.40);break;
      case "locked":
        grit(1250,.19,.32); strike(.07,530,.22); near(260,.15,.30,.19);break;
      // Objects: cloth/paper versus hard objects, metal key and fuse clicks.
      case "pickup": grit(2150,.18,.31); tone(450,720,.16,.055);break;
      case "drop": near(240,.26,.58); grit(920,.18,.27); tone(210,120,.12,.08);break;
      case "key": grit(2500,.19,.19); strike(0,1510,.36); strike(.09,1070,.25);break;
      case "case": grit(930,.22,.31); strike(.07,960,.35); near(340,.24,.42,.20);break;
      case "fuse": grit(2600,.21,.26); tone(710,440,.19,.07,{type:"triangle"});break;
      case "panel": near(820,.28,.50); grit(3700,.12,.37); tone(96,120,.54,.13);break;
      case "paper": grit(3900,.34,.21); grit(1450,.21,.17);break;
      case "questFlare": grit(4300,.30,.24); grit(1600,.20,.16,.12);break;
      // Breaker, relay, valves, motor, valve-hall water and old electronics.
      case "switch": near(4100,.072,.29); tone(1300,790,.09,.043);break;
      case "power": near(3600,.16,.37); near(230,1.9,.73); tone(63,107,1.15,.13);break;
      case "valve": grit(900,.47,.37); tone(190,310,.54,.095,{type:"triangle"}); near(610,.74,.34,.35);break;
      case "pump": near(145,2.35,.72); tone(53,98,1.65,.22,{type:"triangle"}); grit(320,.75,.38,.32);break;
      case "radio": grit(2380,.54,.43); tone(930,389,.53,.078); grit(1250,.91,.22,.27);break;
      case "fax":
        for(let i=0;i<3;i++){grit(2300,.16,.22,i*.16); tone(950+120*i,650+80*i,.12,.045,{delay:i*.16});}
        near(350,.63,.31);break;
      case "tape": near(2850,.11,.32); near(1300,1.82,.24); tone(160,120,.45,.078);break;
      case "cameraOn": tone(330,640,.16,.07); grit(2700,.16,.24);break;
      case "cameraOff": tone(640,330,.16,.07); near(600,.14,.25);break;
      case "cameraChannel": grit(2100,.19,.20); tone(810,510,.12,.07);break;
      case "osmanShutter": grit(3600,.09,.32);strike(.035,1320,.31);near(180,.22,.37,.05);break;
      case "kairosAnchor": strike(0,1450,.14);strike(.10,1020,.12);tone(440,620,.3,.055,{type:"triangle"});break;
      case "kairosRewind": grit(1400,.28,.16);tone(540,180,.37,.075,{type:"triangle"});strike(.26,1550,.12);break;
      case "kairosTick": strike(0,1650,.18);strike(.10,1100,.10);break;
      case "osmanPortal": grit(1200,.26,.15);tone(120,55,.38,.055,{type:"triangle"});break;
      // Different step rhythm is controlled by ambience(). Different
      // footfalls use distinct impact and shoe scuff profiles too.
      case "walkStep": near(270,.21,.54*SELF_FOOTSTEP_PLAYBACK_GAIN); grit(1260,.13,.18*SELF_FOOTSTEP_PLAYBACK_GAIN);break;
      case "runStep": near(185,.23,.75*SELF_FOOTSTEP_PLAYBACK_GAIN); grit(1520,.17,.27*SELF_FOOTSTEP_PLAYBACK_GAIN); near(320,.075,.22*SELF_FOOTSTEP_PLAYBACK_GAIN,.055);break;
      case "hopeExtinguished": near(172,1.5,.50); tone(92,47,1.25,.18,{type:"triangle"}); tone(311,141,.85,.08,{type:"sine"}); break;
      case "wake": near(370,1.38,.76); tone(82,54,1.1,.15,{type:"triangle"});break;
      case "ward": near(1500,1.2,.53); tone(440,660,.7,.10); tone(560,770,.55,.07);break;
      case "taskLinkJoin": grit(2950,.095,.16);tone(132,216,.22,.079,{type:"triangle"});tone(730,1015,.14,.041,{delay:.05});break;
      case "taskLinkPulse": grit(3350,.08,.20);tone(660,930,.21,.067,{type:"triangle"});near(720,.18,.11,.06);break;
      case "taskLinkBreak": grit(2500,.11,.20);tone(315,132,.19,.060,{type:"triangle"});break;
      case "taskLinkShock": near(410,.17,.40);grit(4950,.16,.48);grit(3100,.09,.39,.14);tone(180,76,.34,.10,{type:"sawtooth"});break;
      case "skillRunner": near(190,.61,.47); tone(220,310,.31,.09,{type:"triangle"});break;
      case "skillPsychologist": tone(320,420,.26,.075,{type:"sine"});tone(420,530,.29,.055,{type:"sine",delay:.14});break;
      case "skillMedic": tone(310,470,.48,.11); tone(440,660,.35,.07,{delay:.11});break;
      case "skillGuard": tone(700,980,.12,.095); tone(890,1100,.13,.08,{delay:.17}); grit(2600,.21,.18);break;
      case "skillGhost":
      case "skillWarden": near(220,.88,.69); tone(170,58,.74,.18,{type:"triangle"});break;
      case "skillDoll": grit(780,.32,.45); near(150,.39,.52); tone(450,230,.34,.13,{type:"triangle"});break;
      case "skillBlackout": grit(3100,.45,.41); near(96,1.1,.70); tone(320,60,.75,.16);break;
      case "cane": caneSound();break;
      case "hauntScrape": grit(530,.44,.18);near(135,.33,.12,.05);grit(1100,.23,.11,.16);break;
      case "hauntTap": near(430,.12,.16);near(310,.11,.12,.17);break;
      case "hauntGlass": tone(1020,965,.52,.065,{type:"sine"});tone(1590,1520,.31,.026,{type:"sine",delay:.04});grit(2280,.14,.06);break;
      case "hauntBreath": grit(620,.52,.12);grit(970,.43,.09,.10);grit(390,.32,.065,.28);break;
      // Private, quiet self-breath: no world noise or music cue.
      case "fearBreath": grit(580,.48,.095);grit(950,.4,.055,.09);grit(410,.48,.085,.58);break;
      case "hauntMayKnock": near(510,.08,.14);near(410,.09,.105,.14);grit(1330,.11,.045,.18);break;
      case "hauntCrossKnock": near(370,.11,.18);near(310,.13,.11,.18);tone(590,430,.22,.038,{type:"sine",delay:.18});break;
      case "hauntStep": near(310,.18,.28);grit(1050,.12,.12);near(260,.16,.17,.21);break;
      case "closet": near(330,1.65,.84); grit(2400,.77,.36); tone(210,93,.95,.13,{type:"triangle"});break;
      case "dash-warden": tone(160,360,.35,.12,{type:"triangle"});burst(330,.22,.10);break;
      case "flicker":burst(1300,.09,.2,{type:"bandpass"});tone(680,180,.16,.11,{type:"triangle"});break;
      case "cloak-blackout": tone(220,75,.45,.09,{type:"sine"});break;
      case "ward-miss": burst(950,.18,.10);break;
      case "windup-warden": tone(490,210,.14,.10,{type:"triangle"});tone(270,145,.23,.10,{type:"triangle",delay:.07});break;
      case "windup-doll": tone(730,380,.10,.08,{type:"square"});tone(280,155,.18,.08,{type:"triangle",delay:.06});break;
      case "windup-blackout": tone(160,70,.23,.15,{type:"sawtooth"});break;
      case "nearGhost": tone(285,190,.16,.13,{type:"triangle"});tone(340,235,.19,.095,{type:"triangle",delay:.20});break;
      case "caught": near(810,.92,.87); near(140,.36,.69); tone(300,83,.63,.17,{type:"triangle"});break;
      case "questFail": heardSound("questFail",.7);break;
      case "wrong": near(460,.62,.76); tone(240,120,.28,.12,{type:"triangle"});break;
      case "phone": for(let i=0;i<6;i++)strike(.095*i,i%2?1090:945,.36);break;
      case "bell": near(2900,.14,.36); strike(.02,760,1.5);break;
      case "ui": near(1800,.07,.14); tone(625,750,.10,.055);break;
    }
  }

  function heardSound(kind,level,pan=0,bpm=70){
    const v=Math.max(0,Math.min(1,level));
    if(!v||kind==="voice")return; // Actual speech already arrives via WebRTC.
    if(kind==="heartbeat"){
      const rate=Number.isFinite(bpm)?Math.max(70,Math.min(180,bpm)):70;
      heartbeatPulse(v,false,pan,0,false);
      heartbeatPulse(v,true,pan,HEARTBEAT_SECOND_PHASE*60/rate,false);
      return;
    }
    const route=exitNoiseProfile(kind);
    if(route){playExitCue(kind,v*.8,{pan,group:"heard:"+route.id});return;}
    const thump=(hz,t,amp)=>burst(hz,t,v*amp,{pan});
    const grit=(hz,t,amp)=>burst(hz,t,v*amp,{pan,type:"bandpass",q:.8});
    const ring=(hz,t,amp)=>tone(hz,hz,t,v*amp,{pan,type:"triangle"});
    switch(kind){
      case "water":grit(3400,.18,.19);ring(720,.11,.055);ring(570,.15,.085);break;
      case "bottle":ring(1630,.24,.19);ring(970,.42,.23);thump(420,.2,.18);break;
      case "walk":thump(300,.22,.62*FOOTSTEP_PLAYBACK_GAIN);grit(1250,.13,.22*FOOTSTEP_PLAYBACK_GAIN);break;
      case "run":thump(190,.26,.82*FOOTSTEP_PLAYBACK_GAIN);grit(1500,.18,.33*FOOTSTEP_PLAYBACK_GAIN);break;
      case "storage":thump(480,.35,.58);grit(1750,.32,.35);break;
      case "drop":thump(210,.28,.75);grit(940,.21,.3);break;
      case "pickup":grit(2100,.18,.35);break;
      case "paper":grit(3900,.3,.32);break;
      case "questFail":
        // Metal impact and a falling relay buzz, panned at the original impact.
        thump(225,.18,.79);grit(2600,.13,.52);
        tone(1240,930,.19,v*.21,{type:"triangle",pan});
        tone(760,350,.32,v*.24,{type:"triangle",delay:.13,pan});break;
      case "questWork":grit(1900,.12,.32);thump(580,.07,.18);break;
      case "device":grit(1100,.52,.58);ring(160,.7,.12);break;
      case "bell":grit(2900,.15,.4);ring(760,1.3,.21);ring(1117,.8,.09);break;
      case "cane":thump(680,.25,.87);grit(2800,.13,.35);ring(415,.2,.17);break;
      case "skill":grit(2500,.2,.27);ring(710,.3,.15);break;
      case "fear":grit(680,.38,.38);grit(940,.52,.28);thump(90,.3,.25);break;
    }
  }

  function ghostStep(distance,gain=1) {
    const level = Math.max(0, 1 - distance / 8)*gain*FOOTSTEP_PLAYBACK_GAIN;
    burst(190, 0.45, 0.8 * level);
    burst(860, 0.14, 0.16 * level);
  }

  function ambience(time, walking, run, danger) {
    if (!permitted()) return;
    checkClock(); startBridge();
    if (ctx?.state !== "running") {
      requestResume(false, false);
      return;
    }
    if (!wind || (!dryWeather&&!rain) || (!music && musicLevel>0)) syncGraph();
    // Weather stays subtle even near a ghost; danger cannot amplify hiss.
    // The shared score-relative bus owns the entire background noise level.
    safe(() => wind?.gain.gain.setTargetAtTime(0.045 + 0.010 * Math.sin(time / 1900), ctx.currentTime, 0.14));
    safe(() => rain?.gain.gain.setTargetAtTime(0.075 + 0.012 * Math.sin(time / 2400) + 0.006 * Math.sin(time / 620), ctx.currentTime, 0.54));
    if (walking && time - lastStep > (run ? 288 : 440)) {
      sound(run ? "runStep" : "walkStep");
      lastStep = time;
    }
  }

  // weatherAt() owns the flash and delayed thunder identity. Do not repeat
  // a thunder strike while the 1-second window remains active, nor queue it
  // if the player is muted, suspended, or away from this page.
  function setWeatherDry(dry){
    dry=!!dry;
    if(dry===dryWeather)return;
    dryWeather=dry;
    if(dry){stopVoice(rain);rain=null;for(const voice of thunderVoices)stopVoice(voice);thunderVoices=[];}
    else if(ready())syncGraph();
  }

  function weather({ thunderId = -1 } = {}) {
    if (thunderId < 0 || thunderId === lastThunder) return;
    lastThunder = thunderId;
    if (dryWeather||!ready()) return;
    thunderVoices=[burst(105, 3.8, 0.78, { q: 1.4 }),burst(260, 2.9, 0.42),burst(1100, 0.72, 0.20)].filter(Boolean);
  }

  function caneSound() {
    burst(680, 0.21, 0.87); burst(2800, 0.07, 0.33);
    strike(0, 415, 0.17); burst(240, 1.6, 0.27);
  }

  return { unlock, enable, install, setMusic, setMusicMode, ambience, weather, setWeatherDry, hospitalSound, stopHospitalSounds, syncExitOpeningAudio, stopExitOpeningSounds, sound, ghostStep, caneSound, heardSound, silenceEffects, testOutput, outputState, setVoiceSession, setSpeechDucking, setHeartbeat, stopHeardHeartbeats };
}

const engine = createAudioEngine();
export const { unlock, enable, setMusic, setMusicMode, ambience, weather, setWeatherDry, hospitalSound, stopHospitalSounds, syncExitOpeningAudio, stopExitOpeningSounds, sound, ghostStep, caneSound, heardSound, silenceEffects, testOutput, outputState, setVoiceSession, setSpeechDucking, setHeartbeat, stopHeardHeartbeats } = engine;
export const setupAudioLifecycle = engine.install;
