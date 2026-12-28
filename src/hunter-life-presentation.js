import { clear,distance } from "./floor.js";

export const hunterRespawning=g=>!!g&&g.hearts===0;
export function hunterLife(g){
  const hearts=Math.max(0,Math.min(4,Math.round((g?.hearts??4)*2)/2));
  return {hearts,fill:Array.from({length:4},(_,i)=>Math.max(0,Math.min(1,hearts-i))),
    dead:hunterRespawning(g),seconds:Math.max(0,Math.ceil(Number(g?.respawnRemaining)||0))};
}
function syncHearts(node,g,label){
  const status=hunterLife(g);
  node.hidden=!g;
  if(!g)return status;
  const icons=node.querySelectorAll("[data-heart]"),aria=label+" "+status.hearts+"/4";
  icons.forEach((icon,i)=>{
    const fill=String(status.fill[i]*100)+"%";
    if(icon.style.getPropertyValue("--fill")!==fill)icon.style.setProperty("--fill",fill);
  });
  if(node.getAttribute("aria-label")!==aria)node.setAttribute("aria-label",aria);
  return status;
}
export function syncHunterLife(g,hud,life,respawn,ally=null,allyLife=null){
  const status=syncHearts(life,g,"หัวใจผู้ล่า");
  if(allyLife)syncHearts(allyLife,g&&ally,"หัวใจผู้ล่าร่วมทีม");
  respawn.hidden=!g||!status.dead;
  hud.classList.toggle("ghostRespawning",!!g&&status.dead);
  if(g&&status.dead){
    const time=respawn.querySelector("strong"),message=status.seconds+" วิ";
    if(time.textContent!==message)time.textContent=message;
  }
  return status;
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
