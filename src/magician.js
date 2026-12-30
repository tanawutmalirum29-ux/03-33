import {HUMAN_WALK} from "./movement-speeds.js";
import {scoreEvent} from "./score-system.js";
import {samePhotoDimension,dimensionPoint,dimensionMapFor} from "./world-dimension.js";
// Host-only decoys: not participants, inventory owners, rescue targets, or
// network-controlled actors. A ghost receives a decoy as the owner's one
// ordinary visible body, so its snapshot never contains both coordinates.
import { actorDistance,actorSight,clear,distance,sight } from "./floor.js";
import { hospitalLiftDoorBlocks,hospitalStairStep } from "./hospital-plan.js";
import { updateFloor } from "./stairs.js";
import { HUNTER_VISUAL_RANGE } from "./hunter-vision-range.js";
import { hunters } from "./hunters.js";
import { cctvUnlocked } from "./power.js";

import {MAGICIAN} from "./magician-rules.js";
export {MAGICIAN} from "./magician-rules.js";
const records=new WeakMap(),eps=1e-8;
export const magicianInvisible=p=>p?.job==="magician"&&p.power>eps&&!p.eliminated&&!p.escaped&&!p.downed;
export const magicianReady=(game,p)=>!!game&&!game.result&&p?.job==="magician"&&Object.values(game.players).includes(p)&&
 !p.eliminated&&!p.escaped&&!p.downed&&!p.hidden&&!p.hospitalHide&&!p.transit&&p.camera==null&&!p.adrenalinePending&&!p.guardDaze&&!p.firstAidPose&&!p.recharge&&!p.power&&Number.isFinite(p.yaw);
const ownerOf=(game,p)=>Object.keys(game.players).find(id=>game.players[id]===p);
const nextRand=d=>((d.seed=(Math.imul(d.seed,1664525)+1013904223)>>>0)/4294967296);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function legalStep(game,p,yaw,meters){
 const x=p.x-Math.sin(yaw)*meters,z=p.z-Math.cos(yaw)*meters;
 let q=game.hospital?hospitalStairStep(p,x,z):{...p,x,z};
 if(!game.hospital)updateFloor(q,p.z);
 if(!clear(q.x,q.z,q.floor,game.stage!=="search",cctvUnlocked(game),game)||game.hospital&&hospitalLiftDoorBlocks(game,p,q))return null;
 return q;
}
function runoff(game,d,yaw){
 let p=d,travel=0;
 for(let n=0;n<12;n++){
  const q=legalStep(game,p,yaw,.20);if(!q)break;
  p=q;travel+=.20;
 }
 return {travel,p};
}
function chooseHeading(game,d){
 // Pick a sustained walk direction using actual clearance, a modest random
 // turn, continuity and distance from the cast point. At a wall the next
 // choice favours an open corridor, not blindly walking through geometry.
 const turn=(nextRand(d)-.5)*.8;
 let best=null;
 for(const offset of [0,turn,.45,-.45,.9,-.9,Math.PI/2,-Math.PI/2,2.25,-2.25,Math.PI]){
  const yaw=wrap(d.goal+offset),{travel,p}=runoff(game,d,yaw);
  if(travel<.19)continue;
  const away=Math.hypot(p.x-d.startX,p.z-d.startZ)-Math.hypot(d.x-d.startX,d.z-d.startZ);
  const score=travel+.22*away-.24*Math.abs(offset)+nextRand(d)*.17;
  if(!best||score>best.score)best={yaw,score};
 }
 if(best){d.goal=best.yaw;d.chooseIn=.72+nextRand(d)*.75;}
 else d.chooseIn=.20;
 return !!best;
}
export function castMagician(game,p){
 if(!magicianReady(game,p))return false;
 const owner=ownerOf(game,p);
 let list=records.get(game);if(!list){list=new Map();records.set(game,list);}
 const d={...dimensionPoint(p,{}),owner,job:"magician",name:p.name,x:p.x,z:p.z,floor:p.floor,...(p.v2?{v2:true}:{}),
  yaw:p.yaw,pitch:p.pitch||0,lives:p.lives,bot:!!p.bot,shield:0,hidden:0,eliminated:false,light:false,running:false,crouch:false,
  motion:0,motionX:0,motionZ:0,startX:p.x,startZ:p.z,goal:p.yaw,chooseIn:0,seed:((Number(owner)+1)*1438927+Math.round((game.team?.time||0)*1000))>>>0};
 chooseHeading(game,d);
 list.set(owner,d);return true;
}
export function clearMagician(game,p){
 if(!p||p.job!=="magician")return;
 p.power=0;
 const id=ownerOf(game,p);if(id!=null)records.get(game)?.delete(id);
}
function activeEntries(game){
 if(game.result){records.delete(game);return [];}
 return [...(records.get(game)||[])].filter(([id])=>magicianInvisible(game.players[id]));
}
export const magicianDecoyEntries=game=>activeEntries(game).map(([id,d])=>["@magician:"+id,d]);
export function hitMagicianDecoy(game,target){
 // Object identity verifies that only the real authoritative decoy is hit.
 const list=records.get(game),id=target?.owner;
 if(!list||list.get(id)!==target||!magicianInvisible(game.players[id]))return false;
 scoreEvent(game,game.players[id],"skill");
 list.delete(id); // the magician stays invisible until their own 5s expires
 for(const g of hunters(game))if(g.trail?.slot==="@magician:"+id){g.trail=null;g.search=null;g.routeTo=null;g.destination=null;}
 return true;
}
export function tickMagicianDecoys(game,dt){
 const list=records.get(game);if(!list)return;
 for(const [id,d] of list){
  const owner=game.players[id];
  if(!magicianInvisible(owner)||!samePhotoDimension(owner,d)||owner.power<=dt+eps||game.result){list.delete(id);continue;}
  const world=dimensionMapFor(game,d),before={x:d.x,z:d.z},seconds=Math.min(dt,owner.power);
  let left=seconds;
  while(left>eps){
   const part=Math.min(.035,left);left-=part;d.chooseIn-=part;
   if(d.chooseIn<=0)chooseHeading(world,d);
   const angle=wrap(d.goal-d.yaw);d.yaw=wrap(d.yaw+Math.sign(angle)*Math.min(Math.abs(angle),part*5));
   const q=legalStep(world,d,d.yaw,MAGICIAN.walk*part);
   if(q){d.x=q.x;d.z=q.z;d.floor=q.floor;}
   else{d.chooseIn=0;chooseHeading(world,d);}
  }
  d.motionX=(d.x-before.x)/seconds;d.motionZ=(d.z-before.z)/seconds;d.motion=Math.hypot(d.motionX,d.motionZ);
 }
}
const visible=(game,viewer,d,lens=null)=>!!viewer&&!viewer.eliminated&&!viewer.obscured&&!viewer.hidden&&
 Number.isFinite(viewer.x)&&actorDistance(game,viewer,d)<=HUNTER_VISUAL_RANGE&&
 (actorSight(game,viewer,d)||lens&&actorSight(game,lens,d));
function view(d){
 // Deliberately indistinguishable from the ordinary walking survivor on the
 // hunter wire: no owner/private route/cast flag or alternate participant ID.
 return {...dimensionPoint(d,{}),job:d.job,name:d.name,x:d.x,z:d.z,floor:d.floor,...(d.v2?{v2:true}:{}),
  yaw:d.yaw,pitch:d.pitch,lives:d.lives,bot:d.bot,shield:0,hidden:0,eliminated:false,
  light:false,running:false,crouch:false,motion:d.motion,motionX:d.motionX,motionZ:d.motionZ,items:[],power:0};
}
export function magicianSeenBody(game,slot,p,viewer,lens=null){
 if(game.result||!magicianInvisible(p))return p;
 const d=records.get(game)?.get(String(slot));
 return d&&visible(game,viewer,d,lens)?view(d):null;
}
export function magicianTeamDecoys(game,viewer){
 if(game.result)return [];
 const list=records.has(game)?activeEntries(game).map(([id,d])=>({owner:Number(id),...view(d)})):(game.magicianDecoys||[]);
 return list.filter(d=>visible(game,viewer,d));
}
export function magicianBotReady(game,p,input){
 if(!magicianReady(game,p)||!input||input.use||input.ward||input.drop||p.work||p.questPose||p.repair||p.exitPose||p.rescuing!=null)return false;
 return hunters(game).some(g=>g.active&&g.hearts!==0&&!g.stun&&!g.delay&&distance(g,p)<7&&sight(g,p,game));
}
