import { clear,distance } from "./floor.js";
import { HUNTER_HEARTS, hunterDead } from "./ghost-health.js";

export const hunterRespawning=hunterDead;
export function hunterLife(g){
  const hearts=Math.max(0,Math.min(HUNTER_HEARTS,Math.round((g?.hearts??HUNTER_HEARTS)*2)/2));
  return {hearts,fill:Array.from({length:HUNTER_HEARTS},(_,i)=>Math.max(0,Math.min(1,hearts-i))),
    dead:hunterRespawning(g),seconds:Math.max(0,Math.ceil(Number(g?.respawnRemaining)||0))};
}
function heartRow(node,template,label){
  const row=node.querySelector("b");
  const icons=Array.from({length:HUNTER_HEARTS},()=>row.appendChild(template.cloneNode(true)));
  let value=null;
  return status=>{
    const next=status?.hearts??null;
    if(value===next)return;
    value=next;
    node.hidden=!status;
    if(!status)return;
    icons.forEach((icon,i)=>icon.dataset.heart=status.fill[i]);
    node.toggleAttribute("data-critical",next>0&&next<=1);
    node.setAttribute("aria-label",label+" "+next+" จาก "+HUNTER_HEARTS+" ดวง");
  };
}

export function createHunterLifeHUD(hud){
  const heart=hud.querySelector("#hunterHeart").content.firstElementChild;
  const own=heartRow(hud.querySelector("#ghostLife"),heart,"หัวใจของคุณ");
  const partner=heartRow(hud.querySelector("#allyGhostLife"),heart,"หัวใจผู้ล่าร่วมทีม");
  const respawn=hud.querySelector("#ghostRespawn"),time=respawn.querySelector("strong");
  const loss=hud.querySelector("#hunterLoss"),cue=hud.querySelector("#hunterLossCue").content;
  let previous=null;

  function showLoss(amount,remaining){
    // Replacing the cue restarts the split even on two closely spaced hits.
    const alert=cue.firstElementChild.cloneNode(true);
    alert.querySelector("strong").textContent="−"+amount+" หัวใจ";
    alert.querySelector("small").textContent="เหลือ "+remaining+" จาก "+HUNTER_HEARTS+" ดวง";
    alert.addEventListener("animationend",event=>{
      if(event.target===alert)alert.remove();
    });
    loss.replaceChildren(alert);
  }

  return function syncHunterLife(g,ally,{reset=false}={}){
    const status=hunterLife(g);
    own(g?status:null);
    partner(g&&ally?hunterLife(ally):null);
    // The host mutates its actor in place and guests replace theirs each frame.
    // Compare confirmed values for this slot and life, never a stun or an ally.
    const valid=Number.isFinite(g?.hearts);
    const sameLife=!reset&&valid&&previous&&previous.slot===g.slot&&previous.respawnSeq===g.respawnSeq;
    if(!sameLife||status.hearts>previous.hearts){
      if(loss.firstChild)loss.replaceChildren();
    }else if(status.hearts<previous.hearts){
      showLoss(previous.hearts-status.hearts,status.hearts);
    }
    previous=valid?{slot:g.slot,respawnSeq:g.respawnSeq,hearts:status.hearts}:null;
    respawn.hidden=!status.dead;
    hud.classList.toggle("ghostRespawning",status.dead);
    if(status.dead){
      const message=status.seconds+" วิ";
      if(time.textContent!==message)time.textContent=message;
    }
    return status;
  };
}
export function smoothRoundActor(a,b,k,game){
  if(!a||!b||a.eliminated||b.eliminated||a.hidden||b.hidden||a.obscured||b.obscured||b.frozen||
    a.worldId!==b.worldId||a.vault?.wallId!==b.vault?.wallId||a.transit?.kind!==b.transit?.kind||
    a.floor!==b.floor||hunterRespawning(a)||hunterRespawning(b)||
    (a.rewindSeq??0)!==(b.rewindSeq??0)||(a.respawnSeq??0)!==(b.respawnSeq??0)||(a.traceArrivalSeq??0)!==(b.traceArrivalSeq??0)||(a.cursedSwapSeq??0)!==(b.cursedSwapSeq??0)||distance(a,b)>1.4)return {...b};
  // A dropped frame can join two legal samples across a corner or a
  // newly fallen board. Snap to the host instead of drawing through it.
  if((game?.dorm||game?.hospital)&&!b.vault&&!b.transit&&!b.hospitalHide){
    const dx=b.x-a.x,dz=b.z-a.z,n=Math.ceil(Math.hypot(dx,dz)/.16);
    for(let i=1;i<n;i++)if(!clear(a.x+dx*i/n,a.z+dz*i/n,b.floor,true,true,game))return {...b};
  }
  const vault=a.vault&&b.vault&&a.vault.wallId===b.vault.wallId&&a.vault.duration===b.vault.duration?{...b.vault,remaining:a.vault.remaining+(b.vault.remaining-a.vault.remaining)*k}:b.vault;
  // A cancelled and restarted break on the same plank must rewind immediately.
  const prev=a.breakWall,next=b.breakWall;
  const breaking=prev&&next&&prev.id===next.id&&prev.duration===next.duration&&next.remaining<=prev.remaining
    ?{...next,remaining:prev.remaining+(next.remaining-prev.remaining)*k}:next;
  return {...b,x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,...(vault?{vault}:{}),...(breaking?{breakWall:breaking}:{})};
}
