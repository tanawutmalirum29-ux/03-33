import {FLICKER} from "./flicker-perk.js";
import { setActionIcon, setText } from "./action-ui.js";
import { INITIAL_SKILL_LOCK } from "./hunter-skill-lock.js";
import { PERKS, GOLD_COOLDOWN, perkActionReady } from "./ghost-perks.js";
import { LISTEN, listening, remainingListens } from "./listen-perk.js";
import { TRACE, traceReady,traceBlockReason,traceReasonText } from "./trace-state.js";

const perkNames={listen:"ฟังเสียง",golden:"ร่างทอง",trace:"วาร์ป",flicker:"พริบตา"};
const recharge={listen:LISTEN.cooldown,golden:GOLD_COOLDOWN,trace:TRACE.cooldown,flicker:FLICKER.cooldown};
const interactionIcons={doorForce:"break",ghostWardrobe:"search",roomLight:"light",switch:"light",lift:"lift",liftCall:"lift",locked:"lock",busy:"lock"};
const verbs={doorForce:"พัง",ghostWardrobe:"ค้น",busy:"รอ",locked:"ล็อก",lift:"ลิฟต์"};

export function syncInteractionButton(button,action){
  button.hidden=!action||action.kind==="liftCall"&&action.verb==="เข้า";
  if(button.hidden)return;
  button.disabled=action.kind==="locked"||action.kind==="busy";
  setText(button.querySelector(".actionCaption"),verbs[action.kind]||action.verb||"ใช้");
  setActionIcon(button,action.kind==="vault"?"vault-wall":"hunt-"+(interactionIcons[action.kind]||"door"));
  button.setAttribute("aria-label",action.text+" · E");
}
export function canUseHunterPerk(g){
  return !g.cursedSwapRemaining&&!g.transit&&(g.perk==="trace"?!g.traceAiming&&traceReady(g):perkActionReady(g));
}
export function syncHunterPerk(button,g,holding){
  const id=g.perk;
  button.hidden=!PERKS[id]?.active;
  if(button.hidden)return;

  // Retain pointer capture until release, through the whole hold.
  const aiming=id==="trace"&&holding;
  const activeTime=id==="listen"?g.listenTime:id==="trace"?(g.traceChannel?.remaining||0):g.goldTime;
  const lockTime=Math.max(g.perkRecharge||0,g.skillLock||0);
  const left=id==="listen"?remainingListens(g):null;
  const spent=left===0;
  button.disabled=!aiming&&!canUseHunterPerk(g);
  button.dataset.state=aiming?"aiming":activeTime>0?"active":spent?"spent":lockTime>0?"cooldown":button.disabled?"blocked":"ready";
  setActionIcon(button,"perk-"+id);
  const blockedCaption=id==="trace"&&button.disabled&&!activeTime&&!lockTime?({stunned:"ติดสตั้น",frozen:"ถูกแช่",wipe:"เช็ดเลือด",attack:"กำลังตี",recovering:"ตั้งหลัก",travel:"เดินทาง",skill:"ใช้สกิล",interacting:"กำลังใช้"})[traceBlockReason(g)]:null;
  setText(button.querySelector(".actionCaption"),listening(g)?"ยกเลิก":aiming?"ปล่อย":spent?"หมด":blockedCaption||perkNames[id]);
  const count=button.querySelector(".perkUses");
  count.hidden=left===null;
  if(left!==null)setText(count,String(left));
  const time=Math.ceil(activeTime||(!spent&&!aiming?lockTime:0)||0);
  setText(button.querySelector("b"),time?String(time):"");
  if(lockTime){
    const duration=g.skillLock>=lockTime?INITIAL_SKILL_LOCK:recharge[id];
    const angle=Math.min(360,Math.round(360*lockTime/duration))+"deg";
    if(button.style.getPropertyValue("--cooldown")!==angle)button.style.setProperty("--cooldown",angle);
  }
  const status=aiming?"ลากเล็ง · ปล่อยวาร์ป · ยกเลิกด้วยปุ่มกากบาทหรือ Esc":
    activeTime>0?(id==="trace"?"กำลังวาร์ป · ":"เหลือ ")+time+" วิ"+(listening(g)?" · กดซ้ำหรือ Q เพื่อยกเลิก":""):
    spent?"หมดจำนวนครั้ง":lockTime>0?"รอ "+time+" วิ":button.disabled?(id==="trace"?traceReasonText(traceBlockReason(g)||"skill"):"ยังใช้ไม่ได้"):
    id==="trace"?"กดค้างเพื่อเล็ง · Q":"พร้อมใช้ · Q";
  const label=PERKS[id].name+" · "+status+(left===null?"":" · เหลือ "+left+" ครั้ง");
  if(button.getAttribute("aria-label")!==label)button.setAttribute("aria-label",label);
  if(button.title!==PERKS[id].detail)button.title=PERKS[id].detail;
}
