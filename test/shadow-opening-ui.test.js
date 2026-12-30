import test from "node:test";
import assert from "node:assert/strict";
import {createBotArena} from "../src/bot-arena.js";
import {newGame,step} from "../src/game.js";
import {INITIAL_SKILL_LOCK,hunterSkillLocked,shadowSkillLocked} from "../src/hunter-skill-lock.js";
import {skillPresentation} from "../src/skill-ui.js";
import {shadowDashPresentation} from "../src/shadow-dash-ui.js";
import {SHADOW,shadowActive,useShadow,beginShadowRush,tickShadowRush,endShadow} from "../src/shadow-skill.js";
import {shadowCells,inspectShadowDash} from "../src/shadow-zone.js";
import {perkReady} from "../src/ghost-perks.js";
function lane(game,h){
 for(const p of shadowCells(game,h,{radius:7}).slice(0,4000)){
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   const r=inspectShadowDash(game,p,yaw);if(r.success&&r.distance>1.9)return {x:p.x,z:p.z,floor:p.floor,yaw};
  }
 }
 throw Error("no playable nearby shadow lane");
}
for(const map of ["dorm","hospital"])test(map+": Vesper can use its own skill on first activation but not other locked powers",()=>{
 const game=createBotArena({map,mapScope:"standard",survivorCount:4,hunterCount:1,hunters:[{role:"shadow",perk:"flicker"}]});
 const h=game.ghost;Object.assign(h,lane(game,h),{active:true,wakeRemaining:0,skillLock:INITIAL_SKILL_LOCK});
 assert(hunterSkillLocked(h));assert(!shadowSkillLocked(h));
 assert.equal(skillPresentation(h).seconds,0);assert.equal(skillPresentation(h).disabled,false);
 assert.equal(perkReady(h),false);
 assert(useShadow(game,h));assert(shadowActive(h));assert.equal(h.recharge,0);
 assert(beginShadowRush(game,h));tickShadowRush(game,h,SHADOW.travel);
 assert.equal(h.shadowLastDash.success,true);
 assert.equal(h.recharge,0);
 endShadow(h);Object.assign(h,{recharge:0,shadowReform:0,respawnSeq:1});
 assert(shadowSkillLocked(h));assert.equal(useShadow(game,h),false);
 assert.equal(skillPresentation(h).seconds,30);
});
test("dash button reflects real rush, landing gap, and ready state without disabling repeat hold",()=>{
 const h={type:"shadow",shadowActive:true,shadowRush:{remaining:SHADOW.travel},shadowGap:0};
 let p=shadowDashPresentation(h,true);assert(p.busy);assert.equal(p.caption,"กำลังพุ่ง");assert.equal(p.fraction,1);assert(!p.disabled);
 delete h.shadowRush;h.shadowGap=.10;
 p=shadowDashPresentation(h,true);assert.equal(p.caption,"พักสั้น");assert.equal(p.time,"0.10");assert.equal(p.fraction,1);
 h.shadowGap=.025;p=shadowDashPresentation(h,true);assert.equal(p.time,"0.03");assert.equal(p.fraction,.25);
 h.shadowGap=0;p=shadowDashPresentation(h,true);assert.equal(p.state,"ready");assert.equal(p.time,"");assert(!p.busy);
 h.shadowActive=false;assert(shadowDashPresentation(h,true).disabled);
});
