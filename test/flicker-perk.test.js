import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {PERKS,eligiblePerks,perkReady,activatePerk,tickPerks} from "../src/ghost-perks.js";
import {FLICKER,flickerReady,flickerLanding,activateFlicker,tryBotFlicker} from "../src/flicker-perk.js";
import {chaseAt,DROP_SECONDS} from "../src/chase-plan.js";
import {dropPallet,tickRomanWalls,romanWallPreview,placeRomanWall} from "../src/roman-wall.js";
import {wallProjection} from "../src/roman-wall-geometry.js";
import {beginAttack,attackRules,meleeBarrierBlocked} from "../src/ghost-combat.js";
import {clear,distance,sight} from "../src/floor.js";
const idle={yaw:0,pitch:0,forward:0,right:0,light:false};
function fixture(map){
 const game=newGame([0,1,2],{map,dormV2:true,mapScope:"full",ghostSlot:2,ghostType:"warden",ghostPerk:"flicker",careers:{0:"roman",1:"runner"},spawnRandom:()=>.5,rescuePilot:true});
 const g=game.ghost,p=game.players[0];
 Object.assign(g,{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,hearts:4});for(const q of Object.values(game.players))q.x=999;
 return {game,g,p,points:chaseAt(game,map==="dorm"?1:11)};
}
function pad(w,side,hunter=true){const dx=w.axis==="z"?side:0,dz=w.axis==="x"?side:0;return {floor:w.floor,x:w.x+w.landing*dx,z:w.z+w.landing*dz,yaw:Math.atan2(-dx,-dz)+(hunter?0:Math.PI)};}
for(const map of ["dorm","hospital"]){
 test(map+" Flicker is a selectable major perk; crosses real window mid-windup preserving strike and cooldown",()=>{
  const {game,g,points}=fixture(map),w=points.windows[0];
  assert(PERKS.flicker.active);assert(eligiblePerks("osman").includes("flicker"));Object.assign(g,pad(w,-1));
  assert(flickerReady(g));assert(beginAttack(g));const attack=g.attack,remaining=attack.remaining;
  const to=flickerLanding(game,g);assert.equal(to.crossed,w.id);assert(to.distance<=4);
  step(game,{2:{...idle,yaw:g.yaw-Math.PI,perk:true}},.025);
  assert.equal(g.perkRecharge,120);assert.equal(g.attack,attack);assert.equal(g.attack.remaining,remaining-.025);assert.equal(g.attack.yaw,attack.yaw);
  assert(clear(g.x,g.z,g.floor,true,true,game));assert(wallProjection(w,g.x,g.z).side*wallProjection(w,pad(w,-1).x,pad(w,-1).z).side<0);
  assert(!activateFlicker(game,g));assert.equal(stateFor(game,0).ghost.perkRecharge,undefined);assert.equal(stateFor(game,2).ghost.perk,"flicker");
  tickPerks(g,120);assert.equal(g.perkRecharge,0);
 });
 test(map+" fallen pallet may be crossed, still exists; sealed sill and solid Roman wall cannot be crossed",()=>{
  const {game,g,p,points}=fixture(map),board=points.pallets[0],w=points.windows[0];
  Object.assign(p,pad(board,1,false));assert(dropPallet(game,p,board.id));tickRomanWalls(game,DROP_SECONDS);
  Object.assign(g,pad(board,-1));const target=flickerLanding(game,g);
  assert.equal(target?.crossed,board.id);assert(activateFlicker(game,g));assert(game.romanWalls.some(q=>q.id===board.id));
  g.perkRecharge=0;Object.assign(g,pad(w,-1));game.windowSeals={[w.id]:{floor:w.floor,remaining:8}};
  assert.notEqual(flickerLanding(game,g)?.crossed,w.id);
  const at=flickerLanding(game,g);
  if(at)assert(wallProjection(w,at.x,at.z).side*wallProjection(w,g.x,g.z).side>=0);
 });
}
test("stun, recovery and initial lock prevent Flicker; no perk or invalid geometry cannot consume it",()=>{
 const {game,g,points}=fixture("dorm");Object.assign(g,pad(points.windows[0],-1));
 for(const state of [{stun:1},{frozen:true},{skillLock:1},{attack:{phase:"recovery",remaining:1,yaw:g.yaw}},{transit:{kind:"lift"}}]){
  Object.assign(g,state);assert(!flickerReady(g));assert(!activateFlicker(game,g));for(const k of Object.keys(state)){if(k==="stun"||k==="skillLock")g[k]=0;else if(k==="frozen")g[k]=false;else delete g[k];}
 }
 g.x=999;assert(!activateFlicker(game,g));assert(!g.perkRecharge);
});

for(const map of ["dorm","hospital"]){
 test(map+" real host swing hits only after crossing and reaching the normal strike arc",()=>{
  const {game,g,p,points}=fixture(map);let chosen;
  for(const w of points.windows){
   for(const side of [-1,1]){
    const start=pad(w,side);Object.assign(g,start);const land=flickerLanding(game,g);if(!land||land.crossed!==w.id)continue;
    const q={x:land.x+Math.sin(g.yaw)*.8,z:land.z+Math.cos(g.yaw)*.8,floor:g.floor};
    if(clear(q.x,q.z,q.floor,true,true,game)&&sight({...g,...land},q,game)&&distance(g,q)>attackRules(g).reach){chosen={start,q};break;}
   }
   if(chosen)break;
  }
  assert(chosen);Object.assign(g,chosen.start);Object.assign(p,chosen.q,{lives:2,shield:0});
  assert(beginAttack(g));const bearing=g.attack.yaw;
  step(game,{0:idle,2:{...idle,yaw:bearing-Math.PI,perk:true}},.025);
  for(let i=0;i<18;i++)step(game,{0:{...idle},2:{...idle,yaw:bearing-Math.PI}},.025);
  assert.equal(g.catches,1);assert.equal(p.lives,1);assert.equal(g.attack.outcome,"hit");
 });
 test(map+" a solid Roman wall is not a valid Flicker crossing",()=>{
  const {game,g,p}=fixture(map);
  const a=map==="dorm"?{x:-14,z:-10,yaw:Math.PI/2,floor:1}:{x:-14,z:-14,yaw:0,floor:11};
  Object.assign(p,a);g.x=999;assert(placeRomanWall(game,p,p.yaw));
  const w=game.romanWalls[0],q=wallProjection(w,w.ax,w.az);let candidate;
  for(let t=.4;t<q.length-.35;t+=.1){
   const x=w.ax+q.ux*t,z=w.az+q.uz*t;
   const start={x:x+q.nx*.9,z:z+q.nz*.9,floor:w.floor,yaw:Math.atan2(-q.nx,-q.nz)};
   if(clear(start.x,start.z,start.floor,true,true,game)){candidate=start;break;}
  }
  assert(candidate);Object.assign(g,candidate);
  const to=flickerLanding(game,g);
  if(to)assert(wallProjection(w,to.x,to.z).side*wallProjection(w,g.x,g.z).side>=0);
  assert(game.romanWalls.includes(w));
 });
}

test("Flicker uses the existing Q major-perk button with real 120-second cooldown",async()=>{
 const {syncHunterPerk,canUseHunterPerk}=await import("../src/hunter-ui.js");
 const nodes={};const create=()=>({textContent:"",hidden:false,attrs:{},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}});
 const button={...create(),dataset:{},style:{v:{},getPropertyValue(k){return this.v[k]},setProperty(k,v){this.v[k]=v}},querySelector(sel){return nodes[sel]??=create()}};
 const g={type:"warden",perk:"flicker",active:true,hearts:4,skillLock:0};
 syncHunterPerk(button,g,false);assert(!button.hidden&&!button.disabled);assert.equal(nodes[".actionCaption"].textContent,"พริบตา");assert.equal(nodes.use.attrs.href,"#i-perk-flicker");assert(nodes[".perkUses"].hidden);
 g.attack={phase:"windup",remaining:.2,yaw:0};assert(canUseHunterPerk(g));
 g.perkRecharge=120;syncHunterPerk(button,g,false);assert(button.disabled);assert.equal(button.dataset.state,"cooldown");assert.equal(nodes.b.textContent,"120");assert.equal(button.style.v["--cooldown"],"360deg");
});
