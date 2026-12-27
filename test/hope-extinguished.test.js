import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,stateFor,RULES} from "../src/game.js";
import {PERKS,eligiblePerks,perkReady} from "../src/ghost-perks.js";
import {HIT_RECOVERY_SECONDS} from "../src/ghost-combat.js";
import {ghosts,stunGhost} from "../src/abilities.js";
import {finishDown} from "../src/rescue.js";
import {gameSoundCues,audioSnapshot} from "../src/audio.js";
import {completePrereqFixture} from "./hospital-case-fixture.js";
import {hospitalCaseComplete} from "../src/hospital.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";

const id="hopeExtinguished",dt=.025;
const idle={yaw:Math.PI,pitch:0,light:false,forward:0,right:0,run:false};
function world({map="legacy",type="warden",perk=id,second=null,humanPerks={},rescuePilot=true}={}){
 const g=newGame(second?[0,1,2,3]:[0,1,2],{map:map==="hospital"?"hospital":"dorm",dormV2:map==="dorm",ghostSlot:2,ghostType:type,ghostPerk:perk,secondGhost:second,questEnabled:map==="hospital",humanPerks,rescuePilot});
 const pos=map==="dorm"?{x:8,z:-7,floor:2}:map==="hospital"?{x:0,z:1.5,floor:11}:{x:0,z:-7,floor:3};
 Object.assign(g.players[0],pos,{shield:0,light:false});
 Object.assign(g.players[1],{x:11,z:8,floor:pos.floor===2?3:2,shield:0,light:false});
 Object.assign(g.ghost,pos,{z:pos.z-1,yaw:0,active:true,wakeRemaining:0,skillLock:0});
 return g;
}
function complete(g){
 if(g.hospital){completePrereqFixture(g.hospital,["hospital:chapter:9:0"]);assert(hospitalCaseComplete(g.hospital));}
 else if(g.dorm)g.dorm.done.push("report");
 else g.stage="exit";
}
const tick=(g,command={},slot=2)=>step(g,{[slot]:{...idle,...command}},dt);
function hit(g,h=g.ghost,command={attack:true}){
 let n=0;tick(g,command,h.slot);n++;
 while(h.catches===0&&n<160){tick(g,{},h.slot);n++;}
 assert.equal(h.catches,1);return n;
}
test("all hunters eligible, passive, private before activation; both map transitions latch exactly once",()=>{
 for(const type of Object.keys(ghosts))assert(eligiblePerks(type,false).includes(id));
 assert.equal(PERKS[id].name,"ความหวังดับสูญ");
 for(const map of ["legacy","dorm","hospital"]){
  const g=world({map}),p=g.players[0],h=g.ghost;
  assert(!perkReady(h));assert(!stateFor(g,0).ghost.perk);assert(!stateFor(g,0).ghost.hopeExtinguished);
  tick(g);assert(!g.hopeExtinguished);
  if(g.hospital){g.hospital.chapter=999;tick(g);assert(!g.hopeExtinguished);}
  const before=audioSnapshot(stateFor(g,0),p);
  complete(g);tick(g);const after=audioSnapshot(stateFor(g,0),p);
  assert(h.hopeExtinguished);assert(g.hopeExtinguished);
  assert.equal(gameSoundCues(before,after).filter(c=>c===id).length,1);
  assert(!gameSoundCues(after,after).includes(id));assert(!gameSoundCues(null,after).includes(id));
  assert.equal(stateFor(g,0).ghost.hopeExtinguished,true);assert(!stateFor(g,0).ghost.perk);
  tick(g);assert(h.hopeExtinguished);
 }
});
test("all physical attacks consume one catch and one rescue down, keep standard wipe",()=>{
 for(const map of ["legacy","dorm","hospital"])for(const type of Object.keys(ghosts)){
  const g=world({map,type}),p=g.players[0],h=g.ghost;complete(g);
  const secs=g.seconds,n=hit(g);
  assert.equal(p.lives,1,type);assert(p.downed,type);assert.equal(p.downCount,1,type);
  assert.equal(g.rescueStats.downs,1);assert.equal(p.hits,0);assert.equal(h.attack.duration,HIT_RECOVERY_SECONDS);
  assert(Math.abs(g.seconds-(secs-n*dt))<1e-7);
  assert(finishDown(g,p));assert.equal(p.lives,1);assert(p.shield>0);
 }
});
test("before final objective and other perks unchanged; fourth down and no-helper eliminate once",()=>{
 for(const active of [false,true]){
  const g=world({perk:active?"lightborn":id});if(active)complete(g);
  hit(g);assert(!g.players[0].downed);assert.equal(g.players[0].lives,1);assert.equal(g.players[0].hits,1);
 }
 for(const option of ["fourth","solo"]){
  const g=world({rescuePilot:option!=="solo"}),p=g.players[0];complete(g);if(option==="fourth")p.downCount=3;
  hit(g);assert(p.eliminated);assert.equal(p.lives,0);assert.equal(p.hits,1);assert.equal(p.downCount,option==="fourth"?3:0);
 }
});
test("single-heart victim, shield and stun unchanged; adrenaline defers the regular final-heart collapse",()=>{
 const g=world();complete(g);g.players[0].lives=1;hit(g);assert(g.players[0].downed);
 const shield=world();complete(shield);shield.players[0].shield=8;
 tick(shield,{attack:true});for(let i=0;i<35;i++)tick(shield);
 assert.equal(shield.ghost.catches,0);assert.equal(shield.players[0].lives,2);
 const stun=world();complete(stun);tick(stun,{attack:true});assert(stunGhost(stun,1));for(let i=0;i<35;i++)tick(stun);assert.equal(stun.ghost.catches,0);
 const a=world({humanPerks:{0:"adrenaline"}});complete(a);const p=a.players[0];hit(a);
 assert(p.adrenalinePending);assert(!p.downed);assert.equal(p.lives,1);
 for(let i=0;i<400&&!p.downed;i++)tick(a);
 assert(p.downed);assert.equal(a.ghost.catches,1);assert.equal(p.downCount,1);
});
test("dash uses common physical hit and two hunters are independently equipped",()=>{
 const g=world();complete(g);g.ghost.z=-13;hit(g,g.ghost,{skill:true,attack:true});assert(g.players[0].downed);assert.equal(g.ghost.attack.duration,2.8);
 for(const partnerPerk of [id,"lightborn"]){
  const g=world({map:"dorm",second:{slot:3,type:"warden",perk:partnerPerk}});complete(g);tick(g);
  assert(g.ghost.hopeExtinguished);assert.equal(!!g.partner.hopeExtinguished,partnerPerk===id);
  assert(!stateFor(g,0).partner.perk);
  const p=g.players[0];Object.assign(g.ghost,{active:false,wakeRemaining:5000});Object.assign(g.partner,{active:true,wakeRemaining:0,skillLock:0,x:p.x,z:p.z-1,floor:p.floor,yaw:0});
  hit(g,g.partner);assert.equal(!!p.downed,partnerPerk===id);assert.equal(p.lives,1);assert.equal(g.ghost.catches,0);

 }
});
test("red eyes follow each head and use depth tested unlit material, never outline or preview",()=>{
 const mats={plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()};
 for(const type of Object.keys(ghosts)){
  const root=makeGhostModel(mats,type),r=root.userData.rig;
  poseGhost(root,{type,active:true,hopeExtinguished:true,hopeEyesVisible:false},0,0);
  assert.equal(r.hopeEyes,undefined,"no extra mesh or material before the passive activates");
  poseGhost(root,{type,active:true,hopeExtinguished:true,hopeEyesVisible:true,frozen:true},0,0);
  const eyes=r.hopeEyes;assert.equal(eyes.parent,r.head);assert(eyes.visible);
  const pupil=eyes.children[0];
  assert(root.userData.ownedMaterials.includes(pupil.material));
  assert(eyes.children[0].material.depthTest);assert(eyes.children[0].material.depthWrite);assert(eyes.children[0].material.isMeshBasicMaterial);
  poseGhost(root,{type,active:true,hopeExtinguished:true,hopeEyesVisible:false},0,0);assert(!eyes.visible);
  poseGhost(root,{type,active:true,hopeExtinguished:true,hopeEyesVisible:true},0,0);
  assert.equal(eyes.children.length,1);assert.equal(eyes.children[0],pupil);
  poseGhost(root,{type,active:true},0,0);assert(!eyes.visible);
 }
});
