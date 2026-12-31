// Passive QA only. Samples actual physical opportunities without calling any
// bot decision function (which might mutate decision memories).
import {chaseAt} from "../src/chase-plan.js";
import {wallProjection} from "../src/roman-wall-geometry.js";
import {isCloaked} from "../src/ghost-powers.js";
import {samePhotoDimension} from "../src/world-dimension.js";
import {sight} from "../src/floor.js";
import {windowSealed} from "../src/window-seal.js";
export function observeHospitalEscape(game){
 const actors=Object.entries(game.players),rows=Object.fromEntries(actors.map(([id,p])=>[id,{role:p.job,active:0,nearHunter:0,visibleHunter:0,activeVisibleHunter:0,visibleNearWindow:0,visibleNearPallet:0,freeNearWindow:0,freeNearPallet:0,workingNearWindow:0,workingNearPallet:0,nearWindowSameSide:0,nearWindowRecovery:0,nearWindowShieldOrStun:0,nearPalletSameSide:0,nearWindowByFloor:{},contactByFloor:{},downEvents:[],exitSeconds:0,exitVisibleThreat:0}]));
 const oldDown=new Map();let next=0;
 function tick(){
  const t=game.team.time;
  if(t+1e-6<next)return;next=t+.25;
  const g=game.ghost;
  for(const [id,p] of actors){
   const r=rows[id],d=Math.hypot(p.x-g.x,p.z-g.z),same=p.floor===g.floor&&samePhotoDimension(p,g);
   if(p.downed&&!oldDown.get(id))r.downEvents.push({time:+t.toFixed(2),floor:p.floor,x:+p.x.toFixed(2),z:+p.z.toFixed(2),lives:p.lives,opened:Object.values(game.exitOpenings??{}).filter(x=>x?.open).length});
   oldDown.set(id,!!p.downed);
   if(p.downed||p.escaped||p.eliminated||p.transit||p.hidden||p.hospitalHide)continue;
   r.active++;
   if(p.exitPose)r.exitSeconds++;
   if(!same||!g.active||g.delay||d>=6.2)continue;
   r.nearHunter++;
   if(isCloaked(g)||!sight(p,g,game))continue;
   r.visibleHunter++;r.contactByFloor[p.floor]=(r.contactByFloor[p.floor]||0)+1;
   if(p.exitPose)r.exitVisibleThreat++;
   if(!g.stun&&!g.frozen&&d<5.4)r.activeVisibleHunter++;
   const busy=p.rescuing!=null||p.repair||p.vault||p.breakWall||p.adrenalinePending||p.camera!=null||p.firstAidPose||p.questPose||p.work||p.exitPose||p.guardDash||p.guardDaze;
   const {windows,pallets}=chaseAt(game,p.floor);
   const near=(w,max)=>wallProjection(w,p.x,p.z).distance<=max&&sight(p,{x:w.x,z:w.z,floor:w.floor},game);
   const ws=windows.filter(w=>!windowSealed(game,w.id)&&near(w,2.4));
   const ps=pallets.filter(w=>!game.pallets?.[w.id]&&near(w,2.4));
   const sameSide=w=>wallProjection(w,p.x,p.z).side*wallProjection(w,g.x,g.z).side>0;
   if(ws.length){r.visibleNearWindow++;r.nearWindowByFloor[p.floor]=(r.nearWindowByFloor[p.floor]||0)+1;if(busy)r.workingNearWindow++;else r.freeNearWindow++;if(ws.some(sameSide))r.nearWindowSameSide++;if(g.attack?.phase==="recovery")r.nearWindowRecovery++;if(p.shield>=.6||g.stun>=.6)r.nearWindowShieldOrStun++;}
   if(ps.length){r.visibleNearPallet++;if(busy)r.workingNearPallet++;else r.freeNearPallet++;if(ps.some(sameSide))r.nearPalletSameSide++;}
  }
 }
 return {tick,finish:()=>rows};
}
