import { createScene } from "./scene.js";
import { distance, interaction, newGame, removePlayer, RULES, step } from "./game.js";
import { canStart, chooseRole, createRoom, syncMembers } from "./room.js";
import { renderRoom } from "./lobby-ui.js";
import { Lobby, roomCode } from "./online.js";
import { ambience, enable, sound, unlock } from "./audio.js";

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
let noticeUntil = 0,
  fuses = 0,
  hits = 0;
const view = { yaw: 0, pitch: 0, bob: 0, light: true, exposure: 1.05 };
const keys = new Set();
const stick = { right: 0, forward: 0, run: false };
const held = (code) => Number(keys.has(code));
const active = () => game && !paused && !finished;
const hunting = () => game.ghost.slot === me;
const hosting = () => !lobby || lobby.host;
const clock = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
function resize() {
  scene.resize($("quality").value === "low");
}
for (const name of ["resize", "orientationchange", "pageshow", "focus"]) {
  window.addEventListener(name, resize);
}
window.visualViewport?.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) resize();
});
resize();

function dialog(section, canBack = true) {
  for (const page of box.querySelectorAll("section")) page.hidden = page.id !== section;
  box.classList.toggle("lobby", section === "waiting" && !$("room").hidden);
  $("back").hidden = !canBack;
  if (!box.open) box.showModal();
}
function dismiss() {
  if (paused) resume();
  else if (!game) {
    lobby?.close();
    lobby = null;
    box.close();
  }
}
box.oncancel = (e) => {
  e.preventDefault();
  dismiss();
};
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
function startSolo() {
  unlock();
  begin(newGame([0], { difficulty: $("soloLevel").value }), 0);
  lock();
}
$("solo").onclick = $("try").onclick = startSolo;

function resetRound() {
  game = latest = null;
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
  resetRound();
  box.close();
}
$("quit").onclick = $("homeButton").onclick = home;
function showFriends(error = "") {
  home();
  dialog("friends");
  const offline = location.protocol === "file:";
  $("host").disabled = offline;
  $("join").querySelector("button").disabled = offline;
  $("error").textContent = offline ? "ชุดดาวน์โหลดใช้เล่นคนเดียว เปิดเกมผ่านเว็บเพื่อเล่นกับเพื่อน" : error;
}
$("multi").onclick = () => showFriends();
$("host").onclick = () => openLobby(true, roomCode());
$("join").onsubmit = (e) => {
  e.preventDefault();
  openLobby(false, $("code").value.toUpperCase());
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
function broadcastRoom() {
  const guests = lobby.connected().map((peer) => peer.slot);
  syncMembers(room, guests);
  for (const slot of guests) lobby.send({ type: "room", room, slot }, slot);
  showRoom(room, 0);
}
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
function openLobby(host, code) {
  unlock();
  if (!window.RTCPeerConnection) return showFriends("เบราว์เซอร์นี้ไม่รองรับ WebRTC");
  $("connecting").hidden = false;
  $("room").hidden = true;
  dialog("waiting");
  $("number").textContent = code;
  $("copyResult").textContent = "";
  room = createRoom($("soloLevel").value);
  lobby = new Lobby(host, code, {
    ready: broadcastRoom,
    join() {
      if (host && !game) broadcastRoom();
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
        if (!game && msg.type === "role") {
          chooseRole(room, slot, msg.role);
          broadcastRoom();
        }
        if (game && msg.type === "input") {
          msg.input.use ||= inputs[slot]?.use;
          inputs[slot] = msg.input;
        }
        return;
      }
      if (msg.type === "room") showRoom(msg.room, msg.slot);
      if (msg.type === "begin") {
        lobby.start();
        begin(msg.game, msg.slot);
      }
      if (msg.type === "frame" && game) latest = msg.game;
    },
  });
}
$("start").onclick = () => {
  if (!lobby.host || game) return;
  const members = lobby.connected();
  syncMembers(room, members.map((p) => p.slot));
  if (!canStart(room)) return broadcastRoom();
  lobby.start();
  const world = newGame(room.slots, room);
  for (const p of members) lobby.send({ type: "begin", game: world, slot: p.slot }, p.slot);
  begin(world, 0);
  lock();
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
  me = slot;
  latest = null;
  inputs = {};
  clearControls();
  const ghost = hunting();
  Object.assign(view, { yaw: ghost ? Math.PI : 0, pitch: 0, bob: 0, light: !ghost });
  $("torch").hidden = $("use").hidden = $("humanKeys").hidden = ghost;
  $("ghostKeys").hidden = !ghost;
  paused = finished = false;
  $("torch").setAttribute("aria-pressed", String(view.light));
  fuses = hits = 0;
  $("home").hidden = true;
  $("hud").hidden = false;
  box.close();
  lastFrame = performance.now();
  const hint = ghost ? "คุณเป็นผี เดินสำรวจได้ก่อนฟิวส์แรก" : "หยิบฟิวส์แล้วใช้ไฟฉายส่องให้ผีหยุดเดิน";
  notice(!hosting() && !touch ? hint + " · คลิกจอเพื่อหมุนกล้อง" : hint, 4200);
  refreshHUD();
}
function end() {
  finished = true;
  ambience(performance.now(), false, false, 0);
  document.exitPointerLock?.();
  $("hud").hidden = true;
  $("injury").style.opacity = 0;
  const escaped = game.result === "won";
  let outcome = escaped ? "หนีออกมาได้แล้ว" : "ประตูล็อกแล้ว";
  let detail = escaped ? "เหลือเวลา " + clock(Math.ceil(game.seconds)) : "รวบรวมฟิวส์ได้ " + fuses + " / 3 ชิ้น";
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
  clearControls();
  document.exitPointerLock?.();
  $("pauseTitle").textContent = lobby ? "เมนูเกม" : "หยุดชั่วคราว";
  $("pauseHelp").textContent = lobby
    ? "เวลาในห้องยังเดินอยู่" + (hosting() ? " ถ้าคุณออก เกมของเพื่อนจะจบด้วย" : "")
    : "ใช้ไฟฉายหยุดผี แล้วถอยไปหาทางออก";
  dialog("paused", false);
}
function resume() {
  paused = false;
  box.close();
  lock();
}
$("pause").onclick = pause;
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
  const factor = Number($("sensitivity").value) * (touch ? 0.000048 : 0.000024);
  view.yaw -= x * factor;
  view.pitch = clamp(view.pitch - y * factor, -1.24, 1.24);
}
function toggle() {
  view.light = !view.light;
  $("torch").setAttribute("aria-pressed", String(view.light));
  sound("switch");
  notice(view.light ? "เปิดไฟฉาย" : "ปิดไฟฉาย", 900);
}
let use = false,
  look = null,
  moveId = null;
function clearControls() {
  keys.clear();
  use = false;
  look = null;
  moveId = null;
  Object.assign(stick, { right: 0, forward: 0, run: false });
  $("stick").firstElementChild.style.transform = "";
}
window.addEventListener("keydown", (e) => {
  if (!active()) return;
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyE" && !hunting()) use = true;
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
canvas.onpointerdown = (e) => {
  if (!active()) return;
  unlock();
  if (e.pointerType === "mouse") lock();
  if (!document.pointerLockElement) {
    look = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  }
};
canvas.onpointermove = (e) => {
  if (active() && !document.pointerLockElement && look?.id === e.pointerId) {
    rotate(e.clientX - look.x, e.clientY - look.y);
    look.x = e.clientX;
    look.y = e.clientY;
  }
};
canvas.onpointerup = canvas.onpointercancel = () => {
  look = null;
};
const pad = $("stick");
function joystick(e) {
  if (moveId !== e.pointerId) return;
  const rect = pad.getBoundingClientRect();
  const x = e.clientX - rect.x - rect.width / 2,
    y = e.clientY - rect.y - rect.height / 2;
  const d = Math.hypot(x, y),
    k = Math.max(37, d);
  Object.assign(stick, { right: x / k, forward: -y / k, run: d > 49 });
  pad.firstElementChild.style.transform = "translate(" + (x / k) * 36 + "px," + (y / k) * 36 + "px)";
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  moveId = e.pointerId;
  joystick(e);
};
pad.onpointermove = joystick;
pad.onpointerup = pad.onpointercancel = () => {
  moveId = null;
  Object.assign(stick, { right: 0, forward: 0, run: false });
  pad.firstElementChild.style.transform = "";
};
$("use").onpointerdown = () => {
  use = true;
};
$("torch").onclick = toggle;

function refreshHUD() {
  const g = game.ghost;
  const taken = game.fuses.filter((f) => f.taken).length;
  if (taken > fuses) {
    sound(taken === 1 ? "wake" : "pickup");
    if (hunting()) {
      notice(taken === 3 ? "เฝ้าประตูทางออกไว้!" : "เข้าใกล้เพื่อจับคน ระวังแสงไฟฉาย");
    } else {
      notice(
        taken === 1
          ? "มันตื่นแล้ว!  ส่องไฟฉายใส่ผีเพื่อหยุดมัน"
          : taken === 3
            ? "ครบแล้ว! กลับไปที่ประตูทางออก"
            : "เก็บฟิวส์ได้อีกชิ้น",
      );
    }
  }
  fuses = taken;
  $("fuses").textContent = "ฟิวส์ " + taken + " / 3";
  $("timer").textContent = clock(Math.ceil(game.seconds));
  $("timer").style.color = game.seconds < 30 ? "#ff624b" : "";
  if (hunting()) {
    $("team").textContent = "ผี · จับ " + g.catches + " ครั้ง";
    $("goal").textContent = !g.active ? "รอฟิวส์แรกเพื่อเริ่มล่า" : taken < 3 ? "จับคนจนหมดเวลา" : "เฝ้าประตูเขียว";
    if (g.catches > hits) {
      hits = g.catches;
      sound("caught");
      notice("จับได้แล้ว!  ลดเวลา " + RULES.penalty + " วินาที");
    }
    if (performance.now() > noticeUntil) $("notice").textContent = "";
    $("prompt").textContent = g.delay > 0
      ? "กลับมาล่าใน " + Math.ceil(g.delay) + " วินาที"
      : g.frozen ? "ถูกไฟฉายส่อง ขยับไม่ได้" : "";
    return;
  }

  const p = game.players[me];
  if (p.hits > hits) {
    hits = p.hits;
    sound("caught");
    notice("ถูกจับ!  เสียเวลา " + RULES.penalty + " วินาที");
    $("injury").style.opacity = 1;
  } else $("injury").style.opacity = g.active && !g.frozen ? clamp((3 - distance(g, p)) * 0.24, 0, 0.54) : 0;
  if (performance.now() > noticeUntil) $("notice").textContent = g.frozen ? "ผีหยุดเดินแล้ว" : "";
  $("goal").textContent = taken < 3 ? "ค้นโต๊ะในห้อง 301–306" : "กลับประตูเขียวข้างห้อง 301";
  $("team").textContent = lobby ? "ทีม " + Object.keys(game.players).length + " คน" : "";
  const label = touch ? "กดใช้" : "[ E ]";
  $("prompt").textContent =
    {
      fuse: label + "  เก็บฟิวส์",
      escape: label + "  เปิดประตูหนีไฟ",
      locked: "ประตูล็อกอยู่ ต้องใช้ฟิวส์ 3 ชิ้น",
    }[interaction(game, p)] || "";
}

// Guests interpolate the latest positions, but the camera always responds locally.
function follow(dt) {
  if (!latest) return;
  if (game.ghost.slot !== null && latest.ghost.slot === null) notice("ผู้เล่นผีออกแล้ว บอทรับช่วงต่อ");
  const k = 1 - Math.exp(-22 * dt);
  function smooth(a, b) {
    if (!a || distance(a, b) > 1.4) return { ...b };
    return { ...b, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }
  const players = {};
  for (const [i, p] of Object.entries(latest.players)) players[i] = smooth(game.players[i], p);
  game = { ...latest, players, ghost: smooth(game.ghost, latest.ghost) };
}
function update(now, dt) {
  if (finished || (paused && !lobby)) return;
  view.yaw += (held("ArrowLeft") - held("ArrowRight")) * dt * 2.1;
  const input = {
    yaw: view.yaw,
    pitch: view.pitch,
    light: view.light,
    use,
    forward: held("KeyW") - held("KeyS") + stick.forward,
    right: held("KeyD") - held("KeyA") + stick.right,
    run: !!(held("ShiftLeft") || held("ShiftRight") || stick.run),
  };
  const walking = Math.hypot(input.forward, input.right) > 0.1 &&
    (!hunting() || (!game.ghost.frozen && game.ghost.delay === 0));
  if (walking) view.bob += dt * (input.run ? 11 : 7);
  if (hosting()) {
    inputs[0] = input;
    use = false;
    let remain = dt;
    while (remain > 0) {
      step(game, inputs, Math.min(0.025, remain));
      remain -= 0.025;
    }
    if (lobby && (now - lastSend > 50 || game.result)) {
      lobby.send({ type: "frame", game });
      lastSend = now;
    }
  } else {
    if (now - lastSend > 50 || use) {
      lobby.send({ type: "input", input });
      use = false;
      lastSend = now;
    }
    follow(dt);
  }
  refreshHUD();
  const g = game.ghost;
  const danger = !hunting() && g.active ? clamp(1 - distance(game.players[me], g) / 7, 0, 1) : 0;
  ambience(now, walking && !hunting(), input.run, danger);
  if (game.result) end();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastFrame) / 1000, 0, 0.25);
  lastFrame = now;
  if (game) update(now, dt);
  else $("tc").textContent = "03:33:" + String(Math.floor(now / 1000) % 60).padStart(2, "0");
  const fps = active() ? 61 : lobby && !game ? 1 : 16;
  if (now - lastDraw < 1000 / fps) return;
  lastDraw = now;
  if (scene.render(now, game, me, view)) $("loading").hidden = true;
}
requestAnimationFrame(frame);
