import { createScene } from "./scene.js";
import { distance, interaction, newGame, RULES, step } from "./game.js";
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
$("solo").onclick = $("try").onclick = () => {
  unlock();
  begin(newGame(), 0);
  lock();
};

function home() {
  lobby?.close();
  lobby = null;
  game = latest = null;
  finished = paused = false;
  document.exitPointerLock?.();
  clearControls();
  ambience(performance.now(), false, false, 0);
  $("injury").style.opacity = 0;
  $("home").hidden = false;
  $("hud").hidden = true;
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
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("number").textContent);
    $("copy").textContent = "คัดลอกแล้ว";
  } catch {
    $("copy").textContent = "คัดลอกไม่สำเร็จ · กดใหม่หรือพิมพ์รหัสให้เพื่อน";
  }
};
function updateCount(n) {
  $("members").textContent =
    "ผู้เล่น " +
    n +
    " / 4 คน  ·  " +
    (lobby.host ? (n === 1 ? "รอเพื่อนเข้าห้อง" : "พร้อมเริ่มเกม") : "รอโฮสต์เริ่มเกม");
  $("start").disabled = n < 2;
}
function countTeam() {
  const count = lobby.connected().length + 1;
  updateCount(count);
  lobby.send({ type: "count", count });
}
function openLobby(host, code) {
  unlock();
  if (!window.RTCPeerConnection) return showFriends("เบราว์เซอร์นี้ไม่รองรับ WebRTC");
  dialog("waiting");
  $("waitTitle").textContent = "กำลังเชื่อมต่อ…";
  $("invite").hidden = true;
  $("start").hidden = !host;
  $("start").disabled = true;
  $("members").textContent = "";
  $("number").textContent = code;
  $("copy").textContent = "คัดลอกรหัสห้อง";
  lobby = new Lobby(host, code, {
    ready() {
      $("invite").hidden = false;
      $("waitTitle").textContent = "ห้องของคุณ";
      updateCount(1);
    },
    join() {
      if (host) countTeam();
      else $("waitTitle").textContent = "ห้อง " + code;
    },
    error: showFriends,
    leave(slot) {
      if (game) {
        delete game.players[slot];
        delete inputs[slot];
        notice("เพื่อนออกจากเกมแล้ว");
      } else countTeam();
    },
    message(slot, msg) {
      if (host) {
        if (msg.type === "input") {
          msg.input.use ||= inputs[slot]?.use;
          inputs[slot] = msg.input;
        }
        return;
      }
      if (msg.type === "count") updateCount(msg.count);
      if (msg.type === "begin") {
        lobby.start();
        begin(msg.game, msg.slot);
      }
      if (msg.type === "frame" && game) latest = msg.game;
    },
  });
}
function startTeam() {
  const members = lobby.connected();
  lobby.start();
  const world = newGame([0, ...members.map((p) => p.slot)]);
  for (const p of members) lobby.send({ type: "begin", game: world, slot: p.slot }, p.slot);
  begin(world, 0);
  lock();
}
$("start").onclick = startTeam;
$("retry").onclick = () => {
  if (lobby) startTeam();
  else {
    begin(newGame(), 0);
    lock();
  }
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
  Object.assign(view, { yaw: 0, pitch: 0, bob: 0, light: true });
  paused = finished = false;
  $("torch").setAttribute("aria-pressed", "true");
  fuses = hits = 0;
  $("home").hidden = true;
  $("hud").hidden = false;
  box.close();
  lastFrame = performance.now();
  notice(!hosting() && !touch ? "คลิกที่จอเพื่อควบคุมกล้อง" : "หยิบฟิวส์แล้วใช้ไฟฉายส่องให้ผีหยุดเดิน", 4200);
  refreshHUD();
}
function end() {
  finished = true;
  ambience(performance.now(), false, false, 0);
  document.exitPointerLock?.();
  $("hud").hidden = true;
  $("injury").style.opacity = 0;
  const won = game.result === "won";
  $("outcome").textContent = won ? "หนีออกมาได้แล้ว" : "ประตูล็อกแล้ว";
  $("detail").textContent =
    (won ? "เหลือเวลา " + clock(Math.ceil(game.seconds)) : "รวบรวมฟิวส์ได้ " + fuses + " / 3 ชิ้น") +
    (hosting() ? "" : " · รอโฮสต์เริ่มรอบใหม่");
  $("retry").hidden = !hosting();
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
  if (e.code === "KeyE") use = true;
  if (e.code === "KeyF") toggle();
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
  const p = game.players[me],
    g = game.ghost;
  const taken = game.fuses.filter((f) => f.taken).length;
  if (taken > fuses) {
    sound(taken === 1 ? "wake" : "pickup");
    notice(
      taken === 1
        ? "มันตื่นแล้ว!  ส่องไฟฉายใส่ผีเพื่อหยุดมัน"
        : taken === 3
          ? "ครบแล้ว! กลับไปที่ประตูทางออก"
          : "เก็บฟิวส์ได้อีกชิ้น",
    );
  }
  fuses = taken;
  if (p.hits > hits) {
    hits = p.hits;
    sound("caught");
    notice("ถูกจับ!  เสียเวลา " + RULES.penalty + " วินาที");
    $("injury").style.opacity = 1;
  } else $("injury").style.opacity = g.active && !g.frozen ? clamp((3 - distance(g, p)) * 0.24, 0, 0.54) : 0;
  if (performance.now() > noticeUntil) $("notice").textContent = g.frozen ? "ผีหยุดเดินแล้ว" : "";
  $("fuses").textContent = "ฟิวส์ " + taken + " / 3";
  $("goal").textContent = taken < 3 ? "ค้นโต๊ะในห้อง 301–306" : "กลับประตูเขียวข้างห้อง 301";
  $("timer").textContent = clock(Math.ceil(game.seconds));
  $("timer").style.color = game.seconds < 30 ? "#ff624b" : "";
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
  const walking = Math.hypot(input.forward, input.right) > 0.1;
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
  ambience(now, walking, input.run, g.active ? clamp(1 - distance(game.players[me], g) / 7, 0, 1) : 0);
  if (game.result) end();
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastFrame) / 1000, 0, 0.25);
  lastFrame = now;
  if (game) update(now, dt);
  else $("tc").textContent = "03:33:" + String(Math.floor(now / 1000) % 60).padStart(2, "0");
  if (now - lastDraw < (active() ? 1000 / 61 : 1000 / 16)) return;
  lastDraw = now;
  if (scene.render(now, game, me, view)) $("loading").hidden = true;
}
requestAnimationFrame(frame);
