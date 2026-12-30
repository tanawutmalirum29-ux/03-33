import {palletSideTilt} from "../src/roman-wall-geometry.js";
import test from "node:test";
import assert from "node:assert/strict";
import {newGame,step,stateFor} from "../src/game.js";
import {palletContact,PALLET,romanWallBlocked} from "../src/roman-wall-geometry.js";
import {scoreSnapshot} from "../src/score-system.js";
import {PALLET_STUN} from "../src/pallet.js";
import {clear,sight} from "../src/floor.js";
import {chaseAt,DROP_SECONDS} from "../src/chase-plan.js";
import {mapProfile,scopeIds} from "../src/map-scope.js";
import {hospitalPlan} from "../src/hospital-plan.js";
import {dormPlan} from "../src/dorm-scope.js";
import {botChaseObstacleInput,botPalletInput,botVault,beginVault,tickVault,nearestVault,dropPallet,tickRomanWalls,beginRomanBreak,tickRomanBreak,ROMAN_WALL} from "../src/roman-wall.js";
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
for(const map of ["dorm","hospital"])for(const side of [-1,1]){
 test(map+" pallet contact stuns without damage and lands on the nearer face "+side,()=>{
  const {game,p,g}=fixture(map),w=chaseAt(game,map==="dorm"?1:11).pallets[0];
  const normal=w.axis==="x"?"z":"x",health=g.hearts;
  Object.assign(p,pad(w,1,p));
  Object.assign(g,pad(w,side,g),{[normal]:w[normal]+side*.55,[w.axis]:w[w.axis]+.11});
  assert(dropPallet(game,p,w.id));
  tickRomanWalls(game,DROP_SECONDS-.01);
  assert.equal(g.stun,0);assert.equal(game.romanWalls?.length||0,0);
  tickRomanWalls(game,.01);
  assert.equal(g.stun,PALLET_STUN);assert.equal(g.hearts,health);
  assert.equal(scoreSnapshot(game,p).stop,1);assert.equal(scoreSnapshot(game,game.players[1]).stop,undefined);
  assert.equal(g[normal],pad(w,side,g)[normal]);
  assert(Math.abs(g[w.axis]-w[w.axis]-.11)<1e-8);
  assert(clear(g.x,g.z,g.floor,true,true,game));
  const frame=stateFor(game,2);
  assert.equal(frame.ghost[normal],g[normal]);assert.equal(frame.ghost.stun,g.stun);
  assert.equal(frame.romanWalls[0].id,w.id);
  tickRomanWalls(game,.1);assert.equal(game.romanWalls.length,1);assert.equal(scoreSnapshot(game,p).stop,1);
 });
}
test("contact is sampled after movement at the exact drop boundary, even inside a large tick",()=>{
 for(const approach of [true,false]){
  const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
  Object.assign(p,pad(w,1,p));
  Object.assign(g,pad(w,-1,g),{x:w.x-(approach ? .75 : .62)});
  assert(dropPallet(game,p,w.id));
  tickRomanWalls(game,DROP_SECONDS-.025);
  step(game,{2:{yaw:(approach?-1:1)*Math.PI/2,pitch:0,forward:1,right:0}},.05);
  assert.equal(game.romanWalls[0].id,w.id);
  assert(clear(g.x,g.z,g.floor,true,true,game));
  if(approach){
   assert(Math.abs(g.stun-(PALLET_STUN-.025))<1e-7);
   assert.equal(g.x,w.x-w.landing);
   step(game,{},PALLET_STUN);assert.equal(g.stun,0);
  }else{
   assert.equal(g.stun,0);assert(g.x<w.x-w.landing);
  }
 }
});
test("a near miss, a different floor or dimension never counts as a pallet hit",()=>{
 const {game,p,g}=fixture("dorm");
 for(const [i,which] of ["tangent","floor","photo"].entries()){
  const w=chaseAt(game,1).pallets[i];
  Object.assign(p,pad(w,1,p));
  Object.assign(g,{x:w.x,z:w.z,floor:w.floor,worldId:0});
  if(which==="tangent")g[w.axis==="x"?"z":"x"]+=ROMAN_WALL.body+PALLET.depth/2;
  if(which==="floor")g.floor++;
  if(which==="photo")g.worldId=33;
  const {x,z}=g;
  assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
  assert(game.romanWalls.some(v=>v.id===w.id));
  assert.equal(g.stun,0);assert.equal(g.x,x);assert.equal(g.z,z);assert.equal(scoreSnapshot(game,p).stop,undefined);
 }
});
test("a blocked near face redirects the hunter to a safe landing",()=>{
 const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
 Object.assign(p,pad(w,-1,p));
 Object.assign(g,{x:w.x+.15,z:w.z,floor:1});
 game.photoCameras=[{floor:1,x:w.x+1.28,z:w.z}];
 assert(!clear(w.x+w.landing,w.z,1,true,true,game));
 assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 assert.equal(g.stun,PALLET_STUN);
 assert.equal(g.x,w.x-w.landing);
 assert(clear(g.x,g.z,1,true,true,game));
});
test("both kinds of bot can act at the new contact distance without walking into the deck",()=>{
 const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
 Object.assign(p,pad(w,1,p),{bot:true});
 assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 Object.assign(g,pad(w,-1,g),{slot:null});
 assert(botVault(game,p,{yaw:p.yaw,forward:1}));assert(p.vault);
 assert(botVault(game,g,{yaw:g.yaw-Math.PI,forward:1}));assert(g.breakWall);
});
test("both hunters on the same board resolve independently, including a stun immunity",()=>{
 const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
 Object.assign(p,pad(w,1,p));
 Object.assign(g,{floor:1,x:w.x-.06,z:w.z,stunRest:1});
 const other=game.partner={...g,x:w.x+.08,stunRest:0};
 assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 assert.equal(game.ghost,g);assert.equal(g.stun,0);assert.equal(g.x,w.x-w.landing);
 assert.equal(other.stun,PALLET_STUN);assert.equal(other.x,w.x+w.landing);assert.equal(scoreSnapshot(game,p).stop,1);
});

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
test("the sloped deck folds as one piece, fits when stowed and matches its solid footprint",()=>{
 const materials={plain:new T.MeshBasicMaterial(),wood:new T.MeshBasicMaterial()};
 for(const floor of [1,2,3,4,10,11,12,13]){
  for(const w of chaseAt(floor<10?{dorm:{}}:{hospital:{}},floor).pallets){
   const model=foldingPallet(w,materials);
   const hinge=model.getObjectByName("pallet-hinge"),deck=model.getObjectByName("pallet-deck");
   const bounds=()=>new T.Box3().setFromObject(hinge);
   model.userData.sync(null);
   const up=bounds();
   assert(up.min.x>0||up.max.x<0);
   assert(up.max.y<3.53&&up.min.y>=0&&up.min.y<.1);
   model.userData.sync({remaining:DROP_SECONDS/2});
   assert(Math.abs(hinge.rotation.z)>0&&Math.abs(hinge.rotation.z)<Math.PI/2);
   assert.equal(deck.rotation.x,0);
   assert(Math.abs(hinge.rotation.z)>palletSideTilt(w.width));
   model.userData.sync({remaining:0});
   const down=bounds();
   assert.equal(deck.rotation.x,0);
   assert(Math.abs(Math.abs(hinge.rotation.z)-palletSideTilt(w.width))<.0001);
   assert(down.min.x<0&&down.max.x>0&&Math.abs(down.max.y-ROMAN_WALL.height)<.001);
   // A broad top surface covers the same 90cm physical footprint.
   assert(Math.abs(down.max.z-down.min.z-PALLET.depth)<.001);
   const feet=new T.Box3();for(const o of model.children)if(o.isInstancedMesh)feet.expandByObject(o);
   assert(Math.abs(feet.max.z-feet.min.z-PALLET.depth)<.001);
   assert(down.min.y>=0&&down.min.y<.1);
   model.userData.sync({broken:true});assert(!hinge.visible);
  }
 }
});
test("a deck is 90 cm deep, with round body contact at its corners and no extra reach past the ends",()=>{
 const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
 assert.equal(PALLET.depth,.9);
 Object.assign(p,pad(w,1,p),{x:w.x+.4});
 Object.assign(g,pad(w,-1,g),{x:w.x-.67});
 assert(dropPallet(game,p,w.id));assert.equal(p.x,w.x+w.landing);
 tickRomanWalls(game,DROP_SECONDS);
 assert.equal(g.stun,PALLET_STUN);
 assert(!palletContact(w,w.x+.45,w.bz+.24));
 assert(!palletContact(w,w.x+.64,w.bz+.19));
 assert(palletContact(w,w.x+.55,w.bz+.19));
 for(const side of [-1,1]){
  for(const d of [.44,.46,.67,.68,.69]){
   assert.equal(palletContact(w,w.x+side*d,w.z),d<.68);
   assert.equal(romanWallBlocked(game,w.x+side*d,w.z,1),d<.68);
   assert.equal(romanWallBlocked(game,w.x+side*d,w.z,1,0),d<.45);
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

test("advanced bots select safe reachable windows after visible recovery, never during windup",()=>{
 for(const [map,floor,px,pz,gx,gz] of [["dorm",1,-16.27,1.45,-14.27,-2.55],["hospital",10,-28.15,-30.52,-26.65,-35.02]]){
  const {game,p,g}=fixture(map);
  const w=chaseAt(game,floor).windows[0];
  Object.assign(p,{x:px,z:pz,floor,bot:true,shield:0});
  Object.assign(g,{x:gx,z:gz,floor,attack:{phase:"recovery",remaining:1.2}});
  g.difficulty="easy";
  assert.equal(botChaseObstacleInput(game,p,g),null);
  g.difficulty="hard";
  assert.equal(botChaseObstacleInput(game,p,g)?.use,"vault:"+w.id,map+" hard safe recovery");
  g.attack={phase:"windup",remaining:.2};
  assert.equal(botChaseObstacleInput(game,p,g),null);
  g.attack={phase:"recovery",remaining:1.2};
  g.difficulty="expert";
  assert(sight(p,g,game));
  const input=botChaseObstacleInput(game,p,g);
  assert.equal(input?.use,"vault:"+w.id,map);
  g.attack={phase:"windup",remaining:.2};
  assert.equal(botChaseObstacleInput(game,p,g),null);
  g.attack={phase:"recovery",remaining:1.2};g.worldId=22;
  assert.equal(botChaseObstacleInput(game,p,g),null);
  g.worldId=0;
  assert(beginVault(game,p,w.id,input.yaw));
  const goal={x:p.vault.toX,z:p.vault.toZ};
  tickVault(game,p,p.vault.duration);
  assert.equal(p.vault,undefined);
  assert(Math.hypot(p.x-goal.x,p.z-goal.z)<.001&&clear(p.x,p.z,p.floor,true,true,game));
 }
});
test("expert commits a stowed board chase and clears the folding deck in both maps",()=>{
 for(const [map,floor,px,pz,gx,gz] of [["dorm",1,-9.27,0,-5.67,-.5],["hospital",10,5,-32.7,5.5,-29.1]]){
  const {game,p,g}=fixture(map);
  const w=chaseAt(game,floor).pallets[0];
  Object.assign(p,{x:px,z:pz,floor,job:"electrician",bot:true,shield:0,items:[]});
  Object.assign(g,{x:gx,z:gz,floor,attack:{phase:"recovery",remaining:1.2},difficulty:"expert"});
  assert(sight(p,g,game)&&botChaseObstacleInput(game,p,g)?.routeGoal);
  for(let i=0;i<100&&!(game.romanWalls||[]).some(v=>v.id===w.id);i++)
    step(game,{2:{yaw:g.yaw-Math.PI,pitch:0,forward:0,right:0}},.025);
  assert((game.romanWalls||[]).some(v=>v.id===w.id),map);
  assert(clear(p.x,p.z,floor,true,true,game)&&p.lives===2,map);
 }
});

test("routed bots do not vault a dropped pallet for a waypoint on their current side",()=>{
 const {game,p,g}=fixture("dorm","standard"),w=chaseAt(game,1).pallets.find(q=>q.code==="P02");
 assert(w&&w.axis==="z");
 Object.assign(p,pad(w,1,p));assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 Object.assign(p,pad(w,-1,p),{bot:true});g.x=999;
 const input={yaw:p.yaw,pitch:0,forward:1,right:0};
 assert(nearestVault(game,p,p.yaw,w.id),"this is a legal vault when intended");
 const sameSide={x:w.x-.5,z:w.z,floor:w.floor},goal={x:0,z:-22.22,floor:w.floor};
 assert.equal(botVault(game,p,{...input,routeStep:sameSide,routeGoal:goal}),false);
 assert(!p.vault);
 assert(botVault(game,p,{...input,routeStep:{x:w.x+.8,z:w.z,floor:w.floor},routeGoal:{x:w.x+4,z:w.z,floor:w.floor}}));
 assert(p.vault);
 tickVault(game,p,p.vault.duration);assert(!p.vault&&p.x>w.x);
});

test("dorm bot routes up to a real pallet vault instead of a blocked grid cell",async()=>{
 const {nextTurn}=await import("../src/dorm-path.js");
 const {game,p}=fixture("dorm","standard");p.bot=true;game.dorm.done.push("report");
 const w=chaseAt(game,1).pallets.find(w=>w.code==="P02");
 Object.assign(p,pad(w,1,p));assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 Object.assign(p,{x:9.263351371246511,z:5,floor:1});
 const goal={x:14.486,z:6,floor:1,v2:true};
 assert(romanWallBlocked(game,w.x,w.z,w.floor));
 for(let i=0;i<40&&!p.vault;i++){
  const at=nextTurn(game,p,goal),d=Math.hypot(p.x-at.x,p.z-at.z),yaw=Math.atan2(p.x-at.x,p.z-at.z);
  const input={yaw,pitch:0,forward:Math.min(1,d/.095),right:0,routeGoal:goal,routeStep:at};
  assert(!romanWallBlocked(game,at.x,at.z,at.floor,.23),"never aim into a blocked cell");
  if(botVault(game,p,input))break;
  // Unit fixture uses ordinary movement input; host performs collision checks.
  p.bot=false;step(game,{0:input},.025);p.bot=true;
 }
 assert.equal(p.vault?.wallId,w.id);
 for(let i=0;i<60&&p.vault;i++)tickVault(game,p,.025);
 assert(!p.vault&&p.x>10.6&&clear(p.x,p.z,p.floor,true,true,game));
});

test("evacuating bot on the same side of a dropped board replans instead of vaulting backwards",async()=>{
 const {nextTurn}=await import("../src/dorm-path.js");
 const {game,p}=fixture("dorm","standard");p.bot=true;game.dorm.done.push("report");
 const w=chaseAt(game,1).pallets.find(w=>w.code==="P02");
 Object.assign(p,pad(w,1,p));assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 Object.assign(p,{x:9.263351371246511,z:5,floor:1});
 const goal={x:0,z:-22.22,floor:1,v2:true};
 const at=nextTurn(game,p,goal);
 assert(at&&!romanWallBlocked(game,at.x,at.z,at.floor,.23));
 assert(at.x<10,"same side route does not cross board");
 assert(!botVault(game,p,{yaw:Math.atan2(p.x-at.x,p.z-at.z),forward:1,right:0,routeGoal:goal,routeStep:at}));
});

test("large two-hunter squad corrects a physically blocked early walking leg using the real vault",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {nextTurn}=await import("../src/dorm-path.js");
 const game=createBotArena({map:"dorm",mapScope:"full",survivorCount:8,hunterCount:2,survivorsLevel:"expert",huntersLevel:"hard"});
 const p=game.players[0],w=chaseAt(game,1).pallets.find(w=>w.code==="P02");
 for(const q of [...Object.values(game.players),game.ghost,game.partner])if(q!==p)q.x=999;
 Object.assign(p,pad(w,1,p));assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
 Object.assign(p,{x:9.263351371246511,z:5,floor:1});
 const goal={x:14.486,z:6,floor:1,v2:true};
 assert(game.partner&&!game.dorm.done.includes("report"));
 for(let i=0;i<100&&!p.vault;i++){
   const at=nextTurn(game,p,goal),d=Math.hypot(p.x-at.x,p.z-at.z),yaw=Math.atan2(p.x-at.x,p.z-at.z);
   const input={yaw,pitch:0,forward:Math.min(1,d/.095),right:0,routeGoal:goal,routeStep:at};
   if(botVault(game,p,input))break;
   // Normal host movement keeps the actor outside the solid barrier.
   p.bot=false;step(game,{0:input},.025);p.bot=true;
 }
 assert.equal(p.vault?.wallId,w.id);
});

test("evacuation avoids a slanted Roman barrier cutting a compressed route with a legal endpoint",async()=>{
 const {createBotArena}=await import("../src/bot-arena.js");
 const {nextTurn}=await import("../src/dorm-path.js");
 const game=createBotArena({map:"dorm",mapScope:"standard",survivorCount:4,hunterCount:1});
 game.dorm.done.push("report");
 const p=game.players[0],w={ax:4.485249970557152,az:-23.736940258474345,bx:-10.238845508042582,bz:-16.233099735716372,floor:1,id:1};
 game.romanWalls=[w];Object.assign(p,{x:-10.44658397434457,z:-16.502271036205933,floor:1});
 const destination={x:0,z:-22.22,floor:1,v2:true};
 const at=nextTurn(game,p,destination);
 assert(at.z<p.z-.2,"detour away from the blocked slanted segment");
 assert(!romanWallBlocked(game,at.x,at.z,at.floor,.23));
 assert(clear(at.x,at.z,at.floor,true,true,game));
});


test("pallet hit score is earned only on actual stun, never by an immune or already longer-stunned hunter",()=>{
 for(const status of [{goldTime:2},{stun:3}]){
  const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
  Object.assign(p,pad(w,1,p));
  Object.assign(g,{floor:1,x:w.x-.06,z:w.z,...status});
  assert(dropPallet(game,p,w.id));tickRomanWalls(game,DROP_SECONDS);
  assert(game.romanWalls.some(v=>v.id===w.id));
  assert.equal(scoreSnapshot(game,p).stop,undefined);
 }
});
test("expert predicts actual pallet landing rather than dropping at a stationary distant hunter",()=>{
 const {game,p,g}=fixture("dorm"),w=chaseAt(game,1).pallets[0];
 Object.assign(p,pad(w,1,p),{bot:true,shield:0});
 Object.assign(g,pad(w,-1,g),{difficulty:"expert",x:w.x-2.2,motionX:0,motionZ:0});
 assert.equal(botPalletInput(game,p,g),null);
 g.motionX=4.5;
 const input=botPalletInput(game,p,g);
 assert.equal(input?.use,"pallet:"+w.id);
 assert(dropPallet(game,p,w.id,input.yaw));
 g.x=w.x-.18;tickRomanWalls(game,DROP_SECONDS);
 assert.equal(g.stun,PALLET_STUN);
 assert.equal(scoreSnapshot(game,p).stop,1);
});

test("advanced bots exploit only a sufficient actual observed stun or own shield for a legal window escape",()=>{
 for(const [map,floor,px,pz,gx,gz] of [["dorm",1,-16.27,1.45,-14.27,-2.55],["hospital",10,-28.15,-30.52,-26.65,-35.02]]){
  const {game,p,g}=fixture(map),w=chaseAt(game,floor).windows[0];
  Object.assign(p,{x:px,z:pz,floor,bot:true,shield:0});
  Object.assign(g,{x:gx,z:gz,floor,difficulty:"expert",attack:null,stun:0});
  assert.equal(botChaseObstacleInput(game,p,g,.025,true),null);
  g.stun=2;assert.equal(botChaseObstacleInput(game,p,g,.025,true)?.use,"vault:"+w.id);
  g.stun=.7;assert.equal(botChaseObstacleInput(game,p,g,.025,true),null,"short stun insufficient");
  g.stun=0;g.attack={phase:"windup",remaining:.1};p.shield=2;
  assert.equal(botChaseObstacleInput(game,p,g,.025,true)?.use,"vault:"+w.id);
  p.shield=.7;assert.equal(botChaseObstacleInput(game,p,g,.025,true),null);
  p.shield=2;game.windowSeals={[w.id]:{floor,remaining:8}};
  assert.equal(botChaseObstacleInput(game,p,g,.025,true),null,"sealed window never selected");
  delete game.windowSeals;g.worldId=12;
  assert.equal(botChaseObstacleInput(game,p,g,.025,true),null);
 }
});
