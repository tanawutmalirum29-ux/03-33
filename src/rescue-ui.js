import {selfReviveUsesLeft,downCount, RESCUE_RULES, rescueFraction, rescueDuration} from "./rescue.js";
import {setText, setActionIcon} from "./action-ui.js";
import {HIT_ESCAPE, HUMAN_PERKS} from "./survivor-perks.js";

// Read a single confirmed clock from the patient's record. Do not advance
// it locally: packets may arrive late, helpers may leave, and taps may queue.
export function rescueDisplay(game,slot){
  const me=game?.players?.[slot];
  if(!me||game.result||me.escaped||me.eliminated)return null;
  const patient=!!me.downed,target=patient?me:game.players[me.rescuing];
  const down=target?.downed;
  if(!down){
    if(me.rescueCompleteUntil>game.team?.time)return {mode:"saved",title:"ช่วยลุกสำเร็จ",percent:100,fraction:1};
    if(me.secondWind!=="active"||!me.injuryTime)return null;
    return {mode:"sprint",title:HUMAN_PERKS.secondWind.name+" +60%",seconds:me.injuryTime,
      fraction:me.injuryTime/HIT_ESCAPE.seconds};
  }
  const helper=game.players[down.helper];
  const helping=!!helper&&game.players[helper.rescuing]===target;
  if(!patient&&(!helping||helper!==me))return null;
  const fraction=rescueFraction(down);
  const self=patient&&game.selfRevive&&!!down.self;
  const mode=helping?"help":self?"self":fraction?"paused":"waiting";
  const title=helping?(patient?(helper.name||"เพื่อน")+" กำลังช่วยคุณ":"กำลังช่วย "+(target.name||"เพื่อน")):
    self?"กำลังชุบตัวเอง":fraction?"หยุดชั่วคราว":patient&&game.selfRevive&&selfReviveUsesLeft(me)?"ชุบตัวเองหรือรอเพื่อน":"รอเพื่อนช่วย";
  // A live attempt cannot reach 100% until the host has actually revived
  // the survivor. Every connected client rounds the same way.
  const status={mode,title,fraction,percent:Math.min(99,Math.floor(fraction*100+1e-8))};
  if(patient){
    status.bleed=Math.max(0,Math.ceil(down.remaining));
    status.count=downCount(me);
    status.health=down.remaining/rescueDuration(game,me);
  }
  return status;
}

export function syncRescuePanel(panel,status){
  panel.hidden=!status;
  if(!status)return;
  const {mode,title,seconds,percent,fraction,bleed,count,health}=status;
  if(panel.dataset.mode!==mode){
    panel.dataset.mode=mode;
    setActionIcon(panel,mode==="sprint"?"perk-secondWind":"perk-solidarity");
  }
  setText(panel.querySelector("#rescueLabel"),title);
  const readout=panel.querySelector("#rescueValue");
  readout.hidden=mode==="waiting";
  if(!readout.hidden)setText(readout,mode==="sprint"?(Math.ceil(seconds*10-1e-7)/10).toFixed(1)+" วิ":percent+"%");
  const progress=panel.querySelector("progress");
  progress.hidden=readout.hidden;
  if(!progress.hidden){
    progress.value=fraction;
    progress.setAttribute("aria-label",mode==="sprint"?"เฮือกสุดท้าย":"ความคืบหน้าการช่วยลุก");
  }
  const state=panel.querySelector("#downState");
  state.hidden=bleed==null;
  if(!state.hidden){
    const clock=state.querySelector("#downClock"),blood=state.querySelector("progress");
    clock.hidden=mode==="help"||mode==="self";
    blood.hidden=!clock.hidden;
    setText(state.querySelector("span"),"ล้ม "+count+"/"+RESCUE_RULES.maxDowns+(clock.hidden?" · เลือดที่เหลือ":" · หมดเวลาใน"));
    if(clock.hidden)blood.value=health;
    else setText(clock,bleed+" วิ");
  }
}
