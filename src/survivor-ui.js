import {canStartSelfRevive,selfReviveUsesLeft,rescueFraction,RESCUE_RULES} from "./rescue.js";
import { setActionIcon, setText } from "./action-ui.js";
import { HUMAN_PERKS } from "./survivor-perks.js";

const icons={
  timing:"play-timing",pickup:"play-pickup",collect:"play-pickup",ward:"play-pickup",fuse:"play-pickup",key:"play-pickup",
  clue:"play-read",note:"play-read",camera:"skill-journalist",hide:"play-hide",
  leave:"play-leave",stopCamera:"play-leave",escape:"play-leave",dormEscape:"play-leave",leaveSite:"play-leave",
  roomDoor:"hunt-door",door:"hunt-door",roomLight:"hunt-light",switch:"hunt-light",lift:"hunt-lift",liftCall:"hunt-lift",
  rescue:"perk-solidarity",vault:"vault-wall",romanBuild:"skill-roman",panel:"play-repair",repair:"play-repair",dormOpen:"play-repair",
  case:"play-key",unlock:"play-key",locked:"hunt-lock",busy:"play-wait",useWard:"perk-devotion"
};
const shortVerbs={"อ่านเบาะแส":"อ่าน","รอสักครู่":"รอ","เลือกชั้น":"ลิฟต์","ใช้ไม่ได้":"ล็อก","เปิดประตู":"เปิด","ปิดประตู":"ปิด"};
export function syncUseButton(button,kind,label,ready,detail=label){
  const caption=shortVerbs[label]||label;
  const state=kind==="opening"?"opening":ready?"ready":"blocked";
  if(state==="opening"&&button.style.getPropertyValue("--exit-fill")!==label)
    button.style.setProperty("--exit-fill",label);
  if(button.dataset.state!==state){
    button.dataset.state=state;
    button.classList.toggle("ready",!!ready);
    button.disabled=!ready;
  }
  const text=button.querySelector(".actionCaption");
  setText(text,caption);
  setActionIcon(button,icons[kind]||"play-hand");
  const description=detail+" · E"+(ready?"":" · ยังใช้ไม่ได้");
  if(button.getAttribute("aria-label")!==description)button.setAttribute("aria-label",description);
}

export function syncRescueCallButton(button,remaining,key="E"){
  const seconds=Math.max(0,Math.ceil((Number(remaining)||0)-1e-9));
  button.dataset.rescueCooldown=seconds?"true":"false";
  syncUseButton(button,"rescue",seconds?seconds+" วิ":"ขอความช่วยเหลือ",!seconds,
    seconds?"ขอความช่วยเหลืออีกครั้งใน "+seconds+" วินาที":"ขอความช่วยเหลือ");
  if(key!=="E")button.setAttribute("aria-label",button.getAttribute("aria-label").replace(" · E"," · "+key));
}

export function syncSelfReviveButton(button,p,game){
  const enabled=canStartSelfRevive(game,p)&&p.downed.helper==null;
  const remaining=selfReviveUsesLeft(p),percent=Math.min(99,Math.floor(rescueFraction(p.downed)*100+1e-8));
  button.dataset.rescueCooldown="false";
  const label=p.downed?.self?"หยุด "+percent+"%":remaining?"ชุบตัวเอง "+remaining+"/"+RESCUE_RULES.selfUses:"ชุบตัวเองหมด";
  syncUseButton(button,"rescue",label,enabled,"ชุบตัวเอง 15 วินาที · เหลือ "+remaining+" ครั้ง · "+percent+"%");
}
// These effects are automatic. Only render the local survivor's resolved
// perk and timers, never a consumable or a second activation button.
export function perkStatus(p){
  const def=HUMAN_PERKS[p.perk];
  if(!def)return null;
  const adrenaline=p.perk==="adrenaline";
  const secondWind=p.perk==="secondWind"&&p.secondWind==="active"&&p.injuryTime>0;
  const active=secondWind||adrenaline&&p.adrenalinePending||p.perk==="hope"&&p.hopeActive||p.perk==="instinct"&&p.instinctTime>0;
  const seconds=secondWind?Math.ceil(p.injuryTime):adrenaline?Math.ceil((active?p.adrenalineTime:p.adrenalineWait)||0):0;
  return {name:def.name,detail:def.detail,state:active?"active":seconds?"cooldown":"passive",seconds};
}
export function syncLoadout(badge,passive,p){
  passive.hidden=p.job!=="electrician";
  const status=perkStatus(p);
  badge.hidden=!status;
  if(!status)return;
  setActionIcon(badge,"perk-"+p.perk);
  if(badge.dataset.state!==status.state)badge.dataset.state=status.state;
  const label=status.name+(status.seconds?" · "+status.seconds+" วิ":"");
  setText(badge.querySelector("span"),label);
  if(badge.title!==status.detail)badge.title=status.detail;
}
