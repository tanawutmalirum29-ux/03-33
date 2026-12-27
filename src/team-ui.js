import { survivorRoster } from "./game.js";
import { itemTypes } from "./inventory.js";
import { displayName } from "./player-name.js";
import { applySanityBadge } from "./sanity-ui.js";
import { nearbyTeammates, canTransfer, activeCallout, CALLOUTS } from "./team-play.js";

const itemName=i=>itemTypes[i.type]?.name||i.type;
const $=id=>document.getElementById(id);
const element=(tag,text,klass)=>{
  const node=document.createElement(tag);if(text!=null)node.textContent=text;if(klass)node.className=klass;return node;
};
// The centered wheel is only a visual guide; movement is relative to
// the actual initial touch/press on !. Select by direction (not distance).
export function wheelChoice(dx,dy,bounds,options){
  const d=Math.hypot(dx,dy);
  if(d<12)return null;
  const cx=bounds.left+bounds.width/2,cy=bounds.top+bounds.height/2;
  let best=null,score=-Infinity;
  for(const [kind,r] of options){
    const vx=r.left+r.width/2-cx,vy=r.top+r.height/2-cy,n=Math.hypot(vx,vy);
    if(!n)continue;
    const k=(dx*vx+dy*vy)/(d*n);
    if(k>score){best=kind;score=k;}
  }
  return best;
}
export function createTeamUI(send,currentItem,onOpen,notice=()=>{},onQuickOpen=()=>{}) {
  const button=$("team"),menu=$("calloutMenu"),wheel=$("calloutWheel"),panel=$("teamPanel"),list=$("teamMembers"),details=$("teamDetails"),incoming=$("teamOffers"),roster=$("playerRoster");
  let selected=null,previous="",rosterSig="",world=null,me=null,open=false,offerId=null,allowed=false,held=null,holdTimer=null,choice=null,lastPointer=0;
  const sanityBadges=new Map();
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
    e.preventDefault();lastPointer=performance.now();held={id:e.pointerId,x:e.clientX,y:e.clientY,px:e.clientX,py:e.clientY};choice=null;
    try{button.setPointerCapture(e.pointerId);}catch{}
    holdTimer=setTimeout(()=>{if(held){menu.hidden=true;wheel.hidden=false;button.setAttribute("aria-expanded","true");onQuickOpen();select(held.px,held.py);}},330);
  };
  function select(x,y){if(!held)return;choice=wheelChoice(x-held.x,y-held.y,wheel.getBoundingClientRect(),options());for(const el of wheel.querySelectorAll("[data-ping]"))el.classList.toggle("chosen",el.dataset.ping===choice);}
  button.onpointermove=e=>{if(held?.id!==e.pointerId)return;held.px=e.clientX;held.py=e.clientY;if(!wheel.hidden)select(e.clientX,e.clientY);};
  button.onpointerup=e=>{
    if(held?.id!==e.pointerId)return;
    e.preventDefault();lastPointer=performance.now();clearTimeout(holdTimer);
    if(!wheel.hidden){select(e.clientX,e.clientY);signal(choice);}else {held=null;toggle();}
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
  function renderRoster(game,slot,hunter,now,osman){
    const photoRoster=osman?.portal?osman.roster:null;
    const entries=Object.entries(photoRoster||(hunter?(game.roundRoster||survivorRoster(game)):(game?.players||{})));
    roster.hidden=!entries.length;roster.dataset.photo=String(!!photoRoster);roster.dataset.large=String(entries.length>4);roster.parentElement?.classList.toggle("largeRoster",entries.length>4);roster.parentElement?.classList.toggle("teamSanityRoster",!hunter&&entries.length>0);
    const sig=JSON.stringify([hunter,slot,entries.map(([id,p])=>[id,p.name,p.lives,p.eliminated,!!p.downed,p.bot,p.photo?.hearts,p.photo?.downed,!!photoRoster,hunter?null:activeCallout(game,slot,id)?.text,allowed])]);
    if(sig===rosterSig){
      for(const [id,badge] of sanityBadges)applySanityBadge(badge,game.teamSanity?.[id],now);
      return;
    }
    rosterSig=sig;roster.replaceChildren();sanityBadges.clear();
    for(const [id,p] of entries){
      const own=!hunter&&Number(id)===Number(slot),call=hunter?null:activeCallout(game,slot,id),lives=p.eliminated?0:Math.max(0,Math.min(2,p.lives??2));
      const row=element("button",null,"rosterPlayer");row.type="button";row.disabled=!allowed||own||p.eliminated||!!p.downed;
      row.dataset.slot=id;row.classList.toggle("dead",!!p.eliminated);row.classList.toggle("downedPlayer",!!p.downed);row.classList.toggle("own",own);
      const playerName=p.bot?"AI · "+displayName(p.name,id):own?(p.name?displayName(p.name,id):"คุณ"):displayName(p.name,id);
      const realLabel=playerName+(p.downed?" · ล้ม":"");
      const name=element("span",photoRoster?null:realLabel,"rosterName");
      if(photoRoster)name.append(element("span","จริง","rosterWorldTag"),element("span",realLabel,"rosterNameText"));
      const vitals=element("span",null,"rosterVitals");
      vitals.append(element("span","♥".repeat(lives)+"♡".repeat(2-lives),"rosterHearts"));
      if(!hunter&&!p.eliminated){
        const sanityBadge=element("span",null,"rosterSanity");
        sanityBadge.setAttribute("role","meter");sanityBadge.setAttribute("aria-valuemin","0");sanityBadge.setAttribute("aria-valuemax","100");
        // Shared SVG symbol, not an emoji dependent on platform/colour font.
        sanityBadge.innerHTML='<svg class="sanityDim" viewBox="0 1 24 22" aria-hidden="true"><use href="#i-sanity"/></svg><svg class="sanityBright" viewBox="0 1 24 22" aria-hidden="true"><use href="#i-sanity"/></svg>';
        vitals.append(sanityBadge);sanityBadges.set(id,sanityBadge);
      }
      row.append(name,vitals);
      row.dataset.rosterLabel=(photoRoster?"โลกจริง · ":"")+realLabel+" เหลือ "+lives+" หัวใจ"+(p.downed?" · ล้มอยู่":"")+(call?" · "+call.text:"");
      row.setAttribute("aria-label",row.dataset.rosterLabel);
      if(sanityBadges.has(id))applySanityBadge(sanityBadges.get(id),game.teamSanity?.[id],now);
      if(call){const badge=element("span",call.text,"rosterCallout");badge.dataset.kind=call.kind;row.append(badge);}
      row.onclick=()=>openItems(Number(id));
      if(photoRoster){
        const pair=element("div",null,"rosterPair");pair.dataset.slot=id;pair.append(row);
        if(p.photo){
          const photo=element("div",null,"rosterPlayer photoRow");photo.dataset.slot=id;
          photo.classList.toggle("own",own);photo.classList.toggle("downedPlayer",!!p.photo.downed);
          const label=element("span",null,"rosterName");
          label.append(element("span","ภาพ","rosterWorldTag"),element("span",playerName+(p.photo.downed?" · ล้ม":""),"rosterNameText"));
          const hp=Math.max(0,Math.min(2,p.photo.hearts));
          const v=element("span",null,"rosterVitals");v.append(element("span","♥".repeat(hp)+"♡".repeat(2-hp),"rosterHearts"));
          photo.append(label,v);photo.setAttribute("aria-label","โลกภาพถ่าย · "+playerName+" เหลือ "+hp+" หัวใจ"+(p.photo.downed?" · ล้มอยู่":""));
          pair.append(photo);
        }
        roster.append(pair);
      }else roster.append(row);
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
      const group=element("div",null,"teamActions");action(group,heldItem?.type==="light"?"ไฟฉายส่งต่อไม่ได้":heldItem?"ส่ง "+itemName(heldItem):"เลือกของก่อน",{type:"offer",to:selected,itemId:heldItem?.id},!heldItem||heldItem.type==="light"||!nearby.includes(selected));
      if(chosen.bot&&canTransfer(world,selected,me))for(const i of (chosen.items||[]).filter(item=>item.type!=="light"))action(group,"ขอ "+itemName(i),{type:"requestItem",from:selected,itemId:i.id});
      details.append(group);
      if(!nearby.includes(selected))details.append(element("small","ต้องอยู่ใกล้ 2 ม.","teamStatus"));
    }
    for(const o of offers){
      const row=element("div",null,"teamOffer");row.append(element("span",o.to===Number(me)?displayName(world.players[o.from]?.name,o.from)+" ส่ง "+(itemTypes[o.type]?.name||"ของ"):"รอรับของ"));
      if(o.to===Number(me)){action(row,"รับ",{type:"accept",id:o.id});action(row,"ปฏิเสธ",{type:"reject",id:o.id});}
      else action(row,"ยกเลิก",{type:"cancelOffer",id:o.id});incoming.append(row);
    }
  }
  function refresh(game,slot,permitted,now,osman=game?.osman){
    world=game;me=slot;const hunter=game?.ghost.slot===slot||game?.partner?.slot===slot,team=game?.team,real=game?.players[slot],others=Object.keys(game?.players||{}).length>1;
    allowed=!!(permitted&&team&&real&&others&&!hunter&&!osman?.portal);
    button.disabled=!allowed;button.hidden=!allowed;
    renderRoster(game,slot,hunter,now,osman);
    if(!allowed){close();offerId=null;return;}
    const offer=Object.values(team.offers||{}).find(o=>o.to===Number(slot));
    if(offer&&offer.id!==offerId){offerId=offer.id;notice("มีเพื่อนส่งของ · แตะชื่อเพื่อนเพื่อรับ");}
    else if(!offer)offerId=null;
    button.classList.toggle("teamPending",!!offer);
    render();
  }
  return {toggle,close,refresh,quickClose,get open(){return open;},get calloutOpen(){return !menu.hidden||!wheel.hidden;}};
}
