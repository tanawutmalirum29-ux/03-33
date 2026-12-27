import test from 'node:test';
import assert from 'node:assert/strict';
import {createPracticeGame} from '../src/practice.js';
import {applyPracticeCommand} from '../src/practice-sandbox.js';
import {engineerPracticeView,applyTaskLinkPracticeCommand} from '../src/task-link-practice.js';
import {newGame,stateFor} from '../src/game.js';
import {linkStation,linkStations} from '../src/task-link-stations.js';
import {taskLinkLocked} from '../src/task-link-lock.js';
import {hospitalDependencyTasks,chapters} from '../src/hospital.js';
import {completePrereqFixture} from './hospital-case-fixture.js';
import {questView} from '../src/quest-work.js';
const host={localHost:true,slot:0};
const cmd=(g,operation,extra={})=>applyPracticeCommand(g,{action:'taskLink',operation,...extra},host);
const freeze=g=>applyPracticeCommand(g,{action:'ai',side:'all',enabled:false},host);
const must=r=>assert(r.ok,JSON.stringify(r));
function fixture(map){
 const g=createPracticeGame({map,side:'human',job:'engineer',count:map==='dorm'?7:3,opponentPerk:'none'});freeze(g);
 if(map==='hospital'){
  // Prepared authored story fixture; the panel itself never grants these
  // prerequisites or changes inventory/time. Actual link/board below.
  const n=hospitalDependencyTasks(g.hospital).find(n=>n.task===chapters[4][0]);completePrereqFixture(g.hospital,n.requires);g.installed=2;
 }
 const rows=linkStations(g);const source=map==='dorm'?'audit6':'hospital:chapter:2:1',destination=map==='dorm'?'audit25':'hospital:chapter:4:0';
 for(const id of [source,destination])assert(rows.find(s=>s.id===id)?.supported&&rows.find(s=>s.id===id)?.unlocked,id);
 return {g,source,destination,p:g.players[0]};
}
test('training controls do not accept online or cloned rehearsal flags; direct operator guarded too',()=>{
 const g=newGame([0,1],{map:'hospital',questEnabled:true});g.practice={side:'human'};
 assert.equal(engineerPracticeView(g),null);assert(!cmd(g,'resetCooldown').ok);
 assert(!applyTaskLinkPracticeCommand(g,{action:'taskLink',operation:'showAll'},host).ok);
 const live=createPracticeGame({job:'engineer'});
 assert.equal(engineerPracticeView(stateFor(live,0)),null);
 for(const identity of [{localHost:false,slot:0},{localHost:true,slot:1},{}])assert(!applyPracticeCommand(live,{action:'taskLink',operation:'showAll'},identity).ok);
 assert(!cmd(structuredClone(live),'showAll').ok);
});
test("Compact can link the two intake records and rejects a closed-floor Full station",()=>{
 const g=createPracticeGame({map:"hospital",mapScope:"compact",side:"human",job:"engineer",count:1,opponentPerk:"none"});
 must(freeze(g));
 const source="hospital:chapter:0:0",destination="hospital:chapter:0:1";
 assert.equal(cmd(g,"link",{source,destination:"hospital:chapter:5:0"}).ok,false);
 must(cmd(g,"link",{source,destination}));
 must(cmd(g,"audit"));
 must(cmd(g,"advance",{threshold:.5}));
 assert.equal(linkStation(g,destination).stage,1);
});
test("engineer practice audit accepts a visible dorm endpoint across waist-high scenery",()=>{
 const {g,source,destination}=fixture("dorm");
 must(cmd(g,"link",{source,destination}));
 Object.assign(g.ghost,{x:-8,z:9.8,floor:1});
 must(cmd(g,"audit"));
 const [view]=engineerPracticeView(g).audit;
 assert.ok(view.endpoints.some(e=>e.id===source));
});
for(const map of ['dorm','hospital']){
 test(`${map} training actions create real linked station, commit own 50/100, preserve time, and reset`,()=>{
  const {g,p,source,destination}=fixture(map),seconds=g.seconds,elapsed=g.elapsedPlay;
  must(cmd(g,'link',{source,destination}));let v=engineerPracticeView(g);assert(v.active,JSON.stringify(v.active));
  must(cmd(g,'audit'));assert(v.hasEngineer);must(cmd(g,'showAll'));assert(engineerPracticeView(g).showAll);
  must(cmd(g,'advance',{threshold:.5}));assert(linkStation(g,source).earnedBy['0']>=Math.ceil(linkStation(g,source).steps/2));
  assert.equal(linkStation(g,destination).stage,1);must(cmd(g,'advance',{threshold:1}));
  assert(linkStation(g,source).done);assert(linkStation(g,destination).stage>=1);assert.equal(engineerPracticeView(g).active,null);assert(engineerPracticeView(g).cooldown>0);
  assert(!cmd(g,'resetTask',{station:source}).ok,'completed story station not rewound');
  must(cmd(g,'resetCooldown'));assert.equal(engineerPracticeView(g).cooldown,0);
  assert.equal(g.seconds,seconds);assert.equal(g.elapsedPlay,elapsed);assert.equal(p.lives,2);
 });
 test(`${map} detached in idle rehearsal is ordinary unlink, only endpoint blocked`,()=>{
  const {g,p,source,destination}=fixture(map);must(cmd(g,'link',{source,destination}));const before=p.lives;
  must(cmd(g,'detach',{end:'destination'}));const v=engineerPracticeView(g);assert(!v.active);assert.equal(v.blocks.length,1);assert.equal(v.blocks[0].station,destination);assert.equal(v.blocks[0].remaining,20);assert.equal(v.cooldown,20);assert(!v.shockNotices.length);assert(!taskLinkLocked(g,p));assert.equal(p.lives,before);
  must(cmd(g,'resetBlocks'));assert(!engineerPracticeView(g).blocks.length);assert.equal(engineerPracticeView(g).cooldown,20);
 });
 test(`${map} practice shock uses same live quest failure, closes source, leaves hearts intact`,()=>{
  const {g,p,source,destination}=fixture(map),before=g.questFailureSeq||0;
  must(cmd(g,'link',{source,destination}));must(cmd(g,'shock'));const v=engineerPracticeView(g);
  assert(!v.active);assert.equal(v.cooldown,20);assert.equal(v.blocks[0].station,source);assert.equal(v.shockNotices.length,1);assert.equal(v.shockNotices[0].remaining,5);assert.equal(p.lives,2);assert.equal(g.questFailureSeq,before+1);assert(taskLinkLocked(g,p));assert(!p.work);assert(!questView(g,p));
  assert(!cmd(g,'shock').ok);assert.equal(g.questFailureSeq,before+1);
 });
}
test('hunter rehearsal can add a genuine Engineer bot without changing own ghost role',()=>{
 const g=createPracticeGame({map:'dorm',side:'ghost',count:1});freeze(g);const type=g.ghost.type;must(cmd(g,'addEngineer'));
 assert(Object.values(g.players).some(p=>p.bot&&p.job==='engineer'));assert.equal(g.ghost.type,type);assert.equal(g.ghost.slot,0);
 assert(engineerPracticeView(g).hasEngineer);
});
