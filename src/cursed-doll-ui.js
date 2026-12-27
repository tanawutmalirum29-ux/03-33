import { CURSED_DOLL } from "./cursed-doll.js";
import { setActionIcon } from "./hunter-ui.js";

// Independent controls share the same presentation in production and browser QA.
export function syncCursedDollControls(controls,list,{shown,blocked=false}){
 controls.hidden=!shown;if(!shown)return;
 for(const [i,b] of [...controls.querySelectorAll("button")].entries()){
   const s=list[i]||{locked:true,remaining:0,signal:0};
   b.disabled=!s.ready||blocked;
   b.dataset.state=s.swapRemaining?"swapping":s.locked?"locked":s.remaining>0?"wait":s.placed?"placed":"ready";
   const duration=s.placed?CURSED_DOLL.swapCooldown:CURSED_DOLL.firstUnlock;
   const progress=s.swapRemaining?1-s.swapRemaining/CURSED_DOLL.swapSeconds:s.remaining/duration;
   b.style.setProperty("--doll-progress",Math.round(progress*360)+"deg");
   b.style.setProperty("--doll-signal",String(s.signal||0));
   setActionIcon(b,s.locked?"hunt-lock":"skill-cursedDoll");
   const timer=b.querySelector("b"),caption=b.querySelector(".hunterCaption");
   const time=s.remaining>0&&!s.locked?String(Math.ceil(s.remaining)):"";
   const text=(s.locked?"ล็อก":s.placed?"สลับ":"วาง")+" "+(i+1);
   if(timer.textContent!==time)timer.textContent=time;
   if(caption.textContent!==text)caption.textContent=text;
   b.setAttribute("aria-label","ตุ๊กตา "+(i+1)+" · "+(s.swapRemaining?"กำลังสลับร่าง":s.locked?"โจมตีมนุษย์สำเร็จก่อน":s.remaining>0?"รอ "+Math.ceil(s.remaining)+" วิ":s.placed?"สลับร่าง":"วางตุ๊กตา")+" · "+(i===0?"R":"Y"));
 }
}
export function bindCursedDollControls(controls,request){
 for(const b of controls.querySelectorAll("button")){
   const press=()=>request(Number(b.dataset.index));
   b.onpointerdown=e=>{if(e.pointerType==="mouse"&&e.button!==0)return;e.preventDefault();press();};
   b.onclick=e=>{if(e.detail===0)press();};
 }
}
