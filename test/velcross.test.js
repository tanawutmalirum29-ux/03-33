import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {newGame,step,stateFor,snapshotBatch} from "../src/game.js";
import {VELCROSS,riftSegmentLegal,riftPreview,pressVelcross,tickVelcrossTimers,velcrossMarkers} from "../src/velcross-rift.js";
import {attackRules} from "../src/ghost-combat.js";
import {BASE_SPEED} from "../src/movement-speeds.js";
import {hospitalPlans,F1} from "../src/hospital-plan.js";
import {clear,sight} from "../src/floor.js";
import {stunGhost} from "../src/abilities.js";
import {damageHunter} from "../src/ghost-health.js";
import {makeGhostModel,poseGhost} from "../src/ghost-models.js";
import {skillPresentation} from "../src/skill-ui.js";

const tick=(game,actions={},dt=.025)=>step(game,{
 0:{yaw:-Math.PI,pitch:0,forward:0,right:0,...actions},1:{yaw:0,pitch:0,forward:0,right:0},2:{yaw:0,pitch:0,forward:0,right:0}},dt);
const closeTo=(a,b,eps=1e-6)=>assert(Math.abs(a-b)<eps,a+" != "+b);
function fixture(map="dorm",partner=false){
 const game=newGame([0,1,2],{map,dormV2:map==="dorm",ghostSlot:0,ghostType:"velcross",spawnRandom:()=>.5,...(partner?{secondGhost:{type:"velcross",slot:2}}:{})});
 const g=game.ghost;
 Object.assign(g,{active:true,wakeRemaining:0,skillLock:0,delay:0,stun:0,pitch:0,yaw:0,
   ...(map==="dorm"?{x:-22.5,z:-15.5,floor:3}:{x:-25,z:-25,floor:12,yaw:Math.PI/2})});
 for(const p of Object.values(game.players))Object.assign(p,{x:map==="dorm"?-15:10,z:-10,floor:g.floor,shield:0,lives:2});
 return game;
}
function setPair(game){
 const g=game.ghost;
 tick(game,{skill:true,pitch:-.65});assert(g.velcrossRift?.a);
 const a={...g.velcrossRift.a};Object.assign(g,a);
 tick(game,{skill:true});assert(g.velcrossRift?.b);
 const b={...g.velcrossRift.b};
 return {g,a,b};
}
test("host-only A/B, distance limits, forward direction A→B, fixed cooldown, initial ability lock",()=>{
 const game=fixture(),g=game.ghost;
 g.skillLock=1;tick(game,{skill:true,pitch:-.65});assert.equal(g.velcrossRift,undefined);g.skillLock=0;
 assert.equal(BASE_SPEED,4.5);assert.equal(attackRules(g).reach,attackRules({type:"warden"}).reach);
 const {a,b}=setPair(game);
 closeTo(g.velcrossRift.remaining,20);closeTo(Math.hypot(b.x-a.x,b.z-a.z),8);
 Object.assign(g,b);tick(game,{skill:true});assert.equal(g.velcrossDash,undefined);assert.equal(g.velcrossNotice.kind,"near-a");
 Object.assign(g,a);tick(game,{skill:true});assert(g.velcrossDash);assert.equal(g.velcrossDash.attackUsed,false);
 tick(game,{},.025);closeTo(g.z-a.z,15*.025);
 // Reaching the exact legal B has no free hit. No second skill can be
 // buffered during the active dash.
 for(let i=0;i<40&&g.velcrossDash;i++)tick(game,{skill:true});
 assert.equal(g.velcrossRift,undefined);assert.equal(g.velcrossDash,undefined);assert.equal(g.velcrossDashing,undefined);
 closeTo(g.z,b.z);assert.equal(g.velcrossRecovery,1.5);assert.equal(g.recharge,24);assert.equal(g.velcrossNotice.kind,"miss");
 const held=g.z;tick(game,{forward:1,attack:true,skill:true},.025);assert.equal(g.z,held);assert.equal(g.attack,null);
});
test("strict host placement rejects obstructed or foreign-floor rifts; life expires into cooldown",()=>{
 const game=fixture(),g=game.ghost;const a=riftPreview(game,g,0,-.65);assert(a);
 assert.equal(riftSegmentLegal(game,a,{...a,floor:4}),false);
 assert.equal(riftSegmentLegal(game,a,{...a,worldId:55}),false);
 assert.equal(riftSegmentLegal(game,a,{...a,z:a.z+20}),false);
 game.romanWalls=[{id:99,floor:3,ax:-24,az:-14.6,bx:-21,bz:-14.6}];
 assert.equal(riftPreview(game,g,0,-.65),null);assert.equal(pressVelcross(game,g),false);
 game.romanWalls=[];g.yaw=0;g.pitch=-.65;assert(pressVelcross(game,g));
 tickVelcrossTimers(g,20);assert.equal(g.velcrossRift,undefined);assert.equal(g.recharge,24);
});
test("one manually initiated ordinary attack during travel, with no auto-aim or auto-hit",()=>{
 const no=fixture(),{g:without,a}=setPair(no),p=no.players[1];Object.assign(p,{x:a.x,z:a.z+6,floor:a.floor});
 tick(no,{skill:true});for(let i=0;i<40&&without.velcrossDash;i++)tick(no);
 assert.equal(p.lives,2);assert.equal(without.attackSeq,0);assert.equal(without.velcrossRecovery,1.5);
 const wrong=fixture(),w=setPair(wrong),bad=wrong.players[1];Object.assign(bad,{x:w.a.x+.8,z:w.a.z+6,floor:w.a.floor});
 tick(wrong,{skill:true});tick(wrong,{attack:true,yaw:Math.PI/2}); // face west, target on east
 for(let i=0;i<40&&w.g.velcrossDash;i++)tick(wrong,{yaw:-Math.PI,attack:true});
 assert.equal(bad.lives,2);assert.equal(w.g.attackSeq,1);
 const game=fixture(),{g,a:from}=setPair(game),victim=game.players[1];Object.assign(victim,{x:from.x,z:from.z+6,floor:from.floor});
 tick(game,{skill:true});tick(game,{attack:true});
 for(let i=0;i<40&&g.velcrossDash;i++)tick(game,{attack:true});
 assert.equal(victim.lives,1);assert.equal(g.attackSeq,1);assert.equal(g.attack?.outcome,"hit");assert.equal(g.attack.duration,2.8);assert.equal(g.velcrossRecovery,undefined);
 assert.equal(g.velcrossNotice.kind,"hit");assert.equal(g.recharge,24);
});
test("new pallet and wall interrupt swept movement; closed hospital door blocks the exact open route",()=>{
 const game=fixture(),{g,a}=setPair(game);tick(game,{skill:true});tick(game);
 game.romanWalls=[{id:88,floor:3,ax:-24,az:a.z+2,bx:-21,bz:a.z+2,pallet:true}];
 tick(game,{},.5);assert.equal(g.velcrossNotice.kind,"collision");assert(g.z<a.z+1.77);
 assert(clear(g.x,g.z,g.floor,true,true,game));
 const h=fixture("hospital");
 let openPair;
 for(const d of hospitalPlans[F1].doors){
  for(const offset of [-.35,0,.35]){
   const horizontal=d.w>d.d,a={x:d.x+(horizontal?offset:-.8),z:d.z+(horizontal?-.8:offset),floor:F1},b={x:d.x+(horizontal?offset:.8),z:d.z+(horizontal?.8:offset),floor:F1};
   h.hospital.closed[d.id]=false;
   if(!riftSegmentLegal(h,a,b))continue;
   h.hospital.closed[d.id]=true;
   if(!riftSegmentLegal(h,a,b)){openPair={d,a,b};break;}
   h.hospital.closed[d.id]=false;
  }
  if(openPair)break;
 }
 assert(openPair,"must test a real closable hospital doorway");
 h.hospital.closed[openPair.d.id]=false;assert(riftSegmentLegal(h,openPair.a,openPair.b));
 h.hospital.closed[openPair.d.id]=true;assert(!riftSegmentLegal(h,openPair.a,openPair.b));
});
test("no invulnerability, stun cancels, death clears, role snapshots isolate private anchors",()=>{
 const game=fixture("dorm",true),{g,a,b}=setPair(game),other=game.partner,p=game.players[1];
 Object.assign(p,{x:a.x,z:a.z+1,floor:a.floor});Object.assign(other,{x:a.x,z:a.z,floor:4});
 assert.equal(stateFor(game,1).ghost.velcrossRift,undefined);
 assert(stateFor(game,0).ghost.velcrossRift);assert.equal(stateFor(game,2).velcrossRifts.length,0);
 assert.equal(snapshotBatch(game).shared,undefined);
 Object.assign(p,{worldId:91});assert.equal(velcrossMarkers(game,p).length,0);
 delete p.worldId;
 assert(velcrossMarkers(game,p).some(m=>m.key==="a"));
 tick(game,{skill:true});assert(g.velcrossDash);assert(stunGhost(game,2));assert.equal(g.velcrossDash,undefined);assert.equal(g.velcrossRift,undefined);
 assert(g.stun>0&&g.recharge===24);
 Object.assign(g,{stun:0,stunRest:0,recharge:0,velcrossRecovery:0});
 Object.assign(g,a);g.pitch=-.65;assert(pressVelcross(game,g));
 for(let i=0;i<4;i++)assert(damageHunter(game,g,1));
 assert.equal(g.hearts,0);assert.equal(g.velcrossRift,undefined);
});
test("UI phases and unique rig stay consistent with the authoritative actor",()=>{
 const game=fixture(),g=game.ghost;assert.equal(skillPresentation(g).caption,"วาง A");
 tick(game,{skill:true,pitch:-.65});assert.equal(skillPresentation(g).caption,"วาง B");
 Object.assign(g,g.velcrossRift.a);tick(game,{skill:true});assert.equal(skillPresentation(g).caption,"พุ่ง A→B");
 const root=makeGhostModel({plain:new T.MeshBasicMaterial(),neon:new T.MeshBasicMaterial()},"velcross"),r=root.userData.rig;
 assert.equal(r.type,"velcross");assert(root.getObjectByName("rift-blade"));
 let tris=0;const geometries=[];root.traverse(o=>{if(o.isMesh){triangles(o);geometries.push(o.geometry);tris+=o.geometry.index.count/3;}});
 function triangles(o){assert(o.geometry.attributes.position.array.every(Number.isFinite));}
 assert(tris>4000&&tris<20000);
 poseGhost(root,{...g,velcrossDashing:true,moving:15},.1,.1);assert(r.spine.rotation.x>.45);
 const after=[];root.traverse(o=>{if(o.isMesh)after.push(o.geometry);});assert.deepEqual(after,geometries);
});
