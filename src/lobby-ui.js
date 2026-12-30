import { HUMAN_PERKS } from "./survivor-perks.js";
import { PERKS } from "./ghost-perks.js";
import { displayName } from "./player-name.js";
import { jobs, ghosts } from "./abilities.js";
import { canStart, canAddBot, difficultyLabels, isBotSeat, realSlots, ghostPresent, seatAt, seatToken, waitingSlots, pendingSeatRequest, ghostCard, hunterCard, capacity, seatCount, survivorSeats } from "./room.js";
const $ = id => document.getElementById(id);

// Pure permissions shared by rendering and click dispatch.
export function seatPermission(room,me,index,locked=false){
 const ghost=!!ghostCard(room,index);
 const slot=seatAt(room,index),present=slot!==undefined,ai=present&&(slot===null||isBotSeat(room,slot));
 const host=me===0, own=slot===me, pending=pendingSeatRequest(room,me);
 const mode=own?"configure":ai&&host?"ai-configure":present&&!ai?"swap":"move";
 const select=!locked&&(own||!pending)&&realSlots(room).includes(me);
 let action="";
 if(!locked&&host){
   if(!present&&(ghost||canAddBot(room)))action="add";
   else if(ai)action="remove";
   else if(present&&slot!==0)action="kick";
 }
 return {ghost,slot,present,ai,select,action,mode,token:seatToken(room,index)};
}
const seatLabel=(room,index)=>index>=survivorSeats(room)?"ช่องผี "+(index-survivorSeats(room)+1):index<0?"รอที่นั่ง":"ที่นั่ง "+(index+1);

export function renderSeatRequest(room,me){
 const request=pendingSeatRequest(room,me),card=$("seatSwap");
 card.hidden=!request;
 if(!request)return;
 const incoming=request.to===me;
 const name=displayName(room.names?.[incoming?request.from:request.to],incoming?request.from:request.to);
 $("seatSwapText").textContent=incoming?name+" ขอแลกตำแหน่ง · คุณจะไป "+seatLabel(room,request.fromIndex):
   "รอ "+name+" ยอมรับการสลับไป "+seatLabel(room,request.toIndex);
 $("seatAccept").hidden=!incoming;
 $("seatDecline").textContent=incoming?"ปฏิเสธ":"ยกเลิก";
 card.dataset.request=String(request.id);
 card.dataset.incoming=String(incoming);
}
// Reuse each scroll container and its seats across room updates. The wire
// indices always run through all survivors first, then the hunter slots.
function teamSeats(list,count){
  if(list.children.length!==count){
    list.replaceChildren();
    for(let i=0;i<count;i++)list.append($("seat").content.cloneNode(true));
  }
  return list.children;
}
export function renderRoom(room, me, locked, portraits) {
  const { slots, difficulty, botSlots = [] } = room;
  const cards=[room,room.second].filter(Boolean).filter(ghostPresent);
  const bot=cards.some(c=>c.ghostSlot===null),host=me===0,hunting=!!hunterCard(room,me);
  $("connecting").hidden=true;$("room").hidden=false;
  $("members").textContent="ผู้เล่น "+realSlots(room).length+" / " +capacity(room);
  $("invite").hidden=locked;$("closedRoom").hidden=!locked;
  const humans=survivorSeats(room),ghostsCount=seatCount(room)-humans;
  const seats=[...teamSeats($("humanSeats"),humans),...teamSeats($("ghostSeats"),ghostsCount)];
  let humanCount=0;
  for(const [index,seat] of seats.entries()){
    const {ghost,slot,present,ai,select,action,mode}=seatPermission(room,me,index,false);
    const card=ghostCard(room,index);
    if(present&&!ghost)humanCount++;
    seat.dataset.index=String(index);
    seat.dataset.mode=mode;
    seat.dataset.speakerSlot=present&&!ai?String(slot):"";
    seat.querySelector(".seatSpeaking").hidden=true;
    for(const [c,v] of [["present",present],["spooky",ghost],["botSeat",ai],["self",me===slot],["selectable",select]])seat.classList.toggle(c,v);
    const selectButton=seat.querySelector(".seatSelect"),actionButton=seat.querySelector(".seatAction");
    const perkButton=seat.querySelector(".seatPerk"),minorButton=seat.querySelector(".seatMinorPerk");
    const ownHuman=!ghost&&slot===me,ownGhost=ghost&&slot===me;
    const teammate=!hunting&&!ghost&&present&&!ai&&slot!==me;
    perkButton.hidden=!(ownHuman||ownGhost||teammate);
    perkButton.disabled=teammate;
    minorButton.hidden=!(ownHuman||ownGhost);
    const minorIds=ownGhost?card.ghostMinorPerks:room.humanMinorPerks?.[slot];
    minorButton.textContent="เสริม "+(minorIds?.length||0)+"/2";
    minorButton.setAttribute("aria-label","เลือกเปิร์กเสริม "+(minorIds?.length||0)+"/2");
    if(!perkButton.hidden){
      const id=ownGhost?card.ghostPerk||"lightborn":room.humanPerks?.[slot]||"composure";
      perkButton.classList.toggle("humanPerk",!ownGhost);
      perkButton.querySelector("use").setAttribute("href","#i-perk-"+id);
      perkButton.title=(ownGhost?PERKS[id]:HUMAN_PERKS[id])?.name||"เลือกเปิร์ก";
      perkButton.setAttribute("aria-label",(teammate?"เปิร์กเพื่อน · ":"เลือกเปิร์ก · ")+perkButton.title);
    }
    selectButton.disabled=!select;
    selectButton.setAttribute("aria-label",mode==="configure"?(ghost?"เลือกชนิดผี":"เลือกตัวละครของคุณ"):mode==="ai-configure"?"ตั้งค่าบอทหรือย้ายที่นั่ง":mode==="swap"?"ขอสลับตำแหน่งกับ "+displayName(room.names?.[slot],slot):"ย้ายไป "+seatLabel(room,index));
    if(mode==="configure"||mode==="ai-configure")selectButton.setAttribute("aria-haspopup","listbox");else selectButton.removeAttribute("aria-haspopup");
    actionButton.hidden=!action;actionButton.disabled=!action;actionButton.dataset.action=action;
    actionButton.textContent=action==="add"?"+":"−";
    actionButton.setAttribute("aria-label",action==="add"?(ghost?"เพิ่มบอทผี":"เพิ่มบอทคน"):action==="remove"?(ghost?"นำบอทผีออก":"นำบอทออก"):"เตะผู้เล่นออก");
    actionButton.title=actionButton.getAttribute("aria-label");
    seat.querySelector(".seatNo").hidden=!present;
    seat.querySelector(".vacant").hidden=present;
    seat.querySelector(".occupied").hidden=!present;
    seat.querySelector(".vacantLabel").textContent=ghost?"ช่องผีว่าง "+(index-humans+1):"ที่นั่งว่าง "+(index+1);
    seat.querySelector(".vacant use").setAttribute("href",ghost?"#i-ghost":"#i-person");
    if(!present)continue;
    const random=ghost&&card.ghostRandom===true;
    seat.querySelector(".seatNo").textContent=ai?"AI":"P"+(slot+1);
    const portrait=seat.querySelector("img"),key=ghost?card.ghostType:room.careers[slot];
    portrait.dataset.role=key;
    portrait.src=(ghost?portraits.ghosts:portraits.humans)[key];
    portrait.classList.toggle("randomPortrait",random);
    seat.querySelector(".you").hidden=me!==slot;
    seat.querySelector(".name svg").toggleAttribute("hidden",slot!==0);
    seat.querySelector(".name span").textContent=slot===null?"บอท":displayName(room.names?.[slot],slot);
    seat.querySelector(".role").textContent=ghost?(random?"สุ่มชนิดผี":ghosts[card.ghostType].name):jobs[room.careers[slot]].name;
  }
  $("humanCount").textContent=humanCount+" / "+humans;
  $("ghostCount").textContent=cards.length+" / "+ghostsCount;
  const waiting=waitingSlots(room);
  renderSeatRequest(room,me);
  const difficultyButton=$("lobbyDifficulty");
  const level=Object.hasOwn(difficultyLabels,difficulty)?difficulty:"normal";
  difficultyButton.disabled=!host;
  difficultyButton.dataset.level=level;
  difficultyButton.textContent=difficultyLabels[level];
  difficultyButton.setAttribute("aria-label","ความยาก : "+difficultyLabels[level]);
  difficultyButton.title=host?"กดเพื่อเปลี่ยนความยาก":"โฮสต์เลือกความยาก";
  let status=botSlots.length?"บอท "+botSlots.length+" · อัตโนมัติ":bot?"บอทเป็นผี":"พร้อมเริ่มเกม";
  if(!host)status="รอโฮสต์เริ่มเกม";
  if(slots.length<2&&!room.second)status=host?"ต้องมีเพื่อนหรือเพิ่มบอทคนอีก 1 คน":"รอโฮสต์เพิ่มคน";
  if(!cards.length)status=host?"กด + เพิ่มบอทผี หรือย้ายไปช่องผี":"รอผู้ล่า หรือย้ายไปช่องผี";
  else if(!humanCount)status="ต้องมีผู้รอดชีวิตอย่างน้อย 1 คน";
  if(waiting.includes(me))status="แตะช่องว่างเพื่อเลือกที่นั่ง หรือขอสลับกับเพื่อน";
  else if(waiting.length)status="รอเลือกที่นั่ง "+(waiting.length>1?waiting.length+" คน":displayName(room.names?.[waiting[0]],waiting[0]));
  if(pendingSeatRequest(room,me))status="รอการตอบรับสลับตำแหน่ง";
  if(host&&(room.seatRequests??[]).length)status="รอคำขอสลับตำแหน่ง";
  $("roomStatus").textContent=status;$("roomStatus").title=status;
  $("start").hidden=!host;$("start").disabled=!canStart(room);
}
export function syncLobbySpeaking(speakers,root=document.getElementById("roster")){
  const slots=new Set(speakers.map(s=>String(s.slot)));
  // While joining/resuming, the roster may still have old/placeholder
  // nodes. Do not let a missing cosmetic badge abort the game loop.
  for(const seat of root?.querySelectorAll?.(".seat")??root?.children??[]){
    const icon=seat.querySelector(".seatSpeaking");
    if(!icon)continue;
    const hidden=!slots.has(seat.dataset.speakerSlot);
    if(icon.hidden!==hidden)icon.hidden=hidden;
  }
}
