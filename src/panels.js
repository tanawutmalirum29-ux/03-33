import {minorRegistry,normalizeMinorPerks,MINOR_LIMIT} from "./minor-perks.js";
import { jobs, ghosts } from "./abilities.js";
import { panelScrollDelta } from "./landscape.js";

const $ = (id) => document.getElementById(id);
import {botLevels} from "./bot-level.js";
const choices = {
  soloJob: jobs, soloGhost: ghosts, difficulty: botLevels, soloLevel: botLevels,
  quality: { normal: { name: "ปกติ" }, low: { name: "ประหยัดเครื่อง" }, high:{name:"สูง"}, ultra:{name:"สูงสุด"} },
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
export function hidePopup() {
  if (popup.hidden) return;
  popup.hidden = true;
  if (!$("scoreContent").hidden) {
    $("scoreContent").replaceChildren();
    $("scoreContent").hidden = true;
    $("popupCard").classList.remove("scorePopup");
  }
  box.inert = false;
  opener?.setAttribute("aria-expanded","false");
  opener?.focus({preventScroll:true});
  opener = accept = null;
}
export function showScorePopup(button, heading, content) {
  present(button, heading, false);
  $("choiceList").hidden = true;
  $("popupCard").classList.add("scorePopup");
  $("scoreContent").replaceChildren(content);
  $("scoreContent").hidden = false;
  button.setAttribute("aria-expanded", "true");
  $("popupBack").focus({preventScroll:true});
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
  const list=$("choiceList");
  list.hidden = question;
  // Preview grids are a special presentation; do not leak layout or ARIA
  // semantics into difficulty, room code, warp or confirmation dialogs.
  list.classList.remove("characterList","perkList","practiceOpponentList","minorPerkList");
  list.removeAttribute("aria-multiselectable");
  list.setAttribute("role","listbox");
  $("popupCard").classList.remove("characterPicker","perkPicker");
  $("lobbyHelp").hidden = true;
  $("question").hidden = !question;
  $("popupCard").setAttribute("role", question ? "alertdialog" : "dialog");
  $("popupCard").scrollTop = 0;
}
export function askToLeave(button, text, onLeave, heading="ออกจากเกม?") {
  present(button, heading, true);
  $("questionText").textContent = text;
  $("leaveNow").textContent=heading==="เตะผู้เล่นออก?"?"เตะออก":"ออกจากเกม";
  accept = onLeave;
  $("stay").focus({preventScroll:true});
}

export function chooseMinorPerksPopup(button,side,current,onPick){
  present(button,"เปิร์กเสริม · เลือกได้ 2 อย่าง",false);
  const list=$("choiceList");list.replaceChildren();list.classList.add("minorPerkList");
  list.setAttribute("role","group");
  button.setAttribute("aria-expanded","true");
  let selected=normalizeMinorPerks(side,current);
  const options=[];
  const confirm=document.createElement("button");confirm.type="button";confirm.className="minorConfirm";
  function update(){
    for(const option of options){const active=selected.includes(option.value);option.setAttribute("aria-pressed",String(active));option.disabled=!active&&selected.length>=MINOR_LIMIT;}
    confirm.textContent="ยืนยัน · "+selected.length+"/2";
  }
  for(const [id,item] of Object.entries(minorRegistry(side))){
    const option=document.createElement("button");option.type="button";option.value=id;
    const name=document.createElement("b"),description=document.createElement("span");name.textContent=item.name;description.textContent=item.detail;option.append(name,description);
    option.onclick=()=>{selected=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id].slice(0,MINOR_LIMIT);update();};
    options.push(option);list.append(option);
  }
  confirm.onclick=()=>{hidePopup();onPick([...selected]);};list.append(confirm);update();
  options[0]?.focus({preventScroll:true});
}
export function choosePerkPopup(button,items,current,onPick,heading="เลือกเปิร์กผี (ส่วนตัว)"){
  // A disabled perk remains previewable (as before), but cannot be committed.
  choosePreviewPopup(button,heading,items.map(item=>({...item,icon:"#i-perk-"+item.key,
    detail:(item.disabled?"ใช้กับตัวละครหรือจำนวนคนปัจจุบันไม่ได้ · ":"")+(item.detail||"")})),current,onPick,true);
}

// Shared by lobby, solo and practice. Previewing a role is deliberately
// separate from committing it, so reading a skill cannot replace a seat.
export function chooseCharacterPopup(button,heading,items,current,onPick){
  return choosePreviewPopup(button,heading,items,current,onPick,false);
}
function choosePreviewPopup(button,heading,items,current,onPick,perk){
  if(!items.length)return;
  const list=$("choiceList");present(button,heading,false);
  button.setAttribute("aria-expanded","true");list.replaceChildren();
  list.classList.add("characterList");list.setAttribute("role","group");
  $("popupCard").classList.add("characterPicker");
  if(perk){list.classList.add("perkList");$("popupCard").classList.add("perkPicker");}
  // Left is the selected role/perk preview; right is image/icon-only options.
  const preview=document.createElement("div");preview.className="characterPreview";
  const portraitMount=document.createElement("div");portraitMount.className="characterPreviewVisual";
  const detail=document.createElement("div");detail.className=perk?"characterDetail perkDetail":"characterDetail";detail.setAttribute("aria-live","polite");
  const detailTitle=document.createElement("b"),skill=document.createElement("small"),description=document.createElement("p");
  skill.className="characterSkill";description.tabIndex=0;description.setAttribute("aria-label",perk?"คำอธิบายเปิร์ก":"คำอธิบายสกิล");detail.append(detailTitle,skill,description);
  const confirm=document.createElement("button");confirm.type="button";confirm.className=perk?"characterConfirm perkConfirm":"characterConfirm";confirm.textContent="ยืนยัน";
  preview.append(portraitMount,detail,confirm);
  const grid=document.createElement("div");grid.className=perk?"characterGrid perkGrid":"characterGrid";
  grid.setAttribute("role","listbox");grid.setAttribute("aria-labelledby","popupTitle");
  function visual(item,klass){
    if(item.image){const portrait=document.createElement("img");portrait.src=item.image;portrait.alt="";portrait.className=klass;portrait.draggable=false;return portrait;}
    const icon=document.createElementNS("http://www.w3.org/2000/svg","svg");icon.classList.add(klass,"characterGlyph");icon.setAttribute("viewBox","0 0 24 24");icon.setAttribute("aria-hidden","true");
    const use=document.createElementNS("http://www.w3.org/2000/svg","use");use.setAttribute("href",item.icon||"#i-person");icon.append(use);return icon;
  }
  let selected=current;
  function update(id){
    const item=items.find(x=>x.key===id);if(!item)return;
    selected=id;for(const tile of grid.children)tile.setAttribute("aria-selected",String(tile.value===id));
    portraitMount.replaceChildren(visual(item,"characterHero"));
    detailTitle.textContent=item.name;detailTitle.title=item.name;skill.textContent=item.skill||"";skill.title=item.skill||"";skill.style.visibility=item.skill?"visible":"hidden";
    description.textContent=item.detail||"";description.style.visibility=item.detail?"visible":"hidden";description.scrollTop=0;
    confirm.disabled=!!item.disabled;confirm.setAttribute("aria-label","ยืนยัน · "+item.name);
  }
  for(const item of items){
    const tile=document.createElement("button");tile.type="button";tile.className="characterTile";tile.value=item.key;
    const label=item.name+(item.skill?" · "+item.skill:"")+(perk&&item.disabled?" · ใช้ไม่ได้":"");
    tile.setAttribute("role","option");tile.setAttribute("aria-label",label);tile.title=label;
    tile.disabled=!perk&&!!item.disabled;if(perk)tile.dataset.unavailable=String(!!item.disabled);tile.append(visual(item,"characterPortrait"));
    tile.onclick=()=>update(item.key);grid.append(tile);
  }
  confirm.onclick=()=>{if(confirm.disabled)return;hidePopup();onPick(selected);};
  list.append(preview,grid);
  update(items.some(x=>x.key===current&&(perk||!x.disabled))?current:(items.find(x=>perk||!x.disabled)||items[0]).key);
  const focused=grid.querySelector('[aria-selected="true"]:not(:disabled)')||confirm;focused.focus({preventScroll:true});
  if(perk&&focused.parentElement===grid)focused.scrollIntoView?.({block:"nearest",inline:"nearest"});
}

export function chooseFrom(button,heading,items,current,onPick){
  const list=$("choiceList");
  present(button,heading,false);button.setAttribute("aria-expanded","true");list.replaceChildren();
  for(const item of items){
    const choice=document.createElement("button");choice.type="button";choice.value=item.key;
    choice.setAttribute("role","option");choice.setAttribute("aria-selected",String(item.key===current));
    if(item.image){const picture=document.createElement("img");picture.src=item.image;picture.alt="";picture.className="choicePortrait";choice.append(picture);}
    const name=document.createElement("b");name.textContent=item.name;choice.append(name);
    if(item.detail){const detail=document.createElement("span");detail.textContent=item.detail;choice.append(detail);}
    choice.onclick=()=>{hidePopup();onPick(item.key);};list.append(choice);
  }
  (list.querySelector('[aria-selected="true"]')||list.firstElementChild)?.focus();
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

// The game surface disables browser panning/zooming at the root. A modal
// must still be scrollable by a single finger, including the clockwise
// portrait fallback where logical Y corresponds to physical -X.
function installPanelScroll() {
  let drag = null;
  const scrollable = target => {
    if (target.closest?.("input, textarea, select, [contenteditable]")) return null;
    for (let el = target; el && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
      if (el === box || el.id === "popupCard" || el.id === "practiceSandbox") break;
    }
    return null;
  };
  document.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || !e.target.closest?.("#box, #popupCard, #practiceSandbox")) { drag = null; return; }
    const el = scrollable(e.target), t = e.touches[0];
    drag = el ? { el, id:t.identifier, x:t.clientX, y:t.clientY, moved:false } : null;
  }, {passive:true,capture:true});
  document.addEventListener("touchmove", e => {
    if (!drag || e.touches.length !== 1) { drag = null; return; }
    const t = e.touches[0]; if (t.identifier !== drag.id) return;
    const delta = panelScrollDelta(t.clientX-drag.x,t.clientY-drag.y,document.documentElement.classList.contains("turned"));
    if (!drag.moved && Math.abs(delta) < 5) return;
    drag.moved = true; drag.x=t.clientX; drag.y=t.clientY;
    if(e.cancelable)e.preventDefault(); drag.el.scrollTop += delta;
  }, {passive:false,capture:true});
  for(const type of ["touchend","touchcancel"]) document.addEventListener(type,e=>{
    if(drag?.moved && e.cancelable)e.preventDefault();drag=null;
  }, {passive:false,capture:true});
}

export function setupPanels(dismiss) {
  installPanelScroll();
  $("seatGuide").onclick = () => {
    present($("seatGuide"),"วิธีเลือกที่นั่ง",false);
    $("choiceList").hidden=true;
    $("lobbyHelp").hidden=false;
    $("popupBack").focus({preventScroll:true});
  };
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
    if (layer.hidden || box.hidden) return; // A practice puzzle handles its own Tab and Escape.
    if (e.code === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (popupOpen()) hidePopup();
      else dismiss();
      return;
    }
    if (popupOpen()) {
      e.stopPropagation();
      const list=$("choiceList"),grid=list.querySelector(".characterGrid");
      const directional=grid?["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Home","End"]:["ArrowUp","ArrowDown","Home","End"];
      if (!list.hidden && directional.includes(e.code) && !e.target?.closest?.(".characterDetail p")) {
        e.preventDefault();
        const options = Array.from(list.querySelectorAll('[role="option"]:not(:disabled)'));
        if(!options.length)return;
        const i = options.indexOf(document.activeElement);
        const columns=grid?getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length:1;
        const delta=e.code==="ArrowUp"?-columns:e.code==="ArrowDown"?columns:e.code==="ArrowLeft"?-1:1;
        const next = e.code === "Home" ? 0 : e.code === "End" ? options.length-1 : i<0?0:i+delta;
        options[(next+options.length)%options.length].focus();
      }
    }
    if (e.code === "Tab") {
      const buttons = [...(popupOpen() ? popup : box).querySelectorAll('button:enabled,input:enabled,[tabindex="0"]')]
        .filter(item => item.getClientRects().length);
      if (!buttons.length) return;
      const index = buttons.indexOf(document.activeElement);
      if (index < 0 || (e.shiftKey ? index === 0 : index === buttons.length-1)) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length-1 : 0].focus();
      }
    }
  },true);
}
