// All decisions use ordinary visible threats, own consumables and the host's
// normal input path. In particular, a paid freeze must not be abandoned the
// instant the hunter changes to its frozen animation.
import {clear,distance,sight} from "./floor.js";
import {hunters} from "./hunters.js";
import {samePhotoDimension} from "./world-dimension.js";
import {activeLight,lightCharge,usableLight,remainingLightStuns} from "./inventory.js";
import {batteryMultiplier} from "./survivor-perks.js";
import {survivorLevel} from "./bot-level.js";
import {goldProtected} from "./ghost-perks.js";
import {isCloaked,dashProtected} from "./ghost-powers.js";
import {HUMAN_WALK} from "./movement-speeds.js";

const visible=(game,p,h)=>h.active&&!h.delay&&!isCloaked(h)&&samePhotoDimension(p,h)&&p.floor===h.floor&&sight(p,h,game);
const yawTo=(p,g)=>Math.atan2(p.x-g.x,p.z-g.z);
const frontal=(p,g)=>Math.sin(g.yaw)*(p.x-g.x)+Math.cos(g.yaw)*(p.z-g.z)>0;
export function botDefensiveBeam(game,p,g){
 if(!usableLight(p)||!remainingLightStuns(p)||!visible(game,p,g)||g.stunRest||g.stun||dashProtected(g)||goldProtected(g))return false;
 const d=distance(p,g),level=survivorLevel(game);
 if(d>5)return false;
 if(level.rank<2)return !g.beamRest&&!g.beamResisting;
 // Resistance can still slow a pursuing hunter. Use that paid trade only
 // at imminent range, never keep draining while an immune hunter is far.
 if(g.beamRest||g.beamResisting)return d<2.8&&frontal(p,g)&&lightCharge(activeLight(p))>8*batteryMultiplier(p);
 if(!frontal(p,g))return false;
 const charge=g.secondary?p.partnerCharge:p.beamCharge;
 return lightCharge(activeLight(p))+1e-6>=(2-Math.min(2,charge||0))*8.333333333333334*batteryMultiplier(p);
}
export function botPaidBeamHold(game,p,dt=.025){
 if(!p?.bot||p.shield||p.downed||p.hidden||p.transit||p.vault||!usableLight(p)||survivorLevel(game).rank===0)return null;
 const h=hunters(game).find(g=>g.frozen&&game.players[g.beamOwner]===p&&visible(game,p,g)&&distance(p,g)<=5&&frontal(p,g));
 if(!h)return null;
 // This is a paid stun, including the last charge. Don't try to hold if a
 // second currently visible active pursuer threatens us.
 if(hunters(game).some(g=>g!==h&&!g.stun&&!g.frozen&&visible(game,p,g)&&distance(g,p)<5))return null;
 const yaw=yawTo(p,h),d=distance(p,h),level=survivorLevel(game);
 if(level.rank>=2&&d<4.8){
  const step=Math.min(.18,dt*HUMAN_WALK);
  const at={...p,x:p.x+Math.sin(yaw)*step,z:p.z+Math.cos(yaw)*step};
  if(clear(at.x,at.z,p.floor,true,true,game)&&distance(at,h)<4.92&&sight(at,h,game))return {yaw,pitch:0,forward:-1,right:0,light:true};
 }
 return {yaw,pitch:0,forward:0,right:0,light:true};
}
