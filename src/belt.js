import { inventory, items, lowerStory } from "./story.js";
import { canWard } from "./game.js";

export function createBelt(select) {
  const root = document.getElementById("slots");
  const icons = ["light", "fuse", "key", "tape", "ward"];
  const buttons = items.map((name, index) => {
    const button = document.getElementById("slot").content.firstElementChild.cloneNode(true);
    button.querySelector("b").textContent = index + 1;
    button.querySelector("use").setAttribute("href", "#i-" + icons[index]);
    button.querySelector("span").textContent = name;
    button.onclick = () => select(index, selected === index);
    root.append(button);
    return button;
  });
  let selected = 0, last;
  function choose(game, player, index) {
    if (inventory(game, player)[index]) selected = index;
  }
  function cycle(game, player, delta) {
    const counts = inventory(game, player);
    do {
      selected = (selected + delta + counts.length) % counts.length;
    } while (!counts[selected]);
  }
  function show(game, player, light, action) {
    const counts = inventory(game, player);
    if (!counts[selected]) selected = 0;
    // Temporarily equip the required quest item, restoring the manual choice on departure.
    const held = action?.item ?? selected;
    const lower = lowerStory(game);
    const state = [lower, held, action?.item, light, ...counts].join();
    if (last === state) return;
    last = state;
    const names = lower ? ["ไฟฉาย", "สมุดเวร", "ฟิล์ม", "เทปเสียง", "ยันต์"] : items;
    buttons.forEach((b, i) => {
      b.querySelector("span").textContent = names[i];
      const icon = lower && i === 1 ? "map" : lower && i === 2 ? "tape" : icons[i];
      b.querySelector("use").setAttribute("href", "#i-" + icon);
      b.disabled = !counts[i];
      b.setAttribute("aria-pressed", String(i === held));
      b.classList.toggle("off", !i && !light);
      b.querySelector("small").textContent = i === 1 || i === 4 ? counts[i] : "";
    });
    const hints = [light ? "ไฟฉายเปิดอยู่" : "ไฟฉายปิดอยู่", "ฟิวส์ · ตู้ไฟทางเหนือ", "กุญแจ · กล่องห้อง 312",
      "เทป · เครื่องเสียงทางใต้", "ยันต์ · ใช้เมื่อผีอยู่ใกล้"];
    if (lower) hints[1] = hints[2] = "ส่งหลักฐานที่แฟกซ์ทางใต้";
    document.getElementById("held").textContent = action?.kind === "fax" ? "ถืออัตโนมัติ · สมุดเวรและฟิล์ม" :
      action?.item != null ? "ถืออัตโนมัติ · " + names[held] : hints[held];
  }
  function usingWard(game, p, action) {
    return selected === 4 && (!action || action.kind === "locked") && canWard(p, game.ghost);
  }
  return { choose, cycle, show, usingWard };
}
