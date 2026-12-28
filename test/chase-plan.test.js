import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {clear,sight} from "../src/floor.js";
import {chaseAt,DROP_SECONDS} from "../src/chase-plan.js";
import {mapProfile,scopeIds} from "../src/map-scope.js";
import {hospitalPlan} from "../src/hospital-plan.js";
import {dormPlan} from "../src/dorm-scope.js";
import {botPalletInput,beginVault,tickVault,nearestVault,dropPallet,tickRomanWalls,beginRomanBreak,tickRomanBreak,ROMAN_WALL} from "../src/roman-wall.js";
import {attackTarget,attackYaw,meleeBarrierBlocked} from "../src/ghost-combat.js";
import {actionAt} from "../src/story.js";
import {sanitizeRemoteInput} from "../src/online.js";
import {encodeHospitalFrame,decodeHospitalFrame} from "../src/frame-codec.js";
import {smoothRoundActor} from "../src/hunter-life-presentation.js";
import {foldingPallet} from "../src/chase-visual.js";
import * as T from "three";

function fixture(map,mapScope="full"){
 const game=newGame([0,1,2],{map,dormV2:true,mapScope,ghostSlot:2,ghostType:"osman",spawnRandom:()=>.5});
 const p=game.players[0],b=game.players[1],g=game.ghost;
 Object.assign(g,{active:true,delay:0,stun:0,wakeRemaining:0,skillLock:0});
 for(const a of [p,b,g])a.x=999;
 return {game,p,b,g};
}
function pad(w,sign,actor){
 const dx=w.axis==="z"?sign:0,dz=w.axis==="x"?sign:0;
 return {floor:w.floor,x:w.x+w.landing*dx,z:w.z+w.landing*dz,
  yaw:Math.atan2(dx,dz)+(actor.job?0:Math.PI)};
}
for(const map of ["dorm","hospital"])for(const scope of scopeIds){
 test(map+" "+scope+" uses only open floors and legal two-way vaults",()=>{
  const {game,p,g}=fixture(map,scope);
  const counts=[0,0];
  for(const floor of mapProfile(map,scope).floors){
   const {windows,pallets}=chaseAt(game,floor);
   counts[0]+=windows.length;counts[1]+=pallets.length;
   const shell=map==="dorm"?dormPlan(game.dorm,floor).shell:hospitalPlan(game.hospital,floor).shell;
   assert.equal(shell.filter(w=>w.chase).length,windows.length);
   for(const w of [...windows,...pallets]){
    assert.equal(clear(w.x,w.z,floor,true,true,game),!!w.pallet,w.code);
    if(w.pallet){
     Object.assign(p,pad(w,1,p));
     assert(dropPallet(game,p,w.id),w.code);
     tickRomanWalls(game,DROP_SECONDS);
     assert(!clear(w.x,w.z,floor,true,true,game),w.code);
     Object.assign(g,pad(w,-1,g));
     assert(!nearestVault(game,g,g.yaw,w.id));
    }
    for(const actor of w.pallet?[p]:[p,g])for(const side of [-1,1]){
     const dest=pad(w,-side,actor);
     Object.assign(actor,pad(w,side,actor));
     assert(sight(actor,dest,game),w.code);
     assert(beginVault(game,actor,w.id),w.code+" "+side+" "+(actor.job||actor.type));
     assert.equal(actor.vault.sill,w.sill??ROMAN_WALL.height);
     assert(Math.cos(actor.vault.edge)>.999,"straight approach perpendicular to rail");
     for(let i=0;i<16&&actor.vault;i++)tickVault(game,actor,actor.vault.duration/16);
     assert(!actor.vault&&Math.hypot(actor.x-dest.x,actor.z-dest.z)<1e-6,w.code+" landing");
    }
    if(w.pallet){
     assert(beginRomanBreak(game,g,w.id),w.code);
     tickRomanBreak(game,g,ROMAN_WALL.breakTime);
     assert(clear(w.x,w.z,floor,true,true,game),w.code);
     assert(!dropPallet(game,p,w.id));
    }
    p.x=g.x=999;
   }
  }
  assert.deepEqual(counts,(map==="dorm"?[[6,5],[9,7],[10,8],[10,8]]:[[7,2],[13,9],[20,14],[26,15]])[scopeIds.indexOf(scope)]);
 });
}
test("one-shot pallet intent, occupied drop, interruption and guest state",()=>{
 const {game,p,b,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
 Object.assign(p,pad(w,1,p));
 assert.equal(actionAt(game,p)?.kind,"pallet");
 const input=id=>sanitizeRemoteInput({yaw:p.yaw,pitch:0,forward:0,right:0,use:"pallet:"+id});
 step(game,{0:input(w.id+1)},.025);assert(!game.pallets);
 step(game,{0:input(w.id)},.025);
 assert.equal(stateFor(game,1).pallets[w.id].remaining,DROP_SECONDS);
 Object.assign(b,{x:w.x,z:w.z,floor:1});
 tickRomanWalls(game,DROP_SECONDS);assert(!game.pallets[w.id]);
 b.x=999;
 assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 assert.equal(stateFor(game,2).romanWalls[0].id,w.id);
 Object.assign(g,pad(w,-1,g));
 assert(beginRomanBreak(game,g,w.id));
 const other=decodeHospitalFrame(encodeHospitalFrame(JSON.stringify({type:"frame",game:stateFor(game,0)}))).game;
 assert.deepEqual(other.ghost.breakWall,g.breakWall);
 assert(Math.abs(other.ghost.breakWall.reach-w.landing)<1e-6);
 assert(Math.abs(Math.cos(other.ghost.breakWall.bearing-g.yaw)-1)<1e-6);
 tickRomanBreak(game,g,1,{forward:1});assert(!g.breakWall);
 assert(!clear(w.x,w.z,1,true,true,game));
 assert(beginRomanBreak(game,g,w.id));tickRomanBreak(game,g,2.5);
 assert(stateFor(game,0).pallets[w.id].broken);
});

for(const map of ["dorm","hospital"]){
 test(map+" host and interpolated guest cannot walk through a sill on a dropped frame",()=>{
  const {game,p}=fixture(map),w=chaseAt(game,map==="dorm"?1:11).windows[0];
  Object.assign(p,pad(w,1,p),{injuryTime:3});
  const last={...p},opposite={...p,...pad(w,-1,p)};
  assert.equal(smoothRoundActor(last,opposite,.5,game).x,opposite.x);
  assert.equal(smoothRoundActor(last,opposite,.5,game).z,opposite.z);
  step(game,{0:{yaw:p.yaw,pitch:0,forward:1,right:0}},.5);
  assert(clear(p.x,p.z,p.floor,true,true,game));
  const axis=w.axis==="x"?"z":"x";
  assert(p[axis]>w[axis]&&p[axis]<last[axis]);
  const wire=encodeHospitalFrame(JSON.stringify({type:"frame",game:stateFor(game,1)}));
  const peer=decodeHospitalFrame(wire).game.players[0];
  assert.equal(peer.injuryTime,2.5);
  assert.equal(peer[axis],p[axis]);
  assert(peer.running);
 });
}
test("a fleeing bot can release the board only between itself and the visible pursuit",()=>{
 const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
 Object.assign(p,pad(w,1,p),{bot:true,shield:0});
 Object.assign(g,pad(w,-1,g),{x:w.x+3});
 assert(!botPalletInput(game,p,g));
 g.x=w.x-3;
 const input=botPalletInput(game,p,g);
 assert.equal(input.use,"pallet:"+w.id);
 assert(dropPallet(game,p,w.id,input.yaw));
});
test("hinged rails stow clear of the opening, fall across it and leave only debris",()=>{
 const materials={plain:new T.MeshBasicMaterial(),wood:new T.MeshBasicMaterial()};
 for(const floor of [1,2,3,4,10,11,12,13]){
  for(const w of chaseAt(floor<10?{dorm:{}}:{hospital:{}},floor).pallets){
   const model=foldingPallet(w,materials);
   const rails=model.children.filter(o=>o.isGroup).slice(0,3);
   assert.equal(rails.length,3);
   model.userData.sync(null);
   for(const rail of rails){
    const box=new T.Box3().setFromObject(rail);
    assert(box.min.x>0||box.max.x<0);
    assert(box.max.y<3.53);
   }
   model.userData.sync({remaining:0});
   for(const rail of rails){
    const box=new T.Box3().setFromObject(rail);
    assert(box.min.x<0&&box.max.x>0&&box.max.y<=1.06);
   }
   model.userData.sync({broken:true});assert(rails.every(o=>!o.visible));
  }
 }
});

for(const map of ["dorm","hospital"])test(map+" melee can strike a real active vault, not across a completed window or dropped pallet",()=>{
 const {game,p,b,g}=fixture(map),floor=map==="dorm"?1:11;
 const plan=chaseAt(game,floor);
 for(const w of [plan.windows[0],plan.pallets[0]]){
  Object.assign(p,pad(w,1,p));b.x=g.x=999;
  if(w.pallet){assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);}
  Object.assign(g,pad(w,-1,g));
  assert(meleeBarrierBlocked(game,g,p));assert.equal(attackTarget(game,attackYaw(g,p)),null);
  assert(beginVault(game,p,w.id,p.yaw));assert(attackTarget(game,attackYaw(g,p)));
  tickVault(game,p,p.vault.duration);
  assert(!p.vault);assert(!meleeBarrierBlocked(game,g,p));assert(attackTarget(game,attackYaw(g,p)));
  Object.assign(g,pad(w,1,g));
  assert(meleeBarrierBlocked(game,g,p));assert.equal(attackTarget(game,attackYaw(g,p)),null);
 }
});
