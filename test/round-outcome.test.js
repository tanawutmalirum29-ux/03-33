import test from "node:test";
import assert from "node:assert/strict";
import {newGame,removePlayer,stateFor,step} from "../src/game.js";
import {finishDormEscape,target,EARLIEST_ESCAPE} from "../src/dorm-quests.js";
import {interact,actionAt} from "../src/story.js";
import {exit} from "../src/floor.js";
const outcome=(escaped,total)=>escaped*2>total?"survivors":escaped*2===total?"draw":"hunter";
const setup=(n,dormV2=true)=>{
 const names=Object.fromEntries(Array.from({length:n+1},(_,i)=>[i,"ชื่อ "+i]));
 const g=newGame(Array.from({length:n+1},(_,i)=>i),{dormV2,investigation:true,ghostSlot:n,names,
   careers:{0:"medic"},botSlots:n>1?[1]:[],humanPerks:{0:"economy",1:"keen"},ghostType:"doll",ghostPerk:"silent"});
 g.ghost.delay=999;
 return g;
};
function readyV2(g){
 g.dorm.done.push("report","frontKey","front");g.dorm.power=1;
 g.exitOpenings.front={elapsed:50,open:true,owner:null,point:target(g,"front")};
}
function escapeV2(g,i){
 const p=g.players[i];Object.assign(p,target(g,"front").stand);
 assert.equal(finishDormEscape(g,p,"front"),true);
}
function escapeClassic(g){
 g.stage="exit";g.installed=2;const p=Object.values(g.players).find(p=>!p.eliminated);
 Object.assign(p,{floor:2,x:exit.x,z:exit.z-1,yaw:Math.PI,pitch:0});
 assert.equal(actionAt(g,p).kind,"escape");interact(g,p);assert.equal(g.result,"won");
}
function expire(g){g.seconds=.001;step(g,{},.025);}
function assertProjected(g){
 const expected=JSON.parse(JSON.stringify(g.roundOutcome));
 for(const slot of [0,1,g.ghost.slot,99]){
  const frame=JSON.parse(JSON.stringify(stateFor(g,slot)));
  assert.deepEqual(frame.roundOutcome,expected);
  assert.equal(frame.roundOutcomeRoster,undefined);
 }
}
test("V2 actual lawful individual escapes for each 1–4 roster and threshold; timeout counts only escaped slots",()=>{
 for(let total=1;total<=4;total++)for(let escaped=0;escaped<=total;escaped++){
  const g=setup(total);readyV2(g);
  assert.equal(stateFor(g,total).roundOutcome,undefined);
  assert.equal(stateFor(g,total).roundOutcomeRoster,undefined);
  for(let i=0;i<escaped;i++)escapeV2(g,i);
  if(!g.result)expire(g);
  assert.equal(g.result,escaped?"won":"lost");
  assert.equal(g.roundOutcome.winner,outcome(escaped,total));
  assert.equal(g.roundOutcome.total,total);
  assert.equal(g.roundOutcome.escaped,escaped);
  assert.equal(g.roundOutcome.survivors.filter(p=>p.status==="escaped").length,escaped);
  assertProjected(g);
 }
});
test("classic actual shared exit counts current living participants against fixed roster; all-dead/timeout loses",()=>{
 for(let total=1;total<=4;total++)for(let alive=1;alive<=total;alive++){
  const g=setup(total,false);
  for(let i=alive;i<total;i++){g.players[i].eliminated=true;g.players[i].lives=0;}
  escapeClassic(g);
  assert.equal(g.roundOutcome.winner,outcome(alive,total));
  assert.equal(g.roundOutcome.total,total);assert.equal(g.roundOutcome.escaped,alive);
  assertProjected(g);
 }
 const lost=setup(4,false);expire(lost);assert.equal(lost.roundOutcome.winner,"hunter");assert.equal(lost.roundOutcome.escaped,0);
});
test("disconnect never shrinks denominator, original names/jobs/perks/bots preserved; actual escape survives leaving",()=>{
 const g=setup(4);readyV2(g);escapeV2(g,0);removePlayer(g,0);
 g.players[1].eliminated=true;g.players[1].lives=0;removePlayer(g,1);
 removePlayer(g,2);
 assert.equal(g.roundOutcome,undefined);
 assert.equal(stateFor(g,4).roundOutcomeRoster,undefined);
 expire(g);
 const o=g.roundOutcome;assert.equal(o.winner,"hunter");assert.equal(o.total,4);assert.equal(o.escaped,1);
 assert.deepEqual(o.survivors.map(p=>p.status),["escaped","dead","disconnected","not-escaped"]);
 assert.equal(o.survivors[0].escapeRoute,"front");assert.equal(o.survivors[0].disconnected,true);
 assert.equal(o.survivors[0].name,"ชื่อ 0");assert.equal(o.survivors[0].job,"medic");assert.equal(o.survivors[0].perk,"economy");
 assert.equal(o.survivors[1].bot,true);assert.equal(o.survivors[1].perk,"keen");
 assertProjected(g);
 // Late channel departure cannot rewrite already-published outcome.
 const frozen=structuredClone(o);removePlayer(g,3);assert.deepEqual(g.roundOutcome,frozen);
});
test("original hunter identity preserved on disconnect and replacement bot, terminal result remains immutable",()=>{
 const g=setup(2,false);g.ghost.catches=3;removePlayer(g,2);
 assert.equal(g.ghost.slot,null);assert.equal(g.roundOutcome,undefined);
 g.ghost.catches=5;escapeClassic(g);
 assert.deepEqual(g.roundOutcome.hunters,[{slot:2,name:"ชื่อ 2",type:"doll",bot:false,perk:g.ghost.perk??null,status:"disconnected",disconnected:true,catches:3,performance:{},score:0}]);
 assertProjected(g);
});
test("classic disconnected actors never count as escaped; equal half draws; abandonment has no escape",()=>{
 const g=setup(4,false);removePlayer(g,2);removePlayer(g,3);escapeClassic(g);
 assert.equal(g.roundOutcome.winner,"draw");assert.equal(g.roundOutcome.total,4);assert.equal(g.roundOutcome.escaped,2);
 assert.deepEqual(g.roundOutcome.survivors.map(p=>p.status),["escaped","escaped","disconnected","disconnected"]);
 const abandoned=setup(2,false);removePlayer(abandoned,0);removePlayer(abandoned,1);
 assert.equal(abandoned.result,"abandoned");assert.equal(abandoned.roundOutcome.winner,"hunter");assert.equal(abandoned.roundOutcome.total,2);
});
