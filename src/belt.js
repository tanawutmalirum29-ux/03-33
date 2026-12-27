import { CAPACITY, itemTypes, activeLight, lightPercent, usableLight, canIlluminate, remainingLightStuns } from "./inventory.js";

// Keep the visual charge number, progress stripe, and accessible state
// consistent on the hotbar and the separate mobile torch control.
export function batteryPercent(item){return Math.ceil(Math.max(0,lightPercent(item)-1e-7));}
export function updateBatteryMeter(root, percent, missing = false) {
  const p=Math.max(0,Math.min(100,Math.ceil(percent)));
  const number=root.querySelector(".chargeNumber, #torchCharge");
  const bar=root.querySelector(".chargeBar");
  const label=p+"%";
  const display=missing?"–":label;
  if(number&&number.textContent!==display)number.textContent=display;
  if(bar&&bar.dataset.charge!==label){
    bar.dataset.charge=label;
    bar.style.setProperty("--battery",label);
    bar.dataset.level=p===0?"empty":p<=20?"critical":p<=45?"low":"good";
  }
}
// The button always represents this survivor's sole round-issued torch.
export function syncTorchButton(button, player, requested, suppressed = false) {
  const item=activeLight(player), powered=usableLight(player), ready=canIlluminate(player);
  const on=ready&&!!requested&&!suppressed;
  const state=!item?"missing":suppressed?"suppressed":on?(powered?"on":"emergency-on"):(powered?"off":"emergency-off");
  button.dataset.state=state;
  button.disabled=!ready;
  button.setAttribute("aria-pressed",String(on));
  const percent=batteryPercent(item);
  const remaining=remainingLightStuns(player),total=player?.lightStunsTotal??0;
  const quota=button.querySelector("#torchStuns");
  if(quota){const label=item?(powered?"หยุด "+remaining+"/"+total:"ฉุกเฉิน 3 ม."):"–";if(quota.textContent!==label)quota.textContent=label;}
  button.setAttribute("aria-label",!item?"ไม่มีไฟฉาย":!powered?"ไฟฉายแสงฉุกเฉิน 3 เมตร · ไม่สามารถหยุดผู้ล่า":"ไฟฉาย · แบต "+percent+"% · สิทธิ์หยุดผู้ล่า "+remaining+"/"+total);
  updateBatteryMeter(button,percent,!item);
  return on;
}
export function createBelt(select, hints = {}) {
  const root = document.getElementById("slots");
  const template = document.getElementById("slot").content.firstElementChild;
  const held = document.getElementById("held");
  const discard = document.getElementById("drop");
  let selected = null, last = "";

  function choose(player, index) {
    const item = player.items[index];
    if (item) selected = item.id;
  }
  function cycle(player, delta) {
    const { items } = player;
    if (!items.length) return;
    const i = items.findIndex((item) => item.id === selected);
    selected = items[(Math.max(0, i) + delta + items.length) % items.length].id;
  }

  const buttons = Array.from({ length: CAPACITY }, (_, i) => {
    const button = template.cloneNode(true);
    button.querySelector("b").textContent = i + 1;
    const portrait=button.querySelector(".itemPortrait");
    portrait.onload=()=>{if(portrait.getAttribute("src"))portrait.hidden=false;};
    portrait.onerror=()=>{portrait.hidden=true;};
    root.append(button);
    return button;
  });

  const current = (player) => player.items.find((i) => i.id === selected) || player.items[0];

  function show(player, light, action) {
    const { items } = player;
    const manual = current(player);
    selected = manual?.id;
    // Gold always marks the exact item that G will drop. Green marks items
    // the current interaction can use, without moving the manual selection.
    const required = action?.items || [];
    const active=activeLight(player);
    const state = [selected, light, active?.id, remainingLightStuns(player), ...items.map(i => i.id + "-" + i.type + (i.type==="light"?"-"+batteryPercent(i):"")), "|", ...required.map((i) => i.id)].join();
    if (last === state) return;
    last = state;
    buttons.forEach((b, i) => {
      const item = items[i], info = item && itemTypes[item.type];
      const portrait=b.querySelector(".itemPortrait");
      if(info){
        const source="items/"+item.type+".webp";
        if(portrait.getAttribute("src")!==source){
          portrait.hidden=true;
          portrait.setAttribute("src",source);
        }else if(portrait.complete&&portrait.naturalWidth){portrait.hidden=false;}
      }else{
        portrait.removeAttribute("src");portrait.hidden=true;
      }
      const isLight=item?.type==="light", charge=isLight?batteryPercent(item):0;
      b.classList.toggle("lightItem",isLight);
      b.querySelector(".chargeNumber").hidden=b.querySelector(".chargeBar").hidden=!isLight;
      if(isLight)updateBatteryMeter(b,charge);
      b.setAttribute("aria-label","ช่อง "+(i+1)+" · "+(info?.name||"ว่าง")+(isLight?" · แบต "+charge+"%":""));
      b.disabled = !item;
      b.setAttribute("aria-pressed", String(!!item && item.id === selected));
      b.classList.toggle("off", item?.type === "light" && (!light||active?.id!==item.id));
      b.classList.toggle("required", !!item && required.some((r) => r.id === item.id));
      const activate = item ? () => {
        if (select(item, item.id === selected)) selected = item.id;
      } : null;
      // The joystick already owns the primary touch. Secondary fingers
      // often generate pointerdown but no synthetic click. Handle physical
      // presses directly, never requiring isPrimary or releasing movement.
      b.onpointerdown = activate ? e => {
        if (e.button !== 0) return;
        e.preventDefault();
        activate();
      } : null;
      // Keyboard/assistive activation still emits a detail-zero click.
      // Ignore a physical follow-up click: reselecting a ward or torch
      // would otherwise spend/toggle it twice with one tap.
      b.onclick = activate ? e => { if (e.detail === 0) activate(); } : null;
    });
    discard.disabled = !manual;
    const verb=manual?.type==="light"?"ทำลาย":"ทิ้ง";
    discard.querySelector("span").textContent=verb;
    discard.setAttribute("aria-label", manual ? verb + itemTypes[manual.type].name : "ไม่มีของให้ทิ้ง");
    if (!manual) {
      held.textContent = "มือว่าง";
    } else if (manual.type === "light") {
      const pct=batteryPercent(manual);
      held.textContent = (pct===0?"แสงฉุกเฉิน 3 ม.":light&&active?.id===manual.id?"ไฟฉายเปิดอยู่":"ไฟฉายปิดอยู่")+" · "+pct+"% · หยุด "+remainingLightStuns(player)+"/"+(player.lightStunsTotal??0);
    } else {
      const hint = hints[manual.type];
      held.textContent = itemTypes[manual.type].name + (hint ? " · " + hint : "");
    }
  }

  const selectedWard = (p) => p.items.find(({ id, type }) => id === selected && type === "ward");
  function usingWard(game, p, action) {
    return !!selectedWard(p) && (!action || action.kind === "locked");
  }
  return { choose, cycle, show, current, usingWard, selectedWard };
}
