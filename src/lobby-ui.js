import { displayName } from "./player-name.js";
import { setChoice } from "./panels.js";
import { jobs, ghosts } from "./abilities.js";
import { canStart, MAX_HUMANS, MAX_PLAYERS } from "./room.js";

const $ = (id) => document.getElementById(id);

export function renderRoom(room, me, locked, portraits) {
  const { slots, ghostSlot, difficulty, swapRequested } = room;
  const bot = ghostSlot === null;
  const host = me === 0;
  const hunting = me === ghostSlot;
  $("connecting").hidden = true;
  $("room").hidden = false;
  $("members").textContent = slots.length + " / " + MAX_PLAYERS + " คน";
  $("invite").hidden = locked;
  $("closedRoom").hidden = !locked;

  // Seats are grouped by role. Keep the player's number and colour tied to the connection.
  const humans = slots.filter((slot) => slot !== ghostSlot);
  const roster = $("roster");
  if (!roster.children.length) {
    for (let i = 0; i < MAX_PLAYERS; i++) roster.append($("seat").content.cloneNode(true));
  }
  for (const [index, seat] of [...roster.children].entries()) {
    const ghost = index === MAX_HUMANS;
    const slot = ghost ? ghostSlot : humans[index];
    const present = slot !== undefined; // null is the bot.
    seat.classList.toggle("present", present);
    seat.classList.toggle("spooky", ghost);
    seat.classList.toggle("self", me === slot);
    seat.querySelector(".seatNo").hidden = !present;
    seat.querySelector(".vacant").hidden = present;
    seat.querySelector(".occupied").hidden = !present;
    if (!present) continue;
    seat.querySelector(".seatNo").textContent = slot === null ? "AI" : "P" + (slot + 1);
    seat.querySelector("img").src = ghost ? portraits.ghosts[room.ghostType] : portraits.humans[room.careers[slot]];
    seat.querySelector(".you").hidden = me !== slot;
    seat.querySelector(".name svg").toggleAttribute("hidden", slot !== 0);
    seat.querySelector(".name span").textContent = slot === null ? "บอท" : displayName(room.names?.[slot],slot);
    seat.querySelector(".role").textContent = ghost ? ghosts[room.ghostType].name : jobs[room.careers[slot]].name;
  }

  setChoice("roomJob",room.careers[me]);
  $("jobChoice").hidden = hunting;
  setChoice("roomGhost",room.ghostType);
  $("roomGhost").disabled = !hunting && !(bot && host);
  const skill = hunting ? ghosts[room.ghostType] : jobs[room.careers[me]];
  $("roleSkill").textContent = skill.skill + " · " + skill.detail;
  $("human").setAttribute("aria-pressed", String(!hunting));
  $("ghost").setAttribute("aria-pressed", String(hunting));
  $("ghost").disabled = !bot && !hunting && !swapRequested;
  $("bot").hidden = !bot;
  $("botTitle").textContent = host ? "ความยากบอทผี" : "ความยากบอทผี · โฮสต์เลือก";
  for (const button of $("levels").children) {
    button.disabled = !host;
    button.setAttribute("aria-pressed", String(button.dataset.level === difficulty));
  }
  $("hunterInfo").hidden = bot;
  if (!bot) {
    $("hunterName").textContent = hunting ? "คุณเป็นผี" : displayName(room.names?.[ghostSlot],ghostSlot) + " เป็นผี";
    let hint = hunting ? "เลือกคนเพื่อให้บอทเป็นผีแทน" : "มีผีได้เพียง 1 คนต่อห้อง";
    if (slots.length === MAX_PLAYERS) {
      hint = hunting ? "กด “คน” เพื่อขอสลับบท" : "ผู้เล่นผีกด “คน” เพื่อขอสลับบทได้";
    }
    if (swapRequested) {
      hint = hunting ? "รอเพื่อนรับบทแทน กด “ผี” เพื่อยกเลิก" : "กด “ผี” เพื่อสลับบทกับเพื่อน";
    }
    $("hunterHint").textContent = hint;
  }
  let status = bot ? "บอทจะเป็นผีในรอบนี้" : "พร้อมเริ่มเกม";
  if (!host) status = "รอโฮสต์เริ่มเกม";
  if (swapRequested) status = "รอผู้เล่นสลับบท";
  if (slots.length < 2) status = locked ? "เพื่อนออกแล้ว กรุณาสร้างห้องใหม่" : "รอเพื่อนอีกอย่างน้อย 1 คน";
  $("roomStatus").textContent = status;
  $("start").hidden = !host;
  $("start").disabled = !canStart(room);
}
