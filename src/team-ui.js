import { OSMAN } from "./osman-world.js";
import { RULES,survivorRoster } from "./game.js";
import { RESCUE_RULES } from "./rescue.js";
import { itemTypes } from "./inventory.js";
import { displayName } from "./player-name.js";
import { applySanityBadge } from "./sanity-ui.js";
import { nearbyTeammates, canTransfer, activeCallout, CALLOUTS } from "./team-play.js";

const itemName=i=>itemTypes[i.type]?.name||i.type;
const $=id=>document.getElementById(id);
const element=(tag,text,klass)=>{
  const node=document.createElement(tag);if(text!=null)node.textContent=text;if(klass)node.className=klass;return node;
};
// Use one neutral silhouette per condition. Only fixed symbol IDs go into
// the SVG markup. Names and callouts are text nodes, never template content.
function survivorMeter(row,actor,photo,previous,now){
  const max=photo?OSMAN.echoHearts:RULES.lives;
  const hp=photo?actor.hearts:actor.lives;
  const lives=actor.eliminated?0:Math.max(0,Math.min(max,hp??max));
  const pose=actor.escaped?"escaped":actor.eliminated?"dead":actor.downed?"downed":lives<max?"injured":"standing";
  const meter=element("span",null,"rosterVitals");
  const disc=element("span",null,"rosterDisc");
  disc.setAttribute("aria-hidden","true");
  disc.dataset.pose=pose;
  // The height is continuous, including quarter and three-quarter fills
  // when a survivor loses half of one heart out of two.
  const frozenBleed=photo&&pose==="downed"&&Number.isFinite(actor.downRemaining)?Math.max(0,Math.min(100,100*actor.downRemaining/RESCUE_RULES.down)):null;
  disc.style.setProperty("--blood-level",(frozenBleed??100*lives/max)+"%");
  if(frozenBleed!=null)row.setAttribute("aria-description","เลือด ณ เวลาถ่าย "+Math.round(frozenBleed)+"% · คงที่");
  const fill=(lives>0&&!actor.escaped)||(!photo&&pose==="downed")
    ? '<span class="rosterLiquid"><svg viewBox="0 0 100 14" preserveAspectRatio="none"><use href="#i-vital-wave"/></svg></span>'
    : "";
  disc.innerHTML=fill+`<svg class="rosterFigure" viewBox="0 0 100 100"><use href="#i-vital-${pose}"/></svg>`;
  meter.append(disc);
  if(photo){
    const copy=element("span",null,"rosterCopy");
    copy.setAttribute("aria-hidden","true");
    copy.innerHTML='<svg viewBox="0 0 24 24"><use href="#i-vital-copy"/></svg>';
    meter.append(copy);
  }
  row.append(meter);
  const condition={standing:"",injured:"บาดเจ็บ",downed:"ล้มอยู่",dead:"หมดชีวิต",escaped:"หนีสำเร็จ"}[pose];
  const hitSeq=actor.hitSeq||0;
  const state={row,meter,disc,pose,lives,hitSeq,label:" เหลือ "+lives+" หัวใจ"+(condition?" · "+condition:"")};
  if(previous&&pose!=="escaped"){
    // Copies and older snapshots carry only heart counts. Capture the
    // previous numbers, not references to mutable simulation actors.
    const lostHealth=lives<previous.lives||pose==="downed"&&previous.pose!=="downed";
    if(hitSeq>previous.hitSeq||(!hitSeq&&previous.pose!=="downed"&&lostHealth)){
      state.glow={kind:"hit",at:now};
    }else if(previous.pose==="downed"&&pose==="dead"&&previous.band===1){
      // Expiry normally removes the clock before a zero-time frame.
      state.glow={kind:"time",at:now};
    }else if(pose===previous.pose){
      state.glow=previous.glow;
      state.band=previous.band;
    }
  }
  return state;
}
// A brief bright rim followed by a soft fade. Keep its original start
// through roster redraws (e.g. a callout or a teammate taking damage).
function updateGlow(state,now){
  if(!state.glow)return;
  const age=now-state.glow.at;
  if(age>=800||age<0){
    delete state.meter.dataset.glow;
    state.glow=null;
    return;
  }
  if(state.meter.dataset.glow!==state.glow.kind)state.meter.dataset.glow=state.glow.kind;
  const opacity=Math.min(.65+age/200,1,(800-age)/600);
  state.meter.style.setProperty("--glow-opacity",opacity.toFixed(3));
}
// Use a single full-scale duration even for repeat downs. Read the host's
// clock on every update so pause, reconnect and a late snapshot stay in sync.
function updateDownClock(clock,actor,now){
  const remaining=actor.downed?.remaining??actor.downRemaining;
  if(!Number.isFinite(remaining)||clock.remaining===remaining)return;
  clock.remaining=remaining;
  const fraction=Math.max(0,Math.min(1,remaining/RESCUE_RULES.down));
  // Ceiling makes 50 → 49.9 silent and 45 exactly the first pulse.
  // A skipped network frame crossing several marks still emits just one.
  const band=Math.ceil(fraction*10-1e-9);
  if(clock.band!=null&&band<clock.band)clock.glow={kind:"time",at:now};
  clock.band=Math.min(clock.band??10,band);
  clock.disc.style.setProperty("--blood-level",Math.round(fraction*10000)/100+"%");
  const seconds=Math.max(0,Math.ceil(remaining-1e-9));
  if(clock.seconds!==seconds){
    clock.seconds=seconds;
    clock.row.setAttribute("aria-description","เหลือเวลาช่วย "+seconds+" วินาที");
  }
}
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
// Independent meters let the spectator use the same live status view
// without enabling the inventory or team commands of a player.
export function createPlayerRoster(roster,openItems){
  let rosterSig="";
  const sanityBadges=new Map();
  let meters=new Map();
  function resetRoster(){rosterSig="";meters.clear();sanityBadges.clear();}
  function refreshMeters(players,now){
    for(const [id,state] of meters){
      if(state.pose==="downed")updateDownClock(state,players[id],now);
      updateGlow(state,now);
      if(state.copy)updateGlow(state.copy,now);
    }
  }
  function renderRoster(game,slot,hunter,now,osman,allowed=false){
    const photoRoster=osman?.portal?osman.roster:null;
    const photoId=osman?.portal?.worldId,tick=now??performance.now();
    const players=photoRoster||(hunter?(game.roundRoster||survivorRoster(game)):(game?.players||{}));
    const entries=Object.entries(players);
    const sig=JSON.stringify([hunter,slot,allowed,!!photoRoster,photoId,entries.map(([id,p])=>[id,p.name,p.lives,p.hitSeq,p.eliminated,p.escaped,!!p.downed,p.bot,p.photo?.hearts,p.photo?.downed,p.photo?.downRemaining,hunter?null:activeCallout(game,slot,id)?.text])]);
    if(sig===rosterSig){
      refreshMeters(players,tick);
      for(const [id,badge] of sanityBadges)applySanityBadge(badge,game.teamSanity?.[id],now);
      return;
    }
    const lastMeters=meters;
    meters=new Map();rosterSig=sig;roster.replaceChildren();sanityBadges.clear();
    roster.hidden=!entries.length;roster.dataset.photo=String(!!photoRoster);roster.dataset.large=String(entries.length>4);
    for(const [id,p] of entries){
      const own=!hunter&&Number(id)===Number(slot),call=hunter?null:activeCallout(game,slot,id);
      const row=element("button",null,"rosterPlayer");row.type="button";row.disabled=!allowed||own||p.eliminated||!!p.downed;
      row.dataset.slot=id;row.classList.toggle("dead",!!p.eliminated);row.classList.toggle("downedPlayer",!!p.downed);row.classList.toggle("own",own);
      const name=own&&!p.name?"คุณ":displayName(p.name,id);
      const playerName=(p.bot?"AI · ":"")+name;
      const last=lastMeters.get(id),state=survivorMeter(row,p,false,last,tick);
      meters.set(id,state);
      const {meter,label}=state;
      if(p.bot)meter.append(element("span","AI","rosterBot"));
      if(!hunter&&!p.eliminated){
        const badge=element("span",null,"rosterSanity");
        badge.setAttribute("role","meter");badge.setAttribute("aria-valuemin","0");badge.setAttribute("aria-valuemax","100");
        badge.innerHTML='<svg class="sanityDim" viewBox="0 1 24 22" aria-hidden="true"><use href="#i-sanity"/></svg><svg class="sanityBright" viewBox="0 1 24 22" aria-hidden="true"><use href="#i-sanity"/></svg>';
        meter.append(badge);sanityBadges.set(id,badge);
      }
      row.append(element("span",name,"rosterName"));
      row.dataset.rosterLabel=(photoRoster?"โลกจริง · ":"")+playerName+label+(call?" · "+call.text:"");
      row.setAttribute("aria-label",row.dataset.rosterLabel);
      if(sanityBadges.has(id))applySanityBadge(sanityBadges.get(id),game.teamSanity?.[id],now);
      if(openItems)row.onclick=()=>openItems(Number(id));
      let column=row;
      if(photoRoster){
        const pair=element("div",null,"rosterPair");pair.dataset.slot=id;pair.append(row);
        if(p.photo){
          const photo=element("div",null,"rosterPlayer photoRow");photo.dataset.slot=id;
          photo.setAttribute("role","img");
          photo.classList.toggle("downedPlayer",!!p.photo.downed);
          state.photoId=photoId;
          state.copy=survivorMeter(photo,p.photo,true,last?.photoId===photoId?last?.copy:null,tick);
          photo.setAttribute("aria-label","โลกภาพถ่าย · "+playerName+state.copy.label);
          pair.append(photo);
        }
        column=pair;
      }
      if(call){const badge=element("span",call.text,"rosterCallout");badge.dataset.kind=call.kind;column.append(badge);}
      roster.append(column);
    }
    refreshMeters(players,tick);
  }
  return {renderRoster,resetRoster};
}
export function createTeamUI(send,currentItem,onOpen,notice=()=>{},onQuickOpen=()=>{}) {
  const button=$("team"),menu=$("calloutMenu"),wheel=$("calloutWheel"),panel=$("teamPanel"),list=$("teamMembers"),details=$("teamDetails"),incoming=$("teamOffers"),roster=$("playerRoster");
  let selected=null,previous="",world=null,me=null,open=false,offerId=null,allowed=false,held=null,holdTimer=null,choice=null,lastPointer=0;
  const {renderRoster,resetRoster}=createPlayerRoster(roster,openItems);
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
    renderRoster(game,slot,hunter,now,osman,allowed);
    if(!allowed){close();offerId=null;return;}
    const offer=Object.values(team.offers||{}).find(o=>o.to===Number(slot));
    if(offer&&offer.id!==offerId){offerId=offer.id;notice("มีเพื่อนส่งของ · แตะชื่อเพื่อนเพื่อรับ");}
    else if(!offer)offerId=null;
    button.classList.toggle("teamPending",!!offer);
    render();
  }
  return {toggle,close,refresh,quickClose,resetRoster,get open(){return open;},get calloutOpen(){return !menu.hidden||!wheel.hidden;}};
}
