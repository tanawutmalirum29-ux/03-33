import { CAPACITY, itemTypes, activeLight, lightPercent } from "./inventory.js";
import { canWard } from "./game.js";

// Keep the visual charge number, progress stripe, and accessible state
// consistent on the hotbar and the separate mobile torch control.
export function batteryPercent(item){return Math.ceil(Math.max(0,lightPercent(item)-1e-7));}
export function updateBatteryMeter(root, percent) {
  const p=Math.max(0,Math.min(100,Math.ceil(percent)));
  const number=root.querySelector(".chargeNumber, #torchCharge");
  const bar=root.querySelector(".chargeBar");
  const label=p+"%";
  if(number&&number.textContent!==label)number.textContent=label;
  if(bar&&bar.dataset.charge!==label){
    bar.dataset.charge=label;
    bar.style.setProperty("--battery",label);
    bar.dataset.level=p===0?"empty":p<=20?"critical":p<=45?"low":"good";
  }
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
    const portrait=button.querySelector(".itemPortrait"), fallback=button.querySelector(".itemFallback");
    portrait.onload=()=>{if(portrait.getAttribute("src")){portrait.hidden=false;fallback.hidden=true;}};
    portrait.onerror=()=>{portrait.hidden=true;fallback.hidden=false;};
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
    const state = [selected, light, active?.id, ...items.map(i => i.id + "-" + i.type + (i.type==="light"?"-"+batteryPercent(i):"")), "|", ...required.map((i) => i.id)].join();
    if (last === state) return;
    last = state;
    buttons.forEach((b, i) => {
      const item = items[i], info = item && itemTypes[item.type];
      const icon = b.querySelector("use");
      const portrait=b.querySelector(".itemPortrait"),fallback=b.querySelector(".itemFallback");
      if(info){
        icon.setAttribute("href","#i-"+info.icon);
        const source="items/"+item.type+".webp";
        if(portrait.getAttribute("src")!==source){
          portrait.hidden=true;fallback.hidden=false;
          portrait.setAttribute("src",source);
        }else if(portrait.complete&&portrait.naturalWidth){portrait.hidden=false;fallback.hidden=true;}
      }else{
        icon.removeAttribute("href");
        portrait.removeAttribute("src");portrait.hidden=true;fallback.hidden=true;
      }
      b.querySelector(".itemLabel").textContent=info?.name||"";
      const isLight=item?.type==="light", charge=isLight?batteryPercent(item):0;
      b.classList.toggle("lightItem",isLight);
      b.querySelector(".chargeNumber").hidden=b.querySelector(".chargeBar").hidden=!isLight;
      if(isLight)updateBatteryMeter(b,charge);
      b.setAttribute("aria-label","ช่อง "+(i+1)+" · "+(info?.name||"ว่าง")+(isLight?" · แบต "+charge+"%":""));
      b.disabled = !item;
      b.setAttribute("aria-pressed", String(!!item && item.id === selected));
      b.classList.toggle("off", item?.type === "light" && (!light||active?.id!==item.id));
      b.classList.toggle("required", !!item && required.some((r) => r.id === item.id));
      b.onclick = item ? () => {
        if (select(item, item.id === selected)) selected = item.id;
      } : null;
    });
    discard.disabled = !manual;
    discard.setAttribute("aria-label", manual ? "ทิ้ง" + itemTypes[manual.type].name : "ไม่มีของให้ทิ้ง");
    if (!manual) {
      held.textContent = "มือว่าง";
    } else if (manual.type === "light") {
      const pct=batteryPercent(manual);
      held.textContent = (pct===0?"ไฟฉายแบตหมด":light&&active?.id===manual.id?"ไฟฉายเปิดอยู่":"ไฟฉายปิดอยู่")+" · "+pct+"%";
    } else {
      const hint = hints[manual.type];
      held.textContent = itemTypes[manual.type].name + (hint ? " · " + hint : "");
    }
  }

  const selectedWard = (p) => p.items.find(({ id, type }) => id === selected && type === "ward");
  function usingWard(game, p, action) {
    return !!selectedWard(p) && (!action || action.kind === "locked") && canWard(p, game.ghost);
  }
  return { choose, cycle, show, current, usingWard, selectedWard };
}
