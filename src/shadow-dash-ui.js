import {SHADOW,shadowActive} from "./shadow-skill.js";
export function shadowDashPresentation(actor,own=true){
 const visible=own&&shadowActive(actor);
 const rush=Math.max(0,Number(actor?.shadowRush?.remaining)||0);
 const gap=Math.max(0,Number(actor?.shadowGap)||0);
 const waiting=visible&&(rush>0||gap>0);
 const time=waiting?(rush||gap):0;
 const fraction=waiting?Math.min(1,time/(rush?SHADOW.travel:SHADOW.gap)):0;
 return {state:!visible?"blocked":waiting?"wait":"ready",busy:waiting,disabled:!visible,
  time:time?Math.max(.01,Math.ceil((time-1e-9)*100)/100).toFixed(2):"",
  caption:!waiting?"พุ่งเงา":rush?"กำลังพุ่ง":"พักสั้น",
  fraction};
}
export function syncShadowDashButton(button,actor,own){
 const p=shadowDashPresentation(actor,own);
 button.disabled=p.disabled;
 button.dataset.state=p.state;button.dataset.busy=String(p.busy);
 const text=button.querySelector("#shadowDashTime"),caption=button.querySelector(".actionCaption");
 if(text.textContent!==p.time)text.textContent=p.time;
 if(caption.textContent!==p.caption)caption.textContent=p.caption;
 const label=p.caption+(p.time?" · "+p.time+" วิ":" · กดค้างเพื่อพุ่งต่อเนื่อง · F");
 if(button.getAttribute("aria-label")!==label)button.setAttribute("aria-label",label);
 button.setAttribute("aria-busy",String(p.busy));
 button.style.setProperty("--cooldown",Math.round(p.fraction*360)+"deg");
 return p;
}
