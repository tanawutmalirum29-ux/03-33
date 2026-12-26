import { RESCUE_RULES } from "./rescue.js";
import { displayName } from "./player-name.js";
import { setChoice } from "./panels.js";
import { jobs, ghosts } from "./abilities.js";
import { canStart, canAddBot, hasBots, isBotSeat, realSlots, MAX_HUMANS, MAX_PLAYERS } from "./room.js";

const $ = (id) => document.getElementById(id);

export function renderRoom(room, me, locked, portraits) {
  const { slots, ghostSlot, difficulty, swapRequested, botSlots = [] } = room;
  const bot = ghostSlot === null;
  const host = me === 0;
  const hunting = me === ghostSlot;
  $("connecting").hidden = true;
  $("room").hidden = false;
  $("members").textContent = "คน " + realSlots(room).length + "/" + MAX_PLAYERS;
  $("botCount").textContent = botSlots.length;
  $("botCount").setAttribute("aria-label", botSlots.length + " บอทคน");
  $("addBot").hidden = $("removeBot").hidden = !host;
  $("addBot").disabled = !host || !canAddBot(room);
  $("removeBot").disabled = !host || !botSlots.length;
  $("invite").hidden = locked;
  $("closedRoom").hidden = !locked;

  // Seats are grouped by role. Keep the player's number and colour tied to the connection.
  const humans = slots.filter((slot) => slot !== ghostSlot);
  const rescue=$("rescuePilot");
  rescue.hidden=humans.length<2;rescue.disabled=!host||locked;
  rescue.setAttribute("aria-pressed",String(room.rescuePilot===true));
  const archive=$("archiveMode");archive.disabled=!host||locked;archive.setAttribute("aria-pressed",String(room.archiveMode===true));archive.textContent="เรื่อง: "+(room.archiveMode?"กล้อง":"เดิม");
  rescue.textContent="ช่วยล้ม: "+(room.rescuePilot?"เปิด":"ปิด");
  rescue.setAttribute("aria-label","ทดลองช่วยเพื่อนล้ม "+(room.rescuePilot?"เปิด":"ปิด"));
  rescue.title="ทดลอง: ล้ม "+RESCUE_RULES.down+" วิ ช่วย "+RESCUE_RULES.help+" วิ ผีตั้งหลัก "+RESCUE_RULES.recovery+" วิ";
  const roster = $("roster");
  if (!roster.children.length) {
    for (let i = 0; i < MAX_PLAYERS; i++) roster.append($("seat").content.cloneNode(true));
  }
  for (const [index, seat] of [...roster.children].entries()) {
    const ghost = index === MAX_HUMANS;
    const slot = ghost ? ghostSlot : humans[index];
    const present = slot !== undefined; // null is the automatic ghost.
    const ai = present && (slot === null || isBotSeat(room,slot));
    seat.dataset.speakerSlot=present&&!ai?String(slot):"";
    seat.querySelector(".seatSpeaking").hidden=true;
    seat.classList.toggle("present", present);
    seat.classList.toggle("spooky", ghost);
    seat.classList.toggle("botSeat", ai);
    seat.classList.toggle("self", me === slot);
    seat.querySelector(".seatNo").hidden = !present;
    seat.querySelector(".vacant").hidden = present;
    seat.querySelector(".occupied").hidden = !present;
    if (!present) continue;
    seat.querySelector(".seatNo").textContent = ai ? "AI" : "P" + (slot + 1);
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
  const difficultyEnabled = hasBots(room);
  $("bot").hidden = !difficultyEnabled;
  $("botTitle").textContent = host ? "ความยากบอท" : "ความยากบอท · โฮสต์เลือก";
  for (const button of $("levels").children) {
    button.disabled = !host || !difficultyEnabled;
    button.setAttribute("aria-pressed", String(button.dataset.level === difficulty));
  }
  $("hunterInfo").hidden = difficultyEnabled;
  if (!bot && !difficultyEnabled) {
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
  let status = botSlots.length ? "บอท " + botSlots.length + " · อัตโนมัติ" : bot ? "บอทจะเป็นผีในรอบนี้" : "พร้อมเริ่มเกม";
  if (!host) status = "รอโฮสต์เริ่มเกม";
  if (swapRequested) status = "รอผู้เล่นสลับบท";
  if (slots.length < 2) status = host ? "เพิ่มบอทหรือรอเพื่อน" : "รอโฮสต์เพิ่มคน";
  $("roomStatus").textContent = status;
  $("start").hidden = !host;
  $("start").disabled = !canStart(room);
}

// Absolute badge does not change lobby card sizes or text positions.
export function syncLobbySpeaking(speakers, root=document.getElementById("roster")) {
  const slots=new Set(speakers.map(s=>String(s.slot)));
  for(const seat of root.children){
    const icon=seat.querySelector(".seatSpeaking");
    const hidden=!slots.has(seat.dataset.speakerSlot);
    if(icon.hidden!==hidden)icon.hidden=hidden;
  }
}
