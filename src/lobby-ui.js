import { PERKS } from "./ghost-perks.js";
import { displayName } from "./player-name.js";
import { jobs, ghosts } from "./abilities.js";
import { canStart, canAddBot, hasBots, isBotSeat, realSlots, MAX_HUMANS, MAX_PLAYERS } from "./room.js";
const $ = id => document.getElementById(id);

// Pure permissions shared by rendering and click dispatch.
export function seatPermission(room,me,index,locked=false){
 const ghost=index===MAX_HUMANS;
 const slot=ghost?room.ghostSlot:room.slots.filter(id=>id!==room.ghostSlot)[index];
 const present=slot!==undefined,ai=present&&(slot===null||isBotSeat(room,slot));
 const host=me===0,hunting=room.ghostSlot===me;
 const select=!locked&&(ghost?(slot===null||slot===me||room.swapRequested):slot===me||host&&ai||!present&&hunting);
 const action=!locked&&host?(!present&&!ghost&&canAddBot(room)?"add":present&&slot!==null&&slot!==0?(ai?"remove":"kick"):""):"";
 return {ghost,slot,present,ai,select,action};
}
export function renderRoom(room, me, locked, portraits) {
  const { slots, ghostSlot, difficulty, swapRequested, botSlots = [] } = room;
  const bot=ghostSlot===null,host=me===0,hunting=me===ghostSlot;
  $("connecting").hidden=true;$("room").hidden=false;
  $("members").textContent="คน "+realSlots(room).length+"/"+MAX_PLAYERS;
  $("invite").hidden=locked;$("closedRoom").hidden=!locked;
  const roster=$("roster");
  if(!roster.children.length)for(let i=0;i<MAX_PLAYERS;i++)roster.append($("seat").content.cloneNode(true));
  for(const [index,seat] of [...roster.children].entries()){
    const {ghost,slot,present,ai,select,action}=seatPermission(room,me,index,false);
    seat.dataset.index=String(index);
    seat.dataset.speakerSlot=present&&!ai?String(slot):"";
    seat.querySelector(".seatSpeaking").hidden=true;
    for(const [c,v] of [["present",present],["spooky",ghost],["botSeat",ai],["self",me===slot],["selectable",select]])seat.classList.toggle(c,v);
    const selectButton=seat.querySelector(".seatSelect"),actionButton=seat.querySelector(".seatAction");
    const perkButton=seat.querySelector(".seatPerk");
    perkButton.hidden=!(ghost&&hunting&&!locked);
    if(!perkButton.hidden){const id=room.ghostPerk||"lightborn";perkButton.querySelector("use").setAttribute("href","#i-perk-"+id);perkButton.title=PERKS[id]?.name||"เลือกเปิร์ก";perkButton.setAttribute("aria-label","เลือกเปิร์ก · "+perkButton.title);}
    selectButton.disabled=!select;
    selectButton.setAttribute("aria-label",ghost?"เลือกผี":present?"เลือกตัวละคร":"กลับเป็นคน");
    actionButton.hidden=!action;actionButton.disabled=!action;actionButton.dataset.action=action;
    actionButton.textContent=action==="add"?"+":"−";
    actionButton.setAttribute("aria-label",action==="add"?"เพิ่มบอท":action==="remove"?"นำบอทออก":"เตะผู้เล่นออก");
    actionButton.title=actionButton.getAttribute("aria-label");
    seat.querySelector(".seatNo").hidden=!present;
    seat.querySelector(".vacant").hidden=present;
    seat.querySelector(".occupied").hidden=!present;
    if(!present)continue;
    const random=ghost&&room.ghostRandom===true;
    seat.querySelector(".seatNo").textContent=ai?"AI":"P"+(slot+1);
    seat.querySelector("img").src=ghost?portraits.ghosts[room.ghostType]:portraits.humans[room.careers[slot]];
    seat.querySelector("img").classList.toggle("randomPortrait",random);
    seat.querySelector(".you").hidden=me!==slot;
    seat.querySelector(".name svg").toggleAttribute("hidden",slot!==0);
    seat.querySelector(".name span").textContent=slot===null?"บอท":displayName(room.names?.[slot],slot);
    seat.querySelector(".role").textContent=ghost?(random?"สุ่มชนิดผี":ghosts[room.ghostType].name):jobs[room.careers[slot]].name;
  }
  $("roleSkill").textContent=hunting?"แตะกรอบผีเพื่อเปลี่ยนชนิด · สัญลักษณ์ทองเลือกเปิร์ก":"แตะกรอบของคุณเพื่อเลือกตัวละคร · แตะกรอบผีเพื่อสลับบท";
  const difficultyEnabled=hasBots(room);
  $("bot").hidden=!difficultyEnabled;
  $("botTitle").textContent=host?"ความยากบอท":"ความยากบอท · โฮสต์เลือก";
  for(const button of $("levels").children){
    button.disabled=!host||!difficultyEnabled;
    button.setAttribute("aria-pressed",String(button.dataset.level===difficulty));
  }
  $("hunterInfo").hidden=difficultyEnabled;
  if(!bot&&!difficultyEnabled){
    $("hunterName").textContent=hunting?"คุณเป็นผี":displayName(room.names?.[ghostSlot],ghostSlot)+" เป็นผี";
    $("hunterHint").textContent=swapRequested?"แตะกรอบผีเพื่อสลับบท":"มีผี 1 คนต่อห้อง";
  }
  let status=botSlots.length?"บอท "+botSlots.length+" · อัตโนมัติ":bot?"บอทเป็นผี":"พร้อมเริ่มเกม";
  if(!host)status="รอโฮสต์เริ่มเกม";
  if(swapRequested)status="รอผู้เล่นสลับบท";
  if(slots.length<2)status=host?"กด + ที่ช่องว่างหรือรอเพื่อน":"รอโฮสต์เพิ่มคน";
  $("roomStatus").textContent=status;
  $("start").hidden=!host;$("start").disabled=!canStart(room);
}
export function syncLobbySpeaking(speakers,root=document.getElementById("roster")){
  const slots=new Set(speakers.map(s=>String(s.slot)));
  for(const seat of root.children){const icon=seat.querySelector(".seatSpeaking");const hidden=!slots.has(seat.dataset.speakerSlot);if(icon.hidden!==hidden)icon.hidden=hidden;}
}
