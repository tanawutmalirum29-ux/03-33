import { CAPACITY, itemTypes } from "./inventory.js";
import { canWard } from "./game.js";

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
    const state = [selected, light, ...items.map(({id,type}) => id + "-" + type), "|", ...required.map((i) => i.id)].join();
    if (last === state) return;
    last = state;
    buttons.forEach((b, i) => {
      const item = items[i], info = item && itemTypes[item.type];
      const icon = b.querySelector("use");
      if (info) icon.setAttribute("href", "#i-" + info.icon);
      else icon.removeAttribute("href");
      b.querySelector("span").textContent = info?.name || "";
      b.setAttribute("aria-label", "ช่อง " + (i + 1) + " · " + (info?.name || "ว่าง"));
      b.disabled = !item;
      b.setAttribute("aria-pressed", String(!!item && item.id === selected));
      b.classList.toggle("off", item?.type === "light" && !light);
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
      held.textContent = light ? "ไฟฉายเปิดอยู่" : "ไฟฉายปิดอยู่";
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
