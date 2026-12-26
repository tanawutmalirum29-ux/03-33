import test from "node:test";
import assert from "node:assert/strict";
import { questView,questBotRequest } from "../src/quest-work.js";
import { newGame, step, stateFor, removePlayer } from "../src/game.js";
import { archiveEvidenceComplete, postscriptAvailable } from "../src/archive.js";
import { sequence, postscriptSequence, director } from "../src/cinema.js";
import { filmId, createFilmVotes } from "../src/cinema-vote.js";
import { interact, actionAt, ending } from "../src/story.js";
import { readingTime } from "../src/narration.js";
import { exit } from "../src/floor.js";
import { makeHuman, poseHuman } from "../src/human-models.js";
import * as T from "three";

function ready(mode,clips=3,pages=5){
 const g=newGame([0,1,2],{archiveMode:mode,investigation:true,ghostSlot:2});
 Object.assign(g,{stage:"exit",installed:2,elapsedPlay:377,archiveSeen:[0,1,2].map(i=>i<clips)});
 g.notes.fill(false).fill(true,0,pages);
 g.ghost.active=false;g.ghost.delay=999;
 const p=g.players[0];Object.assign(p,{floor:2,x:exit.x,z:exit.z-1,yaw:Math.PI,pitch:0});
 return g;
}
// Ending fixture intentionally starts after the host minimum; win still
// requires the genuine exit minigame, not an injected result.
function finishStarDoor(g){
 const p=g.players[0];interact(g,p);
 for(let n=0;questView(g,p)&&n<1600;n++)step(g,{0:{yaw:p.yaw,pitch:p.pitch,forward:0,right:0,run:false,light:false,use:questBotRequest(g,p)}},.025);
 assert.equal(g.result,"won");
}
test("optional postscript requires the actual star door win, three clips and five notes on either route",()=>{
 for(const mode of [false,true])for(let clips=0;clips<=3;clips++)for(let pages=0;pages<=5;pages++){
   const g=ready(mode,clips,pages),expected=clips===3&&pages===5;
   assert.equal(archiveEvidenceComplete(g),expected);
   assert.equal(postscriptAvailable(g),false);
   assert.equal(actionAt(g,g.players[0]).kind,"escape");
   finishStarDoor(g);assert.equal(g.result,"won");
   assert.equal(postscriptAvailable(g),expected);
   assert.equal(postscriptSequence(g).length,expected?2:0);
   assert.equal(postscriptAvailable(stateFor(g,1)),expected);
   assert.equal(postscriptAvailable(stateFor(g,2)),expected);
   assert.equal(sequence(g).at(-1).action,pages===5?"tick":"homeRing");
   assert.match(ending(g)[0],pages===5?/ปลายสายที่เงียบลง/:/สายที่ไม่ได้รับ/);
 }
});
test("neither timeout nor eliminated-team loss nor abandoned result unlocks a bonus even with full evidence",()=>{
 for(const reason of ["timeout","lives"]){
  const g=ready(true);
  if(reason==="timeout"){g.seconds=.01;step(g,{},.025);}
  else {g.result="lost";g.lossReason="lives";}
  assert.equal(g.result,"lost");assert.equal(g.lossReason,reason);
  assert(!postscriptAvailable(g));assert.deepEqual(postscriptSequence(g),[]);
  assert.equal(sequence(g).at(-1).action,"locked");
 }
 const g=ready(true);g.result="abandoned";assert(!postscriptAvailable(g));
 g.result="won";g.stage="pump";assert(!postscriptAvailable(g));
 g.stage="exit";g.archiveSeen=[true,true,false,true];assert(!postscriptAvailable(g));
 g.archiveSeen=[true,true,true];g.order=[308,308,311];assert(!postscriptAvailable(g));
});
test("team archive evidence survives a viewer leaving; selecting the extra scene does not change the original ending or the game snapshot",()=>{
 const g=ready(false);removePlayer(g,1);finishStarDoor(g);const original=structuredClone(g);
 assert(postscriptAvailable(g));const ordinary=sequence(g);
 const shots=postscriptSequence(g),played=[],play=director(shots,s=>played.push(s));
 assert.deepEqual(shots.map(s=>s.action),["chainOwner","chainProof"]);
 for(const shot of shots){
   assert.equal(shot.floor,2);assert.notDeepEqual(shot.from,shot.to);
   for(const c of shot.captions)assert(c.end-c.start>=readingTime(c.line)-1e-6);
 }
 let frame;for(let i=0;i<300;i++){frame=play(.12);if(frame)assert(frame.lens.every(Number.isFinite));}
 assert.equal(frame,null);assert.deepEqual(played,shots.flatMap(s=>s.cues.map(c=>c[1])));
 assert.deepEqual(sequence(g),ordinary);assert.deepEqual(g,original);
});
test("postscript votes are distinct from intro, ending and rematch; disconnect only releases remaining unanimous peers",()=>{
 const id=filmId(3,"postscript");const vote=createFilmVotes(id,[0,1,2]);
 assert.notEqual(id,filmId(3,"won"));assert.notEqual(id,filmId(4,"postscript"));
 assert(!vote.cast(0,filmId(3,"won")));assert(vote.cast(0,id));assert(vote.cast(1,id));
 assert(!vote.unanimous());vote.members([0,1]);assert(vote.unanimous());
 assert(!vote.cast(2,id));assert(!vote.cast(0,id));
});
test("owner costume and animation are film-only and retain articulated stable rig",()=>{
 const mat=new T.MeshBasicMaterial(),m={plain:mat,neon:mat};
 const owner=makeHuman(m,"guard",undefined,{archiveOwner:true}),guard=makeHuman(m,"guard");
 assert(owner.userData.rig.p.archiveOwner);assert(!guard.userData.rig.p.archiveOwner);
 for(let t=0;t<5;t+=.1){poseHuman(owner,{moving:t<1?.65:0,action:t>1?"panel":"",actionProgress:Math.min(1,t/3)},.08,t);
 owner.traverse(o=>assert(o.position.toArray().every(Number.isFinite)));}
});
