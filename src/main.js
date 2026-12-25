import {emitNoise,heardDirections,soundIndicators,directionFor} from "./hearing.js";
import {voiceGain} from "./voice.js";
import { normalizeName } from "./player-name.js";
import { FUSE_TOTAL } from "./power.js";
import { captions, playing, playFilm, readLines, shot, startFilm, stopFilm } from "./playback.js";
import { say, storyEvents } from "./narration.js";
import { feeds, watching } from "./cameras.js";
import { askToLeave, closePanel, setChoice, setupPanels, showPanel } from "./panels.js";
import { jobs, ghosts, skillOf, dark, detected } from "./abilities.js";
import { stairHint, stairLabel } from "./stairs.js";
import { echoDistance, revealed } from "./echo.js";
import { logicalDelta, setupLandscape } from "./landscape.js";
import { logicalPoint, movementSide, stickMotion } from "./touch-stick.js";
import { HIDE } from "./hunt.js";
import { closetThreat } from "./storage.js";
import { createScene } from "./scene.js";
import { canWard, newGame, removePlayer, RULES, stateFor, step } from "./game.js";
import { distance, locationLabel, sight } from "./floor.js";
import { actionAt, actionButtonLabel, ending, fuseCount, mission, noteCount, notes, scenario } from "./story.js";
import { carrying, itemTypes, wardCount } from "./inventory.js";
import { createBelt } from "./belt.js";
import { radar, updateJournal } from "./journal.js";
import { canStart, chooseAbilities, chooseRole, chooseName, createRoom, syncMembers } from "./room.js";
import { renderRoom } from "./lobby-ui.js";
import { Lobby, roomCode } from "./online.js";
import { ambience, enable, setMusic, ghostStep, sound, heardSound, unlock, setupAudioLifecycle, weather, audioSnapshot, gameSoundCues, testOutput, outputState, setVoiceSession } from "./audio.js";
import { weatherAt } from "./weather.js";

const $ = (id) => document.getElementById(id);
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

let game = null,
  lobby = null,
  room = null,
  me = 0,
  paused = false,
  finished = false;
let inputs = {},
  latest = null,
  lastSend = 0,
  lastDraw = 0,
  lastFrame = performance.now();
let lastHeardSeq=0;
let noticeUntil = 0,
  events = {}, lastAudioState = null;
const belt = createBelt((item, held) => {
  if (!active() || hunting() || hiding()) return;
  if (held && item.type === "ward") return useWard();
  if (held && item.type === "light") return toggle();
  return true;
}, scenario.itemHints);
const view = { yaw: 0, pitch: 0, bob: 0, light: true, exposure: 1.05 };
const keys = new Set();
const stick = { right: 0, forward: 0, run: false };
const held = (code) => Number(keys.has(code));
const active = () => game && !paused && !finished && !playing();
const hunting = () => game.ghost.slot === me;
const hiding = () => !!game?.players[me]?.hidden;
const actor = () => hunting() ? game.ghost : game.players[me];
const monitoring = () => !!game && watching(actor());
const immobilised = () => hunting() && (game.ghost.frozen || game.ghost.stun || game.ghost.delay);
const turned = () => document.documentElement.classList.contains("turned");
const hosting = () => !lobby || lobby.host;
const clock = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
function resize() {
  scene.resize($("quality").value === "low");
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
for (const el of document.querySelectorAll("[data-map]")) el.textContent = scenario.map;
for (const el of document.querySelectorAll("[data-mode]")) el.textContent = "โหมด" + scenario.mode;
for (const el of document.querySelectorAll("[data-episode]")) el.textContent = scenario.episode;
$("roundTime").textContent = clock(scenario.seconds);

function dialog(section, canBack = true) {
  for (const page of box.querySelectorAll("section")) page.hidden = page.id !== section;
  box.classList.toggle("lobby", section === "waiting" && !$("room").hidden);
  box.classList.toggle("guide", section === "paused");
  box.classList.toggle("prepare", section === "prepare");
  box.classList.toggle("instructions",section==="instructions");
  $("back").hidden = !canBack;
  showPanel(section);
  if (section === "paused") $("resume").focus({ preventScroll: true });

}
function dismiss() {
  if (paused) resume();
  else if (!game) {
    lobby?.close();
    lobby = null;
    syncVoiceUI();
    closePanel();
  }
}
setupPanels(dismiss);
$("back").onclick = dismiss;
$("how").onclick = () => dialog("instructions");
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
function showAbilities() {
  for (const [id, info] of [["job", jobs[$("soloJob").value]], ["ghost", ghosts[$("soloGhost").value]]]) {
    $(id + "Power").textContent = info.skill + " · รอ " + info.cooldown + " วิ";
    $(id + "Hint").textContent = info.detail;
  }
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
function startSolo() {
  unlock();
  begin(newGame([0], { difficulty: $("soloLevel").value, careers: { 0: $("soloJob").value },
    ghostType: $("soloGhost").value }), 0);
}


function resetRound() {
  stopFilm();
  game = latest = lastAudioState = null;
  finished = paused = false;
  document.exitPointerLock?.();
  clearControls();
  ambience(performance.now(), false, false, 0);
  $("injury").style.opacity = 0;
  $("home").hidden = false;
  $("hud").hidden = true;
}
function home() {
  lobby?.close();
  lobby = null;
  syncVoiceUI();
  resetRound();
  closePanel();
}
$("homeButton").onclick = home;
$("quit").onclick = () => askToLeave($("quit"), lobby?.host
  ? "ถ้าคุณออก ห้องจะปิดและเพื่อนทุกคนจะออกจากรอบนี้ด้วย"
  : "ความคืบหน้าในรอบนี้จะหายไป", home);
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
  const offline = location.protocol === "file:";
  $("host").disabled = offline;
  $("join").querySelector("button").disabled = offline;
  $("error").textContent = offline ? "ชุดดาวน์โหลดใช้เล่นคนเดียว เปิดเกมผ่านเว็บเพื่อเล่นกับเพื่อน" : error;
}
$("multi").onclick = () => showFriends();
$("host").onclick = () => {saveName($("playerName").value);openLobby(true,roomCode());};
$("join").onsubmit = (e) => {
  e.preventDefault();
  const code = $("code").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    $("error").textContent = "ใช้รหัสห้อง 6 ตัว เฉพาะ A–Z และ 0–9";
    $("code").focus();
    $("error").scrollIntoView({block: "nearest"});
    return;
  }
  $("error").textContent = "";
  saveName($("playerName").value);
  openLobby(false, code);
};
let copyTimer;
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("number").textContent);
    $("copyResult").textContent = "คัดลอกแล้ว";
  } catch {
    $("copyResult").textContent = "คัดลอกไม่ได้ กรุณาส่งรหัสให้เพื่อนเอง";
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => ($("copyResult").textContent = ""), 2400);
};
$("leave").onclick = dismiss;

function showRoom(snapshot, slot) {
  // Rematches use the same peer connections. The signaling socket stays closed.
  if (game) resetRound();
  renderRoom(snapshot, slot, lobby.inGame, scene.lobbyPortraits());
  dialog("waiting", false);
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
function broadcastRoom() {
  const guests = lobby.connected().map((peer) => peer.slot);
  syncMembers(room, guests);
  for (const slot of guests) lobby.send({ type: "room", room, slot }, slot);
  showRoom(room, 0);
}
$("roomJob").onchange = $("roomGhost").onchange = () => {
  const job = $("roomJob").value, ghostType = $("roomGhost").value;
  if (!lobby.host) return lobby.send({ type: "abilities", job, ghostType });
  chooseAbilities(room, 0, job, ghostType);
  broadcastRoom();
};
for (const button of $("roles").children) {
  button.onclick = () => {
    const role = button.dataset.role;
    if (!lobby.host) return lobby.send({ type: "role", role });
    chooseRole(room, 0, role);
    broadcastRoom();
  };
}
for (const button of $("levels").children) {
  button.onclick = () => {
    if (!lobby.host || room.ghostSlot !== null) return;
    room.difficulty = button.dataset.level;
    broadcastRoom();
  };
}
const voiceButtons=[...document.querySelectorAll(".voiceToggle")];
const voiceLabels={off:"ไมค์ปิด",on:"ไมค์เปิด",requesting:"ขอสิทธิ์ไมค์…",denied:"ไมค์ไม่พร้อม",unsupported:"ไมค์ใช้ไม่ได้",lost:"ไมค์ขาดการเชื่อมต่อ"};
function syncVoiceUI(state=lobby?.voice.status()||"off"){
  for(const button of voiceButtons){
    button.hidden=!lobby;
    button.dataset.voice=state;
    button.setAttribute("aria-pressed",String(state==="on"));
    button.setAttribute("aria-label",voiceLabels[state]);
    button.title=state==="denied"?"อนุญาตไมโครโฟนในเบราว์เซอร์แล้วกดอีกครั้ง":voiceLabels[state]+" · V";
    button.querySelector("use").setAttribute("href",state==="on"?"#i-mic":"#i-mic-off");
    const label=button.querySelector(".voiceLabel");if(label)label.textContent=voiceLabels[state];
  }
}
function toggleVoice(){
  if(!lobby)return;
  lobby.voice.toggle();
}
for(const button of voiceButtons)button.onclick=toggleVoice;
function onVoiceChanged(state){
  syncVoiceUI(state);
  if(game && ["denied","unsupported","lost"].includes(state))
    notice(state==="denied"?"เปิดไมค์ไม่ได้ · อนุญาตไมโครโฟนในเบราว์เซอร์แล้วลองใหม่":state==="lost"?"ไมค์ถูกตัด · กดเปิดใหม่":"อุปกรณ์นี้ไม่รองรับไมค์ในห้อง");
}
syncVoiceUI();
function openLobby(host, code) {
  unlock();
  if (!window.RTCPeerConnection) return showFriends("เบราว์เซอร์นี้ไม่รองรับ WebRTC");
  $("connecting").hidden = false;
  $("room").hidden = true;
  dialog("waiting");
  $("number").textContent = code;
  $("copyResult").textContent = "";
  room = createRoom($("soloLevel").value,preferredName);
  $("roomName").value=preferredName;
  lobby = new Lobby(host, code, {
    ready: broadcastRoom,
    voiceSession:setVoiceSession,
    voiceChanged:onVoiceChanged,
    join() {
      if (host && !game) broadcastRoom();
      else if(!host)lobby.send({type:"name",name:preferredName});
    },
    error: showFriends,
    leave(slot) {
      if (!game) return broadcastRoom();
      const wasGhost = game.ghost.slot === slot;
      removePlayer(game, slot);
      delete inputs[slot];
      notice(wasGhost ? "ผู้เล่นผีออกแล้ว บอทรับช่วงต่อ" : "เพื่อนออกจากเกมแล้ว");
    },
    message(slot, msg) {
      if (host) {
        if(!game&&msg.type==="name"){
          syncMembers(room,lobby.connected().map(p=>p.slot));
          if(chooseName(room,slot,msg.name))broadcastRoom();
        }
        if (!game && msg.type === "abilities") {
          chooseAbilities(room, slot, msg.job, msg.ghostType);
          broadcastRoom();
        }
        if (!game && msg.type === "role") {
          chooseRole(room, slot, msg.role);
          broadcastRoom();
        }
        if (game && !playing() && !game.result && msg.type === "input") {
          msg.input.use ||= inputs[slot]?.use;
          msg.input.ward ||= inputs[slot]?.ward;
          msg.input.drop ||= inputs[slot]?.drop;
          msg.input.channel ||= inputs[slot]?.channel;
          msg.input.skill ||= inputs[slot]?.skill;
          inputs[slot] = msg.input;
        }
        return;
      }
      if (msg.type === "room") showRoom(msg.room, msg.slot);
      if (msg.type === "begin") {
        lobby.start();
        begin(msg.game, msg.slot);
      }
      if (msg.type === "play" && game && playing() && !game.result) finishFilm();
      if ((msg.type === "frame" || msg.type === "result") && game) latest = msg.game;
    },
  });
  syncVoiceUI();
}
$("start").onclick = () => {
  if (!lobby.host || game) return;
  const members = lobby.connected();
  syncMembers(room, members.map((p) => p.slot));
  if (!canStart(room)) return broadcastRoom();
  lobby.start();
  const world = newGame(room.slots, room);
  for (const p of members) lobby.send({ type: "begin", game: stateFor(world,p.slot), slot: p.slot }, p.slot);
  begin(world, 0);
};
$("retry").onclick = () => {
  if (lobby) broadcastRoom();
  else startSolo();
};

function notice(text, ms = 2800) {
  $("notice").textContent = text;
  noticeUntil = performance.now() + ms;
}
function begin(world, slot) {
  game = world;
  lastHeardSeq=0;
  syncVoiceUI();
  view.effect = null;
  noticeUntil = 0;
  $("notice").textContent = "";
  me = slot;
  latest = null;
  inputs = {};
  clearControls();
  const ghost = hunting();
  lastAudioState = audioSnapshot(game,actor(),{ghost});
  Object.assign(view, { yaw: ghost ? Math.PI : 0, pitch: 0, bob: 0, light: !ghost });
  $("belt").hidden = $("torch").hidden = $("use").hidden = $("humanKeys").hidden = ghost;
  $("ghostKeys").hidden = !ghost;
  $("hud").classList.remove("hiding", "immobile");
  $("use").hidden = false;
  $("slats").hidden = true;
  $("use").textContent = "ใช้";
  paused = finished = false;
  $("torch").setAttribute("aria-pressed", String(view.light));
  events = { proofs: [...game.found], items: ghost ? [] : game.players[me].items.slice(), installed: 0, sent: 0, power: 0, heard: 0, found: 0, water: 0, frozen: false, hidden: 0, ejections: 0, scare: 0, storageMoves: 0, stage: "search", fuses: 0, hits: 0, rung: 0, mistakes: 0, notes: [...game.notes], stun: 0 };
  if (!ghost) belt.choose(game.players[me], 0);
  $("home").hidden = true;
  enterFilm();
}
function enterFilm() {
  paused = false;
  clearControls();
  inputs = {};
  closePanel();
  lastFrame = performance.now();
  canvas.classList.remove("waking");
  startFilm(game, !!lobby, hosting());
  document.exitPointerLock?.();
}
function finishFilm(gesture = false) {
  if (!playing()) return;
  stopFilm();
  clearControls();
  if (game.result) return end();
  if (lobby?.host) lobby.send({ type: "play" });
  $("hud").hidden = false;
  refreshHUD();
  if (gesture) lock();
  else canvas.classList.add("waking");
  const hint = hunting() ? "คุณเป็นผี เดินสำรวจก่อนเริ่มล่าได้" : "คืนไฟแล้วตามหาเทป ก่อนประตูหนีไฟล็อก";
  notice(!gesture && !touch ? hint + " · คลิกจอเพื่อหมุนกล้อง" : hint, 4100);
  lastFrame = performance.now();
}
$("skip").onclick = () => finishFilm(true);

function end() {
  if (game.result === "abandoned") stopFilm();
  clearControls();
  finished = true;
  paused = false;
  ambience(performance.now(), false, false, 0);
  document.exitPointerLock?.();
  $("hud").hidden = true;
  $("injury").style.opacity = 0;
  const escaped = game.result === "won";
  const [title, story] = ending(game);
  let outcome = escaped ? title : "ประตูล็อกแล้ว";
  let detail = (escaped ? "เหลือเวลา " + clock(Math.ceil(game.seconds)) : mission(game).title) +
    " · บันทึก " + noteCount(game) + "/" + notes.length + " · ถูกจับ " + game.ghost.catches + " ครั้ง";
  $("epilogue").textContent = hunting() || game.result === "abandoned" ? "" : escaped ? story :
    "โซ่คล้องประตูดังขึ้นอีกครั้ง เสียงปลายสายกระซิบว่า “พรุ่งนี้ ตอนตีสามสามสิบสาม ลองใหม่นะ”";
  if (hunting()) {
    outcome = escaped ? "คุณแพ้ คนหนีออกไปได้" : "คุณชนะ ประตูล็อกแล้ว";
    detail = "จับคนได้ " + game.ghost.catches + " ครั้ง";
  }
  if (game.result === "abandoned") {
    outcome = "เพื่อนออกหมดแล้ว";
    detail = "สร้างห้องใหม่เพื่อเล่นอีกครั้ง";
  }
  $("outcome").textContent = outcome;
  $("detail").textContent = detail + (hosting() ? "" : " · รอโฮสต์กลับล็อบบี้");
  $("retry").hidden = !hosting() || game.result === "abandoned";
  $("retry").textContent = lobby ? "กลับล็อบบี้" : "เล่นอีกครั้ง";
  dialog("finish", false);
}
function pause() {
  if (!active()) return;
  paused = true;
  readLines(0, true);
  clearControls();
  document.exitPointerLock?.();
  $("pauseHelp").textContent = lobby
    ? "เวลายังเดินอยู่" + (hosting() ? " · ถ้าคุณออก ห้องจะปิด" : "")
    : "หยุดชั่วคราว";
  updateJournal(game, me, view.yaw, true);
  dialog("paused", false);
}
function resume() {
  paused = false;
  closePanel();
  lock();
}
$("map").onclick = $("pause").onclick = pause;
$("resume").onclick = resume;

function lock() {
  if (!touch && canvas.requestPointerLock && document.pointerLockElement !== canvas) {
    try {
      canvas.requestPointerLock()?.catch(() => notice("ลากเมาส์เพื่อหมุนกล้อง"));
    } catch {
      notice("ลากเมาส์เพื่อหมุนกล้อง");
    }
  }
}
function rotate(x, y) {
  if (immobilised() || monitoring()) return;
  [x, y] = logicalDelta(x, y, turned());
  const factor = Number($("sensitivity").value) * (touch ? 0.000048 : 0.000024);
  view.yaw -= x * factor;
  view.pitch = clamp(view.pitch - y * factor, -1.24, 1.24);
}
function toggle() {
  if (!active() || hunting() || hiding()) return;
  if (!carrying(game.players[me], "light")) return notice("ไม่มีไฟฉาย", 1100);
  view.light = !view.light;
  $("torch").setAttribute("aria-pressed", String(view.light));
  sound("switch");
  notice(view.light ? "เปิดไฟฉาย" : "ปิดไฟฉาย", 900);
}
function useWard() {
  if (hiding()) return;
  const p = game.players[me];
  if (canWard(p, game.ghost)) ward = belt.selectedWard(p)?.id ?? true;
  else notice(wardCount(p) ? "ต้องเห็นผีในระยะ 6 เมตร" : "ยันต์หมดแล้ว", 1300);
}
function useItem() {
  if (!active() || immobilised()) return;
  if (hunting() || monitoring()) {
    use = true;
    return;
  }
  const p = game.players[me];
  const action = actionAt(game, p);
  if (action?.kind === "locked") sound("locked");
  if (belt.usingWard(game, p, action)) useWard();
  else use = action?.kind === "pickup" ? action.id : true;
}
function dropSelected() {
  if (!active() || hunting() || hiding()) return;
  const item = belt.current(game.players[me]);
  if (item) drop = item.id;
}
function useSkill() {
  if (!active() || hiding() || immobilised() || actor().recharge) return;
  if (hunting() && !game.ghost.active) return notice("รอให้คนพบของภารกิจชิ้นแรก", 1400);
  if (actor().job === "guard" && (!game.ghost.active || game.ghost.delay || game.ghost.floor !== actor().floor))
    return notice("ยังตรวจไม่พบผีชั้นนี้", 1400);
  skill = true;
}
let skill = false, use = false, drop = false, channel = false,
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
  Object.assign(stick, { right: 0, forward: 0, run: false });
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
function clearControls() {
  keys.clear();
  use = ward = skill = drop = channel = false;
  stopLook();
  stopMovement();
}
window.addEventListener("wheel", (e) => {
  if (active() && !monitoring() && !hunting() && !hiding() && !e.ctrlKey && !e.metaKey && e.deltaY)
    belt.cycle(game.players[me], Math.sign(e.deltaY));
});
window.addEventListener("keydown", (e) => {
  if(e.code==="KeyV"&&!e.repeat&&lobby&&game&&!e.target?.closest?.("input,textarea,select")){toggleVoice();return;}
  if (playing()) {
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat && !$("skip").hidden) finishFilm(true);
    }
    return;
  }
  if (active() && monitoring()) {
    if (e.repeat) return;
    if (e.code === "KeyA" || e.code === "ArrowLeft") channel = -1;
    if (e.code === "KeyD" || e.code === "ArrowRight") channel = 1;
    if (e.code === "KeyE" || e.code === "Escape") use = true;
    if (e.code === "KeyP") pause();
    return;
  }
  if (e.code === "KeyM" && !e.repeat && game && !finished) return paused ? resume() : pause();
  if (!active()) return;
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "KeyE") useItem();
  if (e.code === "KeyR") useSkill();
  if (e.code === "KeyQ" && !hunting()) useWard();
  if (e.code === "KeyG") dropSelected();
  if (/^Digit[1-4]$/.test(e.code) && !hunting() && !hiding())
    belt.choose(game.players[me], Number(e.code.at(-1)) - 1);
  if (e.code === "KeyF" && !hunting()) toggle();
  if (e.code === "Escape" || e.code === "KeyP") pause();
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => {
  clearControls();
  if (!lobby) pause();
});
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement && active()) pause();
});
document.addEventListener("mousemove", (e) => {
  if (active() && document.pointerLockElement === canvas) rotate(e.movementX, e.movementY);
});
// The canvas owns two independent fingers. One starts a floating move pad
// anywhere on the logical left half; the other drags the view on the right.
const pad = $("stick");
function startMovement(e, point) {
  pad.style.left = point.x + "px";
  pad.style.top = point.y + "px";
  pad.hidden = false;
  const radius = Math.max(0, (pad.clientWidth - pad.firstElementChild.clientWidth) / 2 - 2);
  movement = { id: e.pointerId, x: e.clientX, y: e.clientY, turned: turned(), radius };
  canvas.setPointerCapture(e.pointerId);
}
function joystick(e) {
  if (movement?.id !== e.pointerId) return;
  if (!active() || hiding() || monitoring() || immobilised() || movement.turned !== turned()) {
    stopMovement();
    return;
  }
  const { right, forward, run, thumbX, thumbY } = stickMotion(
    e.clientX - movement.x, e.clientY - movement.y, movement.turned, movement.radius);
  Object.assign(stick, { right, forward, run });
  pad.firstElementChild.style.transform = "translate(" + thumbX + "px," + thumbY + "px)";
}
canvas.onpointerdown = (e) => {
  if (!active() || monitoring()) return;
  unlock();
  if (e.pointerType === "mouse") lock();
  if (touch && e.pointerType !== "mouse" && !hiding() && !immobilised()) {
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
window.visualViewport?.addEventListener("resize", () => { if (movement || look) clearControls(); });
$("use").onpointerdown = useItem;
$("skill").onclick = useSkill;
$("drop").onclick = dropSelected;
$("prevFeed").onclick = () => channel = -1;
$("nextFeed").onclick = () => channel = 1;
$("leaveFeed").onclick = useItem;
$("torch").onclick = toggle;

function checkEvents() {
  const g = game.ghost, ghost = hunting(), p = game.players[me];
  const taken = fuseCount(game);
  const page = game.notes.findIndex((found, i) => found && !events.notes[i]);
  const hits = ghost ? g.catches : p.hits;
  const scare = closetThreat(p);
  const nextAudio = audioSnapshot(game, actor(), {ghost,scare});
  for(const cue of gameSoundCues(lastAudioState,nextAudio))sound(cue);
  lastAudioState = nextAudio;
  const self = actor(), found = game.found.filter(Boolean).length, water = game.water.filter(Boolean).length;
  const groundItem = p && game.drops.find((d) => events.items.some((i) => i.id === d.item.id));
  const sent = game.sent.filter(Boolean).length;
  const recovered = p && p.items.find((i) => !events.items.some((old) => old.id === i.id));
  if (!ghost) {
    const changed = page >= 0 || taken !== events.fuses || found !== events.found ||
      game.installed !== events.installed || water !== events.water || game.stage !== events.stage || game.mistakes !== events.mistakes;
    const lines = changed ? storyEvents(game, events) : [];
    if (scare && !events.scare) {
      captions.clear();
      captions.add(say("เสียงในตู้", "ตรงนี้มีเจ้าของแล้ว"));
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
  if (frozen !== events.frozen) clearControls();
  if (self.power > events.power) {
    notice(skillOf(self).name + " · " + skillOf(self).skill, 1500);
  } else if (p && p.hidden !== events.hidden) {
    clearControls();
    if (p.hidden) {
      view.yaw = Math.PI;
      view.pitch = 0;
      notice("ค่อย ๆ หายใจ · ออกก่อนผีตู้มา");
    } else if (p.ejections > events.ejections) {
      notice("ผีตู้ผลักคุณออกมาแล้ว!");
    } else notice("ออกจากตู้แล้ว");
  } else if (scare && !events.scare) {
    // The closet warning uses its caption instead of a generic notice.
  } else if (hits > events.hits) {
    notice((ghost ? "จับได้แล้ว! ลดเวลา " : "ถูกจับ! เสียเวลา ") + RULES.penalty + " วินาที");
  } else if (groundItem) {
    notice("ทิ้ง" + itemTypes[groundItem.item.type].name + "ลงพื้น", 1200);
  } else if (g.stun > events.stun) {
    notice(ghost ? "ถูกยันต์สะกด" : "ยันต์หยุดผีได้แล้ว");
  } else if (taken > events.fuses) {
    if (ghost) notice("มีคนเก็บฟิวส์แล้ว ระวังแสงไฟฉาย");
    else notice(taken === 1 ? "มันตื่นแล้ว! ส่องไฟฉายให้ผีหยุด" :
      taken === FUSE_TOTAL ? "ครบแล้ว ไปที่ตู้ไฟระหว่างสองปีก" : "เก็บฟิวส์ได้อีกชิ้น");
  } else if (game.stage !== events.stage) {
    if (ghost) notice("คนทำภารกิจคืบหน้า");
  } else if (game.installed > events.installed || sent > events.sent) {
    notice(game.installed > events.installed ? "ติดตั้งฟิวส์แล้ว " + game.installed + " / " + FUSE_TOTAL + " · ไฟบางส่วนกลับมา" : "ส่งหลักฐานแล้ว " + sent + " / 2");
  } else if (found > events.found || water > events.water) {
    if (ghost) notice("คนทำภารกิจคืบหน้า");
  } else if (game.mistakes > events.mistakes) {
    notice(ghost?"คนกดกริ่งผิดลำดับ":"ผิดลำดับ เริ่มกดกริ่งใหม่ตั้งแต่ห้อง " + game.order[0]);
  } else if (game.rung > events.rung) {
    notice(ghost?"คนกดกริ่งสำเร็จ":"กริ่งดังแล้ว ต่อไปห้อง " + game.order[game.rung]);
  } else if (page >= 0) {
    // The discovered page is shown by storyEvents above.
  } else if (recovered) {
    notice("เก็บ" + itemTypes[recovered.type].name + "แล้ว", 1200);
  }
  // The occupant hears footsteps only while the main ghost actually moves nearby.
  let lastStep;
  if (p?.hidden && g.active && !g.delay && distance(p, g) < 7) {
    lastStep = events.lastStep;
    if (!lastStep || distance(g, lastStep) >= 0.9) {
      if (lastStep) ghostStep(distance(p, g));
      lastStep = { x: g.x, z: g.z };
    }
  }
  events = { proofs: [...game.found], items: p?.items.slice() || [], installed: game.installed, sent, power: self.power, heard: g.heard?.ttl || 0, found, water, frozen, hidden: p?.hidden, ejections: p?.ejections, scare, lastStep, storageMoves: game.storageMoves,
    stage: game.stage, fuses: taken, hits, rung: game.rung, mistakes: game.mistakes,
    notes: [...game.notes], stun: g.stun };
}

const soundCards=[...$("soundDirections").children];
function ghostHearingHUD(game){
  const g=game.ghost, enabled=hunting();
  const indicators=enabled?soundIndicators(g,view.yaw):[];
  $("soundDirections").hidden=!indicators.length;
  for(let i=0;i<soundCards.length;i++){
    const card=soundCards[i],cue=indicators[i];card.hidden=!cue;
    if(!cue)continue;
    card.querySelector("svg").style.transform="rotate("+cue.angle+"rad)";
    const label=cue.text+" · "+cue.label;
    if(card.querySelector("span").textContent!==label)card.querySelector("span").textContent=label;
    card.style.opacity=String(.55+.45*Math.min(1,cue.ttl/.5));
  }
  if(enabled)for(const cue of heardDirections(g).sort((a,b)=>a.id-b.id)){
    if(cue.id<=lastHeardSeq)continue;
    lastHeardSeq=cue.id;
    heardSound(cue.kind,cue.level,directionFor(cue.bearing,view.yaw).pan);
  }
}
function refreshHUD() {
  const g = game.ghost;
  checkEvents();
  ghostHearingHUD(game);
  if (paused) updateJournal(game, me, view.yaw);
  if (performance.now() > noticeUntil) $("notice").textContent = "";
  $("pages").textContent = noteCount(game) + "/" + notes.length;
  $("timer").textContent = clock(Math.ceil(game.seconds));
  $("timer").style.color = game.seconds < 30 ? "#ff7966" : "";
  const self = actor(), task = mission(game,self), ability = skillOf(self);
  const live = watching(self);
  if ($("monitor").hidden === live) clearControls();
  $("monitor").hidden = !live;
  $("hud").classList.toggle("monitoring", live);
  if (live) {
    const feed = feeds[self.camera];
    $("feedName").textContent = "ชั้น " + feed.floor + " · " + feed.name;
    $("feedCount").textContent = "CAM 0" + (self.camera + 1) + " / " + feeds.length;
    $("feedWarning").textContent = g.windup && g.victim === String(me) ? "ผีกำลังจับคุณ!" : "ตัวคุณยังอยู่ที่ห้อง 210";
    return;
  }
  $("place").textContent = stairLabel(self) || "ชั้น " + self.floor + " · " + locationLabel(self);
  $("hud").classList.toggle("immobile", !!immobilised());
  $("skill").hidden = !!self.hidden;
  $("skill").disabled = !!(self.recharge || immobilised());
  $("skill").classList.toggle("powered", !!self.power);
  $("ability").textContent = ability.skill;
  $("charge").textContent = self.power || self.recharge ? Math.ceil(self.power || self.recharge) + " วิ" : "";
  radar(game,self,view.yaw);
  const stop = g.type === "doll" ? "ถูกจ้อง · ขยับไม่ได้" : "ถูกไฟฉายส่อง · ขยับไม่ได้";
  const status = g.delay ? "เริ่มล่าใน " + Math.ceil(g.delay) + " วินาที"
    : g.stun ? "ยันต์สะกดผี " + Math.ceil(g.stun) + " วินาที"
    : g.frozen ? (hunting() ? stop : g.type === "doll" ? "สายตาหยุดหุ่นอยู่" : "แสงไฟหยุดผีอยู่") :
    dark(g,self) ? "ไฟดับ " + Math.ceil(g.power) + " วิ" : "";
  if (hunting()) {
    $("use").hidden = true;
    $("objective").textContent = ghosts[g.type].name + " · จับ " + g.catches;
    $("team").textContent = "เหลือคน " + Object.keys(game.players).length + " คน";
    $("goal").textContent = !g.active ? "เริ่มล่าเมื่อคนพบของภารกิจชิ้นแรก" : "มองเห็นใกล้ ๆ · ตามทิศเสียง";
    $("prompt").textContent = status || stairHint(game,g);
    $("threat").textContent = g.windup ? "กำลังจับ!" : "";
    return;
  }
  const p = game.players[me], action = actionAt(game, p);
  $("objective").textContent = task.title;
  $("goal").textContent = task.hint;
  $("team").textContent = lobby ? "ทีม " + Object.keys(game.players).length + " คน" : "";
  $("hud").classList.toggle("hiding", !!p.hidden);
  $("slats").hidden = !p.hidden;
  $("belt").hidden = $("torch").hidden = !!p.hidden;
  if (p.hidden) {
    const remaining = p.quiet - p.hideTime;
    const scare = closetThreat(p);
    $("injury").style.opacity = scare * 0.72;
    const clue = !events.lastStep ? "ซ่อนอยู่" : g.search?.phase === "search" ? "ผีกำลังค้นหา" :
      g.search?.phase === "leave" && !g.frozen ? "ผีกำลังเดินออกไป" : "ผีอยู่ใกล้ตู้";
    $("threat").textContent = scare ? "ผีตู้มาแล้ว!  " + Math.ceil(remaining + HIDE.grace) + " วิ" :
      clue + " · อีก " + Math.ceil(remaining) + " วิผีตู้จะมา";
    $("prompt").textContent = touch ? "แตะ “ออก” เพื่อออกจากตู้" : "[ E ]  ออกจากตู้";
    $("use").textContent = actionButtonLabel(game, action);
    $("use").classList.add("ready");
    return;
  }
  const hasLight = carrying(p, "light");
  $("torch").disabled = !hasLight;
  $("torch").setAttribute("aria-pressed", String(hasLight && view.light && !dark(g,p)));
  belt.show(p, view.light && !dark(g,p), action);
  const danger = g.active && !status && !p.shield && sight(g, p);
  $("injury").style.opacity = danger ? clamp((4 - distance(g, p)) * 0.23, 0, 0.64) : 0;
  $("threat").textContent = g.victim === String(me) ? "หนีเร็ว!" :
    p.shield ? "คุ้มครอง " + Math.ceil(p.shield) + " วินาที" : status ||
    (revealed(game,p) || detected(game,p) ? "ผีชั้น " + g.floor + " · " + Math.ceil(echoDistance(g,p)) + " ม." :
    danger && distance(g, p) < 5 ? "ผีอยู่ใกล้!" : "");
  const label = touch ? "" : "[ E ]  ";
  const wardReady = belt.usingWard(game, p, action);
  const ready = wardReady || (action && action.kind !== "locked");
  $("use").classList.toggle("ready", !!ready);
  $("use").textContent = actionButtonLabel(game, action, wardReady);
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
  if (game.ghost.slot !== null && latest.ghost.slot === null) notice("ผู้เล่นผีออกแล้ว บอทรับช่วงต่อ");
  const k = 1 - Math.exp(-22 * dt);
  function smooth(a, b) {
    if (!a || a.hidden || b.hidden || a.obscured || b.obscured || b.frozen || distance(a, b) > 1.4) return { ...b };
    return { ...b, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }
  const players = {};
  for (const [i, p] of Object.entries(latest.players)) players[i] = smooth(game.players[i], p);
  game = { ...latest, players, ghost: smooth(game.ghost, latest.ghost) };
}
function update(now, dt) {
  if (finished || (paused && !lobby)) return;
  if (immobilised()) {
    view.yaw = game.ghost.yaw - Math.PI;
    view.pitch = game.ghost.pitch;
  } else if (!monitoring()) {
    view.yaw += (held("ArrowLeft") - held("ArrowRight")) * dt * 2.1;
    view.pitch = clamp(view.pitch + (held("ArrowUp") - held("ArrowDown")) * dt * 1.5, -1.24, 1.24);
  }
  if (hiding()) {
    view.yaw = clamp(view.yaw, Math.PI - 0.8, Math.PI + 0.8);
    view.pitch = clamp(view.pitch, -0.35, 0.35);
  }
  const input = {
    yaw: view.yaw,
    pitch: view.pitch,
    light: view.light,
    use, ward, skill, drop, channel,
    forward: held("KeyW") - held("KeyS") + stick.forward,
    right: held("KeyD") - held("KeyA") + stick.right,
    run: !!(held("ShiftLeft") || held("ShiftRight") || stick.run),
  };
  const walking = !hiding() && Math.hypot(input.forward, input.right) > 0.1 &&
    (!hunting() || (!game.ghost.frozen && !game.ghost.delay && !game.ghost.stun));
  if (walking) view.bob += dt * (input.run ? 11 : 7);
  if (hosting()) {
    for(const speech of lobby?.voice.speech()||[]){
      const p=game.players[speech.slot];
      if(!p)continue;
      const level=voiceGain(game,speech.slot,game.ghost.slot);
      if(level*speech.level>.006)emitNoise(game,p,"voice",{slot:String(speech.slot),level:Math.min(1,level*speech.level*5)});
    }
    inputs[0] = input;
    use = ward = skill = drop = channel = false;
    let remain = dt;
    while (remain > 0) {
      step(game, inputs, Math.min(0.025, remain));
      remain -= 0.025;
    }
    if (lobby && (now - lastSend > 50 || game.result)) {
      // Unlike interpolated frames, a result must never be dropped under backpressure.
      const type = game.result ? "result" : "frame";
      if (game.ghost.slot > 0) {
        for (const { slot } of lobby.connected()) lobby.send({ type, game: stateFor(game, slot) }, slot);
      } else lobby.send({ type, game });
      lastSend = now;
    }
  } else {
    if (now - lastSend > 50 || use || ward || skill || drop || channel) {
      lobby.send({ type: "input", input });
      use = ward = skill = drop = channel = false;
      lastSend = now;
    }
    follow(dt);
  }
  if (game.result === "abandoned") return end();
  if (game.result) {
    enterFilm();
    if (game.result === "won") sound("doorOpen");
    return;
  }
  refreshHUD();
  readLines(dt,paused);
  const g = game.ghost;
  const danger = hiding() ? closetThreat(game.players[me]) : !hunting() && g.active && !g.delay && !g.stun ? clamp(1 - distance(game.players[me], g) / 7, 0, 1) : 0;
  const moving = (actor().motion || 0) > 0.1;
  ambience(now, moving && !paused && !monitoring() && !hunting() && !(actor().job === "runner" && actor().power), actor().running, danger);
}
function frame(now) {
  requestAnimationFrame(frame);
  syncScreen();
  const dt = clamp((now - lastFrame) / 1000, 0, 0.25);
  lastFrame = now;
  // The storm clock also runs in menus, paused rounds and cinematic shots.
  // Gameplay/film updates below may override the neutral walking/danger mix.
  if (!playing() && (!active() || paused)) ambience(now, false, false, 0);
  weather(weatherAt(now / 1000));
  updateAudioStatus();
  lobby?.voice.update(game);
  if (playing()) {
    if (game.result === "abandoned" || playFilm(now, dt, !hosting() && !game.result)) finishFilm();
  } else if (game) update(now, dt);
  else $("tc").textContent = "03:33:" + String(Math.floor(now / 1000) % 60).padStart(2, "0");
  const fps = playing() || active() ? 61 : lobby && !game ? 1 : 16;
  if (now - lastDraw < 1000 / fps) return;
  lastDraw = now;
  if (scene.render(now, game, me, view, shot())) $("loading").hidden = true;
}
requestAnimationFrame(frame);
