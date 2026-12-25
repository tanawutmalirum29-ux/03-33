import { itemTypes } from "./inventory.js";
import { desk } from "./floor.js";
import { jobs } from "./abilities.js";
import { nearbyTeammates, canTransfer, searchedLocations } from "./team-play.js";

const orderLabel={follow:"ตามผู้สั่ง",stay:"รอตรงนี้",search:"ค้นของ",help:"คุ้มกัน",approve:"ได้รับอนุญาต"};
const itemName=i=>itemTypes[i.type]?.name||i.type;
const objective=i=>!["light","ward"].includes(i.type);
const $=id=>document.getElementById(id);
const element=(tag,text,klass)=>{
  const node=document.createElement(tag);if(text!=null)node.textContent=text;if(klass)node.className=klass;return node;
};
export function createTeamUI(send,currentItem,onOpen,notice=()=>{}) {
  const button=$("team"),panel=$("teamPanel"),list=$("teamMembers"),details=$("teamDetails"),incoming=$("teamOffers");
  let selected=null,previous="",world=null,me=null,open=false,offerId=null,waitKey="";
  function close(){open=false;panel.hidden=true;button.setAttribute("aria-expanded","false");selected=null;previous="";}
  function toggle(){
    if(open){close();return;}
    if(button.disabled||!world)return;
    open=true;panel.hidden=false;button.setAttribute("aria-expanded","true");onOpen();previous="";render();
  }
  button.onclick=toggle;$("teamClose").onclick=close;
  for(const node of $("teamPings").querySelectorAll("button"))
    node.onclick=()=>send({type:"ping",kind:node.dataset.ping});
  function action(parent,text,msg,disabled=false){
    const b=element("button",text);b.type="button";b.disabled=disabled;
    b.onclick=()=>send(msg);parent.append(b);return b;
  }
  function render(){
    if(!open||!world?.team)return;
    const p=world.players[me],team=world.team;
    const peers=Object.entries(world.players).filter(([slot])=>Number(slot)!==Number(me));
    const nearby=nearbyTeammates(world,me);
    if(!peers.some(([id,q])=>Number(id)===selected&&!q.eliminated))selected=Number(peers.find(([,q])=>!q.eliminated)?.[0]??-1);
    const held=currentItem(p),chosen=world.players[selected];
    const offers=Object.values(team.offers||{}).filter(o=>o.to===Number(me)||o.from===Number(me));
    const searched=searchedLocations(world);
    const sig=JSON.stringify([searched,selected,held?.id,world.stage,world.fuses?.map(f=>f.taken),
      peers.map(([id,q])=>[id,q.name,q.job,q.lives,Math.ceil(q.shield||0),q.eliminated,q.floor,q.botTask,q.items?.map(i=>[i.id,i.type]),team.orders?.[id]?.kind,team.orders?.[id]?.owner,team.waiting?.[id]?.key]),
      nearby,peers.filter(([slot,q])=>q.bot&&canTransfer(world,Number(slot),me)).map(([id])=>id),offers.map(o=>[o.id,o.from,o.to,o.itemId]),team.waiting?.[selected]?.label]);
    if(sig===previous)return;previous=sig;
    list.replaceChildren();details.replaceChildren();incoming.replaceChildren();
    if(searched.length)details.append(element("small","ค้นแล้ว "+searched.length+" จุด · ห้อง "+[...new Set(searched.map(s=>s.room))].join(", "),"teamStatus"));
    for(const [id,q] of peers){
      const slot=Number(id),order=team.orders?.[id],waiting=team.waiting?.[id];
      const row=element("button",null,"teamMember");row.type="button";row.disabled=!!q.eliminated;
      row.setAttribute("aria-pressed",String(slot===selected));row.dataset.slot=id;
      row.append(element("strong",(q.bot?"AI · ":"")+q.name),
        element("small",q.eliminated?"หมดชีวิต":(jobs[q.job]?.name||"")+" · ชั้น "+q.floor+" · "+(q.lives??0)+"♥"+(q.shield>0?" · เกราะ "+Math.ceil(q.shield)+" วิ":"")));
      const status=(waiting?waiting.label+(waiting.room?" · ห้อง "+waiting.room:""):"")|| (order?orderLabel[order.kind]+" · "+(world.players[order.owner]?.name||"ทีม"):q.botTask?.label||"กำลังเล่น");
      row.append(element("small",status,"teamStatus"));
      row.onclick=()=>{selected=slot;previous="";render();};
      // A tap selects the player; holding the same accessible button also
      // opens its contextual controls, with no native gesture menu.
      let timer;row.onpointerdown=()=>{timer=setTimeout(()=>{selected=slot;previous="";render();},450)};
      row.onpointerup=row.onpointercancel=row.onpointerleave=()=>clearTimeout(timer);
      list.append(row);
    }
    if(chosen&&!chosen.eliminated){
      const orders=team.orders?.[selected],waiting=team.waiting?.[selected];
      details.append(element("strong",chosen.name+" · "+(chosen.items||[]).filter(objective).map(itemName).join(" / "),"teamSelected"));
      if(chosen.bot){
        const group=element("div",null,"teamActions");
        const locked=orders&&orders.owner!==Number(me);
        if(waiting)action(group,"อนุญาตทำต่อ",{type:"order",bot:selected,kind:"approve"},!!locked);
        for(const [kind,label] of [["follow","ตามฉัน"],["stay","รอตรงนี้"],["help","คุ้มกันฉัน"]])
          action(group,label,{type:"order",bot:selected,kind},!!locked);
        if(world.stage==="search"){
          const zones=new Map(world.fuses.filter(f=>!f.taken).map(f=>{
            const floor=Math.floor(f.room/100),wing=desk(f.room).wing;
            return [floor+"-"+wing,{floor,wing}];
          }));
          for(const {floor,wing} of zones.values())
            action(group,"ค้น "+floor+(wing?"B":"A"),{type:"order",bot:selected,kind:"search",floor,wing},!!locked);
        }else action(group,"แยกค้น",{type:"order",bot:selected,kind:"search"},!!locked);
        for(const [id,ally] of peers)if(Number(id)!==selected&&!ally.eliminated&&!ally.bot)
          action(group,"คุ้มกัน "+ally.name,{type:"order",bot:selected,kind:"help",friend:Number(id)},!!locked);
        if(orders||waiting)action(group,"ยกเลิกคำสั่ง",{type:"order",bot:selected,kind:"cancel"},!!locked||!orders);
        details.append(group);
        if(nearby.includes(selected)&&held)
          action(details,"ส่ง "+itemName(held),{type:"offer",to:selected,itemId:held.id});
        if(canTransfer(world,selected,me)){
          const items=element("div",null,"teamActions");
          for(const i of (chosen.items||[]))action(items,"ขอ "+itemName(i),{type:"requestItem",from:selected,itemId:i.id});
          details.append(items);
        }
      }else{
        const group=element("div",null,"teamActions");
        action(group,held?"ส่ง "+itemName(held):"เลือกของในช่องก่อน",{type:"offer",to:selected,itemId:held?.id},!held||!nearby.includes(selected));
        details.append(group);
      }
      if(!(chosen.bot?canTransfer(world,selected,me):nearby.includes(selected)))details.append(element("small","ส่งของได้เมื่ออยู่ชั้นเดียวกัน ในระยะ 2 เมตร","teamStatus"));
    }
    for(const o of offers){
      const row=element("div",null,"teamOffer");
      row.append(element("span",o.to===Number(me)?world.players[o.from]?.name+" ส่ง "+(itemTypes[o.type]?.name||"ของ"):"รอ "+world.players[o.to]?.name+" รับของ"));
      if(o.to===Number(me)){
        action(row,"รับ",{type:"accept",id:o.id});action(row,"ปฏิเสธ",{type:"reject",id:o.id});
      }else action(row,"ยกเลิก",{type:"cancelOffer",id:o.id});
      incoming.append(row);
    }
  }
  function refresh(game,slot,allowed){
    world=game;me=slot;
    const team=game?.team,real=game?.players[slot],others=Object.keys(game?.players||{}).length>1;
    button.disabled=!allowed||!team||!real||!others;
    button.classList.toggle("available",!button.disabled);
    if(button.disabled){close();offerId=null;waitKey="";return;}
    const offer=Object.values(team.offers||{}).find(o=>o.to===Number(slot));
    if(offer&&offer.id!==offerId){offerId=offer.id;button.classList.add("teamPending");notice("มีเพื่อนส่งของให้ · แตะทีมเพื่อรับ");}
    else if(!offer){offerId=null;button.classList.remove("teamPending");}
    const waiting=Object.keys(team.waiting||{}).length;
    const key=Object.values(team.waiting||{}).map(w=>w.bot+"|"+w.key).join(",");
    if(key&&key!==waitKey){const w=Object.values(team.waiting)[0];notice(w.label+(w.room?" · ห้อง "+w.room:"")+" · แตะทีม");}
    waitKey=key;
    button.classList.toggle("teamWaiting",waiting>0);
    button.title=waiting?"มีบอทรอคำสั่ง · กดเพื่อเปิด":"ทีม · T";
    render();
  }
  return {toggle,close,refresh,get open(){return open;}};
}
