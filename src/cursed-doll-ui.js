// Independent controls share the same presentation in production and browser QA.
export function syncCursedDollControls(controls,list,{shown,blocked=false}){
 controls.hidden=!shown;if(!shown)return;
 for(const [i,b] of [...controls.querySelectorAll("button")].entries()){
   const s=list[i]||{locked:true,remaining:0,signal:0};
   b.disabled=!s.ready||blocked;
   b.dataset.state=s.swapRemaining?"swapping":s.locked?"locked":s.remaining>0?"wait":s.placed?"placed":"ready";
   b.style.setProperty("--doll-progress",((1-(s.swapRemaining||0))*360)+"deg");
   b.style.setProperty("--doll-signal",String(s.signal||0));
   b.querySelector("b").textContent=s.swapRemaining?"↻":s.locked?"🔒":s.remaining>0?String(Math.ceil(s.remaining)):String(i+1);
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
