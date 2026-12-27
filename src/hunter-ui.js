import { INITIAL_SKILL_LOCK } from "./hunter-skill-lock.js";
import { PERKS, GOLD_COOLDOWN, perkActionReady } from "./ghost-perks.js";
import { LISTEN, listening, remainingListens } from "./listen-perk.js";
import { TRACE, remainingTraces, traceReady } from "./trace-state.js";

const skillNames={warden:"พุ่ง",blackout:"ล่องหน",shadow:"ร่างเงา"};
const perkNames={listen:"ฟังเสียง",golden:"ร่างทอง",trace:"วาร์ป"};
const recharge={listen:LISTEN.cooldown,golden:GOLD_COOLDOWN,trace:TRACE.cooldown};
const interactionIcons={doorForce:"break",ghostWardrobe:"search",roomLight:"light",switch:"light",lift:"lift",liftCall:"lift",locked:"lock",busy:"lock"};
const verbs={doorForce:"พัง",ghostWardrobe:"ค้น",busy:"รอ",locked:"ล็อก",lift:"ลิฟต์"};

function setText(node,value){
  if(node.textContent!==value)node.textContent=value;
}
export function setActionIcon(button,id){
  const icon=button.querySelector("use");
  if(icon.getAttribute("href")!=="#i-"+id)icon.setAttribute("href","#i-"+id);
}
export function syncHunterSkill(button,g){
  setText(button.querySelector(".hunterCaption"),skillNames[g.type]||"สกิล");
}
export function syncInteractionButton(button,action){
  button.hidden=!action||action.kind==="liftCall"&&action.verb==="เข้า";
  if(button.hidden)return;
  button.disabled=action.kind==="locked"||action.kind==="busy";
  setText(button.querySelector(".hunterCaption"),verbs[action.kind]||action.verb||"ใช้");
  setActionIcon(button,"hunt-"+(interactionIcons[action.kind]||"door"));
  button.setAttribute("aria-label",action.text+" · E");
}
export function canUseHunterPerk(g){
  return !g.cursedSwapRemaining&&!g.transit&&(g.perk==="trace"?traceReady(g):perkActionReady(g));
}
export function syncHunterPerk(button,g,holding){
  const id=g.perk;
  button.hidden=!PERKS[id]?.active;
  if(button.hidden)return;

  // Retain pointer capture until release, including the last available use.
  const aiming=id==="trace"&&holding;
  const activeTime=id==="listen"?g.listenTime:id==="trace"?(g.traceChannel?.remaining||aiming&&g.traceAimRemaining):g.goldTime;
  const lockTime=Math.max(g.perkRecharge||0,g.skillLock||0);
  const left=id==="listen"?remainingListens(g):id==="trace"?remainingTraces(g):null;
  const spent=left===0;
  button.disabled=!aiming&&!canUseHunterPerk(g);
  button.dataset.state=aiming?"aiming":activeTime>0?"active":spent?"spent":lockTime>0?"cooldown":button.disabled?"blocked":"ready";
  setActionIcon(button,"perk-"+id);
  setText(button.querySelector(".hunterCaption"),listening(g)?"ยกเลิก":aiming?"ปล่อย":spent?"หมด":perkNames[id]);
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
  const status=aiming?"เล็งภารกิจ · ปล่อยวาร์ป · "+Math.ceil(g.traceAimRemaining||TRACE.aimSeconds)+" วิ":
    activeTime>0?"เหลือ "+time+" วิ"+(listening(g)?" · กดซ้ำหรือ Q เพื่อยกเลิก":""):
    spent?"หมดจำนวนครั้ง":lockTime>0?"รอ "+time+" วิ":button.disabled?"ยังใช้ไม่ได้":
    id==="trace"?"กดค้างเพื่อเล็ง · Q":"พร้อมใช้ · Q";
  const label=PERKS[id].name+" · "+status+(left===null?"":" · เหลือ "+left+" ครั้ง");
  if(button.getAttribute("aria-label")!==label)button.setAttribute("aria-label",label);
  if(button.title!==PERKS[id].detail)button.title=PERKS[id].detail;
}
