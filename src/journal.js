import { exit, panel, radio, rooms, north, south, wings } from "./floor.js";
import { hideable } from "./storage.js";
import { chapters, stages, mission, notes, noteCount } from "./story.js";

const $ = (id) => document.getElementById(id);
const X = (x) => 180 + (x - 7.1) * 11;
const Y = (z) => 177 + (z + 9) * 10.5;
const svg = (tag, attrs, text = "") => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  el.textContent = text;
  $("plan").append(el);
  return el;
};

function drawPlan() {
  const top = Y(north - 1.9);
  svg("rect", { x: X(-1.9), y: top, width: 198, height: Y(south + 1.9) - top, class: "route" });
  for (const { wing, side, number, z } of rooms) {
    const x = X(wing + side * 1.9), y = Y(z);
    const dx = side * 57.2;
    svg("path", {
      d: "M" + x + " " + (y - 9) + "v-27.75h" + dx + "v73.5h" + -dx + "v-27.75",
      id: "room" + number, class: "planRoom",
    });
    svg("text", { x: x + dx / 2, y: y - 12 }, number);
    const hide = hideable(number);
    svg("text", { x: x + dx / 2, y: y + 21, class: hide ? "planHide" : "planStore" }, hide ? "หลบ" : "ค้น");
  }
  for (const [index, wing] of wings.entries()) {
    svg("text", { x: X(wing), y: Y(north) + 5, class: "planWing" }, index ? "B" : "A");
  }
  for (const [id, p, title] of [["panel", panel, "ตู้ไฟ"], ["radio", radio, "เสียงตามสาย"], ["exit", exit, "ทางออก"]]) {
    const y = p === panel ? 15 : 347;
    svg("path", { d: "M" + (X(p.x) - 10) + " " + Y(p.z) + "h20", id: "mark" + id, class: "planMark" });
    svg("text", { x: X(p.x), y }, title);
  }
  svg("text", { x: 324, y: 36, class: "planWing" }, "↑ N");
  for (let i = 0; i < 5; i++) svg("circle", { id: "friend" + i, r: 4, class: "ally" });
  svg("path", { id: "you", d: "M0 -11 8 8 0 5 -8 8Z" });
}

function entry(heading, body) {
  const title = document.createElement("b");
  title.textContent = heading;
  const para = document.createElement("p");
  para.textContent = body;
  $("records").append(title, para);
}

let previous;
export function updateJournal(game, me, yaw, opened = false) {
  if (!$("you")) drawPlan();
  const ghost = game.ghost.slot === me;
  const p = ghost ? game.ghost : game.players[me];
  $("you").setAttribute("transform", "translate(" + X(p.x) + " " + Y(p.z) + ") rotate(" + -yaw * 180 / Math.PI + ")");
  for (let i = 0; i < 5; i++) {
    const ally = !ghost && i !== me && game.players[i], marker = $("friend" + i);
    marker.style.display = ally ? "" : "none";
    if (ally) {
      marker.setAttribute("cx", X(ally.x));
      marker.setAttribute("cy", Y(ally.z));
    }
  }
  const task = mission(game);
  const version = [task.hint, game.notes.join(), game.fuses.map((f) => f.taken).join()].join();
  if (!opened && previous === version) return;
  previous = version;
  $("mapHint").textContent = (ghost ? "เป้าหมายของคน · " : "") + task.hint;
  for (const { number } of rooms) {
    const pair = Math.floor((number - 301) / 2);
    const search = task.target === "fuses" && pair < 3 && !game.fuses[pair].taken;
    $("room" + number).classList.toggle("target", search || number === task.target);
  }
  for (const id of ["panel", "radio", "exit"]) $("mark" + id).classList.toggle("target", id === task.target);
  $("noteTotal").textContent = noteCount(game) + " / 3";
  $("records").replaceChildren();
  const index = stages.indexOf(game.stage);
  entry(...chapters[index]);
  for (const [i, note] of notes.entries()) {
    const pair = 301 + 2 * i;
    const text = game.notes[i] ? note : "ยังไม่พบ · ลองดูห้อง " + pair + " หรือ " + (pair + 1);
    entry("หน้าที่ " + (i + 1), text);
  }
  for (let i = index - 1; i >= 0; i--) entry(...chapters[i]);
  if (opened) $("records").scrollTop = 0;
}
