import test from "node:test";
import assert from "node:assert/strict";
import {newGame, step, stateFor, removePlayer} from "../src/game.js";
import {attackYaw, beginAttack} from "../src/ghost-combat.js";
import {startRescue, tickRescue} from "../src/rescue.js";
import {takeMedkitCache, startFirstAid, tickFirstAid, firstAidInput} from "../src/first-aid.js";
import {questAttempt, questView, cancelQuestWork, tickQuestWork} from "../src/quest-work.js";
import {finishRound} from "../src/round-outcome.js";
import {scoreSnapshot, scoreTotal} from "../src/score-system.js";
import {roundRanking} from "../src/round-ranking.js";

const idle = () => ({yaw:0, pitch:0, forward:0, right:0, run:false});
const fixed = () => 0;
const hospital = () => newGame([0,1,2,3], {
  map:"hospital", careers:{0:"medic",1:"runner"}, ghostSlot:2, secondGhost:{slot:3,type:"doll"},
  rescuePilot:true, spawnRandom:()=>.5,
});
function strike(game, hunter, p) {
  Object.assign(hunter,{x:p.x,z:p.z-.5,floor:p.floor,active:true,delay:0,stun:0,
    victim:null,windup:0,attack:null,frozen:false,yaw:0});
  hunter.yaw = attackYaw(hunter,p);
  assert(beginAttack(hunter));
  hunter.attack.remaining=.01;
  const before=game.seconds;
  step(game,{0:idle(),1:idle()},.025);
  assert(Math.abs(before-game.seconds-.025)<1e-7);
}
const station = p => ({id:"fixture:wires",type:"wires",title:"วงจร",seconds:3,
  x:p.x,z:p.z,floor:p.floor,minigameProfile:"choice"});
function commitOne(game,p,spec) {
  const view=questView(game,p);
  const answer=view.options.find(o=>o.label===view.clueKey).value;
  for(let i=0;i<40;i++) {
    questAttempt(game,p,spec,"quest:"+view.nonce+":"+answer);
    if(questView(game,p)?.stage!==view.stage)return;
    game.elapsedPlay+=.25;
    tickQuestWork(game,.25);
  }
  assert.fail("checkpoint did not advance");
}

test("two real hunters, interruption only during a quest, rescue and full timed treatment",()=>{
  const g=hospital(), medic=g.players[0], patient=g.players[1];
  const spec=station(patient);
  questAttempt(g,patient,spec,true);
  assert(patient.questPose);
  strike(g,g.partner,patient);
  assert.equal(patient.lives,1);
  assert(!patient.questPose);
  assert.deepEqual(scoreSnapshot(g,g.partner),{heartsHit:1,interrupt:1});
  patient.shield=0;
  strike(g,g.ghost,patient);
  assert(patient.downed);
  assert.deepEqual(scoreSnapshot(g,g.ghost),{heartsHit:1,downs:1});
  Object.assign(medic,{x:patient.x,z:patient.z,floor:patient.floor});
  assert(startRescue(g,medic,1));
  for(let i=0;i<100&&patient.downed;i++)tickRescue(g,.05,()=>assert.fail("unexpected expiry"));
  assert(!patient.downed);
  assert.deepEqual(scoreSnapshot(g,medic),{rescue:1});
  assert(takeMedkitCache(g,medic,g.firstAid.points[0]));
  const item=medic.items.find(i=>i.type==="medkit");
  assert(startFirstAid(g,medic,"1",item.id,fixed));
  tickFirstAid(g,1,fixed);
  assert.equal(scoreSnapshot(g,medic).heal,undefined);
  let challenges=0;
  for(let i=0;i<1400&&patient.lives<2;i++){
    tickFirstAid(g,.05,fixed);
    const c=medic.firstAidPose?.challenge;
    if(c&&c.elapsed/1.8>=c.start){
      firstAidInput(g,medic,{...idle(),use:"heal:hit:"+c.seq});
      challenges++;
    }
  }
  assert(challenges>0);
  assert.equal(patient.lives,2);
  assert(!startFirstAid(g,medic,"1",item.id,fixed));
  assert.deepEqual(scoreSnapshot(g,medic),{rescue:1,heal:1});
  assert(!stateFor(g,2).roundOutcome);
  finishRound(g,"lost","time");
  const ranked=roundRanking(g.roundOutcome);
  assert.equal(ranked.survivors[0].total,250);
  assert.equal(ranked.survivors[0].breakdown.heal,100);
  assert.equal(ranked.hunters[1].breakdown.interrupt,50);
  assert.deepEqual(ranked.awards.map(a=>a.label),["MVP ผู้รอดชีวิต","MVP ผู้ล่า","ผู้ช่วยเหลือยอดเยี่ยม"]);
  assert.deepEqual(roundRanking(stateFor(g,1).roundOutcome),roundRanking(stateFor(g,3).roundOutcome));
});

test("real shared checkpoints retain each contributor after departure, without changing the winner",()=>{
  const g=hospital(), a=g.players[0], b=g.players[1], spec=station(a);
  Object.assign(b,{x:a.x,z:a.z,floor:a.floor});
  questAttempt(g,a,spec,true);
  commitOne(g,a,spec);
  cancelQuestWork(g,a);
  removePlayer(g,0);
  questAttempt(g,b,spec,true);
  while(questView(g,b))commitOne(g,b,spec);
  assert(g.questWork.tasks[spec.id].done);
  finishRound(g,"lost","time");
  const result=g.roundOutcome, ranked=roundRanking(result);
  assert.equal(result.winner,"hunter");
  assert.equal(result.survivors[0].status,"disconnected");
  assert(ranked.survivors.every(p=>p.total>0));
  assert.equal(ranked.survivors.reduce((s,p)=>s+p.total,0),450);
  assert.equal(ranked.survivors[0].row.slot,1);
  assert.deepEqual(ranked.awards.map(a=>a.label),["MVP ผู้รอดชีวิต","นักทำเควสยอดเยี่ยม"]);
  assert.equal(ranked.hunters[0].mvp,false);
  const next=hospital();
  finishRound(next,"lost","time");
  assert.equal(roundRanking(next.roundOutcome).awards.length,0);
});

test("per-team ties preserve terminal order, never mutate input and keep missing facts distinct from zero",()=>{
  const recorded=(slot,performance,hunter=false)=>Object.freeze({slot,performance,score:scoreTotal(performance,hunter)});
  const result=Object.freeze({
    survivors:Object.freeze([{slot:0},recorded(3,{heal:1}),recorded(2,{escapeChase:1}),recorded(1,{}),{slot:4,score:200}]),
    hunters:Object.freeze([recorded(7,{interrupt:1},true),recorded(8,{chaseSeconds:25},true)]),
  });
  const r=roundRanking(result);
  assert.deepEqual(r.survivors.map(p=>p.row.slot),[3,2,1,0,4]);
  assert.deepEqual(r.survivors.map(p=>p.total),[100,100,0,null,null]);
  assert.deepEqual(r.hunters.map(p=>p.row.slot),[7,8]);
  assert.deepEqual(r.awards.map(a=>a.row.slot),[3,7,3]);
  assert.equal(roundRanking({survivors:[{performance:null,score:0},{}],hunters:[]}).awards.length,0);
});
