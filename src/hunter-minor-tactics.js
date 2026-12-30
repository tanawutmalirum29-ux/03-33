import {malphasMinorView} from "./malphas-minor-tactics.js";
// Host-private chase observations; no target ID, trajectory or current hidden
// position is ever serialized. Only a direction or a static map obstacle.
import {hasMinor} from "./minor-perks.js";
import {chaseAt} from "./chase-plan.js";
import {photoDimension,samePhotoDimension} from "./world-dimension.js";
const state=new WeakMap();
const get=g=>{let s=state.get(g);if(!s){s={predatorCooldown:0,escapeCooldown:0};state.set(g,s);}return s;};
const usable=g=>g?.active&&g.hearts!==0&&!g.stun&&!g.frozen&&!g.delay&&!g.transit;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const moving=p=>Math.hypot(p.motionX||0,p.motionZ||0)>.05;
const activeTarget=p=>p&&!p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit;
const photo=(g)=>photoDimension(g)||0;
function clearChase(s){delete s.target;delete s.vector;delete s.vault;delete s.seenPallets;delete s.pursuit;}
export function tickHunterMinor(g,dt){
 if(!g||!state.has(g))return;
 const s=get(g);
 if(s.pursuit!=null)s.pursuit-=dt;
 for(const k of ["predatorCooldown","escapeCooldown"])s[k]=Math.max(0,s[k]-dt);
 for(const k of ["predator","escape","movement"]){const e=s[k];if(e&&(e.remaining-=dt)<=1e-9)delete s[k];}
 if(g.hearts===0||g.stun||g.frozen||g.transit||g.practiceAbsent){
   clearChase(s);delete s.predator;delete s.escape;delete s.movement;
 }
 if(s.world!==photo(g)||s.floor!==g.floor){clearChase(s);delete s.predator;delete s.escape;delete s.movement;}
}
export function movementSkillEnded(g,field="recharge",reduce=null){
 if(!hasMinor(g,"killingRhythm")||g.hearts===0||g.stun||g.frozen)return;
 const s=get(g);
 s.world=photo(g);s.floor=g.floor;
 // A closure is used only for the separately private Cursed Doll timer.
 s.movement={remaining:1,reduce:reduce||(()=>{if(g[field]>0)g[field]*=.75;})};
}
export function rewardMovementHit(g){
 const s=state.get(g),e=s?.movement;
 if(!e||e.remaining<=0||!hasMinor(g,"killingRhythm")||s.world!==photo(g)||s.floor!==g.floor)return false;
 delete s.movement;e.reduce();return true;
}
// Visibility is supplied using the same host camera and physical world as
// rendering. Only retain motion last observed in genuine pursuit.
export function trackHunterMinor(game,g,visible,obstacleVisible){
 if(!hasMinor(g,"predatorInstinct")&&!hasMinor(g,"noEscape"))return;
 const s=get(g),world=photo(g);
 if(s.world!==world||s.floor!==g.floor){clearChase(s);delete s.predator;delete s.escape;s.world=world;s.floor=g.floor;}
 if(!usable(g)){clearChase(s);return;}
 const see=p=>activeTarget(p)&&samePhotoDimension(g,p)&&p.floor===g.floor&&visible(g,p);
 const prior=game.players[s.target];let target=prior;
 if(prior&&!see(prior)){
   if(!prior.eliminated&&!prior.escaped&&!prior.downed&&s.pursuit>0&&s.vector!=null&&hasMinor(g,"predatorInstinct")&&!s.predatorCooldown){
     s.predator={direction:s.vector,remaining:1.2};s.predatorCooldown=25;
   }
   clearChase(s);target=null;
 }
 if(target&&s.pursuit<=0){clearChase(s);target=null;}
 if(!target){
   const options=Object.entries(game.players).filter(([,p])=>{
     if(!see(p)||gap(g,p)>14)return false;
     const d=gap(g,p);if(d<.05)return false;
     const dx=p.x-g.x,dz=p.z-g.z;
     const approaching=((g.motionX||0)*dx+(g.motionZ||0)*dz)/d;
     return approaching>.35&&(Math.sin(g.yaw||0)*dx+Math.cos(g.yaw||0)*dz)>d*.35;
   }).sort((a,b)=>gap(g,a[1])-gap(g,b[1]));
   if(!options.length)return;
   [s.target,target]=options[0];s.pursuit=1;
   // Existing dropped boards predate this pursuit. Never infer their owner
   // or retrospectively mark an already finished action.
   s.seenPallets=new Set(Object.keys(game.pallets||{}));
   s.vault=target.vault;
 }
 const dx=target.x-g.x,dz=target.z-g.z,d=Math.hypot(dx,dz);
 if(d>.05&&((g.motionX||0)*dx+(g.motionZ||0)*dz)/d>.35)s.pursuit=1;
 if(moving(target))s.vector=Math.round(Math.atan2(target.motionX,target.motionZ)/(Math.PI/4))&7;
 // Motion is absent while vaulting; retain the last visible vector, never
 // read position after vision is lost.
 if(!hasMinor(g,"noEscape"))return;
 const map=chaseAt(game,g.floor);let obstacle=null;
 if(target.vault!==s.vault&&target.vault)obstacle=map.windows.find(w=>w.id===target.vault.wallId);
 s.vault=target.vault;
 s.seenPallets??=new Set();
 for(const [id,e] of Object.entries(game.pallets||{})){
   if(s.seenPallets.has(id))continue;
   s.seenPallets.add(id);
   if(String(e.ownerSlot)===String(s.target)&&e.floor===g.floor&&(e.ownerWorld||0)===world)
     obstacle??=map.pallets.find(w=>w.id===Number(id));
 }
 if(!obstacle||s.escapeCooldown||!obstacleVisible(g,obstacle))return;
 s.escape={x:obstacle.x,z:obstacle.z,floor:obstacle.floor,kind:obstacle.pallet?"pallet":"window",remaining:3};
 s.escapeCooldown=20;
}
export function hunterMinorView(game,viewer){
 if(!game||game.result||!viewer?.type||viewer.hearts===0||viewer.practiceAbsent)return null;
 if(game.hunterMinor!==undefined)return game.ghost===viewer||game.partner===viewer?game.hunterMinor:null;
 const s=state.get(viewer);
 const data=malphasMinorView(game,viewer)||{};
 if(!s||s.world!==photo(viewer)||s.floor!==viewer.floor)return Object.keys(data).length?data:null;
 if(s.predator&&hasMinor(viewer,"predatorInstinct"))data.predator={...s.predator};
 if(s.escape&&hasMinor(viewer,"noEscape"))data.escape={...s.escape};
 return Object.keys(data).length?data:null;
}
