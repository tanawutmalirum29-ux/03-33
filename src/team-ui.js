import { itemTypes } from "./inventory.js";
import { displayName } from "./player-name.js";
import { nearbyTeammates, canTransfer, activeCallout, CALLOUTS } from "./team-play.js";

const itemName=i=>itemTypes[i.type]?.name||i.type;
const $=id=>document.getElementById(id);
const element=(tag,text,klass)=>{
  const node=document.createElement(tag);if(text!=null)node.textContent=text;if(klass)node.className=klass;return node;
};
// Pick a direction using the visible wheel geometry, including rotated
// screens. Releasing in its center or outside the wheel cancels.
export function wheelChoice(x,y,bounds,options){
  const cx=bounds.left+bounds.width/2,cy=bounds.top+bounds.height/2,d=Math.hypot(x-cx,y-cy);
  if(d<18)return null;
  for(const [kind,r] of options)if(x>=r.left&&x<=r.left+r.width&&y>=r.top&&y<=r.top+r.height)return kind;
  if(d>Math.min(bounds.width,bounds.height)*.5+12)return null;
  let best=null,score=Infinity;
  for(const [kind,r] of options){
    const k=Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2);
    if(k<score){best=kind;score=k;}
  }
  return best;
}
export function createTeamUI(send,currentItem,onOpen,notice=()=>{},onQuickOpen=()=>{}) {
  const button=$("team"),menu=$("calloutMenu"),wheel=$("calloutWheel"),panel=$("teamPanel"),list=$("teamMembers"),details=$("teamDetails"),incoming=$("teamOffers"),roster=$("playerRoster");
  let selected=null,previous="",rosterSig="",world=null,me=null,open=false,offerId=null,allowed=false,held=null,holdTimer=null,choice=null,lastPointer=0;
  const options=()=>[...wheel.querySelectorAll("[data-ping]")].map(el=>[el.dataset.ping,el.getBoundingClientRect()]);
  function quickClose(){clearTimeout(holdTimer);held=null;choice=null;menu.hidden=true;wheel.hidden=true;button.setAttribute("aria-expanded","false");for(const el of wheel.querySelectorAll("[data-ping]"))el.classList.remove("chosen");}
  function close(){quickClose();open=false;panel.hidden=true;selected=null;previous="";}
  function toggle(){
    if(open){close();return;}
    if(button.disabled||button.hidden||!world)return;
    if(!menu.hidden||!wheel.hidden){quickClose();return;}
    menu.hidden=false;button.setAttribute("aria-expanded","true");onQuickOpen();
  }
  function signal(kind){if(allowed&&kind&&Object.hasOwn(CALLOUTS,kind))send({type:"ping",kind});quickClose();}
  for(const node of menu.querySelectorAll("button"))node.onclick=()=>signal(node.dataset.ping);
  button.onpointerdown=e=>{
    if(!allowed||e.button!==0&&e.pointerType==="mouse")return;
    e.preventDefault();lastPointer=performance.now();held={id:e.pointerId};choice=null;
    try{button.setPointerCapture(e.pointerId);}catch{}
    holdTimer=setTimeout(()=>{if(held){menu.hidden=true;wheel.hidden=false;button.setAttribute("aria-expanded","true");onQuickOpen();}},330);
  };
  function select(e){choice=wheelChoice(e.clientX,e.clientY,wheel.getBoundingClientRect(),options());for(const el of wheel.querySelectorAll("[data-ping]"))el.classList.toggle("chosen",el.dataset.ping===choice);}
  button.onpointermove=e=>{if(held?.id===e.pointerId&&!wheel.hidden)select(e);};
  button.onpointerup=e=>{
    if(held?.id!==e.pointerId)return;
    e.preventDefault();lastPointer=performance.now();clearTimeout(holdTimer);held=null;
    if(!wheel.hidden){select(e);signal(choice);}else toggle();
  };
  button.onpointercancel=button.onlostpointercapture=()=>{if(held)quickClose();};
  button.onclick=e=>{if(e.detail===0&&performance.now()-lastPointer>400)toggle();};
  $("teamClose").onclick=close;
  function action(parent,text,msg,disabled=false){
    const b=element("button",text);b.type="button";b.disabled=disabled;b.onclick=()=>send(msg);parent.append(b);
  }
  function openItems(slot){
    if(!allowed||!world?.players[slot]||slot===Number(me)||world.players[slot].eliminated)return;
    quickClose();selected=slot;open=true;panel.hidden=false;previous="";onOpen();render();
  }
  function renderRoster(game,slot,hunter){
    roster.hidden=hunter;
    const entries=hunter?[]:Object.entries(game?.players||{}),sig=JSON.stringify(entries.map(([id,p])=>[id,p.name,p.lives,p.eliminated,p.bot,activeCallout(game,slot,id)?.kind,allowed]));
    if(sig===rosterSig)return;rosterSig=sig;roster.replaceChildren();
    for(const [id,p] of entries){
      const own=Number(id)===Number(slot),call=activeCallout(game,slot,id),lives=p.eliminated?0:Math.max(0,Math.min(2,p.lives??2));
      const row=element("button",null,"rosterPlayer");row.type="button";row.disabled=!allowed||own||p.eliminated;
      row.dataset.slot=id;row.classList.toggle("dead",!!p.eliminated);row.classList.toggle("own",own);
      const name=element("span",own?(game?.players[slot]?.name||"คุณ"):displayName(p.name,id),"rosterName");
      if(p.bot)name.textContent="AI · "+displayName(p.name,id);
      row.append(name,element("span","♥".repeat(lives)+"♡".repeat(2-lives),"rosterHearts"));
      row.setAttribute("aria-label",name.textContent+" เหลือ "+lives+" หัวใจ"+(call?" · "+call.text:""));
      if(call){const badge=element("span",call.text,"rosterCallout");badge.dataset.kind=call.kind;row.append(badge);}
      row.onclick=()=>openItems(Number(id));roster.append(row);
    }
  }
  function render(){
    if(!open||!world?.team)return;
    const p=world.players[me],team=world.team,peers=Object.entries(world.players).filter(([id])=>Number(id)!==Number(me)),nearby=nearbyTeammates(world,me);
    if(!peers.some(([id,q])=>Number(id)===selected&&!q.eliminated))selected=Number(peers.find(([,q])=>!q.eliminated)?.[0]??-1);
    const heldItem=currentItem(p),chosen=world.players[selected],offers=Object.values(team.offers||{}).filter(o=>o.to===Number(me)||o.from===Number(me));
    const sig=JSON.stringify([selected,heldItem?.id,peers.map(([id,q])=>[id,q.name,q.eliminated,q.items?.map(i=>[i.id,i.type])]),nearby,offers]);
    if(sig===previous)return;previous=sig;list.replaceChildren();details.replaceChildren();incoming.replaceChildren();
    for(const [id,q] of peers){
      const row=element("button",null,"teamMember");row.type="button";row.disabled=!!q.eliminated;
      row.setAttribute("aria-pressed",String(Number(id)===selected));row.append(element("strong",displayName(q.name,id)),element("small",q.eliminated?"หมดชีวิต":nearby.includes(Number(id))?"อยู่ใกล้":"อยู่ไกล"));
      row.onclick=()=>{selected=Number(id);previous="";render();};list.append(row);
    }
    if(chosen&&!chosen.eliminated){
      const group=element("div",null,"teamActions");action(group,heldItem?"ส่ง "+itemName(heldItem):"เลือกของก่อน",{type:"offer",to:selected,itemId:heldItem?.id},!heldItem||!nearby.includes(selected));
      if(chosen.bot&&canTransfer(world,selected,me))for(const i of chosen.items||[])action(group,"ขอ "+itemName(i),{type:"requestItem",from:selected,itemId:i.id});
      details.append(group);
      if(!nearby.includes(selected))details.append(element("small","ต้องอยู่ใกล้ 2 ม.","teamStatus"));
    }
    for(const o of offers){
      const row=element("div",null,"teamOffer");row.append(element("span",o.to===Number(me)?displayName(world.players[o.from]?.name,o.from)+" ส่ง "+(itemTypes[o.type]?.name||"ของ"):"รอรับของ"));
      if(o.to===Number(me)){action(row,"รับ",{type:"accept",id:o.id});action(row,"ปฏิเสธ",{type:"reject",id:o.id});}
      else action(row,"ยกเลิก",{type:"cancelOffer",id:o.id});incoming.append(row);
    }
  }
  function refresh(game,slot,permitted){
    world=game;me=slot;const hunter=game?.ghost.slot===slot,team=game?.team,real=game?.players[slot],others=Object.keys(game?.players||{}).length>1;
    allowed=!!(permitted&&team&&real&&others&&!hunter);
    button.disabled=!allowed;button.hidden=!allowed;
    renderRoster(game,slot,hunter);
    if(!allowed){close();offerId=null;return;}
    const offer=Object.values(team.offers||{}).find(o=>o.to===Number(slot));
    if(offer&&offer.id!==offerId){offerId=offer.id;notice("มีเพื่อนส่งของ · แตะชื่อเพื่อนเพื่อรับ");}
    else if(!offer)offerId=null;
    button.classList.toggle("teamPending",!!offer);
    render();
  }
  return {toggle,close,refresh,quickClose,get open(){return open;},get calloutOpen(){return !menu.hidden||!wheel.hidden;}};
}
