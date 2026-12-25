import { jobs, ghosts } from "./abilities.js";

const $ = (id) => document.getElementById(id);
const labels = {
  easy: { name: "ง่าย" }, normal: { name: "ปกติ" }, hard: { name: "ยาก" },
};
const choices = {
  soloJob: jobs, soloGhost: ghosts, roomJob: jobs, roomGhost: ghosts, difficulty: labels, soloLevel: labels,
  quality: { normal: { name: "ปกติ" }, low: { name: "ประหยัดเครื่อง" } },
};
export function setChoice(id, key) {
  const button = $(id);
  button.value = key;
  button.textContent = choices[id][key].name;
  button.setAttribute("aria-label", button.dataset.label + " · " + button.textContent);
}

let opener, accept, previousFocus;
const layer = $("panels"), box = $("box"), popup = $("popup");
export const popupOpen = () => !popup.hidden;
function hidePopup() {
  if (popup.hidden) return;
  popup.hidden = true;
  box.inert = false;
  opener?.setAttribute("aria-expanded","false");
  opener?.focus({preventScroll:true});
  opener = accept = null;
}
export function showPanel(section) {
  if (layer.hidden) previousFocus = document.activeElement;
  if (!layer.hidden && box.dataset.section === section) return;
  hidePopup();
  layer.hidden = false;
  box.dataset.section = section;
  box.setAttribute("aria-label", $(section).querySelector("h2")?.textContent || "03:33");
  $("home").inert = $("hud").inert = true;
  box.scrollTop = 0;
  box.focus({ preventScroll:true });
}
export function closePanel() {
  hidePopup();
  layer.hidden = true;
  $("home").inert = !$("entry").hidden;
  $("hud").inert = false;
  if (!$("home").hidden) previousFocus?.focus({preventScroll:true});
}

function present(button, heading, question) {
  opener = button;
  box.inert = true;
  popup.hidden = false;
  $("popupTitle").textContent = heading;
  $("choiceList").hidden = question;
  $("question").hidden = !question;
  $("popupCard").setAttribute("role", question ? "alertdialog" : "dialog");
  $("popupCard").scrollTop = 0;
}
export function askToLeave(button, text, onLeave) {
  present(button, "ออกจากเกม?", true);
  $("questionText").textContent = text;
  accept = onLeave;
  $("stay").focus({preventScroll:true});
}
function pick(button) {
  const list = $("choiceList");
  const id = button.id;
  present(button, button.dataset.label, false);
  button.setAttribute("aria-expanded","true");
  list.replaceChildren();
  for (const [key, item] of Object.entries(choices[id])) {
    const option = document.createElement("button");
    option.type = "button";
    option.value = key;
    option.setAttribute("role","option");
    option.setAttribute("aria-selected",String(button.value === key));
    const name = document.createElement("b");
    name.textContent = item.name;
    option.append(name);
    if (item.skill) {
      const detail = document.createElement("span");
      detail.textContent = item.skill + " · " + item.detail;
      option.append(detail);
    }
    option.onclick = () => {
      setChoice(id,key);
      hidePopup();
      button.dispatchEvent(new Event("change",{bubbles:true}));
    };
    list.append(option);
  }
  list.querySelector('[aria-selected="true"]').focus();
}

export function setupPanels(dismiss) {
  for (const [id, data] of Object.entries(choices)) {
    const button = $(id);
    setChoice(id,button.value || Object.keys(data)[0]);
    button.setAttribute("aria-haspopup","listbox");
    button.setAttribute("aria-expanded","false");
    button.setAttribute("aria-controls","choiceList");
    button.onclick = () => pick(button);
  }
  $("popupBack").onclick = $("stay").onclick = hidePopup;
  $("leaveNow").onclick = () => {
    const action = accept;
    hidePopup();
    action?.();
  };
  popup.onclick = (e) => { if (e.target === popup) hidePopup(); };
  document.addEventListener("keydown", (e) => {
    if (layer.hidden) return;
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (popupOpen()) hidePopup();
      else dismiss();
      return;
    }
    if (popupOpen()) {
      e.stopPropagation();
      if (!$("choiceList").hidden && ["ArrowUp","ArrowDown","Home","End"].includes(e.code)) {
        e.preventDefault();
        const options = Array.from($("choiceList").children);
        const i = options.indexOf(document.activeElement);
        const next = e.code === "Home" ? 0 : e.code === "End" ? options.length-1 : i+(e.code === "ArrowUp" ? -1 : 1);
        options[(next+options.length)%options.length].focus();
      }
    }
    if (e.code === "Tab") {
      const buttons = [...(popupOpen() ? popup : box).querySelectorAll("button:enabled,input:enabled")]
        .filter((item) => item.getClientRects().length);
      if (!buttons.length) return;
      const index = buttons.indexOf(document.activeElement);
      if (index < 0 || (e.shiftKey ? index === 0 : index === buttons.length-1)) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length-1 : 0].focus();
      }
    }
  },true);
}
