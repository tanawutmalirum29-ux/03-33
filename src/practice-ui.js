import {createTaskLinkPracticeUI} from "./task-link-practice-ui.js";
import {engineerPracticeView} from "./task-link-practice.js";
import { practiceSandboxView,practiceFloors,practiceDestinations,practiceSpawnItems } from './practice-sandbox.js';
const $=id=>document.getElementById(id);
export function createPracticeUI({world,available,send,onOpen,onClose,onReset}){
 const toggle=$('practiceSandboxToggle'),panel=$('practiceSandbox');let tab='system',floor=null,item='ward',mapStamp='',isOpen=false;
 const status=$('practiceSandboxStatus');
 function message(text){if(status.textContent!==text)status.textContent=text;}
 function command(c){if(!available())return;const result=send(c);message(result?.text||'ยังใช้ไม่ได้');refresh(true);}
 function close(capture=true){const wasOpen=isOpen;isOpen=false;panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(wasOpen&&capture)onClose();}
 function open(){if(!available()||isOpen)return;onOpen();isOpen=true;panel.hidden=false;toggle.setAttribute('aria-expanded','true');message('ใช้ได้เฉพาะห้องฝึก');mapStamp='';refresh(true);$('practiceSandboxClose').focus({preventScroll:true});}
 toggle.onclick=()=>isOpen?close():open();$('practiceSandboxClose').onclick=()=>close();
 panel.onpointerdown=e=>{if(e.target===panel){e.preventDefault();close();}};
 panel.addEventListener('keydown',e=>{if(e.code!=='Tab')return;const buttons=[...panel.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);if(!buttons.length)return;const i=buttons.indexOf(document.activeElement);if(i<0||(e.shiftKey?i===0:i===buttons.length-1)){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}});
 function selectTab(next){tab=next;for(const e of panel.querySelectorAll('[data-sandbox-tab]'))e.setAttribute('aria-pressed',String(e.dataset.sandboxTab===tab));for(const e of panel.querySelectorAll('[data-sandbox-page]'))e.hidden=e.dataset.sandboxPage!==tab;mapStamp='';refresh(true);}
 const engineerUI=createTaskLinkPracticeUI({panel,world,read:engineerPracticeView,send:command,activate:selectTab});
 for(const e of panel.querySelectorAll('[data-sandbox-tab]'))e.onclick=()=>selectTab(e.dataset.sandboxTab);
 for(const [id,action] of [['practiceHumanPlus','addHuman'],['practiceHumanMinus','removeHuman'],['practiceHunterPlus','addHunter'],['practiceHunterMinus','removeHunter']])$(id).onclick=()=>command({action});
 $('practiceHumanAI').onclick=()=>command({action:'ai',side:'human',enabled:!practiceSandboxView(world()).humansAI});
 $('practiceHunterAI').onclick=()=>command({action:'ai',side:'hunter',enabled:!practiceSandboxView(world()).huntersAI});
 $('practiceAllAI').onclick=()=>{const s=practiceSandboxView(world());command({action:'ai',side:'all',enabled:!(s.humansAI||s.huntersAI)});};
 $('practiceTimer').onclick=()=>command({action:'timer',paused:!practiceSandboxView(world()).timerPaused});
 $('practiceRestoreSelf').onclick=()=>command({action:'restore',target:'self'});$('practiceRestoreAll').onclick=()=>command({action:'restore',target:'all'});
 $('practiceSandboxReset').onclick=()=>{if(available()){close(false);onReset();}};
 $('practiceSpawnGround').onclick=()=>command({action:'spawn',type:item,where:'ground'});
 $('practiceSpawnInventory').onclick=()=>command({action:'spawn',type:item,where:'inventory'});
 function button(label,activate){const b=document.createElement('button');b.type='button';b.textContent=label;b.title=label;b.onclick=activate;return b;}
 function renderItems(){const wrap=$('practiceSpawnChoices');wrap.replaceChildren(...practiceSpawnItems.map(({id,name})=>{const b=button(name,()=>{item=id;renderItems();refresh();});b.setAttribute('aria-pressed',String(item===id));return b;}));}
 renderItems();
 function renderWarp(g){
  const list=practiceFloors(g);if(!list.some(q=>q.floor===floor)&&floor!=='actors')floor=list[0]?.floor;
  const data=practiceDestinations(g,floor),sig=JSON.stringify([list,floor,data]);if(sig===mapStamp)return;mapStamp=sig;
  $('practiceWarpFloors').replaceChildren(...[...list,{floor:'actors',name:'ตัวละคร'}].map(q=>{const b=button(q.name,()=>{floor=q.floor;mapStamp='';renderWarp(g);});b.setAttribute('aria-pressed',String(q.floor===floor));return b;}));
  $('practiceWarpPoints').replaceChildren(...data.map(q=>button(q.name,()=>command({action:'warp',target:q.id}))));
 }
 function text(el,value){if(el.textContent!==value)el.textContent=value;}
 function switchState(id,label,on){const b=$(id);text(b,label);b.setAttribute('aria-pressed',String(on));}
 function refresh(force=false){
  const enabled=available();toggle.hidden=!enabled;
  if(!enabled){close(false);return;}if(!isOpen)return;
  const g=world(),s=practiceSandboxView(g);if(!s){close(false);return;}
  text($('practiceHumanCount'),s.humans+' / 8');text($('practiceHunterCount'),s.hunters+' / 2');
  $('practiceHumanPlus').disabled=s.humans>=8;$('practiceHumanMinus').disabled=!s.humanBots;
  $('practiceHunterPlus').disabled=s.hunters>=2;$('practiceHunterMinus').disabled=!s.hunterBots;
  switchState('practiceHumanAI','AI คน: '+(s.humansAI?'เปิด':'ปิด'),s.humansAI);switchState('practiceHunterAI','AI ผี: '+(s.huntersAI?'เปิด':'ปิด'),s.huntersAI);
  switchState('practiceAllAI',s.humansAI||s.huntersAI?'ปิด AI ทั้งหมด':'เปิด AI ทั้งหมด',s.humansAI&&s.huntersAI);switchState('practiceTimer',s.timerPaused?'เวลาเดินต่อ':'หยุดเวลา',s.timerPaused);
  $('practiceSpawnInventory').disabled=!s.actorHuman||item==='light';$('practiceSpawnGround').disabled=item==='light'&&!s.actorHuman;
  if(item==='light')text($('practiceSpawnGround'),'เติมแบตเดิม');else text($('practiceSpawnGround'),'วางใกล้ตัว');
  if(tab==='warp')renderWarp(g);
  engineerUI.refresh(force);
 }
 return {open,close,refresh,get isOpen(){return isOpen;}};
}
