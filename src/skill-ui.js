import {shadowSkillLocked} from "./hunter-skill-lock.js";
import {VELCROSS} from "./velcross-rift.js";
import {romanUsesLeft} from "./roman-wall.js";
import { JOURNALIST,photoUsesLeft } from "./journalist-rules.js";
import { humanCooldownMultiplier } from "./survivor-perks.js";
import { skillCooldown } from "./ghost-perks.js";
import { skillOf, guardUsesLeft, noviceUsesLeft } from "./abilities.js";

// The icon, overlay and timer share one fixed circle. The timer does not
// participate in layout, even when its value changes digit count.
export function skillPresentation(actor, blocked=false) {
  const ability=skillOf(actor);
  if(actor.type==="osman"&&actor.worldId>0)return {id:"osman",state:blocked?"blocked":"ready",seconds:Math.ceil(actor.osmanWorldRemaining||0),remaining:null,range:0,disabled:!!blocked,label:"กลับโลกจริง ณ จุดที่ยืน",title:"กลับโลกจริง ณ จุดที่ยืน · ไม่ปิดโลกภาพถ่าย",returnWorld:true};
  const id=actor.job||actor.type;
  if(id==="raven"){
    const charges=actor.ravenCharges??2,gap=actor.ravenGap||0,recovery=actor.ravenRecovery||0,active=actor.ravenActive;
    const seconds=Math.ceil(gap||recovery),disabled=!!blocked||active||gap>0||charges<=0;
    return {id,state:active?"active":disabled?(gap||charges<=0?"cooldown":"blocked"):"ready",seconds,remaining:charges,range:gap>0?gap/3:recovery/35,disabled,label:ability.skill+" · เหลือ "+charges+" ครั้ง"+(gap?" · รอ "+Math.ceil(gap)+" วิ":""),title:ability.detail};
  }
  if(id==="velcross"){
    const r=actor.velcrossRift,dash=!!actor.velcrossDash,rec=actor.velcrossRecovery||0,cd=Math.max(actor.recharge||0,actor.skillLock||0);
    const near=!!r?.a&&r.a.floor===actor.floor&&Math.hypot(r.a.x-actor.x,r.a.z-actor.z)<=VELCROSS.near;
    const caption=dash?"พุ่งอยู่":rec?"ตั้งหลัก":cd?"รอ":r?.b?near?"พุ่ง A→B":"กลับไป A":r?"วาง B":"วาง A";
    const time=rec||cd||r?.remaining||0;
    return {id,caption,state:dash||r?"active":rec?"blocked":cd?"cooldown":blocked?"blocked":"ready",seconds:Math.ceil(time),remaining:null,
      range:cd?Math.min(1,cd/Math.max(VELCROSS.cooldown,actor.skillLock||0)):0,disabled:!!blocked||dash||rec>0||cd>0||!!r?.b&&!near,
      label:ability.skill+" · "+caption,title:ability.skill+" — "+ability.detail};
  }
  if(id==="kairos"){
    const t=Math.max(0,actor.kairosRemaining||0),cd=Math.max(0,actor.kairosCooldown||0),seconds=Math.ceil(t||cd);
    return {id,state:t>0?"active":cd>0?"cooldown":blocked?"blocked":"ready",seconds,remaining:null,
      range:t>0?t/10:Math.min(1,cd/(ability.cooldown*humanCooldownMultiplier(actor))),
      disabled:!!blocked||cd>0,urgent:t>0&&t<=3,label:t>0?ability.skill+" · ย้อนเวลาอีก "+seconds+" วิ":cd>0?ability.skill+" · รอ "+seconds+" วิ":blocked?ability.skill+" · ยังบันทึกเวลาไม่ได้":ability.skill+" · บันทึกอดีต",
      title:ability.skill+" — "+ability.detail};
  }
  if(id==="osman"&&actor.osmanPhoto?.approaching)return {id,state:"active",seconds:0,remaining:null,range:0,disabled:true,label:"กำลังเดินไปหลังกล้อง",title:"กำลังเดินไปหลังกล้อง · ขยับเพื่อยกเลิก"};
  if(id==="osman"&&actor.osmanPhoto?.remaining>0){const seconds=Math.ceil(actor.osmanPhoto.remaining);return {id,state:"active",seconds,remaining:null,range:0,disabled:true,label:ability.skill+" · กำลังถ่ายภาพ "+seconds+" วิ",title:ability.skill+" — "+ability.detail};}
  if(id==="osman"&&actor.osmanWorldRemaining>0)return {id,state:"active",seconds:Math.ceil(actor.osmanWorldRemaining),remaining:null,range:0,disabled:true,worldOpen:true,label:"โลกภาพถ่ายยังเปิดอยู่",title:ability.skill+" — "+ability.detail};
  const power=Math.max(0,Number(actor.power)||0);
  const lock=actor.type&&((actor.type==="shadow"&&shadowSkillLocked(actor))||(actor.type!=="shadow"&&(actor.type!=="osman"||actor.respawnSeq)))?Number(actor.skillLock)||0:0;
  const recharge=Math.max(0,Number(actor.recharge)||0,lock);
  const remaining=actor.job==="guard"?guardUsesLeft(actor):actor.job==="novice"?noviceUsesLeft(actor):actor.job==="journalist"?photoUsesLeft(actor):actor.job==="roman"?romanUsesLeft(actor):null;
  blocked=blocked||remaining===0;
  const aiming=id==="journalist"&&!!actor.photoAiming&&!recharge;
  const shadowing=id==="shadow"&&actor.shadowActive===true;
  const linking=id==="engineer"&&actor.taskLinkActive===true&&!recharge;
  const wallAim=id==="roman"&&actor.romanAiming===true&&!recharge;
  const state=aiming||shadowing||linking||wallAim?"active":ability.passive?"passive":power>0?"active":recharge>0?"cooldown":blocked?"blocked":"ready";
  const seconds=linking?0:Math.ceil(aiming?JOURNALIST.focus-(actor.photoProgress||0):power||recharge);
  const cooldown=id==="engineer"||id==="roman"?ability.cooldown:actor.job?ability.cooldown*humanCooldownMultiplier(actor):skillCooldown(actor,ability.cooldown);
  const fraction=cooldown?Math.min(1,Math.max(0,recharge/Math.max(cooldown,lock>0?30:0))):0;
  const label=ability.skill+(wallAim?" · เล็งกำแพง · กดใช้เพื่อวาง":linking?" · ยกเลิกการเชื่อม":shadowing?" · คืนร่าง":aiming?" · เล็งอีก "+seconds+" วิ":ability.passive?" · ติดตัว":power?" · ทำงานอีก "+seconds+" วิ":recharge?" · รอ "+seconds+" วิ":blocked?" · ยังใช้ไม่ได้":" · พร้อมใช้");
  return {id,state,seconds,remaining,range:fraction,disabled:linking?!!blocked:!!(!shadowing&&(recharge||blocked||ability.passive)),label:label+(remaining===null?"":" · เหลือ "+remaining+" ครั้ง"),title:ability.skill+" — "+ability.detail};
}
export function syncSkillButton(button,actor,blocked=false) {
  const info=skillPresentation(actor,blocked);
  const icon=button.querySelector("use"),number=button.querySelector("#charge");
  const uses=button.querySelector(".skillUses");if(uses){uses.hidden=info.remaining===null;uses.textContent=info.remaining??"";}
  const href="#i-skill-"+info.id;
  if(icon.getAttribute("href")!==href)icon.setAttribute("href",href);
  if(button.dataset.state!==info.state)button.dataset.state=info.state;
  if(info.urgent)button.dataset.urgent="true";else delete button.dataset.urgent;
  if(button.disabled!==info.disabled)button.disabled=info.disabled;
  const text=info.seconds?String(info.seconds):"";
  if(number.textContent!==text)number.textContent=text;
  if(button.getAttribute("aria-label")!==info.label)button.setAttribute("aria-label",info.label);
  if(button.title!==info.title)button.title=info.title;
  const angle=(Math.round(info.range*3600)/10)+"deg";
  if(button.style.getPropertyValue("--cooldown")!==angle)button.style.setProperty("--cooldown",angle);
  return info;
}
